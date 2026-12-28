import { useState, type FormEvent } from 'react';
import { Check, Copy, ExternalLink, KeyRound, ShoppingBag, X } from 'lucide-react';
import { storage } from '../lib/storage';
import { redeemCloudCode, submitCloudOrder } from '../lib/cloudSync';
import type { GameProgress, PaymentSettings, PurchaseOrder } from '../types/game';

interface AccessModalProps {
  initialTab: 'buy' | 'code';
  payment: PaymentSettings;
  onClose: () => void;
  onUnlocked: (progress: GameProgress) => void;
}

export function AccessModal({
  initialTab,
  payment,
  onClose,
  onUnlocked,
}: AccessModalProps) {
  const [tab, setTab] = useState<'buy' | 'code'>(initialTab);
  const [buyerName, setBuyerName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [note, setNote] = useState('');
  const [submittedOrder, setSubmittedOrder] = useState<PurchaseOrder | null>(null);
  const [buyError, setBuyError] = useState('');

  const [codeInput, setCodeInput] = useState('');
  const [codeFeedback, setCodeFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [checkingCode, setCheckingCode] = useState(false);
  const [copiedKey, setCopiedKey] = useState('');

  const copyText = (key: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(''), 1800);
  };

  const handleOrderSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!buyerName.trim() || !whatsapp.trim()) {
      setBuyError('Mohon isi Nama Lengkap dan Nomor WhatsApp Anda.');
      return;
    }
    setBuyError('');
    const order = storage.addOrder(buyerName, whatsapp, note);
    order.amount = payment.priceLabel;
    void submitCloudOrder(order);
    setSubmittedOrder(order);
  };

  const handleRedeem = async (e: FormEvent) => {
    e.preventDefault();
    const raw = codeInput.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
    if (!raw) {
      setCodeFeedback({ ok: false, msg: 'Masukkan kode akses terlebih dahulu.' });
      return;
    }
    setCheckingCode(true);
    try {
      const cloudRes = await redeemCloudCode(raw);
      if (cloudRes.found) {
        if (cloudRes.active) {
          const p = storage.getProgress();
          const updated: GameProgress = {
            ...p,
            accessGranted: true,
            activatedCode: raw,
            trialActive: false,
          };
          storage.saveProgress(updated);
          setCodeFeedback({ ok: true, msg: cloudRes.message });
          window.setTimeout(() => onUnlocked(updated), 650);
        } else {
          setCodeFeedback({ ok: false, msg: cloudRes.message });
        }
        return;
      }

      // Fallback to local codes when offline or using local-only Admin codes
      const res = storage.redeemCode(raw);
      setCodeFeedback({ ok: res.ok, msg: res.message });
      if (res.ok && res.progress) {
        window.setTimeout(() => onUnlocked(res.progress!), 650);
      }
    } finally {
      setCheckingCode(false);
    }
  };

  const waHref = submittedOrder
    ? `https://wa.me/${payment.whatsappAdmin.replace(/\D/g, '')}?text=${encodeURIComponent(
        `Halo Admin Pejuang Tanah Java,\nSaya sudah memesan akses penuh.\n\nID Pesanan: ${submittedOrder.id}\nNama: ${submittedOrder.buyerName}\nWhatsApp: ${submittedOrder.whatsapp}\nHarga: ${submittedOrder.amount}\nCatatan: ${submittedOrder.note || '-'}\n\nMohon kirimkan Kode Akses Unik setelah transfer diverifikasi. Terima kasih!`,
      )}`
    : '#';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-4 overflow-y-auto">
      <div className="w-full max-w-lg rounded-2xl bg-[#161210] border border-[#D4A243]/55 overflow-hidden my-auto">
        <div className="batik-band flex items-center justify-between px-5 py-4 border-b border-[#D4A243]/30">
          <h2 className="font-display text-lg sm:text-xl font-bold text-[#F0C96F]">
            Akses Penuh Game
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 text-[#C9BFA9] hover:text-[#F5EFE2] rounded-lg"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Segmented tabs */}
        <div className="grid grid-cols-2 gap-1 p-2 bg-[#120E0D] border-b border-white/10">
          <button
            onClick={() => setTab('buy')}
            className={`inline-flex items-center justify-center gap-2 py-2.5 text-xs sm:text-sm font-semibold rounded-lg transition-colors ${
              tab === 'buy'
                ? 'bg-[#781720] text-[#F5EFE2]'
                : 'text-[#C9BFA9] hover:text-[#F5EFE2]'
            }`}
          >
            <ShoppingBag className="w-4 h-4 shrink-0" />
            <span>Beli Akses Game</span>
          </button>
          <button
            onClick={() => setTab('code')}
            className={`inline-flex items-center justify-center gap-2 py-2.5 text-xs sm:text-sm font-semibold rounded-lg transition-colors ${
              tab === 'code'
                ? 'bg-[#781720] text-[#F5EFE2]'
                : 'text-[#C9BFA9] hover:text-[#F5EFE2]'
            }`}
          >
            <KeyRound className="w-4 h-4 shrink-0" />
            <span>Masukkan Kode Akses</span>
          </button>
        </div>

        <div className="p-5 max-h-[72vh] overflow-y-auto custom-scroll">
          {tab === 'buy' ? (
            submittedOrder ? (
              <div className="space-y-4 text-sm">
                <div className="p-4 rounded-xl bg-[#2E5A3C]/25 border border-[#498C5F]/60">
                  <div className="font-semibold text-[#7DD196] mb-1">
                    Pesanan Tersimpan ({submittedOrder.id})
                  </div>
                  <p className="text-xs text-[#E7DDC7] leading-relaxed">
                    Data pesanan atas nama <strong>{submittedOrder.buyerName}</strong> telah dicatat.
                    Lakukan transfer lalu kirim bukti ke WhatsApp Admin agar mendapatkan Kode Akses Unik.
                  </p>
                </div>

                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 py-3 bg-[#2E7D4A] hover:bg-[#359457] text-white font-semibold rounded-lg transition-colors"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>Konfirmasi ke WhatsApp Admin</span>
                </a>

                <button
                  onClick={() => setTab('code')}
                  className="w-full py-2.5 text-sm text-[#F0C96F] hover:underline"
                >
                  Sudah terima kode? Masukkan di sini
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-[#1F1917] border border-[#D4A243]/35 space-y-2.5 text-xs sm:text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#C9BFA9]">Harga Akses</span>
                    <span className="font-semibold text-[#F0C96F]">{payment.priceLabel}</span>
                  </div>
                  <div className="h-px bg-white/10" />
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-[#C9BFA9] text-xs">{payment.bankName}</div>
                      <div className="font-mono-tab font-semibold text-[#F5EFE2]">
                        {payment.accountNumber}
                      </div>
                      <div className="text-[11px] text-[#B8AC96]">a.n. {payment.accountHolder}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText('bank', payment.accountNumber)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs bg-white/5 hover:bg-white/10 rounded text-[#F0C96F]"
                    >
                      {copiedKey === 'bank' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedKey === 'bank' ? 'Tersalin' : 'Salin'}</span>
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10">
                    <div>
                      <div className="text-[#C9BFA9] text-xs">{payment.ewalletName}</div>
                      <div className="font-mono-tab font-semibold text-[#F5EFE2]">
                        {payment.ewalletNumber}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText('ewallet', payment.ewalletNumber)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs bg-white/5 hover:bg-white/10 rounded text-[#F0C96F]"
                    >
                      {copiedKey === 'ewallet' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedKey === 'ewallet' ? 'Tersalin' : 'Salin'}</span>
                    </button>
                  </div>
                </div>

                <form onSubmit={handleOrderSubmit} className="space-y-3 text-sm">
                  <div>
                    <label className="block text-xs text-[#C9BFA9] mb-1">Nama Lengkap</label>
                    <input
                      type="text"
                      value={buyerName}
                      onChange={(e) => setBuyerName(e.target.value)}
                      placeholder="Contoh: Budi Santoso"
                      className="w-full px-3 py-2.5 rounded-lg bg-[#0F0D0C] border border-white/15 text-[#F5EFE2] placeholder:text-[#6E6556]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#C9BFA9] mb-1">Nomor WhatsApp</label>
                    <input
                      type="tel"
                      value={whatsapp}
                      onChange={(e) => setWhatsapp(e.target.value)}
                      placeholder="0812xxxxxxxx"
                      className="w-full px-3 py-2.5 rounded-lg bg-[#0F0D0C] border border-white/15 text-[#F5EFE2] placeholder:text-[#6E6556]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#C9BFA9] mb-1">Catatan (opsional)</label>
                    <input
                      type="text"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Transfer via BCA / DANA"
                      className="w-full px-3 py-2.5 rounded-lg bg-[#0F0D0C] border border-white/15 text-[#F5EFE2] placeholder:text-[#6E6556]"
                    />
                  </div>
                  {buyError && <p className="text-xs text-[#FF8A80]">{buyError}</p>}
                  <button
                    type="submit"
                    className="w-full py-3 bg-gradient-to-b from-[#9E222D] to-[#6B121B] hover:from-[#B52A36] hover:to-[#7D1721] text-[#F5EFE2] font-semibold rounded-lg border border-[#D4A243]/70"
                  >
                    Simpan Pesanan & Lanjut Konfirmasi
                  </button>
                </form>
              </div>
            )
          ) : (
            <form onSubmit={handleRedeem} className="space-y-4">
              <p className="text-xs sm:text-sm text-[#D6CBB3] leading-relaxed">
                Masukkan Kode Akses Unik yang dikirimkan Admin setelah pembayaran
                terverifikasi untuk membuka semua 10 pejuang dan 50 misi secara permanen.
              </p>
              <div>
                <label className="block text-xs text-[#C9BFA9] mb-1.5">Kode Akses Unik</label>
                <input
                  type="text"
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                  placeholder="PTJ-XXXX-XXXX"
                  className="w-full px-3.5 py-3 rounded-lg bg-[#0F0D0C] border border-[#D4A243]/50 font-mono-tab tracking-widest text-center text-base text-[#F0C96F] placeholder:text-[#6E6556]"
                />
              </div>
              {codeFeedback && (
                <p
                  className={`text-xs font-medium text-center ${
                    codeFeedback.ok ? 'text-[#7DD196]' : 'text-[#FF8A80]'
                  }`}
                >
                  {codeFeedback.msg}
                </p>
              )}
              <button
                type="submit"
                disabled={checkingCode}
                className="w-full py-3 bg-gradient-to-b from-[#9E222D] to-[#6B121B] hover:from-[#B52A36] hover:to-[#7D1721] disabled:opacity-60 text-[#F5EFE2] font-semibold rounded-lg border border-[#F0C96F]/70"
              >
                {checkingCode ? 'Memeriksa Kode...' : 'Aktifkan Akses Penuh'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
