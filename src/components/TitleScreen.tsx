import { Lock, Mic, Play, Shield, ShoppingBag, Users, KeyRound, CheckCircle2 } from 'lucide-react';
import { TITLE_HERO_IMAGE } from '../data/characters';
import type { GameProgress } from '../types/game';
import { TitleLockup } from './Icons';

interface TitleScreenProps {
  progress: GameProgress;
  canPlay: boolean;
  onStartRoster: () => void;
  onOpenAccess: (tab: 'buy' | 'code') => void;
  onOpenAdmin: () => void;
  onQuickPlay: () => void;
  onOpenHadithHistory: () => void;
}

export function TitleScreen({
  progress,
  canPlay,
  onStartRoster,
  onOpenAccess,
  onOpenAdmin,
  onQuickPlay,
  onOpenHadithHistory,
}: TitleScreenProps) {
  const totalScrolls = Object.values(progress.completedStages).reduce(
    (sum, arr) => sum + arr.length,
    0,
  );

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0F0D0C]">
      {/* Animated key art backdrop */}
      <img
        src={TITLE_HERO_IMAGE}
        alt="Pejuang Tanah Java key art"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover object-center animate-ken-burns"
      />

      {/* Measured contrast scrim keeping left negative space crisp */}
      <div className="absolute inset-0 bg-gradient-to-r from-[#0F0D0C]/92 via-[#0F0D0C]/58 to-[#0F0D0C]/18" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#0F0D0C]/90 via-transparent to-[#0F0D0C]/45" />

      {/* Minimal top-right access status text (zero pills) */}
      <div className="absolute top-4 right-5 z-20 flex items-center gap-4 text-xs sm:text-sm text-[#E7DDC7]">
        {canPlay ? (
          <span className="inline-flex items-center gap-1.5 text-[#7DD196] font-medium whitespace-nowrap">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {progress.adminTestMode ? 'Mode Uji Coba Admin' : 'Akses Penuh Aktif'}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-[#F0C96F] font-medium whitespace-nowrap">
            <Lock className="w-3.5 h-3.5 shrink-0" />
            Mode Pratinjau
          </span>
        )}
        <span aria-hidden="true" className="text-[#8C6A2B]">·</span>
        <span className="font-mono-tab text-[#C9BFA9] whitespace-nowrap">
          {totalScrolls}/50 Gulungan
        </span>
      </div>

      {/* Main focal cluster anchored in calm left space */}
      <main className="relative z-10 flex flex-col justify-center h-full px-6 sm:px-12 lg:px-20 max-w-2xl">
        <TitleLockup className="mb-3 -ml-1 sm:-ml-2" />

        <p className="text-sm sm:text-base text-[#DDD2BD] max-w-md leading-relaxed mb-7">
          Sepuluh pendekar elemen Nusantara bangkit merebut lima gulungan pusaka
          di setiap wilayah sebelum tanah Jawa kembali merdeka.
        </p>

        {/* Primary CTA */}
        <div className="flex flex-wrap items-center gap-3 mb-4">
          <button
            onClick={canPlay ? onQuickPlay : onStartRoster}
            className="inline-flex items-center justify-center gap-2.5 px-7 py-3.5 bg-gradient-to-b from-[#9E222D] to-[#6B121B] hover:from-[#B52A36] hover:to-[#7D1721] text-[#F5EFE2] font-semibold tracking-wide rounded-lg border border-[#D4A243]/80 shadow-[0_8px_28px_rgba(120,23,32,0.5)] transition-transform duration-150 active:scale-[0.98] whitespace-nowrap"
          >
            <Play className="w-4 h-4 fill-current shrink-0" />
            <span>{canPlay ? 'Lanjutkan Misi' : 'Lihat 10 Pejuang'}</span>
          </button>

          {canPlay && (
            <button
              onClick={onStartRoster}
              className="inline-flex items-center justify-center gap-2 px-5 py-3.5 bg-[#1A1614]/88 hover:bg-[#27201C] text-[#F0C96F] font-medium rounded-lg border border-[#D4A243]/45 transition-colors whitespace-nowrap"
            >
              <Users className="w-4 h-4 shrink-0" />
              <span>Pilih Pejuang</span>
            </button>
          )}
        </div>

        {/* Access purchase & redeem links when locked */}
        {!canPlay && (
          <div className="flex flex-wrap items-center gap-3 mb-6">
            <button
              onClick={() => onOpenAccess('buy')}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#1A1614]/90 hover:bg-[#27201C] text-[#F0C96F] text-sm font-medium rounded-lg border border-[#D4A243]/55 transition-colors whitespace-nowrap"
            >
              <ShoppingBag className="w-4 h-4 shrink-0" />
              <span>Beli Akses Game</span>
            </button>
            <button
              onClick={() => onOpenAccess('code')}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#1A1614]/85 hover:bg-[#27201C] text-[#E7DDC7] text-sm font-medium rounded-lg border border-white/15 transition-colors whitespace-nowrap"
            >
              <KeyRound className="w-4 h-4 shrink-0" />
              <span>Masukkan Kode Akses</span>
            </button>
          </div>
        )}

        {/* Single flat control hint line */}
        <p className="text-xs text-[#B7AB93] tracking-wide">
          WASD Gerak · J Serang · K Serbu · L Jurus · U Ultimate · Shift Dash · Space Lompat
        </p>
      </main>

      {/* Subtle corner admin & offline hadith buttons */}
      <div className="absolute bottom-3 right-4 z-20 flex items-center gap-2 safe-pad-bottom safe-pad-x">
        <button
          onClick={onOpenHadithHistory}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] text-[#C9BFA9] hover:text-[#F0C96F] transition-colors rounded whitespace-nowrap"
          aria-label="Rekaman Hadis"
        >
          <Mic className="w-3.5 h-3.5 shrink-0" />
          <span>Rekaman Hadis</span>
        </button>
        <button
          onClick={onOpenAdmin}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] text-[#9E927B] hover:text-[#F0C96F] transition-colors rounded whitespace-nowrap"
          aria-label="Login Admin"
        >
          <Shield className="w-3.5 h-3.5 shrink-0" />
          <span>Login Admin</span>
        </button>
      </div>

      {/* Subtle bottom-left credit line */}
      <div className="hidden sm:block absolute bottom-3 left-6 z-10 text-[11px] text-[#8A7F6B]">
        Edisi Nusantara · 10 Karakter · 50 Misi
      </div>
    </div>
  );
}
