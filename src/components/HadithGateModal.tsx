import { useEffect, useRef, useState } from 'react';
import { BookOpen, CheckCircle2, LockOpen, Mic, Play, RotateCcw, Square, Volume2 } from 'lucide-react';
import type { HadithItem, HadithRecording } from '../types/game';
import { storage } from '../lib/storage';

interface HadithGateModalProps {
  postNumber: number;
  totalPosts: number;
  stage: number;
  characterName: string;
  hadith: HadithItem;
  onUnlockGate: () => void;
}

const MAX_RECORD_SECONDS = 30;

function pickMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  return candidates.find((m) => MediaRecorder.isTypeSupported?.(m));
}

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function HadithGateModal({
  postNumber,
  totalPosts,
  stage,
  characterName,
  hadith,
  onUnlockGate,
}: HadithGateModalProps) {
  const [recording, setRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [savedRec, setSavedRec] = useState<HadithRecording | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [micError, setMicError] = useState('');
  const [storageNote, setStorageNote] = useState('');
  const [saving, setSaving] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const startTimeRef = useRef<number>(0);

  const stopTracks = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      stopTracks();
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const stopRecording = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setRecording(false);
  };

  const startRecording = async () => {
    setMicError('');
    setStorageNote('');
    if (audioRef.current) {
      audioRef.current.pause();
      setPlaying(false);
    }

    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function' || typeof MediaRecorder === 'undefined') {
      setMicError('Perangkat ini tidak mendukung rekam suara offline. Anda tetap bisa lanjut setelah membaca.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const mimeType = pickMimeType();
      const options: MediaRecorderOptions = { audioBitsPerSecond: 16000 };
      if (mimeType) options.mimeType = mimeType;

      const recorder = new MediaRecorder(stream, options);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        stopTracks();
        const blobType = recorder.mimeType || mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: blobType });
        const durationSec = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
        setSaving(true);

        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = typeof reader.result === 'string' ? reader.result : undefined;
          const rec: HadithRecording = {
            id: `HR-${Date.now().toString(36)}`,
            hadithId: hadith.id,
            hadithTitle: hadith.title,
            hadithText: hadith.text,
            hadithSource: hadith.source,
            characterName,
            postNumber,
            stage,
            durationSec,
            createdAt: new Date().toISOString(),
            audioDataUrl: dataUrl,
          };
          const res = storage.saveHadithRecording(rec);
          setSavedRec(rec);
          setAudioUrl(dataUrl ?? null);
          setSaving(false);
          if (!res.ok) {
            setStorageNote('Memori perangkat penuh: teks bacaan tersimpan tanpa file audio.');
          } else if (res.trimmedOld) {
            setStorageNote('Tersimpan offline (rekaman terlama dibersihkan otomatis).');
          } else {
            setStorageNote('Suara bacaan tersimpan offline di perangkat ini.');
          }
        };
        reader.onerror = () => {
          setSaving(false);
          setMicError('Gagal memproses rekaman audio. Silakan ulangi.');
        };
        reader.readAsDataURL(blob);
      };

      startTimeRef.current = Date.now();
      setElapsedSec(0);
      setRecording(true);
      recorder.start(250);

      timerRef.current = window.setInterval(() => {
        const secs = Math.floor((Date.now() - startTimeRef.current) / 1000);
        setElapsedSec(secs);
        if (secs >= MAX_RECORD_SECONDS) {
          stopRecording();
        }
      }, 250);
    } catch {
      stopTracks();
      setMicError('Izin mikrofon ditolak atau tidak tersedia. Anda tetap dapat lanjut setelah membaca hadis.');
    }
  };

  const togglePlayback = () => {
    if (!audioUrl) return;
    if (playing && audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      setPlaying(false);
      return;
    }
    const audio = new Audio(audioUrl);
    audioRef.current = audio;
    audio.onended = () => setPlaying(false);
    audio.onerror = () => setPlaying(false);
    audio.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
  };

  const isFinalPost = postNumber >= totalPosts;
  const unlockLabel = isFinalPost
    ? 'Ambil Gulungan Pusaka'
    : `Buka Gerbang Pos ${postNumber + 1}`;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/82 p-3 sm:p-4 safe-pad-y safe-pad-x">
      <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto custom-scroll rounded-2xl bg-[#14100E] border border-[#D4A243]/65 shadow-[0_12px_48px_rgba(0,0,0,0.65)]">
        {/* Compact Header */}
        <div className="batik-band px-4 py-3 sm:px-5 sm:py-3.5 border-b border-[#D4A243]/30 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#F0C96F] shrink-0" />
            <h2 className="font-display text-base sm:text-lg font-bold text-[#F0C96F]">
              {isFinalPost ? 'Kunci Gulungan Terakhir' : `Gerbang Pos ${postNumber + 1}`}
            </h2>
          </div>
          <span className="font-mono-tab text-[11px] text-[#C9BFA9]">
            Pos {postNumber}/{totalPosts}
          </span>
        </div>

        <div className="p-4 sm:p-5 flex flex-col gap-3.5">
          <p className="text-xs text-[#C9BFA9] text-center">
            Baca 1 hadis shahih berikut dalam Bahasa Indonesia untuk membuka gerbang.
          </p>

          {/* Hadith Card (Bahasa Indonesia Only) */}
          <div className="rounded-xl bg-[#1E1714] border border-[#D4A243]/40 p-4 text-center">
            <div className="text-xs font-semibold text-[#F0C96F] mb-2">
              {hadith.title}
            </div>
            <p className="text-sm sm:text-[15px] text-[#F5EFE2] leading-relaxed italic">
              &ldquo;{hadith.text}&rdquo;
            </p>
            <div className="mt-2.5 text-[11px] font-medium text-[#8CEBFF]">
              {hadith.source}
            </div>
          </div>

          {/* Offline Voice Recorder */}
          <div className="rounded-xl bg-[#1A1412] border border-white/10 p-3 flex flex-col gap-2.5">
            {!recording && !savedRec && (
              <button
                type="button"
                onClick={startRecording}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#2E5A3C] hover:bg-[#386E4A] text-[#F5EFE2] text-sm font-semibold border border-[#7DD196]/50"
              >
                <Mic className="w-4 h-4 shrink-0" />
                <span>Rekam Bacaan Hadis</span>
              </button>
            )}

            {recording && (
              <button
                type="button"
                onClick={stopRecording}
                className="w-full inline-flex items-center justify-center gap-2.5 py-2.5 rounded-lg bg-[#8F1D26] hover:bg-[#A6232E] text-[#F5EFE2] text-sm font-semibold border border-[#FF8A80]/70"
              >
                <span className="w-2.5 h-2.5 rounded-full bg-[#FF5E57] animate-pulse" />
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>Hentikan · {formatTimer(elapsedSec)}/{formatTimer(MAX_RECORD_SECONDS)}</span>
              </button>
            )}

            {saving && (
              <div className="text-xs text-center text-[#F0C96F]">
                Menyimpan rekaman ke perangkat...
              </div>
            )}

            {savedRec && !recording && !saving && (
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 text-[#7DD196] font-medium">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    Terekam ({formatTimer(savedRec.durationSec)})
                  </span>
                  <button
                    type="button"
                    onClick={startRecording}
                    className="inline-flex items-center gap-1 text-[#C9BFA9] hover:text-[#F0C96F] text-[11px]"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Ulang
                  </button>
                </div>

                {audioUrl && (
                  <button
                    type="button"
                    onClick={togglePlayback}
                    className="w-full inline-flex items-center justify-center gap-2 py-2 rounded-lg bg-[#261E1B] hover:bg-[#312622] text-[#F5EFE2] text-xs font-medium border border-[#D4A243]/35"
                  >
                    {playing ? (
                      <>
                        <Volume2 className="w-3.5 h-3.5 text-[#F0C96F]" />
                        <span>Hentikan Putar</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5 fill-current text-[#F0C96F]" />
                        <span>Putar Ulang Suara</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            )}

            {storageNote && (
              <div className="text-[11px] text-center text-[#7DD196]">{storageNote}</div>
            )}

            {micError && (
              <div className="text-[11px] text-center text-[#FFABA3] leading-snug">
                {micError}
              </div>
            )}
          </div>

          {/* Unlock Actions */}
          <div className="flex flex-col gap-2">
            {savedRec ? (
              <button
                type="button"
                onClick={onUnlockGate}
                className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-lg bg-gradient-to-b from-[#9E222D] to-[#6B121B] hover:from-[#B52A36] hover:to-[#7D1721] text-[#F5EFE2] font-semibold text-sm border border-[#F0C96F]/80"
              >
                <LockOpen className="w-4 h-4 shrink-0" />
                <span>{unlockLabel}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onUnlockGate}
                disabled={recording || saving}
                className="w-full py-2 rounded-lg bg-[#201A17] hover:bg-[#2B231F] disabled:opacity-45 text-[#C9BFA9] hover:text-[#F5EFE2] text-xs font-medium border border-white/10"
              >
                {micError
                  ? 'Sudah Selesai Membaca — Lanjutkan'
                  : 'Saya Sudah Membaca Tanpa Rekam'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
