import * as THREE from 'three';
import type { BiomeId, MissionPathId, WeatherKind } from '../types/game';
import { BIOMES } from '../data/characters';
import { createArenaRingTexture, createSkyDomeTexture } from './textures';
import {
  disableShadowsOnObject,
  disposeObject3D,
  tryLoadExternalModel,
  type LoadedModelHandle,
} from './modelLoader';

export const POST_COUNT = 10;
export const POST_SPACING = 38;
export const FIELD_HALF_WIDTH = 30;
export const FIELD_SOUTH_Z = 18;
export const FIELD_NORTH_Z = FIELD_SOUTH_Z - POST_COUNT * POST_SPACING; // -362

export interface ZoneInfo {
  postNumber: number;
  zoneName: string;
  zoneKey: 'valley' | 'village' | 'mountain' | 'desert' | 'castle';
  weatherKind: WeatherKind;
  weatherLabel: string;
  skyTop: number;
  skyHorizon: number;
  fogColor: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  rimColor: number;
  rimIntensity: number;
  ambientParticleColor: number;
  windStrength: number; // 0.3 calm .. 2.4 howling gale
  windDirX: number;
  windDirZ: number;
}

export const ZONE_SCHEDULE: ZoneInfo[] = [
  {
    postNumber: 1,
    zoneName: 'Lembah Hijau',
    zoneKey: 'valley',
    weatherKind: 'cerah_panas',
    weatherLabel: 'Cerah Panas',
    skyTop: 0x3b78b8,
    skyHorizon: 0xdfe8c2,
    fogColor: 0x99b597,
    fogDensity: 0.0098,
    sunColor: 0xffebb0,
    sunIntensity: 2.45,
    hemiSky: 0xd4ebff,
    hemiGround: 0x4b5c34,
    rimColor: 0xa6e0ff,
    rimIntensity: 0.9,
    ambientParticleColor: 0xe8dfa0,
    windStrength: 0.55,
    windDirX: 0.85,
    windDirZ: 0.25,
  },
  {
    postNumber: 2,
    zoneName: 'Hutan Jati Lembah',
    zoneKey: 'valley',
    weatherKind: 'daun_gugur',
    weatherLabel: 'Daun Berguguran',
    skyTop: 0x3c5e48,
    skyHorizon: 0xd9b879,
    fogColor: 0x7c8a66,
    fogDensity: 0.012,
    sunColor: 0xffcf7e,
    sunIntensity: 2.25,
    hemiSky: 0xc8dbb0,
    hemiGround: 0x463a25,
    rimColor: 0xbde6b8,
    rimIntensity: 0.95,
    ambientParticleColor: 0xd9c275,
    windStrength: 0.95,
    windDirX: 0.92,
    windDirZ: 0.35,
  },
  {
    postNumber: 3,
    zoneName: 'Pedesaan Sawah',
    zoneKey: 'village',
    weatherKind: 'angin_kencang',
    weatherLabel: 'Angin Kencang',
    skyTop: 0x3b6787,
    skyHorizon: 0xc8dfd7,
    fogColor: 0x89a39d,
    fogDensity: 0.0112,
    sunColor: 0xffe8b5,
    sunIntensity: 2.15,
    hemiSky: 0xbcd8e6,
    hemiGround: 0x4d5635,
    rimColor: 0x99d6ff,
    rimIntensity: 0.95,
    ambientParticleColor: 0xe6e0c3,
    windStrength: 1.95,
    windDirX: 1.0,
    windDirZ: 0.22,
  },
  {
    postNumber: 4,
    zoneName: 'Desa Jembatan',
    zoneKey: 'village',
    weatherKind: 'hujan_deras',
    weatherLabel: 'Hujan Deras',
    skyTop: 0x1e2c3d,
    skyHorizon: 0x4a6073,
    fogColor: 0x2d4052,
    fogDensity: 0.0155,
    sunColor: 0xb8cde0,
    sunIntensity: 1.35,
    hemiSky: 0x7694b0,
    hemiGround: 0x282e2a,
    rimColor: 0x7ec5ff,
    rimIntensity: 1.15,
    ambientParticleColor: 0x9dd8ff,
    windStrength: 1.55,
    windDirX: 0.72,
    windDirZ: 0.65,
  },
  {
    postNumber: 5,
    zoneName: 'Ngarai Pegunungan',
    zoneKey: 'mountain',
    weatherKind: 'angin_kencang',
    weatherLabel: 'Angin Gunung',
    skyTop: 0x334659,
    skyHorizon: 0xa1b1c0,
    fogColor: 0x6f8191,
    fogDensity: 0.0132,
    sunColor: 0xe8eff8,
    sunIntensity: 1.95,
    hemiSky: 0xb2c9dc,
    hemiGround: 0x3d4045,
    rimColor: 0x8ccaff,
    rimIntensity: 1.05,
    ambientParticleColor: 0xd4e6f5,
    windStrength: 2.25,
    windDirX: -0.95,
    windDirZ: 0.3,
  },
  {
    postNumber: 6,
    zoneName: 'Puncak Batu',
    zoneKey: 'mountain',
    weatherKind: 'hujan_deras',
    weatherLabel: 'Badai Hujan',
    skyTop: 0x162130,
    skyHorizon: 0x394b5e,
    fogColor: 0x243447,
    fogDensity: 0.0162,
    sunColor: 0x9fb8d1,
    sunIntensity: 1.25,
    hemiSky: 0x62809e,
    hemiGround: 0x23272c,
    rimColor: 0x78c4ff,
    rimIntensity: 1.2,
    ambientParticleColor: 0x96d5ff,
    windStrength: 1.85,
    windDirX: -0.78,
    windDirZ: 0.62,
  },
  {
    postNumber: 7,
    zoneName: 'Lembah Gurun',
    zoneKey: 'desert',
    weatherKind: 'badai_pasir',
    weatherLabel: 'Badai Pasir',
    skyTop: 0x7d4c24,
    skyHorizon: 0xe0a55e,
    fogColor: 0xa67442,
    fogDensity: 0.0158,
    sunColor: 0xffc975,
    sunIntensity: 2.4,
    hemiSky: 0xebbd7a,
    hemiGround: 0x6e4724,
    rimColor: 0xffba70,
    rimIntensity: 1.0,
    ambientParticleColor: 0xffcf78,
    windStrength: 2.15,
    windDirX: 0.96,
    windDirZ: 0.28,
  },
  {
    postNumber: 8,
    zoneName: 'Benteng Pasir',
    zoneKey: 'desert',
    weatherKind: 'cerah_panas',
    weatherLabel: 'Panas Terik',
    skyTop: 0x3d5c82,
    skyHorizon: 0xe8b068,
    fogColor: 0xa87c4b,
    fogDensity: 0.0112,
    sunColor: 0xffd585,
    sunIntensity: 2.55,
    hemiSky: 0xf5d095,
    hemiGround: 0x704926,
    rimColor: 0xffc178,
    rimIntensity: 1.0,
    ambientParticleColor: 0xffd27a,
    windStrength: 0.85,
    windDirX: 0.8,
    windDirZ: 0.15,
  },
  {
    postNumber: 9,
    zoneName: 'Pelataran Istana',
    zoneKey: 'castle',
    weatherKind: 'daun_gugur',
    weatherLabel: 'Angin & Daun',
    skyTop: 0x361e24,
    skyHorizon: 0xd47644,
    fogColor: 0x5c362c,
    fogDensity: 0.0128,
    sunColor: 0xffb366,
    sunIntensity: 2.25,
    hemiSky: 0xd99672,
    hemiGround: 0x33221c,
    rimColor: 0xffa86b,
    rimIntensity: 1.08,
    ambientParticleColor: 0xff9242,
    windStrength: 1.4,
    windDirX: 0.88,
    windDirZ: 0.32,
  },
  {
    postNumber: 10,
    zoneName: 'Kastil Agung',
    zoneKey: 'castle',
    weatherKind: 'hujan_deras',
    weatherLabel: 'Badai Klimaks',
    skyTop: 0x131120,
    skyHorizon: 0x4f242c,
    fogColor: 0x231b2c,
    fogDensity: 0.0148,
    sunColor: 0xff9861,
    sunIntensity: 1.65,
    hemiSky: 0x6f5973,
    hemiGround: 0x1f171b,
    rimColor: 0x8bb0ff,
    rimIntensity: 1.25,
    ambientParticleColor: 0xff7e3b,
    windStrength: 2.1,
    windDirX: -0.82,
    windDirZ: 0.55,
  },
];

// ---------------------------------------------------------------------------
// Deterministic Terrain Profile & Dynamic Road Features (Hills, Rivers,
// Bridges, Archway Gates, Trenches/Parit, Boulder Piles)
// ---------------------------------------------------------------------------

export interface RiverCrossing {
  z: number;
  halfDepth: number; // along Z
  baseY: number;
  waterY: number;
  depth: number;
  flowDir: -1 | 1;
  flowSpeed: number;
  bridgeX: number;
  bridgeHalfW: number;
  bridgeArch: number;
  style: 'timber' | 'stone' | 'royal';
  tintHex: number;
}

export interface TrenchFeature {
  z: number;
  centerX: number;
  halfW: number;
  halfDepth: number;
  depth: number;
  hasPuddle: boolean;
}

export interface TerrainBoulder {
  x: number;
  z: number;
  radius: number;
  height: number;
  style: 'mossy' | 'granite' | 'sandstone' | 'obsidian';
  seed: number;
}

interface TerrainArchetypeConfig {
  curveAmp1: number;
  curveAmp2: number;
  curveFreq1: number;
  curveFreq2: number;
  hillAmp: number;
  hillFreqX: number;
  hillFreqZ: number;
  roadHalfW: number;
  riverPosts: Array<{
    afterPost: number;
    halfDepth: number;
    depth: number;
    bridgeHalfW: number;
    bridgeArch: number;
    bridgeOffset: number;
    flowSpeed: number;
    style: 'timber' | 'stone' | 'royal';
  }>;
  trenchPosts: number[];
  boulderDensity: number;
}

