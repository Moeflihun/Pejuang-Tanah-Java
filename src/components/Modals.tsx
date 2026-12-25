import { ArrowRight, BookOpen, Clock, Crown, Home, KeyRound, Play, RotateCcw, ScrollText, ShoppingBag, Sparkles, Trophy, Users } from 'lucide-react';
import { getWeaponForTier } from '../data/weapons';
import type { CharacterDefinition, GraphicsQuality, MissionDefinition } from '../types/game';

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function PauseModal({
  graphicsQuality,
  onChangeQuality,
  onOpenHadithHistory,
  onResume,
  onRestart,
  onRoster,
  onHome,
}: {
  graphicsQuality: GraphicsQuality;
  onChangeQuality: (q: GraphicsQuality) => void;
  onOpenHadithHistory: () => void;
  onResume: () => void;
  onRestart: () => void;
  onRoster: () => void;
  onHome: () => void;
}) {
  const qualityOptions: { id: GraphicsQuality; label: string }[] = [
    { id: 'hemat', label: 'Hemat' },
    { id: 'seimbang', label: 'Seimbang' },
    { id: 'tinggi', label: 'Tinggi' },
  ];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/74 p-2.5 sm:p-4 safe-pad-y safe-pad-x">
      <div className="w-full max-w-sm landscape:max-w-md max-h-[94dvh] flex flex-col rounded-2xl bg-[#161210] border border-[#D4A243]/55 overflow-hidden">
        <div className="batik-band px-4 py-2.5 sm:py-3.5 border-b border-[#D4A243]/25 shrink-0">
          <h2 className="font-display text-lg sm:text-2xl font-bold text-[#F0C96F] text-center">
            Permainan Dijeda
          </h2>
        </div>
        <div className="p-3.5 sm:p-5 overflow-y-auto custom-scroll flex flex-col gap-2">
          <div className="p-2 rounded-lg bg-[#201A17] border border-white/10">
            <div className="text-[10px] text-[#C9BFA9] mb-1.5 text-center">
              Kualitas Grafik (Offline)
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {qualityOptions.map((opt) => {
                const active = graphicsQuality === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeQuality(opt.id)}
                    className={`py-1.5 rounded text-xs font-medium border transition-colors ${
                      active
                        ? 'bg-[#8F1D26] text-[#F5EFE2] border-[#F0C96F]/80'
                        : 'bg-[#161210] text-[#C9BFA9] border-white/10 hover:text-[#F5EFE2]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            onClick={onResume}
            className="inline-flex items-center justify-center gap-2 py-2.5 bg-[#8F1D26] hover:bg-[#A6232E] text-[#F5EFE2] text-sm font-semibold rounded-lg border border-[#D4A243]/60"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Lanjutkan</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={onRestart}
              className="inline-flex items-center justify-center gap-1.5 py-2 bg-[#221C19] hover:bg-[#2E2622] text-[#F5EFE2] text-xs font-medium rounded-lg border border-white/10"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Ulangi Misi</span>
            </button>
            <button
              onClick={onOpenHadithHistory}
              className="inline-flex items-center justify-center gap-1.5 py-2 bg-[#221C19] hover:bg-[#2E2622] text-[#7DD196] text-xs font-medium rounded-lg border border-white/10"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Riwayat Hadis</span>
            </button>
            <button
              onClick={onRoster}
              className="inline-flex items-center justify-center gap-1.5 py-2 bg-[#221C19] hover:bg-[#2E2622] text-[#F0C96F] text-xs font-medium rounded-lg border border-white/10"
            >
              <Users className="w-3.5 h-3.5" />
              <span>Pilih Pejuang</span>
            </button>
            <button
              onClick={onHome}
              className="inline-flex items-center justify-center gap-1.5 py-2 bg-[#221C19] hover:bg-[#2E2622] text-[#C9BFA9] hover:text-[#F5EFE2] text-xs font-medium rounded-lg border border-white/10"
            >
              <Home className="w-3.5 h-3.5" />
              <span>Halaman Utama</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function StageClearModal({
  character,
  mission,
  score,
  elapsed,
  onNextStage,
  onRoster,
}: {
  character: CharacterDefinition;
  mission: MissionDefinition;
  score: number;
  elapsed: number;
  onNextStage: () => void;
  onRoster: () => void;
}) {
  const unlockedWeapon = mission.stage <= 4 ? getWeaponForTier(character.id, mission.stage) : null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/78 p-2.5 sm:p-4 safe-pad-y safe-pad-x">
      <div className="w-full max-w-md max-h-[92dvh] flex flex-col rounded-2xl bg-[#161210] border border-[#F0C96F]/70 overflow-hidden text-center">
        <div className="batik-band px-5 py-3.5 border-b border-[#D4A243]/30 shrink-0">
          <ScrollText className="w-8 h-8 text-[#F0C96F] mx-auto mb-1" />
          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#F0C96F]">
            Gulungan Direbut!
          </h2>
          <p className="text-xs text-[#E7DDC7] mt-0.5">
            {mission.scrollName} · Misi {mission.stage}/5
          </p>
        </div>
        <div className="p-4 sm:p-5 overflow-y-auto custom-scroll">
          {unlockedWeapon && (
            <div className="mb-3.5 p-3 rounded-xl bg-gradient-to-b from-[#2B2014] to-[#1A1410] border border-[#F0C96F]/70 text-left">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#F0C96F] mb-0.5">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>Upgrade Senjata Terbuka & Terpasang!</span>
              </div>
              <div className="text-sm font-bold text-[#FFF3D1]">{unlockedWeapon.name}</div>
              <div className="text-[11px] text-[#D8CCB4] mt-0.5">{unlockedWeapon.desc}</div>
              <div className="flex items-center gap-2 mt-1.5 text-[10px] font-mono-tab">
                <span className="px-2 py-0.5 rounded bg-[#781720] text-[#FFF3D1] border border-[#F0C96F]/50">
                  Kekuatan x{unlockedWeapon.damageMult.toFixed(1)}
                </span>
                <span className="px-2 py-0.5 rounded bg-[#1E3325] text-[#9FE8B5] border border-[#7DD196]/40">
                  Jangkauan +{Math.round((unlockedWeapon.rangeMult - 1) * 100)}%
                </span>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5 mb-4">
            <div className="p-2.5 rounded-lg bg-[#201A17] border border-white/10">
              <div className="text-[10px] text-[#C9BFA9]">Skor Misi</div>
              <div className="font-mono-tab text-lg font-bold text-[#F0C96F]">{score}</div>
            </div>
            <div className="p-2.5 rounded-lg bg-[#201A17] border border-white/10">
              <div className="text-[10px] text-[#C9BFA9]">Waktu</div>
              <div className="font-mono-tab text-lg font-bold text-[#F5EFE2]">
                {formatTime(elapsed)}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <button
              onClick={onNextStage}
              className="inline-flex items-center justify-center gap-2 py-2.5 bg-gradient-to-b from-[#9E222D] to-[#6B121B] hover:from-[#B52A36] hover:to-[#7D1721] text-[#F5EFE2] text-sm font-semibold rounded-lg border border-[#F0C96F]/75"
            >
              <span>Lanjut ke Misi {mission.stage + 1}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={onRoster}
              className="py-2 text-xs text-[#C9BFA9] hover:text-[#F0C96F]"
            >
              Daftar {character.name}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function VictoryModal({
  character,
  score,
  elapsed,
  unlockedNextHeroName,
  liberatedCount = 1,
  allHeroesComplete = false,
  onOpenCoronation,
  onNextHero,
  onRoster,
}: {
  character: CharacterDefinition;
  score: number;
  elapsed: number;
  unlockedNextHeroName?: string;
  liberatedCount?: number;
  allHeroesComplete?: boolean;
  onOpenCoronation?: () => void;
  onNextHero: () => void;
  onRoster: () => void;
}) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/82 p-2.5 sm:p-4 safe-pad-y safe-pad-x">
      <div className="w-full max-w-lg max-h-[92dvh] flex flex-col rounded-2xl bg-[#161210] border-2 border-[#F0C96F] overflow-hidden text-center shadow-[0_0_60px_rgba(212,162,67,0.28)]">
        <div className="batik-band px-5 py-4 bg-gradient-to-b from-[#781720]/70 to-transparent border-b border-[#F0C96F]/40 shrink-0">
          {allHeroesComplete ? (
            <Crown className="w-9 h-9 text-[#F0C96F] mx-auto mb-1" />
          ) : (
            <Trophy className="w-9 h-9 text-[#F0C96F] mx-auto mb-1" />
          )}
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F0C96F]">
            {allHeroesComplete ? 'Seluruh Nusantara Merdeka!' : 'Wilayah Merdeka!'}
          </h2>
          <p className="text-xs sm:text-sm text-[#F5EFE2] mt-1">
            {character.region} dibebaskan oleh {character.name}
          </p>
        </div>
        <div className="p-4 sm:p-5 overflow-y-auto custom-scroll">
          {allHeroesComplete ? (
            <div className="mb-3 px-3 py-2.5 rounded-xl bg-gradient-to-b from-[#332410] to-[#1D150B] border border-[#F0C96F] text-xs sm:text-sm text-[#FFF2C6] font-semibold">
              10/10 Pejuang telah menamatkan Misi 5! Upacara Penobatan Raja siap disaksikan.
            </div>
          ) : unlockedNextHeroName ? (
            <div className="mb-3 px-3 py-2 rounded-lg bg-[#1B3325] border border-[#7DD196]/60 text-xs sm:text-sm text-[#9FE8B5] font-semibold">
              Pejuang Baru Terbuka: {unlockedNextHeroName} ({liberatedCount}/10 Wilayah Merdeka)
            </div>
          ) : (
            <div className="mb-3 px-3 py-2 rounded-lg bg-[#231C16] border border-[#D4A243]/40 text-xs text-[#E7DDC7]">
              Kemerdekaan Nusantara: {liberatedCount}/10 Wilayah dibebaskan
            </div>
          )}

          <div className="grid grid-cols-3 gap-2 mb-4">
            <div className="p-2.5 rounded-lg bg-[#201A17] border border-[#D4A243]/30">
              <div className="text-[10px] text-[#C9BFA9]">Gulungan</div>
              <div className="font-mono-tab text-base sm:text-lg font-bold text-[#7DD196]">5/5</div>
            </div>
            <div className="p-2.5 rounded-lg bg-[#201A17] border border-[#D4A243]/30">
              <div className="text-[10px] text-[#C9BFA9]">Skor</div>
              <div className="font-mono-tab text-base sm:text-lg font-bold text-[#F0C96F]">{score}</div>
            </div>
            <div className="p-2.5 rounded-lg bg-[#201A17] border border-[#D4A243]/30">
              <div className="text-[10px] text-[#C9BFA9]">Waktu</div>
              <div className="font-mono-tab text-base sm:text-lg font-bold text-[#F5EFE2]">
                {formatTime(elapsed)}
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            {allHeroesComplete && onOpenCoronation ? (
              <button
                onClick={onOpenCoronation}
                className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-gradient-to-b from-[#D4A243] to-[#A6781E] hover:from-[#F0C96F] hover:to-[#BA8826] text-[#1A120B] text-sm font-bold rounded-lg shadow-lg"
              >
                <Crown className="w-4 h-4 shrink-0" />
                <span>Saksikan Penobatan Raja</span>
              </button>
            ) : (
              <button
                onClick={onNextHero}
                className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-gradient-to-b from-[#9E222D] to-[#6B121B] hover:from-[#B52A36] hover:to-[#7D1721] text-[#F5EFE2] text-sm font-semibold rounded-lg border border-[#F0C96F]/80"
              >
                <span>{unlockedNextHeroName ? `Mainkan ${unlockedNextHeroName}` : 'Pejuang Lain'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={onRoster}
              className="py-2.5 px-4 bg-[#221C19] hover:bg-[#2E2622] text-[#F0C96F] text-sm font-medium rounded-lg border border-white/15"
            >
              Daftar Pejuang
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function GameOverModal({
  score,
  elapsed,
  subtitle,
  retryLabel = 'Coba Lagi',
  onRetry,
  onRoster,
}: {
  score: number;
  elapsed: number;
  subtitle?: string;
  retryLabel?: string;
  onRetry: () => void;
  onRoster: () => void;
}) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-2.5 sm:p-4 safe-pad-y safe-pad-x">
      <div className="w-full max-w-sm max-h-[92dvh] flex flex-col rounded-2xl bg-[#161210] border border-[#9E222D] overflow-hidden text-center">
        <div className="px-5 py-3.5 border-b border-white/10 shrink-0">
          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#FF8A80]">
            Pejuang Tumbang
          </h2>
          {subtitle && (
            <p className="text-[11px] text-[#E7DDC7] mt-1">{subtitle}</p>
          )}
        </div>
        <div className="p-4 sm:p-5 overflow-y-auto custom-scroll">
          <div className="grid grid-cols-2 gap-2.5 mb-4">
            <div className="p-2.5 rounded-lg bg-[#201A17] border border-white/10">
              <div className="text-[10px] text-[#C9BFA9]">Skor</div>
              <div className="font-mono-tab text-lg font-bold text-[#F0C96F]">{score}</div>
            </div>
            <div className="p-2.5 rounded-lg bg-[#201A17] border border-white/10">
              <div className="text-[10px] text-[#C9BFA9]">Waktu</div>
              <div className="font-mono-tab text-lg font-bold text-[#F5EFE2]">
                {formatTime(elapsed)}
              </div>
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <button
              onClick={onRetry}
              className="inline-flex items-center justify-center gap-2 py-2.5 bg-[#8F1D26] hover:bg-[#A6232E] text-[#F5EFE2] text-sm font-semibold rounded-lg border border-[#D4A243]/60"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{retryLabel}</span>
            </button>
            <button
              onClick={onRoster}
              className="py-2 text-xs text-[#C9BFA9] hover:text-[#F5EFE2]"
            >
              Pilih Pejuang Lain
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function TrialExpiredModal({
  onBuy,
  onRedeemCode,
  onHome,
}: {
  onBuy: () => void;
  onRedeemCode: () => void;
  onHome: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/84 p-2.5 sm:p-4 safe-pad-y safe-pad-x">
      <div className="w-full max-w-sm max-h-[92dvh] flex flex-col rounded-2xl bg-[#161210] border border-[#F0C96F]/70 overflow-hidden text-center">
        <div className="batik-band px-5 py-3.5 border-b border-[#D4A243]/30 shrink-0">
          <Clock className="w-8 h-8 text-[#F0C96F] mx-auto mb-1" />
          <h2 className="font-display text-lg sm:text-2xl font-bold text-[#F0C96F]">
            Uji Coba 15 Menit Habis
          </h2>
        </div>
        <div className="p-4 sm:p-5 overflow-y-auto custom-scroll flex flex-col gap-2.5">
          <p className="text-xs sm:text-sm text-[#DDD2BD] leading-relaxed">
            Terima kasih sudah mencoba Pejuang Tanah Java! Buka akses penuh permanen untuk melanjutkan semua misi dan 10 pejuang.
          </p>
          <button
            onClick={onBuy}
            className="inline-flex items-center justify-center gap-2 py-2.5 bg-gradient-to-b from-[#9E222D] to-[#6B121B] hover:from-[#B52A36] hover:to-[#7D1721] text-[#F5EFE2] text-sm font-semibold rounded-lg border border-[#F0C96F]/80"
          >
            <ShoppingBag className="w-4 h-4 shrink-0" />
            <span>Beli Akses Penuh</span>
          </button>
          <button
            onClick={onRedeemCode}
            className="inline-flex items-center justify-center gap-2 py-2.5 bg-[#221C19] hover:bg-[#2E2622] text-[#F0C96F] text-sm font-medium rounded-lg border border-[#D4A243]/40"
          >
            <KeyRound className="w-4 h-4 shrink-0" />
            <span>Masukkan Kode Akses</span>
          </button>
          <button
            onClick={onHome}
            className="py-1.5 text-xs text-[#C9BFA9] hover:text-[#F5EFE2]"
          >
            Kembali ke Halaman Utama
          </button>
        </div>
      </div>
    </div>
  );
}
