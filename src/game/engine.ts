import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type {
  BossDefinition,
  BossElementKind,
  CharacterDefinition,
  EngineActionTriggers,
  GlobalGameConfig,
  GraphicsQuality,
  HudSnapshot,
  MiniMapBlip,
  MissionDefinition,
} from '../types/game';
import { sfx } from '../lib/audio';
import { DEFAULT_GLOBAL_CONFIG } from '../lib/cloudSync';
import { resolveCharacterSkill } from '../lib/skillConfig';
import { getCharacterById } from '../data/characters';
import {
  clampWeaponTier,
  getBeastArchetypeForPost,
  getBeastCompanionCountForPost,
  getStageEnemyDmgMult,
  getStageEnemyHpMult,
  getWeaponForTier,
} from '../data/weapons';
import {
  COOP_MAX_DEATHS,
  STALE_PARTNER_MS,
  createSeededRng,
  hashCoopSeed,
  type CoopActionKind,
  type CoopPlayerState,
  type CoopRole,
  type CoopSyncPacket,
} from '../lib/coop';
import {
  buildArenaEnvironment,
  configureActiveTerrain,
  FIELD_NORTH_Z,
  FIELD_SOUTH_Z,
  getGroundHeightAt,
  getPathCenterX,
  getPostCenterZ,
  getPostNorthZ,
  getPostNumberAtZ,
  getWorldXBoundsAtZ,
  getZoneInfoForPost,
  isPointInFlowingWater,
  POST_COUNT,
  POST_SPACING,
  resolveTerrainObstacleCollision,
  type BuiltEnvironment,
} from './environments';
import { WeatherSystem } from './weather';
import { KilatVfxManager } from './kilatVfx';
import {
  HeroSkillVfxManager,
  executeHeroSkillVFX,
  executeHeroUltimateVFX,
} from './heroSkillVfx';
import {
  SlashTrailManager,
  applyAttackPoseToFighter,
  getAttackMotionKind,
  getBossWeaponFamily,
  getGuardWeaponFamily,
  getHeroWeaponFamily,
  mapEnemyPhaseToAttackProgress,
  resetCombatUpperPose,
  type AttackMotionKind,
  type CombatWeaponFamily,
} from './combatAttackAnim';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { GpuParticleSystem } from './gpuParticles';
import { getWaterNormalTexture } from './pbrTextures';
import {
  createAnimatedWaterPillarMaterial,
  createRadialMotionBlurShader,
  qualityToLevel,
} from './shaders';
import {
  createBeastModel,
  createBossModel,
  createGuardModel,
  createHeroModel,
  createScrollModel,
  setHeroWeaponTier,
  type ArticulatedFighter,
} from './models';
import type { ModelAssetKey } from './modelConfig';
import {
  clearLoadedModelCache,
  disableShadowsOnObject,
  disposeObject3D,
  tryLoadExternalModel,
  type LoadedModelHandle,
} from './modelLoader';

export interface EngineCallbacks {
  onHudUpdate: (snap: HudSnapshot) => void;
  onStageClear: (result: { score: number; elapsed: number; isFinalStage: boolean }) => void;
  onGameOver: (result: { score: number; elapsed: number }) => void;
  onWebglLost: (lost: boolean) => void;
  onPrefsChange?: (prefs: { cameraZoom?: number; graphicsQuality?: GraphicsQuality }) => void;
  onHadithGate?: (postNumber: number) => void;
  onCoopStateEmit?: (state: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    hp: number;
    maxHp: number;
    action: CoopActionKind;
    actionSeq: number;
  }) => void;
  onCoopSyncEmit?: (packet: CoopSyncPacket) => void;
  onPostAdvance?: (nextPost: number) => void;
  onCoopRestart?: () => void;
}

interface EnemyEntity {
  id: number;
  postNumber: number; // 1..10
  kind: 'melee' | 'ranged' | 'elite' | 'beast' | 'mini_boss' | 'boss';
  model: ArticulatedFighter;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  shieldRegenTimer: number;
  shieldFlash: number;
  damage: number;
  speed: number;
  radius: number;
  attackCooldown: number;
  attackInterval: number;
  shotCooldown: number;
  shotInterval: number;
  shotCount: number; // fan projectile count for Raja/Boss, 1 for ranged guard
  flankAngle: number;
  state: 'chase' | 'windup' | 'recover' | 'stagger';
  stateTimer: number;
  hitFlash: number;
  snareTimer: number;
  telegraphRing?: THREE.Mesh;
  telegraphTarget: THREE.Vector3;
  name: string;
  title: string;
  attackName: string;
  element?: BossElementKind;
  ultCooldown?: number;
  ultInterval?: number;
  buffTimer?: number;
  buffLabel?: string;
  buffColor?: number;
  dmgBoost?: number;
  baseSpeed?: number;
  baseMaxHp?: number;
  baseDamage?: number;
  enragedLevel?: number;
  externalModel?: LoadedModelHandle;
  weaponFamily?: CombatWeaponFamily;
  baseBodyY?: number;
  attackCombo?: number;
  attackWindupTotal?: number;
  attackRecoverTotal?: number;
}

interface BossElementConfig {
  label: string;
  ultimateName: string;
  buffLabel: string;
  colorPrimary: number;
  colorAccent: number;
  colorGlow: number;
  weaponType: BossDefinition['weaponType'];
  buffDuration: number;
  speedMult: number;
  dmgMult: number;
  shieldRestorePct: number;
  ultRadius: number;
  ultDamageMult: number;
  shotSpeedBonus: number;
}

const BOSS_ELEMENT_ORDER: BossElementKind[] = ['air', 'duri', 'api', 'tanah', 'angin'];

const BOSS_ELEMENT_CONFIG: Record<BossElementKind, BossElementConfig> = {
  air: {
    label: 'Raja Samudra',
    ultimateName: 'Gelombang Samudra',
    buffLabel: 'Perisai Arus',
    colorPrimary: 0x0369a1,
    colorAccent: 0xa5f3fc,
    colorGlow: 0x38bdf8,
    weaponType: 'halberd',
    buffDuration: 7.5,
    speedMult: 1.12,
    dmgMult: 1.12,
    shieldRestorePct: 0.35,
    ultRadius: 11.5,
    ultDamageMult: 0.9,
    shotSpeedBonus: 1.5,
  },
  duri: {
    label: 'Raja Duri',
    ultimateName: 'Hujan Duri Rimba',
    buffLabel: 'Kulit Berduri',
    colorPrimary: 0x1e3a2a,
    colorAccent: 0xc084fc,
    colorGlow: 0x4ade80,
    weaponType: 'greatsword',
    buffDuration: 7.0,
    speedMult: 1.08,
    dmgMult: 1.3,
    shieldRestorePct: 0.2,
    ultRadius: 10.5,
    ultDamageMult: 1.05,
    shotSpeedBonus: 2.0,
  },
  api: {
    label: 'Raja Api',
    ultimateName: 'Kobaran Api Purba',
    buffLabel: 'Murka Api',
    colorPrimary: 0x2d1110,
    colorAccent: 0xfacc15,
    colorGlow: 0xff5722,
    weaponType: 'greatsword',
    buffDuration: 6.8,
    speedMult: 1.22,
    dmgMult: 1.35,
    shieldRestorePct: 0.12,
    ultRadius: 11.0,
    ultDamageMult: 1.15,
    shotSpeedBonus: 2.5,
  },
  tanah: {
    label: 'Golem Tanah',
    ultimateName: 'Gempa Golem Tanah',
    buffLabel: 'Tubuh Cadas',
    colorPrimary: 0x5c4a3a,
    colorAccent: 0x9c7b56,
    colorGlow: 0xd4a243,
    weaponType: 'war_hammer',
    buffDuration: 8.2,
    speedMult: 1.0,
    dmgMult: 1.15,
    shieldRestorePct: 0.45,
    ultRadius: 12.2,
    ultDamageMult: 1.1,
    shotSpeedBonus: 0,
  },
  angin: {
    label: 'Raja Badai',
    ultimateName: 'Badai Topan Langit',
    buffLabel: 'Sayap Badai',
    colorPrimary: 0x1e3242,
    colorAccent: 0xe0f2fe,
    colorGlow: 0x9cebff,
    weaponType: 'twin_blades',
    buffDuration: 7.2,
    speedMult: 1.45,
    dmgMult: 1.15,
    shieldRestorePct: 0.15,
    ultRadius: 12.8,
    ultDamageMult: 0.95,
    shotSpeedBonus: 4.0,
  },
};

interface Projectile {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  damage: number;
  radius: number;
  spin: number;
}

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  scale0: number;
  gravity: number;
}

interface EffectRing {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
}

interface ShadowClone {
  model: ArticulatedFighter;
  pos: THREE.Vector3;
  yaw: number;
  life: number;
  attackTimer: number;
  targetId: number | null;
  weaponFamily: CombatWeaponFamily;
  comboIdx: number;
  swingTimer: number;
  swingDuration: number;
  swingKind: AttackMotionKind;
  swingTrailDone: boolean;
  accentColor: number;
  rasenganPoseTimer?: number;
}

interface PillarEffect {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  targetY: number;
}

interface KilatChainState {
  targetIds: number[];
  hopIndex: number;
  hopTimer: number;
  hopInterval: number;
  hopDmg: number;
  prevPos: THREE.Vector3;
  lastEnemyPos: THREE.Vector3 | null;
  fallbackEnd: THREE.Vector3 | null;
  radMult: number;
}

interface KilatSkyUltState {
  center: THREE.Vector3;
  groundY: number;
  radius: number;
  timer: number;
  dmg: number;
  radMult: number;
}

