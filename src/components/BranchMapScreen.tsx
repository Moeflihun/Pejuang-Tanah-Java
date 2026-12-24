import { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Compass,
  Crown,
  EyeOff,
  Home,
  Lock,
  Maximize2,
  Minimize2,
  Play,
  RotateCcw,
  ScrollText,
  Sparkles,
  Star,
  Swords,
  Trees,
  Users,
  Wifi,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  BRANCH_NODE_BY_ID,
  BRANCH_PATH_BY_ID,
  BRANCH_PATHS,
  BRANCH_NODES,
  MAP_VIEWBOX,
  type BranchNodeDef,
  type BranchPathId,
} from '../data/branchMap';
import { hasAllUnlocked } from '../data/characters';
import {
  getBranchNodeStatus,
  getBranchSummary,
  getPathCompletion,
  type BranchMapProgress,
} from '../lib/branchProgress';
import type { CharacterDefinition, GameProgress } from '../types/game';

interface BranchMapScreenProps {
  selectedChar: CharacterDefinition;
  progress: GameProgress;
  branchProgress: BranchMapProgress;
  canPlay: boolean;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onBackHome: () => void;
  onOpenRoster: () => void;
  onOpenCoop?: () => void;
  onSelectBranchNode: (node: BranchNodeDef) => void;
  onOpenAccess?: (tab: 'buy' | 'code') => void;
}

type FilterId = 'semua' | BranchPathId;

