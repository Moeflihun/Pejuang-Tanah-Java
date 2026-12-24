import { useState, type FormEvent } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Plus,
  RefreshCw,
  Settings,
  Shield,
  ShoppingBag,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { ADMIN_PASSWORD, storage } from '../lib/storage';
import type {
  AccessCodeRecord,
  GameProgress,
  PaymentSettings,
  PurchaseOrder,
} from '../types/game';

interface AdminPanelProps {
  progress: GameProgress;
  payment: PaymentSettings;
  onClose: () => void;
  onProgressChange: (next: GameProgress) => void;
  onPaymentChange: (next: PaymentSettings) => void;
}

export function AdminPanel({
  progress,
  payment,
  onClose,
  onProgressChange,
  onPaymentChange,
}: AdminPanelProps) {
  const [authed, setAuthed] = useState(false);
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');

  const [tab, setTab] = useState<'orders' | 'codes' | 'payment'>('orders');
  const [orders, setOrders] = useState<PurchaseOrder[]>(() => storage.getOrders());
  const [codes, setCodes] = useState<AccessCodeRecord[]>(() => storage.getCodes());
  const [payDraft, setPayDraft] = useState<PaymentSettings>(payment);

  const [manualCode, setManualCode] = useState('');
  const [codeLabel, setCodeLabel] = useState('');
  const [notice, setNotice] = useState('');
  const [copied, setCopied] = useState('');

  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(''), 2600);
  };

  const handleLogin = (e: FormEvent) => {
    e.preventDefault();
    if (password === ADMIN_PASSWORD) {
      setAuthed(true);
      setAuthError('');
      setOrders(storage.getOrders());
      setCodes(storage.getCodes());
    } else {
      setAuthError('Password Admin salah.');
    }
  };

  const handleCopy = (text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(text);
    window.setTimeout(() => setCopied(''), 1600);
  };

  const handleToggleTestMode = () => {
    const next: GameProgress = { ...progress, adminTestMode: !progress.adminTestMode };
    storage.saveProgress(next);
    onProgressChange(next);
    flash(
      next.adminTestMode
        ? 'Mode Uji Coba Admin aktif: semua karakter & misi terbuka.'
        : 'Mode Uji Coba Admin dimatikan.',
    );
  };

  const handleApproveOrder = (order: PurchaseOrder) => {
    const newCode = storage.generateCodeString();
    const res = storage.addCode(newCode, `Pembeli: ${order.buyerName}`);
    setCodes(res.codes);
    const updated = storage.updateOrderStatus(order.id, 'terverifikasi', newCode);
    setOrders(updated);
    flash(`Pesanan ${order.buyerName} terverifikasi! Kode: ${newCode}`);
  };

  const handleRejectOrder = (orderId: string) => {
    setOrders(storage.updateOrderStatus(orderId, 'ditolak'));
    flash('Status pesanan diubah menjadi ditolak.');
  };

  const handleDeleteOrder = (orderId: string) => {
    setOrders(storage.deleteOrder(orderId));
    flash('Pesanan dihapus.');
  };

  const handleAutoGenerate = () => {
    const generated = storage.generateCodeString();
    const res = storage.addCode(generated, codeLabel || 'Kode Otomatis Admin');
    if (res.ok) {
      setCodes(res.codes);
      setCodeLabel('');
      flash(`Kode unik dibuat: ${generated}`);
    }
  };

  const handleManualAdd = (e: FormEvent) => {
    e.preventDefault();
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

  const handleSavePayment = (e: FormEvent) => {
    e.preventDefault();
    storage.savePaymentSettings(payDraft);
    onPaymentChange(payDraft);
    flash('Informasi rekening & WhatsApp berhasil diperbarui.');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-3 sm:p-5 overflow-y-auto">
      <div className="w-full max-w-3xl rounded-2xl bg-[#161210] border border-[#D4A243]/60 overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="batik-band flex items-center justify-between px-5 py-4 border-b border-[#D4A243]/30 shrink-0">
          <div className="flex items-center gap-2.5">
            <Shield className="w-5 h-5 text-[#F0C96F]" />
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#F0C96F]">
              Panel Admin
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-[#C9BFA9] hover:text-[#F5EFE2] rounded-lg"
            aria-label="Tutup Panel Admin"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!authed ? (
          <form onSubmit={handleLogin} className="p-6 max-w-sm mx-auto w-full space-y-4">
            <p className="text-sm text-[#D6CBB3] text-center">
              Masukkan password khusus untuk mengelola pesanan, kode akses, dan
              pengaturan transfer.
            </p>
            <div>
              <label className="block text-xs text-[#C9BFA9] mb-1">Password Admin</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan password"
                autoFocus
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0F0D0C] border border-[#D4A243]/45 text-[#F5EFE2]"
              />
            </div>
            {authError && <p className="text-xs text-[#FF8A80] text-center">{authError}</p>}
            <button
              type="submit"
              className="w-full py-2.5 bg-[#8F1D26] hover:bg-[#A6232E] text-[#F5EFE2] font-semibold rounded-lg border border-[#D4A243]/70"
            >
              Masuk Panel Admin
            </button>
          </form>
        ) : (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            {/* Admin Test Mode toggle */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 bg-[#1D1715] border-b border-white/10 shrink-0">
              <div>
                <div className="text-sm font-semibold text-[#F5EFE2]">
                  Mode Uji Coba Admin
                </div>
                <div className="text-xs text-[#C9BFA9]">
                  Mainkan langsung semua 10 karakter &amp; 5 misi tanpa kode akses.
                </div>
              </div>
              <button
                onClick={handleToggleTestMode}
                className={`px-4 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                  progress.adminTestMode
                    ? 'bg-[#2E5A3C] border-[#7DD196] text-[#F5EFE2]'
                    : 'bg-[#241E1C] border-white/20 text-[#C9BFA9]'
                }`}
              >
                {progress.adminTestMode ? 'Aktif (Matikan)' : 'Nonaktif (Aktifkan)'}
              </button>
            </div>

            {notice && (
              <div className="px-5 py-2 bg-[#2E5A3C]/35 text-[#9EE8B5] text-xs font-medium border-b border-[#498C5F]/40 shrink-0">
                {notice}
              </div>
            )}

            {/* Tabs */}
            <div className="flex gap-1 p-2 bg-[#120E0D] border-b border-white/10 shrink-0 overflow-x-auto">
              <button
                onClick={() => setTab('orders')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg whitespace-nowrap ${
                  tab === 'orders' ? 'bg-[#781720] text-[#F5EFE2]' : 'text-[#C9BFA9] hover:text-[#F5EFE2]'
                }`}
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>Pesanan ({orders.length})</span>
              </button>
              <button
                onClick={() => setTab('codes')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg whitespace-nowrap ${
                  tab === 'codes' ? 'bg-[#781720] text-[#F5EFE2]' : 'text-[#C9BFA9] hover:text-[#F5EFE2]'
                }`}
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Kode Akses ({codes.length})</span>
              </button>
              <button
                onClick={() => setTab('payment')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg whitespace-nowrap ${
                  tab === 'payment' ? 'bg-[#781720] text-[#F5EFE2]' : 'text-[#C9BFA9] hover:text-[#F5EFE2]'
                }`}
              >
                <Settings className="w-3.5 h-3.5" />
                <span>Info Rekening &amp; WA</span>
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 min-h-0 overflow-y-auto custom-scroll p-5">
              {tab === 'orders' && (
                <div className="space-y-3">
                  {orders.length === 0 ? (
                    <p className="text-sm text-[#A89C86] text-center py-8">
                      Belum ada pesanan masuk di perangkat ini.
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
                          {o.issuedCode && (
                            <div className="flex items-center gap-1.5 text-[#F0C96F] font-mono-tab">
                              <span>Kode: {o.issuedCode}</span>
                              <button
                                onClick={() => handleCopy(o.issuedCode!)}
                                className="p-0.5 hover:text-white"
                              >
                                {copied === o.issuedCode ? (
                                  <Check className="w-3.5 h-3.5" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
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
                      placeholder="Kode manual (opsional)"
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
                      <span>Buat Otomatis</span>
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
                            <span className="font-mono-tab text-sm font-bold text-[#F0C96F]">
                              {c.code}
                            </span>
                            <button
                              onClick={() => handleCopy(c.code)}
                              className="p-0.5 text-[#C9BFA9] hover:text-white"
                              aria-label="Salin kode"
                            >
                              {copied === c.code ? (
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
                            onClick={() => {
                              setCodes(storage.toggleCodeActive(c.code));
                              flash(`Status kode ${c.code} diperbarui.`);
                            }}
                            className="px-2.5 py-1 rounded bg-white/5 hover:bg-white/10 text-[#E7DDC7]"
                          >
                            {c.active ? 'Cabut' : 'Aktifkan'}
                          </button>
                          <button
                            onClick={() => {
                              setCodes(storage.deleteCode(c.code));
                              flash(`Kode ${c.code} dihapus.`);
                            }}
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

              {tab === 'payment' && (
                <form onSubmit={handleSavePayment} className="space-y-3 text-xs sm:text-sm max-w-lg">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-[#C9BFA9] mb-1">Nama Bank</label>
                      <input
                        type="text"
                        value={payDraft.bankName}
                        onChange={(e) => setPayDraft({ ...payDraft, bankName: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-[#0F0D0C] border border-white/15 text-[#F5EFE2]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#C9BFA9] mb-1">Nomor Rekening</label>
                      <input
                        type="text"
                        value={payDraft.accountNumber}
                        onChange={(e) =>
                          setPayDraft({ ...payDraft, accountNumber: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-[#0F0D0C] border border-white/15 font-mono-tab text-[#F5EFE2]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs text-[#C9BFA9] mb-1">Atas Nama</label>
                    <input
                      type="text"
                      value={payDraft.accountHolder}
                      onChange={(e) =>
                        setPayDraft({ ...payDraft, accountHolder: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#0F0D0C] border border-white/15 text-[#F5EFE2]"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-[#C9BFA9] mb-1">Nama E-Wallet</label>
                      <input
                        type="text"
                        value={payDraft.ewalletName}
                        onChange={(e) => setPayDraft({ ...payDraft, ewalletName: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-[#0F0D0C] border border-white/15 text-[#F5EFE2]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#C9BFA9] mb-1">Nomor E-Wallet</label>
                      <input
                        type="text"
                        value={payDraft.ewalletNumber}
                        onChange={(e) =>
                          setPayDraft({ ...payDraft, ewalletNumber: e.target.value })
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
                        value={payDraft.whatsappAdmin}
                        onChange={(e) =>
                          setPayDraft({ ...payDraft, whatsappAdmin: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-[#0F0D0C] border border-white/15 font-mono-tab text-[#F5EFE2]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#C9BFA9] mb-1">Label Harga</label>
                      <input
                        type="text"
                        value={payDraft.priceLabel}
                        onChange={(e) => setPayDraft({ ...payDraft, priceLabel: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-[#0F0D0C] border border-white/15 text-[#F5EFE2]"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="px-5 py-2.5 bg-[#8F1D26] hover:bg-[#A6232E] text-[#F5EFE2] font-semibold rounded-lg border border-[#D4A243]/70"
                  >
                    Simpan Pengaturan
                  </button>
                </form>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
