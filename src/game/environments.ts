import * as THREE from 'three';
import type { BiomeId, WeatherKind } from '../types/game';
import { BIOMES } from '../data/characters';
import { createArenaRingTexture, createSkyDomeTexture } from './textures';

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
    fogColor: 0xb7ccb8,
    fogDensity: 0.0085,
    sunColor: 0xfff0be,
    sunIntensity: 2.5,
    hemiSky: 0xd4ebff,
    hemiGround: 0x4b5c34,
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
    skyTop: 0x4c6f59,
    skyHorizon: 0xe6c98e,
    fogColor: 0xa6a882,
    fogDensity: 0.0105,
    sunColor: 0xffd78a,
    sunIntensity: 2.2,
    hemiSky: 0xd4e2bd,
    hemiGround: 0x4a3d27,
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
    skyTop: 0x3f6e8f,
    skyHorizon: 0xcfe2df,
    fogColor: 0x9ab0ad,
    fogDensity: 0.0105,
    sunColor: 0xffeec4,
    sunIntensity: 2.1,
    hemiSky: 0xbcd8e6,
    hemiGround: 0x4f5a38,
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
    skyTop: 0x263240,
    skyHorizon: 0x5d7080,
    fogColor: 0x4f606e,
    fogDensity: 0.0145,
    sunColor: 0xb8cde0,
    sunIntensity: 1.25,
    hemiSky: 0x7e96ab,
    hemiGround: 0x2e332e,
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
    skyTop: 0x394b5e,
    skyHorizon: 0xaab8c4,
    fogColor: 0x8694a0,
    fogDensity: 0.0125,
    sunColor: 0xe6f0fa,
    sunIntensity: 1.9,
    hemiSky: 0xb8ccd9,
    hemiGround: 0x424447,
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
    skyTop: 0x1c2530,
    skyHorizon: 0x495663,
    fogColor: 0x3e4954,
    fogDensity: 0.0155,
    sunColor: 0x9fb8d1,
    sunIntensity: 1.15,
    hemiSky: 0x6b8299,
    hemiGround: 0x272a2e,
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
    skyTop: 0x8c5a2b,
    skyHorizon: 0xe8b976,
    fogColor: 0xc29258,
    fogDensity: 0.0165,
    sunColor: 0xffd185,
    sunIntensity: 2.35,
    hemiSky: 0xf0c98d,
    hemiGround: 0x7a512a,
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
    skyTop: 0x3e6fa8,
    skyHorizon: 0xf2c980,
    fogColor: 0xcfae78,
    fogDensity: 0.0095,
    sunColor: 0xffe49c,
    sunIntensity: 2.7,
    hemiSky: 0xffe0a8,
    hemiGround: 0x825930,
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
    skyTop: 0x382026,
    skyHorizon: 0xd47d4c,
    fogColor: 0x75453c,
    fogDensity: 0.0115,
    sunColor: 0xffbd75,
    sunIntensity: 2.15,
    hemiSky: 0xd99e7e,
    hemiGround: 0x362620,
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
    skyTop: 0x16111c,
    skyHorizon: 0x5c2b2c,
    fogColor: 0x382226,
    fogDensity: 0.0138,
    sunColor: 0xff9e6b,
    sunIntensity: 1.55,
    hemiSky: 0x7a5c63,
    hemiGround: 0x211819,
    windStrength: 2.1,
    windDirX: -0.82,
    windDirZ: 0.55,
  },
];

export function getZoneInfoForPost(postNumber: number): ZoneInfo {
  const idx = THREE.MathUtils.clamp(Math.round(postNumber) - 1, 0, ZONE_SCHEDULE.length - 1);
  return ZONE_SCHEDULE[idx];
}

export function getPostNumberAtZ(z: number): number {
  const raw = Math.floor((FIELD_SOUTH_Z - z) / POST_SPACING) + 1;
  return THREE.MathUtils.clamp(raw, 1, POST_COUNT);
}

