import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Compass,
  Crown,
  Info,
  Lock,
  Maximize2,
  Minimize2,
  Play,
  Shield,
  ShoppingBag,
  Skull,
  Sparkles,
  Swords,
  Wifi,
  X,
} from 'lucide-react';
import {
  CHARACTERS,
  getPreviousCharacter,
  getUnlockedCount,
  hasAllUnlocked,
  isCharacterComplete,
  isCharacterUnlocked,
} from '../data/characters';
import { getMissionPathForStage } from '../data/missionPaths';
import { getHeroWeapons } from '../data/weapons';
import { storage } from '../lib/storage';
import type { CharacterDefinition, GameProgress, MissionDefinition } from '../types/game';
import {
  CharacterMissionMapModal,
  CharacterMissionMapSvg,
  MissionPathIcon,
} from './CharacterMissionMap';
import { CharacterPreview3D } from './CharacterPreview3D';
import { ElementCrest } from './Icons';

interface CharacterSelectProps {
  selectedChar: CharacterDefinition;
  selectedStage: number;
  progress: GameProgress;
  canPlay: boolean;
  isTrial: boolean;
  isFullscreen: boolean;
  trialMinutes?: number;
  onToggleFullscreen: () => void;
  onStartTrial: () => void;
  onSelectChar: (char: CharacterDefinition) => void;
  onSelectStage: (stage: number) => void;
  onEquipWeaponTier: (charId: string, tier: number) => void;
  onOpenCoronation: () => void;
  coopReturnMode?: 'create' | 'join' | null;
  onOpenCoopFromRoster?: () => void;
  onBack: () => void;
  onLaunchMission: (char: CharacterDefinition, mission: MissionDefinition) => void;
  onOpenAccess: (tab: 'buy' | 'code') => void;
}

type LayoutMode = 'portrait' | 'landscape' | 'desktop';

