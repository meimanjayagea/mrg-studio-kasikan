export const STUDIO_INFO = {
  name: 'MR.G Studio Kasikan',
  shortName: 'MR.G Studio',
  address: 'Belakang Pasar, Kasikan, Kec. Tapung Hulu, Kabupaten Kampar, Riau 28464',
  areaShort: 'Belakang Pasar, Kasikan · Tapung Hulu',
  googleMapsShortUrl: 'https://maps.app.goo.gl/XoS5PMEd33yMvPoCA?g_st=ac',
  searchQuery: 'MR.G Studio Kasikan, Belakang Pasar, Kasikan, Tapung Hulu, Kampar, Riau 28464',
  // Approximate camera center for Kasikan, Tapung Hulu while live Place API resolves exact coordinates
  initialCameraCenter: { lat: 0.653, lng: 100.785 },
  heroImage: '/src/assets/images/hero_studio_interior_1798450367776.jpg',
} as const;

export interface StudioService {
  number: string;
  title: string;
  description: string;
  deliverables: string;
}

export const STUDIO_SERVICES: StudioService[] = [
  {
    number: '01.',
    title: 'Sesi Potret & Keluarga',
    description:
      'Pemotretan studio dengan pencahayaan lembut dan latar bersih untuk profil profesional, foto pasangan, hingga potret keluarga lintas generasi.',
    deliverables: 'Sesi studio · Pengarahan pose · Retouch natural',
  },
  {
    number: '02.',
    title: 'Pernikahan & Prewedding',
    description:
      'Dokumentasi foto dan video sinematik untuk momen akad, resepsi, maupun sesi luar ruang dengan warna hangat dan abadi.',
    deliverables: 'Tim foto & video · Album cetak · Video highlight',
  },
  {
    number: '03.',
    title: 'Wisuda & Dokumentasi Acara',
    description:
      'Abadikan pencapaian kelulusan, syukuran, dan acara komunitas di sekitar Kasikan dan Tapung Hulu dengan proses cepat dan rapi.',
    deliverables: 'Indoor & outdoor · File resolusi penuh · Opsi cetak bingkai',
  },
  {
    number: '04.',
    title: 'Foto Produk & Video Promosi',
    description:
      'Visual katalog yang tajam dan bersih untuk pelaku UMKM lokal, kuliner, busana, maupun kebutuhan konten media sosial bisnis.',
    deliverables: 'Konsep tata cahaya · Foto katalog · Video pendek vertikal',
  },
];

export type PortfolioCategory = 'Semua' | 'Potret' | 'Pernikahan' | 'Wisuda' | 'Produk';

export interface PortfolioItem {
  id: string;
  title: string;
  category: Exclude<PortfolioCategory, 'Semua'>;
  image: string;
  year: string;
  setting: string;
  description: string;
  featured?: boolean;
}

export const PORTFOLIO_CATEGORIES: PortfolioCategory[] = [
  'Semua',
  'Potret',
  'Pernikahan',
  'Wisuda',
  'Produk',
];

export const PORTFOLIO_ITEMS: PortfolioItem[] = [
  {
    id: 'prewedding-taman',
    title: 'Sesi Prewedding Pagi',
    category: 'Pernikahan',
    image: '/src/assets/images/portfolio_prewedding_1798450367868.jpg',
    year: '2026',
    setting: 'Outdoor · Cahaya alami',
    description:
      'Ilustrasi gaya fotografi prewedding editorial dengan palet warna netral hangat dan komposisi candid di ruang terbuka.',
    featured: true,
  },
  {
    id: 'potret-studio',
    title: 'Potret Editorial Studio',
    category: 'Potret',
    image: '/src/assets/images/portfolio_portrait_1798450369815.jpg',
    year: '2026',
    setting: 'Indoor · Softbox & jendela',
    description:
      'Ilustrasi hasil potret profesional dengan pencahayaan sisi lembut di atas latar kertas abu hangat.',
  },
  {
    id: 'wisuda-arsitektur',
    title: 'Potret Wisuda Klasik',
    category: 'Wisuda',
    image: '/src/assets/images/portfolio_graduation_1798450369186.jpg',
    year: '2026',
    setting: 'Outdoor · Arsitektur terang',
    description:
      'Ilustrasi dokumentasi wisuda berkonsep bersih dan berwibawa untuk dikenang bersama keluarga.',
  },
  {
    id: 'produk-katalog',
    title: 'Katalog Produk & Kemasan',
    category: 'Produk',
    image: '/src/assets/images/portfolio_product_1798450370353.jpg',
    year: '2026',
    setting: 'Studio tabletop · Cahaya alami',
    description:
      'Ilustrasi foto produk komersial dengan bayangan jendela halus untuk tampilan katalog brand lokal.',
  },
];
