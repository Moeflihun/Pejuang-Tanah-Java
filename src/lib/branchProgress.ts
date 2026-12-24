import { BRANCH_NODE_BY_ID, BRANCH_NODES, type BranchNodeDef, type BranchPathId } from '../data/branchMap';

const BRANCH_STORAGE_KEY = 'ptj_branch_map_v1';

export type BranchNodeStatus = 'locked' | 'available' | 'completed';

export interface FactionMeters {
  rakyat: number;
  aliansi: number;
  keraton: number;
}

export interface BranchMapProgress {
  completedNodes: Record<string, { stars: number; score: number; completedAt: string; note?: string }>;
  totalBonusScore: number;
  factions: FactionMeters;
  lastPathId?: BranchPathId;
  endingTitle?: string;
}

const DEFAULT_BRANCH_PROGRESS: BranchMapProgress = {
  completedNodes: {},
  totalBonusScore: 0,
  factions: {
    rakyat: 50,
    aliansi: 50,
    keraton: 50,
  },
};

export function loadBranchProgress(): BranchMapProgress {
  try {
    const raw = window.localStorage.getItem(BRANCH_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_BRANCH_PROGRESS, completedNodes: {}, factions: { ...DEFAULT_BRANCH_PROGRESS.factions } };
    const parsed = JSON.parse(raw) as Partial<BranchMapProgress>;
    return {
      completedNodes: parsed.completedNodes ?? {},
      totalBonusScore: typeof parsed.totalBonusScore === 'number' ? parsed.totalBonusScore : 0,
      factions: {
        rakyat: clampMeter(parsed.factions?.rakyat ?? 50),
        aliansi: clampMeter(parsed.factions?.aliansi ?? 50),
        keraton: clampMeter(parsed.factions?.keraton ?? 50),
      },
      lastPathId: parsed.lastPathId,
      endingTitle: parsed.endingTitle,
    };
  } catch {
    return { ...DEFAULT_BRANCH_PROGRESS, completedNodes: {}, factions: { ...DEFAULT_BRANCH_PROGRESS.factions } };
  }
}

export function saveBranchProgress(next: BranchMapProgress): void {
  try {
    window.localStorage.setItem(BRANCH_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota failures
  }
}

function clampMeter(v: number): number {
  return Math.max(0, Math.min(100, Math.round(v)));
}

export function getBranchNodeStatus(
  node: BranchNodeDef,
  branchProgress: BranchMapProgress,
  allUnlocked = false,
): BranchNodeStatus {
  if (branchProgress.completedNodes[node.id]) {
    return 'completed';
  }
  if (allUnlocked || node.requires.length === 0) {
    return 'available';
  }
  // Diplomacy ring allows jumping freely once Gerbang Aliansi is completed (or any peer node)
  const allMet = node.requires.every((reqId) => Boolean(branchProgress.completedNodes[reqId]));
  if (allMet) return 'available';

  // For Bayangan convergence node: allow access from either parallel route (Atap Malam OR Lorong Gelap)
  if (node.id === 'bayang-3') {
    if (branchProgress.completedNodes['bayang-2a'] || branchProgress.completedNodes['bayang-2b']) {
      return 'available';
    }
  }
  return 'locked';
}

export function markBranchNodeComplete(
  nodeId: string,
  stars: number,
  scoreEarned: number,
  options?: {
    factionDelta?: Partial<FactionMeters>;
    note?: string;
    endingTitle?: string;
  },
): BranchMapProgress {
  const prev = loadBranchProgress();
  const clampedStars = Math.max(1, Math.min(3, Math.round(stars)));
  const existing = prev.completedNodes[nodeId];
  const node = BRANCH_NODE_BY_ID[nodeId];

  const prevBestScore = existing?.score ?? 0;
  const scoreDelta = Math.max(0, Math.round(scoreEarned) - prevBestScore);

  const next: BranchMapProgress = {
    completedNodes: {
      ...prev.completedNodes,
      [nodeId]: {
        stars: Math.max(existing?.stars ?? 0, clampedStars),
        score: Math.max(prevBestScore, Math.round(scoreEarned)),
        completedAt: new Date().toISOString(),
        note: options?.note ?? existing?.note,
      },
    },
    totalBonusScore: prev.totalBonusScore + scoreDelta,
    factions: {
      rakyat: clampMeter(prev.factions.rakyat + (options?.factionDelta?.rakyat ?? 0)),
      aliansi: clampMeter(prev.factions.aliansi + (options?.factionDelta?.aliansi ?? 0)),
      keraton: clampMeter(prev.factions.keraton + (options?.factionDelta?.keraton ?? 0)),
    },
    lastPathId: node?.pathId ?? prev.lastPathId,
    endingTitle: options?.endingTitle ?? prev.endingTitle,
  };

  saveBranchProgress(next);
  return next;
}

export function getBranchSummary(branchProgress: BranchMapProgress) {
  const totalNodes = BRANCH_NODES.length;
  const completedCount = Object.keys(branchProgress.completedNodes).length;
  const totalStars = Object.values(branchProgress.completedNodes).reduce(
    (sum, n) => sum + (n.stars ?? 0),
    0,
  );
  const maxStars = totalNodes * 3;
  return { totalNodes, completedCount, totalStars, maxStars };
}

export function getPathCompletion(pathId: BranchPathId, branchProgress: BranchMapProgress) {
  const nodes = BRANCH_NODES.filter((n) => n.pathId === pathId);
  const done = nodes.filter((n) => Boolean(branchProgress.completedNodes[n.id])).length;
  const stars = nodes.reduce((sum, n) => sum + (branchProgress.completedNodes[n.id]?.stars ?? 0), 0);
  return { done, total: nodes.length, stars, maxStars: nodes.length * 3 };
}
