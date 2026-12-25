export type BiomeId =
  | 'hutan_jati'
  | 'benteng_kolonial'
  | 'pesisir_jawa'
  | 'desa_gunung'
  | 'keraton_kuno';

export type ElementId =
  | 'api'
  | 'tanah'
  | 'air'
  | 'udara'
  | 'kilat'
  | 'besi'
  | 'daun'
  | 'bayangan'
  | 'raksasa'
  | 'kayu';

export type HeadgearStyle =
  | 'blangkon'
  | 'udeng'
  | 'caping'
  | 'ikat_kepala'
  | 'mahkota'
  | 'tudung';

export type WeaponStyle =
  | 'keris_katana'
  | 'tombak_cadas'
  | 'cambuk_air'
  | 'pedang_angin'
  | 'belati_petir'
  | 'gada_besi'
  | 'kipas_daun'
  | 'clurit_bayangan'
  | 'palu_raksasa'
  | 'tombak_kayu';

export interface BiomeDefinition {
  id: BiomeId;
  name: string;
  subtitle: string;
  image: string;
  skyTop: number;
  skyHorizon: number;
  fogColor: number;
  fogDensity: number;
  groundBase: string;
  groundAccent: string;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  ambientTint: string;
}

export type BossElementKind = 'air' | 'duri' | 'api' | 'tanah' | 'angin';

export interface BossDefinition {
  id: string;
  name: string;
  title: string;
  element?: BossElementKind;
  colorPrimary: number;
  colorAccent: number;
  colorGlow: number;
  weaponType: 'cannon_sabre' | 'mace' | 'halberd' | 'rapier' | 'war_hammer' | 'twin_blades' | 'staff' | 'greatsword';
  scale: number;
  hpBase: number;
  damage: number;
  attackName: string;
  description: string;
}

export type MissionPathId =
  | 'alam_liar'
  | 'pemburu'
  | 'teka_teki'
  | 'bayangan'
  | 'diplomasi';

export interface MissionDefinition {
  stage: number; // 1..5
  pathId: MissionPathId;
  pathName: string;
  directionLabel: string;
  routeStyleLabel: string;
  routeFlowDesc: string;
  pathAccentHex: string;
  title: string;
  objective: string;
  biome: BiomeId;
  storyText: string;
  enemyCount: number;
  rangedCount: number;
  eliteCount: number;
  hasMiniBoss: boolean;
  hasBoss: boolean;
  scrollName: string;
  difficultyLabel: string;
}

export interface CharacterDefinition {
  id: string;
  order: number;
  name: string;
  title: string;
  region: string;
  element: ElementId;
  elementLabel: string;
  weaponName: string;
  weaponStyle: WeaponStyle;
  jutsuName: string;
  jutsuDesc: string;
  ultimateName: string;
  ultimateDesc: string;
  colorPrimary: number;
  colorSecondary: number;
  colorAccent: number;
  colorHex: string;
  accentHex: string;
  skinColor: number;
  headgear: HeadgearStyle;
  stats: {
    attack: number;   // 1-100
    speed: number;    // 1-100
    defense: number;  // 1-100
    chakra: number;   // 1-100
  };
  introStory: string;
  boss: BossDefinition;
  missions: MissionDefinition[];
}

export interface MiniMapBlip {
  x: number; // normalized -1..1
  z: number; // normalized -1..1
  kind: 'player' | 'partner' | 'enemy' | 'boss' | 'scroll' | 'clone';
  yaw?: number;
}

export interface HudSnapshot {
  phase: 'playing' | 'paused' | 'stage_clear' | 'game_over' | 'victory';
  hp: number;
  maxHp: number;
  chakra: number;
  maxChakra: number;
  combo: number;
  comboTimer: number;
  score: number;
  elapsed: number;
  enemiesRemaining: number;
  totalEnemies: number;
  scrollSpawned: boolean;
  scrollCollected: boolean;
  scrollDistance: number;
  bossActive: boolean;
  bossName: string;
  bossTitle: string;
  bossHp: number;
  bossMaxHp: number;
  bossShield: number;
  bossMaxShield: number;
  bossIsMini: boolean;
  bossTelegraph: string;
  cameraZoom: number;
  graphicsQuality: GraphicsQuality;
  currentPost: number; // 1..10
  totalPosts: number;  // 10
  postClearedCount: number;
  postStates: ('done' | 'active' | 'locked')[];
  postEnemiesRemaining: number;
  postEnemiesTotal: number;
  pendingHadithPost: number | null;
  cooldowns: {
    shuriken: number;
    jutsu: number;
    ultimate: number;
    dash: number;
  };
  jutsuChakra?: number;
  ultimateChakra?: number;
  activeBuff: string;
  activeBuffTime: number;
  zoneName: string;
  weatherKind: WeatherKind;
  weatherLabel: string;
  bannerText: string;
  bannerSub: string;
  bannerTimer: number;
  blips: MiniMapBlip[];
  partnerOnline?: boolean;
  partnerTag?: string;
  partnerName?: string;
  partnerHp?: number;
  partnerMaxHp?: number;
  coopMode?: boolean;
  localDeaths?: number;
  maxDeaths?: number;
  partnerDeaths?: number;
  isRespawning?: boolean;
  respawnTimer?: number;
  isSpectating?: boolean;
  partnerSpectating?: boolean;
  coopAllDead?: boolean;
}

