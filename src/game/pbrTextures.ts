import * as THREE from 'three';
import type { GraphicsQuality } from '../types/game';

/**
 * Offscreen procedural PBR texture library for "Pejuang Tanah Java".
 * Zero external URLs — every albedo, normal, roughness, and metalness map is
 * synthesized locally with periodic (seamlessly tileable) noise and Sobel
 * height-to-normal conversion.
 */

export interface PbrTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  metalnessMap?: THREE.CanvasTexture;
}

const pbrCache = new Map<string, PbrTextureSet>();
const singleTexCache = new Map<string, THREE.CanvasTexture>();

function hash2Periodic(ix: number, iy: number, period: number, seed: number): number {
  const x = ((ix % period) + period) % period;
  const y = ((iy % period) + period) % period;
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

function periodicNoise(u: number, v: number, freq: number, seed: number): number {
  const x = u * freq;
  const y = v * freq;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = smoothstep(x - x0);
  const fy = smoothstep(y - y0);
  const p = Math.max(1, Math.round(freq));

  const a = hash2Periodic(x0, y0, p, seed);
  const b = hash2Periodic(x0 + 1, y0, p, seed);
  const c = hash2Periodic(x0, y0 + 1, p, seed);
  const d = hash2Periodic(x0 + 1, y0 + 1, p, seed);

  const ab = a + (b - a) * fx;
  const cd = c + (d - c) * fx;
  return ab + (cd - ab) * fy;
}

function periodicFbm(
  u: number,
  v: number,
  baseFreq: number,
  octaves: number,
  seed: number,
): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let f = baseFreq;
  for (let i = 0; i < octaves; i++) {
    sum += periodicNoise(u, v, f, seed + i * 31) * amp;
    norm += amp;
    amp *= 0.5;
    f *= 2;
  }
  return sum / norm;
}

function clampByte(n: number): number {
  return n < 0 ? 0 : n > 255 ? 255 : Math.round(n);
}

