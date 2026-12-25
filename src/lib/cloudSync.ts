import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import type { AccessCodeRecord, GlobalGameConfig, PurchaseOrder } from '../types/game';
import { DEFAULT_PAYMENT } from './storage';
import { sanitizeCharacterSkillsMap } from './skillConfig';

const GLOBAL_CONFIG_KEY = 'ptj_global_config_v1';

export const DEFAULT_GLOBAL_CONFIG: GlobalGameConfig = {
  ...DEFAULT_PAYMENT,
  trialMinutes: 15,
  post1HpBonusPct: 20,
  playerHpMultiplier: 1.0,
  playerDamageMultiplier: 1.0,
  enemyHpMultiplier: 1.0,
  enemyDamageMultiplier: 1.0,
  bossShieldMultiplier: 1.0,
  hadithStrictPercent: 100,
  announcement: '',
  maintenanceMode: false,
  characterSkills: {},
};

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}

export function sanitizeGlobalConfig(raw: Partial<GlobalGameConfig>): GlobalGameConfig {
  const wa = String(raw.whatsappAdmin ?? DEFAULT_GLOBAL_CONFIG.whatsappAdmin)
    .replace(/[^0-9+\-\s]/g, '')
    .slice(0, 24) || DEFAULT_GLOBAL_CONFIG.whatsappAdmin;
  return {
    bankName: String(raw.bankName ?? DEFAULT_GLOBAL_CONFIG.bankName).slice(0, 60),
    accountNumber: String(raw.accountNumber ?? DEFAULT_GLOBAL_CONFIG.accountNumber).slice(0, 40),
    accountHolder: String(raw.accountHolder ?? DEFAULT_GLOBAL_CONFIG.accountHolder).slice(0, 80),
    ewalletName: String(raw.ewalletName ?? DEFAULT_GLOBAL_CONFIG.ewalletName).slice(0, 60),
    ewalletNumber: String(raw.ewalletNumber ?? DEFAULT_GLOBAL_CONFIG.ewalletNumber).slice(0, 40),
    whatsappAdmin: wa,
    priceLabel: String(raw.priceLabel ?? DEFAULT_GLOBAL_CONFIG.priceLabel).slice(0, 80),
    trialMinutes: Math.round(clampNum(raw.trialMinutes, 1, 180, 15)),
    post1HpBonusPct: Math.round(clampNum(raw.post1HpBonusPct, 0, 100, 20)),
    playerHpMultiplier: Math.round(clampNum(raw.playerHpMultiplier, 0.5, 3.0, 1.0) * 100) / 100,
    playerDamageMultiplier: Math.round(clampNum(raw.playerDamageMultiplier, 0.5, 3.0, 1.0) * 100) / 100,
    enemyHpMultiplier: Math.round(clampNum(raw.enemyHpMultiplier, 0.5, 3.0, 1.0) * 100) / 100,
    enemyDamageMultiplier: Math.round(clampNum(raw.enemyDamageMultiplier, 0.5, 3.0, 1.0) * 100) / 100,
    bossShieldMultiplier: Math.round(clampNum(raw.bossShieldMultiplier, 0.0, 3.0, 1.0) * 100) / 100,
    hadithStrictPercent: Math.round(clampNum(raw.hadithStrictPercent, 50, 100, 100)),
    announcement: String(raw.announcement ?? '').slice(0, 240),
    maintenanceMode: Boolean(raw.maintenanceMode),
    characterSkills: sanitizeCharacterSkillsMap(raw.characterSkills),
  };
}

export function getCachedGlobalConfig(): GlobalGameConfig {
  try {
    const raw = window.localStorage.getItem(GLOBAL_CONFIG_KEY);
    if (!raw) return DEFAULT_GLOBAL_CONFIG;
    return sanitizeGlobalConfig(JSON.parse(raw) as Partial<GlobalGameConfig>);
  } catch {
    return DEFAULT_GLOBAL_CONFIG;
  }
}

export function cacheGlobalConfig(cfg: GlobalGameConfig): void {
  try {
    window.localStorage.setItem(GLOBAL_CONFIG_KEY, JSON.stringify(cfg));
  } catch {
    // ignore quota errors
  }
}

/**
 * Subscribe every connected device to live Admin changes in Firestore.
 * Falls back cleanly to localStorage cache when offline.
 */
