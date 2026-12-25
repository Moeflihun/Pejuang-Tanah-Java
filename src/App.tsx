import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CHARACTERS,
  getCharacterById,
  getNextCharacter,
  isCharacterComplete,
  isCharacterUnlocked,
} from './data/characters';
import { PejuangEngine } from './game/engine';
import { sfx } from './lib/audio';
import { getCachedGlobalConfig, subscribeGlobalConfig } from './lib/cloudSync';
import { applyCharacterSkills } from './lib/skillConfig';
import {
  clearCoopCache,
  deleteCoopPlayerState,
  leaveCoopRoom,
  pushCoopPlayerState,
  pushCoopSyncPacket,
  subscribeCoopPartner,
  subscribeCoopRoom,
  subscribeCoopSyncPackets,
  updateCoopRoomPost,
  type ActiveCoopSession,
  type CoopRoom,
} from './lib/coop';
import { useCoopComms, type CoopCommsIdentity } from './lib/coopComms';
import { storage } from './lib/storage';
import type {
  AppScreen,
  CharacterDefinition,
  EngineActionTriggers,
  GameProgress,
  GlobalGameConfig,
  HudSnapshot,
  MissionDefinition,
} from './types/game';
import { pickHadithForPost } from './data/hadith';
import { AccessModal } from './components/AccessModal';
import { AdminPanel } from './components/AdminPanel';
import { CharacterSelect } from './components/CharacterSelect';
import { CoopInGameComms } from './components/CoopCommsPanel';
import { CoopModal } from './components/CoopModal';
import { CoronationCeremony } from './components/CoronationCeremony';
import { GameHUD } from './components/GameHUD';
import { HadithGateModal } from './components/HadithGateModal';
import { HadithHistoryModal } from './components/HadithHistoryModal';
import { GameOverModal, PauseModal, StageClearModal, TrialExpiredModal, VictoryModal } from './components/Modals';
import { StoryIntro } from './components/StoryIntro';
import { TitleScreen } from './components/TitleScreen';
import { TouchControls } from './components/TouchControls';

const EMPTY_HUD: HudSnapshot = {
  phase: 'playing',
  hp: 150,
  maxHp: 150,
  chakra: 70,
  maxChakra: 100,
  combo: 0,
  comboTimer: 0,
  score: 0,
  elapsed: 0,
  enemiesRemaining: 0,
  totalEnemies: 0,
  scrollSpawned: false,
  scrollCollected: false,
  scrollDistance: 0,
  bossActive: false,
  bossName: '',
  bossTitle: '',
  bossHp: 0,
  bossMaxHp: 1,
  bossShield: 0,
  bossMaxShield: 0,
  bossIsMini: false,
  bossTelegraph: '',
  currentPost: 1,
  totalPosts: 10,
  postClearedCount: 0,
  postStates: ['active', 'locked', 'locked', 'locked', 'locked', 'locked', 'locked', 'locked', 'locked', 'locked'],
  postEnemiesRemaining: 0,
  postEnemiesTotal: 0,
  pendingHadithPost: null,
  cooldowns: { shuriken: 0, jutsu: 0, ultimate: 0, dash: 0 },
  activeBuff: '',
  activeBuffTime: 0,
  zoneName: 'Lembah Hijau',
  weatherKind: 'cerah_panas',
  weatherLabel: 'Cerah Panas',
  cameraZoom: 1.0,
  graphicsQuality: 'seimbang',
  bannerText: '',
  bannerSub: '',
  bannerTimer: 0,
  blips: [],
};

