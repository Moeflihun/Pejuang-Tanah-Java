import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Lock,
  Play,
  Share2,
  Swords,
  Users,
  Wifi,
  X,
} from 'lucide-react';
import { CHARACTERS, getCharacterById, isCharacterUnlocked } from '../data/characters';
import { getHeroWeapons, getWeaponForTier } from '../data/weapons';
import {
  createCoopRoom,
  getLocalCoopPlayerId,
  getLocalCoopPlayerName,
  isMissionUnlockedLocally,
  joinCoopRoom,
  leaveCoopRoom,
  normalizeRoomCode,
  pushCoopSyncPacket,
  startCoopMatch,
  subscribeCoopRoom,
  subscribeCoopSyncPackets,
  syncGuestUnlockStatus,
  updateCoopRoomMission,
  type ActiveCoopSession,
  type CoopRole,
  type CoopRoom,
} from '../lib/coop';
import { storage } from '../lib/storage';
import type { GameProgress } from '../types/game';
import type { CoopCommsIdentity } from '../lib/coopComms';
import { CharacterPreview3D } from './CharacterPreview3D';
import { CoopLobbyComms, type CoopCommsController } from './CoopCommsPanel';
import { ElementCrest } from './Icons';

interface CoopModalProps {
  progress: GameProgress;
  defaultCharId: string;
  defaultStage: number;
  initialTab?: 'create' | 'join';
  initialJoinCode?: string;
  comms?: CoopCommsController;
  onLobbyIdentityChange?: (id: CoopCommsIdentity | null) => void;
  onEquipWeaponTier: (charId: string, tier: number) => void;
  onOpenRosterPicker: (ctx: {
    charId: string;
    stage: number;
    tab: 'create' | 'join';
    joinCode: string;
  }) => void;
  onClose: () => void;
  onStartCoopMatch: (session: ActiveCoopSession, room: CoopRoom) => void;
}

