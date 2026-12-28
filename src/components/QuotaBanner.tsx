import { X } from 'lucide-react';

interface QuotaBannerProps {
  visible: boolean;
  onDismiss: () => void;
}

export function QuotaBanner({ visible, onDismiss }: QuotaBannerProps) {
  if (!visible) return null;

  return (
    <div
      role="alert"
      className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm sticky top-0 z-50 shadow-sm"
    >
      <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
        <span className="leading-snug">
          Google Maps Platform quota reached. If you are the app owner, visit{' '}
          <a
            href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
            target="_blank"
            rel="noopener noreferrer"
            className="underline font-semibold text-amber-950 hover:text-amber-800"
          >
            maps developer site
          </a>{' '}
          for instructions to update your account.
        </span>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Tutup peringatan kuota"
          className="p-1 text-amber-800 hover:text-amber-950 shrink-0 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
