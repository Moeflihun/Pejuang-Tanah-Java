import { useEffect, useState, type FormEvent } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  Check,
  CheckCircle2,
  Cloud,
  CloudOff,
  Copy,
  KeyRound,
  LogOut,
  MessageCircle,
  Plus,
  RefreshCw,
  RotateCcw,
  Settings,
  Shield,
  ShoppingBag,
  Sliders,
  Sparkles,
  Trash2,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import { CHARACTERS } from '../data/characters';
import { ADMIN_EMAIL, auth, googleProvider } from '../firebase';
import {
  addCloudCode,
  cacheGlobalConfig,
  deleteCloudCode,
  deleteCloudOrder,
  listCloudCodes,
  listCloudOrders,
  sanitizeGlobalConfig,
  saveGlobalConfigToCloud,
  toggleCloudCode,
  updateCloudOrderStatus,
} from '../lib/cloudSync';
import {
  createDefaultSkillOverride,
  isSkillCustomized,
  resolveCharacterSkill,
} from '../lib/skillConfig';
import { ADMIN_PASSWORD, storage, TRIAL_DURATION_SEC } from '../lib/storage';
import type {
  AccessCodeRecord,
  CharacterSkillOverride,
  GameProgress,
  GlobalGameConfig,
  PurchaseOrder,
} from '../types/game';
import { ElementCrest } from './Icons';

interface AdminPanelProps {
  progress: GameProgress;
  globalConfig: GlobalGameConfig;
  onClose: () => void;
  onProgressChange: (next: GameProgress) => void;
  onGlobalConfigChange: (next: GlobalGameConfig) => void;
}

