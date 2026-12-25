import { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Compass,
  Crown,
  EyeOff,
  Lock,
  Play,
  RotateCcw,
  ScrollText,
  Swords,
  Trees,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  MISSION_MAP_VIEWBOX,
  MISSION_PATH_BY_STAGE,
  MISSION_PATHS,
  type MissionPathArchetype,
} from '../data/missionPaths';
import type {
  CharacterDefinition,
  MissionDefinition,
  MissionPathId,
} from '../types/game';

export function MissionPathIcon({
  id,
  className,
}: {
  id: MissionPathId;
  className?: string;
}) {
  switch (id) {
    case 'alam_liar':
      return <Trees className={className} />;
    case 'pemburu':
      return <Swords className={className} />;
    case 'teka_teki':
      return <ScrollText className={className} />;
    case 'bayangan':
      return <EyeOff className={className} />;
    case 'diplomasi':
      return <Crown className={className} />;
  }
}

/** Compact vector silhouette representing the exact geometry of one mission route */
export function MissionPathGlyph({
  pathId,
  color,
  className = 'w-12 h-8',
}: {
  pathId: MissionPathId;
  color: string;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 60 40" className={className} aria-hidden="true">
      {pathId === 'alam_liar' && (
        <g fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round">
          <path d="M54 22 C44 22, 38 14, 28 16 C20 18, 16 25, 6 20" />
          <path d="M32 16 C30 26, 22 30, 14 32" strokeDasharray="3 3" strokeWidth="1.6" />
          <path d="M22 19 C20 11, 14 8, 8 10" strokeDasharray="3 3" strokeWidth="1.6" />
          <circle cx="6" cy="20" r="3" fill={color} />
        </g>
      )}
      {pathId === 'pemburu' && (
        <g fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round">
          <path d="M6 31 L20 26 L34 20 L48 12" />
          <circle cx="20" cy="26" r="4" fill="#1A1412" />
          <circle cx="34" cy="20" r="4.5" fill="#1A1412" />
          <circle cx="48" cy="12" r="5" fill={color} />
        </g>
      )}
      {pathId === 'teka_teki' && (
        <g fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="square">
          <path d="M30 4 L30 12 L48 12 L48 34 L12 34 L12 22 L30 22" />
          <rect x="26" y="18" width="8" height="8" rx="1" fill={color} stroke="none" />
        </g>
      )}
      {pathId === 'bayangan' && (
        <g fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeDasharray="4 3">
          <path d="M52 34 L36 24 L24 14 L8 8" />
          <path d="M52 34 L30 30 L18 22 L8 8" strokeOpacity="0.65" />
          <circle cx="8" cy="8" r="3" fill={color} stroke="none" />
        </g>
      )}
      {pathId === 'diplomasi' && (
        <g fill="none" stroke={color} strokeWidth="2" strokeLinecap="round">
          <circle cx="30" cy="19" r="12" strokeOpacity="0.65" />
          <path d="M30 36 L30 31 M18 19 L30 19 L42 19 M30 7 L30 19" strokeWidth="1.8" />
          <circle cx="30" cy="7" r="3" fill={color} />
          <circle cx="18" cy="19" r="2.2" fill={color} />
          <circle cx="42" cy="19" r="2.2" fill={color} />
        </g>
      )}
    </svg>
  );
}

interface CharacterMissionMapSvgProps {
  character: CharacterDefinition;
  selectedStage: number;
  completedStages: number[];
  isStageUnlocked: (stage: number) => boolean;
  onSelectStage: (stage: number) => void;
  compact?: boolean;
  viewBox?: string;
  dimUnselected?: boolean;
  interactivePan?: {
    onPointerDown: (e: React.PointerEvent<SVGSVGElement>) => void;
    onPointerMove: (e: React.PointerEvent<SVGSVGElement>) => void;
    onPointerUp: () => void;
  };
}

