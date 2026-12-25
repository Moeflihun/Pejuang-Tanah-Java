import {
  addDoc,
  collection,
  doc,
  getDoc,
  limitToLast,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  deleteDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../firebase';
import { getCharacterById, hasAllUnlocked, isCharacterUnlocked } from '../data/characters';
import type { GameProgress } from '../types/game';

export type CoopRole = 'host' | 'guest';
export type CoopActionKind = 'idle' | 'run' | 'jump' | 'attack' | 'rush' | 'jutsu' | 'ultimate' | 'hurt';

export interface CoopRoom {
  code: string;
  status: 'waiting' | 'playing' | 'ended';
  characterId: string;
  stage: number;
  hostId: string;
  hostName: string;
  hostCharId: string;
  hostUnlocked: boolean;
  guestId: string;
  guestName: string;
  guestCharId: string;
  guestUnlocked: boolean;
  currentPost: number;
}

export interface CoopPlayerState {
  playerId: string;
  name: string;
  charId: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  action: CoopActionKind;
  actionSeq: number;
  updatedAtMs?: number;
}

export const STALE_PARTNER_MS = 12000;

export function clearCoopCache(): void {
  try {
    const removeKeys: string[] = [];
    for (let i = 0; i < window.sessionStorage.length; i++) {
      const k = window.sessionStorage.key(i);
      if (k && k.startsWith('ptj_coop_')) removeKeys.push(k);
    }
    removeKeys.forEach((k) => window.sessionStorage.removeItem(k));
  } catch {
    // ignore storage errors
  }
}

export async function deleteCoopPlayerState(roomCode: string, role: CoopRole): Promise<void> {
  const code = normalizeRoomCode(roomCode);
  if (code.length !== 6) return;
  await deleteDoc(doc(db, 'coopRooms', code, 'players', role)).catch(() => {});
}

export interface ActiveCoopSession {
  roomCode: string;
  role: CoopRole;
  playerId: string;
  playerName: string;
  partnerName: string;
  partnerCharId: string;
}

const PLAYER_ID_KEY = 'ptj_coop_player_id_v1';
const PLAYER_NAME_KEY = 'ptj_coop_player_name_v1';

export function getLocalCoopPlayerId(): string {
  try {
    const existing = window.localStorage.getItem(PLAYER_ID_KEY);
    if (existing && existing.length >= 6) return existing;
    const created = `P-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
    window.localStorage.setItem(PLAYER_ID_KEY, created);
    return created;
  } catch {
    return `P-${Math.random().toString(36).slice(2, 10).toUpperCase()}`;
  }
}

export function getLocalCoopPlayerName(): string {
  try {
    return window.localStorage.getItem(PLAYER_NAME_KEY) || '';
  } catch {
    return '';
  }
}

export function saveLocalCoopPlayerName(name: string): string {
  const clean = name.trim().replace(/\s+/g, ' ').slice(0, 32) || 'Pejuang';
  try {
    window.localStorage.setItem(PLAYER_NAME_KEY, clean);
  } catch {
    // ignore
  }
  return clean;
}

/**
 * Single source of truth for checking whether THIS device has unlocked a specific character + stage.
 * Enforces the user's strict co-op rule: locked mission CANNOT be played online with a friend!
 */
export function isMissionUnlockedLocally(
  characterId: string,
  stage: number,
  progress: GameProgress,
): boolean {
  if (hasAllUnlocked(progress)) return true;
  if (!isCharacterUnlocked(characterId, progress)) return false;
  if (stage <= 1) return true;
  const done = progress.completedStages[characterId] ?? [];
  return done.includes(stage - 1);
}

export function normalizeRoomCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
}

function clampNum(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
}

export async function createCoopRoom(params: {
  playerId: string;
  playerName: string;
  characterId: string;
  stage: number;
  progress: GameProgress;
}): Promise<{ ok: true; room: CoopRoom } | { ok: false; message: string }> {
  const { playerId, characterId, stage, progress } = params;
  const hostName = saveLocalCoopPlayerName(params.playerName);
  const char = getCharacterById(characterId);

  if (!isMissionUnlockedLocally(char.id, stage, progress)) {
    return {
      ok: false,
      message: `Misi ${char.name} – Misi ${stage} masih terkunci di akun Anda. Selesaikan misi sebelumnya terlebih dahulu.`,
    };
  }

  for (let attempt = 0; attempt < 4; attempt++) {
    const code = generateRoomCode();
    const ref = doc(db, 'coopRooms', code);
    try {
      const existsSnap = await getDoc(ref);
      if (existsSnap.exists()) continue;

      const room: CoopRoom = {
        code,
        status: 'waiting',
        characterId: char.id,
        stage,
        hostId: playerId,
        hostName,
        hostCharId: char.id,
        hostUnlocked: true,
        guestId: '',
        guestName: '',
        guestCharId: '',
        guestUnlocked: false,
        currentPost: 1,
      };
      await setDoc(ref, {
        ...room,
        updatedAt: serverTimestamp(),
      });
      // Ensure no stale ghost player states linger in a fresh room
      await deleteDoc(doc(db, 'coopRooms', code, 'players', 'host')).catch(() => {});
      await deleteDoc(doc(db, 'coopRooms', code, 'players', 'guest')).catch(() => {});
      clearCoopCache();
      return { ok: true, room };
    } catch {
      return {
        ok: false,
        message: 'Tidak dapat terhubung ke server online. Periksa koneksi internet Anda.',
      };
    }
  }

  return { ok: false, message: 'Gagal membuat kode ruangan. Silakan coba lagi.' };
}

export async function joinCoopRoom(params: {
  roomCode: string;
  playerId: string;
  playerName: string;
  guestCharId?: string;
  progress: GameProgress;
}): Promise<{ ok: true; room: CoopRoom } | { ok: false; message: string }> {
  const code = normalizeRoomCode(params.roomCode);
  if (code.length !== 6) {
    return { ok: false, message: 'Kode ruangan harus terdiri dari 6 huruf/angka.' };
  }
  const guestName = saveLocalCoopPlayerName(params.playerName);
  const ref = doc(db, 'coopRooms', code);

  try {
    const result = await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        return { ok: false as const, message: `Ruangan "${code}" tidak ditemukan.` };
      }
      const data = snap.data() as Partial<CoopRoom>;
      const charId = String(data.characterId ?? 'raden-agni');
      const stage = Number(data.stage ?? 1);
      const char = getCharacterById(charId);

      // STRICT MUTUAL UNLOCK RULE: reject immediately if Guest hasn't unlocked this mission!
      const unlocked = isMissionUnlockedLocally(charId, stage, params.progress);
      if (!unlocked) {
        return {
          ok: false as const,
          message: `Tidak dapat bermain bersama: Misi ${char.name} – Misi ${stage} masih terkunci di akun Anda. Keduanya harus sudah membuka misi ini agar bisa bermain bareng.`,
        };
      }

      if (data.status === 'ended') {
        return { ok: false as const, message: 'Sesi ruangan ini sudah berakhir.' };
      }

      // Max 2 players enforced atomically
      const currentGuestId = String(data.guestId ?? '');
      if (currentGuestId && currentGuestId !== params.playerId && data.hostId !== params.playerId) {
        return { ok: false as const, message: 'Ruangan sudah penuh (maksimal 2 pemain).' };
      }

      // If host re-enters their own room code
      if (data.hostId === params.playerId) {
        return { ok: true as const, room: normalizeRoom(code, data) };
      }

      const chosenGuestChar =
        params.guestCharId && isCharacterUnlocked(params.guestCharId, params.progress)
          ? params.guestCharId
          : charId;

      const updated: CoopRoom = {
        ...normalizeRoom(code, data),
        guestId: params.playerId,
        guestName,
        guestCharId: chosenGuestChar,
        guestUnlocked: true,
      };

      tx.update(ref, {
        guestId: updated.guestId,
        guestName: updated.guestName,
        guestCharId: updated.guestCharId,
        guestUnlocked: true,
        updatedAt: serverTimestamp(),
      });

      return { ok: true as const, room: updated };
    });

    if (result.ok) {
      // Remove any old cached guest coordinates before entering lobby/match
      if (result.room.hostId !== params.playerId) {
        await deleteDoc(doc(db, 'coopRooms', code, 'players', 'guest')).catch(() => {});
      }
      clearCoopCache();
    }
    return result;
  } catch {
    return {
      ok: false,
      message: 'Gagal bergabung ke ruangan online. Periksa koneksi internet Anda.',
    };
  }
}

export async function updateCoopRoomMission(
  roomCode: string,
  characterId: string,
  stage: number,
  hostUnlocked: boolean,
): Promise<void> {
  const code = normalizeRoomCode(roomCode);
  if (code.length !== 6) return;
  await updateDoc(doc(db, 'coopRooms', code), {
    characterId: characterId.slice(0, 40),
    hostCharId: characterId.slice(0, 40),
    stage: Math.max(1, Math.min(5, Math.round(stage))),
    hostUnlocked,
    // Reset guest unlock verification until guest client automatically checks the new mission!
    guestUnlocked: false,
    updatedAt: serverTimestamp(),
  });
}

export async function syncGuestUnlockStatus(
  roomCode: string,
  guestUnlocked: boolean,
): Promise<void> {
  const code = normalizeRoomCode(roomCode);
  if (code.length !== 6) return;
  await updateDoc(doc(db, 'coopRooms', code), {
    guestUnlocked,
    updatedAt: serverTimestamp(),
  }).catch(() => {});
}

export async function startCoopMatch(room: CoopRoom): Promise<{ ok: boolean; message?: string }> {
  if (!room.guestId) {
    return { ok: false, message: 'Menunggu pemain ke-2 bergabung terlebih dahulu.' };
  }
  if (!room.hostUnlocked || !room.guestUnlocked) {
    return {
      ok: false,
      message: 'Kedua pemain wajib sudah membuka misi ini sebelum dapat bermain bersama.',
    };
  }
  try {
    await updateDoc(doc(db, 'coopRooms', room.code), {
      status: 'playing',
      currentPost: 1,
      updatedAt: serverTimestamp(),
    });
    return { ok: true };
  } catch {
    return { ok: false, message: 'Gagal memulai pertandingan online.' };
  }
}

export async function leaveCoopRoom(room: CoopRoom, role: CoopRole): Promise<void> {
  const ref = doc(db, 'coopRooms', room.code);
  try {
    // Always delete our own player doc so we never remain as a ghost in partner's game
    await deleteDoc(doc(db, 'coopRooms', room.code, 'players', role)).catch(() => {});
    if (role === 'guest') {
      await updateDoc(ref, {
        guestId: '',
        guestName: '',
        guestCharId: '',
        guestUnlocked: false,
        status: room.status === 'playing' ? 'ended' : 'waiting',
        updatedAt: serverTimestamp(),
      });
    } else {
      await deleteDoc(doc(db, 'coopRooms', room.code, 'players', 'guest')).catch(() => {});
      await updateDoc(ref, {
        status: 'ended',
        guestId: '',
        guestName: '',
        guestCharId: '',
        guestUnlocked: false,
        updatedAt: serverTimestamp(),
      });
    }
  } catch {
    // ignore cleanup failures
  } finally {
    clearCoopCache();
  }
}

export async function pushCoopPlayerState(
  roomCode: string,
  role: CoopRole,
  state: CoopPlayerState,
): Promise<void> {
  const code = normalizeRoomCode(roomCode);
  if (code.length !== 6) return;
  try {
    await setDoc(doc(db, 'coopRooms', code, 'players', role), {
      playerId: state.playerId.slice(0, 64),
      name: state.name.slice(0, 32) || 'Pejuang',
      charId: state.charId.slice(0, 40),
      x: Math.round(clampNum(state.x, -200, 200) * 100) / 100,
      y: Math.round(clampNum(state.y, -50, 150) * 100) / 100,
      z: Math.round(clampNum(state.z, -800, 200) * 100) / 100,
      yaw: Math.round(clampNum(state.yaw, -20, 20) * 100) / 100,
      hp: Math.round(clampNum(state.hp, 0, 20000)),
      maxHp: Math.round(clampNum(state.maxHp, 1, 20000)),
      action: state.action,
      actionSeq: Math.max(0, Math.round(state.actionSeq)),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // keep gameplay uninterrupted during momentary network dips
  }
}

export async function updateCoopRoomPost(roomCode: string, postNumber: number): Promise<void> {
  const code = normalizeRoomCode(roomCode);
  if (code.length !== 6) return;
  await updateDoc(doc(db, 'coopRooms', code), {
    currentPost: Math.max(1, Math.min(10, Math.round(postNumber))),
    updatedAt: serverTimestamp(),
  }).catch(() => {});
}

export function subscribeCoopRoom(
  roomCode: string,
  onRoom: (room: CoopRoom | null) => void,
): Unsubscribe {
  const code = normalizeRoomCode(roomCode);
  return onSnapshot(
    doc(db, 'coopRooms', code),
    (snap) => {
      if (!snap.exists()) {
        onRoom(null);
        return;
      }
      onRoom(normalizeRoom(code, snap.data() as Partial<CoopRoom>));
    },
    () => {
      // ignore transient network errors
    },
  );
}

export function subscribeCoopPartner(
  roomCode: string,
  partnerRole: CoopRole,
  onPartner: (state: CoopPlayerState | null) => void,
): Unsubscribe {
  const code = normalizeRoomCode(roomCode);
  return onSnapshot(
    doc(db, 'coopRooms', code, 'players', partnerRole),
    (snap) => {
      if (!snap.exists()) {
        onPartner(null);
        return;
      }
      const d = snap.data() as Partial<CoopPlayerState> & { updatedAt?: { toMillis?: () => number } };
      const updatedAtMs =
        typeof d.updatedAt?.toMillis === 'function' ? d.updatedAt.toMillis() : Date.now();
      // Reject stale/cached ghost documents left behind by a disconnected partner
      if (Date.now() - updatedAtMs > STALE_PARTNER_MS) {
        onPartner(null);
        return;
      }
      onPartner({
        playerId: String(d.playerId ?? ''),
        name: String(d.name ?? 'Rekan'),
        charId: String(d.charId ?? 'raden-agni'),
        x: Number(d.x ?? 0),
        y: Number(d.y ?? 0),
        z: Number(d.z ?? 0),
        yaw: Number(d.yaw ?? 0),
        hp: Number(d.hp ?? 100),
        maxHp: Math.max(1, Number(d.maxHp ?? 100)),
        action: (d.action as CoopActionKind) ?? 'idle',
        actionSeq: Number(d.actionSeq ?? 0),
        updatedAtMs,
      });
    },
    () => {
      // ignore transient dips
    },
  );
}

function normalizeRoom(code: string, d: Partial<CoopRoom>): CoopRoom {
  return {
    code,
    status: (d.status as CoopRoom['status']) ?? 'waiting',
    characterId: String(d.characterId ?? 'raden-agni'),
    stage: Math.max(1, Math.min(5, Number(d.stage ?? 1))),
    hostId: String(d.hostId ?? ''),
    hostName: String(d.hostName ?? 'Host'),
    hostCharId: String(d.hostCharId ?? d.characterId ?? 'raden-agni'),
    hostUnlocked: Boolean(d.hostUnlocked),
    guestId: String(d.guestId ?? ''),
    guestName: String(d.guestName ?? ''),
    guestCharId: String(d.guestCharId ?? ''),
    guestUnlocked: Boolean(d.guestUnlocked),
    currentPost: Math.max(1, Math.min(10, Number(d.currentPost ?? 1))),
  };
}

// ---------------------------------------------------------------------------
// Deterministic 2P Co-op Spawning & Compact Shared-Combat Sync Channel
// ---------------------------------------------------------------------------

export const COOP_SYNC_PREFIX = '§PTJ§';
export const COOP_MAX_DEATHS = 3;

export type CoopSyncPacket =
  | { kind: 'dmg'; entries: Array<{ id: number; dmg: number; heavy?: boolean }> }
  | { kind: 'kill'; ids: number[] }
  | { kind: 'post'; postNumber: number }
  | { kind: 'action'; action: 'dash' | 'jump' }
  | { kind: 'weapon'; tier: number }
  | { kind: 'death'; deaths: number; postNumber: number }
  | { kind: 'respawn'; postNumber: number }
  | { kind: 'clear'; score: number; elapsed: number; isFinalStage: boolean }
  | { kind: 'fail' }
  | { kind: 'restart' }
  | { kind: 'leave' };

export function hashCoopSeed(roomCode: string, a = 0, b = 0): number {
  let h = 2166136261 >>> 0;
  const s = `${normalizeRoomCode(roomCode)}:${a}:${b}`;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export function createSeededRng(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function serializeCoopSyncPacket(packet: CoopSyncPacket): string[] {
  const chunks: string[] = [];
  if (packet.kind === 'kill') {
    const clean = Array.from(new Set(packet.ids.filter((n) => Number.isFinite(n) && n > 0).map((n) => Math.round(n))));
    let cur = `${COOP_SYNC_PREFIX}K:`;
    let count = 0;
    for (const id of clean) {
      const part = count === 0 ? String(id) : `,${id}`;
      if (cur.length + part.length > 195 && count > 0) {
        chunks.push(cur);
        cur = `${COOP_SYNC_PREFIX}K:${id}`;
        count = 1;
      } else {
        cur += part;
        count += 1;
      }
    }
    if (count > 0) chunks.push(cur);
  } else if (packet.kind === 'dmg') {
    let cur = `${COOP_SYNC_PREFIX}D:`;
    let count = 0;
    for (const e of packet.entries) {
      const id = Math.round(e.id);
      const dmg = Math.max(1, Math.min(99999, Math.round(e.dmg)));
      if (!Number.isFinite(id) || id <= 0) continue;
      const token = `${id}:${dmg}${e.heavy ? 'h' : ''}`;
      const part = count === 0 ? token : `,${token}`;
      if (cur.length + part.length > 195 && count > 0) {
        chunks.push(cur);
        cur = `${COOP_SYNC_PREFIX}D:${token}`;
        count = 1;
      } else {
        cur += part;
        count += 1;
      }
    }
    if (count > 0) chunks.push(cur);
  } else if (packet.kind === 'post') {
    const p = Math.max(1, Math.min(10, Math.round(packet.postNumber)));
    chunks.push(`${COOP_SYNC_PREFIX}P:${p}`);
  } else if (packet.kind === 'action') {
    chunks.push(`${COOP_SYNC_PREFIX}A:${packet.action}`);
  } else if (packet.kind === 'weapon') {
    const t = Math.max(0, Math.min(4, Math.round(packet.tier)));
    chunks.push(`${COOP_SYNC_PREFIX}W:${t}`);
  } else if (packet.kind === 'death') {
    const d = Math.max(1, Math.min(COOP_MAX_DEATHS, Math.round(packet.deaths)));
    const p = Math.max(1, Math.min(10, Math.round(packet.postNumber)));
    chunks.push(`${COOP_SYNC_PREFIX}X:${d}:${p}`);
  } else if (packet.kind === 'respawn') {
    const p = Math.max(1, Math.min(10, Math.round(packet.postNumber)));
    chunks.push(`${COOP_SYNC_PREFIX}R:${p}`);
  } else if (packet.kind === 'clear') {
    const sc = Math.max(0, Math.round(packet.score));
    const el = Math.max(0, Math.round(packet.elapsed));
    chunks.push(`${COOP_SYNC_PREFIX}C:${sc}:${el}:${packet.isFinalStage ? 1 : 0}`);
  } else if (packet.kind === 'fail') {
    chunks.push(`${COOP_SYNC_PREFIX}F`);
  } else if (packet.kind === 'restart') {
    chunks.push(`${COOP_SYNC_PREFIX}N`);
  } else if (packet.kind === 'leave') {
    chunks.push(`${COOP_SYNC_PREFIX}L`);
  }
  return chunks.filter((c) => c.length <= 200);
}

export function parseCoopSyncPacket(text: string): CoopSyncPacket | null {
  if (!text.startsWith(COOP_SYNC_PREFIX)) return null;
  const body = text.slice(COOP_SYNC_PREFIX.length);
  if (body.startsWith('K:')) {
    const ids = body
      .slice(2)
      .split(',')
      .map((s) => Number(s))
      .filter((n) => Number.isInteger(n) && n > 0 && n < 100000);
    return ids.length > 0 ? { kind: 'kill', ids } : null;
  }
  if (body.startsWith('D:')) {
    const entries: Array<{ id: number; dmg: number; heavy?: boolean }> = [];
    for (const tok of body.slice(2).split(',')) {
      const [idStr, dmgRaw] = tok.split(':');
      if (!idStr || !dmgRaw) continue;
      const heavy = dmgRaw.endsWith('h');
      const dmg = Number(heavy ? dmgRaw.slice(0, -1) : dmgRaw);
      const id = Number(idStr);
      if (Number.isInteger(id) && id > 0 && Number.isFinite(dmg) && dmg > 0 && dmg < 100000) {
        entries.push({ id, dmg: Math.round(dmg), heavy });
      }
    }
    return entries.length > 0 ? { kind: 'dmg', entries } : null;
  }
  if (body.startsWith('P:')) {
    const p = Number(body.slice(2));
    if (Number.isInteger(p) && p >= 1 && p <= 10) return { kind: 'post', postNumber: p };
    return null;
  }
  if (body.startsWith('A:')) {
    const act = body.slice(2);
    if (act === 'dash' || act === 'jump') return { kind: 'action', action: act };
    return null;
  }
  if (body.startsWith('W:')) {
    const tier = Number(body.slice(2));
    if (Number.isInteger(tier) && tier >= 0 && tier <= 4) return { kind: 'weapon', tier };
    return null;
  }
  if (body.startsWith('X:')) {
    const [dStr, pStr] = body.slice(2).split(':');
    const deaths = Number(dStr);
    const postNumber = Number(pStr);
    if (
      Number.isInteger(deaths) &&
      deaths >= 1 &&
      deaths <= COOP_MAX_DEATHS &&
      Number.isInteger(postNumber) &&
      postNumber >= 1 &&
      postNumber <= 10
    ) {
      return { kind: 'death', deaths, postNumber };
    }
    return null;
  }
  if (body.startsWith('R:')) {
    const p = Number(body.slice(2));
    if (Number.isInteger(p) && p >= 1 && p <= 10) return { kind: 'respawn', postNumber: p };
    return null;
  }
  if (body.startsWith('C:')) {
    const [scStr, elStr, finStr] = body.slice(2).split(':');
    const score = Number(scStr);
    const elapsed = Number(elStr);
    if (Number.isFinite(score) && score >= 0 && Number.isFinite(elapsed) && elapsed >= 0) {
      return {
        kind: 'clear',
        score: Math.round(score),
        elapsed: Math.round(elapsed),
        isFinalStage: finStr === '1',
      };
    }
    return null;
  }
  if (body === 'F') return { kind: 'fail' };
  if (body === 'N') return { kind: 'restart' };
  if (body === 'L') return { kind: 'leave' };
  return null;
}

/**
 * Uses the room's existing `messages` subcollection (strictly <=200 chars, filtered
 * out of chat UI in coopComms.ts) so 2P shared-enemy combat sync works immediately
 * without requiring a Firestore rules redeploy.
 */
export async function pushCoopSyncPacket(
  roomCode: string,
  role: CoopRole,
  playerId: string,
  playerName: string,
  packet: CoopSyncPacket,
): Promise<void> {
  const code = normalizeRoomCode(roomCode);
  if (code.length !== 6) return;
  const chunks = serializeCoopSyncPacket(packet);
  if (chunks.length === 0) return;
  const colRef = collection(db, 'coopRooms', code, 'messages');
  for (const text of chunks) {
    try {
      await addDoc(colRef, {
        senderId: playerId.slice(0, 64),
        senderName: (playerName || 'Pejuang').slice(0, 32),
        senderRole: role,
        text,
        createdAt: serverTimestamp(),
      });
    } catch {
      // keep gameplay smooth during momentary network dips
    }
  }
}

export function subscribeCoopSyncPackets(
  roomCode: string,
  localPlayerId: string,
  onPacket: (packet: CoopSyncPacket) => void,
): Unsubscribe {
  const code = normalizeRoomCode(roomCode);
  const seen = new Set<string>();
  let firstSnap = true;
  const q = query(
    collection(db, 'coopRooms', code, 'messages'),
    orderBy('createdAt', 'asc'),
    limitToLast(60),
  );
  return onSnapshot(
    q,
    (snap) => {
      snap.docChanges().forEach((change) => {
        if (change.type !== 'added') return;
        const id = change.doc.id;
        if (seen.has(id)) return;
        seen.add(id);
        if (firstSnap) return; // ignore packets from previous matches in the same room
        const d = change.doc.data() as { senderId?: string; text?: string };
        if (!d || d.senderId === localPlayerId) return;
        const parsed = parseCoopSyncPacket(String(d.text ?? ''));
        if (parsed) onPacket(parsed);
      });
      firstSnap = false;
    },
    () => {
      // ignore transient dips
    },
  );
}