interface PostWaveState {
  remainingGuards: number;
  nextGuardIdx: number;
  bossesToSpawn: number;
  bossesSpawned: number;
  bossesAlive: number;
  bossesDefeated: number;
  beastsToSpawn: number;
  beastsSpawned: number;
  maxActiveGuards: number;
  spawnTimer: number;
  totalEntities: number;
  defeatedEntities: number;
}

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _camGoal = new THREE.Vector3();
const _camLook = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class PejuangEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private character: CharacterDefinition;
  private mission: MissionDefinition;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private env: BuiltEnvironment | null = null;
  private weather: WeatherSystem | null = null;
  private gpuParticles: GpuParticleSystem | null = null;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private motionBlurPass: ShaderPass | null = null;
  private waterNormalTex: THREE.CanvasTexture | null = null;
  private motionBlurStrength = 0;
  private chromaticBurst = 0;
  private bossStormFactor = 0;
  private bossDefeatGlow = 0;
  private currentWeatherPost = 1;
  private _fogColTarget = new THREE.Color();
  private _skyTopTarget = new THREE.Color();
  private _skyHorizonTarget = new THREE.Color();
  private _sunColTarget = new THREE.Color();
  private _hemiSkyTarget = new THREE.Color();
  private _hemiGndTarget = new THREE.Color();
  private _rimColTarget = new THREE.Color();
  private _ambientColTarget = new THREE.Color();
  private _windOffsetVec = new THREE.Vector2();
  private maxAniso = 1;

  private frameId = 0;
  private disposed = false;
  private contextLost = false;
  private frameClock = new THREE.Clock();
  private hudTimer = 0;
  private clockTime = 0;
  private graphicsQuality: GraphicsQuality = 'hemat';
  private globalConfig: GlobalGameConfig = { ...DEFAULT_GLOBAL_CONFIG };
  private basePlayerMaxHp = 220;
  private userZoom = 1.0;
  private userZoomCurrent = 1.0;
  private pinchDist: number | null = null;
  private bossShotMat = new THREE.MeshBasicMaterial({ color: 0xff453a });
  private miniBossShotMat = new THREE.MeshBasicMaterial({ color: 0xff9f29 });
  private guardShotMat = new THREE.MeshBasicMaterial({ color: 0xf5c84c });
  private bossElementShotMats: Record<BossElementKind, THREE.MeshBasicMaterial> = {
    air: new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
    duri: new THREE.MeshBasicMaterial({ color: 0x4ade80 }),
    api: new THREE.MeshBasicMaterial({ color: 0xff5722 }),
    tanah: new THREE.MeshBasicMaterial({ color: 0xd4a243 }),
    angin: new THREE.MeshBasicMaterial({ color: 0x9cebff }),
  };

  // Game phase
  private phase: HudSnapshot['phase'] = 'playing';
  private elapsed = 0;
  private score = 0;
  private hitstop = 0;
  private shakeAmp = 0;
  private cameraZoomTimer = 0;

  // 10-Post Sequential Guard Progression with dynamic reinforcement waves
  private currentPost = 1; // 1..10
  private postStates: ('done' | 'active' | 'locked')[] = Array.from(
    { length: POST_COUNT },
    (_, i) => (i === 0 ? 'active' : 'locked'),
  );
  private postWaves = new Map<number, PostWaveState>();
  private postClearedFlags = new Set<number>();
  private pendingHadithPost: number | null = null;
  private blockedWarnCooldown = 0;

  // Player state
  private playerModel: ArticulatedFighter;
  private playerExternalModel: LoadedModelHandle | null = null;
  private partnerExternalModel: LoadedModelHandle | null = null;
  private weaponTier = 0;
  private pPos = new THREE.Vector3(0, 0, FIELD_SOUTH_Z - 6);
  private pVel = new THREE.Vector3();
  private pYaw = Math.PI;
  private pHp = 220;
  private pMaxHp = 220;
  private pChakra = 90;
  private pMaxChakra = 100;
  private jumpsUsed = 0;
  private coyoteTimer = 0;
  private grounded = true;
  private invulnTimer = 0;
  private pHitFlash = 0;
  private combo = 0;
  private comboTimer = 0;
  private attackStep = 0;
  private attackTimer = 0;
  private attackResetTimer = 0;
  private rushActiveTimer = 0;
  private dashTimer = 0;
  private dashDir = new THREE.Vector3(0, 0, -1);

  // Cooldowns & buffs
  private cdRush = 0; // Replaces ranged shuriken with close-range Ninja Rush Flurry!
  private cdJutsu = 0;
  private cdUltimate = 0;
  private cdDash = 0;
  private buffLabel = '';
  private buffTimer = 0;
  private giantScale = 1;
  private shieldFactor = 1;
  private speedFactor = 1;
  private damageBoost = 1;
  private stealthTimer = 0;

  // Banner callout
  private bannerText = '';
  private bannerSub = '';
  private bannerTimer = 0;

  // Entities
  private enemies: EnemyEntity[] = [];
  private nextEnemyId = 1;
  private totalEnemiesAllPosts = 0;
  private defeatedEnemiesAll = 0;
  private projectiles: Projectile[] = []; // ONLY Raja/Boss energy shots!
  private particles: Particle[] = [];
  private rings: EffectRing[] = [];
  private pillars: PillarEffect[] = [];
  private clones: ShadowClone[] = [];
  private kilatVfx: KilatVfxManager;
  private heroSkillVfx: HeroSkillVfxManager;
  private slashTrails: SlashTrailManager;
  private kilatChain: KilatChainState | null = null;
  private kilatSkyUlt: KilatSkyUltState | null = null;
  private kilatLandingTimer = 0;
  private agniBreathPoseTimer = 0;
  private agniSusanooPoseTimer = 0;
  private agniBreathDot: { ticksLeft: number; timer: number; tickDmg: number; radMult: number } | null = null;
  private karsaSlamPoseTimer = 0;
  private karsaRasengan: {
    elapsed: number;
    hopped: boolean;
    impacted: boolean;
    center: THREE.Vector3;
    radius: number;
    dmg: number;
  } | null = null;
  private playerWeaponFamily: CombatWeaponFamily;
  private playerSwingTimer = 0;
  private playerSwingDuration = 0.26;
  private playerSwingKind: AttackMotionKind = 'diag_down';
  private playerSwingTrailDone = false;
  private playerSwingShakeDone = false;

  // Online 2-player co-op partner & shared combat state
  private isCoopOnline = false;
  private coopRoomCode = '';
  private localCoopRole: CoopRole = 'host';
  private missionHero: CharacterDefinition;
  private pendingEnemyDmg = new Map<number, { dmg: number; heavy: boolean }>();
  private pendingEnemyKills = new Set<number>();
  private remoteKilledIds = new Set<number>();
  private remoteDamageDebt = new Map<number, { dmg: number; heavy: boolean }>();
  private coopSyncFlushTimer = 0;

  private partnerModel: ArticulatedFighter | null = null;
  private partnerCharId = '';
  private partnerWeaponTier = 0;
  private coopWeaponSent = false;
  private partnerCharAccentHex = '#7DD3FC';
  private partnerState: CoopPlayerState | null = null;
  private partnerPos = new THREE.Vector3();
  private partnerPrevPos = new THREE.Vector3();
  private partnerYaw = Math.PI;
  private partnerLastActionSeq = -1;
  private partnerLastSeenMs = 0;
  private partnerActionTimer = 0;
  private partnerWeaponFamily: CombatWeaponFamily = 'blade_fast';
  private partnerComboIdx = 0;
  private partnerSwingTimer = 0;
  private partnerSwingDuration = 0.26;
  private partnerSwingKind: AttackMotionKind = 'diag_down';
  private partnerSwingTrailDone = false;
  private partnerClones: ShadowClone[] = [];
  private partnerGiantScale = 1;
  private partnerStealthTimer = 0;
  private partnerShieldTimer = 0;
  private partnerBuffTimer = 0;
  private partnerBuffColor = 0x38bdf8;
  private partnerLabelSprite: THREE.Sprite | null = null;
  private partnerLabelName = '';
  private partnerLabelTag = '';
  private coopEmitTimer = 0;
  private coopActionSeq = 0;
  private lastEmitAction: CoopActionKind = 'idle';
  private lastEmitPos = new THREE.Vector3(9999, 9999, 9999);
  private lastEmitHp = -1;
  private coopEmitDirty = false;
  private localDeaths = 0;
  private partnerDeaths = 0;
  private isLocalDead = false;
  private isSpectating = false;
  private respawnTimer = 0;
  private lastDeathPost = 1;
  private bothDeadPending = false;
  private partnerDeadTemp = false;
  private partnerPost = 1;
  private coopClearEmitted = false;
  private coopFailEmitted = false;

  // Scroll (spawns at Pos 10 after final boss + wave cleared)
  private scrollMesh: THREE.Group | null = null;
  private scrollPos = new THREE.Vector3(0, 0, getPostCenterZ(POST_COUNT));
  private scrollSpawned = false;
  private scrollCollected = false;

  // Shared geometries
  private particleGeo = new THREE.BoxGeometry(0.26, 0.26, 0.26);
  private bossShotGeo = new THREE.OctahedronGeometry(0.42, 1);
  private pillarGeo = new THREE.CylinderGeometry(0.55, 0.85, 4.4, 7);

  // Inputs
  private keys = new Set<string>();
  private touchMove = { x: 0, y: 0 };
  private triggers: EngineActionTriggers = {
    jump: false,
    attack: false,
    shuriken: false, // Now mapped to close-range Ninja Rush Flurry Strike!
    jutsu: false,
    ultimate: false,
    dash: false,
  };

  private camCurrentPos = new THREE.Vector3(0, 13.5, FIELD_SOUTH_Z + 12);
  private camCurrentLook = new THREE.Vector3(0, 1.8, FIELD_SOUTH_Z - 10);

  constructor(
    container: HTMLElement,
    character: CharacterDefinition,
    mission: MissionDefinition,
    callbacks: EngineCallbacks,
    initialPrefs?: {
      graphicsQuality?: GraphicsQuality;
      cameraZoom?: number;
      weaponTier?: number;
      globalConfig?: GlobalGameConfig;
      coop?: {
        roomCode: string;
        role: CoopRole;
        missionHeroId: string;
      };
    },
  ) {
    this.container = container;
    this.character = character;
    this.mission = mission;
    this.callbacks = callbacks;
    this.weaponTier = clampWeaponTier(initialPrefs?.weaponTier ?? 0);
    if (initialPrefs?.coop && initialPrefs.coop.roomCode.length === 6) {
      this.isCoopOnline = true;
      this.coopRoomCode = initialPrefs.coop.roomCode;
      this.localCoopRole = initialPrefs.coop.role;
      this.missionHero = getCharacterById(initialPrefs.coop.missionHeroId || character.id);
    } else {
      this.missionHero = character;
    }
    this.graphicsQuality = initialPrefs?.graphicsQuality ?? 'hemat';
    if (initialPrefs?.globalConfig) {
      this.globalConfig = { ...DEFAULT_GLOBAL_CONFIG, ...initialPrefs.globalConfig };
    }
    this.userZoom = THREE.MathUtils.clamp(initialPrefs?.cameraZoom ?? 1.0, 0.58, 1.65);
    this.userZoomCurrent = this.userZoom;

    this.isSoftwareGl = detectSoftwareGl();
    const isHemat = this.graphicsQuality === 'hemat';
    // Clamp DPR: 1.0 (Hemat), 1.25 (Seimbang), 1.5 (Tinggi)
    const dprCap = isHemat ? 1.0 : this.graphicsQuality === 'seimbang' ? 1.25 : 1.5;
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && !isHemat,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
      failIfMajorPerformanceCaveat: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.88;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, dprCap));
    // Standard PCFShadowMap on Seimbang & Tinggi (contact shadow discs used on Hemat)
    this.renderer.shadowMap.enabled = !isHemat && !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.maxAniso = isHemat ? 1 : Math.min(4, this.renderer.capabilities.getMaxAnisotropy());

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.touchAction = 'none';
    this.renderer.domElement.style.userSelect = 'none';
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(56, w / Math.max(1, h), 0.2, 320);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.32;
    pmrem.dispose();

    configureActiveTerrain(mission.pathId, this.missionHero.order);
    this.env = buildArenaEnvironment(
      this.scene,
      mission.biome,
      this.maxAniso,
      this.isSoftwareGl,
      this.graphicsQuality,
    );
    this.weather = new WeatherSystem(this.scene, this.isSoftwareGl);
    this.weather.setQuality(this.graphicsQuality);
    this.gpuParticles = new GpuParticleSystem(this.graphicsQuality);
    this.scene.add(this.gpuParticles.points);
    this.kilatVfx = new KilatVfxManager(this.scene);
    this.heroSkillVfx = new HeroSkillVfxManager(this.scene);
    this.slashTrails = new SlashTrailManager(this.scene);

    // Lazy EffectComposer + UnrealBloomPass + radial motion blur ONLY on Tinggi GPU
    // Zero full-screen post-processing fill-rate cost on Hemat & Seimbang!
    this.waterNormalTex = getWaterNormalTexture();
    this.syncComposerForQuality(this.graphicsQuality, w, h);

    this.playerWeaponFamily = getHeroWeaponFamily(character.weaponStyle);
    this.currentWeatherPost = 1;

    // Higher durability for extended ~5-minute-style multi-wave melee brawls per post
    this.basePlayerMaxHp = 220 + Math.round(character.stats.defense * 1.15);
    this.pMaxHp = Math.max(50, Math.round(this.basePlayerMaxHp * (this.globalConfig.playerHpMultiplier ?? 1)));
    this.pHp = this.pMaxHp;
    this.pMaxChakra = 100;
    this.pChakra = 90;

    this.playerModel = createHeroModel(character, this.weaponTier, this.graphicsQuality);
    this.applyFighterShadows(this.playerModel, !isHemat && !this.isSoftwareGl);
    this.playerModel.root.position.copy(this.pPos);
    this.playerModel.root.rotation.y = this.pYaw;
    this.scene.add(this.playerModel.root);
    this.attachExternalModelToFighter(
      'pejuang',
      this.playerModel,
      (handle) => {
        this.playerExternalModel = handle;
      },
      () => !this.disposed,
    );

    // Initialize wave quotas for all 10 posts
    // Online 2P co-op doubles EVERY post's guards, bosses, AND fierce beast companions!
    const coopMult = this.isCoopOnline ? 2 : 1;
    for (let p = 1; p <= POST_COUNT; p++) {
      const baseGuards = 18 + (p - 1) * 3; // Solo Pos 1: 18 -> Pos 10: 45 (+1 Boss)
      const totalGuards = baseGuards * coopMult; // 2P Pos 1: 36 -> Pos 10: 90 (+2 Bosses!)
      const bossCount = coopMult;
      const beastCount = getBeastCompanionCountForPost(this.mission.stage, p) * coopMult;
      const baseMaxActive = Math.min(11, 7 + Math.floor(p / 2));
      const maxActiveGuards = this.isCoopOnline
        ? Math.min(this.isSoftwareGl ? 10 : 16, baseMaxActive * 2)
        : baseMaxActive;
      this.postWaves.set(p, {
        remainingGuards: totalGuards,
        nextGuardIdx: 1,
        bossesToSpawn: bossCount,
        bossesSpawned: 0,
        bossesAlive: 0,
        bossesDefeated: 0,
        beastsToSpawn: beastCount,
        beastsSpawned: 0,
        maxActiveGuards,
        spawnTimer: 0,
        totalEntities: totalGuards + bossCount + beastCount,
        defeatedEntities: 0,
      });
      this.totalEnemiesAllPosts += totalGuards + bossCount + beastCount;
    }

    // Activate Pos 1 immediately (spawn initial wave + Pos 1 Raja(s) + Beast Companions if M2+)
    this.populatePost(1, true);
    // Pre-stage visual vanguard inside locked Pos 2 behind the gate
    const p2z = getPostCenterZ(2);
    const p2cx = getPathCenterX(p2z);
    this.spawnSingleGuard(2, 'melee', p2cx - 6, p2z + 8);
    this.spawnSingleGuard(2, 'ranged', p2cx + 6, p2z + 8);
    this.spawnPostRaja(2);
    this.spawnPostBeasts(2);

    this.showBanner(
      this.isCoopOnline ? `M${this.mission.stage} · 2P Online` : `M${this.mission.stage}: ${this.mission.title}`,
      this.isCoopOnline
        ? `Musuh 2x Lipat! · Pos 1/${POST_COUNT}`
        : `${this.mission.directionLabel} · Pos 1/${POST_COUNT}`,
      2.4,
    );

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('orientationchange', this.handleResize);
    window.visualViewport?.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleVisibility);
    this.renderer.domElement.addEventListener('wheel', this.handleWheel, { passive: false });
    this.renderer.domElement.addEventListener('touchstart', this.handleTouchStart, { passive: false });
    this.renderer.domElement.addEventListener('touchmove', this.handleTouchMove, { passive: false });
    this.renderer.domElement.addEventListener('touchend', this.handleTouchEnd, { passive: true });
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.frameClock.start();
    sfx.startHeroMusic(this.character.id, 'battle');
    this.emitHud();
    this.scheduleNextFrame();
  }

  private getPostLabel(post: number): string {
    const labels = [
      'Pos Patroli Awal',
      'Pos Pengintai',
      'Pos Tombak',
      'Pos Barikade',
      'Pos Komandan Tengah',
      'Pos Penjagaan Dalam',
      'Pos Pasukan Elit',
      'Pos Benteng Gada',
      'Pos Pengawal Terakhir',
      'Pos Bos Penjaga Terakhir',
    ];
    return labels[post - 1] ?? `Pos ${post}`;
  }

  private pickGuardVariant(post: number, rng: () => number = Math.random): 'melee' | 'ranged' | 'elite' {
    const r = rng();
    if (post <= 2) return r < 0.7 ? 'melee' : 'ranged';
    if (post <= 5) return r < 0.45 ? 'melee' : r < 0.8 ? 'ranged' : 'elite';
    return r < 0.3 ? 'melee' : r < 0.62 ? 'ranged' : 'elite';
  }

  private spawnSingleGuard(
    postNumber: number,
    customVariant?: 'melee' | 'ranged' | 'elite',
    customX?: number,
    customZ?: number,
  ): void {
    const wave = this.postWaves.get(postNumber);
    if (!wave || wave.remainingGuards <= 0) return;
    const guardIdx = wave.nextGuardIdx++;
    wave.remainingGuards -= 1;

    const enemyId = this.isCoopOnline ? postNumber * 1000 + guardIdx : this.nextEnemyId++;
    if (this.isCoopOnline && this.remoteKilledIds.has(enemyId)) {
      wave.defeatedEntities += 1;
      this.defeatedEnemiesAll += 1;
      if (postNumber === this.currentPost && this.getRemainingForPost(this.currentPost) === 0) {
        this.onPostCleared(this.currentPost);
      }
      return;
    }

    const rng = this.isCoopOnline
      ? createSeededRng(hashCoopSeed(this.coopRoomCode, this.mission.stage * 100 + postNumber * 10, guardIdx))
      : Math.random;
    const variant = customVariant ?? this.pickGuardVariant(postNumber, rng);

    const centerZ = getPostCenterZ(postNumber);
    const stageHpMult = getStageEnemyHpMult(this.mission.stage);
    const stageDmgMult = getStageEnemyDmgMult(this.mission.stage);
    const postMult = (0.85 + (postNumber - 1) * 0.16) * stageHpMult;
    const speedBoost = 1 + (postNumber - 1) * 0.04;
    const cdScale = Math.max(0.58, 1.0 - (postNumber - 1) * 0.04);

    // Spawn inside the winding path bounds of this post
    const z =
      customZ !== undefined
        ? customZ
        : centerZ + (rng() - 0.5) * 20;
    const clampedZ = THREE.MathUtils.clamp(z, getPostNorthZ(postNumber) + 2.8, FIELD_SOUTH_Z - 3);
    const bounds = getWorldXBoundsAtZ(clampedZ);
    const edgeSide = rng();
    const x =
      customX !== undefined
        ? customX
        : edgeSide < 0.38
          ? bounds.minX + 3.5 + rng() * 6
          : edgeSide < 0.76
            ? bounds.maxX - 3.5 - rng() * 6
            : bounds.centerX + (rng() - 0.5) * (bounds.halfW * 1.4);
    const clampedX = THREE.MathUtils.clamp(x, bounds.minX + 2.2, bounds.maxX - 2.2);

    const model = createGuardModel(variant);
    const pos = new THREE.Vector3(clampedX, getGroundHeightAt(clampedX, clampedZ), clampedZ);
    resolveTerrainObstacleCollision(pos, variant === 'elite' ? 1.2 : 1.0, false);
    pos.y = getGroundHeightAt(pos.x, pos.z);
    model.root.position.copy(pos);
    this.scene.add(model.root);

    // Active aggressive guards with faster attacks; 'ranged' variant keeps distance & shoots bolts!
    const baseHp = variant === 'elite' ? 205 : variant === 'ranged' ? 135 : 130;
    const baseDmg = variant === 'elite' ? 14 : variant === 'ranged' ? 10 : 10;
    const baseSpd = variant === 'elite' ? 5.6 : variant === 'ranged' ? 5.0 : 5.4;
    const baseInterval = variant === 'elite' ? 1.05 : variant === 'ranged' ? 1.25 : 1.1;
    const isShooter = variant === 'ranged';

    const guardBaseHp = Math.max(20, Math.round(baseHp * postMult * (this.globalConfig.enemyHpMultiplier ?? 1)));
    const guardBaseDmg = Math.round(baseDmg * (0.85 + postNumber * 0.08) * stageDmgMult);
    const enrage = this.getPostEnrageMultipliers(postNumber);
    const guardHp = Math.max(20, Math.round(guardBaseHp * enrage.hpMult));
    const guardDmg = Math.max(1, Math.round(guardBaseDmg * enrage.dmgMult));
    const entity: EnemyEntity = {
      id: enemyId,
      postNumber,
      kind: variant,
      model,
      pos,
      vel: new THREE.Vector3(),
      yaw: 0,
      hp: guardHp,
      maxHp: guardHp,
      shield: 0,
      maxShield: 0,
      shieldRegenTimer: 0,
      shieldFlash: 0,
      damage: guardDmg,
      baseMaxHp: guardBaseHp,
      baseDamage: guardBaseDmg,
      enragedLevel: enrage.level,
      speed: baseSpd * speedBoost,
      radius: variant === 'elite' ? 1.08 : 0.9,
      attackCooldown: 0.35 + rng() * 0.65,
      attackInterval: baseInterval * cdScale,
      shotCooldown: isShooter ? 1.4 + rng() * 1.4 : 99,
      shotInterval: isShooter ? Math.max(2.1, 3.6 - postNumber * 0.12) : 99,
      shotCount: isShooter ? 1 : 0,
      flankAngle: (rng() - 0.5) * Math.PI * 1.65,
      state: 'chase',
      stateTimer: 0,
      hitFlash: 0,
      snareTimer: 0,
      telegraphTarget: new THREE.Vector3(),
      name:
        variant === 'elite'
          ? `Pendekar Gada Pos ${postNumber}`
          : variant === 'ranged'
            ? `Pengawal Penembak Pos ${postNumber}`
            : `Prajurit Pedang Pos ${postNumber}`,
      title: '',
      attackName: variant === 'elite' ? 'Hantaman Gada' : variant === 'ranged' ? 'Tembakan Energi' : 'Sabetan Pedang',
      weaponFamily: getGuardWeaponFamily(variant),
      baseBodyY: model.body.position.y,
      attackCombo: 0,
    };
    this.enemies.push(entity);

    const debt = this.remoteDamageDebt.get(enemyId);
    if (debt) {
      this.remoteDamageDebt.delete(enemyId);
      this.damageEnemy(entity, debt.dmg, debt.heavy ? 10 : 5, this.partnerPos, debt.heavy, { fromRemote: true });
    }

    if (postNumber === this.currentPost) {
      this.spawnParticles(pos, 0xc9bfa9, 5, 4, 0.85, 2);
    }

    this.applyFighterShadows(entity.model, !this.isSoftwareGl && this.graphicsQuality !== 'hemat');
    this.attachExternalModelToFighter(
      'prajurit_penjaga',
      entity.model,
      (handle) => {
        entity.externalModel = handle;
      },
      () => !this.disposed && this.enemies.some((x) => x.id === entity.id),
    );
  }

  private spawnPostRaja(postNumber: number): void {
    const wave = this.postWaves.get(postNumber);
    if (!wave) return;

    while (wave.bossesSpawned < wave.bossesToSpawn) {
      const bIdx = wave.bossesSpawned;
      wave.bossesSpawned += 1;

      const enemyId = this.isCoopOnline ? postNumber * 1000 + 900 + bIdx : this.nextEnemyId++;
      if (this.isCoopOnline && this.remoteKilledIds.has(enemyId)) {
        wave.defeatedEntities += 1;
        wave.bossesDefeated += 1;
        this.defeatedEnemiesAll += 1;
        continue;
      }
      wave.bossesAlive += 1;

      const isFinal = postNumber === POST_COUNT;
      const b = this.missionHero.boss;
      const el: BossElementKind =
        BOSS_ELEMENT_ORDER[
          (postNumber - 1 + bIdx + (this.mission.stage - 1) + Math.max(0, this.missionHero.order - 1)) %
            BOSS_ELEMENT_ORDER.length
        ];
      const cfg = BOSS_ELEMENT_CONFIG[el];
      const stageHpMult = getStageEnemyHpMult(this.mission.stage);
      const stageDmgMult = getStageEnemyDmgMult(this.mission.stage);
      const postScale = isFinal ? 1.0 : 0.52 + postNumber * 0.045;
      const modelDef: BossDefinition = {
        ...b,
        element: el,
        colorPrimary: cfg.colorPrimary,
        colorAccent: cfg.colorAccent,
        colorGlow: cfg.colorGlow,
        weaponType: cfg.weaponType,
        scale: isFinal
          ? this.mission.stage === 5
            ? b.scale
            : b.scale * 0.94
          : Math.max(1.2, b.scale * (0.68 + postNumber * 0.025)),
      };
      const model = createBossModel(modelDef);
      const bz = getPostCenterZ(postNumber) - 6.5;
      const twinOffset = wave.bossesToSpawn > 1 ? (bIdx === 0 ? -5.8 : 5.8) : 0;
      const bounds = getWorldXBoundsAtZ(bz);
      const bx = THREE.MathUtils.clamp(getPathCenterX(bz) + twinOffset, bounds.minX + 3.2, bounds.maxX - 3.2);
      const by = getGroundHeightAt(bx, bz);
      const pos = new THREE.Vector3(bx, by, bz);
      model.root.position.copy(pos);
      this.scene.add(model.root);

      const telegraphRing = new THREE.Mesh(
        new THREE.RingGeometry(0.4, isFinal ? 5.6 : 4.0, 28),
        new THREE.MeshBasicMaterial({
          color: cfg.colorGlow,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      telegraphRing.rotation.x = -Math.PI / 2;
      telegraphRing.position.y = by + 0.09;
      this.scene.add(telegraphRing);

      const hp = Math.max(
        40,
        Math.round(b.hpBase * 1.15 * postScale * stageHpMult * (this.globalConfig.enemyHpMultiplier ?? 1)),
      );
      const maxShield = Math.max(
        0,
        Math.round(
          hp * (isFinal ? 0.68 : 0.42 + postNumber * 0.025) * (this.globalConfig.bossShieldMultiplier ?? 1),
        ),
      );
      const shotCount = isFinal ? 7 : postNumber >= 7 ? 5 : postNumber >= 4 ? 3 : 1;
      const shotInterval = isFinal ? 2.5 : Math.max(2.8, 4.3 - postNumber * 0.14);
      const baseSpeed = (isFinal ? 5.6 : 4.8 + postNumber * 0.08) * (0.95 + this.mission.stage * 0.03);
      const ultInterval = isFinal ? 9.5 : Math.max(10.5, 13.5 - postNumber * 0.25);

      const suffix = wave.bossesToSpawn > 1 ? (bIdx === 0 ? ' I' : ' II') : '';
      const bossEntity: EnemyEntity = {
        id: enemyId,
        postNumber,
        kind: isFinal ? 'boss' : 'mini_boss',
        model,
        pos,
        vel: new THREE.Vector3(),
        yaw: 0,
        hp,
        maxHp: hp,
        shield: maxShield,
        maxShield,
        shieldRegenTimer: 0,
        shieldFlash: 0,
        damage: Math.round(b.damage * (isFinal ? 0.95 : 0.58 + postNumber * 0.04) * stageDmgMult),
        speed: baseSpeed,
        baseSpeed,
        radius: isFinal ? 1.72 : 1.32,
        attackCooldown: 1.0 + bIdx * 0.45,
        attackInterval: isFinal ? 1.25 : Math.max(1.45, 2.0 - postNumber * 0.05),
        shotCooldown: 1.8 + bIdx * 0.7,
        shotInterval,
        shotCount,
        flankAngle: bIdx === 0 ? -0.45 : 0.45,
        state: 'chase',
        stateTimer: 0,
        hitFlash: 0,
        snareTimer: 0,
        telegraphRing,
        telegraphTarget: pos.clone(),
        name: isFinal
          ? `${b.name}${suffix} (${cfg.label})`
          : `${cfg.label}${suffix} Pos ${postNumber}`,
        title: isFinal ? `${b.title} • ${cfg.buffLabel}` : `${cfg.buffLabel} • ${this.getPostLabel(postNumber)}`,
        attackName: cfg.ultimateName,
        element: el,
        ultCooldown: (isFinal ? 4.8 : 6.2) + bIdx * 2.2,
        ultInterval,
        buffTimer: 0,
        buffLabel: cfg.buffLabel,
        buffColor: cfg.colorGlow,
        dmgBoost: 1,
        weaponFamily: getBossWeaponFamily(cfg.weaponType),
        baseBodyY: model.body.position.y,
        attackCombo: 0,
      };
      this.enemies.push(bossEntity);

      const debt = this.remoteDamageDebt.get(enemyId);
      if (debt) {
        this.remoteDamageDebt.delete(enemyId);
        this.damageEnemy(bossEntity, debt.dmg, debt.heavy ? 12 : 6, this.partnerPos, debt.heavy, { fromRemote: true });
      }

      this.applyFighterShadows(bossEntity.model, !this.isSoftwareGl && this.graphicsQuality !== 'hemat');
      this.attachExternalModelToFighter(
        'monster_legenda',
        bossEntity.model,
        (handle) => {
          bossEntity.externalModel = handle;
        },
        () => !this.disposed && this.enemies.some((x) => x.id === bossEntity.id),
      );
    }
  }

  private spawnPostBeasts(postNumber: number): void {
    const wave = this.postWaves.get(postNumber);
    if (!wave || wave.beastsToSpawn <= 0) return;

    while (wave.beastsSpawned < wave.beastsToSpawn) {
      const bIdx = wave.beastsSpawned;
      wave.beastsSpawned += 1;

      const enemyId = this.isCoopOnline ? postNumber * 1000 + 800 + bIdx : this.nextEnemyId++;
      if (this.isCoopOnline && this.remoteKilledIds.has(enemyId)) {
        wave.defeatedEntities += 1;
        this.defeatedEnemiesAll += 1;
        continue;
      }

      const species = getBeastArchetypeForPost(this.mission.stage, this.missionHero.order, postNumber, bIdx);
      const model = createBeastModel(species);
      const bz = getPostCenterZ(postNumber) - 4.0 + (bIdx % 2 === 0 ? -1.4 : 1.4);
      const sideSign = bIdx % 2 === 0 ? -1 : 1;
      const sideDist = 3.8 + Math.floor(bIdx / 2) * 2.6;
      const bounds = getWorldXBoundsAtZ(bz);
      const bx = THREE.MathUtils.clamp(getPathCenterX(bz) + sideSign * sideDist, bounds.minX + 2.4, bounds.maxX - 2.4);
      const by = getGroundHeightAt(bx, bz);
      const pos = new THREE.Vector3(bx, by, bz);
      resolveTerrainObstacleCollision(pos, 1.15, false);
      pos.y = getGroundHeightAt(pos.x, pos.z);
      model.root.position.copy(pos);
      this.scene.add(model.root);

      const telegraphRing = new THREE.Mesh(
        new THREE.RingGeometry(0.35, 3.0, 22),
        new THREE.MeshBasicMaterial({
          color: species.accentColor,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      telegraphRing.rotation.x = -Math.PI / 2;
      telegraphRing.position.y = by + 0.08;
      this.scene.add(telegraphRing);

      const stageHpMult = getStageEnemyHpMult(this.mission.stage);
      const stageDmgMult = getStageEnemyDmgMult(this.mission.stage);
      const beastBaseHp = Math.max(
        45,
        Math.round(
          255 *
            species.hpFactor *
            (0.88 + (postNumber - 1) * 0.14) *
            stageHpMult *
            (this.globalConfig.enemyHpMultiplier ?? 1),
        ),
      );
      const beastBaseDmg = Math.max(
        8,
        Math.round(16 * species.dmgFactor * (0.86 + postNumber * 0.08) * stageDmgMult),
      );
      const enrage = this.getPostEnrageMultipliers(postNumber);
      const beastHp = Math.max(45, Math.round(beastBaseHp * enrage.hpMult));
      const beastDmg = Math.max(8, Math.round(beastBaseDmg * enrage.dmgMult));

      const beast: EnemyEntity = {
        id: enemyId,
        postNumber,
        kind: 'beast',
        model,
        pos,
        vel: new THREE.Vector3(),
        yaw: 0,
        hp: beastHp,
        maxHp: beastHp,
        shield: 0,
        maxShield: 0,
        shieldRegenTimer: 0,
        shieldFlash: 0,
        damage: beastDmg,
        baseMaxHp: beastBaseHp,
        baseDamage: beastBaseDmg,
        enragedLevel: enrage.level,
        speed: species.speedBase + postNumber * 0.09,
        radius: 1.15 * species.scale,
        attackCooldown: 0.5 + bIdx * 0.35,
        attackInterval: Math.max(0.88, 1.35 - postNumber * 0.03),
        shotCooldown: 99,
        shotInterval: 99,
        shotCount: 0,
        flankAngle: sideSign * 0.72 + bIdx * 0.35,
        state: 'chase',
        stateTimer: 0,
        hitFlash: 0,
        snareTimer: 0,
        telegraphRing,
        telegraphTarget: pos.clone(),
        name: `${species.name} Pos ${postNumber}`,
        title: 'Hewan Buas Pendamping Bos',
        attackName: species.attackName,
      };
      this.enemies.push(beast);

      const debt = this.remoteDamageDebt.get(enemyId);
      if (debt) {
        this.remoteDamageDebt.delete(enemyId);
        this.damageEnemy(beast, debt.dmg, debt.heavy ? 10 : 5, this.partnerPos, debt.heavy, { fromRemote: true });
      }

      this.applyFighterShadows(beast.model, !this.isSoftwareGl && this.graphicsQuality !== 'hemat');
      this.attachExternalModelToFighter(
        'monster_legenda',
        beast.model,
        (handle) => {
          beast.externalModel = handle;
        },
        () => !this.disposed && this.enemies.some((x) => x.id === beast.id),
      );
    }
  }

  private populatePost(postNumber: number, withRaja: boolean): void {
    const wave = this.postWaves.get(postNumber);
    if (!wave) return;
    const activeGuards = this.enemies.filter(
      (e) => e.postNumber === postNumber && e.kind !== 'boss' && e.kind !== 'mini_boss' && e.kind !== 'beast',
    ).length;
    const slots = Math.max(0, wave.maxActiveGuards - activeGuards);
    const toSpawn = Math.min(slots, wave.remainingGuards);
    for (let i = 0; i < toSpawn; i++) {
      this.spawnSingleGuard(postNumber);
    }
    if (withRaja && wave.bossesSpawned < wave.bossesToSpawn) {
      this.spawnPostRaja(postNumber);
    }
    if (withRaja && wave.beastsSpawned < wave.beastsToSpawn) {
      this.spawnPostBeasts(postNumber);
    }
  }

  private getRemainingForPost(postNumber: number): number {
    const wave = this.postWaves.get(postNumber);
    const alive = this.enemies.filter((e) => e.postNumber === postNumber).length;
    return alive + (wave?.remainingGuards ?? 0);
  }

  private onPostCleared(postNumber: number): void {
    if (this.postClearedFlags.has(postNumber)) return;
    this.postClearedFlags.add(postNumber);
    this.postStates[postNumber - 1] = 'done';

    // Spectators do not get locked in Hadith modal; living partner opens the gate and syncs it
    if (this.isSpectating) {
      return;
    }

    // Grant +20% (or Admin-configured %) max & current HP bonus after clearing EVERY guarded post!
    const pct = Math.max(0, Math.min(100, this.globalConfig.post1HpBonusPct ?? 20));
    const bonus = Math.round(this.pMaxHp * (pct / 100));
    if (bonus > 0) {
      this.pMaxHp += bonus;
      this.pHp = Math.min(this.pMaxHp, this.pHp + bonus);
      this.showBanner(`+${pct}% HP!`, '', 1.9);
    }
    this.pChakra = Math.min(this.pMaxChakra, this.pChakra + 35);
    this.score += 320 + postNumber * 95;

    // Keep gate sealed until player reads 1 Sahih Hadith in Bahasa Indonesia
    this.pendingHadithPost = postNumber;
    this.phase = 'paused';
    this.flushCoopSyncPackets(999);
    this.keys.clear();
    this.touchMove.x = 0;
    this.touchMove.y = 0;
    sfx.setMusicIntensity('ducked');
    sfx.scrollPickup();
    this.callbacks.onHadithGate?.(postNumber);
    this.emitHud();
  }

  private syncPostProgressTo(targetPost: number): void {
    const clampedTarget = Math.max(this.currentPost, Math.min(POST_COUNT, targetPost));
    if (clampedTarget <= this.currentPost) return;
    this.pendingHadithPost = null;

    for (let p = 1; p < clampedTarget; p++) {
      this.postClearedFlags.add(p);
      this.postStates[p - 1] = 'done';
      const gate = this.env?.gates.find((g) => g.postNumber === p);
      if (gate && !gate.opened) {
        gate.opened = true;
        gate.pillarGlows.forEach((c) => {
          const mat = c.material as THREE.MeshStandardMaterial;
          mat.color.setHex(0x58d68d);
          mat.emissive.setHex(0x2e8b57);
        });
      }
      // Retire any unkilled local remnants of earlier posts so the player strictly continues the living partner's current post count
      const wave = this.postWaves.get(p);
      if (wave) {
        wave.remainingGuards = 0;
        wave.bossesSpawned = wave.bossesToSpawn;
        wave.bossesAlive = 0;
        wave.beastsSpawned = wave.beastsToSpawn;
      }
    }

    this.currentPost = clampedTarget;
    this.postStates[clampedTarget - 1] = 'active';
    this.populatePost(clampedTarget, true);

    if (clampedTarget + 1 <= POST_COUNT) {
      const nz = getPostCenterZ(clampedTarget + 1);
      const ncx = getPathCenterX(nz);
      this.spawnSingleGuard(clampedTarget + 1, 'melee', ncx - 7, nz + 9);
      this.spawnSingleGuard(clampedTarget + 1, 'ranged', ncx + 7, nz + 9);
      this.spawnPostRaja(clampedTarget + 1);
      this.spawnPostBeasts(clampedTarget + 1);
    }
    sfx.setMusicIntensity(this.currentPost === POST_COUNT ? 'boss' : 'battle');
  }

  private getActiveFocusPos(): THREE.Vector3 {
    if (
      (this.isLocalDead || this.isSpectating) &&
      this.partnerState &&
      this.partnerDeaths < COOP_MAX_DEATHS
    ) {
      return this.partnerPos;
    }
    return this.pPos;
  }

  private triggerCoopMissionFail(emitPacket: boolean): void {
    if (this.phase === 'game_over' || this.phase === 'victory' || this.phase === 'stage_clear') return;
    if (emitPacket && this.isCoopOnline && !this.coopFailEmitted) {
      this.coopFailEmitted = true;
      this.callbacks.onCoopSyncEmit?.({ kind: 'fail' });
    }
    this.isLocalDead = false;
    this.isSpectating = false;
    this.respawnTimer = 0;
    this.phase = 'game_over';
    this.showBanner(`Keduanya Tumbang (${COOP_MAX_DEATHS}/${COOP_MAX_DEATHS})`, 'Misi gagal · ulangi kembali', 3.0);
    sfx.stopHeroMusic();
    sfx.defeat();
    this.emitHud();
    this.callbacks.onGameOver({ score: this.score, elapsed: this.elapsed });
  }

  private respawnLocalPlayer(): void {
    if (!this.isCoopOnline || this.isSpectating || this.phase !== 'playing') return;
    const partnerAlive = Boolean(
      this.partnerState &&
        this.partnerState.hp > 0 &&
        !this.partnerDeadTemp &&
        this.partnerDeaths < COOP_MAX_DEATHS,
    );

    if (partnerAlive && !this.bothDeadPending) {
      if (this.partnerPost > this.currentPost) {
        this.syncPostProgressTo(this.partnerPost);
      }
      const side = this.localCoopRole === 'host' ? -2.2 : 2.2;
      const rz = THREE.MathUtils.clamp(this.partnerPos.z + 1.4, FIELD_NORTH_Z + 2.5, FIELD_SOUTH_Z - 2.0);
      const bounds = getWorldXBoundsAtZ(rz);
      const rx = THREE.MathUtils.clamp(this.partnerPos.x + side, bounds.minX + 1.8, bounds.maxX - 1.8);
      const ry = getGroundHeightAt(rx, rz);
      this.pPos.set(rx, ry, rz);
      this.showBanner(
        'Bangkit di Samping Rekan!',
        `Sisa Nyawa: ${COOP_MAX_DEATHS - this.localDeaths}/${COOP_MAX_DEATHS}`,
        2.0,
      );
    } else {
      const targetPost = Math.max(this.currentPost, this.lastDeathPost);
      if (targetPost > this.currentPost) {
        this.syncPostProgressTo(targetPost);
      }
      const cz = getPostCenterZ(targetPost);
      const bounds = getWorldXBoundsAtZ(cz);
      const offset = this.localCoopRole === 'host' ? -2.4 : 2.4;
      const rx = THREE.MathUtils.clamp(bounds.centerX + offset, bounds.minX + 2.0, bounds.maxX - 2.0);
      const ry = getGroundHeightAt(rx, cz);
      this.pPos.set(rx, ry, cz);
      this.showBanner(
        `Bangkit di Pos ${targetPost}!`,
        `Sisa Nyawa: ${COOP_MAX_DEATHS - this.localDeaths}/${COOP_MAX_DEATHS}`,
        2.0,
      );
    }

    this.isLocalDead = false;
    this.bothDeadPending = false;
    this.respawnTimer = 0;
    this.pHp = this.pMaxHp;
    this.pChakra = Math.max(this.pChakra, 50);
    this.pVel.set(0, 0, 0);
    this.invulnTimer = 3.0;
    this.kilatChain = null;
    this.kilatSkyUlt = null;
    this.kilatLandingTimer = 0;
    this.agniBreathPoseTimer = 0;
    this.agniSusanooPoseTimer = 0;
    this.agniBreathDot = null;
    this.karsaSlamPoseTimer = 0;
    this.karsaRasengan = null;
    this.playerSwingTimer = 0;
    this.heroSkillVfx?.clearPending();
    this.playerModel.root.visible = true;
    this.playerModel.root.position.copy(this.pPos);
    this.spawnRing(this.pPos, 0x58d68d, 0.8, 7.2, 0.65);
    this.spawnParticles(this.pPos, 0xf0c96f, 20, 10, 1.2, 6);
    sfx.scrollPickup();
    this.coopEmitDirty = true;
    this.coopEmitTimer = 10;
    this.callbacks.onCoopSyncEmit?.({ kind: 'respawn', postNumber: this.currentPost });
    this.emitHud();
  }

  unlockGateAfterHadith(postNumber: number): void {
    if (this.pendingHadithPost !== postNumber) return;
    this.pendingHadithPost = null;

    const gate = this.env?.gates.find((g) => g.postNumber === postNumber);
    if (gate && !gate.opened) {
      gate.opened = true;
      gate.pillarGlows.forEach((c) => {
        const mat = c.material as THREE.MeshStandardMaterial;
        mat.color.setHex(0x58d68d);
        mat.emissive.setHex(0x2e8b57);
      });
      this.spawnRing(new THREE.Vector3(gate.centerX, gate.groundY + 0.2, gate.z), 0x7dd196, 1.8, 18, 0.75);
    }

    if (postNumber < POST_COUNT) {
      const nextPost = postNumber + 1;
      this.currentPost = nextPost;
      this.postStates[nextPost - 1] = 'active';
      this.populatePost(nextPost, true);

      // Pre-stage visual vanguard inside next locked post
      if (nextPost + 1 <= POST_COUNT) {
        const nz = getPostCenterZ(nextPost + 1);
        const ncx = getPathCenterX(nz);
        this.spawnSingleGuard(nextPost + 1, 'melee', ncx - 7, nz + 9);
        this.spawnSingleGuard(nextPost + 1, 'ranged', ncx + 7, nz + 9);
        this.spawnPostRaja(nextPost + 1);
        this.spawnPostBeasts(nextPost + 1);
      }

      this.showBanner(`Pos ${nextPost}/${POST_COUNT}`, '', 1.6);
      if (this.isCoopOnline) {
        this.callbacks.onPostAdvance?.(nextPost);
        this.callbacks.onCoopSyncEmit?.({ kind: 'post', postNumber: nextPost });
      }
    } else {
      this.spawnScroll();
    }

    this.phase = 'playing';
    sfx.setMusicIntensity(this.currentPost === POST_COUNT ? 'boss' : 'battle');
    this.frameClock.getDelta();
    this.emitHud();
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 6);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 6);
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
    this.callbacks.onWebglLost(true);
  };

  private handleContextRestored = (): void => {
    this.contextLost = false;
    this.frameClock.getDelta();
    try {
      if (!this.isSoftwareGl) {
        this.renderer.compile(this.scene, this.camera);
      }
    } catch {
      // ignore if browser still warming driver
    }
    this.callbacks.onWebglLost(false);
  };

  private handleVisibility = (): void => {
    if (document.visibilityState === 'visible') {
      this.frameClock.getDelta();
    }
  };

  private handleWheel = (e: WheelEvent): void => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? 0.1 : -0.1;
    this.adjustCameraZoom(delta);
  };

  private handleTouchStart = (e: TouchEvent): void => {
    e.preventDefault();
    this.pinchDist = null;
  };

  private handleTouchMove = (e: TouchEvent): void => {
    e.preventDefault();
  };

  private handleTouchEnd = (): void => {
    this.pinchDist = null;
  };

  setCameraZoom(zoom: number): void {
    const next = THREE.MathUtils.clamp(Math.round(zoom * 100) / 100, 0.58, 1.65);
    this.userZoom = next;
    this.callbacks.onPrefsChange?.({ cameraZoom: next });
    this.emitHud();
  }

  adjustCameraZoom(delta: number): void {
    this.setCameraZoom(this.userZoom + delta);
  }

  private applyFighterShadows(fighter: ArticulatedFighter, enabled: boolean): void {
    disableShadowsOnObject(fighter.root);
    if (!enabled) return;
    fighter.root.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      if (mesh === fighter.shadowPlane || mesh === fighter.auraRing || mesh === fighter.shieldDome) {
        return;
      }
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    });
  }

  private syncComposerForQuality(quality: GraphicsQuality, w?: number, h?: number): void {
    const want = quality === 'tinggi' && !this.isSoftwareGl;
    const dpr = this.isSoftwareGl
      ? 1
      : Math.min(window.devicePixelRatio || 1, quality === 'hemat' ? 1.0 : quality === 'seimbang' ? 1.25 : 1.5);
    const rw = w ?? (this.container.clientWidth || window.innerWidth);
    const rh = h ?? (this.container.clientHeight || window.innerHeight);
    if (want) {
      if (!this.composer) {
        const composer = new EffectComposer(this.renderer);
        composer.setPixelRatio(dpr);
        composer.setSize(rw, rh);
        composer.addPass(new RenderPass(this.scene, this.camera));
        const bloomPass = new UnrealBloomPass(new THREE.Vector2(rw, rh), 0.16, 0.3, 1.22);
        composer.addPass(bloomPass);
        const blurPass = new ShaderPass(createRadialMotionBlurShader());
        blurPass.uniforms.uTaps.value = 10;
        composer.addPass(blurPass);
        composer.addPass(new OutputPass());
        this.composer = composer;
        this.bloomPass = bloomPass;
        this.motionBlurPass = blurPass;
      } else {
        this.composer.setPixelRatio(dpr);
        this.composer.setSize(rw, rh);
        this.bloomPass?.resolution.set(rw, rh);
      }
    } else if (this.composer) {
      this.bloomPass?.dispose();
      this.composer.dispose();
      this.composer = null;
      this.bloomPass = null;
      this.motionBlurPass = null;
    }
  }

  setGraphicsQuality(quality: GraphicsQuality): void {
    this.graphicsQuality = quality;
    const isHemat = quality === 'hemat';
    const shadowsEnabled = !isHemat && !this.isSoftwareGl;
    const dprCap = isHemat ? 1.0 : quality === 'seimbang' ? 1.25 : 1.5;
    const nextDpr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, dprCap);
    this.renderer.setPixelRatio(nextDpr);
    this.renderer.shadowMap.enabled = shadowsEnabled;
    if (this.env) {
      this.env.setQuality(quality);
    }
    this.weather?.setQuality(quality);
    this.gpuParticles?.setQuality(quality);
    this.syncComposerForQuality(quality);
    const qLevel = qualityToLevel(quality);
    this.applyFighterShadows(this.playerModel, shadowsEnabled);
    const pShieldMat = this.playerModel.shieldDome.material;
    if (pShieldMat instanceof THREE.ShaderMaterial) pShieldMat.uniforms.uQuality.value = qLevel;
    if (this.partnerModel) {
      this.applyFighterShadows(this.partnerModel, shadowsEnabled);
      const ptShieldMat = this.partnerModel.shieldDome.material;
      if (ptShieldMat instanceof THREE.ShaderMaterial) ptShieldMat.uniforms.uQuality.value = qLevel;
    }
    for (const e of this.enemies) {
      this.applyFighterShadows(e.model, shadowsEnabled);
      const dm = e.model.shieldDome.material;
      if (dm instanceof THREE.ShaderMaterial) dm.uniforms.uQuality.value = qLevel;
    }
    this.handleResize();
    this.callbacks.onPrefsChange?.({ graphicsQuality: quality });
    this.emitHud();
  }

  setGlobalConfig(cfg: Partial<GlobalGameConfig>): void {
    const prevHpMult = Math.max(0.5, this.globalConfig.playerHpMultiplier ?? 1);
    this.globalConfig = { ...this.globalConfig, ...cfg };
    const nextHpMult = Math.max(0.5, this.globalConfig.playerHpMultiplier ?? 1);
    if (Math.abs(nextHpMult - prevHpMult) > 0.001) {
      const ratio = nextHpMult / prevHpMult;
      this.pMaxHp = Math.max(50, Math.round(this.pMaxHp * ratio));
      this.pHp = Math.min(this.pMaxHp, Math.max(1, Math.round(this.pHp * ratio)));
      this.emitHud();
    }
  }

  private createPartnerLabelSprite(tag: string, name: string, accentHex: string): THREE.Sprite {
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 68;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = 'rgba(15, 13, 12, 0.82)';
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 3;
      const r = 20;
      ctx.beginPath();
      ctx.roundRect(10, 8, canvas.width - 20, canvas.height - 16, r);
      ctx.fill();
      ctx.stroke();
      ctx.font = 'bold 26px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = accentHex || '#7DD3FC';
      const label = `${tag} · ${name.slice(0, 14)}`;
      ctx.fillText(label, canvas.width / 2, canvas.height / 2 + 1);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(3.1, 0.66, 1);
    sprite.renderOrder = 10;
    return sprite;
  }

  private removePartnerModel(): void {
    if (this.partnerExternalModel) {
      this.partnerExternalModel.dispose();
      this.partnerExternalModel = null;
    }
    if (this.partnerModel) {
      this.scene.remove(this.partnerModel.root);
      this.disposeEnemyVisuals(this.partnerModel.root);
      this.partnerModel = null;
      this.partnerCharId = '';
    }
    this.partnerSwingTimer = 0;
    this.partnerComboIdx = 0;
    for (const c of this.partnerClones) {
      this.scene.remove(c.model.root);
      this.disposeEnemyVisuals(c.model.root);
    }
    this.partnerClones = [];
    this.partnerGiantScale = 1;
    this.partnerStealthTimer = 0;
    this.partnerShieldTimer = 0;
    this.partnerBuffTimer = 0;
    if (this.partnerLabelSprite) {
      this.scene.remove(this.partnerLabelSprite);
      const mat = this.partnerLabelSprite.material as THREE.SpriteMaterial;
      mat.map?.dispose();
      mat.dispose();
      this.partnerLabelSprite = null;
      this.partnerLabelName = '';
      this.partnerLabelTag = '';
    }
  }

  setPartnerState(state: CoopPlayerState | null): void {
    if (this.disposed) return;
    if (!state) {
      this.partnerState = null;
      this.partnerLastSeenMs = 0;
      this.partnerLastActionSeq = -1;
      this.removePartnerModel();
      return;
    }

    const isFirst = !this.partnerModel || this.partnerCharId !== state.charId;
    this.partnerState = state;
    this.partnerLastSeenMs = state.updatedAtMs ?? Date.now();
    const charDef = getCharacterById(state.charId);
    const partnerTag = this.localCoopRole === 'host' ? 'P2' : 'P1';

    if (isFirst) {
      this.removePartnerModel();
      this.partnerModel = createHeroModel(charDef, this.partnerWeaponTier, this.graphicsQuality);
      this.applyFighterShadows(this.partnerModel, !this.isSoftwareGl && this.graphicsQuality !== 'hemat');
      this.partnerCharId = state.charId;
      this.partnerWeaponFamily = getHeroWeaponFamily(charDef.weaponStyle);
      this.partnerComboIdx = 0;
      this.partnerSwingTimer = 0;
      this.partnerCharAccentHex = charDef.accentHex || '#7DD3FC';
      this.partnerPos.set(state.x, state.y, state.z);
      this.partnerPrevPos.copy(this.partnerPos);
      this.partnerYaw = state.yaw;
      this.partnerLastActionSeq = state.actionSeq;
      this.partnerModel.root.position.copy(this.partnerPos);
      this.partnerModel.root.rotation.y = this.partnerYaw;
      this.scene.add(this.partnerModel.root);
      const targetPartner = this.partnerModel;
      this.attachExternalModelToFighter(
        'pejuang',
        targetPartner,
        (handle) => {
          this.partnerExternalModel = handle;
        },
        () => !this.disposed && this.partnerModel === targetPartner,
      );

      if (this.isCoopOnline && !this.coopWeaponSent && this.weaponTier > 0) {
        this.coopWeaponSent = true;
        this.callbacks.onCoopSyncEmit?.({ kind: 'weapon', tier: this.weaponTier });
      }
    }

    if (this.partnerModel) {
      if (this.partnerDeaths >= COOP_MAX_DEATHS) {
        this.partnerModel.root.visible = false;
        if (this.partnerLabelSprite) this.partnerLabelSprite.visible = false;
      } else if (state.hp > 0) {
        this.partnerDeadTemp = false;
        this.partnerModel.root.visible = true;
        if (this.partnerLabelSprite) this.partnerLabelSprite.visible = true;
      } else {
        this.partnerModel.root.visible = false;
        if (this.partnerLabelSprite) this.partnerLabelSprite.visible = false;
      }
    }

    if (!this.partnerLabelSprite || this.partnerLabelName !== state.name || this.partnerLabelTag !== partnerTag) {
      if (this.partnerLabelSprite) {
        this.scene.remove(this.partnerLabelSprite);
        const mat = this.partnerLabelSprite.material as THREE.SpriteMaterial;
        mat.map?.dispose();
        mat.dispose();
      }
      this.partnerLabelName = state.name;
      this.partnerLabelTag = partnerTag;
      this.partnerLabelSprite = this.createPartnerLabelSprite(partnerTag, state.name, this.partnerCharAccentHex);
      this.partnerLabelSprite.position.set(this.partnerPos.x, this.partnerPos.y + 2.85, this.partnerPos.z);
      this.partnerLabelSprite.visible = this.partnerDeaths < COOP_MAX_DEATHS && state.hp > 0;
      this.scene.add(this.partnerLabelSprite);
    }
  }

  applyCoopSyncPacket(packet: CoopSyncPacket): void {
    if (this.disposed) return;
    if (packet.kind === 'kill') {
      for (const id of packet.ids) {
        this.remoteKilledIds.add(id);
        const target = this.enemies.find((e) => e.id === id);
        if (target) {
          this.killEnemy(target, true);
        }
      }
    } else if (packet.kind === 'dmg') {
      for (const entry of packet.entries) {
        if (this.remoteKilledIds.has(entry.id)) continue;
        const target = this.enemies.find((e) => e.id === entry.id);
        if (target) {
          this.damageEnemy(
            target,
            entry.dmg,
            entry.heavy ? 11 : 6,
            this.partnerPos,
            Boolean(entry.heavy),
            { fromRemote: true },
          );
        } else {
          const prev = this.remoteDamageDebt.get(entry.id);
          this.remoteDamageDebt.set(entry.id, {
            dmg: (prev?.dmg ?? 0) + entry.dmg,
            heavy: Boolean(prev?.heavy || entry.heavy),
          });
        }
      }
    } else if (packet.kind === 'post') {
      this.partnerPost = Math.max(this.partnerPost, packet.postNumber);
      if (this.isSpectating || this.isLocalDead) {
        this.syncPostProgressTo(packet.postNumber);
        this.showBanner(`Menonton di Pos ${packet.postNumber}`, '', 1.6);
      } else if (packet.postNumber > this.currentPost) {
        this.showBanner(`Rekan di Pos ${packet.postNumber}`, '', 1.6);
      }
    } else if (packet.kind === 'death') {
      this.partnerDeaths = Math.max(this.partnerDeaths, Math.min(COOP_MAX_DEATHS, packet.deaths));
      this.partnerPost = Math.max(this.partnerPost, packet.postNumber);
      const pName = this.partnerState?.name || 'Rekan';
      if (this.partnerDeaths >= COOP_MAX_DEATHS) {
        this.partnerDeadTemp = false;
        if (this.partnerModel) this.partnerModel.root.visible = false;
        if (this.partnerLabelSprite) this.partnerLabelSprite.visible = false;
        if (this.localDeaths >= COOP_MAX_DEATHS) {
          this.triggerCoopMissionFail(false);
        } else {
          this.showBanner(
            `${pName} Kehabisan Nyawa (${COOP_MAX_DEATHS}/${COOP_MAX_DEATHS})`,
            'Selesaikan misi agar bisa bangkit!',
            2.5,
          );
        }
      } else {
        this.partnerDeadTemp = true;
        if (this.partnerModel) this.partnerModel.root.visible = false;
        if (this.partnerLabelSprite) this.partnerLabelSprite.visible = false;
        if (this.isLocalDead) {
          this.bothDeadPending = true;
          this.showBanner('Keduanya Tumbang!', `Bangkit bersama di Pos ${this.lastDeathPost}...`, 2.0);
        } else {
          this.showBanner(`${pName} Gugur (${this.partnerDeaths}/${COOP_MAX_DEATHS})`, 'Segera bangkit di dekatmu', 1.8);
        }
      }
      this.emitHud();
    } else if (packet.kind === 'respawn') {
      this.partnerDeadTemp = false;
      this.partnerPost = Math.max(this.partnerPost, packet.postNumber);
      if (this.partnerModel && this.partnerDeaths < COOP_MAX_DEATHS) {
        this.partnerModel.root.visible = true;
        if (this.partnerLabelSprite) this.partnerLabelSprite.visible = true;
        this.spawnRing(this.partnerPos, 0x58d68d, 0.8, 6.2, 0.55);
        this.spawnParticles(this.partnerPos, 0xf0c96f, 14, 9, 1.1, 6);
      }
      this.emitHud();
    } else if (packet.kind === 'clear') {
      if (this.phase !== 'victory' && this.phase !== 'stage_clear') {
        this.isSpectating = false;
        this.isLocalDead = false;
        this.respawnTimer = 0;
        this.phase = packet.isFinalStage ? 'victory' : 'stage_clear';
        sfx.stopHeroMusic();
        sfx.victory();
        this.emitHud();
        this.callbacks.onStageClear({
          score: Math.max(this.score, packet.score),
          elapsed: packet.elapsed || this.elapsed,
          isFinalStage: packet.isFinalStage,
        });
      }
    } else if (packet.kind === 'fail') {
      this.triggerCoopMissionFail(false);
    } else if (packet.kind === 'restart') {
      this.callbacks.onCoopRestart?.();
    } else if (packet.kind === 'weapon') {
      this.partnerWeaponTier = clampWeaponTier(packet.tier);
      if (this.partnerModel && this.partnerCharId) {
        const charDef = getCharacterById(this.partnerCharId);
        setHeroWeaponTier(this.partnerModel, charDef.weaponStyle, charDef.colorAccent, this.partnerWeaponTier);
      }
    } else if (packet.kind === 'action' && this.partnerModel && !this.partnerDeadTemp && this.partnerDeaths < COOP_MAX_DEATHS) {
      if (packet.action === 'dash') {
        this.spawnParticles(this.partnerPos, 0xd8d0c0, 7, 4.5, 0.95, 1.5);
        this.spawnRing(this.partnerPos, 0x7dd3fc, 0.4, 2.8, 0.25);
      } else if (packet.action === 'jump') {
        this.spawnParticles(this.partnerPos, 0xd4c7a9, 5, 4, 0.7, 4);
      }
    }
  }

  private flushCoopSyncPackets(dt: number): void {
    if (!this.isCoopOnline || !this.callbacks.onCoopSyncEmit) return;
    this.coopSyncFlushTimer += dt;
    const hasKills = this.pendingEnemyKills.size > 0;
    const hasDmg = this.pendingEnemyDmg.size > 0;
    if (!hasKills && !hasDmg) return;
    if (!hasKills && this.coopSyncFlushTimer < 0.28) return;

    this.coopSyncFlushTimer = 0;
    if (hasKills) {
      const ids = Array.from(this.pendingEnemyKills);
      this.pendingEnemyKills.clear();
      this.callbacks.onCoopSyncEmit({ kind: 'kill', ids });
    }
    if (hasDmg) {
      const entries = Array.from(this.pendingEnemyDmg.entries()).map(([id, v]) => ({
        id,
        dmg: v.dmg,
        heavy: v.heavy,
      }));
      this.pendingEnemyDmg.clear();
      this.callbacks.onCoopSyncEmit({ kind: 'dmg', entries });
    }
  }

  private markCoopAction(action: CoopActionKind): void {
    this.coopActionSeq += 1;
    this.lastEmitAction = action;
    this.coopEmitDirty = true;
  }

  private handleResize = (): void => {
    const vv = window.visualViewport;
    const w = this.container.clientWidth || (vv ? vv.width : window.innerWidth);
    const h = this.container.clientHeight || (vv ? vv.height : window.innerHeight);
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    const rw = Math.round(w);
    const rh = Math.round(h);
    this.renderer.setSize(rw, rh);
    this.composer?.setSize(rw, rh);
    this.bloomPass?.resolution.set(rw, rh);
  };

  private handleBlur = (): void => {
    this.keys.clear();
    this.touchMove.x = 0;
    this.touchMove.y = 0;
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    const firstPress = !this.keys.has(e.code);
    this.keys.add(e.code);

    if (!firstPress || this.phase !== 'playing') return;
    sfx.unlock();
    if (e.code === 'Space') this.triggers.jump = true;
    if (e.code === 'KeyJ') this.triggers.attack = true;
    if (e.code === 'KeyK') this.triggers.shuriken = true; // Close-range Ninja Rush Flurry!
    if (e.code === 'KeyL') this.triggers.jutsu = true;
    if (e.code === 'KeyU') this.triggers.ultimate = true;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.triggers.dash = true;
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  setPaused(paused: boolean): void {
    if (this.pendingHadithPost !== null) return;
    if (this.phase === 'playing' && paused) {
      this.phase = 'paused';
      this.keys.clear();
      sfx.setMusicIntensity('ducked');
      this.emitHud();
    } else if (this.phase === 'paused' && !paused) {
      this.phase = 'playing';
      sfx.setMusicIntensity(this.currentPost === POST_COUNT ? 'boss' : 'battle');
      this.frameClock.getDelta();
      this.emitHud();
    }
  }

  setTouchMove(x: number, y: number): void {
    this.touchMove.x = THREE.MathUtils.clamp(x, -1, 1);
    this.touchMove.y = THREE.MathUtils.clamp(y, -1, 1);
  }

  triggerAction(action: keyof EngineActionTriggers): void {
    if (this.phase !== 'playing') return;
    sfx.unlock();
    this.triggers[action] = true;
  }

  private showBanner(text: string, sub: string, duration = 2.2): void {
    this.bannerText = text;
    this.bannerSub = sub;
    this.bannerTimer = duration;
  }

  private spawnParticles(pos: THREE.Vector3, colorHex: number, count: number, speed = 7, scale = 0.9, gravity = 12): void {
    if (this.gpuParticles) {
      _v3.set(pos.x, pos.y + 0.85, pos.z);
      const isElectric = this.character.element === 'kilat' && colorHex === this.character.colorAccent;
      this.gpuParticles.burst(_v3, colorHex, count, speed, scale, gravity, isElectric ? 1 : 0);
      return;
    }
    const cap = this.isSoftwareGl ? Math.min(count, 6) : count;
    for (let i = 0; i < cap; i++) {
      if (this.particles.length > 95) {
        const old = this.particles.shift()!;
        this.scene.remove(old.mesh);
        (old.mesh.material as THREE.Material).dispose();
      }
      const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.position.set(pos.x, pos.y + 0.85, pos.z);
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.45 + Math.random() * 0.85);
      const vel = new THREE.Vector3(Math.cos(a) * sp, 2 + Math.random() * 4.5, Math.sin(a) * sp);
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vel,
        life: 0.42 + Math.random() * 0.35,
        maxLife: 0.65,
        scale0: scale * (0.65 + Math.random() * 0.7),
        gravity,
      });
    }
  }

  private spawnRing(pos: THREE.Vector3, colorHex: number, startScale: number, endScale: number, duration = 0.45): void {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.0, 28), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(pos.x, getGroundHeightAt(pos.x, pos.z) + 0.14, pos.z);
    mesh.scale.setScalar(startScale);
    this.scene.add(mesh);
    this.rings.push({ mesh, life: duration, maxLife: duration, startScale, endScale });
  }

  private spawnPillar(x: number, z: number, colorHex: number, height = 4.4, duration = 1.1): void {
    const gy = getGroundHeightAt(x, z);
    const col = new THREE.Color(colorHex);
    const isWaterPillar = col.b > col.r * 1.15 && col.b > 0.35;
    const mat =
      isWaterPillar && this.waterNormalTex
        ? createAnimatedWaterPillarMaterial(
            colorHex,
            0x0b3a5c,
            this.waterNormalTex,
            this.graphicsQuality,
          )
        : new THREE.MeshStandardMaterial({
            color: colorHex,
            emissive: colorHex,
            emissiveIntensity: 0.88,
            roughness: 0.38,
            metalness: 0.22,
          });
    const mesh = new THREE.Mesh(this.pillarGeo, mat);
    mesh.position.set(x, gy - height * 0.5, z);
    mesh.scale.set(1, height / 4.4, 1);
    this.scene.add(mesh);
    this.pillars.push({ mesh, life: duration, maxLife: duration, targetY: gy + height * 0.42 });
    this.env?.triggerWaterRipple(x, z, 1.15);
  }

  private findNearestUnlockedEnemy(maxRange = 28): EnemyEntity | null {
    let best: EnemyEntity | null = null;
    let bestDist = maxRange;
    for (const e of this.enemies) {
      if (e.postNumber > this.currentPost) continue;
      const d = Math.hypot(e.pos.x - this.pPos.x, e.pos.z - this.pPos.z);
      if (d < bestDist) {
        bestDist = d;
        best = e;
      }
    }
    return best;
  }

  private damageEnemy(
    e: EnemyEntity,
    dmg: number,
    knockback: number,
    fromPos: THREE.Vector3,
    heavy = false,
    opts?: { fromRemote?: boolean },
  ): void {
    if (e.hp <= 0 || e.postNumber > this.currentPost) return;
    const fromRemote = Boolean(opts?.fromRemote);
    const weaponStats = getWeaponForTier(this.character.id, this.weaponTier);
    const scaledDmg = fromRemote
      ? Math.max(1, Math.round(dmg))
      : Math.max(
          1,
          Math.round(dmg * weaponStats.damageMult * this.damageBoost * (this.globalConfig.playerDamageMultiplier ?? 1)),
        );

    if (!fromRemote && this.isCoopOnline) {
      const prev = this.pendingEnemyDmg.get(e.id);
      this.pendingEnemyDmg.set(e.id, {
        dmg: (prev?.dmg ?? 0) + scaledDmg,
        heavy: Boolean(prev?.heavy || heavy),
      });
    }

    const isBoss = e.kind === 'boss' || e.kind === 'mini_boss';
    let hitArmor = false;
    if (isBoss && e.shield > 0) {
      hitArmor = true;
      const armorDmg = Math.round(scaledDmg * (heavy ? 1.45 : 0.9));
      const hpBleed = Math.round(scaledDmg * 0.22);
      e.shield = Math.max(0, e.shield - armorDmg);
      e.hp -= hpBleed;
      e.shieldFlash = 0.22;
      if (e.shield <= 0) {
        // Dramatic Armor Break!
        e.shieldRegenTimer = 15.0;
        e.state = 'stagger';
        e.stateTimer = 2.1;
        this.hitstop = Math.max(this.hitstop, fromRemote ? 0.04 : 0.09);
        this.shakeAmp = Math.max(this.shakeAmp, fromRemote ? 0.42 : 0.72);
        this.chromaticBurst = Math.max(this.chromaticBurst, 0.85);
        this.env?.triggerWaterRipple(e.pos.x, e.pos.z, 1.35);
        this.spawnRing(e.pos, 0x5ce1ff, 0.9, 6.2, 0.55);
        if (this.gpuParticles) {
          _v3.set(e.pos.x, e.pos.y + 1.3, e.pos.z);
          this.gpuParticles.burstShieldShatter(_v3, e.buffColor ?? 0x5ce1ff, 38, 1.3);
        } else {
          this.spawnParticles(e.pos, 0x5ce1ff, 20, 12, 1.3);
        }
        this.showBanner('Perisai Hancur!', '', 1.2);
      }
    } else {
      e.hp -= scaledDmg;
    }

    e.hitFlash = 0.14;
    if (!isBoss) {
      e.state = 'stagger';
      e.stateTimer = heavy ? 0.36 : 0.2;
    } else if (e.state !== 'windup' && e.shield <= 0) {
      e.stateTimer = Math.max(e.stateTimer, 0.1);
    }

    _v1.subVectors(e.pos, fromPos);
    _v1.y = 0;
    if (_v1.lengthSq() > 0.001) _v1.normalize();
    else _v1.set(Math.sin(this.pYaw), 0, Math.cos(this.pYaw));

    const kbResist = e.kind === 'boss' ? 0.16 : e.kind === 'mini_boss' ? 0.32 : 0.9;
    e.vel.x += _v1.x * knockback * kbResist;
    e.vel.z += _v1.z * knockback * kbResist;

    if (!fromRemote) {
      this.combo += 1;
      this.comboTimer = 3.6;
      this.score += Math.round(dmg * (1 + Math.min(this.combo, 30) * 0.06));
      this.pChakra = Math.min(this.pMaxChakra, this.pChakra + (heavy ? 7 : 4));
      sfx.hit(heavy);
    }

    const sparkCol = hitArmor
      ? 0x5ce1ff
      : fromRemote
        ? getCharacterById(this.partnerCharId || this.character.id).colorAccent
        : this.character.colorAccent;
    this.spawnParticles(e.pos, sparkCol, heavy ? 10 : 5, heavy ? 10.5 : 7.5, heavy ? 1.15 : 0.85);
    if (!hitArmor) {
      this.spawnParticles(e.pos, 0xffd27a, heavy ? 4 : 2, heavy ? 12 : 8.5, heavy ? 0.8 : 0.58);
    }
    if (!fromRemote) {
      if (heavy) {
        this.hitstop = Math.max(this.hitstop, 0.055);
        this.shakeAmp = Math.max(this.shakeAmp, 0.44);
      } else {
        this.shakeAmp = Math.max(this.shakeAmp, 0.18);
      }
    }

    if (e.hp <= 0) {
      this.killEnemy(e, fromRemote);
    }
  }

  private attachExternalModelToFighter(
    assetKey: ModelAssetKey,
    fighter: ArticulatedFighter,
    onAttach: (handle: LoadedModelHandle) => void,
    isStillActive: () => boolean,
  ): void {
    void tryLoadExternalModel(assetKey).then((handle) => {
      if (!handle) return;
      if (!isStillActive()) {
        handle.dispose();
        return;
      }
      // Sembunyikan tubuh prosedural sambil mempertahankan aura, perisai, bayangan kontak, dan hitbox
      const keepVisible = new Set<THREE.Object3D>([
        fighter.auraRing,
        fighter.shieldDome,
        fighter.shadowPlane,
      ]);
      if (fighter.effectGroup) {
        keepVisible.add(fighter.effectGroup);
      }
      for (const child of fighter.root.children) {
        if (!keepVisible.has(child)) {
          child.visible = false;
        }
      }
      fighter.root.add(handle.group);

      // Kumpulkan mesh .GLB untuk efek hit-flash & transparansi stealth
      const glbMeshes: THREE.Mesh[] = [];
      handle.group.traverse((obj) => {
        if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
          glbMeshes.push(obj);
        }
      });
      if (glbMeshes.length > 0) {
        fighter.hitMeshes = glbMeshes;
      }
      onAttach(handle);
    });
  }

  private disposeEnemyVisuals(root: THREE.Object3D): void {
    disposeObject3D(root, { skipSharedTextures: true });
  }

  private killEnemy(e: EnemyEntity, fromRemote = false): void {
    if (!this.enemies.some((x) => x.id === e.id)) return;
    if (this.isCoopOnline) {
      this.remoteKilledIds.add(e.id);
      if (!fromRemote) {
        this.pendingEnemyKills.add(e.id);
      }
    }
    this.spawnParticles(e.pos, 0xf0c96f, 16, 11, 1.3);
    this.spawnRing(e.pos, 0xf0c96f, 0.6, 3.6, 0.5);
    this.score +=
      e.kind === 'boss'
        ? 1600
        : e.kind === 'mini_boss'
          ? 750
          : e.kind === 'beast'
            ? 380
            : e.kind === 'elite'
              ? 240
              : 120;
    this.defeatedEnemiesAll += 1;
    const wave = this.postWaves.get(e.postNumber);
    const isBoss = e.kind === 'boss' || e.kind === 'mini_boss';
    if (wave) {
      wave.defeatedEntities += 1;
      if (isBoss) {
        wave.bossesAlive = Math.max(0, wave.bossesAlive - 1);
        wave.bossesDefeated += 1;
      }
    }

    e.externalModel?.dispose();
    e.externalModel = undefined;
    this.scene.remove(e.model.root);
    this.disposeEnemyVisuals(e.model.root);
    if (e.telegraphRing) {
      this.scene.remove(e.telegraphRing);
      e.telegraphRing.geometry.dispose();
      (e.telegraphRing.material as THREE.Material).dispose();
    }
    this.enemies = this.enemies.filter((x) => x.id !== e.id);

    // Reward killer with +3% HP recovery ONLY when defeating a Boss (soldiers no longer restore HP)
    if (isBoss && !fromRemote && !this.isLocalDead && !this.isSpectating && this.pHp > 0) {
      const healAmt = Math.max(1, Math.round(this.pMaxHp * 0.03));
      this.pHp = Math.min(this.pMaxHp, this.pHp + healAmt);
      this.spawnParticles(this.pPos, 0x58d68d, 14, 5.5, 0.85, 3);
      if (this.isCoopOnline) {
        this.coopEmitDirty = true;
      }
    }

    if (isBoss) {
      this.applyEnrageToPostGuards(e.postNumber);
      const remainingGuards =
        (wave?.remainingGuards ?? 0) +
        this.enemies.filter(
          (x) => x.postNumber === e.postNumber && x.kind !== 'boss' && x.kind !== 'mini_boss',
        ).length;
      this.hitstop = Math.max(this.hitstop, fromRemote ? 0.04 : 0.085);
      this.shakeAmp = Math.max(this.shakeAmp, fromRemote ? 0.4 : 0.72);
      this.bossDefeatGlow = 1.0;
      this.chromaticBurst = Math.max(this.chromaticBurst, 0.95);
      this.env?.triggerWaterRipple(e.pos.x, e.pos.z, 1.5);
      if (remainingGuards > 0) {
        const { dmgMult, hpMult } = this.getPostEnrageMultipliers(e.postNumber);
        const atkPct = Math.round((dmgMult - 1) * 100);
        const hpPct = Math.round((hpMult - 1) * 100);
        this.showBanner(
          'Raja Tumbang! Prajurit Murka!',
          `Serangan +${atkPct}% · Daya tahan +${hpPct}%`,
          2.2,
        );
      } else {
        this.showBanner('Raja Tumbang!', '', 1.3);
      }
    }

    // Check if current post is 100% cleared (no active enemies + no remaining wave reinforcements!)
    if (this.getRemainingForPost(this.currentPost) === 0) {
      this.onPostCleared(this.currentPost);
    }
  }

  private getPostEnrageMultipliers(postNumber: number): {
    level: number;
    dmgMult: number;
    hpMult: number;
  } {
    const wave = this.postWaves.get(postNumber);
    const level = wave?.bossesDefeated ?? 0;
    if (level <= 0) return { level: 0, dmgMult: 1, hpMult: 1 };
    const isCoopWave = (wave?.bossesToSpawn ?? 1) > 1;
    // Solo (1 boss/post): +35% attack & +40% durability once boss dies.
    // Online 2P (2 bosses/post): +25% attack & +30% durability per boss defeated (stacks up to +50% / +60%).
    const dmgStep = isCoopWave ? 0.25 : 0.35;
    const hpStep = isCoopWave ? 0.3 : 0.4;
    return {
      level,
      dmgMult: 1 + level * dmgStep,
      hpMult: 1 + level * hpStep,
    };
  }

  private applyEnrageToPostGuards(postNumber: number): void {
    const enrage = this.getPostEnrageMultipliers(postNumber);
    if (enrage.level <= 0) return;
    for (const g of this.enemies) {
      if (g.postNumber !== postNumber) continue;
      if (g.kind === 'boss' || g.kind === 'mini_boss') continue;
      if ((g.enragedLevel ?? 0) >= enrage.level) continue;
      const baseHp = g.baseMaxHp ?? g.maxHp;
      const baseDmg = g.baseDamage ?? g.damage;
      const newMaxHp = Math.max(g.maxHp, Math.round(baseHp * enrage.hpMult));
      const hpBonus = newMaxHp - g.maxHp;
      g.maxHp = newMaxHp;
      g.hp = Math.min(newMaxHp, g.hp + hpBonus);
      g.damage = Math.max(g.damage, Math.round(baseDmg * enrage.dmgMult));
      g.enragedLevel = enrage.level;
      this.spawnRing(g.pos, enrage.level >= 2 ? 0xff1e00 : 0xff5722, 0.5, 2.8, 0.45);
      this.spawnParticles(g.pos, 0xff4500, 6, 6, 0.9, 6);
    }
  }

  private spawnScroll(): void {
    if (this.scrollSpawned) return;
    this.scrollSpawned = true;
    const sz = getPostCenterZ(POST_COUNT);
    const sx = getPathCenterX(sz);
    this.scrollPos.set(sx, getGroundHeightAt(sx, sz), sz);
    this.scrollMesh = createScrollModel();
    this.scrollMesh.position.copy(this.scrollPos);
    this.scene.add(this.scrollMesh);
    sfx.scrollPickup();
    this.spawnRing(this.scrollPos, 0xf0c96f, 1.0, 12, 1.1);
    this.showBanner('Gulungan Muncul!', '', 1.8);
  }

  private damagePlayer(dmg: number, fromPos: THREE.Vector3): void {
    if (
      this.invulnTimer > 0 ||
      this.stealthTimer > 0 ||
      this.phase !== 'playing' ||
      this.isLocalDead ||
      this.isSpectating
    ) {
      return;
    }
    const realDmg = Math.max(
      2,
      Math.round(dmg * this.shieldFactor * (this.globalConfig.enemyDamageMultiplier ?? 1)),
    );
    this.pHp = Math.max(0, this.pHp - realDmg);
    this.invulnTimer = 0.52;
    this.pHitFlash = 0.18;
    this.shakeAmp = Math.max(this.shakeAmp, 0.35);
    sfx.playerHurt();

    _v1.subVectors(this.pPos, fromPos);
    _v1.y = 0;
    if (_v1.lengthSq() > 0.001) _v1.normalize();
    this.pVel.x += _v1.x * 7.5;
    this.pVel.z += _v1.z * 7.5;

    this.spawnParticles(this.pPos, 0xd43b3b, 8, 7, 0.85);
    this.markCoopAction('hurt');

    if (this.pHp <= 0) {
      if (!this.isCoopOnline) {
        this.phase = 'game_over';
        sfx.stopHeroMusic();
        sfx.defeat();
        this.emitHud();
        this.callbacks.onGameOver({ score: this.score, elapsed: this.elapsed });
        return;
      }

      // Online 2P Co-op: 3-death limit, respawn at living partner or last post on simultaneous death
      this.localDeaths = Math.min(COOP_MAX_DEATHS, this.localDeaths + 1);
      this.lastDeathPost = this.currentPost;
      this.keys.clear();
      this.touchMove.x = 0;
      this.touchMove.y = 0;
      this.buffTimer = 0;
      this.buffLabel = '';
      this.giantScale = 1;
      this.shieldFactor = 1;
      this.speedFactor = 1;
      this.damageBoost = 1;
      this.stealthTimer = 0;
      this.kilatChain = null;
      this.kilatSkyUlt = null;
      this.kilatLandingTimer = 0;
      this.agniBreathPoseTimer = 0;
      this.agniSusanooPoseTimer = 0;
      this.agniBreathDot = null;
      this.karsaSlamPoseTimer = 0;
      this.karsaRasengan = null;
      this.playerSwingTimer = 0;
      this.heroSkillVfx?.clearPending();
      this.playerModel.root.visible = false;
      this.spawnRing(this.pPos, 0xd43b3b, 0.6, 5.4, 0.55);
      this.spawnParticles(this.pPos, 0xd43b3b, 18, 10, 1.25);

      this.flushCoopSyncPackets(999);
      this.callbacks.onCoopSyncEmit?.({
        kind: 'death',
        deaths: this.localDeaths,
        postNumber: this.lastDeathPost,
      });
      this.coopEmitDirty = true;
      this.coopEmitTimer = 10;

      if (this.localDeaths >= COOP_MAX_DEATHS) {
        this.isSpectating = true;
        this.isLocalDead = false;
        this.respawnTimer = 0;
        if (this.partnerDeaths >= COOP_MAX_DEATHS) {
          this.triggerCoopMissionFail(true);
        } else {
          const pName = this.partnerState?.name || 'Rekan';
          this.showBanner(`Nyawa Habis (${COOP_MAX_DEATHS}/${COOP_MAX_DEATHS})!`, `Menonton ${pName}...`, 3.0);
          sfx.defeat();
          this.emitHud();
        }
      } else {
        this.isLocalDead = true;
        this.respawnTimer = 2.6;
        const partnerDeadNow =
          this.partnerDeadTemp ||
          (this.partnerState !== null && this.partnerState.hp <= 0) ||
          this.partnerDeaths >= COOP_MAX_DEATHS;
        if (this.partnerDeadTemp || (this.partnerState !== null && this.partnerState.hp <= 0 && this.partnerDeaths < COOP_MAX_DEATHS)) {
          this.bothDeadPending = true;
          this.showBanner('Keduanya Tumbang!', `Bangkit bersama di Pos ${this.lastDeathPost}...`, 2.6);
        } else if (partnerDeadNow) {
          this.showBanner(
            `Gugur (${this.localDeaths}/${COOP_MAX_DEATHS})`,
            `Bangkit di Pos ${this.lastDeathPost}...`,
            2.6,
          );
        } else {
          this.showBanner(
            `Gugur (${this.localDeaths}/${COOP_MAX_DEATHS})`,
            'Bangkit di dekat rekan...',
            2.6,
          );
        }
        this.emitHud();
      }
    }
  }

  private clampPlayerBounds(): void {
    const bounds = getWorldXBoundsAtZ(this.pPos.z);
    this.pPos.x = THREE.MathUtils.clamp(this.pPos.x, bounds.minX + 1.3, bounds.maxX - 1.3);
    this.pPos.z = Math.min(FIELD_SOUTH_Z - 1.0, this.pPos.z);

    // Locked north post barrier blocks advancing PAST currentPost while currentPost still has enemies or awaits Hadith unlock!
    const remaining = this.getRemainingForPost(this.currentPost);
    if (this.currentPost < POST_COUNT && remaining > 0) {
      const barrierZ = getPostNorthZ(this.currentPost) + 1.65;
      if (this.pPos.z < barrierZ) {
        this.pPos.z = barrierZ;
        if (this.pVel.z < 0) this.pVel.z = 0;
        if (this.blockedWarnCooldown <= 0) {
          this.blockedWarnCooldown = 2.0;
          this.spawnParticles(
            new THREE.Vector3(this.pPos.x, getGroundHeightAt(this.pPos.x, barrierZ) + 0.9, barrierZ - 0.8),
            0xff6b57,
            6,
            4.5,
            0.85,
            4,
          );
          this.showBanner(`Penghalang Pos ${this.currentPost}`, `Kalahkan ${remaining} musuh untuk lanjut`, 1.2);
        }
      }
    } else {
      this.pPos.z = Math.max(FIELD_NORTH_Z + 1.8, this.pPos.z);
    }
  }

  /** Ultimate Ninja Storm 4-hit melee weapon/fist combo (J) */
  private doMeleeAttack(): void {
    if (this.attackTimer > 0) return;
    const step = this.attackStep;
    this.attackStep = (this.attackStep + 1) % 4;
    this.attackTimer = step === 3 ? 0.36 : 0.19;
    this.attackResetTimer = 0.95;

    const target = this.findNearestUnlockedEnemy(8.5);
    if (target) {
      this.pYaw = Math.atan2(target.pos.x - this.pPos.x, target.pos.z - this.pPos.z);
    }

    const lunge = step === 3 ? 12.5 : 6.8;
    this.pVel.x = Math.sin(this.pYaw) * lunge;
    this.pVel.z = Math.cos(this.pYaw) * lunge;

    const weaponStats = getWeaponForTier(this.character.id, this.weaponTier);
    this.playerSwingDuration = step === 3 ? 0.36 : 0.26;
    this.playerSwingTimer = this.playerSwingDuration;
    this.playerSwingKind = getAttackMotionKind(this.playerWeaponFamily, step, step === 3);
    this.playerSwingTrailDone = false;
    this.playerSwingShakeDone = false;

    sfx.slash(step % 3);
    this.markCoopAction('attack');
    _v3.set(
      this.pPos.x + Math.sin(this.pYaw) * 1.35,
      this.pPos.y + 1.15,
      this.pPos.z + Math.cos(this.pYaw) * 1.35,
    );
    this.spawnParticles(
      _v3,
      step === 3 ? 0xffcf6e : this.character.colorAccent,
      step === 3 ? 6 : 4,
      step === 3 ? 7.5 : 5.5,
      step === 3 ? 0.82 : 0.6,
      4,
    );

    const baseDmg = 24 + Math.round(this.character.stats.attack * 0.28);
    const dmg = Math.round(baseDmg * (step === 3 ? 1.72 : 1.0 + step * 0.12) * (this.giantScale > 1.2 ? 1.65 : 1));
    const range = (step === 3 ? 5.2 : 4.2) * (this.giantScale > 1.2 ? 1.55 : 1) * weaponStats.rangeMult;

    for (const e of [...this.enemies]) {
      if (e.postNumber > this.currentPost) continue;
      if (Math.hypot(e.pos.x - this.pPos.x, e.pos.z - this.pPos.z) <= range + e.radius) {
        this.damageEnemy(e, dmg, step === 3 ? 15 : 7, this.pPos, step === 3);
      }
    }
  }

  /** Ninja Rush Tackle / Heavy Close-Range Flurry (K) — NO ranged gun/shuriken! */
  private doRushStrike(): void {
    if (this.cdRush > 0) return;
    this.cdRush = 1.15;
    this.rushActiveTimer = 0.26;
    this.invulnTimer = Math.max(this.invulnTimer, 0.24);
    this.playerSwingDuration = 0.26;
    this.playerSwingTimer = 0.26;
    this.playerSwingKind = 'thrust';
    this.playerSwingTrailDone = false;
    this.playerSwingShakeDone = false;

    const target = this.findNearestUnlockedEnemy(16);
    if (target) {
      this.pYaw = Math.atan2(target.pos.x - this.pPos.x, target.pos.z - this.pPos.z);
    }
    this.dashDir.set(Math.sin(this.pYaw), 0, Math.cos(this.pYaw));
    sfx.slash(2);
    this.markCoopAction('rush');
    this.spawnRing(this.pPos, this.character.colorAccent, 0.5, 3.6, 0.3);
    this.spawnParticles(this.pPos, 0xf0c96f, 8, 9, 1.0);

    // Rapid close-range strike hit box around player path & arrival
    const weaponStats = getWeaponForTier(this.character.id, this.weaponTier);
    const dmg = 34 + Math.round(this.character.stats.attack * 0.36);
    const rushRadius = 6.2 * weaponStats.rangeMult;
    for (const e of [...this.enemies]) {
      if (e.postNumber > this.currentPost) continue;
      if (Math.hypot(e.pos.x - this.pPos.x, e.pos.z - this.pPos.z) <= rushRadius + e.radius) {
        this.damageEnemy(e, dmg, 12, this.pPos, true);
      }
    }
  }

  private doDash(): void {
    if (this.cdDash > 0) return;
    this.cdDash = 0.65;
    this.dashTimer = 0.2;
    this.invulnTimer = Math.max(this.invulnTimer, 0.28);
    this.dashDir.set(Math.sin(this.pYaw), 0, Math.cos(this.pYaw));
    this.spawnParticles(this.pPos, 0xd8d0c0, 7, 4.5, 0.95, 1.5);
    if (this.isCoopOnline) {
      this.callbacks.onCoopSyncEmit?.({ kind: 'action', action: 'dash' });
    }
    sfx.dash();
  }

  private doJutsu(): void {
    const sk = resolveCharacterSkill(this.character, this.globalConfig);
    if (this.cdJutsu > 0 || this.pChakra < sk.jutsuChakra) return;
    this.cdJutsu = sk.jutsuCooldown;
    this.pChakra -= sk.jutsuChakra;
    sfx.jutsu(this.character.element);
    this.markCoopAction('jutsu');
    this.shakeAmp = Math.max(this.shakeAmp, 0.5);

    const el = this.character.element;
    const accent = this.character.colorAccent;
    const dmgMult = sk.jutsuDamageMult;
    const radMult = sk.jutsuRadiusMult;
    const power = Math.round((56 + Math.round(this.character.stats.chakra * 0.52)) * dmgMult);
    const unlocked = () => this.enemies.filter((e) => e.postNumber <= this.currentPost);

    if (el !== 'kilat' && el !== 'bayangan') {
      const fxRange = 12 * radMult;
      const fxTargets = unlocked()
        .filter((e) => e.hp > 0 && Math.hypot(e.pos.x - this.pPos.x, e.pos.z - this.pPos.z) <= fxRange)
        .map((e) => e.pos.clone());
      executeHeroSkillVFX(this.heroSkillVfx, this.character, this.pPos, this.pYaw, fxTargets, {
        radMult,
        scale: this.giantScale,
      });
    }

    if (el === 'api') {
      // Semburan Bara Merapi: pose segel & semburan kerucut api multi-hit (DOT 4 tick ~0.72s)
      const totalDmg = power + Math.round(18 * dmgMult);
      const tickDmg = Math.max(1, Math.round(totalDmg / 4));
      this.agniBreathPoseTimer = 0.72;
      this.pVel.x *= 0.25;
      this.pVel.z *= 0.25;
      this.applyAgniBreathTick(tickDmg, radMult);
      this.agniBreathDot = {
        ticksLeft: 3,
        timer: 0.18,
        tickDmg,
        radMult,
      };
    } else if (el === 'tanah') {
      this.pVel.y = Math.max(this.pVel.y, 4.2); // lompatan kecil sebelum hentakan seismik
      for (const e of unlocked()) {
        if (Math.hypot(e.pos.x - this.pPos.x, e.pos.z - this.pPos.z) < 10.2 * radMult) {
          this.damageEnemy(e, power + Math.round(12 * dmgMult), 18, this.pPos, true);
        }
      }
    } else if (el === 'air') {
      this.pHp = Math.min(this.pMaxHp, this.pHp + Math.round(38 * Math.max(0.5, dmgMult)));
      for (const e of unlocked()) {
        if (Math.hypot(e.pos.x - this.pPos.x, e.pos.z - this.pPos.z) < 9.8 * radMult) {
          this.damageEnemy(e, power, 18, this.pPos, true);
        }
      }
    } else if (el === 'udara') {
      for (const e of unlocked()) {
        if (Math.hypot(e.pos.x - this.pPos.x, e.pos.z - this.pPos.z) < 11.5 * radMult) {
          this.damageEnemy(e, power + Math.round(6 * dmgMult), 24, this.pPos, true);
        }
      }
    } else if (el === 'kilat') {
      // Kilat Hiraishin: serangan berantai teleportasi kilat antar musuh (0.095 dtk/lompatan)
      const chainRange = 20 * radMult;
      const pool = unlocked().filter(
        (e) => e.hp > 0 && Math.hypot(e.pos.x - this.pPos.x, e.pos.z - this.pPos.z) <= chainRange,
      );
      const orderedIds: number[] = [];
      let curX = this.pPos.x;
      let curZ = this.pPos.z;
      const maxHops = 8;
      while (pool.length > 0 && orderedIds.length < maxHops) {
        let bestIdx = 0;
        let bestD = Infinity;
        for (let i = 0; i < pool.length; i++) {
          const d = Math.hypot(pool[i].pos.x - curX, pool[i].pos.z - curZ);
          if (d < bestD) {
            bestD = d;
            bestIdx = i;
          }
        }
        const picked = pool.splice(bestIdx, 1)[0];
        orderedIds.push(picked.id);
        curX = picked.pos.x;
        curZ = picked.pos.z;
      }

      const startPos = this.pPos.clone();
      const hopDmg = power + Math.round(20 * dmgMult);

      // Titik awal lenyap menjadi kilat + tinggalkan afterimage
      this.playerModel.root.visible = false;
      this.kilatVfx.spawnAfterimage(startPos, this.pYaw, false, this.giantScale, 0.34);
      this.kilatVfx.spawnSparkBurst(startPos, 8, 9.5, 0x38bdf8, 0.28);
      this.kilatVfx.spawnShockwaveRing(
        startPos,
        getGroundHeightAt(startPos.x, startPos.z),
        0x38bdf8,
        0.4,
        3.2 * radMult,
        0.26,
        true,
      );

      if (orderedIds.length > 0) {
        this.invulnTimer = Math.max(this.invulnTimer, orderedIds.length * 0.1 + 0.22);
        this.kilatChain = {
          targetIds: orderedIds,
          hopIndex: 0,
          hopTimer: 0,
          hopInterval: 0.095,
          hopDmg,
          prevPos: startPos,
          lastEnemyPos: null,
          fallbackEnd: null,
          radMult,
        };
        this.advanceKilatChainHop();
      } else {
        // Tidak ada musuh di sekitar: blink kilat cepat ke depan
        const dist = 7.5 * radMult;
        const fx = startPos.x + Math.sin(this.pYaw) * dist;
        const fz = startPos.z + Math.cos(this.pYaw) * dist;
        const fallbackEnd = new THREE.Vector3(fx, getGroundHeightAt(fx, fz), fz);
        this.invulnTimer = Math.max(this.invulnTimer, 0.28);
        this.kilatChain = {
          targetIds: [],
          hopIndex: 0,
          hopTimer: 0.1,
          hopInterval: 0.1,
          hopDmg,
          prevPos: startPos,
          lastEnemyPos: null,
          fallbackEnd,
          radMult,
        };
        this.kilatVfx.spawnChainBolt(startPos, fallbackEnd, 0.28);
        this.pPos.copy(fallbackEnd);
        this.clampPlayerBounds();
        this.pPos.y = getGroundHeightAt(this.pPos.x, this.pPos.z);
        this.kilatVfx.spawnShockwaveRing(this.pPos, this.pPos.y, 0xfacc15, 0.4, 3.8 * radMult, 0.28, true);
        sfx.dash();
      }
    } else if (el === 'besi') {
      this.shieldFactor = 0.34;
      this.buffLabel = 'Perisai Baja';
      this.buffTimer = 6.5;
      for (const e of unlocked()) {
        if (Math.hypot(e.pos.x - this.pPos.x, e.pos.z - this.pPos.z) < 8.8 * radMult) {
          this.damageEnemy(e, power + Math.round(10 * dmgMult), 18, this.pPos, true);
        }
      }
    } else if (el === 'daun') {
      // Melee leaf cyclone slam around player (no ranged gun spam!)
      for (const e of unlocked()) {
        if (Math.hypot(e.pos.x - this.pPos.x, e.pos.z - this.pPos.z) < 11.0 * radMult) {
          e.snareTimer = 2.8;
          this.damageEnemy(e, power + Math.round(12 * dmgMult), 12, this.pPos, true);
        }
      }
    } else if (el === 'bayangan') {
      this.stealthTimer = 2.6;
      this.buffLabel = 'Menghilang';
      this.buffTimer = 2.6;
      const spawnedClone = this.spawnShadowClone(this.clones.length, Math.max(1, this.clones.length + 1));
      spawnedClone.rasenganPoseTimer = 0.56;
      const fxTargets = unlocked()
        .filter((e) => e.hp > 0 && Math.hypot(e.pos.x - this.pPos.x, e.pos.z - this.pPos.z) <= 12 * radMult)
        .map((e) => e.pos.clone());
      executeHeroSkillVFX(this.heroSkillVfx, this.character, this.pPos, this.pYaw, fxTargets, {
        radMult,
        scale: this.giantScale,
        clonePos: spawnedClone.pos.clone(),
      });
      this.pVel.x *= 0.2;
      this.pVel.z *= 0.2;
      this.karsaSlamPoseTimer = 0.56;
      const impactX = this.pPos.x + Math.sin(this.pYaw) * 1.15 * this.giantScale;
      const impactZ = this.pPos.z + Math.cos(this.pYaw) * 1.15 * this.giantScale;
      this.karsaRasengan = {
        elapsed: 0,
        hopped: false,
        impacted: false,
        center: new THREE.Vector3(impactX, getGroundHeightAt(impactX, impactZ), impactZ),
        radius: 9.2 * radMult,
        dmg: power + Math.round(16 * dmgMult),
      };
    } else if (el === 'raksasa') {
      this.giantScale = 1.62;
      this.buffLabel = 'Amukan Raksasa';
      this.buffTimer = 7.0;
      this.pVel.y = Math.max(this.pVel.y, 4.5); // lompatan kecil sebelum hentakan gada
      for (const e of unlocked()) {
        if (Math.hypot(e.pos.x - this.pPos.x, e.pos.z - this.pPos.z) < 9.5 * radMult) {
          this.damageEnemy(e, power + Math.round(18 * dmgMult), 22, this.pPos, true);
        }
      }
    } else if (el === 'kayu') {
      for (const e of unlocked()) {
        if (Math.hypot(e.pos.x - this.pPos.x, e.pos.z - this.pPos.z) < 10.5 * radMult) {
          e.snareTimer = 3.4;
          this.damageEnemy(e, power + Math.round(4 * dmgMult), 12, this.pPos, true);
        }
      }
    }
  }

  private doUltimate(): void {
    const sk = resolveCharacterSkill(this.character, this.globalConfig);
    if (this.cdUltimate > 0 || this.pChakra < sk.ultimateChakra) return;
    this.cdUltimate = sk.ultimateCooldown;
    this.pChakra -= sk.ultimateChakra;
    this.cameraZoomTimer = 0.9;
    this.shakeAmp = Math.max(this.shakeAmp, 0.34);
    sfx.ultimate(this.character.element);
    this.markCoopAction('ultimate');
    this.showBanner(sk.ultimateName, '', 1.6);

    const el = this.character.element;
    const dmgMult = sk.ultimateDamageMult;
    const radMult = sk.ultimateRadiusMult;
    const baseDmg = Math.round((135 + Math.round(this.character.stats.chakra * 1.1)) * dmgMult);
    const center = this.pPos.clone();

    if (el === 'kilat') {
      // Kilat Jaya — Murka Petir Langit: tetap utuh tanpa diubah
      this.speedFactor = 1.6;
      this.damageBoost = 1.25;
      this.buffLabel = 'Aura Halintar';
      this.buffTimer = 9.5;
      this.hitstop = 0;
      this.shakeAmp = Math.max(this.shakeAmp, 0.32);

      const ultRadius = 13.5 * radMult;
      const focusEnemy = this.findNearestUnlockedEnemy(22 * radMult);
      const strikeCenter = focusEnemy
        ? new THREE.Vector3(focusEnemy.pos.x, getGroundHeightAt(focusEnemy.pos.x, focusEnemy.pos.z), focusEnemy.pos.z)
        : new THREE.Vector3(this.pPos.x, getGroundHeightAt(this.pPos.x, this.pPos.z), this.pPos.z);

      this.kilatVfx.spawnSkyStrikeIndicator(strikeCenter, strikeCenter.y, ultRadius, 0.25);
      this.kilatSkyUlt = {
        center: strikeCenter,
        groundY: strikeCenter.y,
        radius: ultRadius,
        timer: 0.25,
        dmg: baseDmg + Math.round(30 * dmgMult),
        radMult,
      };
      return;
    }

    // Hindari jeda sebelum antisipasi 0.25 dtk agar indikator tanah mulus
    this.hitstop = 0;

    let ultRadius = 22 * radMult;
    let applyImpact: () => void = () => {};

    switch (el) {
      case 'api': {
        this.damageBoost = 1.45;
        this.buffLabel = 'Murka Merapi';
        this.buffTimer = 8.5;
        this.agniSusanooPoseTimer = 0.38;
        this.shakeAmp = Math.max(this.shakeAmp, 0.24);
        ultRadius = 22 * radMult;
        applyImpact = () => {
          for (const e of [...this.enemies.filter((x) => x.postNumber <= this.currentPost)]) {
            if (Math.hypot(e.pos.x - center.x, e.pos.z - center.z) < ultRadius) {
              this.damageEnemy(e, baseDmg + Math.round(35 * dmgMult), 24, center, true);
            }
          }
        };
        break;
      }

      case 'tanah': {
        this.shieldFactor = 0.42;
        this.buffLabel = 'Puncak Cadas';
        this.buffTimer = 9.0;
        ultRadius = 21 * radMult;
        applyImpact = () => {
          for (const e of [...this.enemies.filter((x) => x.postNumber <= this.currentPost)]) {
            if (Math.hypot(e.pos.x - center.x, e.pos.z - center.z) < ultRadius) {
              e.state = 'stagger';
              e.stateTimer = Math.max(e.stateTimer, 2.2);
              this.damageEnemy(e, baseDmg + Math.round(25 * dmgMult), 28, center, true);
            }
          }
        };
        break;
      }

      case 'air': {
        const healAmt = Math.round(this.pMaxHp * Math.min(0.85, 0.35 * Math.max(0.5, dmgMult)));
        this.pHp = Math.min(this.pMaxHp, this.pHp + healAmt);
        this.buffLabel = 'Restorasi Samudra';
        this.buffTimer = 5.5;
        ultRadius = 24 * radMult;
        applyImpact = () => {
          for (const e of [...this.enemies.filter((x) => x.postNumber <= this.currentPost)]) {
            if (Math.hypot(e.pos.x - center.x, e.pos.z - center.z) < ultRadius) {
              this.damageEnemy(e, baseDmg + Math.round(10 * dmgMult), 34, center, true);
            }
          }
        };
        break;
      }

      case 'udara': {
        this.speedFactor = 1.42;
        this.buffLabel = 'Topan Langit';
        this.buffTimer = 9.0;
        ultRadius = 23 * radMult;
        applyImpact = () => {
          for (const e of [...this.enemies.filter((x) => x.postNumber <= this.currentPost)]) {
            if (Math.hypot(e.pos.x - center.x, e.pos.z - center.z) < ultRadius) {
              e.vel.y = 10.5;
              e.state = 'stagger';
              e.stateTimer = Math.max(e.stateTimer, 1.8);
              this.damageEnemy(e, baseDmg + Math.round(18 * dmgMult), 26, center, true);
            }
          }
        };
        break;
      }

      case 'besi': {
        this.shieldFactor = 0.25;
        this.buffLabel = 'Zirah Emas';
        this.buffTimer = 10.5;
        ultRadius = 20 * radMult;
        applyImpact = () => {
          for (const e of [...this.enemies.filter((x) => x.postNumber <= this.currentPost)]) {
            if (Math.hypot(e.pos.x - center.x, e.pos.z - center.z) < ultRadius) {
              e.state = 'stagger';
              e.stateTimer = Math.max(e.stateTimer, 2.0);
              this.damageEnemy(e, baseDmg + Math.round(28 * dmgMult), 30, center, true);
            }
          }
        };
        break;
      }

      case 'daun': {
        this.pHp = Math.min(this.pMaxHp, this.pHp + Math.round(this.pMaxHp * Math.min(0.6, 0.18 * Math.max(0.5, dmgMult))));
        this.speedFactor = 1.25;
        this.buffLabel = 'Lilitan Alam';
        this.buffTimer = 7.5;
        ultRadius = 22 * radMult;
        applyImpact = () => {
          for (const e of [...this.enemies.filter((x) => x.postNumber <= this.currentPost)]) {
            if (Math.hypot(e.pos.x - center.x, e.pos.z - center.z) < ultRadius) {
              e.snareTimer = 4.6;
              this.damageEnemy(e, baseDmg + Math.round(16 * dmgMult), 16, center, true);
            }
          }
        };
        break;
      }

      case 'bayangan': {
        this.stealthTimer = 3.8;
        this.damageBoost = 1.3;
        this.spawnShadowClone(0, 3);
        this.spawnShadowClone(1, 3);
        this.spawnShadowClone(2, 3);
        this.buffLabel = 'Gerhana Kembar';
        this.buffTimer = 8.0;
        ultRadius = 20 * radMult;
        applyImpact = () => {
          for (const e of [...this.enemies.filter((x) => x.postNumber <= this.currentPost)]) {
            if (Math.hypot(e.pos.x - center.x, e.pos.z - center.z) < ultRadius) {
              this.damageEnemy(e, baseDmg + Math.round(24 * dmgMult), 20, center, true);
            }
          }
        };
        break;
      }

      case 'raksasa': {
        this.giantScale = 2.05;
        this.shieldFactor = 0.6;
        this.buffLabel = 'Wujud Raksasa';
        this.buffTimer = 11.0;
        ultRadius = 22 * radMult;
        applyImpact = () => {
          for (const e of [...this.enemies.filter((x) => x.postNumber <= this.currentPost)]) {
            if (Math.hypot(e.pos.x - center.x, e.pos.z - center.z) < ultRadius) {
              this.damageEnemy(e, baseDmg + Math.round(40 * dmgMult), 32, center, true);
            }
          }
        };
        break;
      }

      case 'kayu':
      default: {
        this.shieldFactor = 0.52;
        this.buffLabel = 'Benteng Rimba';
        this.buffTimer = 8.5;
        ultRadius = 22 * radMult;
        applyImpact = () => {
          for (const e of [...this.enemies.filter((x) => x.postNumber <= this.currentPost)]) {
            if (Math.hypot(e.pos.x - center.x, e.pos.z - center.z) < ultRadius) {
              e.snareTimer = 4.4;
              this.damageEnemy(e, baseDmg + Math.round(20 * dmgMult), 16, center, true);
            }
          }
        };
        break;
      }
    }

    executeHeroUltimateVFX(
      this.heroSkillVfx,
      this.character,
      center,
      ultRadius,
      () => {
        this.hitstop = Math.max(this.hitstop, 0.065);
        this.shakeAmp = Math.max(this.shakeAmp, 0.98);
        sfx.hit(true);
        applyImpact();
      },
      { radMult, scale: this.giantScale, yaw: this.pYaw, origin: this.pPos.clone() },
    );
  }

  private applyAgniBreathTick(tickDmg: number, radMult: number): void {
    const fx = Math.sin(this.pYaw);
    const fz = Math.cos(this.pYaw);
    const coneLen = 6.5 * radMult;
    const closeRadius = 2.6 * radMult;
    let hitAny = false;
    for (const e of [...this.enemies]) {
      if (e.hp <= 0 || e.postNumber > this.currentPost) continue;
      const dx = e.pos.x - this.pPos.x;
      const dz = e.pos.z - this.pPos.z;
      const dist = Math.hypot(dx, dz);
      const inCloseRange = dist <= closeRadius;
      const inCone =
        dist <= coneLen &&
        dist > 0.001 &&
        (dx / dist) * fx + (dz / dist) * fz >= 0.68;
      if (inCloseRange || inCone) {
        this.damageEnemy(e, tickDmg, 6, this.pPos, false);
        this.spawnParticles(e.pos, 0xff9e2c, 4, 6.5, 1.0, 4);
        hitAny = true;
      }
    }
    if (hitAny) {
      this.shakeAmp = Math.max(this.shakeAmp, 0.14);
    }
  }

  private spawnShadowClone(spreadIndex = 0, spreadTotal = 1): ShadowClone {
    return this.spawnShadowCloneFor(this.character, this.pPos, this.pYaw, false, spreadIndex, spreadTotal);
  }

  private spawnShadowCloneFor(
    charDef: CharacterDefinition,
    origin: THREE.Vector3,
    yaw: number,
    isPartner: boolean,
    spreadIndex = 0,
    spreadTotal = 1,
  ): ShadowClone {
    const model = createHeroModel(charDef, 0, this.graphicsQuality);
    model.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
        obj.material = obj.material.clone();
        obj.material.transparent = true;
        obj.material.opacity = 0.58;
      }
    });
    const angle =
      spreadTotal > 1
        ? yaw + (spreadIndex / spreadTotal) * Math.PI * 2
        : yaw + (Math.random() > 0.5 ? 1 : -1) * (0.9 + Math.random() * 0.6);
    const radius = spreadTotal > 1 ? 2.6 : 1.9;
    const pos = origin.clone().add(new THREE.Vector3(Math.sin(angle) * radius, 0, Math.cos(angle) * radius));
    const list = isPartner ? this.partnerClones : this.clones;
    const takenIds = new Set<number>();
    for (const existing of list) {
      if (existing.targetId !== null) takenIds.add(existing.targetId);
    }
    const initialTarget = this.findDistinctUnlockedEnemyForClone(pos, takenIds, 32);
    const initialYaw = initialTarget
      ? Math.atan2(initialTarget.pos.x - pos.x, initialTarget.pos.z - pos.z)
      : angle;
    pos.y = getGroundHeightAt(pos.x, pos.z);
    model.root.position.copy(pos);
    model.root.rotation.y = initialYaw;
    this.scene.add(model.root);
    const clone: ShadowClone = {
      model,
      pos,
      yaw: initialYaw,
      life: 9.0,
      attackTimer: 0.4,
      targetId: initialTarget?.id ?? null,
      weaponFamily: getHeroWeaponFamily(charDef.weaponStyle),
      comboIdx: 0,
      swingTimer: 0,
      swingDuration: 0.25,
      swingKind: 'diag_down',
      swingTrailDone: false,
      accentColor: charDef.colorAccent,
    };
    list.push(clone);
    return clone;
  }

  private findDistinctUnlockedEnemyForClone(
    fromPos: THREE.Vector3,
    takenIds: Set<number>,
    maxRange = 32,
  ): EnemyEntity | null {
    let bestUnique: EnemyEntity | null = null;
    let bestUniqueDist = maxRange;
    let bestAny: EnemyEntity | null = null;
    let bestAnyDist = maxRange;

    for (const e of this.enemies) {
      if (e.hp <= 0 || e.postNumber > this.currentPost) continue;
      const d = Math.hypot(e.pos.x - fromPos.x, e.pos.z - fromPos.z);
      if (d < bestAnyDist) {
        bestAnyDist = d;
        bestAny = e;
      }
      if (!takenIds.has(e.id) && d < bestUniqueDist) {
        bestUniqueDist = d;
        bestUnique = e;
      }
    }
    return bestUnique ?? bestAny;
  }

  private updateShadowClones(clones: ShadowClone[], dealDamage: boolean, dt: number): void {
    for (let i = clones.length - 1; i >= 0; i--) {
      const c = clones[i];
      c.life -= dt;
      if (c.life <= 0) {
        this.scene.remove(c.model.root);
        this.disposeEnemyVisuals(c.model.root);
        clones.splice(i, 1);
        continue;
      }
    }

    // Pass 1: keep valid, living, unlocked unique target reservations so clones don't flicker
    const takenIds = new Set<number>();
    const activeTargets = new Map<ShadowClone, EnemyEntity>();
    for (const c of clones) {
      if (c.targetId === null || takenIds.has(c.targetId)) {
        c.targetId = null;
        continue;
      }
      const existing = this.enemies.find(
        (e) => e.id === c.targetId && e.hp > 0 && e.postNumber <= this.currentPost,
      );
      if (existing) {
        takenIds.add(existing.id);
        activeTargets.set(c, existing);
      } else {
        c.targetId = null;
      }
    }

    // Pass 2: assign remaining clones to DIFFERENT nearest unlocked enemies (fallback to nearest only if fewer enemies exist)
    for (const c of clones) {
      if (activeTargets.has(c)) continue;
      const next = this.findDistinctUnlockedEnemyForClone(c.pos, takenIds, 32);
      if (next) {
        c.targetId = next.id;
        activeTargets.set(c, next);
        if (!takenIds.has(next.id)) {
          takenIds.add(next.id);
        }
      }
    }

    // Pass 3: move, gently separate clones, and attack
    for (const c of clones) {
      if (c.rasenganPoseTimer && c.rasenganPoseTimer > 0) {
        c.rasenganPoseTimer = Math.max(0, c.rasenganPoseTimer - dt);
        c.pos.y = getGroundHeightAt(c.pos.x, c.pos.z);
        c.model.root.position.copy(c.pos);
        c.model.root.rotation.y = c.yaw;
        const forming = c.rasenganPoseTimer > 0.24;
        if (forming) {
          c.model.legL.rotation.x = -0.24;
          c.model.legR.rotation.x = 0.22;
          c.model.armR.rotation.set(-1.35, -0.22, -0.18);
          c.model.armL.rotation.set(-1.05, 0.45, 0.22);
          if (c.model.upperBody) c.model.upperBody.rotation.set(0.16, -0.15, 0);
          c.model.head.rotation.set(0.08, 0, 0);
          c.model.body.position.y = 0.88;
        } else {
          const sp = 1 - c.rasenganPoseTimer / 0.24;
          c.model.legL.rotation.x = -0.45 * sp;
          c.model.legR.rotation.x = 0.42 * sp;
          c.model.armR.rotation.set(-0.35 + sp * 0.48, -0.1, -0.15);
          c.model.armL.rotation.set(0.65 * sp, 0, 0.35);
          if (c.model.upperBody) c.model.upperBody.rotation.set(0.42 * sp, 0, 0);
          c.model.head.rotation.set(0.24 * sp, 0, 0);
          c.model.body.position.y = 0.95 - 0.16 * sp;
        }
        c.model.sash.rotation.x = 0.56 + Math.sin(this.clockTime * 18) * 0.18;
        continue;
      }

      c.attackTimer -= dt;
      const target = activeTargets.get(c) ?? null;
      let moving = false;
      if (target) {
        const dx = target.pos.x - c.pos.x;
        const dz = target.pos.z - c.pos.z;
        const d = Math.hypot(dx, dz);
        c.yaw = Math.atan2(dx, dz);
        if (d > 2.2) {
          moving = true;
          c.pos.x += (dx / d) * 9.2 * dt;
          c.pos.z += (dz / d) * 9.2 * dt;
        } else if (c.attackTimer <= 0) {
          c.attackTimer = 0.65;
          c.swingKind = getAttackMotionKind(c.weaponFamily, c.comboIdx, c.comboIdx === 3);
          c.comboIdx = (c.comboIdx + 1) % 4;
          c.swingDuration = 0.25;
          c.swingTimer = c.swingDuration;
          c.swingTrailDone = false;
          if (dealDamage) {
            this.damageEnemy(target, 24, 5, c.pos, false);
          }
        }
      }

      // Light clone-to-clone separation so clones stay visibly fanned out
      for (const other of clones) {
        if (other === c) continue;
        const sx = c.pos.x - other.pos.x;
        const sz = c.pos.z - other.pos.z;
        const sd = Math.hypot(sx, sz);
        if (sd > 0.001 && sd < 2.2) {
          const push = (2.2 - sd) * 3.5 * dt;
          c.pos.x += (sx / sd) * push;
          c.pos.z += (sz / sd) * push;
        }
      }

      c.pos.y = getGroundHeightAt(c.pos.x, c.pos.z);
      c.model.root.position.copy(c.pos);
      c.model.root.rotation.y = c.yaw;
      const runSwing = moving ? Math.sin(this.clockTime * 14 + c.life) * 0.6 : 0;
      if (c.swingTimer > 0) {
        c.swingTimer = Math.max(0, c.swingTimer - dt);
        const prog = 1 - c.swingTimer / Math.max(0.001, c.swingDuration);
        const res = applyAttackPoseToFighter(c.model, c.swingKind, c.weaponFamily, prog, 0.95, runSwing);
        if (res.inSnapPhase && !c.swingTrailDone) {
          c.swingTrailDone = true;
          this.slashTrails.spawn(c.pos, c.yaw, c.swingKind, c.accentColor, 0.85, 0.16);
        }
      } else {
        c.model.body.position.y = 0.95;
        c.model.legL.rotation.x = runSwing;
        c.model.legR.rotation.x = -runSwing;
        resetCombatUpperPose(c.model, runSwing, false);
      }
    }
  }

  private playPartnerJutsuVfx(charDef: CharacterDefinition, origin: THREE.Vector3, radMult: number): void {
    const el = charDef.element;
    const accent = charDef.colorAccent;
    sfx.jutsu(el);
    this.partnerBuffColor = accent;

    if (el === 'kilat') {
      const nearby = this.enemies
        .filter((e) => e.postNumber <= this.currentPost && Math.hypot(e.pos.x - origin.x, e.pos.z - origin.z) <= 18 * radMult)
        .slice(0, 5);
      let prev = origin.clone();
      this.kilatVfx.spawnAfterimage(prev, this.partnerYaw, true, 1, 0.32);
      for (const e of nearby) {
        this.kilatVfx.spawnChainBolt(prev, e.pos, 0.28);
        this.kilatVfx.spawnSparkBurst(e.pos, 8, 10, 0x38bdf8, 0.28);
        prev = e.pos.clone();
      }
      this.kilatVfx.spawnShockwaveRing(origin, getGroundHeightAt(origin.x, origin.z), 0xfacc15, 0.4, 5.2 * radMult, 0.3, true);
      return;
    }

    const targets = this.enemies
      .filter((e) => e.postNumber <= this.currentPost && Math.hypot(e.pos.x - origin.x, e.pos.z - origin.z) <= 12 * radMult)
      .map((e) => e.pos.clone());

    if (el === 'bayangan') {
      this.partnerStealthTimer = 2.6;
      this.partnerBuffTimer = 2.6;
      this.partnerBuffColor = 0x7c3aed;
      const spawned = this.spawnShadowCloneFor(
        charDef,
        origin,
        this.partnerYaw,
        true,
        this.partnerClones.length,
        Math.max(1, this.partnerClones.length + 1),
      );
      spawned.rasenganPoseTimer = 0.56;
      executeHeroSkillVFX(this.heroSkillVfx, charDef, origin, this.partnerYaw, targets, {
        radMult,
        scale: this.partnerGiantScale,
        clonePos: spawned.pos.clone(),
      });
      return;
    }

    executeHeroSkillVFX(this.heroSkillVfx, charDef, origin, this.partnerYaw, targets, {
      radMult,
      scale: this.partnerGiantScale,
    });

    if (el === 'besi') {
      this.partnerShieldTimer = 6.5;
      this.partnerBuffTimer = 6.5;
      this.partnerBuffColor = 0xd4a243;
    } else if (el === 'raksasa') {
      this.partnerGiantScale = 1.62;
      this.partnerBuffTimer = 7.0;
    }
  }

  private playPartnerUltimateVfx(charDef: CharacterDefinition, origin: THREE.Vector3, radMult: number): void {
    const el = charDef.element;
    const accent = charDef.colorAccent;
    const unlocked = this.enemies.filter((e) => e.postNumber <= this.currentPost);
    sfx.ultimate(el);
    this.shakeAmp = Math.max(this.shakeAmp, 0.45);
    this.partnerBuffColor = accent;

    if (el === 'kilat') {
      this.partnerBuffTimer = 9.5;
      this.partnerBuffColor = 0xfacc15;
      const pRad = 13.5 * radMult;
      const pGy = getGroundHeightAt(origin.x, origin.z);
      this.kilatVfx.spawnShockwaveRing(origin, pGy, 0x38bdf8, 0.8, pRad * 1.12, 0.48);
      this.kilatVfx.spawnShockwaveRing(origin, pGy, 0xfacc15, 0.5, pRad * 0.82, 0.36, true);
      let flashed = false;
      for (const e of unlocked) {
        if (Math.hypot(e.pos.x - origin.x, e.pos.z - origin.z) <= pRad) {
          this.kilatVfx.spawnSkyBolt(e.pos.x, getGroundHeightAt(e.pos.x, e.pos.z), e.pos.z, {
            thickness: 0.24,
            duration: 0.38,
            branches: 2,
            withFlashLight: !flashed,
            flashIntensity: 28,
          });
          flashed = true;
        }
      }
      if (!flashed) {
        this.kilatVfx.spawnSkyBolt(origin.x, pGy, origin.z, {
          thickness: 0.3,
          duration: 0.4,
          branches: 3,
          withFlashLight: true,
          flashIntensity: 30,
        });
      }
      return;
    }

    let pUltRadius = 22 * radMult;
    switch (el) {
      case 'api':
        this.partnerBuffTimer = 8.5;
        this.partnerBuffColor = 0xff5722;
        pUltRadius = 22 * radMult;
        break;
      case 'tanah':
        this.partnerShieldTimer = 9.0;
        this.partnerBuffTimer = 9.0;
        this.partnerBuffColor = 0xd4af37;
        pUltRadius = 21 * radMult;
        break;
      case 'air':
        this.partnerBuffTimer = 5.5;
        this.partnerBuffColor = 0x38bdf8;
        pUltRadius = 24 * radMult;
        break;
      case 'udara':
        this.partnerBuffTimer = 9.0;
        this.partnerBuffColor = 0x6ee7b7;
        pUltRadius = 23 * radMult;
        break;
      case 'besi':
        this.partnerShieldTimer = 10.5;
        this.partnerBuffTimer = 10.5;
        this.partnerBuffColor = 0xd4af37;
        pUltRadius = 20 * radMult;
        break;
      case 'daun':
        this.partnerBuffTimer = 7.5;
        this.partnerBuffColor = 0x84cc16;
        pUltRadius = 22 * radMult;
        break;
      case 'bayangan':
        this.partnerStealthTimer = 3.8;
        this.partnerBuffTimer = 8.0;
        this.partnerBuffColor = 0xc084fc;
        this.spawnShadowCloneFor(charDef, origin, this.partnerYaw, true, 0, 3);
        this.spawnShadowCloneFor(charDef, origin, this.partnerYaw, true, 1, 3);
        this.spawnShadowCloneFor(charDef, origin, this.partnerYaw, true, 2, 3);
        pUltRadius = 20 * radMult;
        break;
      case 'raksasa':
        this.partnerGiantScale = 2.05;
        this.partnerShieldTimer = 11.0;
        this.partnerBuffTimer = 11.0;
        pUltRadius = 22 * radMult;
        break;
      case 'kayu':
      default:
        this.partnerShieldTimer = 8.5;
        this.partnerBuffTimer = 8.5;
        this.partnerBuffColor = 0x65a30d;
        pUltRadius = 22 * radMult;
        break;
    }

    executeHeroUltimateVFX(
      this.heroSkillVfx,
      charDef,
      origin.clone(),
      pUltRadius,
      () => {
        this.shakeAmp = Math.max(this.shakeAmp, 0.52);
      },
      { radMult, scale: this.partnerGiantScale, yaw: this.partnerYaw, origin: origin.clone() },
    );
  }

  private triggerBossUltimate(boss: EnemyEntity): void {
    const el: BossElementKind = boss.element ?? 'api';
    const cfg = BOSS_ELEMENT_CONFIG[el];
    boss.ultCooldown = boss.ultInterval ?? 11.5;
    boss.buffTimer = cfg.buffDuration;
    boss.buffLabel = cfg.buffLabel;
    boss.buffColor = cfg.colorGlow;
    boss.dmgBoost = cfg.dmgMult;
    boss.speed = (boss.baseSpeed ?? boss.speed) * cfg.speedMult;

    if (boss.maxShield > 0) {
      boss.shield = Math.min(boss.maxShield, boss.shield + Math.round(boss.maxShield * cfg.shieldRestorePct));
      boss.shieldFlash = 0.65;
    }

    sfx.bossUltimate(el);
    this.showBanner(`${boss.name}: ${cfg.ultimateName}!`, `Buff: ${cfg.buffLabel}`, 2.0);
    this.shakeAmp = Math.max(this.shakeAmp, el === 'tanah' ? 0.92 : el === 'api' ? 0.72 : 0.56);

    const origin = boss.pos;
    this.chromaticBurst = Math.max(this.chromaticBurst, 0.65);
    this.env?.triggerWaterRipple(origin.x, origin.z, 1.4);
    if (el === 'air') {
      this.spawnRing(origin, cfg.colorGlow, 0.8, cfg.ultRadius, 0.78);
      this.spawnRing(origin, cfg.colorAccent, 0.5, cfg.ultRadius * 0.68, 0.56);
      if (this.gpuParticles) {
        this.gpuParticles.burstWaterSplash(origin, 42, 1.3);
      } else {
        this.spawnParticles(origin, cfg.colorGlow, 24, 13, 1.25, 8);
      }
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + this.clockTime * 0.4;
        this.spawnPillar(origin.x + Math.cos(a) * 5.2, origin.z + Math.sin(a) * 5.2, cfg.colorGlow, 6.0, 0.95);
      }
    } else if (el === 'duri') {
      this.spawnRing(origin, cfg.colorGlow, 0.6, cfg.ultRadius, 0.65);
      this.spawnRing(origin, cfg.colorAccent, 0.4, cfg.ultRadius * 0.82, 0.52);
      this.spawnParticles(origin, cfg.colorAccent, 22, 12, 1.05, 11);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        this.spawnPillar(origin.x + Math.cos(a) * 4.4, origin.z + Math.sin(a) * 4.4, i % 2 === 0 ? cfg.colorGlow : cfg.colorAccent, 4.8, 0.85);
      }
    } else if (el === 'api') {
      this.spawnRing(origin, cfg.colorGlow, 0.9, cfg.ultRadius, 0.72);
      this.spawnRing(origin, cfg.colorAccent, 0.6, cfg.ultRadius * 0.62, 0.48);
      this.spawnParticles(origin, cfg.colorGlow, 28, 16, 1.3, 5);
      this.spawnParticles(origin, cfg.colorAccent, 14, 12, 0.95, 4);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        this.spawnPillar(origin.x + Math.cos(a) * 5.0, origin.z + Math.sin(a) * 5.0, i % 2 === 0 ? cfg.colorGlow : cfg.colorAccent, 7.2, 1.0);
      }
    } else if (el === 'tanah') {
      this.spawnRing(origin, cfg.colorGlow, 1.0, cfg.ultRadius, 0.88);
      this.spawnRing(origin, cfg.colorAccent, 0.7, cfg.ultRadius * 0.55, 0.6);
      this.spawnParticles(origin, cfg.colorAccent, 26, 11, 1.45, 18);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        this.spawnPillar(origin.x + Math.cos(a) * 5.8, origin.z + Math.sin(a) * 5.8, cfg.colorPrimary, 5.2, 1.15);
      }
    } else {
      // angin
      this.spawnRing(origin, cfg.colorGlow, 0.7, cfg.ultRadius, 0.62);
      this.spawnRing(origin, cfg.colorAccent, 1.2, cfg.ultRadius * 0.9, 0.46);
      this.spawnParticles(origin, cfg.colorAccent, 24, 19, 1.05, -2);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + this.clockTime;
        this.spawnPillar(origin.x + Math.cos(a) * 5.6, origin.z + Math.sin(a) * 5.6, cfg.colorGlow, 8.2, 0.78);
      }
    }

    // Immediate elemental barrage ring (dodgeable projectiles)
    const ultShotCount = boss.kind === 'boss' ? 8 : 5;
    const baseYaw = Math.atan2(this.pPos.x - origin.x, this.pPos.z - origin.z);
    const mat = this.bossElementShotMats[el];
    const ultShotSpeed = 12.5 + boss.postNumber * 0.45 + cfg.shotSpeedBonus * 0.6;
    for (let i = 0; i < ultShotCount; i++) {
      const yaw = baseYaw + (i / ultShotCount) * Math.PI * 2;
      const mesh = new THREE.Mesh(this.bossShotGeo, mat);
      mesh.scale.setScalar(1.08);
      mesh.position.set(origin.x, origin.y + 1.55, origin.z);
      this.scene.add(mesh);
      this.projectiles.push({
        mesh,
        pos: mesh.position.clone(),
        vel: new THREE.Vector3(Math.sin(yaw) * ultShotSpeed, 0, Math.cos(yaw) * ultShotSpeed),
        life: 3.1,
        damage: Math.max(9, Math.round(boss.damage * 0.72)),
        radius: 0.66,
        spin: el === 'angin' ? 16 : 9,
      });
    }

    // Direct area burst damage & knockback if player is inside ultimate zone
    const dx = this.pPos.x - origin.x;
    const dz = this.pPos.z - origin.z;
    const dist = Math.hypot(dx, dz);
    const pGround = getGroundHeightAt(this.pPos.x, this.pPos.z);
    if (dist <= cfg.ultRadius && this.pPos.y - pGround < (el === 'tanah' ? 2.4 : 3.2)) {
      this.damagePlayer(Math.round(boss.damage * cfg.ultDamageMult), origin);
      if (dist > 0.1) {
        const push = el === 'angin' ? 16 : el === 'air' ? 13 : 10;
        this.pVel.x += (dx / dist) * push;
        this.pVel.z += (dz / dist) * push;
      }
    }
  }

  private getTargetPlayerPos(origin: THREE.Vector3): THREE.Vector3 {
    const localHidden = this.stealthTimer > 0 || this.isLocalDead || this.isSpectating;
    const partnerAlive = Boolean(
      this.partnerState &&
        this.partnerState.hp > 0 &&
        this.partnerModel &&
        !this.partnerDeadTemp &&
        this.partnerDeaths < COOP_MAX_DEATHS,
    );
    const partnerHidden = this.partnerStealthTimer > 0;
    if (partnerAlive && !partnerHidden) {
      if (localHidden) return this.partnerPos;
      const dLocal = Math.hypot(this.pPos.x - origin.x, this.pPos.z - origin.z);
      const dPartner = Math.hypot(this.partnerPos.x - origin.x, this.partnerPos.z - origin.z);
      if (dPartner < dLocal) return this.partnerPos;
    }
    return this.pPos;
  }

  private fireBossShotBarrage(boss: EnemyEntity, targetPos: THREE.Vector3 = this.pPos): void {
    const el: BossElementKind = boss.element ?? 'api';
    const cfg = BOSS_ELEMENT_CONFIG[el];
    const dx = targetPos.x - boss.pos.x;
    const dz = targetPos.z - boss.pos.z;
    const baseYaw = Math.atan2(dx, dz);
    const count = boss.shotCount;
    const spread = count === 1 ? 0 : Math.min(0.24, 1.15 / Math.max(1, count));
    const shotSpeed = 14 + boss.postNumber * 0.7 + this.mission.stage * 0.7 + cfg.shotSpeedBonus;

    sfx.bossTelegraph();
    this.spawnRing(boss.pos, cfg.colorGlow, 0.7, 3.8, 0.35);

    const mat = boss.element
      ? this.bossElementShotMats[boss.element]
      : boss.kind === 'boss'
        ? this.bossShotMat
        : this.miniBossShotMat;
    for (let i = 0; i < count; i++) {
      const yaw = baseYaw + (i - (count - 1) / 2) * spread;
      const mesh = new THREE.Mesh(this.bossShotGeo, mat);
      mesh.position.set(boss.pos.x, boss.pos.y + 1.65, boss.pos.z);
      this.scene.add(mesh);
      this.projectiles.push({
        mesh,
        pos: mesh.position.clone(),
        vel: new THREE.Vector3(Math.sin(yaw) * shotSpeed, 0, Math.cos(yaw) * shotSpeed),
        life: 3.2,
        damage: Math.max(10, Math.round(boss.damage * 0.78 * (boss.dmgBoost ?? 1))),
        radius: 0.62,
        spin: el === 'angin' ? 15 : 9,
      });
    }
  }

  private fireGuardBolt(guard: EnemyEntity, targetPos: THREE.Vector3 = this.pPos): void {
    const dx = targetPos.x - guard.pos.x;
    const dz = targetPos.z - guard.pos.z;
    const yaw = Math.atan2(dx, dz);
    const speed = 11.5 + guard.postNumber * 0.4;
    const mesh = new THREE.Mesh(this.bossShotGeo, this.guardShotMat);
    mesh.scale.setScalar(0.68);
    mesh.position.set(guard.pos.x, guard.pos.y + 1.45, guard.pos.z);
    this.scene.add(mesh);
    this.projectiles.push({
      mesh,
      pos: mesh.position.clone(),
      vel: new THREE.Vector3(Math.sin(yaw) * speed, 0, Math.cos(yaw) * speed),
      life: 2.8,
      damage: Math.max(7, Math.round(guard.damage * 0.9)),
      radius: 0.48,
      spin: 12,
    });
    sfx.dash();
  }

  private tick(): void {
    if (this.disposed) return;

    const rawDt = this.frameClock.getDelta();
    const dt = Math.min(Math.max(0, rawDt), 0.05);

    if (this.contextLost) {
      this.scheduleNextFrame();
      return;
    }

    if (this.phase === 'playing') {
      if (this.hitstop > 0) {
        this.hitstop -= dt;
      } else {
        this.updateSimulation(dt);
      }
    }

    this.updateCamera(dt);
    this.animateEnvironment(dt);
    this.gpuParticles?.update(this.clockTime);

    // Drive lightweight radial motion blur from dash, rush, high combos (4x–29x+), shockwaves & ultimates
    if (this.motionBlurPass && this.motionBlurPass.enabled) {
      const speedBoost =
        this.dashTimer > 0
          ? 0.95
          : this.rushActiveTimer > 0
            ? 0.82
            : this.combo >= 4
              ? Math.min(0.45, (this.combo - 3) * 0.025)
              : 0;
      const shockBoost = Math.min(0.65, this.shakeAmp * 0.85);
      const targetBlur = Math.min(1.0, Math.max(speedBoost, shockBoost));
      this.motionBlurStrength = THREE.MathUtils.damp(this.motionBlurStrength, targetBlur, 12, dt);
      this.chromaticBurst = Math.max(0, this.chromaticBurst - dt * 2.4);
      this.motionBlurPass.uniforms.uStrength.value =
        this.graphicsQuality === 'tinggi'
          ? this.motionBlurStrength
          : this.motionBlurStrength * 0.55;
      this.motionBlurPass.uniforms.uChromatic.value =
        this.graphicsQuality === 'tinggi' ? this.chromaticBurst : this.chromaticBurst * 0.4;
    }

    if (this.composer && this.graphicsQuality === 'tinggi' && !this.isSoftwareGl) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    this.hudTimer += dt;
    if (this.hudTimer >= 0.066) {
      this.hudTimer = 0;
      this.emitHud();
    }

    this.scheduleNextFrame();
  }

  private animateEnvironment(dt: number): void {
    if (!this.env) return;
    const t = this.clockTime;
    const playerZonePost = getPostNumberAtZ(this.pPos.z);
    const zone = getZoneInfoForPost(playerZonePost);

    // Smoothly blend atmospheric scattering & volumetric cloud sky dome uniforms
    if (playerZonePost !== this.currentWeatherPost) {
      this.currentWeatherPost = playerZonePost;
    }
    this.env.sharedShaderTime.value = t;
    this._windOffsetVec.x += zone.windDirX * (0.28 + zone.windStrength * 0.16) * dt;
    this._windOffsetVec.y += zone.windDirZ * (0.22 + zone.windStrength * 0.14) * dt;
    this._skyTopTarget.setHex(zone.skyTop);
    this._skyHorizonTarget.setHex(zone.skyHorizon);
    this._fogColTarget.setHex(zone.fogColor);
    this._sunColTarget.setHex(zone.sunColor);

    const activeBoss = this.enemies.find(
      (e) => e.postNumber === this.currentPost && (e.kind === 'boss' || e.kind === 'mini_boss'),
    );
    const stormTarget = activeBoss
      ? activeBoss.hp / Math.max(1, activeBoss.maxHp) < 0.5 || activeBoss.state === 'windup'
        ? 0.85
        : 0.35
      : zone.weatherKind === 'hujan_deras'
        ? 0.65
        : 0;
    this.bossStormFactor = THREE.MathUtils.damp(this.bossStormFactor, stormTarget, 1.4, dt);
    this.bossDefeatGlow = Math.max(0, this.bossDefeatGlow - dt * 0.22);

    const skyU = this.env.skyMat.uniforms;
    (skyU.uTime as THREE.IUniform<number>).value = t;
    (skyU.uSkyTop.value as THREE.Color).lerp(this._skyTopTarget, Math.min(1, dt * 1.8));
    (skyU.uSkyHorizon.value as THREE.Color).lerp(this._skyHorizonTarget, Math.min(1, dt * 1.8));
    (skyU.uSunColor.value as THREE.Color).lerp(this._sunColTarget, Math.min(1, dt * 1.8));
    (skyU.uFogColor.value as THREE.Color).lerp(this._fogColTarget, Math.min(1, dt * 1.8));
    (skyU.uWindOffset.value as THREE.Vector2).copy(this._windOffsetVec);
    this.env.foliageWind.uWindStrength.value = THREE.MathUtils.damp(
      this.env.foliageWind.uWindStrength.value,
      zone.windStrength,
      2.2,
      dt,
    );
    this.env.foliageWind.uWindDir.value.set(zone.windDirX, zone.windDirZ);

    // Update dynamic weather particles (rain, wind gusts, sandstorm, falling leaves, heat motes)
    const gy = getGroundHeightAt(this.pPos.x, this.pPos.z);
    this.weather?.update(dt, this.pPos.x, gy, this.pPos.z, zone);

    // Smoothly transition lighting & atmospheric fog to match the active zone weather
    const flash = this.weather ? this.weather.lightningFlash : 0;
    if (flash > 0.05) this._fogColTarget.lerp(new THREE.Color(0xdceeff), flash * 0.65);
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.lerp(this._fogColTarget, Math.min(1, dt * 2.2));
    }
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.lerp(this._fogColTarget, Math.min(1, dt * 2.2));
      this.scene.fog.density = THREE.MathUtils.damp(this.scene.fog.density, zone.fogDensity, 2.0, dt);
    }

    const skyDim = Math.max(
      this.kilatVfx ? this.kilatVfx.skyDarkenFactor : 0,
      this.heroSkillVfx ? this.heroSkillVfx.skyDarkenFactor : 0,
    );
    this.env.setSkyMood(this.bossStormFactor, this.bossDefeatGlow, skyDim);
    const dimMult = 1 - skyDim * 0.62;

    this._sunColTarget.setHex(zone.sunColor);
    this.env.keyLight.color.lerp(this._sunColTarget, Math.min(1, dt * 2.2));
    this.env.keyLight.intensity = THREE.MathUtils.damp(
      this.env.keyLight.intensity,
      (zone.sunIntensity * 0.66 + flash * 1.4) * dimMult,
      skyDim > 0.05 || flash > 0.1 ? 18 : 2.2,
      dt,
    );
    this._hemiSkyTarget.setHex(zone.hemiSky);
    this._hemiGndTarget.setHex(zone.hemiGround);
    this.env.hemiLight.color.lerp(this._hemiSkyTarget, Math.min(1, dt * 2.2));
    this.env.hemiLight.groundColor.lerp(this._hemiGndTarget, Math.min(1, dt * 2.2));
    this.env.hemiLight.intensity = THREE.MathUtils.damp(
      this.env.hemiLight.intensity,
      0.66 * (1 - skyDim * 0.52),
      skyDim > 0.05 ? 16 : 3.2,
      dt,
    );

    this._rimColTarget.setHex(zone.rimColor);
    this.env.rimLight.color.lerp(this._rimColTarget, Math.min(1, dt * 2.2));
    this.env.rimLight.intensity = THREE.MathUtils.damp(
      this.env.rimLight.intensity,
      (zone.rimIntensity * 0.62 + flash * 0.55) * (1 - skyDim * 0.45),
      skyDim > 0.05 || flash > 0.1 ? 14 : 2.2,
      dt,
    );

    // Flicker brazier & stone lantern flames with gentle wind tilt and emissive pulse
    const windTilt = zone.windDirX * zone.windStrength * 0.16;
    for (let i = 0; i < this.env.flameMeshes.length; i++) {
      const f = this.env.flameMeshes[i];
      const pulse = Math.sin(t * 8.5 + i * 1.7);
      f.scale.set(1, 0.88 + pulse * 0.18, 1);
      f.rotation.z = -windTilt + Math.sin(t * 14 + i) * 0.08;
      if (f.material instanceof THREE.MeshStandardMaterial) {
        f.material.emissiveIntensity = 0.92 + pulse * 0.22 + Math.sin(t * 19 + i * 2.3) * 0.1;
      }
    }

    // Sway all Minecraft voxel trees realistically in the wind & gusts!
    const gust = 1 + Math.sin(t * 1.6) * 0.35 + Math.sin(t * 3.7) * 0.18;
    for (let i = 0; i < this.env.swayingTrees.length; i++) {
      const tr = this.env.swayingTrees[i];
      const sway =
        Math.sin(t * (1.5 + zone.windStrength * 0.65) + tr.phase) *
        0.045 *
        zone.windStrength *
        gust *
        tr.flex;
      tr.group.rotation.z = tr.baseRotZ - (zone.windDirX * 0.035 * zone.windStrength + sway);
      tr.group.rotation.x = tr.baseRotX + zone.windDirZ * 0.02 * zone.windStrength + sway * 0.35;
    }

    // Flap village & castle banners dramatically in wind!
    for (let i = 0; i < this.env.wavingBanners.length; i++) {
      const b = this.env.wavingBanners[i];
      const flap = Math.sin(t * (5.5 + zone.windStrength * 3.0) + b.phase) * (0.22 + zone.windStrength * 0.12);
      b.mesh.rotation.y = b.baseRotY + flap;
      b.mesh.rotation.z = Math.cos(t * 4.2 + b.phase) * 0.07 * zone.windStrength;
    }

    // Drift blocky Minecraft clouds steadily overhead
    for (let i = 0; i < this.env.clouds.length; i++) {
      const c = this.env.clouds[i];
      c.position.x += zone.windDirX * (1.6 + zone.windStrength * 1.4) * dt;
      if (c.position.x > 130) c.position.x = -130;
      if (c.position.x < -130) c.position.x = 130;
    }

    // Animate flowing rivers (scrolling water ripples & whitewater foam streaks)
    for (let i = 0; i < this.env.flowingWaters.length; i++) {
      const fw = this.env.flowingWaters[i];
      fw.tex.offset.x -= fw.flowDir * fw.flowSpeed * 0.28 * dt;
      fw.tex.offset.y += Math.sin(t * 1.4 + i) * 0.015 * dt;
    }
    for (let i = 0; i < this.env.foamStrips.length; i++) {
      const fs = this.env.foamStrips[i];
      fs.mesh.position.x += fs.flowDir * fs.speed * dt;
      const minX = fs.centerX - fs.halfSpan;
      const maxX = fs.centerX + fs.halfSpan;
      if (fs.mesh.position.x > maxX) fs.mesh.position.x = minX;
      else if (fs.mesh.position.x < minX) fs.mesh.position.x = maxX;
    }

    // Animate waist-high post-to-post barriers smoothly sinking into ground when unlocked
    for (const gate of this.env.gates) {
      if (gate.opened && gate.openProgress < 1) {
        gate.openProgress = Math.min(1, gate.openProgress + dt * 2.2);
        const mat = gate.barrierMesh.material as THREE.MeshBasicMaterial;
        mat.opacity = 0.62 * (1 - gate.openProgress);
        gate.barrierGroup.position.y = -gate.openProgress * 2.2;
        if (gate.openProgress >= 1) {
          gate.barrierGroup.visible = false;
        }
      }
    }

    // Update AnimationMixer untuk model 3D eksternal (.GLB) di lingkungan arena
    for (let i = 0; i < this.env.externalHandles.length; i++) {
      this.env.externalHandles[i].update(dt);
    }

    const envFocus = this.getActiveFocusPos();
    const envGy = getGroundHeightAt(envFocus.x, envFocus.z);
    this.env.skyDome.position.set(envFocus.x, envGy, envFocus.z);
    this.env.keyLight.position.set(envFocus.x + 26, envGy + 42, envFocus.z + 20);
    this.env.keyLight.target.position.set(envFocus.x, envGy, envFocus.z);
    this.env.keyLight.target.updateMatrixWorld();
    this.env.rimLight.position.set(envFocus.x - 26, envGy + 22, envFocus.z - 28);
    this.env.rimLight.target.position.set(envFocus.x, envGy, envFocus.z);

    // Drift glowing GPU ambient fireflies/spores/dust motes around active focus
    const ap = this.env.ambientParticles;
    const apMat = ap.points.material;
    this._ambientColTarget.setHex(zone.ambientParticleColor);
    if (apMat instanceof THREE.ShaderMaterial) {
      apMat.uniforms.uTime.value = t;
      (apMat.uniforms.uColor.value as THREE.Color).lerp(this._ambientColTarget, Math.min(1, dt * 2.2));
    } else if (apMat instanceof THREE.PointsMaterial) {
      apMat.color.lerp(this._ambientColTarget, Math.min(1, dt * 2.2));
    }
    const apPos = ap.positions;
    const apVel = ap.velocities;
    const apPhase = ap.phases;
    const halfSpan = 22;
    const minY = envGy + 0.5;
    const maxY = envGy + 10.5;
    const windPushX = zone.windDirX * zone.windStrength * 0.65;
    const windPushZ = zone.windDirZ * zone.windStrength * 0.45;
    for (let i = 0; i < ap.count; i++) {
      const i3 = i * 3;
      const sway = Math.sin(t * 1.2 + apPhase[i]) * 0.35;
      apPos[i3] += (apVel[i3] + windPushX + sway) * dt;
      apPos[i3 + 1] += apVel[i3 + 1] * dt;
      apPos[i3 + 2] += (apVel[i3 + 2] + windPushZ) * dt;

      if (apPos[i3] > envFocus.x + halfSpan) apPos[i3] = envFocus.x - halfSpan;
      else if (apPos[i3] < envFocus.x - halfSpan) apPos[i3] = envFocus.x + halfSpan;
      if (apPos[i3 + 2] > envFocus.z + halfSpan) apPos[i3 + 2] = envFocus.z - halfSpan;
      else if (apPos[i3 + 2] < envFocus.z - halfSpan) apPos[i3 + 2] = envFocus.z + halfSpan;
      if (apPos[i3 + 1] > maxY || apPos[i3 + 1] < minY) apPos[i3 + 1] = minY + ((apPhase[i] * 1.37) % 1.5);
    }
    ap.points.geometry.attributes.position.needsUpdate = true;
  }

  private updateSimulation(dt: number): void {
    this.clockTime += dt;
    this.elapsed += dt;

    // Spawn ongoing guard reinforcements for current active post
    const activeWave = this.postWaves.get(this.currentPost);
    if (activeWave && activeWave.remainingGuards > 0) {
      activeWave.spawnTimer -= dt;
      const aliveGuards = this.enemies.filter(
        (e) => e.postNumber === this.currentPost && e.kind !== 'boss' && e.kind !== 'mini_boss' && e.kind !== 'beast',
      ).length;
      if (aliveGuards < activeWave.maxActiveGuards && activeWave.spawnTimer <= 0) {
        this.spawnSingleGuard(this.currentPost);
        activeWave.spawnTimer = this.isCoopOnline ? 0.55 : 0.65;
      }
    }

    this.cdRush = Math.max(0, this.cdRush - dt);
    this.cdJutsu = Math.max(0, this.cdJutsu - dt);
    this.cdUltimate = Math.max(0, this.cdUltimate - dt);
    this.cdDash = Math.max(0, this.cdDash - dt);
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.pHitFlash = Math.max(0, this.pHitFlash - dt);
    this.attackTimer = Math.max(0, this.attackTimer - dt);
    this.stealthTimer = Math.max(0, this.stealthTimer - dt);
    this.bannerTimer = Math.max(0, this.bannerTimer - dt);
    this.cameraZoomTimer = Math.max(0, this.cameraZoomTimer - dt);
    this.blockedWarnCooldown = Math.max(0, this.blockedWarnCooldown - dt);
    this.shakeAmp = Math.max(0, this.shakeAmp - dt * 1.8);

    // Dead / Respawning / Spectating loop (keeps world, partner, enemies & sync alive!)
    if (this.isLocalDead || this.isSpectating) {
      this.triggers.dash = false;
      this.triggers.ultimate = false;
      this.triggers.jutsu = false;
      this.triggers.attack = false;
      this.triggers.shuriken = false;
      this.triggers.jump = false;
      if (this.isLocalDead) {
        this.respawnTimer = Math.max(0, this.respawnTimer - dt);
        if (this.respawnTimer <= 0) {
          this.respawnLocalPlayer();
        }
      }
      this.updatePartner(dt);
      this.updateEnemies(dt);
      this.updateProjectiles(dt);
      this.updateFx(dt);
      this.emitCoopStateIfNeeded(dt);
      this.flushCoopSyncPackets(dt);
      if (this.scrollSpawned && !this.scrollCollected && this.scrollMesh) {
        this.scrollMesh.rotation.y += dt * 1.6;
        this.scrollMesh.position.y = this.scrollPos.y + Math.sin(this.clockTime * 3.5) * 0.25;
      }
      return;
    }

    if (this.attackResetTimer > 0) {
      this.attackResetTimer -= dt;
      if (this.attackResetTimer <= 0) this.attackStep = 0;
    }

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }

    if (this.buffTimer > 0) {
      this.buffTimer -= dt;
      if (this.buffTimer <= 0) {
        this.buffLabel = '';
        this.giantScale = 1;
        this.shieldFactor = 1;
        this.speedFactor = 1;
        this.damageBoost = 1;
      }
    }

    this.pChakra = Math.min(this.pMaxChakra, this.pChakra + dt * 7.8);

    if (this.triggers.dash) {
      this.triggers.dash = false;
      this.doDash();
    }
    if (this.triggers.ultimate) {
      this.triggers.ultimate = false;
      this.doUltimate();
    }
    if (this.triggers.jutsu) {
      this.triggers.jutsu = false;
      this.doJutsu();
    }
    if (this.triggers.attack) {
      this.triggers.attack = false;
      this.doMeleeAttack();
    }
    if (this.triggers.shuriken) {
      this.triggers.shuriken = false;
      this.doRushStrike();
    }

    if (this.kilatSkyUlt) {
      this.kilatSkyUlt.timer -= dt;
      if (this.kilatSkyUlt.timer <= 0) {
        this.executeKilatSkyStrike();
      }
    }
    if (this.kilatLandingTimer > 0) {
      this.kilatLandingTimer = Math.max(0, this.kilatLandingTimer - dt);
    }
    if (this.agniBreathPoseTimer > 0) {
      this.agniBreathPoseTimer = Math.max(0, this.agniBreathPoseTimer - dt);
    }
    if (this.agniSusanooPoseTimer > 0) {
      this.agniSusanooPoseTimer = Math.max(0, this.agniSusanooPoseTimer - dt);
    }
    if (this.agniBreathDot) {
      this.agniBreathDot.timer -= dt;
      if (this.agniBreathDot.timer <= 0) {
        this.applyAgniBreathTick(this.agniBreathDot.tickDmg, this.agniBreathDot.radMult);
        this.agniBreathDot.ticksLeft -= 1;
        if (this.agniBreathDot.ticksLeft <= 0) {
          this.agniBreathDot = null;
        } else {
          this.agniBreathDot.timer += 0.18;
        }
      }
    }
    if (this.karsaSlamPoseTimer > 0) {
      this.karsaSlamPoseTimer = Math.max(0, this.karsaSlamPoseTimer - dt);
    }
    if (this.karsaRasengan) {
      this.karsaRasengan.elapsed += dt;
      if (!this.karsaRasengan.hopped && this.karsaRasengan.elapsed >= 0.28) {
        this.karsaRasengan.hopped = true;
        this.pVel.y = Math.max(this.pVel.y, 4.9);
      }
      if (!this.karsaRasengan.impacted && this.karsaRasengan.elapsed >= 0.4 && this.pVel.y > -2) {
        this.pVel.y = Math.min(this.pVel.y, -9.5);
      }
      if (!this.karsaRasengan.impacted && this.karsaRasengan.elapsed >= 0.5) {
        this.karsaRasengan.impacted = true;
        const { center, radius, dmg } = this.karsaRasengan;
        for (const e of this.enemies) {
          if (e.hp <= 0 || e.postNumber > this.currentPost) continue;
          if (Math.hypot(e.pos.x - center.x, e.pos.z - center.z) <= radius) {
            this.damageEnemy(e, dmg, 16, center, true);
          }
        }
        this.shakeAmp = Math.max(this.shakeAmp, 0.78);
        sfx.hit(true);
        this.karsaRasengan = null;
      }
    }
    if (this.kilatChain) {
      this.kilatChain.hopTimer -= dt;
      if (this.kilatChain.hopTimer <= 0) {
        this.advanceKilatChainHop();
      }
    }

    let ix = this.touchMove.x;
    let iz = this.touchMove.y;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) ix -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) ix += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) iz -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) iz += 1;

    const len = Math.hypot(ix, iz);
    if (len > 1) {
      ix /= len;
      iz /= len;
    }

    const baseMoveSpeed = (8.8 + this.character.stats.speed * 0.05) * this.speedFactor;
    if (this.kilatChain) {
      this.pVel.x = 0;
      this.pVel.z = 0;
    } else if (this.rushActiveTimer > 0) {
      this.rushActiveTimer -= dt;
      this.pPos.x += this.dashDir.x * 23 * dt;
      this.pPos.z += this.dashDir.z * 23 * dt;
      if (this.gpuParticles && Math.random() < dt * 24) {
        _v3.set(this.pPos.x, this.pPos.y + 1.0, this.pPos.z);
        this.gpuParticles.emitTrail(
          _v3,
          this.character.colorAccent,
          0.28,
          0.22,
          this.character.element === 'kilat' ? 1 : 0,
        );
      }
      // Deal rush impact while charging through enemies
      for (const e of [...this.enemies]) {
        if (e.postNumber <= this.currentPost && e.hitFlash <= 0) {
          if (Math.hypot(e.pos.x - this.pPos.x, e.pos.z - this.pPos.z) <= 2.9 + e.radius) {
            this.damageEnemy(e, 18, 9, this.pPos, false);
          }
        }
      }
    } else if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      this.pPos.x += this.dashDir.x * 28 * dt;
      this.pPos.z += this.dashDir.z * 28 * dt;
      if (this.gpuParticles && Math.random() < dt * 32) {
        _v3.set(this.pPos.x, this.pPos.y + 1.0, this.pPos.z);
        if (this.character.element === 'kilat') {
          this.gpuParticles.burstElectric(_v3, 3, 0.85);
        } else {
          this.gpuParticles.emitTrail(_v3, this.character.colorAccent, 0.3, 0.24, 0);
        }
      }
    } else if (len > 0.08 && this.attackTimer <= 0.08) {
      this.pVel.x = THREE.MathUtils.damp(this.pVel.x, ix * baseMoveSpeed, 14, dt);
      this.pVel.z = THREE.MathUtils.damp(this.pVel.z, iz * baseMoveSpeed, 14, dt);
      const targetYaw = Math.atan2(ix, iz);
      let diff = targetYaw - this.pYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.pYaw += diff * Math.min(1, dt * 15);
    } else {
      this.pVel.x = THREE.MathUtils.damp(this.pVel.x, 0, 12, dt);
      this.pVel.z = THREE.MathUtils.damp(this.pVel.z, 0, 12, dt);
    }

    if (this.grounded) this.coyoteTimer = 0.12;
    else this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);

    if (this.triggers.jump) {
      this.triggers.jump = false;
      if (this.coyoteTimer > 0 || this.jumpsUsed < 2) {
        this.pVel.y = this.jumpsUsed === 0 ? 12.2 : 11.2;
        this.grounded = false;
        this.coyoteTimer = 0;
        this.jumpsUsed += 1;
        sfx.jump();
        this.spawnParticles(this.pPos, 0xd4c7a9, 5, 4, 0.7, 4);
        if (this.isCoopOnline) {
          this.callbacks.onCoopSyncEmit?.({ kind: 'action', action: 'jump' });
        }
      }
    }

    this.pVel.y -= 30 * dt;
    this.pPos.addScaledVector(this.pVel, dt);

    const floorY = getGroundHeightAt(this.pPos.x, this.pPos.z);
    if (this.pPos.y <= floorY) {
      this.pPos.y = floorY;
      this.pVel.y = 0;
      this.grounded = true;
      this.jumpsUsed = 0;
    }

    // River wading physics: gentle flowing water current & splash ripples when stepping off bridges
    const waterInfo = isPointInFlowingWater(this.pPos.x, this.pPos.z);
    if (waterInfo.inWater && this.grounded && this.pPos.y < waterInfo.waterY + 0.15) {
      this.pPos.x += waterInfo.flowX * dt;
      if (Math.random() < dt * 8.5) {
        _v3.set(this.pPos.x, waterInfo.waterY + 0.05, this.pPos.z);
        this.env?.triggerWaterRipple(this.pPos.x, this.pPos.z, 0.45);
        if (this.gpuParticles) {
          this.gpuParticles.burstWaterSplash(_v3, 3, 0.55);
        } else {
          this.spawnParticles(_v3, 0xbfefff, 2, 2.6, 0.55, 8);
        }
      }
    }

    // Solid rock pile / boulder collision (players can jump cleanly over lower piles!)
    resolveTerrainObstacleCollision(this.pPos, 0.72, true);
    this.clampPlayerBounds();
    if (this.grounded) {
      this.pPos.y = getGroundHeightAt(this.pPos.x, this.pPos.z);
    }

    const hSpeed = Math.hypot(this.pVel.x, this.pVel.z);
    const runSwing = hSpeed > 0.6 && this.grounded ? Math.sin(this.clockTime * 13) * 0.72 : 0;
    this.playerModel.root.position.copy(this.pPos);
    this.playerModel.root.rotation.y = this.pYaw;

    const curScale = this.playerModel.root.scale.x;
    this.playerModel.root.scale.setScalar(THREE.MathUtils.damp(curScale, this.giantScale, 6, dt));

    if (this.kilatLandingTimer > 0) {
      const k = this.kilatLandingTimer / 0.24;
      this.playerModel.legL.rotation.x = -0.45 * k;
      this.playerModel.legR.rotation.x = 0.42 * k;
      this.playerModel.armL.rotation.set(-1.1 * k, 0, 0.22);
      this.playerModel.armR.rotation.set(0.72 * k, 0, -0.22);
      this.playerModel.weaponPivot.rotation.set(0.48 * k, 0, 0);
      if (this.playerModel.upperBody) {
        this.playerModel.upperBody.rotation.set(0.18 * k, 0, 0);
      }
      this.playerModel.sash.rotation.x = 0.65 * k + Math.sin(this.clockTime * 16) * 0.14;
      this.playerModel.body.position.y = 0.95 - 0.16 * k;
    } else if (this.agniSusanooPoseTimer > 0) {
      const k = Math.min(1, this.agniSusanooPoseTimer / 0.14);
      const pulse = Math.sin(this.clockTime * 28) * 0.04;
      this.playerModel.legL.rotation.x = -0.18 * k;
      this.playerModel.legR.rotation.x = 0.18 * k;
      this.playerModel.armL.rotation.set(-1.18 * k + pulse, 0.72 * k, -0.45 * k);
      this.playerModel.armR.rotation.set(-1.18 * k - pulse, -0.72 * k, 0.45 * k);
      this.playerModel.weaponPivot.rotation.set(0.35 * k, 0, -0.42 * k);
      if (this.playerModel.upperBody) {
        this.playerModel.upperBody.rotation.set(-0.08 * k, 0, 0);
      }
      this.playerModel.head.rotation.set(0.08 * k, 0, 0);
      this.playerModel.sash.rotation.x = 0.52 * k + Math.sin(this.clockTime * 18) * 0.18;
      this.playerModel.body.position.y = 0.95 - 0.06 * k;
    } else if (this.agniBreathPoseTimer > 0) {
      const k = Math.min(1, this.agniBreathPoseTimer / 0.14);
      const breathTremor = Math.sin(this.clockTime * 36) * 0.035;
      this.playerModel.legL.rotation.x = -0.26 * k;
      this.playerModel.legR.rotation.x = 0.24 * k;
      this.playerModel.armL.rotation.set(-1.28 * k + breathTremor, 0.56 * k, -0.28 * k);
      this.playerModel.armR.rotation.set(-1.24 * k - breathTremor, -0.56 * k, 0.28 * k);
      this.playerModel.weaponPivot.rotation.set(0.42 * k, 0, -0.28 * k);
      if (this.playerModel.upperBody) {
        this.playerModel.upperBody.rotation.set(0.14 * k, 0, 0);
      }
      this.playerModel.head.rotation.set(-0.22 * k + breathTremor * 0.5, 0, 0);
      this.playerModel.sash.rotation.x = 0.48 * k + Math.sin(this.clockTime * 16) * 0.16;
      this.playerModel.body.position.y = 0.95 - 0.08 * k;
    } else if (this.karsaSlamPoseTimer > 0) {
      const forming = this.karsaSlamPoseTimer > 0.26;
      const tremor = Math.sin(this.clockTime * 42) * 0.03;
      if (forming) {
        const fp = 1 - Math.max(0, (this.karsaSlamPoseTimer - 0.26) / 0.3);
        this.playerModel.legL.rotation.x = -0.26 * fp;
        this.playerModel.legR.rotation.x = 0.22 * fp;
        this.playerModel.armR.rotation.set(-1.38 * fp + tremor, -0.24 * fp, -0.18 * fp);
        this.playerModel.armL.rotation.set(-1.08 * fp - tremor, 0.48 * fp, 0.24 * fp);
        this.playerModel.weaponPivot.rotation.set(0.32 * fp, 0, -0.18 * fp);
        if (this.playerModel.upperBody) {
          this.playerModel.upperBody.rotation.set(0.16 * fp, -0.16 * fp, 0);
        }
        this.playerModel.head.rotation.set(0.08 * fp, 0.08 * fp, 0);
        this.playerModel.sash.rotation.x = 0.52 * fp + Math.sin(this.clockTime * 18) * 0.16;
        this.playerModel.body.position.y = 0.95 - 0.08 * fp;
      } else {
        const sp = 1 - this.karsaSlamPoseTimer / 0.26;
        const snap = sp < 0.7 ? sp / 0.7 : 1;
        this.playerModel.legL.rotation.x = -0.52 * snap;
        this.playerModel.legR.rotation.x = 0.46 * snap;
        this.playerModel.armR.rotation.set(-0.32 + snap * 0.52, -0.12, -0.14);
        this.playerModel.armL.rotation.set(0.72 * snap, 0, 0.38);
        this.playerModel.weaponPivot.rotation.set(0.45 * snap, 0, 0);
        if (this.playerModel.upperBody) {
          this.playerModel.upperBody.rotation.set(0.46 * snap, 0, 0);
        }
        this.playerModel.head.rotation.set(0.28 * snap, 0, 0);
        this.playerModel.sash.rotation.x = 0.76 * snap + Math.sin(this.clockTime * 22) * 0.18;
        this.playerModel.body.position.y = 0.95 - 0.2 * snap;
      }
    } else if (this.playerSwingTimer > 0) {
      this.playerSwingTimer = Math.max(0, this.playerSwingTimer - dt);
      const swingProg = 1 - this.playerSwingTimer / Math.max(0.001, this.playerSwingDuration);
      const swingRes = applyAttackPoseToFighter(
        this.playerModel,
        this.playerSwingKind,
        this.playerWeaponFamily,
        swingProg,
        0.95,
        runSwing,
      );
      if (swingRes.inSnapPhase && !this.playerSwingTrailDone) {
        this.playerSwingTrailDone = true;
        const weaponStats = getWeaponForTier(this.character.id, this.weaponTier);
        const isFinisher = this.playerSwingDuration > 0.3;
        const trailColor = isFinisher ? 0xffcf6e : this.character.colorAccent;
        this.slashTrails.spawn(
          this.pPos,
          this.pYaw,
          this.playerSwingKind,
          trailColor,
          this.giantScale * weaponStats.rangeMult * (isFinisher ? 1.28 : 1.0),
          isFinisher ? 0.2 : 0.17,
        );
      }
      if (swingRes.isHeavyImpact && !this.playerSwingShakeDone) {
        this.playerSwingShakeDone = true;
        this.shakeAmp = Math.max(this.shakeAmp, 0.18);
      }
      this.playerModel.sash.rotation.x = 0.28 + Math.min(0.8, hSpeed * 0.06) + Math.sin(this.clockTime * 12) * 0.14;
    } else {
      this.playerModel.legL.rotation.x = runSwing;
      this.playerModel.legR.rotation.x = -runSwing;
      resetCombatUpperPose(this.playerModel, runSwing, false);
      this.playerModel.sash.rotation.x = 0.2 + Math.min(0.8, hSpeed * 0.06) + Math.sin(this.clockTime * 11) * 0.12;
      this.playerModel.body.position.y =
        0.95 + (this.grounded ? Math.abs(Math.sin(this.clockTime * 13)) * Math.min(1, hSpeed / 6) * 0.08 : 0);
    }
    for (const child of this.playerModel.weaponPivot.children) {
      if (child.userData.weaponOrbit) {
        child.rotation.z += dt * 3.2;
      }
    }
    if (this.playerModel.offhandWeaponPivot) {
      for (const child of this.playerModel.offhandWeaponPivot.children) {
        if (child.userData.weaponOrbit) {
          child.rotation.z -= dt * 3.2;
        }
      }
    }
    if (this.playerExternalModel) {
      this.playerExternalModel.setAnimationState(hSpeed > 0.6 ? 'walk' : 'idle');
      this.playerExternalModel.update(dt);
    }

    (this.playerModel.auraRing.material as THREE.MeshBasicMaterial).opacity =
      this.buffTimer > 0 ? 0.55 + Math.sin(this.clockTime * 10) * 0.2 : 0;
    this.playerModel.auraRing.rotation.z += dt * 2.5;
    const pDomeMat = this.playerModel.shieldDome.material;
    const pShieldOn = this.shieldFactor < 0.9;
    this.playerModel.shieldDome.visible = pShieldOn;
    if (pShieldOn) {
      if (pDomeMat instanceof THREE.ShaderMaterial) {
        pDomeMat.uniforms.uTime.value = this.clockTime;
        pDomeMat.uniforms.uOpacity.value = 0.52;
      } else if (pDomeMat instanceof THREE.MeshBasicMaterial) {
        pDomeMat.opacity = 0.34;
      }
      this.playerModel.shieldDome.rotation.y += dt * 1.5;
    }
    const playerEffectBoost =
      this.character.id === 'ki-bima-bhumi'
        ? this.playerSwingTimer > 0
          ? 1.3
          : !this.grounded && this.pVel.y > 0.8
            ? 1.0
            : this.buffTimer > 0
              ? 0.65
              : 0
        : this.character.id === 'arya-bayu'
          ? this.playerSwingTimer > 0
            ? 1.35
            : this.cdJutsu > 0 && this.cdJutsu > resolveCharacterSkill(this.character, this.globalConfig).jutsuCooldown - 0.85
              ? 1.45
              : this.buffTimer > 0
                ? 0.85
                : this.dashTimer > 0
                  ? 0.95
                  : 0
          : 0;
    this.playerModel.updateEffect?.(this.clockTime, dt, playerEffectBoost);

    this.playerModel.hitMeshes.forEach((m) => {
      const mat = m.material as THREE.MeshStandardMaterial;
      if (this.pHitFlash > 0) {
        mat.emissive.setHex(0xff3b30);
        mat.emissiveIntensity = 0.85;
      } else {
        mat.emissive.setHex(0x000000);
        mat.emissiveIntensity = 0;
      }
      if (this.stealthTimer > 0) {
        mat.transparent = true;
        mat.opacity = 0.32;
      } else if (mat.transparent) {
        mat.opacity = 1;
        mat.transparent = false;
      }
    });

    // Update shadow clones (scattered across distinct enemies!)
    this.updateShadowClones(this.clones, true, dt);

    this.updatePartner(dt);
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updateFx(dt);
    this.emitCoopStateIfNeeded(dt);
    this.flushCoopSyncPackets(dt);

    if (this.scrollSpawned && !this.scrollCollected && this.scrollMesh) {
      this.scrollMesh.rotation.y += dt * 1.6;
      this.scrollMesh.position.y = this.scrollPos.y + Math.sin(this.clockTime * 3.5) * 0.25;
      if (Math.hypot(this.pPos.x - this.scrollPos.x, this.pPos.z - this.scrollPos.z) < 2.8) {
        this.scrollCollected = true;
        this.scene.remove(this.scrollMesh);
        this.scrollMesh = null;
        sfx.stopHeroMusic();
        sfx.victory();
        this.spawnParticles(this.scrollPos, 0xf0c96f, 26, 12, 1.3);
        const isFinalStage = this.mission.stage >= 5;
        this.phase = isFinalStage ? 'victory' : 'stage_clear';
        this.score += 700 + this.mission.stage * 350;
        if (this.isCoopOnline && !this.coopClearEmitted) {
          this.coopClearEmitted = true;
          this.callbacks.onCoopSyncEmit?.({
            kind: 'clear',
            score: this.score,
            elapsed: this.elapsed,
            isFinalStage,
          });
        }
        this.emitHud();
        this.callbacks.onStageClear({
          score: this.score,
          elapsed: this.elapsed,
          isFinalStage,
        });
      }
    }
  }

  private updatePartner(dt: number): void {
    const st = this.partnerState;
    const model = this.partnerModel;
    if (!st || !model) return;

    // Auto-evict stale/ghost online 2P partner if no heartbeat arrives within STALE_PARTNER_MS
    if (this.partnerLastSeenMs > 0 && Date.now() - this.partnerLastSeenMs > STALE_PARTNER_MS) {
      this.partnerState = null;
      this.partnerLastSeenMs = 0;
      this.partnerLastActionSeq = -1;
      this.removePartnerModel();
      this.emitHud();
      return;
    }

    this.partnerPrevPos.copy(this.partnerPos);
    const jumpDist = Math.hypot(st.x - this.partnerPos.x, st.z - this.partnerPos.z);
    if (jumpDist > 24) {
      this.partnerPos.set(st.x, st.y, st.z);
    } else {
      this.partnerPos.x = THREE.MathUtils.damp(this.partnerPos.x, st.x, 10, dt);
      this.partnerPos.z = THREE.MathUtils.damp(this.partnerPos.z, st.z, 10, dt);
      this.partnerPos.y = THREE.MathUtils.damp(this.partnerPos.y, st.y, 12, dt);
    }

    let yawDiff = st.yaw - this.partnerYaw;
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
    this.partnerYaw += yawDiff * Math.min(1, dt * 12);

    model.root.position.copy(this.partnerPos);
    model.root.rotation.y = this.partnerYaw;

    const hSpeed = Math.hypot(this.partnerPos.x - this.partnerPrevPos.x, this.partnerPos.z - this.partnerPrevPos.z) / Math.max(0.001, dt);
    const runSwing = hSpeed > 0.6 || st.action === 'run' ? Math.sin(this.clockTime * 13) * 0.68 : 0;
    model.legL.rotation.x = runSwing;
    model.legR.rotation.x = -runSwing;
    this.partnerActionTimer = Math.max(0, this.partnerActionTimer - dt);
    this.partnerStealthTimer = Math.max(0, this.partnerStealthTimer - dt);
    this.partnerShieldTimer = Math.max(0, this.partnerShieldTimer - dt);
    if (this.partnerBuffTimer > 0) {
      this.partnerBuffTimer = Math.max(0, this.partnerBuffTimer - dt);
      if (this.partnerBuffTimer <= 0) {
        this.partnerGiantScale = 1;
      }
    }

    const pCurScale = model.root.scale.x;
    model.root.scale.setScalar(THREE.MathUtils.damp(pCurScale, this.partnerGiantScale, 6, dt));

    if (this.partnerSwingTimer > 0) {
      this.partnerSwingTimer = Math.max(0, this.partnerSwingTimer - dt);
      const pProg = 1 - this.partnerSwingTimer / Math.max(0.001, this.partnerSwingDuration);
      const pRes = applyAttackPoseToFighter(
        model,
        this.partnerSwingKind,
        this.partnerWeaponFamily,
        pProg,
        0.95,
        runSwing,
      );
      if (pRes.inSnapPhase && !this.partnerSwingTrailDone) {
        this.partnerSwingTrailDone = true;
        const charDef = getCharacterById(st.charId);
        this.slashTrails.spawn(
          this.partnerPos,
          this.partnerYaw,
          this.partnerSwingKind,
          charDef.colorAccent,
          this.partnerGiantScale,
          0.17,
        );
      }
    } else if (this.partnerActionTimer > 0) {
      model.armR.rotation.x = -1.35;
      model.weaponPivot.rotation.x = 0.45;
    } else {
      model.body.position.y = 0.95;
      resetCombatUpperPose(model, runSwing, false);
    }
    for (const child of model.weaponPivot.children) {
      if (child.userData.weaponOrbit) {
        child.rotation.z += dt * 3.2;
      }
    }
    if (model.offhandWeaponPivot) {
      for (const child of model.offhandWeaponPivot.children) {
        if (child.userData.weaponOrbit) {
          child.rotation.z -= dt * 3.2;
        }
      }
    }
    if (this.partnerExternalModel) {
      this.partnerExternalModel.setAnimationState(hSpeed > 0.6 || st.action === 'run' ? 'walk' : 'idle');
      this.partnerExternalModel.update(dt);
    }
    model.sash.rotation.x = 0.2 + Math.min(0.75, hSpeed * 0.05) + Math.sin(this.clockTime * 11) * 0.1;

    // Visible buff aura ring, shield dome, & stealth fade on partner
    const pAuraMat = model.auraRing.material as THREE.MeshBasicMaterial;
    pAuraMat.color.setHex(this.partnerBuffColor);
    pAuraMat.opacity = this.partnerBuffTimer > 0 ? 0.55 + Math.sin(this.clockTime * 10) * 0.2 : 0;
    model.auraRing.rotation.z += dt * 2.5;
    const ptDomeMat = model.shieldDome.material;
    const ptShieldOn = this.partnerShieldTimer > 0;
    model.shieldDome.visible = ptShieldOn;
    if (ptShieldOn) {
      if (ptDomeMat instanceof THREE.ShaderMaterial) {
        ptDomeMat.uniforms.uTime.value = this.clockTime;
        ptDomeMat.uniforms.uOpacity.value = 0.5;
      } else if (ptDomeMat instanceof THREE.MeshBasicMaterial) {
        ptDomeMat.opacity = 0.34;
      }
      model.shieldDome.rotation.y += dt * 1.5;
    }
    model.updateEffect?.(this.clockTime, dt);

    model.hitMeshes.forEach((m) => {
      const mat = m.material as THREE.MeshStandardMaterial;
      if (this.partnerStealthTimer > 0) {
        mat.transparent = true;
        mat.opacity = 0.32;
      } else if (mat.transparent) {
        mat.opacity = 1;
        mat.transparent = false;
      }
    });

    if (this.partnerLabelSprite) {
      const yOffset = 2.85 * model.root.scale.x;
      this.partnerLabelSprite.position.set(this.partnerPos.x, this.partnerPos.y + yOffset, this.partnerPos.z);
    }

    // Update partner's visual shadow clones (scattered across distinct enemies!)
    this.updateShadowClones(this.partnerClones, false, dt);

    // Trigger FULL partner elemental VFX on discrete actionSeq bumps (damage is synced accurately via D:/K: packets!)
    if (st.actionSeq !== this.partnerLastActionSeq) {
      this.partnerLastActionSeq = st.actionSeq;
      const charDef = getCharacterById(st.charId);
      const partnerSk = resolveCharacterSkill(charDef, this.globalConfig);
      if (st.action === 'attack') {
        this.partnerActionTimer = 0.26;
        this.partnerSwingDuration = 0.26;
        this.partnerSwingTimer = 0.26;
        this.partnerSwingKind = getAttackMotionKind(this.partnerWeaponFamily, this.partnerComboIdx, this.partnerComboIdx === 3);
        this.partnerComboIdx = (this.partnerComboIdx + 1) % 4;
        this.partnerSwingTrailDone = false;
        this.spawnRing(this.partnerPos, charDef.colorAccent, 0.5, 2.9, 0.28);
        sfx.slash(0);
      } else if (st.action === 'rush') {
        this.partnerActionTimer = 0.3;
        this.partnerSwingDuration = 0.26;
        this.partnerSwingTimer = 0.26;
        this.partnerSwingKind = 'thrust';
        this.partnerSwingTrailDone = false;
        this.spawnRing(this.partnerPos, charDef.colorAccent, 0.6, 4.4, 0.35);
        this.spawnParticles(this.partnerPos, charDef.colorAccent, 10, 9, 1.0);
        sfx.slash(2);
      } else if (st.action === 'jutsu') {
        this.partnerActionTimer = 0.45;
        this.playPartnerJutsuVfx(charDef, this.partnerPos, partnerSk.jutsuRadiusMult);
        this.showBanner(`${st.name}: ${partnerSk.jutsuName}`, '', 1.2);
      } else if (st.action === 'ultimate') {
        this.partnerActionTimer = 0.7;
        this.playPartnerUltimateVfx(charDef, this.partnerPos, partnerSk.ultimateRadiusMult);
        this.showBanner(`${st.name}: ${partnerSk.ultimateName}`, '', 1.6);
      } else if (st.action === 'hurt') {
        this.spawnParticles(this.partnerPos, 0xd43b3b, 6, 6, 0.8);
      }
    }
  }

  private emitCoopStateIfNeeded(dt: number): void {
    const emitter = this.callbacks.onCoopStateEmit;
    if (!emitter) return;
    this.coopEmitTimer += dt;

    const hSpeed = Math.hypot(this.pVel.x, this.pVel.z);
    const moved = this.pPos.distanceTo(this.lastEmitPos) > 0.35;
    const hpChanged = Math.abs(Math.round(this.pHp) - this.lastEmitHp) >= 2;
    const urgent = this.coopEmitDirty && this.coopEmitTimer >= 0.18;
    const periodic = (moved || hpChanged) && this.coopEmitTimer >= 0.68;
    const heartbeat = this.coopEmitTimer >= 4.2;

    if (!urgent && !periodic && !heartbeat) return;

    const action: CoopActionKind = this.coopEmitDirty
      ? this.lastEmitAction
      : !this.grounded
        ? 'jump'
        : hSpeed > 0.6
          ? 'run'
          : 'idle';

    this.coopEmitTimer = 0;
    this.coopEmitDirty = false;
    this.lastEmitPos.copy(this.pPos);
    this.lastEmitHp = Math.round(this.pHp);

    emitter({
      x: this.pPos.x,
      y: this.pPos.y,
      z: this.pPos.z,
      yaw: this.pYaw,
      hp: Math.round(this.pHp),
      maxHp: this.pMaxHp,
      action,
      actionSeq: this.coopActionSeq,
    });
  }

  private updateEnemies(dt: number): void {
    // Dynamic north limit: ALL opened gates let guards roam freely anywhere south of the next locked barrier!
    const currentRemaining = this.getRemainingForPost(this.currentPost);
    const unlockedNorthZ =
      this.currentPost < POST_COUNT && currentRemaining > 0
        ? getPostNorthZ(this.currentPost) + 1.5
        : FIELD_NORTH_Z + 1.5;

    for (const e of [...this.enemies]) {
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      e.snareTimer = Math.max(0, e.snareTimer - dt);
      e.shieldFlash = Math.max(0, e.shieldFlash - dt);
      e.attackCooldown = Math.max(0, e.attackCooldown - dt);
      e.shotCooldown = Math.max(0, e.shotCooldown - dt);

      const isBoss = e.kind === 'boss' || e.kind === 'mini_boss';

      if (isBoss) {
        e.ultCooldown = Math.max(0, (e.ultCooldown ?? 10) - dt);
        if ((e.buffTimer ?? 0) > 0) {
          e.buffTimer = Math.max(0, (e.buffTimer ?? 0) - dt);
          if (e.buffTimer <= 0) {
            e.dmgBoost = 1;
            e.speed = e.baseSpeed ?? e.speed;
          }
        }
      }

      // Partial boss armor shield regeneration if unpressured for 15s
      if (isBoss && e.shield <= 0 && e.maxShield > 0) {
        e.shieldRegenTimer -= dt;
        if (e.shieldRegenTimer <= 0) {
          e.shield = Math.round(e.maxShield * 0.55);
          this.spawnRing(e.pos, e.buffColor ?? 0x5ce1ff, 0.7, 5.2, 0.65);
          this.showBanner('Perisai Aktif', '', 1.1);
        }
      }

      // Animate visible 3D Armor Shield Dome & Elemental Buff Aura Ring on Raja / Boss
      if (isBoss) {
        const elColor = e.buffColor ?? (e.element ? BOSS_ELEMENT_CONFIG[e.element].colorGlow : 0x5ce1ff);
        const buffed = (e.buffTimer ?? 0) > 0;
        const domeMat = e.model.shieldDome.material;
        const activeShield = e.shield > 0;
        e.model.shieldDome.visible = activeShield;
        if (activeShield) {
          e.model.shieldDome.rotation.y += dt * (buffed ? 1.5 : 0.85);
          const pulse = 0.44 + (e.shield / Math.max(1, e.maxShield)) * 0.24 + Math.sin(this.clockTime * 5 + e.id) * 0.06;
          if (domeMat instanceof THREE.ShaderMaterial) {
            domeMat.uniforms.uTime.value = this.clockTime + e.id * 1.1;
            domeMat.uniforms.uOpacity.value = e.shieldFlash > 0 ? 0.86 : pulse;
            domeMat.uniforms.uImpact.value = THREE.MathUtils.clamp(e.shieldFlash / 0.22, 0, 1);
            (domeMat.uniforms.uColor.value as THREE.Color).setHex(e.shieldFlash > 0 ? 0xffffff : elColor);
          } else if (domeMat instanceof THREE.MeshBasicMaterial) {
            domeMat.opacity = e.shieldFlash > 0 ? 0.68 : pulse * 0.5;
            domeMat.color.setHex(e.shieldFlash > 0 ? 0xffffff : elColor);
          }
        }
        const auraMat = e.model.auraRing.material as THREE.MeshBasicMaterial;
        auraMat.color.setHex(elColor);
        auraMat.opacity = buffed
          ? 0.68 + Math.sin(this.clockTime * 11 + e.id) * 0.24
          : 0.34 + Math.sin(this.clockTime * 4 + e.id) * 0.1;
        const auraScale = buffed ? 1.38 + Math.sin(this.clockTime * 9 + e.id) * 0.1 : 1.05;
        e.model.auraRing.scale.setScalar(auraScale);
      }

      // Future still-locked posts stand guard menacingly behind their closed barrier
      if (e.postNumber > this.currentPost) {
        e.model.root.position.copy(e.pos);
        e.yaw = 0;
        e.model.root.rotation.y = e.yaw;
        e.model.body.position.y =
          (e.kind === 'beast' ? 0.72 : (e.baseBodyY ?? 0.9)) + Math.sin(this.clockTime * 2.5 + e.id) * 0.04;
        continue;
      }

      const targetPos = this.getTargetPlayerPos(e.pos);
      const localHidden = this.stealthTimer > 0 || this.isLocalDead || this.isSpectating;
      const partnerHidden =
        !this.partnerState ||
        this.partnerState.hp <= 0 ||
        this.partnerDeadTemp ||
        this.partnerDeaths >= COOP_MAX_DEATHS ||
        this.partnerStealthTimer > 0;
      const bothHidden = localHidden && partnerHidden;
      const dx = targetPos.x - e.pos.x;
      const dz = targetPos.z - e.pos.z;
      const dist = Math.hypot(dx, dz);

      if (!bothHidden && e.state !== 'windup') {
        e.yaw = Math.atan2(dx, dz);
      }

      if (e.state === 'stagger') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) e.state = 'chase';
      } else if (e.state === 'windup') {
        e.stateTimer -= dt;
        if (e.telegraphRing) {
          const mat = e.telegraphRing.material as THREE.MeshBasicMaterial;
          mat.opacity = 0.52 + Math.sin(this.clockTime * 22) * 0.2;
          const ty = getGroundHeightAt(e.telegraphTarget.x, e.telegraphTarget.z);
          e.telegraphRing.position.set(e.telegraphTarget.x, ty + 0.09, e.telegraphTarget.z);
        }
        const eFamily: CombatWeaponFamily =
          e.weaponFamily ?? (e.kind === 'elite' ? 'heavy_club' : e.kind === 'ranged' ? 'polearm' : 'blade_fast');
        const eKind = getAttackMotionKind(eFamily, e.attackCombo ?? 0, false);
        if (e.kind === 'beast') {
          e.model.body.position.y = 0.72 + Math.sin(this.clockTime * 20 + e.id) * 0.05;
        } else {
          const wTotal = e.attackWindupTotal || (isBoss ? 0.7 : 0.27);
          const wNorm = 1 - Math.max(0, e.stateTimer) / wTotal;
          const wProg = mapEnemyPhaseToAttackProgress('windup', wNorm, eFamily);
          applyAttackPoseToFighter(e.model, eKind, eFamily, wProg, e.baseBodyY ?? 0.9, 0);
        }
        if (e.stateTimer <= 0) {
          if (e.telegraphRing) (e.telegraphRing.material as THREE.MeshBasicMaterial).opacity = 0;
          if (e.kind === 'beast') {
            e.vel.x += Math.sin(e.yaw) * 14.5;
            e.vel.z += Math.cos(e.yaw) * 14.5;
          }
          const strikeRadius =
            e.kind === 'boss' ? 5.6 : e.kind === 'mini_boss' ? 4.2 : e.kind === 'beast' ? 2.9 : 2.55;
          const strikeColor = isBoss ? (e.buffColor ?? 0xff453a) : e.kind === 'beast' ? 0xf97316 : 0xff453a;
          if (e.kind !== 'beast') {
            const trailScale = isBoss ? Math.max(1.25, e.model.body.scale.x * 1.15) : e.kind === 'elite' ? 1.15 : 0.92;
            const trailColor = isBoss ? (e.buffColor ?? 0xff453a) : e.kind === 'elite' ? 0xf59e0b : 0xff453a;
            this.slashTrails.spawn(e.pos, e.yaw, eKind, trailColor, trailScale, isBoss ? 0.2 : 0.16);
            if (eFamily === 'heavy_club' && eKind === 'overhead_slam') {
              this.shakeAmp = Math.max(this.shakeAmp, isBoss ? 0.56 : 0.16);
            }
          }
          this.spawnRing(e.telegraphTarget, strikeColor, 0.5, strikeRadius, 0.42);
          this.spawnParticles(e.telegraphTarget, strikeColor, isBoss ? 14 : e.kind === 'beast' ? 10 : 6, 9, 1.1);
          if (isBoss) this.shakeAmp = Math.max(this.shakeAmp, 0.48);

          const pGround = getGroundHeightAt(this.pPos.x, this.pPos.z);
          if (
            Math.hypot(this.pPos.x - e.telegraphTarget.x, this.pPos.z - e.telegraphTarget.z) <= strikeRadius &&
            this.pPos.y - pGround < 1.7
          ) {
            this.damagePlayer(Math.round(e.damage * (e.dmgBoost ?? 1)), e.telegraphTarget);
          }
          e.state = 'recover';
          e.stateTimer = isBoss ? 0.52 : e.kind === 'beast' ? 0.34 : 0.28;
          e.attackRecoverTotal = e.stateTimer;
          e.attackCooldown = e.attackInterval;
        }
      } else if (e.state === 'recover') {
        e.stateTimer -= dt;
        if (e.kind !== 'beast') {
          const eFamily: CombatWeaponFamily =
            e.weaponFamily ?? (e.kind === 'elite' ? 'heavy_club' : e.kind === 'ranged' ? 'polearm' : 'blade_fast');
          const eKind = getAttackMotionKind(eFamily, e.attackCombo ?? 0, false);
          const rTotal = e.attackRecoverTotal || (isBoss ? 0.52 : 0.28);
          const rNorm = 1 - Math.max(0, e.stateTimer) / rTotal;
          const rProg = mapEnemyPhaseToAttackProgress('recover', rNorm, eFamily);
          applyAttackPoseToFighter(e.model, eKind, eFamily, rProg, e.baseBodyY ?? 0.9, 0);
        }
        if (e.stateTimer <= 0) e.state = 'chase';
      } else if (e.snareTimer <= 0 && !bothHidden) {
        if (e.kind === 'ranged') {
          const desiredMin = 8.5;
          const desiredMax = 16.5;
          if (dist > desiredMax) {
            _v2.set(dx / dist, 0, dz / dist);
            e.vel.x = THREE.MathUtils.damp(e.vel.x, _v2.x * e.speed, 10, dt);
            e.vel.z = THREE.MathUtils.damp(e.vel.z, _v2.z * e.speed, 10, dt);
          } else if (dist < desiredMin && dist > 0.1) {
            _v2.set(-dx / dist, 0, -dz / dist);
            e.vel.x = THREE.MathUtils.damp(e.vel.x, _v2.x * (e.speed * 0.72), 8, dt);
            e.vel.z = THREE.MathUtils.damp(e.vel.z, _v2.z * (e.speed * 0.72), 8, dt);
          } else {
            _v2.set(-dz / Math.max(0.1, dist), 0, dx / Math.max(0.1, dist));
            const dir = e.id % 2 === 0 ? 1 : -1;
            e.vel.x = THREE.MathUtils.damp(e.vel.x, _v2.x * dir * (e.speed * 0.45), 6, dt);
            e.vel.z = THREE.MathUtils.damp(e.vel.z, _v2.z * dir * (e.speed * 0.45), 6, dt);
          }
          if (e.shotCooldown <= 0 && dist > 5.0 && dist < 24) {
            e.shotCooldown = e.shotInterval;
            this.fireGuardBolt(e, targetPos);
          }
        } else {
          const flankDist = isBoss ? 0 : Math.min(2.6, Math.max(0, (dist - 3.0) * 0.35));
          const tx = targetPos.x + Math.cos(e.flankAngle + this.clockTime * 0.35) * flankDist;
          const tz = targetPos.z + Math.sin(e.flankAngle + this.clockTime * 0.35) * flankDist;
          const fdx = tx - e.pos.x;
          const fdz = tz - e.pos.z;
          const fd = Math.hypot(fdx, fdz);
          const stopDist = e.radius + 1.35;
          if (dist > stopDist && fd > 0.1) {
            _v2.set(fdx / fd, 0, fdz / fd);
            e.vel.x = THREE.MathUtils.damp(e.vel.x, _v2.x * e.speed, 11, dt);
            e.vel.z = THREE.MathUtils.damp(e.vel.z, _v2.z * e.speed, 11, dt);
          }
        }

        if (isBoss && (e.ultCooldown ?? 99) <= 0 && dist < 24 && e.state === 'chase') {
          this.triggerBossUltimate(e);
        }

        if (isBoss && e.shotCooldown <= 0 && dist > 4.5 && dist < 34) {
          e.shotCooldown = (e.buffTimer ?? 0) > 0 && e.element === 'angin'
            ? e.shotInterval * 0.68
            : e.shotInterval;
          this.fireBossShotBarrage(e, targetPos);
        }

        if (e.attackCooldown <= 0) {
          if (isBoss && dist < 7.4) {
            e.state = 'windup';
            e.stateTimer = e.kind === 'boss' ? 0.72 : 0.68;
            e.attackWindupTotal = e.stateTimer;
            e.attackCombo = ((e.attackCombo ?? -1) + 1) % 3;
            e.telegraphTarget.set(targetPos.x, 0, targetPos.z);
            sfx.bossTelegraph();
          } else if (e.kind === 'beast' && dist < e.radius + 4.4) {
            e.state = 'windup';
            e.stateTimer = 0.34;
            e.telegraphTarget.set(targetPos.x, 0, targetPos.z);
            sfx.beastRoar();
          } else if (!isBoss && e.kind !== 'beast' && dist < e.radius + 2.65) {
            e.state = 'windup';
            e.stateTimer = 0.27;
            e.attackWindupTotal = e.stateTimer;
            e.attackCombo = ((e.attackCombo ?? -1) + 1) % 3;
            e.telegraphTarget.set(targetPos.x, 0, targetPos.z);
          }
        }
      }

      // Soft separation between active brawlers
      for (const other of this.enemies) {
        if (other.id === e.id || other.postNumber > this.currentPost) continue;
        const sx = e.pos.x - other.pos.x;
        const sz = e.pos.z - other.pos.z;
        const sd = Math.hypot(sx, sz);
        const minSep = e.radius + other.radius + 0.45;
        if (sd > 0.001 && sd < minSep) {
          const push = (minSep - sd) * 4.2 * dt;
          e.pos.x += (sx / sd) * push;
          e.pos.z += (sz / sd) * push;
        }
      }

      e.vel.x = THREE.MathUtils.damp(e.vel.x, 0, 5.2, dt);
      e.vel.z = THREE.MathUtils.damp(e.vel.z, 0, 5.2, dt);
      e.pos.x += e.vel.x * dt;
      e.pos.z += e.vel.z * dt;

      // NO barrier behind opened gates! Guards roam freely anywhere across the winding unlocked path!
      resolveTerrainObstacleCollision(e.pos, e.radius, false);
      e.pos.z = THREE.MathUtils.clamp(e.pos.z, unlockedNorthZ, FIELD_SOUTH_Z - 1.5);
      const eBounds = getWorldXBoundsAtZ(e.pos.z);
      e.pos.x = THREE.MathUtils.clamp(e.pos.x, eBounds.minX + 1.6, eBounds.maxX - 1.6);
      e.pos.y = getGroundHeightAt(e.pos.x, e.pos.z);

      e.model.root.position.copy(e.pos);
      e.model.root.rotation.y = e.yaw;
      const spd = Math.hypot(e.vel.x, e.vel.z);
      if (e.kind === 'beast') {
        const gallop = spd > 0.35 ? Math.sin(this.clockTime * 15 + e.id) * 0.68 : 0;
        e.model.legL.rotation.x = gallop;
        e.model.legR.rotation.x = -gallop;
        e.model.armL.rotation.x = -gallop * 0.9;
        e.model.armR.rotation.x = gallop * 0.9;
        e.model.sash.rotation.y = Math.sin(this.clockTime * 11 + e.id) * 0.32;
        if (e.state !== 'windup') {
          e.model.body.position.y = 0.72 + Math.abs(gallop) * 0.09;
        }
      } else {
        const walk = spd > 0.4 ? Math.sin(this.clockTime * 12 + e.id) * 0.58 : 0;
        if (e.state !== 'windup' && e.state !== 'recover') {
          e.model.legL.rotation.x = walk;
          e.model.legR.rotation.x = -walk;
          e.model.body.position.y = (e.baseBodyY ?? 0.9) + (spd > 0.4 ? Math.abs(walk) * 0.04 : 0);
          resetCombatUpperPose(e.model, walk, true);
        }
      }

      if (e.externalModel) {
        e.externalModel.setAnimationState(spd > 0.4 ? 'walk' : 'idle');
        e.externalModel.update(dt);
      }

      const buffActive = isBoss && (e.buffTimer ?? 0) > 0;
      const buffPulse = buffActive ? 0.22 + Math.sin(this.clockTime * 10 + e.id) * 0.14 : 0;
      const enragedLevel = !isBoss ? (e.enragedLevel ?? 0) : 0;
      const enragedPulse =
        enragedLevel > 0 ? 0.18 + Math.min(0.14, (enragedLevel - 1) * 0.08) + Math.sin(this.clockTime * 9 + e.id) * 0.08 : 0;
      e.model.hitMeshes.forEach((m) => {
        const mat = m.material as THREE.MeshStandardMaterial;
        if (e.hitFlash > 0) {
          mat.emissive.setHex(e.shield > 0 && isBoss ? (e.buffColor ?? 0x5ce1ff) : 0xffffff);
          mat.emissiveIntensity = 0.78;
        } else if (e.snareTimer > 0) {
          mat.emissive.setHex(0x4f9e3d);
          mat.emissiveIntensity = 0.35;
        } else if (buffActive) {
          mat.emissive.setHex(e.buffColor ?? 0xff5722);
          mat.emissiveIntensity = buffPulse;
        } else if (enragedLevel > 0) {
          mat.emissive.setHex(enragedLevel >= 2 ? 0xff1e00 : 0xff4500);
          mat.emissiveIntensity = enragedPulse;
        } else {
          mat.emissive.setHex(0x000000);
          mat.emissiveIntensity = 0;
        }
      });
    }
  }

  private updateProjectiles(dt: number): void {
    // Only Raja Pos / Boss energy shots exist in the game!
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.pos.addScaledVector(p.vel, dt);
      p.mesh.position.copy(p.pos);
      p.mesh.rotation.y += p.spin * dt;
      p.mesh.rotation.x += p.spin * 0.5 * dt;

      let hit = false;
      const pGround = getGroundHeightAt(this.pPos.x, this.pPos.z);
      if (
        !this.isLocalDead &&
        !this.isSpectating &&
        Math.hypot(this.pPos.x - p.pos.x, this.pPos.z - p.pos.z) <= 1.0 + p.radius &&
        this.pPos.y - pGround < 1.9
      ) {
        this.damagePlayer(p.damage, p.pos);
        hit = true;
      } else if (
        this.partnerState &&
        this.partnerState.hp > 0 &&
        !this.partnerDeadTemp &&
        this.partnerDeaths < COOP_MAX_DEATHS &&
        this.partnerModel &&
        this.partnerStealthTimer <= 0
      ) {
        const ptGround = getGroundHeightAt(this.partnerPos.x, this.partnerPos.z);
        if (
          Math.hypot(this.partnerPos.x - p.pos.x, this.partnerPos.z - p.pos.z) <= 1.05 + p.radius &&
          this.partnerPos.y - ptGround < 1.9
        ) {
          this.spawnParticles(p.pos, 0x38bdf8, 6, 6, 0.85);
          hit = true;
        }
      }

      const shotBounds = getWorldXBoundsAtZ(p.pos.z);
      if (
        hit ||
        p.life <= 0 ||
        p.pos.x < shotBounds.minX - 6 ||
        p.pos.x > shotBounds.maxX + 6 ||
        p.pos.z > FIELD_SOUTH_Z + 10 ||
        p.pos.z < FIELD_NORTH_Z - 10
      ) {
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  private updateFx(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      const minY = getGroundHeightAt(p.mesh.position.x, p.mesh.position.z) + 0.08;
      if (p.mesh.position.y < minY) p.mesh.position.y = minY;
      const ratio = Math.max(0, p.life / p.maxLife);
      p.mesh.scale.setScalar(Math.max(0.05, p.scale0 * ratio));
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = ratio;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
      }
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      const t = 1 - Math.max(0, r.life / r.maxLife);
      r.mesh.scale.setScalar(THREE.MathUtils.lerp(r.startScale, r.endScale, t));
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.85;
      if (r.life <= 0) {
        this.scene.remove(r.mesh);
        r.mesh.geometry.dispose();
        (r.mesh.material as THREE.Material).dispose();
        this.rings.splice(i, 1);
      }
    }

    for (let i = this.pillars.length - 1; i >= 0; i--) {
      const pl = this.pillars[i];
      pl.life -= dt;
      const t = 1 - Math.max(0, pl.life / pl.maxLife);
      const y =
        t < 0.2
          ? THREE.MathUtils.lerp(-2, pl.targetY, t / 0.2)
          : THREE.MathUtils.lerp(pl.targetY, -2.5, (t - 0.2) / 0.8);
      pl.mesh.position.y = y;
      if (pl.mesh.material instanceof THREE.ShaderMaterial && pl.mesh.material.uniforms.uTime) {
        pl.mesh.material.uniforms.uTime.value = this.clockTime;
      }
      if (pl.life <= 0) {
        this.scene.remove(pl.mesh);
        (pl.mesh.material as THREE.Material).dispose();
        this.pillars.splice(i, 1);
      }
    }

    this.kilatVfx.update(dt, Boolean(this.kilatSkyUlt && this.kilatSkyUlt.timer > 0), this.clockTime);
    this.heroSkillVfx.update(dt, this.clockTime);
    this.slashTrails.update(dt);
  }

  /** Langkah berantai "Kilat Hiraishin" — melompat zig-zag tiap 0.095 dtk dengan jejak petir & afterimage */
  private advanceKilatChainHop(): void {
    const chain = this.kilatChain;
    if (!chain) return;

    // Mode dash kosong (tidak ada musuh dalam jangkauan)
    if (chain.targetIds.length === 0) {
      this.playerModel.root.visible = true;
      this.kilatLandingTimer = 0.22;
      this.kilatChain = null;
      return;
    }

    // Cari musuh hidup berikutnya di antrian target
    let target: EnemyEntity | undefined;
    while (chain.hopIndex < chain.targetIds.length) {
      const id = chain.targetIds[chain.hopIndex++];
      const found = this.enemies.find((e) => e.id === id && e.hp > 0 && e.postNumber <= this.currentPost);
      if (found) {
        target = found;
        break;
      }
    }

    if (!target) {
      // Selesai menyambar semua target: muncul kembali dalam pose kuda-kuda mendarat
      const anchor = chain.lastEnemyPos ?? chain.prevPos;
      const landX = anchor.x - Math.sin(this.pYaw) * 1.45;
      const landZ = anchor.z - Math.cos(this.pYaw) * 1.45;
      this.pPos.set(landX, getGroundHeightAt(landX, landZ), landZ);
      resolveTerrainObstacleCollision(this.pPos, 0.72, true);
      this.clampPlayerBounds();
      this.pPos.y = getGroundHeightAt(this.pPos.x, this.pPos.z);
      this.playerModel.root.position.copy(this.pPos);
      this.playerModel.root.rotation.y = this.pYaw;
      this.playerModel.root.visible = true;
      this.kilatLandingTimer = 0.24;
      this.kilatVfx.spawnSparkBurst(this.pPos, 10, 9.5, 0xfacc15, 0.28, 0.45);
      this.kilatVfx.spawnShockwaveRing(this.pPos, this.pPos.y, 0x38bdf8, 0.45, 4.4 * chain.radMult, 0.28, true);
      this.shakeAmp = Math.max(this.shakeAmp, 0.42);
      this.kilatChain = null;
      return;
    }

    // Arahkan kilat dari posisi sebelumnya tepat ke musuh berikutnya
    const prev = chain.prevPos.clone();
    const hitPos = target.pos.clone();
    this.pYaw = Math.atan2(hitPos.x - prev.x, hitPos.z - prev.z);

    // Jejak garis petir zigzag tajam & siluet afterimage semi-transparan di titik asal
    if (chain.lastEnemyPos) {
      this.kilatVfx.spawnAfterimage(prev, this.pYaw, chain.hopIndex % 2 === 0, this.giantScale, 0.32);
    }
    this.kilatVfx.spawnChainBolt(prev, hitPos, 0.28);
    this.kilatVfx.spawnSparkBurst(hitPos, 10, 12.5, chain.hopIndex % 2 === 0 ? 0xfacc15 : 0x38bdf8, 0.3, 1.0);
    this.kilatVfx.spawnShockwaveRing(hitPos, getGroundHeightAt(hitPos.x, hitPos.z), 0x38bdf8, 0.35, 3.0, 0.24, true);

    // Pindahkan posisi logis ke dekat target (menjaga agar kamera ikut menyapu mulus)
    this.pPos.set(hitPos.x, getGroundHeightAt(hitPos.x, hitPos.z), hitPos.z);
    this.clampPlayerBounds();
    this.pPos.y = getGroundHeightAt(this.pPos.x, this.pPos.z);

    // Damage sesuai stat jurus asli + micro hit-stop & getaran kamera mikro
    const isLast = chain.hopIndex >= chain.targetIds.length;
    this.damageEnemy(target, chain.hopDmg, 12, prev, true);
    this.hitstop = Math.max(this.hitstop, isLast ? 0.048 : 0.022);
    this.shakeAmp = Math.max(this.shakeAmp, isLast ? 0.56 : 0.32);
    sfx.slash(chain.hopIndex % 3);

    chain.prevPos.copy(hitPos);
    chain.lastEnemyPos = hitPos;
    chain.hopTimer = chain.hopInterval;
  }

  /** Tahap 2 & 3 Ultimate "Murka Petir Langit" — tiang petir raksasa dari y=25 ke tanah */
  private executeKilatSkyStrike(): void {
    const ult = this.kilatSkyUlt;
    this.kilatSkyUlt = null;
    if (!ult) return;

    this.kilatVfx.markIndicatorsStruck();

    // Filter HANYA musuh yang berada di dalam radius indikator
    const targets = this.enemies.filter(
      (e) =>
        e.postNumber <= this.currentPost &&
        e.hp > 0 &&
        Math.hypot(e.pos.x - ult.center.x, e.pos.z - ult.center.z) <= ult.radius,
    );

    const maxDirectBolts = 7;
    let flashed = false;
    for (let i = 0; i < Math.min(targets.length, maxDirectBolts); i++) {
      const e = targets[i];
      const gy = getGroundHeightAt(e.pos.x, e.pos.z);
      this.kilatVfx.spawnSkyBolt(e.pos.x, gy, e.pos.z, {
        thickness: i === 0 ? 0.36 : 0.25,
        duration: 0.44,
        branches: i === 0 ? 4 : 2,
        withFlashLight: !flashed,
        flashIntensity: 48,
        flashDistance: Math.max(30, ult.radius * 2.8),
      });
      this.kilatVfx.spawnSparkBurst(e.pos, 14, 14.5, 0xfacc15, 0.42, 0.65);
      flashed = true;
    }

    // Pastikan tetap ada tiang petir dramatis di dalam lingkaran indikator walau musuh sedikit
    const extraBolts = Math.max(targets.length === 0 ? 4 : 2, 4 - targets.length);
    for (let i = 0; i < extraBolts; i++) {
      const a = (i / extraBolts) * Math.PI * 2 + Math.random() * 0.45;
      const r = i === 0 && targets.length === 0 ? 0 : ult.radius * (0.28 + Math.random() * 0.56);
      const bx = ult.center.x + Math.cos(a) * r;
      const bz = ult.center.z + Math.sin(a) * r;
      const gy = getGroundHeightAt(bx, bz);
      this.kilatVfx.spawnSkyBolt(bx, gy, bz, {
        thickness: i === 0 && targets.length === 0 ? 0.4 : 0.24,
        duration: 0.42,
        branches: 3,
        withFlashLight: !flashed,
        flashIntensity: 46,
        flashDistance: Math.max(30, ult.radius * 2.8),
      });
      this.kilatVfx.spawnSparkBurst(new THREE.Vector3(bx, gy, bz), 10, 12.5, 0x38bdf8, 0.38, 0.45);
      flashed = true;
    }

    // Gelombang kejut melebar di permukaan tanah + percikan listrik menyebar ke segala arah
    this.kilatVfx.spawnShockwaveRing(ult.center, ult.groundY, 0x38bdf8, 0.8, ult.radius * 1.15, 0.5);
    this.kilatVfx.spawnShockwaveRing(ult.center, ult.groundY, 0xfacc15, 0.5, ult.radius * 0.85, 0.38, true);
    this.kilatVfx.spawnSparkBurst(ult.center, 22, 16.5, 0xffffff, 0.48, 0.55);

    // Hit-stop singkat & getaran kamera dampak petir
    this.hitstop = Math.max(this.hitstop, 0.065);
    this.shakeAmp = Math.max(this.shakeAmp, 1.05);
    sfx.hit(true);

    // Berikan damage HANYA ke musuh yang masuk di dalam radius indikator
    for (const e of targets) {
      this.damageEnemy(e, ult.dmg, 18, ult.center, true);
    }
  }

  private updateCamera(dt: number): void {
    const boss = this.enemies.find(
      (e) => e.postNumber === this.currentPost && (e.kind === 'boss' || e.kind === 'mini_boss'),
    );
    this.userZoomCurrent = THREE.MathUtils.damp(this.userZoomCurrent, this.userZoom, 8, dt);
    const isPortrait = this.camera.aspect < 1.0;
    const aspectBoost = isPortrait
      ? THREE.MathUtils.clamp(Math.sqrt(1 / Math.max(0.45, this.camera.aspect)), 1.0, 1.48)
      : 1.0;
    const zoom = (this.cameraZoomTimer > 0 ? 0.74 : 1.0) * this.userZoomCurrent * aspectBoost;

    const focusPos = this.getActiveFocusPos();
    const pGround = getGroundHeightAt(focusPos.x, focusPos.z);
    if (boss) {
      _v3.addVectors(focusPos, boss.pos).multiplyScalar(0.5);
      const dist = Math.min(34, Math.max(11, focusPos.distanceTo(boss.pos) * 0.62 + 9.5)) * zoom;
      _camGoal.set(
        focusPos.x * 0.64 + boss.pos.x * 0.36,
        pGround + (8.8 + dist * 0.25) * (isPortrait ? 1.08 : zoom),
        Math.max(focusPos.z, boss.pos.z) + dist * 0.88,
      );
      _camLook.set(_v3.x, _v3.y + 1.8, _v3.z);
    } else {
      const pathCX = getPathCenterX(focusPos.z);
      _camGoal.set(
        focusPos.x * 0.84 + pathCX * 0.16,
        pGround + 11.4 * zoom + (focusPos.y - pGround) * 0.35,
        focusPos.z + 16.5 * zoom,
      );
      _camLook.set(focusPos.x * 0.88 + pathCX * 0.12, pGround + 1.6 + (focusPos.y - pGround) * 0.25, focusPos.z - 6.0);
    }

    this.camCurrentPos.x = THREE.MathUtils.damp(this.camCurrentPos.x, _camGoal.x, 6.5, dt);
    this.camCurrentPos.y = THREE.MathUtils.damp(this.camCurrentPos.y, _camGoal.y, 6.5, dt);
    this.camCurrentPos.z = THREE.MathUtils.damp(this.camCurrentPos.z, _camGoal.z, 6.5, dt);

    this.camCurrentLook.x = THREE.MathUtils.damp(this.camCurrentLook.x, _camLook.x, 9, dt);
    this.camCurrentLook.y = THREE.MathUtils.damp(this.camCurrentLook.y, _camLook.y, 9, dt);
    this.camCurrentLook.z = THREE.MathUtils.damp(this.camCurrentLook.z, _camLook.z, 9, dt);

    const sx = (Math.random() - 0.5) * this.shakeAmp;
    const sy = (Math.random() - 0.5) * this.shakeAmp;
    this.camera.position.set(this.camCurrentPos.x + sx, this.camCurrentPos.y + sy, this.camCurrentPos.z);
    this.camera.lookAt(this.camCurrentLook);

    const baseFov = isPortrait ? 62 : 56;
    const targetFov = this.dashTimer > 0 || this.rushActiveTimer > 0 ? baseFov + 7 : this.cameraZoomTimer > 0 ? baseFov - 9 : baseFov;
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 10, dt);
      this.camera.updateProjectionMatrix();
    }
  }

  private emitHud(): void {
    const activeWave = this.postWaves.get(this.currentPost);
    const activeEnemies = this.enemies.filter((e) => e.postNumber <= this.currentPost);
    const boss = activeEnemies.find((e) => e.kind === 'boss' || e.kind === 'mini_boss');
    const centerZ = getPostCenterZ(this.currentPost);
    const centerBounds = getWorldXBoundsAtZ(centerZ);
    const halfSpanZ = POST_SPACING * 0.72;
    const zone = getZoneInfoForPost(getPostNumberAtZ(this.pPos.z));

    const blips: MiniMapBlip[] = [
      {
        x: THREE.MathUtils.clamp((this.pPos.x - centerBounds.centerX) / centerBounds.halfW, -1, 1),
        z: THREE.MathUtils.clamp((this.pPos.z - centerZ) / halfSpanZ, -1, 1),
        kind: 'player',
        yaw: this.pYaw,
      },
    ];
    if (this.partnerState) {
      blips.push({
        x: THREE.MathUtils.clamp((this.partnerPos.x - centerBounds.centerX) / centerBounds.halfW, -1, 1),
        z: THREE.MathUtils.clamp((this.partnerPos.z - centerZ) / halfSpanZ, -1, 1),
        kind: 'partner',
        yaw: this.partnerYaw,
      });
    }
    for (const e of activeEnemies) {
      blips.push({
        x: THREE.MathUtils.clamp((e.pos.x - centerBounds.centerX) / centerBounds.halfW, -1, 1),
        z: THREE.MathUtils.clamp((e.pos.z - centerZ) / halfSpanZ, -1, 1),
        kind: e.kind === 'boss' || e.kind === 'mini_boss' ? 'boss' : 'enemy',
      });
    }
    for (const c of [...this.clones, ...this.partnerClones]) {
      blips.push({
        x: THREE.MathUtils.clamp((c.pos.x - centerBounds.centerX) / centerBounds.halfW, -1, 1),
        z: THREE.MathUtils.clamp((c.pos.z - centerZ) / halfSpanZ, -1, 1),
        kind: 'clone',
      });
    }
    if (this.scrollSpawned && !this.scrollCollected) {
      blips.push({
        x: THREE.MathUtils.clamp((this.scrollPos.x - centerBounds.centerX) / centerBounds.halfW, -1, 1),
        z: THREE.MathUtils.clamp((this.scrollPos.z - centerZ) / halfSpanZ, -1, 1),
        kind: 'scroll',
      });
    }

    const postClearedCount = this.postStates.filter((s) => s === 'done').length;

    this.callbacks.onHudUpdate({
      phase: this.phase,
      hp: Math.round(this.pHp),
      maxHp: this.pMaxHp,
      chakra: Math.round(this.pChakra),
      maxChakra: this.pMaxChakra,
      combo: this.combo,
      comboTimer: this.comboTimer,
      score: Math.round(this.score),
      elapsed: this.elapsed,
      enemiesRemaining: this.totalEnemiesAllPosts - this.defeatedEnemiesAll,
      totalEnemies: this.totalEnemiesAllPosts,
      scrollSpawned: this.scrollSpawned,
      scrollCollected: this.scrollCollected,
      scrollDistance: Math.round(Math.hypot(this.pPos.x - this.scrollPos.x, this.pPos.z - this.scrollPos.z)),
      bossActive: Boolean(boss),
      bossName: boss?.name ?? '',
      bossTitle: boss?.title ?? '',
      bossHp: boss ? Math.max(0, Math.round(boss.hp)) : 0,
      bossMaxHp: boss?.maxHp ?? 1,
      bossShield: boss ? Math.max(0, Math.round(boss.shield)) : 0,
      bossMaxShield: boss?.maxShield ?? 0,
      bossIsMini: boss?.kind === 'mini_boss',
      bossTelegraph: boss && boss.state === 'windup' ? boss.attackName : '',
      cameraZoom: this.userZoom,
      graphicsQuality: this.graphicsQuality,
      currentPost: this.currentPost,
      totalPosts: POST_COUNT,
      postClearedCount,
      postStates: [...this.postStates],
      postEnemiesRemaining: this.getRemainingForPost(this.currentPost),
      postEnemiesTotal: activeWave?.totalEntities ?? 1,
      pendingHadithPost: this.pendingHadithPost,
      cooldowns: {
        shuriken: this.cdRush,
        jutsu: this.cdJutsu,
        ultimate: this.cdUltimate,
        dash: this.cdDash,
      },
      jutsuChakra: resolveCharacterSkill(this.character, this.globalConfig).jutsuChakra,
      ultimateChakra: resolveCharacterSkill(this.character, this.globalConfig).ultimateChakra,
      activeBuff: this.buffLabel,
      activeBuffTime: this.buffTimer,
      zoneName: zone.zoneName,
      weatherKind: zone.weatherKind,
      weatherLabel: zone.weatherLabel,
      bannerText: this.bannerTimer > 0 ? this.bannerText : '',
      bannerSub: this.bannerTimer > 0 ? this.bannerSub : '',
      bannerTimer: this.bannerTimer,
      blips,
      partnerOnline: Boolean(this.partnerState),
      partnerTag: this.localCoopRole === 'host' ? 'P2' : 'P1',
      partnerName: this.partnerState?.name,
      partnerHp: this.partnerState ? Math.round(this.partnerState.hp) : undefined,
      partnerMaxHp: this.partnerState ? Math.max(1, Math.round(this.partnerState.maxHp)) : undefined,
      coopMode: this.isCoopOnline,
      localDeaths: this.localDeaths,
      maxDeaths: COOP_MAX_DEATHS,
      partnerDeaths: this.partnerDeaths,
      isRespawning: this.isLocalDead,
      respawnTimer: this.respawnTimer,
      isSpectating: this.isSpectating,
      partnerSpectating: this.partnerDeaths >= COOP_MAX_DEATHS,
      coopAllDead: this.isCoopOnline && this.localDeaths >= COOP_MAX_DEATHS && this.partnerDeaths >= COOP_MAX_DEATHS,
    });
  }

  dispose(): void {
    this.disposed = true;
    sfx.stopHeroMusic();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleResize);
    window.visualViewport?.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('visibilitychange', this.handleVisibility);
    this.renderer.domElement.removeEventListener('wheel', this.handleWheel);
    this.renderer.domElement.removeEventListener('touchstart', this.handleTouchStart);
    this.renderer.domElement.removeEventListener('touchmove', this.handleTouchMove);
    this.renderer.domElement.removeEventListener('touchend', this.handleTouchEnd);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);
    this.weather?.dispose(this.scene);
    if (this.gpuParticles) {
      this.scene.remove(this.gpuParticles.points);
      this.gpuParticles.dispose();
      this.gpuParticles = null;
    }
    this.bloomPass?.dispose();
    this.bloomPass = null;
    this.composer?.dispose();
    this.composer = null;
    this.motionBlurPass = null;
    this.kilatVfx?.dispose();
    this.heroSkillVfx?.dispose();
    this.slashTrails?.dispose();
    this.env?.dispose();
    this.enemies.forEach((e) => {
      e.externalModel?.dispose();
      e.externalModel = undefined;
      this.disposeEnemyVisuals(e.model.root);
    });
    this.enemies = [];
    this.partnerState = null;
    this.partnerLastSeenMs = 0;
    this.removePartnerModel();
    if (this.playerExternalModel) {
      this.playerExternalModel.dispose();
      this.playerExternalModel = null;
    }
    this.disposeEnemyVisuals(this.playerModel.root);
    this.bossShotMat.dispose();
    this.miniBossShotMat.dispose();
    this.guardShotMat.dispose();
    Object.values(this.bossElementShotMats).forEach((m) => m.dispose());
    this.particleGeo.dispose();
    this.bossShotGeo.dispose();
    this.pillarGeo.dispose();
    this.scene.environment?.dispose();
    clearLoadedModelCache();
    this.renderer.dispose();
    this.container.innerHTML = '';
  }
}