export function CoopModal({
  progress,
  defaultCharId,
  defaultStage,
  initialTab = 'create',
  initialJoinCode = '',
  comms,
  onLobbyIdentityChange,
  onEquipWeaponTier,
  onOpenRosterPicker,
  onClose,
  onStartCoopMatch,
}: CoopModalProps) {
  const [playerId] = useState(() => getLocalCoopPlayerId());
  const [playerName, setPlayerName] = useState(() => getLocalCoopPlayerName() || 'Pejuang');
  const [tab, setTab] = useState<'create' | 'join'>(initialTab);

  const safeDefaultChar = isCharacterUnlocked(defaultCharId, progress)
    ? defaultCharId
    : CHARACTERS[0].id;
  const [createCharId, setCreateCharId] = useState(safeDefaultChar);
  const [createStage, setCreateStage] = useState(
    isMissionUnlockedLocally(safeDefaultChar, defaultStage, progress) ? defaultStage : 1,
  );
  const [joinCode, setJoinCode] = useState(() => normalizeRoomCode(initialJoinCode));
  const [joinCharId, setJoinCharId] = useState(safeDefaultChar);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const [room, setRoom] = useState<CoopRoom | null>(null);
  const [role, setRole] = useState<CoopRole | null>(null);
  const [partnerLobbyWeaponTier, setPartnerLobbyWeaponTier] = useState<number | null>(null);
  const lobbyWeaponAnnouncedRef = useRef<string>('');

  // Live room subscription while inside waiting lobby
  useEffect(() => {
    if (!room?.code) return;
    const unsub = subscribeCoopRoom(room.code, (live) => {
      if (!live) {
        setError('Ruangan ditutup oleh Host.');
        setRoom(null);
        setRole(null);
        setPartnerLobbyWeaponTier(null);
        return;
      }
      if (live.status === 'ended') {
        setError('Sesi ruangan berakhir.');
        setRoom(null);
        setRole(null);
        setPartnerLobbyWeaponTier(null);
        return;
      }
      setRoom(live);
    });
    return () => unsub();
  }, [room?.code]);

  // Listen for partner weapon changes inside the waiting lobby
  useEffect(() => {
    if (!room?.code || room.status !== 'waiting') return;
    const unsub = subscribeCoopSyncPackets(room.code, playerId, (packet) => {
      if (packet.kind === 'weapon') {
        setPartnerLobbyWeaponTier(packet.tier);
      }
    });
    return () => unsub();
  }, [room?.code, room?.status, playerId]);

  // Broadcast local weapon tier in waiting lobby once both players are present
  useEffect(() => {
    if (!room || !role || room.status !== 'waiting' || !room.guestId) {
      lobbyWeaponAnnouncedRef.current = '';
      return;
    }
    const myCharId = role === 'host' ? room.hostCharId : room.guestCharId;
    const myTier = storage.getEquippedWeaponTier(myCharId, progress);
    const key = `${room.code}:${role}:${room.guestId}:${myCharId}:${myTier}`;
    if (lobbyWeaponAnnouncedRef.current === key) return;
    lobbyWeaponAnnouncedRef.current = key;
    const myName = role === 'host' ? room.hostName : room.guestName;
    void pushCoopSyncPacket(room.code, role, playerId, myName, { kind: 'weapon', tier: myTier });
  }, [room, role, playerId, progress]);

  // Guest automatically re-verifies local mission unlock whenever Host changes mission
  useEffect(() => {
    if (!room || role !== 'guest' || room.status !== 'waiting') return;
    const localOk = isMissionUnlockedLocally(room.characterId, room.stage, progress);
    if (room.guestUnlocked !== localOk) {
      void syncGuestUnlockStatus(room.code, localOk);
    }
  }, [room, role, progress]);

  // Share active waiting-room identity with App.tsx so WebRTC voice call stays alive into the match
  useEffect(() => {
    if (!onLobbyIdentityChange) return;
    if (room && role) {
      onLobbyIdentityChange({
        roomCode: room.code,
        role,
        playerId,
        playerName: role === 'host' ? room.hostName : room.guestName,
        partnerName: role === 'host' ? room.guestName || 'Teman' : room.hostName,
      });
    } else {
      onLobbyIdentityChange(null);
    }
  }, [room, role, playerId, onLobbyIdentityChange]);

  // Launch BOTH devices simultaneously when Host starts and BOTH have mission unlocked
  useEffect(() => {
    if (!room || !role || room.status !== 'playing') return;
    const localOk = isMissionUnlockedLocally(room.characterId, room.stage, progress);
    if (!localOk) {
      setError('Misi masih terkunci di akun Anda. Tidak dapat masuk ke pertandingan online.');
      return;
    }
    if (!room.guestId || !room.hostUnlocked || !room.guestUnlocked) return;

    const session: ActiveCoopSession = {
      roomCode: room.code,
      role,
      playerId,
      playerName: role === 'host' ? room.hostName : room.guestName,
      partnerName: role === 'host' ? room.guestName : room.hostName,
      partnerCharId: role === 'host' ? room.guestCharId : room.hostCharId,
    };
    onStartCoopMatch(session, room);
  }, [room, role, playerId, progress, onStartCoopMatch]);

  const handleCreate = async () => {
    setError('');
    setBusy(true);
    try {
      const res = await createCoopRoom({
        playerId,
        playerName,
        characterId: createCharId,
        stage: createStage,
        progress,
      });
      if (!res.ok) {
        setError(res.message);
        return;
      }
      setPartnerLobbyWeaponTier(null);
      setRoom(res.room);
      setRole('host');
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async () => {
    setError('');
    setBusy(true);
    try {
      const res = await joinCoopRoom({
        roomCode: joinCode,
        playerId,
        playerName,
        guestCharId: joinCharId,
        progress,
      });
      if (!res.ok) {
        setError(res.message);
        return;
      }
      setPartnerLobbyWeaponTier(null);
      setRoom(res.room);
      setRole(res.room.hostId === playerId ? 'host' : 'guest');
    } finally {
      setBusy(false);
    }
  };

  const handleHostChangeMission = async (nextCharId: string, nextStage: number) => {
    if (!room || role !== 'host') return;
    const unlocked = isMissionUnlockedLocally(nextCharId, nextStage, progress);
    if (!unlocked) {
      setError('Pilih misi yang sudah terbuka di akun Anda.');
      return;
    }
    setError('');
    await updateCoopRoomMission(room.code, nextCharId, nextStage, true);
  };

  const handleStartMatch = async () => {
    if (!room || role !== 'host') return;
    setError('');
    setBusy(true);
    try {
      const res = await startCoopMatch(room);
      if (!res.ok && res.message) setError(res.message);
    } finally {
      setBusy(false);
    }
  };

  const handleLeaveLobby = async () => {
    if (room && role) {
      await leaveCoopRoom(room, role);
    }
    setRoom(null);
    setRole(null);
    setPartnerLobbyWeaponTier(null);
    setError('');
  };

  const handleClose = async () => {
    if (room && role) {
      await leaveCoopRoom(room, role);
    }
    onClose();
  };

  const copyCode = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const shareWa = (r: CoopRoom) => {
    const ch = getCharacterById(r.characterId);
    const txt = `Ayo main bareng *Pejuang Tanah Java* Online (Co-op 2 Pemain)!\n\nKode Ruangan: *${r.code}*\nMisi: ${ch.name} – Misi ${r.stage}\n\nSyarat: keduanya harus sudah membuka misi ini.`;
    return `https://wa.me/?text=${encodeURIComponent(txt)}`;
  };

  const activeChar = getCharacterById(room ? room.characterId : createCharId);
  const unlockedChars = CHARACTERS.filter((c) => isCharacterUnlocked(c.id, progress));
  const guestLocalUnlocked = room
    ? isMissionUnlockedLocally(room.characterId, room.stage, progress)
    : false;
  const bothReady =
    Boolean(room?.guestId) && Boolean(room?.hostUnlocked) && Boolean(room?.guestUnlocked);

  const renderHeroWeaponPreview = (charId: string, currentTab: 'create' | 'join', stageForPicker: number) => {
    const hero = getCharacterById(charId);
    const weapons = getHeroWeapons(hero.id);
    const maxTier = storage.getUnlockedWeaponTier(hero.id, progress);
    const equippedTier = storage.getEquippedWeaponTier(hero.id, progress);
    const activeWeapon = weapons[equippedTier] ?? weapons[0];
    const doneStages = (progress.completedStages[hero.id] ?? []).length;

    return (
      <div className="rounded-xl bg-[#1A1411] border border-[#D4A243]/45 p-2.5 flex flex-col sm:flex-row gap-2.5">
        {/* Live 3D Character + Evolved Weapon Preview */}
        <div className="relative w-full sm:w-28 h-32 sm:h-36 rounded-lg overflow-hidden bg-gradient-to-b from-[#251A16] via-[#171210] to-[#0F0D0C] border border-white/10 shrink-0">
          <CharacterPreview3D character={hero} weaponTier={equippedTier} />
          <div className="pointer-events-none absolute top-1.5 left-1.5 flex items-center gap-1">
            <ElementCrest element={hero.element} color={hero.accentHex} size={14} />
            <span className="text-[9px] font-semibold text-[#F5EFE2]">{hero.elementLabel}</span>
          </div>
          <div className="pointer-events-none absolute bottom-1 right-1.5 text-[9px] font-mono-tab text-[#F0C96F]">
            {doneStages}/5
          </div>
        </div>

        {/* Hero Identity, Owned Weapon Selector, and Jump to Pilih Pejuang */}
        <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="font-display text-sm font-bold text-[#F5EFE2] truncate">
                {hero.name}
              </div>
              <div className="text-[10px] text-[#C9BFA9] truncate">
                {hero.title} · {hero.region}
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                onOpenRosterPicker({
                  charId: hero.id,
                  stage: stageForPicker,
                  tab: currentTab,
                  joinCode,
                })
              }
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#2A201A] hover:bg-[#3A2C23] border border-[#F0C96F]/55 text-[10px] font-semibold text-[#F0C96F] shrink-0 whitespace-nowrap"
            >
              <span>Pilih Pejuang</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          {/* Active weapon summary + 5-tier owned weapon switcher */}
          <div className="rounded-lg bg-[#120E0C] border border-white/10 p-2 space-y-1.5">
            <div className="flex items-center justify-between gap-1.5 text-[11px]">
              <span className="inline-flex items-center gap-1 font-semibold text-[#F0C96F] truncate">
                <Swords className="w-3 h-3 shrink-0" />
                <span className="truncate">{activeWeapon.name}</span>
              </span>
              <span className="shrink-0 font-mono-tab text-[10px] px-1.5 py-0.5 rounded bg-[#781720] text-[#FFF3D1]">
                x{activeWeapon.damageMult.toFixed(1)}
              </span>
            </div>
            <div className="text-[10px] text-[#B8AC96] line-clamp-1">{activeWeapon.desc}</div>
            <div className="grid grid-cols-5 gap-1">
              {weapons.map((w) => {
                const unlocked = w.tier <= maxTier;
                const active = w.tier === equippedTier;
                return (
                  <button
                    key={w.tier}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => onEquipWeaponTier(hero.id, w.tier)}
                    title={
                      unlocked
                        ? `${w.name} (x${w.damageMult.toFixed(1)})`
                        : `Terkunci — Selesaikan Misi ${w.tier}`
                    }
                    className={`flex items-center justify-center gap-0.5 py-1 rounded border font-mono-tab text-[9px] transition-colors ${
                      active
                        ? 'bg-[#8F1D26] border-[#F0C96F] text-[#FFF3D1] font-bold'
                        : unlocked
                          ? 'bg-[#1E1815] border-white/15 text-[#E5D8BF] hover:border-[#D4A243]/60'
                          : 'bg-[#100D0B] border-white/5 text-[#665D50] opacity-55 cursor-not-allowed'
                    }`}
                  >
                    {!unlocked && <Lock className="w-2.5 h-2.5 shrink-0" />}
                    <span>{w.tier === 0 ? 'Asli' : `U${w.tier}`}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderLobbySlotWeapon = (slotCharId: string, isMe: boolean, remoteTier: number | null) => {
    const ch = getCharacterById(slotCharId);
    const weapons = getHeroWeapons(ch.id);
    const myMaxTier = storage.getUnlockedWeaponTier(ch.id, progress);
    const tierToShow = isMe
      ? storage.getEquippedWeaponTier(ch.id, progress)
      : (remoteTier ?? 0);
    const weapon = getWeaponForTier(ch.id, tierToShow);

    return (
      <div className="mt-1.5 pt-1.5 border-t border-white/10 space-y-1">
        <div className="flex items-center justify-between gap-1 text-[10px]">
          <span className="inline-flex items-center gap-1 text-[#F0C96F] font-medium truncate">
            <Swords className="w-2.5 h-2.5 shrink-0" />
            <span className="truncate">{weapon.name}</span>
          </span>
          {(isMe || remoteTier !== null) && (
            <span className="font-mono-tab text-[9px] text-[#9FE8B5] shrink-0">
              x{weapon.damageMult.toFixed(1)}
            </span>
          )}
        </div>
        {isMe && (
          <div className="grid grid-cols-5 gap-0.5">
            {weapons.map((w) => {
              const unlocked = w.tier <= myMaxTier;
              const active = w.tier === tierToShow;
              return (
                <button
                  key={w.tier}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => onEquipWeaponTier(ch.id, w.tier)}
                  className={`py-0.5 rounded border font-mono-tab text-[8px] transition-colors ${
                    active
                      ? 'bg-[#8F1D26] border-[#F0C96F] text-[#FFF3D1] font-bold'
                      : unlocked
                        ? 'bg-[#120E0C] border-white/15 text-[#D8CCB4]'
                        : 'bg-[#0D0A09] border-white/5 text-[#5D5448] opacity-50 cursor-not-allowed'
                  }`}
                >
                  {w.tier === 0 ? 'Asli' : `U${w.tier}`}
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-2.5 sm:p-4 safe-pad-y safe-pad-x">
      <div className="w-full max-w-lg max-h-[94dvh] flex flex-col rounded-2xl bg-[#14100E] border border-[#D4A243]/60 overflow-hidden shadow-[0_12px_48px_rgba(0,0,0,0.7)]">
        {/* Header */}
        <div className="batik-band flex items-center justify-between px-4 py-2.5 border-b border-[#D4A243]/30 shrink-0">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#F0C96F] shrink-0" />
            <h2 className="font-display text-sm sm:text-base font-bold text-[#F0C96F]">
              Multiplayer Online (Maks. 2 Pemain)
            </h2>
          </div>
          <button
            onClick={handleClose}
            className="p-1 text-[#C9BFA9] hover:text-[#F5EFE2] rounded-lg"
            aria-label="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3.5 sm:p-4 overflow-y-auto custom-scroll space-y-3 text-xs sm:text-sm">
          {!room ? (
            <>
              {/* Name input */}
              <div>
                <label className="block text-[11px] text-[#C9BFA9] mb-1">Nama Pejuang Anda</label>
                <input
                  type="text"
                  maxLength={32}
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder="Contoh: Bima"
                  className="w-full px-3 py-2 rounded-lg bg-[#0F0D0C] border border-white/15 text-[#F5EFE2] placeholder:text-[#6E6556]"
                />
              </div>

              {/* Tabs */}
              <div className="grid grid-cols-2 gap-1 p-1 bg-[#0F0D0C] rounded-lg border border-white/10">
                <button
                  onClick={() => {
                    setTab('create');
                    setError('');
                  }}
                  className={`py-2 rounded-md text-xs font-semibold transition-colors ${
                    tab === 'create'
                      ? 'bg-[#781720] text-[#F5EFE2]'
                      : 'text-[#C9BFA9] hover:text-[#F5EFE2]'
                  }`}
                >
                  Buat Ruangan
                </button>
                <button
                  onClick={() => {
                    setTab('join');
                    setError('');
                  }}
                  className={`py-2 rounded-md text-xs font-semibold transition-colors ${
                    tab === 'join'
                      ? 'bg-[#781720] text-[#F5EFE2]'
                      : 'text-[#C9BFA9] hover:text-[#F5EFE2]'
                  }`}
                >
                  Gabung Teman
                </button>
              </div>

              {tab === 'create' ? (
                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] text-[#C9BFA9] mb-1">
                      Pilih Karakter (yang sudah terbuka)
                    </label>
                    <select
                      value={createCharId}
                      onChange={(e) => {
                        const nextId = e.target.value;
                        setCreateCharId(nextId);
                        setCreateStage(1);
                      }}
                      className="w-full px-3 py-2 rounded-lg bg-[#0F0D0C] border border-white/15 text-[#F5EFE2]"
                    >
                      {CHARACTERS.map((c) => {
                        const ok = isCharacterUnlocked(c.id, progress);
                        return (
                          <option key={c.id} value={c.id} disabled={!ok}>
                            {c.name} ({c.elementLabel}){ok ? '' : ' — Terkunci'}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  {renderHeroWeaponPreview(createCharId, 'create', createStage)}

                  <div>
                    <label className="block text-[11px] text-[#C9BFA9] mb-1">
                      Pilih Misi (Keduanya Wajib Sudah Membuka)
                    </label>
                    <div className="grid grid-cols-5 gap-1.5">
                      {[1, 2, 3, 4, 5].map((st) => {
                        const ok = isMissionUnlockedLocally(createCharId, st, progress);
                        const active = createStage === st;
                        return (
                          <button
                            key={st}
                            type="button"
                            disabled={!ok}
                            onClick={() => setCreateStage(st)}
                            className={`flex items-center justify-center gap-1 py-2 rounded-lg border font-mono-tab text-xs font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                              active && ok
                                ? 'bg-[#781720] border-[#F0C96F] text-[#F5EFE2]'
                                : ok
                                  ? 'bg-[#1A1614] border-white/15 text-[#E7DDC7]'
                                  : 'bg-[#120F0E] border-white/10 text-[#7A7060]'
                            }`}
                          >
                            {!ok && <Lock className="w-2.5 h-2.5" />}
                            <span>M{st}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <p className="text-[11px] text-[#B8AC96] leading-relaxed bg-[#1B1614] border border-[#D4A243]/25 rounded-lg p-2.5">
                    Teman Anda hanya dapat bergabung jika misi{' '}
                    <strong className="text-[#F0C96F]">
                      {getCharacterById(createCharId).name} – Misi {createStage}
                    </strong>{' '}
                    juga sudah terbuka di perangkatnya.
                  </p>

                  <button
                    type="button"
                    disabled={busy || !isMissionUnlockedLocally(createCharId, createStage, progress)}
                    onClick={handleCreate}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-gradient-to-b from-[#9E222D] to-[#6B121B] hover:from-[#B52A36] hover:to-[#7D1721] disabled:opacity-50 text-[#F5EFE2] font-semibold border border-[#D4A243]/80"
                  >
                    <Wifi className="w-4 h-4" />
                    <span>{busy ? 'Membuat Ruangan...' : 'Buat Kode Ruangan'}</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] text-[#C9BFA9] mb-1">
                      Masukkan Kode Ruangan (6 Karakter)
                    </label>
                    <input
                      type="text"
                      maxLength={6}
                      value={joinCode}
                      onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))}
                      placeholder="Contoh: J4V7K2"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#0F0D0C] border border-[#D4A243]/50 font-mono-tab tracking-[0.28em] text-center text-base text-[#F0C96F] placeholder:text-[#6E6556] placeholder:tracking-normal"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-[#C9BFA9] mb-1">
                      Karakter yang Anda Bawa
                    </label>
                    <select
                      value={joinCharId}
                      onChange={(e) => setJoinCharId(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[#0F0D0C] border border-white/15 text-[#F5EFE2]"
                    >
                      {unlockedChars.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.elementLabel})
                        </option>
                      ))}
                    </select>
                  </div>

                  {renderHeroWeaponPreview(joinCharId, 'join', defaultStage)}

                  <p className="text-[11px] text-[#B8AC96] leading-relaxed bg-[#1B1614] border border-[#D4A243]/25 rounded-lg p-2.5">
                    Pastikan karakter & senjata di atas sudah sesuai sebelum bergabung. Sistem juga memeriksa apakah misi ruangan sudah terbuka di akun Anda.
                  </p>

                  <button
                    type="button"
                    disabled={busy || joinCode.length !== 6}
                    onClick={handleJoin}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-gradient-to-b from-[#2E7D4F] to-[#1D5434] hover:from-[#37945E] hover:to-[#246941] disabled:opacity-50 text-[#F5EFE2] font-semibold border border-[#7DD196]/80"
                  >
                    <Users className="w-4 h-4" />
                    <span>{busy ? 'Memeriksa Misi & Bergabung...' : 'Gabung Ruangan'}</span>
                  </button>
                </div>
              )}

              {error && (
                <div className="p-2.5 rounded-lg bg-[#4A1418]/70 border border-[#FF8A80]/55 text-[11px] text-[#FFCAC4] leading-snug">
                  {error}
                </div>
              )}
            </>
          ) : (
            /* WAITING LOBBY (LIVE REAL-TIME SYNC) */
            <div className="space-y-3">
              {/* Room Code Banner */}
              <div className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#1D1614] border border-[#D4A243]/50">
                <div>
                  <div className="text-[10px] text-[#C9BFA9]">Kode Ruangan Online</div>
                  <div className="font-mono-tab text-xl sm:text-2xl font-bold tracking-[0.22em] text-[#F0C96F]">
                    {room.code}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => copyCode(room.code)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-[#F0C96F] border border-white/10"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Disalin' : 'Salin'}</span>
                  </button>
                  <a
                    href={shareWa(room)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#2E7D4A] hover:bg-[#359457] text-xs text-white"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>WA</span>
                  </a>
                </div>
              </div>

              {/* Target Mission Box */}
              <div className="p-2.5 rounded-lg bg-[#1A1513] border border-white/10 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div
                    className="w-7 h-7 rounded-md flex items-center justify-center shrink-0 border border-white/20"
                    style={{ backgroundColor: activeChar.colorHex }}
                  >
                    <ElementCrest element={activeChar.element} color={activeChar.accentHex} size={15} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#F5EFE2] truncate">
                      {activeChar.name} · Misi {room.stage}
                    </div>
                    <div className="text-[10px] text-[#B8AC96] truncate">
                      {activeChar.missions[room.stage - 1]?.title}
                    </div>
                  </div>
                </div>
                {role === 'host' && (
                  <div className="flex items-center gap-1 shrink-0">
                    {[1, 2, 3, 4, 5].map((st) => {
                      const ok = isMissionUnlockedLocally(room.characterId, st, progress);
                      return (
                        <button
                          key={st}
                          type="button"
                          disabled={!ok}
                          onClick={() => handleHostChangeMission(room.characterId, st)}
                          className={`w-6 h-6 rounded text-[10px] font-mono-tab font-semibold border disabled:opacity-30 ${
                            room.stage === st
                              ? 'bg-[#781720] border-[#F0C96F] text-[#F5EFE2]'
                              : 'bg-[#0F0D0C] border-white/15 text-[#C9BFA9]'
                          }`}
                        >
                          {st}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 2 Player Slots */}
              <div className="grid grid-cols-2 gap-2">
                {/* Slot 1: Host */}
                <div className="p-2.5 rounded-xl bg-[#1C1614] border border-[#D4A243]/45">
                  <div className="text-[10px] text-[#F0C96F] font-semibold mb-1">Pemain 1 (Host)</div>
                  <div className="text-xs font-bold text-[#F5EFE2] truncate">{room.hostName}</div>
                  <div className="text-[10px] text-[#C9BFA9] truncate">
                    {getCharacterById(room.hostCharId).name}
                  </div>
                  <div className="mt-1 inline-flex items-center gap-1 text-[10px] font-medium">
                    {room.hostUnlocked ? (
                      <>
                        <CheckCircle2 className="w-3 h-3 text-[#7DD196]" />
                        <span className="text-[#7DD196]">Misi Terbuka</span>
                      </>
                    ) : (
                      <>
                        <Lock className="w-3 h-3 text-[#FF8A80]" />
                        <span className="text-[#FF8A80]">Misi Terkunci</span>
                      </>
                    )}
                  </div>
                  {renderLobbySlotWeapon(room.hostCharId, role === 'host', partnerLobbyWeaponTier)}
                </div>

                {/* Slot 2: Guest */}
                <div
                  className={`p-2.5 rounded-xl border ${
                    room.guestId
                      ? room.guestUnlocked
                        ? 'bg-[#17231C] border-[#7DD196]/50'
                        : 'bg-[#2B1618] border-[#FF8A80]/60'
                      : 'bg-[#120F0E] border-dashed border-white/20'
                  }`}
                >
                  <div className="text-[10px] text-[#C9BFA9] font-semibold mb-1">Pemain 2 (Teman)</div>
                  {room.guestId ? (
                    <>
                      <div className="text-xs font-bold text-[#F5EFE2] truncate">{room.guestName}</div>
                      <div className="text-[10px] text-[#C9BFA9] truncate">
                        {getCharacterById(room.guestCharId).name}
                      </div>
                      <div className="mt-1 inline-flex items-center gap-1 text-[10px] font-medium">
                        {room.guestUnlocked ? (
                          <>
                            <CheckCircle2 className="w-3 h-3 text-[#7DD196]" />
                            <span className="text-[#7DD196]">Misi Terbuka</span>
                          </>
                        ) : (
                          <>
                            <Lock className="w-3 h-3 text-[#FF8A80]" />
                            <span className="text-[#FF8A80]">Misi Terkunci!</span>
                          </>
                        )}
                      </div>
                      {renderLobbySlotWeapon(room.guestCharId, role === 'guest', partnerLobbyWeaponTier)}
                    </>
                  ) : (
                    <div className="py-2 text-[11px] text-[#8E8371]">
                      Menunggu teman bergabung...
                    </div>
                  )}
                </div>
              </div>

              {/* Strict mutual unlock notice */}
              {room.guestId && !room.guestUnlocked && (
                <div className="p-2.5 rounded-lg bg-[#4A1418]/75 border border-[#FF8A80]/60 text-[11px] text-[#FFCAC4]">
                  {role === 'guest' && !guestLocalUnlocked
                    ? `Misi ${activeChar.name} – Misi ${room.stage} masih terkunci di akun Anda. Minta Host memilih misi yang sama-sama terbuka.`
                    : `Teman Anda belum membuka misi ${activeChar.name} – Misi ${room.stage}. Keduanya wajib sama-sama terbuka agar dapat bermain bersama.`}
                </div>
              )}

              {/* Live Voice Call & Chat inside Waiting Lobby */}
              {comms && (
                <CoopLobbyComms
                  comms={comms}
                  myPlayerId={playerId}
                  partnerName={role === 'host' ? room.guestName || 'Teman' : room.hostName}
                />
              )}

              {error && (
                <div className="p-2.5 rounded-lg bg-[#4A1418]/70 border border-[#FF8A80]/55 text-[11px] text-[#FFCAC4]">
                  {error}
                </div>
              )}

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleLeaveLobby}
                  className="px-3.5 py-2.5 rounded-lg bg-[#221C19] hover:bg-[#2F2622] text-[#C9BFA9] text-xs font-medium border border-white/10"
                >
                  Keluar
                </button>
                {role === 'host' ? (
                  <button
                    type="button"
                    disabled={busy || !bothReady}
                    onClick={handleStartMatch}
                    className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-gradient-to-b from-[#9E222D] to-[#6B121B] hover:from-[#B52A36] hover:to-[#7D1721] disabled:opacity-45 disabled:cursor-not-allowed text-[#F5EFE2] text-xs sm:text-sm font-semibold border border-[#F0C96F]/75"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>
                      {bothReady
                        ? 'Mulai Bersama Online!'
                        : room.guestId
                          ? 'Menunggu Misi Sama Terbuka'
                          : 'Menunggu Pemain ke-2'}
                    </span>
                  </button>
                ) : (
                  <div className="flex-1 text-center py-2.5 rounded-lg bg-[#1A1614] border border-white/10 text-xs text-[#F0C96F]">
                    {bothReady ? 'Siap! Menunggu Host memulai...' : 'Misi belum terbuka di kedua pemain'}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
