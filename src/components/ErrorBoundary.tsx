import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'Terjadi kendala saat menampilkan halaman.',
    };
  }

  componentDidCatch(error: Error): void {
    console.error('Application boundary caught error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8F8F7] text-[#18181B] flex items-center justify-center px-6">
          <div className="max-w-md w-full bg-white border border-[#E4E4E7] p-8">
            <h1 className="font-display text-2xl font-medium mb-3">
              Halaman mengalami gangguan
            </h1>
            <p className="text-sm text-[#52525B] leading-relaxed mb-6">
              Terjadi kesalahan teknis sementara. Silakan muat ulang halaman untuk mencoba lagi.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 text-sm font-medium bg-[#1E40AF] text-white hover:bg-[#1E3A8A] transition-colors cursor-pointer"
            >
              Muat Ulang Halaman
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
