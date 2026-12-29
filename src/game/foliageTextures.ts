import * as THREE from 'three';

/**
 * Procedural offscreen HTML5 Canvas alpha-cut botanical card textures for
 * "Pejuang Tanah Java" (zero external URLs, offline-first).
 * All foliage cards preserve crisp transparent alpha edges suitable for
 * `alphaTest: 0.5` and `THREE.DoubleSide` rendering.
 */

const cardCache = new Map<string, THREE.CanvasTexture>();

function makeCardCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);
  return [canvas, ctx];
}

function finalizeCardTexture(canvas: HTMLCanvasElement, repeat = false): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  tex.userData.sharedCache = true;
  tex.needsUpdate = true;
  return tex;
}

function drawLeafShape(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  len: number,
  wid: number,
  angle: number,
  baseColor: string,
  tipColor: string,
  veinColor: string,
  serrated = true,
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);

  const grad = ctx.createLinearGradient(0, 0, 0, -len);
  grad.addColorStop(0.0, baseColor);
  grad.addColorStop(0.65, tipColor);
  grad.addColorStop(1.0, tipColor);

  ctx.beginPath();
  ctx.moveTo(0, 0);
  const steps = serrated ? 9 : 6;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const envelope = Math.sin(t * Math.PI) * Math.pow(1 - t * 0.16, 0.7);
    const tooth = serrated && i < steps ? (i % 2 === 0 ? 1.07 : 0.92) : 1.0;
    ctx.lineTo(wid * envelope * tooth, -len * t);
  }
  ctx.lineTo(0, -len * 1.04);
  for (let i = steps; i >= 1; i--) {
    const t = i / steps;
    const envelope = Math.sin(t * Math.PI) * Math.pow(1 - t * 0.16, 0.7);
    const tooth = serrated && i < steps ? (i % 2 === 0 ? 1.07 : 0.92) : 1.0;
    ctx.lineTo(-wid * envelope * tooth, -len * t);
  }
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  // Midrib & side veins
  ctx.strokeStyle = veinColor;
  ctx.lineWidth = Math.max(1.2, wid * 0.08);
  ctx.beginPath();
  ctx.moveTo(0, 2);
  ctx.lineTo(0, -len * 0.92);
  ctx.stroke();

  ctx.lineWidth = Math.max(0.8, wid * 0.045);
  for (let i = 1; i <= 4; i++) {
    const y0 = -len * (i * 0.19);
    const spread = wid * Math.sin((i * 0.19) * Math.PI) * 0.72;
    ctx.beginPath();
    ctx.moveTo(0, y0);
    ctx.quadraticCurveTo(spread * 0.55, y0 - len * 0.05, spread, y0 - len * 0.11);
    ctx.moveTo(0, y0);
    ctx.quadraticCurveTo(-spread * 0.55, y0 - len * 0.05, -spread, y0 - len * 0.11);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Clustered Javanese teak (jati) leaf sprig card for feathery tree canopies.
 */
export function getTeakLeafCardTexture(): THREE.CanvasTexture {
  const key = 'card_teak_leaf';
  const cached = cardCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCardCanvas(256, 256);

  // Dark woody twig center
  ctx.strokeStyle = '#3b291c';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(128, 248);
  ctx.quadraticCurveTo(122, 165, 130, 56);
  ctx.stroke();

  // Broad back leaves (slightly deeper green for natural canopy depth)
  const leaves: Array<[number, number, number, number, number, string, string]> = [
    [128, 198, 96, 36, -1.08, '#26441d', '#497329'],
    [128, 198, 98, 37, 1.04, '#24411b', '#467028'],
    [126, 152, 108, 40, -0.78, '#2d5220', '#5b8a32'],
    [129, 152, 106, 39, 0.76, '#2a4d1e', '#56832f'],
    [125, 114, 96, 36, -0.45, '#356124', '#6d9f38'],
    [131, 116, 94, 35, 0.48, '#325d22', '#689a36'],
    [128, 224, 72, 28, -1.42, '#28451c', '#4f7a2c'],
    [128, 224, 72, 28, 1.42, '#28451c', '#4f7a2c'],
    // Sunlit crown leaves
    [128, 98, 92, 34, 0.04, '#3e6e28', '#83b442'],
    [118, 148, 72, 26, -0.25, '#3f6f28', '#7fae3e'],
    [138, 146, 70, 26, 0.28, '#3b6a26', '#79a83c'],
  ];
  for (const [x, y, l, w, a, c0, c1] of leaves) {
    drawLeafShape(ctx, x, y, l, w, a, c0, c1, 'rgba(182, 218, 112, 0.36)', true);
  }

  const tex = finalizeCardTexture(canvas);
  cardCache.set(key, tex);
  return tex;
}

/**
 * Lush arching tropical fern frond card for forest undergrowth & rock skirts.
 */
export function getFernCardTexture(): THREE.CanvasTexture {
  const key = 'card_fern';
  const cached = cardCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCardCanvas(256, 256);

  // Central arching rachis stem
  ctx.strokeStyle = '#2d4e1f';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(128, 252);
  ctx.quadraticCurveTo(124, 140, 128, 16);
  ctx.stroke();

  // Paired pinnae leaflets tapering gracefully toward the tip
  const pairs = 13;
  for (let i = 0; i < pairs; i++) {
    const t = i / (pairs - 1);
    const y = 236 - t * 204;
    const scale = Math.sin(Math.min(1, t * 0.92 + 0.14) * Math.PI);
    const len = 32 + scale * 78;
    const wid = 8 + scale * 11;
    const c0 = i < 4 ? '#22411a' : '#2f5a22';
    const c1 = i < 5 ? '#4c802d' : '#73ad40';
    drawLeafShape(ctx, 128, y, len, wid, -1.24 + t * 0.36, c0, c1, 'rgba(176, 224, 114, 0.32)', false);
    drawLeafShape(ctx, 128, y, len, wid, 1.24 - t * 0.36, c0, c1, 'rgba(176, 224, 114, 0.32)', false);
  }
  drawLeafShape(ctx, 128, 42, 34, 9, 0, '#3a6c27', '#86c048', 'rgba(195, 236, 130, 0.35)', false);

  const tex = finalizeCardTexture(canvas);
  cardCache.set(key, tex);
  return tex;
}

/**
 * Multi-blade wild tropical grass tuft card with natural sunlit tips.
 */
export function getGrassBladeCardTexture(): THREE.CanvasTexture {
  const key = 'card_grass_blades';
  const cached = cardCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCardCanvas(256, 256);

  const blades: Array<[number, number, number, number, string, string]> = [
    [52, 168, 22, -26, '#234218', '#6b9d37'],
    [76, 212, 24, -18, '#284a1b', '#79ae3c'],
    [102, 236, 26, -8, '#2f5720', '#8cbe46'],
    [128, 244, 28, 2, '#346022', '#97c74c'],
    [154, 230, 26, 14, '#2c521d', '#86b842'],
    [180, 206, 24, 24, '#26481a', '#74a83b'],
    [204, 162, 20, 32, '#213f17', '#619234'],
    // Secondary shorter front blades for fullness
    [88, 148, 18, -32, '#1f3b15', '#5d8d31'],
    [116, 184, 20, 12, '#315a21', '#89bc44'],
    [142, 192, 20, -14, '#366223', '#96c94d'],
    [172, 144, 18, 34, '#213d16', '#619133'],
    [128, 140, 22, 0, '#2a4f1c', '#7cb33d'],
  ];

  for (const [bx, h, w, lean, c0, c1] of blades) {
    const grad = ctx.createLinearGradient(bx, 256, bx + lean, 256 - h);
    grad.addColorStop(0.0, c0);
    grad.addColorStop(0.55, c1);
    grad.addColorStop(1.0, '#b5da62');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(bx - w * 0.5, 258);
    ctx.quadraticCurveTo(bx - w * 0.25 + lean * 0.4, 256 - h * 0.55, bx + lean, 256 - h);
    ctx.quadraticCurveTo(bx + w * 0.25 + lean * 0.4, 256 - h * 0.55, bx + w * 0.5, 258);
    ctx.closePath();
    ctx.fill();
  }

  const tex = finalizeCardTexture(canvas);
  cardCache.set(key, tex);
  return tex;
}

/**
 * Trailing tropical hanging vine card for temple pillars, ruins, and arches.
 */
export function getHangingVineCardTexture(): THREE.CanvasTexture {
  const key = 'card_hanging_vine';
  const cached = cardCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCardCanvas(128, 256);

  const strands = [
    { x0: 36, amp: 10, len: 228, phase: 0.4 },
    { x0: 66, amp: 8, len: 248, phase: 2.0 },
    { x0: 94, amp: 11, len: 196, phase: 3.7 },
  ];

  for (const s of strands) {
    ctx.strokeStyle = '#2d461d';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(s.x0, 0);
    for (let y = 0; y <= s.len; y += 12) {
      const x = s.x0 + Math.sin(y * 0.045 + s.phase) * s.amp;
      ctx.lineTo(x, y);
    }
    ctx.stroke();

    for (let y = 18; y < s.len - 8; y += 26) {
      const x = s.x0 + Math.sin(y * 0.045 + s.phase) * s.amp;
      const side = (Math.floor(y / 26) % 2 === 0 ? 1 : -1);
      drawLeafShape(
        ctx,
        x,
        y,
        24 + (y % 7),
        10,
        side * 2.25,
        '#25451b',
        '#699f37',
        'rgba(182, 224, 122, 0.35)',
        false,
      );
    }
  }

  const tex = finalizeCardTexture(canvas);
  cardCache.set(key, tex);
  return tex;
}

/**
 * Single russet-gold fallen teak leaf for instanced ground litter.
 */
export function getFallenLeafCardTexture(): THREE.CanvasTexture {
  const key = 'card_fallen_leaf';
  const cached = cardCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCardCanvas(128, 128);
  drawLeafShape(ctx, 64, 114, 96, 36, 0.05, '#7c4d21', '#c78a35', 'rgba(255, 220, 148, 0.35)', true);
  const tex = finalizeCardTexture(canvas);
  cardCache.set(key, tex);
  return tex;
}

/**
 * Soft glowing spore/firefly dot texture for atmospheric depth.
 */
export function getSporeDotTexture(): THREE.CanvasTexture {
  const key = 'card_spore_dot';
  const cached = cardCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCardCanvas(64, 64);
  const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
  g.addColorStop(0.0, 'rgba(255, 255, 232, 1.0)');
  g.addColorStop(0.32, 'rgba(220, 255, 168, 0.72)');
  g.addColorStop(0.7, 'rgba(130, 210, 120, 0.22)');
  g.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);

  const tex = finalizeCardTexture(canvas);
  cardCache.set(key, tex);
  return tex;
}

/**
 * Soft additive radial glow halo sprite texture for zero-cost bloom fallback
 * on blades, runes, and elemental auras when UnrealBloomPass is disabled.
 */
export function getSoftGlowHaloTexture(): THREE.CanvasTexture {
  const key = 'card_soft_glow_halo';
  const cached = cardCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCardCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0.0, 'rgba(255, 255, 255, 0.92)');
  g.addColorStop(0.22, 'rgba(255, 255, 255, 0.48)');
  g.addColorStop(0.55, 'rgba(255, 255, 255, 0.14)');
  g.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);

  const tex = finalizeCardTexture(canvas);
  cardCache.set(key, tex);
  return tex;
}
