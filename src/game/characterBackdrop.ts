import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import type { CharacterDefinition, GraphicsQuality } from '../types/game';
import { disposeObject3D } from './modelLoader';
import { createMerapiPreviewDiorama } from './merapiPreviewDiorama';
import {
  getArmorMetalPbrSet,
  getCarvedWoodPbrSet,
  getMossyTempleStonePbrSet,
  getRockPbrSet,
} from './pbrTextures';
import { getFernCardTexture, getSoftGlowHaloTexture, getTeakLeafCardTexture } from './foliageTextures';
import {
  createGodRayMaterial,
  createPedestalFresnelSheenMaterial,
  createVolumetricMistMaterial,
  patchSubsurfaceScatteringMaterial,
  qualityToLevel,
  type FoliageWindUniforms,
} from './shaders';

export interface CharacterBackdropHandle {
  group: THREE.Group;
  fogColor: number;
  fogDensity: number;
  hemiSky: number;
  hemiGround: number;
  update: (elapsed: number, dt: number, flare?: number) => void;
  setQuality?: (quality: GraphicsQuality) => void;
  dispose: () => void;
}

type BackdropTheme =
  | 'merapi'
  | 'candi_earth'
  | 'storm_lightning'
  | 'ocean_water'
  | 'forest_wind'
  | 'shadow_night'
  | 'keraton_gold';

function resolveTheme(char: CharacterDefinition): BackdropTheme {
  if (char.id === 'raden-agni' || char.element === 'api') return 'merapi';
  if (char.element === 'raksasa' || char.element === 'tanah') return 'candi_earth';
  if (char.element === 'kilat') return 'storm_lightning';
  if (char.element === 'air') return 'ocean_water';
  if (char.element === 'daun' || char.element === 'kayu' || char.element === 'udara') return 'forest_wind';
  if (char.element === 'bayangan') return 'shadow_night';
  if (char.element === 'besi') return 'keraton_gold';
  return 'candi_earth';
}

