import { useEffect, useRef, useState } from 'react';
import { BookOpen, Mic, Play, Square, Trash2, X } from 'lucide-react';
import { storage } from '../lib/storage';
import type { HadithRecording } from '../types/game';

interface HadithHistoryModalProps {
  onClose: () => void;
}

function fmtDur(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function HadithHistoryModal({ onClose }: HadithHistoryModalProps) {
  const [items, setItems] = useState<HadithRecording[]>(() => storage.getHadithRecordings());
  const [playingId, setPlayingId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const togglePlay = (rec: HadithRecording) => {
    if (!rec.audioDataUrl) return;
    if (playingId === rec.id && audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
      setPlayingId(null);
      return;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    const audio = new Audio(rec.audioDataUrl);
    audioRef.current = audio;
    audio.onended = () => setPlayingId(null);
    audio.onerror = () => setPlayingId(null);
    audio.play().then(() => setPlayingId(rec.id)).catch(() => setPlayingId(null));
  };

  const handleDelete = (id: string) => {
    if (playingId === id && audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
      setPlayingId(null);
    }
    setItems(storage.deleteHadithRecording(id));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4 safe-pad-y safe-pad-x">
      <div className="w-full max-w-lg max-h-[88dvh] flex flex-col rounded-2xl bg-[#14100E] border border-[#D4A243]/60 overflow-hidden">
        <div className="batik-band px-4 py-3 border-b border-[#D4A243]/30 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <Mic className="w-4 h-4 text-[#F0C96F]" />
            <h2 className="font-display text-base sm:text-lg font-bold text-[#F0C96F]">
              Rekaman Hadis Offline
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

        <div className="p-4 overflow-y-auto custom-scroll flex-1 flex flex-col gap-3">
          {items.length === 0 ? (
            <div className="py-10 text-center text-[#C9BFA9]">
              <BookOpen className="w-8 h-8 mx-auto mb-2 text-[#8C6A2B]" />
              <p className="text-sm font-medium text-[#E7DDC7]">Belum ada rekaman bacaan</p>
              <p className="text-xs mt-1">
                Rekaman suara saat membuka gerbang pos akan tersimpan otomatis di perangkat ini.
              </p>
            </div>
          ) : (
            items.map((rec) => {
              const isPlaying = playingId === rec.id;
              const dateLabel = new Date(rec.createdAt).toLocaleDateString('id-ID', {
                day: 'numeric',
                month: 'short',
              });
              return (
                <div
                  key={rec.id}
                  className="rounded-xl bg-[#1D1613] border border-white/10 p-3 flex flex-col gap-2"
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
                      aria-label="Hapus Rekaman"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-xs text-[#E7DDC7] leading-relaxed italic">
                    &ldquo;{rec.hadithText}&rdquo;
                  </p>
                  {rec.audioDataUrl ? (
                    <button
                      type="button"
                      onClick={() => togglePlay(rec)}
                      className="self-start inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2E5A3C]/85 hover:bg-[#3A724C] text-[#F5EFE2] text-[11px] font-medium border border-[#7DD196]/40"
                    >
                      {isPlaying ? (
                        <>
                          <Square className="w-3 h-3 fill-current" />
                          <span>Hentikan</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3 h-3 fill-current" />
                          <span>Putar ({fmtDur(rec.durationSec)})</span>
                        </>
                      )}
                    </button>
                  ) : (
                    <span className="text-[10px] text-[#9E927B]">
                      Audio dibersihkan (teks tetap tersimpan)
                    </span>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