const PATH_CONFIGS: Record<MissionPathId, TerrainArchetypeConfig> = {
  alam_liar: {
    curveAmp1: 36,
    curveAmp2: 18,
    curveFreq1: 0.022,
    curveFreq2: 0.048,
    hillAmp: 0.95,
    hillFreqX: 0.11,
    hillFreqZ: 0.085,
    roadHalfW: 24.5,
    riverPosts: [
      { afterPost: 1, halfDepth: 5.0, depth: 1.25, bridgeHalfW: 6.2, bridgeArch: 1.05, bridgeOffset: 0, flowSpeed: 1.65, style: 'timber' },
      { afterPost: 3, halfDepth: 5.4, depth: 1.35, bridgeHalfW: 5.8, bridgeArch: 1.2, bridgeOffset: -2.2, flowSpeed: 1.9, style: 'timber' },
      { afterPost: 5, halfDepth: 4.8, depth: 1.3, bridgeHalfW: 5.4, bridgeArch: 1.35, bridgeOffset: 2.0, flowSpeed: 2.35, style: 'stone' },
      { afterPost: 8, halfDepth: 5.2, depth: 1.25, bridgeHalfW: 6.8, bridgeArch: 1.25, bridgeOffset: 0, flowSpeed: 1.5, style: 'royal' },
    ],
    trenchPosts: [2, 4, 6, 7],
    boulderDensity: 20,
  },
  pemburu: {
    curveAmp1: 26,
    curveAmp2: 20,
    curveFreq1: 0.025,
    curveFreq2: 0.056,
    hillAmp: 1.15,
    hillFreqX: 0.13,
    hillFreqZ: 0.098,
    roadHalfW: 22.8,
    riverPosts: [
      { afterPost: 2, halfDepth: 4.9, depth: 1.35, bridgeHalfW: 5.2, bridgeArch: 1.25, bridgeOffset: 2.5, flowSpeed: 2.3, style: 'timber' },
      { afterPost: 5, halfDepth: 5.5, depth: 1.45, bridgeHalfW: 5.0, bridgeArch: 1.5, bridgeOffset: -2.5, flowSpeed: 2.6, style: 'stone' },
      { afterPost: 8, halfDepth: 5.0, depth: 1.3, bridgeHalfW: 6.4, bridgeArch: 1.3, bridgeOffset: 0, flowSpeed: 1.85, style: 'royal' },
    ],
    trenchPosts: [1, 3, 4, 6, 7],
    boulderDensity: 24,
  },
  teka_teki: {
    curveAmp1: 30,
    curveAmp2: 24,
    curveFreq1: 0.028,
    curveFreq2: 0.068,
    hillAmp: 0.78,
    hillFreqX: 0.145,
    hillFreqZ: 0.11,
    roadHalfW: 23.2,
    riverPosts: [
      { afterPost: 1, halfDepth: 4.6, depth: 1.2, bridgeHalfW: 5.4, bridgeArch: 1.0, bridgeOffset: -2.5, flowSpeed: 1.4, style: 'stone' },
      { afterPost: 4, halfDepth: 5.2, depth: 1.3, bridgeHalfW: 5.2, bridgeArch: 1.25, bridgeOffset: 2.5, flowSpeed: 1.75, style: 'stone' },
      { afterPost: 6, halfDepth: 4.8, depth: 1.25, bridgeHalfW: 5.5, bridgeArch: 1.15, bridgeOffset: -1.8, flowSpeed: 1.6, style: 'stone' },
      { afterPost: 8, halfDepth: 5.4, depth: 1.3, bridgeHalfW: 6.6, bridgeArch: 1.35, bridgeOffset: 0, flowSpeed: 1.5, style: 'royal' },
    ],
    trenchPosts: [2, 3, 5, 7, 9],
    boulderDensity: 22,
  },
  bayangan: {
    curveAmp1: 38,
    curveAmp2: 19,
    curveFreq1: 0.024,
    curveFreq2: 0.058,
    hillAmp: 1.02,
    hillFreqX: 0.125,
    hillFreqZ: 0.105,
    roadHalfW: 22.5,
    riverPosts: [
      { afterPost: 2, halfDepth: 4.8, depth: 1.25, bridgeHalfW: 4.9, bridgeArch: 1.1, bridgeOffset: -3.2, flowSpeed: 2.2, style: 'timber' },
      { afterPost: 4, halfDepth: 5.1, depth: 1.35, bridgeHalfW: 4.8, bridgeArch: 1.35, bridgeOffset: 3.0, flowSpeed: 2.45, style: 'timber' },
      { afterPost: 7, halfDepth: 4.9, depth: 1.25, bridgeHalfW: 5.6, bridgeArch: 1.2, bridgeOffset: -2.0, flowSpeed: 1.9, style: 'stone' },
    ],
    trenchPosts: [1, 3, 5, 6, 8],
    boulderDensity: 23,
  },
  diplomasi: {
    curveAmp1: 28,
    curveAmp2: 12,
    curveFreq1: 0.019,
    curveFreq2: 0.039,
    hillAmp: 0.68,
    hillFreqX: 0.095,
    hillFreqZ: 0.072,
    roadHalfW: 25.4,
    riverPosts: [
      { afterPost: 1, halfDepth: 5.0, depth: 1.2, bridgeHalfW: 7.4, bridgeArch: 1.15, bridgeOffset: 0, flowSpeed: 1.35, style: 'timber' },
      { afterPost: 3, halfDepth: 5.6, depth: 1.3, bridgeHalfW: 7.2, bridgeArch: 1.25, bridgeOffset: 0, flowSpeed: 1.5, style: 'stone' },
      { afterPost: 6, halfDepth: 5.2, depth: 1.25, bridgeHalfW: 7.2, bridgeArch: 1.3, bridgeOffset: 0, flowSpeed: 1.55, style: 'stone' },
      { afterPost: 8, halfDepth: 6.0, depth: 1.4, bridgeHalfW: 8.2, bridgeArch: 1.45, bridgeOffset: 0, flowSpeed: 1.45, style: 'royal' },
    ],
    trenchPosts: [2, 4, 5, 7],
    boulderDensity: 17,
  },
};

let activePathId: MissionPathId = 'alam_liar';
let activeHeroOrder = 1;
let activeRivers: RiverCrossing[] = [];
let activeTrenches: TrenchFeature[] = [];
let activeBoulders: TerrainBoulder[] = [];