function createGradientSkyTexture(
  stops: Array<[number, string]>,
  glowRgba: string,
  glowY = 176,
  glowRadius = 175,
  cloudTint = 'rgba(20,16,24,0.2)',
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    for (let i = 0; i < stops.length; i++) {
      g.addColorStop(stops[i][0], stops[i][1]);
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 256);

    const glow = ctx.createRadialGradient(256, glowY, 10, 256, glowY, glowRadius);
    glow.addColorStop(0, glowRgba);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 512, 256);

    // Lapisan kabut/awan tipis ringan
    for (let i = 0; i < 16; i++) {
      const cx = (i * 79) % 512;
      const cy = 54 + ((i * 31) % 115);
      const rw = 52 + (i % 4) * 26;
      const rh = 11 + (i % 3) * 6;
      const cg = ctx.createRadialGradient(cx, cy, 4, cx, cy, rw);
      cg.addColorStop(0, cloudTint);
      cg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, rh / rw);
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(0, 0, rw, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSoftParticleTexture(
  inner: string,
  mid: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(16, 16, 1, 16, 16, 15);
    g.addColorStop(0, inner);
    g.addColorStop(0.45, mid);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 32, 32);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createCrackPatternTexture(
  outer: string,
  mid: string,
  core: string,
  count: number,
  sharp = false,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 512, 512);
    ctx.lineCap = 'round';
    for (let i = 0; i < count; i++) {
      const a0 = (i / count) * Math.PI * 2 + (i % 2) * 0.16;
      const innerR = 112 + (i % 3) * 26;
      const outerR = 248;
      const draw = (w: number, c: string) => {
        ctx.strokeStyle = c;
        ctx.lineWidth = w;
        ctx.beginPath();
        const segs = sharp ? 6 : 5;
        for (let s = 0; s <= segs; s++) {
          const f = s / segs;
          const r = innerR + (outerR - innerR) * f;
          const jitter = Math.sin(i * 4.3 + s * (sharp ? 3.8 : 2.5)) * (sharp ? 0.16 : 0.1) * (1 - f * 0.35);
          const px = 256 + Math.cos(a0 + jitter) * r;
          const py = 256 + Math.sin(a0 + jitter) * r;
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      };
      draw(12, outer);
      draw(5, mid);
      draw(2, core);
    }
    ctx.strokeStyle = mid;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(256, 256, 224, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = core;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(256, 256, 224, 0, Math.PI * 2);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function addSkyDome(
  group: THREE.Group,
  ownedTextures: THREE.Texture[],
  skyTex: THREE.CanvasTexture,
): void {
  ownedTextures.push(skyTex);
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(28, 20, 14),
    new THREE.MeshBasicMaterial({
      map: skyTex,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    }),
  );
  skyDome.position.set(0, 1.2, 0);
  group.add(skyDome);
}

function buildParticleSystem(
  group: THREE.Group,
  ownedTextures: THREE.Texture[],
  count: number,
  color: number,
  size: number,
  innerRgba: string,
  midRgba: string,
  spreadRadius = 2.6,
): {
  points: THREE.Points;
  mat: THREE.PointsMaterial;
  arr: Float32Array;
  attr: THREE.BufferAttribute;
  meta: Array<{ angle: number; r: number; y: number; vy: number; freq: number; amp: number; phase: number }>;
} {
  const tex = createSoftParticleTexture(innerRgba, midRgba);
  ownedTextures.push(tex);
  const arr = new Float32Array(count * 3);
  const meta: Array<{ angle: number; r: number; y: number; vy: number; freq: number; amp: number; phase: number }> = [];
  for (let i = 0; i < count; i++) {
    meta.push({
      angle: (i * 2.39996) % (Math.PI * 2),
      r: 0.95 + (((i * 41) % 100) / 100) * spreadRadius,
      y: -0.2 + (i / count) * 3.8,
      vy: 0.25 + (i % 5) * 0.12,
      freq: 1.0 + (i % 4) * 0.35,
      amp: 0.16 + (i % 3) * 0.12,
      phase: i * 1.13,
    });
  }
  const geo = new THREE.BufferGeometry();
  const attr = new THREE.BufferAttribute(arr, 3);
  geo.setAttribute('position', attr);
  const mat = new THREE.PointsMaterial({
    map: tex,
    color,
    size,
    transparent: true,
    opacity: 0.86,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const points = new THREE.Points(geo, mat);
  group.add(points);
  return { points, mat, arr, attr, meta };
}

function makeBackdropHandle(
  group: THREE.Group,
  ownedTextures: THREE.Texture[],
  fogColor: number,
  fogDensity: number,
  hemiSky: number,
  hemiGround: number,
  update: (elapsed: number, dt: number, flare?: number) => void,
): CharacterBackdropHandle {
  return {
    group,
    fogColor,
    fogDensity,
    hemiSky,
    hemiGround,
    update,
    dispose: () => {
      disposeObject3D(group, { skipSharedTextures: true });
      for (let i = 0; i < ownedTextures.length; i++) {
        ownedTextures[i].dispose();
      }
      ownedTextures.length = 0;
    },
  };
}

// ---------------------------------------------------------------------------
// 1. Tema Raksasa / Bumi / Candi (Raksa Agung · Trowulan, Ki Bima Bhumi · Parahyangan)
// ---------------------------------------------------------------------------
function buildCandiEarthBackdrop(char: CharacterDefinition): CharacterBackdropHandle {
  const isTrowulan = char.id === 'raksa-agung';
  const group = new THREE.Group();
  const ownedTextures: THREE.Texture[] = [];

  addSkyDome(
    group,
    ownedTextures,
    createGradientSkyTexture(
      [
        [0.0, '#180d07'],
        [0.32, '#3d1f0e'],
        [0.58, isTrowulan ? '#8a3d1c' : '#6e4c23'],
        [0.76, isTrowulan ? '#d47c2a' : '#c99742'],
        [0.9, '#4a2612'],
        [1.0, '#1c0f08'],
      ],
      isTrowulan ? 'rgba(255, 178, 72, 0.5)' : 'rgba(235, 195, 102, 0.44)',
      172,
      190,
      'rgba(255, 165, 80, 0.12)',
    ),
  );

  // Siluet gapura Candi Bentar bata merah Trowulan / pilar batu purba
  const brickMat = new THREE.MeshStandardMaterial({
    color: isTrowulan ? 0x5c2313 : 0x3b3026,
    roughness: 0.92,
    metalness: 0.05,
    flatShading: true,
  });
  const trimStoneMat = new THREE.MeshStandardMaterial({
    color: isTrowulan ? 0x7c3a1e : 0x544432,
    roughness: 0.88,
    metalness: 0.08,
    flatShading: true,
  });
  const bgGroup = new THREE.Group();
  bgGroup.position.set(0, -1.9, -10.8);

  // Dua menara gapura terbelah mengapit tengah belakang karakter
  for (const side of [-1, 1]) {
    const tower = new THREE.Group();
    tower.position.set(side * 2.95, 0, 0);
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.35, 2.0, 1.5), brickMat);
    base.position.y = 1.0;
    const mid = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.1, 1.3), trimStoneMat);
    mid.position.set(side * 0.12, 3.05, 0);
    const tier1 = new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.5, 1.1), brickMat);
    tier1.position.set(side * 0.24, 4.75, 0);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.35, 4), trimStoneMat);
    cap.rotation.y = Math.PI / 4;
    cap.position.set(side * 0.34, 6.1, 0);
    tower.add(base, mid, tier1, cap);
    bgGroup.add(tower);

    // Pilar candi kuno tambahan di sisi luar
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 3.2, 6), brickMat);
    pillar.position.set(side * 5.8, 1.5, 1.8);
    bgGroup.add(pillar);
    const brokenPillar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.8, 0.9), trimStoneMat);
    brokenPillar.position.set(side * 7.2, 0.8, 2.4);
    brokenPillar.rotation.z = side * 0.14;
    bgGroup.add(brokenPillar);
  }
  // Cakram Surya samar di tengah kejauhan
  const sunGlowMat = new THREE.MeshBasicMaterial({
    color: isTrowulan ? 0xf59e0b : 0xd4af37,
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const sunHalo = new THREE.Mesh(new THREE.RingGeometry(1.45, 2.1, 16), sunGlowMat);
  sunHalo.position.set(0, 3.85, -1.6);
  bgGroup.add(sunHalo);
  group.add(bgGroup);

  // Pedestal batu andesit/bata berfaset dengan retakan cahaya emas kusam
  const pedGroup = new THREE.Group();
  const slabMat = new THREE.MeshStandardMaterial({
    color: isTrowulan ? 0x2e1e18 : 0x2b241d,
    roughness: 0.88,
    metalness: 0.08,
    flatShading: true,
  });
  const brickBaseMat = new THREE.MeshStandardMaterial({
    color: isTrowulan ? 0x4f2214 : 0x3b3026,
    roughness: 0.92,
    metalness: 0.05,
    flatShading: true,
  });
  const topSlab = new THREE.Mesh(new THREE.CylinderGeometry(1.44, 1.56, 0.24, 12), slabMat);
  topSlab.position.y = -0.12;
  const lower = new THREE.Mesh(new THREE.CylinderGeometry(1.68, 1.98, 0.28, 12), brickBaseMat);
  lower.position.y = -0.34;
  pedGroup.add(topSlab, lower);

  const crackTex = createCrackPatternTexture(
    'rgba(196, 130, 32, 0.44)',
    'rgba(245, 178, 56, 0.86)',
    'rgba(255, 236, 150, 0.94)',
    14,
  );
  ownedTextures.push(crackTex);
  const crackMat = new THREE.MeshBasicMaterial({
    map: crackTex,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const crackDisc = new THREE.Mesh(new THREE.CircleGeometry(1.44, 24), crackMat);
  crackDisc.rotation.x = -Math.PI / 2;
  crackDisc.position.y = 0.012;
  pedGroup.add(crackDisc);

  const rimMat = new THREE.MeshStandardMaterial({
    color: isTrowulan ? 0xf59e0b : 0xd4af37,
    emissive: isTrowulan ? 0xd97706 : 0xb48a28,
    emissiveIntensity: 0.45,
    roughness: 0.3,
    metalness: 0.65,
  });
  const rimRing = new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.045, 6, 18), rimMat);
  rimRing.rotation.x = Math.PI / 2;
  rimRing.position.y = -0.22;
  pedGroup.add(rimRing);

  const stoneGeo = new THREE.BoxGeometry(0.36, 0.24, 0.3);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const block = new THREE.Mesh(stoneGeo, i % 2 === 0 ? brickBaseMat : slabMat);
    block.position.set(Math.cos(a) * 1.66, -0.32 + (i % 2) * 0.04, Math.sin(a) * 1.66);
    block.rotation.set(0.08 * (i % 3 - 1), -a, 0.06);
    pedGroup.add(block);
  }
  group.add(pedGroup);

  const dust = buildParticleSystem(
    group,
    ownedTextures,
    56,
    isTrowulan ? 0xffcf70 : 0xe8c97a,
    0.14,
    'rgba(255, 244, 190, 0.95)',
    'rgba(235, 162, 52, 0.65)',
    2.2,
  );

  const backLight = new THREE.PointLight(isTrowulan ? 0xff9a2e : 0xe5b950, 1.65, 10, 1.5);
  backLight.position.set(0, 0.55, -1.85);
  group.add(backLight);

  return makeBackdropHandle(
    group,
    ownedTextures,
    isTrowulan ? 0x3b1f10 : 0x2e2114,
    0.036,
    0xffe0b0,
    0x4c2d17,
    (elapsed, dt, flare = 0) => {
      const b = Math.max(0, Math.min(1.2, flare));
      const pulse = Math.sin(elapsed * 2.2) * 0.5 + 0.5;
      sunHalo.rotation.z += dt * (0.14 + b * 0.25);
      sunGlowMat.opacity = 0.14 + pulse * 0.09 + b * 0.12;
      crackMat.opacity = 0.5 + pulse * 0.2 + b * 0.16;
      rimMat.emissiveIntensity = 0.42 + pulse * 0.22 + b * 0.55;
      backLight.intensity = 1.5 + pulse * 0.35 + b * 0.95;
      pedGroup.position.y = Math.sin(elapsed * 22) * b * 0.012;

      for (let i = 0; i < dust.meta.length; i++) {
        const m = dust.meta[i];
        m.y += dt * m.vy * (0.75 + b * 0.5);
        if (m.y > 3.6) m.y = -0.25;
        m.angle += dt * (0.14 + b * 0.18);
        dust.arr[i * 3] = Math.cos(m.angle) * m.r + Math.sin(elapsed * m.freq + m.phase) * m.amp;
        dust.arr[i * 3 + 1] = m.y;
        dust.arr[i * 3 + 2] = Math.sin(m.angle) * m.r + Math.cos(elapsed * m.freq * 0.8 + m.phase) * m.amp;
      }
      dust.attr.needsUpdate = true;
    },
  );
}

