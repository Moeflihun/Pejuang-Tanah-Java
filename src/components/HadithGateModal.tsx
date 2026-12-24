import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, CheckCircle2, LockOpen, Mic, MicOff, RotateCcw } from 'lucide-react';
import type { HadithItem } from '../types/game';
import { storage } from '../lib/storage';

interface HadithGateModalProps {
  postNumber: number;
  totalPosts: number;
  stage: number;
  characterName: string;
  hadith: HadithItem;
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
    // Allow 1-character typo / pronunciation variance for longer words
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

const PASS_THRESHOLD = 70;

export function HadithGateModal({
  postNumber,
  totalPosts,
  stage,
  characterName,
  hadith,
  onUnlockGate,
}: HadithGateModalProps) {
  const words = useMemo(() => hadith.text.split(/\s+/).filter(Boolean), [hadith.text]);
  const normWords = useMemo(() => words.map(normalizeWord), [words]);

  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [matchedIndices, setMatchedIndices] = useState<Set<number>>(() => new Set());
  const [passed, setPassed] = useState(false);
  const [speechError, setSpeechError] = useState('');
  const [readCountdown, setReadCountdown] = useState(3);
  const [savedLog, setSavedLog] = useState(false);

  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const shouldKeepListeningRef = useRef(false);
  const committedTextRef = useRef('');
  const matchedRef = useRef<Set<number>>(new Set());
  const passedRef = useRef(false);

  const speechSupported = useMemo(() => getSpeechCtor() !== null, []);

  // Short gentle countdown so manual fallback button is ready after reading
  useEffect(() => {
    if (readCountdown <= 0) return;
    const t = window.setTimeout(() => setReadCountdown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [readCountdown]);

  const stopListening = useCallback(() => {
    shouldKeepListeningRef.current = false;
    if (recRef.current) {
      try {
        recRef.current.stop();
      } catch {
        // ignore
      }
      recRef.current = null;
    }
    setListening(false);
  }, []);

  useEffect(() => {
    return () => {
      shouldKeepListeningRef.current = false;
      if (recRef.current) {
        try {
          recRef.current.abort();
        } catch {
          // ignore
        }
        recRef.current = null;
      }
    };
  }, []);

  const saveCompletion = useCallback(
    (accuracy: number) => {
      if (savedLog) return;
      setSavedLog(true);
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
    [savedLog, hadith, characterName, postNumber, stage],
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
      if (pct >= PASS_THRESHOLD && !passedRef.current) {
        passedRef.current = true;
        setPassed(true);
        stopListening();
        saveCompletion(pct);
      }
    },
    [normWords, stopListening, saveCompletion],
  );

  const startListening = () => {
    const Ctor = getSpeechCtor();
    if (!Ctor) {
      setSpeechError('Browser ini belum mendukung cek pelafalan otomatis. Bacalah dengan benar lalu tekan tombol lanjut.');
      return;
    }

    setSpeechError('');
    committedTextRef.current = '';
    matchedRef.current = new Set();
    setMatchedIndices(new Set());
    setTranscript('');
    passedRef.current = false;
    setPassed(false);

    try {
      const rec = new Ctor();
      rec.lang = 'id-ID';
      rec.continuous = true;
      rec.interimResults = true;
      shouldKeepListeningRef.current = true;

      rec.onresult = (ev) => {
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
        const err = ev.error ?? '';
        if (err === 'not-allowed' || err === 'service-not-allowed') {
          setSpeechError('Izin mikrofon ditolak. Bacalah dengan benar lalu tekan tombol lanjut di bawah.');
          shouldKeepListeningRef.current = false;
          setListening(false);
        } else if (err === 'network') {
          setSpeechError('Sedang offline (cek suara butuh layanan browser). Silakan baca hadis dengan benar lalu tekan lanjut.');
          shouldKeepListeningRef.current = false;
          setListening(false);
        } else if (err !== 'no-speech' && err !== 'aborted') {
          setSpeechError('Pelafalan belum terdengar jelas. Silakan ulangi atau baca langsung lalu tekan lanjut.');
        }
      };

      rec.onend = () => {
        if (shouldKeepListeningRef.current && !passedRef.current) {
          try {
            rec.start();
          } catch {
            setListening(false);
          }
        } else {
          setListening(false);
        }
      };

      recRef.current = rec;
      rec.start();
      setListening(true);
    } catch {
      setSpeechError('Mikrofon tidak dapat diaktifkan. Bacalah hadis dengan benar lalu tekan tombol lanjut.');
      setListening(false);
    }
  };

  const accuracyPct =
    normWords.length > 0 ? Math.min(100, Math.round((matchedIndices.size / normWords.length) * 100)) : 0;

  const isFinalPost = postNumber >= totalPosts;
  const unlockLabel = isFinalPost
    ? 'Ambil Gulungan Pusaka'
    : `Buka Gerbang Pos ${postNumber + 1}`;

  const handleManualUnlock = () => {
    stopListening();
    saveCompletion(Math.max(accuracyPct, 100));
    onUnlockGate();
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/82 p-2.5 sm:p-4 safe-pad-y safe-pad-x">
      <div className="w-full max-w-lg max-h-[94dvh] flex flex-col overflow-hidden rounded-2xl bg-[#14100E] border border-[#D4A243]/65 shadow-[0_12px_48px_rgba(0,0,0,0.65)]">
        {/* Compact Header */}
        <div className="batik-band px-4 py-2.5 border-b border-[#D4A243]/30 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#F0C96F] shrink-0" />
            <h2 className="font-display text-sm sm:text-base font-bold text-[#F0C96F]">
              {isFinalPost ? 'Baca Hadis · Gulungan Terakhir' : `Baca Hadis · Gerbang Pos ${postNumber + 1}`}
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

          {/* Accuracy bar */}
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-[#C9BFA9]">
                {passed
                  ? 'Bacaan Benar!'
                  : listening
                    ? 'Mendengarkan bacaan Anda...'
                    : 'Lafalkan hadis di atas dengan benar'}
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

          {/* Live Transcript snippet when speaking */}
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

          {/* Action Controls */}
          <div className="flex flex-col gap-2 pt-0.5">
            {passed ? (
              <button
                type="button"
                onClick={onUnlockGate}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-gradient-to-b from-[#2E7D4F] to-[#1D5434] hover:from-[#37945E] hover:to-[#246941] text-[#F5EFE2] font-semibold text-sm border border-[#7DD196]/80"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{unlockLabel}</span>
              </button>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {speechSupported && (
                  <button
                    type="button"
                    onClick={listening ? stopListening : startListening}
                    className={`inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs sm:text-sm font-semibold border transition-colors ${
                      listening
                        ? 'bg-[#8F1D26] hover:bg-[#A6232E] text-[#F5EFE2] border-[#FF8A80]/70'
                        : 'bg-[#2E5A3C] hover:bg-[#3A724C] text-[#F5EFE2] border-[#7DD196]/60'
                    }`}
                  >
                    {listening ? (
                      <>
                        <MicOff className="w-4 h-4 shrink-0" />
                        <span>Hentikan Cek</span>
                      </>
                    ) : matchedIndices.size > 0 ? (
                      <>
                        <RotateCcw className="w-4 h-4 shrink-0" />
                        <span>Ulangi Lafalkan</span>
                      </>
                    ) : (
                      <>
                        <Mic className="w-4 h-4 shrink-0" />
                        <span>Mulai Lafalkan</span>
                      </>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  disabled={readCountdown > 0}
                  onClick={handleManualUnlock}
                  className={`inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg text-xs sm:text-sm font-semibold border transition-colors ${
                    !speechSupported ? 'sm:col-span-2' : ''
                  } ${
                    readCountdown > 0
                      ? 'bg-[#201A17] text-[#8E826E] border-white/10 cursor-not-allowed'
                      : 'bg-[#261E1B] hover:bg-[#332722] text-[#F0C96F] border-[#D4A243]/55'
                  }`}
                >
                  <LockOpen className="w-4 h-4 shrink-0" />
                  <span>
                    {readCountdown > 0
                      ? `Baca Dulu (${readCountdown}d)`
                      : 'Sudah Membaca Benar'}
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