function createSeededRand(seedInit: number): () => number {
  let seed = seedInit >>> 0;
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function getBaseMacroHeightAt(z: number): number {
  const s = THREE.MathUtils.clamp(FIELD_SOUTH_Z - z, 0, POST_COUNT * POST_SPACING);
  const v1 = smoothstep(68, 92, s) * 1.1;
  const v2 = smoothstep(144, 174, s) * 2.0;
  const v3 = smoothstep(218, 248, s) * -1.45;
  const v4 = smoothstep(292, 326, s) * 2.15;
  return v1 + v2 + v3 + v4;
}

/** Smooth winding S-curve spine center X for any world Z coordinate. */
export function getPathCenterX(z: number): number {
  const s = FIELD_SOUTH_Z - z; // 0 at south start .. 380 at north castle
  if (s <= 0) return 0;
  const cfg = PATH_CONFIGS[activePathId];
  const heroPhase = (activeHeroOrder - 1) * 0.42;
  const env = Math.min(1, s / 42);
  const smooth = env * env * (3 - 2 * env);
  return (
    smooth *
    (Math.sin(s * cfg.curveFreq1 + heroPhase * 0.35) * cfg.curveAmp1 +
      Math.sin(s * cfg.curveFreq2 + 0.7 + heroPhase * 0.5) * cfg.curveAmp2 +
      Math.cos(s * 0.013 - 0.5) * 10 -
      Math.sin(heroPhase * 0.35) * cfg.curveAmp1 -
      Math.sin(0.7 + heroPhase * 0.5) * cfg.curveAmp2 -
      10 * Math.cos(-0.5))
  );
}

/** Configure deterministic terrain features for the active mission across all 10 heroes (synced in Online 2P). */
export function configureActiveTerrain(pathId: MissionPathId, heroOrder: number): void {
  activePathId = PATH_CONFIGS[pathId] ? pathId : 'alam_liar';
  activeHeroOrder = Math.max(1, Math.min(10, Math.round(heroOrder || 1)));
  const cfg = PATH_CONFIGS[activePathId];
  const rand = createSeededRand(
    activeHeroOrder * 7919 + activePathId.length * 131 + activePathId.charCodeAt(0) * 97,
  );

  // Build deterministic flowing river crossings with arched bridges
  activeRivers = cfg.riverPosts.map((rp, idx) => {
    const z = getPostNorthZ(rp.afterPost) + 8.5;
    const cx = getPathCenterX(z);
    const baseY = getBaseMacroHeightAt(z);
    const post = getPostNumberAtZ(z);
    const tintHex =
      post >= 8
        ? 0x1e6078
        : post >= 7
          ? 0x2a8c8f
          : post >= 5
            ? 0x34789c
            : post >= 3
              ? 0x227da3
              : 0x2892bf;
    return {
      z,
      halfDepth: rp.halfDepth,
      baseY,
      waterY: baseY - 0.32,
      depth: rp.depth,
      flowDir: (idx + activeHeroOrder) % 2 === 0 ? 1 : -1,
      flowSpeed: rp.flowSpeed + (rand() - 0.5) * 0.35,
      bridgeX: cx + rp.bridgeOffset * (activeHeroOrder % 2 === 0 ? -1 : 1),
      bridgeHalfW: rp.bridgeHalfW,
      bridgeArch: rp.bridgeArch,
      style: rp.style,
      tintHex,
    };
  });

  // Build deterministic trenches / parit-parit inside select posts
  activeTrenches = [];
  for (const p of cfg.trenchPosts) {
    const cz = getPostCenterZ(p);
    const zOffset = (rand() > 0.5 ? 1 : -1) * (4.5 + rand() * 3.0);
    const z = cz + zOffset;
    // Skip if too close to any river crossing or gate
    if (activeRivers.some((r) => Math.abs(r.z - z) < r.halfDepth + 6.5)) continue;
    const cx = getPathCenterX(z);
    const hw = getPathHalfWidth(z);
    const sideShift = (rand() - 0.5) * hw * 0.55;
    activeTrenches.push({
      z,
      centerX: cx + sideShift,
      halfW: 7.5 + rand() * 4.5,
      halfDepth: 2.35 + rand() * 0.85,
      depth: 0.92 + rand() * 0.28,
      hasPuddle: p <= 6 || p === 9 || rand() > 0.55,
    });
  }

  // Build deterministic boulder piles / tumpukan bebatuan (flanks & tactical chicanes)
  activeBoulders = [];
  for (let i = 0; i < cfg.boulderDensity; i++) {
    const t = (i + 0.4 + rand() * 0.2) / cfg.boulderDensity;
    const z = FIELD_SOUTH_Z - 14 - t * (POST_COUNT * POST_SPACING - 48);
    const post = getPostNumberAtZ(z);
    if (post === 10 && Math.abs(z - getPostCenterZ(10)) < 12) continue; // Keep climax boss arena center open
    // Avoid checkpoint energy gates & river crossings
    if (Math.abs(z - getPostNorthZ(post)) < 6.5) continue;
    if (post > 1 && Math.abs(z - getPostNorthZ(post - 1)) < 6.5) continue;
    if (activeRivers.some((r) => Math.abs(r.z - z) < r.halfDepth + 6.0)) continue;
    if (activeTrenches.some((tr) => Math.abs(tr.z - z) < tr.halfDepth + 4.5)) continue;

    const cx = getPathCenterX(z);
    const hw = getPathHalfWidth(z);
    const side = i % 2 === 0 ? -1 : 1;
    // Alternate between lane-edge piles and staggered mid-lane tactical cover (never dead-center spawn/scroll)
    const laneFactor = i % 3 === 0 ? 0.34 + rand() * 0.18 : 0.62 + rand() * 0.22;
    const x = cx + side * hw * laneFactor;
    const radius = 1.65 + rand() * 1.15;
    const height = 1.35 + rand() * 1.45;
    const style: TerrainBoulder['style'] =
      post >= 9 ? 'obsidian' : post >= 7 ? 'sandstone' : post >= 5 ? 'granite' : 'mossy';

    // Ensure boulders don't overlap each other into impassable walls
    if (activeBoulders.some((b) => Math.hypot(b.x - x, b.z - z) < b.radius + radius + 3.4)) continue;
    activeBoulders.push({ x, z, radius, height, style, seed: Math.floor(rand() * 10000) });
  }
}

// Initialize default terrain profile so module helpers work even before engine mounts
configureActiveTerrain('alam_liar', 1);

export function getActiveRivers(): readonly RiverCrossing[] {
  return activeRivers;
}

export function getActiveBoulders(): readonly TerrainBoulder[] {
  return activeBoulders;
}

export function isPointInFlowingWater(
  x: number,
  z: number,
): { inWater: boolean; flowX: number; flowZ: number; waterY: number } {
  for (const r of activeRivers) {
    if (Math.abs(z - r.z) <= r.halfDepth - 0.15) {
      // On top of arched bridge deck = dry & elevated!
      if (Math.abs(x - r.bridgeX) <= r.bridgeHalfW + 0.35) {
        return { inWater: false, flowX: 0, flowZ: 0, waterY: r.waterY };
      }
      return {
        inWater: true,
        flowX: r.flowDir * r.flowSpeed * 0.85,
        flowZ: 0,
        waterY: r.waterY,
      };
    }
  }
  return { inWater: false, flowX: 0, flowZ: 0, waterY: 0 };
}

/** Pushes an actor smoothly out of solid boulder piles unless they jump high enough over them. */
export function resolveTerrainObstacleCollision(
  pos: THREE.Vector3,
  actorRadius: number,
  allowJumpOver = true,
): void {
  for (const b of activeBoulders) {
    const dx = pos.x - b.x;
    const dz = pos.z - b.z;
    const minDist = b.radius + actorRadius;
    const dSq = dx * dx + dz * dz;
    if (dSq >= minDist * minDist) continue;
    if (allowJumpOver) {
      const groundAtRock = getTerrainSurfaceHeightAt(b.x, b.z);
      if (pos.y > groundAtRock + b.height * 0.62) continue;
    }
    const d = Math.sqrt(dSq);
    if (d > 0.0001) {
      const push = minDist - d;
      pos.x += (dx / d) * push;
      pos.z += (dz / d) * push;
    } else {
      pos.x += minDist;
    }
  }
}

export function getZoneInfoForPost(postNumber: number): ZoneInfo {
  const idx = THREE.MathUtils.clamp(Math.round(postNumber) - 1, 0, ZONE_SCHEDULE.length - 1);
  return ZONE_SCHEDULE[idx];
}

export function getPostNumberAtZ(z: number): number {
  const raw = Math.floor((FIELD_SOUTH_Z - z) / POST_SPACING) + 1;
  return THREE.MathUtils.clamp(raw, 1, POST_COUNT);
}

/** Approximate yaw angle (radians around Y) of the road tangent heading north (-Z). */
export function getPathTangentAngle(z: number): number {
  const dx = getPathCenterX(z - 1.5) - getPathCenterX(z + 1.5);
  const dz = -3.0;
  return Math.atan2(dx, -dz);
}

/** Half-width of playable winding combat arena at a given world Z. */
export function getPathHalfWidth(z: number): number {
  const s = THREE.MathUtils.clamp(FIELD_SOUTH_Z - z, 0, POST_COUNT * POST_SPACING);
  const postIdx = (s % POST_SPACING) / POST_SPACING; // 0..1 inside post
  const cfg = PATH_CONFIGS[activePathId];
  const plazaBump = Math.sin(postIdx * Math.PI) * 5.4;
  const castleBonus = s > POST_COUNT * POST_SPACING - POST_SPACING * 1.15 ? 5.5 : 0;
  return cfg.roadHalfW + plazaBump + castleBonus;
}

export function getWorldXBoundsAtZ(z: number): {
  centerX: number;
  halfW: number;
  minX: number;
  maxX: number;
} {
  const centerX = getPathCenterX(z);
  const halfW = getPathHalfWidth(z);
  return { centerX, halfW, minX: centerX - halfW, maxX: centerX + halfW };
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Underlying terrain surface height (hills, undulating ground, carved trenches & riverbeds)
 * WITHOUT elevated bridge decks — used to build the 3D ground mesh beneath water & bridges.
 */
export function getTerrainSurfaceHeightAt(x: number, z: number): number {
  const s = THREE.MathUtils.clamp(FIELD_SOUTH_Z - z, 0, POST_COUNT * POST_SPACING);
  const macroY = getBaseMacroHeightAt(z);
  const cfg = PATH_CONFIGS[activePathId];
  const heroPhase = (activeHeroOrder - 1) * 0.77;
  const cx = getPathCenterX(z);
  const dx = x - cx;

  // Damp undulations cleanly at spawn, Boss Plaza Pos 10 center, and checkpoint gates
  const spawnMask = smoothstep(4, 18, s);
  const bossDist = Math.abs(z - getPostCenterZ(POST_COUNT));
  const bossMask = smoothstep(8, 17, bossDist);
  const gateIdx = (s % POST_SPACING) / POST_SPACING;
  const gateMask = 0.55 + 0.45 * Math.sin(gateIdx * Math.PI);

  // Rolling hills + side embankments (higher hill ridges along outer edges!)
  const hw = getPathHalfWidth(z);
  const edgeNorm = Math.min(1.6, Math.abs(dx) / Math.max(1, hw));
  const sideSlope = smoothstep(0.62, 1.35, edgeNorm) * 1.45;
  const wave =
    Math.sin(z * cfg.hillFreqZ + heroPhase) * 0.52 +
    Math.cos(dx * cfg.hillFreqX + z * 0.045 - heroPhase * 0.6) * 0.34 +
    Math.sin((dx + z * 0.6) * 0.075 + heroPhase * 0.4) * 0.24;
  let hillLift = (wave * cfg.hillAmp + sideSlope) * spawnMask * bossMask * gateMask;

  // Carve flowing riverbeds cleanly across the entire valley width
  let riverCarve = 0;
  let riverDampHills = 1;
  for (const r of activeRivers) {
    const dz = Math.abs(z - r.z);
    if (dz < r.halfDepth + 3.4) {
      const bank = smoothstep(r.halfDepth + 3.2, r.halfDepth - 0.8, dz);
      riverCarve = Math.max(riverCarve, bank * r.depth);
      riverDampHills = Math.min(riverDampHills, 1 - bank * 0.96);
    }
  }
  hillLift *= riverDampHills;

  // Carve recessed defensive trenches / parit-parit
  let trenchCarve = 0;
  for (const tr of activeTrenches) {
    const dz = Math.abs(z - tr.z);
    const tdx = Math.abs(x - tr.centerX);
    if (dz < tr.halfDepth + 1.8 && tdx < tr.halfW + 2.0) {
      const fz = smoothstep(tr.halfDepth + 1.6, tr.halfDepth - 0.7, dz);
      const fx = smoothstep(tr.halfW + 1.8, tr.halfW - 1.4, tdx);
      trenchCarve = Math.max(trenchCarve, tr.depth * fz * fx);
    }
  }

  return macroY + hillLift - riverCarve - trenchCarve;
}

/**
 * Playable ground height for all characters, enemies, shadows, particles & pickups.
 * Seamlessly lifts actors across arched bridges while dipping them into riverbeds & trenches!
 */
export function getGroundHeightAt(x: number, z: number): number {
  const terrainY = getTerrainSurfaceHeightAt(x, z);
  for (const r of activeRivers) {
    const dz = Math.abs(z - r.z);
    const rampHalf = r.halfDepth + 2.4;
    if (dz <= rampHalf) {
      const bx = Math.abs(x - r.bridgeX);
      if (bx <= r.bridgeHalfW + 0.55) {
        const edgeBlend = smoothstep(r.bridgeHalfW + 0.55, r.bridgeHalfW - 0.35, bx);
        const norm = dz / rampHalf; // 0 at bridge crown, 1 at bank ramp
        const arch = Math.cos(norm * Math.PI * 0.5) * r.bridgeArch;
        const deckY = r.baseY + arch + 0.12;
        return THREE.MathUtils.lerp(terrainY, Math.max(terrainY, deckY), edgeBlend);
      }
    }
  }
  return terrainY;
}

/** Returns world-space center Z of a 1-indexed post (1..10). */
export function getPostCenterZ(postNumber: number): number {
  return FIELD_SOUTH_Z - (postNumber - 0.5) * POST_SPACING;
}

/** Returns world-space north boundary Z (barrier line) of a 1-indexed post (1..10). */
export function getPostNorthZ(postNumber: number): number {
  return FIELD_SOUTH_Z - postNumber * POST_SPACING;
}

/** Returns world-space south boundary Z of a 1-indexed post (1..10). */
export function getPostSouthZ(postNumber: number): number {
  return FIELD_SOUTH_Z - (postNumber - 1) * POST_SPACING;
}

export interface CheckpointGate {
  postNumber: number; // barrier sits at north edge of this post (1..9)
  z: number;
  centerX: number;
  halfW: number;
  groundY: number;
  barrierGroup: THREE.Group;
  barrierMesh: THREE.Mesh;
  sealRings: THREE.Mesh[];
  pillarGlows: THREE.Mesh[];
  opened: boolean;
  openProgress: number; // 0 = closed, 1 = open
}

export interface SwayingTree {
  group: THREE.Group;
  baseRotX: number;
  baseRotZ: number;
  phase: number;
  flex: number;
}

export interface WavingBanner {
  mesh: THREE.Mesh;
  phase: number;
  baseRotY: number;
}

export interface FlowingWater {
  tex: THREE.CanvasTexture;
  flowDir: -1 | 1;
  flowSpeed: number;
}

export interface WaterFoamStrip {
  mesh: THREE.Mesh;
  centerX: number;
  halfSpan: number;
  flowDir: -1 | 1;
  speed: number;
}

export interface AmbientParticleSystem {
  points: THREE.Points;
  positions: Float32Array;
  velocities: Float32Array;
  phases: Float32Array;
  count: number;
  texture: THREE.CanvasTexture;
}

export interface BuiltEnvironment {
  group: THREE.Group;
  skyDome: THREE.Mesh;
  skyMat: THREE.MeshBasicMaterial;
  keyLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  rimLight: THREE.DirectionalLight;
  flameMeshes: THREE.Mesh[];
  gates: CheckpointGate[];
  swayingTrees: SwayingTree[];
  wavingBanners: WavingBanner[];
  clouds: THREE.Group[];
  flowingWaters: FlowingWater[];
  foamStrips: WaterFoamStrip[];
  ambientParticles: AmbientParticleSystem;
  externalHandles: LoadedModelHandle[];
  dispose: () => void;
}

/** Crisp pixelated Minecraft-style procedural texture generator. */
function createVoxelBlockTexture(
  baseHex: string,
  accentHex1: string,
  accentHex2: string,
  pattern: 'grass' | 'stone' | 'sand' | 'cobble' | 'planks' = 'grass',
): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  let seed = baseHex.charCodeAt(1) * 997 + pattern.length * 131;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const px = 8;
  for (let y = 0; y < size; y += px) {
    for (let x = 0; x < size; x += px) {
      if (pattern === 'cobble') {
        ctx.fillStyle = rand() > 0.5 ? accentHex1 : rand() > 0.4 ? accentHex2 : baseHex;
        ctx.fillRect(x + 1, y + 1, px - 2, px - 2);
      } else if (pattern === 'planks') {
        ctx.fillStyle = y % 16 === 0 ? accentHex2 : rand() > 0.65 ? accentHex1 : baseHex;
        ctx.fillRect(x, y, px, px - 1);
      } else {
        const r = rand();
        if (r > 0.66) {
          ctx.fillStyle = accentHex1;
          ctx.fillRect(x, y, px, px);
        } else if (r < 0.25) {
          ctx.fillStyle = accentHex2;
          ctx.fillRect(x, y, px, px);
        }
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Procedural flowing river water CanvasTexture with crisp directional ripples & whitewater foam streaks. */
function createFlowingWaterTexture(baseColorHex: number): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const col = new THREE.Color(baseColorHex);
  const dark = col.clone().multiplyScalar(0.76);
  const light = col.clone().lerp(new THREE.Color(0x9be7ff), 0.36);

  ctx.fillStyle = `#${col.getHexString()}`;
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 8) {
    ctx.fillStyle = y % 16 === 0 ? `#${dark.getHexString()}` : `#${light.getHexString()}`;
    ctx.globalAlpha = 0.28;
    ctx.fillRect(0, y, size, 4);
  }
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = '#e6f9ff';
  for (let i = 0; i < 22; i++) {
    const rx = (i * 37) % size;
    const ry = (i * 23) % size;
    const rw = 10 + (i % 4) * 5;
    ctx.fillRect(rx, ry, rw, 2);
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 1.5);
  return tex;
}

function createBarrierTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, 'rgba(158, 34, 45, 0.08)');
  grad.addColorStop(0.5, 'rgba(212, 162, 67, 0.44)');
  grad.addColorStop(1, 'rgba(158, 34, 45, 0.72)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);

  ctx.strokeStyle = 'rgba(240, 201, 111, 0.7)';
  ctx.lineWidth = 3;
  for (let x = -128; x < 384; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 128, 128);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x + 128, 0);
    ctx.lineTo(x, 128);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255, 226, 145, 0.9)';
  ctx.fillRect(0, 120, 256, 6);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(6, 1);
  return tex;
}

