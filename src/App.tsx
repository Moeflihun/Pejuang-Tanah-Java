import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CHARACTERS,
  getCharacterById,
  getNextCharacter,
  isCharacterUnlocked,
} from './data/characters';
import { PejuangEngine } from './game/engine';
import { sfx } from './lib/audio';
import { getCachedGlobalConfig, subscribeGlobalConfig } from './lib/cloudSync';
import {
  clearCoopCache,
  deleteCoopPlayerState,
  leaveCoopRoom,
  pushCoopPlayerState,
  subscribeCoopPartner,
  subscribeCoopRoom,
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
import { BRANCH_NODE_BY_ID, type BranchNodeDef } from './data/branchMap';
import {
  loadBranchProgress,
  markBranchNodeComplete,
  type BranchMapProgress,
} from './lib/branchProgress';
import { AccessModal } from './components/AccessModal';
import { AdminPanel } from './components/AdminPanel';
import { BranchMapScreen } from './components/BranchMapScreen';
import { BranchMissionPlayer } from './components/BranchMissionPlayer';
import { CharacterSelect } from './components/CharacterSelect';
import { CoopInGameComms } from './components/CoopCommsPanel';
import { CoopModal } from './components/CoopModal';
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
  const [branchProgress, setBranchProgress] = useState<BranchMapProgress>(() => loadBranchProgress());
  const [activeBranchNode, setActiveBranchNode] = useState<BranchNodeDef | null>(null);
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
  const [activeCoop, setActiveCoop] = useState<ActiveCoopSession | null>(null);
  const [lobbyCommsIdentity, setLobbyCommsIdentity] = useState<CoopCommsIdentity | null>(null);
  const [inGameChatOpen, setInGameChatOpen] = useState(false);
  const [hadithHistoryOpen, setHadithHistoryOpen] = useState(false);
  const [hadithGatePost, setHadithGatePost] = useState<number | null>(null);
  const [trialExpiredOpen, setTrialExpiredOpen] = useState(false);
  const [isTouch, setIsTouch] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const canvasMountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<PejuangEngine | null>(null);
  const activeCoopRef = useRef<ActiveCoopSession | null>(null);
  const coopRoomRef = useRef<CoopRoom | null>(null);
  const selectedCharIdRef = useRef<string>(selectedChar.id);
  const activeBranchNodeRef = useRef<BranchNodeDef | null>(activeBranchNode);
  activeCoopRef.current = activeCoop;
  selectedCharIdRef.current = selectedChar.id;
  activeBranchNodeRef.current = activeBranchNode;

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
  const prefsRef = useRef({
    graphicsQuality: progress.graphicsQuality,
    cameraZoom: progress.cameraZoom,
    globalConfig,
  });
  prefsRef.current = {
    graphicsQuality: progress.graphicsQuality,
    cameraZoom: progress.cameraZoom,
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
    window.addEventListener('resize', check);
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      window.removeEventListener('resize', check);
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
          const updated = storage.markStageComplete(
            selectedChar.id,
            activeMission.stage,
            score,
            isFinalStage ? elapsed : undefined,
          );
          setProgress(updated);
          const branchNode = activeBranchNodeRef.current;
          if (branchNode && branchNode.pathId === 'pemburu') {
            const stars = score >= 1400 ? 3 : score >= 850 ? 2 : 1;
            const nextBranch = markBranchNodeComplete(branchNode.id, stars, score, {
              note: `Menang 3D Misi ${activeMission.stage} (${selectedChar.name})`,
            });
            setBranchProgress(nextBranch);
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
      },
      prefsRef.current,
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [screen, selectedChar, activeMission, runKey]);

  // Real-time online 2-player partner sync + automatic stale/ghost cleanup
  useEffect(() => {
    if (screen !== 'playing' || !activeCoop) {
      engineRef.current?.setPartnerState(null);
      return;
    }
    const partnerRole = activeCoop.role === 'host' ? 'guest' : 'host';
    const unsubPartner = subscribeCoopPartner(activeCoop.roomCode, partnerRole, (st) => {
      engineRef.current?.setPartnerState(st);
    });
    const unsubRoom = subscribeCoopRoom(activeCoop.roomCode, (live) => {
      if (!live || live.status === 'ended') {
        coopRoomRef.current = null;
        engineRef.current?.setPartnerState(null);
        setActiveCoop(null);
        setInGameChatOpen(false);
        clearCoopCache();
        return;
      }
      if (activeCoop.role === 'host' && !live.guestId) {
        engineRef.current?.setPartnerState(null);
      }
      coopRoomRef.current = live;
    });

    const handleUnload = () => {
      const session = activeCoopRef.current;
      if (session) {
        void deleteCoopPlayerState(session.roomCode, session.role);
        clearCoopCache();
      }
    };
    window.addEventListener('pagehide', handleUnload);
    window.addEventListener('beforeunload', handleUnload);

    return () => {
      window.removeEventListener('pagehide', handleUnload);
      window.removeEventListener('beforeunload', handleUnload);
      unsubPartner();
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
    setActiveBranchNode(null);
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
    if (activeBranchNodeRef.current?.pathId === 'pemburu') {
      const nextNode = BRANCH_NODE_BY_ID[`buru-${nextStage}`];
      if (nextNode) setActiveBranchNode(nextNode);
    }
    setSelectedStage(mission.stage);
    setActiveMission(mission);
    setScreen('story_intro');
  };

  const leaveCoopIfActive = useCallback(() => {
    const session = activeCoopRef.current;
    const room = coopRoomRef.current;
    if (session) {
      void deleteCoopPlayerState(session.roomCode, session.role);
      if (room) {
        void leaveCoopRoom(room, session.role);
      }
    }
    clearCoopCache();
    coopRoomRef.current = null;
    setActiveCoop(null);
    setLobbyCommsIdentity(null);
    setInGameChatOpen(false);
    engineRef.current?.setPartnerState(null);
  }, []);

  const handleOpenCoop = () => {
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
    setCoopModalOpen(true);
  };

  const handleOpenBranchMap = () => {
    sfx.click();
    enterFullscreenIfTouch();
    setBranchProgress(loadBranchProgress());
    setScreen('branch_map');
  };

  const handleSelectBranchNode = (node: BranchNodeDef) => {
    sfx.click();
    setActiveBranchNode(node);
    if (node.pathId === 'pemburu' && node.combatStage) {
      const hero = isCharacterUnlocked(selectedChar.id, progress) ? selectedChar : CHARACTERS[0];
      const mission =
        hero.missions.find((m) => m.stage === node.combatStage) ?? hero.missions[0];
      handleLaunchMission(hero, mission);
      return;
    }
    setScreen('branch_play');
  };

  const handleStartCoopMatch = (session: ActiveCoopSession, room: CoopRoom) => {
    const missionHero = getCharacterById(room.characterId);
    const mission = missionHero.missions.find((m) => m.stage === room.stage) ?? missionHero.missions[0];
    const myHeroId = session.role === 'host' ? room.hostCharId : room.guestCharId;
    const myHero = getCharacterById(myHeroId || room.characterId);

    setCoopModalOpen(false);
    setInGameChatOpen(false);
    setActiveBranchNode(null);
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
    <div className="relative w-full h-full overflow-hidden bg-[#0F0D0C]">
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
          onOpenBranchMap={handleOpenBranchMap}
          onOpenCoop={handleOpenCoop}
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
          selectedChar={selectedChar}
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
          onBack={() => {
            sfx.click();
            setScreen('title');
          }}
          onLaunchMission={(char, mission) => {
            setActiveBranchNode(null);
            handleLaunchMission(char, mission);
          }}
          onOpenAccess={(tab) => {
            sfx.click();
            setAccessModal({ open: true, tab });
          }}
        />
      )}

      {screen === 'branch_map' && (
        <BranchMapScreen
          selectedChar={selectedChar}
          progress={progress}
          branchProgress={branchProgress}
          canPlay={canPlay}
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreen}
          onBackHome={() => {
            sfx.click();
            setScreen('title');
          }}
          onOpenRoster={() => {
            sfx.click();
            setScreen('roster');
          }}
          onOpenCoop={handleOpenCoop}
          onSelectBranchNode={handleSelectBranchNode}
          onOpenAccess={(tab) => {
            sfx.click();
            setAccessModal({ open: true, tab });
          }}
        />
      )}

      {screen === 'branch_play' && activeBranchNode && (
        <BranchMissionPlayer
          node={activeBranchNode}
          factions={branchProgress.factions}
          onComplete={({ stars, score, factionDelta, note, endingTitle }) => {
            const next = markBranchNodeComplete(activeBranchNode.id, stars, score, {
              factionDelta,
              note,
              endingTitle,
            });
            setBranchProgress(next);
          }}
          onBackToMap={() => {
            sfx.click();
            setScreen('branch_map');
          }}
        />
      )}

      {screen === 'story_intro' && (
        <StoryIntro
          character={selectedChar}
          mission={activeMission}
          onStart={handleStartBattle}
          onBack={() => {
            sfx.click();
            setScreen('roster');
          }}
        />
      )}

      {screen === 'playing' && (
        <div className="relative w-full h-full overflow-hidden bg-[#0F0D0C]">
          {/* Isolated WebGL canvas mount */}
          <div ref={canvasMountRef} className="w-full h-full" />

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
            character={selectedChar}
            mission={activeMission}
            collectedCount={collectedCount}
            muted={progress.muted}
            isFullscreen={isFullscreen}
            trialRemainingSec={isTrial ? progress.trialRemainingSec : null}
            onPause={() => engineRef.current?.setPaused(true)}
            onToggleMute={toggleMute}
            onToggleFullscreen={toggleFullscreen}
            onZoomIn={() => engineRef.current?.adjustCameraZoom(-0.14)}
            onZoomOut={() => engineRef.current?.adjustCameraZoom(0.14)}
          />

          {activeCoop && hud.phase === 'playing' && (
            <CoopInGameComms
              comms={coopComms}
              myPlayerId={activeCoop.playerId}
              partnerName={activeCoop.partnerName || hud.partnerName || 'Rekan'}
              chatOpen={inGameChatOpen}
              onToggleChat={setInGameChatOpen}
            />
          )}

          {isTouch && hud.phase === 'playing' && (
            <TouchControls
              hud={hud}
              character={selectedChar}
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
              onOpenMap={() => {
                leaveCoopIfActive();
                setScreen('branch_map');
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
              onOpenMap={() => {
                leaveCoopIfActive();
                setScreen('branch_map');
              }}
            />
          )}

          {hud.phase === 'victory' && (
            <VictoryModal
              character={selectedChar}
              score={endStats.score}
              elapsed={endStats.elapsed}
              unlockedNextHeroName={getNextCharacter(selectedChar.id)?.name}
              onNextHero={handleNextHero}
              onRoster={() => {
                leaveCoopIfActive();
                setScreen('roster');
              }}
              onOpenMap={() => {
                leaveCoopIfActive();
                setScreen('branch_map');
              }}
            />
          )}

          {hud.phase === 'game_over' && (
            <GameOverModal
              score={endStats.score}
              elapsed={endStats.elapsed}
              onRetry={() => setRunKey((k) => k + 1)}
              onRoster={() => {
                leaveCoopIfActive();
                setScreen('roster');
              }}
              onOpenMap={() => {
                leaveCoopIfActive();
                setScreen('branch_map');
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
          comms={coopComms}
          onLobbyIdentityChange={setLobbyCommsIdentity}
          onClose={() => {
            setLobbyCommsIdentity(null);
            setCoopModalOpen(false);
          }}
          onStartCoopMatch={handleStartCoopMatch}
        />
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