/** Smooth winding S-curve spine center X for any world Z coordinate. */
export function getPathCenterX(z: number): number {
  const s = FIELD_SOUTH_Z - z; // 0 at south start .. 380 at north castle
  if (s <= 0) return 0;
  // Blend smoothly from 0 at spawn into sweeping multi-frequency curves
  const env = Math.min(1, s / 42);
  const smooth = env * env * (3 - 2 * env);
  return (
    smooth *
    (Math.sin(s * 0.021) * 32 +
      Math.sin(s * 0.043 + 0.7) * 14 +
      Math.cos(s * 0.013 - 0.5) * 10 -
      10 * Math.cos(-0.5))
  );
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
  // Narrow slightly in scenic curves/gates, widen dramatically inside post battle plazas
  const plazaBump = Math.sin(postIdx * Math.PI) * 5.2;
  const castleBonus = s > POST_COUNT * POST_SPACING - POST_SPACING * 1.15 ? 5.5 : 0;
  return 23.5 + plazaBump + castleBonus;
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

/** Smooth continuous ground elevation along the winding world path. */
export function getGroundHeightAt(_x: number, z: number): number {
  const s = THREE.MathUtils.clamp(FIELD_SOUTH_Z - z, 0, POST_COUNT * POST_SPACING);
  // Valley (Pos 1-2: 0m) -> Village (Pos 3-4: 1.0m) -> Mountains (Pos 5-6: 2.8m)
  // -> Desert (Pos 7-8: 1.4m) -> Royal Castle Plateau (Pos 9-10: 3.4m)
  const v1 = smoothstep(68, 92, s) * 1.0;
  const v2 = smoothstep(144, 174, s) * 1.8;
  const v3 = smoothstep(218, 248, s) * -1.4;
  const v4 = smoothstep(292, 326, s) * 2.0;
  return v1 + v2 + v3 + v4;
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

/** Builds a Minecraft-style composite tree group pivoted at bottom-center so it sways realistically. */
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
    // Oak / Teak / Autumn Minecraft canopy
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

/** Builds a charming Minecraft-style Nusantara village house. */
function buildVillageHouse(
  wallMat: THREE.Material,
  woodMat: THREE.Material,
  roofMat: THREE.Material,
  glowMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.0, 6.0), new THREE.MeshStandardMaterial({ color: 0x615a52, roughness: 0.92 }));
  base.position.y = 0.5;
  base.receiveShadow = true;
  g.add(base);

  const body = new THREE.Mesh(new THREE.BoxGeometry(6.4, 3.8, 5.2), wallMat);
  body.position.y = 2.9;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Corner wooden timber pillars
  for (const px of [-3.25, 3.25]) {
    for (const pz of [-2.65, 2.65]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.6, 4.1, 0.6), woodMat);
      post.position.set(px, 2.95, pz);
      g.add(post);
    }
  }

  // Stepped Minecraft pitched terracotta roof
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

  // Door & glowing lantern windows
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

  // Glowing slits
  for (const fy of [height * 0.45, height * 0.78]) {
    const slit = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.8, 6.2), glowMat);
    slit.position.y = 2.0 + fy;
    g.add(slit);
  }

  // Battlement parapet deck
  const deckY = 2.0 + height;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(7.4, 1.4, 7.4), darkStoneMat);
  deck.position.y = deckY + 0.7;
  g.add(deck);

  // Crenellations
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

  // Stepped spire roof
  const r1 = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.5, 5.2), roofMat);
  r1.position.y = deckY + 2.1;
  const r2 = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.6, 3.4), roofMat);
  r2.position.y = deckY + 3.5;
  const r3 = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.6, 1.6), goldMat);
  r3.position.y = deckY + 4.9;
  g.add(r1, r2, r3);

  // Flagpole + waving banner
  const pole = new THREE.Mesh(new THREE.BoxGeometry(0.24, 5.0, 0.24), goldMat);
  pole.position.y = deckY + 7.2;
  g.add(pole);

  const bannerGeo = new THREE.BoxGeometry(3.2, 1.45, 0.14);
  bannerGeo.translate(1.6, 0, 0); // pivot at pole edge!
  const banner = new THREE.Mesh(bannerGeo, bannerMat);
  banner.position.set(0.12, deckY + 8.6, 0);
  g.add(banner);
  wavingBanners.push({ mesh: banner, phase: seedPhase, baseRotY: 0 });
  return g;
}

