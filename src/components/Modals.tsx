import { ArrowRight, Home, Mic, Play, RotateCcw, ScrollText, Trophy, Users } from 'lucide-react';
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
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/72 p-4">
      <div className="w-full max-w-sm rounded-2xl bg-[#161210] border border-[#D4A243]/55 overflow-hidden">
        <div className="batik-band px-6 py-4 border-b border-[#D4A243]/25">
          <h2 className="font-display text-2xl font-bold text-[#F0C96F] text-center">
            Permainan Dijeda
          </h2>
        </div>
        <div className="p-5 flex flex-col gap-2.5">
          <div className="mb-1 p-2.5 rounded-lg bg-[#201A17] border border-white/10">
            <div className="text-[11px] text-[#C9BFA9] mb-1.5 text-center">
              Kualitas Grafik (Tersimpan Offline)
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
            className="inline-flex items-center justify-center gap-2 py-3 bg-[#8F1D26] hover:bg-[#A6232E] text-[#F5EFE2] font-semibold rounded-lg border border-[#D4A243]/60"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Lanjutkan</span>
          </button>
          <button
            onClick={onRestart}
            className="inline-flex items-center justify-center gap-2 py-2.5 bg-[#221C19] hover:bg-[#2E2622] text-[#F5EFE2] text-sm font-medium rounded-lg border border-white/10"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Ulangi Misi</span>
          </button>
          <button
            onClick={onOpenHadithHistory}
            className="inline-flex items-center justify-center gap-2 py-2.5 bg-[#221C19] hover:bg-[#2E2622] text-[#7DD196] text-sm font-medium rounded-lg border border-white/10"
          >
            <Mic className="w-4 h-4" />
            <span>Rekaman Hadis Offline</span>
          </button>
          <button
            onClick={onRoster}
            className="inline-flex items-center justify-center gap-2 py-2.5 bg-[#221C19] hover:bg-[#2E2622] text-[#F0C96F] text-sm font-medium rounded-lg border border-white/10"
          >
            <Users className="w-4 h-4" />
            <span>Pilih Pejuang Lain</span>
          </button>
          <button
            onClick={onHome}
            className="inline-flex items-center justify-center gap-2 py-2.5 text-[#C9BFA9] hover:text-[#F5EFE2] text-sm rounded-lg"
          >
            <Home className="w-4 h-4" />
            <span>Ke Halaman Utama</span>
          </button>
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
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/78 p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#161210] border border-[#F0C96F]/70 overflow-hidden text-center">
        <div className="batik-band px-6 py-5 border-b border-[#D4A243]/30">
          <ScrollText className="w-10 h-10 text-[#F0C96F] mx-auto mb-2" />
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F0C96F]">
            Gulungan Direbut!
          </h2>
          <p className="text-xs text-[#E7DDC7] mt-1">
            {mission.scrollName} · Misi {mission.stage}/5 Selesai
          </p>
        </div>
        <div className="p-6">
          <div className="grid grid-cols-2 gap-3 mb-6">
            <div className="p-3 rounded-lg bg-[#201A17] border border-white/10">
              <div className="text-[11px] text-[#C9BFA9]">Skor Misi</div>
              <div className="font-mono-tab text-xl font-bold text-[#F0C96F]">{score}</div>
            </div>
            <div className="p-3 rounded-lg bg-[#201A17] border border-white/10">
              <div className="text-[11px] text-[#C9BFA9]">Waktu</div>
              <div className="font-mono-tab text-xl font-bold text-[#F5EFE2]">
                {formatTime(elapsed)}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2.5">
            <button
              onClick={onNextStage}
              className="inline-flex items-center justify-center gap-2 py-3 bg-gradient-to-b from-[#9E222D] to-[#6B121B] hover:from-[#B52A36] hover:to-[#7D1721] text-[#F5EFE2] font-semibold rounded-lg border border-[#F0C96F]/75"
            >
              <span>Lanjut ke Misi {mission.stage + 1}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={onRoster}
              className="py-2.5 text-sm text-[#C9BFA9] hover:text-[#F0C96F]"
            >
              Kembali ke Daftar {character.name}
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
  onNextHero,
  onRoster,
}: {
  character: CharacterDefinition;
  score: number;
  elapsed: number;
  onNextHero: () => void;
  onRoster: () => void;
}) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/82 p-4">
      <div className="w-full max-w-lg rounded-2xl bg-[#161210] border-2 border-[#F0C96F] overflow-hidden text-center shadow-[0_0_60px_rgba(212,162,67,0.28)]">
        <div className="batik-band px-6 py-6 bg-gradient-to-b from-[#781720]/70 to-transparent border-b border-[#F0C96F]/40">
          <Trophy className="w-12 h-12 text-[#F0C96F] mx-auto mb-2" />
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#F0C96F]">
            Wilayah Merdeka!
          </h2>
          <p className="text-sm text-[#F5EFE2] mt-1.5">
            {character.region} telah dibebaskan oleh {character.name}
          </p>
        </div>
        <div className="p-6">
          <p className="text-sm text-[#DDD2BD] mb-5 leading-relaxed">
            Kelima Gulungan Pusaka berhasil dikumpulkan dan {character.boss.name}{' '}
            telah ditumbangkan. Kibarkan semangat perjuangan Nusantara!
          </p>
          <div className="grid grid-cols-3 gap-2.5 mb-6">
            <div className="p-3 rounded-lg bg-[#201A17] border border-[#D4A243]/30">
              <div className="text-[11px] text-[#C9BFA9]">Gulungan</div>
              <div className="font-mono-tab text-lg font-bold text-[#7DD196]">5/5</div>
            </div>
            <div className="p-3 rounded-lg bg-[#201A17] border border-[#D4A243]/30">
              <div className="text-[11px] text-[#C9BFA9]">Skor Akhir</div>
              <div className="font-mono-tab text-lg font-bold text-[#F0C96F]">{score}</div>
            </div>
            <div className="p-3 rounded-lg bg-[#201A17] border border-[#D4A243]/30">
              <div className="text-[11px] text-[#C9BFA9]">Waktu</div>
              <div className="font-mono-tab text-lg font-bold text-[#F5EFE2]">
                {formatTime(elapsed)}
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              onClick={onNextHero}
              className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-5 bg-gradient-to-b from-[#9E222D] to-[#6B121B] hover:from-[#B52A36] hover:to-[#7D1721] text-[#F5EFE2] font-semibold rounded-lg border border-[#F0C96F]/80"
            >
              <span>Lanjut ke Pejuang Lain</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={onRoster}
              className="py-3 px-5 bg-[#221C19] hover:bg-[#2E2622] text-[#F0C96F] text-sm font-medium rounded-lg border border-white/15"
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
  onRetry,
  onRoster,
}: {
  score: number;
  elapsed: number;
  onRetry: () => void;
  onRoster: () => void;
}) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-sm rounded-2xl bg-[#161210] border border-[#9E222D] overflow-hidden text-center">
        <div className="px-6 py-5 border-b border-white/10">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#FF8A80]">
            Pejuang Tumbang
          </h2>
          <p className="text-xs text-[#C9BFA9] mt-1">
            Jangan menyerah. Bangkit dan rebut kembali gulungan pusaka!
          </p>
        </div>
        <div className="p-6">
          <div className="grid grid-cols-2 gap-3 mb-5">
            <div className="p-3 rounded-lg bg-[#201A17] border border-white/10">
              <div className="text-[11px] text-[#C9BFA9]">Skor</div>
              <div className="font-mono-tab text-lg font-bold text-[#F0C96F]">{score}</div>
            </div>
            <div className="p-3 rounded-lg bg-[#201A17] border border-white/10">
              <div className="text-[11px] text-[#C9BFA9]">Waktu</div>
              <div className="font-mono-tab text-lg font-bold text-[#F5EFE2]">
                {formatTime(elapsed)}
              </div>
            </div>
          </div>
          <div className="flex flex-col gap-2.5">
            <button
              onClick={onRetry}
              className="inline-flex items-center justify-center gap-2 py-3 bg-[#8F1D26] hover:bg-[#A6232E] text-[#F5EFE2] font-semibold rounded-lg border border-[#D4A243]/60"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Coba Lagi</span>
            </button>
            <button
              onClick={onRoster}
              className="py-2.5 text-sm text-[#C9BFA9] hover:text-[#F5EFE2]"
            >
              Pilih Pejuang Lain
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
