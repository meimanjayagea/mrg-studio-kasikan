export interface GooglePlaceReview {
  authorName: string;
  authorPhotoUrl?: string;
  authorUri?: string;
  rating: number;
  relativeTimeDescription: string;
  publishTime?: string;
  text: string;
}

export interface GooglePlaceSummary {
  placeId: string;
  displayName: string;
  formattedAddress: string;
  location: { lat: number; lng: number };
  rating: number | null;
  userRatingCount: number | null;
  openNow: boolean | null;
  weekdayDescriptions: string[];
  googleMapsURI: string | null;
  nationalPhoneNumber: string | null;
  reviews: GooglePlaceReview[];
}

export function checkAndEmitGmpQuotaError(error: unknown): boolean {
  const raw =
    error instanceof Error
      ? `${error.name} ${error.message}`
      : typeof error === 'object' && error !== null
        ? JSON.stringify(error)
        : String(error);

  const upper = raw.toUpperCase();
  const isQuota =
    upper.includes('RESOURCE_EXHAUSTED') ||
    upper.includes('OVER_QUERY_LIMIT') ||
    upper.includes('QUOTA') ||
    upper.includes('429');

  if (isQuota) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
  return isQuota;
}

export function formatDistanceId(meters: number): string {
  if (!Number.isFinite(meters) || meters <= 0) return '—';
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }
  return `${(meters / 1000).toFixed(1).replace('.', ',')} km`;
}

export function formatDurationId(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '—';
  const totalMinutes = Math.max(1, Math.round(seconds / 60));
  if (totalMinutes < 60) {
    return `${totalMinutes} mnt`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins > 0 ? `${hours} jam ${mins} mnt` : `${hours} jam`;
}

export function buildExternalDirectionsUrl(
  destination: { lat: number; lng: number } | null,
  origin: { lat: number; lng: number } | null,
  travelMode: 'DRIVING' | 'TWO_WHEELER' | 'WALKING',
  fallbackShortUrl: string
): string {
  if (!destination) return fallbackShortUrl;
  const modeParam =
    travelMode === 'WALKING'
      ? 'walking'
      : travelMode === 'TWO_WHEELER'
        ? 'two-wheeler'
        : 'driving';
  const params = new URLSearchParams({
    api: '1',
    destination: `${destination.lat},${destination.lng}`,
    travelmode: modeParam,
  });
  if (origin) {
    params.set('origin', `${origin.lat},${origin.lng}`);
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}
