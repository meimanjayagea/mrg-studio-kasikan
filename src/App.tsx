import { useCallback, useEffect, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { ArrowRight, Camera, ExternalLink } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { PortfolioSection } from './components/PortfolioSection';
import { QuotaBanner } from './components/QuotaBanner';
import { ReviewsSection } from './components/ReviewsSection';
import { RouteSection } from './components/RouteSection';
import { STUDIO_INFO, STUDIO_SERVICES } from './data/studio';
import type { GooglePlaceSummary } from './lib/gmp';

function HeroStudioVisual() {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div className="w-full h-full min-h-[300px] bg-[#ECECEA] flex flex-col items-center justify-center text-[#52525B] p-8 text-center">
        <Camera className="w-8 h-8 mb-3 opacity-60" />
        <p className="font-display text-lg text-[#18181B]">{STUDIO_INFO.name}</p>
      </div>
    );
  }

  return (
    <img
      src={STUDIO_INFO.heroImage}
      alt="Interior MR.G Studio Kasikan dengan pencahayaan alami"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-full h-full object-cover"
    />
  );
}

export default function App() {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  const [placeData, setPlaceData] = useState<GooglePlaceSummary | null>(null);
  const [placeLoading, setPlaceLoading] = useState(Boolean(apiKey));
  const [placeError, setPlaceError] = useState<string | null>(
    apiKey ? null : 'Kunci Google Maps belum aktif.'
  );

  useEffect(() => {
    const handleQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuota);
  }, []);

  const handlePlaceResolved = useCallback((place: GooglePlaceSummary) => {
    setPlaceData(place);
    setPlaceError(null);
  }, []);

  const handlePlaceError = useCallback((message: string) => {
    setPlaceError(message);
  }, []);

  const handlePlaceLoadingChange = useCallback((loading: boolean) => {
    setPlaceLoading(loading);
  }, []);

  const ratingValue =
    placeData?.rating !== null && placeData?.rating !== undefined
      ? `${placeData.rating.toFixed(1).replace('.', ',')} / 5`
      : placeLoading
        ? 'Memuat...'
        : 'Lihat di Maps';

  const statusValue =
    placeData?.openNow === true
      ? 'Sedang buka'
      : placeData?.openNow === false
        ? 'Sedang tutup'
        : placeLoading
          ? 'Memuat...'
          : 'Lihat jadwal';

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-[#F8F8F7] text-[#18181B] flex flex-col">
        <QuotaBanner
          visible={quotaExceeded}
          onDismiss={() => setQuotaExceeded(false)}
        />

        <Header />

        <main className="flex-1">
          {/* Hero Split Section */}
          <section
            id="beranda"
            className="max-w-6xl mx-auto px-5 md:px-8 pt-10 pb-14 md:pt-14 md:pb-20"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
              <div className="lg:col-span-5 flex flex-col justify-between py-2">
                <div>
                  <p className="text-sm text-[#52525B] mb-4">
                    Belakang Pasar, Kasikan
                    <span aria-hidden="true"> · </span>
                    Tapung Hulu, Riau
                  </p>
                  <h1 className="font-display text-4xl sm:text-5xl font-medium tracking-tight leading-[1.1] text-[#18181B]">
                    MR.G Studio Kasikan
                  </h1>
                  <p className="text-base text-[#52525B] leading-relaxed mt-5 max-w-[42ch]">
                    Ruang foto dan videografi untuk mengabadikan potret keluarga, pernikahan, wisuda, serta visual produk lokal di Kabupaten Kampar.
                  </p>
                </div>

                <div className="mt-8 pt-6 border-t border-[#E4E4E7] flex flex-wrap items-center gap-4">
                  <a
                    href="#lokasi"
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium bg-[#1E40AF] text-white hover:bg-[#1E3A8A] transition-colors whitespace-nowrap shrink-0 focus-ring"
                  >
                    Cari Rute ke Studio
                    <ArrowRight className="w-4 h-4" />
                  </a>
                  <a
                    href="#ulasan"
                    className="text-sm font-medium text-[#18181B] hover:text-[#1E40AF] underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 focus-ring"
                  >
                    Baca ulasan
                  </a>
                </div>
              </div>

              <div className="lg:col-span-7 border border-[#E4E4E7] bg-white overflow-hidden aspect-[16/10] lg:aspect-auto lg:min-h-[420px]">
                <HeroStudioVisual />
              </div>
            </div>

            {/* Full-width 4-column summary strip directly BELOW the split hero */}
            <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 border border-[#E4E4E7] bg-white">
              <div className="p-5 border-b lg:border-b-0 border-r border-[#E4E4E7]">
                <p className="text-xs text-[#52525B]">Rating Google</p>
                <p className="font-mono tabular-nums text-lg font-medium text-[#18181B] mt-1">
                  {ratingValue}
                </p>
              </div>
              <div className="p-5 border-b lg:border-b-0 lg:border-r border-[#E4E4E7]">
                <p className="text-xs text-[#52525B]">Status Studio</p>
                <p className="text-lg font-medium text-[#18181B] mt-1">
                  {statusValue}
                </p>
              </div>
              <div className="p-5 border-r border-[#E4E4E7]">
                <p className="text-xs text-[#52525B]">Layanan Utama</p>
                <p className="text-lg font-medium text-[#18181B] mt-1">
                  Foto &amp; Videografi
                </p>
              </div>
              <div className="p-5">
                <p className="text-xs text-[#52525B]">Wilayah</p>
                <p className="text-lg font-medium text-[#18181B] mt-1">
                  Kampar, Riau 28464
                </p>
              </div>
            </div>
          </section>

          {/* Editorial Numbered Services Section */}
          <section
            id="layanan"
            className="max-w-6xl mx-auto px-5 md:px-8 py-20 md:py-24 border-t border-[#E4E4E7]"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12">
              <div className="lg:col-span-4">
                <p className="text-sm text-[#52525B] mb-2">Layanan studio</p>
                <h2 className="font-display text-3xl md:text-4xl font-medium tracking-tight text-[#18181B]">
                  Dokumentasi Bersih &amp; Terarah
                </h2>
                <p className="text-sm text-[#52525B] leading-relaxed mt-4">
                  Layanan foto dan videografi dirancang untuk kebutuhan personal, keluarga, maupun usaha lokal di sekitar Kasikan dan Tapung Hulu.
                </p>
              </div>

              <div className="lg:col-span-8 divide-y divide-[#E4E4E7] border-t border-b border-[#E4E4E7]">
                {STUDIO_SERVICES.map((service) => (
                  <div
                    key={service.number}
                    className="py-6 flex flex-col sm:flex-row sm:items-baseline gap-3 sm:gap-8"
                  >
                    <span className="font-mono tabular-nums text-sm text-[#71717A] shrink-0 w-8">
                      {service.number}
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-lg font-semibold text-[#18181B]">
                        {service.title}
                      </h3>
                      <p className="text-sm text-[#52525B] leading-relaxed mt-2">
                        {service.description}
                      </p>
                      <p className="text-xs text-[#71717A] mt-3">
                        {service.deliverables}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Portfolio Bento Gallery & Lightbox */}
          <PortfolioSection />

          {/* Dual Reviews (Live Google + Persistent Firestore) */}
          <ReviewsSection
            placeData={placeData}
            placeLoading={placeLoading}
            placeError={placeError}
          />

          {/* Interactive Google Map & Route Planner */}
          {apiKey ? (
            <APIProvider
              apiKey={apiKey}
              language="id"
              region="ID"
              version="weekly"
            >
              <RouteSection
                placeData={placeData}
                placeLoading={placeLoading}
                placeError={placeError}
                onPlaceResolved={handlePlaceResolved}
                onPlaceError={handlePlaceError}
                onPlaceLoadingChange={handlePlaceLoadingChange}
              />
            </APIProvider>
          ) : (
            <section
              id="lokasi"
              className="max-w-6xl mx-auto px-5 md:px-8 py-20 border-t border-[#E4E4E7]"
            >
              <div className="bg-white border border-[#E4E4E7] p-8 max-w-2xl">
                <h2 className="font-display text-2xl font-medium text-[#18181B]">
                  Lokasi MR.G Studio Kasikan
                </h2>
                <p className="text-sm text-[#52525B] mt-2 leading-relaxed">
                  {STUDIO_INFO.address}
                </p>
                <a
                  href={STUDIO_INFO.googleMapsShortUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#1E40AF] text-white hover:bg-[#1E3A8A] transition-colors"
                >
                  Buka di Google Maps
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>
            </section>
          )}
        </main>

        {/* Quiet Editorial Footer */}
        <footer className="border-t border-[#E4E4E7] bg-white">
          <div className="max-w-6xl mx-auto px-5 md:px-8 py-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <p className="font-display text-lg font-medium text-[#18181B]">
                {STUDIO_INFO.name}
              </p>
              <p className="text-xs text-[#52525B] mt-1">{STUDIO_INFO.address}</p>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#52525B]">
              <a
                href={placeData?.googleMapsURI || STUDIO_INFO.googleMapsShortUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#18181B] underline underline-offset-4"
              >
                Google Maps
              </a>
              <a
                href="https://maps.google.com/help/terms_maps/"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#18181B] hover:underline underline-offset-4"
              >
                Ketentuan Google Maps
              </a>
              <a
                href="https://policies.google.com/privacy"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#18181B] hover:underline underline-offset-4"
              >
                Kebijakan Privasi
              </a>
              <span className="text-[#71717A]">© 2026 MR.G Studio Kasikan</span>
            </div>
          </div>
        </footer>
      </div>
    </ErrorBoundary>
  );
}
