import { BookOpen, CheckCircle2, Clock, Compass, KeyRound, Lock, Maximize2, Minimize2, Play, Shield, ShoppingBag, Users, Wifi } from 'lucide-react';
import { TITLE_HERO_IMAGE } from '../data/characters';
import type { GameProgress } from '../types/game';
import { TitleLockup } from './Icons';

interface TitleScreenProps {
  progress: GameProgress;
  canPlay: boolean;
  isTrial: boolean;
  isFullscreen: boolean;
  trialMinutes?: number;
  announcement?: string;
  maintenanceMode?: boolean;
  onToggleFullscreen: () => void;
  onStartTrial: () => void;
  onStartRoster: () => void;
  onOpenAccess: (tab: 'buy' | 'code') => void;
  onOpenAdmin: () => void;
  onQuickPlay: () => void;
  onOpenBranchMap?: () => void;
  onOpenCoop?: () => void;
  onOpenHadithHistory: () => void;
}

function fmtTrial(sec: number): string {
  const m = Math.floor(Math.max(0, sec) / 60);
  const s = Math.floor(Math.max(0, sec) % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function TitleScreen({
  progress,
  canPlay,
  isTrial,
  isFullscreen,
  trialMinutes = 15,
  announcement = '',
  maintenanceMode = false,
  onToggleFullscreen,
  onStartTrial,
  onStartRoster,
  onOpenAccess,
  onOpenAdmin,
  onQuickPlay,
  onOpenBranchMap,
  onOpenCoop,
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

      {/* Compact top-right access status + fullscreen button */}
      <div className="absolute top-2.5 right-3 sm:top-4 sm:right-5 z-20 flex items-center gap-2 sm:gap-3 text-[11px] sm:text-sm text-[#E7DDC7] safe-pad-top safe-pad-x">
        {isTrial ? (
          <span className="inline-flex items-center gap-1 text-[#7DD196] font-medium whitespace-nowrap font-mono-tab">
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span>{fmtTrial(progress.trialRemainingSec)}</span>
          </span>
        ) : canPlay ? (
          <span className="inline-flex items-center gap-1 text-[#7DD196] font-medium whitespace-nowrap">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">{progress.adminTestMode ? 'Mode Admin' : 'Akses Penuh'}</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-[#F0C96F] font-medium whitespace-nowrap">
            <Lock className="w-3 h-3 shrink-0" />
            <span>{progress.trialExhausted ? 'Uji Coba Habis' : 'Pratinjau'}</span>
          </span>
        )}
        <span aria-hidden="true" className="text-[#8C6A2B]">·</span>
        <span className="font-mono-tab text-[#C9BFA9] whitespace-nowrap">
          {totalScrolls}/50
        </span>
        <button
          onClick={onToggleFullscreen}
          className="p-1.5 rounded-lg bg-[#0F0D0C]/70 border border-white/15 text-[#E7DDC7] hover:text-[#F0C96F]"
          aria-label="Layar Penuh"
          title="Layar Penuh"
        >
          {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Main focal cluster scaled cleanly for portrait AND short landscape fullscreen */}
      <main className="relative z-10 flex flex-col justify-center h-full px-5 sm:px-10 lg:px-20 max-w-2xl safe-pad-x safe-pad-y">
        <TitleLockup className="mb-2 sm:mb-3 -ml-1 max-w-[270px] sm:max-w-[360px] lg:max-w-[460px] landscape:max-w-[250px] lg:landscape:max-w-[460px]" />

        <p className="text-xs sm:text-sm lg:text-base text-[#DDD2BD] max-w-md leading-relaxed mb-4 sm:mb-6 landscape:mb-3 landscape:text-xs landscape:max-w-sm lg:landscape:mb-6 lg:landscape:text-base">
          Sepuluh pendekar elemen Nusantara bangkit merebut lima gulungan pusaka
          di setiap wilayah.
        </p>

        {(announcement.trim() || maintenanceMode) && (
          <div className="mb-2.5 px-3 py-1.5 rounded-lg bg-[#1A1412]/88 border border-[#D4A243]/45 text-[11px] sm:text-xs text-[#F5E4B8] max-w-md">
            {maintenanceMode ? (
              <span className="font-semibold text-[#FFB4A2]">Sedang Perawatan · </span>
            ) : null}
            <span>{announcement.trim() || 'Game sedang diperbarui oleh Admin. Silakan coba kembali sebentar lagi.'}</span>
          </div>
        )}

        {/* Primary CTA */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3 mb-2.5 sm:mb-4 landscape:mb-2 lg:landscape:mb-4">
          {!canPlay && !progress.trialExhausted ? (
            <button
              onClick={onStartTrial}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 sm:px-7 sm:py-3.5 landscape:px-5 landscape:py-2 lg:landscape:px-7 lg:landscape:py-3.5 bg-gradient-to-b from-[#2E7D4F] to-[#1D5434] hover:from-[#37945E] hover:to-[#246941] text-[#F5EFE2] text-sm sm:text-base landscape:text-xs lg:landscape:text-base font-semibold tracking-wide rounded-lg border border-[#7DD196]/80 shadow-[0_8px_24px_rgba(46,125,79,0.45)] transition-transform duration-150 active:scale-[0.98] whitespace-nowrap"
            >
              <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>Uji Coba {trialMinutes} Menit</span>
            </button>
          ) : (
            <button
              onClick={canPlay ? onQuickPlay : onStartRoster}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 sm:px-7 sm:py-3.5 landscape:px-5 landscape:py-2 lg:landscape:px-7 lg:landscape:py-3.5 bg-gradient-to-b from-[#9E222D] to-[#6B121B] hover:from-[#B52A36] hover:to-[#7D1721] text-[#F5EFE2] text-sm sm:text-base landscape:text-xs lg:landscape:text-base font-semibold tracking-wide rounded-lg border border-[#D4A243]/80 shadow-[0_8px_28px_rgba(120,23,32,0.5)] transition-transform duration-150 active:scale-[0.98] whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current shrink-0" />
              <span>{canPlay ? 'Lanjutkan Misi' : 'Lihat 10 Pejuang'}</span>
            </button>
          )}

          {(canPlay || !progress.trialExhausted) && (
            <button
              onClick={onStartRoster}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 sm:px-5 sm:py-3.5 landscape:px-4 landscape:py-2 lg:landscape:px-5 lg:landscape:py-3.5 bg-[#1A1614]/88 hover:bg-[#27201C] text-[#F0C96F] text-sm landscape:text-xs lg:landscape:text-sm font-medium rounded-lg border border-[#D4A243]/45 transition-colors whitespace-nowrap"
            >
              <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>Pilih Pejuang</span>
            </button>
          )}

          {onOpenBranchMap && (
            <button
              onClick={onOpenBranchMap}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 sm:px-5 sm:py-3.5 landscape:px-4 landscape:py-2 lg:landscape:px-5 lg:landscape:py-3.5 bg-[#1C2A21]/90 hover:bg-[#25382C] text-[#9AE6B4] text-sm landscape:text-xs lg:landscape:text-sm font-medium rounded-lg border border-[#63C282]/55 transition-colors whitespace-nowrap"
            >
              <Compass className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>Peta 5 Jalur</span>
            </button>
          )}

          {onOpenCoop && (
            <button
              onClick={onOpenCoop}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 sm:px-5 sm:py-3.5 landscape:px-4 landscape:py-2 lg:landscape:px-5 lg:landscape:py-3.5 bg-[#0F2230]/88 hover:bg-[#143044] text-[#7DD3FC] text-sm landscape:text-xs lg:landscape:text-sm font-medium rounded-lg border border-[#38BDF8]/50 transition-colors whitespace-nowrap"
            >
              <Wifi className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>Main Online (2P)</span>
            </button>
          )}
        </div>

        {/* Access purchase & redeem links when locked */}
        {!canPlay && (
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 mb-2 lg:mb-5">
            <button
              onClick={() => onOpenAccess('buy')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 sm:px-4 sm:py-2.5 landscape:py-1.5 lg:landscape:py-2.5 bg-[#1A1614]/90 hover:bg-[#27201C] text-[#F0C96F] text-xs sm:text-sm font-medium rounded-lg border border-[#D4A243]/55 transition-colors whitespace-nowrap"
            >
              <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
              <span>Beli Akses</span>
            </button>
            <button
              onClick={() => onOpenAccess('code')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 sm:px-4 sm:py-2.5 landscape:py-1.5 lg:landscape:py-2.5 bg-[#1A1614]/85 hover:bg-[#27201C] text-[#E7DDC7] text-xs sm:text-sm font-medium rounded-lg border border-white/15 transition-colors whitespace-nowrap"
            >
              <KeyRound className="w-3.5 h-3.5 shrink-0" />
              <span>Kode Akses</span>
            </button>
          </div>
        )}

        {/* Desktop-only control hint */}
        <p className="hidden lg:block text-xs text-[#B7AB93] tracking-wide">
          WASD Gerak · J Serang · K Serbu · L Jurus · U Ultimate · Shift Dash · Space Lompat
        </p>
      </main>

      {/* Compact corner buttons */}
      <div className="absolute bottom-2.5 right-3 sm:bottom-3 sm:right-4 z-20 flex items-center gap-2 safe-pad-bottom safe-pad-x">
        <button
          onClick={onOpenHadithHistory}
          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] text-[#C9BFA9] hover:text-[#F0C96F] transition-colors rounded whitespace-nowrap bg-[#0F0D0C]/55"
          aria-label="Riwayat Hadis"
        >
          <BookOpen className="w-3.5 h-3.5 shrink-0" />
          <span>Riwayat Hadis</span>
        </button>
        <button
          onClick={onOpenAdmin}
          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] text-[#9E927B] hover:text-[#F0C96F] transition-colors rounded whitespace-nowrap bg-[#0F0D0C]/55"
          aria-label="Login Admin"
        >
          <Shield className="w-3.5 h-3.5 shrink-0" />
          <span>Admin</span>
        </button>
      </div>

      {/* Subtle bottom-left credit line on desktop */}
      <div className="hidden lg:block absolute bottom-3 left-6 z-10 text-[11px] text-[#8A7F6B]">
        Edisi Nusantara · 10 Karakter · 50 Misi
      </div>
    </div>
  );
}
