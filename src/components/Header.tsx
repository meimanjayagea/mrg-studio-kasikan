import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { STUDIO_INFO } from '../data/studio';

const NAV_ITEMS = [
  { label: 'Layanan', href: '#layanan' },
  { label: 'Portofolio', href: '#portofolio' },
  { label: 'Ulasan', href: '#ulasan' },
  { label: 'Lokasi', href: '#lokasi' },
];

export function Header() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 bg-[#F8F8F7]/95 backdrop-blur-sm border-b border-[#E4E4E7]">
      <div className="max-w-6xl mx-auto px-5 md:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line brand wordmark */}
        <a
          href="#beranda"
          className="font-display text-xl font-medium tracking-tight text-[#18181B] whitespace-nowrap shrink-0 focus-ring"
        >
          {STUDIO_INFO.shortName}
        </a>

        {/* Zone 2: 4 concise single-line nav links */}
        <nav
          aria-label="Navigasi utama"
          className="hidden md:flex items-center gap-8 text-sm font-medium text-[#52525B]"
        >
          {NAV_ITEMS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="hover:text-[#18181B] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 focus-ring"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: 1 primary action + mobile drawer trigger */}
        <div className="flex items-center gap-3 shrink-0">
          <a
            href="#lokasi"
            className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-sm font-medium bg-[#1E40AF] text-white hover:bg-[#1E3A8A] transition-colors whitespace-nowrap shrink-0 focus-ring"
          >
            Cari Rute
          </a>
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label={menuOpen ? 'Tutup menu' : 'Buka menu'}
            aria-expanded={menuOpen}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 text-[#18181B] border border-[#E4E4E7] bg-white cursor-pointer focus-ring"
          >
            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {menuOpen && (
        <nav
          aria-label="Navigasi seluler"
          className="md:hidden border-t border-[#E4E4E7] bg-white px-5 py-4 flex flex-col gap-1"
        >
          {NAV_ITEMS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={() => setMenuOpen(false)}
              className="py-2.5 text-sm font-medium text-[#18181B] border-b border-[#F4F4F5] last:border-b-0"
            >
              {item.label}
            </a>
          ))}
          <a
            href="#lokasi"
            onClick={() => setMenuOpen(false)}
            className="mt-3 inline-flex items-center justify-center px-4 py-2.5 text-sm font-medium bg-[#1E40AF] text-white hover:bg-[#1E3A8A] transition-colors"
          >
            Cari Rute
          </a>
        </nav>
      )}
    </header>
  );
}
