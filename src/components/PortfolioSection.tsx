import { useEffect, useState } from 'react';
import { Camera, ChevronLeft, ChevronRight, X } from 'lucide-react';
import {
  PORTFOLIO_CATEGORIES,
  PORTFOLIO_ITEMS,
  type PortfolioCategory,
  type PortfolioItem,
} from '../data/studio';

function PortfolioImage({
  item,
  className,
}: {
  item: PortfolioItem;
  className: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#ECECEA] text-[#52525B] p-6 text-center ${className}`}
      >
        <Camera className="w-7 h-7 mb-2 opacity-60" />
        <span className="text-sm font-medium text-[#18181B]">{item.title}</span>
      </div>
    );
  }

  return (
    <img
      src={item.image}
      alt={item.title}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover transition-transform duration-300 ease-out group-hover:scale-[1.02] ${className}`}
    />
  );
}

export function PortfolioSection() {
  const [activeCategory, setActiveCategory] = useState<PortfolioCategory>('Semua');
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  const filteredItems =
    activeCategory === 'Semua'
      ? PORTFOLIO_ITEMS
      : PORTFOLIO_ITEMS.filter((item) => item.category === activeCategory);

  const activeItem = selectedIndex !== null ? filteredItems[selectedIndex] : null;

  useEffect(() => {
    if (selectedIndex === null) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSelectedIndex(null);
      } else if (event.key === 'ArrowRight') {
        setSelectedIndex((idx) =>
          idx === null ? null : (idx + 1) % filteredItems.length
        );
      } else if (event.key === 'ArrowLeft') {
        setSelectedIndex((idx) =>
          idx === null ? null : (idx - 1 + filteredItems.length) % filteredItems.length
        );
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [selectedIndex, filteredItems.length]);

  const handleCategoryChange = (category: PortfolioCategory) => {
    setActiveCategory(category);
    setSelectedIndex(null);
  };

  return (
    <section
      id="portofolio"
      className="max-w-6xl mx-auto px-5 md:px-8 py-20 md:py-24 border-t border-[#E4E4E7]"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
        <div className="max-w-xl">
          <p className="text-sm text-[#52525B] mb-2">Contoh gaya visual</p>
          <h2 className="font-display text-3xl md:text-4xl font-medium tracking-tight text-[#18181B]">
            Portofolio &amp; Referensi Karya
          </h2>
          <p className="text-sm md:text-base text-[#52525B] mt-3 leading-relaxed">
            Ilustrasi arah estetika sesi foto dan video studio. Foto dapat diganti langsung dengan koleksi karya terbaru MR.G Studio Kasikan.
          </p>
        </div>

        {/* Interactive segmented filter buttons */}
        <div
          role="group"
          aria-label="Filter kategori portofolio"
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#EFEFED] border border-[#E4E4E7]"
        >
          {PORTFOLIO_CATEGORIES.map((category) => {
            const isActive = activeCategory === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => handleCategoryChange(category)}
                className={`px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-ring ${
                  isActive
                    ? 'bg-white text-[#18181B] shadow-xs'
                    : 'text-[#52525B] hover:text-[#18181B]'
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>
      </div>

      {/* Asymmetric bento gallery grid */}
      <div
        className={`grid gap-6 ${
          activeCategory === 'Semua'
            ? 'grid-cols-1 md:grid-cols-12'
            : 'grid-cols-1 md:grid-cols-2'
        }`}
      >
        {filteredItems.map((item, idx) => {
          const isLeadCard = activeCategory === 'Semua' && idx === 0;
          const isWideSecondary = activeCategory === 'Semua' && idx === 3;
          const spanClass =
            activeCategory === 'Semua'
              ? isLeadCard
                ? 'md:col-span-7 md:row-span-2'
                : isWideSecondary
                  ? 'md:col-span-12 lg:col-span-7'
                  : 'md:col-span-5'
              : 'md:col-span-1';

          const aspectClass =
            activeCategory === 'Semua' && isLeadCard
              ? 'aspect-[4/3] md:aspect-auto md:h-full md:min-h-[460px]'
              : activeCategory === 'Semua' && isWideSecondary
                ? 'aspect-[16/9]'
                : 'aspect-[4/3]';

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelectedIndex(idx)}
              className={`group text-left bg-white border border-[#E4E4E7] overflow-hidden flex flex-col cursor-pointer focus-ring ${spanClass}`}
            >
              <div className={`w-full overflow-hidden bg-[#ECECEA] flex-1 ${aspectClass}`}>
                <PortfolioImage item={item} className="w-full h-full" />
              </div>
              <div className="p-5 flex items-baseline justify-between gap-4 border-t border-[#E4E4E7]">
                <div className="min-w-0">
                  <h3 className="text-base font-semibold text-[#18181B] truncate">
                    {item.title}
                  </h3>
                  <p className="text-xs text-[#52525B] mt-1">
                    {item.category}
                    <span aria-hidden="true"> · </span>
                    {item.setting}
                  </p>
                </div>
                <span className="font-mono tabular-nums text-xs text-[#71717A] shrink-0">
                  {item.year}
                </span>
              </div>
            </button>
          );
        })}

        {activeCategory === 'Semua' && (
          <div className="md:col-span-12 lg:col-span-5 bg-white border border-[#E4E4E7] p-8 flex flex-col justify-between">
            <div>
              <p className="text-xs text-[#52525B] mb-3">Catatan sesi studio</p>
              <h3 className="font-display text-2xl font-medium text-[#18181B] leading-snug">
                Setiap sesi dimulai dari diskusi konsep dan pencahayaan.
              </h3>
              <p className="text-sm text-[#52525B] leading-relaxed mt-4">
                Baik untuk pemotretan indoor di studio Belakang Pasar Kasikan maupun liputan outdoor di sekitar Tapung Hulu, kami menyiapkan arah warna yang natural dan hasil siap cetak.
              </p>
            </div>
            <div className="pt-8 mt-8 border-t border-[#E4E4E7] flex items-center justify-between gap-4">
              <span className="text-xs text-[#52525B]">Ingin melihat lokasi studio?</span>
              <a
                href="#lokasi"
                className="text-sm font-medium text-[#1E40AF] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
              >
                Buka peta &amp; rute
              </a>
            </div>
          </div>
        )}
      </div>

      {/* Fullscreen Lightbox */}
      {activeItem && selectedIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeItem.title}
          onClick={() => setSelectedIndex(null)}
          className="fixed inset-0 z-50 bg-[#18181B]/90 backdrop-blur-xs flex items-center justify-center p-4 md:p-8"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white max-w-4xl w-full overflow-hidden border border-[#E4E4E7]"
          >
            <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-[#E4E4E7]">
              <div className="min-w-0">
                <p className="text-xs text-[#52525B]">
                  {activeItem.category}
                  <span aria-hidden="true"> · </span>
                  {activeItem.setting}
                  <span aria-hidden="true"> · </span>
                  <span className="font-mono tabular-nums">{activeItem.year}</span>
                </p>
                <h3 className="text-base font-semibold text-[#18181B] truncate">
                  {activeItem.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedIndex(null)}
                aria-label="Tutup tampilan penuh"
                className="p-2 text-[#18181B] hover:bg-[#F4F4F5] transition-colors cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="relative bg-[#18181B] aspect-[16/10] w-full flex items-center justify-center">
              <img
                src={activeItem.image}
                alt={activeItem.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
              {filteredItems.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedIndex(
                        (selectedIndex - 1 + filteredItems.length) %
                          filteredItems.length
                      )
                    }
                    aria-label="Foto sebelumnya"
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 bg-white/90 text-[#18181B] flex items-center justify-center hover:bg-white transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedIndex((selectedIndex + 1) % filteredItems.length)
                    }
                    aria-label="Foto berikutnya"
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 bg-white/90 text-[#18181B] flex items-center justify-center hover:bg-white transition-colors cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>

            <div className="px-5 py-4 text-sm text-[#52525B] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <p className="leading-relaxed">{activeItem.description}</p>
              <span className="font-mono tabular-nums text-xs text-[#71717A] shrink-0">
                {selectedIndex + 1} / {filteredItems.length}
              </span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
