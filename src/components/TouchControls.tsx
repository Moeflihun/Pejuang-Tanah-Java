import { useRef, useState, type PointerEvent } from 'react';
import type { EngineActionTriggers, HudSnapshot } from '../types/game';

interface TouchControlsProps {
  hud: HudSnapshot;
  onMove: (x: number, y: number) => void;
  onAction: (action: keyof EngineActionTriggers) => void;
}

export function TouchControls({ hud, onMove, onAction }: TouchControlsProps) {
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
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-end justify-between p-4 sm:p-6">
      {/* Virtual Analog Stick (Left) */}
      <div
        ref={padRef}
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        onPointerCancel={handleUp}
        className="pointer-events-auto touch-none-strict relative w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-[#0F0D0C]/70 border-2 border-[#D4A243]/50 flex items-center justify-center"
        aria-label="Analog Arah"
      >
        <div
          className="w-12 h-12 rounded-full bg-[#781720]/90 border-2 border-[#F0C96F]"
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
        />
      </div>

      {/* Circular Action Buttons (Right) */}
      <div className="pointer-events-auto touch-none-strict relative w-48 h-44 sm:w-56 sm:h-48">
        {/* Main Attack */}
        <button
          onPointerDown={() => onAction('attack')}
          className={`${btnBase} absolute right-1 bottom-1 w-16 h-16 sm:w-20 sm:h-20 bg-[#8F1D26]/92 border-[#F0C96F] text-[#F5EFE2] text-xs`}
        >
          Serang
        </button>

        {/* Close-range Ninja Rush Strike */}
        <button
          onPointerDown={() => onAction('shuriken')}
          className={`${btnBase} absolute right-20 bottom-2 w-12 h-12 sm:w-14 sm:h-14 bg-[#1F1917]/90 border-[#D4A243]/70 text-[#F5EFE2] text-[10px] ${
            hud.cooldowns.shuriken > 0 ? 'opacity-50' : ''
          }`}
        >
          Serbu
        </button>

        {/* Jump */}
        <button
          onPointerDown={() => onAction('jump')}
          className={`${btnBase} absolute right-2 bottom-20 w-12 h-12 sm:w-14 sm:h-14 bg-[#2E5A3C]/90 border-[#9CE070]/80 text-[#F5EFE2] text-[10px]`}
        >
          Lompat
        </button>

        {/* Dash */}
        <button
          onPointerDown={() => onAction('dash')}
          className={`${btnBase} absolute right-32 bottom-12 w-11 h-11 sm:w-13 sm:h-13 bg-[#1A1614]/90 border-white/40 text-[#E7DDC7] text-[10px] ${
            hud.cooldowns.dash > 0 ? 'opacity-50' : ''
          }`}
        >
          Dash
        </button>

        {/* Elemental Jutsu */}
        <button
          onPointerDown={() => onAction('jutsu')}
          className={`${btnBase} absolute right-16 bottom-16 w-14 h-14 sm:w-16 sm:h-16 bg-[#7A4B16]/92 border-[#F0C96F] text-[#F5EFE2] text-[10px] ${
            !canJutsu ? 'opacity-45' : ''
          }`}
        >
          <span>Jurus</span>
          {hud.cooldowns.jutsu > 0 && (
            <span className="font-mono-tab text-[9px]">{Math.ceil(hud.cooldowns.jutsu)}</span>
          )}
        </button>

        {/* Ultimate */}
        <button
          onPointerDown={() => onAction('ultimate')}
          className={`${btnBase} absolute right-20 bottom-32 w-12 h-12 sm:w-14 sm:h-14 bg-[#4A1C59]/92 border-[#F0C96F] text-[#F0C96F] text-[10px] ${
            !canUlt ? 'opacity-45' : ''
          }`}
        >
          <span>Ulti</span>
          {hud.cooldowns.ultimate > 0 && (
            <span className="font-mono-tab text-[9px]">{Math.ceil(hud.cooldowns.ultimate)}</span>
          )}
        </button>

        {/* Smoke Bomb */}
        <button
          onPointerDown={() => onAction('smoke')}
          className={`${btnBase} absolute right-36 bottom-26 w-10 h-10 bg-[#2C2826]/90 border-white/30 text-[#DDD2BD] text-[9px]`}
        >
          Asap
        </button>
      </div>
    </div>
  );
}