// ---------------------------------------------------------------------------
// 2. Tema Petir / Badai / Langit (Kilat Jaya · Sunda Kelapa)
// ---------------------------------------------------------------------------
function buildStormLightningBackdrop(): CharacterBackdropHandle {
  const group = new THREE.Group();
  const ownedTextures: THREE.Texture[] = [];

  addSkyDome(
    group,
    ownedTextures,
    createGradientSkyTexture(
      [
        [0.0, '#070916'],
        [0.32, '#111638'],
        [0.6, '#231f54'],
        [0.78, '#38467a'],
        [0.92, '#141932'],
        [1.0, '#080b18'],
      ],
      'rgba(96, 165, 250, 0.38)',
      166,
      195,
      'rgba(18, 22, 48, 0.35)',
    ),
  );

  // Siluet pegunungan gelap & awan badai berlapis
  const peakMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.9,
    metalness: 0.1,
    flatShading: true,
  });
  const bgGroup = new THREE.Group();
  bgGroup.position.set(0, -2.5, -12.4);
  const mountainSpecs: Array<[number, number, number, number]> = [
    [-6.2, 4.8, 4.6, -0.5],
    [-2.4, 3.6, 3.8, -1.2],
    [1.8, 5.2, 4.9, -0.8],
    [6.1, 4.1, 4.3, -0.4],
  ];
  for (let i = 0; i < mountainSpecs.length; i++) {
    const [x, r, h, z] = mountainSpecs[i];
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), peakMat);
    m.position.set(x, h * 0.5, z);
    bgGroup.add(m);
  }
  const cloudMat = new THREE.MeshBasicMaterial({
    color: 0x1e293b,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
  });
  const clouds: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const c = new THREE.Mesh(new THREE.DodecahedronGeometry(1.9 + (i % 2) * 0.6, 0), cloudMat);
    c.scale.set(1.85, 0.52, 0.7);
    c.position.set(-7.5 + i * 3.1, 6.2 + (i % 2) * 0.8, 0.4 + (i % 3) * 0.6);
    bgGroup.add(c);
    clouds.push(c);
  }
  group.add(bgGroup);

  // Pedestal obsidian gelap berfaset dengan alur garis petir biru elektrik
  const pedGroup = new THREE.Group();
  const obsidianMat = new THREE.MeshStandardMaterial({
    color: 0x141824,
    roughness: 0.42,
    metalness: 0.62,
    flatShading: true,
  });
  const slateMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.58,
    metalness: 0.42,
    flatShading: true,
  });
  const topSlab = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.56, 0.24, 12), obsidianMat);
  topSlab.position.y = -0.12;
  const lower = new THREE.Mesh(new THREE.CylinderGeometry(1.66, 1.96, 0.28, 12), slateMat);
  lower.position.y = -0.34;
  pedGroup.add(topSlab, lower);

  const crackTex = createCrackPatternTexture(
    'rgba(37, 99, 235, 0.52)',
    'rgba(56, 189, 248, 0.92)',
    'rgba(224, 242, 254, 1.0)',
    14,
    true,
  );
  ownedTextures.push(crackTex);
  const crackMat = new THREE.MeshBasicMaterial({
    map: crackTex,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const crackDisc = new THREE.Mesh(new THREE.CircleGeometry(1.43, 24), crackMat);
  crackDisc.rotation.x = -Math.PI / 2;
  crackDisc.position.y = 0.012;
  pedGroup.add(crackDisc);

  const arcRingMat = new THREE.MeshBasicMaterial({
    color: 0x60a5fa,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
  });
  const arcRing = new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.036, 6, 20), arcRingMat);
  arcRing.rotation.x = Math.PI / 2;
  arcRing.position.y = -0.22;
  pedGroup.add(arcRing);
  group.add(pedGroup);

  const sparks = buildParticleSystem(
    group,
    ownedTextures,
    60,
    0x7dd3fc,
    0.15,
    'rgba(240, 249, 255, 1.0)',
    'rgba(56, 189, 248, 0.85)',
    2.1,
  );

  const backLight = new THREE.PointLight(0x38bdf8, 1.7, 11, 1.4);
  backLight.position.set(0, 0.75, -1.8);
  const skyFlashLight = new THREE.PointLight(0x93c5fd, 0, 26, 1.2);
  skyFlashLight.position.set(1.2, 4.2, -7.2);
  group.add(backLight, skyFlashLight);

  let nextFlashAt = 1.6;
  let flashStrength = 0;

  return makeBackdropHandle(
    group,
    ownedTextures,
    0x121a38,
    0.04,
    0xb8d4ff,
    0x1c2848,
    (elapsed, dt, flare = 0) => {
      const b = Math.max(0, Math.min(1.2, flare));
      for (let i = 0; i < clouds.length; i++) {
        clouds[i].position.x += Math.sin(elapsed * 0.28 + i) * dt * 0.24;
      }

      if (elapsed >= nextFlashAt) {
        flashStrength = 1.0;
        nextFlashAt = elapsed + 2.1 + Math.abs(Math.sin(elapsed * 7.3)) * 2.4;
      }
      flashStrength = Math.max(0, flashStrength - dt * 5.2);
      skyFlashLight.intensity = flashStrength * 4.5 + b * 1.2;
      backLight.intensity = 1.6 + Math.sin(elapsed * 9.0) * 0.25 + b * 1.05 + flashStrength * 1.2;
      crackMat.opacity = 0.56 + Math.abs(Math.sin(elapsed * 8.5)) * 0.18 + b * 0.12;
      arcRingMat.opacity = 0.48 + flashStrength * 0.25 + b * 0.15;

      for (let i = 0; i < sparks.meta.length; i++) {
        const m = sparks.meta[i];
        m.y += dt * m.vy * (2.1 + b * 1.4);
        if (m.y > 3.5) m.y = -0.2;
        m.angle += dt * (1.2 + b * 1.5);
        const jit = Math.sin(elapsed * 18 + m.phase) * 0.08;
        sparks.arr[i * 3] = Math.cos(m.angle) * m.r + jit;
        sparks.arr[i * 3 + 1] = m.y;
        sparks.arr[i * 3 + 2] = Math.sin(m.angle) * m.r - jit;
      }
      sparks.attr.needsUpdate = true;
    },
  );
}