/** Builds a composite Minecraft-style tree group pivoted at bottom-center so it sways realistically. */
function buildVoxelTree(
  style: 'oak' | 'autumn' | 'pine' | 'palm',
  trunkMat: THREE.Material,
  leafMat: THREE.Material,
  leafAccentMat: THREE.Material,
  scale = 1,
): THREE.Group {
  const g = new THREE.Group();
  if (style === 'palm') {
    for (let i = 0; i < 6; i++) {
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.35, 0.95), trunkMat);
      seg.position.set(i * 0.22, 0.65 + i * 1.25, 0);
      seg.castShadow = true;
      g.add(seg);
    }
    const topY = 8.1;
    const topX = 1.2;
    const crown = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.0, 2.2), leafMat);
    crown.position.set(topX, topY, 0);
    g.add(crown);
    const frondOffsets = [
      [2.1, -0.25, 0, 2.6, 0.55, 1.1],
      [-2.1, -0.25, 0, 2.6, 0.55, 1.1],
      [0, -0.25, 2.1, 1.1, 0.55, 2.6],
      [0, -0.25, -2.1, 1.1, 0.55, 2.6],
    ];
    for (const [fx, fy, fz, sx, sy, sz] of frondOffsets) {
      const fr = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), leafAccentMat);
      fr.position.set(topX + fx, topY + fy, fz);
      g.add(fr);
    }
  } else if (style === 'pine') {
    const trunk = new THREE.Mesh(new THREE.BoxGeometry(1.1, 5.2, 1.1), trunkMat);
    trunk.position.y = 2.6;
    trunk.castShadow = true;
    g.add(trunk);
    const tiers = [
      { s: 5.4, h: 1.8, y: 4.5 },
      { s: 4.2, h: 1.8, y: 6.2 },
      { s: 3.0, h: 1.6, y: 7.8 },
      { s: 1.7, h: 1.5, y: 9.2 },
    ];
    tiers.forEach((t, idx) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(t.s, t.h, t.s), idx % 2 === 0 ? leafMat : leafAccentMat);
      m.position.y = t.y;
      m.castShadow = true;
      g.add(m);
    });
  } else {
    const trunkH = 5.4 + (scale > 1.1 ? 1.2 : 0);
    const trunk = new THREE.Mesh(new THREE.BoxGeometry(1.25, trunkH, 1.25), trunkMat);
    trunk.position.y = trunkH / 2;
    trunk.castShadow = true;
    g.add(trunk);

    const base = new THREE.Mesh(new THREE.BoxGeometry(5.0, 2.1, 5.0), leafMat);
    base.position.y = trunkH + 0.6;
    base.castShadow = true;
    g.add(base);

    const mid = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.6, 3.8), leafAccentMat);
    mid.position.y = trunkH + 2.3;
    mid.castShadow = true;
    g.add(mid);

    const top = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.1, 2.2), leafMat);
    top.position.y = trunkH + 3.5;
    g.add(top);
  }
  g.scale.setScalar(scale);
  return g;
}

/** Builds a composite rock pile / tumpukan bebatuan cluster grounded flush on the terrain. */
function buildBoulderCluster(
  boulder: TerrainBoulder,
  stoneMat: THREE.Material,
  darkStoneMat: THREE.Material,
  sandstoneMat: THREE.Material,
  mossMat: THREE.Material,
  snowMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const r = boulder.radius;
  const h = boulder.height;
  const rand = createSeededRand(boulder.seed + 17);
  const mainMat =
    boulder.style === 'sandstone'
      ? sandstoneMat
      : boulder.style === 'obsidian'
        ? darkStoneMat
        : stoneMat;
  const subMat =
    boulder.style === 'sandstone'
      ? stoneMat
      : boulder.style === 'mossy'
        ? darkStoneMat
        : boulder.style === 'granite'
          ? snowMat
          : stoneMat;

  // Primary boulder core
  const core = new THREE.Mesh(new THREE.BoxGeometry(r * 1.35, h * 0.92, r * 1.25), mainMat);
  core.position.set(0, h * 0.42, 0);
  core.rotation.y = rand() * Math.PI;
  core.castShadow = true;
  core.receiveShadow = true;
  g.add(core);

  // Stacked jagged sub-rocks (3–5 parts for rich layered silhouette!)
  const count = 3 + (boulder.seed % 3);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + rand() * 0.5;
    const dist = r * (0.45 + rand() * 0.32);
    const sx = r * (0.52 + rand() * 0.38);
    const sy = h * (0.34 + rand() * 0.36);
    const sz = r * (0.5 + rand() * 0.36);
    const rock = new THREE.Mesh(
      new THREE.BoxGeometry(sx, sy, sz),
      i % 2 === 0 ? subMat : mainMat,
    );
    rock.position.set(Math.cos(a) * dist, sy * 0.42 + (i === 0 ? h * 0.25 : 0), Math.sin(a) * dist);
    rock.rotation.set((rand() - 0.5) * 0.22, rand() * Math.PI, (rand() - 0.5) * 0.22);
    rock.castShadow = true;
    rock.receiveShadow = true;
    g.add(rock);
  }

  // Biome top cap (moss / snow / ridge slab)
  if (boulder.style === 'mossy' || boulder.style === 'granite') {
    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(r * 1.05, 0.26, r * 0.96),
      boulder.style === 'mossy' ? mossMat : snowMat,
    );
    cap.position.set(0, h * 0.9, 0);
    cap.rotation.y = core.rotation.y;
    g.add(cap);
  }

  return g;
}

/** Builds a detailed arched 3D bridge (timber, stone, or royal Nusantara) spanning a flowing river. */
function buildArchedBridge(
  river: RiverCrossing,
  bridgePlankMat: THREE.Material,
  woodMat: THREE.Material,
  stoneMat: THREE.Material,
  darkStoneMat: THREE.Material,
  roofMat: THREE.Material,
  goldMat: THREE.Material,
  glowMat: THREE.Material,
  flameMeshes: THREE.Mesh[],
): THREE.Group {
  const g = new THREE.Group();
  const rampHalf = river.halfDepth + 2.4;
  const fullW = river.bridgeHalfW * 2;
  const deckMat = river.style === 'timber' ? bridgePlankMat : river.style === 'royal' ? darkStoneMat : stoneMat;
  const railMat = river.style === 'timber' ? woodMat : river.style === 'royal' ? roofMat : darkStoneMat;

  // Arched segmented planks/slabs matching getGroundHeightAt(x, z) exactly!
  const steps = 11;
  const stepD = (rampHalf * 2) / steps;
  for (let i = 0; i < steps; i++) {
    const localZ = -rampHalf + (i + 0.5) * stepD;
    const norm = Math.abs(localZ) / rampHalf;
    const archY = Math.cos(norm * Math.PI * 0.5) * river.bridgeArch;
    const prevNorm = Math.abs(localZ - stepD * 0.5) / rampHalf;
    const nextNorm = Math.abs(localZ + stepD * 0.5) / rampHalf;
    const slopeAngle = Math.atan2(
      (Math.cos(nextNorm * Math.PI * 0.5) - Math.cos(prevNorm * Math.PI * 0.5)) * river.bridgeArch,
      stepD,
    );

    const slab = new THREE.Mesh(new THREE.BoxGeometry(fullW + 0.25, 0.42, stepD + 0.28), deckMat);
    slab.position.set(0, archY - 0.1, localZ);
    slab.rotation.x = -slopeAngle;
    slab.castShadow = true;
    slab.receiveShadow = true;
    g.add(slab);

    // Side railings along bridge edges
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.95, stepD + 0.14), railMat);
      rail.position.set(side * (river.bridgeHalfW + 0.12), archY + 0.55, localZ);
      rail.castShadow = true;
      g.add(rail);

      if (river.style === 'royal') {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, stepD + 0.18), goldMat);
        cap.position.set(side * (river.bridgeHalfW + 0.12), archY + 1.08, localZ);
        g.add(cap);
      }
    }
  }

  // Sturdy support piers resting in the riverbed
  for (const side of [-1, 1]) {
    for (const pz of [-river.halfDepth * 0.55, river.halfDepth * 0.55]) {
      const pier = new THREE.Mesh(
        new THREE.BoxGeometry(1.15, river.depth + river.bridgeArch + 1.2, 1.15),
        river.style === 'timber' ? woodMat : stoneMat,
      );
      pier.position.set(side * (river.bridgeHalfW - 0.65), -river.depth * 0.45, pz);
      pier.castShadow = true;
      g.add(pier);
    }

    // Low bridge entrance lantern bollards (never block camera sightlines)
    for (const endZ of [-rampHalf + 0.5, rampHalf - 0.5]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.95, 0.62), railMat);
      post.position.set(side * (river.bridgeHalfW + 0.16), 0.48, endZ);
      post.castShadow = true;
      g.add(post);

      const lantern = new THREE.Mesh(
        new THREE.BoxGeometry(0.48, 0.44, 0.48),
        river.style === 'royal' ? goldMat : glowMat,
      );
      lantern.position.set(side * (river.bridgeHalfW + 0.16), 1.15, endZ);
      g.add(lantern);

      if (river.style === 'royal' && endZ > 0) {
        const br = buildBrazier(darkStoneMat, flameMeshes);
        br.position.set(side * (river.bridgeHalfW + 0.9), 0.15, endZ + 1.35);
        g.add(br);
      }
    }
  }

  g.position.set(river.bridgeX, river.baseY, river.z);
  return g;
}

/** Builds a charming Minecraft-style Nusantara village house. */
function buildVillageHouse(
  wallMat: THREE.Material,
  woodMat: THREE.Material,
  roofMat: THREE.Material,
  glowMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 1.0, 6.0),
    new THREE.MeshStandardMaterial({ color: 0x615a52, roughness: 0.92 }),
  );
  base.position.y = 0.5;
  base.receiveShadow = true;
  g.add(base);

  const body = new THREE.Mesh(new THREE.BoxGeometry(6.4, 3.8, 5.2), wallMat);
  body.position.y = 2.9;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  for (const px of [-3.25, 3.25]) {
    for (const pz of [-2.65, 2.65]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.6, 4.1, 0.6), woodMat);
      post.position.set(px, 2.95, pz);
      g.add(post);
    }
  }

  const roofSteps = [
    { w: 7.8, h: 0.9, d: 6.8, y: 5.15 },
    { w: 6.2, h: 0.9, d: 5.2, y: 6.0 },
    { w: 4.5, h: 0.85, d: 3.6, y: 6.8 },
    { w: 2.6, h: 0.75, d: 2.0, y: 7.5 },
  ];
  for (const r of roofSteps) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(r.w, r.h, r.d), roofMat);
    m.position.y = r.y;
    m.castShadow = true;
    g.add(m);
  }

  const door = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.3, 0.25), woodMat);
  door.position.set(0, 2.15, 2.68);
  g.add(door);
  for (const wx of [-1.9, 1.9]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.0, 0.22), glowMat);
    win.position.set(wx, 3.2, 2.68);
    g.add(win);
  }
  return g;
}

/** Builds a Minecraft-style Castle Watchtower with crenellated battlements & waving flag. */
function buildCastleTower(
  stoneMat: THREE.Material,
  darkStoneMat: THREE.Material,
  roofMat: THREE.Material,
  goldMat: THREE.Material,
  glowMat: THREE.Material,
  bannerMat: THREE.Material,
  wavingBanners: WavingBanner[],
  height = 16,
  seedPhase = 0,
): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(7.2, 2.0, 7.2), darkStoneMat);
  base.position.y = 1.0;
  base.receiveShadow = true;
  g.add(base);

  const shaft = new THREE.Mesh(new THREE.BoxGeometry(6.0, height, 6.0), stoneMat);
  shaft.position.y = 2.0 + height / 2;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  g.add(shaft);

  for (const fy of [height * 0.45, height * 0.78]) {
    const slit = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.8, 6.2), glowMat);
    slit.position.y = 2.0 + fy;
    g.add(slit);
  }

  const deckY = 2.0 + height;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(7.4, 1.4, 7.4), darkStoneMat);
  deck.position.y = deckY + 0.7;
  g.add(deck);

  for (let i = -2.6; i <= 2.61; i += 1.73) {
    for (const edge of [-3.1, 3.1]) {
      const m1 = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.2, 1.0), stoneMat);
      m1.position.set(i, deckY + 1.9, edge);
      g.add(m1);
      const m2 = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.2, 1.0), stoneMat);
      m2.position.set(edge, deckY + 1.9, i);
      g.add(m2);
    }
  }

  const r1 = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.5, 5.2), roofMat);
  r1.position.y = deckY + 2.1;
  const r2 = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.6, 3.4), roofMat);
  r2.position.y = deckY + 3.5;
  const r3 = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.6, 1.6), goldMat);
  r3.position.y = deckY + 4.9;
  g.add(r1, r2, r3);

  const pole = new THREE.Mesh(new THREE.BoxGeometry(0.24, 5.0, 0.24), goldMat);
  pole.position.y = deckY + 7.2;
  g.add(pole);

  const bannerGeo = new THREE.BoxGeometry(3.2, 1.45, 0.14);
  bannerGeo.translate(1.6, 0, 0);
  const banner = new THREE.Mesh(bannerGeo, bannerMat);
  banner.position.set(0.12, deckY + 8.6, 0);
  g.add(banner);
  wavingBanners.push({ mesh: banner, phase: seedPhase, baseRotY: 0 });
  return g;
}

