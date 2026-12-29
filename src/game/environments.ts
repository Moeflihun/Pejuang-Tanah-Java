import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import type { BiomeId, GraphicsQuality, MissionPathId, WeatherKind } from '../types/game';
import { BIOMES } from '../data/characters';
import { createArenaRingTexture } from './textures';
import {
  applyPbrToMaterial,
  clonePbrSet,
  getBrickPbrSet,
  getCarvedWoodPbrSet,
  getGrassPbrSet,
  getMossyTempleStonePbrSet,
  getOrganicSoilPbrSet,
  getPlankPbrSet,
  getQualityTextureAnisotropy,
  getRockPbrSet,
  getStonePathPbrSet,
  getTeakBarkPbrSet,
  getWaterNormalTexture,
  type PbrTextureSet,
} from './pbrTextures';
import {
  getFallenLeafCardTexture,
  getFernCardTexture,
  getGrassBladeCardTexture,
  getHangingVineCardTexture,
  getSporeDotTexture,
  getTeakLeafCardTexture,
} from './foliageTextures';
import {
  createAmbientParticleMaterial,
  createAtmosphericSkyMaterial,
  createDisplacementWaterMaterial,
  createDualScrollPuddleOverlayMaterial,
  createGodRayMaterial,
  createVolumetricMistMaterial,
  patchSubsurfaceScatteringMaterial,
  qualityToLevel,
  type FoliageWindUniforms,
} from './shaders';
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
  skyMat: THREE.ShaderMaterial;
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
  waterMaterials: THREE.ShaderMaterial[];
  volumetricMaterials: THREE.ShaderMaterial[];
  foliageWind: FoliageWindUniforms;
  sharedShaderTime: THREE.IUniform<number>;
  triggerWaterRipple: (x: number, z: number, strength?: number) => void;
  setQuality: (quality: GraphicsQuality) => void;
  setSkyMood: (storm: number, defeatGlow: number, dim: number) => void;
  externalHandles: LoadedModelHandle[];
  dispose: () => void;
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

/** Deterministically displaces a sphere/icosahedron into a sculpted jagged rock/cliff formation. */
function createSculptedRockGeo(
  radius: number,
  heightScale: number,
  seed: number,
  detail = 1,
  flatTop = false,
): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(radius, detail);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n1 = Math.sin(x * 2.1 + seed * 1.3) * Math.cos(z * 1.9 - seed * 0.7);
    const n2 = Math.sin((x + y * 1.4 - z) * 3.1 + seed * 2.4);
    const disp = 0.84 + n1 * 0.16 + n2 * 0.09;
    let ny = y * heightScale * disp;
    if (flatTop && ny > radius * heightScale * 0.52) {
      ny = THREE.MathUtils.lerp(ny, radius * heightScale * 0.56, 0.55);
    }
    pos.setXYZ(i, x * disp, ny, z * disp);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Builds an organic, multi-layered procedural tree (curved teak trunk + sculpted canopies). */
function buildVoxelTree(
  style: 'oak' | 'autumn' | 'pine' | 'palm',
  trunkMat: THREE.Material,
  leafMat: THREE.Material,
  leafAccentMat: THREE.Material,
  scale = 1,
  leafCardMat?: THREE.Material,
  leafCardGeo?: THREE.BufferGeometry,
): THREE.Group {
  const g = new THREE.Group();
  const sSeed = scale * 19.7;

  if (style === 'palm') {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.42, 2.4, 0.15),
      new THREE.Vector3(0.95, 5.1, -0.08),
      new THREE.Vector3(1.32, 7.85, 0.0),
    ]);
    const trunk = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.36, 7, false), trunkMat);
    g.add(trunk);

    const topPos = new THREE.Vector3(1.32, 7.85, 0.0);
    // Flared root collar
    const root = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.68, 0.8, 7), trunkMat);
    root.position.y = 0.35;
    g.add(root);

    // Arched tropical palm fronds fanning organically around crown
    const frondCount = 7;
    for (let f = 0; f < frondCount; f++) {
      const ang = (f / frondCount) * Math.PI * 2;
      const frondCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(1.3, 0.55, 0),
        new THREE.Vector3(2.8, 0.12, 0),
        new THREE.Vector3(3.9, -0.95, 0),
      ]);
      const frond = new THREE.Mesh(
        new THREE.TubeGeometry(frondCurve, 6, 0.14, 4, false),
        f % 2 === 0 ? leafMat : leafAccentMat,
      );
      frond.position.copy(topPos);
      frond.rotation.y = ang;
      frond.scale.set(1, 0.45, 2.65);
      g.add(frond);
    }
    const crownHeart = new THREE.Mesh(new THREE.IcosahedronGeometry(0.88, 1), leafMat);
    crownHeart.position.copy(topPos).add(new THREE.Vector3(0, 0.25, 0));
    crownHeart.scale.set(1.2, 0.65, 1.2);
    g.add(crownHeart);
  } else if (style === 'pine') {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.62, 5.6, 8), trunkMat);
    trunk.position.y = 2.8;
    g.add(trunk);

    const tiers = [
      { r: 2.95, h: 3.1, y: 4.5 },
      { r: 2.35, h: 2.8, y: 6.3 },
      { r: 1.75, h: 2.4, y: 8.0 },
      { r: 1.1, h: 2.1, y: 9.5 },
    ];
    tiers.forEach((t, idx) => {
      const m = new THREE.Mesh(
        new THREE.ConeGeometry(t.r, t.h, 9),
        idx % 2 === 0 ? leafMat : leafAccentMat,
      );
      m.position.y = t.y;
      m.rotation.y = idx * 0.55;
      g.add(m);
    });
  } else {
    // Javanese Teak / Banyan (Hutan Jati Blora) — gently curved trunk, branches & layered alpha-cut canopy cards
    const trunkH = 5.4 + (scale > 1.1 ? 1.1 : 0);
    const leanX = Math.sin(sSeed) * 0.55;
    const leanZ = Math.cos(sSeed) * 0.42;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(leanX * 0.45, trunkH * 0.42, leanZ * 0.35),
      new THREE.Vector3(leanX, trunkH, leanZ),
    ]);
    const trunk = new THREE.Mesh(new THREE.TubeGeometry(curve, 9, 0.48, 7, false), trunkMat);
    g.add(trunk);

    // Flared root buttresses grounding the teak trunk into terrain
    const buttress = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.96, 1.35, 7), trunkMat);
    buttress.position.y = 0.6;
    g.add(buttress);

    // 2 diverging upper boughs
    for (const dir of [-1, 1]) {
      const bCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(leanX * 0.72, trunkH * 0.74, leanZ * 0.72),
        new THREE.Vector3(leanX + dir * 1.15, trunkH * 0.96, leanZ + dir * 0.35),
        new THREE.Vector3(leanX + dir * 1.85, trunkH + 0.65, leanZ + dir * 0.55),
      ]);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(bCurve, 5, 0.22, 5, false), trunkMat));
    }

    // Core inner leaf volume (smaller so crisp alpha-cut leaf cards dominate the silhouette!)
    const clusters: Array<[number, number, number, number, number, boolean]> = [
      [leanX, trunkH + 1.0, leanZ, 2.05, 0.62, true],
      [leanX + 1.65, trunkH + 0.5, leanZ + 0.4, 1.45, 0.64, false],
      [leanX - 1.58, trunkH + 0.58, leanZ - 0.45, 1.42, 0.66, false],
      [leanX - 0.22, trunkH + 2.0, leanZ - 0.18, 1.5, 0.68, false],
    ];
    for (let c = 0; c < clusters.length; c++) {
      const [cx, cy, cz, rad, sy, primary] = clusters[c];
      const puff = new THREE.Mesh(
        new THREE.IcosahedronGeometry(rad, 1),
        primary ? leafMat : leafAccentMat,
      );
      puff.position.set(cx, cy, cz);
      puff.scale.set(1.06, sy, 0.98);
      puff.rotation.set(c * 0.4, c * 1.1, 0);
      g.add(puff);
    }

    // Feathery alpha-cut botanical leaf sprig cards fanning outward with backlit SSS glow
    if (leafCardMat && leafCardGeo) {
      const cardPlacements: Array<[number, number, number, number, number, number]> = [
        [leanX + 0.0, trunkH + 2.75, leanZ + 0.0, 0.0, 0.0, 1.35],
        [leanX + 1.95, trunkH + 1.05, leanZ + 0.55, 0.35, 1.1, 1.2],
        [leanX - 1.9, trunkH + 1.1, leanZ - 0.5, -0.32, 2.2, 1.2],
        [leanX + 0.45, trunkH + 0.95, leanZ + 1.75, 0.4, 0.3, 1.15],
        [leanX - 0.4, trunkH + 0.95, leanZ - 1.75, -0.4, 3.1, 1.15],
        [leanX + 1.25, trunkH + 2.05, leanZ - 1.15, 0.28, 1.9, 1.1],
        [leanX - 1.2, trunkH + 2.0, leanZ + 1.2, -0.25, 4.1, 1.1],
        [leanX + 0.2, trunkH + 0.3, leanZ + 0.2, 0.55, 0.75, 1.05],
      ];
      for (let k = 0; k < cardPlacements.length; k++) {
        const [px, py, pz, rx, ry, sc] = cardPlacements[k];
        const card = new THREE.Mesh(leafCardGeo, leafCardMat);
        card.position.set(px, py, pz);
        card.rotation.set(rx, ry, (k % 2 === 0 ? 1 : -1) * 0.18);
        card.scale.setScalar(sc);
        g.add(card);
      }
    }
  }
  g.scale.setScalar(scale);
  return g;
}