export default function App() {
  const [progress, setProgress] = useState<GameProgress>(() => storage.getProgress());
  const [globalConfig, setGlobalConfig] = useState<GlobalGameConfig>(() => getCachedGlobalConfig());
  const [maintenanceNotice, setMaintenanceNotice] = useState('');
  const [screen, setScreen] = useState<AppScreen>('title');
  const [selectedChar, setSelectedChar] = useState<CharacterDefinition>(() => {
    const p = storage.getProgress();
    const candidate = getCharacterById(p.lastCharacterId ?? 'raden-agni');
    return isCharacterUnlocked(candidate.id, p) ? candidate : CHARACTERS[0];
  });
  const [selectedStage, setSelectedStage] = useState<number>(1);
  const [activeMission, setActiveMission] = useState<MissionDefinition>(
    () => CHARACTERS[0].missions[0],
  );
  const [runKey, setRunKey] = useState(0);

  const [hud, setHud] = useState<HudSnapshot>(EMPTY_HUD);
  const [endStats, setEndStats] = useState<{ score: number; elapsed: number }>({
    score: 0,
    elapsed: 0,
  });
  const [webglLost, setWebglLost] = useState(false);

  const [accessModal, setAccessModal] = useState<{ open: boolean; tab: 'buy' | 'code' }>({
    open: false,
    tab: 'buy',
  });
  const [adminOpen, setAdminOpen] = useState(false);
  const [coopModalOpen, setCoopModalOpen] = useState(false);
  const [coopDraft, setCoopDraft] = useState<{
    tab: 'create' | 'join';
    joinCode: string;
    fromCoop: boolean;
  }>({ tab: 'create', joinCode: '', fromCoop: false });
  const [activeCoop, setActiveCoop] = useState<ActiveCoopSession | null>(null);
  const [lobbyCommsIdentity, setLobbyCommsIdentity] = useState<CoopCommsIdentity | null>(null);
  const [inGameChatOpen, setInGameChatOpen] = useState(false);
  const [coopExitNotice, setCoopExitNotice] = useState<string | null>(null);
  const [hadithHistoryOpen, setHadithHistoryOpen] = useState(false);
  const [hadithGatePost, setHadithGatePost] = useState<number | null>(null);
  const [coronationOpen, setCoronationOpen] = useState(false);
  const [trialExpiredOpen, setTrialExpiredOpen] = useState(false);
  const [isTouch, setIsTouch] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const canvasMountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<PejuangEngine | null>(null);
  const activeCoopRef = useRef<ActiveCoopSession | null>(null);
  const coopRoomRef = useRef<CoopRoom | null>(null);
  const localLeavingRef = useRef<boolean>(false);
  const sawPartnerRef = useRef<boolean>(false);
  const selectedCharIdRef = useRef<string>(selectedChar.id);
  activeCoopRef.current = activeCoop;
  selectedCharIdRef.current = selectedChar.id;

  const activeCommsIdentity: CoopCommsIdentity | null = activeCoop
    ? {
        roomCode: activeCoop.roomCode,
        role: activeCoop.role,
        playerId: activeCoop.playerId,
        playerName: activeCoop.playerName,
        partnerName: activeCoop.partnerName,
      }
    : lobbyCommsIdentity;

  const coopComms = useCoopComms(activeCommsIdentity, coopModalOpen || inGameChatOpen);
  const equippedWeaponTier = storage.getEquippedWeaponTier(selectedChar.id, progress);
  const liberatedCount = CHARACTERS.filter((c) => isCharacterComplete(c.id, progress)).length;
  const allHeroesComplete = liberatedCount === CHARACTERS.length;

  const prefsRef = useRef({
    graphicsQuality: progress.graphicsQuality,
    cameraZoom: progress.cameraZoom,
    weaponTier: equippedWeaponTier,
    globalConfig,
  });
  prefsRef.current = {
    graphicsQuality: progress.graphicsQuality,
    cameraZoom: progress.cameraZoom,
    weaponTier: equippedWeaponTier,
    globalConfig,
  };

  // Live real-time sync of ALL Admin game settings across every connected device
  useEffect(() => {
    const unsub = subscribeGlobalConfig((cfg) => {
      setGlobalConfig(cfg);
      if (!cfg.maintenanceMode) setMaintenanceNotice('');
    });
    return () => unsub();
  }, []);

  // Push live config updates into an active WebGL engine without recreating it
  useEffect(() => {
    engineRef.current?.setGlobalConfig(globalConfig);
  }, [globalConfig]);

  const { suspendMicForHadith, resumeMicAfterHadith } = coopComms;
  const isVoiceCallLive =
    coopComms.voiceState === 'connected' ||
    coopComms.voiceState === 'calling';

  // Prevent microphone contention between active WebRTC voice calls and Hadith SpeechRecognition
  useEffect(() => {
    if (screen === 'playing' && hadithGatePost !== null) {
      void suspendMicForHadith();
    } else {
      void resumeMicAfterHadith();
    }
  }, [screen, hadithGatePost, suspendMicForHadith, resumeMicAfterHadith]);

  const resolvedSelectedChar = applyCharacterSkills(selectedChar, globalConfig);
  const isTrial = storage.isTrialActive(progress);
  const canPlay = storage.canPlay(progress);

  // 15-minute offline trial countdown (ticks only while actively playing so pausing/reading hadith is fair)
  useEffect(() => {
    if (!isTrial || screen !== 'playing' || hud.phase !== 'playing' || hadithGatePost !== null) {
      return;
    }
    const timer = window.setInterval(() => {
      const updated = storage.tickTrial(1);
      setProgress(updated);
      if (updated.trialExhausted) {
        engineRef.current?.setPaused(true);
        setTrialExpiredOpen(true);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isTrial, screen, hud.phase, hadithGatePost]);

  // Sync mute state
  useEffect(() => {
    sfx.setMuted(progress.muted);
  }, [progress.muted]);

  // Detect touch device / coarse pointer for virtual controls
  useEffect(() => {
    const check = () => {
      const coarse = window.matchMedia('(pointer: coarse)').matches;
      setIsTouch(coarse || 'ontouchstart' in window || navigator.maxTouchPoints > 0);
    };
    check();
    const resetScroll = () => {
      window.scrollTo(0, 0);
      if (document.documentElement) document.documentElement.scrollTop = 0;
      if (document.body) document.body.scrollTop = 0;
    };
    const onFs = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
      resetScroll();
    };
    const onResize = () => {
      check();
      resetScroll();
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', resetScroll);
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', resetScroll);
      document.removeEventListener('fullscreenchange', onFs);
    };
  }, []);

  const requestLandscapeFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
      const orientation = screenRefOrientation();
      if (orientation && typeof orientation.lock === 'function') {
        await orientation.lock('landscape').catch(() => {});
      }
    } catch {
      // Orientation lock optional in desktop/iframe browsers
    }
  }, []);

  const enterFullscreenIfTouch = useCallback(() => {
    if (!isTouch) return;
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(() => {});
      }
    } catch {
      // ignore
    }
  }, [isTouch]);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      } else if (document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // ignore
    }
  }, []);

  const toggleMute = useCallback(() => {
    setProgress((prev) => {
      const next = { ...prev, muted: !prev.muted };
      storage.saveProgress(next);
      return next;
    });
  }, []);

  // Mount & tear down 3D engine only while screen === 'playing'
  useEffect(() => {
    if (screen !== 'playing' || !canvasMountRef.current) return;
    setWebglLost(false);
    setHadithGatePost(null);
    setHud(EMPTY_HUD);

    const engine = new PejuangEngine(
      canvasMountRef.current,
      selectedChar,
      activeMission,
      {
        onHudUpdate: (snap) => setHud(snap),
        onStageClear: ({ score, elapsed, isFinalStage }) => {
          setEndStats({ score, elapsed });
          const wasAllDone = CHARACTERS.every((c) => isCharacterComplete(c.id, storage.getProgress()));
          const updated = storage.markStageComplete(
            selectedChar.id,
            activeMission.stage,
            score,
            isFinalStage ? elapsed : undefined,
          );
          setProgress(updated);
          const nowAllDone = CHARACTERS.every((c) => isCharacterComplete(c.id, updated));
          if (isFinalStage && nowAllDone && !wasAllDone) {
            setCoronationOpen(true);
          }
        },
        onGameOver: ({ score, elapsed }) => {
          setEndStats({ score, elapsed });
        },
        onWebglLost: (lost) => setWebglLost(lost),
        onPrefsChange: ({ cameraZoom, graphicsQuality }) => {
          const updated = storage.saveGraphicsPrefs(graphicsQuality, cameraZoom);
          setProgress(updated);
        },
        onHadithGate: (postNumber) => {
          setHadithGatePost(postNumber);
        },
        onCoopStateEmit: (st) => {
          const session = activeCoopRef.current;
          if (!session) return;
          void pushCoopPlayerState(session.roomCode, session.role, {
            playerId: session.playerId,
            name: session.playerName,
            charId: selectedCharIdRef.current,
            x: st.x,
            y: st.y,
            z: st.z,
            yaw: st.yaw,
            hp: st.hp,
            maxHp: st.maxHp,
            action: st.action,
            actionSeq: st.actionSeq,
          });
        },
        onCoopSyncEmit: (packet) => {
          const session = activeCoopRef.current;
          if (!session) return;
          void pushCoopSyncPacket(
            session.roomCode,
            session.role,
            session.playerId,
            session.playerName,
            packet,
          );
        },
        onPostAdvance: (nextPost) => {
          const session = activeCoopRef.current;
          if (!session) return;
          void updateCoopRoomPost(session.roomCode, nextPost);
        },
        onCoopRestart: () => {
          setHadithGatePost(null);
          setRunKey((k) => k + 1);
        },
      },
      {
        ...prefsRef.current,
        coop: activeCoopRef.current
          ? {
              roomCode: activeCoopRef.current.roomCode,
              role: activeCoopRef.current.role,
              missionHeroId: coopRoomRef.current?.characterId || selectedChar.id,
            }
          : undefined,
      },
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [screen, selectedChar, activeMission, runKey]);

  // Auto-dismiss partner exit notification after 6 seconds
  useEffect(() => {
    if (!coopExitNotice) return;
    const t = window.setTimeout(() => setCoopExitNotice(null), 6000);
    return () => window.clearTimeout(t);
  }, [coopExitNotice]);

  // Real-time online 2-player partner sync + automatic mutual exit if either player leaves
  useEffect(() => {
    if (screen !== 'playing' || !activeCoop) {
      sawPartnerRef.current = false;
      engineRef.current?.setPartnerState(null);
      return;
    }
    localLeavingRef.current = false;
    sawPartnerRef.current = false;

    let exited = false;
    const forceExitOnPartnerLeave = (partnerName?: string) => {
      if (exited || localLeavingRef.current) return;
      exited = true;
      const session = activeCoopRef.current;
      if (session) {
        void deleteCoopPlayerState(session.roomCode, session.role);
      }
      sfx.stopHeroMusic();
      clearCoopCache();
      coopRoomRef.current = null;
      activeCoopRef.current = null;
      engineRef.current?.setPartnerState(null);
      setActiveCoop(null);
      setLobbyCommsIdentity(null);
      setInGameChatOpen(false);
      setHadithGatePost(null);
      setScreen('roster');
      setCoopExitNotice(
        `${partnerName || session?.partnerName || 'Rekan'} keluar dari permainan online. Kamu juga otomatis keluar dari misi.`,
      );
    };

    const partnerRole = activeCoop.role === 'host' ? 'guest' : 'host';
    const unsubPartner = subscribeCoopPartner(activeCoop.roomCode, partnerRole, (st) => {
      if (st) {
        sawPartnerRef.current = true;
        engineRef.current?.setPartnerState(st);
      } else {
        engineRef.current?.setPartnerState(null);
        if (sawPartnerRef.current) {
          forceExitOnPartnerLeave(activeCoop.partnerName);
        }
      }
    });
    const unsubSync = subscribeCoopSyncPackets(
      activeCoop.roomCode,
      activeCoop.playerId,
      (packet) => {
        if (packet.kind === 'leave') {
          forceExitOnPartnerLeave(activeCoop.partnerName);
          return;
        }
        engineRef.current?.applyCoopSyncPacket(packet);
      },
    );
    const unsubRoom = subscribeCoopRoom(activeCoop.roomCode, (live) => {
      if (!live || live.status === 'ended') {
        forceExitOnPartnerLeave(activeCoop.partnerName);
        return;
      }
      if (activeCoop.role === 'host' && !live.guestId) {
        forceExitOnPartnerLeave(activeCoop.partnerName);
        return;
      }
      coopRoomRef.current = live;
    });

    const handleUnload = () => {
      const session = activeCoopRef.current;
      const room = coopRoomRef.current;
      if (session) {
        localLeavingRef.current = true;
        void pushCoopSyncPacket(
          session.roomCode,
          session.role,
          session.playerId,
          session.playerName,
          { kind: 'leave' },
        );
        void deleteCoopPlayerState(session.roomCode, session.role);
        if (room) {
          void leaveCoopRoom(room, session.role);
        }
        clearCoopCache();
      }
    };
    window.addEventListener('pagehide', handleUnload);
    window.addEventListener('beforeunload', handleUnload);

    return () => {
      window.removeEventListener('pagehide', handleUnload);
      window.removeEventListener('beforeunload', handleUnload);
      unsubPartner();
      unsubSync();
      unsubRoom();
    };
  }, [screen, activeCoop]);

  // Global shortcuts: Enter/Space starts from title screen, Escape pauses active game
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (adminOpen || coopModalOpen || accessModal.open || hadithHistoryOpen || hadithGatePost !== null) return;
      if (e.code === 'Escape' && screen === 'playing' && engineRef.current) {
        if (hud.phase === 'playing') engineRef.current.setPaused(true);
        else if (hud.phase === 'paused') engineRef.current.setPaused(false);
      } else if (screen === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        sfx.click();
        if (canPlay) {
          const hero = isCharacterUnlocked(selectedChar.id, progress) ? selectedChar : CHARACTERS[0];
          const completed = progress.completedStages[hero.id] ?? [];
          const nextStage = Math.min(5, completed.length + 1);
          const mission =
            hero.missions.find((m) => m.stage === nextStage) ?? hero.missions[0];
          setSelectedChar(hero);
          setSelectedStage(mission.stage);
          setActiveMission(mission);
          setScreen('story_intro');
        } else {
          setScreen('roster');
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, hud.phase, adminOpen, coopModalOpen, accessModal.open, hadithHistoryOpen, hadithGatePost, canPlay, progress.completedStages, selectedChar]);

  const handleStartTrial = () => {
    sfx.click();
    if (globalConfig.maintenanceMode && !progress.adminTestMode) {
      setMaintenanceNotice('Game sedang dalam perawatan Admin. Silakan coba lagi sebentar.');
      return;
    }
    const updated = storage.startTrial(globalConfig.trialMinutes);
    setProgress(updated);
    enterFullscreenIfTouch();
    if (storage.isTrialActive(updated)) {
      setScreen('roster');
    } else if (updated.trialExhausted) {
      setTrialExpiredOpen(true);
    }
  };

  const handleLaunchMission = (char: CharacterDefinition, mission: MissionDefinition) => {
    sfx.click();
    if (globalConfig.maintenanceMode && !progress.adminTestMode) {
      setMaintenanceNotice('Game sedang dalam perawatan Admin. Silakan coba lagi sebentar.');
      setScreen('title');
      return;
    }
    if (!canPlay) {
      if (progress.trialExhausted) {
        setTrialExpiredOpen(true);
      } else {
        setAccessModal({ open: true, tab: 'buy' });
      }
      return;
    }
    if (!isCharacterUnlocked(char.id, progress)) {
      return;
    }
    setSelectedChar(char);
    setSelectedStage(mission.stage);
    setActiveMission(mission);
    setScreen('story_intro');
  };

  const handleStartBattle = () => {
    sfx.click();
    sfx.startHeroMusic(selectedChar.id, 'battle');
    setHadithGatePost(null);
    setRunKey((k) => k + 1);
    setScreen('playing');
  };

  const handleQuickPlay = () => {
    sfx.click();
    const hero = isCharacterUnlocked(selectedChar.id, progress) ? selectedChar : CHARACTERS[0];
    const completed = progress.completedStages[hero.id] ?? [];
    const nextStage = Math.min(5, completed.length + 1);
    const mission =
      hero.missions.find((m) => m.stage === nextStage) ?? hero.missions[0];
    setSelectedChar(hero);
    setSelectedStage(mission.stage);
    setActiveMission(mission);
    setScreen('story_intro');
  };

  const handleNextStage = () => {
    const nextStage = Math.min(5, activeMission.stage + 1);
    const mission =
      selectedChar.missions.find((m) => m.stage === nextStage) ?? selectedChar.missions[0];
    setSelectedStage(mission.stage);
    setActiveMission(mission);
    setScreen('story_intro');
  };

  const leaveCoopIfActive = useCallback(() => {
    const session = activeCoopRef.current;
    const room = coopRoomRef.current;
    if (session) {
      localLeavingRef.current = true;
      void pushCoopSyncPacket(
        session.roomCode,
        session.role,
        session.playerId,
        session.playerName,
        { kind: 'leave' },
      );
      void deleteCoopPlayerState(session.roomCode, session.role);
      if (room) {
        void leaveCoopRoom(room, session.role);
      }
    }
    clearCoopCache();
    coopRoomRef.current = null;
    activeCoopRef.current = null;
    setActiveCoop(null);
    setLobbyCommsIdentity(null);
    setInGameChatOpen(false);
    engineRef.current?.setPartnerState(null);
  }, []);

  const handleOpenCoop = (preserveDraft = false) => {
    sfx.click();
    if (globalConfig.maintenanceMode && !progress.adminTestMode) {
      setMaintenanceNotice('Game sedang dalam perawatan Admin. Silakan coba lagi sebentar.');
      return;
    }
    if (!canPlay) {
      if (progress.trialExhausted) {
        setTrialExpiredOpen(true);
      } else {
        setAccessModal({ open: true, tab: 'buy' });
      }
      return;
    }
    if (!preserveDraft) {
      setCoopDraft({ tab: 'create', joinCode: '', fromCoop: false });
    }
    setCoopModalOpen(true);
  };

  const handleStartCoopMatch = (session: ActiveCoopSession, room: CoopRoom) => {
    const missionHero = getCharacterById(room.characterId);
    const mission = missionHero.missions.find((m) => m.stage === room.stage) ?? missionHero.missions[0];
    const myHeroId = session.role === 'host' ? room.hostCharId : room.guestCharId;
    const myHero = getCharacterById(myHeroId || room.characterId);

    localLeavingRef.current = false;
    sawPartnerRef.current = false;
    setCoopExitNotice(null);
    setCoopModalOpen(false);
    setCoopDraft({ tab: 'create', joinCode: '', fromCoop: false });
    setInGameChatOpen(false);
    setActiveCoop(session);
    coopRoomRef.current = room;
    setSelectedChar(myHero);
    setSelectedStage(mission.stage);
    setActiveMission(mission);
    setHadithGatePost(null);
    enterFullscreenIfTouch();
    sfx.startHeroMusic(myHero.id, 'battle');
    setRunKey((k) => k + 1);
    setScreen('playing');
  };

  const handleNextHero = () => {
    leaveCoopIfActive();
    const nextChar = getNextCharacter(selectedChar.id);
    if (nextChar && isCharacterUnlocked(nextChar.id, progress)) {
      setSelectedChar(nextChar);
      setSelectedStage(1);
    }
    setScreen('roster');
  };

  const handleTouchMove = useCallback((x: number, y: number) => {
    engineRef.current?.setTouchMove(x, y);
  }, []);

  const handleTouchAction = useCallback((action: keyof EngineActionTriggers) => {
    engineRef.current?.triggerAction(action);
  }, []);

  const collectedCount = (progress.completedStages[selectedChar.id] ?? []).length;

  return (
    <div className="fixed inset-0 w-full h-full max-h-[100dvh] overflow-hidden overscroll-none bg-[#0F0D0C]">
      {screen === 'title' && (
        <TitleScreen
          progress={progress}
          canPlay={canPlay}
          isTrial={isTrial}
          isFullscreen={isFullscreen}
          trialMinutes={globalConfig.trialMinutes}
          announcement={maintenanceNotice || globalConfig.announcement}
          maintenanceMode={globalConfig.maintenanceMode && !progress.adminTestMode}
          onToggleFullscreen={toggleFullscreen}
          onStartTrial={handleStartTrial}
          onStartRoster={() => {
            sfx.click();
            enterFullscreenIfTouch();
            setScreen('roster');
          }}
          onQuickPlay={() => {
            enterFullscreenIfTouch();
            handleQuickPlay();
          }}
          onOpenCoop={() => handleOpenCoop(false)}
          onOpenAccess={(tab) => {
            sfx.click();
            setAccessModal({ open: true, tab });
          }}
          onOpenAdmin={() => {
            sfx.click();
            setAdminOpen(true);
          }}
          onOpenHadithHistory={() => {
            sfx.click();
            setHadithHistoryOpen(true);
          }}
        />
      )}

      {screen === 'roster' && (
        <CharacterSelect
          selectedChar={resolvedSelectedChar}
          selectedStage={selectedStage}
          progress={progress}
          canPlay={canPlay}
          isTrial={isTrial}
          isFullscreen={isFullscreen}
          trialMinutes={globalConfig.trialMinutes}
          onToggleFullscreen={toggleFullscreen}
          onStartTrial={handleStartTrial}
          onSelectChar={(c) => {
            sfx.click();
            setSelectedChar(c);
          }}
          onSelectStage={(s) => {
            sfx.click();
            setSelectedStage(s);
          }}
          onEquipWeaponTier={(charId, tier) => {
            sfx.click();
            setProgress(storage.equipWeaponTier(charId, tier));
          }}
          onOpenCoronation={() => {
            sfx.click();
            setCoronationOpen(true);
          }}
          coopReturnMode={coopDraft.fromCoop ? coopDraft.tab : null}
          onOpenCoopFromRoster={() => handleOpenCoop(true)}
          onBack={() => {
            sfx.click();
            setCoopDraft({ tab: 'create', joinCode: '', fromCoop: false });
            setScreen('title');
          }}
          onLaunchMission={(char, mission) => {
            handleLaunchMission(char, mission);
          }}
          onOpenAccess={(tab) => {
            sfx.click();
            setAccessModal({ open: true, tab });
          }}
        />
      )}

      {screen === 'story_intro' && (
        <StoryIntro
          character={resolvedSelectedChar}
          mission={activeMission}
          weaponTier={equippedWeaponTier}
          onStart={handleStartBattle}
          onBack={() => {
            sfx.click();
            setScreen('roster');
          }}
        />
      )}

      {screen === 'playing' && (
        <div className="fixed inset-0 w-full h-full max-h-[100dvh] overflow-hidden overscroll-none touch-none-strict bg-[#0F0D0C]">
          {/* Isolated WebGL canvas mount */}
          <div ref={canvasMountRef} className="w-full h-full touch-none-strict" />

          {webglLost && (
            <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0F0D0C]/95 text-center p-6">
              <h2 className="font-display text-xl text-[#F0C96F] mb-2">
                Menyambungkan Ulang Grafik...
              </h2>
              <p className="text-xs text-[#C9BFA9] mb-4 max-w-xs">
                Koneksi grafis sempat terhenti. Arena sedang dipulihkan otomatis dari penyimpanan perangkat.
              </p>
              <button
                onClick={() => setRunKey((k) => k + 1)}
                className="px-5 py-2.5 bg-[#8F1D26] text-[#F5EFE2] rounded-lg border border-[#D4A243]"
              >
                Muat Ulang Arena
              </button>
            </div>
          )}

          <GameHUD
            hud={hud}
            character={resolvedSelectedChar}
            mission={activeMission}
            collectedCount={collectedCount}
            muted={progress.muted}
            trialRemainingSec={isTrial ? progress.trialRemainingSec : null}
            onPause={() => engineRef.current?.setPaused(true)}
            onToggleMute={toggleMute}
          />

          {activeCoop && hud.phase === 'playing' && hadithGatePost === null && (
            <CoopInGameComms
              comms={coopComms}
              myPlayerId={activeCoop.playerId}
              partnerName={activeCoop.partnerName || hud.partnerName || 'Rekan'}
              chatOpen={inGameChatOpen}
              onToggleChat={setInGameChatOpen}
            />
          )}

          {isTouch && hud.phase === 'playing' && !hud.isRespawning && !hud.isSpectating && (
            <TouchControls
              hud={hud}
              character={resolvedSelectedChar}
              onMove={handleTouchMove}
              onAction={handleTouchAction}
            />
          )}

          {hud.phase === 'paused' && hadithGatePost === null && (
            <PauseModal
              graphicsQuality={progress.graphicsQuality}
              onChangeQuality={(q) => engineRef.current?.setGraphicsQuality(q)}
              onOpenHadithHistory={() => setHadithHistoryOpen(true)}
              onResume={() => engineRef.current?.setPaused(false)}
              onRestart={() => setRunKey((k) => k + 1)}
              onRoster={() => {
                leaveCoopIfActive();
                setScreen('roster');
              }}
              onHome={() => {
                leaveCoopIfActive();
                setScreen('title');
              }}
            />
          )}

          {hadithGatePost !== null && (
            <HadithGateModal
              postNumber={hadithGatePost}
              totalPosts={hud.totalPosts}
              stage={activeMission.stage}
              characterName={selectedChar.name}
              strictPercent={globalConfig.hadithStrictPercent}
              voiceCallActive={isVoiceCallLive}
              onBeforeStartMic={suspendMicForHadith}
              hadith={pickHadithForPost(`${selectedChar.id}-${activeMission.stage}`, hadithGatePost)}
              onUnlockGate={() => {
                const post = hadithGatePost;
                setHadithGatePost(null);
                engineRef.current?.unlockGateAfterHadith(post);
              }}
            />
          )}

          {hud.phase === 'stage_clear' && (
            <StageClearModal
              character={selectedChar}
              mission={activeMission}
              score={endStats.score}
              elapsed={endStats.elapsed}
              onNextStage={handleNextStage}
              onRoster={() => {
                leaveCoopIfActive();
                setScreen('roster');
              }}
            />
          )}

          {hud.phase === 'victory' && (
            <VictoryModal
              character={selectedChar}
              score={endStats.score}
              elapsed={endStats.elapsed}
              unlockedNextHeroName={getNextCharacter(selectedChar.id)?.name}
              liberatedCount={liberatedCount}
              allHeroesComplete={allHeroesComplete}
              onOpenCoronation={() => setCoronationOpen(true)}
              onNextHero={handleNextHero}
              onRoster={() => {
                leaveCoopIfActive();
                setScreen('roster');
              }}
            />
          )}

          {hud.phase === 'game_over' && (
            <GameOverModal
              score={endStats.score}
              elapsed={endStats.elapsed}
              subtitle={
                hud.coopMode && hud.coopAllDead
                  ? `Kedua pemain telah mati ${hud.maxDeaths ?? 3}/${hud.maxDeaths ?? 3} kali. Misi harus diulang dari awal.`
                  : undefined
              }
              retryLabel={hud.coopMode ? 'Ulangi Misi Bersama' : 'Coba Lagi'}
              onRetry={() => {
                const session = activeCoopRef.current;
                if (session) {
                  void pushCoopSyncPacket(
                    session.roomCode,
                    session.role,
                    session.playerId,
                    session.playerName,
                    { kind: 'restart' },
                  );
                }
                setHadithGatePost(null);
                setRunKey((k) => k + 1);
              }}
              onRoster={() => {
                leaveCoopIfActive();
                setScreen('roster');
              }}
            />
          )}
        </div>
      )}

      {hadithHistoryOpen && (
        <HadithHistoryModal onClose={() => setHadithHistoryOpen(false)} />
      )}

      {trialExpiredOpen && (
        <TrialExpiredModal
          onBuy={() => {
            setTrialExpiredOpen(false);
            setScreen('title');
            setAccessModal({ open: true, tab: 'buy' });
          }}
          onRedeemCode={() => {
            setTrialExpiredOpen(false);
            setScreen('title');
            setAccessModal({ open: true, tab: 'code' });
          }}
          onHome={() => {
            setTrialExpiredOpen(false);
            setScreen('title');
          }}
        />
      )}

      {accessModal.open && (
        <AccessModal
          initialTab={accessModal.tab}
          payment={globalConfig}
          onClose={() => setAccessModal({ open: false, tab: 'buy' })}
          onUnlocked={(updated) => {
            setProgress(updated);
            setAccessModal({ open: false, tab: 'buy' });
          }}
        />
      )}

      {adminOpen && (
        <AdminPanel
          progress={progress}
          globalConfig={globalConfig}
          onClose={() => setAdminOpen(false)}
          onProgressChange={setProgress}
          onGlobalConfigChange={setGlobalConfig}
        />
      )}

      {coopModalOpen && (
        <CoopModal
          progress={progress}
          defaultCharId={selectedChar.id}
          defaultStage={selectedStage}
          initialTab={coopDraft.tab}
          initialJoinCode={coopDraft.joinCode}
          comms={coopComms}
          onLobbyIdentityChange={setLobbyCommsIdentity}
          onEquipWeaponTier={(charId, tier) => {
            sfx.click();
            setProgress(storage.equipWeaponTier(charId, tier));
          }}
          onOpenRosterPicker={({ charId, stage, tab, joinCode }) => {
            sfx.click();
            setSelectedChar(getCharacterById(charId));
            setSelectedStage(stage);
            setCoopDraft({ tab, joinCode, fromCoop: true });
            setCoopModalOpen(false);
            setScreen('roster');
          }}
          onClose={() => {
            setLobbyCommsIdentity(null);
            setCoopModalOpen(false);
            setCoopDraft({ tab: 'create', joinCode: '', fromCoop: false });
          }}
          onStartCoopMatch={handleStartCoopMatch}
        />
      )}

      {coronationOpen && (
        <CoronationCeremony
          onClose={() => {
            setCoronationOpen(false);
            leaveCoopIfActive();
            setScreen('roster');
          }}
        />
      )}

      {/* Non-blocking notice when remaining player is auto-exited after partner leaves online 2P */}
      {coopExitNotice && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[120] max-w-[92vw] px-4 py-2.5 rounded-xl bg-[#0F0D0C]/94 border border-[#F0C96F]/70 shadow-2xl flex items-center gap-3">
          <span className="text-xs sm:text-sm font-medium text-[#F5EFE2]">{coopExitNotice}</span>
          <button
            type="button"
            onClick={() => setCoopExitNotice(null)}
            className="shrink-0 px-2.5 py-1 rounded-lg bg-[#D4A243] text-[#140F0B] text-xs font-bold hover:bg-[#F0C96F] transition-colors"
          >
            OK
          </button>
        </div>
      )}

      {/* Persistent hidden audio output for WebRTC 2-player voice calls */}
      <audio ref={coopComms.remoteAudioRef} autoPlay playsInline className="hidden" />
    </div>
  );
}

function screenRefOrientation(): (ScreenOrientation & { lock?: (o: string) => Promise<void> }) | null {
  if (typeof window !== 'undefined' && window.screen && window.screen.orientation) {
    return window.screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
  }
  return null;
}