function createSoftParticleTexture(): THREE.CanvasTexture {
  const size = 32;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.35, 'rgba(255, 244, 214, 0.78)');
  grad.addColorStop(0.7, 'rgba(255, 214, 150, 0.25)');
  grad.addColorStop(1, 'rgba(255, 190, 110, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildBrazier(stoneMat: THREE.Material, flameMeshes: THREE.Mesh[]): THREE.Group {
  const g = new THREE.Group();
  // Faceted octagonal pedestal & stepped collar (warm Nusantara carved stone)
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.88, 0.34, 6), stoneMat);
  plinth.position.y = 0.17;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.58, 1.08, 6), stoneMat);
  shaft.position.y = 0.88;
  const bowl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.78, 0.44, 0.46, 6),
    new THREE.MeshStandardMaterial({ color: 0x3b2c20, metalness: 0.72, roughness: 0.38 }),
  );
  bowl.position.y = 1.62;
  const emberBed = new THREE.Mesh(
    new THREE.CylinderGeometry(0.62, 0.56, 0.12, 6),
    new THREE.MeshStandardMaterial({
      color: 0xff7b1f,
      emissive: 0xff5a00,
      emissiveIntensity: 1.05,
      roughness: 0.4,
    }),
  );
  emberBed.position.y = 1.84;
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.42, 1.05, 5),
    new THREE.MeshStandardMaterial({
      color: 0xffa63d,
      emissive: 0xff6e14,
      emissiveIntensity: 1.35,
      roughness: 0.25,
      transparent: true,
      opacity: 0.92,
    }),
  );
  flame.position.y = 2.34;
  flame.rotation.y = Math.PI / 5;
  flameMeshes.push(flame);
  g.add(plinth, shaft, bowl, emberBed, flame);
  return g;
}

function buildStoneLantern(
  stoneMat: THREE.Material,
  darkStoneMat: THREE.Material,
  flameMeshes: THREE.Mesh[],
): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.72, 0.32, 6), darkStoneMat);
  base.position.y = 0.16;
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 1.1, 6), stoneMat);
  pillar.position.y = 0.87;
  const tray = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.18, 1.06), darkStoneMat);
  tray.position.y = 1.5;
  // Warm flickering lantern flame core (no PointLight overhead, emissive only)
  const core = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.32, 0),
    new THREE.MeshStandardMaterial({
      color: 0xffc663,
      emissive: 0xff7b1c,
      emissiveIntensity: 1.4,
      roughness: 0.22,
    }),
  );
  core.position.y = 1.9;
  flameMeshes.push(core);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.92, 0.56, 4), darkStoneMat);
  roof.position.y = 2.48;
  roof.rotation.y = Math.PI / 4;
  const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), darkStoneMat);
  finial.position.y = 2.82;
  // 4 thin corner mullions framing the flame
  for (const sx of [-0.36, 0.36]) {
    for (const sz of [-0.36, 0.36]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.62, 0.09), stoneMat);
      post.position.set(sx, 1.89, sz);
      g.add(post);
    }
  }
  g.add(base, pillar, tray, core, roof, finial);
  return g;
}

function buildBrokenPillar(
  stoneMat: THREE.Material,
  accentMat: THREE.Material,
  height: number,
  tiltX: number,
  tiltZ: number,
): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.42, 1.65), accentMat);
  base.position.y = 0.21;
  const collar = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.24, 1.38), stoneMat);
  collar.position.y = 0.54;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.62, height, 6), stoneMat);
  shaft.position.y = 0.64 + height * 0.5;
  shaft.rotation.set(tiltX * 0.3, 0.35, tiltZ * 0.3);
  const fracture = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.54, 0.48, 5), accentMat);
  fracture.position.set(tiltZ * 0.08, 0.64 + height + 0.14, tiltX * 0.08);
  fracture.rotation.set(tiltX * 1.4, 0.8, tiltZ * 1.4);
  g.add(base, collar, shaft, fracture);
  return g;
}

function buildTrowulanRuin(
  brickMat: THREE.Material,
  darkBrickMat: THREE.Material,
  trimMat: THREE.Material,
  variant: number,
): THREE.Group {
  const g = new THREE.Group();
  const baseW = 3.2 + (variant % 2) * 1.1;
  const base = new THREE.Mesh(new THREE.BoxGeometry(baseW, 0.58, 1.28), darkBrickMat);
  base.position.y = 0.29;
  const mid = new THREE.Mesh(new THREE.BoxGeometry(baseW * 0.84, 0.88, 1.02), brickMat);
  mid.position.set(variant % 2 === 0 ? -0.18 : 0.18, 1.02, 0);
  const topLeft = new THREE.Mesh(new THREE.BoxGeometry(baseW * 0.42, 0.68, 0.86), brickMat);
  topLeft.position.set(variant % 2 === 0 ? -baseW * 0.22 : baseW * 0.22, 1.76, 0);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(baseW * 0.48, 0.2, 0.96), trimMat);
  cap.position.set(variant % 2 === 0 ? -baseW * 0.22 : baseW * 0.22, 2.18, 0);
  // Subtle fallen rubble block beside wall
  const rubble = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 0), darkBrickMat);
  rubble.position.set(variant % 2 === 0 ? baseW * 0.42 : -baseW * 0.42, 0.24, 0.55);
  rubble.rotation.set(0.3, variant * 0.9, 0.2);
  g.add(base, mid, topLeft, cap, rubble);
  return g;
}

function buildRoyalTerraceAltar(
  stoneMat: THREE.Material,
  darkStoneMat: THREE.Material,
  goldMat: THREE.Material,
  glowMat: THREE.Material,
): THREE.Group {
  // Low open-sky stepped Nusantara stone terrace (never obstructs camera view)
  const terrace = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(28, 0.65, 8.5), darkStoneMat);
  base.position.set(0, 0.32, 0);
  base.receiveShadow = true;
  const step = new THREE.Mesh(new THREE.BoxGeometry(18, 0.55, 5.5), stoneMat);
  step.position.set(0, 0.92, 0);
  step.receiveShadow = true;
  const trim = new THREE.Mesh(new THREE.BoxGeometry(18.4, 0.16, 5.8), goldMat);
  trim.position.set(0, 1.22, 0);
  terrace.add(base, step, trim);
  for (const side of [-1, 1]) {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.1, 0.9), glowMat);
    lamp.position.set(side * 8.2, 1.75, 0);
    terrace.add(lamp);
  }
  return terrace;
}