function PathIcon({ id, className }: { id: BranchPathId; className?: string }) {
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

export function BranchMapScreen({
  selectedChar,
  progress,
  branchProgress,
  canPlay,
  isFullscreen,
  onToggleFullscreen,
  onBackHome,
  onOpenRoster,
  onOpenCoop,
  onSelectBranchNode,
  onOpenAccess,
}: BranchMapScreenProps) {
  const allUnlocked = hasAllUnlocked(progress);
  const summary = useMemo(() => getBranchSummary(branchProgress), [branchProgress]);

  const [filter, setFilter] = useState<FilterId>('semua');
  const [selectedNodeId, setSelectedNodeId] = useState<string>(() => {
    const firstOpen = BRANCH_NODES.find(
      (n) => getBranchNodeStatus(n, branchProgress, allUnlocked) === 'available',
    );
    return firstOpen?.id ?? 'alam-1';
  });

  // Interactive pan & zoom viewBox state (kept pure local SVG math)
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragRef = useRef<{ active: boolean; x: number; y: number; px: number; py: number }>({
    active: false,
    x: 0,
    y: 0,
    px: 0,
    py: 0,
  });

  const selectedNode = BRANCH_NODE_BY_ID[selectedNodeId] ?? BRANCH_NODES[0];
  const selectedPath = BRANCH_PATH_BY_ID[selectedNode.pathId];
  const selectedStatus = getBranchNodeStatus(selectedNode, branchProgress, allUnlocked);
  const selectedRecord = branchProgress.completedNodes[selectedNode.id];

  const activeViewBox = useMemo(() => {
    if (filter !== 'semua' && zoom === 1 && pan.x === 0 && pan.y === 0) {
      return BRANCH_PATH_BY_ID[filter].focusViewBox;
    }
    const vw = MAP_VIEWBOX.width / zoom;
    const vh = MAP_VIEWBOX.height / zoom;
    const cx = Math.max(vw / 2 - 40, Math.min(MAP_VIEWBOX.width - vw / 2 + 40, MAP_VIEWBOX.hubX + pan.x));
    const cy = Math.max(vh / 2 - 40, Math.min(MAP_VIEWBOX.height - vh / 2 + 40, MAP_VIEWBOX.hubY + pan.y));
    return `${(cx - vw / 2).toFixed(1)} ${(cy - vh / 2).toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}`;
  }, [filter, zoom, pan]);

  const handleSelectFilter = (next: FilterId) => {
    setFilter(next);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    if (next !== 'semua') {
      const target = BRANCH_NODES.find(
        (n) => n.pathId === next && getBranchNodeStatus(n, branchProgress, allUnlocked) === 'available',
      ) ?? BRANCH_NODES.find((n) => n.pathId === next);
      if (target) setSelectedNodeId(target.id);
    }
  };

  const handleResetView = () => {
    setFilter('semua');
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handleAdjustZoom = (delta: number) => {
    if (filter !== 'semua') setFilter('semua');
    setZoom((z) => Math.max(0.85, Math.min(2.2, Number((z + delta).toFixed(2)))));
  };

  const onPointerDownMap = (e: React.PointerEvent<SVGSVGElement>) => {
    if ((e.target as HTMLElement).closest?.('[data-map-node="true"]')) return;
    if (filter !== 'semua') setFilter('semua');
    dragRef.current = { active: true, x: e.clientX, y: e.clientY, px: pan.x, py: pan.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMoveMap = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragRef.current.active) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = MAP_VIEWBOX.width / zoom / Math.max(1, rect.width);
    const scaleY = MAP_VIEWBOX.height / zoom / Math.max(1, rect.height);
    const dx = (e.clientX - dragRef.current.x) * scaleX;
    const dy = (e.clientY - dragRef.current.y) * scaleY;
    setPan({
      x: Math.max(-360, Math.min(360, dragRef.current.px - dx)),
      y: Math.max(-240, Math.min(240, dragRef.current.py - dy)),
    });
  };

  const onPointerUpMap = () => {
    dragRef.current.active = false;
  };

  const isDimmedPath = (pathId: BranchPathId) => filter !== 'semua' && filter !== pathId;

  const handleLaunchNode = () => {
    if (selectedStatus === 'locked') return;
    if (!canPlay && onOpenAccess && selectedNode.pathId === 'pemburu') {
      onOpenAccess('buy');
      return;
    }
    onSelectBranchNode(selectedNode);
  };

  const requirementTitles = selectedNode.requires
    .map((id) => BRANCH_NODE_BY_ID[id]?.title)
    .filter(Boolean)
    .join(' / ');

  return (
    <div className="relative w-full h-full flex flex-col bg-[#0F0D0C] text-[#F5EFE2] overflow-hidden">
      {/* Compact top navigation bar following 3-zone structure */}
      <header className="shrink-0 z-20 flex items-center justify-between gap-3 px-3 sm:px-5 py-2.5 bg-[#14100E]/95 border-b border-[#D4A243]/25 safe-pad-top safe-pad-x">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#201A17] hover:bg-[#2A221E] border border-white/10 text-xs text-[#E7DDC7] whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Menu Utama</span>
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-sm sm:text-base font-bold text-[#F0C96F] truncate">
              Peta 5 Jalur Misi
            </h1>
            <div className="text-[11px] text-[#C9BFA9] font-mono-tab whitespace-nowrap truncate">
              {summary.completedCount}/{summary.totalNodes} titik · {summary.totalStars}/{summary.maxStars} bintang · {branchProgress.totalBonusScore} skor peta
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenRoster}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#1F1917] hover:bg-[#2A221E] border border-[#D4A243]/35 text-xs text-[#F0C96F] whitespace-nowrap shrink-0"
          >
            <Users className="w-3.5 h-3.5" />
            <span className="hidden md:inline">{selectedChar.name}</span>
          </button>
          {onOpenCoop && (
            <button
              type="button"
              onClick={onOpenCoop}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0F2230] hover:bg-[#143044] border border-[#38BDF8]/40 text-xs text-[#7DD3FC] whitespace-nowrap shrink-0"
            >
              <Wifi className="w-3.5 h-3.5" />
              <span>2P</span>
            </button>
          )}
          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label="Layar Penuh"
            className="p-1.5 rounded-lg bg-[#1F1917] hover:bg-[#2A221E] border border-white/10 text-[#E7DDC7]"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Segmented path filter tabs */}
      <nav
        aria-label="Filter Jalur Misi"
        className="shrink-0 z-20 flex items-center gap-1.5 overflow-x-auto custom-scroll px-3 sm:px-5 py-2 bg-[#161210]/90 border-b border-white/10 safe-pad-x"
      >
        <button
          type="button"
          onClick={() => handleSelectFilter('semua')}
          className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
            filter === 'semua'
              ? 'bg-[#8F1D26] text-[#F5EFE2]'
              : 'bg-[#211B18] text-[#C9BFA9] hover:text-[#F5EFE2]'
          }`}
        >
          Semua Jalur
        </button>
        {BRANCH_PATHS.map((p) => {
          const stat = getPathCompletion(p.id, branchProgress);
          const active = filter === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => handleSelectFilter(p.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'bg-[#2B221D] text-[#F5EFE2] ring-1 ring-[#F0C96F]/70'
                  : 'bg-[#211B18] text-[#C9BFA9] hover:text-[#F5EFE2]'
              }`}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: p.accentHex }}
                aria-hidden="true"
              />
              <span>{p.shortName}</span>
              <span className="font-mono-tab text-[10px] text-[#A89C86]">
                {stat.done}/{stat.total}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Main split workspace: Interactive SVG Cartography + Detail Inspector */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Interactive SVG Map Viewport */}
        <div className="relative flex-1 min-h-[260px] overflow-hidden bg-[#120F0C]">
          {/* Subtle zoom / recenter controls */}
          <div className="absolute top-2.5 right-2.5 z-10 flex items-center gap-1 bg-[#161210]/90 border border-white/10 rounded-lg p-1">
            <button
              type="button"
              onClick={() => handleAdjustZoom(0.25)}
              aria-label="Perbesar Peta"
              className="p-1.5 rounded hover:bg-[#2A221E] text-[#E7DDC7]"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => handleAdjustZoom(-0.25)}
              aria-label="Perkecil Peta"
              className="p-1.5 rounded hover:bg-[#2A221E] text-[#E7DDC7]"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleResetView}
              aria-label="Pusatkan ke Hub Utama"
              title="Pusatkan ke Hub Utama"
              className="p-1.5 rounded hover:bg-[#2A221E] text-[#F0C96F]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Map legend strip (clean unboxed text) */}
          <div className="hidden sm:flex items-center gap-3 absolute bottom-2.5 left-3 z-10 px-3 py-1.5 rounded-lg bg-[#14100E]/88 border border-white/10 text-[11px] text-[#C9BFA9]">
            <span className="inline-flex items-center gap-1">
              <Lock className="w-3 h-3 text-[#7D7468]" />
              Terkunci
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <Compass className="w-3 h-3 text-[#F0C96F]" />
              Tersedia
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <Check className="w-3 h-3 text-[#63C282]" />
              Selesai
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-[#9E927B]">Geser layar untuk menjelajah</span>
          </div>

          <svg
            viewBox={activeViewBox}
            preserveAspectRatio="xMidYMid meet"
            onPointerDown={onPointerDownMap}
            onPointerMove={onPointerMoveMap}
            onPointerUp={onPointerUpMap}
            onPointerCancel={onPointerUpMap}
            className="w-full h-full select-none cursor-grab active:cursor-grabbing touch-none"
            role="img"
            aria-label="Peta 5 Jalur Misi Bercabang Pejuang Tanah Java"
          >
            <defs>
              <radialGradient id="mapBgGrad" cx="50%" cy="50%" r="65%">
                <stop offset="0%" stopColor="#261E18" />
                <stop offset="55%" stopColor="#16120E" />
                <stop offset="100%" stopColor="#0C0A08" />
              </radialGradient>
              <radialGradient id="alamZone" cx="22%" cy="52%" r="28%">
                <stop offset="0%" stopColor="#2E5A3C" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#2E5A3C" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="pemburuZone" cx="84%" cy="34%" r="26%">
                <stop offset="0%" stopColor="#781720" stopOpacity="0.36" />
                <stop offset="100%" stopColor="#781720" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="tekiZone" cx="50%" cy="79%" r="24%">
                <stop offset="0%" stopColor="#8C6A2B" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#8C6A2B" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="bayangZone" cx="24%" cy="22%" r="25%">
                <stop offset="0%" stopColor="#1E3F5C" stopOpacity="0.36" />
                <stop offset="100%" stopColor="#1E3F5C" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="diploZone" cx="56%" cy="20%" r="22%">
                <stop offset="0%" stopColor="#5B366B" stopOpacity="0.34" />
                <stop offset="100%" stopColor="#5B366B" stopOpacity="0" />
              </radialGradient>
              <pattern id="batikGrid" width="44" height="44" patternUnits="userSpaceOnUse">
                <path
                  d="M22 0 L44 22 L22 44 L0 22 Z"
                  fill="none"
                  stroke="#D4A243"
                  strokeOpacity="0.06"
                  strokeWidth="0.8"
                />
              </pattern>
            </defs>

            {/* Base antique cartography parchment-obsidian canvas */}
            <rect x="0" y="0" width={MAP_VIEWBOX.width} height={MAP_VIEWBOX.height} fill="url(#mapBgGrad)" />
            <rect x="0" y="0" width={MAP_VIEWBOX.width} height={MAP_VIEWBOX.height} fill="url(#batikGrid)" />

            {/* Subtle elemental territory washes */}
            <rect x="0" y="0" width={MAP_VIEWBOX.width} height={MAP_VIEWBOX.height} fill="url(#alamZone)" />
            <rect x="0" y="0" width={MAP_VIEWBOX.width} height={MAP_VIEWBOX.height} fill="url(#pemburuZone)" />
            <rect x="0" y="0" width={MAP_VIEWBOX.width} height={MAP_VIEWBOX.height} fill="url(#tekiZone)" />
            <rect x="0" y="0" width={MAP_VIEWBOX.width} height={MAP_VIEWBOX.height} fill="url(#bayangZone)" />
            <rect x="0" y="0" width={MAP_VIEWBOX.width} height={MAP_VIEWBOX.height} fill="url(#diploZone)" />

            {/* Topographic elevation rings centered on Hub Utama */}
            {[155, 290, 435].map((r) => (
              <circle
                key={r}
                cx={MAP_VIEWBOX.hubX}
                cy={MAP_VIEWBOX.hubY}
                r={r}
                fill="none"
                stroke="#D4A243"
                strokeOpacity="0.08"
                strokeWidth="1"
                strokeDasharray="4 8"
              />
            ))}

            {/* Compass Rose (bottom-right open space) */}
            <g transform="translate(1070, 625)" opacity="0.55">
              <circle cx="0" cy="0" r="46" fill="none" stroke="#D4A243" strokeWidth="1" strokeOpacity="0.5" />
              <circle cx="0" cy="0" r="34" fill="none" stroke="#D4A243" strokeWidth="0.7" strokeOpacity="0.35" />
              <path d="M0 -52 L7 -8 L52 0 L7 8 L0 52 L-7 8 L-52 0 L-7 -8 Z" fill="#D4A243" fillOpacity="0.24" stroke="#F0C96F" strokeWidth="0.9" />
              <text x="0" y="-58" textAnchor="middle" fill="#F0C96F" fontSize="11" fontFamily="Cinzel, serif">U</text>
              <text x="0" y="68" textAnchor="middle" fill="#C9BFA9" fontSize="10" fontFamily="Cinzel, serif">S</text>
              <text x="64" y="4" textAnchor="middle" fill="#C9BFA9" fontSize="10" fontFamily="Cinzel, serif">T</text>
              <text x="-64" y="4" textAnchor="middle" fill="#C9BFA9" fontSize="10" fontFamily="Cinzel, serif">B</text>
            </g>

            {/* Decorative terrain sketches matching each biome direction */}
            {/* 1. Forest & river hints (Left) */}
            <g opacity={isDimmedPath('alam_liar') ? 0.14 : 0.42} stroke="#498C5F" fill="none" strokeWidth="1.2">
              <path d="M40 315 Q160 330 280 390 T470 465" stroke="#38BDF8" strokeOpacity="0.35" strokeWidth="6" strokeLinecap="round" />
              <polygon points="145,455 157,430 169,455" fill="#1F422B" />
              <polygon points="170,468 184,438 198,468" fill="#1A3925" />
              <polygon points="415,470 427,445 439,470" fill="#1F422B" />
              <polygon points="278,312 290,287 302,312" fill="#1F422B" />
            </g>

            {/* 2. Mountain peak ridge behind Pemburu Boss (Right) */}
            <g opacity={isDimmedPath('pemburu') ? 0.14 : 0.45}>
              <polygon points="975,260 1055,135 1135,260" fill="#2A1715" stroke="#B83931" strokeWidth="1" strokeOpacity="0.5" />
              <polygon points="1055,135 1122,110 1185,220 1110,220" fill="#3B1A17" stroke="#EE6C5F" strokeWidth="0.9" strokeOpacity="0.55" />
            </g>

            {/* 3. Subterranean labyrinth border grid (Bottom) */}
            <g opacity={isDimmedPath('teka_teki') ? 0.12 : 0.36}>
              <rect x="424" y="462" width="352" height="232" rx="8" fill="none" stroke="#C29438" strokeWidth="1.2" strokeDasharray="6 6" />
              <rect x="488" y="520" width="224" height="122" rx="6" fill="none" stroke="#C29438" strokeWidth="0.9" strokeOpacity="0.6" />
            </g>

            {/* ------------------------------------------------------------- */}
            {/* ROUTE 1: JALUR PENJELAJAH ALAM LIAR (Kiri — Berliku & Bercabang) */}
            {/* ------------------------------------------------------------- */}
            <g opacity={isDimmedPath('alam_liar') ? 0.18 : 1} style={{ transition: 'opacity 200ms' }}>
              <path
                d="M600 385 C552 385, 520 416, 472 410 C425 404, 405 352, 360 356 C308 360, 290 426, 236 418 C184 410, 148 390, 96 386"
                fill="none"
                stroke="#183424"
                strokeWidth="16"
                strokeLinecap="round"
              />
              <path
                d="M600 385 C552 385, 520 416, 472 410 C425 404, 405 352, 360 356 C308 360, 290 426, 236 418 C184 410, 148 390, 96 386"
                fill="none"
                stroke="#63C282"
                strokeWidth="4.5"
                strokeLinecap="round"
              />
              {/* Organic root side-branches to secret chests */}
              <path
                d="M360 356 C360 418, 344 452, 318 492"
                fill="none"
                stroke="#63C282"
                strokeWidth="2.8"
                strokeDasharray="6 6"
                strokeLinecap="round"
              />
              <path
                d="M236 418 C222 370, 214 335, 196 300"
                fill="none"
                stroke="#63C282"
                strokeWidth="2.8"
                strokeDasharray="6 6"
                strokeLinecap="round"
              />
              <path
                d="M318 492 C230 500, 150 450, 96 386"
                fill="none"
                stroke="#498C5F"
                strokeOpacity="0.45"
                strokeWidth="2"
                strokeDasharray="4 8"
              />
              <path
                d="M196 300 C150 308, 120 342, 96 386"
                fill="none"
                stroke="#498C5F"
                strokeOpacity="0.45"
                strokeWidth="2"
                strokeDasharray="4 8"
              />
            </g>

            {/* ------------------------------------------------------------- */}
            {/* ROUTE 2: JALUR PEMBURU MONSTER LEGENDA (Kanan — Lurus & Arena) */}
            {/* ------------------------------------------------------------- */}
            <g opacity={isDimmedPath('pemburu') ? 0.18 : 1} style={{ transition: 'opacity 200ms' }}>
              <path
                d="M600 385 L718 364 L826 326 L932 282 L1030 232 L1122 170"
                fill="none"
                stroke="#3B1917"
                strokeWidth="15"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M600 385 L718 364 L826 326 L932 282 L1030 232 L1122 170"
                fill="none"
                stroke="#EE6C5F"
                strokeWidth="4.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Widening circular arena rings at every battle node */}
              {BRANCH_NODES.filter((n) => n.pathId === 'pemburu').map((n) => (
                <circle
                  key={`arena-ring-${n.id}`}
                  cx={n.x}
                  cy={n.y}
                  r={n.kind === 'boss' ? 40 : 30}
                  fill="#3B1917"
                  fillOpacity="0.42"
                  stroke="#EE6C5F"
                  strokeWidth={n.kind === 'boss' ? 2.2 : 1.4}
                  strokeOpacity="0.7"
                />
              ))}
            </g>

            {/* ------------------------------------------------------------- */}
            {/* ROUTE 3: JALUR TEKA-TEKI KUNO (Bawah — Spiral & Zig-Zag)      */}
            {/* ------------------------------------------------------------- */}
            <g opacity={isDimmedPath('teka_teki') ? 0.18 : 1} style={{ transition: 'opacity 200ms' }}>
              <path
                d="M600 385 L600 492 L744 492 L744 662 L456 662 L456 590 L600 590"
                fill="none"
                stroke="#332813"
                strokeWidth="14"
                strokeLinecap="square"
                strokeLinejoin="miter"
              />
              <path
                d="M600 385 L600 492 L744 492 L744 662 L456 662 L456 590 L600 590"
                fill="none"
                stroke="#F0C96F"
                strokeWidth="3.8"
                strokeLinecap="square"
                strokeLinejoin="miter"
              />
              {/* Subtle square chamber frame around Relik Suci */}
              <rect
                x="568"
                y="558"
                width="64"
                height="64"
                rx="6"
                fill="#332813"
                fillOpacity="0.55"
                stroke="#F0C96F"
                strokeWidth="1.4"
              />
            </g>

            {/* ------------------------------------------------------------- */}
            {/* ROUTE 4: JALUR BAYANGAN & PENYUSUPAN (Atas-Kiri — Paralel)    */}
            {/* ------------------------------------------------------------- */}
            <g opacity={isDimmedPath('bayangan') ? 0.18 : 1} style={{ transition: 'opacity 200ms' }}>
              {/* 3 parallel dashed stealth routes hugging the NW edge */}
              <path
                d="M600 385 L450 268 L356 162 L152 118"
                fill="none"
                stroke="#7CC8F8"
                strokeWidth="2.8"
                strokeDasharray="9 8"
                strokeLinecap="round"
              />
              <path
                d="M600 385 L438 282 L290 224 L152 118"
                fill="none"
                stroke="#3A8CC4"
                strokeWidth="3.4"
                strokeDasharray="8 7"
                strokeLinecap="round"
              />
              <path
                d="M450 268 C390 265, 220 268, 152 118"
                fill="none"
                stroke="#7CC8F8"
                strokeOpacity="0.42"
                strokeWidth="2"
                strokeDasharray="4 9"
              />
            </g>

            {/* ------------------------------------------------------------- */}
            {/* ROUTE 5: JALUR DIPLOMASI & ALIANSI (Atas — Hub-and-Spoke)     */}
            {/* ------------------------------------------------------------- */}
            <g opacity={isDimmedPath('diplomasi') ? 0.18 : 1} style={{ transition: 'opacity 200ms' }}>
              {/* Wide bright ring uniting the alliance network */}
              <ellipse
                cx="676"
                cy="182"
                rx="126"
                ry="102"
                fill="#2E1B38"
                fillOpacity="0.22"
                stroke="#E8B4F2"
                strokeWidth="3.2"
                strokeOpacity="0.6"
              />
              {/* Bidirectional wide golden/lavender hub-and-spoke lines */}
              <path
                d="M600 385 L656 274"
                stroke="#E8B4F2"
                strokeWidth="5.5"
                strokeLinecap="round"
              />
              <path
                d="M656 274 L676 174 M656 274 L562 186 M656 274 L790 186 M562 186 L676 174 L790 186 M562 186 L676 84 M676 174 L676 84 M790 186 L676 84"
                stroke="#F5DDFB"
                strokeOpacity="0.82"
                strokeWidth="2.8"
                strokeLinecap="round"
              />
            </g>

            {/* Region path titles positioned clearly along each wing */}
            {BRANCH_PATHS.map((p) => (
              <g
                key={`label-${p.id}`}
                opacity={isDimmedPath(p.id) ? 0.25 : 0.95}
                style={{ cursor: 'pointer' }}
                onClick={() => handleSelectFilter(filter === p.id ? 'semua' : p.id)}
              >
                <text
                  x={p.labelPos.x}
                  y={p.labelPos.y}
                  textAnchor={p.labelPos.align}
                  fill={p.accentHex}
                  fontSize="13.5"
                  fontWeight="700"
                  fontFamily="Cinzel, serif"
                >
                  {p.order}. {p.name}
                </text>
                <text
                  x={p.labelPos.x}
                  y={p.labelPos.y + 15}
                  textAnchor={p.labelPos.align}
                  fill="#C9BFA9"
                  fontSize="10"
                >
                  {p.directionLabel} · {p.routeStyleLabel}
                </text>
              </g>
            ))}

            {/* ------------------------------------------------------------- */}
            {/* CENTRAL HUB UTAMA (MARKAS AWAL)                               */}
            {/* ------------------------------------------------------------- */}
            <g transform={`translate(${MAP_VIEWBOX.hubX}, ${MAP_VIEWBOX.hubY})`}>
              <circle r="48" fill="#1F1713" fillOpacity="0.92" stroke="#D4A243" strokeWidth="2.2" />
              <circle r="39" fill="none" stroke="#F0C96F" strokeWidth="1" strokeDasharray="3 5" strokeOpacity="0.7" />
              <circle r="28" fill="#781720" stroke="#F0C96F" strokeWidth="2" />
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
              <text
                y="10"
                textAnchor="middle"
                fill="#F0C96F"
                fontSize="9"
                fontWeight="600"
              >
                UTAMA
              </text>
              <text
                y="64"
                textAnchor="middle"
                fill="#F0C96F"
                fontSize="10.5"
                fontWeight="700"
              >
                Markas Awal
              </text>
            </g>

            {/* ------------------------------------------------------------- */}
            {/* INTERACTIVE MISSION NODES WITH STATUS & STARS                 */}
            {/* ------------------------------------------------------------- */}
            {BRANCH_NODES.map((node) => {
              const pathMeta = BRANCH_PATH_BY_ID[node.pathId];
              const status = getBranchNodeStatus(node, branchProgress, allUnlocked);
              const rec = branchProgress.completedNodes[node.id];
              const isSelected = selectedNodeId === node.id;
              const isDim = isDimmedPath(node.pathId);
              const r = node.kind === 'boss' || node.kind === 'palace' || node.kind === 'relic' ? 23 : node.optional ? 17 : 19;

              return (
                <g
                  key={node.id}
                  data-map-node="true"
                  transform={`translate(${node.x}, ${node.y})`}
                  opacity={isDim ? 0.22 : 1}
                  style={{ cursor: 'pointer', transition: 'opacity 200ms' }}
                  onClick={() => {
                    setSelectedNodeId(node.id);
                  }}
                >
                  {/* Selection ring */}
                  {isSelected && (
                    <circle
                      r={r + 8}
                      fill="none"
                      stroke="#F5EFE2"
                      strokeWidth="2.2"
                      strokeDasharray={status === 'locked' ? '4 4' : undefined}
                    />
                  )}
                  {/* Available outer halo */}
                  {status === 'available' && !isSelected && (
                    <circle
                      r={r + 5}
                      fill="none"
                      stroke={pathMeta.accentHex}
                      strokeWidth="1.6"
                      strokeOpacity="0.65"
                    />
                  )}

                  {/* Node body */}
                  <circle
                    r={r}
                    fill={
                      status === 'completed'
                        ? pathMeta.accentSoftHex
                        : status === 'available'
                          ? '#231C18'
                          : '#181412'
                    }
                    stroke={
                      status === 'completed'
                        ? '#F0C96F'
                        : status === 'available'
                          ? pathMeta.accentHex
                          : '#5E564D'
                    }
                    strokeWidth={status === 'completed' ? 2.6 : 2}
                  />

                  {/* Generous invisible hit circle for mobile thumbs */}
                  <circle r={34} fill="transparent" />

                  {/* Explicit non-hue status glyph */}
                  {status === 'locked' ? (
                    <g transform="translate(-6, -7)" stroke="#8F8578" strokeWidth="1.6" fill="none">
                      <rect x="1.5" y="6" width="9" height="7" rx="1.5" />
                      <path d="M3.5 6 V4 A2.5 2.5 0 0 1 8.5 4 V6" />
                    </g>
                  ) : status === 'completed' ? (
                    <path
                      d="M-6 0.5 L-1.5 5 L6.5 -4.5"
                      fill="none"
                      stroke="#F0C96F"
                      strokeWidth="2.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  ) : (
                    <circle r={node.kind === 'boss' ? 6.5 : 5.5} fill={pathMeta.accentHex} />
                  )}

                  {/* Stars indicator for completed nodes */}
                  {status === 'completed' && rec && (
                    <g transform={`translate(0, ${-r - 8})`}>
                      {[0, 1, 2].map((idx) => (
                        <text
                          key={idx}
                          x={(idx - 1) * 10}
                          y="0"
                          textAnchor="middle"
                          fontSize="10"
                          fill={idx < rec.stars ? '#F0C96F' : '#4C443B'}
                        >
                          ★
                        </text>
                      ))}
                    </g>
                  )}

                  {/* Concise readable node label */}
                  <text
                    y={r + 13}
                    textAnchor="middle"
                    fill={status === 'locked' ? '#8E8477' : '#F5EFE2'}
                    fontSize="10"
                    fontWeight={isSelected ? '700' : '600'}
                    style={{ paintOrder: 'stroke', stroke: '#0F0D0C', strokeWidth: 3.5 }}
                  >
                    {node.title}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Right / Bottom Detail Inspector Drawer */}
        <aside className="shrink-0 w-full lg:w-[340px] xl:w-[370px] max-h-[42dvh] lg:max-h-full overflow-y-auto custom-scroll bg-[#161210] border-t lg:border-t-0 lg:border-l border-[#D4A243]/25 p-3.5 sm:p-5 flex flex-col gap-3 safe-pad-bottom safe-pad-x">
          {/* Path heading & status text */}
          <div>
            <div className="flex items-center gap-2 text-xs mb-1" style={{ color: selectedPath.accentHex }}>
              <PathIcon id={selectedPath.id} className="w-3.5 h-3.5 shrink-0" />
              <span className="font-semibold">{selectedPath.name}</span>
              <span aria-hidden="true" className="text-[#6E6355]">·</span>
              <span className="text-[#C9BFA9]">{selectedPath.directionLabel}</span>
            </div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#F5EFE2]">
              {selectedNode.title}
            </h2>
            <p className="text-xs text-[#C9BFA9] mt-0.5">
              {selectedNode.subtitle} · {selectedNode.difficulty}
              {selectedNode.optional ? ' · Cabang Opsional' : ''}
            </p>
          </div>

          {/* Status summary line (explicit text + icon, never hue-only) */}
          <div className="flex items-center justify-between gap-2 py-2 px-3 rounded-lg bg-[#201A17] border border-white/10 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium">
              {selectedStatus === 'completed' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#63C282]" />
                  <span className="text-[#9AE6B4]">Selesai</span>
                </>
              ) : selectedStatus === 'available' ? (
                <>
                  <Sparkles className="w-3.5 h-3.5 text-[#F0C96F]" />
                  <span className="text-[#F0C96F]">Tersedia</span>
                </>
              ) : (
                <>
                  <Lock className="w-3.5 h-3.5 text-[#9E927B]" />
                  <span className="text-[#A89C86]">Terkunci</span>
                </>
              )}
            </span>

            {selectedRecord ? (
              <span className="inline-flex items-center gap-1 font-mono-tab text-[#F0C96F]">
                {[0, 1, 2].map((i) => (
                  <Star
                    key={i}
                    className={`w-3.5 h-3.5 ${
                      i < selectedRecord.stars ? 'fill-[#F0C96F] text-[#F0C96F]' : 'text-[#4C443B]'
                    }`}
                  />
                ))}
                <span className="ml-1 text-[11px] text-[#E7DDC7]">{selectedRecord.score}</span>
              </span>
            ) : (
              <span className="font-mono-tab text-[11px] text-[#C9BFA9]">
                {selectedNode.rewardLabel}
              </span>
            )}
          </div>

          <p className="text-xs sm:text-[13px] text-[#DDD2BD] leading-relaxed">
            {selectedNode.description}
          </p>

          <div className="py-2.5 border-y border-white/10 space-y-1">
            <div className="text-[11px] font-medium text-[#F0C96F]">Sasaran Misi</div>
            <div className="text-xs text-[#E7DDC7] leading-relaxed">
              {selectedNode.objective}
            </div>
            {selectedStatus === 'locked' && requirementTitles && (
              <div className="text-[11px] text-[#F6AD55] pt-1">
                Selesaikan dulu: {requirementTitles}
              </div>
            )}
          </div>

          {/* Diplomacy faction meters (shown when on Diplomasi path) */}
          {selectedNode.pathId === 'diplomasi' && (
            <div className="space-y-1.5 text-[11px]">
              <div className="text-[#E8B4F2] font-medium">
                Dukungan Faksi
                {branchProgress.endingTitle ? ` · ${branchProgress.endingTitle}` : ''}
              </div>
              {([
                ['Rakyat', branchProgress.factions.rakyat, '#63C282'],
                ['Aliansi', branchProgress.factions.aliansi, '#7CC8F8'],
                ['Keraton', branchProgress.factions.keraton, '#F0C96F'],
              ] as const).map(([label, val, col]) => (
                <div key={label} className="space-y-0.5">
                  <div className="flex justify-between text-[#C9BFA9]">
                    <span>{label}</span>
                    <span className="font-mono-tab">{val}/100</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#2B231F] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-transform origin-left"
                      style={{ width: `${val}%`, backgroundColor: col }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Primary launch action */}
          <div className="mt-auto flex flex-col gap-2 pt-1">
            <button
              type="button"
              disabled={selectedStatus === 'locked'}
              onClick={handleLaunchNode}
              className={`inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-sm font-semibold transition-colors ${
                selectedStatus === 'locked'
                  ? 'bg-[#26201D] text-[#7D7468] border border-white/10 cursor-not-allowed'
                  : 'bg-gradient-to-b from-[#9E222D] to-[#6B121B] hover:from-[#B52A36] hover:to-[#7D1721] text-[#F5EFE2] border border-[#F0C96F]/75'
              }`}
            >
              {selectedStatus === 'locked' ? (
                <>
                  <Lock className="w-4 h-4" />
                  <span>Titik Masih Terkunci</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" />
                  <span>
                    {selectedNode.pathId === 'pemburu'
                      ? `Masuk Arena 3D (Misi ${selectedNode.combatStage})`
                      : selectedStatus === 'completed'
                        ? 'Mainkan Lagi'
                        : 'Mulai Misi'}
                  </span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs text-[#C9BFA9] hover:text-[#F0C96F] hover:bg-[#221C19] transition-colors"
            >
              <Home className="w-3.5 h-3.5" />
              <span>Kembali ke Hub Utama</span>
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
