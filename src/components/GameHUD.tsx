import { Clock, CloudRain, Leaf, Maximize2, Minimize2, Pause, ScrollText, Shield, Sun, Volume2, VolumeX, Wind, ZoomIn, ZoomOut } from 'lucide-react';
import type { CharacterDefinition, HudSnapshot, MissionDefinition, WeatherKind } from '../types/game';
import { ElementCrest } from './Icons';

function WeatherIcon({ kind }: { kind: WeatherKind }) {
  if (kind === 'hujan_deras') return <CloudRain className="w-3 h-3 text-[#7CC4FA] shrink-0" />;
  if (kind === 'angin_kencang') return <Wind className="w-3 h-3 text-[#C6E6F2] shrink-0" />;
  if (kind === 'badai_pasir') return <Wind className="w-3 h-3 text-[#F0C16F] shrink-0" />;
  if (kind === 'daun_gugur') return <Leaf className="w-3 h-3 text-[#9CE070] shrink-0" />;
  return <Sun className="w-3 h-3 text-[#F7D046] shrink-0" />;
}

interface GameHUDProps {
  hud: HudSnapshot;
  character: CharacterDefinition;
  mission: MissionDefinition;
  collectedCount: number;
  muted: boolean;
  isFullscreen: boolean;
  trialRemainingSec?: number | null;
  onPause: () => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
}