/** Builds a curved 3D undulating vertex-colored terrain/road ribbon evaluating height per vertex (x, z). */
function buildCurvedRibbon(
  zStart: number,
  zEnd: number,
  segmentsZ: number,
  cols: number,
  halfWidthFn: (z: number) => number,
  heightFn: (x: number, z: number) => number,
  colorFn: (x: number, z: number, u: number, y: number) => THREE.Color,
  mat: THREE.MeshStandardMaterial,
): THREE.Mesh {
  const rows = segmentsZ;
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  for (let iz = 0; iz <= rows; iz++) {
    const t = iz / rows;
    const z = THREE.MathUtils.lerp(zStart, zEnd, t);
    const cx = getPathCenterX(z);
    const hw = halfWidthFn(z);

    for (let ix = 0; ix <= cols; ix++) {
      const u = ix / cols;
      const x = cx + (u - 0.5) * 2 * hw;
      const y = heightFn(x, z);
      positions.push(x, y, z);
      uvs.push(u * (hw * 0.26), (zStart - z) * 0.085);
      const col = colorFn(x, z, u, y);
      colors.push(col.r, col.g, col.b);
    }
  }

  for (let iz = 0; iz < rows; iz++) {
    for (let ix = 0; ix < cols; ix++) {
      const a = iz * (cols + 1) + ix;
      const b = a + 1;
      const c = a + (cols + 1);
      const d = c + 1;
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = false;
  return mesh;
}

export function buildArenaEnvironment(
  scene: THREE.Scene,
  biomeId: BiomeId,
  maxAniso: number,
  isSoftwareGl: boolean,
): BuiltEnvironment {
  const _biome = BIOMES[biomeId];
  const initialZone = ZONE_SCHEDULE[0];
  const group = new THREE.Group();
  const flameMeshes: THREE.Mesh[] = [];
  const gates: CheckpointGate[] = [];
  const swayingTrees: SwayingTree[] = [];
  const wavingBanners: WavingBanner[] = [];
  const clouds: THREE.Group[] = [];
  const flowingWaters: FlowingWater[] = [];
  const foamStrips: WaterFoamStrip[] = [];
  const boulderGroups: Array<{ group: THREE.Group; radius: number }> = [];
  const externalHandles: LoadedModelHandle[] = [];
  let envDisposed = false;

  scene.background = new THREE.Color(initialZone.fogColor);
  scene.fog = new THREE.FogExp2(initialZone.fogColor, initialZone.fogDensity);

  // Sky dome that follows the player and blends smoothly between weather palettes
  const skyTex = createSkyDomeTexture(initialZone.skyTop, initialZone.skyHorizon);
  const skyMat = new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(200, 20, 14), skyMat);
  skyDome.position.set(0, 0, -40);
  group.add(skyDome);

  // Pencahayaan dramatis ringan di HP: HemisphereLight + Key Light hangat + Rim Light tipis dari belakang (tanpa shadow map)
  const hemiLight = new THREE.HemisphereLight(initialZone.hemiSky, initialZone.hemiGround, 1.15);
  group.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(initialZone.sunColor, initialZone.sunIntensity);
  keyLight.position.set(32, 46, 22);
  keyLight.castShadow = false;
  group.add(keyLight);
  group.add(keyLight.target);

  const rimLight = new THREE.DirectionalLight(initialZone.rimColor, initialZone.rimIntensity);
  rimLight.position.set(-28, 22, -32);
  rimLight.castShadow = false;
  group.add(rimLight);
  group.add(rimLight.target);

  // Crisp Minecraft-style pixelated procedural block textures
  const grassTex = createVoxelBlockTexture('#4d7a38', '#609446', '#3e662d', 'grass');
  grassTex.anisotropy = Math.min(8, maxAniso || 1);
  const cobbleTex = createVoxelBlockTexture('#6e6861', '#827b73', '#524d47', 'cobble');
  cobbleTex.anisotropy = Math.min(8, maxAniso || 1);
  const bridgePlanks = createVoxelBlockTexture('#7d5634', '#946840', '#5e3f24', 'planks');
  bridgePlanks.anisotropy = Math.min(8, maxAniso || 1);

  const tmpCol = new THREE.Color();
  const cValley = new THREE.Color(0x638540);
  const cVillage = new THREE.Color(0x748f48);
  const cMountain = new THREE.Color(0x736f6b);
  const cDesert = new THREE.Color(0xc4955e);
  const cCastle = new THREE.Color(0x524542);
  const cMud = new THREE.Color(0x4a3827);
  const cRiverbed = new THREE.Color(0x3a4a4e);
  const cHillCrest = new THREE.Color(0x8fa85e);

  // Expansive base safety floor under outer voxel mountains so there's never any void gap
  const outerPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(560, 700),
    new THREE.MeshStandardMaterial({ color: 0x3b4d2b, roughness: 0.96 }),
  );
  outerPlane.rotation.x = -Math.PI / 2;
  outerPlane.position.set(0, -3.2, (FIELD_SOUTH_Z + FIELD_NORTH_Z) / 2);
  group.add(outerPlane);

  // 1) Main winding 3D undulating battleground ribbon (hills, slopes, riverbeds & trenches carved per vertex!)
  const terrainRibbon = buildCurvedRibbon(
    FIELD_SOUTH_Z + 12,
    FIELD_NORTH_Z - 26,
    185,
    16,
    (z) => getPathHalfWidth(z) + 18,
    (x, z) => getTerrainSurfaceHeightAt(x, z),
    (x, z, u, y) => {
      const p = getPostNumberAtZ(z);
      const edgeDark = 1.0 - Math.pow(Math.abs(u - 0.5) * 2, 3) * 0.16;
      if (p <= 2) tmpCol.copy(cValley);
      else if (p <= 4) tmpCol.copy(cValley).lerp(cVillage, smoothstep(getPostSouthZ(3) + 6, getPostSouthZ(3) - 10, z));
      else if (p <= 6) tmpCol.copy(cVillage).lerp(cMountain, smoothstep(getPostSouthZ(5) + 8, getPostSouthZ(5) - 10, z));
      else if (p <= 8) tmpCol.copy(cMountain).lerp(cDesert, smoothstep(getPostSouthZ(7) + 8, getPostSouthZ(7) - 10, z));
      else tmpCol.copy(cDesert).lerp(cCastle, smoothstep(getPostSouthZ(9) + 8, getPostSouthZ(9) - 10, z));

      // Shade recessed riverbeds & muddy trenches darker, and hill crests brighter for dramatic depth!
      const relH = y - getBaseMacroHeightAt(z);
      if (relH < -0.45) {
        const isRiver = activeRivers.some((r) => Math.abs(z - r.z) < r.halfDepth + 2.4);
        tmpCol.lerp(isRiver ? cRiverbed : cMud, THREE.MathUtils.clamp((-relH - 0.35) * 0.85, 0, 0.78));
      } else if (relH > 0.55 && p <= 4) {
        tmpCol.lerp(cHillCrest, THREE.MathUtils.clamp((relH - 0.55) * 0.25, 0, 0.32));
      }
      // Subtle muddy strip inside trench footprints
      for (const tr of activeTrenches) {
        if (Math.abs(z - tr.z) < tr.halfDepth + 0.5 && Math.abs(x - tr.centerX) < tr.halfW + 0.6) {
          tmpCol.lerp(cMud, 0.45);
        }
      }
      return tmpCol.multiplyScalar(edgeDark);
    },
    new THREE.MeshStandardMaterial({
      map: grassTex,
      vertexColors: true,
      roughness: 0.93,
      metalness: 0.05,
    }),
  );
  group.add(terrainRibbon);

  // 2) Winding cobblestone central road guiding player over every hill & curving right to bridges!
  const roadRibbon = buildCurvedRibbon(
    FIELD_SOUTH_Z + 10,
    FIELD_NORTH_Z - 14,
    185,
    8,
    (z) => {
      const p = getPostNumberAtZ(z);
      return p >= 9 ? 9.5 : 6.2;
    },
    (x, z) => getTerrainSurfaceHeightAt(x, z) + 0.05,
    (_x, z) => {
      const p = getPostNumberAtZ(z);
      if (p >= 9) return tmpCol.setHex(0x6e5f5a);
      if (p >= 7) return tmpCol.setHex(0xb88951);
      if (p >= 5) return tmpCol.setHex(0x84807c);
      return tmpCol.setHex(0x968265);
    },
    new THREE.MeshStandardMaterial({
      map: cobbleTex,
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  group.add(roadRibbon);

  // 3) Decorative batik compass rings at every winding post plaza (Pos 1..10)
  const ringTex = createArenaRingTexture();
  for (let p = 1; p <= POST_COUNT; p++) {
    const cz = getPostCenterZ(p);
    const cx = getPathCenterX(cz);
    const cy = getGroundHeightAt(cx, cz);
    const size = p === 10 ? 40 : p === 5 ? 30 : 25;
    const ring = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshBasicMaterial({
        map: ringTex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(cx, cy + 0.1, cz);
    group.add(ring);
  }

  // Shared PBR voxel materials (crisp stylized finish with varied roughness!)
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3e26, roughness: 0.88 });
  const birchTrunkMat = new THREE.MeshStandardMaterial({ color: 0xdfd9cc, roughness: 0.85 });
  const oakLeafMat = new THREE.MeshStandardMaterial({ color: 0x3b7834, roughness: 0.86 });
  const oakLeafAltMat = new THREE.MeshStandardMaterial({ color: 0x4f943e, roughness: 0.84 });
  const autumnLeafMat = new THREE.MeshStandardMaterial({ color: 0xc26c29, roughness: 0.84 });
  const autumnLeafAltMat = new THREE.MeshStandardMaterial({ color: 0xd99b26, roughness: 0.82 });
  const pineLeafMat = new THREE.MeshStandardMaterial({ color: 0x265238, roughness: 0.88 });
  const pineLeafAltMat = new THREE.MeshStandardMaterial({ color: 0x376949, roughness: 0.86 });
  const palmLeafMat = new THREE.MeshStandardMaterial({ color: 0x5c8a36, roughness: 0.82 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x696d73, roughness: 0.92, metalness: 0.05 });
  const darkStoneMat = new THREE.MeshStandardMaterial({ color: 0x3c3e45, roughness: 0.9, metalness: 0.08 });
  const mossMat = new THREE.MeshStandardMaterial({ color: 0x4e7c34, roughness: 0.9 });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xebeef2, roughness: 0.82 });
  const sandstoneMat = new THREE.MeshStandardMaterial({ color: 0xb87c4b, roughness: 0.92 });
  const villageWallMat = new THREE.MeshStandardMaterial({ color: 0xe6dac3, roughness: 0.88 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x993e28, roughness: 0.82 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4a243, metalness: 0.82, roughness: 0.28 });
  const bridgePlankMat = new THREE.MeshStandardMaterial({ map: bridgePlanks, roughness: 0.86 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xffd166,
    emissive: 0xff9e2c,
    emissiveIntensity: 0.85,
    roughness: 0.3,
  });
  const bannerRedMat = new THREE.MeshStandardMaterial({ color: 0xa82028, roughness: 0.78, side: THREE.DoubleSide });
  const bannerGoldMat = new THREE.MeshStandardMaterial({ color: 0xd9a638, roughness: 0.72, side: THREE.DoubleSide });
  const puddleMat = new THREE.MeshStandardMaterial({
    color: 0x2f6d82,
    roughness: 0.14,
    metalness: 0.4,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
  });
  const foamMat = new THREE.MeshBasicMaterial({
    color: 0xe6f9ff,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
  });

  // Deterministic PRNG
  let seed = 4201 + _biome.name.length * 137 + activeHeroOrder * 53;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const dummy = new THREE.Object3D();

  // 4) Minecraft Voxel Terraced Cliffs, Valleys, Mountains, Sand Dunes & Castle Ramparts (InstancedMesh!)
  const blockCount = 340;
  const blockGeo = new THREE.BoxGeometry(1, 1, 1);
  const voxelCliffs = new THREE.InstancedMesh(blockGeo, new THREE.MeshStandardMaterial({ roughness: 0.92 }), blockCount);
  voxelCliffs.castShadow = false;
  voxelCliffs.receiveShadow = false;
  const vCol = new THREE.Color();

  for (let i = 0; i < blockCount; i++) {
    const t = i / blockCount;
    const z = FIELD_SOUTH_Z + 12 - t * (POST_COUNT * POST_SPACING + 42);
    const side = i % 2 === 0 ? -1 : 1;
    const cx = getPathCenterX(z);
    const hw = getPathHalfWidth(z);
    const baseY = getBaseMacroHeightAt(z);
    const post = getPostNumberAtZ(z);
    const tier = i % 3;

    const outDist = hw + 6.5 + tier * 7.8 + rand() * 5.2;
    const x = cx + side * outDist;

    let bh = 3.5;
    let bw = 6.5 + rand() * 3.8;
    if (post <= 2) {
      bh = 3.2 + tier * 4.4 + rand() * 2.5;
      vCol.setHex(tier === 2 ? 0x457335 : tier === 1 ? 0x56873e : 0x6b4d34);
    } else if (post <= 4) {
      bh = 2.4 + tier * 3.6 + rand() * 2.0;
      vCol.setHex(tier === 0 ? 0x689c41 : tier === 1 ? 0x58853a : 0x4a7335);
    } else if (post <= 6) {
      bh = 8.5 + tier * 9.8 + rand() * 6.0;
      bw = 8.0 + rand() * 4.5;
      vCol.setHex(bh > 24 ? 0xebf0f5 : tier === 1 ? 0x6b7078 : 0x54575c);
    } else if (post <= 8) {
      bh = 4.2 + tier * 5.8 + rand() * 3.5;
      vCol.setHex(tier === 0 ? 0xdcb972 : tier === 1 ? 0xc7894c : 0x9e5e38);
    } else {
      bh = 7.0 + tier * 6.5 + rand() * 2.5;
      vCol.setHex(tier === 0 ? 0x4c4850 : tier === 1 ? 0x3b3840 : 0x2e2b33);
    }

    dummy.position.set(x, baseY + bh / 2 - 1.2, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(bw, bh, bw * (0.85 + rand() * 0.4));
    dummy.updateMatrix();
    voxelCliffs.setMatrixAt(i, dummy.matrix);
    voxelCliffs.setColorAt(i, vCol);
  }
  voxelCliffs.computeBoundingSphere();
  group.add(voxelCliffs);

  // 5) Waist-High Post-to-Post Physical & Luminous Barriers (jelas membatasi antar pos tanpa menghalangi pandangan kamera!)
  const barrierTex = createBarrierTexture();
  for (let p = 1; p < POST_COUNT; p++) {
    const z = getPostNorthZ(p);
    const cx = getPathCenterX(z);
    const hw = getPathHalfWidth(z);
    const gy = getTerrainSurfaceHeightAt(cx, z);
    const gateGroup = new THREE.Group();
    gateGroup.position.set(cx, gy, z);
    gateGroup.rotation.y = getPathTangentAngle(z) * 0.55;

    const pillarGlows: THREE.Mesh[] = [];
    for (const side of [-1, 1]) {
      const px = side * (hw + 0.5);
      const plinth = new THREE.Mesh(
        new THREE.BoxGeometry(1.55, 1.15, 1.55),
        p >= 8 ? darkStoneMat : p >= 6 ? sandstoneMat : stoneMat,
      );
      plinth.position.set(px, 0.58, 0);
      plinth.castShadow = true;
      plinth.receiveShadow = true;
      gateGroup.add(plinth);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.28, 1.85), goldMat);
      cap.position.set(px, 1.25, 0);
      gateGroup.add(cap);

      const crystal = new THREE.Mesh(
        new THREE.BoxGeometry(0.75, 0.75, 0.75),
        new THREE.MeshStandardMaterial({
          color: 0xff453a,
          emissive: 0xd93025,
          emissiveIntensity: 0.95,
          roughness: 0.25,
        }),
      );
      crystal.position.set(px, 1.85, 0);
      crystal.rotation.set(Math.PI / 4, Math.PI / 4, 0);
      gateGroup.add(crystal);
      pillarGlows.push(crystal);
    }

    const threshold = new THREE.Mesh(
      new THREE.PlaneGeometry(hw * 2, 1.15),
      new THREE.MeshBasicMaterial({
        color: p === 9 ? 0xff4d4d : 0xf0c96f,
        transparent: true,
        opacity: 0.68,
        depthWrite: false,
      }),
    );
    threshold.rotation.x = -Math.PI / 2;
    threshold.position.y = 0.08;
    gateGroup.add(threshold);

    // Waist-height barrier group (sinks smoothly into ground when post is cleared)
    const barrierGroup = new THREE.Group();

    // Upright translucent energy barrier (1.6m tall — clearly visible border without blocking camera sightline ahead)
    const barrierMat = new THREE.MeshBasicMaterial({
      map: barrierTex,
      color: p === 9 ? 0xff5a4f : 0xf5b942,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const barrierMesh = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2 - 0.8, 1.6), barrierMat);
    barrierMesh.position.y = 0.82;
    barrierGroup.add(barrierMesh);

    // Top luminous energy crossbar + bottom threshold beam
    const topRailMat = new THREE.MeshStandardMaterial({
      color: p === 9 ? 0xff4d4d : 0xf0c96f,
      emissive: p === 9 ? 0xd92b2b : 0xd48d24,
      emissiveIntensity: 0.95,
      roughness: 0.25,
    });
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 - 0.6, 0.2, 0.22), topRailMat);
    topRail.position.y = 1.62;
    barrierGroup.add(topRail);

    // Spaced low barricade bollards along the barrier line so players recognize the physical wall immediately
    const stakeSpacing = 5.4;
    const count = Math.max(4, Math.floor((hw * 2 - 2) / stakeSpacing));
    for (let s = 1; s < count; s++) {
      const sx = -hw + 1 + (s / count) * (hw * 2 - 2);
      const post = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 1.45, 0.55),
        p >= 8 ? darkStoneMat : p >= 6 ? sandstoneMat : woodMat,
      );
      post.position.set(sx, 0.72, 0);
      post.castShadow = true;
      post.receiveShadow = true;
      barrierGroup.add(post);

      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.22, 0.66), goldMat);
      tip.position.set(sx, 1.5, 0);
      barrierGroup.add(tip);
    }

    gateGroup.add(barrierGroup);

    const sealRings: THREE.Mesh[] = [];
    group.add(gateGroup);
    gates.push({
      postNumber: p,
      z,
      centerX: cx,
      halfW: hw,
      groundY: gy,
      barrierGroup,
      barrierMesh,
      sealRings,
      pillarGlows,
      opened: false,
      openProgress: 0,
    });
  }

  // 6) Flowing Rivers (Air Sungai Mengalir) + Arched Bridges (Jembatan)!
  for (const river of activeRivers) {
    const cx = getPathCenterX(river.z);
    const hw = getPathHalfWidth(river.z);
    const waterSpanX = hw * 2 + 48;
    const waterTex = createFlowingWaterTexture(river.tintHex);
    waterTex.anisotropy = Math.min(8, maxAniso || 1);
    const waterMat = new THREE.MeshStandardMaterial({
      map: waterTex,
      roughness: 0.14,
      metalness: 0.35,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    });
    const waterMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(waterSpanX, river.halfDepth * 2 + 2.2),
      waterMat,
    );
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.set(cx, river.waterY, river.z);
    group.add(waterMesh);
    flowingWaters.push({
      tex: waterTex,
      flowDir: river.flowDir,
      flowSpeed: river.flowSpeed,
    });

    // Animated whitewater foam streaks drifting swiftly along the current
    const foamCount = 7;
    for (let f = 0; f < foamCount; f++) {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(3.2 + (f % 3) * 1.4, 0.42), foamMat);
      strip.rotation.x = -Math.PI / 2;
      const fx = cx + ((f / foamCount) - 0.5) * (waterSpanX - 8);
      const fz = river.z + ((f % 3) - 1) * (river.halfDepth * 0.55);
      strip.position.set(fx, river.waterY + 0.04, fz);
      group.add(strip);
      foamStrips.push({
        mesh: strip,
        centerX: cx,
        halfSpan: waterSpanX * 0.48,
        flowDir: river.flowDir,
        speed: (river.flowSpeed * 3.8) + (f % 3) * 1.2,
      });
    }

    // Arched bridge spanning smoothly across the flowing river
    const bridgeGroup = buildArchedBridge(
      river,
      bridgePlankMat,
      woodMat,
      stoneMat,
      darkStoneMat,
      roofMat,
      goldMat,
      glowMat,
      flameMeshes,
    );
    group.add(bridgeGroup);

    // Riverbank stepping boulders flanking both banks for extra natural framing
    for (const side of [-1, 1]) {
      for (let b = 0; b < 3; b++) {
        const rx = cx + side * (hw - 4.5 + b * 4.5);
        const rz = river.z + (b % 2 === 0 ? -1 : 1) * (river.halfDepth + 1.2);
        if (Math.abs(rx - river.bridgeX) < river.bridgeHalfW + 1.8) continue;
        const stone = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.85, 1.5), stoneMat);
        stone.position.set(rx, getTerrainSurfaceHeightAt(rx, rz) + 0.25, rz);
        stone.rotation.y = rand() * Math.PI;
        stone.castShadow = true;
        group.add(stone);
      }
    }
  }

  // 7) No mid-road archway gates (keeps entire combat road & camera corridor unobstructed!)

  // 8) Trenches / Parit-Parit (muddy carved ditches with stakes & shimmering rainwater puddles)
  for (const tr of activeTrenches) {
    const lipY = getTerrainSurfaceHeightAt(tr.centerX, tr.z + tr.halfDepth + 0.8);
    // Low timber palisade stakes lining trench north/south edges so players clearly read the ditch!
    const stakeCount = Math.max(4, Math.floor(tr.halfW * 0.65));
    for (let s = 0; s < stakeCount; s++) {
      const sx = tr.centerX + ((s / Math.max(1, stakeCount - 1)) - 0.5) * tr.halfW * 1.75;
      for (const edgeSide of [-1, 1]) {
        const sz = tr.z + edgeSide * (tr.halfDepth + 0.55);
        const sy = getTerrainSurfaceHeightAt(sx, sz);
        const stake = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.15, 0.32), woodMat);
        stake.position.set(sx, sy + 0.35, sz);
        stake.rotation.z = (rand() - 0.5) * 0.28;
        stake.rotation.x = edgeSide * -0.22;
        stake.castShadow = true;
        group.add(stake);
      }
    }
    // Optional shimmering water puddle pooling at the bottom of the carved trench!
    if (tr.hasPuddle) {
      const puddle = new THREE.Mesh(
        new THREE.PlaneGeometry(tr.halfW * 1.55, tr.halfDepth * 1.25),
        puddleMat,
      );
      puddle.rotation.x = -Math.PI / 2;
      puddle.position.set(tr.centerX, lipY - tr.depth * 0.62, tr.z);
      group.add(puddle);
    }
  }

  // 9) Tumpukan Bebatuan / Solid Composite Boulder Clusters
  for (const b of activeBoulders) {
    const cluster = buildBoulderCluster(b, stoneMat, darkStoneMat, sandstoneMat, mossMat, snowMat);
    const by = getTerrainSurfaceHeightAt(b.x, b.z);
    cluster.position.set(b.x, by - 0.12, b.z);
    group.add(cluster);
    boulderGroups.push({ group: cluster, radius: b.radius });
  }

  // 10) Swaying Minecraft Trees lining Valley, Village, Mountain, Oasis & Palace Gardens
  for (let i = 0; i < 66; i++) {
    const t = i / 66;
    const z = FIELD_SOUTH_Z + 4 - t * (POST_COUNT * POST_SPACING - 12);
    const post = getPostNumberAtZ(z);
    if (post === 10) continue;
    const side = i % 2 === 0 ? -1 : 1;
    const cx = getPathCenterX(z);
    const hw = getPathHalfWidth(z);
    const x = cx + side * (hw + 2.8 + rand() * 7.5);
    const gy = getTerrainSurfaceHeightAt(x, z);

    let style: 'oak' | 'autumn' | 'pine' | 'palm' = 'oak';
    let l1 = oakLeafMat;
    let l2 = oakLeafAltMat;
    let tr = woodMat;
    if (post === 2 || post === 9) {
      style = 'autumn';
      l1 = i % 3 === 0 ? oakLeafMat : autumnLeafMat;
      l2 = autumnLeafAltMat;
      tr = i % 2 === 0 ? woodMat : birchTrunkMat;
    } else if (post === 5 || post === 6) {
      style = 'pine';
      l1 = pineLeafMat;
      l2 = pineLeafAltMat;
    } else if (post === 7 || post === 8) {
      style = 'palm';
      l1 = palmLeafMat;
      l2 = oakLeafAltMat;
    }
    const sc = 0.85 + rand() * 0.45;
    const tree = buildVoxelTree(style, tr, l1, l2, sc);
    tree.position.set(x, gy - 0.15, z);
    tree.rotation.y = rand() * Math.PI * 2;
    group.add(tree);
    swayingTrees.push({
      group: tree,
      baseRotX: 0,
      baseRotZ: 0,
      phase: rand() * Math.PI * 2,
      flex: style === 'palm' ? 1.35 : style === 'pine' ? 0.72 : 1.0,
    });
  }

  // 11) Scenic Zone Landmarks:
  // A. Nusantara Voxel Village Cottages & Watchtower (Pos 3 & 4)
  for (const p of [3, 4]) {
    const cz = getPostCenterZ(p);
    const cx = getPathCenterX(cz);
    const hw = getPathHalfWidth(cz);
    const gy = getBaseMacroHeightAt(cz);
    for (const side of [-1, 1]) {
      const h1 = buildVillageHouse(villageWallMat, woodMat, roofMat, glowMat);
      h1.position.set(cx + side * (hw + 6.5), gy, cz - 7);
      h1.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;
      group.add(h1);

      const h2 = buildVillageHouse(villageWallMat, woodMat, p === 4 ? darkStoneMat : roofMat, glowMat);
      h2.position.set(cx + side * (hw + 7.2), gy, cz + 8);
      h2.rotation.y = (side === -1 ? Math.PI / 2 : -Math.PI / 2) + side * 0.2;
      group.add(h2);

      const pole = new THREE.Mesh(new THREE.BoxGeometry(0.26, 6.2, 0.26), woodMat);
      pole.position.set(cx + side * (hw + 2.2), gy + 3.1, cz);
      group.add(pole);
      const bGeo = new THREE.BoxGeometry(2.6, 1.2, 0.12);
      bGeo.translate(1.3, 0, 0);
      const banner = new THREE.Mesh(bGeo, p === 3 ? bannerGoldMat : bannerRedMat);
      banner.position.set(cx + side * (hw + 2.2), gy + 5.3, cz);
      group.add(banner);
      wavingBanners.push({ mesh: banner, phase: p * 1.3 + side, baseRotY: 0 });
    }
  }

  // B. Snow-Capped Minecraft Mountain Spires (Pos 5 & 6)
  for (const p of [5, 6]) {
    const cz = getPostCenterZ(p);
    const cx = getPathCenterX(cz);
    const hw = getPathHalfWidth(cz);
    const gy = getBaseMacroHeightAt(cz);
    for (const side of [-1, 1]) {
      const peak = new THREE.Group();
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(16, 16, 16), stoneMat);
      b1.position.y = 8;
      const b2 = new THREE.Mesh(new THREE.BoxGeometry(11, 11, 11), darkStoneMat);
      b2.position.y = 20;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(7.2, 5.2, 7.2), snowMat);
      cap.position.y = 27.5;
      peak.add(b1, b2, cap);
      peak.position.set(cx + side * (hw + 19), gy - 1, cz + side * 6);
      group.add(peak);
    }
  }

  // C. Desert Oasis Blocky Cacti outside road edges (no overhead sandstone arches blocking view)
  for (const p of [7, 8]) {
    const cz = getPostCenterZ(p);
    const cx = getPathCenterX(cz);
    const hw = getPathHalfWidth(cz);
    const gy = getBaseMacroHeightAt(cz);
    const cactusMat = new THREE.MeshStandardMaterial({ color: 0x3b7d39, roughness: 0.88 });
    for (const side of [-1, 1]) {
      const cactus = new THREE.Group();
      const stem = new THREE.Mesh(new THREE.BoxGeometry(0.95, 4.2, 0.95), cactusMat);
      stem.position.y = 2.1;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.8, 0.8), cactusMat);
      arm.position.set(1.0, 2.5, 0);
      const armUp = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.4, 0.8), cactusMat);
      armUp.position.set(1.4, 3.2, 0);
      cactus.add(stem, arm, armUp);
      cactus.position.set(cx + side * (hw + 4.8), gy, cz + 11);
      group.add(cactus);
    }
  }

  // D. Royal Castle Courtyard Watchtowers set well back from road edges + Open Sky Terrace Altar
  for (const p of [9, 10]) {
    const cz = getPostCenterZ(p);
    const cx = getPathCenterX(cz);
    const hw = getPathHalfWidth(cz);
    const gy = getBaseMacroHeightAt(cz);
    for (const side of [-1, 1]) {
      const tower = buildCastleTower(
        stoneMat,
        darkStoneMat,
        roofMat,
        goldMat,
        glowMat,
        side === -1 ? bannerRedMat : bannerGoldMat,
        wavingBanners,
        p === 10 ? 11 : 9,
        p + side * 1.4,
      );
      tower.position.set(cx + side * (hw + 14.5), gy, cz + 4);
      group.add(tower);

      const br = buildBrazier(darkStoneMat, flameMeshes);
      br.position.set(cx + side * (hw + 1.5), gy, cz);
      group.add(br);
    }
  }

  const endX = getPathCenterX(FIELD_NORTH_Z);
  const endY = getBaseMacroHeightAt(FIELD_NORTH_Z);
  const terrace = buildRoyalTerraceAltar(stoneMat, darkStoneMat, goldMat, glowMat);
  terrace.position.set(endX, endY, FIELD_NORTH_Z - 7.5);
  group.add(terrace);

  // E. Faceted Nusantara Perimeter Ruins, Broken Stone Pillars & Corner Stone Lanterns (Pos 1..10)
  const brickMat = new THREE.MeshStandardMaterial({ color: 0x8f3b2e, roughness: 0.88, metalness: 0.05 });
  const darkBrickMat = new THREE.MeshStandardMaterial({ color: 0x6e2c22, roughness: 0.9, metalness: 0.05 });
  const andesiteTrimMat = new THREE.MeshStandardMaterial({ color: 0x52524f, roughness: 0.9, metalness: 0.06 });
  for (let p = 1; p <= POST_COUNT; p++) {
    const cz = getPostCenterZ(p);
    const hw = getPathHalfWidth(cz);
    const useTrowulan = p >= 7 && p <= 9;
    const primaryStone = p >= 9 ? darkStoneMat : useTrowulan ? brickMat : stoneMat;
    const secondaryStone = p >= 9 ? goldMat : useTrowulan ? darkBrickMat : mossMat;

    // Corner stone lanterns/braziers framing each post arena cleanly outside playable bounds
    for (const side of [-1, 1]) {
      for (const zOff of [-11.5, 11.5]) {
        const lz = cz + zOff;
        const lcx = getPathCenterX(lz);
        const lx = lcx + side * (hw + 2.0);
        const ly = getTerrainSurfaceHeightAt(lx, lz);
        const lantern =
          (p + (zOff > 0 ? 1 : 0)) % 2 === 0
            ? buildStoneLantern(
                useTrowulan ? sandstoneMat : stoneMat,
                useTrowulan ? darkBrickMat : darkStoneMat,
                flameMeshes,
              )
            : buildBrazier(useTrowulan ? darkBrickMat : darkStoneMat, flameMeshes);
        lantern.position.set(lx, ly, lz);
        group.add(lantern);
      }

      // Broken carved stone pillars & Trowulan red-brick temple parapets outside edge
      const rz = cz + (side === -1 ? -4.5 : 4.5);
      const rcx = getPathCenterX(rz);
      const rx = rcx + side * (hw + 3.4);
      const ry = getTerrainSurfaceHeightAt(rx, rz);
      if (useTrowulan || p === 10) {
        const ruin = buildTrowulanRuin(
          p === 10 ? darkStoneMat : brickMat,
          p === 10 ? andesiteTrimMat : darkBrickMat,
          p === 10 ? goldMat : sandstoneMat,
          p + (side === 1 ? 1 : 0),
        );
        ruin.position.set(rx, ry, rz);
        ruin.rotation.y = side === -1 ? Math.PI * 0.5 : -Math.PI * 0.5;
        group.add(ruin);
      } else {
        const pillar = buildBrokenPillar(
          primaryStone,
          secondaryStone,
          1.7 + rand() * 1.4,
          (rand() - 0.5) * 0.25,
          side * (0.06 + rand() * 0.14),
        );
        pillar.position.set(rx, ry, rz);
        group.add(pillar);
      }
    }
  }

  // 11b) Lightweight Ambient Floating Particles (THREE.Points, exactly 80 particles per arena!)
  const particleCount = 80;
  const pPositions = new Float32Array(particleCount * 3);
  const pVelocities = new Float32Array(particleCount * 3);
  const pPhases = new Float32Array(particleCount);
  const initX = getPathCenterX(getPostCenterZ(1));
  const initZ = getPostCenterZ(1);
  const initY = getGroundHeightAt(initX, initZ);
  for (let i = 0; i < particleCount; i++) {
    const i3 = i * 3;
    pPositions[i3] = initX + (rand() - 0.5) * 44;
    pPositions[i3 + 1] = initY + 0.8 + rand() * 9.5;
    pPositions[i3 + 2] = initZ + (rand() - 0.5) * 44;
    pVelocities[i3] = (rand() - 0.5) * 0.85;
    pVelocities[i3 + 1] = 0.28 + rand() * 0.55;
    pVelocities[i3 + 2] = (rand() - 0.5) * 0.7;
    pPhases[i] = rand() * Math.PI * 2;
  }
  const ambientGeo = new THREE.BufferGeometry();
  ambientGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
  const ambientTex = createSoftParticleTexture();
  const ambientMat = new THREE.PointsMaterial({
    color: initialZone.ambientParticleColor,
    map: ambientTex,
    size: 0.48,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const ambientPoints = new THREE.Points(ambientGeo, ambientMat);
  ambientPoints.frustumCulled = false;
  group.add(ambientPoints);
  const ambientParticles: AmbientParticleSystem = {
    points: ambientPoints,
    positions: pPositions,
    velocities: pVelocities,
    phases: pPhases,
    count: particleCount,
    texture: ambientTex,
  };

  // 12) Blocky Minecraft Clouds drifting high across the sky!
  const cloudMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.72,
  });
  for (let i = 0; i < 18; i++) {
    const cg = new THREE.Group();
    const parts = 2 + (i % 3);
    for (let k = 0; k < parts; k++) {
      const block = new THREE.Mesh(
        new THREE.BoxGeometry(14 + (k % 2) * 8, 2.2, 8 + (i % 2) * 5),
        cloudMat,
      );
      block.position.set((k - 1) * 9, (k % 2) * 1.4, (k % 2) * 4);
      cg.add(block);
    }
    const z = FIELD_SOUTH_Z + 40 - rand() * (POST_COUNT * POST_SPACING + 90);
    const cx = getPathCenterX(z);
    cg.position.set(cx + (rand() - 0.5) * 140, 38 + rand() * 14, z);
    group.add(cg);
    clouds.push(cg);
  }

  // Pastikan semua mesh bawaan juga menonaktifkan real-time shadow agar ringan di HP/laptop 6 GB RAM
  disableShadowsOnObject(group);
  scene.add(group);

  // Pemuatan non-blocking aset .GLB eksternal (Tripo3D) jika tersedia di folder public/models/.
  // Jika belum ada atau gagal dimuat, objek geometris Three.js bawaan di atas tetap dipakai tanpa crash.
  void (async () => {
    const isStale = () => envDisposed;
    const swapGroupContent = (target: THREE.Group, replacement: THREE.Object3D) => {
      for (const child of [...target.children]) {
        target.remove(child);
        disposeObject3D(child, { skipSharedTextures: true });
      }
      target.add(replacement);
    };

    // 1) Pusat Hub Misi: /models/monumen_hub.glb
    const hubProbe = await tryLoadExternalModel('monumen_hub');
    if (hubProbe) {
      if (isStale()) {
        hubProbe.dispose();
      } else {
        swapGroupContent(terrace, hubProbe.group);
        externalHandles.push(hubProbe);
      }
    }

    // 2) Jalur Penjelajah Alam Liar (juga dipakai bila tersedia): pohon_hutan.glb & batu_alam.glb
    if (swayingTrees.length > 0) {
      const firstTree = await tryLoadExternalModel('pohon_hutan');
      if (firstTree) {
        if (isStale()) {
          firstTree.dispose();
        } else {
          // Batasi pemakaian instance GLB pada pohon agar ringan di RAM 6 GB
          const maxGlbTrees = Math.min(swayingTrees.length, isSoftwareGl ? 12 : 28);
          for (let i = 0; i < maxGlbTrees; i++) {
            const handle = i === 0 ? firstTree : await tryLoadExternalModel('pohon_hutan');
            if (!handle) break;
            if (isStale()) {
              handle.dispose();
              return;
            }
            swapGroupContent(swayingTrees[i].group, handle.group);
            externalHandles.push(handle);
          }
        }
      }
    }

    if (boulderGroups.length > 0) {
      const firstRock = await tryLoadExternalModel('batu_alam');
      if (firstRock) {
        if (isStale()) {
          firstRock.dispose();
        } else {
          const maxGlbRocks = Math.min(boulderGroups.length, isSoftwareGl ? 8 : 20);
          for (let i = 0; i < maxGlbRocks; i++) {
            const scaleFactor = Math.max(0.65, boulderGroups[i].radius * 0.55);
            const handle =
              i === 0
                ? firstRock
                : await tryLoadExternalModel('batu_alam', { scale: scaleFactor });
            if (!handle) break;
            if (isStale()) {
              handle.dispose();
              return;
            }
            if (i === 0) handle.group.scale.setScalar(scaleFactor);
            swapGroupContent(boulderGroups[i].group, handle.group);
            externalHandles.push(handle);
          }
        }
      }
    }

    // 3) Jalur Pemecah Teka-Teki Kuno: candi_kuno.glb & prasasti.glb
    if (activePathId === 'teka_teki') {
      const candiPosts = [3, 6, 9];
      for (const p of candiPosts) {
        if (isStale()) return;
        const candiHandle = await tryLoadExternalModel('candi_kuno');
        if (!candiHandle) break;
        if (isStale()) {
          candiHandle.dispose();
          return;
        }
        const cz = getPostCenterZ(p);
        const cx = getPathCenterX(cz);
        const hw = getPathHalfWidth(cz);
        const side = p % 2 === 0 ? 1 : -1;
        const x = cx + side * (hw + 7.5);
        candiHandle.group.position.set(x, getTerrainSurfaceHeightAt(x, cz), cz);
        candiHandle.group.rotation.y = side === -1 ? Math.PI * 0.5 : -Math.PI * 0.5;
        group.add(candiHandle.group);
        externalHandles.push(candiHandle);
      }

      const prasastiPosts = [1, 4, 7, 10];
      for (const p of prasastiPosts) {
        if (isStale()) return;
        const prHandle = await tryLoadExternalModel('prasasti');
        if (!prHandle) break;
        if (isStale()) {
          prHandle.dispose();
          return;
        }
        const cz = getPostCenterZ(p) + 4;
        const cx = getPathCenterX(cz);
        const hw = getPathHalfWidth(cz);
        const side = p % 2 === 0 ? -1 : 1;
        const x = cx + side * (hw + 3.2);
        prHandle.group.position.set(x, getTerrainSurfaceHeightAt(x, cz), cz);
        prHandle.group.rotation.y = side === -1 ? Math.PI * 0.35 : -Math.PI * 0.35;
        group.add(prHandle.group);
        externalHandles.push(prHandle);
      }
    }

    // 4) Jalur Diplomasi & Aliansi: pendopo_aliansi.glb & tokoh_aliansi.glb
    if (activePathId === 'diplomasi') {
      const pendopoPosts = [2, 5, 8];
      for (const p of pendopoPosts) {
        if (isStale()) return;
        const pdHandle = await tryLoadExternalModel('pendopo_aliansi');
        if (!pdHandle) break;
        if (isStale()) {
          pdHandle.dispose();
          return;
        }
        const cz = getPostCenterZ(p);
        const cx = getPathCenterX(cz);
        const hw = getPathHalfWidth(cz);
        const side = p % 2 === 0 ? -1 : 1;
        const x = cx + side * (hw + 7.2);
        pdHandle.group.position.set(x, getTerrainSurfaceHeightAt(x, cz), cz);
        pdHandle.group.rotation.y = side === -1 ? Math.PI * 0.5 : -Math.PI * 0.5;
        group.add(pdHandle.group);
        externalHandles.push(pdHandle);
      }

      const tokohPosts = [1, 4, 7, 9];
      for (const p of tokohPosts) {
        if (isStale()) return;
        const tkHandle = await tryLoadExternalModel('tokoh_aliansi');
        if (!tkHandle) break;
        if (isStale()) {
          tkHandle.dispose();
          return;
        }
        const cz = getPostCenterZ(p) + 2;
        const cx = getPathCenterX(cz);
        const hw = getPathHalfWidth(cz);
        const side = p % 2 === 0 ? 1 : -1;
        const x = cx + side * (hw + 3.0);
        tkHandle.group.position.set(x, getTerrainSurfaceHeightAt(x, cz), cz);
        tkHandle.group.rotation.y = side === -1 ? Math.PI * 0.5 : -Math.PI * 0.5;
        group.add(tkHandle.group);
        externalHandles.push(tkHandle);
      }
    }
  })();

  return {
    group,
    skyDome,
    skyMat,
    keyLight,
    hemiLight,
    rimLight,
    flameMeshes,
    gates,
    swayingTrees,
    wavingBanners,
    clouds,
    flowingWaters,
    foamStrips,
    ambientParticles,
    externalHandles,
    dispose: () => {
      envDisposed = true;
      for (const handle of externalHandles) {
        handle.dispose();
      }
      externalHandles.length = 0;
      scene.remove(group);
      grassTex.dispose();
      cobbleTex.dispose();
      bridgePlanks.dispose();
      barrierTex.dispose();
      ambientParticles.texture.dispose();
      flowingWaters.forEach((fw) => fw.tex.dispose());
      disposeObject3D(group, { skipSharedTextures: true });
    },
  };
}
