import * as THREE from 'three';
import type { BiomeId } from '../types/game';

const textureCache = new Map<string, THREE.Texture>();

function configureColorTex(tex: THREE.CanvasTexture, maxAniso: number, repeat = 1): THREE.CanvasTexture {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = Math.min(8, maxAniso || 1);
  tex.userData.sharedCache = true;
  tex.needsUpdate = true;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const key = 'contact_shadow';
  const existing = textureCache.get(key) as THREE.CanvasTexture | undefined;
  if (existing) return existing;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.06, size / 2, size / 2, size * 0.48);
  grad.addColorStop(0, 'rgba(8, 6, 5, 0.72)');
  grad.addColorStop(0.55, 'rgba(8, 6, 5, 0.34)');
  grad.addColorStop(1, 'rgba(8, 6, 5, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.sharedCache = true;
  textureCache.set(key, tex);
  return tex;
}

export function createGroundTexture(biomeId: BiomeId, maxAniso: number): THREE.CanvasTexture {
  const key = `ground_${biomeId}`;
  const existing = textureCache.get(key) as THREE.CanvasTexture | undefined;
  if (existing) return existing;

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Deterministic pseudo-random generator
  let seed = 1337 + biomeId.length * 97;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  if (biomeId === 'keraton_kuno') {
    ctx.fillStyle = '#2d2623';
    ctx.fillRect(0, 0, size, size);
    const tile = 64;
    for (let y = 0; y < size; y += tile) {
      for (let x = 0; x < size; x += tile) {
        const shade = 38 + Math.floor(rand() * 18);
        ctx.fillStyle = `rgb(${shade + 6}, ${shade + 1}, ${shade - 2})`;
        ctx.fillRect(x + 2, y + 2, tile - 4, tile - 4);
        ctx.strokeStyle = 'rgba(212, 162, 67, 0.24)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 5, y + 5, tile - 10, tile - 10);
      }
    }
    // Decorative batik diamond center motif
    ctx.strokeStyle = 'rgba(212, 162, 67, 0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(size / 2, 32);
    ctx.lineTo(size - 32, size / 2);
    ctx.lineTo(size / 2, size - 32);
    ctx.lineTo(32, size / 2);
    ctx.closePath();
    ctx.stroke();
  } else if (biomeId === 'benteng_kolonial') {
    ctx.fillStyle = '#3f3834';
    ctx.fillRect(0, 0, size, size);
    for (let row = 0; row < 16; row++) {
      const y = row * 32;
      const offset = row % 2 === 0 ? 0 : 32;
      for (let col = -1; col < 9; col++) {
        const x = col * 64 + offset;
        const warm = rand() > 0.72;
        ctx.fillStyle = warm
          ? `rgb(${98 + Math.floor(rand() * 24)}, ${60 + Math.floor(rand() * 18)}, ${46 + Math.floor(rand() * 14)})`
          : `rgb(${68 + Math.floor(rand() * 22)}, ${61 + Math.floor(rand() * 18)}, ${56 + Math.floor(rand() * 16)})`;
        ctx.fillRect(x + 2, y + 2, 60, 28);
      }
    }
  } else if (biomeId === 'pesisir_jawa') {
    ctx.fillStyle = '#6b5a44';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 650; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 4 + rand() * 16;
      ctx.fillStyle =
        rand() > 0.45
          ? `rgba(128, 108, 78, ${0.18 + rand() * 0.16})`
          : `rgba(60, 56, 52, ${0.14 + rand() * 0.14})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (biomeId === 'desa_gunung') {
    ctx.fillStyle = '#4f6636';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 420; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const w = 12 + rand() * 34;
      const h = 6 + rand() * 14;
      ctx.fillStyle =
        rand() > 0.3
          ? `rgba(102, 134, 62, ${0.22 + rand() * 0.18})`
          : `rgba(124, 98, 66, ${0.2 + rand() * 0.2})`;
      ctx.fillRect(x, y, w, h);
    }
  } else {
    // hutan_jati
    ctx.fillStyle = '#414a2f';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 500; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 6 + rand() * 20;
      ctx.fillStyle =
        rand() > 0.45
          ? `rgba(104, 82, 50, ${0.2 + rand() * 0.22})`
          : `rgba(54, 78, 42, ${0.22 + rand() * 0.18})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // scattered stone slabs
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = 'rgba(116, 108, 92, 0.32)';
      ctx.fillRect(rand() * size, rand() * size, 26 + rand() * 24, 18 + rand() * 18);
    }
  }

  const tex = configureColorTex(new THREE.CanvasTexture(canvas), maxAniso, 10);
  textureCache.set(key, tex);
  return tex;
}

export function createArenaRingTexture(): THREE.CanvasTexture {
  const key = 'arena_ring';
  const existing = textureCache.get(key) as THREE.CanvasTexture | undefined;
  if (existing) return existing;

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;

  ctx.clearRect(0, 0, size, size);
  ctx.strokeStyle = 'rgba(212, 162, 67, 0.34)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(c, c, c - 14, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(143, 29, 38, 0.26)';
  ctx.lineWidth = 4;
  ctx.setLineDash([18, 12]);
  ctx.beginPath();
  ctx.arc(c, c, c - 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Compass rose ticks (4 cardinal points)
  ctx.strokeStyle = 'rgba(240, 201, 111, 0.42)';
  ctx.lineWidth = 5;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(a) * (c - 64), c + Math.sin(a) * (c - 64));
    ctx.lineTo(c + Math.cos(a) * (c - 18), c + Math.sin(a) * (c - 18));
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.sharedCache = true;
  textureCache.set(key, tex);
  return tex;
}

