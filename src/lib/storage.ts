import type {
  AccessCodeRecord,
  GameProgress,
  HadithRecording,
  PaymentSettings,
  PurchaseOrder,
} from '../types/game';

/**
 * Storage adapter interface structured cleanly so Firebase Firestore
 * can be swapped in without changing any UI component.
 */
const KEYS = {
  progress: 'ptj_progress_v1',
  orders: 'ptj_orders_v1',
  codes: 'ptj_codes_v1',
  payment: 'ptj_payment_v1',
  hadithRecordings: 'ptj_hadith_recordings_v1',
};

export const ADMIN_PASSWORD = 'Adel' + '2023';

export const DEFAULT_PAYMENT: PaymentSettings = {
  bankName: 'BCA / BRI',
  accountNumber: '1234-5678-9012',
  accountHolder: 'Admin Pejuang Tanah Java',
  ewalletName: 'DANA / GoPay / OVO',
  ewalletNumber: '0812-3456-7890',
  whatsappAdmin: '6281234567890',
  priceLabel: 'Rp 35.000 (Akses Penuh Permanen)',
};

export const TRIAL_DURATION_SEC = 15 * 60;

export const DEFAULT_PROGRESS: GameProgress = {
  accessGranted: false,
  adminTestMode: false,
  completedStages: {},
  unlockedWeaponTiers: {},
  equippedWeaponTiers: {},
  bestScores: {},
  bestTimes: {},
  lastCharacterId: 'raden-agni',
  muted: false,
  graphicsQuality: 'seimbang',
  cameraZoom: 1.0,
  trialActive: false,
  trialRemainingSec: TRIAL_DURATION_SEC,
  trialExhausted: false,
};

const SEED_CODES: AccessCodeRecord[] = [
  {
    code: 'JAVA-MERDEKA-45',
    label: 'Kode Perdana Admin',
    createdAt: new Date().toISOString(),
    active: true,
  },
];

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

function deriveWeaponTierFromStages(stages: number[] | undefined, storedTier: number | undefined): number {
  let maxTier = typeof storedTier === 'number' && Number.isFinite(storedTier) ? storedTier : 0;
  if (Array.isArray(stages)) {
    for (const s of stages) {
      if (s >= 1 && s <= 4 && s > maxTier) {
        maxTier = s;
      }
    }
  }
  return Math.max(0, Math.min(4, Math.round(maxTier)));
}