export function CharacterMissionMapSvg({
  character,
  selectedStage,
  completedStages,
  isStageUnlocked,
  onSelectStage,
  compact = false,
  viewBox = `0 0 ${MISSION_MAP_VIEWBOX.width} ${MISSION_MAP_VIEWBOX.height}`,
  dimUnselected = false,
  interactivePan,
}: CharacterMissionMapSvgProps) {
  const isDim = (stage: number) => dimUnselected && selectedStage !== stage;

  return (
    <svg
      viewBox={viewBox}
      preserveAspectRatio="xMidYMid meet"
      onPointerDown={interactivePan?.onPointerDown}
      onPointerMove={interactivePan?.onPointerMove}
      onPointerUp={interactivePan?.onPointerUp}
      onPointerCancel={interactivePan?.onPointerUp}
      className={`w-full h-full select-none ${
        interactivePan ? 'cursor-grab active:cursor-grabbing touch-none' : ''
      }`}
      role="img"
      aria-label={`Peta 5 jalur misi ${character.name}`}
    >
      <defs>
        <radialGradient id="cmmBgGrad" cx="50%" cy="50%" r="65%">
          <stop offset="0%" stopColor="#261E18" />
          <stop offset="55%" stopColor="#16120E" />
          <stop offset="100%" stopColor="#0C0A08" />
        </radialGradient>
        <radialGradient id="cmmAlam" cx="22%" cy="52%" r="28%">
          <stop offset="0%" stopColor="#2E5A3C" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#2E5A3C" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="cmmPemburu" cx="84%" cy="34%" r="26%">
          <stop offset="0%" stopColor="#781720" stopOpacity="0.38" />
          <stop offset="100%" stopColor="#781720" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="cmmTeki" cx="50%" cy="79%" r="24%">
          <stop offset="0%" stopColor="#8C6A2B" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#8C6A2B" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="cmmBayang" cx="24%" cy="22%" r="25%">
          <stop offset="0%" stopColor="#1E3F5C" stopOpacity="0.38" />
          <stop offset="100%" stopColor="#1E3F5C" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="cmmDiplo" cx="56%" cy="20%" r="22%">
          <stop offset="0%" stopColor="#5B366B" stopOpacity="0.36" />
          <stop offset="100%" stopColor="#5B366B" stopOpacity="0" />
        </radialGradient>
        <pattern id="cmmBatik" width="44" height="44" patternUnits="userSpaceOnUse">
          <path
            d="M22 0 L44 22 L22 44 L0 22 Z"
            fill="none"
            stroke="#D4A243"
            strokeOpacity="0.06"
            strokeWidth="0.8"
          />
        </pattern>
      </defs>

      <rect x="0" y="0" width={MISSION_MAP_VIEWBOX.width} height={MISSION_MAP_VIEWBOX.height} fill="url(#cmmBgGrad)" />
      <rect x="0" y="0" width={MISSION_MAP_VIEWBOX.width} height={MISSION_MAP_VIEWBOX.height} fill="url(#cmmBatik)" />
      <rect x="0" y="0" width={MISSION_MAP_VIEWBOX.width} height={MISSION_MAP_VIEWBOX.height} fill="url(#cmmAlam)" />
      <rect x="0" y="0" width={MISSION_MAP_VIEWBOX.width} height={MISSION_MAP_VIEWBOX.height} fill="url(#cmmPemburu)" />
      <rect x="0" y="0" width={MISSION_MAP_VIEWBOX.width} height={MISSION_MAP_VIEWBOX.height} fill="url(#cmmTeki)" />
      <rect x="0" y="0" width={MISSION_MAP_VIEWBOX.width} height={MISSION_MAP_VIEWBOX.height} fill="url(#cmmBayang)" />
      <rect x="0" y="0" width={MISSION_MAP_VIEWBOX.width} height={MISSION_MAP_VIEWBOX.height} fill="url(#cmmDiplo)" />

      {/* Topographic rings centered on Hub Utama */}
      {[155, 290, 435].map((r) => (
        <circle
          key={r}
          cx={MISSION_MAP_VIEWBOX.hubX}
          cy={MISSION_MAP_VIEWBOX.hubY}
          r={r}
          fill="none"
          stroke="#D4A243"
          strokeOpacity="0.08"
          strokeWidth="1"
          strokeDasharray="4 8"
        />
      ))}

      {/* Subtle terrain clues */}
      <g opacity={isDim(1) ? 0.14 : 0.42} stroke="#498C5F" fill="none" strokeWidth="1.2">
        <path d="M40 315 Q160 330 280 390 T470 465" stroke="#38BDF8" strokeOpacity="0.35" strokeWidth="6" strokeLinecap="round" />
        <polygon points="145,455 157,430 169,455" fill="#1F422B" />
        <polygon points="170,468 184,438 198,468" fill="#1A3925" />
        <polygon points="415,470 427,445 439,470" fill="#1F422B" />
        <polygon points="278,312 290,287 302,312" fill="#1F422B" />
      </g>
      <g opacity={isDim(2) ? 0.14 : 0.48}>
        <polygon points="975,260 1055,135 1135,260" fill="#2A1715" stroke="#B83931" strokeWidth="1" strokeOpacity="0.5" />
        <polygon points="1055,135 1122,110 1185,220 1110,220" fill="#3B1A17" stroke="#EE6C5F" strokeWidth="0.9" strokeOpacity="0.55" />
      </g>
      <g opacity={isDim(3) ? 0.12 : 0.36}>
        <rect x="424" y="462" width="352" height="232" rx="8" fill="none" stroke="#C29438" strokeWidth="1.2" strokeDasharray="6 6" />
        <rect x="488" y="520" width="224" height="122" rx="6" fill="none" stroke="#C29438" strokeWidth="0.9" strokeOpacity="0.6" />
      </g>

      {/* M1: JALUR PENJELAJAH ALAM LIAR (Kiri — Berliku Lebar & Bercabang Akar) */}
      <g
        opacity={isDim(1) ? 0.2 : 1}
        style={{ cursor: 'pointer', transition: 'opacity 180ms' }}
        onClick={() => onSelectStage(1)}
      >
        <path
          d="M600 385 C552 385, 520 416, 472 410 C425 404, 405 352, 360 356 C308 360, 290 426, 236 418 C184 410, 148 390, 96 386"
          fill="none"
          stroke="#183424"
          strokeWidth={selectedStage === 1 ? 20 : 15}
          strokeLinecap="round"
        />
        <path
          d="M600 385 C552 385, 520 416, 472 410 C425 404, 405 352, 360 356 C308 360, 290 426, 236 418 C184 410, 148 390, 96 386"
          fill="none"
          stroke="#63C282"
          strokeWidth={selectedStage === 1 ? 6 : 4.2}
          strokeLinecap="round"
        />
        <path d="M360 356 C360 418, 344 452, 318 492" fill="none" stroke="#63C282" strokeWidth="3" strokeDasharray="6 6" strokeLinecap="round" />
        <path d="M236 418 C222 370, 214 335, 196 300" fill="none" stroke="#63C282" strokeWidth="3" strokeDasharray="6 6" strokeLinecap="round" />
        <path d="M318 492 C230 500, 150 450, 96 386" fill="none" stroke="#498C5F" strokeOpacity="0.55" strokeWidth="2.2" strokeDasharray="4 8" />
        <path d="M196 300 C150 308, 120 342, 96 386" fill="none" stroke="#498C5F" strokeOpacity="0.55" strokeWidth="2.2" strokeDasharray="4 8" />
        {!compact &&
          MISSION_PATHS[0].subPoints.slice(0, -1).map((pt) => (
            <g key={pt.label} transform={`translate(${pt.x}, ${pt.y})`}>
              <circle
                r={pt.kind === 'secret' ? 8 : 6.5}
                fill={pt.kind === 'secret' ? '#332412' : '#183424'}
                stroke={pt.kind === 'secret' ? '#F0C96F' : '#63C282'}
                strokeWidth="2"
              />
              <text
                y={pt.y > 450 ? 19 : -12}
                textAnchor="middle"
                fill={pt.kind === 'secret' ? '#F0C96F' : '#C7E8D0'}
                fontSize="10.5"
                fontWeight="600"
                style={{ paintOrder: 'stroke', stroke: '#0F0D0C', strokeWidth: 3.5 }}
              >
                {pt.label}
              </text>
            </g>
          ))}
      </g>

      {/* M2: JALUR PEMBURU MONSTER LEGENDA (Kanan — Lurus Menanjak & Arena Bundar) */}
      <g
        opacity={isDim(2) ? 0.2 : 1}
        style={{ cursor: 'pointer', transition: 'opacity 180ms' }}
        onClick={() => onSelectStage(2)}
      >
        <path
          d="M600 385 L718 364 L826 326 L932 282 L1030 232 L1122 170"
          fill="none"
          stroke="#3B1917"
          strokeWidth={selectedStage === 2 ? 19 : 14}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M600 385 L718 364 L826 326 L932 282 L1030 232 L1122 170"
          fill="none"
          stroke="#EE6C5F"
          strokeWidth={selectedStage === 2 ? 5.6 : 4}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {MISSION_PATHS[1].subPoints.map((pt) => (
          <g key={pt.label} transform={`translate(${pt.x}, ${pt.y})`}>
            <circle
              r={pt.kind === 'goal' ? 38 : 26}
              fill="#3B1917"
              fillOpacity="0.45"
              stroke="#EE6C5F"
              strokeWidth={selectedStage === 2 ? 2.2 : 1.4}
              strokeOpacity="0.78"
            />
            {!compact && pt.kind !== 'goal' && (
              <text
                y={-32}
                textAnchor="middle"
                fill="#FFD0CA"
                fontSize="10"
                fontWeight="600"
                style={{ paintOrder: 'stroke', stroke: '#0F0D0C', strokeWidth: 3.5 }}
              >
                {pt.label}
              </text>
            )}
          </g>
        ))}
      </g>

      {/* M3: JALUR PEMECAH TEKA-TEKI KUNO (Bawah/Tengah — Spiral & Zig-Zag Labirin) */}
      <g
        opacity={isDim(3) ? 0.2 : 1}
        style={{ cursor: 'pointer', transition: 'opacity 180ms' }}
        onClick={() => onSelectStage(3)}
      >
        <path
          d="M600 385 L600 492 L744 492 L744 662 L456 662 L456 590 L600 590"
          fill="none"
          stroke="#332813"
          strokeWidth={selectedStage === 3 ? 19 : 14}
          strokeLinecap="square"
          strokeLinejoin="miter"
        />
        <path
          d="M600 385 L600 492 L744 492 L744 662 L456 662 L456 590 L600 590"
          fill="none"
          stroke="#F0C96F"
          strokeWidth={selectedStage === 3 ? 5.6 : 3.8}
          strokeLinecap="square"
          strokeLinejoin="miter"
        />
        <rect
          x="564"
          y="554"
          width="72"
          height="72"
          rx="8"
          fill="#332813"
          fillOpacity="0.65"
          stroke="#F0C96F"
          strokeWidth={selectedStage === 3 ? 2.4 : 1.5}
        />
        {!compact &&
          MISSION_PATHS[2].subPoints.slice(0, -1).map((pt) => (
            <g key={pt.label} transform={`translate(${pt.x}, ${pt.y})`}>
              <rect
                x="-6"
                y="-6"
                width="12"
                height="12"
                rx="2"
                fill="#332813"
                stroke="#F0C96F"
                strokeWidth="2"
              />
              <text
                y={pt.y > 600 ? 22 : -12}
                textAnchor="middle"
                fill="#F5E3B3"
                fontSize="10"
                fontWeight="600"
                style={{ paintOrder: 'stroke', stroke: '#0F0D0C', strokeWidth: 3.5 }}
              >
                {pt.label}
              </text>
            </g>
          ))}
      </g>

      {/* M4: JALUR BAYANGAN & PENYUSUPAN (Atas-Kiri Diagonal — Paralel Putus-Putus) */}
      <g
        opacity={isDim(4) ? 0.2 : 1}
        style={{ cursor: 'pointer', transition: 'opacity 180ms' }}
        onClick={() => onSelectStage(4)}
      >
        <path
          d="M600 385 L450 268 L356 162 L152 118"
          fill="none"
          stroke="#7CC8F8"
          strokeWidth={selectedStage === 4 ? 4.2 : 2.8}
          strokeDasharray="10 8"
          strokeLinecap="round"
        />
        <path
          d="M600 385 L438 282 L290 224 L152 118"
          fill="none"
          stroke="#3A8CC4"
          strokeWidth={selectedStage === 4 ? 4.6 : 3.2}
          strokeDasharray="8 7"
          strokeLinecap="round"
        />
        <path
          d="M450 268 C390 265, 220 268, 152 118"
          fill="none"
          stroke="#7CC8F8"
          strokeOpacity="0.48"
          strokeWidth="2.2"
          strokeDasharray="4 9"
        />
        {!compact &&
          MISSION_PATHS[3].subPoints.slice(0, -1).map((pt) => (
            <g key={pt.label} transform={`translate(${pt.x}, ${pt.y})`}>
              <circle r="6.5" fill="#132638" stroke="#7CC8F8" strokeWidth="2" />
              <text
                y={-12}
                textAnchor="middle"
                fill="#BFE6FF"
                fontSize="10"
                fontWeight="600"
                style={{ paintOrder: 'stroke', stroke: '#0F0D0C', strokeWidth: 3.5 }}
              >
                {pt.label}
              </text>
            </g>
          ))}
      </g>

      {/* M5: JALUR DIPLOMASI & ALIANSI (Atas — Lingkaran Hub-and-Spoke) */}
      <g
        opacity={isDim(5) ? 0.2 : 1}
        style={{ cursor: 'pointer', transition: 'opacity 180ms' }}
        onClick={() => onSelectStage(5)}
      >
        <ellipse
          cx="676"
          cy="182"
          rx="126"
          ry="102"
          fill="#2E1B38"
          fillOpacity={selectedStage === 5 ? 0.36 : 0.22}
          stroke="#E8B4F2"
          strokeWidth={selectedStage === 5 ? 4.2 : 3}
          strokeOpacity="0.72"
        />
        <path
          d="M600 385 L656 274"
          stroke="#E8B4F2"
          strokeWidth={selectedStage === 5 ? 6.5 : 5}
          strokeLinecap="round"
        />
        <path
          d="M656 274 L676 174 M656 274 L562 186 M656 274 L790 186 M562 186 L676 174 L790 186 M562 186 L676 84 M676 174 L676 84 M790 186 L676 84"
          stroke="#F5DDFB"
          strokeOpacity="0.86"
          strokeWidth={selectedStage === 5 ? 3.5 : 2.6}
          strokeLinecap="round"
        />
        {!compact &&
          MISSION_PATHS[4].subPoints.slice(0, -1).map((pt) => (
            <g key={pt.label} transform={`translate(${pt.x}, ${pt.y})`}>
              <circle r="7" fill="#2E1B38" stroke="#E8B4F2" strokeWidth="2" />
              <text
                y={pt.y > 240 ? 20 : -12}
                textAnchor="middle"
                fill="#F5DDFB"
                fontSize="10"
                fontWeight="600"
                style={{ paintOrder: 'stroke', stroke: '#0F0D0C', strokeWidth: 3.5 }}
              >
                {pt.label}
              </text>
            </g>
          ))}
      </g>

      {/* Path region titles */}
      {!compact &&
        MISSION_PATHS.map((p) => (
          <g
            key={`lbl-${p.id}`}
            opacity={isDim(p.stage) ? 0.25 : 0.96}
            style={{ cursor: 'pointer' }}
            onClick={() => onSelectStage(p.stage)}
          >
            <text
              x={p.labelPos.x}
              y={p.labelPos.y}
              textAnchor={p.labelPos.align}
              fill={p.accentHex}
              fontSize="13.5"
              fontWeight="700"
              fontFamily="Cinzel, serif"
              style={{ paintOrder: 'stroke', stroke: '#0F0D0C', strokeWidth: 3.5 }}
            >
              M{p.stage}: {p.shortName}
            </text>
            <text
              x={p.labelPos.x}
              y={p.labelPos.y + 15}
              textAnchor={p.labelPos.align}
              fill="#C9BFA9"
              fontSize="10"
              style={{ paintOrder: 'stroke', stroke: '#0F0D0C', strokeWidth: 3 }}
            >
              {p.directionLabel} · {p.routeStyleLabel}
            </text>
          </g>
        ))}

      {/* Central Hub Utama colored by the selected Character */}
      <g transform={`translate(${MISSION_MAP_VIEWBOX.hubX}, ${MISSION_MAP_VIEWBOX.hubY})`}>
        <circle r="50" fill="#1F1713" fillOpacity="0.94" stroke={character.accentHex} strokeWidth="2.4" />
        <circle r="40" fill="none" stroke="#F0C96F" strokeWidth="1" strokeDasharray="3 5" strokeOpacity="0.7" />
        <circle r="30" fill={character.colorHex} stroke="#F0C96F" strokeWidth="2" />
        <text
          y="-3"
          textAnchor="middle"
          fill="#F5EFE2"
          fontSize="10.5"
          fontWeight="700"
          fontFamily="Cinzel, serif"
        >
          HUB
        </text>
        <text y="10" textAnchor="middle" fill="#F0C96F" fontSize="8.5" fontWeight="700">
          {character.name.split(' ')[0].toUpperCase()}
        </text>
        {!compact && (
          <text
            y="66"
            textAnchor="middle"
            fill="#F0C96F"
            fontSize="11"
            fontWeight="700"
            style={{ paintOrder: 'stroke', stroke: '#0F0D0C', strokeWidth: 3 }}
          >
            Markas {character.region}
          </text>
        )}
      </g>

      {/* Primary Interactive Mission Nodes (M1..M5) */}
      {MISSION_PATHS.map((p: MissionPathArchetype) => {
        const done = completedStages.includes(p.stage);
        const unlocked = isStageUnlocked(p.stage);
        const active = selectedStage === p.stage;
        const r = compact ? 34 : 26;

        return (
          <g
            key={p.id}
            data-map-node="true"
            transform={`translate(${p.nodePos.x}, ${p.nodePos.y})`}
            opacity={isDim(p.stage) ? 0.28 : 1}
            style={{ cursor: 'pointer', transition: 'opacity 180ms' }}
            onClick={() => onSelectStage(p.stage)}
          >
            {active && (
              <circle
                r={r + (compact ? 11 : 9)}
                fill="none"
                stroke="#F5EFE2"
                strokeWidth={compact ? 4 : 2.6}
                strokeDasharray={unlocked ? undefined : '5 5'}
              />
            )}
            <circle
              r={r}
              fill={done ? p.accentSoftHex : active ? p.accentHex : unlocked ? '#231C18' : '#181412'}
              stroke={done ? '#F0C96F' : active ? '#F5EFE2' : unlocked ? p.accentHex : '#635A50'}
              strokeWidth={compact ? 4 : 2.6}
            />
            <circle r={r + 18} fill="transparent" />
            <text
              y={compact ? 9 : 6}
              textAnchor="middle"
              fill={active && !done ? '#0F0D0C' : done ? '#F0C96F' : unlocked ? '#F5EFE2' : '#9E927B'}
              fontSize={compact ? 26 : 16}
              fontWeight="800"
              fontFamily="JetBrains Mono, monospace"
            >
              M{p.stage}
            </text>
            {done && (
              <g transform={`translate(${r - 4}, ${-r + 4})`}>
                <circle r={compact ? 13 : 9} fill="#2E5A3C" stroke="#F0C96F" strokeWidth="2" />
                <path
                  d={compact ? 'M-5 0 L-1.5 4 L5.5 -4' : 'M-3.5 0 L-1 2.5 L4 -3'}
                  fill="none"
                  stroke="#F5EFE2"
                  strokeWidth={compact ? 3 : 2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            )}
            {!unlocked && !done && (
              <g transform={`translate(${r - 4}, ${-r + 4})`}>
                <circle r={compact ? 12 : 8.5} fill="#1E1815" stroke="#8F8578" strokeWidth="1.8" />
                <rect x="-3.5" y="-1" width="7" height="5" rx="1" fill="#8F8578" />
              </g>
            )}
            {!compact && (
              <text
                y={r + 17}
                textAnchor="middle"
                fill={unlocked ? '#F5EFE2' : '#8E8477'}
                fontSize="11.5"
                fontWeight="700"
                style={{ paintOrder: 'stroke', stroke: '#0F0D0C', strokeWidth: 4 }}
              >
                {p.shortName}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

interface CharacterMissionMapModalProps {
  character: CharacterDefinition;
  selectedStage: number;
  completedStages: number[];
  isStageUnlocked: (stage: number) => boolean;
  canPlay: boolean;
  charUnlocked: boolean;
  onSelectStage: (stage: number) => void;
  onLaunchMission: (mission: MissionDefinition) => void;
  onClose: () => void;
}

export function CharacterMissionMapModal({
  character,
  selectedStage,
  completedStages,
  isStageUnlocked,
  canPlay,
  charUnlocked,
  onSelectStage,
  onLaunchMission,
  onClose,
}: CharacterMissionMapModalProps) {
  const [focusAll, setFocusAll] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ active: boolean; x: number; y: number; px: number; py: number }>({
    active: false,
    x: 0,
    y: 0,
    px: 0,
    py: 0,
  });

  const activeMission =
    character.missions.find((m) => m.stage === selectedStage) ?? character.missions[0];
  const activePath = MISSION_PATH_BY_STAGE[activeMission.stage] ?? MISSION_PATHS[0];
  const unlocked = charUnlocked && isStageUnlocked(activeMission.stage);
  const done = completedStages.includes(activeMission.stage);

  const viewBox = useMemo(() => {
    if (!focusAll && zoom === 1 && pan.x === 0 && pan.y === 0) {
      return activePath.focusViewBox;
    }
    const vw = MISSION_MAP_VIEWBOX.width / zoom;
    const vh = MISSION_MAP_VIEWBOX.height / zoom;
    const cx = Math.max(vw / 2 - 40, Math.min(MISSION_MAP_VIEWBOX.width - vw / 2 + 40, MISSION_MAP_VIEWBOX.hubX + pan.x));
    const cy = Math.max(vh / 2 - 40, Math.min(MISSION_MAP_VIEWBOX.height - vh / 2 + 40, MISSION_MAP_VIEWBOX.hubY + pan.y));
    return `${(cx - vw / 2).toFixed(1)} ${(cy - vh / 2).toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}`;
  }, [focusAll, activePath.focusViewBox, zoom, pan]);

  const handleSelectStage = (stage: number) => {
    onSelectStage(stage);
  };

  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if ((e.target as HTMLElement).closest?.('[data-map-node="true"]')) return;
    setFocusAll(true);
    dragRef.current = { active: true, x: e.clientX, y: e.clientY, px: pan.x, py: pan.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragRef.current.active) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = MISSION_MAP_VIEWBOX.width / zoom / Math.max(1, rect.width);
    const scaleY = MISSION_MAP_VIEWBOX.height / zoom / Math.max(1, rect.height);
    const dx = (e.clientX - dragRef.current.x) * scaleX;
    const dy = (e.clientY - dragRef.current.y) * scaleY;
    setPan({
      x: Math.max(-360, Math.min(360, dragRef.current.px - dx)),
      y: Math.max(-240, Math.min(240, dragRef.current.py - dy)),
    });
  };

  const onPointerUp = () => {
    dragRef.current.active = false;
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#0F0D0C] text-[#F5EFE2] overflow-hidden overscroll-none touch-none-strict">
      {/* Header */}
      <header className="shrink-0 flex items-center justify-between gap-3 px-3 sm:px-5 py-2.5 bg-[#15110F] border-b border-[#D4A243]/30 safe-pad-top safe-pad-x">
        <div className="flex items-center gap-2.5 min-w-0">
          <Compass className="w-5 h-5 text-[#F0C96F] shrink-0" />
          <div className="min-w-0">
            <h2 className="font-display text-sm sm:text-base font-bold text-[#F0C96F] truncate">
              Peta 5 Misi — {character.name}
            </h2>
            <p className="text-[11px] text-[#C9BFA9] truncate">
              {character.region} · {completedStages.length}/5 Gulungan Selesai
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#221C19] hover:bg-[#2E2622] border border-white/10 text-xs text-[#F5EFE2] shrink-0"
        >
          <X className="w-4 h-4" />
          <span>Tutup</span>
        </button>
      </header>

      {/* Route quick filter strip */}
      <nav className="shrink-0 flex items-center gap-1.5 overflow-x-auto custom-scroll px-3 sm:px-5 py-2 bg-[#161210] border-b border-white/10 safe-pad-x">
        <button
          type="button"
          onClick={() => {
            setFocusAll(true);
            setZoom(1);
            setPan({ x: 0, y: 0 });
          }}
          className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 ${
            focusAll ? 'bg-[#8F1D26] text-[#F5EFE2]' : 'bg-[#221C19] text-[#C9BFA9] hover:text-[#F5EFE2]'
          }`}
        >
          Semua 5 Jalur
        </button>
        {MISSION_PATHS.map((p) => {
          const active = selectedStage === p.stage;
          const isDone = completedStages.includes(p.stage);
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                handleSelectStage(p.stage);
                setFocusAll(false);
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[#2B221D] text-[#F5EFE2] ring-1 ring-[#F0C96F]/70'
                  : 'bg-[#221C19] text-[#C9BFA9] hover:text-[#F5EFE2]'
              }`}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: p.accentHex }}
              />
              <span>
                M{p.stage} · {p.shortName}
              </span>
              {isDone && <CheckCircle2 className="w-3 h-3 text-[#7DD196]" />}
            </button>
          );
        })}
      </nav>

      {/* Main split map + inspector */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        <div className="relative flex-1 min-h-[240px] bg-[#120F0C] overflow-hidden">
          <div className="absolute top-2.5 right-2.5 z-10 flex items-center gap-1 bg-[#161210]/90 border border-white/10 rounded-lg p-1">
            <button
              type="button"
              onClick={() => {
                setFocusAll(true);
                setZoom((z) => Math.min(2.2, Number((z + 0.25).toFixed(2))));
              }}
              aria-label="Perbesar Peta"
              className="p-1.5 rounded hover:bg-[#2A221E] text-[#E7DDC7]"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setFocusAll(true);
                setZoom((z) => Math.max(0.85, Number((z - 0.25).toFixed(2))));
              }}
              aria-label="Perkecil Peta"
              className="p-1.5 rounded hover:bg-[#2A221E] text-[#E7DDC7]"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setFocusAll(true);
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              aria-label="Reset Peta"
              className="p-1.5 rounded hover:bg-[#2A221E] text-[#F0C96F]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          <CharacterMissionMapSvg
            character={character}
            selectedStage={selectedStage}
            completedStages={completedStages}
            isStageUnlocked={isStageUnlocked}
            onSelectStage={(stage) => {
              handleSelectStage(stage);
            }}
            viewBox={viewBox}
            dimUnselected={!focusAll}
            interactivePan={{ onPointerDown, onPointerMove, onPointerUp }}
          />
        </div>

        {/* Mission route detail drawer */}
        <aside className="shrink-0 w-full lg:w-[350px] xl:w-[380px] max-h-[44dvh] lg:max-h-full overflow-y-auto custom-scroll bg-[#161210] border-t lg:border-t-0 lg:border-l border-[#D4A243]/25 p-4 sm:p-5 flex flex-col gap-3 safe-pad-bottom safe-pad-x">
          <div>
            <div
              className="flex items-center gap-1.5 text-xs font-semibold mb-1"
              style={{ color: activePath.accentHex }}
            >
              <MissionPathIcon id={activePath.id} className="w-3.5 h-3.5 shrink-0" />
              <span>
                M{activeMission.stage}: {activePath.name}
              </span>
            </div>
            <h3 className="font-display text-lg sm:text-xl font-bold text-[#F5EFE2]">
              {activeMission.title}
            </h3>
            <p className="text-xs text-[#C9BFA9] mt-0.5">
              {activePath.directionLabel} · {activePath.routeStyleLabel}
            </p>
          </div>

          <div className="flex items-center justify-between gap-2 py-2 px-3 rounded-lg bg-[#201A17] border border-white/10 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium">
              {done ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#7DD196]" />
                  <span className="text-[#9AE6B4]">Selesai</span>
                </>
              ) : unlocked ? (
                <>
                  <Compass className="w-3.5 h-3.5 text-[#F0C96F]" />
                  <span className="text-[#F0C96F]">Tersedia</span>
                </>
              ) : (
                <>
                  <Lock className="w-3.5 h-3.5 text-[#9E927B]" />
                  <span className="text-[#A89C86]">Terkunci</span>
                </>
              )}
            </span>
            <span className="text-[#E7DDC7] font-mono-tab text-[11px] truncate">
              {activeMission.scrollName}
            </span>
          </div>

          <div className="space-y-1.5 text-xs">
            <div className="text-[#F0C96F] font-semibold">Arah & Bentuk Rute</div>
            <p className="text-[#DDD2BD] leading-relaxed">{activePath.routeFlowDesc}</p>
          </div>

          <div className="py-2.5 border-y border-white/10 space-y-1.5 text-xs">
            <div className="text-[#F0C96F] font-semibold">Sasaran Misi ({character.name})</div>
            <p className="text-[#E7DDC7] leading-relaxed">{activeMission.objective}</p>
            <p className="text-[11px] text-[#B8AC96] leading-relaxed pt-1">
              {activeMission.storyText}
            </p>
          </div>

          <div className="mt-auto pt-1 flex flex-col gap-2">
            <button
              type="button"
              disabled={!canPlay || !unlocked}
              onClick={() => {
                onClose();
                onLaunchMission(activeMission);
              }}
              className="inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-gradient-to-b from-[#9E222D] to-[#6B121B] hover:from-[#B52A36] hover:to-[#7D1721] disabled:opacity-50 disabled:cursor-not-allowed text-[#F5EFE2] text-sm font-semibold border border-[#F0C96F]/75"
            >
              {unlocked && canPlay ? (
                <>
                  <Play className="w-4 h-4 fill-current" />
                  <span>Mulai Misi {activeMission.stage}</span>
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" />
                  <span>
                    {!canPlay
                      ? 'Perlu Akses / Uji Coba'
                      : !charUnlocked
                        ? 'Karakter Masih Terkunci'
                        : `Selesaikan Misi ${activeMission.stage - 1}`}
                  </span>
                </>
              )}
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
