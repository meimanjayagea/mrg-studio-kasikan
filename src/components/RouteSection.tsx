/// <reference types="google.maps" />
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AdvancedMarker,
  Map as GoogleMap,
  InfoWindow,
  Pin,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Bike,
  Car,
  Clock,
  Crosshair,
  ExternalLink,
  Footprints,
  MapPin,
  Navigation,
  Phone,
  RotateCcw,
} from 'lucide-react';
import { STUDIO_INFO } from '../data/studio';
import {
  buildExternalDirectionsUrl,
  checkAndEmitGmpQuotaError,
  formatDistanceId,
  formatDurationId,
  type GooglePlaceReview,
  type GooglePlaceSummary,
} from '../lib/gmp';

type TravelModeKey = 'DRIVING' | 'TWO_WHEELER' | 'WALKING';

interface OriginPoint {
  label: string;
  lat: number;
  lng: number;
}

interface RouteStepInfo {
  instructions: string;
  distanceText: string;
  durationText: string;
  maneuver?: string;
}

interface RouteSummaryState {
  distanceMeters: number;
  durationSeconds: number;
  steps: RouteStepInfo[];
}

interface RouteSectionProps {
  placeData: GooglePlaceSummary | null;
  placeLoading: boolean;
  placeError: string | null;
  onPlaceResolved: (place: GooglePlaceSummary) => void;
  onPlaceError: (message: string) => void;
  onPlaceLoadingChange: (loading: boolean) => void;
}

