import { ArrowLeft, CheckCircle2, Lock, Play, ScrollText, Shield, ShoppingBag, Skull, Sparkles, Swords } from 'lucide-react';
import { CHARACTERS } from '../data/characters';
import type { CharacterDefinition, GameProgress, MissionDefinition } from '../types/game';
import { CharacterPreview3D } from './CharacterPreview3D';
import { ElementCrest } from './Icons';

interface CharacterSelectProps {
  selectedChar: CharacterDefinition;
  selectedStage: number;
  progress: GameProgress;
  canPlay: boolean;
  onSelectChar: (char: CharacterDefinition) => void;
  onSelectStage: (stage: number) => void;
  onBack: () => void;
  onLaunchMission: (char: CharacterDefinition, mission: MissionDefinition) => void;
  onOpenAccess: (tab: 'buy' | 'code') => void;
}

export function CharacterSelect({
  selectedChar,
  selectedStage,
  progress,
  canPlay,
  onSelectChar,
  onSelectStage,
  onBack,
  onLaunchMission,
  onOpenAccess,
}: CharacterSelectProps) {
  const completed = progress.completedStages[selectedChar.id] ?? [];
  const activeMission =
    selectedChar.missions.find((m) => m.stage === selectedStage) ?? selectedChar.missions[0];

  const isStageUnlocked = (stage: number) => {
    if (progress.adminTestMode) return true;
    if (stage === 1) return true;
    return completed.includes(stage - 1);
  };

  return (
    <div className="relative w-full h-full flex flex-col bg-[#0F0D0C] overflow-hidden">
      {/* Subtle header bar */}
      <header className="flex items-center justify-between gap-4 px-4 sm:px-6 py-3 bg-[#15110F] border-b border-[#D4A243]/25 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm text-[#E7DDC7] hover:text-[#F0C96F] rounded-lg hover:bg-white/5 transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>Kembali</span>
          </button>
          <h1 className="font-display text-lg sm:text-xl font-bold text-[#F0C96F] truncate">
            Daftar 10 Pejuang
          </h1>
        </div>

        <div className="flex items-center gap-3 shrink-0 text-xs sm:text-sm">
          {!canPlay ? (
            <button
              onClick={() => onOpenAccess('buy')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#8F1D26] hover:bg-[#A6232E] text-[#F5EFE2] font-semibold rounded-lg border border-[#D4A243]/60 whitespace-nowrap"
            >
              <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
              <span>Beli Akses</span>
            </button>
          ) : (
            <span className="text-[#7DD196] font-medium whitespace-nowrap">
              {progress.adminTestMode ? 'Mode Uji Coba Admin' : 'Akses Penuh'}
            </span>
          )}
        </div>
      </header>

      {/* Main split layout: responsive for desktop & landscape mobile */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Left: 3D Showcase + Hero Details */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-y-auto custom-scroll p-4 sm:p-5 gap-4 sm:gap-5">
          {/* 3D Preview Box */}
          <div className="relative w-full md:w-[44%] lg:w-[46%] min-h-[240px] sm:min-h-[300px] lg:min-h-0 rounded-xl overflow-hidden bg-gradient-to-b from-[#241916] via-[#171210] to-[#0F0D0C] border border-[#D4A243]/30 shrink-0">
            <CharacterPreview3D character={selectedChar} />
            <div className="pointer-events-none absolute top-3 left-3 flex items-center gap-2">
              <ElementCrest element={selectedChar.element} color={selectedChar.accentHex} size={22} />
              <span className="text-xs font-medium text-[#F5EFE2]">
                {selectedChar.elementLabel} · {selectedChar.region}
              </span>
            </div>
            <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex items-end justify-between gap-2">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-[#F0C96F] leading-tight">
                  {selectedChar.name}
                </h2>
                <p className="text-xs text-[#C9BFA9]">{selectedChar.title}</p>
              </div>
              <div className="text-right font-mono-tab text-xs text-[#F0C96F] whitespace-nowrap">
                {completed.length}/5 Gulungan
              </div>
            </div>
          </div>

          {/* Story, Skills, Stats, Mission Picker */}
          <div className="flex-1 min-w-0 flex flex-col gap-4 justify-between">
            <div className="space-y-4">
              <p className="text-sm text-[#DDD2BD] leading-relaxed">
                {selectedChar.introStory}
              </p>

              {/* Key Attributes */}
              <div className="grid grid-cols-2 gap-x-5 gap-y-2 text-xs">
                {[
                  { label: 'Serang', value: selectedChar.stats.attack, color: '#D4574A' },
                  { label: 'Kecepatan', value: selectedChar.stats.speed, color: '#5EC7E6' },
                  { label: 'Pertahanan', value: selectedChar.stats.defense, color: '#498C5F' },
                  { label: 'Chakra', value: selectedChar.stats.chakra, color: '#F0C96F' },
                ].map((s) => (
                  <div key={s.label}>
                    <div className="flex justify-between text-[#C9BFA9] mb-1">
                      <span>{s.label}</span>
                      <span className="font-mono-tab text-[#F5EFE2]">{s.value}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${s.value}%`, backgroundColor: s.color }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* Weapon, Jutsu, Ultimate, Boss */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-white/10 text-xs">
                <div>
                  <div className="flex items-center gap-1.5 text-[#F0C96F] font-semibold mb-0.5">
                    <Swords className="w-3.5 h-3.5 shrink-0" />
                    <span>{selectedChar.weaponName}</span>
                  </div>
                  <p className="text-[#B8AC96]">Kombo 4-hit jarak dekat + Serbu (Rush) + bom asap + dash menembus 10 pos penjagaan.</p>
                </div>
                <div>
                  <div className="flex items-center gap-1.5 text-[#F0C96F] font-semibold mb-0.5">
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>Jutsu: {selectedChar.jutsuName}</span>
                  </div>
                  <p className="text-[#B8AC96]">{selectedChar.jutsuDesc}</p>
                </div>
                <div>
                  <div className="flex items-center gap-1.5 text-[#F0C96F] font-semibold mb-0.5">
                    <Shield className="w-3.5 h-3.5 shrink-0" />
                    <span>Ultimate: {selectedChar.ultimateName}</span>
                  </div>
                  <p className="text-[#B8AC96]">{selectedChar.ultimateDesc}</p>
                </div>
                <div>
                  <div className="flex items-center gap-1.5 text-[#E06C65] font-semibold mb-0.5">
                    <Skull className="w-3.5 h-3.5 shrink-0" />
                    <span>Boss: {selectedChar.boss.name}</span>
                  </div>
                  <p className="text-[#B8AC96]">{selectedChar.boss.description}</p>
                </div>
              </div>

              {/* 5 Stage Selector */}
              <div className="pt-2 border-t border-white/10">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-[#F0C96F]">
                    Pilih Misi (5 Gulungan Pusaka)
                  </span>
                  <span className="text-[11px] text-[#B8AC96]">
                    {activeMission.difficultyLabel}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {selectedChar.missions.map((m) => {
                    const done = completed.includes(m.stage);
                    const unlocked = isStageUnlocked(m.stage);
                    const active = selectedStage === m.stage;
                    return (
                      <button
                        key={m.stage}
                        onClick={() => onSelectStage(m.stage)}
                        className={`relative flex flex-col items-center justify-center py-2.5 px-1 rounded-lg border text-xs transition-colors ${
                          active
                            ? 'bg-[#781720] border-[#F0C96F] text-[#F5EFE2]'
                            : unlocked
                              ? 'bg-[#1A1614] border-white/15 text-[#E7DDC7] hover:border-[#D4A243]/60'
                              : 'bg-[#141110] border-white/10 text-[#7A7060]'
                        }`}
                      >
                        <div className="flex items-center gap-1 font-mono-tab font-semibold">
                          {done ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#7DD196]" />
                          ) : unlocked ? (
                            <ScrollText className="w-3.5 h-3.5 text-[#F0C96F]" />
                          ) : (
                            <Lock className="w-3 h-3" />
                          )}
                          <span>M{m.stage}</span>
                        </div>
                        <span className="text-[10px] text-[#C9BFA9] mt-0.5 truncate max-w-full">
                          {m.hasBoss ? 'Boss' : m.hasMiniBoss ? 'Mini' : m.difficultyLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p className="text-xs text-[#C9BFA9] mt-2">
                  <strong className="text-[#F5EFE2]">{activeMission.title}:</strong>{' '}
                  {activeMission.objective}
                </p>
              </div>
            </div>

            {/* Launch Button */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              {canPlay ? (
                <button
                  onClick={() => onLaunchMission(selectedChar, activeMission)}
                  disabled={!isStageUnlocked(activeMission.stage)}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-b from-[#9E222D] to-[#6B121B] hover:from-[#B52A36] hover:to-[#7D1721] disabled:opacity-45 disabled:cursor-not-allowed text-[#F5EFE2] font-semibold rounded-lg border border-[#D4A243]/80 transition-colors whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current shrink-0" />
                  <span>
                    {isStageUnlocked(activeMission.stage)
                      ? `Mulai Misi ${activeMission.stage}`
                      : `Selesaikan Misi ${activeMission.stage - 1} Dulu`}
                  </span>
                </button>
              ) : (
                <>
                  <button
                    onClick={() => onOpenAccess('buy')}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-b from-[#9E222D] to-[#6B121B] hover:from-[#B52A36] hover:to-[#7D1721] text-[#F5EFE2] font-semibold rounded-lg border border-[#D4A243]/80 whitespace-nowrap"
                  >
                    <Lock className="w-4 h-4 shrink-0" />
                    <span>Buka Akses Penuh untuk Bermain</span>
                  </button>
                  <button
                    onClick={() => onOpenAccess('code')}
                    className="inline-flex items-center justify-center gap-2 px-4 py-3 bg-[#1A1614] hover:bg-[#26201D] text-[#F0C96F] text-sm font-medium rounded-lg border border-[#D4A243]/40 whitespace-nowrap"
                  >
                    <span>Punya Kode?</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Right / Bottom: Roster of 10 Heroes */}
        <aside className="lg:w-[270px] xl:w-[300px] shrink-0 bg-[#14100F] border-t lg:border-t-0 lg:border-l border-[#D4A243]/20 overflow-y-auto custom-scroll p-3">
          <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-1 gap-2">
            {CHARACTERS.map((char) => {
              const active = char.id === selectedChar.id;
              const charDone = (progress.completedStages[char.id] ?? []).length;
              return (
                <button
                  key={char.id}
                  onClick={() => {
                    onSelectChar(char);
                    onSelectStage(Math.min(5, charDone + 1));
                  }}
                  className={`flex items-center gap-2.5 p-2.5 rounded-lg border text-left transition-colors ${
                    active
                      ? 'bg-[#781720]/75 border-[#F0C96F]'
                      : 'bg-[#1B1614] border-white/10 hover:border-[#D4A243]/50'
                  }`}
                >
                  <div
                    className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border border-white/15"
                    style={{ backgroundColor: char.colorHex }}
                  >
                    <ElementCrest element={char.element} color={char.accentHex} size={20} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-[#F5EFE2] truncate">
                      {char.name}
                    </div>
                    <div className="text-[11px] text-[#C9BFA9] truncate">
                      {char.elementLabel} ·{' '}
                      <span className="font-mono-tab">{charDone}/5</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>
      </div>
    </div>
  );
}