export type WeatherKind =
  | 'cerah_panas'
  | 'hujan_deras'
  | 'angin_kencang'
  | 'badai_pasir'
  | 'daun_gugur';

export interface PurchaseOrder {
  id: string;
  buyerName: string;
  whatsapp: string;
  note: string;
  amount: string;
  createdAt: string;
  status: 'menunggu' | 'terverifikasi' | 'ditolak';
  issuedCode?: string;
}

export interface AccessCodeRecord {
  code: string;
  label: string;
  createdAt: string;
  active: boolean;
  usedBy?: string;
  usedAt?: string;
}

export interface PaymentSettings {
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  ewalletName: string;
  ewalletNumber: string;
  whatsappAdmin: string; // digits only e.g. 6281234567890
  priceLabel: string;
}

export interface CharacterSkillOverride {
  jutsuName?: string;
  jutsuDesc?: string;
  jutsuChakra: number;
  jutsuCooldown: number;
  jutsuDamageMult: number;
  jutsuRadiusMult: number;
  ultimateName?: string;
  ultimateDesc?: string;
  ultimateChakra: number;
  ultimateCooldown: number;
  ultimateDamageMult: number;
  ultimateRadiusMult: number;
}

export interface GlobalGameConfig extends PaymentSettings {
  trialMinutes: number;
  post1HpBonusPct: number;
  playerHpMultiplier: number;
  playerDamageMultiplier: number;
  enemyHpMultiplier: number;
  enemyDamageMultiplier: number;
  bossShieldMultiplier: number;
  hadithStrictPercent: number;
  announcement: string;
  maintenanceMode: boolean;
  characterSkills?: Record<string, CharacterSkillOverride>;
}

export type GraphicsQuality = 'hemat' | 'seimbang' | 'tinggi';

export interface GameProgress {
  accessGranted: boolean;
  activatedCode?: string;
  adminTestMode: boolean;
  /** Map characterId -> array of completed stage numbers (1..5) */
  completedStages: Record<string, number[]>;
  /** Highest unlocked weapon tier per characterId (0 = base, 1..4 = upgrade 1..4) */
  unlockedWeaponTiers?: Record<string, number>;
  /** Currently equipped weapon tier per characterId (0..4) */
  equippedWeaponTiers?: Record<string, number>;
  /** Best score per characterId */
  bestScores: Record<string, number>;
  /** Best completion time in seconds for full 5-stage clear */
  bestTimes: Record<string, number>;
  lastCharacterId?: string;
  muted: boolean;
  /** Offline localStorage graphics & camera preferences */
  graphicsQuality: GraphicsQuality;
  cameraZoom: number;
  /** Offline 15-minute free play trial */
  trialActive: boolean;
  trialRemainingSec: number;
  trialExhausted: boolean;
}

export type AppScreen =
  | 'title'
  | 'roster'
  | 'story_intro'
  | 'playing';

export type EndReason = 'stage_clear' | 'victory' | 'game_over';

export interface EngineActionTriggers {
  jump: boolean;
  attack: boolean;
  shuriken: boolean;
  jutsu: boolean;
  ultimate: boolean;
  dash: boolean;
}

export interface HadithItem {
  id: string;
  title: string;
  text: string;
  source: string;
}

export interface HadithRecording {
  id: string;
  hadithId: string;
  hadithTitle: string;
  hadithText: string;
  hadithSource: string;
  characterName: string;
  postNumber: number;
  stage: number;
  durationSec?: number;
  accuracy?: number;
  createdAt: string;
  /** Legacy field ignored for new recitation-only logs */
  audioDataUrl?: string;
}
