import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Crown,
  EyeOff,
  Flag,
  KeyRound,
  MapPin,
  RotateCcw,
  ScrollText,
  Sparkles,
  Star,
  Trees,
} from 'lucide-react';
import { BRANCH_PATH_BY_ID, type BranchNodeDef } from '../data/branchMap';
import type { FactionMeters } from '../lib/branchProgress';
import { sfx } from '../lib/audio';

interface BranchMissionPlayerProps {
  node: BranchNodeDef;
  factions: FactionMeters;
  onComplete: (result: {
    stars: number;
    score: number;
    factionDelta?: Partial<FactionMeters>;
    note?: string;
    endingTitle?: string;
  }) => void;
  onBackToMap: () => void;
}

interface Coord {
  x: number;
  y: number;
}

function samePos(a: Coord, b: Coord) {
  return a.x === b.x && a.y === b.y;
}

/* ========================================================================= */
/* 1. JALUR PENJELAJAH ALAM LIAR — Free Top-Down Exploration                 */
/* ========================================================================= */
function AlamLiarMode({
  node,
  onWin,
}: {
  node: BranchNodeDef;
  onWin: (stars: number, score: number, note: string) => void;
}) {
  const W = 7;
  const H = 6;
  const layouts = useMemo(
    () => [
      {
        start: { x: 0, y: 5 },
        goal: { x: 6, y: 0 },
        trees: [
          { x: 1, y: 4 }, { x: 2, y: 2 }, { x: 4, y: 4 }, { x: 5, y: 2 }, { x: 3, y: 1 },
        ],
        rivers: [{ x: 2, y: 3 }, { x: 3, y: 3 }],
        items: [{ x: 0, y: 2 }, { x: 3, y: 5 }, { x: 5, y: 0 }],
        chest: { x: 6, y: 4 },
      },
      {
        start: { x: 0, y: 3 },
        goal: { x: 6, y: 2 },
        trees: [
          { x: 1, y: 1 }, { x: 2, y: 4 }, { x: 4, y: 1 }, { x: 4, y: 4 }, { x: 5, y: 5 },
        ],
        rivers: [{ x: 3, y: 0 }, { x: 3, y: 1 }, { x: 3, y: 4 }, { x: 3, y: 5 }],
        items: [{ x: 1, y: 5 }, { x: 3, y: 2 }, { x: 5, y: 0 }],
        chest: { x: 6, y: 5 },
      },
    ],
    [],
  );
  const map = layouts[node.variantIndex % layouts.length];
  const [pos, setPos] = useState<Coord>(map.start);
  const [collected, setCollected] = useState<string[]>([]);
  const [chestOpen, setChestOpen] = useState(false);
  const [steps, setSteps] = useState(0);

  const move = useCallback(
    (dx: number, dy: number) => {
      setPos((curr) => {
        const nx = curr.x + dx;
        const ny = curr.y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) return curr;
        if (map.trees.some((t) => t.x === nx && t.y === ny)) return curr;
        if (map.rivers.some((r) => r.x === nx && r.y === ny)) return curr;
        sfx.click();
        setSteps((s) => s + 1);
        const key = `${nx},${ny}`;
        if (map.items.some((i) => i.x === nx && i.y === ny)) {
          setCollected((prev) => (prev.includes(key) ? prev : [...prev, key]));
        }
        if (samePos({ x: nx, y: ny }, map.chest)) {
          setChestOpen(true);
        }
        return { x: nx, y: ny };
      });
    },
    [map],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') { e.preventDefault(); move(0, -1); }
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') { e.preventDefault(); move(0, 1); }
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { e.preventDefault(); move(-1, 0); }
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { e.preventDefault(); move(1, 0); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [move]);

  const allItemsFound = collected.length === map.items.length;

  useEffect(() => {
    if (samePos(pos, map.goal) && allItemsFound) {
      const stars = chestOpen ? 3 : 2;
      const bonus = chestOpen ? 180 : 0;
      onWin(stars, node.bonusScore + bonus, chestOpen ? 'Peti rahasia ditemukan!' : 'Jalur selesai dijelajahi.');
    }
  }, [pos, map.goal, allItemsFound, chestOpen, node.bonusScore, onWin]);

  return (
    <div className="flex flex-col items-center gap-3 w-full max-w-lg mx-auto">
      <div className="w-full flex items-center justify-between text-xs text-[#C9BFA9]">
        <span className="inline-flex items-center gap-1.5 text-[#63C282]">
          <Trees className="w-3.5 h-3.5" />
          Item Alam: <strong className="font-mono-tab text-[#F5EFE2]">{collected.length}/{map.items.length}</strong>
        </span>
        <span className="font-mono-tab">
          Peti: {chestOpen ? 'Terbuka' : 'Tersembunyi'} · {steps} langkah
        </span>
      </div>

      <div
        className="grid gap-1.5 p-2.5 rounded-xl bg-[#16241B] border border-[#3D8C5A]/50 w-full"
        style={{ gridTemplateColumns: `repeat(${W}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: H * W }).map((_, idx) => {
          const x = idx % W;
          const y = Math.floor(idx / W);
          const isPlayer = pos.x === x && pos.y === y;
          const isTree = map.trees.some((t) => t.x === x && t.y === y);
          const isRiver = map.rivers.some((r) => r.x === x && r.y === y);
          const isGoal = map.goal.x === x && map.goal.y === y;
          const isItem = map.items.some((i) => i.x === x && i.y === y) && !collected.includes(`${x},${y}`);
          const isChest = map.chest.x === x && map.chest.y === y && !chestOpen;
          const canStep = Math.abs(x - pos.x) + Math.abs(y - pos.y) === 1 && !isTree && !isRiver;

          return (
            <button
              key={idx}
              type="button"
              onClick={() => {
                if (canStep) move(x - pos.x, y - pos.y);
              }}
              className={`aspect-square rounded-lg flex items-center justify-center text-xs font-bold transition-transform active:scale-95 ${
                isPlayer
                  ? 'bg-[#63C282] text-[#0F0D0C] ring-2 ring-[#F5EFE2]'
                  : isTree
                    ? 'bg-[#102016] text-[#355E42]'
                    : isRiver
                      ? 'bg-[#173A4F] text-[#7CC8F8]'
                      : isGoal
                        ? allItemsFound
                          ? 'bg-[#8C6A2B] text-[#F5EFE2] ring-2 ring-[#F0C96F]'
                          : 'bg-[#283029] text-[#A89C86]'
                        : canStep
                          ? 'bg-[#264231] hover:bg-[#31543E]'
                          : 'bg-[#1E3326]'
              }`}
              aria-label={`Petak ${x},${y}`}
            >
              {isPlayer ? (
                <MapPin className="w-5 h-5" />
              ) : isTree ? (
                <Trees className="w-4 h-4" />
              ) : isRiver ? (
                <span>~</span>
              ) : isGoal ? (
                <Flag className="w-4 h-4" />
              ) : isItem ? (
                <Sparkles className="w-4 h-4 text-[#F0C96F]" />
              ) : isChest ? (
                <KeyRound className="w-4 h-4 text-[#F6AD55]" />
              ) : null}
            </button>
          );
        })}
      </div>

      <p className="text-[11px] text-[#C9BFA9] text-center">
        Ketuk petak di sebelah karakter atau gunakan tombol arah untuk mengumpulkan seluruh item alam, buka peti rahasia (opsional), lalu menuju bendera puncak.
      </p>

      <Dpad onMove={move} />
    </div>
  );
}

/* ========================================================================= */
/* 3. JALUR PEMECAH TEKA-TEKI KUNO — Ordered Rune / Lever Cipher             */
/* ========================================================================= */
function TekaTekiMode({
  node,
  onWin,
}: {
  node: BranchNodeDef;
  onWin: (stars: number, score: number, note: string) => void;
}) {
  const puzzles = useMemo(
    () => [
      {
        clue: 'Urutan Batu: Api → Air → Angin → Tanah',
        tiles: ['Air', 'Tanah', 'Api', 'Angin'],
        answer: ['Api', 'Air', 'Angin', 'Tanah'],
      },
      {
        clue: 'Urutan Tuas Timur: Terbit → Puncak → Senja → Malam',
        tiles: ['Malam', 'Terbit', 'Senja', 'Puncak'],
        answer: ['Terbit', 'Puncak', 'Senja', 'Malam'],
      },
      {
        clue: 'Sandi Candi: Satu → Tiga → Lima → Tujuh',
        tiles: ['Lima', 'Satu', 'Tujuh', 'Tiga'],
        answer: ['Satu', 'Tiga', 'Lima', 'Tujuh'],
      },
      {
        clue: 'Irama Jebakan: Kiri → Kanan → Tengah → Maju',
        tiles: ['Tengah', 'Maju', 'Kiri', 'Kanan'],
        answer: ['Kiri', 'Kanan', 'Tengah', 'Maju'],
      },
      {
        clue: 'Segel Relik: Akar → Batang → Daun → Bunga → Cahaya',
        tiles: ['Daun', 'Cahaya', 'Akar', 'Bunga', 'Batang'],
        answer: ['Akar', 'Batang', 'Daun', 'Bunga', 'Cahaya'],
      },
    ],
    [],
  );

  const puzzle = puzzles[node.variantIndex % puzzles.length];
  const [entered, setEntered] = useState<string[]>([]);
  const [mistakes, setMistakes] = useState(0);
  const [feedback, setFeedback] = useState('Perhatikan petunjuk di atas, lalu tekan saklar secara berurutan.');

  const pressTile = (label: string) => {
    const expected = puzzle.answer[entered.length];
    if (label === expected) {
      sfx.click();
      const next = [...entered, label];
      setEntered(next);
      setFeedback(`Benar! ${next.length}/${puzzle.answer.length} segel terbuka.`);
      if (next.length === puzzle.answer.length) {
        const stars = mistakes === 0 ? 3 : mistakes <= 2 ? 2 : 1;
        onWin(stars, node.bonusScore + Math.max(0, 120 - mistakes * 40), `Terselesaikan dengan ${mistakes} salah.`);
      }
    } else {
      setMistakes((m) => m + 1);
      setEntered([]);
      setFeedback('Urutan salah — pintu batu mengunci ulang. Coba lagi dari awal.');
    }
  };

  return (
    <div className="flex flex-col items-center gap-4 w-full max-w-md mx-auto">
      <div className="w-full p-4 rounded-xl bg-[#241C10] border border-[#C29438]/60 text-center">
        <div className="text-[11px] text-[#F0C96F] font-semibold mb-1 inline-flex items-center gap-1.5">
          <ScrollText className="w-3.5 h-3.5" />
          Petunjuk Prasasti Kuno
        </div>
        <div className="font-display text-sm sm:text-base text-[#F5EFE2]">{puzzle.clue}</div>
      </div>

      {/* Progress sequence slots */}
      <div className="flex flex-wrap items-center justify-center gap-2">
        {puzzle.answer.map((_, i) => (
          <div
            key={i}
            className={`min-w-[68px] px-2.5 py-2 rounded-lg text-xs font-medium text-center border ${
              entered[i]
                ? 'bg-[#3A2D15] border-[#F0C96F] text-[#F0C96F]'
                : 'bg-[#191410] border-white/10 text-[#6E6355]'
            }`}
          >
            {entered[i] ?? `Segel ${i + 1}`}
          </div>
        ))}
      </div>

      {/* Tactile switch buttons */}
      <div className="grid grid-cols-2 sm:grid-cols-2 gap-2.5 w-full">
        {puzzle.tiles.map((t) => {
          const used = entered.includes(t);
          return (
            <button
              key={t}
              type="button"
              disabled={used}
              onClick={() => pressTile(t)}
              className={`py-4 px-4 rounded-xl text-sm font-display font-bold border transition-transform active:scale-95 ${
                used
                  ? 'bg-[#1A1612] border-white/10 text-[#63C282] cursor-default'
                  : 'bg-[#2C2214] hover:bg-[#3A2D1A] border-[#D4A243]/60 text-[#F5EFE2]'
              }`}
            >
              {used ? `✓ ${t}` : t}
            </button>
          );
        })}
      </div>

      <div className="w-full flex items-center justify-between text-xs text-[#C9BFA9]">
        <span>{feedback}</span>
        <span className="font-mono-tab shrink-0 ml-2">Salah: {mistakes}</span>
      </div>
    </div>
  );
}

/* ========================================================================= */
/* 4. JALUR BAYANGAN & PENYUSUPAN — Real-Time Stealth Grid                   */
/* ========================================================================= */
function BayanganMode({
  node,
  onWin,
}: {
  node: BranchNodeDef;
  onWin: (stars: number, score: number, note: string) => void;
}) {
  const W = 7;
  const H = 6;
  const start = useMemo(() => ({ x: 0, y: 5 }), []);
  const goal = useMemo(() => ({ x: 6, y: 0 }), []);
  const shadows = useMemo(() => [{ x: 1, y: 3 }, { x: 3, y: 4 }, { x: 4, y: 1 }, { x: 2, y: 1 }], []);
  const walls = useMemo(() => [{ x: 1, y: 4 }, { x: 5, y: 3 }, { x: 3, y: 2 }], []);
  const docs = useMemo(
    () =>
      node.variantIndex % 2 === 0
        ? [{ x: 0, y: 1 }, { x: 5, y: 5 }]
        : [{ x: 2, y: 0 }, { x: 6, y: 4 }],
    [node.variantIndex],
  );

  const [pos, setPos] = useState<Coord>(start);
  const [tick, setTick] = useState(0);
  const [picked, setPicked] = useState<string[]>([]);
  const [alerts, setAlerts] = useState(0);
  const [statusMsg, setStatusMsg] = useState('Hindari sorot penjaga, bersembunyi di petak bayangan, lalu ambil dokumen.');

  // Patrolling guards cycle smoothly every 1.1s
  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 1100);
    return () => window.clearInterval(id);
  }, []);

  const guard1: Coord = { x: 1 + (tick % 4), y: 2 };
  const guard2: Coord = { x: 4, y: 1 + ((tick + 1) % 4) };
  const guardDanger = (x: number, y: number) => {
    const inShadow = shadows.some((s) => s.x === x && s.y === y);
    if (inShadow) return false;
    const d1 = Math.abs(x - guard1.x) + Math.abs(y - guard1.y) <= 1;
    const d2 = Math.abs(x - guard2.x) + Math.abs(y - guard2.y) <= 1;
    return d1 || d2;
  };

  useEffect(() => {
    if (guardDanger(pos.x, pos.y)) {
      setAlerts((a) => a + 1);
      setPos(start);
      setStatusMsg('Terdeteksi! Kembali ke titik masuk. Gunakan petak bayangan biru.');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pos, tick]);

  const move = useCallback(
    (dx: number, dy: number) => {
      setPos((curr) => {
        const nx = curr.x + dx;
        const ny = curr.y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) return curr;
        if (walls.some((w) => w.x === nx && w.y === ny)) return curr;
        sfx.click();
        const key = `${nx},${ny}`;
        if (docs.some((d) => d.x === nx && d.y === ny)) {
          setPicked((p) => (p.includes(key) ? p : [...p, key]));
        }
        return { x: nx, y: ny };
      });
    },
    [walls, docs],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') { e.preventDefault(); move(0, -1); }
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') { e.preventDefault(); move(0, 1); }
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { e.preventDefault(); move(-1, 0); }
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { e.preventDefault(); move(1, 0); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [move]);

  const allPicked = picked.length === docs.length;

  useEffect(() => {
    if (samePos(pos, goal) && allPicked) {
      const stars = alerts === 0 ? 3 : alerts === 1 ? 2 : 1;
      onWin(stars, node.bonusScore + Math.max(0, 160 - alerts * 70), alerts === 0 ? 'Lolos tanpa terdeteksi!' : `Terdeteksi ${alerts}x.`);
    }
  }, [pos, goal, allPicked, alerts, node.bonusScore, onWin]);

  return (
    <div className="flex flex-col items-center gap-3 w-full max-w-lg mx-auto">
      <div className="w-full flex items-center justify-between text-xs text-[#C9BFA9]">
        <span className="inline-flex items-center gap-1.5 text-[#7CC8F8]">
          <EyeOff className="w-3.5 h-3.5" />
          Dokumen: <strong className="font-mono-tab text-[#F5EFE2]">{picked.length}/{docs.length}</strong>
        </span>
        <span className="font-mono-tab text-[#FFB4A2]">Terdeteksi: {alerts}</span>
      </div>

      <div
        className="grid gap-1.5 p-2.5 rounded-xl bg-[#0E1924] border border-[#3A8CC4]/50 w-full"
        style={{ gridTemplateColumns: `repeat(${W}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: H * W }).map((_, idx) => {
          const x = idx % W;
          const y = Math.floor(idx / W);
          const isPlayer = pos.x === x && pos.y === y;
          const isWall = walls.some((w) => w.x === x && w.y === y);
          const isShadow = shadows.some((s) => s.x === x && s.y === y);
          const isGuard = (guard1.x === x && guard1.y === y) || (guard2.x === x && guard2.y === y);
          const isLit = !isShadow && (Math.abs(x - guard1.x) + Math.abs(y - guard1.y) <= 1 || Math.abs(x - guard2.x) + Math.abs(y - guard2.y) <= 1);
          const isDoc = docs.some((d) => d.x === x && d.y === y) && !picked.includes(`${x},${y}`);
          const isGoal = goal.x === x && goal.y === y;
          const canStep = Math.abs(x - pos.x) + Math.abs(y - pos.y) === 1 && !isWall;

          return (
            <button
              key={idx}
              type="button"
              onClick={() => { if (canStep) move(x - pos.x, y - pos.y); }}
              className={`aspect-square rounded-lg flex items-center justify-center text-xs font-bold transition-colors ${
                isPlayer
                  ? 'bg-[#7CC8F8] text-[#0E1924] ring-2 ring-[#F5EFE2]'
                  : isWall
                    ? 'bg-[#090F16] text-[#354B61]'
                    : isGuard
                      ? 'bg-[#B83931] text-[#F5EFE2]'
                      : isLit
                        ? 'bg-[#5C2A24] text-[#FFB4A2]'
                        : isShadow
                          ? 'bg-[#17334E] text-[#7CC8F8] ring-1 ring-[#3A8CC4]/50'
                          : isGoal
                            ? allPicked
                              ? 'bg-[#3D8C5A] text-[#F5EFE2]'
                              : 'bg-[#223242] text-[#A89C86]'
                            : 'bg-[#162636] hover:bg-[#1D3247]'
              }`}
              aria-label={`Petak penyusupan ${x},${y}`}
            >
              {isPlayer ? (
                <EyeOff className="w-4 h-4" />
              ) : isGuard ? (
                <span>!</span>
              ) : isGoal ? (
                <Flag className="w-4 h-4" />
              ) : isDoc ? (
                <ScrollText className="w-4 h-4 text-[#F0C96F]" />
              ) : isShadow ? (
                <span className="text-[10px]">▪</span>
              ) : null}
            </button>
          );
        })}
      </div>

      <p className="text-[11px] text-[#C9BFA9] text-center">{statusMsg}</p>
      <Dpad onMove={move} />
    </div>
  );
}