export function subscribeGlobalConfig(
  onUpdate: (cfg: GlobalGameConfig, fromCloud: boolean) => void,
): Unsubscribe {
  const ref = doc(db, 'appConfig', 'global');
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        const clean = sanitizeGlobalConfig(snap.data() as Partial<GlobalGameConfig>);
        cacheGlobalConfig(clean);
        onUpdate(clean, true);
      }
    },
    (error) => {
      console.warn('Global config sync offline/unavailable:', error?.message ?? error);
    },
  );
}

export async function saveGlobalConfigToCloud(cfg: GlobalGameConfig): Promise<GlobalGameConfig> {
  const clean = sanitizeGlobalConfig(cfg);
  cacheGlobalConfig(clean);
  if (!auth.currentUser) {
    throw new Error('Silakan masuk dengan akun Google Admin untuk menyinkronkan ke semua perangkat.');
  }
  const path = 'appConfig/global';
  try {
    await setDoc(doc(db, 'appConfig', 'global'), {
      ...clean,
      updatedAt: serverTimestamp(),
    });
    return clean;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function redeemCloudCode(
  inputCode: string,
): Promise<{ found: boolean; active: boolean; message: string }> {
  const normalized = inputCode.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (!normalized || normalized.length < 4) {
    return { found: false, active: false, message: 'Format kode tidak valid.' };
  }
  try {
    const ref = doc(db, 'accessCodes', normalized);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      return { found: false, active: false, message: 'Kode tidak ditemukan.' };
    }
    const data = snap.data() as Partial<AccessCodeRecord>;
    if (!data.active) {
      return { found: true, active: false, message: 'Kode akses sudah dicabut.' };
    }
    await updateDoc(ref, { usedAt: serverTimestamp() }).catch(() => {});
    return { found: true, active: true, message: 'Akses penuh berhasil diaktifkan!' };
  } catch {
    return { found: false, active: false, message: 'Tidak dapat menghubungi server.' };
  }
}

export async function listCloudCodes(): Promise<AccessCodeRecord[]> {
  const path = 'accessCodes';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(80));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        code: String(data.code ?? d.id),
        label: String(data.label ?? ''),
        active: Boolean(data.active),
        createdAt: toIso(data.createdAt),
        usedAt: data.usedAt ? toIso(data.usedAt) : undefined,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addCloudCode(code: string, label: string): Promise<void> {
  const normalized = code.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 32);
  const path = `accessCodes/${normalized}`;
  try {
    await setDoc(doc(db, 'accessCodes', normalized), {
      code: normalized,
      label: label.trim().slice(0, 80) || 'Akses Penuh',
      active: true,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleCloudCode(code: string, active: boolean): Promise<void> {
  const path = `accessCodes/${code}`;
  try {
    await updateDoc(doc(db, 'accessCodes', code), { active });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudCode(code: string): Promise<void> {
  const path = `accessCodes/${code}`;
  try {
    await deleteDoc(doc(db, 'accessCodes', code));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function submitCloudOrder(order: PurchaseOrder): Promise<void> {
  const safeId = order.id.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40);
  try {
    await setDoc(doc(db, 'orders', safeId), {
      id: safeId,
      buyerName: order.buyerName.trim().slice(0, 80) || 'Pembeli',
      whatsapp: order.whatsapp.trim().slice(0, 24),
      note: order.note.trim().slice(0, 240),
      amount: order.amount.slice(0, 80),
      status: 'menunggu',
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking fallback when offline
  }
}

export async function listCloudOrders(): Promise<PurchaseOrder[]> {
  const path = 'orders';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(80));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: String(data.id ?? d.id),
        buyerName: String(data.buyerName ?? ''),
        whatsapp: String(data.whatsapp ?? ''),
        note: String(data.note ?? ''),
        amount: String(data.amount ?? ''),
        status: (data.status as PurchaseOrder['status']) ?? 'menunggu',
        issuedCode: data.issuedCode ? String(data.issuedCode) : undefined,
        createdAt: toIso(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateCloudOrderStatus(
  orderId: string,
  status: PurchaseOrder['status'],
  issuedCode?: string,
): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    const payload: Record<string, unknown> = { status };
    if (issuedCode) payload.issuedCode = issuedCode.slice(0, 32);
    await updateDoc(doc(db, 'orders', orderId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudOrder(orderId: string): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await deleteDoc(doc(db, 'orders', orderId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function toIso(val: unknown): string {
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}