// ---------------------------------------------------------------------------
// 3. Tema Air / Samudra / Pantai (Sari Tirta · Pesisir Pantura)
// ---------------------------------------------------------------------------
function buildOceanWaterBackdrop(): CharacterBackdropHandle {
  const group = new THREE.Group();
  const ownedTextures: THREE.Texture[] = [];

  addSkyDome(
    group,
    ownedTextures,
    createGradientSkyTexture(
      [
        [0.0, '#072230'],
        [0.34, '#0c4354'],
        [0.62, '#1d7e8f'],
        [0.78, '#7dd3fc'],
        [0.9, '#125469'],
        [1.0, '#07202b'],
      ],
      'rgba(186, 230, 253, 0.55)',
      174,
      185,
      'rgba(224, 242, 254, 0.16)',
    ),
  );

  // Permukaan air laut berfaset bergelombang halus + siluet karang laut
  const waterGeo = new THREE.PlaneGeometry(34, 18, 16, 10);
  waterGeo.rotateX(-Math.PI / 2);
  const posAttr = waterGeo.attributes.position as THREE.BufferAttribute;
  const baseY = new Float32Array(posAttr.count);
  for (let i = 0; i < posAttr.count; i++) {
    baseY[i] = posAttr.getY(i);
  }
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x0e5e78,
    roughness: 0.24,
    metalness: 0.35,
    flatShading: true,
    transparent: true,
    opacity: 0.88,
  });
  const ocean = new THREE.Mesh(waterGeo, waterMat);
  ocean.position.set(0, -1.35, -7.8);
  group.add(ocean);

  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x162936,
    roughness: 0.86,
    metalness: 0.08,
    flatShading: true,
  });
  const stackPositions: Array<[number, number, number, number]> = [
    [-6.0, 2.2, -10.8, 1.5],
    [-4.3, 1.4, -9.8, 1.1],
    [5.8, 2.5, -11.0, 1.7],
    [4.2, 1.25, -9.6, 0.95],
  ];
  for (let i = 0; i < stackPositions.length; i++) {
    const [x, h, z, r] = stackPositions[i];
    const stack = new THREE.Mesh(new THREE.ConeGeometry(r, h * 2, 7), rockMat);
    stack.position.set(x, -1.4 + h * 0.72, z);
    stack.rotation.y = i * 0.9;
    group.add(stack);
  }

  // Pedestal batu karang gelap dengan cincin riak air semi-transparan mengembang
  const pedGroup = new THREE.Group();
  const coralMat = new THREE.MeshStandardMaterial({
    color: 0x15252e,
    roughness: 0.84,
    metalness: 0.14,
    flatShading: true,
  });
  const topSlab = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.56, 0.24, 12), coralMat);
  topSlab.position.y = -0.12;
  const lower = new THREE.Mesh(new THREE.CylinderGeometry(1.66, 1.98, 0.28, 12), rockMat);
  lower.position.y = -0.34;
  pedGroup.add(topSlab, lower);

  const ripples: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; phase: number }> = [];
  for (let i = 0; i < 3; i++) {
    const rMat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const rm = new THREE.Mesh(new THREE.RingGeometry(1.22, 1.38, 28), rMat);
    rm.rotation.x = -Math.PI / 2;
    rm.position.y = 0.015;
    pedGroup.add(rm);
    ripples.push({ mesh: rm, mat: rMat, phase: i / 3 });
  }
  group.add(pedGroup);

  const mist = buildParticleSystem(
    group,
    ownedTextures,
    58,
    0xbae6fd,
    0.16,
    'rgba(240, 249, 255, 0.95)',
    'rgba(56, 189, 248, 0.55)',
    2.1,
  );

  const backLight = new THREE.PointLight(0x38bdf8, 1.65, 10, 1.5);
  backLight.position.set(0, 0.5, -1.8);
  group.add(backLight);

  return makeBackdropHandle(
    group,
    ownedTextures,
    0x0e4459,
    0.036,
    0xcffafe,
    0x123e54,
    (elapsed, dt, flare = 0) => {
      const b = Math.max(0, Math.min(1.2, flare));
      for (let i = 0; i < posAttr.count; i++) {
        const vx = posAttr.getX(i);
        const vz = posAttr.getZ(i);
        posAttr.setY(i, baseY[i] + Math.sin(elapsed * 1.45 + vx * 0.45 + vz * 0.5) * 0.18);
      }
      posAttr.needsUpdate = true;

      for (let i = 0; i < ripples.length; i++) {
        const rp = ripples[i];
        const cyc = (elapsed * (0.42 + b * 0.25) + rp.phase) % 1;
        const sc = 0.92 + cyc * 0.86;
        rp.mesh.scale.setScalar(sc);
        rp.mat.opacity = Math.sin(cyc * Math.PI) * (0.62 + b * 0.26);
      }
      backLight.intensity = 1.55 + Math.sin(elapsed * 2.8) * 0.25 + b * 0.9;

      for (let i = 0; i < mist.meta.length; i++) {
        const m = mist.meta[i];
        m.y += dt * m.vy * (0.95 + b * 0.65);
        if (m.y > 3.6) m.y = -0.25;
        m.angle += dt * (0.38 + b * 0.35);
        mist.arr[i * 3] = Math.cos(m.angle) * m.r + Math.sin(elapsed * m.freq + m.phase) * m.amp;
        mist.arr[i * 3 + 1] = m.y;
        mist.arr[i * 3 + 2] = Math.sin(m.angle) * m.r;
      }
      mist.attr.needsUpdate = true;
    },
  );
}

