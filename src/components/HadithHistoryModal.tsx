import { useState } from 'react';
import { BookOpen, CheckCircle2, Trash2, X } from 'lucide-react';
import { storage } from '../lib/storage';
import type { HadithRecording } from '../types/game';

interface HadithHistoryModalProps {
  onClose: () => void;
}

export function HadithHistoryModal({ onClose }: HadithHistoryModalProps) {
  const [items, setItems] = useState<HadithRecording[]>(() => storage.getHadithRecordings());

  const handleDelete = (id: string) => {
    setItems(storage.deleteHadithRecording(id));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 safe-pad-y safe-pad-x">
      <div className="w-full max-w-lg max-h-[90dvh] flex flex-col rounded-2xl bg-[#14100E] border border-[#D4A243]/60 overflow-hidden">
        <div className="batik-band px-4 py-2.5 border-b border-[#D4A243]/30 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#F0C96F]" />
            <h2 className="font-display text-sm sm:text-base font-bold text-[#F0C96F]">
              Riwayat Hadis Dibaca
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#C9BFA9] hover:text-[#F5EFE2] rounded"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-3.5 overflow-y-auto custom-scroll flex-1 flex flex-col gap-2.5">
          {items.length === 0 ? (
            <div className="py-8 text-center text-[#C9BFA9]">
              <BookOpen className="w-8 h-8 mx-auto mb-2 text-[#8C6A2B]" />
              <p className="text-sm font-medium text-[#E7DDC7]">Belum ada hadis yang dibaca</p>
              <p className="text-xs mt-1">
                Setiap hadis yang dilafalkan saat membuka gerbang pos akan tercatat di perangkat ini.
              </p>
            </div>
          ) : (
            items.map((rec) => {
              const dateLabel = new Date(rec.createdAt).toLocaleDateString('id-ID', {
                day: 'numeric',
                month: 'short',
              });
              return (
                <div
                  key={rec.id}
                  className="rounded-xl bg-[#1D1613] border border-white/10 p-3 flex flex-col gap-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#F0C96F] truncate">
                        {rec.hadithTitle}
                      </div>
                      <div className="text-[10px] text-[#B7AB93]">
                        {rec.hadithSource} · Pos {rec.postNumber} · {dateLabel}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDelete(rec.id)}
                      className="p-1 text-[#9E927B] hover:text-[#FF8A80] shrink-0"
                      aria-label="Hapus Riwayat"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-xs text-[#E7DDC7] leading-relaxed italic">
                    &ldquo;{rec.hadithText}&rdquo;
                  </p>
                  <div className="inline-flex items-center gap-1 text-[10px] text-[#7DD196]">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>
                      Selesai dibaca
                      {typeof rec.accuracy === 'number' ? ` · Kecocokan ${rec.accuracy}%` : ''}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
