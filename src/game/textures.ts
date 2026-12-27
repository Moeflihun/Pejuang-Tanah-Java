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