// ---------------------------------------------------------------------------
// 4. Tema Alam / Hutan / Angin (Arya Bayu, Dewi Daun, Wira Rimba)
// ---------------------------------------------------------------------------
function buildForestWindBackdrop(char: CharacterDefinition): CharacterBackdropHandle {
  const isWind = char.element === 'udara';
  const isWood = char.element === 'kayu';
  const group = new THREE.Group();
  const ownedTextures: THREE.Texture[] = [];

  addSkyDome(
    group,
    ownedTextures,
    createGradientSkyTexture(
      isWind
        ? [
            [0.0, '#091f1d'],
            [0.35, '#13423a'],
            [0.65, '#2b7a69'],
            [0.82, '#86efac'],
            [1.0, '#0c241f'],
          ]
        : isWood
          ? [
              [0.0, '#0c170b'],
              [0.35, '#1c3318'],
              [0.65, '#3b5c25'],
              [0.82, '#8cb359'],
              [1.0, '#101d0e'],
            ]
          : [
              [0.0, '#071c12'],
              [0.35, '#133d24'],
              [0.65, '#25693d'],
              [0.82, '#84cc16'],
              [1.0, '#0a1f14'],
            ],
      isWind ? 'rgba(167, 243, 208, 0.45)' : 'rgba(190, 242, 100, 0.36)',
      174,
      190,
      'rgba(209, 250, 229, 0.14)',
    ),
  );

  // Siluet rumpun bambu / pepohonan hutan Nusantara yang bergoyang tertiup angin
  const trunkMat = new THREE.MeshStandardMaterial({
    color: isWood ? 0x2c1e12 : 0x1e3824,
    roughness: 0.9,
    metalness: 0.04,
    flatShading: true,
  });
  const leafMat = new THREE.MeshStandardMaterial({
    color: isWind ? 0x1c5742 : isWood ? 0x2f4d1e : 0x1e5c2c,
    roughness: 0.85,
    metalness: 0.04,
    flatShading: true,
  });
  const trees: Array<{ g: THREE.Group; phase: number; amp: number }> = [];
  for (let i = 0; i < 10; i++) {
    const tg = new THREE.Group();
    const side = i < 5 ? -1 : 1;
    const idx = i % 5;
    const x = side * (2.6 + idx * 1.35);
    const z = -7.8 - (idx % 3) * 1.6;
    const h = 4.6 + (idx % 3) * 1.35;
    tg.position.set(x, -1.8, z);

    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(isWood ? 0.18 : 0.11, isWood ? 0.28 : 0.15, h, 6),
      trunkMat,
    );
    trunk.position.y = h * 0.5;
    tg.add(trunk);

    const canopy1 = new THREE.Mesh(
      new THREE.ConeGeometry(isWood ? 1.5 : 1.05, isWood ? 2.4 : 2.1, 7),
      leafMat,
    );
    canopy1.position.y = h - 0.5;
    tg.add(canopy1);
    const canopy2 = new THREE.Mesh(
      new THREE.ConeGeometry(isWood ? 1.15 : 0.8, 1.7, 7),
      leafMat,
    );
    canopy2.position.y = h + 0.65;
    tg.add(canopy2);

    group.add(tg);
    trees.push({ g: tg, phase: i * 0.85, amp: isWind ? 0.075 : 0.042 });
  }

  // Pedestal batu berlumut dengan aksen akar/daun di tepi bawah
  const pedGroup = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x262b24,
    roughness: 0.9,
    metalness: 0.05,
    flatShading: true,
  });
  const mossMat = new THREE.MeshStandardMaterial({
    color: isWind ? 0x2c6e58 : 0x3b6e28,
    roughness: 0.88,
    metalness: 0.04,
    flatShading: true,
  });
  const rootMat = new THREE.MeshStandardMaterial({
    color: 0x452d19,
    roughness: 0.88,
    metalness: 0.04,
    flatShading: true,
  });
  const topSlab = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.56, 0.24, 12), stoneMat);
  topSlab.position.y = -0.12;
  const lower = new THREE.Mesh(new THREE.CylinderGeometry(1.66, 1.96, 0.28, 12), mossMat);
  lower.position.y = -0.34;
  pedGroup.add(topSlab, lower);

  const rimGlowMat = new THREE.MeshBasicMaterial({
    color: isWind ? 0x6ee7b7 : isWood ? 0xa3e635 : 0x4ade80,
    transparent: true,
    opacity: 0.62,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const rimGlow = new THREE.Mesh(new THREE.RingGeometry(1.24, 1.38, 28), rimGlowMat);
  rimGlow.rotation.x = -Math.PI / 2;
  rimGlow.position.y = 0.014;
  pedGroup.add(rimGlow);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const root = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, 0.72, 5), rootMat);
    root.position.set(Math.cos(a) * 1.54, -0.26, Math.sin(a) * 1.54);
    root.rotation.set(Math.sin(a) * 0.55, -a, -Math.cos(a) * 0.55);
    pedGroup.add(root);
    const frond = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), mossMat);
    frond.scale.set(0.8, 0.35, 1.6);
    frond.position.set(Math.cos(a + 0.5) * 1.52, -0.16, Math.sin(a + 0.5) * 1.52);
    frond.rotation.y = -(a + 0.5);
    pedGroup.add(frond);
  }
  group.add(pedGroup);

  const leaves = buildParticleSystem(
    group,
    ownedTextures,
    58,
    isWind ? 0x6ee7b7 : 0xd9f99d,
    0.15,
    'rgba(247, 254, 231, 0.95)',
    isWind ? 'rgba(52, 211, 153, 0.68)' : 'rgba(132, 204, 22, 0.65)',
    2.4,
  );

  const backLight = new THREE.PointLight(isWind ? 0x34d399 : 0x84cc16, 1.6, 10, 1.5);
  backLight.position.set(0, 0.6, -1.8);
  group.add(backLight);

  return makeBackdropHandle(
    group,
    ownedTextures,
    isWind ? 0x163d34 : 0x142b16,
    0.038,
    0xd1fae5,
    0x1c3820,
    (elapsed, dt, flare = 0) => {
      const b = Math.max(0, Math.min(1.2, flare));
      for (let i = 0; i < trees.length; i++) {
        const t = trees[i];
        t.g.rotation.z = Math.sin(elapsed * (isWind ? 1.55 : 0.95) + t.phase) * (t.amp + b * 0.03);
      }
      rimGlowMat.opacity = 0.36 + Math.sin(elapsed * 2.5) * 0.1 + b * 0.18;
      backLight.intensity = 1.45 + Math.sin(elapsed * 2.9) * 0.22 + b * 0.9;

      for (let i = 0; i < leaves.meta.length; i++) {
        const m = leaves.meta[i];
        m.y += dt * m.vy * 0.55;
        if (m.y > 3.5) m.y = -0.2;
        // Tertiup angin menyamping
        m.angle += dt * ((isWind ? 0.92 : 0.48) + b * 0.45);
        leaves.arr[i * 3] = Math.cos(m.angle) * m.r + Math.sin(elapsed * m.freq + m.phase) * m.amp * 1.6;
        leaves.arr[i * 3 + 1] = m.y + Math.sin(elapsed * 1.7 + m.phase) * 0.12;
        leaves.arr[i * 3 + 2] = Math.sin(m.angle) * m.r;
      }
      leaves.attr.needsUpdate = true;
    },
  );
}