function normalizeBuyerWa(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

function buildOrderReplyText(order: PurchaseOrder): string {
  const code = (order.issuedCode ?? '').trim();
  return [
    `Assalamu'alaikum ${order.buyerName},`,
    '',
    `Terima kasih! Pesanan akses penuh *Pejuang Tanah Java* Anda telah *TERVERIFIKASI*.`,
    `ID Pesanan: ${order.id}`,
    `Nominal: ${order.amount}`,
    '',
    `Cara mengaktifkan:`,
    `1. Buka game *Pejuang Tanah Java*.`,
    `2. Masuk ke menu *Kode Akses*.`,
    `3. Salin kode unik di bawah ini (atau dari pesan kode terpisah), lalu tempel dan tekan *Aktifkan*.`,
    '',
    code,
  ].join('\n');
}

function buildOrderWaUrl(order: PurchaseOrder): string {
  const phone = normalizeBuyerWa(order.whatsapp);
  if (phone.length < 8) return '';
  return `https://wa.me/${phone}?text=${encodeURIComponent(buildOrderReplyText(order))}`;
}

function buildOrderCodeWaUrl(order: PurchaseOrder): string {
  const phone = normalizeBuyerWa(order.whatsapp);
  const code = (order.issuedCode ?? '').trim();
  if (phone.length < 8 || !code) return '';
  return `https://wa.me/${phone}?text=${encodeURIComponent(code)}`;
}

export function AdminPanel({
  progress,
  globalConfig,
  onClose,
  onProgressChange,
  onGlobalConfigChange,
}: AdminPanelProps) {
  const [fbUser, setFbUser] = useState<User | null>(() => auth.currentUser);
  const [passwordAuthed, setPasswordAuthed] = useState(false);
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  const isCloudAdmin = Boolean(
    fbUser && fbUser.emailVerified && fbUser.email === ADMIN_EMAIL,
  );
  const authed = isCloudAdmin || passwordAuthed;

  const [tab, setTab] = useState<'settings' | 'orders' | 'codes' | 'payment'>('settings');
  const [selectedSkillCharId, setSelectedSkillCharId] = useState<string>(CHARACTERS[0].id);
  const [orders, setOrders] = useState<PurchaseOrder[]>(() => storage.getOrders());
  const [codes, setCodes] = useState<AccessCodeRecord[]>(() => storage.getCodes());
  const [cfgDraft, setCfgDraft] = useState<GlobalGameConfig>(globalConfig);

  const [manualCode, setManualCode] = useState('');
  const [codeLabel, setCodeLabel] = useState('');
  const [notice, setNotice] = useState('');
  const [copied, setCopied] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setCfgDraft(globalConfig);
  }, [globalConfig]);

  useEffect(() => {
    return onAuthStateChanged(auth, (user) => {
      setFbUser(user);
    });
  }, []);

  // Load cloud orders & codes when Google Admin is connected
  useEffect(() => {
    if (!isCloudAdmin) return;
    let active = true;
    Promise.all([listCloudOrders(), listCloudCodes()])
      .then(([cloudOrders, cloudCodes]) => {
        if (!active) return;
        setOrders(cloudOrders);
        setCodes(cloudCodes);
      })
      .catch(() => {
        // Fallback silently to local records
      });
    return () => {
      active = false;
    };
  }, [isCloudAdmin]);

  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(''), 3000);
  };

  const handleGoogleSignIn = async () => {
    setAuthError('');
    setSigningIn(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user.email !== ADMIN_EMAIL) {
        setAuthError(`Akun ${cred.user.email ?? ''} bukan Admin utama (${ADMIN_EMAIL}).`);
        await signOut(auth).catch(() => {});
      } else {
        setPasswordAuthed(true);
        flash('Terhubung sebagai Admin Cloud — semua perubahan tersinkron ke seluruh perangkat!');
      }
    } catch {
      setAuthError('Login Google dibatalkan atau diblokir browser.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleLoginPassword = (e: FormEvent) => {
    e.preventDefault();
    if (password === ADMIN_PASSWORD) {
      setPasswordAuthed(true);
      setAuthError('');
      setOrders(storage.getOrders());
      setCodes(storage.getCodes());
    } else {
      setAuthError('Password Admin salah.');
    }
  };

  const handleCopy = (text: string, feedbackMsg?: string, key?: string) => {
    const clean = text.trim();
    const markCopied = () => {
      const copyKey = key ?? clean;
      setCopied(copyKey);
      window.setTimeout(() => {
        setCopied((curr) => (curr === copyKey ? '' : curr));
      }, 1600);
      if (feedbackMsg) flash(feedbackMsg);
    };

    const fallbackCopy = () => {
      try {
        const ta = document.createElement('textarea');
        ta.value = clean;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        ta.style.top = '0';
        document.body.appendChild(ta);
        ta.select();
        ta.setSelectionRange(0, clean.length);
        document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        // ignore fallback failure
      }
      markCopied();
    };

    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(clean).then(markCopied).catch(fallbackCopy);
    } else {
      fallbackCopy();
    }
  };

  const handleToggleTestMode = () => {
    const next: GameProgress = { ...progress, adminTestMode: !progress.adminTestMode };
    storage.saveProgress(next);
    onProgressChange(next);
    flash(
      next.adminTestMode
        ? 'Mode Uji Coba Admin aktif.'
        : 'Mode Uji Coba Admin dimatikan.',
    );
  };

  const handleResetTrial = () => {
    const secs = Math.max(60, Math.round(cfgDraft.trialMinutes * 60) || TRIAL_DURATION_SEC);
    const next: GameProgress = {
      ...progress,
      trialActive: false,
      trialExhausted: false,
      trialRemainingSec: secs,
    };
    storage.saveProgress(next);
    onProgressChange(next);
    flash(`Uji coba di perangkat ini direset ke ${cfgDraft.trialMinutes} menit.`);
  };

  const handleSaveGlobalConfig = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      storage.savePaymentSettings({
        bankName: cfgDraft.bankName,
        accountNumber: cfgDraft.accountNumber,
        accountHolder: cfgDraft.accountHolder,
        ewalletName: cfgDraft.ewalletName,
        ewalletNumber: cfgDraft.ewalletNumber,
        whatsappAdmin: cfgDraft.whatsappAdmin,
        priceLabel: cfgDraft.priceLabel,
      });

      if (isCloudAdmin) {
        const saved = await saveGlobalConfigToCloud(cfgDraft);
        onGlobalConfigChange(saved);
        flash('Tersimpan & langsung disinkronkan ke semua perangkat yang terhubung!');
      } else {
        const clean = sanitizeGlobalConfig(cfgDraft);
        cacheGlobalConfig(clean);
        onGlobalConfigChange(clean);
        flash('Tersimpan lokal. Masuk Google Admin agar berubah di semua perangkat.');
      }
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
    } finally {
      setSaving(false);
    }
  };

  const updateHeroSkillField = <K extends keyof CharacterSkillOverride>(
    charId: string,
    field: K,
    value: CharacterSkillOverride[K],
  ) => {
    const char = CHARACTERS.find((c) => c.id === charId);
    if (!char) return;
    setCfgDraft((prev) => {
      const currentMap = prev.characterSkills ?? {};
      const existing = currentMap[charId] ?? createDefaultSkillOverride(char);
      return {
        ...prev,
        characterSkills: {
          ...currentMap,
          [charId]: {
            ...existing,
            [field]: value,
          },
        },
      };
    });
  };

  const resetHeroSkill = (charId: string) => {
    const char = CHARACTERS.find((c) => c.id === charId);
    setCfgDraft((prev) => {
      const nextMap = { ...(prev.characterSkills ?? {}) };
      delete nextMap[charId];
      return {
        ...prev,
        characterSkills: nextMap,
      };
    });
    if (char) {
      flash(`Jurus & Ulti ${char.name} dikembalikan ke default (tekan Simpan untuk menerapkan).`);
    }
  };

  const resetAllHeroSkills = () => {
    setCfgDraft((prev) => ({
      ...prev,
      characterSkills: {},
    }));
    flash('Semua Jurus & Ulti 10 pejuang dikembalikan ke default (tekan Simpan untuk menerapkan).');
  };

  const handleApproveOrder = async (order: PurchaseOrder) => {
    const newCode = storage.generateCodeString();
    if (isCloudAdmin) {
      try {
        await addCloudCode(newCode, `Pembeli: ${order.buyerName}`);
        await updateCloudOrderStatus(order.id, 'terverifikasi', newCode);
        setCodes(await listCloudCodes());
        setOrders(await listCloudOrders());
        flash(`Terverifikasi! Klik "Kirim WA" untuk mengirim kode ${newCode} ke pembeli.`);
        return;
      } catch {
        flash('Gagal update cloud, menyimpan lokal.');
      }
    }
    const res = storage.addCode(newCode, `Pembeli: ${order.buyerName}`);
    setCodes(res.codes);
    setOrders(storage.updateOrderStatus(order.id, 'terverifikasi', newCode));
    flash(`Terverifikasi! Klik "Kirim WA" untuk mengirim kode ${newCode} ke pembeli.`);
  };

  const handleRejectOrder = async (orderId: string) => {
    if (isCloudAdmin) {
      try {
        await updateCloudOrderStatus(orderId, 'ditolak');
        setOrders(await listCloudOrders());
        flash('Pesanan ditolak di cloud.');
        return;
      } catch {
        // fallback local
      }
    }
    setOrders(storage.updateOrderStatus(orderId, 'ditolak'));
    flash('Status pesanan diubah menjadi ditolak.');
  };

  const handleDeleteOrder = async (orderId: string) => {
    if (isCloudAdmin) {
      try {
        await deleteCloudOrder(orderId);
        setOrders(await listCloudOrders());
        flash('Pesanan dihapus dari cloud.');
        return;
      } catch {
        // fallback local
      }
    }
    setOrders(storage.deleteOrder(orderId));
    flash('Pesanan dihapus.');
  };

  const handleAutoGenerate = async () => {
    const generated = storage.generateCodeString();
    if (isCloudAdmin) {
      try {
        await addCloudCode(generated, codeLabel || 'Kode Otomatis Admin');
        setCodes(await listCloudCodes());
        setCodeLabel('');
        flash(`Kode global dibuat: ${generated}`);
        return;
      } catch {
        flash('Gagal menyimpan kode ke cloud.');
        return;
      }
    }
    const res = storage.addCode(generated, codeLabel || 'Kode Otomatis Admin');
    if (res.ok) {
      setCodes(res.codes);
      setCodeLabel('');
      flash(`Kode unik dibuat: ${generated}`);
    }
  };

  const handleManualAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    if (isCloudAdmin) {
      try {
        await addCloudCode(manualCode, codeLabel || 'Kode Manual');
        setCodes(await listCloudCodes());
        setManualCode('');
        setCodeLabel('');
        flash('Kode manual tersinkron ke semua perangkat.');
        return;
      } catch {
        flash('Gagal menyimpan kode ke cloud.');
        return;
      }
    }
    const res = storage.addCode(manualCode, codeLabel || 'Kode Manual');
    if (!res.ok) {
      flash(res.error ?? 'Gagal menambahkan kode.');
      return;
    }
    setCodes(res.codes);
    setManualCode('');
    setCodeLabel('');
    flash('Kode manual berhasil ditambahkan.');
  };

  const handleToggleCode = async (c: AccessCodeRecord) => {
    if (isCloudAdmin) {
      try {
        await toggleCloudCode(c.code, !c.active);
        setCodes(await listCloudCodes());
        flash(`Status kode ${c.code} diperbarui di semua perangkat.`);
        return;
      } catch {
        // fallback local
      }
    }
    setCodes(storage.toggleCodeActive(c.code));
    flash(`Status kode ${c.code} diperbarui.`);
  };

  const handleDeleteCode = async (code: string) => {
    if (isCloudAdmin) {
      try {
        await deleteCloudCode(code);
        setCodes(await listCloudCodes());
        flash(`Kode ${code} dihapus dari cloud.`);
        return;
      } catch {
        // fallback local
      }
    }
    setCodes(storage.deleteCode(code));
    flash(`Kode ${code} dihapus.`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-2.5 sm:p-4 safe-pad-y safe-pad-x">
      <div className="w-full max-w-3xl rounded-2xl bg-[#161210] border border-[#D4A243]/60 overflow-hidden max-h-[94dvh] flex flex-col">
        {/* Header */}
        <div className="batik-band flex items-center justify-between px-4 py-3 border-b border-[#D4A243]/30 shrink-0">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-[#F0C96F]" />
            <h2 className="font-display text-base sm:text-xl font-bold text-[#F0C96F]">
              Panel Admin
            </h2>
            {authed && (
              <span
                className={`hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                  isCloudAdmin
                    ? 'bg-[#1D3526] text-[#7DD196] border-[#7DD196]/40'
                    : 'bg-[#2B201A] text-[#F0C96F] border-[#D4A243]/40'
                }`}
              >
                {isCloudAdmin ? <Cloud className="w-3 h-3" /> : <CloudOff className="w-3 h-3" />}
                {isCloudAdmin ? 'Sinkron Live Semua Perangkat' : 'Mode Lokal'}
              </span>
            )}
          </div>
          <button
            onClick={onClose}
            className="p-1 text-[#C9BFA9] hover:text-[#F5EFE2] rounded-lg"
            aria-label="Tutup Panel Admin"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!authed ? (
          <div className="p-5 sm:p-6 max-w-sm mx-auto w-full space-y-4 overflow-y-auto custom-scroll">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={signingIn}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 bg-[#2E5A3C] hover:bg-[#3A724C] text-[#F5EFE2] text-sm font-semibold rounded-lg border border-[#7DD196]/60"
            >
              <Cloud className="w-4 h-4 shrink-0" />
              <span>{signingIn ? 'Menghubungkan...' : 'Masuk Google Admin (Sinkron Live)'}</span>
            </button>

            <div className="flex items-center gap-2 text-[10px] text-[#8E826E]">
              <div className="flex-1 h-px bg-white/10" />
              <span>ATAU PASSWORD LOKAL</span>
              <div className="flex-1 h-px bg-white/10" />
            </div>

            <form onSubmit={handleLoginPassword} className="space-y-3">
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password Admin"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0F0D0C] border border-[#D4A243]/45 text-[#F5EFE2] text-sm"
              />
              {authError && <p className="text-xs text-[#FF8A80] text-center">{authError}</p>}
              <button
                type="submit"
                className="w-full py-2.5 bg-[#8F1D26] hover:bg-[#A6232E] text-[#F5EFE2] text-sm font-semibold rounded-lg border border-[#D4A243]/70"
              >
                Masuk Panel Admin
              </button>
            </form>
          </div>
        ) : (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            {/* Quick Controls Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-[#1D1715] border-b border-white/10 shrink-0 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={handleToggleTestMode}
                  className={`px-3 py-1.5 font-semibold rounded-lg border transition-colors ${
                    progress.adminTestMode
                      ? 'bg-[#2E5A3C] border-[#7DD196] text-[#F5EFE2]'
                      : 'bg-[#241E1C] border-white/20 text-[#C9BFA9]'
                  }`}
                >
                  Uji Coba Admin: {progress.adminTestMode ? 'ON' : 'OFF'}
                </button>
                <button
                  onClick={handleResetTrial}
                  className="px-3 py-1.5 rounded-lg bg-[#241E1C] hover:bg-[#2F2724] text-[#F0C96F] border border-[#D4A243]/35"
                >
                  Reset Uji Coba
                </button>
              </div>
              {isCloudAdmin ? (
                <button
                  onClick={() => signOut(auth).catch(() => {})}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[#C9BFA9] hover:text-[#FF8A80]"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Keluar Cloud</span>
                </button>
              ) : (
                <button
                  onClick={handleGoogleSignIn}
                  disabled={signingIn}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2E5A3C] hover:bg-[#3A724C] text-[#F5EFE2] font-medium border border-[#7DD196]/50"
                >
                  <Cloud className="w-3.5 h-3.5" />
                  <span>Sinkronkan Semua Perangkat</span>
                </button>
              )}
            </div>

            {notice && (
              <div className="px-4 py-1.5 bg-[#2E5A3C]/40 text-[#9EE8B5] text-xs font-medium border-b border-[#498C5F]/40 shrink-0">
                {notice}
              </div>
            )}

            {/* Tabs */}
            <div className="flex gap-1 p-1.5 bg-[#120E0D] border-b border-white/10 shrink-0 overflow-x-auto">
              <button
                onClick={() => setTab('settings')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap ${
                  tab === 'settings' ? 'bg-[#781720] text-[#F5EFE2]' : 'text-[#C9BFA9] hover:text-[#F5EFE2]'
                }`}
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>Pengaturan Game</span>
              </button>
              <button
                onClick={() => setTab('payment')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap ${
                  tab === 'payment' ? 'bg-[#781720] text-[#F5EFE2]' : 'text-[#C9BFA9] hover:text-[#F5EFE2]'
                }`}
              >
                <Settings className="w-3.5 h-3.5" />
                <span>Rekening &amp; WA</span>
              </button>
              <button
                onClick={() => setTab('codes')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap ${
                  tab === 'codes' ? 'bg-[#781720] text-[#F5EFE2]' : 'text-[#C9BFA9] hover:text-[#F5EFE2]'
                }`}
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Kode ({codes.length})</span>
              </button>
              <button
                onClick={() => setTab('orders')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap ${
                  tab === 'orders' ? 'bg-[#781720] text-[#F5EFE2]' : 'text-[#C9BFA9] hover:text-[#F5EFE2]'
                }`}
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>Pesanan ({orders.length})</span>
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 min-h-0 overflow-y-auto custom-scroll p-4">
              {tab === 'settings' && (() => {
                const activeHero =
                  CHARACTERS.find((c) => c.id === selectedSkillCharId) ?? CHARACTERS[0];
                const resolvedSkill = resolveCharacterSkill(activeHero, cfgDraft);
                const heroOverride = cfgDraft.characterSkills?.[activeHero.id];
                const heroCustomized = isSkillCustomized(activeHero, heroOverride);
                const customizedCount = CHARACTERS.filter((c) =>
                  isSkillCustomized(c, cfgDraft.characterSkills?.[c.id]),
                ).length;

                return (
                <form onSubmit={handleSaveGlobalConfig} className="space-y-4 text-xs max-w-2xl">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[#C9BFA9] mb-1">Uji Coba (Menit)</label>
                      <input
                        type="number"
                        min={1}
                        max={180}
                        value={cfgDraft.trialMinutes}
                        onChange={(e) =>
                          setCfgDraft({ ...cfgDraft, trialMinutes: Number(e.target.value) || 15 })
                        }
                        className="w-full px-2.5 py-2 rounded-lg bg-[#0F0D0C] border border-white/15 font-mono-tab text-[#F5EFE2]"
                      />
                    </div>
                    <div>
                      <label className="block text-[#C9BFA9] mb-1">Bonus Darah Tiap Pos (%)</label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={cfgDraft.post1HpBonusPct}
                        onChange={(e) =>
                          setCfgDraft({ ...cfgDraft, post1HpBonusPct: Number(e.target.value) || 0 })
                        }
                        className="w-full px-2.5 py-2 rounded-lg bg-[#0F0D0C] border border-white/15 font-mono-tab text-[#F5EFE2]"
                      />
                    </div>
                    <div>
                      <label className="block text-[#C9BFA9] mb-1">Wajib Lafal Hadis (%)</label>
                      <input
                        type="number"
                        min={50}
                        max={100}
                        value={cfgDraft.hadithStrictPercent}
                        onChange={(e) =>
                          setCfgDraft({ ...cfgDraft, hadithStrictPercent: Number(e.target.value) || 100 })
                        }
                        className="w-full px-2.5 py-2 rounded-lg bg-[#0F0D0C] border border-white/15 font-mono-tab text-[#F5EFE2]"
                      />
                    </div>
                    <div>
                      <label className="block text-[#C9BFA9] mb-1">HP Pemain (x)</label>
                      <input
                        type="number"
                        step={0.1}
                        min={0.5}
                        max={3}
                        value={cfgDraft.playerHpMultiplier}
                        onChange={(e) =>
                          setCfgDraft({ ...cfgDraft, playerHpMultiplier: Number(e.target.value) || 1 })
                        }
                        className="w-full px-2.5 py-2 rounded-lg bg-[#0F0D0C] border border-white/15 font-mono-tab text-[#F5EFE2]"
                      />
                    </div>
                    <div>
                      <label className="block text-[#C9BFA9] mb-1">Damage Pemain (x)</label>
                      <input
                        type="number"
                        step={0.1}
                        min={0.5}
                        max={3}
                        value={cfgDraft.playerDamageMultiplier}
                        onChange={(e) =>
                          setCfgDraft({ ...cfgDraft, playerDamageMultiplier: Number(e.target.value) || 1 })
                        }
                        className="w-full px-2.5 py-2 rounded-lg bg-[#0F0D0C] border border-white/15 font-mono-tab text-[#F5EFE2]"
                      />
                    </div>
                    <div>
                      <label className="block text-[#C9BFA9] mb-1">HP Musuh (x)</label>
                      <input
                        type="number"
                        step={0.1}
                        min={0.5}
                        max={3}
                        value={cfgDraft.enemyHpMultiplier}
                        onChange={(e) =>
                          setCfgDraft({ ...cfgDraft, enemyHpMultiplier: Number(e.target.value) || 1 })
                        }
                        className="w-full px-2.5 py-2 rounded-lg bg-[#0F0D0C] border border-white/15 font-mono-tab text-[#F5EFE2]"
                      />
                    </div>
                    <div>
                      <label className="block text-[#C9BFA9] mb-1">Damage Musuh (x)</label>
                      <input
                        type="number"
                        step={0.1}
                        min={0.5}
                        max={3}
                        value={cfgDraft.enemyDamageMultiplier}
                        onChange={(e) =>
                          setCfgDraft({ ...cfgDraft, enemyDamageMultiplier: Number(e.target.value) || 1 })
                        }
                        className="w-full px-2.5 py-2 rounded-lg bg-[#0F0D0C] border border-white/15 font-mono-tab text-[#F5EFE2]"
                      />
                    </div>
                    <div>
                      <label className="block text-[#C9BFA9] mb-1">Perisai Raja (x)</label>
                      <input
                        type="number"
                        step={0.1}
                        min={0}
                        max={3}
                        value={cfgDraft.bossShieldMultiplier}
                        onChange={(e) =>
                          setCfgDraft({ ...cfgDraft, bossShieldMultiplier: Number(e.target.value) })
                        }
                        className="w-full px-2.5 py-2 rounded-lg bg-[#0F0D0C] border border-white/15 font-mono-tab text-[#F5EFE2]"
                      />
                    </div>
                    <div className="flex items-end">
                      <button
                        type="button"
                        onClick={() =>
                          setCfgDraft({ ...cfgDraft, maintenanceMode: !cfgDraft.maintenanceMode })
                        }
                        className={`w-full py-2 rounded-lg font-semibold border transition-colors ${
                          cfgDraft.maintenanceMode
                            ? 'bg-[#8F1D26] border-[#FF8A80] text-[#F5EFE2]'
                            : 'bg-[#1F1917] border-white/15 text-[#C9BFA9]'
                        }`}
                      >
                        Perawatan: {cfgDraft.maintenanceMode ? 'AKTIF' : 'OFF'}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[#C9BFA9] mb-1">Pengumuman Live (Tampil di semua perangkat)</label>
                    <input
                      type="text"
                      maxLength={240}
                      value={cfgDraft.announcement}
                      onChange={(e) => setCfgDraft({ ...cfgDraft, announcement: e.target.value })}
                      placeholder="Kosongkan jika tidak ada pengumuman"
                      className="w-full px-3 py-2 rounded-lg bg-[#0F0D0C] border border-white/15 text-[#F5EFE2]"
                    />
                  </div>

                  {/* Per-Character Jurus & Ulti Configuration */}
                  <div className="rounded-xl bg-[#1D1715] border border-[#D4A243]/35 p-3 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Sparkles className="w-4 h-4 text-[#F0C96F] shrink-0" />
                        <h3 className="font-display text-sm font-bold text-[#F0C96F]">
                          Pengaturan Jurus &amp; Ulti (10 Pejuang)
                        </h3>
                        <span className="text-[10px] font-mono-tab px-1.5 py-0.5 rounded bg-[#0F0D0C] border border-white/10 text-[#C9BFA9]">
                          {customizedCount}/10 diatur
                        </span>
                      </div>
                      {customizedCount > 0 && (
                        <button
                          type="button"
                          onClick={resetAllHeroSkills}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#2A1F1D] hover:bg-[#3B2A26] text-[#FFABA3] border border-[#FF8A80]/30 text-[11px] font-medium"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Reset Semua</span>
                        </button>
                      )}
                    </div>

                    {/* 10 Character Selector Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                      {CHARACTERS.map((char) => {
                        const isSelected = char.id === activeHero.id;
                        const isEdited = isSkillCustomized(char, cfgDraft.characterSkills?.[char.id]);
                        return (
                          <button
                            key={char.id}
                            type="button"
                            onClick={() => setSelectedSkillCharId(char.id)}
                            className={`relative flex items-center gap-1.5 px-2 py-1.5 rounded-lg border text-left transition-colors min-w-0 ${
                              isSelected
                                ? 'bg-[#2D221D] border-[#F0C96F] text-[#F5EFE2]'
                                : 'bg-[#120E0D] border-white/10 text-[#C9BFA9] hover:border-white/25'
                            }`}
                          >
                            <div
                              className="w-6 h-6 rounded flex items-center justify-center shrink-0 border border-white/15"
                              style={{ backgroundColor: char.colorHex }}
                            >
                              <ElementCrest element={char.element} color={char.accentHex} size={13} />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="text-[10px] font-semibold truncate leading-tight">
                                {char.order}. {char.name.split(' ')[0]}
                              </div>
                              <div className="text-[9px] text-[#9E927B] truncate leading-tight">
                                {char.elementLabel}
                              </div>
                            </div>
                            {isEdited && (
                              <span
                                className="w-1.5 h-1.5 rounded-full bg-[#F0C96F] shrink-0"
                                title="Sudah diatur"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {/* Selected Character Jurus & Ulti Form */}
                    <div className="rounded-lg bg-[#120E0D] border border-white/10 p-3 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
                        <div className="flex items-center gap-2 min-w-0">
                          <div
                            className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border border-[#F0C96F]/45"
                            style={{ backgroundColor: activeHero.colorHex }}
                          >
                            <ElementCrest element={activeHero.element} color={activeHero.accentHex} size={15} />
                          </div>
                          <div className="min-w-0">
                            <div className="font-display font-bold text-[#F5EFE2] text-xs sm:text-sm truncate">
                              {activeHero.name}
                            </div>
                            <div className="text-[10px] text-[#A89C86] truncate">
                              Elemen {activeHero.elementLabel} · {activeHero.weaponName}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => resetHeroSkill(activeHero.id)}
                          disabled={!heroCustomized}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1F1917] hover:bg-[#2A221F] disabled:opacity-40 text-[#F0C96F] border border-[#D4A243]/30 text-[10px] font-medium"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Reset Pejuang Ini</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {/* Jurus Panel */}
                        <div className="rounded-lg bg-[#1A1412] border border-[#D4A243]/25 p-2.5 space-y-2">
                          <div className="flex items-center gap-1.5 text-[#F0C96F] font-semibold">
                            <Zap className="w-3.5 h-3.5 shrink-0" />
                            <span>Jurus (Tombol L)</span>
                          </div>
                          <div>
                            <label className="block text-[10px] text-[#B8AC96] mb-0.5">Nama Jurus</label>
                            <input
                              type="text"
                              maxLength={48}
                              value={heroOverride?.jutsuName ?? activeHero.jutsuName}
                              onChange={(e) =>
                                updateHeroSkillField(activeHero.id, 'jutsuName', e.target.value)
                              }
                              className="w-full px-2.5 py-1.5 rounded bg-[#0F0D0C] border border-white/15 text-[#F5EFE2] text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] text-[#B8AC96] mb-0.5">Deskripsi Jurus</label>
                            <textarea
                              rows={2}
                              maxLength={180}
                              value={heroOverride?.jutsuDesc ?? activeHero.jutsuDesc}
                              onChange={(e) =>
                                updateHeroSkillField(activeHero.id, 'jutsuDesc', e.target.value)
                              }
                              className="w-full px-2.5 py-1.5 rounded bg-[#0F0D0C] border border-white/15 text-[#F5EFE2] text-[11px] resize-none"
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block text-[10px] text-[#B8AC96] mb-0.5">Chakra (5-100)</label>
                              <input
                                type="number"
                                min={5}
                                max={100}
                                value={resolvedSkill.jutsuChakra}
                                onChange={(e) =>
                                  updateHeroSkillField(
                                    activeHero.id,
                                    'jutsuChakra',
                                    Number(e.target.value) || 26,
                                  )
                                }
                                className="w-full px-2 py-1.5 rounded bg-[#0F0D0C] border border-white/15 font-mono-tab text-[#F5EFE2]"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] text-[#B8AC96] mb-0.5">Cooldown (dtk)</label>
                              <input
                                type="number"
                                step={0.5}
                                min={0.5}
                                max={30}
                                value={resolvedSkill.jutsuCooldown}
                                onChange={(e) =>
                                  updateHeroSkillField(
                                    activeHero.id,
                                    'jutsuCooldown',
                                    Number(e.target.value) || 3,
                                  )
                                }
                                className="w-full px-2 py-1.5 rounded bg-[#0F0D0C] border border-white/15 font-mono-tab text-[#F5EFE2]"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] text-[#B8AC96] mb-0.5">Damage (x)</label>
                              <input
                                type="number"
                                step={0.1}
                                min={0.3}
                                max={5}
                                value={resolvedSkill.jutsuDamageMult}
                                onChange={(e) =>
                                  updateHeroSkillField(
                                    activeHero.id,
                                    'jutsuDamageMult',
                                    Number(e.target.value) || 1,
                                  )
                                }
                                className="w-full px-2 py-1.5 rounded bg-[#0F0D0C] border border-white/15 font-mono-tab text-[#F5EFE2]"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] text-[#B8AC96] mb-0.5">Radius (x)</label>
                              <input
                                type="number"
                                step={0.1}
                                min={0.5}
                                max={2.5}
                                value={resolvedSkill.jutsuRadiusMult}
                                onChange={(e) =>
                                  updateHeroSkillField(
                                    activeHero.id,
                                    'jutsuRadiusMult',
                                    Number(e.target.value) || 1,
                                  )
                                }
                                className="w-full px-2 py-1.5 rounded bg-[#0F0D0C] border border-white/15 font-mono-tab text-[#F5EFE2]"
                              />
                            </div>
                          </div>
                        </div>

                        {/* Ulti Panel */}
                        <div className="rounded-lg bg-[#1A1412] border border-[#FF7B29]/30 p-2.5 space-y-2">
                          <div
                            className="flex items-center gap-1.5 font-semibold"
                            style={{ color: activeHero.accentHex }}
                          >
                            <Sparkles className="w-3.5 h-3.5 shrink-0" />
                            <span>Ulti (Tombol U)</span>
                          </div>
                          <div>
                            <label className="block text-[10px] text-[#B8AC96] mb-0.5">Nama Ulti</label>
                            <input
                              type="text"
                              maxLength={48}
                              value={heroOverride?.ultimateName ?? activeHero.ultimateName}
                              onChange={(e) =>
                                updateHeroSkillField(activeHero.id, 'ultimateName', e.target.value)
                              }
                              className="w-full px-2.5 py-1.5 rounded bg-[#0F0D0C] border border-white/15 text-[#F5EFE2] text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] text-[#B8AC96] mb-0.5">Deskripsi Ulti</label>
                            <textarea
                              rows={2}
                              maxLength={180}
                              value={heroOverride?.ultimateDesc ?? activeHero.ultimateDesc}
                              onChange={(e) =>
                                updateHeroSkillField(activeHero.id, 'ultimateDesc', e.target.value)
                              }
                              className="w-full px-2.5 py-1.5 rounded bg-[#0F0D0C] border border-white/15 text-[#F5EFE2] text-[11px] resize-none"
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block text-[10px] text-[#B8AC96] mb-0.5">Chakra (10-100)</label>
                              <input
                                type="number"
                                min={10}
                                max={100}
                                value={resolvedSkill.ultimateChakra}
                                onChange={(e) =>
                                  updateHeroSkillField(
                                    activeHero.id,
                                    'ultimateChakra',
                                    Number(e.target.value) || 65,
                                  )
                                }
                                className="w-full px-2 py-1.5 rounded bg-[#0F0D0C] border border-white/15 font-mono-tab text-[#F5EFE2]"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] text-[#B8AC96] mb-0.5">Cooldown (dtk)</label>
                              <input
                                type="number"
                                step={0.5}
                                min={1}
                                max={60}
                                value={resolvedSkill.ultimateCooldown}
                                onChange={(e) =>
                                  updateHeroSkillField(
                                    activeHero.id,
                                    'ultimateCooldown',
                                    Number(e.target.value) || 9,
                                  )
                                }
                                className="w-full px-2 py-1.5 rounded bg-[#0F0D0C] border border-white/15 font-mono-tab text-[#F5EFE2]"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] text-[#B8AC96] mb-0.5">Damage (x)</label>
                              <input
                                type="number"
                                step={0.1}
                                min={0.3}
                                max={5}
                                value={resolvedSkill.ultimateDamageMult}
                                onChange={(e) =>
                                  updateHeroSkillField(
                                    activeHero.id,
                                    'ultimateDamageMult',
                                    Number(e.target.value) || 1,
                                  )
                                }
                                className="w-full px-2 py-1.5 rounded bg-[#0F0D0C] border border-white/15 font-mono-tab text-[#F5EFE2]"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] text-[#B8AC96] mb-0.5">Radius (x)</label>
                              <input
                                type="number"
                                step={0.1}
                                min={0.5}
                                max={2.5}
                                value={resolvedSkill.ultimateRadiusMult}
                                onChange={(e) =>
                                  updateHeroSkillField(
                                    activeHero.id,
                                    'ultimateRadiusMult',
                                    Number(e.target.value) || 1,
                                  )
                                }
                                className="w-full px-2 py-1.5 rounded bg-[#0F0D0C] border border-white/15 font-mono-tab text-[#F5EFE2]"
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2.5 bg-[#8F1D26] hover:bg-[#A6232E] disabled:opacity-50 text-[#F5EFE2] text-sm font-semibold rounded-lg border border-[#D4A243]/70"
                  >
                    {saving
                      ? 'Menyimpan...'
                      : isCloudAdmin
                        ? 'Simpan & Sinkron ke Semua Perangkat'
                        : 'Simpan Pengaturan Lokal'}
                  </button>
                </form>
                );
              })()}

              {tab === 'payment' && (
                <form onSubmit={handleSaveGlobalConfig} className="space-y-3 text-xs sm:text-sm max-w-lg">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-[#C9BFA9] mb-1">Nama Bank</label>
                      <input
                        type="text"
                        value={cfgDraft.bankName}
                        onChange={(e) => setCfgDraft({ ...cfgDraft, bankName: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-[#0F0D0C] border border-white/15 text-[#F5EFE2]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#C9BFA9] mb-1">Nomor Rekening</label>
                      <input
                        type="text"
                        value={cfgDraft.accountNumber}
                        onChange={(e) =>
                          setCfgDraft({ ...cfgDraft, accountNumber: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-[#0F0D0C] border border-white/15 font-mono-tab text-[#F5EFE2]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs text-[#C9BFA9] mb-1">Atas Nama</label>
                    <input
                      type="text"
                      value={cfgDraft.accountHolder}
                      onChange={(e) =>
                        setCfgDraft({ ...cfgDraft, accountHolder: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#0F0D0C] border border-white/15 text-[#F5EFE2]"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-[#C9BFA9] mb-1">Nama E-Wallet</label>
                      <input
                        type="text"
                        value={cfgDraft.ewalletName}
                        onChange={(e) => setCfgDraft({ ...cfgDraft, ewalletName: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-[#0F0D0C] border border-white/15 text-[#F5EFE2]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#C9BFA9] mb-1">Nomor E-Wallet</label>
                      <input
                        type="text"
                        value={cfgDraft.ewalletNumber}
                        onChange={(e) =>
                          setCfgDraft({ ...cfgDraft, ewalletNumber: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-[#0F0D0C] border border-white/15 font-mono-tab text-[#F5EFE2]"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-[#C9BFA9] mb-1">
                        WhatsApp Admin (628...)
                      </label>
                      <input
                        type="text"
                        value={cfgDraft.whatsappAdmin}
                        onChange={(e) =>
                          setCfgDraft({ ...cfgDraft, whatsappAdmin: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-[#0F0D0C] border border-white/15 font-mono-tab text-[#F5EFE2]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#C9BFA9] mb-1">Label Harga</label>
                      <input
                        type="text"
                        value={cfgDraft.priceLabel}
                        onChange={(e) => setCfgDraft({ ...cfgDraft, priceLabel: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-[#0F0D0C] border border-white/15 text-[#F5EFE2]"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2.5 bg-[#8F1D26] hover:bg-[#A6232E] disabled:opacity-50 text-[#F5EFE2] font-semibold rounded-lg border border-[#D4A243]/70"
                  >
                    {saving ? 'Menyimpan...' : isCloudAdmin ? 'Simpan & Sinkron Live' : 'Simpan Pengaturan'}
                  </button>
                </form>
              )}

              {tab === 'codes' && (
                <div className="space-y-4">
                  <form
                    onSubmit={handleManualAdd}
                    className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto_auto] gap-2"
                  >
                    <input
                      type="text"
                      value={manualCode}
                      onChange={(e) => setManualCode(e.target.value.toUpperCase())}
                      placeholder="Kode manual"
                      className="px-3 py-2 text-xs rounded-lg bg-[#0F0D0C] border border-white/15 font-mono-tab text-[#F5EFE2]"
                    />
                    <input
                      type="text"
                      value={codeLabel}
                      onChange={(e) => setCodeLabel(e.target.value)}
                      placeholder="Label / nama pembeli"
                      className="px-3 py-2 text-xs rounded-lg bg-[#0F0D0C] border border-white/15 text-[#F5EFE2]"
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center justify-center gap-1 px-3 py-2 text-xs bg-[#2B2421] hover:bg-[#3A302C] text-[#F5EFE2] font-semibold rounded-lg border border-white/15"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Tambah</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleAutoGenerate}
                      className="inline-flex items-center justify-center gap-1 px-3 py-2 text-xs bg-[#8F1D26] hover:bg-[#A6232E] text-[#F5EFE2] font-semibold rounded-lg border border-[#D4A243]/60 whitespace-nowrap"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Otomatis</span>
                    </button>
                  </form>

                  <div className="space-y-2">
                    {codes.map((c) => (
                      <div
                        key={c.code}
                        className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-[#1F1917] border border-white/10 text-xs"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono-tab text-sm font-bold text-[#F0C96F] select-all tracking-wider">
                              {c.code}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopy(c.code, `Kode ${c.code} disalin.`, `list:${c.code}`)}
                              className="p-0.5 text-[#C9BFA9] hover:text-white"
                              aria-label="Salin kode"
                              title="Salin kode saja"
                            >
                              {copied === `list:${c.code}` ? (
                                <Check className="w-3.5 h-3.5 text-[#7DD196]" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <span className={c.active ? 'text-[#7DD196]' : 'text-[#FF8A80]'}>
                              {c.active ? 'Aktif' : 'Dicabut'}
                            </span>
                          </div>
                          <div className="text-[#A89C86] mt-0.5">{c.label}</div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => handleToggleCode(c)}
                            className="px-2.5 py-1 rounded bg-white/5 hover:bg-white/10 text-[#E7DDC7]"
                          >
                            {c.active ? 'Cabut' : 'Aktifkan'}
                          </button>
                          <button
                            onClick={() => handleDeleteCode(c.code)}
                            className="p-1 text-[#A89C86] hover:text-[#FF8A80]"
                            aria-label="Hapus kode"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {tab === 'orders' && (
                <div className="space-y-3">
                  {orders.length === 0 ? (
                    <p className="text-sm text-[#A89C86] text-center py-8">
                      Belum ada pesanan masuk.
                    </p>
                  ) : (
                    orders.map((o) => (
                      <div
                        key={o.id}
                        className="p-3.5 rounded-xl bg-[#1F1917] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="text-xs space-y-0.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-sm text-[#F5EFE2]">
                              {o.buyerName}
                            </span>
                            <span className="font-mono-tab text-[#C9BFA9]">{o.id}</span>
                            <span
                              className={
                                o.status === 'terverifikasi'
                                  ? 'text-[#7DD196] font-semibold'
                                  : o.status === 'ditolak'
                                    ? 'text-[#FF8A80] font-semibold'
                                    : 'text-[#F0C96F] font-semibold'
                              }
                            >
                              {o.status}
                            </span>
                          </div>
                          <div className="text-[#C9BFA9]">
                            WA: {o.whatsapp} · {o.amount}
                          </div>
                          {o.issuedCode && (() => {
                            const cleanCode = o.issuedCode.trim();
                            const codeKey = `code:${o.id}`;
                            return (
                              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                <span className="text-[#C9BFA9] select-none">Kode:</span>
                                <code className="select-all px-2 py-0.5 rounded bg-[#0F0D0C] border border-[#D4A243]/45 text-[#F0C96F] font-mono-tab font-bold tracking-wider">
                                  {cleanCode}
                                </code>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleCopy(
                                      cleanCode,
                                      `Kode ${cleanCode} disalin — siap ditempel ke game.`,
                                      codeKey,
                                    )
                                  }
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#2B2421] hover:bg-[#3A302C] text-[#F0C96F] border border-[#D4A243]/35 select-none whitespace-nowrap"
                                  title="Salin kode saja tanpa teks lain"
                                  aria-label={`Salin kode ${cleanCode}`}
                                >
                                  {copied === codeKey ? (
                                    <>
                                      <Check className="w-3 h-3 text-[#7DD196]" />
                                      <span className="text-[#7DD196]">Tersalin</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3 h-3" />
                                      <span>Salin Kode</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            );
                          })()}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          {o.status === 'terverifikasi' && o.issuedCode && (() => {
                            const waUrl = buildOrderWaUrl(o);
                            const waCodeUrl = buildOrderCodeWaUrl(o);
                            const msgText = buildOrderReplyText(o);
                            const msgKey = `msg:${o.id}`;
                            return (
                              <>
                                {waUrl && (
                                  <a
                                    href={waUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold bg-[#2E7D4A] hover:bg-[#359457] text-white rounded border border-[#7DD196]/50 whitespace-nowrap"
                                    aria-label={`Kirim pesan verifikasi ke WhatsApp ${o.buyerName}`}
                                  >
                                    <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                                    <span>Kirim WA</span>
                                  </a>
                                )}
                                {waCodeUrl && (
                                  <a
                                    href={waCodeUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold bg-[#3E3115] hover:bg-[#52411C] text-[#F0C96F] rounded border border-[#D4A243]/55 whitespace-nowrap"
                                    title="Kirim kode saja lewat WhatsApp agar mudah disalin pembeli"
                                    aria-label={`Kirim kode saja ke WhatsApp ${o.buyerName}`}
                                  >
                                    <KeyRound className="w-3.5 h-3.5 shrink-0" />
                                    <span>Kirim Kode</span>
                                  </a>
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleCopy(msgText, 'Pesan balasan WA disalin.', msgKey)
                                  }
                                  className="inline-flex items-center gap-1 px-2 py-1.5 text-xs bg-white/5 hover:bg-white/10 text-[#F0C96F] rounded border border-white/10 whitespace-nowrap"
                                  title="Salin pesan balasan WhatsApp"
                                >
                                  {copied === msgKey ? (
                                    <Check className="w-3.5 h-3.5 text-[#7DD196]" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5" />
                                  )}
                                  <span>Salin Pesan</span>
                                </button>
                              </>
                            );
                          })()}
                          {o.status !== 'terverifikasi' && (
                            <button
                              onClick={() => handleApproveOrder(o)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs bg-[#2E5A3C] hover:bg-[#3A724C] text-[#F5EFE2] rounded"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Verifikasi</span>
                            </button>
                          )}
                          {o.status === 'menunggu' && (
                            <button
                              onClick={() => handleRejectOrder(o.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs bg-[#4C1A1A] hover:bg-[#692222] text-[#FFABA3] rounded"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Tolak</span>
                            </button>
                          )}
                          <button
                            onClick={() => handleDeleteOrder(o.id)}
                            className="p-1.5 text-[#A89C86] hover:text-[#FF8A80] rounded"
                            aria-label="Hapus Pesanan"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