function detectLayoutMode(): LayoutMode {
  if (typeof window === 'undefined') return 'desktop';
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (w >= 1024 && h >= 580) return 'desktop';
  return w >= h ? 'landscape' : 'portrait';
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
  trialMinutes = 15,
  onToggleFullscreen,
  onStartTrial,
  onSelectChar,
  onSelectStage,
  onEquipWeaponTier,
  onOpenCoronation,
  coopReturnMode = null,
  onOpenCoopFromRoster,
  onBack,
  onLaunchMission,
  onOpenAccess,
}: CharacterSelectProps) {
  const [infoOpen, setInfoOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [mode, setMode] = useState<LayoutMode>(() => detectLayoutMode());

  useEffect(() => {
    const update = () => setMode(detectLayoutMode());
    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  const completed = progress.completedStages[selectedChar.id] ?? [];
  const activeMission =
    selectedChar.missions.find((m) => m.stage === selectedStage) ?? selectedChar.missions[0];
  const charUnlocked = isCharacterUnlocked(selectedChar.id, progress);
  const prevChar = getPreviousCharacter(selectedChar.id);
  const unlockedCount = getUnlockedCount(progress);
  const allHeroesComplete = CHARACTERS.every((c) => isCharacterComplete(c.id, progress));

  const heroWeapons = getHeroWeapons(selectedChar.id);
  const maxWeaponTier = storage.getUnlockedWeaponTier(selectedChar.id, progress);
  const equippedWeaponTier = storage.getEquippedWeaponTier(selectedChar.id, progress);
  const activeWeapon = heroWeapons[equippedWeaponTier] ?? heroWeapons[0];

  const isStageUnlocked = (stage: number) => {
    if (hasAllUnlocked(progress)) return true;
    if (!charUnlocked) return false;
    if (stage === 1) return true;
    return completed.includes(stage - 1);
  };

  const statItems = [
    { label: 'Serang', value: selectedChar.stats.attack, color: '#D4574A' },
    { label: 'Cepat', value: selectedChar.stats.speed, color: '#5EC7E6' },
    { label: 'Tahan', value: selectedChar.stats.defense, color: '#498C5F' },
    { label: 'Chakra', value: selectedChar.stats.chakra, color: '#F0C96F' },
  ];

  const activePath = getMissionPathForStage(activeMission.stage);

  const renderWeaponTierBar = (compact: boolean) => (
    <div className={compact ? 'space-y-1' : 'space-y-1'}>
      <div className="flex items-center justify-between gap-1 text-[9px] sm:text-[10px]">
        <span className="truncate font-semibold text-[#F0C96F]">{activeWeapon.name}</span>
        <span className="shrink-0 font-mono-tab text-[#9FE8B5]">x{activeWeapon.damageMult.toFixed(1)}</span>
      </div>
      <div className="grid grid-cols-5 gap-1">
        {heroWeapons.map((w) => {
          const unlocked = w.tier <= maxWeaponTier;
          const active = w.tier === equippedWeaponTier;
          return (
            <button
              key={w.tier}
              type="button"
              disabled={!unlocked}
              onClick={() => onEquipWeaponTier(selectedChar.id, w.tier)}
              title={
                unlocked
                  ? `${w.name} (x${w.damageMult.toFixed(1)})`
                  : `Terkunci — Selesaikan Misi ${w.tier}`
              }
              className={`flex items-center justify-center gap-0.5 rounded border font-mono-tab transition-colors ${
                compact ? 'py-0.5 text-[8px]' : 'py-0.5 text-[9px]'
              } ${
                active
                  ? 'bg-[#8F1D26] border-[#F0C96F] text-[#FFF3D1] font-bold'
                  : unlocked
                    ? 'bg-[#1F1916] border-white/15 text-[#D8CCB4] hover:border-[#D4A243]/60'
                    : 'bg-[#120F0D] border-white/5 text-[#6D6354] opacity-55 cursor-not-allowed'
              }`}
            >
              {!unlocked && <Lock className="w-2 h-2 shrink-0" />}
              <span>{w.tier === 0 ? 'Asli' : `U${w.tier}`}</span>
            </button>
          );
        })}
      </div>
    </div>
  );

  const renderMissionGrid = (compact: boolean) => (
    <div className={`grid grid-cols-5 ${compact ? 'gap-1' : 'gap-1.5'}`}>
      {selectedChar.missions.map((m) => {
        const done = completed.includes(m.stage);
        const unlocked = isStageUnlocked(m.stage);
        const active = selectedStage === m.stage;
        const path = getMissionPathForStage(m.stage);
        return (
          <button
            key={m.stage}
            onClick={() => onSelectStage(m.stage)}
            className={`relative flex flex-col items-center justify-center rounded-lg border transition-colors min-w-0 ${
              compact ? 'py-1 px-0.5 text-[10px]' : 'py-1.5 px-1 text-xs'
            } ${
              active
                ? 'bg-[#2A201B] text-[#F5EFE2]'
                : unlocked
                  ? 'bg-[#1A1614] border-white/15 text-[#E7DDC7] hover:border-[#D4A243]/60'
                  : 'bg-[#141110] border-white/10 text-[#7A7060]'
            }`}
            style={
              active
                ? { borderColor: path.accentHex, backgroundColor: path.accentSoftHex }
                : undefined
            }
            title={`M${m.stage}: ${path.name} (${path.directionLabel})`}
          >
            <div className="flex items-center gap-0.5 font-mono-tab font-semibold leading-none">
              {done ? (
                <CheckCircle2 className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-[#7DD196] shrink-0" />
              ) : unlocked ? (
                <span style={{ color: path.accentHex }} className="shrink-0">
                  <MissionPathIcon id={path.id} className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                </span>
              ) : (
                <Lock className="w-2.5 h-2.5 shrink-0" />
              )}
              <span>M{m.stage}</span>
            </div>
            {!compact && (
              <span className="text-[9px] text-[#C9BFA9] mt-0.5 truncate max-w-full leading-none">
                {path.shortName}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );

  const renderLaunchButtons = (compact: boolean) =>
    canPlay ? (
      <div className={`flex items-center gap-1.5 ${compact ? 'w-full' : ''}`}>
        <button
          onClick={() => onLaunchMission(selectedChar, activeMission)}
          disabled={!charUnlocked || !isStageUnlocked(activeMission.stage)}
          className={`inline-flex items-center justify-center gap-1.5 bg-gradient-to-b from-[#9E222D] to-[#6B121B] hover:from-[#B52A36] hover:to-[#7D1721] disabled:opacity-50 disabled:cursor-not-allowed text-[#F5EFE2] font-semibold rounded-lg border border-[#D4A243]/80 transition-colors whitespace-nowrap ${
            compact ? 'flex-1 min-w-0 px-2.5 py-1.5 text-[11px]' : 'px-5 py-2.5 text-sm'
          }`}
        >
          {charUnlocked ? (
            <Play className="w-3.5 h-3.5 fill-current shrink-0" />
          ) : (
            <Lock className="w-3.5 h-3.5 shrink-0 text-[#F0C96F]" />
          )}
          <span className="truncate">
            {!charUnlocked && prevChar
              ? compact
                ? `Tamatkan ${prevChar.name.split(' ')[0]} (5/5)`
                : `Selesaikan 5 Misi ${prevChar.name}`
              : isStageUnlocked(activeMission.stage)
                ? `Mulai Misi ${activeMission.stage}`
                : `Selesaikan Misi ${activeMission.stage - 1}`}
          </span>
        </button>
        {onOpenCoopFromRoster && (
          <button
            type="button"
            onClick={onOpenCoopFromRoster}
            className={`inline-flex items-center justify-center gap-1.5 font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              coopReturnMode
                ? 'bg-[#0F3549] hover:bg-[#154863] border-[#38BDF8] text-[#E0F2FE]'
                : 'bg-[#0F2230]/90 hover:bg-[#163348] border-[#38BDF8]/50 text-[#7DD3FC]'
            } ${compact ? 'px-2.5 py-1.5 text-[10px]' : 'px-4 py-2.5 text-xs sm:text-sm'}`}
            title="Buka Menu Main Online 2P dengan karakter & senjata ini"
          >
            <Wifi className="w-3.5 h-3.5 shrink-0" />
            <span>
              {coopReturnMode
                ? compact
                  ? 'Bawa 2P'
                  : coopReturnMode === 'join'
                    ? 'Bawa ke Gabung Ruang'
                    : 'Bawa ke Buat Ruang'
                : compact
                  ? '2P'
                  : 'Online 2P'}
            </span>
          </button>
        )}
      </div>
    ) : (
      <div className={`flex items-center gap-1.5 ${compact ? 'w-full' : 'flex-wrap'}`}>
        {!progress.trialExhausted && (
          <button
            onClick={onStartTrial}
            className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1 bg-gradient-to-b from-[#2E7D4F] to-[#1D5434] hover:from-[#37945E] hover:to-[#246941] text-[#F5EFE2] font-semibold rounded-lg border border-[#7DD196]/80 whitespace-nowrap ${
              compact ? 'px-2 py-1.5 text-[10px]' : 'px-4 py-2 text-xs'
            }`}
          >
            <Clock className="w-3 h-3 shrink-0" />
            <span>{compact ? `Coba ${trialMinutes}m` : `Uji Coba ${trialMinutes} Menit`}</span>
          </button>
        )}
        <button
          onClick={() => onOpenAccess('buy')}
          className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1 bg-gradient-to-b from-[#9E222D] to-[#6B121B] hover:from-[#B52A36] hover:to-[#7D1721] text-[#F5EFE2] font-semibold rounded-lg border border-[#D4A243]/80 whitespace-nowrap ${
            compact ? 'px-2 py-1.5 text-[10px]' : 'px-4 py-2 text-xs'
          }`}
        >
          <Lock className="w-3 h-3 shrink-0" />
          <span>{compact ? 'Beli' : 'Buka Akses'}</span>
        </button>
        <button
          onClick={() => onOpenAccess('code')}
          className={`inline-flex items-center justify-center bg-[#1A1614] hover:bg-[#26201D] text-[#F0C96F] font-medium rounded-lg border border-[#D4A243]/40 whitespace-nowrap ${
            compact ? 'px-2 py-1.5 text-[10px]' : 'px-3 py-2 text-xs'
          }`}
        >
          <span>Kode</span>
        </button>
      </div>
    );

  const renderHeroGridCell = (char: CharacterDefinition, layout: LayoutMode) => {
    const active = char.id === selectedChar.id;
    const charDone = (progress.completedStages[char.id] ?? []).length;
    const unlocked = isCharacterUnlocked(char.id, progress);

    if (layout === 'portrait') {
      return (
        <button
          key={char.id}
          onClick={() => {
            onSelectChar(char);
            onSelectStage(Math.min(5, charDone + 1));
          }}
          className={`relative flex flex-col items-center justify-center gap-0.5 rounded-lg border min-w-0 min-h-0 h-full px-1 py-0.5 transition-colors overflow-hidden ${
            active
              ? unlocked
                ? 'bg-[#781720]/90 border-[#F0C96F]'
                : 'bg-[#25201D] border-[#D4A243]/70'
              : unlocked
                ? 'bg-[#1B1614] border-white/15 hover:border-[#D4A243]/50'
                : 'bg-[#12100F] border-white/5 opacity-60'
          }`}
        >
          {!unlocked && (
            <Lock className="absolute top-1 right-1 w-2.5 h-2.5 text-[#D4A243]" />
          )}
          <div
            className={`w-5 h-5 sm:w-6 sm:h-6 rounded flex items-center justify-center border border-white/20 shrink-0 ${
              unlocked ? '' : 'grayscale'
            }`}
            style={{ backgroundColor: char.colorHex }}
          >
            <ElementCrest element={char.element} color={char.accentHex} size={13} />
          </div>
          <span className="text-[9px] sm:text-[10px] font-semibold text-[#F5EFE2] truncate w-full text-center leading-tight">
            {char.name.split(' ')[0]}
          </span>
        </button>
      );
    }

    return (
      <button
        key={char.id}
        onClick={() => {
          onSelectChar(char);
          onSelectStage(Math.min(5, charDone + 1));
        }}
        className={`relative flex items-center gap-1.5 rounded-lg border text-left transition-colors min-w-0 min-h-0 h-full px-1.5 py-1 overflow-hidden ${
          active
            ? unlocked
              ? 'bg-[#781720]/85 border-[#F0C96F]'
              : 'bg-[#25201D] border-[#D4A243]/70'
            : unlocked
              ? 'bg-[#1B1614] border-white/15 hover:border-[#D4A243]/50'
              : 'bg-[#12100F] border-white/5 opacity-60'
        }`}
      >
        <div
          className={`rounded-md flex items-center justify-center shrink-0 border border-white/15 ${
            layout === 'landscape' ? 'w-5 h-5' : 'w-7 h-7 xl:w-8 xl:h-8'
          } ${unlocked ? '' : 'grayscale'}`}
          style={{ backgroundColor: char.colorHex }}
        >
          <ElementCrest
            element={char.element}
            color={char.accentHex}
            size={layout === 'landscape' ? 11 : 15}
          />
        </div>
        <div className="min-w-0 flex-1 overflow-hidden">
          <div
            className={`font-semibold text-[#F5EFE2] truncate leading-tight ${
              layout === 'landscape' ? 'text-[9px]' : 'text-[11px] xl:text-xs'
            }`}
          >
            {layout === 'landscape' ? char.name.split(' ')[0] : char.name}
          </div>
          <div
            className={`font-mono-tab truncate leading-tight ${
              unlocked ? 'text-[#C9BFA9]' : 'text-[#D4A243]'
            } ${layout === 'landscape' ? 'text-[8px]' : 'text-[9px] xl:text-[10px]'}`}
          >
            {unlocked
              ? `${charDone}/5${layout === 'desktop' ? ` · ${char.elementLabel}` : ''}`
              : 'Terkunci'}
          </div>
        </div>
        {!unlocked && (
          <Lock
            className={`text-[#D4A243] shrink-0 ${
              layout === 'landscape' ? 'w-2.5 h-2.5' : 'w-3.5 h-3.5'
            }`}
          />
        )}
      </button>
    );
  };

  return (
    <div className="fixed inset-0 w-full h-full max-h-[100dvh] flex flex-col bg-[#0F0D0C] overflow-hidden overscroll-none select-none touch-none-strict">
      {/* Ultra-compact Header (fits every screen cleanly) */}
      <header className="flex items-center justify-between gap-2 px-2.5 sm:px-4 py-1 sm:py-1.5 safe-pad-top safe-pad-x bg-[#15110F] border-b border-[#D4A243]/25 shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1 px-1.5 py-1 text-xs text-[#E7DDC7] hover:text-[#F0C96F] rounded-lg hover:bg-white/5 transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">Kembali</span>
          </button>
          <h1 className="font-display text-xs sm:text-base font-bold text-[#F0C96F] truncate">
            Pilih Pejuang
          </h1>
          <span className="font-mono-tab text-[10px] sm:text-xs text-[#C9BFA9] whitespace-nowrap">
            {unlockedCount}/10
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 text-[11px]">
          {coopReturnMode && onOpenCoopFromRoster && (
            <button
              type="button"
              onClick={onOpenCoopFromRoster}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#0F3549] hover:bg-[#154863] border border-[#38BDF8] text-[#E0F2FE] font-semibold whitespace-nowrap"
            >
              <Wifi className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Kembali ke Online 2P</span>
              <span className="sm:hidden">2P</span>
            </button>
          )}
          {allHeroesComplete && (
            <button
              type="button"
              onClick={onOpenCoronation}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-gradient-to-b from-[#D4A243] to-[#A6781E] text-[#1A120B] font-bold whitespace-nowrap shadow"
            >
              <Crown className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Penobatan Raja</span>
              <span className="sm:hidden">Raja</span>
            </button>
          )}
          {mode !== 'desktop' && (
            <button
              onClick={() => setInfoOpen(true)}
              className="inline-flex items-center gap-1 px-2 py-1 text-[#E7DDC7] hover:text-[#F0C96F] bg-[#1E1815] rounded-lg border border-white/10"
              aria-label="Detail Pejuang"
            >
              <Info className="w-3.5 h-3.5" />
              <span>Info</span>
            </button>
          )}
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
              className="inline-flex items-center gap-1 px-2 py-1 bg-[#8F1D26] hover:bg-[#A6232E] text-[#F5EFE2] font-semibold rounded-lg border border-[#D4A243]/60 whitespace-nowrap"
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

      {/* SINGLE MOUNTED LAYOUT: ZERO SCROLL, ZERO SWIPE, EXACT FULLSCREEN FIT */}
      {mode === 'portrait' && (
        <div className="flex-1 min-h-0 flex flex-col gap-1.5 p-2 safe-pad-x safe-pad-bottom overflow-hidden">
          {/* Top: 3D Hero Showcase + Compact Stats (44% height) */}
          <div className="flex-[4.4] min-h-0 flex gap-2 overflow-hidden">
            <div className="relative w-[50%] h-full min-h-0 rounded-xl overflow-hidden bg-gradient-to-b from-[#241916] via-[#171210] to-[#0F0D0C] border border-[#D4A243]/35 shrink-0">
              <CharacterPreview3D
                character={selectedChar}
                weaponTier={equippedWeaponTier}
                graphicsQuality={progress.graphicsQuality}
              />
              <div className="pointer-events-none absolute top-1.5 left-1.5 flex items-center gap-1">
                <ElementCrest element={selectedChar.element} color={selectedChar.accentHex} size={16} />
                <span className="text-[9px] font-medium text-[#F5EFE2]">{selectedChar.elementLabel}</span>
              </div>
              <div className="pointer-events-none absolute bottom-1.5 left-1.5 right-1.5">
                <div className="font-display text-xs sm:text-sm font-bold text-[#F0C96F] leading-tight truncate">
                  {selectedChar.name}
                </div>
                <div className="text-[9px] text-[#C9BFA9] font-mono-tab">
                  {completed.length}/5 Gulungan
                </div>
              </div>
            </div>

            <div className="flex-1 min-w-0 h-full min-h-0 flex flex-col justify-between bg-[#15110F]/75 border border-white/10 rounded-xl p-2 overflow-hidden">
              <div className="flex flex-col gap-1 sm:gap-1.5 justify-center flex-1 min-h-0">
                {statItems.map((s) => (
                  <div key={s.label} className="text-[9px] sm:text-[10px]">
                    <div className="flex justify-between text-[#C9BFA9] leading-none mb-0.5">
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
              <div className="border-t border-white/10 pt-1 shrink-0">
                {renderWeaponTierBar(true)}
              </div>
            </div>
          </div>

          {/* Middle: Mission Picker + Route Map Trigger + Launch CTA (30% height) */}
          <div className="flex-[3.0] min-h-0 flex flex-col justify-between gap-1 bg-[#15110F]/85 border border-white/10 rounded-xl p-2 overflow-hidden">
            <div className="flex items-center justify-between gap-1.5 text-[10px] sm:text-xs shrink-0">
              <span className="font-semibold truncate" style={{ color: activePath.accentHex }}>
                M{activeMission.stage}: {activePath.shortName} · {activePath.directionLabel}
              </span>
              <button
                type="button"
                onClick={() => setMapOpen(true)}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#231D19] hover:bg-[#302721] border border-[#D4A243]/40 text-[9px] text-[#F0C96F] shrink-0"
              >
                <Compass className="w-2.5 h-2.5" />
                <span>Peta</span>
              </button>
            </div>
            {renderMissionGrid(true)}
            <p className="text-[9px] sm:text-[10px] text-[#C9BFA9] line-clamp-1 leading-tight">
              {activePath.routeStyleLabel} — {activeMission.objective}
            </p>
            {renderLaunchButtons(true)}
          </div>

          {/* Bottom: All 10 Heroes in fixed 5x2 grid (26% height — zero scrolling!) */}
          <div className="flex-[2.6] min-h-0 grid grid-cols-5 grid-rows-2 gap-1 overflow-hidden">
            {CHARACTERS.map((char) => renderHeroGridCell(char, 'portrait'))}
          </div>
        </div>
      )}

      {mode === 'landscape' && (
        <div className="flex-1 min-h-0 flex flex-row gap-1.5 p-1.5 safe-pad-x safe-pad-bottom overflow-hidden touch-none-strict">
          {/* Col 1: 3D Preview */}
          <div className="relative w-[26%] h-full min-h-0 rounded-xl overflow-hidden bg-gradient-to-b from-[#241916] via-[#171210] to-[#0F0D0C] border border-[#D4A243]/35 shrink-0">
            <CharacterPreview3D
              character={selectedChar}
              weaponTier={equippedWeaponTier}
              graphicsQuality={progress.graphicsQuality}
            />
            <div className="pointer-events-none absolute top-1.5 left-1.5 flex items-center gap-1">
              <ElementCrest element={selectedChar.element} color={selectedChar.accentHex} size={14} />
              <span className="text-[9px] text-[#F5EFE2] font-medium">{selectedChar.elementLabel}</span>
            </div>
            <div className="pointer-events-none absolute bottom-1.5 left-1.5 right-1.5">
              <div className="font-display text-xs font-bold text-[#F0C96F] leading-tight truncate">
                {selectedChar.name}
              </div>
              <div className="text-[9px] text-[#C9BFA9] font-mono-tab">
                {completed.length}/5 Gulungan
              </div>
            </div>
          </div>

          {/* Col 2: Compact Stats + Weapon Tier + Mission Picker + Pinned CTA */}
          <div className="flex-1 min-w-0 h-full min-h-0 flex flex-col justify-between gap-1 bg-[#15110F]/80 border border-white/10 rounded-xl p-2 overflow-hidden">
            <div className="grid grid-cols-4 gap-1.5 text-[9px] shrink-0">
              {statItems.map((s) => (
                <div key={s.label}>
                  <div className="flex justify-between text-[#C9BFA9] leading-none mb-0.5">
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

            <div className="shrink-0">{renderWeaponTierBar(true)}</div>

            <div className="flex flex-col gap-1 min-h-0">
              <div className="flex items-center justify-between gap-2 text-[10px] shrink-0">
                <span className="font-semibold truncate" style={{ color: activePath.accentHex }}>
                  M{activeMission.stage}: {activePath.shortName} · {activePath.directionLabel}
                </span>
                <button
                  type="button"
                  onClick={() => setMapOpen(true)}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#231D19] hover:bg-[#302721] border border-[#D4A243]/40 text-[9px] text-[#F0C96F] shrink-0"
                >
                  <Compass className="w-2.5 h-2.5" />
                  <span>Peta</span>
                </button>
              </div>
              {renderMissionGrid(true)}
            </div>

            <div className="flex items-center justify-between gap-2 shrink-0">
              <div className="flex-1 min-w-0">{renderLaunchButtons(true)}</div>
              <span className="hidden md:inline text-[9px] text-[#FFABA3] truncate max-w-[120px] shrink-0">
                Boss: {selectedChar.boss.name}
              </span>
            </div>
          </div>

          {/* Col 3: All 10 Heroes in crisp 2x5 grid — ZERO vertical scrolling! */}
          <aside className="w-[31%] max-w-[235px] h-full min-h-0 shrink-0 grid grid-cols-2 grid-rows-5 gap-1 overflow-hidden">
            {CHARACTERS.map((char) => renderHeroGridCell(char, 'landscape'))}
          </aside>
        </div>
      )}

      {mode === 'desktop' && (
        <div className="flex-1 min-h-0 flex flex-row gap-3 xl:gap-4 p-3 xl:p-4 overflow-hidden">
          {/* Col 1: Full-height 3D Hero Showcase */}
          <div className="relative w-[34%] xl:w-[37%] h-full min-h-0 rounded-xl overflow-hidden bg-gradient-to-b from-[#241916] via-[#171210] to-[#0F0D0C] border border-[#D4A243]/35 shrink-0">
            <CharacterPreview3D
              character={selectedChar}
              weaponTier={equippedWeaponTier}
              graphicsQuality={progress.graphicsQuality}
            />
            <div className="pointer-events-none absolute top-3 left-3 flex items-center gap-2">
              <ElementCrest element={selectedChar.element} color={selectedChar.accentHex} size={22} />
              <span className="text-xs font-medium text-[#F5EFE2]">
                {selectedChar.elementLabel} · {selectedChar.region}
              </span>
            </div>
            <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex items-end justify-between gap-2">
              <div className="min-w-0">
                <h2 className="font-display text-xl xl:text-2xl font-bold text-[#F0C96F] leading-tight truncate">
                  {selectedChar.name}
                </h2>
                <p className="text-xs text-[#C9BFA9] truncate">{selectedChar.title}</p>
              </div>
              <div className="text-right font-mono-tab text-xs text-[#F0C96F] whitespace-nowrap shrink-0">
                {completed.length}/5 Gulungan
              </div>
            </div>
          </div>

          {/* Col 2: Balanced No-Scroll Story / Stats / Skills / Missions / CTA */}
          <div className="flex-1 min-w-0 h-full min-h-0 flex flex-col justify-between gap-2 overflow-hidden bg-[#15110F]/70 border border-white/10 rounded-xl p-3 xl:p-4">
            <p className="text-xs xl:text-sm text-[#DDD2BD] leading-snug line-clamp-3 shrink-0">
              {selectedChar.introStory}
            </p>

            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11px] shrink-0">
              {statItems.map((s) => (
                <div key={s.label}>
                  <div className="flex justify-between text-[#C9BFA9] mb-0.5 leading-none">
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

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/10 text-[11px] min-h-0 overflow-hidden">
              <div className="min-w-0 overflow-hidden space-y-1">
                <div className="flex items-center gap-1 text-[#F0C96F] font-semibold truncate">
                  <Swords className="w-3 h-3 shrink-0" />
                  <span className="truncate">Senjata (5 Tingkat)</span>
                </div>
                {renderWeaponTierBar(false)}
              </div>
              <div className="min-w-0 overflow-hidden">
                <div className="flex items-center gap-1 text-[#F0C96F] font-semibold mb-0.5 truncate">
                  <Sparkles className="w-3 h-3 shrink-0" />
                  <span className="truncate">Jutsu: {selectedChar.jutsuName}</span>
                </div>
                <p className="text-[#B8AC96] leading-snug line-clamp-2">{selectedChar.jutsuDesc}</p>
              </div>
              <div className="min-w-0 overflow-hidden">
                <div className="flex items-center gap-1 text-[#F0C96F] font-semibold mb-0.5 truncate">
                  <Shield className="w-3 h-3 shrink-0" />
                  <span className="truncate">Ultimate: {selectedChar.ultimateName}</span>
                </div>
                <p className="text-[#B8AC96] leading-snug line-clamp-2">{selectedChar.ultimateDesc}</p>
              </div>
              <div className="min-w-0 overflow-hidden">
                <div className="flex items-center gap-1 text-[#E06C65] font-semibold mb-0.5 truncate">
                  <Skull className="w-3 h-3 shrink-0" />
                  <span className="truncate">Boss: {selectedChar.boss.name}</span>
                </div>
                <p className="text-[#B8AC96] leading-snug line-clamp-2">{selectedChar.boss.description}</p>
              </div>
            </div>

            <div className="pt-2 border-t border-white/10 shrink-0 space-y-1.5">
              <div className="flex items-center gap-2.5">
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold truncate" style={{ color: activePath.accentHex }}>
                      M{activeMission.stage}: {activePath.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => setMapOpen(true)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#231D19] hover:bg-[#302721] border border-[#D4A243]/45 text-[10px] text-[#F0C96F] shrink-0"
                    >
                      <Compass className="w-3 h-3" />
                      <span>Peta Rute</span>
                    </button>
                  </div>
                  {renderMissionGrid(false)}
                  <p className="text-[11px] text-[#C9BFA9] line-clamp-1">
                    {activePath.directionLabel} · {activePath.routeStyleLabel} — {activeMission.objective}
                  </p>
                </div>

                {/* Live compact 5-route map embedded per character */}
                <button
                  type="button"
                  onClick={() => setMapOpen(true)}
                  title={`Perbesar Peta 5 Misi ${selectedChar.name}`}
                  className="hidden xl:block w-[132px] h-[84px] rounded-lg overflow-hidden border border-[#D4A243]/45 hover:border-[#F0C96F] bg-[#120F0C] shrink-0 transition-colors"
                >
                  <CharacterMissionMapSvg
                    character={selectedChar}
                    selectedStage={selectedStage}
                    completedStages={completed}
                    isStageUnlocked={isStageUnlocked}
                    onSelectStage={(s) => onSelectStage(s)}
                    compact
                  />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {renderLaunchButtons(false)}
            </div>
          </div>

          {/* Col 3: All 10 Heroes in exact 2x5 grid — ZERO scrolling at any laptop/desktop size! */}
          <aside className="w-[260px] xl:w-[300px] h-full min-h-0 shrink-0 grid grid-cols-2 grid-rows-5 gap-1.5 overflow-hidden">
            {CHARACTERS.map((char) => renderHeroGridCell(char, 'desktop'))}
          </aside>
        </div>
      )}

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
      {mapOpen && (
        <CharacterMissionMapModal
          character={selectedChar}
          selectedStage={selectedStage}
          completedStages={completed}
          isStageUnlocked={isStageUnlocked}
          canPlay={canPlay}
          charUnlocked={charUnlocked}
          onSelectStage={onSelectStage}
          onLaunchMission={(mission) => onLaunchMission(selectedChar, mission)}
          onClose={() => setMapOpen(false)}
        />
      )}
    </div>
  );
}