function fmtTrial(sec: number): string {
  const m = Math.floor(Math.max(0, sec) / 60);
  const s = Math.floor(Math.max(0, sec) % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function GameHUD({
  hud,
  character,
  collectedCount,
  muted,
  isFullscreen,
  trialRemainingSec = null,
  onPause,
  onToggleMute,
  onToggleFullscreen,
  onZoomIn,
  onZoomOut,
}: GameHUDProps) {
  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const chakraPct = Math.max(0, Math.min(100, (hud.chakra / Math.max(1, hud.maxChakra)) * 100));
  const bossPct = Math.max(0, Math.min(100, (hud.bossHp / Math.max(1, hud.bossMaxHp)) * 100));
  const bossShieldPct =
    hud.bossMaxShield > 0
      ? Math.max(0, Math.min(100, (hud.bossShield / hud.bossMaxShield) * 100))
      : 0;

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-2 sm:p-3 safe-pad-top safe-pad-x">
      {/* Top Row: Minimal HP/Chakra | Slim Boss Bar | Compact Icon Controls + Radar */}
      <div className="flex items-start justify-between gap-2">
        {/* Top-left: Compact Player HP & Chakra + Optional Online P2 Partner Bar */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2 bg-[#0F0D0C]/72 border border-[#D4A243]/35 rounded-xl px-2 py-1.5 w-[138px] sm:w-[196px]">
            <div
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center border border-[#F0C96F]/45 shrink-0"
              style={{ backgroundColor: character.colorHex }}
            >
              <ElementCrest element={character.element} color={character.accentHex} size={16} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between text-[10px] leading-none mb-1">
                <span className="font-mono-tab text-[#E7DDC7] font-semibold">
                  {hud.hp}
                </span>
                <span className="inline-flex items-center gap-1 text-[#C9BFA9]">
                  <WeatherIcon kind={hud.weatherKind} />
                  <span className="font-mono-tab">{hud.currentPost}/{hud.totalPosts}</span>
                </span>
              </div>
              {/* HP Bar */}
              <div className="h-2 rounded bg-black/70 overflow-hidden mb-1">
                <div
                  className="h-full transition-all duration-100"
                  style={{
                    width: `${hpPct}%`,
                    background:
                      hpPct < 30
                        ? 'linear-gradient(90deg, #8F1D26, #E5484D)'
                        : 'linear-gradient(90deg, #2E5A3C, #58B372)',
                  }}
                />
              </div>
              {/* Chakra Bar */}
              <div className="h-1.5 rounded bg-black/70 overflow-hidden">
                <div
                  className="h-full transition-all duration-100"
                  style={{
                    width: `${chakraPct}%`,
                    background: 'linear-gradient(90deg, #A97B23, #F0C96F)',
                  }}
                />
              </div>
            </div>
          </div>

          {hud.partnerOnline && (
            <div className="bg-[#0F0D0C]/72 border border-[#38BDF8]/45 rounded-lg px-2 py-1 w-[138px] sm:w-[196px]">
              <div className="flex items-center justify-between text-[9px] sm:text-[10px] leading-none mb-1">
                <span className="text-[#7DD3FC] font-semibold truncate mr-1">
                  P2 · {hud.partnerName || 'Rekan'}
                </span>
                <span className="font-mono-tab text-[#E0F2FE] shrink-0">
                  {hud.partnerHp ?? 0}
                </span>
              </div>
              <div className="h-1.5 rounded bg-black/70 overflow-hidden">
                <div
                  className="h-full transition-all duration-150"
                  style={{
                    width: `${Math.max(0, Math.min(100, ((hud.partnerHp ?? 0) / Math.max(1, hud.partnerMaxHp ?? 1)) * 100))}%`,
                    background: 'linear-gradient(90deg, #0284C7, #38BDF8)',
                  }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Top-center: Slim Boss HP & Shield Bar (desktop/landscape) */}
        {hud.bossActive && (
          <div
            className={`hidden md:flex flex-col items-center w-[280px] lg:w-[340px] bg-[#0F0D0C]/76 rounded-xl px-3 py-1.5 border ${
              hud.bossTelegraph ? 'border-[#FF6B6B]' : 'border-[#9E222D]/65'
            }`}
          >
            <div className="w-full flex items-center justify-between text-[11px] mb-0.5">
              <span className="font-display font-bold text-[#F5EFE2] truncate">
                {hud.bossName}
              </span>
              <span className="font-mono-tab text-[#FFABA3]">{hud.bossHp}</span>
            </div>
            <div className="w-full h-2.5 rounded bg-black/75 overflow-hidden">
              <div
                className="h-full transition-all duration-100"
                style={{
                  width: `${bossPct}%`,
                  background: 'linear-gradient(90deg, #6B121B, #D93B3B, #FF8A3D)',
                }}
              />
            </div>
            {hud.bossMaxShield > 0 && hud.bossShield > 0 && (
              <div className="w-full flex items-center gap-1.5 mt-1">
                <Shield className="w-2.5 h-2.5 text-[#8CEBFF] shrink-0" />
                <div className="flex-1 h-1.5 rounded bg-black/75 overflow-hidden">
                  <div
                    className="h-full transition-all duration-100"
                    style={{
                      width: `${bossShieldPct}%`,
                      background: 'linear-gradient(90deg, #0E7490, #38BDF8, #A5F3FC)',
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Top-right: Compact Icon Controls & Mini Radar */}
        <div className="flex flex-col items-end gap-1.5">
          <div className="pointer-events-auto flex items-center gap-0.5 sm:gap-1 bg-[#0F0D0C]/72 border border-[#D4A243]/35 rounded-lg px-1.5 py-1 text-[11px]">
            {trialRemainingSec !== null && (
              <span
                className={`inline-flex items-center gap-0.5 font-mono-tab font-semibold mr-1 ${
                  trialRemainingSec <= 120 ? 'text-[#FFABA3]' : 'text-[#7DD196]'
                }`}
              >
                <Clock className="w-3 h-3 shrink-0" />
                {fmtTrial(trialRemainingSec)}
              </span>
            )}
            <ScrollText className="w-3 h-3 text-[#F0C96F] shrink-0 ml-0.5" />
            <span className="font-mono-tab text-[#F5EFE2] font-semibold mr-1">
              {collectedCount}/5
            </span>
            <button
              onClick={onZoomOut}
              className="p-1 text-[#E7DDC7] hover:text-[#F0C96F] rounded"
              aria-label="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={onZoomIn}
              className="p-1 text-[#E7DDC7] hover:text-[#F0C96F] rounded"
              aria-label="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={onToggleMute}
              className="p-1 text-[#E7DDC7] hover:text-[#F0C96F] rounded"
              aria-label={muted ? 'Nyalakan Suara' : 'Matikan Suara'}
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
            <button
              onClick={onToggleFullscreen}
              className="p-1 text-[#E7DDC7] hover:text-[#F0C96F] rounded"
              aria-label="Layar Penuh"
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>
            <button
              onClick={onPause}
              className="p-1 text-[#E7DDC7] hover:text-[#F0C96F] rounded"
              aria-label="Jeda"
            >
              <Pause className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Mini-map radar (compact on mobile so view stays wide open) */}
          <div className="relative w-14 h-14 sm:w-[74px] sm:h-[74px] rounded-full bg-[#0F0D0C]/68 border border-[#D4A243]/40 overflow-hidden">
            <div className="absolute inset-1.5 rounded-full border border-[#D4A243]/15" />
            {hud.blips.map((b, i) => {
              const left = 50 + b.x * 42;
              const top = 50 + b.z * 42;
              const color =
                b.kind === 'player'
                  ? '#58D68D'
                  : b.kind === 'partner'
                    ? '#38BDF8'
                    : b.kind === 'scroll'
                      ? '#F0C96F'
                      : b.kind === 'boss'
                        ? '#FF4D4D'
                        : b.kind === 'clone'
                          ? '#C27CE6'
                          : '#E67E22';
              const sz =
                b.kind === 'scroll' || b.kind === 'boss' || b.kind === 'player' || b.kind === 'partner'
                  ? 6
                  : 4;
              return (
                <div
                  key={i}
                  className="absolute rounded-full"
                  style={{
                    left: `${left}%`,
                    top: `${top}%`,
                    width: sz,
                    height: sz,
                    marginLeft: -sz / 2,
                    marginTop: -sz / 2,
                    backgroundColor: color,
                  }}
                />
              );
            })}
            <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 text-[8px] font-mono-tab text-[#C9BFA9]">
              {hud.scrollSpawned ? `${hud.scrollDistance}m` : `${hud.postEnemiesRemaining}`}
            </span>
          </div>
        </div>
      </div>

      {/* Mobile Portrait Boss HP Bar (slim, sits cleanly under top row) */}
      {hud.bossActive && (
        <div
          className={`md:hidden mx-auto w-[84%] max-w-xs bg-[#0F0D0C]/74 rounded-lg px-2.5 py-1 border ${
            hud.bossTelegraph ? 'border-[#FF6B6B]' : 'border-[#9E222D]/60'
          } mt-1`}
        >
          <div className="flex justify-between text-[10px] mb-0.5">
            <span className="font-display font-bold text-[#F5EFE2] truncate">{hud.bossName}</span>
            <span className="font-mono-tab text-[#FFABA3]">{hud.bossHp}</span>
          </div>
          <div className="w-full h-1.5 rounded bg-black/75 overflow-hidden">
            <div
              className="h-full"
              style={{
                width: `${bossPct}%`,
                background: 'linear-gradient(90deg, #6B121B, #D93B3B, #FF8A3D)',
              }}
            />
          </div>
          {hud.bossMaxShield > 0 && hud.bossShield > 0 && (
            <div className="w-full h-1 mt-0.5 rounded bg-black/75 overflow-hidden">
              <div
                className="h-full"
                style={{
                  width: `${bossShieldPct}%`,
                  background: 'linear-gradient(90deg, #0E7490, #38BDF8, #A5F3FC)',
                }}
              />
            </div>
          )}
        </div>
      )}

      {/* Subtle micro-toast (only short key events, never blocks combat) */}
      <div className="flex-1 flex flex-col items-center justify-start pt-2 pointer-events-none">
        {hud.bannerText && (
          <div className="px-3 py-1 rounded-full bg-[#0F0D0C]/72 border border-[#D4A243]/45 text-xs font-display font-bold text-[#F0C96F]">
            {hud.bannerText}
          </div>
        )}
      </div>

      {/* Bottom Row: Desktop-only ultra-compact controls + unique Ultimate badge + Combo badge */}
      <div className="flex items-end justify-between gap-2 pb-1">
        <div className="hidden xl:flex items-center gap-2.5 bg-[#0F0D0C]/72 border border-white/10 rounded-lg px-3 py-1.5 text-[11px] text-[#C9BFA9]">
          <span>
            <strong className="font-mono-tab text-[#F0C96F]">{hud.score}</strong> pts
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Pos <strong className="font-mono-tab text-[#F0C96F]">{hud.currentPost}/{hud.totalPosts}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>J · K · L · U · Shift · Space</span>
          <span aria-hidden="true">·</span>
          <span
            className="font-semibold"
            style={{ color: hud.cooldowns.ultimate <= 0 && hud.chakra >= 65 ? character.accentHex : '#9E927B' }}
          >
            U: {character.ultimateName}
            {hud.cooldowns.ultimate > 0 ? ` (${Math.ceil(hud.cooldowns.ultimate)}d)` : ''}
          </span>
        </div>

        {hud.activeBuff && hud.activeBuffTime > 0 && (
          <div className="mx-auto mb-[162px] sm:mb-[176px] md:mb-0 px-2.5 py-0.5 rounded-full bg-[#0F0D0C]/78 border border-[#F0C96F]/55 text-[10px] font-semibold text-[#F0C96F]">
            {hud.activeBuff} · {Math.ceil(hud.activeBuffTime)}d
          </div>
        )}

        {hud.combo >= 2 && (
          <div className="ml-auto mb-[162px] sm:mb-[176px] md:mb-0 bg-[#781720]/82 border border-[#F0C96F]/60 rounded-lg px-2.5 py-1 text-right">
            <div className="font-mono-tab text-base sm:text-lg font-bold text-[#F0C96F] leading-none">
              {hud.combo}x
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
