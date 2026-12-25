import { useCallback, useEffect, useRef, useState } from 'react';
import {
  collection,
  doc,
  limitToLast,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../firebase';
import { COOP_SYNC_PREFIX, normalizeRoomCode, type CoopRole } from './coop';

export interface CoopMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: CoopRole;
  text: string;
  createdAtMs: number;
}

export type VoiceCallState = 'idle' | 'calling' | 'ringing' | 'connected' | 'error';

export interface CoopCommsIdentity {
  roomCode: string;
  role: CoopRole;
  playerId: string;
  playerName: string;
  partnerName?: string;
}

interface VoiceSignalDoc {
  fromRole: CoopRole;
  fromId: string;
  kind: 'offer' | 'answer' | 'ice' | 'ended';
  payload: string;
  callId: string;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
}

export function formatCallDuration(sec: number): string {
  const m = Math.floor(Math.max(0, sec) / 60);
  const s = Math.floor(Math.max(0, sec) % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function useCoopComms(identity: CoopCommsIdentity | null, isChatOpen: boolean) {
  const [messages, setMessages] = useState<CoopMessage[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [sending, setSending] = useState(false);

  const [voiceState, setVoiceState] = useState<VoiceCallState>('idle');
  const [voiceError, setVoiceError] = useState('');
  const [micMuted, setMicMuted] = useState(false);
  const [micYielded, setMicYielded] = useState(false);
  const [callDurationSec, setCallDurationSec] = useState(0);
  const [remoteSpeaking, setRemoteSpeaking] = useState(false);

  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const audioSenderRef = useRef<RTCRtpSender | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const activeCallIdRef = useRef<string>('');
  const ignoredCallIdRef = useRef<string>('');
  const voiceStateRef = useRef<VoiceCallState>('idle');
  const micMutedRef = useRef(false);
  const micSuspendedRef = useRef(false);
  const mutedBeforeYieldRef = useRef(false);
  const resumeInFlightRef = useRef<Promise<void> | null>(null);
  const incomingOfferRef = useRef<{ callId: string; sdp: RTCSessionDescriptionInit } | null>(null);
  const localIceListRef = useRef<RTCIceCandidateInit[]>([]);
  const appliedIceCountRef = useRef<number>(0);
  const appliedIceCallIdRef = useRef<string>('');
  const iceFlushTimerRef = useRef<number | null>(null);
  const isChatOpenRef = useRef(isChatOpen);
  const seenMsgIdsRef = useRef<Set<string>>(new Set());
  const firstChatSnapRef = useRef(true);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const meterTimerRef = useRef<number | null>(null);
  const mountTimeRef = useRef<number>(Date.now());

  micMutedRef.current = micMuted;

  voiceStateRef.current = voiceState;
  isChatOpenRef.current = isChatOpen;

  const roomCode = identity ? normalizeRoomCode(identity.roomCode) : '';
  const role = identity?.role ?? 'host';
  const playerId = identity?.playerId ?? '';
  const playerName = identity?.playerName ?? 'Pejuang';

  const stopMeter = useCallback(() => {
    if (meterTimerRef.current !== null) {
      window.clearInterval(meterTimerRef.current);
      meterTimerRef.current = null;
    }
    setRemoteSpeaking(false);
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
  }, []);

  const cleanupPeer = useCallback(() => {
    if (iceFlushTimerRef.current !== null) {
      window.clearTimeout(iceFlushTimerRef.current);
      iceFlushTimerRef.current = null;
    }
    stopMeter();
    if (pcRef.current) {
      try {
        pcRef.current.ontrack = null;
        pcRef.current.onicecandidate = null;
        pcRef.current.onconnectionstatechange = null;
        pcRef.current.close();
      } catch {
        // ignore
      }
      pcRef.current = null;
    }
    audioSenderRef.current = null;
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    if (remoteAudioRef.current) {
      remoteAudioRef.current.muted = false;
      remoteAudioRef.current.srcObject = null;
    }
    localIceListRef.current = [];
    appliedIceCountRef.current = 0;
    appliedIceCallIdRef.current = '';
    incomingOfferRef.current = null;
    mutedBeforeYieldRef.current = false;
    setMicMuted(false);
    setMicYielded(false);
    setCallDurationSec(0);
  }, [stopMeter]);

  // Call duration timer while connected
  useEffect(() => {
    if (voiceState !== 'connected') return;
    const t = window.setInterval(() => {
      setCallDurationSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(t);
  }, [voiceState]);

  // Clear unread count when chat opens
  useEffect(() => {
    if (isChatOpen) setUnreadCount(0);
  }, [isChatOpen]);

  // Real-time chat listener
  useEffect(() => {
    if (!roomCode || roomCode.length !== 6) {
      setMessages([]);
      setUnreadCount(0);
      seenMsgIdsRef.current.clear();
      firstChatSnapRef.current = true;
      return;
    }
    seenMsgIdsRef.current.clear();
    firstChatSnapRef.current = true;

    const q = query(
      collection(db, 'coopRooms', roomCode, 'messages'),
      orderBy('createdAt', 'asc'),
      limitToLast(80),
    );
    const unsub: Unsubscribe = onSnapshot(
      q,
      (snap) => {
        const next: CoopMessage[] = [];
        let newFromPartner = 0;
        snap.docs.forEach((d) => {
          const data = d.data() as {
            senderId?: string;
            senderName?: string;
            senderRole?: CoopRole;
            text?: string;
            createdAt?: { toMillis?: () => number };
          };
          const rawText = String(data.text ?? '');
          if (rawText.startsWith(COOP_SYNC_PREFIX)) return;
          const ms = typeof data.createdAt?.toMillis === 'function' ? data.createdAt.toMillis() : Date.now();
          next.push({
            id: d.id,
            senderId: String(data.senderId ?? ''),
            senderName: String(data.senderName ?? 'Pejuang'),
            senderRole: data.senderRole === 'guest' ? 'guest' : 'host',
            text: rawText,
            createdAtMs: ms,
          });
          if (!seenMsgIdsRef.current.has(d.id)) {
            seenMsgIdsRef.current.add(d.id);
            if (!firstChatSnapRef.current && data.senderId !== playerId) {
              newFromPartner += 1;
            }
          }
        });
        firstChatSnapRef.current = false;
        setMessages(next);
        if (newFromPartner > 0 && !isChatOpenRef.current) {
          setUnreadCount((c) => Math.min(99, c + newFromPartner));
        }
      },
      () => {
        // ignore transient network errors
      },
    );
    return () => unsub();
  }, [roomCode, playerId]);

  const flushLocalIce = useCallback(
    async (targetCode: string, targetRole: CoopRole, callId: string) => {
      if (!targetCode || !callId) return;
      const docId = targetRole === 'host' ? 'hostIce' : 'guestIce';
      const trimmed = localIceListRef.current.slice(0, 28);
      let payload = JSON.stringify(trimmed);
      if (payload.length > 23500) {
        payload = JSON.stringify(trimmed.slice(0, 12));
      }
      await setDoc(doc(db, 'coopRooms', targetCode, 'voice', docId), {
        fromRole: targetRole,
        fromId: playerId,
        kind: 'ice',
        payload,
        callId,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    },
    [playerId],
  );

  const attachRemoteMeter = useCallback(
    (stream: MediaStream) => {
      stopMeter();
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        src.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);
        audioCtxRef.current = ctx;
        meterTimerRef.current = window.setInterval(() => {
          analyser.getByteFrequencyData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i++) sum += data[i];
          const avg = sum / Math.max(1, data.length);
          setRemoteSpeaking(avg > 14);
        }, 160);
      } catch {
        // optional speaking indicator
      }
    },
    [stopMeter],
  );

  const createPeer = useCallback(
    async (targetCode: string, callId: string): Promise<RTCPeerConnection> => {
      let stream: MediaStream | null = null;
      if (!micSuspendedRef.current) {
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            },
            video: false,
          });
        } catch {
          throw new Error('Izin mikrofon ditolak atau mikrofon tidak tersedia.');
        }
      }

      // If Hadith opened while waiting for getUserMedia permission, release immediately
      if (stream && micSuspendedRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        stream = null;
        setMicYielded(true);
      }

      localStreamRef.current = stream;
      localIceListRef.current = [];
      appliedIceCountRef.current = 0;
      appliedIceCallIdRef.current = callId;

      const pc = new RTCPeerConnection(RTC_CONFIG);
      pcRef.current = pc;

      if (stream) {
        stream.getTracks().forEach((track) => {
          const sender = pc.addTrack(track, stream!);
          if (track.kind === 'audio') {
            audioSenderRef.current = sender;
          }
        });
      } else {
        // Reserve bidirectional audio slot without locking hardware mic during Hadith
        const transceiver = pc.addTransceiver('audio', { direction: 'sendrecv' });
        audioSenderRef.current = transceiver.sender;
      }

      pc.ontrack = (ev) => {
        const remoteStream = ev.streams[0];
        if (remoteStream && remoteAudioRef.current) {
          remoteAudioRef.current.srcObject = remoteStream;
          remoteAudioRef.current.muted = micSuspendedRef.current;
          if (!micSuspendedRef.current) {
            void remoteAudioRef.current.play().catch(() => {});
          }
          attachRemoteMeter(remoteStream);
        }
      };

      pc.onicecandidate = (ev) => {
        if (!ev.candidate) return;
        localIceListRef.current.push(ev.candidate.toJSON());
        if (iceFlushTimerRef.current !== null) {
          window.clearTimeout(iceFlushTimerRef.current);
        }
        iceFlushTimerRef.current = window.setTimeout(() => {
          void flushLocalIce(targetCode, role, callId);
        }, 220);
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected') {
          setVoiceError('');
          setVoiceState('connected');
        } else if (pc.connectionState === 'failed') {
          cleanupPeer();
          setVoiceError('Koneksi suara terputus. Silakan panggil ulang.');
          setVoiceState('error');
        } else if (pc.connectionState === 'disconnected') {
          setRemoteSpeaking(false);
        }
      };

      return pc;
    },
    [attachRemoteMeter, cleanupPeer, flushLocalIce, role],
  );

  // Real-time WebRTC signaling listeners (offer, answer, partnerIce)
  useEffect(() => {
    if (!roomCode || roomCode.length !== 6) {
      cleanupPeer();
      setVoiceState('idle');
      setVoiceError('');
      activeCallIdRef.current = '';
      return;
    }

    mountTimeRef.current = Date.now();
    const partnerIceDocId = role === 'host' ? 'guestIce' : 'hostIce';

    const unsubOffer = onSnapshot(
      doc(db, 'coopRooms', roomCode, 'voice', 'offer'),
      (snap) => {
        if (!snap.exists()) return;
        const d = snap.data() as VoiceSignalDoc & { updatedAt?: { toMillis?: () => number } };
        const updatedMs = typeof d.updatedAt?.toMillis === 'function' ? d.updatedAt.toMillis() : Date.now();

        if (d.kind === 'ended') {
          if (activeCallIdRef.current && d.callId === activeCallIdRef.current) {
            ignoredCallIdRef.current = d.callId;
            activeCallIdRef.current = '';
            cleanupPeer();
            setVoiceState('idle');
            setVoiceError('');
          }
          return;
        }

        // Ignore stale offers from before we joined this room
        if (d.kind === 'offer' && d.fromRole !== role && updatedMs >= mountTimeRef.current - 5000) {
          if (d.callId === ignoredCallIdRef.current || d.callId === activeCallIdRef.current) return;
          if (voiceStateRef.current === 'idle' || voiceStateRef.current === 'error') {
            try {
              const sdp = JSON.parse(d.payload) as RTCSessionDescriptionInit;
              incomingOfferRef.current = { callId: d.callId, sdp };
              activeCallIdRef.current = d.callId;
              setVoiceError('');
              setVoiceState('ringing');
            } catch {
              // ignore malformed signal
            }
          }
        }
      },
      () => {},
    );

    const unsubAnswer = onSnapshot(
      doc(db, 'coopRooms', roomCode, 'voice', 'answer'),
      async (snap) => {
        if (!snap.exists()) return;
        const d = snap.data() as VoiceSignalDoc;
        if (d.kind !== 'answer' || d.fromRole === role) return;
        if (!activeCallIdRef.current || d.callId !== activeCallIdRef.current) return;
        const pc = pcRef.current;
        if (!pc || pc.remoteDescription) return;
        try {
          const sdp = JSON.parse(d.payload) as RTCSessionDescriptionInit;
          await pc.setRemoteDescription(new RTCSessionDescription(sdp));
        } catch {
          // ignore transient race
        }
      },
      () => {},
    );

    const unsubPartnerIce = onSnapshot(
      doc(db, 'coopRooms', roomCode, 'voice', partnerIceDocId),
      async (snap) => {
        if (!snap.exists()) return;
        const d = snap.data() as VoiceSignalDoc;
        if (d.kind !== 'ice' || d.fromRole === role) return;
        if (!activeCallIdRef.current || d.callId !== activeCallIdRef.current) return;
        const pc = pcRef.current;
        if (!pc || !pc.remoteDescription) return;
        if (appliedIceCallIdRef.current !== d.callId) {
          appliedIceCallIdRef.current = d.callId;
          appliedIceCountRef.current = 0;
        }
        try {
          const items = JSON.parse(d.payload) as RTCIceCandidateInit[];
          if (!Array.isArray(items)) return;
          for (let i = appliedIceCountRef.current; i < items.length; i++) {
            await pc.addIceCandidate(new RTCIceCandidate(items[i])).catch(() => {});
          }
          appliedIceCountRef.current = items.length;
        } catch {
          // ignore invalid JSON
        }
      },
      () => {},
    );

    return () => {
      unsubOffer();
      unsubAnswer();
      unsubPartnerIce();
      cleanupPeer();
    };
  }, [roomCode, role, cleanupPeer]);

  const sendMessage = useCallback(
    async (rawText: string): Promise<boolean> => {
      const text = rawText.trim().slice(0, 200);
      if (!text || !roomCode || roomCode.length !== 6) return false;
      setSending(true);
      try {
        await setDoc(doc(db, 'coopRooms', roomCode, 'messages', makeId('MSG')), {
          senderId: playerId.slice(0, 64),
          senderName: playerName.slice(0, 32) || 'Pejuang',
          senderRole: role,
          text,
          createdAt: serverTimestamp(),
        });
        return true;
      } catch {
        return false;
      } finally {
        setSending(false);
      }
    },
    [roomCode, playerId, playerName, role],
  );

  const startCall = useCallback(async () => {
    if (!roomCode || roomCode.length !== 6) return;
    if (typeof RTCPeerConnection === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setVoiceError('Browser ini belum mendukung panggilan suara.');
      setVoiceState('error');
      return;
    }
    setVoiceError('');
    const callId = makeId('CALL');
    activeCallIdRef.current = callId;
    ignoredCallIdRef.current = '';
    setVoiceState('calling');

    try {
      const pc = await createPeer(roomCode, callId);
      const offer = await pc.createOffer({ offerToReceiveAudio: true });
      await pc.setLocalDescription(offer);

      // Reset own ICE doc for fresh call
      await flushLocalIce(roomCode, role, callId);

      await setDoc(doc(db, 'coopRooms', roomCode, 'voice', 'offer'), {
        fromRole: role,
        fromId: playerId,
        kind: 'offer',
        payload: JSON.stringify(offer),
        callId,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      cleanupPeer();
      activeCallIdRef.current = '';
      setVoiceError(err instanceof Error ? err.message : 'Gagal memulai panggilan suara.');
      setVoiceState('error');
    }
  }, [roomCode, role, playerId, createPeer, flushLocalIce, cleanupPeer]);

  const acceptCall = useCallback(async () => {
    const incoming = incomingOfferRef.current;
    if (!incoming || !roomCode) return;
    setVoiceError('');
    setVoiceState('calling');

    try {
      const pc = await createPeer(roomCode, incoming.callId);
      await pc.setRemoteDescription(new RTCSessionDescription(incoming.sdp));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      await flushLocalIce(roomCode, role, incoming.callId);

      await setDoc(doc(db, 'coopRooms', roomCode, 'voice', 'answer'), {
        fromRole: role,
        fromId: playerId,
        kind: 'answer',
        payload: JSON.stringify(answer),
        callId: incoming.callId,
        updatedAt: serverTimestamp(),
      });
      setVoiceState('connected');
    } catch (err) {
      cleanupPeer();
      setVoiceError(err instanceof Error ? err.message : 'Gagal menerima panggilan suara.');
      setVoiceState('error');
    }
  }, [roomCode, role, playerId, createPeer, flushLocalIce, cleanupPeer]);

  const endCall = useCallback(async () => {
    const callId = activeCallIdRef.current || makeId('END');
    ignoredCallIdRef.current = callId;
    activeCallIdRef.current = '';
    cleanupPeer();
    setVoiceState('idle');
    setVoiceError('');
    if (roomCode && roomCode.length === 6) {
      await setDoc(doc(db, 'coopRooms', roomCode, 'voice', 'offer'), {
        fromRole: role,
        fromId: playerId,
        kind: 'ended',
        payload: '{}',
        callId,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }
  }, [roomCode, role, playerId, cleanupPeer]);

  const setRemoteAudioMutedForHadith = useCallback((muted: boolean) => {
    const audioEl = remoteAudioRef.current;
    if (!audioEl) return;
    audioEl.muted = muted;
    if (!muted && audioEl.srcObject) {
      void audioEl.play().catch(() => {});
    }
  }, []);

  /**
   * Fully stops and detaches the WebRTC local microphone track (without ending the call)
   * so SpeechRecognition can exclusively claim the hardware microphone on mobile & desktop.
   */
  const suspendMicForHadith = useCallback(async (): Promise<boolean> => {
    const hadActiveStream = Boolean(localStreamRef.current || audioSenderRef.current?.track);
    micSuspendedRef.current = true;
    setRemoteAudioMutedForHadith(true);

    if (!hadActiveStream && !pcRef.current) {
      setMicYielded(false);
      return false;
    }

    if (hadActiveStream) {
      mutedBeforeYieldRef.current = micMutedRef.current;
    }
    setMicYielded(Boolean(pcRef.current));

    if (audioSenderRef.current) {
      try {
        await audioSenderRef.current.replaceTrack(null);
      } catch {
        // ignore transient sender state error
      }
    }

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {
          // ignore
        }
      });
      localStreamRef.current = null;
    }

    if (hadActiveStream) {
      // Allow Android/iOS/desktop audio stack to physically release the mic handle
      await new Promise((resolve) => window.setTimeout(resolve, 320));
    }
    return hadActiveStream;
  }, [setRemoteAudioMutedForHadith]);

  /**
   * Re-acquires the microphone and seamlessly reattaches it to the active WebRTC call
   * after Hadith recitation ends or the modal closes.
   */
  const resumeMicAfterHadith = useCallback(async (): Promise<void> => {
    micSuspendedRef.current = false;
    setRemoteAudioMutedForHadith(false);

    const pc = pcRef.current;
    if (!pc || pc.connectionState === 'closed' || pc.connectionState === 'failed') {
      setMicYielded(false);
      return;
    }
    if (localStreamRef.current) {
      setMicYielded(false);
      return;
    }
    if (resumeInFlightRef.current) {
      await resumeInFlightRef.current;
      return;
    }

    const isPeerClosed = () => pcRef.current !== pc || pc.signalingState === 'closed' || pc.connectionState === 'closed';

    const run = (async () => {
      // Give SpeechRecognition a brief moment to release the hardware mic first
      await new Promise((resolve) => window.setTimeout(resolve, 260));
      if (micSuspendedRef.current || isPeerClosed()) {
        return;
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        setMicYielded(false);
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
          video: false,
        });

        // Guard against race if Hadith reopened or call ended while awaiting permission
        if (micSuspendedRef.current || isPeerClosed()) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        const track = stream.getAudioTracks()[0];
        if (!track) {
          stream.getTracks().forEach((t) => t.stop());
          setMicYielded(false);
          return;
        }

        track.enabled = !mutedBeforeYieldRef.current;
        if (audioSenderRef.current) {
          await audioSenderRef.current.replaceTrack(track);
        } else {
          const sender = pc.addTrack(track, stream);
          audioSenderRef.current = sender;
        }
        localStreamRef.current = stream;
        setMicMuted(mutedBeforeYieldRef.current);
        setMicYielded(false);
        setVoiceError('');
      } catch {
        setMicYielded(false);
        setVoiceError('Mikrofon panggilan belum aktif kembali. Tekan ikon mic untuk mencoba lagi.');
      }
    })();

    resumeInFlightRef.current = run;
    try {
      await run;
    } finally {
      if (resumeInFlightRef.current === run) {
        resumeInFlightRef.current = null;
      }
    }
  }, [setRemoteAudioMutedForHadith]);

  const toggleMicMute = useCallback(() => {
    if (micSuspendedRef.current) {
      const nextMuted = !mutedBeforeYieldRef.current;
      mutedBeforeYieldRef.current = nextMuted;
      setMicMuted(nextMuted);
      return;
    }
    const stream = localStreamRef.current;
    if (!stream) {
      // Attempt recovery if mic was dropped after a Hadith conflict
      if (pcRef.current) {
        mutedBeforeYieldRef.current = false;
        void resumeMicAfterHadith();
      }
      return;
    }
    const nextMuted = !micMutedRef.current;
    stream.getAudioTracks().forEach((t) => {
      t.enabled = !nextMuted;
    });
    setMicMuted(nextMuted);
  }, [resumeMicAfterHadith]);

  const clearUnread = useCallback(() => setUnreadCount(0), []);

  return {
    messages,
    unreadCount,
    sending,
    sendMessage,
    clearUnread,
    voiceState,
    voiceError,
    micMuted,
    micYielded,
    callDurationSec,
    remoteSpeaking,
    startCall,
    acceptCall,
    endCall,
    toggleMicMute,
    suspendMicForHadith,
    resumeMicAfterHadith,
    setRemoteAudioMutedForHadith,
    remoteAudioRef,
  };
}