export function createBatikTexture(primaryHex: string, accentHex: string): THREE.CanvasTexture {
  const key = `batik_${primaryHex}_${accentHex}`;
  const existing = textureCache.get(key) as THREE.CanvasTexture | undefined;
  if (existing) return existing;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 3;
  ctx.globalAlpha = 0.7;
  for (let i = -size; i < size * 2; i += 24) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + size, size);
    ctx.stroke();
  }
  ctx.globalAlpha = 0.45;
  for (let y = 12; y < size; y += 24) {
    for (let x = 12; x < size; x += 24) {
      ctx.fillStyle = accentHex;
      ctx.beginPath();
      ctx.arc(x, y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.userData.sharedCache = true;
  textureCache.set(key, tex);
  return tex;
}

export function createSkyDomeTexture(topHex: number, horizonHex: number): THREE.CanvasTexture {
  const key = `sky_${topHex.toString(16)}_${horizonHex.toString(16)}`;
  const existing = textureCache.get(key) as THREE.CanvasTexture | undefined;
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const top = '#' + topHex.toString(16).padStart(6, '0');
  const hor = '#' + horizonHex.toString(16).padStart(6, '0');
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, top);
  grad.addColorStop(0.55, hor);
  grad.addColorStop(1, hor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.sharedCache = true;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Tekstur Batik Parang emas ringan (128x128) di atas dasar biru tua untuk bagian bawah jubah Kilat Jaya.
 */
export function createParangBatikTexture(bgHex = '#152242', goldHex = '#d4af37'): THREE.CanvasTexture {
  const key = `parang_${bgHex}_${goldHex}`;
  const existing = textureCache.get(key) as THREE.CanvasTexture | undefined;
  if (existing) return existing;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, size, size);

  // Lis garis emas tipis atas & bawah pita parang
  ctx.fillStyle = goldHex;
  ctx.fillRect(0, 8, size, 6);
  ctx.fillRect(0, size - 14, size, 7);

  // Gelombang parang S-curve diagonal + mlinjon (titik permata di sela parang)
  ctx.strokeStyle = goldHex;
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  for (let x = -32; x < size + 32; x += 26) {
    ctx.beginPath();
    ctx.moveTo(x, 26);
    ctx.bezierCurveTo(x + 16, 28, x + 2, 68, x + 18, 78);
    ctx.bezierCurveTo(x + 30, 86, x + 14, 102, x + 28, 104);
    ctx.stroke();

    // Titik mlinjon emas di sela motif
    ctx.fillStyle = '#f3d97c';
    ctx.beginPath();
    ctx.arc(x + 13, 46, 3.2, 0, Math.PI * 2);
    ctx.arc(x + 7, 88, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.userData.sharedCache = true;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Tekstur kain sarung batik garis biru-emas ringan (128x128) untuk pinggang Kilat Jaya.
 */
export function createStripedSarungTexture(blueHex = '#1a2c64', goldHex = '#d4af37'): THREE.CanvasTexture {
  const key = `sarung_stripe_${blueHex}_${goldHex}`;
  const existing = textureCache.get(key) as THREE.CanvasTexture | undefined;
  if (existing) return existing;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = blueHex;
  ctx.fillRect(0, 0, size, size);

  // Garis-garis emas horizontal dengan variasi ketebalan + bayangan lipatan kain
  const stripes = [12, 28, 44, 60, 76, 92];
  for (let i = 0; i < stripes.length; i++) {
    const y = stripes[i];
    ctx.fillStyle = i % 2 === 0 ? goldHex : '#e6c667';
    ctx.fillRect(0, y, size, 5);
    ctx.fillStyle = 'rgba(8, 12, 28, 0.35)';
    ctx.fillRect(0, y + 6, size, 3);
  }

  // Lis tepi bawah emas krem berlapis seperti pada ilustrasi
  ctx.fillStyle = '#e8cf7a';
  ctx.fillRect(0, size - 16, size, 10);
  ctx.fillStyle = '#0e1733';
  ctx.fillRect(0, size - 6, size, 6);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.userData.sharedCache = true;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Tekstur kain sarung batik garis ungu-emas bergelombang ringan (128x128) untuk Karsa Bayangan.
 */
export function createKarsaSarungTexture(purpleHex = '#2c1644', goldHex = '#e8c456'): THREE.CanvasTexture {
  const key = `karsa_sarung_${purpleHex}_${goldHex}`;
  const existing = textureCache.get(key) as THREE.CanvasTexture | undefined;
  if (existing) return existing;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = purpleHex;
  ctx.fillRect(0, 0, size, size);

  // Bayangan lipatan kain vertikal halus
  for (let x = 0; x < size; x += 28) {
    ctx.fillStyle = 'rgba(10, 4, 20, 0.28)';
    ctx.fillRect(x, 0, 8, size);
  }

  // Garis batik emas bergelombang horizontal seperti pada referensi
  const rows = [14, 29, 44, 59, 74, 89, 102];
  ctx.lineCap = 'round';
  for (let i = 0; i < rows.length; i++) {
    const baseY = rows[i];
    ctx.strokeStyle = i % 2 === 0 ? goldHex : '#f3d87a';
    ctx.lineWidth = i % 2 === 0 ? 4.5 : 3.5;
    ctx.beginPath();
    for (let x = 0; x <= size; x += 16) {
      const wy = baseY + Math.sin((x / size) * Math.PI * 4 + i * 1.1) * 2.5;
      if (x === 0) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();
  }

  // Lis tepi bawah emas rapi
  ctx.fillStyle = goldHex;
  ctx.fillRect(0, size - 14, size, 9);
  ctx.fillStyle = '#140822';
  ctx.fillRect(0, size - 5, size, 5);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.userData.sharedCache = true;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Tekstur gagang kunai bertuliskan aksen rune/aksara gelap di atas balutan krem-emas (64x64).
 */
export function createKunaiRuneGripTexture(): THREE.CanvasTexture {
  const key = 'kunai_rune_grip';
  const existing = textureCache.get(key) as THREE.CanvasTexture | undefined;
  if (existing) return existing;

  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#e5cb83';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#3b2b18';
  ctx.lineWidth = 3;
  // Dua pita ujung gagang
  ctx.strokeRect(2, 2, size - 4, size - 4);

  // Goresan rune aksara vertikal di sepanjang gagang
  const glyphs = [12, 24, 38, 50];
  for (let i = 0; i < glyphs.length; i++) {
    const x = glyphs[i];
    ctx.beginPath();
    ctx.moveTo(x, 16);
    ctx.lineTo(x, 48);
    ctx.moveTo(x - 4, 24 + (i % 2) * 8);
    ctx.lineTo(x + 4, 20 + (i % 2) * 10);
    ctx.moveTo(x - 3, 40);
    ctx.lineTo(x + 4, 38);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.sharedCache = true;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Tekstur wajah anime Choji-style untuk Raksa Agung (256x256):
 * alis tebal menukik tajam, mata tegas berpupil gelap, mulut serius/cemberut,
 * serta tanda spiral merah khas di kedua pipi.
 */
export function createRaksaFaceTexture(baseSkinHex = '#9e623d'): THREE.CanvasTexture {
  const key = `face_raksa_${baseSkinHex}`;
  const existing = textureCache.get(key) as THREE.CanvasTexture | undefined;
  if (existing) return existing;

  const s = 256;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d')!;

  // Base warm skin with subtle center highlight matching reference mockup
  ctx.fillStyle = baseSkinHex;
  ctx.fillRect(0, 0, s, s);
  const grad = ctx.createRadialGradient(s * 0.5, s * 0.48, s * 0.08, s * 0.5, s * 0.5, s * 0.58);
  grad.addColorStop(0, '#d8a67d');
  grad.addColorStop(0.62, '#c58a5f');
  grad.addColorStop(1, baseSkinHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);

  // Subtle shadow under forehead headband & jawline
  const topShadow = ctx.createLinearGradient(0, 48, 0, 96);
  topShadow.addColorStop(0, 'rgba(60, 26, 12, 0.36)');
  topShadow.addColorStop(1, 'rgba(60, 26, 12, 0)');
  ctx.fillStyle = topShadow;
  ctx.fillRect(0, 48, s, 48);

  const chinShadow = ctx.createLinearGradient(0, 212, 0, 256);
  chinShadow.addColorStop(0, 'rgba(60, 26, 12, 0)');
  chinShadow.addColorStop(1, 'rgba(60, 26, 12, 0.28)');
  ctx.fillStyle = chinShadow;
  ctx.fillRect(0, 212, s, 44);

  // Red cheek spirals (tanda spiral merah khas di kedua pipi)
  const drawSpiral = (cx: number, cy: number, dir: 1 | -1) => {
    ctx.save();
    ctx.lineCap = 'round';
    // Soft pale outer halo for crisp readability over warm skin
    ctx.strokeStyle = 'rgba(255, 224, 198, 0.5)';
    ctx.lineWidth = 8.5;
    ctx.beginPath();
    const turns = 2.6;
    const steps = 64;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const a = dir * t * Math.PI * 2 * turns - Math.PI * 0.3;
      const r = 2.5 + t * 24;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.restore();
  };
  drawSpiral(46, 168, 1);
  drawSpiral(s - 46, 168, -1);

  // Determined anime eyes
  const drawEye = (cx: number, cy: number, side: -1 | 1) => {
    ctx.save();
    ctx.translate(cx, cy);

    // Sclera
    ctx.fillStyle = '#fbf7f2';
    ctx.beginPath();
    ctx.moveTo(-26, -6 + side * -4);
    ctx.quadraticCurveTo(0, -16, 26, -4 + side * 4);
    ctx.lineTo(23, 10 + side * 2);
    ctx.quadraticCurveTo(0, 14, -23, 9 + side * -2);
    ctx.closePath();
    ctx.fill();

    // Iris + dark pupil
    ctx.save();
    ctx.clip();
    const irisGrad = ctx.createRadialGradient(0, 0, 2, 0, 2, 12);
    irisGrad.addColorStop(0, '#0f0906');
    irisGrad.addColorStop(0.5, '#3b1e0e');
    irisGrad.addColorStop(1, '#1d0d06');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.arc(side * -1, 1, 11, 0, Math.PI * 2);
    ctx.fill();

    // Crisp catchlight glint
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(side * -4.5, -3.5, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Upper thick ink lash line & subtle lower lid
    ctx.strokeStyle = '#1e1008';
    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-27, -5 + side * -4);
    ctx.quadraticCurveTo(0, -17, 27, -3 + side * 4);
    ctx.stroke();

    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-20, 11 + side * -1.5);
    ctx.quadraticCurveTo(0, 14, 20, 11 + side * 1.5);
    ctx.stroke();

    ctx.restore();
  };
  drawEye(84, 122, -1);
  drawEye(s - 84, 122, 1);

  // Thick sharply-angled dark-brown eyebrows sloping inward
  const drawBrow = (side: -1 | 1) => {
    ctx.fillStyle = '#472512';
    ctx.strokeStyle = '#241106';
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (side === -1) {
      ctx.moveTo(50, 86);
      ctx.lineTo(116, 102);
      ctx.lineTo(113, 113);
      ctx.lineTo(50, 99);
    } else {
      ctx.moveTo(s - 50, 86);
      ctx.lineTo(s - 116, 102);
      ctx.lineTo(s - 113, 113);
      ctx.lineTo(s - 50, 99);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };
  drawBrow(-1);
  drawBrow(1);

  // Fierce brow furrow crease between eyes
  ctx.strokeStyle = 'rgba(72, 34, 16, 0.58)';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(120, 104);
  ctx.lineTo(124, 117);
  ctx.moveTo(136, 104);
  ctx.lineTo(132, 117);
  ctx.stroke();

  // Nose bridge & soft underside shadow
  ctx.fillStyle = 'rgba(92, 46, 22, 0.34)';
  ctx.beginPath();
  ctx.moveTo(120, 156);
  ctx.lineTo(136, 156);
  ctx.lineTo(128, 165);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#5c2e16';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(118, 156);
  ctx.quadraticCurveTo(128, 162, 138, 156);
  ctx.stroke();

  // Serious frowning mouth (cemberut)
  ctx.strokeStyle = '#3d1c0c';
  ctx.lineWidth = 4.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(100, 194);
  ctx.quadraticCurveTo(128, 183, 156, 194);
  ctx.stroke();

  // Subtle lower lip/chin crease
  ctx.strokeStyle = 'rgba(72, 34, 16, 0.42)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(114, 206);
  ctx.quadraticCurveTo(128, 209, 142, 206);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.sharedCache = true;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Tekstur wajah anime Madara-style untuk Raden Agni (256x256):
 * alis tajam, seringai percaya diri (smirk tipis), mata kanan merah-oranye bara
 * dan mata kiri ungu Rinnegan konsentris beserta emissiveMap agar mata menyala halus.
 */
export function createAgniFaceTextures(baseSkinHex = '#c28e64'): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} {
  const keyMap = `face_agni_map_${baseSkinHex}`;
  const keyEm = `face_agni_em_${baseSkinHex}`;
  const existingMap = textureCache.get(keyMap) as THREE.CanvasTexture | undefined;
  const existingEm = textureCache.get(keyEm) as THREE.CanvasTexture | undefined;
  if (existingMap && existingEm) {
    return { map: existingMap, emissiveMap: existingEm };
  }

  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;

  const emCanvas = document.createElement('canvas');
  emCanvas.width = s;
  emCanvas.height = s;
  const ectx = emCanvas.getContext('2d')!;
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, s, s);

  // Warm Javanese skin gradient
  ctx.fillStyle = baseSkinHex;
  ctx.fillRect(0, 0, s, s);
  const grad = ctx.createRadialGradient(s * 0.5, s * 0.5, s * 0.08, s * 0.5, s * 0.5, s * 0.58);
  grad.addColorStop(0, '#e3b690');
  grad.addColorStop(0.65, '#cfa078');
  grad.addColorStop(1, baseSkinHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);

  // Dramatic upper shadow beneath udheng & bangs
  const topShadow = ctx.createLinearGradient(0, 38, 0, 98);
  topShadow.addColorStop(0, 'rgba(38, 16, 12, 0.45)');
  topShadow.addColorStop(1, 'rgba(38, 16, 12, 0)');
  ctx.fillStyle = topShadow;
  ctx.fillRect(0, 38, s, 60);

  // Subtle side framing shadows
  const leftSh = ctx.createLinearGradient(0, 0, 34, 0);
  leftSh.addColorStop(0, 'rgba(38, 16, 12, 0.25)');
  leftSh.addColorStop(1, 'rgba(38, 16, 12, 0)');
  ctx.fillStyle = leftSh;
  ctx.fillRect(0, 0, 34, s);

  const rightSh = ctx.createLinearGradient(s, 0, s - 34, 0);
  rightSh.addColorStop(0, 'rgba(38, 16, 12, 0.25)');
  rightSh.addColorStop(1, 'rgba(38, 16, 12, 0)');
  ctx.fillStyle = rightSh;
  ctx.fillRect(s - 34, 0, 34, s);

  // Viewer's LEFT eye (character's right eye): glowing fiery red-orange ember eye
  const drawFireEye = (cx: number, cy: number) => {
    ctx.save();
    ctx.translate(cx, cy);

    // Eye sclera path
    const definePath = (g: CanvasRenderingContext2D) => {
      g.beginPath();
      g.moveTo(-29, -8);
      g.quadraticCurveTo(-2, -19, 27, -2);
      g.lineTo(24, 11);
      g.quadraticCurveTo(-2, 16, -24, 8);
      g.closePath();
    };

    ctx.fillStyle = '#fff1eb';
    definePath(ctx);
    ctx.fill();

    ctx.save();
    definePath(ctx);
    ctx.clip();
    const fireIris = ctx.createRadialGradient(1, 2, 2, 1, 2, 15);
    fireIris.addColorStop(0, '#1a0404');
    fireIris.addColorStop(0.26, '#fb923c');
    fireIris.addColorStop(0.62, '#ef4444');
    fireIris.addColorStop(1, '#7f1d1d');
    ctx.fillStyle = fireIris;
    ctx.beginPath();
    ctx.arc(1, 2, 14.5, 0, Math.PI * 2);
    ctx.fill();

    // Thin dark ring inside fire iris
    ctx.strokeStyle = 'rgba(26, 4, 4, 0.65)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(1, 2, 9.2, 0, Math.PI * 2);
    ctx.stroke();

    // Catchlight
    ctx.fillStyle = '#fff7ed';
    ctx.beginPath();
    ctx.arc(-4.5, -3.5, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Emissive map copy (only glowing ember iris)
    ectx.save();
    ectx.translate(cx, cy);
    definePath(ectx);
    ectx.clip();
    const emFire = ectx.createRadialGradient(1, 2, 2, 1, 2, 15);
    emFire.addColorStop(0, '#000000');
    emFire.addColorStop(0.25, '#f97316');
    emFire.addColorStop(0.65, '#ef4444');
    emFire.addColorStop(1, '#7f1d1d');
    ectx.fillStyle = emFire;
    ectx.beginPath();
    ectx.arc(1, 2, 14.5, 0, Math.PI * 2);
    ectx.fill();
    ectx.restore();

    // Sharp winged upper & lower ink lines
    ctx.strokeStyle = '#0f0b12';
    ctx.lineWidth = 5.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-31, -8);
    ctx.quadraticCurveTo(-2, -20, 29, -1);
    ctx.stroke();
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-21, 9);
    ctx.quadraticCurveTo(-1, 15, 22, 11);
    ctx.stroke();
    ctx.restore();
  };

  // Viewer's RIGHT eye (character's left eye): glowing purple concentric Rinnegan
  const drawRinneganEye = (cx: number, cy: number) => {
    ctx.save();
    ctx.translate(cx, cy);

    const definePath = (g: CanvasRenderingContext2D) => {
      g.beginPath();
      g.moveTo(-27, -2);
      g.quadraticCurveTo(2, -19, 29, -8);
      g.lineTo(24, 8);
      g.quadraticCurveTo(2, 16, -24, 11);
      g.closePath();
    };

    ctx.fillStyle = '#ede9fe';
    definePath(ctx);
    ctx.fill();

    const paintRings = (g: CanvasRenderingContext2D, base: string, ringCol: string, isEmissive: boolean) => {
      g.save();
      definePath(g);
      g.clip();
      const rg = g.createRadialGradient(-1, 2, 2, -1, 2, 18);
      rg.addColorStop(0, isEmissive ? '#e9d5ff' : '#d8b4fe');
      rg.addColorStop(0.55, base);
      rg.addColorStop(1, '#581c87');
      g.fillStyle = rg;
      g.beginPath();
      g.arc(-1, 2, 24, 0, Math.PI * 2);
      g.fill();

      g.strokeStyle = ringCol;
      g.lineWidth = isEmissive ? 2 : 1.9;
      for (const r of [6, 11, 16, 21]) {
        g.beginPath();
        g.arc(-1, 2, r, 0, Math.PI * 2);
        g.stroke();
      }
      g.fillStyle = '#1e0b36';
      g.beginPath();
      g.arc(-1, 2, 2.8, 0, Math.PI * 2);
      g.fill();

      if (!isEmissive) {
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.arc(-5, -3.5, 2.8, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    };

    paintRings(ctx, '#a855f7', '#3b0764', false);
    ectx.save();
    ectx.translate(cx, cy);
    paintRings(ectx, '#9333ea', '#12031f', true);
    ectx.restore();

    ctx.strokeStyle = '#0f0b12';
    ctx.lineWidth = 5.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-29, -1);
    ctx.quadraticCurveTo(2, -20, 31, -8);
    ctx.stroke();
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-22, 11);
    ctx.quadraticCurveTo(1, 15, 21, 9);
    ctx.stroke();
    ctx.restore();
  };

  drawFireEye(82, 118);
  drawRinneganEye(s - 82, 118);

  // Sharp confident angled black eyebrows
  const drawBrow = (side: -1 | 1) => {
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    if (side === -1) {
      ctx.moveTo(48, 86);
      ctx.lineTo(116, 102);
      ctx.lineTo(112, 109);
      ctx.lineTo(48, 95);
    } else {
      ctx.moveTo(s - 48, 86);
      ctx.lineTo(s - 116, 102);
      ctx.lineTo(s - 112, 109);
      ctx.lineTo(s - 48, 95);
    }
    ctx.closePath();
    ctx.fill();
  };
  drawBrow(-1);
  drawBrow(1);

  // Subtle under-eye intensity lines (classic Madara sharp gaze)
  ctx.strokeStyle = 'rgba(58, 28, 20, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(64, 140);
  ctx.lineTo(94, 142);
  ctx.moveTo(s - 64, 140);
  ctx.lineTo(s - 94, 142);
  ctx.stroke();

  // Sharp anime nose bridge & shadow
  ctx.fillStyle = 'rgba(84, 42, 26, 0.34)';
  ctx.beginPath();
  ctx.moveTo(126, 126);
  ctx.lineTo(132, 154);
  ctx.lineTo(120, 156);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#3b1e14';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(122, 156);
  ctx.lineTo(133, 154);
  ctx.stroke();

  // Confident asymmetric anime smirk (seringai tipis percaya diri)
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#1e0e0a';
  ctx.lineWidth = 3.2;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(96, 192);
  ctx.quadraticCurveTo(132, 193, 162, 180);
  ctx.quadraticCurveTo(148, 202, 120, 202);
  ctx.quadraticCurveTo(104, 201, 96, 192);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner smirk teeth line
  ctx.strokeStyle = '#3b1e14';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(102, 195);
  ctx.quadraticCurveTo(131, 194, 156, 185);
  ctx.stroke();

  // Subtle chin crease
  ctx.strokeStyle = 'rgba(64, 30, 18, 0.46)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(118, 214);
  ctx.quadraticCurveTo(130, 216, 142, 213);
  ctx.stroke();

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.userData.sharedCache = true;

  const emissiveMap = new THREE.CanvasTexture(emCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.userData.sharedCache = true;

  textureCache.set(keyMap, map);
  textureCache.set(keyEm, emissiveMap);
  return { map, emissiveMap };
}

/**
 * Tekstur wajah anime Gaara-style untuk Ki Bima Bhumi (256x256):
 * lingkaran mata gelap tegas khas Gaara, alis datar tajam, mata hijau-abu/gelap fokus,
 * dan ekspresi wajah tenang/serius.
 */
export function createBimaFaceTexture(baseSkinHex = '#b68158'): THREE.CanvasTexture {
  const key = `face_bima_${baseSkinHex}`;
  const existing = textureCache.get(key) as THREE.CanvasTexture | undefined;
  if (existing) return existing;

  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;

  // Warm Javanese skin gradient (calm stoic tone)
  ctx.fillStyle = baseSkinHex;
  ctx.fillRect(0, 0, s, s);
  const grad = ctx.createRadialGradient(s * 0.5, s * 0.52, s * 0.08, s * 0.5, s * 0.5, s * 0.58);
  grad.addColorStop(0, '#d9ab84');
  grad.addColorStop(0.65, '#c4916a');
  grad.addColorStop(1, baseSkinHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);

  // Subtle shadow beneath udheng & spiky black hair
  const topShadow = ctx.createLinearGradient(0, 32, 0, 96);
  topShadow.addColorStop(0, 'rgba(28, 18, 14, 0.42)');
  topShadow.addColorStop(1, 'rgba(28, 18, 14, 0)');
  ctx.fillStyle = topShadow;
  ctx.fillRect(0, 32, s, 64);

  // Soft cheek/jaw framing shading
  const leftSh = ctx.createLinearGradient(0, 0, 36, 0);
  leftSh.addColorStop(0, 'rgba(34, 20, 14, 0.24)');
  leftSh.addColorStop(1, 'rgba(34, 20, 14, 0)');
  ctx.fillStyle = leftSh;
  ctx.fillRect(0, 0, 36, s);

  const rightSh = ctx.createLinearGradient(s, 0, s - 36, 0);
  rightSh.addColorStop(0, 'rgba(34, 20, 14, 0.24)');
  rightSh.addColorStop(1, 'rgba(34, 20, 14, 0)');
  ctx.fillStyle = rightSh;
  ctx.fillRect(s - 36, 0, 36, s);

  // Signature Gaara dark ringed eyes + focused muted teal-slate iris
  const drawGaaraEye = (cx: number, cy: number, side: -1 | 1) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(side === 1 ? -1 : 1, 1);

    // Smoky dark charcoal ring encircling the whole eye
    const halo = ctx.createRadialGradient(0, 2, 16, 0, 2, 39);
    halo.addColorStop(0, 'rgba(15, 20, 24, 0.88)');
    halo.addColorStop(0.6, 'rgba(20, 24, 28, 0.56)');
    halo.addColorStop(1, 'rgba(20, 24, 28, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.ellipse(0, 2, 38, 25, 0.04, 0, Math.PI * 2);
    ctx.fill();

    // Thick dark liner band (crisp Gaara silhouette)
    const definePath = () => {
      ctx.beginPath();
      ctx.moveTo(-28, -5);
      ctx.quadraticCurveTo(-1, -17, 26, -4);
      ctx.lineTo(23, 10);
      ctx.quadraticCurveTo(-1, 16, -24, 9);
      ctx.closePath();
    };

    ctx.strokeStyle = '#0c0f12';
    ctx.lineWidth = 11;
    ctx.lineJoin = 'round';
    definePath();
    ctx.stroke();

    // Off-white calm sclera
    ctx.fillStyle = '#eef2f3';
    definePath();
    ctx.fill();

    // Focused green-gray / slate-dark iris
    ctx.save();
    definePath();
    ctx.clip();
    const irisGrad = ctx.createRadialGradient(1, 2, 1.5, 1, 2, 11.5);
    irisGrad.addColorStop(0, '#6a968b');
    irisGrad.addColorStop(0.55, '#43615b');
    irisGrad.addColorStop(1, '#1e2c2e');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.arc(1, 2, 10.5, 0, Math.PI * 2);
    ctx.fill();

    // Fine dark outer iris ring
    ctx.strokeStyle = '#11181c';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(1, 2, 10.2, 0, Math.PI * 2);
    ctx.stroke();

    // Small composed pupil
    ctx.fillStyle = '#0b1012';
    ctx.beginPath();
    ctx.arc(1, 2, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Crisp subtle catchlight
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(-2.5, -1.8, 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Sharp outer ink border
    ctx.strokeStyle = '#090b0d';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-29, -5);
    ctx.quadraticCurveTo(-1, -18, 27, -4);
    ctx.stroke();

    ctx.restore();
  };

  drawGaaraEye(82, 122, -1);
  drawGaaraEye(s - 82, 122, 1);

  // Flat, sharp, focused dark eyebrows
  const drawBrow = (side: -1 | 1) => {
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    if (side === -1) {
      ctx.moveTo(45, 92);
      ctx.lineTo(114, 96);
      ctx.lineTo(111, 103);
      ctx.lineTo(47, 99);
    } else {
      ctx.moveTo(s - 45, 92);
      ctx.lineTo(s - 114, 96);
      ctx.lineTo(s - 111, 103);
      ctx.lineTo(s - 47, 99);
    }
    ctx.closePath();
    ctx.fill();
  };
  drawBrow(-1);
  drawBrow(1);

  // Subtle calm nose bridge
  ctx.fillStyle = 'rgba(72, 42, 24, 0.28)';
  ctx.beginPath();
  ctx.moveTo(126, 126);
  ctx.lineTo(131, 158);
  ctx.lineTo(120, 159);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#472a18';
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(121, 160);
  ctx.lineTo(132, 159);
  ctx.stroke();

  // Stoic, calm closed mouth line
  ctx.strokeStyle = '#2d1a10';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(108, 193);
  ctx.quadraticCurveTo(128, 190, 148, 193);
  ctx.stroke();

  // Minimal chin shadow
  ctx.strokeStyle = 'rgba(58, 30, 18, 0.36)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(118, 211);
  ctx.quadraticCurveTo(128, 213, 138, 211);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.sharedCache = true;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Tekstur wajah anime Suigetsu-style untuk Sari Tirta (256x256):
 * mata ungu terang menyala (via emissiveMap), alis percaya diri agak menukik,
 * dan seringai lebar bergigi runcing (shark teeth smirk).
 */
export function createTirtaFaceTextures(baseSkinHex = '#d0a17c'): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} {
  const keyMap = `face_tirta_map_${baseSkinHex}`;
  const keyEm = `face_tirta_em_${baseSkinHex}`;
  const existingMap = textureCache.get(keyMap) as THREE.CanvasTexture | undefined;
  const existingEm = textureCache.get(keyEm) as THREE.CanvasTexture | undefined;
  if (existingMap && existingEm) {
    return { map: existingMap, emissiveMap: existingEm };
  }

  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;

  const emCanvas = document.createElement('canvas');
  emCanvas.width = s;
  emCanvas.height = s;
  const ectx = emCanvas.getContext('2d')!;
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, s, s);

  // Smooth Javanese coastal skin tone
  ctx.fillStyle = baseSkinHex;
  ctx.fillRect(0, 0, s, s);
  const grad = ctx.createRadialGradient(s * 0.5, s * 0.48, s * 0.08, s * 0.5, s * 0.5, s * 0.58);
  grad.addColorStop(0, '#ecc7a8');
  grad.addColorStop(0.65, '#dab08c');
  grad.addColorStop(1, baseSkinHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);

  // Soft cool upper shadow beneath silver-ice hair bangs & navy-gold udheng
  const topShadow = ctx.createLinearGradient(0, 32, 0, 96);
  topShadow.addColorStop(0, 'rgba(30, 41, 59, 0.34)');
  topShadow.addColorStop(1, 'rgba(30, 41, 59, 0)');
  ctx.fillStyle = topShadow;
  ctx.fillRect(0, 32, s, 64);

  // Subtle side framing shadows
  const leftSh = ctx.createLinearGradient(0, 0, 30, 0);
  leftSh.addColorStop(0, 'rgba(30, 41, 59, 0.18)');
  leftSh.addColorStop(1, 'rgba(30, 41, 59, 0)');
  ctx.fillStyle = leftSh;
  ctx.fillRect(0, 0, 30, s);

  const rightSh = ctx.createLinearGradient(s, 0, s - 30, 0);
  rightSh.addColorStop(0, 'rgba(30, 41, 59, 0.18)');
  rightSh.addColorStop(1, 'rgba(30, 41, 59, 0)');
  ctx.fillStyle = rightSh;
  ctx.fillRect(s - 30, 0, 30, s);

  // Sharp glowing bright purple eyes (#A855F7)
  const drawPurpleEye = (cx: number, cy: number, side: -1 | 1) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(side === 1 ? -1 : 1, 1);

    const definePath = (g: CanvasRenderingContext2D) => {
      g.beginPath();
      g.moveTo(-29, -8);
      g.quadraticCurveTo(-2, -20, 27, -2);
      g.lineTo(24, 12);
      g.quadraticCurveTo(-1, 19, -24, 10);
      g.closePath();
    };

    ctx.fillStyle = '#faf5ff';
    definePath(ctx);
    ctx.fill();

    ctx.save();
    definePath(ctx);
    ctx.clip();
    const iris = ctx.createRadialGradient(1, 2, 2, 1, 2, 15.5);
    iris.addColorStop(0, '#f3e8ff');
    iris.addColorStop(0.28, '#c084fc');
    iris.addColorStop(0.68, '#a855f7');
    iris.addColorStop(1, '#581c87');
    ctx.fillStyle = iris;
    ctx.beginPath();
    ctx.arc(1, 2, 14.5, 0, Math.PI * 2);
    ctx.fill();

    // Inner violet ring & small sharp pupil
    ctx.strokeStyle = 'rgba(59, 7, 100, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(1, 2, 10, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#2e1065';
    ctx.beginPath();
    ctx.arc(1, 2, 4.2, 0, Math.PI * 2);
    ctx.fill();

    // Bright anime catchlights
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-4.5, -3.5, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(5.5, 5.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Emissive map copy for glowing purple iris
    ectx.save();
    ectx.translate(cx, cy);
    ectx.scale(side === 1 ? -1 : 1, 1);
    definePath(ectx);
    ectx.clip();
    const emGrad = ectx.createRadialGradient(1, 2, 1.5, 1, 2, 15.5);
    emGrad.addColorStop(0, '#e9d5ff');
    emGrad.addColorStop(0.35, '#c084fc');
    emGrad.addColorStop(0.75, '#a855f7');
    emGrad.addColorStop(1, '#581c87');
    ectx.fillStyle = emGrad;
    ectx.beginPath();
    ectx.arc(1, 2, 15, 0, Math.PI * 2);
    ectx.fill();
    ectx.restore();

    // Sleek dark upper & lower lash lines
    ctx.strokeStyle = '#1e1b2e';
    ctx.lineWidth = 5.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-31, -8);
    ctx.quadraticCurveTo(-2, -21, 29, -1);
    ctx.stroke();
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-21, 10);
    ctx.quadraticCurveTo(-1, 17, 22, 11);
    ctx.stroke();

    ctx.restore();
  };

  drawPurpleEye(82, 118, -1);
  drawPurpleEye(s - 82, 118, 1);

  // Confident slightly angled silver-slate eyebrows
  const drawBrow = (side: -1 | 1) => {
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    if (side === -1) {
      ctx.moveTo(46, 86);
      ctx.lineTo(116, 100);
      ctx.lineTo(113, 106);
      ctx.lineTo(48, 93);
    } else {
      ctx.moveTo(s - 46, 86);
      ctx.lineTo(s - 116, 100);
      ctx.lineTo(s - 113, 106);
      ctx.lineTo(s - 48, 93);
    }
    ctx.closePath();
    ctx.fill();
  };
  drawBrow(-1);
  drawBrow(1);

  // Cute sharp anime nose
  ctx.strokeStyle = 'rgba(84, 52, 36, 0.55)';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(123, 152);
  ctx.lineTo(132, 150);
  ctx.stroke();

  // Signature Suigetsu sharp shark-teeth smirk (seringai bergigi runcing)
  ctx.save();
  const defineGrin = () => {
    ctx.beginPath();
    ctx.moveTo(86, 188);
    ctx.quadraticCurveTo(130, 194, 172, 176);
    ctx.quadraticCurveTo(164, 211, 128, 212);
    ctx.quadraticCurveTo(96, 211, 86, 188);
    ctx.closePath();
  };

  ctx.fillStyle = '#3b0724';
  defineGrin();
  ctx.fill();

  ctx.save();
  defineGrin();
  ctx.clip();

  // Upper sharp triangular shark teeth
  ctx.fillStyle = '#ffffff';
  const upperTeethX = [86, 98, 111, 124, 137, 150, 162, 174];
  ctx.beginPath();
  ctx.moveTo(84, 174);
  for (let i = 0; i < upperTeethX.length - 1; i++) {
    const x0 = upperTeethX[i];
    const x1 = upperTeethX[i + 1];
    const xm = (x0 + x1) * 0.5;
    const tipY = 197 + Math.sin(i * 0.45) * 2 - i * 1.1;
    ctx.lineTo(x0, 184 - i * 0.8);
    ctx.lineTo(xm, tipY);
  }
  ctx.lineTo(176, 172);
  ctx.closePath();
  ctx.fill();

  // Lower row subtle shark teeth
  const lowerTeethX = [94, 107, 120, 133, 146, 159];
  ctx.beginPath();
  ctx.moveTo(92, 216);
  for (let i = 0; i < lowerTeethX.length - 1; i++) {
    const x0 = lowerTeethX[i];
    const x1 = lowerTeethX[i + 1];
    const xm = (x0 + x1) * 0.5;
    const tipY = 200 - Math.sin(i * 0.4) * 2 - i * 1.2;
    ctx.lineTo(x0, 211 - i * 1.0);
    ctx.lineTo(xm, tipY);
  }
  ctx.lineTo(164, 206);
  ctx.closePath();
  ctx.fill();

  // Tooth divider ink ticks
  ctx.strokeStyle = 'rgba(30, 14, 24, 0.35)';
  ctx.lineWidth = 1.4;
  for (const tx of [104, 117, 130, 143, 156]) {
    ctx.beginPath();
    ctx.moveTo(tx, 184);
    ctx.lineTo(tx, 198);
    ctx.stroke();
  }
  ctx.restore();

  ctx.strokeStyle = '#1e1022';
  ctx.lineWidth = 3.2;
  ctx.lineJoin = 'round';
  defineGrin();
  ctx.stroke();
  ctx.restore();

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.userData.sharedCache = true;

  const emissiveMap = new THREE.CanvasTexture(emCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.userData.sharedCache = true;

  textureCache.set(keyMap, map);
  textureCache.set(keyEm, emissiveMap);
  return { map, emissiveMap };
}

/**
 * Tekstur butiran pasir kasar berurat keemasan untuk senjata pasir Ki Bima Bhumi (128x128).
 */
export function createSandGrainTexture(): THREE.CanvasTexture {
  const key = 'sand_grain_weapon_tex';
  const existing = textureCache.get(key) as THREE.CanvasTexture | undefined;
  if (existing) return existing;

  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#d4b483';
  ctx.fillRect(0, 0, s, s);

  // Swirling dune strata lines
  for (let y = 0; y < s; y += 6) {
    ctx.strokeStyle = y % 12 === 0 ? 'rgba(146, 98, 58, 0.35)' : 'rgba(245, 224, 178, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= s; x += 8) {
      const yy = y + Math.sin((x / s) * Math.PI * 2 + y * 0.14) * 3;
      if (x === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }

  // Deterministic coarse sand speckles
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 420; i++) {
    const x = rand() * s;
    const y = rand() * s;
    const sz = rand() < 0.72 ? 1.5 : 2.5;
    ctx.fillStyle =
      rand() < 0.45
        ? 'rgba(120, 79, 44, 0.45)'
        : rand() < 0.8
          ? 'rgba(255, 240, 198, 0.45)'
          : 'rgba(200, 161, 101, 0.5)';
    ctx.fillRect(x, y, sz, sz);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.userData.sharedCache = true;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Tekstur partikel titik pasir bulat halus (32x32) agar THREE.Points terlihat ringan & lembut.
 */
export function createSoftSandDotTexture(): THREE.CanvasTexture {
  const key = 'soft_sand_dot_tex';
  const existing = textureCache.get(key) as THREE.CanvasTexture | undefined;
  if (existing) return existing;

  const s = 32;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(s / 2, s / 2, 1, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(255, 246, 214, 1)');
  g.addColorStop(0.45, 'rgba(212, 180, 131, 0.88)');
  g.addColorStop(1, 'rgba(146, 98, 58, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.sharedCache = true;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Tekstur wajah anime dewasa tegas bergaya Asuma Sarutobi untuk Arya Bayu (256x256):
 * mata hitam/gelap tajam, alis tebal penuh percaya diri, serta berewok tipis
 * (jenggot & jambang pendek) hitam-abu di rahang dan dagu.
 */
export function createAryaFaceTexture(baseSkinHex = '#c8956c'): THREE.CanvasTexture {
  const key = `face_arya_${baseSkinHex}`;
  const existing = textureCache.get(key) as THREE.CanvasTexture | undefined;
  if (existing) return existing;

  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;

  // Warm mature Javanese skin tone
  ctx.fillStyle = baseSkinHex;
  ctx.fillRect(0, 0, s, s);
  const grad = ctx.createRadialGradient(s * 0.5, s * 0.48, s * 0.08, s * 0.5, s * 0.5, s * 0.6);
  grad.addColorStop(0, '#e2b289');
  grad.addColorStop(0.62, '#cc9970');
  grad.addColorStop(1, baseSkinHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);

  // Broad shadow cast by the wide bamboo caping & headband
  const capShadow = ctx.createLinearGradient(0, 26, 0, 102);
  capShadow.addColorStop(0, 'rgba(20, 24, 28, 0.5)');
  capShadow.addColorStop(1, 'rgba(20, 24, 28, 0)');
  ctx.fillStyle = capShadow;
  ctx.fillRect(0, 26, s, 76);

  // Subtle short beard, sideburns & jaw stubble (berewok tipis hitam-abu)
  ctx.save();
  const beardGrad = ctx.createLinearGradient(0, 152, 0, s);
  beardGrad.addColorStop(0, 'rgba(30, 41, 59, 0.14)');
  beardGrad.addColorStop(0.45, 'rgba(24, 32, 46, 0.52)');
  beardGrad.addColorStop(1, 'rgba(15, 23, 42, 0.72)');
  ctx.fillStyle = beardGrad;
  ctx.beginPath();
  ctx.moveTo(0, 134);
  ctx.lineTo(24, 134);
  ctx.quadraticCurveTo(38, 174, 72, 198);
  ctx.quadraticCurveTo(100, 206, 128, 206);
  ctx.quadraticCurveTo(156, 206, 184, 198);
  ctx.quadraticCurveTo(218, 174, 232, 134);
  ctx.lineTo(s, 134);
  ctx.lineTo(s, s);
  ctx.lineTo(0, s);
  ctx.closePath();
  ctx.fill();

  // Sharp short sideburns (jambang pendek) descending cleanly down both edges
  ctx.fillStyle = '#1e293b';
  for (const side of [-1, 1] as const) {
    ctx.beginPath();
    if (side === -1) {
      ctx.moveTo(0, 96);
      ctx.lineTo(24, 102);
      ctx.lineTo(26, 166);
      ctx.lineTo(14, 184);
      ctx.lineTo(0, 178);
    } else {
      ctx.moveTo(s, 96);
      ctx.lineTo(s - 24, 102);
      ctx.lineTo(s - 26, 166);
      ctx.lineTo(s - 14, 184);
      ctx.lineTo(s, 178);
    }
    ctx.closePath();
    ctx.fill();
  }

  // Mustache stubble strip & subtle chin soul-patch
  ctx.fillStyle = 'rgba(20, 28, 40, 0.42)';
  ctx.beginPath();
  ctx.ellipse(128, 180, 34, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(17, 24, 39, 0.56)';
  ctx.beginPath();
  ctx.moveTo(116, 202);
  ctx.lineTo(140, 202);
  ctx.lineTo(132, 224);
  ctx.lineTo(124, 224);
  ctx.closePath();
  ctx.fill();

  // Deterministic stubble micro-dots for authentic texture
  let seed = 8123;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 240; i++) {
    const x = 16 + rand() * (s - 32);
    const y = 186 + rand() * (s - 196);
    if (y < 208 && Math.abs(x - 128) < 42) continue;
    ctx.fillStyle = rand() < 0.7 ? 'rgba(15, 23, 42, 0.58)' : 'rgba(71, 85, 105, 0.48)';
    ctx.fillRect(x, y, 2.2, 2.2);
  }
  for (let i = 0; i < 70; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const x = side === -1 ? 14 + rand() * 34 : s - 48 + rand() * 34;
    const y = 148 + rand() * 58;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.5)';
    ctx.fillRect(x, y, 2.2, 2.2);
  }
  ctx.restore();

  // Sharp mature dark anime eyes
  const drawEye = (cx: number, cy: number, side: -1 | 1) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(side === 1 ? -1 : 1, 1);

    const definePath = () => {
      ctx.beginPath();
      ctx.moveTo(-29, -6);
      ctx.quadraticCurveTo(-1, -17, 26, -3);
      ctx.lineTo(23, 10);
      ctx.quadraticCurveTo(-1, 14, -24, 8);
      ctx.closePath();
    };

    ctx.fillStyle = '#f1f5f9';
    definePath();
    ctx.fill();

    ctx.save();
    definePath();
    ctx.clip();
    const iris = ctx.createRadialGradient(1, 2, 1.5, 1, 2, 12);
    iris.addColorStop(0, '#090d16');
    iris.addColorStop(0.55, '#1e293b');
    iris.addColorStop(1, '#334155');
    ctx.fillStyle = iris;
    ctx.beginPath();
    ctx.arc(1, 2, 11, 0, Math.PI * 2);
    ctx.fill();

    // Small crisp highlight
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(-3, -2, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 5.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-31, -6);
    ctx.quadraticCurveTo(-1, -18, 28, -2);
    ctx.stroke();
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-22, 9);
    ctx.quadraticCurveTo(-1, 14, 21, 10);
    ctx.stroke();
    ctx.restore();
  };

  drawEye(82, 120, -1);
  drawEye(s - 82, 120, 1);

  // Thick confident dark eyebrows
  const drawBrow = (side: -1 | 1) => {
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    if (side === -1) {
      ctx.moveTo(42, 87);
      ctx.lineTo(114, 98);
      ctx.lineTo(111, 108);
      ctx.lineTo(44, 98);
    } else {
      ctx.moveTo(s - 42, 87);
      ctx.lineTo(s - 114, 98);
      ctx.lineTo(s - 111, 108);
      ctx.lineTo(s - 44, 98);
    }
    ctx.closePath();
    ctx.fill();
  };
  drawBrow(-1);
  drawBrow(1);

  // Sculpted mature anime nose
  ctx.fillStyle = 'rgba(72, 42, 24, 0.34)';
  ctx.beginPath();
  ctx.moveTo(126, 126);
  ctx.lineTo(132, 158);
  ctx.lineTo(119, 160);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#402517';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(120, 160);
  ctx.lineTo(133, 158);
  ctx.stroke();

  // Calm confident slight smirk
  ctx.strokeStyle = '#1e1410';
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(101, 191);
  ctx.quadraticCurveTo(130, 193, 156, 184);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.sharedCache = true;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Tekstur anyaman bambu krem-emas (#C29B61) untuk topi caping Arya Bayu (128x128).
 */
export function createBambooCapingTexture(): THREE.CanvasTexture {
  const key = 'bamboo_caping_weave_tex';
  const existing = textureCache.get(key) as THREE.CanvasTexture | undefined;
  if (existing) return existing;

  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#c29b61';
  ctx.fillRect(0, 0, s, s);

  // Horizontal woven ring slats
  for (let y = 0; y < s; y += 8) {
    ctx.fillStyle = y % 16 === 0 ? 'rgba(222, 189, 128, 0.55)' : 'rgba(138, 102, 50, 0.45)';
    ctx.fillRect(0, y, s, 4);
  }
  // Vertical alternating bamboo ribs
  for (let x = 0; x < s; x += 12) {
    ctx.fillStyle = 'rgba(110, 78, 36, 0.36)';
    ctx.fillRect(x, 0, 2.5, s);
    for (let y = (x % 24 === 0 ? 0 : 8); y < s; y += 16) {
      ctx.fillStyle = 'rgba(244, 219, 166, 0.42)';
      ctx.fillRect(x + 2, y, 8, 4);
    }
  }
  // Dark outer brim accent stripe at bottom UV edge
  ctx.fillStyle = '#111827';
  ctx.fillRect(0, s - 10, s, 10);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(4, 1);
  tex.userData.sharedCache = true;
  textureCache.set(key, tex);
  return tex;
}