export const storage = {
  getProgress(): GameProgress {
    const saved = safeRead<Partial<GameProgress>>(KEYS.progress, {});
    const rawRem =
      typeof saved.trialRemainingSec === 'number' && Number.isFinite(saved.trialRemainingSec)
        ? Math.max(0, Math.min(180 * 60, Math.floor(saved.trialRemainingSec)))
        : TRIAL_DURATION_SEC;
    const trialExhausted = Boolean(saved.trialExhausted) || rawRem <= 0;
    const trialActive = !trialExhausted && Boolean(saved.trialActive);
    const completedStages = saved.completedStages ?? {};
    const unlockedWeaponTiers: Record<string, number> = { ...(saved.unlockedWeaponTiers ?? {}) };
    const equippedWeaponTiers: Record<string, number> = { ...(saved.equippedWeaponTiers ?? {}) };

    for (const charId of Object.keys(completedStages)) {
      const derived = deriveWeaponTierFromStages(completedStages[charId], unlockedWeaponTiers[charId]);
      if (derived > 0) {
        unlockedWeaponTiers[charId] = derived;
        if (equippedWeaponTiers[charId] === undefined) {
          equippedWeaponTiers[charId] = derived;
        }
      }
    }

    return {
      ...DEFAULT_PROGRESS,
      ...saved,
      completedStages,
      unlockedWeaponTiers,
      equippedWeaponTiers,
      bestScores: saved.bestScores ?? {},
      bestTimes: saved.bestTimes ?? {},
      graphicsQuality: saved.graphicsQuality ?? 'seimbang',
      cameraZoom: typeof saved.cameraZoom === 'number' ? Math.max(0.58, Math.min(1.65, saved.cameraZoom)) : 1.0,
      trialRemainingSec: trialExhausted ? 0 : rawRem,
      trialActive,
      trialExhausted,
    };
  },

  saveProgress(next: GameProgress): void {
    safeWrite(KEYS.progress, next);
  },

  getUnlockedWeaponTier(charId: string, progress: GameProgress): number {
    const isTrial =
      !progress.accessGranted &&
      progress.trialActive &&
      !progress.trialExhausted &&
      progress.trialRemainingSec > 0;
    if (progress.adminTestMode || isTrial) return 4;
    return deriveWeaponTierFromStages(
      progress.completedStages[charId],
      progress.unlockedWeaponTiers?.[charId],
    );
  },

  getEquippedWeaponTier(charId: string, progress: GameProgress): number {
    const maxUnlocked = this.getUnlockedWeaponTier(charId, progress);
    const stored = progress.equippedWeaponTiers?.[charId];
    if (typeof stored === 'number' && Number.isFinite(stored)) {
      return Math.max(0, Math.min(maxUnlocked, Math.round(stored)));
    }
    return deriveWeaponTierFromStages(
      progress.completedStages[charId],
      progress.unlockedWeaponTiers?.[charId],
    );
  },

  equipWeaponTier(charId: string, tier: number): GameProgress {
    const p = this.getProgress();
    const maxUnlocked = this.getUnlockedWeaponTier(charId, p);
    const clamped = Math.max(0, Math.min(maxUnlocked, Math.round(tier)));
    p.equippedWeaponTiers = { ...(p.equippedWeaponTiers ?? {}), [charId]: clamped };
    this.saveProgress(p);
    return p;
  },

  saveGraphicsPrefs(graphicsQuality?: GameProgress['graphicsQuality'], cameraZoom?: number): GameProgress {
    const p = this.getProgress();
    if (graphicsQuality) p.graphicsQuality = graphicsQuality;
    if (typeof cameraZoom === 'number') {
      p.cameraZoom = Math.max(0.58, Math.min(1.65, Math.round(cameraZoom * 100) / 100));
    }
    this.saveProgress(p);
    return p;
  },

  markStageComplete(
    charId: string,
    stage: number,
    score: number,
    elapsedSeconds?: number,
  ): GameProgress {
    const p = this.getProgress();
    const list = new Set(p.completedStages[charId] ?? []);
    list.add(stage);
    p.completedStages[charId] = Array.from(list).sort((a, b) => a - b);

    // Completing Missions 1..4 unlocks & auto-equips Weapon Upgrade Tiers 1..4
    if (stage >= 1 && stage <= 4) {
      const prevMax = p.unlockedWeaponTiers?.[charId] ?? 0;
      const nextMax = Math.max(prevMax, stage);
      p.unlockedWeaponTiers = { ...(p.unlockedWeaponTiers ?? {}), [charId]: nextMax };
      // Auto-equip the newly unlocked weapon tier so the next mission benefits immediately
      if (stage > prevMax || (p.equippedWeaponTiers?.[charId] ?? 0) < stage) {
        p.equippedWeaponTiers = { ...(p.equippedWeaponTiers ?? {}), [charId]: stage };
      }
    }

    p.bestScores[charId] = Math.max(p.bestScores[charId] ?? 0, Math.round(score));
    if (elapsedSeconds && stage === 5) {
      const prev = p.bestTimes[charId];
      if (!prev || elapsedSeconds < prev) {
        p.bestTimes[charId] = elapsedSeconds;
      }
    }
    p.lastCharacterId = charId;
    this.saveProgress(p);
    return p;
  },

  getPaymentSettings(): PaymentSettings {
    const saved = safeRead<Partial<PaymentSettings>>(KEYS.payment, {});
    return { ...DEFAULT_PAYMENT, ...saved };
  },

  savePaymentSettings(next: PaymentSettings): void {
    safeWrite(KEYS.payment, next);
  },

  getOrders(): PurchaseOrder[] {
    return safeRead<PurchaseOrder[]>(KEYS.orders, []);
  },

  addOrder(buyerName: string, whatsapp: string, note: string): PurchaseOrder {
    const payment = this.getPaymentSettings();
    const order: PurchaseOrder = {
      id: `ORD-${Date.now().toString(36).toUpperCase()}`,
      buyerName: buyerName.trim(),
      whatsapp: whatsapp.trim(),
      note: note.trim(),
      amount: payment.priceLabel,
      createdAt: new Date().toISOString(),
      status: 'menunggu',
    };
    const orders = [order, ...this.getOrders()];
    safeWrite(KEYS.orders, orders);
    return order;
  },

  updateOrderStatus(
    orderId: string,
    status: PurchaseOrder['status'],
    issuedCode?: string,
  ): PurchaseOrder[] {
    const orders = this.getOrders().map((o) =>
      o.id === orderId
        ? { ...o, status, issuedCode: issuedCode ?? o.issuedCode }
        : o,
    );
    safeWrite(KEYS.orders, orders);
    return orders;
  },

  deleteOrder(orderId: string): PurchaseOrder[] {
    const orders = this.getOrders().filter((o) => o.id !== orderId);
    safeWrite(KEYS.orders, orders);
    return orders;
  },

  getCodes(): AccessCodeRecord[] {
    const existing = safeRead<AccessCodeRecord[] | null>(KEYS.codes, null);
    if (!existing) {
      safeWrite(KEYS.codes, SEED_CODES);
      return SEED_CODES;
    }
    return existing;
  },

  generateCodeString(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const part = (len: number) =>
      Array.from({ length: len }, () =>
        chars.charAt(Math.floor(Math.random() * chars.length)),
      ).join('');
    return `PTJ-${part(4)}-${part(4)}`;
  },

  addCode(code: string, label: string): { ok: boolean; error?: string; codes: AccessCodeRecord[] } {
    const normalized = code.trim().toUpperCase();
    const codes = this.getCodes();
    if (!normalized || normalized.length < 4) {
      return { ok: false, error: 'Kode minimal 4 karakter.', codes };
    }
    if (codes.some((c) => c.code === normalized)) {
      return { ok: false, error: 'Kode sudah terdaftar.', codes };
    }
    const next: AccessCodeRecord[] = [
      {
        code: normalized,
        label: label.trim() || 'Akses Penuh',
        createdAt: new Date().toISOString(),
        active: true,
      },
      ...codes,
    ];
    safeWrite(KEYS.codes, next);
    return { ok: true, codes: next };
  },

  toggleCodeActive(code: string): AccessCodeRecord[] {
    const next = this.getCodes().map((c) =>
      c.code === code ? { ...c, active: !c.active } : c,
    );
    safeWrite(KEYS.codes, next);
    return next;
  },

  deleteCode(code: string): AccessCodeRecord[] {
    const next = this.getCodes().filter((c) => c.code !== code);
    safeWrite(KEYS.codes, next);
    return next;
  },

  redeemCode(inputCode: string): { ok: boolean; message: string; progress?: GameProgress } {
    const normalized = inputCode.trim().toUpperCase();
    if (!normalized) {
      return { ok: false, message: 'Masukkan kode akses terlebih dahulu.' };
    }
    const codes = this.getCodes();
    const found = codes.find((c) => c.code === normalized);
    if (!found) {
      return { ok: false, message: 'Kode akses tidak ditemukan.' };
    }
    if (!found.active) {
      return { ok: false, message: 'Kode akses sudah dicabut atau tidak berlaku.' };
    }
    const updatedCodes = codes.map((c) =>
      c.code === normalized
        ? { ...c, usedAt: new Date().toISOString() }
        : c,
    );
    safeWrite(KEYS.codes, updatedCodes);

    const progress = this.getProgress();
    progress.accessGranted = true;
    progress.activatedCode = normalized;
    this.saveProgress(progress);
    return {
      ok: true,
      message: 'Akses penuh berhasil dibuka secara permanen di perangkat ini!',
      progress,
    };
  },

  isTrialActive(progress: GameProgress): boolean {
    return (
      !progress.accessGranted &&
      !progress.adminTestMode &&
      progress.trialActive &&
      !progress.trialExhausted &&
      progress.trialRemainingSec > 0
    );
  },

  startTrial(durationMinutes?: number): GameProgress {
    const p = this.getProgress();
    if (!p.accessGranted && !p.adminTestMode && !p.trialExhausted) {
      if (!p.trialActive && typeof durationMinutes === 'number' && Number.isFinite(durationMinutes)) {
        const clampedSec = Math.max(60, Math.min(180 * 60, Math.round(durationMinutes * 60)));
        if (p.trialRemainingSec === TRIAL_DURATION_SEC || p.trialRemainingSec <= 0) {
          p.trialRemainingSec = clampedSec;
        }
      }
      if (p.trialRemainingSec > 0) {
        p.trialActive = true;
        this.saveProgress(p);
      }
    }
    return p;
  },

  tickTrial(seconds: number): GameProgress {
    const p = this.getProgress();
    if (!this.isTrialActive(p)) return p;
    const next = Math.max(0, p.trialRemainingSec - seconds);
    p.trialRemainingSec = next;
    if (next <= 0) {
      p.trialActive = false;
      p.trialExhausted = true;
    }
    this.saveProgress(p);
    return p;
  },

  canPlay(progress: GameProgress): boolean {
    return progress.accessGranted || progress.adminTestMode || this.isTrialActive(progress);
  },

  getHadithRecordings(): HadithRecording[] {
    return safeRead<HadithRecording[]>(KEYS.hadithRecordings, []);
  },

  /**
   * Simpan rekaman suara bacaan hadis secara offline di localStorage.
   * Jika memori browser penuh, audio terlama otomatis dikosongkan dulu
   * agar rekaman terbaru tetap tersimpan aman tanpa merusak progres game.
   */
  saveHadithRecording(recording: HadithRecording): {
    ok: boolean;
    trimmedOld: boolean;
    recordings: HadithRecording[];
  } {
    const existing = this.getHadithRecordings();
    const list: HadithRecording[] = [recording, ...existing].slice(0, 40);
    let trimmedOld = false;

    const tryWrite = (arr: HadithRecording[]): boolean => {
      try {
        window.localStorage.setItem(KEYS.hadithRecordings, JSON.stringify(arr));
        return true;
      } catch {
        return false;
      }
    };

    if (tryWrite(list)) {
      return { ok: true, trimmedOld: false, recordings: list };
    }

    // Strip oldest audio blobs first until write succeeds
    for (let i = list.length - 1; i >= 1; i--) {
      if (list[i].audioDataUrl) {
        list[i] = { ...list[i], audioDataUrl: undefined };
        trimmedOld = true;
        if (tryWrite(list)) {
          return { ok: true, trimmedOld, recordings: list };
        }
      }
    }

    // Last resort: drop oldest records entirely
    while (list.length > 1) {
      list.pop();
      trimmedOld = true;
      if (tryWrite(list)) {
        return { ok: true, trimmedOld, recordings: list };
      }
    }

    // Still too large: save metadata only
    const metaOnly = [{ ...recording, audioDataUrl: undefined }];
    tryWrite(metaOnly);
    return { ok: false, trimmedOld: true, recordings: metaOnly };
  },

  deleteHadithRecording(id: string): HadithRecording[] {
    const next = this.getHadithRecordings().filter((r) => r.id !== id);
    safeWrite(KEYS.hadithRecordings, next);
    return next;
  },
};
