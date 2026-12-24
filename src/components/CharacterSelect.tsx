import { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Info,
  Lock,
  Maximize2,
  Minimize2,
  Play,
  ScrollText,
  Shield,
  ShoppingBag,
  Skull,
  Sparkles,
  Swords,
  X,
} from 'lucide-react';
import { CHARACTERS } from '../data/characters';
import type { CharacterDefinition, GameProgress, MissionDefinition } from '../types/game';
import { CharacterPreview3D } from './CharacterPreview3D';
import { ElementCrest } from './Icons';

interface CharacterSelectProps {
  selectedChar: CharacterDefinition;
  selectedStage: number;
  progress: GameProgress;
  canPlay: boolean;
  isTrial: boolean;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onStartTrial: () => void;
  onSelectChar: (char: CharacterDefinition) => void;
  onSelectStage: (stage: number) => void;
  onBack: () => void;
  onLaunchMission: (char: CharacterDefinition, mission: MissionDefinition) => void;
  onOpenAccess: (tab: 'buy' | 'code') => void;
}

function fmtTrial(sec: number): string {
  const m = Math.floor(Math.max(0, sec) / 60);
  const s = Math.floor(Math.max(0, sec) % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function CharacterSelect({
  selectedChar,
  selectedStage,
  progress,
  canPlay,
  isTrial,
  isFullscreen,
  onToggleFullscreen,
  onStartTrial,
  onSelectChar,
  onSelectStage,
  onBack,
  onLaunchMission,
  onOpenAccess,
}: CharacterSelectProps) {
  const [infoOpen, setInfoOpen] = useState(false);

  const completed = progress.completedStages[selectedChar.id] ?? [];
  const activeMission =
    selectedChar.missions.find((m) => m.stage === selectedStage) ?? selectedChar.missions[0];

  const isStageUnlocked = (stage: number) => {
    if (progress.adminTestMode) return true;
    if (stage === 1) return true;
    return completed.includes(stage - 1);
  };

  const statItems = [
    { label: 'Serang', value: selectedChar.stats.attack, color: '#D4574A' },
    { label: 'Cepat', value: selectedChar.stats.speed, color: '#5EC7E6' },
    { label: 'Tahan', value: selectedChar.stats.defense, color: '#498C5F' },
    { label: 'Chakra', value: selectedChar.stats.chakra, color: '#F0C96F' },
  ];

  const renderMissionGrid = (compact: boolean) => (
    <div className={`grid grid-cols-5 ${compact ? 'gap-1.5' : 'gap-2'}`}>
      {selectedChar.missions.map((m) => {
        const done = completed.includes(m.stage);
        const unlocked = isStageUnlocked(m.stage);
        const active = selectedStage === m.stage;
        return (
          <button
            key={m.stage}
            onClick={() => onSelectStage(m.stage)}
            className={`relative flex flex-col items-center justify-center rounded-lg border transition-colors ${
              compact ? 'py-1.5 px-1 text-[11px]' : 'py-2.5 px-1 text-xs'
            } ${
              active
                ? 'bg-[#781720] border-[#F0C96F] text-[#F5EFE2]'
                : unlocked
                  ? 'bg-[#1A1614] border-white/15 text-[#E7DDC7] hover:border-[#D4A243]/60'
                  : 'bg-[#141110] border-white/10 text-[#7A7060]'
            }`}
          >
            <div className="flex items-center gap-0.5 font-mono-tab font-semibold">
              {done ? (
                <CheckCircle2 className="w-3 h-3 text-[#7DD196] shrink-0" />
              ) : unlocked ? (
                <ScrollText className="w-3 h-3 text-[#F0C96F] shrink-0" />
              ) : (
                <Lock className="w-2.5 h-2.5 shrink-0" />
              )}
              <span>M{m.stage}</span>
            </div>
            {!compact && (
              <span className="text-[10px] text-[#C9BFA9] mt-0.5 truncate max-w-full">
                {m.hasBoss ? 'Boss' : m.hasMiniBoss ? 'Mini' : m.difficultyLabel}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );

  const renderLaunchButtons = (compact: boolean) =>
    canPlay ? (
      <button
        onClick={() => onLaunchMission(selectedChar, activeMission)}
        disabled={!isStageUnlocked(activeMission.stage)}
        className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-gradient-to-b from-[#9E222D] to-[#6B121B] hover:from-[#B52A36] hover:to-[#7D1721] disabled:opacity-45 disabled:cursor-not-allowed text-[#F5EFE2] font-semibold rounded-lg border border-[#D4A243]/80 transition-colors whitespace-nowrap ${
          compact ? 'px-4 py-2 text-xs' : 'px-6 py-3 text-sm'
        }`}
      >
        <Play className="w-3.5 h-3.5 fill-current shrink-0" />
        <span>
          {isStageUnlocked(activeMission.stage)
            ? `Mulai Misi ${activeMission.stage}`
            : `Selesaikan Misi ${activeMission.stage - 1}`}
        </span>
      </button>
    ) : (
      <div className={`flex items-center gap-2 ${compact ? 'w-full' : 'flex-wrap'}`}>
        {!progress.trialExhausted && (
          <button
            onClick={onStartTrial}
            className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 bg-gradient-to-b from-[#2E7D4F] to-[#1D5434] hover:from-[#37945E] hover:to-[#246941] text-[#F5EFE2] font-semibold rounded-lg border border-[#7DD196]/80 whitespace-nowrap ${
              compact ? 'px-3 py-2 text-xs' : 'px-5 py-3 text-sm'
            }`}
          >
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span>{compact ? 'Coba 15m' : 'Uji Coba 15 Menit'}</span>
          </button>
        )}
        <button
          onClick={() => onOpenAccess('buy')}
          className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 bg-gradient-to-b from-[#9E222D] to-[#6B121B] hover:from-[#B52A36] hover:to-[#7D1721] text-[#F5EFE2] font-semibold rounded-lg border border-[#D4A243]/80 whitespace-nowrap ${
            compact ? 'px-3 py-2 text-xs' : 'px-5 py-3 text-sm'
          }`}
        >
          <Lock className="w-3.5 h-3.5 shrink-0" />
          <span>{compact ? 'Beli' : 'Buka Akses'}</span>
        </button>
        <button
          onClick={() => onOpenAccess('code')}
          className={`inline-flex items-center justify-center gap-1.5 bg-[#1A1614] hover:bg-[#26201D] text-[#F0C96F] font-medium rounded-lg border border-[#D4A243]/40 whitespace-nowrap ${
            compact ? 'px-2.5 py-2 text-xs' : 'px-4 py-3 text-sm'
          }`}
        >
          <span>Kode</span>
        </button>
      </div>
    );

  return (
    <div className="relative w-full h-full flex flex-col bg-[#0F0D0C] overflow-hidden">
      {/* Compact Header */}
      <header className="flex items-center justify-between gap-2 px-3 sm:px-5 py-1.5 sm:py-2.5 safe-pad-top safe-pad-x bg-[#15110F] border-b border-[#D4A243]/25 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1 px-2 py-1 text-xs sm:text-sm text-[#E7DDC7] hover:text-[#F0C96F] rounded-lg hover:bg-white/5 transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">Kembali</span>
          </button>
          <h1 className="font-display text-sm sm:text-lg font-bold text-[#F0C96F] truncate">
            Pilih Pejuang
          </h1>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0 text-xs">
          <button
            onClick={() => setInfoOpen(true)}
            className="lg:hidden inline-flex items-center gap-1 px-2 py-1 text-[#E7DDC7] hover:text-[#F0C96F] bg-[#1E1815] rounded-lg border border-white/10"
            aria-label="Detail Pejuang"
          >
            <Info className="w-3.5 h-3.5" />
            <span>Info</span>
          </button>
          <button
            onClick={onToggleFullscreen}
            className="p-1.5 text-[#E7DDC7] hover:text-[#F0C96F] bg-[#1E1815] rounded-lg border border-white/10"
            aria-label="Layar Penuh"
            title="Layar Penuh"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
          {isTrial ? (
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#1B2B22] border border-[#7DD196]/40 text-[#7DD196] font-mono-tab font-medium whitespace-nowrap">
              <Clock className="w-3 h-3 shrink-0" />
              <span>{fmtTrial(progress.trialRemainingSec)}</span>
            </span>
          ) : !canPlay ? (
            <button
              onClick={() => onOpenAccess('buy')}
              className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#8F1D26] hover:bg-[#A6232E] text-[#F5EFE2] font-semibold rounded-lg border border-[#D4A243]/60 whitespace-nowrap"
            >
              <ShoppingBag className="w-3 h-3 shrink-0" />
              <span>Beli</span>
            </button>
          ) : (
            <span className="hidden sm:inline text-[#7DD196] font-medium whitespace-nowrap">
              {progress.adminTestMode ? 'Mode Admin' : 'Akses Penuh'}
            </span>
          )}
        </div>
      </header>

      {/* MOBILE PORTRAIT: Fits 100% viewport with zero clipping or page scrolling */}
      <div className="lg:hidden hidden portrait:flex flex-1 min-h-0 flex-col justify-between p-2.5 gap-2 safe-pad-x safe-pad-bottom overflow-hidden">
        {/* Top Row: Compact 3D Showcase + Mini Stats */}
        <div className="flex gap-2.5 h-[36%] min-h-[175px] max-h-[270px] shrink-0">
          <div className="relative w-[50%] h-full rounded-xl overflow-hidden bg-gradient-to-b from-[#241916] via-[#171210] to-[#0F0D0C] border border-[#D4A243]/35 shrink-0">
            <CharacterPreview3D character={selectedChar} />
            <div className="pointer-events-none absolute top-2 left-2 flex items-center gap-1.5">
              <ElementCrest element={selectedChar.element} color={selectedChar.accentHex} size={18} />
              <span className="text-[10px] font-medium text-[#F5EFE2]">{selectedChar.elementLabel}</span>
            </div>
            <div className="pointer-events-none absolute bottom-2 left-2 right-2">
              <div className="font-display text-sm font-bold text-[#F0C96F] leading-tight truncate">
                {selectedChar.name}
              </div>
              <div className="text-[10px] text-[#C9BFA9] font-mono-tab">
                {completed.length}/5 Gulungan
              </div>
            </div>
          </div>

          <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5">
            <div className="space-y-1.5">
              {statItems.map((s) => (
                <div key={s.label} className="text-[10px]">
                  <div className="flex justify-between text-[#C9BFA9] mb-0.5">
                    <span>{s.label}</span>
                    <span className="font-mono-tab text-[#F5EFE2]">{s.value}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${s.value}%`, backgroundColor: s.color }}
                    />
                  </div>
                </div>
              ))}
            </div>
            <div className="text-[10px] text-[#C9BFA9] border-t border-white/10 pt-1.5 space-y-0.5">
              <div className="text-[#F0C96F] font-semibold truncate">{selectedChar.jutsuName}</div>
              <div className="truncate">{selectedChar.weaponName}</div>
            </div>
          </div>
        </div>

        {/* Middle: Mission Picker + Launch Button */}
        <div className="flex-1 min-h-0 flex flex-col justify-center gap-2.5 bg-[#15110F]/80 border border-white/10 rounded-xl p-2.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-[#F0C96F]">Misi {activeMission.stage}: {activeMission.title}</span>
            <span className="text-[#B8AC96] shrink-0">{activeMission.difficultyLabel}</span>
          </div>
          {renderMissionGrid(true)}
          <p className="text-[11px] text-[#C9BFA9] line-clamp-2 leading-snug">
            {activeMission.objective}
          </p>
          {renderLaunchButtons(true)}
        </div>

        {/* Bottom: Single-Row Swipeable 10-Hero Strip */}
        <div className="shrink-0 overflow-x-auto pb-0.5 -mx-0.5 px-0.5">
          <div className="flex gap-1.5 w-max">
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
                  className={`flex flex-col items-center justify-center w-[68px] py-1.5 px-1 rounded-lg border transition-colors shrink-0 ${
                    active
                      ? 'bg-[#781720]/85 border-[#F0C96F]'
                      : 'bg-[#1B1614] border-white/10'
                  }`}
                >
                  <div
                    className="w-7 h-7 rounded-md flex items-center justify-center border border-white/15 mb-1"
                    style={{ backgroundColor: char.colorHex }}
                  >
                    <ElementCrest element={char.element} color={char.accentHex} size={15} />
                  </div>
                  <div className="text-[10px] font-medium text-[#F5EFE2] truncate w-full text-center">
                    {char.name.split(' ')[0]}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* MOBILE LANDSCAPE: Tight 3-column fit — zero scrolling or clipping even at 360px height */}
      <div className="lg:hidden hidden landscape:flex flex-1 min-h-0 flex-row gap-2.5 p-2 safe-pad-x safe-pad-bottom overflow-hidden">
        {/* Col 1: 3D Preview */}
        <div className="relative w-[30%] h-full rounded-xl overflow-hidden bg-gradient-to-b from-[#241916] via-[#171210] to-[#0F0D0C] border border-[#D4A243]/35 shrink-0">
          <CharacterPreview3D character={selectedChar} />
          <div className="pointer-events-none absolute top-2 left-2 flex items-center gap-1">
            <ElementCrest element={selectedChar.element} color={selectedChar.accentHex} size={16} />
            <span className="text-[10px] text-[#F5EFE2] font-medium">{selectedChar.elementLabel}</span>
          </div>
          <div className="pointer-events-none absolute bottom-2 left-2 right-2">
            <div className="font-display text-sm font-bold text-[#F0C96F] leading-tight truncate">
              {selectedChar.name}
            </div>
            <div className="text-[10px] text-[#C9BFA9] font-mono-tab">
              {completed.length}/5 Gulungan
            </div>
          </div>
        </div>

        {/* Col 2: Stats + Mission Picker + Pinned Start Button */}
        <div className="flex-1 min-w-0 h-full flex flex-col justify-between gap-1.5 bg-[#15110F]/75 border border-white/10 rounded-xl p-2.5 overflow-hidden">
          <div className="grid grid-cols-4 gap-2 text-[10px]">
            {statItems.map((s) => (
              <div key={s.label}>
                <div className="flex justify-between text-[#C9BFA9] mb-0.5">
                  <span>{s.label}</span>
                  <span className="font-mono-tab text-[#F5EFE2]">{s.value}</span>
                </div>
                <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${s.value}%`, backgroundColor: s.color }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-[#F0C96F] truncate">
                M{activeMission.stage}: {activeMission.title}
              </span>
              <span className="text-[#B8AC96] shrink-0 ml-2">{activeMission.difficultyLabel}</span>
            </div>
            {renderMissionGrid(true)}
            <p className="text-[10px] text-[#C9BFA9] truncate">
              {activeMission.objective}
            </p>
          </div>

          <div className="flex items-center justify-between gap-2 pt-0.5">
            {renderLaunchButtons(true)}
            <span className="hidden sm:inline text-[10px] text-[#FFABA3] truncate max-w-[140px]">
              Boss: {selectedChar.boss.name}
            </span>
          </div>
        </div>

        {/* Col 3: Compact 10-Hero Scrollable Sidebar */}
        <aside className="w-[24%] max-w-[190px] h-full shrink-0 overflow-y-auto custom-scroll flex flex-col gap-1 pr-0.5">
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
                className={`flex items-center gap-2 p-1.5 rounded-lg border text-left transition-colors shrink-0 ${
                  active
                    ? 'bg-[#781720]/80 border-[#F0C96F]'
                    : 'bg-[#1B1614] border-white/10 hover:border-[#D4A243]/50'
                }`}
              >
                <div
                  className="w-6 h-6 rounded flex items-center justify-center shrink-0 border border-white/15"
                  style={{ backgroundColor: char.colorHex }}
                >
                  <ElementCrest element={char.element} color={char.accentHex} size={13} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-semibold text-[#F5EFE2] truncate leading-tight">
                    {char.name}
                  </div>
                  <div className="text-[9px] text-[#C9BFA9] font-mono-tab">
                    {char.elementLabel} · {charDone}/5
                  </div>
                </div>
              </button>
            );
          })}
        </aside>
      </div>

      {/* DESKTOP VIEW (>= lg) */}
      <div className="hidden lg:flex flex-1 min-h-0 flex-row overflow-hidden">
        <div className="flex-1 min-h-0 flex flex-row overflow-y-auto custom-scroll p-5 gap-5">
          {/* 3D Preview Box */}
          <div className="relative w-[46%] h-full min-h-[320px] rounded-xl overflow-hidden bg-gradient-to-b from-[#241916] via-[#171210] to-[#0F0D0C] border border-[#D4A243]/30 shrink-0">
            <CharacterPreview3D character={selectedChar} />
            <div className="pointer-events-none absolute top-3 left-3 flex items-center gap-2">
              <ElementCrest element={selectedChar.element} color={selectedChar.accentHex} size={22} />
              <span className="text-xs font-medium text-[#F5EFE2]">
                {selectedChar.elementLabel} · {selectedChar.region}
              </span>
            </div>
            <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex items-end justify-between gap-2">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#F0C96F] leading-tight">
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

              <div className="grid grid-cols-2 gap-x-5 gap-y-2 text-xs">
                {statItems.map((s) => (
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

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/10 text-xs">
                <div>
                  <div className="flex items-center gap-1.5 text-[#F0C96F] font-semibold mb-0.5">
                    <Swords className="w-3.5 h-3.5 shrink-0" />
                    <span>{selectedChar.weaponName}</span>
                  </div>
                  <p className="text-[#B8AC96]">Kombo jarak dekat, Serbu, asap, dash & 10 pos penjagaan.</p>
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

              <div className="pt-2 border-t border-white/10">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-[#F0C96F]">
                    Pilih Misi (5 Gulungan Pusaka)
                  </span>
                  <span className="text-[11px] text-[#B8AC96]">
                    {activeMission.difficultyLabel}
                  </span>
                </div>
                {renderMissionGrid(false)}
                <p className="text-xs text-[#C9BFA9] mt-2">
                  <strong className="text-[#F5EFE2]">{activeMission.title}:</strong>{' '}
                  {activeMission.objective}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              {renderLaunchButtons(false)}
            </div>
          </div>
        </div>

        <aside className="w-[270px] xl:w-[300px] shrink-0 bg-[#14100F] border-l border-[#D4A243]/20 overflow-y-auto custom-scroll p-3">
          <div className="grid grid-cols-1 gap-2">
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

      {/* Mobile Info Overlay (Story / Skills / Boss) */}
      {infoOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-3 safe-pad-y safe-pad-x">
          <div className="w-full max-w-md max-h-[90dvh] flex flex-col rounded-2xl bg-[#14100E] border border-[#D4A243]/60 overflow-hidden">
            <div className="batik-band px-4 py-2.5 border-b border-[#D4A243]/30 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ElementCrest element={selectedChar.element} color={selectedChar.accentHex} size={18} />
                <h2 className="font-display text-sm font-bold text-[#F0C96F]">{selectedChar.name}</h2>
              </div>
              <button
                onClick={() => setInfoOpen(false)}
                className="p-1 text-[#C9BFA9] hover:text-[#F5EFE2]"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto custom-scroll space-y-3 text-xs text-[#DDD2BD]">
              <p className="leading-relaxed">{selectedChar.introStory}</p>
              <div className="space-y-2 border-t border-white/10 pt-2.5">
                <div>
                  <span className="text-[#F0C96F] font-semibold">Senjata: </span>
                  {selectedChar.weaponName}
                </div>
                <div>
                  <span className="text-[#F0C96F] font-semibold">Jutsu ({selectedChar.jutsuName}): </span>
                  {selectedChar.jutsuDesc}
                </div>
                <div>
                  <span className="text-[#F0C96F] font-semibold">Ultimate ({selectedChar.ultimateName}): </span>
                  {selectedChar.ultimateDesc}
                </div>
                <div>
                  <span className="text-[#FF8A80] font-semibold">Boss ({selectedChar.boss.name}): </span>
                  {selectedChar.boss.description}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