// ---------------------------------------------------------------------------
// 5. Tema Bayangan / Malam / Penyusupan (Karsa Bayangan · Banten)
// ---------------------------------------------------------------------------
function buildShadowNightBackdrop(): CharacterBackdropHandle {
  const group = new THREE.Group();
  const ownedTextures: THREE.Texture[] = [];

  addSkyDome(
    group,
    ownedTextures,
    createGradientSkyTexture(
      [
        [0.0, '#07050d'],
        [0.35, '#190f28'],
        [0.64, '#2d1a3d'],
        [0.82, '#3d334d'],
        [1.0, '#09060f'],
      ],
      'rgba(192, 132, 252, 0.24)',
      128,
      140,
      'rgba(18, 12, 28, 0.34)',
    ),
  );

  // Bulan sabit redup di latar belakang
  const moonGroup = new THREE.Group();
  moonGroup.position.set(2.9, 3.1, -13.0);
  const moonMat = new THREE.MeshBasicMaterial({ color: 0xe9d5ff, fog: false });
  const moon = new THREE.Mesh(new THREE.CircleGeometry(0.92, 20), moonMat);
  const moonCut = new THREE.Mesh(
    new THREE.CircleGeometry(0.76, 20),
    new THREE.MeshBasicMaterial({ color: 0x160e24, fog: false }),
  );
  moonCut.position.set(0.32, 0.14, 0.02);
  moonGroup.add(moon, moonCut);
  group.add(moonGroup);

  // Siluet atap pendopo/benteng kuno
  const fortMat = new THREE.MeshStandardMaterial({
    color: 0x120c1a,
    roughness: 0.9,
    metalness: 0.08,
    flatShading: true,
  });
  const bgGroup = new THREE.Group();
  bgGroup.position.set(0, -1.8, -10.8);
  const wallL = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.4, 1.4), fortMat);
  wallL.position.set(-4.0, 1.1, 0);
  const wallR = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.4, 1.4), fortMat);
  wallR.position.set(4.0, 1.1, 0);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.8, 1.85, 4), fortMat);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1.5, 1, 0.6);
  roof.position.set(0, 3.55, -0.5);
  bgGroup.add(wallL, wallR, roof);
  group.add(bgGroup);

  // Pedestal batu hitam licin + kabut gelap berputar pelan di sekitar kaki
  const pedGroup = new THREE.Group();
  const blackSlateMat = new THREE.MeshStandardMaterial({
    color: 0x120e17,
    roughness: 0.34,
    metalness: 0.58,
    flatShading: true,
  });
  const topSlab = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.56, 0.24, 12), blackSlateMat);
  topSlab.position.y = -0.12;
  const lower = new THREE.Mesh(new THREE.CylinderGeometry(1.68, 1.98, 0.28, 12), fortMat);
  lower.position.y = -0.34;
  pedGroup.add(topSlab, lower);

  const fogRingMat = new THREE.MeshBasicMaterial({
    color: 0x7e22ce,
    transparent: true,
    opacity: 0.36,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const fogRing1 = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.92, 16), fogRingMat);
  fogRing1.rotation.x = -Math.PI / 2;
  fogRing1.position.y = 0.04;
  const fogRing2 = new THREE.Mesh(
    new THREE.RingGeometry(1.28, 2.25, 14),
    new THREE.MeshBasicMaterial({
      color: 0x1b0b29,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  fogRing2.rotation.x = -Math.PI / 2;
  fogRing2.position.y = 0.08;
  pedGroup.add(fogRing1, fogRing2);
  group.add(pedGroup);

  const ash = buildParticleSystem(
    group,
    ownedTextures,
    54,
    0xc4b5fd,
    0.13,
    'rgba(243, 232, 255, 0.85)',
    'rgba(168, 85, 247, 0.5)',
    2.2,
  );

  const backLight = new THREE.PointLight(0xa855f7, 1.6, 10, 1.5);
  backLight.position.set(0, 0.55, -1.8);
  group.add(backLight);

  return makeBackdropHandle(
    group,
    ownedTextures,
    0x140d21,
    0.044,
    0xd8b4fe,
    0x1b0d2c,
    (elapsed, dt, flare = 0) => {
      const b = Math.max(0, Math.min(1.2, flare));
      fogRing1.rotation.z -= dt * (0.45 + b * 0.65);
      fogRing2.rotation.z += dt * (0.3 + b * 0.45);
      fogRingMat.opacity = 0.22 + Math.sin(elapsed * 2.2) * 0.08 + b * 0.18;
      backLight.intensity = 1.45 + Math.sin(elapsed * 3.0) * 0.25 + b * 0.95;

      for (let i = 0; i < ash.meta.length; i++) {
        const m = ash.meta[i];
        m.y += dt * m.vy * 0.45;
        if (m.y > 3.5) m.y = -0.2;
        m.angle -= dt * (0.2 + b * 0.25);
        ash.arr[i * 3] = Math.cos(m.angle) * m.r + Math.sin(elapsed * m.freq + m.phase) * m.amp;
        ash.arr[i * 3 + 1] = m.y;
        ash.arr[i * 3 + 2] = Math.sin(m.angle) * m.r;
      }
      ash.attr.needsUpdate = true;
    },
  );
}

// ---------------------------------------------------------------------------
// 6. Tema Cahaya / Emas / Keraton / Diplomasi (Gatot Loha · Kediri)
// ---------------------------------------------------------------------------
function buildKeratonGoldBackdrop(): CharacterBackdropHandle {
  const group = new THREE.Group();
  const ownedTextures: THREE.Texture[] = [];

  addSkyDome(
    group,
    ownedTextures,
    createGradientSkyTexture(
      [
        [0.0, '#0d1833'],
        [0.36, '#1c2f5c'],
        [0.64, '#594b3e'],
        [0.8, '#d4a644'],
        [0.92, '#4a3519'],
        [1.0, '#141724'],
      ],
      'rgba(253, 224, 71, 0.48)',
      172,
      195,
      'rgba(255, 220, 120, 0.14)',
    ),
  );

  // Siluet pendopo agung + ornamen cakra emas berputar pelan di belakang karakter
  const hallMat = new THREE.MeshStandardMaterial({
    color: 0x1e2638,
    roughness: 0.72,
    metalness: 0.28,
    flatShading: true,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd4af37,
    emissive: 0x9c7216,
    emissiveIntensity: 0.52,
    metalness: 0.88,
    roughness: 0.24,
    flatShading: true,
  });
  const bgGroup = new THREE.Group();
  bgGroup.position.set(0, -1.9, -10.8);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(6.8, 2.2, 4), hallMat);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1.35, 1, 0.58);
  roof.position.set(0, 2.8, 0);
  bgGroup.add(roof);
  for (const x of [-4.2, -2.1, 2.1, 4.2]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 2.6, 8), goldMat);
    col.position.set(x, 1.0, 0.2);
    bgGroup.add(col);
  }
  group.add(bgGroup);

  // Cakra / Surya emas tipis di belakang bahu karakter
  const cakra = new THREE.Group();
  cakra.position.set(0, 1.85, -5.2);
  const cRing1 = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.045, 6, 28), goldMat);
  const cRing2 = new THREE.Mesh(new THREE.TorusGeometry(1.65, 0.025, 6, 24), goldMat);
  cakra.add(cRing1, cRing2);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.42, 4), goldMat);
    spoke.position.set(Math.cos(a) * 2.38, Math.sin(a) * 2.38, 0);
    spoke.rotation.z = a - Math.PI / 2;
    cakra.add(spoke);
  }
  group.add(cakra);

  // Pedestal marmer gelap beraksen cincin emas mengilap
  const pedGroup = new THREE.Group();
  const marbleMat = new THREE.MeshStandardMaterial({
    color: 0x1b202b,
    roughness: 0.34,
    metalness: 0.48,
    flatShading: true,
  });
  const topSlab = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.56, 0.24, 16), marbleMat);
  topSlab.position.y = -0.12;
  const lower = new THREE.Mesh(new THREE.CylinderGeometry(1.66, 1.96, 0.28, 16), hallMat);
  lower.position.y = -0.34;
  const goldTrimTop = new THREE.Mesh(new THREE.TorusGeometry(1.36, 0.032, 6, 32), goldMat);
  goldTrimTop.rotation.x = Math.PI / 2;
  goldTrimTop.position.y = 0.012;
  const goldTrimLow = new THREE.Mesh(new THREE.TorusGeometry(1.52, 0.042, 6, 28), goldMat);
  goldTrimLow.rotation.x = Math.PI / 2;
  goldTrimLow.position.y = -0.22;
  pedGroup.add(topSlab, lower, goldTrimTop, goldTrimLow);
  group.add(pedGroup);

  const goldDust = buildParticleSystem(
    group,
    ownedTextures,
    56,
    0xfde047,
    0.14,
    'rgba(255, 251, 200, 1.0)',
    'rgba(212, 175, 55, 0.72)',
    2.1,
  );

  const backLight = new THREE.PointLight(0xfbbf24, 1.7, 10, 1.6);
  backLight.position.set(0, 0.65, -1.8);
  group.add(backLight);

  return makeBackdropHandle(
    group,
    ownedTextures,
    0x1e253b,
    0.034,
    0xffeec2,
    0x3b2f1c,
    (elapsed, dt, flare = 0) => {
      const b = Math.max(0, Math.min(1.2, flare));
      cakra.rotation.z += dt * (0.16 + b * 0.42);
      goldMat.emissiveIntensity = 0.28 + Math.sin(elapsed * 2.5) * 0.1 + b * 0.45;
      backLight.intensity = 1.55 + Math.sin(elapsed * 2.7) * 0.25 + b * 1.0;

      for (let i = 0; i < goldDust.meta.length; i++) {
        const m = goldDust.meta[i];
        m.y += dt * m.vy * (0.72 + b * 0.5);
        if (m.y > 3.65) m.y = -0.2;
        m.angle += dt * (0.22 + b * 0.25);
        goldDust.arr[i * 3] = Math.cos(m.angle) * m.r + Math.sin(elapsed * m.freq + m.phase) * m.amp * 0.7;
        goldDust.arr[i * 3 + 1] = m.y;
        goldDust.arr[i * 3 + 2] = Math.sin(m.angle) * m.r;
      }
      goldDust.attr.needsUpdate = true;
    },
  );
}

