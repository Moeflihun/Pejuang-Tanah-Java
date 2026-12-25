import { useEffect, useRef, useState } from 'react';
import {
  MessageSquare,
  Mic,
  MicOff,
  Phone,
  PhoneCall,
  PhoneIncoming,
  PhoneOff,
  Send,
  Volume2,
  X,
} from 'lucide-react';
import { formatCallDuration, type CoopMessage, type VoiceCallState } from '../lib/coopComms';

const QUICK_PHRASES = [
  'Ayo serang!',
  'Tunggu sebentar',
  'Maju ke pos!',
  'Butuh bantuan!',
];

export interface CoopCommsController {
  messages: CoopMessage[];
  unreadCount: number;
  sending: boolean;
  sendMessage: (text: string) => Promise<boolean>;
  clearUnread: () => void;
  voiceState: VoiceCallState;
  voiceError: string;
  micMuted: boolean;
  micYielded?: boolean;
  callDurationSec: number;
  remoteSpeaking: boolean;
  startCall: () => Promise<void>;
  acceptCall: () => Promise<void>;
  endCall: () => Promise<void>;
  toggleMicMute: () => void;
}

interface SharedProps {
  comms: CoopCommsController;
  myPlayerId: string;
  partnerName?: string;
}

/**
 * Embedded voice + chat box shown inside the Co-op Lobby modal before launching the match.
 */