/** Builds an organically fractured boulder cluster grounded flush on the terrain. */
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

  const core = new THREE.Mesh(
    createSculptedRockGeo(r * 0.88, (h * 0.65) / Math.max(0.2, r * 0.88), boulder.seed, 1, false),
    mainMat,
  );
  core.position.set(0, h * 0.38, 0);
  core.rotation.y = rand() * Math.PI;
  g.add(core);

  const count = 3 + (boulder.seed % 3);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + rand() * 0.5;
    const dist = r * (0.48 + rand() * 0.32);
    const subR = r * (0.34 + rand() * 0.22);
    const subH = (h * (0.36 + rand() * 0.3)) / Math.max(0.2, subR);
    const rock = new THREE.Mesh(
      createSculptedRockGeo(subR, subH, boulder.seed + i * 31, 0, false),
      i % 2 === 0 ? subMat : mainMat,
    );
    rock.position.set(
      Math.cos(a) * dist,
      subR * subH * 0.38 + (i === 0 ? h * 0.12 : 0),
      Math.sin(a) * dist,
    );
    rock.rotation.set((rand() - 0.5) * 0.35, rand() * Math.PI, (rand() - 0.5) * 0.35);
    g.add(rock);
  }

  if (boulder.style === 'mossy' || boulder.style === 'granite') {
    const cap = new THREE.Mesh(
      createSculptedRockGeo(r * 0.62, 0.28, boulder.seed + 71, 1, true),
      boulder.style === 'mossy' ? mossMat : snowMat,
    );
    cap.position.set(0, h * 0.78, 0);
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

/** Builds a sculpted Nusantara village cottage with tiered pitched joglo-inspired roof. */
function buildVillageHouse(
  wallMat: THREE.Material,
  woodMat: THREE.Material,
  roofMat: THREE.Material,
  glowMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(4.6, 5.0, 1.0, 4),
    new THREE.MeshStandardMaterial({ color: 0x615a52, roughness: 0.92 }),
  );
  base.rotation.y = Math.PI / 4;
  base.scale.set(1.12, 1, 0.95);
  base.position.y = 0.5;
  g.add(base);

  const body = new THREE.Mesh(new THREE.BoxGeometry(6.3, 3.7, 5.1), wallMat);
  body.position.y = 2.85;
  g.add(body);

  for (const px of [-3.18, 3.18]) {
    for (const pz of [-2.58, 2.58]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 4.1, 8), woodMat);
      post.position.set(px, 2.95, pz);
      g.add(post);
    }
  }

  // Smooth sloped two-tier Javanese joglo roof
  const lowerRoof = new THREE.Mesh(new THREE.ConeGeometry(5.6, 1.9, 4), roofMat);
  lowerRoof.rotation.y = Math.PI / 4;
  lowerRoof.scale.set(1.14, 1, 0.98);
  lowerRoof.position.y = 5.55;
  g.add(lowerRoof);

  const upperRoof = new THREE.Mesh(new THREE.ConeGeometry(3.1, 2.1, 4), roofMat);
  upperRoof.rotation.y = Math.PI / 4;
  upperRoof.scale.set(1.16, 1, 0.94);
  upperRoof.position.y = 7.05;
  g.add(upperRoof);

  const door = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.3, 0.25), woodMat);
  door.position.set(0, 2.15, 2.62);
  g.add(door);
  for (const wx of [-1.9, 1.9]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.0, 0.22), glowMat);
    win.position.set(wx, 3.2, 2.62);
    g.add(win);
  }
  return g;
}

