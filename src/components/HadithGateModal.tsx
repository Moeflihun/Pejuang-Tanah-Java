import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, CheckCircle2, Mic, MicOff, Phone, RotateCcw } from 'lucide-react';
import type { HadithItem } from '../types/game';
import { storage } from '../lib/storage';

interface HadithGateModalProps {
  postNumber: number;
  totalPosts: number;
  stage: number;
  characterName: string;
  hadith: HadithItem;
  strictPercent?: number;
  voiceCallActive?: boolean;
  onBeforeStartMic?: () => Promise<boolean>;
  onUnlockGate: () => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  readonly resultIndex: number;
  readonly results: {
    readonly length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function normalizeWord(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .trim();
}

function isWordMatch(target: string, spoken: string): boolean {
  if (!target || !spoken) return false;
  if (target === spoken) return true;
  if (target.length >= 4 && spoken.length >= 4) {
    if (spoken.includes(target) || target.includes(spoken)) return true;
    const maxDiff = target.length >= 7 ? 2 : 1;
    let i = 0;
    let j = 0;
    let diff = 0;
    if (Math.abs(target.length - spoken.length) <= maxDiff) {
      while (i < target.length && j < spoken.length) {
        if (target[i] === spoken[j]) {
          i++;
          j++;
        } else {
          diff++;
          if (diff > maxDiff) return false;
          if (target.length > spoken.length) i++;
          else if (spoken.length > target.length) j++;
          else {
            i++;
            j++;
          }
        }
      }
      diff += target.length - i + (spoken.length - j);
      return diff <= maxDiff;
    }
  }
  return false;
}

export function HadithGateModal({
  postNumber,
  totalPosts,
  stage,
  characterName,
  hadith,
  strictPercent = 100,
  voiceCallActive = false,
  onBeforeStartMic,
  onUnlockGate,
}: HadithGateModalProps) {
  const words = useMemo(() => hadith.text.split(/\s+/).filter(Boolean), [hadith.text]);
  const normWords = useMemo(() => words.map(normalizeWord), [words]);
  const targetPct = Math.max(50, Math.min(100, Math.round(strictPercent)));

  const [listening, setListening] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [matchedIndices, setMatchedIndices] = useState<Set<number>>(() => new Set());
  const [passed, setPassed] = useState(false);
  const [speechError, setSpeechError] = useState('');

  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const shouldKeepListeningRef = useRef(false);
  const committedTextRef = useRef('');
  const matchedRef = useRef<Set<number>>(new Set());
  const passedRef = useRef(false);
  const savedLogRef = useRef(false);
  const unlockTimerRef = useRef<number | null>(null);
  const restartTimerRef = useRef<number | null>(null);
  const recSessionIdRef = useRef(0);
  const mountedRef = useRef(true);
  const audioRetryRef = useRef(false);

  const speechSupported = useMemo(() => getSpeechCtor() !== null, []);

  const clearRestartTimer = useCallback(() => {
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
  }, []);

  const stopListening = useCallback(() => {
    recSessionIdRef.current += 1;
    shouldKeepListeningRef.current = false;
    clearRestartTimer();
    setPreparing(false);
    if (recRef.current) {
      const oldRec = recRef.current;
      recRef.current = null;
      oldRec.onresult = null;
      oldRec.onerror = null;
      oldRec.onend = null;
      try {
        oldRec.abort();
      } catch {
        try {
          oldRec.stop();
        } catch {
          // ignore
        }
      }
    }
    setListening(false);
  }, [clearRestartTimer]);

  const saveCompletion = useCallback(
    (accuracy: number) => {
      if (savedLogRef.current) return;
      savedLogRef.current = true;
      storage.saveHadithRecording({
        id: `HD-${Date.now().toString(36)}`,
        hadithId: hadith.id,
        hadithTitle: hadith.title,
        hadithText: hadith.text,
        hadithSource: hadith.source,
        characterName,
        postNumber,
        stage,
        accuracy,
        createdAt: new Date().toISOString(),
      });
    },
    [hadith, characterName, postNumber, stage],
  );

  const evaluateTranscript = useCallback(
    (fullText: string) => {
      const spokenTokens = fullText.split(/\s+/).map(normalizeWord).filter(Boolean);
      const next = new Set(matchedRef.current);
      for (const sp of spokenTokens) {
        for (let i = 0; i < normWords.length; i++) {
          if (next.has(i)) continue;
          if (isWordMatch(normWords[i], sp)) {
            next.add(i);
          }
        }
      }
      matchedRef.current = next;
      setMatchedIndices(next);

      const pct = normWords.length > 0 ? Math.round((next.size / normWords.length) * 100) : 0;
      if (pct >= targetPct && !passedRef.current) {
        passedRef.current = true;
        setPassed(true);
        stopListening();
        saveCompletion(pct);
        // Automatically open next post gate once all required words are recited correctly
        unlockTimerRef.current = window.setTimeout(() => {
          onUnlockGate();
        }, 900);
      }
    },
    [normWords, targetPct, stopListening, saveCompletion, onUnlockGate],
  );

  const startListening = useCallback(async () => {
    const Ctor = getSpeechCtor();
    if (!Ctor) {
      setSpeechError('Browser ini belum mendukung pengenalan suara. Gunakan Chrome/Edge agar pelafalan hadis dapat diperiksa.');
      return;
    }

    // Stop any previous recognizer cleanly before claiming the mic
    stopListening();
    const sessionId = recSessionIdRef.current;

    setSpeechError('');
    committedTextRef.current = '';
    matchedRef.current = new Set();
    setMatchedIndices(new Set());
    setTranscript('');
    passedRef.current = false;
    setPassed(false);
    audioRetryRef.current = false;
    setPreparing(true);

    // Ensure WebRTC call releases the hardware mic BEFORE SpeechRecognition starts
    if (onBeforeStartMic) {
      try {
        await onBeforeStartMic();
      } catch {
        // proceed and let SpeechRecognition report if mic is still unavailable
      }
    }

    if (!mountedRef.current || recSessionIdRef.current !== sessionId || passedRef.current) {
      return;
    }

    try {
      const rec = new Ctor();
      rec.lang = 'id-ID';
      rec.continuous = true;
      rec.interimResults = true;
      shouldKeepListeningRef.current = true;

      rec.onresult = (ev) => {
        if (recSessionIdRef.current !== sessionId) return;
        let interim = '';
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          const chunk = ev.results[i][0]?.transcript ?? '';
          if (ev.results[i].isFinal) {
            committedTextRef.current += ` ${chunk}`;
          } else {
            interim += ` ${chunk}`;
          }
        }
        const combined = `${committedTextRef.current} ${interim}`.trim();
        setTranscript(combined);
        evaluateTranscript(combined);
      };

      rec.onerror = (ev) => {
        if (recSessionIdRef.current !== sessionId) return;
        const err = ev.error ?? '';
        if (err === 'not-allowed' || err === 'service-not-allowed') {
          setSpeechError('Izinkan akses mikrofon di browser agar Anda dapat melafalkan hadis dan membuka gerbang.');
          shouldKeepListeningRef.current = false;
          setListening(false);
          setPreparing(false);
        } else if (err === 'audio-capture') {
          if (onBeforeStartMic && !audioRetryRef.current) {
            audioRetryRef.current = true;
            void (async () => {
              await onBeforeStartMic().catch(() => {});
              if (!mountedRef.current || recSessionIdRef.current !== sessionId || !shouldKeepListeningRef.current) {
                return;
              }
              clearRestartTimer();
              restartTimerRef.current = window.setTimeout(() => {
                if (!mountedRef.current || recSessionIdRef.current !== sessionId || !shouldKeepListeningRef.current) {
                  return;
                }
                try {
                  rec.start();
                  setListening(true);
                  setPreparing(false);
                  setSpeechError('');
                } catch {
                  shouldKeepListeningRef.current = false;
                  setListening(false);
                  setPreparing(false);
                  setSpeechError('Mikrofon masih sibuk dipakai telepon/aplikasi lain. Tunggu sebentar lalu tekan Mulai Lafalkan kembali.');
                }
              }, 350);
            })();
          } else {
            shouldKeepListeningRef.current = false;
            setListening(false);
            setPreparing(false);
            setSpeechError('Mikrofon sedang digunakan proses lain. Tekan Mulai Lafalkan kembali dalam 1 detik.');
          }
        } else if (err === 'network') {
          setSpeechError('Pengenalan suara membutuhkan koneksi browser. Pastikan mikrofon & layanan suara aktif lalu tekan Ulangi.');
          shouldKeepListeningRef.current = false;
          setListening(false);
          setPreparing(false);
        } else if (err !== 'no-speech' && err !== 'aborted') {
          setSpeechError('Pelafalan belum terdengar jelas. Silakan lafalkan kembali dengan jelas.');
        }
      };

      rec.onend = () => {
        if (recSessionIdRef.current !== sessionId) return;
        if (shouldKeepListeningRef.current && !passedRef.current && mountedRef.current) {
          // Delay restart slightly so mobile OS audio stack doesn't throw InvalidStateError
          clearRestartTimer();
          restartTimerRef.current = window.setTimeout(() => {
            if (!mountedRef.current || recSessionIdRef.current !== sessionId || !shouldKeepListeningRef.current || passedRef.current) {
              return;
            }
            try {
              rec.start();
              setListening(true);
            } catch {
              setListening(false);
            }
          }, 220);
        } else {
          setListening(false);
          setPreparing(false);
        }
      };

      recRef.current = rec;
      rec.start();
      setPreparing(false);
      setListening(true);
    } catch {
      setPreparing(false);
      setSpeechError('Mikrofon belum aktif. Tekan tombol Mulai Lafalkan untuk memulai.');
      setListening(false);
    }
  }, [clearRestartTimer, evaluateTranscript, onBeforeStartMic, stopListening]);

  // Clean up recognition & auto-unlock timer
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      recSessionIdRef.current += 1;
      if (unlockTimerRef.current) window.clearTimeout(unlockTimerRef.current);
      clearRestartTimer();
      shouldKeepListeningRef.current = false;
      if (recRef.current) {
        const oldRec = recRef.current;
        recRef.current = null;
        oldRec.onresult = null;
        oldRec.onerror = null;
        oldRec.onend = null;
        try {
          oldRec.abort();
        } catch {
          // ignore
        }
      }
    };
  }, [clearRestartTimer]);

  const accuracyPct =
    normWords.length > 0 ? Math.min(100, Math.round((matchedIndices.size / normWords.length) * 100)) : 0;
  const remainingWords = Math.max(0, normWords.length - matchedIndices.size);
  const isFinalPost = postNumber >= totalPosts;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/82 p-2.5 sm:p-4 safe-pad-y safe-pad-x">
      <div className="w-full max-w-lg max-h-[94dvh] flex flex-col overflow-hidden rounded-2xl bg-[#14100E] border border-[#D4A243]/65 shadow-[0_12px_48px_rgba(0,0,0,0.65)]">
        {/* Compact Header */}
        <div className="batik-band px-4 py-2.5 border-b border-[#D4A243]/30 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#F0C96F] shrink-0" />
            <h2 className="font-display text-sm sm:text-base font-bold text-[#F0C96F]">
              {isFinalPost ? 'Lafalkan Hadis · Gulungan' : `Lafalkan Hadis · Pos ${postNumber + 1}`}
            </h2>
          </div>
          <span className="font-mono-tab text-[11px] text-[#C9BFA9]">
            {postNumber}/{totalPosts}
          </span>
        </div>

        {/* Scroll-safe Body */}
        <div className="p-3.5 sm:p-4 overflow-y-auto custom-scroll flex flex-col gap-2.5">
          {/* Hadith Card (Bahasa Indonesia Only — Live Word Highlighting) */}
          <div className="rounded-xl bg-[#1E1714] border border-[#D4A243]/40 p-3 sm:p-4 text-center">
            <div className="text-[11px] font-semibold text-[#F0C96F] mb-1.5">
              {hadith.title}
            </div>
            <p className="text-[13px] sm:text-[15px] leading-relaxed font-medium">
              {words.map((word, idx) => {
                const matched = matchedIndices.has(idx) || passed;
                return (
                  <span
                    key={idx}
                    className={`transition-colors duration-200 ${
                      matched ? 'text-[#7DD196]' : 'text-[#F5EFE2]'
                    }`}
                  >
                    {word}{' '}
                  </span>
                );
              })}
            </p>
            <div className="mt-2 text-[10px] font-medium text-[#8CEBFF]">
              {hadith.source}
            </div>
          </div>

          {/* Progress bar */}
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className={passed ? 'text-[#7DD196] font-semibold' : 'text-[#C9BFA9]'}>
                {passed
                  ? 'Semua benar! Membuka gerbang...'
                  : listening
                    ? `Sisa ${remainingWords} kata lagi`
                    : `Lafalkan semua kata (${targetPct}%) untuk membuka gerbang`}
              </span>
              <span className={`font-mono-tab font-semibold ${passed ? 'text-[#7DD196]' : 'text-[#F0C96F]'}`}>
                {passed ? '100%' : `${accuracyPct}%`}
              </span>
            </div>
            <div className="h-2 rounded-full bg-black/65 overflow-hidden border border-white/10">
              <div
                className="h-full transition-all duration-200"
                style={{
                  width: `${passed ? 100 : accuracyPct}%`,
                  background: passed
                    ? 'linear-gradient(90deg, #2E5A3C, #7DD196)'
                    : 'linear-gradient(90deg, #A97B23, #F0C96F)',
                }}
              />
            </div>
          </div>

          {/* Live Transcript */}
          {transcript && !passed && (
            <div className="rounded-lg bg-black/40 border border-white/10 px-2.5 py-1.5 text-[11px] text-[#C9BFA9] line-clamp-2">
              {transcript}
            </div>
          )}

          {speechError && (
            <div className="text-[11px] text-center text-[#FFABA3] leading-snug">
              {speechError}
            </div>
          )}

          {voiceCallActive && !passed && (
            <div className="flex items-center gap-2 rounded-lg bg-[#162733] border border-[#38BDF8]/40 px-2.5 py-1.5 text-[10px] text-[#BAE6FD] leading-snug">
              <Phone className="w-3.5 h-3.5 text-[#7DD3FC] shrink-0" />
              <span>
                Telepon tetap tersambung. Mikrofon &amp; suara panggilan dijeda sementara agar hafalan terbaca jelas, lalu aktif lagi otomatis.
              </span>
            </div>
          )}

          {/* Voice control button ONLY — NO manual skip button */}
          <div className="pt-0.5">
            {passed ? (
              <div className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#1E3B2B] text-[#7DD196] font-semibold text-sm border border-[#7DD196]/60">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Gerbang Dibuka Otomatis...</span>
              </div>
            ) : (
              <button
                type="button"
                onClick={listening ? stopListening : () => void startListening()}
                disabled={!speechSupported || preparing}
                className={`w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-sm font-semibold border transition-colors disabled:opacity-50 ${
                  listening
                    ? 'bg-[#8F1D26] hover:bg-[#A6232E] text-[#F5EFE2] border-[#FF8A80]/70'
                    : 'bg-[#2E5A3C] hover:bg-[#3A724C] text-[#F5EFE2] border-[#7DD196]/60'
                }`}
              >
                {preparing ? (
                  <>
                    <Mic className="w-4 h-4 shrink-0 animate-pulse" />
                    <span>Menyiapkan Mikrofon...</span>
                  </>
                ) : listening ? (
                  <>
                    <MicOff className="w-4 h-4 shrink-0" />
                    <span>Hentikan Sementara</span>
                  </>
                ) : matchedIndices.size > 0 ? (
                  <>
                    <RotateCcw className="w-4 h-4 shrink-0" />
                    <span>Ulangi Lafalkan</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-4 h-4 shrink-0" />
                    <span>Mulai Lafalkan Hadis</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
