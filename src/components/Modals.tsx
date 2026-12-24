import { ArrowRight, BookOpen, Clock, Compass, Home, KeyRound, Play, RotateCcw, ScrollText, ShoppingBag, Trophy, Users } from 'lucide-react';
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
  onOpenMap,
}: {
  graphicsQuality: GraphicsQuality;
  onChangeQuality: (q: GraphicsQuality) => void;
  onOpenHadithHistory: () => void;
  onResume: () => void;
  onRestart: () => void;
  onRoster: () => void;
  onHome: () => void;
  onOpenMap?: () => void;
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
            {onOpenMap && (
              <button
                onClick={onOpenMap}
                className="col-span-2 inline-flex items-center justify-center gap-1.5 py-2 bg-[#1C2A21] hover:bg-[#25382C] text-[#9AE6B4] text-xs font-medium rounded-lg border border-[#63C282]/45"
              >
                <Compass className="w-3.5 h-3.5" />
                <span>Kembali ke Peta / Hub Utama</span>
              </button>
            )}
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
  onOpenMap,
}: {
  character: CharacterDefinition;
  mission: MissionDefinition;
  score: number;
  elapsed: number;
  onNextStage: () => void;
  onRoster: () => void;
  onOpenMap?: () => void;
}) {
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
            {onOpenMap && (
              <button
                onClick={onOpenMap}
                className="inline-flex items-center justify-center gap-1.5 py-2 text-xs text-[#9AE6B4] hover:text-[#F5EFE2] bg-[#1C2A21]/80 rounded-lg border border-[#63C282]/35"
              >
                <Compass className="w-3.5 h-3.5" />
                <span>Kembali ke Peta / Hub Utama</span>
              </button>
            )}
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
  onNextHero,
  onRoster,
  onOpenMap,
}: {
  character: CharacterDefinition;
  score: number;
  elapsed: number;
  unlockedNextHeroName?: string;
  onNextHero: () => void;
  onRoster: () => void;
  onOpenMap?: () => void;
}) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/82 p-2.5 sm:p-4 safe-pad-y safe-pad-x">
      <div className="w-full max-w-lg max-h-[92dvh] flex flex-col rounded-2xl bg-[#161210] border-2 border-[#F0C96F] overflow-hidden text-center shadow-[0_0_60px_rgba(212,162,67,0.28)]">
        <div className="batik-band px-5 py-4 bg-gradient-to-b from-[#781720]/70 to-transparent border-b border-[#F0C96F]/40 shrink-0">
          <Trophy className="w-9 h-9 text-[#F0C96F] mx-auto mb-1" />
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F0C96F]">
            Wilayah Merdeka!
          </h2>
          <p className="text-xs sm:text-sm text-[#F5EFE2] mt-1">
            {character.region} dibebaskan oleh {character.name}
          </p>
        </div>
        <div className="p-4 sm:p-5 overflow-y-auto custom-scroll">
          {unlockedNextHeroName && (
            <div className="mb-3 px-3 py-2 rounded-lg bg-[#1B3325] border border-[#7DD196]/60 text-xs sm:text-sm text-[#9FE8B5] font-semibold">
              Pejuang Baru Terbuka: {unlockedNextHeroName}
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
            <button
              onClick={onNextHero}
              className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-gradient-to-b from-[#9E222D] to-[#6B121B] hover:from-[#B52A36] hover:to-[#7D1721] text-[#F5EFE2] text-sm font-semibold rounded-lg border border-[#F0C96F]/80"
            >
              <span>{unlockedNextHeroName ? `Mainkan ${unlockedNextHeroName}` : 'Pejuang Lain'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={onRoster}
              className="py-2.5 px-4 bg-[#221C19] hover:bg-[#2E2622] text-[#F0C96F] text-sm font-medium rounded-lg border border-white/15"
            >
              Daftar Pejuang
            </button>
          </div>
          {onOpenMap && (
            <button
              onClick={onOpenMap}
              className="w-full mt-2 inline-flex items-center justify-center gap-1.5 py-2 text-xs text-[#9AE6B4] hover:text-[#F5EFE2] bg-[#1C2A21]/80 rounded-lg border border-[#63C282]/35"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Kembali ke Peta / Hub Utama</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function GameOverModal({
  score,
  elapsed,
  onRetry,
  onRoster,
  onOpenMap,
}: {
  score: number;
  elapsed: number;
  onRetry: () => void;
  onRoster: () => void;
  onOpenMap?: () => void;
}) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-2.5 sm:p-4 safe-pad-y safe-pad-x">
      <div className="w-full max-w-sm max-h-[92dvh] flex flex-col rounded-2xl bg-[#161210] border border-[#9E222D] overflow-hidden text-center">
        <div className="px-5 py-3.5 border-b border-white/10 shrink-0">
          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#FF8A80]">
            Pejuang Tumbang
          </h2>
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
              <span>Coba Lagi</span>
            </button>
            <button
              onClick={onRoster}
              className="py-2 text-xs text-[#C9BFA9] hover:text-[#F5EFE2]"
            >
              Pilih Pejuang Lain
            </button>
            {onOpenMap && (
              <button
                onClick={onOpenMap}
                className="inline-flex items-center justify-center gap-1.5 py-2 text-xs text-[#9AE6B4] hover:text-[#F5EFE2] bg-[#1C2A21]/80 rounded-lg border border-[#63C282]/35"
              >
                <Compass className="w-3.5 h-3.5" />
                <span>Kembali ke Peta / Hub Utama</span>
              </button>
            )}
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