function mixNum(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function buildNormalCanvas(height: Float32Array, size: number, strength: number): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(size);
  const img = ctx.createImageData(size, size);
  const data = img.data;

  const hAt = (x: number, y: number): number => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return height[wy * size + wx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Sobel gradient for crisp, seamless tangent-space normals
      const tl = hAt(x - 1, y - 1);
      const tc = hAt(x, y - 1);
      const tr = hAt(x + 1, y - 1);
      const ml = hAt(x - 1, y);
      const mr = hAt(x + 1, y);
      const bl = hAt(x - 1, y + 1);
      const bc = hAt(x, y + 1);
      const br = hAt(x + 1, y + 1);

      const dx = (tr + 2 * mr + br - (tl + 2 * ml + bl)) * strength;
      const dy = (bl + 2 * bc + br - (tl + 2 * tc + tr)) * strength;
      const dz = 1.0;
      const invLen = 1.0 / Math.sqrt(dx * dx + dy * dy + dz * dz);

      const idx = (y * size + x) * 4;
      data[idx] = clampByte((-dx * invLen * 0.5 + 0.5) * 255);
      data[idx + 1] = clampByte((-dy * invLen * 0.5 + 0.5) * 255);
      data[idx + 2] = clampByte((dz * invLen * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

function finalizeTexture(canvas: HTMLCanvasElement, isColor: boolean, anisotropy = 4): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = anisotropy;
  tex.userData.sharedCache = true;
  tex.needsUpdate = true;
  return tex;
}

function createGrayCanvas(values: Float32Array, size: number): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(size);
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let i = 0; i < size * size; i++) {
    const v = clampByte(values[i] * 255);
    const idx = i * 4;
    d[idx] = v;
    d[idx + 1] = v;
    d[idx + 2] = v;
    d[idx + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/**
 * Shallow-clone a cached PBR set with custom tiling repeats without redrawing canvases.
 */
export function clonePbrSet(set: PbrTextureSet, repeatX: number, repeatY: number): PbrTextureSet {
  const cloneTex = (src: THREE.CanvasTexture, isColor: boolean): THREE.CanvasTexture => {
    const t = src.clone();
    t.image = src.image;
    t.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeatX, repeatY);
    t.userData = {};
    t.needsUpdate = true;
    return t;
  };
  return {
    map: cloneTex(set.map, true),
    normalMap: cloneTex(set.normalMap, false),
    roughnessMap: cloneTex(set.roughnessMap, false),
    metalnessMap: set.metalnessMap ? cloneTex(set.metalnessMap, false) : undefined,
  };
}

export function applyPbrToMaterial(
  mat: THREE.MeshStandardMaterial,
  set: PbrTextureSet,
  quality: GraphicsQuality,
  normalScale = 0.85,
): void {
  mat.map = set.map;
  if (quality === 'hemat') {
    mat.normalMap = null;
    mat.roughnessMap = null;
    mat.metalnessMap = null;
  } else {
    mat.normalMap = set.normalMap;
    mat.normalScale.set(normalScale, normalScale);
    mat.roughnessMap = set.roughnessMap;
    if (set.metalnessMap) mat.metalnessMap = set.metalnessMap;
  }
  mat.needsUpdate = true;
}

export function getGrassPbrSet(): PbrTextureSet {
  const key = 'grass';
  const cached = pbrCache.get(key);
  if (cached) return cached;

  const size = 256;
  const [albedoCanvas, aCtx] = makeCanvas(size);
  const aImg = aCtx.createImageData(size, size);
  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const macro = periodicFbm(u, v, 4, 4, 11);
      const blade = periodicFbm(u * 2.0, v * 0.8, 16, 3, 27);
      const soilPatch = Math.max(0, (macro - 0.57) * 2.6);
      const micro = periodicNoise(u, v, 48, 43);

      const grassR = mixNum(84, 132, blade) * mixNum(0.86, 1.12, micro);
      const grassG = mixNum(128, 186, blade) * mixNum(0.88, 1.1, micro);
      const grassB = mixNum(52, 84, blade);

      const soilR = mixNum(122, 152, micro);
      const soilG = mixNum(102, 124, micro);
      const soilB = mixNum(68, 86, micro);

      const mossHint = Math.max(0, (0.42 - macro) * 2.0);
      const r = mixNum(mixNum(grassR, soilR, soilPatch * 0.65), 62, mossHint * 0.35);
      const g = mixNum(mixNum(grassG, soilG, soilPatch * 0.65), 118, mossHint * 0.25);
      const b = mixNum(mixNum(grassB, soilB, soilPatch * 0.65), 48, mossHint * 0.35);

      const idx = y * size + x;
      const p = idx * 4;
      aImg.data[p] = clampByte(r);
      aImg.data[p + 1] = clampByte(g);
      aImg.data[p + 2] = clampByte(b);
      aImg.data[p + 3] = 255;

      height[idx] = blade * 0.65 + micro * 0.35 - soilPatch * 0.22;
      rough[idx] = mixNum(0.76, 0.96, 1.0 - blade * 0.45 + soilPatch * 0.2);
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  const set: PbrTextureSet = {
    map: finalizeTexture(albedoCanvas, true),
    normalMap: finalizeTexture(buildNormalCanvas(height, size, 2.2), false),
    roughnessMap: finalizeTexture(createGrayCanvas(rough, size), false),
  };
  pbrCache.set(key, set);
  return set;
}

export function getStonePathPbrSet(): PbrTextureSet {
  const key = 'stone_path';
  const cached = pbrCache.get(key);
  if (cached) return cached;

  const size = 256;
  const [albedoCanvas, aCtx] = makeCanvas(size);
  const aImg = aCtx.createImageData(size, size);
  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);

  const rows = 4;
  const cols = 3;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const rowF = v * rows;
    const row = Math.floor(rowF);
    const rv = rowF - row;
    const rowOffset = (row % 2) * 0.5;

    for (let x = 0; x < size; x++) {
      const u = x / size;
      const colF = u * cols + rowOffset;
      const col = Math.floor(colF);
      const cu = colF - col;

      const stoneSeed = hash2Periodic(col, row, 12, 91);
      const bevelW = 0.065;
      const edgeU = Math.min(cu, 1 - cu);
      const edgeV = Math.min(rv, 1 - rv);
      const jointDist = Math.min(edgeU, edgeV);

      const warp = (periodicFbm(u, v, 8, 3, 131) - 0.5) * 0.032;
      const slabMask = smoothstep(Math.max(0, Math.min(1, (jointDist + warp - 0.018) / bevelW)));

      const mineral = periodicFbm(u, v, 10, 4, 157);
      const speckle = periodicNoise(u, v, 40, 179);
      const wear = periodicFbm(u, v, 4, 3, 199);

      const baseTone = mixNum(138, 188, stoneSeed * 0.55 + mineral * 0.45);
      const warmTint = (stoneSeed - 0.5) * 18;
      const slabR = baseTone + warmTint + (speckle - 0.5) * 18;
      const slabG = baseTone + warmTint * 0.55 + (speckle - 0.5) * 16;
      const slabB = baseTone - warmTint * 0.35 + (speckle - 0.5) * 16;

      // Mossy mortar between worn Javanese andesite flagstones
      const moss = Math.max(0, (mineral - 0.44) * 2.1);
      const mortarR = mixNum(94, 72, moss);
      const mortarG = mixNum(90, 104, moss);
      const mortarB = mixNum(78, 56, moss);

      const idx = y * size + x;
      const p = idx * 4;
      aImg.data[p] = clampByte(mixNum(mortarR, slabR, slabMask));
      aImg.data[p + 1] = clampByte(mixNum(mortarG, slabG, slabMask));
      aImg.data[p + 2] = clampByte(mixNum(mortarB, slabB, slabMask));
      aImg.data[p + 3] = 255;

      height[idx] = slabMask * (0.72 + mineral * 0.22 + speckle * 0.06) + (1 - slabMask) * 0.08;
      // Worn stone tops catch subtle sunlight specular highlights; mortar stays matte
      rough[idx] = mixNum(0.95, mixNum(0.46, 0.78, 1.0 - wear * 0.65), slabMask);
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  const set: PbrTextureSet = {
    map: finalizeTexture(albedoCanvas, true),
    normalMap: finalizeTexture(buildNormalCanvas(height, size, 3.6), false),
    roughnessMap: finalizeTexture(createGrayCanvas(rough, size), false),
  };
  pbrCache.set(key, set);
  return set;
}

export function getRockPbrSet(): PbrTextureSet {
  const key = 'rock';
  const cached = pbrCache.get(key);
  if (cached) return cached;

  const size = 256;
  const [albedoCanvas, aCtx] = makeCanvas(size);
  const aImg = aCtx.createImageData(size, size);
  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const strata = Math.sin((v * 8.0 + periodicFbm(u, v, 4, 3, 211) * 1.4) * Math.PI * 2) * 0.5 + 0.5;
      const crag = periodicFbm(u, v, 6, 4, 233);
      const fine = periodicNoise(u, v, 32, 263);
      const crack = Math.abs(periodicFbm(u, v, 8, 3, 293) - 0.5);
      const crackMask = crack < 0.035 ? crack / 0.035 : 1.0;

      const lichen = Math.max(0, (crag - 0.68) * 3.0);
      const tone = mixNum(86, 152, strata * 0.4 + crag * 0.48 + fine * 0.12) * mixNum(0.45, 1.0, crackMask);
      const r = mixNum(tone * 1.04, 118, lichen * 0.28);
      const g = mixNum(tone * 1.0, 128, lichen * 0.35);
      const b = mixNum(tone * 0.94, 84, lichen * 0.28);

      const idx = y * size + x;
      const p = idx * 4;
      aImg.data[p] = clampByte(r);
      aImg.data[p + 1] = clampByte(g);
      aImg.data[p + 2] = clampByte(b);
      aImg.data[p + 3] = 255;

      height[idx] = (strata * 0.35 + crag * 0.5 + fine * 0.15) * crackMask;
      rough[idx] = mixNum(0.96, 0.64, strata * 0.5 + (1 - crackMask) * -0.35);
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  const set: PbrTextureSet = {
    map: finalizeTexture(albedoCanvas, true),
    normalMap: finalizeTexture(buildNormalCanvas(height, size, 3.8), false),
    roughnessMap: finalizeTexture(createGrayCanvas(rough, size), false),
  };
  pbrCache.set(key, set);
  return set;
}

export function getTeakBarkPbrSet(): PbrTextureSet {
  const key = 'teak_bark';
  const cached = pbrCache.get(key);
  if (cached) return cached;

  const size = 256;
  const [albedoCanvas, aCtx] = makeCanvas(size);
  const aImg = aCtx.createImageData(size, size);
  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const warp = periodicFbm(u, v, 4, 3, 311) * 0.14;
      const ridge = Math.sin((u * 18.0 + warp * 8.0) * Math.PI * 2) * 0.5 + 0.5;
      const fiber = periodicFbm(u * 3.0, v * 0.5, 16, 4, 347);
      const moss = Math.max(0, (periodicFbm(u, v, 6, 3, 373) - 0.66) * 2.8);

      const h = ridge * 0.58 + fiber * 0.42;
      const r = mixNum(mixNum(62, 128, h), 68, moss * 0.45);
      const g = mixNum(mixNum(42, 88, h), 96, moss * 0.42);
      const b = mixNum(mixNum(28, 58, h), 44, moss * 0.3);

      const idx = y * size + x;
      const p = idx * 4;
      aImg.data[p] = clampByte(r);
      aImg.data[p + 1] = clampByte(g);
      aImg.data[p + 2] = clampByte(b);
      aImg.data[p + 3] = 255;

      height[idx] = h;
      rough[idx] = mixNum(0.95, 0.72, h * 0.8);
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  const set: PbrTextureSet = {
    map: finalizeTexture(albedoCanvas, true),
    normalMap: finalizeTexture(buildNormalCanvas(height, size, 4.2), false),
    roughnessMap: finalizeTexture(createGrayCanvas(rough, size), false),
  };
  pbrCache.set(key, set);
  return set;
}

export function getPlankPbrSet(): PbrTextureSet {
  const key = 'plank';
  const cached = pbrCache.get(key);
  if (cached) return cached;

  const size = 256;
  const [albedoCanvas, aCtx] = makeCanvas(size);
  const aImg = aCtx.createImageData(size, size);
  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  const planks = 6;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const pf = v * planks;
    const pIdx = Math.floor(pf);
    const pv = pf - pIdx;
    const pSeed = hash2Periodic(0, pIdx, 16, 409);
    const seam = smoothstep(Math.min(1, Math.min(pv, 1 - pv) / 0.06));

    for (let x = 0; x < size; x++) {
      const u = x / size;
      const grain = Math.sin((v * 42 + periodicFbm(u * 0.5, v * 2.5, 8, 3, 431) * 3.5) * Math.PI * 2) * 0.5 + 0.5;
      const fine = periodicNoise(u, v, 32, 449);

      const tone = mixNum(0.76, 1.12, pSeed) * mixNum(0.84, 1.12, grain * 0.75 + fine * 0.25);
      const r = 138 * tone * mixNum(0.28, 1.0, seam);
      const g = 92 * tone * mixNum(0.26, 1.0, seam);
      const b = 56 * tone * mixNum(0.24, 1.0, seam);

      const idx = y * size + x;
      const p = idx * 4;
      aImg.data[p] = clampByte(r);
      aImg.data[p + 1] = clampByte(g);
      aImg.data[p + 2] = clampByte(b);
      aImg.data[p + 3] = 255;

      height[idx] = seam * (0.68 + grain * 0.24 + fine * 0.08);
      rough[idx] = mixNum(0.92, mixNum(0.58, 0.84, 1 - grain), seam);
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  const set: PbrTextureSet = {
    map: finalizeTexture(albedoCanvas, true),
    normalMap: finalizeTexture(buildNormalCanvas(height, size, 3.0), false),
    roughnessMap: finalizeTexture(createGrayCanvas(rough, size), false),
  };
  pbrCache.set(key, set);
  return set;
}

export function getBrickPbrSet(): PbrTextureSet {
  const key = 'brick';
  const cached = pbrCache.get(key);
  if (cached) return cached;

  const size = 256;
  const [albedoCanvas, aCtx] = makeCanvas(size);
  const aImg = aCtx.createImageData(size, size);
  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);

  const rows = 8;
  const cols = 4;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const rf = v * rows;
    const row = Math.floor(rf);
    const rv = rf - row;
    const offset = (row % 2) * 0.5;

    for (let x = 0; x < size; x++) {
      const u = x / size;
      const cf = u * cols + offset;
      const col = Math.floor(cf);
      const cu = cf - col;
      const seed = hash2Periodic(col, row, 16, 503);

      const joint = Math.min(Math.min(cu, 1 - cu) * 1.4, Math.min(rv, 1 - rv));
      const mask = smoothstep(Math.max(0, Math.min(1, (joint - 0.04) / 0.08)));
      const grain = periodicFbm(u, v, 12, 3, 521);

      const brickR = mixNum(142, 188, seed * 0.55 + grain * 0.45);
      const brickG = mixNum(76, 108, seed * 0.5 + grain * 0.5);
      const brickB = mixNum(54, 78, seed * 0.5 + grain * 0.5);

      const idx = y * size + x;
      const p = idx * 4;
      aImg.data[p] = clampByte(mixNum(122, brickR, mask));
      aImg.data[p + 1] = clampByte(mixNum(112, brickG, mask));
      aImg.data[p + 2] = clampByte(mixNum(96, brickB, mask));
      aImg.data[p + 3] = 255;

      height[idx] = mask * (0.7 + grain * 0.3);
      rough[idx] = mixNum(0.95, mixNum(0.68, 0.88, grain), mask);
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  const set: PbrTextureSet = {
    map: finalizeTexture(albedoCanvas, true),
    normalMap: finalizeTexture(buildNormalCanvas(height, size, 3.2), false),
    roughnessMap: finalizeTexture(createGrayCanvas(rough, size), false),
  };
  pbrCache.set(key, set);
  return set;
}

export function getArmorMetalPbrSet(): PbrTextureSet {
  const key = 'armor_metal';
  const cached = pbrCache.get(key);
  if (cached) return cached;

  const size = 256;
  const [albedoCanvas, aCtx] = makeCanvas(size);
  const aImg = aCtx.createImageData(size, size);
  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  const metal = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // Forged pamor wave grain inspired by Javanese blades & royal armor
      const pamor = Math.sin((u * 10 + periodicFbm(u, v, 5, 3, 613) * 4.0) * Math.PI * 2) * 0.5 + 0.5;
      const brushed = periodicFbm(u * 6.0, v * 0.7, 16, 2, 641);
      const pit = periodicNoise(u, v, 40, 673);
      const vTone = mixNum(208, 248, pamor * 0.55 + brushed * 0.45);

      const idx = y * size + x;
      const p = idx * 4;
      aImg.data[p] = clampByte(vTone);
      aImg.data[p + 1] = clampByte(vTone);
      aImg.data[p + 2] = clampByte(Math.min(255, vTone + 6));
      aImg.data[p + 3] = 255;

      height[idx] = pamor * 0.45 + brushed * 0.4 + pit * 0.15;
      rough[idx] = mixNum(0.18, 0.42, 1.0 - pamor * 0.55 + (1 - pit) * 0.12);
      metal[idx] = mixNum(0.76, 0.98, pamor * 0.65 + brushed * 0.35);
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  const set: PbrTextureSet = {
    map: finalizeTexture(albedoCanvas, true),
    normalMap: finalizeTexture(buildNormalCanvas(height, size, 1.6), false),
    roughnessMap: finalizeTexture(createGrayCanvas(rough, size), false),
    metalnessMap: finalizeTexture(createGrayCanvas(metal, size), false),
  };
  pbrCache.set(key, set);
  return set;
}

export function getWaterNormalTexture(): THREE.CanvasTexture {
  const key = 'water_normal';
  const cached = singleTexCache.get(key);
  if (cached) return cached;

  const size = 256;
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const w1 = Math.sin((u * 3 + v * 2) * Math.PI * 2) * 0.28;
      const w2 = Math.cos((u * 5 - v * 4) * Math.PI * 2) * 0.18;
      const f = periodicFbm(u, v, 8, 4, 733) * 0.54;
      height[y * size + x] = w1 + w2 + f;
    }
  }
  const tex = finalizeTexture(buildNormalCanvas(height, size, 2.8), false);
  singleTexCache.set(key, tex);
  return tex;
}

export function getMossyTempleStonePbrSet(): PbrTextureSet {
  const key = 'mossy_temple_stone';
  const cached = pbrCache.get(key);
  if (cached) return cached;

  const size = 256;
  const [albedoCanvas, aCtx] = makeCanvas(size);
  const aImg = aCtx.createImageData(size, size);
  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);

  const rows = 5;
  const cols = 3;
  for (let y = 0; y < size; y++) {
    const v = y / size;
    const rf = v * rows;
    const row = Math.floor(rf);
    const rv = rf - row;
    const off = (row % 2) * 0.5;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const cf = u * cols + off;
      const col = Math.floor(cf);
      const cu = cf - col;

      const blockSeed = hash2Periodic(col, row, 12, 809);
      const joint = Math.min(Math.min(cu, 1 - cu), Math.min(rv, 1 - rv));
      const warp = (periodicFbm(u, v, 8, 3, 821) - 0.5) * 0.03;
      const mask = smoothstep(Math.max(0, Math.min(1, (joint + warp - 0.025) / 0.06)));

      // Subtle Javanese relief carving band near center of each slab
      const reliefBand =
        Math.abs(rv - 0.5) < 0.14
          ? 0.5 + 0.5 * Math.sin((u * 12 + row * 1.3) * Math.PI * 2) * Math.cos((rv - 0.5) * 18)
          : 0.0;

      const stoneNoise = periodicFbm(u, v, 10, 4, 839);
      const mossPatch = Math.max(0, (periodicFbm(u, v, 5, 4, 857) - 0.44) * 2.2) * (1 - mask * 0.45);
      const lichen = Math.max(0, (periodicNoise(u, v, 24, 881) - 0.72) * 3.0);

      const stoneTone = mixNum(78, 148, blockSeed * 0.42 + stoneNoise * 0.48 + reliefBand * 0.14);
      const sR = stoneTone * 0.98 + lichen * 18;
      const sG = stoneTone * 0.97 + lichen * 22;
      const sB = stoneTone * 0.92 + lichen * 10;

      const mR = mixNum(48, 76, stoneNoise);
      const mG = mixNum(84, 124, stoneNoise);
      const mB = mixNum(34, 54, stoneNoise);

      const idx = y * size + x;
      const p = idx * 4;
      const baseR = mixNum(52, sR, mask);
      const baseG = mixNum(50, sG, mask);
      const baseB = mixNum(44, sB, mask);
      aImg.data[p] = clampByte(mixNum(baseR, mR, Math.min(0.88, mossPatch)));
      aImg.data[p + 1] = clampByte(mixNum(baseG, mG, Math.min(0.88, mossPatch)));
      aImg.data[p + 2] = clampByte(mixNum(baseB, mB, Math.min(0.88, mossPatch)));
      aImg.data[p + 3] = 255;

      height[idx] = mask * (0.68 + stoneNoise * 0.2 + reliefBand * 0.12) + mossPatch * 0.08;
      rough[idx] = mixNum(0.95, mixNum(0.56, 0.86, 1 - stoneNoise * 0.55), mask);
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  const set: PbrTextureSet = {
    map: finalizeTexture(albedoCanvas, true),
    normalMap: finalizeTexture(buildNormalCanvas(height, size, 3.8), false),
    roughnessMap: finalizeTexture(createGrayCanvas(rough, size), false),
  };
  pbrCache.set(key, set);
  return set;
}

export function getWovenBatikPbrSet(): PbrTextureSet {
  const key = 'woven_batik';
  const cached = pbrCache.get(key);
  if (cached) return cached;

  const size = 256;
  const [albedoCanvas, aCtx] = makeCanvas(size);
  const aImg = aCtx.createImageData(size, size);
  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // Subtle micro cross-hatch fabric weave
      const warp = Math.sin(u * Math.PI * 2 * 36) * 0.5 + 0.5;
      const weft = Math.sin(v * Math.PI * 2 * 36) * 0.5 + 0.5;
      const weave = (Math.floor(u * 36) + Math.floor(v * 36)) % 2 === 0 ? warp * 0.7 + weft * 0.3 : weft * 0.7 + warp * 0.3;

      // Subtle kawung/parang-inspired geometric relief (neutral multiplier so material.color tints cleanly)
      const pu = (u * 4) % 1 - 0.5;
      const pv = (v * 4) % 1 - 0.5;
      const diag = Math.abs(pu + pv);
      const kawung = Math.exp(-Math.pow((Math.hypot(pu, pv) - 0.28) * 9.0, 2.0));
      const parang = Math.pow(Math.sin(diag * Math.PI * 2) * 0.5 + 0.5, 4.0) * 0.25;
      const motif = Math.min(1, kawung * 0.55 + parang);

      const tone = mixNum(212, 246, weave * 0.45 + motif * 0.55);
      const idx = y * size + x;
      const p = idx * 4;
      aImg.data[p] = clampByte(tone);
      aImg.data[p + 1] = clampByte(tone * 0.99);
      aImg.data[p + 2] = clampByte(tone * 0.96);
      aImg.data[p + 3] = 255;

      height[idx] = weave * 0.58 + motif * 0.42;
      rough[idx] = mixNum(0.92, 0.58, motif * 0.7 + weave * 0.2);
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  const set: PbrTextureSet = {
    map: finalizeTexture(albedoCanvas, true),
    normalMap: finalizeTexture(buildNormalCanvas(height, size, 2.2), false),
    roughnessMap: finalizeTexture(createGrayCanvas(rough, size), false),
  };
  pbrCache.set(key, set);
  return set;
}

export function getCarvedWoodPbrSet(): PbrTextureSet {
  const key = 'carved_wood';
  const cached = pbrCache.get(key);
  if (cached) return cached;

  const size = 256;
  const [albedoCanvas, aCtx] = makeCanvas(size);
  const aImg = aCtx.createImageData(size, size);
  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const grain =
        Math.sin((u * 14 + periodicFbm(u, v * 0.6, 6, 3, 911) * 2.8) * Math.PI * 2) * 0.5 + 0.5;
      // Ornate carved scrollwork border relief
      const scroll =
        Math.sin(u * Math.PI * 2 * 4 + Math.sin(v * Math.PI * 2 * 4) * 1.1) *
        Math.cos(v * Math.PI * 2 * 4);
      const carving = Math.max(0, scroll * 0.5 + 0.35);

      const h = grain * 0.48 + carving * 0.52;
      const r = mixNum(68, 146, h);
      const g = mixNum(42, 92, h);
      const b = mixNum(24, 52, h);

      const idx = y * size + x;
      const p = idx * 4;
      aImg.data[p] = clampByte(r);
      aImg.data[p + 1] = clampByte(g);
      aImg.data[p + 2] = clampByte(b);
      aImg.data[p + 3] = 255;

      height[idx] = h;
      rough[idx] = mixNum(0.84, 0.44, carving * 0.72 + grain * 0.28);
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  const set: PbrTextureSet = {
    map: finalizeTexture(albedoCanvas, true),
    normalMap: finalizeTexture(buildNormalCanvas(height, size, 3.6), false),
    roughnessMap: finalizeTexture(createGrayCanvas(rough, size), false),
  };
  pbrCache.set(key, set);
  return set;
}

export function getOrganicSoilPbrSet(): PbrTextureSet {
  const key = 'organic_soil';
  const cached = pbrCache.get(key);
  if (cached) return cached;

  const size = 256;
  const [albedoCanvas, aCtx] = makeCanvas(size);
  const aImg = aCtx.createImageData(size, size);
  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const clump = periodicFbm(u, v, 7, 4, 941);
      const crumb = periodicNoise(u, v, 36, 977);
      const damp = Math.max(0, (0.48 - periodicFbm(u, v, 3, 3, 991)) * 2.1);
      const leafFleck = Math.max(0, (periodicNoise(u, v, 20, 1013) - 0.82) * 5.0);

      const h = clump * 0.62 + crumb * 0.38;
      let r = mixNum(68, 128, h) * mixNum(1.0, 0.68, damp);
      let g = mixNum(50, 96, h) * mixNum(1.0, 0.68, damp);
      let b = mixNum(34, 66, h) * mixNum(1.0, 0.72, damp);
      r = mixNum(r, 154, leafFleck * 0.55);
      g = mixNum(g, 112, leafFleck * 0.45);
      b = mixNum(b, 52, leafFleck * 0.35);

      const idx = y * size + x;
      const p = idx * 4;
      aImg.data[p] = clampByte(r);
      aImg.data[p + 1] = clampByte(g);
      aImg.data[p + 2] = clampByte(b);
      aImg.data[p + 3] = 255;

      height[idx] = h + leafFleck * 0.12;
      rough[idx] = mixNum(0.95, 0.42, damp * 0.85);
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  const set: PbrTextureSet = {
    map: finalizeTexture(albedoCanvas, true),
    normalMap: finalizeTexture(buildNormalCanvas(height, size, 3.4), false),
    roughnessMap: finalizeTexture(createGrayCanvas(rough, size), false),
  };
  pbrCache.set(key, set);
  return set;
}

export function getQualityTextureAnisotropy(quality: GraphicsQuality): number {
  return quality === 'tinggi' ? 8 : quality === 'seimbang' ? 4 : 1;
}