export function CoopLobbyComms({ comms, myPlayerId, partnerName = 'Teman' }: SharedProps) {
  const [draft, setDraft] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [comms.messages.length]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await comms.sendMessage(draft);
    if (ok) setDraft('');
  };

  return (
    <div className="rounded-xl bg-[#14100E] border border-white/10 p-2.5 space-y-2">
      {/* Voice Call Bar */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
        <div className="flex items-center gap-2 min-w-0">
          {comms.voiceState === 'connected' ? (
            <Volume2
              className={`w-4 h-4 shrink-0 ${
                comms.remoteSpeaking ? 'text-[#58D68D] animate-pulse' : 'text-[#7DD3FC]'
              }`}
            />
          ) : comms.voiceState === 'ringing' ? (
            <PhoneIncoming className="w-4 h-4 text-[#F0C96F] animate-bounce shrink-0" />
          ) : (
            <Phone className="w-4 h-4 text-[#7DD3FC] shrink-0" />
          )}
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-[#F5EFE2] truncate">
              {comms.voiceState === 'connected'
                ? `Suara Aktif · ${formatCallDuration(comms.callDurationSec)}`
                : comms.voiceState === 'calling'
                  ? `Memanggil ${partnerName}...`
                  : comms.voiceState === 'ringing'
                    ? `${partnerName} menelepon!`
                    : 'Telepon Suara (Voice)'}
            </div>
            {comms.voiceError && (
              <div className="text-[10px] text-[#FF8A80] truncate">{comms.voiceError}</div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {comms.voiceState === 'idle' || comms.voiceState === 'error' ? (
            <button
              type="button"
              onClick={() => void comms.startCall()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#2E7D4F] hover:bg-[#37945E] text-white text-[11px] font-semibold border border-[#7DD196]/60"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              <span>Telepon</span>
            </button>
          ) : comms.voiceState === 'ringing' ? (
            <>
              <button
                type="button"
                onClick={() => void comms.acceptCall()}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#2E7D4F] hover:bg-[#37945E] text-white text-[11px] font-semibold"
              >
                <Phone className="w-3 h-3" />
                <span>Terima</span>
              </button>
              <button
                type="button"
                onClick={() => void comms.endCall()}
                className="p-1.5 rounded-lg bg-[#8F1D26] hover:bg-[#A92632] text-white"
                aria-label="Tolak panggilan"
              >
                <PhoneOff className="w-3.5 h-3.5" />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={comms.toggleMicMute}
                className={`p-1.5 rounded-lg border text-white ${
                  comms.micMuted
                    ? 'bg-[#6B2127] border-[#FF8A80]/60'
                    : 'bg-[#1F2D36] border-[#38BDF8]/50'
                }`}
                aria-label={comms.micMuted ? 'Nyalakan mikrofon' : 'Bisukan mikrofon'}
              >
                {comms.micMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => void comms.endCall()}
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[#8F1D26] hover:bg-[#A92632] text-white text-[11px] font-semibold"
              >
                <PhoneOff className="w-3.5 h-3.5" />
                <span>Tutup</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Chat Messages */}
      <div className="h-[112px] overflow-y-auto space-y-1.5 pr-1 text-[11px]">
        {comms.messages.length === 0 ? (
          <div className="h-full flex items-center justify-center text-[#8E8371] text-[10px]">
            Belum ada pesan. Sapa temanmu di sini!
          </div>
        ) : (
          comms.messages.map((m) => {
            const mine = m.senderId === myPlayerId;
            return (
              <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                <span className="text-[9px] text-[#9E927B] mb-0.5 px-1">
                  {mine ? 'Anda' : m.senderName}
                </span>
                <div
                  className={`max-w-[85%] px-2.5 py-1 rounded-lg break-words ${
                    mine
                      ? 'bg-[#1D4B66] text-[#F0F9FF] border border-[#38BDF8]/35'
                      : 'bg-[#241E1B] text-[#F5EFE2] border border-white/10'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      {/* Input */}
      <form onSubmit={handleSubmit} className="flex items-center gap-1.5">
        <input
          type="text"
          value={draft}
          maxLength={200}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Tulis pesan chat..."
          className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#0F0D0C] border border-white/15 text-[11px] text-[#F5EFE2] placeholder-[#7C7262]"
        />
        <button
          type="submit"
          disabled={comms.sending || !draft.trim()}
          className="inline-flex items-center justify-center p-1.5 rounded-lg bg-[#781720] hover:bg-[#9E222D] disabled:opacity-40 text-[#F5EFE2] border border-[#D4A243]/50 shrink-0"
          aria-label="Kirim pesan"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
}

interface OverlayProps extends SharedProps {
  chatOpen: boolean;
  onToggleChat: (open: boolean) => void;
}

/**
 * Compact floating Voice + Chat overlay during active 3D co-op combat.
 * Positioned safely below top-left HP/P2 bars so combat buttons & camera stay wide open.
 */
export function CoopInGameComms({
  comms,
  myPlayerId,
  partnerName = 'Rekan',
  chatOpen,
  onToggleChat,
}: OverlayProps) {
  const [draft, setDraft] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (chatOpen) {
      comms.clearUnread();
      endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [chatOpen, comms.messages.length, comms]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await comms.sendMessage(draft);
    if (ok) setDraft('');
  };

  return (
    <div className="pointer-events-none absolute left-2 sm:left-3 top-[102px] sm:top-[116px] z-30 flex flex-col items-start gap-1.5 safe-pad-x">
      {/* Compact Voice & Chat Trigger Bar */}
      <div className="pointer-events-auto flex items-center gap-1 bg-[#0F0D0C]/78 border border-[#38BDF8]/45 rounded-lg p-1">
        {comms.voiceState === 'idle' || comms.voiceState === 'error' ? (
          <button
            type="button"
            onClick={() => void comms.startCall()}
            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#2E7D4F] hover:bg-[#37945E] text-white text-[10px] font-semibold"
            aria-label="Mulai telepon suara"
          >
            <PhoneCall className="w-3 h-3" />
            <span>Telepon</span>
          </button>
        ) : comms.voiceState === 'ringing' ? (
          <>
            <button
              type="button"
              onClick={() => void comms.acceptCall()}
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#2E7D4F] hover:bg-[#37945E] text-white text-[10px] font-semibold animate-pulse"
            >
              <PhoneIncoming className="w-3 h-3" />
              <span>Terima</span>
            </button>
            <button
              type="button"
              onClick={() => void comms.endCall()}
              className="p-1 rounded bg-[#8F1D26] text-white"
              aria-label="Tolak panggilan"
            >
              <PhoneOff className="w-3 h-3" />
            </button>
          </>
        ) : (
          <>
            <span
              className={`inline-flex items-center gap-1 px-1.5 text-[10px] font-mono-tab font-semibold ${
                comms.voiceState === 'connected'
                  ? comms.remoteSpeaking
                    ? 'text-[#58D68D]'
                    : 'text-[#7DD3FC]'
                  : 'text-[#F0C96F]'
              }`}
            >
              <Volume2 className="w-3 h-3" />
              {comms.voiceState === 'connected'
                ? formatCallDuration(comms.callDurationSec)
                : '...'}
            </span>
            <button
              type="button"
              onClick={comms.toggleMicMute}
              className={`p-1 rounded text-white ${comms.micMuted ? 'bg-[#8F1D26]' : 'bg-[#1D4B66]'}`}
              aria-label={comms.micMuted ? 'Nyalakan mikrofon' : 'Bisukan mikrofon'}
            >
              {comms.micMuted ? <MicOff className="w-3 h-3" /> : <Mic className="w-3 h-3" />}
            </button>
            <button
              type="button"
              onClick={() => void comms.endCall()}
              className="p-1 rounded bg-[#8F1D26] text-white"
              aria-label="Tutup telepon"
            >
              <PhoneOff className="w-3 h-3" />
            </button>
          </>
        )}

        <button
          type="button"
          onClick={() => onToggleChat(!chatOpen)}
          className="relative inline-flex items-center gap-1 px-2 py-1 rounded bg-[#1A1614] hover:bg-[#2A221E] text-[#F0C96F] text-[10px] font-semibold border border-[#D4A243]/35"
          aria-label="Buka chat"
        >
          <MessageSquare className="w-3 h-3" />
          <span>Chat</span>
          {comms.unreadCount > 0 && (
            <span className="ml-0.5 px-1 rounded-full bg-[#E5484D] text-white text-[9px] leading-tight font-mono-tab">
              {comms.unreadCount}
            </span>
          )}
        </button>
      </div>

      {/* Voice Error Notice */}
      {comms.voiceError && (
        <div className="pointer-events-auto max-w-[230px] px-2 py-1 rounded bg-[#4A1418]/90 border border-[#FF8A80]/55 text-[10px] text-[#FFCAC4]">
          {comms.voiceError}
        </div>
      )}

      {/* Expandable Compact In-Game Chat Panel */}
      {chatOpen && (
        <div className="pointer-events-auto w-[235px] sm:w-[270px] rounded-xl bg-[#0F0D0C]/90 border border-[#38BDF8]/45 p-2 shadow-2xl space-y-1.5">
          <div className="flex items-center justify-between text-[11px] pb-1 border-b border-white/10">
            <span className="font-semibold text-[#7DD3FC] truncate">
              Chat · {partnerName}
            </span>
            <button
              type="button"
              onClick={() => onToggleChat(false)}
              className="p-0.5 text-[#C9BFA9] hover:text-white"
              aria-label="Tutup chat"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="h-[115px] overflow-y-auto space-y-1 pr-1 text-[11px]">
            {comms.messages.length === 0 ? (
              <div className="h-full flex items-center justify-center text-[#8E8371] text-[10px]">
                Kirim pesan ke rekan online...
              </div>
            ) : (
              comms.messages.map((m) => {
                const mine = m.senderId === myPlayerId;
                return (
                  <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                    <div
                      className={`max-w-[88%] px-2 py-1 rounded-lg break-words ${
                        mine
                          ? 'bg-[#1D4B66] text-[#F0F9FF]'
                          : 'bg-[#241E1B] text-[#F5EFE2]'
                      }`}
                    >
                      {!mine && (
                        <span className="text-[9px] text-[#7DD3FC] font-semibold mr-1">
                          {m.senderName}:
                        </span>
                      )}
                      <span>{m.text}</span>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={endRef} />
          </div>

          {/* Quick callout chips */}
          <div className="flex flex-wrap gap-1">
            {QUICK_PHRASES.map((phrase) => (
              <button
                key={phrase}
                type="button"
                disabled={comms.sending}
                onClick={() => void comms.sendMessage(phrase)}
                className="px-1.5 py-0.5 rounded bg-[#1A1614] hover:bg-[#2A221E] border border-white/10 text-[9px] text-[#E7DDC7]"
              >
                {phrase}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="flex items-center gap-1">
            <input
              type="text"
              value={draft}
              maxLength={200}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => e.stopPropagation()}
              onKeyUp={(e) => e.stopPropagation()}
              placeholder="Ketik pesan..."
              className="flex-1 min-w-0 px-2 py-1 rounded bg-[#1A1614] border border-white/15 text-[11px] text-[#F5EFE2] placeholder-[#7C7262]"
            />
            <button
              type="submit"
              disabled={comms.sending || !draft.trim()}
              className="p-1.5 rounded bg-[#781720] hover:bg-[#9E222D] disabled:opacity-40 text-white shrink-0"
              aria-label="Kirim pesan"
            >
              <Send className="w-3 h-3" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