/** Builds a sculpted royal watchtower with tapered stone shaft, pitched roof & waving flag. */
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
  const base = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.9, 2.0, 8), darkStoneMat);
  base.position.y = 1.0;
  g.add(base);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.9, height, 8), stoneMat);
  shaft.position.y = 2.0 + height / 2;
  g.add(shaft);

  for (const fy of [height * 0.45, height * 0.78]) {
    const slit = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.85, 6.7), glowMat);
    slit.position.y = 2.0 + fy;
    g.add(slit);
  }

  const deckY = 2.0 + height;
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(4.3, 3.6, 1.5, 8), darkStoneMat);
  deck.position.y = deckY + 0.7;
  g.add(deck);

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const merlon = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.25, 1.05), stoneMat);
    merlon.position.set(Math.cos(a) * 3.7, deckY + 1.95, Math.sin(a) * 3.7);
    merlon.rotation.y = -a;
    g.add(merlon);
  }

  const r1 = new THREE.Mesh(new THREE.ConeGeometry(4.6, 3.2, 8), roofMat);
  r1.position.y = deckY + 3.0;
  const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), goldMat);
  finial.position.y = deckY + 5.0;
  g.add(r1, finial);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 4.8, 6), goldMat);
  pole.position.y = deckY + 7.2;
  g.add(pole);

  const bannerGeo = new THREE.BoxGeometry(3.2, 1.45, 0.12);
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
      emissive: 0xff7416,
      emissiveIntensity: 1.05,
      roughness: 0.25,
      transparent: true,
      opacity: 0.88,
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
      color: 0xffcf72,
      emissive: 0xff8c24,
      emissiveIntensity: 1.08,
      roughness: 0.24,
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
  vineMat?: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 0.44, 8), accentMat);
  base.position.y = 0.22;
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.9, 0.24, 8), stoneMat);
  collar.position.y = 0.56;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.62, height, 10), stoneMat);
  shaft.position.y = 0.66 + height * 0.5;
  shaft.rotation.set(tiltX * 0.3, 0.35, tiltZ * 0.3);
  const fracture = new THREE.Mesh(new THREE.DodecahedronGeometry(0.48, 0), accentMat);
  fracture.position.set(tiltZ * 0.08, 0.66 + height + 0.14, tiltX * 0.08);
  fracture.scale.set(1.05, 0.65, 1.02);
  fracture.rotation.set(tiltX * 1.4, 0.8, tiltZ * 1.4);
  g.add(base, collar, shaft, fracture);
  if (vineMat) {
    const vine = new THREE.Mesh(new THREE.PlaneGeometry(0.88, Math.min(2.1, height * 0.85)), vineMat);
    vine.position.set(0.54, 0.66 + height * 0.52, 0.12);
    vine.rotation.y = Math.PI * 0.38;
    g.add(vine);
  }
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
  initialQuality: GraphicsQuality = 'hemat',
): BuiltEnvironment {
  const _biome = BIOMES[biomeId];
  const initialZone = ZONE_SCHEDULE[0];
  let currentQuality: GraphicsQuality = initialQuality;
  const group = new THREE.Group();
  const flameMeshes: THREE.Mesh[] = [];
  const gates: CheckpointGate[] = [];
  const swayingTrees: SwayingTree[] = [];
  const wavingBanners: WavingBanner[] = [];
  const clouds: THREE.Group[] = [];
  const flowingWaters: FlowingWater[] = [];
  const foamStrips: WaterFoamStrip[] = [];
  const waterMaterials: THREE.ShaderMaterial[] = [];
  const volumetricMaterials: THREE.ShaderMaterial[] = [];
  const riverReflectors: Reflector[] = [];
  const volumetricMeshes: THREE.Mesh[] = [];
  const godRayMeshes: THREE.Mesh[] = [];
  const instancedFlora: Array<{ mesh: THREE.InstancedMesh; fullCount: number }> = [];
  const boulderGroups: Array<{ group: THREE.Group; radius: number }> = [];
  const externalHandles: LoadedModelHandle[] = [];
  let envDisposed = false;

  const sharedShaderTime: THREE.IUniform<number> = { value: 0 };
  const waterRipples: THREE.Vector4[] = [
    new THREE.Vector4(0, 0, -100, 0),
    new THREE.Vector4(0, 0, -100, 0),
    new THREE.Vector4(0, 0, -100, 0),
    new THREE.Vector4(0, 0, -100, 0),
  ];
  let rippleCursor = 0;
  const ripplesUniform: THREE.IUniform<THREE.Vector4[]> = { value: waterRipples };
  const foliageWind: FoliageWindUniforms = {
    uWindTime: sharedShaderTime,
    uWindStrength: { value: initialZone.windStrength },
    uWindDir: { value: new THREE.Vector2(initialZone.windDirX, initialZone.windDirZ) },
    uWindQuality: { value: qualityToLevel(currentQuality) },
  };

  scene.background = new THREE.Color(initialZone.fogColor);
  scene.fog = new THREE.FogExp2(initialZone.fogColor, initialZone.fogDensity);

  // Atmospheric Rayleigh + Mie scattering sky dome with layered volumetric fBM clouds
  const sunDirVec = new THREE.Vector3(32, 46, 22).normalize();
  const skyMat = createAtmosphericSkyMaterial({
    skyTop: initialZone.skyTop,
    skyHorizon: initialZone.skyHorizon,
    sunColor: initialZone.sunColor,
    fogColor: initialZone.fogColor,
    sunDir: sunDirVec,
    quality: currentQuality,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(210, 32, 20), skyMat);
  skyDome.position.set(0, 0, -40);
  group.add(skyDome);

  // Lighting with calibrated PCFSoftShadowMap frustum (disabled safely on Hemat & software WebGL)
  const hemiLight = new THREE.HemisphereLight(initialZone.hemiSky, initialZone.hemiGround, 0.66);
  group.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(initialZone.sunColor, initialZone.sunIntensity * 0.66);
  keyLight.position.set(32, 46, 22);
  const useShadowsInit = !isSoftwareGl && currentQuality !== 'hemat';
  keyLight.castShadow = useShadowsInit;
  const initShadowSize = currentQuality === 'hemat' ? 512 : currentQuality === 'seimbang' ? 1024 : 2048;
  const initFrustum = currentQuality === 'hemat' ? 14 : currentQuality === 'seimbang' ? 18 : 24;
  keyLight.shadow.mapSize.set(initShadowSize, initShadowSize);
  keyLight.shadow.camera.near = 10;
  keyLight.shadow.camera.far = 110;
  keyLight.shadow.camera.left = -initFrustum;
  keyLight.shadow.camera.right = initFrustum;
  keyLight.shadow.camera.top = initFrustum;
  keyLight.shadow.camera.bottom = -initFrustum;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.03;
  group.add(keyLight);
  group.add(keyLight.target);

  const rimLight = new THREE.DirectionalLight(initialZone.rimColor, initialZone.rimIntensity * 0.62);
  rimLight.position.set(-28, 22, -32);
  rimLight.castShadow = false;
  group.add(rimLight);
  group.add(rimLight.target);

  // Procedural offscreen PBR texture sets (albedo + normal + roughness)
  const anisoTarget = Math.min(getQualityTextureAnisotropy(currentQuality), Math.max(1, maxAniso || 1));
  const grassPbr = clonePbrSet(getGrassPbrSet(), 1.0, 1.0);
  const cobblePbr = clonePbrSet(getStonePathPbrSet(), 1.15, 1.15);
  const bridgePlankPbr = clonePbrSet(getPlankPbrSet(), 2.0, 1.0);
  const rockPbr = getRockPbrSet();
  const barkPbr = getTeakBarkPbrSet();
  const brickPbr = getBrickPbrSet();
  const mossyStonePbr = getMossyTempleStonePbrSet();
  const carvedWoodPbr = getCarvedWoodPbrSet();
  const soilPbr = getOrganicSoilPbrSet();
  const waterNormalTex = getWaterNormalTexture();

  // Alpha-cut procedural botanical card textures
  const teakLeafCardTex = getTeakLeafCardTexture();
  const fernCardTex = getFernCardTexture();
  const grassBladeCardTex = getGrassBladeCardTexture();
  const hangingVineCardTex = getHangingVineCardTexture();
  const fallenLeafCardTex = getFallenLeafCardTexture();
  const sporeDotTex = getSporeDotTexture();

  const clonedPbrSets: PbrTextureSet[] = [grassPbr, cobblePbr, bridgePlankPbr];
  const pbrBindings: Array<{ mat: THREE.MeshStandardMaterial; set: PbrTextureSet; normalScale: number }> = [];
  const registerPbr = (mat: THREE.MeshStandardMaterial, set: PbrTextureSet, normalScale = 0.85) => {
    set.map.anisotropy = anisoTarget;
    set.normalMap.anisotropy = anisoTarget;
    applyPbrToMaterial(mat, set, currentQuality, normalScale);
    pbrBindings.push({ mat, set, normalScale });
  };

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
    (() => {
      const mat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.92,
        metalness: 0.04,
      });
      registerPbr(mat, grassPbr, 0.9);
      return mat;
    })(),
  );
  group.add(terrainRibbon);

  // 2) Winding worn andesite stone central road guiding player over every hill & right to bridges!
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
      if (p >= 9) return tmpCol.setHex(0x887973);
      if (p >= 7) return tmpCol.setHex(0xd4a46a);
      if (p >= 5) return tmpCol.setHex(0xa39f9a);
      return tmpCol.setHex(0xb8a384);
    },
    (() => {
      const mat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.85,
        metalness: 0.08,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      registerPbr(mat, cobblePbr, 1.15);
      return mat;
    })(),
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

  // Shared PBR materials with normal/roughness maps and gentle foliage wind displacement
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xa68362, roughness: 0.9 });
  registerPbr(woodMat, barkPbr, 1.05);
  const birchTrunkMat = new THREE.MeshStandardMaterial({ color: 0xe6dfd0, roughness: 0.86 });
  registerPbr(birchTrunkMat, barkPbr, 0.72);

  const oakLeafMat = new THREE.MeshStandardMaterial({ color: 0x3b7c35, roughness: 0.84 });
  const oakLeafAltMat = new THREE.MeshStandardMaterial({ color: 0x549a40, roughness: 0.8 });
  const autumnLeafMat = new THREE.MeshStandardMaterial({ color: 0xc26c29, roughness: 0.82 });
  const autumnLeafAltMat = new THREE.MeshStandardMaterial({ color: 0xdca02e, roughness: 0.8 });
  const pineLeafMat = new THREE.MeshStandardMaterial({ color: 0x26563b, roughness: 0.86 });
  const pineLeafAltMat = new THREE.MeshStandardMaterial({ color: 0x386e4b, roughness: 0.84 });
  const useHeavyFoliageShaders = currentQuality === 'tinggi';
  const palmLeafMat = new THREE.MeshStandardMaterial({ color: 0x5e9038, roughness: 0.78 });
  if (useHeavyFoliageShaders) {
    for (const [m, sway, sssHex, tag] of [
      [oakLeafMat, 0.18, 0xb6ee54, 'oak1'],
      [oakLeafAltMat, 0.22, 0xc3f362, 'oak2'],
      [autumnLeafMat, 0.2, 0xffaa44, 'aut1'],
      [autumnLeafAltMat, 0.24, 0xffc656, 'aut2'],
      [pineLeafMat, 0.11, 0x86c978, 'pin1'],
      [pineLeafAltMat, 0.13, 0x9ad88c, 'pin2'],
      [palmLeafMat, 0.3, 0xc0f06a, 'plm1'],
    ] as const) {
      patchSubsurfaceScatteringMaterial(m, {
        colorHex: sssHex,
        intensity: 0.42,
        power: 2.3,
        sunDir: sunDirVec,
        keyTag: tag,
        wind: foliageWind,
        swayScale: sway,
      });
    }
  }

  // Alpha-cut botanical card materials (SSS + vertex wind sway only on Tinggi preset for max FPS on low-end GPUs)
  const teakCardMat = new THREE.MeshStandardMaterial({
    map: teakLeafCardTex,
    alphaTest: 0.5,
    side: THREE.DoubleSide,
    roughness: 0.74,
    metalness: 0.02,
  });
  const autumnCardMat = new THREE.MeshStandardMaterial({
    map: teakLeafCardTex,
    color: 0xf4a259,
    alphaTest: 0.5,
    side: THREE.DoubleSide,
    roughness: 0.76,
    metalness: 0.02,
  });
  const fernCardMat = new THREE.MeshStandardMaterial({
    map: fernCardTex,
    alphaTest: 0.5,
    side: THREE.DoubleSide,
    roughness: 0.78,
    metalness: 0.01,
  });
  const grassCardMat = new THREE.MeshStandardMaterial({
    map: grassBladeCardTex,
    alphaTest: 0.5,
    side: THREE.DoubleSide,
    roughness: 0.82,
    metalness: 0.0,
  });
  const vineCardMat = new THREE.MeshStandardMaterial({
    map: hangingVineCardTex,
    alphaTest: 0.5,
    side: THREE.DoubleSide,
    roughness: 0.8,
  });
  if (useHeavyFoliageShaders) {
    patchSubsurfaceScatteringMaterial(teakCardMat, {
      colorHex: 0xc2f25c,
      intensity: 0.62,
      power: 2.1,
      sunDir: sunDirVec,
      keyTag: 'teakcard',
      wind: foliageWind,
      swayScale: 0.22,
    });
    patchSubsurfaceScatteringMaterial(autumnCardMat, {
      colorHex: 0xffb347,
      intensity: 0.58,
      power: 2.1,
      sunDir: sunDirVec,
      keyTag: 'autcard',
      wind: foliageWind,
      swayScale: 0.22,
    });
    patchSubsurfaceScatteringMaterial(fernCardMat, {
      colorHex: 0xaef054,
      intensity: 0.56,
      power: 2.2,
      sunDir: sunDirVec,
      keyTag: 'ferncard',
      wind: foliageWind,
      swayScale: 0.24,
    });
    patchSubsurfaceScatteringMaterial(grassCardMat, {
      colorHex: 0xc2f264,
      intensity: 0.48,
      power: 2.4,
      sunDir: sunDirVec,
      keyTag: 'grasscard',
      wind: foliageWind,
      swayScale: 0.28,
    });
    patchSubsurfaceScatteringMaterial(vineCardMat, {
      colorHex: 0x9ce354,
      intensity: 0.46,
      power: 2.3,
      sunDir: sunDirVec,
      keyTag: 'vinecard',
      wind: foliageWind,
      swayScale: 0.2,
    });
  }
  const fallenLeafMat = new THREE.MeshStandardMaterial({
    map: fallenLeafCardTex,
    alphaTest: 0.5,
    side: THREE.DoubleSide,
    roughness: 0.88,
  });

  // Crossed-card geometry for lush 3D botanical tufts & teak sprigs (single draw call when instanced!)
  const makeCrossCardGeo = (w: number, h: number, yBase = 0): THREE.BufferGeometry => {
    const p1 = new THREE.PlaneGeometry(w, h);
    p1.translate(0, yBase + h * 0.5, 0);
    const p2 = new THREE.PlaneGeometry(w, h);
    p2.rotateY(Math.PI * 0.5);
    p2.translate(0, yBase + h * 0.5, 0);
    const pos1 = p1.attributes.position.array as Float32Array;
    const pos2 = p2.attributes.position.array as Float32Array;
    const uv1 = p1.attributes.uv.array as Float32Array;
    const uv2 = p2.attributes.uv.array as Float32Array;
    const n1 = p1.attributes.normal.array as Float32Array;
    const n2 = p2.attributes.normal.array as Float32Array;
    const idx1 = p1.index!.array;
    const idx2 = p2.index!.array;
    const pos = new Float32Array(pos1.length + pos2.length);
    pos.set(pos1, 0);
    pos.set(pos2, pos1.length);
    const uv = new Float32Array(uv1.length + uv2.length);
    uv.set(uv1, 0);
    uv.set(uv2, uv1.length);
    const norm = new Float32Array(n1.length + n2.length);
    norm.set(n1, 0);
    norm.set(n2, n1.length);
    const offset = pos1.length / 3;
    const idx = new Uint16Array(idx1.length + idx2.length);
    idx.set(idx1, 0);
    for (let i = 0; i < idx2.length; i++) idx[idx1.length + i] = idx2[i] + offset;
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    out.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
    out.setIndex(new THREE.BufferAttribute(idx, 1));
    p1.dispose();
    p2.dispose();
    return out;
  };
  const teakCardGeo = makeCrossCardGeo(2.85, 2.55, -1.25);
  const grassCrossGeo = makeCrossCardGeo(1.15, 0.98, -0.05);
  const fernCrossGeo = makeCrossCardGeo(1.55, 1.32, -0.06);

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x8d9299, roughness: 0.9, metalness: 0.06 });
  registerPbr(stoneMat, rockPbr, 1.0);
  const mossyStoneMat = new THREE.MeshStandardMaterial({ color: 0xb6b9b2, roughness: 0.88, metalness: 0.05 });
  registerPbr(mossyStoneMat, mossyStonePbr, 1.15);
  const carvedWoodMat = new THREE.MeshStandardMaterial({ color: 0xb5865a, roughness: 0.78, metalness: 0.06 });
  registerPbr(carvedWoodMat, carvedWoodPbr, 1.08);
  const soilPatchMat = new THREE.MeshStandardMaterial({ color: 0x7b634a, roughness: 0.94, metalness: 0.02 });
  registerPbr(soilPatchMat, soilPbr, 0.95);
  const darkStoneMat = new THREE.MeshStandardMaterial({ color: 0x585b63, roughness: 0.88, metalness: 0.1 });
  registerPbr(darkStoneMat, rockPbr, 1.1);
  const mossMat = new THREE.MeshStandardMaterial({ color: 0x568a39, roughness: 0.92 });
  registerPbr(mossMat, grassPbr, 0.7);
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xedf1f6, roughness: 0.76, metalness: 0.04 });
  const sandstoneMat = new THREE.MeshStandardMaterial({ color: 0xc98f5b, roughness: 0.9 });
  registerPbr(sandstoneMat, rockPbr, 0.85);
  const villageWallMat = new THREE.MeshStandardMaterial({ color: 0xe6dac3, roughness: 0.88 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x9e3f28, roughness: 0.82 });
  registerPbr(roofMat, brickPbr, 0.7);
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xe0b14d, metalness: 0.86, roughness: 0.22 });
  const bridgePlankMat = new THREE.MeshStandardMaterial({ color: 0xd0b292, roughness: 0.86 });
  registerPbr(bridgePlankMat, bridgePlankPbr, 0.95);
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xffd166,
    emissive: 0xff9e2c,
    emissiveIntensity: 0.95,
    roughness: 0.28,
  });
  const bannerRedMat = new THREE.MeshStandardMaterial({ color: 0xa82028, roughness: 0.78, side: THREE.DoubleSide });
  const bannerGoldMat = new THREE.MeshStandardMaterial({ color: 0xd9a638, roughness: 0.72, side: THREE.DoubleSide });
  const puddleMat = createDualScrollPuddleOverlayMaterial(
    0x2f6d82,
    waterNormalTex,
    currentQuality,
    sharedShaderTime,
  );
  waterMaterials.push(puddleMat);
  const foamMat = new THREE.MeshBasicMaterial({
    color: 0xe6f9ff,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });

  // Deterministic PRNG
  let seed = 4201 + _biome.name.length * 137 + activeHeroOrder * 53;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const dummy = new THREE.Object3D();

  // 4) Sculpted Jagged Cliffs, Valleys, Mountains, Sand Dunes & Castle Outcrops (InstancedMesh!)
  const blockCount = 340;
  const blockGeo = createSculptedRockGeo(0.68, 0.92, 42, 1, true);
  const cliffMat = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0.05 });
  registerPbr(cliffMat, rockPbr, 0.88);
  const voxelCliffs = new THREE.InstancedMesh(blockGeo, cliffMat, blockCount);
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
      bh = 3.4 + tier * 4.6 + rand() * 2.5;
      vCol.setHex(tier === 2 ? 0x4b7a3a : tier === 1 ? 0x5c8e42 : 0x76583d);
    } else if (post <= 4) {
      bh = 2.8 + tier * 3.8 + rand() * 2.0;
      vCol.setHex(tier === 0 ? 0x6ea245 : tier === 1 ? 0x5e8c3d : 0x4d7837);
    } else if (post <= 6) {
      bh = 9.0 + tier * 10.2 + rand() * 6.0;
      bw = 8.4 + rand() * 4.5;
      vCol.setHex(bh > 24 ? 0xebf0f5 : tier === 1 ? 0x737982 : 0x5a5e66);
    } else if (post <= 8) {
      bh = 4.6 + tier * 6.0 + rand() * 3.5;
      vCol.setHex(tier === 0 ? 0xe0bd78 : tier === 1 ? 0xcc8e52 : 0xa6643c);
    } else {
      bh = 7.4 + tier * 6.8 + rand() * 2.5;
      vCol.setHex(tier === 0 ? 0x55505a : tier === 1 ? 0x423e48 : 0x35313a);
    }

    dummy.position.set(x, baseY + bh / 2 - 1.5, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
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
          emissive: 0xff3b2f,
          emissiveIntensity: 1.0,
          roughness: 0.26,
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

  // 6) Flowing Rivers (Air Sungai Mengalir) + Arched Bridges (Jembatan) + Lazy Tinggi Planar Reflections!
  const reflectorSpecs: Array<{ w: number; h: number; x: number; y: number; z: number }> = [];
  for (let rIdx = 0; rIdx < activeRivers.length; rIdx++) {
    const river = activeRivers[rIdx];
    const cx = getPathCenterX(river.z);
    const hw = getPathHalfWidth(river.z);
    const waterSpanX = hw * 2 + 48;

    // Defer real-time planar Reflector allocation strictly until Tinggi GPU mode is active
    if (!isSoftwareGl && rIdx < 2) {
      reflectorSpecs.push({
        w: waterSpanX,
        h: river.halfDepth * 2 + 1.8,
        x: cx,
        y: river.waterY - 0.04,
        z: river.z,
      });
    }

    const waterMat = createDisplacementWaterMaterial({
      tintHex: river.tintHex,
      normalMap: waterNormalTex,
      quality: currentQuality,
      sharedTime: sharedShaderTime,
      ripples: ripplesUniform,
    });
    const waterMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(waterSpanX, river.halfDepth * 2 + 2.2, 32, 10),
      waterMat,
    );
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.set(cx, river.waterY, river.z);
    group.add(waterMesh);
    waterMaterials.push(waterMat);

    // Animated whitewater foam streaks drifting swiftly along the current
    const foamCount = 6;
    for (let f = 0; f < foamCount; f++) {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(3.2 + (f % 3) * 1.4, 0.36), foamMat);
      strip.rotation.x = -Math.PI / 2;
      const fx = cx + ((f / foamCount) - 0.5) * (waterSpanX - 8);
      const fz = river.z + ((f % 3) - 1) * (river.halfDepth * 0.55);
      strip.position.set(fx, river.waterY + 0.08, fz);
      group.add(strip);
      foamStrips.push({
        mesh: strip,
        centerX: cx,
        halfSpan: waterSpanX * 0.48,
        flowDir: river.flowDir,
        speed: (river.flowSpeed * 3.8) + (f % 3) * 1.2,
      });
    }

    // Arched bridge spanning smoothly across the flowing river (carved wood PBR for timber rails!)
    const bridgeGroup = buildArchedBridge(
      river,
      bridgePlankMat,
      carvedWoodMat,
      mossyStoneMat,
      darkStoneMat,
      roofMat,
      goldMat,
      glowMat,
      flameMeshes,
    );
    group.add(bridgeGroup);

    // Sculpted riverbank boulders flanking both banks for natural framing
    for (const side of [-1, 1]) {
      for (let b = 0; b < 3; b++) {
        const rx = cx + side * (hw - 4.5 + b * 4.5);
        const rz = river.z + (b % 2 === 0 ? -1 : 1) * (river.halfDepth + 1.2);
        if (Math.abs(rx - river.bridgeX) < river.bridgeHalfW + 1.8) continue;
        const stone = new THREE.Mesh(createSculptedRockGeo(0.92, 0.62, b * 17 + side * 9, 1, false), stoneMat);
        stone.position.set(rx, getTerrainSurfaceHeightAt(rx, rz) + 0.25, rz);
        stone.rotation.y = rand() * Math.PI;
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
    const cardM = style === 'autumn' ? autumnCardMat : style === 'oak' ? teakCardMat : undefined;
    const tree = buildVoxelTree(style, tr, l1, l2, sc, cardM, cardM ? teakCardGeo : undefined);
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

  // 10b) Dense Instanced Alpha-Cut Foliage (Grass Blades, Tropical Ferns, Fallen Leaves, Pebbles & Forest Spores)
  // Respects road center, riverbeds, trenches, boulders, and camera sightlines strictly!
  const isClearForFlora = (x: number, z: number, minRoadMargin: number): boolean => {
    const cx = getPathCenterX(z);
    const hw = getPathHalfWidth(z);
    const post = getPostNumberAtZ(z);
    const roadHalf = post >= 9 ? 10.2 : 6.8;
    if (Math.abs(x - cx) < roadHalf + minRoadMargin) return false;
    if (Math.abs(x - cx) > hw + 11.5) return false;
    if (post === 10 && Math.hypot(x - cx, z - getPostCenterZ(10)) < 17.5) return false;
    for (const r of activeRivers) {
      if (Math.abs(z - r.z) < r.halfDepth + 1.2) return false;
    }
    for (const tr of activeTrenches) {
      if (Math.abs(z - tr.z) < tr.halfDepth + 0.9 && Math.abs(x - tr.centerX) < tr.halfW + 1.2) return false;
    }
    for (const b of activeBoulders) {
      if (Math.hypot(x - b.x, z - b.z) < b.radius + 0.85) return false;
    }
    return true;
  };

  const countScale = currentQuality === 'hemat' ? 0.3 : currentQuality === 'tinggi' ? 1.0 : 0.6;
  const maxGrass = 520;
  const grassInst = new THREE.InstancedMesh(grassCrossGeo, grassCardMat, maxGrass);
  let gi = 0;
  const gCol = new THREE.Color();
  for (let tries = 0; tries < 2200 && gi < maxGrass; tries++) {
    const z = FIELD_SOUTH_Z + 6 - rand() * (POST_COUNT * POST_SPACING + 8);
    const post = getPostNumberAtZ(z);
    if (post === 7 || post === 8) continue; // Keep desert sandy
    const cx = getPathCenterX(z);
    const hw = getPathHalfWidth(z);
    const side = rand() > 0.5 ? 1 : -1;
    const x = cx + side * (7.2 + rand() * (hw + 2.5));
    if (!isClearForFlora(x, z, 0.8)) continue;
    const y = getTerrainSurfaceHeightAt(x, z);
    const sc = 0.72 + rand() * 0.78;
    dummy.position.set(x, y - 0.08, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(sc * (0.9 + rand() * 0.3), sc * (0.75 + rand() * 0.55), sc);
    dummy.updateMatrix();
    grassInst.setMatrixAt(gi, dummy.matrix);
    gCol.setHSL(0.24 + (rand() - 0.5) * 0.06, 0.42 + rand() * 0.16, post >= 5 ? 0.42 : 0.52 + rand() * 0.14);
    grassInst.setColorAt(gi, gCol);
    gi++;
  }
  grassInst.count = Math.floor(gi * countScale);
  grassInst.computeBoundingSphere();
  group.add(grassInst);
  instancedFlora.push({ mesh: grassInst, fullCount: gi });

  const maxFerns = 220;
  const fernInst = new THREE.InstancedMesh(fernCrossGeo, fernCardMat, maxFerns);
  let fi = 0;
  for (let tries = 0; tries < 1400 && fi < maxFerns; tries++) {
    const z = FIELD_SOUTH_Z + 4 - rand() * (POST_COUNT * POST_SPACING - 6);
    const post = getPostNumberAtZ(z);
    if (post >= 7) continue; // Lush tropical ferns across valley, forest, village & mountain foothills
    const cx = getPathCenterX(z);
    const hw = getPathHalfWidth(z);
    const side = rand() > 0.5 ? 1 : -1;
    const x = cx + side * (hw * 0.55 + rand() * (hw * 0.65 + 4.5));
    if (!isClearForFlora(x, z, 2.2)) continue;
    const y = getTerrainSurfaceHeightAt(x, z);
    const sc = 0.75 + rand() * 0.72;
    dummy.position.set(x, y - 0.06, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    fernInst.setMatrixAt(fi, dummy.matrix);
    fi++;
  }
  fernInst.count = Math.floor(fi * countScale);
  fernInst.computeBoundingSphere();
  group.add(fernInst);
  instancedFlora.push({ mesh: fernInst, fullCount: fi });

  // Fallen russet-gold leaves scattered on soil shoulders & Hutan Jati floor
  const maxLeaves = 280;
  const leafPlane = new THREE.PlaneGeometry(0.55, 0.55);
  leafPlane.rotateX(-Math.PI / 2);
  const fallenInst = new THREE.InstancedMesh(leafPlane, fallenLeafMat, maxLeaves);
  let li = 0;
  for (let tries = 0; tries < 1000 && li < maxLeaves; tries++) {
    const z = FIELD_SOUTH_Z + 2 - rand() * (POST_COUNT * POST_SPACING - 10);
    const post = getPostNumberAtZ(z);
    if (post >= 5 && post <= 8) continue;
    const cx = getPathCenterX(z);
    const hw = getPathHalfWidth(z);
    const x = cx + (rand() - 0.5) * hw * 2.0;
    const y = getTerrainSurfaceHeightAt(x, z);
    dummy.position.set(x, y + 0.07, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(0.75 + rand() * 0.9);
    dummy.updateMatrix();
    fallenInst.setMatrixAt(li, dummy.matrix);
    li++;
  }
  fallenInst.count = Math.floor(li * countScale);
  fallenInst.computeBoundingSphere();
  group.add(fallenInst);
  instancedFlora.push({ mesh: fallenInst, fullCount: li });

  // Mossy soil pebbles framing shoulders & riverbanks
  const maxPebbles = 260;
  const pebbleGeo = new THREE.DodecahedronGeometry(0.28, 0);
  const pebbleInst = new THREE.InstancedMesh(pebbleGeo, soilPatchMat, maxPebbles);
  let pi = 0;
  for (let tries = 0; tries < 950 && pi < maxPebbles; tries++) {
    const z = FIELD_SOUTH_Z + 4 - rand() * (POST_COUNT * POST_SPACING - 8);
    const cx = getPathCenterX(z);
    const hw = getPathHalfWidth(z);
    const side = rand() > 0.5 ? 1 : -1;
    const x = cx + side * (6.2 + rand() * (hw - 4.0));
    if (!isClearForFlora(x, z, 0.2)) continue;
    const y = getTerrainSurfaceHeightAt(x, z);
    const sc = 0.55 + rand() * 0.95;
    dummy.position.set(x, y + 0.06, z);
    dummy.rotation.set(rand() * 0.4, rand() * Math.PI * 2, rand() * 0.4);
    dummy.scale.set(sc * 1.2, sc * 0.48, sc * 0.95);
    dummy.updateMatrix();
    pebbleInst.setMatrixAt(pi, dummy.matrix);
    pi++;
  }
  pebbleInst.count = Math.floor(pi * countScale);
  pebbleInst.computeBoundingSphere();
  group.add(pebbleInst);
  instancedFlora.push({ mesh: pebbleInst, fullCount: pi });

  // Distant instanced teak silhouettes along high outer ridges (gives huge depth in 1 draw call!)
  const maxDistantTrees = 90;
  const distCanopyGeo = new THREE.ConeGeometry(4.2, 11.5, 6);
  distCanopyGeo.translate(0, 5.75, 0);
  const distTreeMat = new THREE.MeshStandardMaterial({ color: 0x365934, roughness: 0.95 });
  const distTrees = new THREE.InstancedMesh(distCanopyGeo, distTreeMat, maxDistantTrees);
  for (let i = 0; i < maxDistantTrees; i++) {
    const t = i / maxDistantTrees;
    const z = FIELD_SOUTH_Z + 18 - t * (POST_COUNT * POST_SPACING + 48);
    const side = i % 2 === 0 ? -1 : 1;
    const cx = getPathCenterX(z);
    const hw = getPathHalfWidth(z);
    const x = cx + side * (hw + 24 + rand() * 24);
    const baseY = getBaseMacroHeightAt(z) + 2.5;
    const sc = 0.95 + rand() * 0.9;
    dummy.position.set(x, baseY, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(sc, sc * (0.9 + rand() * 0.4), sc);
    dummy.updateMatrix();
    distTrees.setMatrixAt(i, dummy.matrix);
  }
  distTrees.count = Math.floor(maxDistantTrees * countScale);
  distTrees.computeBoundingSphere();
  group.add(distTrees);
  instancedFlora.push({ mesh: distTrees, fullCount: maxDistantTrees });

  // Forest glowing spores hovering peacefully in Hutan Jati & Lembah Hijau (Pos 1..4)
  const sporeCount = 90;
  const sporePos = new Float32Array(sporeCount * 3);
  for (let i = 0; i < sporeCount; i++) {
    const z = FIELD_SOUTH_Z - 4 - rand() * (POST_SPACING * 4.2);
    const cx = getPathCenterX(z);
    const hw = getPathHalfWidth(z);
    const x = cx + (rand() - 0.5) * hw * 1.85;
    const y = getTerrainSurfaceHeightAt(x, z) + 0.9 + rand() * 5.2;
    sporePos[i * 3] = x;
    sporePos[i * 3 + 1] = y;
    sporePos[i * 3 + 2] = z;
  }
  const sporeGeo = new THREE.BufferGeometry();
  sporeGeo.setAttribute('position', new THREE.BufferAttribute(sporePos, 3));
  const sporeMat = new THREE.PointsMaterial({
    map: sporeDotTex,
    color: 0xdfffa0,
    size: 0.48,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sporePoints = new THREE.Points(sporeGeo, sporeMat);
  sporePoints.visible = currentQuality !== 'hemat';
  group.add(sporePoints);

  // 10c) Volumetric Ground Mist Planes & Diagonal God-Ray Light Shafts filtering through canopy!
  const mistGeo = new THREE.PlaneGeometry(42, 16);
  const mistPositions: Array<[number, number]> = [
    [1, 0xbed6b8],
    [2, 0xc9cfa6],
    [3, 0xbcd4cb],
    [4, 0x8eaac2],
    [6, 0x9ab0c4],
    [9, 0xd49b76],
    [10, 0x765a6e],
  ];
  for (const [p, tint] of mistPositions) {
    const cz = getPostCenterZ(p);
    const cx = getPathCenterX(cz);
    const gy = getBaseMacroHeightAt(cz);
    const mMat = createVolumetricMistMaterial(tint, currentQuality, p >= 9 ? 0.11 : 0.09);
    mMat.uniforms.uTime = sharedShaderTime;
    const mPlane = new THREE.Mesh(mistGeo, mMat);
    mPlane.position.set(cx, gy + 2.4, cz - 8);
    mPlane.visible = currentQuality !== 'hemat';
    group.add(mPlane);
    volumetricMaterials.push(mMat);
    volumetricMeshes.push(mPlane);
  }
  for (const r of activeRivers) {
    const cx = getPathCenterX(r.z);
    const mMat = createVolumetricMistMaterial(0xcfe8f2, currentQuality, 0.12);
    mMat.uniforms.uTime = sharedShaderTime;
    const mist = new THREE.Mesh(new THREE.PlaneGeometry(46, 9), mMat);
    mist.position.set(cx, r.waterY + 1.85, r.z);
    mist.visible = currentQuality !== 'hemat';
    group.add(mist);
    volumetricMaterials.push(mMat);
    volumetricMeshes.push(mist);
  }

  const rayGeo = new THREE.PlaneGeometry(9.5, 32);
  for (const p of [1, 2, 3, 5, 9]) {
    const cz = getPostCenterZ(p);
    const cx = getPathCenterX(cz);
    const gy = getBaseMacroHeightAt(cz);
    const rayColor = p === 9 ? 0xffbb73 : p === 5 ? 0xdbeeff : 0xfff0b8;
    for (let s = 0; s < 2; s++) {
      const rMat = createGodRayMaterial(rayColor, currentQuality, currentQuality === 'tinggi' ? 0.055 : 0.032);
      rMat.uniforms.uTime = sharedShaderTime;
      const shaft = new THREE.Mesh(rayGeo, rMat);
      shaft.position.set(cx + (s === 0 ? -11 : 10), gy + 12.5, cz + (s === 0 ? 4 : -6));
      shaft.rotation.set(0.18, s === 0 ? 0.25 : -0.25, -0.32);
      shaft.visible = currentQuality !== 'hemat';
      group.add(shaft);
      volumetricMaterials.push(rMat);
      godRayMeshes.push(shaft);
    }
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

  // B. Sculpted Snow-Capped Mountain Spires (Pos 5 & 6)
  for (const p of [5, 6]) {
    const cz = getPostCenterZ(p);
    const cx = getPathCenterX(cz);
    const hw = getPathHalfWidth(cz);
    const gy = getBaseMacroHeightAt(cz);
    for (const side of [-1, 1]) {
      const peak = new THREE.Group();
      const b1 = new THREE.Mesh(new THREE.ConeGeometry(12.5, 22, 8), stoneMat);
      b1.position.y = 11;
      const b2 = new THREE.Mesh(new THREE.ConeGeometry(8.5, 17, 7), darkStoneMat);
      b2.position.set(2.2 * side, 16, -2);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(5.2, 7.6, 8), snowMat);
      cap.position.y = 22.8;
      peak.add(b1, b2, cap);
      peak.position.set(cx + side * (hw + 19), gy - 1.5, cz + side * 6);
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

  // E. Sculpted Nusantara Perimeter Ruins, Broken Stone Pillars & Corner Stone Lanterns (Pos 1..10)
  const brickMat = new THREE.MeshStandardMaterial({ color: 0xb55948, roughness: 0.88, metalness: 0.04 });
  registerPbr(brickMat, brickPbr, 1.0);
  const darkBrickMat = new THREE.MeshStandardMaterial({ color: 0x854032, roughness: 0.9, metalness: 0.04 });
  registerPbr(darkBrickMat, brickPbr, 1.05);
  const andesiteTrimMat = new THREE.MeshStandardMaterial({ color: 0x62625e, roughness: 0.88, metalness: 0.08 });
  registerPbr(andesiteTrimMat, rockPbr, 0.9);
  for (let p = 1; p <= POST_COUNT; p++) {
    const cz = getPostCenterZ(p);
    const hw = getPathHalfWidth(cz);
    const useTrowulan = p >= 7 && p <= 9;
    const primaryStone = p >= 9 ? darkStoneMat : useTrowulan ? brickMat : mossyStoneMat;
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
                useTrowulan ? sandstoneMat : mossyStoneMat,
                useTrowulan ? darkBrickMat : darkStoneMat,
                flameMeshes,
              )
            : buildBrazier(useTrowulan ? darkBrickMat : darkStoneMat, flameMeshes);
        lantern.position.set(lx, ly, lz);
        group.add(lantern);
      }

      // Broken carved mossy stone pillars (with hanging vines!) & Trowulan red-brick temple parapets outside edge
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
          p <= 4 ? vineCardMat : undefined,
        );
        pillar.position.set(rx, ry, rz);
        group.add(pillar);
      }
    }
  }

  // 11b) Glowing GPU Ambient Fireflies / Forest Spores / Embers / Dust Motes
  const particleCount = 140;
  const pPositions = new Float32Array(particleCount * 3);
  const pVelocities = new Float32Array(particleCount * 3);
  const pPhases = new Float32Array(particleCount);
  const pSeeds = new Float32Array(particleCount);
  const pSizes = new Float32Array(particleCount);
  const initX = getPathCenterX(getPostCenterZ(1));
  const initZ = getPostCenterZ(1);
  const initY = getGroundHeightAt(initX, initZ);
  for (let i = 0; i < particleCount; i++) {
    const i3 = i * 3;
    pPositions[i3] = initX + (rand() - 0.5) * 48;
    pPositions[i3 + 1] = initY + 0.8 + rand() * 10.5;
    pPositions[i3 + 2] = initZ + (rand() - 0.5) * 48;
    pVelocities[i3] = (rand() - 0.5) * 0.9;
    pVelocities[i3 + 1] = 0.25 + rand() * 0.55;
    pVelocities[i3 + 2] = (rand() - 0.5) * 0.72;
    pPhases[i] = rand() * Math.PI * 2;
    pSeeds[i] = rand();
    pSizes[i] = 0.75 + rand() * 0.95;
  }
  const ambientGeo = new THREE.BufferGeometry();
  ambientGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
  ambientGeo.setAttribute('aSeed', new THREE.BufferAttribute(pSeeds, 1));
  ambientGeo.setAttribute('aSize', new THREE.BufferAttribute(pSizes, 1));
  ambientGeo.setDrawRange(0, currentQuality === 'hemat' ? 50 : currentQuality === 'tinggi' ? 140 : 95);
  const ambientTex = createSoftParticleTexture();
  const ambientMat = createAmbientParticleMaterial(currentQuality);
  ambientMat.uniforms.uColor.value.setHex(initialZone.ambientParticleColor);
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

  // 12) Lightweight fallback cloud wisps (hidden automatically when volumetric sky shader clouds are enabled!)
  const cloudMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.45,
  });
  for (let i = 0; i < 12; i++) {
    const cg = new THREE.Group();
    const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(7 + (i % 3) * 2.5, 1), cloudMat);
    puff.scale.set(2.2, 0.32, 1.35);
    cg.add(puff);
    const z = FIELD_SOUTH_Z + 40 - rand() * (POST_COUNT * POST_SPACING + 90);
    const cx = getPathCenterX(z);
    cg.position.set(cx + (rand() - 0.5) * 140, 42 + rand() * 14, z);
    cg.visible = currentQuality !== 'tinggi';
    group.add(cg);
    clouds.push(cg);
  }

  const syncRiverReflectors = (quality: GraphicsQuality) => {
    const want = quality === 'tinggi' && !isSoftwareGl;
    if (want && riverReflectors.length === 0) {
      for (const spec of reflectorSpecs) {
        const refl = new Reflector(new THREE.PlaneGeometry(spec.w, spec.h), {
          clipBias: 0.004,
          textureWidth: 512,
          textureHeight: 256,
          color: 0x6ea6bf,
        });
        refl.rotation.x = -Math.PI / 2;
        refl.position.set(spec.x, spec.y, spec.z);
        group.add(refl);
        riverReflectors.push(refl);
      }
    } else if (!want && riverReflectors.length > 0) {
      for (const refl of riverReflectors) {
        group.remove(refl);
        refl.dispose();
      }
      riverReflectors.length = 0;
    }
  };
  syncRiverReflectors(currentQuality);

  const applyEnvShadows = (quality: GraphicsQuality) => {
    const enabled = !isSoftwareGl && quality !== 'hemat';
    keyLight.castShadow = enabled;
    const sz = quality === 'hemat' ? 512 : quality === 'seimbang' ? 1024 : 2048;
    if (keyLight.shadow.mapSize.x !== sz) {
      keyLight.shadow.mapSize.set(sz, sz);
      keyLight.shadow.map?.dispose();
      keyLight.shadow.map = null;
    }
    const frustum = quality === 'hemat' ? 14 : quality === 'seimbang' ? 18 : 24;
    if (keyLight.shadow.camera.right !== frustum) {
      keyLight.shadow.camera.left = -frustum;
      keyLight.shadow.camera.right = frustum;
      keyLight.shadow.camera.top = frustum;
      keyLight.shadow.camera.bottom = -frustum;
      keyLight.shadow.camera.updateProjectionMatrix();
    }
    terrainRibbon.receiveShadow = enabled;
    roadRibbon.receiveShadow = enabled;
    for (const st of swayingTrees) {
      st.group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          const isCard = m.geometry === teakCardGeo;
          m.castShadow = enabled && !isCard;
          m.receiveShadow = enabled;
        }
      });
    }
    for (const bg of boulderGroups) {
      bg.group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          obj.castShadow = enabled;
          obj.receiveShadow = enabled;
        }
      });
    }
  };
  disableShadowsOnObject(group);
  applyEnvShadows(currentQuality);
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

  const triggerWaterRipple = (x: number, z: number, strength = 1.0) => {
    waterRipples[rippleCursor].set(x, z, sharedShaderTime.value, strength);
    rippleCursor = (rippleCursor + 1) % waterRipples.length;
  };

  const setQuality = (quality: GraphicsQuality) => {
    currentQuality = quality;
    const lvl = qualityToLevel(quality);
    skyMat.uniforms.uQuality.value = lvl;
    foliageWind.uWindQuality.value = lvl;
    for (const wm of waterMaterials) {
      wm.uniforms.uQuality.value = lvl;
    }
    for (const vm of volumetricMaterials) {
      vm.uniforms.uQuality.value = lvl;
    }
    for (const vm of volumetricMeshes) {
      vm.visible = quality !== 'hemat';
    }
    for (const gr of godRayMeshes) {
      gr.visible = quality !== 'hemat';
      const rMat = gr.material as THREE.ShaderMaterial;
      if (rMat.uniforms?.uOpacity) {
        rMat.uniforms.uOpacity.value = quality === 'tinggi' ? 0.055 : 0.032;
      }
    }
    syncRiverReflectors(quality);
    sporePoints.visible = quality !== 'hemat';
    const floraScale = quality === 'hemat' ? 0.3 : quality === 'tinggi' ? 1.0 : 0.6;
    for (const entry of instancedFlora) {
      entry.mesh.count = Math.floor(entry.fullCount * floraScale);
    }
    ambientMat.uniforms.uQuality.value = lvl;
    ambientMat.uniforms.uPixelRatio.value =
      quality === 'hemat'
        ? 1.0
        : Math.min(window.devicePixelRatio || 1, quality === 'seimbang' ? 1.25 : 1.5);
    ambientGeo.setDrawRange(0, quality === 'hemat' ? 50 : quality === 'tinggi' ? 140 : 95);
    const aniso = Math.min(getQualityTextureAnisotropy(quality), Math.max(1, maxAniso || 1));
    for (const binding of pbrBindings) {
      binding.set.map.anisotropy = aniso;
      binding.set.normalMap.anisotropy = aniso;
      applyPbrToMaterial(binding.mat, binding.set, quality, binding.normalScale);
    }
    // Lightweight cloud meshes shown on Hemat & Seimbang; volumetric fBM sky clouds on Tinggi only
    for (const cg of clouds) {
      cg.visible = quality !== 'tinggi';
    }
    applyEnvShadows(quality);
  };

  const setSkyMood = (storm: number, defeatGlow: number, dim: number) => {
    skyMat.uniforms.uStorm.value = storm;
    skyMat.uniforms.uDefeatGlow.value = defeatGlow;
    skyMat.uniforms.uDim.value = dim;
  };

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
    waterMaterials,
    volumetricMaterials,
    foliageWind,
    sharedShaderTime,
    triggerWaterRipple,
    setQuality,
    setSkyMood,
    externalHandles,
    dispose: () => {
      envDisposed = true;
      for (const handle of externalHandles) {
        handle.dispose();
      }
      externalHandles.length = 0;
      for (const refl of riverReflectors) {
        refl.dispose();
      }
      riverReflectors.length = 0;
      scene.remove(group);
      for (const ps of clonedPbrSets) {
        ps.map.dispose();
        ps.normalMap.dispose();
        ps.roughnessMap.dispose();
        ps.metalnessMap?.dispose();
      }
      barrierTex.dispose();
      ambientParticles.texture.dispose();
      flowingWaters.forEach((fw) => fw.tex.dispose());
      disposeObject3D(group, { skipSharedTextures: true });
    },
  };
}
