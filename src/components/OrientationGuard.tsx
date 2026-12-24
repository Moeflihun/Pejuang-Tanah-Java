import { Maximize2, RotateCcw } from 'lucide-react';

interface OrientationGuardProps {
  onRequestLandscape: () => void;
}

export function OrientationGuard({ onRequestLandscape }: OrientationGuardProps) {
  return (
    <div className="fixed inset-0 z-50 flex md:hidden flex-col items-center justify-center bg-[#0F0D0C] text-center p-8 portrait:flex landscape:hidden">
      <div className="w-16 h-16 rounded-2xl border border-[#D4A243]/70 bg-[#1B1412] flex items-center justify-center mb-5">
        <RotateCcw className="w-8 h-8 text-[#F0C96F]" />
      </div>
      <h2 className="font-display text-2xl font-bold text-[#F0C96F] mb-2">
        Putar HP Anda
      </h2>
      <p className="text-sm text-[#D6CBB3] max-w-xs mb-6 leading-relaxed">
        Putar HP Anda ke posisi mendatar (Landscape) agar pertarungan dan tombol
        sentuh tampil maksimal seperti game konsol.
      </p>
      <button
        onClick={onRequestLandscape}
        className="inline-flex items-center gap-2 px-5 py-3 bg-[#8F1D26] text-[#F5EFE2] font-semibold rounded-lg border border-[#F0C96F]/70"
      >
        <Maximize2 className="w-4 h-4 shrink-0" />
        <span>Aktifkan Layar Penuh Landscape</span>
      </button>
    </div>
  );
}