/* ========================================================================= */
/* 5. JALUR DIPLOMASI & ALIANSI — Branching Moral Choice Negotiation         */
/* ========================================================================= */
interface ChoiceOption {
  label: string;
  outcome: string;
  delta: Partial<FactionMeters>;
}

function DiplomasiMode({
  node,
  factions,
  onWin,
}: {
  node: BranchNodeDef;
  factions: FactionMeters;
  onWin: (stars: number, score: number, note: string, delta: Partial<FactionMeters>, endingTitle?: string) => void;
}) {
  const scenarios = useMemo(
    () => [
      {
        speaker: 'Sesepuh Balai Utara',
        prompt: 'Tiga faksi menunggu sikapmu sebelum gerbang perundingan dibuka.',
        choices: [
          {
            label: 'Dahulukan perlindungan warga desa & jaminan pangan.',
            outcome: 'Rakyat menyambutmu dengan hangat dan membuka jalur aman.',
            delta: { rakyat: 16, aliansi: 6, keraton: -4 },
          },
          {
            label: 'Ajak seluruh faksi menandatangani pakta pertahanan bersama.',
            outcome: 'Para panglima sepakat memperkuat aliansi lintas wilayah.',
            delta: { rakyat: 4, aliansi: 16, keraton: 4 },
          },
          {
            label: 'Sampaikan salam hormat dan mandat resmi dari Keraton.',
            outcome: 'Pihak istana memberi kepercayaan penuh untuk memimpin sidang.',
            delta: { rakyat: -2, aliansi: 6, keraton: 18 },
          },
        ] as ChoiceOption[],
      },
      {
        speaker: 'Panglima Dewan Faksi',
        prompt: 'Cadangan logistik terbatas. Siapa yang menerima bantuan pertama?',
        choices: [
          {
            label: 'Bagikan lumbung kepada desa perbatasan yang terdampak.',
            outcome: 'Kesetiaan rakyat meningkat pesat sepanjang perbatasan.',
            delta: { rakyat: 18, aliansi: -2, keraton: 4 },
          },
          {
            label: 'Bagi merata antara pengawal aliansi dan rakyat desa.',
            outcome: 'Kedua kubu merasa dihargai meski pasokan menipis.',
            delta: { rakyat: 10, aliansi: 10, keraton: 6 },
          },
          {
            label: 'Amankan pasokan istana agar sidang agung tetap berwibawa.',
            outcome: 'Keraton menghadiahi dukungan militer dan segel emas.',
            delta: { rakyat: -6, aliansi: 8, keraton: 18 },
          },
        ] as ChoiceOption[],
      },
    ],
    [],
  );

  const scenario = scenarios[node.variantIndex % scenarios.length];
  const [picked, setPicked] = useState<ChoiceOption | null>(null);

  const confirmChoice = (opt: ChoiceOption) => {
    sfx.click();
    setPicked(opt);
  };

  const finishDiplomacy = () => {
    if (!picked) return;
    const nextR = Math.max(0, Math.min(100, factions.rakyat + (picked.delta.rakyat ?? 0)));
    const nextA = Math.max(0, Math.min(100, factions.aliansi + (picked.delta.aliansi ?? 0)));
    const nextK = Math.max(0, Math.min(100, factions.keraton + (picked.delta.keraton ?? 0)));
    const avg = (nextR + nextA + nextK) / 3;
    const stars = avg >= 70 ? 3 : avg >= 56 ? 2 : 1;
    const endingTitle =
      node.kind === 'palace'
        ? nextR >= nextA && nextR >= nextK
          ? 'Aliansi Rakyat Merdeka'
          : nextK >= nextA
            ? 'Persatuan Keraton Agung'
            : 'Persekutuan Nusantara'
        : undefined;
    onWin(stars, node.bonusScore, picked.outcome, picked.delta, endingTitle);
  };

  return (
    <div className="flex flex-col gap-4 w-full max-w-lg mx-auto">
      <div className="p-4 rounded-xl bg-[#24162C] border border-[#A765B8]/60">
        <div className="inline-flex items-center gap-1.5 text-xs text-[#E8B4F2] font-semibold mb-1.5">
          <Crown className="w-3.5 h-3.5" />
          {scenario.speaker}
        </div>
        <p className="text-sm text-[#F5EFE2] leading-relaxed">{scenario.prompt}</p>
      </div>

      {!picked ? (
        <div className="flex flex-col gap-2.5">
          {scenario.choices.map((opt) => (
            <button
              key={opt.label}
              type="button"
              onClick={() => confirmChoice(opt)}
              className="text-left p-3.5 rounded-xl bg-[#1F1722] hover:bg-[#2E2034] border border-white/15 hover:border-[#E8B4F2]/70 transition-colors"
            >
              <div className="text-sm text-[#F5EFE2] font-medium">{opt.label}</div>
              <div className="text-[11px] text-[#C9BFA9] mt-1 font-mono-tab">
                {opt.delta.rakyat ? `Rakyat ${opt.delta.rakyat > 0 ? '+' : ''}${opt.delta.rakyat}` : ''}
                {opt.delta.aliansi ? ` · Aliansi ${opt.delta.aliansi > 0 ? '+' : ''}${opt.delta.aliansi}` : ''}
                {opt.delta.keraton ? ` · Keraton ${opt.delta.keraton > 0 ? '+' : ''}${opt.delta.keraton}` : ''}
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="p-4 rounded-xl bg-[#1F1917] border border-[#F0C96F]/60 space-y-3 text-center">
          <p className="text-sm text-[#F0C96F] font-medium">{picked.outcome}</p>
          <button
            type="button"
            onClick={finishDiplomacy}
            className="inline-flex items-center justify-center gap-2 py-2.5 px-5 rounded-lg bg-gradient-to-b from-[#9E222D] to-[#6B121B] text-[#F5EFE2] text-sm font-semibold border border-[#F0C96F]/75"
          >
            <Check className="w-4 h-4" />
            <span>Sahkan Keputusan</span>
          </button>
        </div>
      )}
    </div>
  );
}

function Dpad({ onMove }: { onMove: (dx: number, dy: number) => void }) {
  return (
    <div className="grid grid-cols-3 gap-1.5 sm:hidden pt-1">
      <div />
      <button
        type="button"
        onClick={() => onMove(0, -1)}
        aria-label="Atas"
        className="w-12 h-12 rounded-lg bg-[#221C19] border border-white/15 flex items-center justify-center text-[#F5EFE2] active:scale-95"
      >
        <ArrowUp className="w-5 h-5" />
      </button>
      <div />
      <button
        type="button"
        onClick={() => onMove(-1, 0)}
        aria-label="Kiri"
        className="w-12 h-12 rounded-lg bg-[#221C19] border border-white/15 flex items-center justify-center text-[#F5EFE2] active:scale-95"
      >
        <ArrowLeft className="w-5 h-5" />
      </button>
      <button
        type="button"
        onClick={() => onMove(0, 1)}
        aria-label="Bawah"
        className="w-12 h-12 rounded-lg bg-[#221C19] border border-white/15 flex items-center justify-center text-[#F5EFE2] active:scale-95"
      >
        <ArrowDown className="w-5 h-5" />
      </button>
      <button
        type="button"
        onClick={() => onMove(1, 0)}
        aria-label="Kanan"
        className="w-12 h-12 rounded-lg bg-[#221C19] border border-white/15 flex items-center justify-center text-[#F5EFE2] active:scale-95"
      >
        <ArrowRight className="w-5 h-5" />
      </button>
    </div>
  );
}

export function BranchMissionPlayer({
  node,
  factions,
  onComplete,
  onBackToMap,
}: BranchMissionPlayerProps) {
  const pathMeta = BRANCH_PATH_BY_ID[node.pathId];
  const [winState, setWinState] = useState<{
    stars: number;
    score: number;
    note: string;
    endingTitle?: string;
    factionDelta?: Partial<FactionMeters>;
  } | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  const handleWin = useCallback(
    (
      stars: number,
      score: number,
      note: string,
      factionDelta?: Partial<FactionMeters>,
      endingTitle?: string,
    ) => {
      if (winState) return;
      setWinState({ stars, score, note, factionDelta, endingTitle });
      onComplete({ stars, score, note, factionDelta, endingTitle });
    },
    [onComplete, winState],
  );

  return (
    <div className="relative w-full h-full flex flex-col bg-[#0F0D0C] text-[#F5EFE2] overflow-hidden">
      <header className="shrink-0 flex items-center justify-between gap-3 px-3 sm:px-5 py-2.5 bg-[#161210] border-b border-[#D4A243]/25 safe-pad-top safe-pad-x">
        <button
          type="button"
          onClick={onBackToMap}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#221C19] hover:bg-[#2E2622] border border-white/10 text-xs text-[#E7DDC7] whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Kembali ke Peta / Hub Utama</span>
        </button>

        <div className="text-right min-w-0">
          <div className="font-display text-sm font-bold text-[#F0C96F] truncate">{node.title}</div>
          <div className="text-[11px] truncate" style={{ color: pathMeta.accentHex }}>
            {pathMeta.name}
          </div>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto custom-scroll flex flex-col items-center justify-center p-4 sm:p-6 safe-pad-bottom safe-pad-x">
        {winState ? (
          <div className="w-full max-w-sm rounded-2xl bg-[#161210] border-2 border-[#F0C96F] p-5 text-center space-y-3">
            <h2 className="font-display text-2xl font-bold text-[#F0C96F]">
              {winState.endingTitle ?? 'Titik Selesai!'}
            </h2>
            <div className="flex items-center justify-center gap-1.5">
              {[0, 1, 2].map((i) => (
                <Star
                  key={i}
                  className={`w-7 h-7 ${
                    i < winState.stars ? 'fill-[#F0C96F] text-[#F0C96F]' : 'text-[#4C443B]'
                  }`}
                />
              ))}
            </div>
            <p className="text-xs text-[#DDD2BD]">{winState.note}</p>
            <div className="font-mono-tab text-base font-bold text-[#63C282]">
              +{winState.score} Skor Peta
            </div>
            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                onClick={onBackToMap}
                className="py-2.5 px-4 rounded-lg bg-gradient-to-b from-[#9E222D] to-[#6B121B] text-[#F5EFE2] text-sm font-semibold border border-[#F0C96F]/75"
              >
                Kembali ke Peta / Hub Utama
              </button>
              <button
                type="button"
                onClick={() => {
                  setWinState(null);
                  setRetryKey((k) => k + 1);
                }}
                className="inline-flex items-center justify-center gap-1.5 py-2 text-xs text-[#C9BFA9] hover:text-[#F5EFE2]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Ulangi Titik Ini</span>
              </button>
            </div>
          </div>
        ) : (
          <div key={retryKey} className="w-full flex flex-col items-center">
            {node.pathId === 'alam_liar' && (
              <AlamLiarMode
                node={node}
                onWin={(stars, score, note) => handleWin(stars, score, note)}
              />
            )}
            {node.pathId === 'teka_teki' && (
              <TekaTekiMode
                node={node}
                onWin={(stars, score, note) => handleWin(stars, score, note)}
              />
            )}
            {node.pathId === 'bayangan' && (
              <BayanganMode
                node={node}
                onWin={(stars, score, note) => handleWin(stars, score, note)}
              />
            )}
            {node.pathId === 'diplomasi' && (
              <DiplomasiMode
                node={node}
                factions={factions}
                onWin={(stars, score, note, delta, endingTitle) =>
                  handleWin(stars, score, note, delta, endingTitle)
                }
              />
            )}
          </div>
        )}
      </main>
    </div>
  );
}