function getElementAtmosphereColors(char: CharacterDefinition): {
  mist: number;
  ray: number;
  rune: number;
  reflTint: number;
} {
  switch (char.element) {
    case 'kilat':
      return { mist: 0x38bdf8, ray: 0xfde047, rune: 0x67e8f9, reflTint: 0x5c8fa8 };
    case 'api':
      return { mist: 0xea580c, ray: 0xfbbf24, rune: 0xff9f43, reflTint: 0x6d473b };
    case 'air':
      return { mist: 0x0284c7, ray: 0x7dd3fc, rune: 0x38bdf8, reflTint: 0x4b7e9c };
    case 'tanah':
      return { mist: 0x6d8c4a, ray: 0xd9c282, rune: 0xc8a165, reflTint: 0x646252 };
    case 'raksasa':
      return { mist: 0xa1622e, ray: 0xf0c96f, rune: 0xf59e0b, reflTint: 0x6e5a4a };
    case 'udara':
    case 'daun':
    case 'kayu':
      return { mist: 0x22c55e, ray: 0xbef264, rune: 0x4ade80, reflTint: 0x4f7862 };
    case 'bayangan':
      return { mist: 0x7e22ce, ray: 0xc084fc, rune: 0xa855f7, reflTint: 0x52456e };
    case 'besi':
    default:
      return { mist: 0xd97706, ray: 0xfde68a, rune: 0xfbbf24, reflTint: 0x6b675c };
  }
}