function OriginAutocompleteInput({
  onSelect,
}: {
  onSelect: (origin: OriginPoint) => void;
}) {
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const containerRef = useRef<HTMLDivElement>(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  useEffect(() => {
    if (!placesLib || !containerRef.current) return;

    const PlaceAutocompleteCtor = (
      placesLib as unknown as {
        PlaceAutocompleteElement?: new () => HTMLElement & {
          locationBias?: unknown;
          placeholder?: string;
          includedRegionCodes?: string[];
        };
      }
    ).PlaceAutocompleteElement;

    if (!PlaceAutocompleteCtor) return;

    const autocomplete = new PlaceAutocompleteCtor();
    autocomplete.includedRegionCodes = ['id'];
    autocomplete.placeholder = 'Cari alamat atau nama lokasi asal...';
    containerRef.current.innerHTML = '';
    containerRef.current.appendChild(autocomplete);

    const syncBounds = () => {
      if (!map) return;
      const bounds = map.getBounds();
      if (bounds) {
        autocomplete.locationBias = bounds.toJSON();
      }
    };

    syncBounds();
    const boundsListener = map ? map.addListener('bounds_changed', syncBounds) : null;

    const handleSelect = (event: Event) => {
      const selectEvent = event as Event & {
        placePrediction?: {
          toPlace: () => {
            fetchFields: (opts: { fields: string[] }) => Promise<void>;
            location?: google.maps.LatLng;
            displayName?: string;
            formattedAddress?: string;
          };
        };
      };
      const prediction = selectEvent.placePrediction;
      if (!prediction) return;

      const place = prediction.toPlace();
      place
        .fetchFields({ fields: ['location', 'displayName', 'formattedAddress'] })
        .then(() => {
          if (place.location) {
            onSelectRef.current({
              label:
                place.displayName || place.formattedAddress || 'Lokasi asal terpilih',
              lat: place.location.lat(),
              lng: place.location.lng(),
            });
          }
        })
        .catch((err: unknown) => {
          checkAndEmitGmpQuotaError(err);
        });
    };

    autocomplete.addEventListener('gmp-select', handleSelect);

    return () => {
      if (boundsListener) {
        google.maps.event.removeListener(boundsListener);
      }
      autocomplete.removeEventListener('gmp-select', handleSelect);
      if (containerRef.current) {
        containerRef.current.innerHTML = '';
      }
    };
  }, [map, placesLib]);

  return <div ref={containerRef} className="w-full min-h-[42px]" />;
}

interface MapControllerProps {
  onPlaceResolved: (place: GooglePlaceSummary) => void;
  onPlaceError: (message: string) => void;
  onPlaceLoadingChange: (loading: boolean) => void;
  destination: { lat: number; lng: number } | null;
  origin: OriginPoint | null;
  travelMode: TravelModeKey;
  routeTriggerVersion: number;
  onRouteStatus: (state: {
    status: 'idle' | 'loading' | 'ready' | 'error';
    summary: RouteSummaryState | null;
    error: string | null;
  }) => void;
}

function MapController({
  onPlaceResolved,
  onPlaceError,
  onPlaceLoadingChange,
  destination,
  origin,
  travelMode,
  routeTriggerVersion,
  onRouteStatus,
}: MapControllerProps) {
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const routesLib = useMapsLibrary('routes');
  const coreLib = useMapsLibrary('core');

  const onPlaceResolvedRef = useRef(onPlaceResolved);
  const onPlaceErrorRef = useRef(onPlaceError);
  const onPlaceLoadingRef = useRef(onPlaceLoadingChange);
  const onRouteStatusRef = useRef(onRouteStatus);
  onPlaceResolvedRef.current = onPlaceResolved;
  onPlaceErrorRef.current = onPlaceError;
  onPlaceLoadingRef.current = onPlaceLoadingChange;
  onRouteStatusRef.current = onRouteStatus;

  const placeInFlightRef = useRef<Promise<void> | null>(null);
  const placeFetchedRef = useRef(false);

  const routeInFlightRef = useRef<{ key: string; promise: Promise<void> } | null>(null);
  const lastRouteKeyRef = useRef<string | null>(null);
  const polylinesRef = useRef<google.maps.Polyline[]>([]);

  const clearPolylines = useCallback(() => {
    polylinesRef.current.forEach((poly) => poly.setMap(null));
    polylinesRef.current = [];
  }, []);

  // 1. Fetch official place profile & Google Reviews via Places API (New)
  useEffect(() => {
    if (!placesLib || placeFetchedRef.current) return;
    let cancelled = false;

    const runPlaceLookup = () => {
      const PlaceClass = (
        placesLib as unknown as {
          Place?: {
            searchByText: (req: Record<string, unknown>) => Promise<{
              places?: Array<{
                id?: string;
                displayName?: string;
                formattedAddress?: string;
                location?: google.maps.LatLng;
                rating?: number;
                userRatingCount?: number;
                regularOpeningHours?: {
                  weekdayDescriptions?: string[];
                  openNow?: boolean;
                };
                googleMapsURI?: string;
                nationalPhoneNumber?: string;
                reviews?: Array<{
                  rating?: number;
                  relativePublishTimeDescription?: string;
                  publishTime?: Date;
                  text?: string;
                  authorAttribution?: {
                    displayName?: string;
                    photoURI?: string;
                    uri?: string;
                  };
                }>;
                isOpen?: () => Promise<boolean | undefined>;
              }>;
            }>;
          };
        }
      ).Place;

      if (!PlaceClass?.searchByText) {
        if (!cancelled) {
          onPlaceLoadingRef.current(false);
          onPlaceErrorRef.current(
            'Layanan detail lokasi Google Maps belum tersedia pada versi ini.'
          );
          placeFetchedRef.current = true;
        }
        return Promise.resolve();
      }

      onPlaceLoadingRef.current(true);

      return PlaceClass.searchByText({
        textQuery: STUDIO_INFO.searchQuery,
        fields: [
          'id',
          'displayName',
          'formattedAddress',
          'location',
          'rating',
          'userRatingCount',
          'regularOpeningHours',
          'googleMapsURI',
          'nationalPhoneNumber',
          'reviews',
        ],
        language: 'id',
        region: 'ID',
        maxResultCount: 1,
      })
        .then(async (response) => {
          if (cancelled) return;
          const place = response?.places?.[0];
          if (!place || !place.location) {
            placeFetchedRef.current = true;
            onPlaceErrorRef.current(
              'Profil lokasi belum ditemukan otomatis. Anda tetap dapat membuka titik resmi melalui tombol Google Maps.'
            );
            onPlaceLoadingRef.current(false);
            return;
          }

          let openNow: boolean | null =
            typeof place.regularOpeningHours?.openNow === 'boolean'
              ? place.regularOpeningHours.openNow
              : null;

          if (openNow === null && typeof place.isOpen === 'function') {
            try {
              const check = await place.isOpen();
              if (typeof check === 'boolean') openNow = check;
            } catch {
              openNow = null;
            }
          }

          const mappedReviews: GooglePlaceReview[] = (place.reviews ?? []).map(
            (r) => ({
              authorName: r.authorAttribution?.displayName || 'Pengguna Google',
              authorPhotoUrl: r.authorAttribution?.photoURI,
              authorUri: r.authorAttribution?.uri,
              rating: typeof r.rating === 'number' ? r.rating : 5,
              relativeTimeDescription: r.relativePublishTimeDescription || '',
              publishTime:
                r.publishTime instanceof Date
                  ? r.publishTime.toISOString()
                  : undefined,
              text: typeof r.text === 'string' ? r.text : '',
            })
          );

          const coords = {
            lat: place.location.lat(),
            lng: place.location.lng(),
          };

          const summary: GooglePlaceSummary = {
            placeId: place.id || '',
            displayName: place.displayName || STUDIO_INFO.name,
            formattedAddress: place.formattedAddress || STUDIO_INFO.address,
            location: coords,
            rating: typeof place.rating === 'number' ? place.rating : null,
            userRatingCount:
              typeof place.userRatingCount === 'number'
                ? place.userRatingCount
                : null,
            openNow,
            weekdayDescriptions:
              place.regularOpeningHours?.weekdayDescriptions ?? [],
            googleMapsURI: place.googleMapsURI || null,
            nationalPhoneNumber: place.nationalPhoneNumber || null,
            reviews: mappedReviews,
          };

          placeFetchedRef.current = true;
          onPlaceResolvedRef.current(summary);
          onPlaceLoadingRef.current(false);
          if (map) {
            map.panTo(coords);
            map.setZoom(16);
          }
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          placeFetchedRef.current = true;
          const isQuota = checkAndEmitGmpQuotaError(err);
          onPlaceErrorRef.current(
            isQuota
              ? 'Kuota Google Maps sedang tercapai sehingga rating dan ulasan Google sementara tidak dimuat.'
              : 'Detail rating dan ulasan Google belum dapat dimuat saat ini.'
          );
          onPlaceLoadingRef.current(false);
        });
    };

    if (!placeInFlightRef.current) {
      placeInFlightRef.current = runPlaceLookup();
    }

    return () => {
      cancelled = true;
    };
  }, [map, placesLib]);

  // 2. Compute route with modern Route.computeRoutes()
  const destKey = destination ? `${destination.lat},${destination.lng}` : '';
  const originKey = origin ? `${origin.lat},${origin.lng}` : '';

  useEffect(() => {
    if (!map || !originKey || !destKey) {
      clearPolylines();
      onRouteStatusRef.current({ status: 'idle', summary: null, error: null });
      lastRouteKeyRef.current = null;
      return;
    }

    if (!routesLib || !coreLib) return;

    const requestKey = `${originKey}|${destKey}|${travelMode}|${routeTriggerVersion}`;
    if (lastRouteKeyRef.current === requestKey) return;

    let cancelled = false;

    const runRoute = () => {
      const RouteClass = (
        routesLib as unknown as {
          Route?: {
            computeRoutes: (req: Record<string, unknown>) => Promise<{
              routes?: Array<{
                distanceMeters?: number;
                durationMillis?: number;
                path?: google.maps.LatLng[];
                legs?: Array<{
                  distanceMeters?: number;
                  durationMillis?: number;
                  steps?: Array<{
                    instructions?: string;
                    maneuver?: string;
                    localizedValues?: {
                      distance?: string;
                      staticDuration?: string;
                    };
                  }>;
                }>;
                createPolylines?: (
                  opts?: Record<string, unknown>
                ) => google.maps.Polyline[];
              }>;
            }>;
          };
        }
      ).Route;

      if (!RouteClass?.computeRoutes) {
        if (!cancelled) {
          lastRouteKeyRef.current = requestKey;
          onRouteStatusRef.current({
            status: 'error',
            summary: null,
            error:
              'Layanan rute interaktif belum tersedia. Gunakan tombol Buka di Google Maps.',
          });
        }
        return Promise.resolve();
      }

      const [oLat, oLng] = originKey.split(',').map(Number);
      const [dLat, dLng] = destKey.split(',').map(Number);

      clearPolylines();
      onRouteStatusRef.current({ status: 'loading', summary: null, error: null });

      return RouteClass.computeRoutes({
        origin: { lat: oLat, lng: oLng },
        destination: { lat: dLat, lng: dLng },
        travelMode,
        fields: ['path', 'legs', 'distanceMeters', 'durationMillis'],
        language: 'id',
      })
        .then((res) => {
          if (cancelled) return;
          lastRouteKeyRef.current = requestKey;
          const route = res?.routes?.[0];
          if (!route) {
            onRouteStatusRef.current({
              status: 'error',
              summary: null,
              error:
                'Rute untuk moda perjalanan ini tidak ditemukan. Coba pilih moda Mobil atau buka di Google Maps.',
            });
            return;
          }

          // Render route polyline via modern createPolylines()
          if (typeof route.createPolylines === 'function') {
            const lines = route.createPolylines({
              polylineOptions: {
                strokeColor: '#1E40AF',
                strokeOpacity: 0.9,
                strokeWeight: 5,
              },
            });
            lines.forEach((line) => line.setMap(map));
            polylinesRef.current = lines;
          }

          // Fit bounds to route path
          if (route.path && route.path.length > 0) {
            const bounds = new coreLib.LatLngBounds();
            route.path.forEach((pt) => bounds.extend(pt));
            map.fitBounds(bounds, 56);
          } else {
            const bounds = new coreLib.LatLngBounds();
            bounds.extend({ lat: oLat, lng: oLng });
            bounds.extend({ lat: dLat, lng: dLng });
            map.fitBounds(bounds, 56);
          }

          const firstLeg = route.legs?.[0];
          const distanceMeters =
            typeof route.distanceMeters === 'number'
              ? route.distanceMeters
              : firstLeg?.distanceMeters ?? 0;
          const durationMillis =
            typeof route.durationMillis === 'number'
              ? route.durationMillis
              : firstLeg?.durationMillis ?? 0;

          const steps: RouteStepInfo[] = (firstLeg?.steps ?? [])
            .map((step) => ({
              instructions: step.instructions || '',
              distanceText: step.localizedValues?.distance || '',
              durationText: step.localizedValues?.staticDuration || '',
              maneuver: step.maneuver,
            }))
            .filter((s) => s.instructions.trim().length > 0);

          onRouteStatusRef.current({
            status: 'ready',
            summary: {
              distanceMeters,
              durationSeconds: durationMillis / 1000,
              steps,
            },
            error: null,
          });
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          lastRouteKeyRef.current = requestKey;
          const isQuota = checkAndEmitGmpQuotaError(err);
          onRouteStatusRef.current({
            status: 'error',
            summary: null,
            error: isQuota
              ? 'Kuota Google Maps sedang penuh. Gunakan tombol Buka di Google Maps untuk navigasi langsung.'
              : 'Rute belum dapat dihitung untuk titik asal atau moda ini. Coba ganti moda ke Mobil atau buka langsung di Google Maps.',
          });
        });
    };

    if (routeInFlightRef.current?.key !== requestKey) {
      routeInFlightRef.current = { key: requestKey, promise: runRoute() };
    }

    return () => {
      cancelled = true;
    };
  }, [
    map,
    routesLib,
    coreLib,
    originKey,
    destKey,
    travelMode,
    routeTriggerVersion,
    clearPolylines,
  ]);

  useEffect(() => {
    return () => {
      clearPolylines();
    };
  }, [clearPolylines]);

  return null;
}

export function RouteSection({
  placeData,
  placeLoading,
  placeError,
  onPlaceResolved,
  onPlaceError,
  onPlaceLoadingChange,
}: RouteSectionProps) {
  const [origin, setOrigin] = useState<OriginPoint | null>(null);
  const [travelMode, setTravelMode] = useState<TravelModeKey>('DRIVING');
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [routeTriggerVersion, setRouteTriggerVersion] = useState(0);

  const [routeStatus, setRouteStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>(
    'idle'
  );
  const [routeSummary, setRouteSummary] = useState<RouteSummaryState | null>(null);
  const [routeError, setRouteError] = useState<string | null>(null);

  const [studioMarkerRef, studioMarker] = useAdvancedMarkerRef();
  const [infoOpen, setInfoOpen] = useState(true);

  const destinationCoords = placeData?.location ?? null;
  const fallbackExternalUrl = buildExternalDirectionsUrl(
    destinationCoords,
    origin,
    travelMode,
    placeData?.googleMapsURI || STUDIO_INFO.googleMapsShortUrl
  );

  const handleRouteStatus = useCallback(
    (state: {
      status: 'idle' | 'loading' | 'ready' | 'error';
      summary: RouteSummaryState | null;
      error: string | null;
    }) => {
      setRouteStatus(state.status);
      setRouteSummary(state.summary);
      setRouteError(state.error);
    },
    []
  );

  const handleUseMyLocation = () => {
    setGeoError(null);
    if (!navigator.geolocation) {
      setGeoError(
        'Browser Anda tidak mendukung fitur lokasi GPS. Silakan ketik alamat asal secara manual.'
      );
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setOrigin({
          label: 'Lokasi saya saat ini',
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
        setRouteTriggerVersion((v) => v + 1);
        setLocating(false);
      },
      (err) => {
        setLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGeoError(
            'Izin lokasi ditolak. Aktifkan izin lokasi di browser atau ketik titik asal di kolom pencarian.'
          );
        } else {
          setGeoError(
            'Lokasi GPS belum dapat ditemukan. Silakan ketik nama tempat atau alamat awal Anda.'
          );
        }
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleOriginSelect = useCallback((selected: OriginPoint) => {
    setGeoError(null);
    setOrigin(selected);
    setRouteTriggerVersion((v) => v + 1);
  }, []);

  const handleClearOrigin = () => {
    setOrigin(null);
    setGeoError(null);
    setRouteSummary(null);
    setRouteError(null);
    setRouteStatus('idle');
  };

  return (
    <section
      id="lokasi"
      className="max-w-6xl mx-auto px-5 md:px-8 py-20 md:py-24 border-t border-[#E4E4E7]"
    >
      <div className="max-w-2xl mb-10">
        <p className="text-sm text-[#52525B] mb-2">Panduan kunjungan</p>
        <h2 className="font-display text-3xl md:text-4xl font-medium tracking-tight text-[#18181B]">
          Lokasi &amp; Rute Interaktif
        </h2>
        <p className="text-sm md:text-base text-[#52525B] mt-3 leading-relaxed">
          Hitung jarak dan petunjuk arah langsung dari posisi Anda menuju{' '}
          <strong className="font-semibold text-[#18181B]">
            {placeData?.displayName || STUDIO_INFO.name}
          </strong>{' '}
          di Belakang Pasar, Kasikan.
        </p>
      </div>

      {/* Equal-height 2-column split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 border border-[#E4E4E7] bg-white items-stretch">
        {/* Left: Interactive Google Map */}
        <div className="lg:col-span-7 min-h-[380px] lg:min-h-[560px] h-[420px] lg:h-auto relative border-b lg:border-b-0 lg:border-r border-[#E4E4E7] bg-[#EFEFED]">
          <GoogleMap
            defaultCenter={STUDIO_INFO.initialCameraCenter}
            defaultZoom={14}
            mapId="DEMO_MAP_ID"
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            gestureHandling="greedy"
            streetViewControl={false}
            mapTypeControl={false}
            fullscreenControl={true}
            className="w-full h-full"
          >
            <MapController
              onPlaceResolved={onPlaceResolved}
              onPlaceError={onPlaceError}
              onPlaceLoadingChange={onPlaceLoadingChange}
              destination={destinationCoords}
              origin={origin}
              travelMode={travelMode}
              routeTriggerVersion={routeTriggerVersion}
              onRouteStatus={handleRouteStatus}
            />

            {destinationCoords && (
              <>
                <AdvancedMarker
                  ref={studioMarkerRef}
                  position={destinationCoords}
                  title={placeData?.displayName || STUDIO_INFO.name}
                  onClick={() => setInfoOpen((prev) => !prev)}
                >
                  <Pin
                    background="#1E40AF"
                    borderColor="#FFFFFF"
                    glyphColor="#FFFFFF"
                  />
                </AdvancedMarker>
                {infoOpen && studioMarker && (
                  <InfoWindow
                    anchor={studioMarker}
                    onCloseClick={() => setInfoOpen(false)}
                  >
                    <div className="max-w-[220px] p-1 text-[#18181B]">
                      <p className="font-semibold text-sm leading-snug">
                        {placeData?.displayName || STUDIO_INFO.name}
                      </p>
                      <p className="text-xs text-[#52525B] mt-1 leading-relaxed">
                        {placeData?.formattedAddress || STUDIO_INFO.address}
                      </p>
                    </div>
                  </InfoWindow>
                )}
              </>
            )}

            {origin && (
              <AdvancedMarker
                position={{ lat: origin.lat, lng: origin.lng }}
                title={origin.label}
              >
                <Pin
                  background="#18181B"
                  borderColor="#FFFFFF"
                  glyphColor="#FFFFFF"
                />
              </AdvancedMarker>
            )}
          </GoogleMap>
        </div>

        {/* Right: Route Controls & Steps */}
        <div className="lg:col-span-5 p-6 md:p-7 flex flex-col gap-6">
          {/* Destination Details */}
          <div className="pb-5 border-b border-[#E4E4E7] space-y-2.5">
            <div className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-[#1E40AF] mt-0.5 shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#18181B]">
                  {placeData?.displayName || STUDIO_INFO.name}
                </p>
                <p className="text-xs text-[#52525B] leading-relaxed mt-0.5">
                  {placeData?.formattedAddress || STUDIO_INFO.address}
                </p>
              </div>
            </div>

            {placeData?.nationalPhoneNumber && (
              <div className="flex items-center gap-2.5 text-xs text-[#52525B]">
                <Phone className="w-4 h-4 shrink-0" />
                <a
                  href={`tel:${placeData.nationalPhoneNumber.replace(/\s+/g, '')}`}
                  className="font-mono tabular-nums text-[#18181B] hover:underline underline-offset-4"
                >
                  {placeData.nationalPhoneNumber}
                </a>
              </div>
            )}

            {placeData && placeData.weekdayDescriptions.length > 0 && (
              <details className="text-xs text-[#52525B] pt-1">
                <summary className="inline-flex items-center gap-2 cursor-pointer text-[#18181B] font-medium hover:text-[#1E40AF]">
                  <Clock className="w-4 h-4 shrink-0" />
                  <span>
                    Jam operasional
                    {placeData.openNow !== null && (
                      <>
                        <span aria-hidden="true"> · </span>
                        <span className="font-normal">
                          {placeData.openNow ? 'Sedang buka' : 'Sedang tutup'}
                        </span>
                      </>
                    )}
                  </span>
                </summary>
                <ul className="mt-2.5 pl-6 space-y-1 text-[#52525B]">
                  {placeData.weekdayDescriptions.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </details>
            )}

            {placeError && !placeLoading && (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 px-3 py-2">
                {placeError}
              </p>
            )}
          </div>

          {/* Origin Picker */}
          <div className="space-y-3">
            <p className="text-xs font-medium text-[#18181B]">Titik keberangkatan</p>
            <div className="border border-[#E4E4E7] bg-[#F8F8F7] px-2 py-1">
              <OriginAutocompleteInput onSelect={handleOriginSelect} />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={locating}
                onClick={handleUseMyLocation}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-[#18181B] text-white hover:bg-[#27272A] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-ring"
              >
                <Crosshair className="w-3.5 h-3.5" />
                {locating ? 'Mencari lokasi...' : 'Gunakan Lokasi Saya'}
              </button>

              {origin && (
                <button
                  type="button"
                  onClick={handleClearOrigin}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#52525B] border border-[#E4E4E7] bg-white hover:text-[#18181B] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-ring"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Hapus titik
                </button>
              )}
            </div>

            {origin && (
              <p className="text-xs text-[#52525B]">
                Asal: <span className="font-medium text-[#18181B]">{origin.label}</span>
              </p>
            )}
            {geoError && (
              <p role="alert" className="text-xs text-red-700 font-medium">
                {geoError}
              </p>
            )}
          </div>

          {/* Travel Mode Switcher */}
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#18181B]">Moda perjalanan</p>
            <div
              role="group"
              aria-label="Pilih moda perjalanan"
              className="grid grid-cols-3 gap-1 p-1 bg-[#EFEFED] border border-[#E4E4E7]"
            >
              {(
                [
                  { key: 'DRIVING', label: 'Mobil', icon: Car },
                  { key: 'TWO_WHEELER', label: 'Motor', icon: Bike },
                  { key: 'WALKING', label: 'Jalan Kaki', icon: Footprints },
                ] as const
              ).map(({ key, label, icon: Icon }) => {
                const active = travelMode === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTravelMode(key)}
                    className={`inline-flex items-center justify-center gap-1.5 py-2 px-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer focus-ring ${
                      active
                        ? 'bg-white text-[#18181B] shadow-xs'
                        : 'text-[#52525B] hover:text-[#18181B]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Route Summary & Steps */}
          <div className="flex-1 flex flex-col min-h-[140px]">
            {routeStatus === 'loading' && (
              <div className="p-4 border border-[#E4E4E7] bg-[#F8F8F7] text-xs text-[#52525B]">
                Menghitung rute terbaik menuju MR.G Studio Kasikan...
              </div>
            )}

            {routeStatus === 'error' && routeError && (
              <div className="p-4 border border-amber-200 bg-amber-50 text-xs text-amber-900 leading-relaxed">
                {routeError}
              </div>
            )}

            {routeStatus === 'idle' && (
              <div className="p-4 border border-[#E4E4E7] bg-[#F8F8F7] text-xs text-[#52525B] leading-relaxed flex items-start gap-2.5">
                <Navigation className="w-4 h-4 mt-0.5 shrink-0 text-[#52525B]" />
                <span>
                  Pilih lokasi asal melalui pencarian alamat atau tekan{' '}
                  <strong className="text-[#18181B]">Gunakan Lokasi Saya</strong> untuk menampilkan estimasi jarak, waktu tempuh, dan petunjuk belokan di peta.
                </span>
              </div>
            )}

            {routeStatus === 'ready' && routeSummary && (
              <div className="flex flex-col gap-4">
                <div className="grid grid-cols-2 border border-[#E4E4E7] bg-[#F8F8F7]">
                  <div className="p-3.5 border-r border-[#E4E4E7]">
                    <p className="text-xs text-[#52525B]">Estimasi waktu</p>
                    <p className="font-mono tabular-nums text-lg font-medium text-[#18181B] mt-0.5">
                      {formatDurationId(routeSummary.durationSeconds)}
                    </p>
                  </div>
                  <div className="p-3.5">
                    <p className="text-xs text-[#52525B]">Jarak tempuh</p>
                    <p className="font-mono tabular-nums text-lg font-medium text-[#18181B] mt-0.5">
                      {formatDistanceId(routeSummary.distanceMeters)}
                    </p>
                  </div>
                </div>

                {routeSummary.steps.length > 0 && (
                  <div className="max-h-48 overflow-y-auto border border-[#E4E4E7] divide-y divide-[#F4F4F5]">
                    {routeSummary.steps.map((step, idx) => (
                      <div key={idx} className="px-3.5 py-2.5 text-xs">
                        <div className="flex items-start gap-2.5">
                          <span className="font-mono tabular-nums text-[#71717A] shrink-0">
                            {idx + 1}.
                          </span>
                          <div className="min-w-0">
                            <p className="text-[#18181B] leading-snug">
                              {step.instructions}
                            </p>
                            {(step.distanceText || step.durationText) && (
                              <p className="font-mono tabular-nums text-[11px] text-[#71717A] mt-0.5">
                                {[step.distanceText, step.durationText]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Primary External Navigation CTA */}
          <a
            href={fallbackExternalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-auto inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium bg-[#1E40AF] text-white hover:bg-[#1E3A8A] transition-colors whitespace-nowrap focus-ring"
          >
            Buka Navigasi di Google Maps
            <ExternalLink className="w-4 h-4" />
          </a>
        </div>
      </div>
    </section>
  );
}