function buildBrazier(stoneMat: THREE.Material, flameMeshes: THREE.Mesh[]): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.4, 1.1), stoneMat);
  base.position.y = 0.7;
  base.castShadow = true;
  const bowl = new THREE.Mesh(
    new THREE.BoxGeometry(1.35, 0.42, 1.35),
    new THREE.MeshStandardMaterial({ color: 0x3b2c20, metalness: 0.7, roughness: 0.42 }),
  );
  bowl.position.y = 1.55;
  const flame = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.92, 0.68),
    new THREE.MeshBasicMaterial({ color: 0xff8c2b }),
  );
  flame.position.y = 2.15;
  flame.rotation.y = Math.PI / 4;
  flameMeshes.push(flame);
  g.add(base, bowl, flame);
  return g;
}

function buildCandiCastleKeep(
  stoneMat: THREE.Material,
  darkStoneMat: THREE.Material,
  goldMat: THREE.Material,
  glowMat: THREE.Material,
): THREE.Group {
  const gate = new THREE.Group();
  const buildHalf = (dir: -1 | 1) => {
    const half = new THREE.Group();
    const tiers = [
      { w: 4.8, h: 2.6, d: 3.6, y: 1.3, x: 0 },
      { w: 3.9, h: 2.4, d: 3.2, y: 3.8, x: 0.35 * dir },
      { w: 3.0, h: 2.1, d: 2.6, y: 6.0, x: 0.68 * dir },
      { w: 2.2, h: 1.9, d: 2.2, y: 8.0, x: 0.95 * dir },
      { w: 1.4, h: 1.7, d: 1.7, y: 9.8, x: 1.18 * dir },
    ];
    tiers.forEach((t, idx) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(t.w, t.h, t.d), idx % 2 === 0 ? stoneMat : darkStoneMat);
      m.position.set(t.x, t.y, 0);
      m.castShadow = true;
      m.receiveShadow = true;
      half.add(m);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(t.w + 0.25, 0.25, t.d + 0.25), goldMat);
      trim.position.set(t.x, t.y + t.h / 2 - 0.12, 0);
      half.add(trim);
    });
    const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.4, 0.9), glowMat);
    beacon.position.set(1.18 * dir, 11.2, 0);
    half.add(beacon);
    half.position.x = dir * 6.8;
    return half;
  };
  gate.add(buildHalf(-1), buildHalf(1));
  return gate;
}