function createRuneRingTexture(colorHex: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const col = new THREE.Color(colorHex);
  const rgb = `${Math.round(col.r * 255)}, ${Math.round(col.g * 255)}, ${Math.round(col.b * 255)}`;
  ctx.clearRect(0, 0, 512, 512);

  // Outer crisp glowing Javanese circle
  ctx.strokeStyle = `rgba(${rgb}, 0.92)`;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(256, 256, 224, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 250, 224, 0.95)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(256, 256, 224, 0, Math.PI * 2);
  ctx.stroke();

  // Inner geometric diamond/Surya-Majapahit rune ticks
  ctx.strokeStyle = `rgba(${rgb}, 0.78)`;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(256, 256, 178, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const r0 = i % 2 === 0 ? 178 : 190;
    const r1 = i % 2 === 0 ? 222 : 214;
    ctx.beginPath();
    ctx.moveTo(256 + Math.cos(a) * r0, 256 + Math.sin(a) * r0);
    ctx.lineTo(256 + Math.cos(a) * r1, 256 + Math.sin(a) * r1);
    ctx.stroke();

    if (i % 2 === 0) {
      const mx = 256 + Math.cos(a + Math.PI / 16) * 201;
      const my = 256 + Math.sin(a + Math.PI / 16) * 201;
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(a + Math.PI / 16);
      ctx.fillStyle = `rgba(255, 248, 214, 0.88)`;
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(6, 0);
      ctx.lineTo(0, 6);
      ctx.lineTo(-6, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Membangun diorama latar belakang & pedestal 3D animasi yang sesuai dengan elemen,
 * asal wilayah, dan tema masing-masing dari 10 karakter pada menu "PILIH PEJUANG",
 * diperkaya tekstur PBR, foliage alpha-cut + SSS, refleksi planar pedestal, kabut volumetrik,
 * god-ray ringan, dan rune menyala selektif untuk Bloom.
 */
export function buildCharacterBackdrop(
  character: CharacterDefinition,
  initialQuality: GraphicsQuality = 'seimbang',
  isSoftwareGl = false,
): CharacterBackdropHandle {
  const theme = resolveTheme(character);
  let baseHandle: CharacterBackdropHandle;

  if (theme === 'merapi') {
    const merapi = createMerapiPreviewDiorama();
    baseHandle = {
      group: merapi.group,
      fogColor: 0x3a120a,
      fogDensity: 0.042,
      hemiSky: 0xffc99e,
      hemiGround: 0x5c2112,
      update: merapi.update,
      dispose: merapi.dispose,
    };
  } else if (theme === 'candi_earth') {
    baseHandle = buildCandiEarthBackdrop(character);
  } else if (theme === 'storm_lightning') {
    baseHandle = buildStormLightningBackdrop();
  } else if (theme === 'ocean_water') {
    baseHandle = buildOceanWaterBackdrop();
  } else if (theme === 'forest_wind') {
    baseHandle = buildForestWindBackdrop(character);
  } else if (theme === 'shadow_night') {
    baseHandle = buildShadowNightBackdrop();
  } else {
    baseHandle = buildKeratonGoldBackdrop();
  }

  const group = baseHandle.group;
  const extraTextures: THREE.Texture[] = [];
  const palette = getElementAtmosphereColors(character);
  const sharedTime: THREE.IUniform<number> = { value: 0 };
  const foliageWind: FoliageWindUniforms = {
    uWindTime: sharedTime,
    uWindStrength: { value: theme === 'forest_wind' ? 1.1 : 0.65 },
    uWindDir: { value: new THREE.Vector2(0.85, 0.35) },
    uWindQuality: { value: qualityToLevel(initialQuality) },
  };

  // 1) Upgrade stone, wood, and metal pedestal/ruin surfaces with procedural PBR maps (Seimbang/Tinggi only)
  const useExtraPbr = initialQuality !== 'hemat';
  const mossyPbr = useExtraPbr ? getMossyTempleStonePbrSet() : null;
  const rockPbr = useExtraPbr ? getRockPbrSet() : null;
  const woodPbr = useExtraPbr ? getCarvedWoodPbrSet() : null;
  const metalPbr = useExtraPbr ? getArmorMetalPbrSet() : null;
  const touchedMats = new WeakSet<THREE.Material>();
  group.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    const mat = mesh.material;
    if (!(mat instanceof THREE.MeshStandardMaterial) || touchedMats.has(mat)) return;
    if (mat.emissiveIntensity > 0.6 || mat.map) return;
    touchedMats.add(mat);
    if (metalPbr && mat.metalness >= 0.55) {
      mat.normalMap = metalPbr.normalMap;
      mat.normalScale.set(0.38, 0.38);
      mat.roughnessMap = metalPbr.roughnessMap;
      mat.metalnessMap = metalPbr.metalnessMap ?? null;
      mat.needsUpdate = true;
    } else if (mossyPbr && rockPbr && woodPbr && mat.roughness >= 0.72) {
      const useMossy = theme === 'candi_earth' || theme === 'forest_wind';
      const useWood = theme === 'forest_wind' && mat.color.r > mat.color.g * 1.1;
      const pbr = useWood ? woodPbr : useMossy ? mossyPbr : rockPbr;
      mat.normalMap = pbr.normalMap;
      mat.normalScale.set(0.55, 0.55);
      mat.roughnessMap = pbr.roughnessMap;
      mat.needsUpdate = true;
    }
    if (initialQuality !== 'hemat') {
      mesh.receiveShadow = true;
    }
  });

  // 2) Planar reflection on polished pedestal top — ONLY constructed on Tinggi GPU to save VRAM/passes on low-end GPUs
  let reflector: Reflector | null = null;
  const ensureReflector = (want: boolean) => {
    if (want && !isSoftwareGl) {
      if (!reflector) {
        reflector = new Reflector(new THREE.CircleGeometry(1.36, 24), {
          clipBias: 0.004,
          textureWidth: 512,
          textureHeight: 512,
          color: palette.reflTint,
        });
        reflector.rotation.x = -Math.PI / 2;
        reflector.position.y = 0.004;
        group.add(reflector);
      }
      reflector.visible = true;
    } else if (reflector) {
      group.remove(reflector);
      reflector.dispose();
      reflector = null;
    }
  };
  ensureReflector(initialQuality === 'tinggi');
  const sheenMat = createPedestalFresnelSheenMaterial(palette.reflTint);
  const sheenDisc = new THREE.Mesh(new THREE.CircleGeometry(1.38, 24), sheenMat);
  sheenDisc.rotation.x = -Math.PI / 2;
  sheenDisc.position.y = 0.007;
  sheenDisc.visible = initialQuality !== 'tinggi' || isSoftwareGl;
  group.add(sheenDisc);

  // 3) Glowing Javanese rune ring on top of pedestal + zero-cost additive radial halo glow plane
  const runeTex = createRuneRingTexture(palette.rune);
  extraTextures.push(runeTex);
  const runeMat = new THREE.MeshStandardMaterial({
    map: runeTex,
    color: palette.rune,
    emissive: palette.rune,
    emissiveMap: runeTex,
    emissiveIntensity: 0.78,
    transparent: true,
    opacity: 0.76,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const runeDisc = new THREE.Mesh(new THREE.CircleGeometry(1.39, 28), runeMat);
  runeDisc.rotation.x = -Math.PI / 2;
  runeDisc.position.y = 0.018;
  group.add(runeDisc);

  const runeHaloMat = new THREE.MeshBasicMaterial({
    map: getSoftGlowHaloTexture(),
    color: palette.rune,
    transparent: true,
    opacity: initialQuality === 'tinggi' ? 0.16 : 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const runeHaloDisc = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 3.5), runeHaloMat);
  runeHaloDisc.rotation.x = -Math.PI / 2;
  runeHaloDisc.position.y = 0.014;
  group.add(runeHaloDisc);

  // 4) Alpha-cut swaying ferns & botanical teak leaves framing outdoor/temple backdrops
  // Expensive onBeforeCompile SSS/wind only attached on Tinggi preset
  const floraGroup = new THREE.Group();
  if (theme === 'forest_wind' || theme === 'candi_earth' || theme === 'ocean_water' || theme === 'keraton_gold') {
    const fernMat = new THREE.MeshStandardMaterial({
      map: getFernCardTexture(),
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      roughness: 0.72,
    });
    if (initialQuality === 'tinggi') {
      patchSubsurfaceScatteringMaterial(fernMat, {
        colorHex: theme === 'ocean_water' ? 0x67e8f9 : 0xbef264,
        intensity: 0.6,
        power: 2.1,
        keyTag: 'bp_fern',
        wind: foliageWind,
        swayScale: 0.12,
      });
    }
    const fernSpots: Array<[number, number, number, number, number]> = [
      [-1.72, -0.18, -0.45, 0.55, 0.88],
      [1.76, -0.16, -0.35, -0.62, 0.92],
      [-1.48, -0.22, -1.28, 0.85, 1.05],
      [1.52, -0.22, -1.22, -0.78, 1.0],
    ];
    const fGeo = new THREE.PlaneGeometry(1.05, 1.05);
    fGeo.translate(0, 0.5, 0);
    for (const [fx, fy, fz, ry, sc] of fernSpots) {
      const m = new THREE.Mesh(fGeo, fernMat);
      m.position.set(fx, fy, fz);
      m.rotation.set(-0.22, ry, 0);
      m.scale.setScalar(sc);
      floraGroup.add(m);
    }
    if (theme === 'forest_wind' || theme === 'candi_earth') {
      const teakMat = new THREE.MeshStandardMaterial({
        map: getTeakLeafCardTexture(),
        alphaTest: 0.5,
        side: THREE.DoubleSide,
        roughness: 0.72,
      });
      if (initialQuality === 'tinggi') {
        patchSubsurfaceScatteringMaterial(teakMat, {
          colorHex: 0xc2f25c,
          intensity: 0.68,
          power: 2.0,
          keyTag: 'bp_teak',
          wind: foliageWind,
          swayScale: 0.16,
        });
      }
      const bGeo = new THREE.PlaneGeometry(1.9, 1.9);
      const bLeft = new THREE.Mesh(bGeo, teakMat);
      bLeft.position.set(-2.3, 2.75, -1.8);
      bLeft.rotation.set(0.18, 0.42, -0.35);
      const bRight = new THREE.Mesh(bGeo, teakMat);
      bRight.position.set(2.35, 2.65, -1.85);
      bRight.rotation.set(0.16, -0.46, 0.38);
      floraGroup.add(bLeft, bRight);
    }
  }
  floraGroup.visible = initialQuality !== 'hemat';
  group.add(floraGroup);

  // 5) Themed Volumetric Mist & Subtle Diagonal God-Ray Light Shafts behind the selected warrior
  const mistMat = createVolumetricMistMaterial(palette.mist, initialQuality, 0.17);
  mistMat.uniforms.uTime = sharedTime;
  const mistBack = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 3.8), mistMat);
  mistBack.position.set(0, 1.35, -2.55);
  mistBack.visible = initialQuality !== 'hemat';
  group.add(mistBack);

  const mistLowMat = createVolumetricMistMaterial(palette.mist, initialQuality, 0.14);
  mistLowMat.uniforms.uTime = sharedTime;
  const mistLow = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.9), mistLowMat);
  mistLow.position.set(0, 0.45, -1.55);
  mistLow.visible = initialQuality !== 'hemat';
  group.add(mistLow);

  const rayMat = createGodRayMaterial(palette.ray, initialQuality, initialQuality === 'tinggi' ? 0.065 : 0.04);
  rayMat.uniforms.uTime = sharedTime;
  const ray1 = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 6.4), rayMat);
  ray1.position.set(-1.15, 2.55, -2.25);
  ray1.rotation.z = -0.34;
  ray1.visible = initialQuality !== 'hemat';
  const ray2 = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 5.8), rayMat);
  ray2.position.set(1.25, 2.35, -2.35);
  ray2.rotation.z = -0.28;
  ray2.visible = initialQuality !== 'hemat';
  group.add(ray1, ray2);

  const setQuality = (q: GraphicsQuality) => {
    const lvl = qualityToLevel(q);
    foliageWind.uWindQuality.value = lvl;
    mistMat.uniforms.uQuality.value = lvl;
    mistLowMat.uniforms.uQuality.value = lvl;
    rayMat.uniforms.uQuality.value = lvl;
    rayMat.uniforms.uOpacity.value = q === 'tinggi' ? 0.065 : 0.04;
    mistBack.visible = q !== 'hemat';
    mistLow.visible = q !== 'hemat';
    ray1.visible = q !== 'hemat';
    ray2.visible = q !== 'hemat';
    floraGroup.visible = q !== 'hemat';
    ensureReflector(q === 'tinggi');
    sheenDisc.visible = q !== 'tinggi' || isSoftwareGl;
    runeHaloMat.opacity = q === 'tinggi' ? 0.16 : 0.28;
  };

  return {
    group,
    fogColor: baseHandle.fogColor,
    fogDensity: baseHandle.fogDensity,
    hemiSky: baseHandle.hemiSky,
    hemiGround: baseHandle.hemiGround,
    setQuality,
    update: (elapsed: number, dt: number, flare = 0) => {
      sharedTime.value = elapsed;
      const b = Math.max(0, Math.min(1.2, flare));
      runeDisc.rotation.z += dt * (0.14 + b * 0.45);
      runeMat.emissiveIntensity = 0.72 + Math.sin(elapsed * 2.8) * 0.14 + b * 0.45;
      runeHaloDisc.scale.setScalar(1.0 + Math.sin(elapsed * 2.6) * 0.04 + b * 0.14);
      baseHandle.update(elapsed, dt, flare);
    },
    dispose: () => {
      ensureReflector(false);
      for (const t of extraTextures) t.dispose();
      extraTextures.length = 0;
      baseHandle.dispose();
    },
  };
}
