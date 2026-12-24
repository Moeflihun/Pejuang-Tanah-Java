import { useRef, useState, type PointerEvent } from 'react';
import type { CharacterDefinition, EngineActionTriggers, HudSnapshot } from '../types/game';

interface TouchControlsProps {
  hud: HudSnapshot;
  character: CharacterDefinition;
  onMove: (x: number, y: number) => void;
  onAction: (action: keyof EngineActionTriggers) => void;
}

export function TouchControls({ hud, character, onMove, onAction }: TouchControlsProps) {
  const ultShort = character.ultimateName.split(' ')[0];
  const padRef = useRef<HTMLDivElement>(null);
  const activePointer = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });

  const updateStick = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const d = Math.hypot(dx, dy);
    if (d > maxR) {
      dx = (dx / d) * maxR;
      dy = (dy / d) * maxR;
    }
    setKnob({ x: dx, y: dy });
    onMove(dx / maxR, dy / maxR);
  };

  const handleDown = (e: PointerEvent<HTMLDivElement>) => {
    if (activePointer.current !== null) return;
    activePointer.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateStick(e.clientX, e.clientY);
  };

  const handleMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== activePointer.current) return;
    updateStick(e.clientX, e.clientY);
  };

  const handleUp = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== activePointer.current) return;
    activePointer.current = null;
    setKnob({ x: 0, y: 0 });
    onMove(0, 0);
  };

  const canJutsu = hud.cooldowns.jutsu <= 0 && hud.chakra >= 26;
  const canUlt = hud.cooldowns.ultimate <= 0 && hud.chakra >= 65;

  const btnBase =
    'touch-none-strict rounded-full flex flex-col items-center justify-center font-semibold border active:scale-95 transition-transform select-none';

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-end justify-between px-3 pb-3 safe-pad-bottom safe-pad-x portrait:px-2.5 portrait:pb-4 landscape:px-5 landscape:pb-3">
      {/* Virtual Analog Stick (Left) */}
      <div
        ref={padRef}
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        onPointerCancel={handleUp}
        className="pointer-events-auto touch-none-strict relative rounded-full bg-[#0F0D0C]/55 border-2 border-[#D4A243]/45 flex items-center justify-center w-[96px] h-[96px] portrait:w-[92px] portrait:h-[92px] landscape:w-[112px] landscape:h-[112px] shrink-0"
        aria-label="Analog Arah"
      >
        <div
          className="rounded-full bg-[#781720]/85 border-2 border-[#F0C96F] w-10 h-10 landscape:w-12 landscape:h-12"
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
        />
      </div>

      {/* Circular Action Buttons (Right) — scaled cleanly for portrait & short landscape */}
      <div className="pointer-events-auto touch-none-strict relative shrink-0 portrait:w-[164px] portrait:h-[148px] landscape:w-[196px] landscape:h-[148px]">
        {/* Main Attack */}
        <button
          onPointerDown={() => onAction('attack')}
          className={`${btnBase} absolute right-0 bottom-0 bg-[#8F1D26]/88 border-[#F0C96F] text-[#F5EFE2] portrait:w-[58px] portrait:h-[58px] landscape:w-[64px] landscape:h-[64px] text-[11px]`}
        >
          Serang
        </button>

        {/* Close-range Rush */}
        <button
          onPointerDown={() => onAction('shuriken')}
          className={`${btnBase} absolute bg-[#1F1917]/82 border-[#D4A243]/65 text-[#F5EFE2] portrait:right-[66px] portrait:bottom-0 portrait:w-[44px] portrait:h-[44px] landscape:right-[74px] landscape:bottom-0.5 landscape:w-[46px] landscape:h-[46px] text-[9px] ${
            hud.cooldowns.shuriken > 0 ? 'opacity-45' : ''
          }`}
        >
          Serbu
        </button>

        {/* Jump */}
        <button
          onPointerDown={() => onAction('jump')}
          className={`${btnBase} absolute bg-[#2E5A3C]/82 border-[#9CE070]/75 text-[#F5EFE2] portrait:right-1 portrait:bottom-[64px] portrait:w-[44px] portrait:h-[44px] landscape:right-1 landscape:bottom-[70px] landscape:w-[46px] landscape:h-[46px] text-[9px]`}
        >
          Lompat
        </button>

        {/* Dash */}
        <button
          onPointerDown={() => onAction('dash')}
          className={`${btnBase} absolute bg-[#1A1614]/82 border-white/35 text-[#E7DDC7] portrait:right-[114px] portrait:bottom-[12px] portrait:w-[40px] portrait:h-[40px] landscape:right-[128px] landscape:bottom-[14px] landscape:w-[42px] landscape:h-[42px] text-[9px] ${
            hud.cooldowns.dash > 0 ? 'opacity-45' : ''
          }`}
        >
          Dash
        </button>

        {/* Elemental Jutsu */}
        <button
          onPointerDown={() => onAction('jutsu')}
          className={`${btnBase} absolute bg-[#7A4B16]/88 border-[#F0C96F] text-[#F5EFE2] portrait:right-[54px] portrait:bottom-[50px] portrait:w-[46px] portrait:h-[46px] landscape:right-[60px] landscape:bottom-[54px] landscape:w-[50px] landscape:h-[50px] text-[9px] ${
            !canJutsu ? 'opacity-40' : ''
          }`}
        >
          <span>Jurus</span>
          {hud.cooldowns.jutsu > 0 && (
            <span className="font-mono-tab text-[8px]">{Math.ceil(hud.cooldowns.jutsu)}</span>
          )}
        </button>

        {/* Unique Character Ultimate (replaces unused Smoke button) */}
        <button
          onPointerDown={() => onAction('ultimate')}
          style={{
            backgroundColor: canUlt ? character.colorHex : '#231C20',
            borderColor: canUlt ? character.accentHex : 'rgba(255,255,255,0.25)',
          }}
          className={`${btnBase} absolute text-[#F5EFE2] portrait:right-[62px] portrait:bottom-[100px] portrait:w-[50px] portrait:h-[50px] landscape:right-[64px] landscape:bottom-[102px] landscape:w-[52px] landscape:h-[52px] text-[8px] leading-tight px-1 shadow-lg ${
            !canUlt ? 'opacity-45' : 'ring-1 ring-[#F0C96F]/70'
          }`}
          title={character.ultimateName}
        >
          <span className="truncate max-w-full font-bold">{ultShort}</span>
          {hud.cooldowns.ultimate > 0 ? (
            <span className="font-mono-tab text-[8px] text-[#F0C96F]">{Math.ceil(hud.cooldowns.ultimate)}</span>
          ) : (
            <span className="text-[7px] opacity-80">ULTI</span>
          )}
        </button>
      </div>
    </div>
  );
}
