import { CloudRain, Leaf, Maximize2, Minimize2, Pause, ScrollText, Shield, Sun, Volume2, VolumeX, Wind, ZoomIn, ZoomOut } from 'lucide-react';
import type { CharacterDefinition, HudSnapshot, MissionDefinition, WeatherKind } from '../types/game';
import { ElementCrest } from './Icons';

function WeatherIcon({ kind }: { kind: WeatherKind }) {
  if (kind === 'hujan_deras') return <CloudRain className="w-3.5 h-3.5 text-[#7CC4FA] shrink-0" />;
  if (kind === 'angin_kencang') return <Wind className="w-3.5 h-3.5 text-[#C6E6F2] shrink-0" />;
  if (kind === 'badai_pasir') return <Wind className="w-3.5 h-3.5 text-[#F0C16F] shrink-0" />;
  if (kind === 'daun_gugur') return <Leaf className="w-3.5 h-3.5 text-[#9CE070] shrink-0" />;
  return <Sun className="w-3.5 h-3.5 text-[#F7D046] shrink-0" />;
}

interface GameHUDProps {
  hud: HudSnapshot;
  character: CharacterDefinition;
  mission: MissionDefinition;
  collectedCount: number;
  muted: boolean;
  isFullscreen: boolean;
  onPause: () => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
}

function fmtTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function GameHUD({
  hud,
  character,
  mission,
  collectedCount,
  muted,
  isFullscreen,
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
  const zoomPct = Math.round((1 / Math.max(0.5, hud.cameraZoom || 1)) * 100);

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-2.5 sm:p-4">
      {/* Top Row: Player Status | Boss Bar | Objective + Mini-map */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-left: Player HP & Chakra */}
        <div className="flex items-center gap-2.5 bg-[#0F0D0C]/85 border border-[#D4A243]/45 rounded-xl px-3 py-2 min-w-[205px] sm:min-w-[250px]">
          <div
            className="w-10 h-10 rounded-lg flex items-center justify-center border border-[#F0C96F]/55 shrink-0"
            style={{ backgroundColor: character.colorHex }}
          >
            <ElementCrest element={character.element} color={character.accentHex} size={22} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2 text-xs mb-1">
              <span className="font-semibold text-[#F5EFE2] truncate">{character.name}</span>
              <span className="font-mono-tab text-[11px] text-[#E7DDC7]">
                {hud.hp}/{hud.maxHp}
              </span>
            </div>
            {/* HP Bar */}
            <div className="h-2.5 rounded bg-black/70 overflow-hidden mb-1.5">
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
            {hud.activeBuff && (
              <div className="mt-1 text-[10px] font-medium text-[#F0C96F]">
                {hud.activeBuff} · {hud.activeBuffTime.toFixed(1)}d
              </div>
            )}
            <div className="mt-1 flex items-center gap-1.5 text-[10px] text-[#DDD2BD] truncate">
              <WeatherIcon kind={hud.weatherKind} />
              <span className="truncate">{hud.zoneName} · {hud.weatherLabel}</span>
            </div>
          </div>
        </div>

        {/* Top-center: Boss HP bar (Stage 5 Boss / Stage 3 Mini-Boss) */}
        {hud.bossActive && (
          <div className="hidden md:flex flex-col items-center w-[340px] lg:w-[420px] bg-[#0F0D0C]/88 border border-[#9E222D]/80 rounded-xl px-4 py-2">
            <div className="w-full flex items-center justify-between text-xs mb-1">
              <span className="font-display font-bold text-[#F5EFE2] truncate">
                {hud.bossName}
                {hud.bossIsMini ? ' (Mini-Boss)' : ''}
              </span>
              <span className="font-mono-tab text-[#FFABA3]">
                {hud.bossHp}/{hud.bossMaxHp}
              </span>
            </div>
            <div className="w-full h-3 rounded bg-black/75 overflow-hidden">
              <div
                className="h-full transition-all duration-100"
                style={{
                  width: `${bossPct}%`,
                  background: 'linear-gradient(90deg, #6B121B, #D93B3B, #FF8A3D)',
                }}
              />
            </div>
            {hud.bossMaxShield > 0 && (
              <div className="w-full mt-1.5">
                <div className="flex items-center justify-between text-[10px] mb-0.5">
                  <span className="inline-flex items-center gap-1 text-[#8CEBFF] font-medium">
                    <Shield className="w-3 h-3" />
                    {hud.bossShield > 0 ? 'Perisai Armor' : 'Perisai Hancur'}
                  </span>
                  <span className="font-mono-tab text-[#B6F3FF]">
                    {hud.bossShield}/{hud.bossMaxShield}
                  </span>
                </div>
                <div className="w-full h-1.5 rounded bg-black/75 overflow-hidden">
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
            {hud.bossTelegraph && (
              <span className="mt-1 text-[11px] font-semibold text-[#FFABA3]">
                Awas: {hud.bossTelegraph}!
              </span>
            )}
          </div>
        )}

        {/* Top-right: Controls, Scroll Counter, Mini-map */}
        <div className="flex flex-col items-end gap-2">
          <div className="pointer-events-auto flex items-center gap-1.5 bg-[#0F0D0C]/85 border border-[#D4A243]/40 rounded-lg px-2.5 py-1.5 text-xs">
            <ScrollText className="w-3.5 h-3.5 text-[#F0C96F] shrink-0" />
            <span className="font-mono-tab text-[#F5EFE2] font-semibold">
              {collectedCount}/5
            </span>
            <span aria-hidden="true" className="text-[#8C6A2B]">·</span>
            <span className="font-mono-tab text-[#C9BFA9]">M{mission.stage}</span>
            <span aria-hidden="true" className="text-[#8C6A2B]">·</span>
            <span className="font-mono-tab text-[#C9BFA9]">{fmtTime(hud.elapsed)}</span>
            <button
              onClick={onZoomOut}
              className="ml-1 p-1 text-[#E7DDC7] hover:text-[#F0C96F] rounded"
              aria-label="Zoom Out Kamera"
              title="Zoom Out Kamera"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono-tab text-[10px] text-[#C9BFA9] min-w-[30px] text-center hidden sm:inline">
              {zoomPct}%
            </span>
            <button
              onClick={onZoomIn}
              className="p-1 text-[#E7DDC7] hover:text-[#F0C96F] rounded"
              aria-label="Zoom In Kamera"
              title="Zoom In Kamera"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={onToggleMute}
              className="ml-0.5 p-1 text-[#E7DDC7] hover:text-[#F0C96F] rounded"
              aria-label={muted ? 'Nyalakan Suara' : 'Matikan Suara'}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              onClick={onToggleFullscreen}
              className="p-1 text-[#E7DDC7] hover:text-[#F0C96F] rounded"
              aria-label="Layar Penuh"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button
              onClick={onPause}
              className="p-1 text-[#E7DDC7] hover:text-[#F0C96F] rounded"
              aria-label="Jeda"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>

          {/* Mini-map radar */}
          <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-[#0F0D0C]/85 border border-[#D4A243]/50 overflow-hidden">
            <div className="absolute inset-2 rounded-full border border-[#D4A243]/20" />
            {hud.blips.map((b, i) => {
              const left = 50 + b.x * 42;
              const top = 50 + b.z * 42;
              const color =
                b.kind === 'player'
                  ? '#58D68D'
                  : b.kind === 'scroll'
                    ? '#F0C96F'
                    : b.kind === 'boss'
                      ? '#FF4D4D'
                      : b.kind === 'clone'
                        ? '#C27CE6'
                        : '#E67E22';
              const sz = b.kind === 'scroll' || b.kind === 'boss' ? 8 : b.kind === 'player' ? 7 : 5;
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
            <span className="absolute bottom-1 left-1/2 -translate-x-1/2 text-[9px] font-mono-tab text-[#C9BFA9]">
              {hud.scrollSpawned ? `${hud.scrollDistance}m` : `${hud.enemiesRemaining}`}
            </span>
          </div>
        </div>
      </div>

      {/* Mobile Boss HP bar */}
      {hud.bossActive && (
        <div className="md:hidden mx-auto w-[92%] max-w-sm bg-[#0F0D0C]/88 border border-[#9E222D]/80 rounded-lg px-3 py-1.5 -mt-4">
          <div className="flex justify-between text-[11px] mb-1">
            <span className="font-display font-bold text-[#F5EFE2] truncate">{hud.bossName}</span>
            <span className="font-mono-tab text-[#FFABA3]">{hud.bossHp}</span>
          </div>
          <div className="w-full h-2 rounded bg-black/75 overflow-hidden">
            <div
              className="h-full"
              style={{
                width: `${bossPct}%`,
                background: 'linear-gradient(90deg, #6B121B, #D93B3B, #FF8A3D)',
              }}
            />
          </div>
          {hud.bossMaxShield > 0 && (
            <div className="w-full mt-1">
              <div className="flex justify-between text-[9px] text-[#8CEBFF] mb-0.5">
                <span className="inline-flex items-center gap-0.5">
                  <Shield className="w-2.5 h-2.5" />
                  {hud.bossShield > 0 ? 'Perisai' : 'Hancur'}
                </span>
                <span className="font-mono-tab">{hud.bossShield}</span>
              </div>
              <div className="w-full h-1 rounded bg-black/75 overflow-hidden">
                <div
                  className="h-full"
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

      {/* Cinematic Center Callout Banner */}
      {hud.bannerText && (
        <div className="mx-auto text-center px-5 py-2.5 bg-[#0F0D0C]/86 border border-[#D4A243]/60 rounded-xl max-w-md">
          <div className="font-display text-lg sm:text-xl font-bold text-[#F0C96F]">
            {hud.bannerText}
          </div>
          {hud.bannerSub && (
            <div className="text-xs text-[#E7DDC7] mt-0.5">{hud.bannerSub}</div>
          )}
        </div>
      )}

      {/* Bottom Desktop Strip: Score, Pos & Key Hint */}
      <div className="flex items-end justify-between gap-2">
        <div className="hidden lg:flex items-center gap-4 bg-[#0F0D0C]/82 border border-white/10 rounded-lg px-3.5 py-2 text-xs text-[#D6CBB3]">
          <span>
            Skor <strong className="font-mono-tab text-[#F0C96F]">{hud.score}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Pos <strong className="font-mono-tab text-[#F0C96F]">{hud.currentPost}/{hud.totalPosts}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Penjaga Pos <strong className="font-mono-tab text-[#F5EFE2]">{hud.postEnemiesRemaining}/{hud.postEnemiesTotal}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            M{mission.stage} · J Serang · K Serbu · L Jurus · U Ultimate · Q Asap · Shift Dash · Space Lompat
          </span>
        </div>

        {/* Combo Pop */}
        {hud.combo >= 2 && (
          <div className="ml-auto bg-[#781720]/90 border border-[#F0C96F]/70 rounded-lg px-3.5 py-1.5 text-right">
            <div className="font-mono-tab text-xl font-bold text-[#F0C96F] leading-none">
              {hud.combo}x
            </div>
            <div className="text-[10px] text-[#F5EFE2]">Kombo</div>
          </div>
        )}
      </div>
    </div>
  );
}