/** Builds a curved Minecraft-style vertex-colored ribbon mesh spanning the entire winding world. */
function buildCurvedRibbon(
  zStart: number,
  zEnd: number,
  segmentsZ: number,
  halfWidthFn: (z: number) => number,
  yOffset: number,
  colorFn: (z: number, u: number) => THREE.Color,
  mat: THREE.MeshStandardMaterial,
): THREE.Mesh {
  const cols = 8; // 8 cross-sectional segments for smooth curves & soft shading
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
    const y = getGroundHeightAt(cx, z) + yOffset;

    for (let ix = 0; ix <= cols; ix++) {
      const u = ix / cols;
      const x = cx + (u - 0.5) * 2 * hw;
      positions.push(x, y, z);
      uvs.push(u * (hw * 0.25), (zStart - z) * 0.08);
      const col = colorFn(z, u);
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
  mesh.receiveShadow = true;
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

  scene.background = new THREE.Color(initialZone.fogColor);
  scene.fog = new THREE.FogExp2(initialZone.fogColor, initialZone.fogDensity);

  // Sky dome that follows the player and blends smoothly between weather palettes
  const skyTex = createSkyDomeTexture(initialZone.skyTop, initialZone.skyHorizon);
  const skyMat = new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(200, 20, 14), skyMat);
  skyDome.position.set(0, 0, -40);
  group.add(skyDome);

  // Lighting rig
  const hemiLight = new THREE.HemisphereLight(initialZone.hemiSky, initialZone.hemiGround, 1.05);
  group.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(initialZone.sunColor, initialZone.sunIntensity);
  keyLight.position.set(32, 46, 22);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.width = 1024;
  keyLight.shadow.mapSize.height = 1024;
  keyLight.shadow.camera.left = -48;
  keyLight.shadow.camera.right = 48;
  keyLight.shadow.camera.top = 48;
  keyLight.shadow.camera.bottom = -48;
  keyLight.shadow.camera.near = 5;
  keyLight.shadow.camera.far = 140;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.03;
  group.add(keyLight);
  group.add(keyLight.target);

  const rimLight = new THREE.DirectionalLight(0xffb870, 0.6);
  rimLight.position.set(-24, 18, -36);
  group.add(rimLight);

  // Crisp Minecraft-style pixelated procedural block textures
  const grassTex = createVoxelBlockTexture('#4d7a38', '#609446', '#3e662d', 'grass');
  grassTex.anisotropy = Math.min(8, maxAniso || 1);
  const cobbleTex = createVoxelBlockTexture('#6e6861', '#827b73', '#524d47', 'cobble');
  cobbleTex.anisotropy = Math.min(8, maxAniso || 1);

  const tmpCol = new THREE.Color();
  const cValley = new THREE.Color(0x5f8f42);
  const cVillage = new THREE.Color(0x6d9946);
  const cMountain = new THREE.Color(0x74777a);
  const cDesert = new THREE.Color(0xd1ab6b);
  const cCastle = new THREE.Color(0x4b464a);

  // Expansive base safety floor under outer voxel mountains so there's never any void gap
  const outerPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(520, 660),
    new THREE.MeshStandardMaterial({ color: 0x3b4d2b, roughness: 0.96 }),
  );
  outerPlane.rotation.x = -Math.PI / 2;
  outerPlane.position.set(0, -1.6, (FIELD_SOUTH_Z + FIELD_NORTH_Z) / 2);
  group.add(outerPlane);

  // 1) Main winding battleground surface ribbon (smooth biome tint transitions!)
  const terrainRibbon = buildCurvedRibbon(
    FIELD_SOUTH_Z + 12,
    FIELD_NORTH_Z - 26,
    120,
    (z) => getPathHalfWidth(z) + 18,
    0,
    (z, u) => {
      const p = getPostNumberAtZ(z);
      const edgeDark = 1.0 - Math.pow(Math.abs(u - 0.5) * 2, 3) * 0.16;
      if (p <= 2) tmpCol.copy(cValley);
      else if (p <= 4) tmpCol.copy(cValley).lerp(cVillage, smoothstep(getPostSouthZ(3) + 6, getPostSouthZ(3) - 10, z));
      else if (p <= 6) tmpCol.copy(cVillage).lerp(cMountain, smoothstep(getPostSouthZ(5) + 8, getPostSouthZ(5) - 10, z));
      else if (p <= 8) tmpCol.copy(cMountain).lerp(cDesert, smoothstep(getPostSouthZ(7) + 8, getPostSouthZ(7) - 10, z));
      else tmpCol.copy(cDesert).lerp(cCastle, smoothstep(getPostSouthZ(9) + 8, getPostSouthZ(9) - 10, z));
      return tmpCol.multiplyScalar(edgeDark);
    },
    new THREE.MeshStandardMaterial({
      map: grassTex,
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.02,
    }),
  );
  group.add(terrainRibbon);

  // 2) Winding cobblestone central road guiding player through every bend!
  const roadRibbon = buildCurvedRibbon(
    FIELD_SOUTH_Z + 10,
    FIELD_NORTH_Z - 14,
    120,
    (z) => {
      const p = getPostNumberAtZ(z);
      return p >= 9 ? 9.5 : 6.2;
    },
    0.045,
    (z) => {
      const p = getPostNumberAtZ(z);
      if (p >= 9) return tmpCol.setHex(0x6e6466);
      if (p >= 7) return tmpCol.setHex(0xc99c5b);
      if (p >= 5) return tmpCol.setHex(0x888b8f);
      return tmpCol.setHex(0x9a896c);
    },
    new THREE.MeshStandardMaterial({
      map: cobbleTex,
      vertexColors: true,
      roughness: 0.9,
      metalness: 0.04,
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
    ring.position.set(cx, cy + 0.09, cz);
    group.add(ring);
  }

  // Shared PBR voxel materials (Minecraft crisp look with varied roughness!)
  const dirtMat = new THREE.MeshStandardMaterial({ color: 0x6b4b32, roughness: 0.95 });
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
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xebeef2, roughness: 0.82 });
  const sandMat = new THREE.MeshStandardMaterial({ color: 0xd6b06b, roughness: 0.94 });
  const sandstoneMat = new THREE.MeshStandardMaterial({ color: 0xb87c4b, roughness: 0.92 });
  const villageWallMat = new THREE.MeshStandardMaterial({ color: 0xe6dac3, roughness: 0.88 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x993e28, roughness: 0.82 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4a243, metalness: 0.82, roughness: 0.28 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xffd166,
    emissive: 0xff9e2c,
    emissiveIntensity: 0.85,
    roughness: 0.3,
  });
  const bannerRedMat = new THREE.MeshStandardMaterial({ color: 0xa82028, roughness: 0.78, side: THREE.DoubleSide });
  const bannerGoldMat = new THREE.MeshStandardMaterial({ color: 0xd9a638, roughness: 0.72, side: THREE.DoubleSide });

  // Deterministic PRNG
  let seed = 4201 + _biome.name.length * 137;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const dummy = new THREE.Object3D();

  // 4) Minecraft Voxel Terraced Cliffs, Valleys, Mountains, Sand Dunes & Castle Ramparts (InstancedMesh!)
  const blockCount = 340;
  const blockGeo = new THREE.BoxGeometry(1, 1, 1);
  const voxelCliffs = new THREE.InstancedMesh(blockGeo, new THREE.MeshStandardMaterial({ roughness: 0.92 }), blockCount);
  voxelCliffs.castShadow = !isSoftwareGl;
  voxelCliffs.receiveShadow = true;
  const vCol = new THREE.Color();

  for (let i = 0; i < blockCount; i++) {
    const t = i / blockCount;
    const z = FIELD_SOUTH_Z + 12 - t * (POST_COUNT * POST_SPACING + 42);
    const side = i % 2 === 0 ? -1 : 1;
    const cx = getPathCenterX(z);
    const hw = getPathHalfWidth(z);
    const baseY = getGroundHeightAt(cx, z);
    const post = getPostNumberAtZ(z);
    const tier = i % 3; // 0 = near low ledge, 1 = mid step, 2 = tall background peak

    const outDist = hw + 6.5 + tier * 7.8 + rand() * 5.2;
    const x = cx + side * outDist;

    let bh = 3.5;
    let bw = 6.5 + rand() * 3.8;
    if (post <= 2) {
      // Lush valley terraces
      bh = 3.2 + tier * 4.4 + rand() * 2.5;
      vCol.setHex(tier === 2 ? 0x457335 : tier === 1 ? 0x56873e : 0x6b4d34);
    } else if (post <= 4) {
      // Village rolling green paddy hills
      bh = 2.4 + tier * 3.6 + rand() * 2.0;
      vCol.setHex(tier === 0 ? 0x689c41 : tier === 1 ? 0x58853a : 0x4a7335);
    } else if (post <= 6) {
      // Towering snow-capped Minecraft mountains!
      bh = 8.5 + tier * 9.8 + rand() * 6.0;
      bw = 8.0 + rand() * 4.5;
      vCol.setHex(bh > 24 ? 0xebf0f5 : tier === 1 ? 0x6b7078 : 0x54575c);
    } else if (post <= 8) {
      // Stepped sandstone desert mesas & dunes!
      bh = 4.2 + tier * 5.8 + rand() * 3.5;
      vCol.setHex(tier === 0 ? 0xdcb972 : tier === 1 ? 0xc7894c : 0x9e5e38);
    } else {
      // Dark castle stone foundation & fortress walls!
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

  // 5) Winding Checkpoint Barrier Gates aligned along the curve tangent!
  const barrierTex = createBarrierTexture();
  for (let p = 1; p < POST_COUNT; p++) {
    const z = getPostNorthZ(p);
    const cx = getPathCenterX(z);
    const hw = getPathHalfWidth(z);
    const gy = getGroundHeightAt(cx, z);
    const gateGroup = new THREE.Group();
    gateGroup.position.set(cx, gy, z);
    gateGroup.rotation.y = getPathTangentAngle(z) * 0.55;

    const pillarGlows: THREE.Mesh[] = [];
    for (const side of [-1, 1]) {
      const px = side * (hw - 0.3);
      const pillar = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 8.2, 2.6),
        p >= 8 ? darkStoneMat : p >= 6 ? sandstoneMat : stoneMat,
      );
      pillar.position.set(px, 4.1, 0);
      pillar.castShadow = true;
      pillar.receiveShadow = true;
      gateGroup.add(pillar);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.7, 3.2), goldMat);
      cap.position.set(px, 8.4, 0);
      gateGroup.add(cap);

      const crystal = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 1.1, 1.1),
        new THREE.MeshStandardMaterial({
          color: 0xff453a,
          emissive: 0xd93025,
          emissiveIntensity: 0.9,
          roughness: 0.25,
        }),
      );
      crystal.position.set(px, 9.6, 0);
      crystal.rotation.set(Math.PI / 4, Math.PI / 4, 0);
      gateGroup.add(crystal);
      pillarGlows.push(crystal);

      const br = buildBrazier(stoneMat, flameMeshes);
      br.position.set(side * 8.5, 0, 2.0);
      gateGroup.add(br);
    }

    const threshold = new THREE.Mesh(
      new THREE.PlaneGeometry(hw * 2, 0.9),
      new THREE.MeshBasicMaterial({
        color: p === 9 ? 0xff4d4d : 0xf0c96f,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
      }),
    );
    threshold.rotation.x = -Math.PI / 2;
    threshold.position.y = 0.08;
    gateGroup.add(threshold);

    const barrierMat = new THREE.MeshBasicMaterial({
      map: barrierTex,
      color: p === 9 ? 0xff6259 : 0xf0c96f,
      transparent: true,
      opacity: 0.64,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const barrierMesh = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2 - 1.2, 5.8), barrierMat);
    barrierMesh.position.y = 2.9;
    gateGroup.add(barrierMesh);

    const sealRings: THREE.Mesh[] = [];
    for (let r = -2; r <= 2; r++) {
      const sr = new THREE.Mesh(
        new THREE.RingGeometry(1.15, 1.5, 20),
        new THREE.MeshBasicMaterial({
          color: p === 9 ? 0xff5a4f : 0xf7d06b,
          transparent: true,
          opacity: 0.72,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      sr.position.set(r * (hw * 0.36), 2.9, 0.08);
      gateGroup.add(sr);
      sealRings.push(sr);
    }

    group.add(gateGroup);
    gates.push({
      postNumber: p,
      z,
      centerX: cx,
      halfW: hw,
      groundY: gy,
      barrierMesh,
      sealRings,
      pillarGlows,
      opened: false,
      openProgress: 0,
    });
  }

  // 6) Swaying Minecraft Trees lining Valley (Pos 1-2), Village (Pos 3-4), Mountain (Pos 5-6), Oasis (Pos 7-8) & Palace Gardens (Pos 9)
  for (let i = 0; i < 66; i++) {
    const t = i / 66;
    const z = FIELD_SOUTH_Z + 4 - t * (POST_COUNT * POST_SPACING - 12);
    const post = getPostNumberAtZ(z);
    if (post === 10) continue; // Keep Grand Castle courtyard open for epic climax duel
    const side = i % 2 === 0 ? -1 : 1;
    const cx = getPathCenterX(z);
    const hw = getPathHalfWidth(z);
    const x = cx + side * (hw + 2.8 + rand() * 7.5);
    const gy = getGroundHeightAt(cx, z);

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

  // 7) Scenic Zone Landmarks:
  // A. Valley Stream & Timber Bridge crossing between Pos 1 and Pos 2
  const riverZ = getPostNorthZ(1) + 4;
  const riverX = getPathCenterX(riverZ);
  const riverY = getGroundHeightAt(riverX, riverZ);
  const riverMesh = new THREE.Mesh(
    new THREE.BoxGeometry(110, 0.35, 7.5),
    new THREE.MeshStandardMaterial({ color: 0x2d8bb8, roughness: 0.18, metalness: 0.35, transparent: true, opacity: 0.82 }),
  );
  riverMesh.position.set(riverX, riverY - 0.25, riverZ);
  group.add(riverMesh);
  const bridgePlanks = createVoxelBlockTexture('#7d5634', '#946840', '#5e3f24', 'planks');
  const bridge = new THREE.Mesh(
    new THREE.BoxGeometry(16.5, 0.5, 8.6),
    new THREE.MeshStandardMaterial({ map: bridgePlanks, roughness: 0.88 }),
  );
  bridge.position.set(riverX, riverY + 0.08, riverZ);
  bridge.receiveShadow = true;
  group.add(bridge);

  // B. Nusantara Voxel Village Cottages & Watchtower (Pos 3 & 4)
  for (const p of [3, 4]) {
    const cz = getPostCenterZ(p);
    const cx = getPathCenterX(cz);
    const hw = getPathHalfWidth(cz);
    const gy = getGroundHeightAt(cx, cz);
    for (const side of [-1, 1]) {
      const h1 = buildVillageHouse(villageWallMat, woodMat, roofMat, glowMat);
      h1.position.set(cx + side * (hw + 6.5), gy, cz - 7);
      h1.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;
      group.add(h1);

      const h2 = buildVillageHouse(villageWallMat, woodMat, p === 4 ? darkStoneMat : roofMat, glowMat);
      h2.position.set(cx + side * (hw + 7.2), gy, cz + 8);
      h2.rotation.y = (side === -1 ? Math.PI / 2 : -Math.PI / 2) + (side * 0.2);
      group.add(h2);

      // Village banner poles fluttering in the wind!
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

  // C. Snow-Capped Minecraft Mountain Spires & Stone Towers (Pos 5 & 6)
  for (const p of [5, 6]) {
    const cz = getPostCenterZ(p);
    const cx = getPathCenterX(cz);
    const hw = getPathHalfWidth(cz);
    const gy = getGroundHeightAt(cx, cz);
    for (const side of [-1, 1]) {
      const peak = new THREE.Group();
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(16, 16, 16), stoneMat);
      b1.position.y = 8;
      const b2 = new THREE.Mesh(new THREE.BoxGeometry(11, 11, 11), darkStoneMat);
      b2.position.y = 20;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(7.2, 5.2, 7.2), snowMat);
      cap.position.y = 27.5;
      peak.add(b1, b2, cap);
      peak.position.set(cx + side * (hw + 19), gy - 1, cz + (side * 6));
      group.add(peak);
    }
  }

  // D. Desert Sandstone Arches & Blocky Cacti (Pos 7 & 8)
  for (const p of [7, 8]) {
    const cz = getPostCenterZ(p);
    const cx = getPathCenterX(cz);
    const hw = getPathHalfWidth(cz);
    const gy = getGroundHeightAt(cx, cz);
    const cactusMat = new THREE.MeshStandardMaterial({ color: 0x3b7d39, roughness: 0.88 });
    for (const side of [-1, 1]) {
      const arch = new THREE.Group();
      const pL = new THREE.Mesh(new THREE.BoxGeometry(2.2, 8, 2.2), sandstoneMat);
      pL.position.set(-3, 4, 0);
      const pR = new THREE.Mesh(new THREE.BoxGeometry(2.2, 8, 2.2), sandstoneMat);
      pR.position.set(3, 4, 0);
      const beam = new THREE.Mesh(new THREE.BoxGeometry(9.2, 1.9, 2.6), sandMat);
      beam.position.set(0, 8.6, 0);
      arch.add(pL, pR, beam);
      arch.position.set(cx + side * (hw + 5.8), gy, cz);
      arch.rotation.y = Math.PI / 2;
      group.add(arch);

      const cactus = new THREE.Group();
      const stem = new THREE.Mesh(new THREE.BoxGeometry(0.95, 4.4, 0.95), cactusMat);
      stem.position.y = 2.2;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.8, 0.8), cactusMat);
      arm.position.set(1.0, 2.6, 0);
      const armUp = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.5, 0.8), cactusMat);
      armUp.position.set(1.4, 3.3, 0);
      cactus.add(stem, arm, armUp);
      cactus.position.set(cx + side * (hw + 2.8), gy, cz + 11);
      group.add(cactus);
    }
  }

  // E. Grand Royal Castle Fortress & Keep (Pos 9 & Pos 10)
  for (const p of [9, 10]) {
    const cz = getPostCenterZ(p);
    const cx = getPathCenterX(cz);
    const hw = getPathHalfWidth(cz);
    const gy = getGroundHeightAt(cx, cz);
    for (const side of [-1, 1]) {
      const tower = buildCastleTower(
        stoneMat,
        darkStoneMat,
        roofMat,
        goldMat,
        glowMat,
        side === -1 ? bannerRedMat : bannerGoldMat,
        wavingBanners,
        p === 10 ? 18 : 13,
        p + side * 1.4,
      );
      tower.position.set(cx + side * (hw + 4.8), gy, cz + 4);
      group.add(tower);

      const br = buildBrazier(darkStoneMat, flameMeshes);
      br.position.set(cx + side * (hw - 2.6), gy, cz);
      group.add(br);
    }
  }

  // Monumental North Candi-Castle Keep right behind Pos 10 Boss Plaza!
  const endX = getPathCenterX(FIELD_NORTH_Z);
  const endY = getGroundHeightAt(endX, FIELD_NORTH_Z);
  const keep = buildCandiCastleKeep(stoneMat, darkStoneMat, goldMat, glowMat);
  keep.position.set(endX, endY, FIELD_NORTH_Z - 6.5);
  group.add(keep);

  // Back wall curtain of the Grand Castle behind the Keep
  const curtain = new THREE.Mesh(new THREE.BoxGeometry(82, 14, 5), darkStoneMat);
  curtain.position.set(endX, endY + 7, FIELD_NORTH_Z - 14);
  group.add(curtain);

  // 8) Blocky Minecraft Clouds drifting high across the sky!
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

  scene.add(group);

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
    dispose: () => {
      scene.remove(group);
      grassTex.dispose();
      cobbleTex.dispose();
      bridgePlanks.dispose();
      barrierTex.dispose();
      group.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
    },
  };
}
