import * as THREE from 'three';
import { disposeObject3D } from './modelLoader';

export interface MerapiDioramaHandle {
  group: THREE.Group;
  update: (elapsed: number, dt: number, flare?: number) => void;
  dispose: () => void;
}

function createEmberSkyTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Gradasi langit malam bara kemerahan -> oranye senja hangat di cakrawala
    const g = ctx.createLinearGradient(0, 0, 0, canvas.height);
    g.addColorStop(0.0, '#100506');
    g.addColorStop(0.28, '#280b0a');
    g.addColorStop(0.52, '#5c1a0e');
    g.addColorStop(0.68, '#b84214');
    g.addColorStop(0.79, '#ea6c1e');
    g.addColorStop(0.88, '#6e210e');
    g.addColorStop(1.0, '#1b0907');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Pendaran hangat tepat di balik puncak kawah Merapi
    const glow = ctx.createRadialGradient(256, 178, 8, 256, 178, 165);
    glow.addColorStop(0.0, 'rgba(255, 190, 88, 0.58)');
    glow.addColorStop(0.42, 'rgba(235, 92, 24, 0.28)');
    glow.addColorStop(1.0, 'rgba(90, 20, 8, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Sapuan awan asap vulkanik tipis
    for (let i = 0; i < 20; i++) {
      const cx = (i * 73) % 512;
      const cy = 62 + ((i * 29) % 108);
      const rw = 55 + (i % 4) * 28;
      const rh = 10 + (i % 3) * 6;
      const cg = ctx.createRadialGradient(cx, cy, 4, cx, cy, rw);
      cg.addColorStop(0, i % 3 === 0 ? 'rgba(255,120,45,0.14)' : 'rgba(22,8,8,0.22)');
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

function createLavaFlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createLinearGradient(0, 0, canvas.width, 0);
    g.addColorStop(0.0, '#3a0c04');
    g.addColorStop(0.22, '#c23a0b');
    g.addColorStop(0.45, '#ff8f1c');
    g.addColorStop(0.55, '#fff07c');
    g.addColorStop(0.75, '#e85d12');
    g.addColorStop(1.0, '#3a0c04');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Pita kerak & urat magma berulang vertikal untuk animasi offset mulus
    for (let i = 0; i < 28; i++) {
      const y = (i / 28) * canvas.height;
      const x = 18 + Math.sin(i * 1.9) * 28 + 30;
      const rx = 14 + (i % 4) * 7;
      const ry = 10 + (i % 3) * 5;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 244, 150, 0.55)' : 'rgba(62, 16, 6, 0.42)';
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 2.5);
  tex.needsUpdate = true;
  return tex;
}

function createCrackedPedestalTopTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = 256;
    const cy = 256;
    ctx.clearRect(0, 0, 512, 512);

    // Retakan lahar bercahaya menyebar di sekitar tepi lingkaran pedestal
    ctx.lineCap = 'round';
    for (let i = 0; i < 16; i++) {
      const baseAngle = (i / 16) * Math.PI * 2 + (i % 2) * 0.14;
      const innerR = 112 + (i % 3) * 24;
      const outerR = 248;

      const drawCrack = (width: number, color: string) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        for (let s = 0; s <= 5; s++) {
          const f = s / 5;
          const r = innerR + (outerR - innerR) * f;
          const jitter = Math.sin(i * 4.1 + s * 2.7) * 0.11 * (1 - f * 0.4);
          const a = baseAngle + jitter;
          const px = cx + Math.cos(a) * r;
          const py = cy + Math.sin(a) * r;
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      };

      drawCrack(14, 'rgba(220, 62, 12, 0.48)');
      drawCrack(6, 'rgba(255, 148, 34, 0.9)');
      drawCrack(2.5, 'rgba(255, 240, 140, 0.95)');
    }

    // Cincin retakan tipis di tepi batu
    ctx.strokeStyle = 'rgba(255, 118, 22, 0.72)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(cx, cy, 222, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 228, 122, 0.88)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 222, 0, Math.PI * 2);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createFlameTongueTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 64, 128);
    // Api luar merah-oranye memudar ke atas
    const outer = ctx.createRadialGradient(32, 92, 6, 32, 64, 46);
    outer.addColorStop(0.0, 'rgba(255, 242, 148, 1.0)');
    outer.addColorStop(0.28, 'rgba(255, 146, 26, 0.92)');
    outer.addColorStop(0.62, 'rgba(218, 48, 12, 0.56)');
    outer.addColorStop(1.0, 'rgba(120, 14, 4, 0.0)');
    ctx.fillStyle = outer;
    ctx.beginPath();
    ctx.moveTo(32, 4);
    ctx.quadraticCurveTo(58, 52, 50, 112);
    ctx.quadraticCurveTo(32, 126, 14, 112);
    ctx.quadraticCurveTo(6, 52, 32, 4);
    ctx.fill();

    // Inti api kuning terang di pangkal
    const core = ctx.createRadialGradient(32, 98, 2, 32, 86, 22);
    core.addColorStop(0.0, 'rgba(255, 255, 220, 0.96)');
    core.addColorStop(0.55, 'rgba(255, 210, 82, 0.58)');
    core.addColorStop(1.0, 'rgba(255, 120, 20, 0.0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(32, 90, 22, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createEmberDotTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(16, 16, 1, 16, 16, 15);
    g.addColorStop(0.0, 'rgba(255, 248, 190, 1.0)');
    g.addColorStop(0.35, 'rgba(255, 150, 32, 0.9)');
    g.addColorStop(0.75, 'rgba(215, 52, 10, 0.35)');
    g.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 32, 32);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createMerapiPreviewDiorama(): MerapiDioramaHandle {
  const group = new THREE.Group();
  group.name = 'merapi-preview-diorama';
  const ownedTextures: THREE.Texture[] = [];

  // -------------------------------------------------------------------------
  // 1) Langit Bara & Kabut Gunung Merapi (Dome gradien ringan)
  // -------------------------------------------------------------------------
  const skyTex = createEmberSkyTexture();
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

  // -------------------------------------------------------------------------
  // 2) Siluet 3D Gunung Merapi Berfaset + Kawah & Aliran Lahar Cair
  // -------------------------------------------------------------------------
  const volcanoGroup = new THREE.Group();
  volcanoGroup.position.set(0, -2.65, -12.6);

  const basaltMountainMat = new THREE.MeshStandardMaterial({
    color: 0x221410,
    roughness: 0.92,
    metalness: 0.06,
    flatShading: true,
  });
  const ridgeMat = new THREE.MeshStandardMaterial({
    color: 0x1a0e0c,
    roughness: 0.95,
    metalness: 0.04,
    flatShading: true,
  });

  // Puncak utama Merapi (kerucut terpancung berfaset)
  const peak = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 6.2, 6.1, 11), basaltMountainMat);
  peak.position.y = 3.05;
  volcanoGroup.add(peak);

  // Bahu punggungan gunung kiri & kanan
  const flankL = new THREE.Mesh(new THREE.ConeGeometry(4.6, 4.4, 8), ridgeMat);
  flankL.position.set(-5.6, 1.8, -0.6);
  flankL.rotation.z = 0.08;
  const flankR = new THREE.Mesh(new THREE.ConeGeometry(4.9, 4.2, 8), ridgeMat);
  flankR.position.set(5.9, 1.65, -0.9);
  flankR.rotation.z = -0.07;
  const lowRidgeL = new THREE.Mesh(new THREE.ConeGeometry(3.8, 2.5, 7), ridgeMat);
  lowRidgeL.position.set(-9.4, 0.9, 1.4);
  const lowRidgeR = new THREE.Mesh(new THREE.ConeGeometry(4.1, 2.7, 7), ridgeMat);
  lowRidgeR.position.set(9.2, 0.95, 1.2);
  volcanoGroup.add(flankL, flankR, lowRidgeL, lowRidgeR);

  // Bibir kawah & magma berpendar
  const lavaTex = createLavaFlowTexture();
  ownedTextures.push(lavaTex);
  const craterMat = new THREE.MeshStandardMaterial({
    color: 0xff7a1a,
    emissive: 0xff5a0d,
    emissiveIntensity: 1.9,
    roughness: 0.3,
    metalness: 0.1,
    fog: false,
  });
  const craterPool = new THREE.Mesh(new THREE.CircleGeometry(1.06, 12), craterMat);
  craterPool.rotation.x = -Math.PI / 2;
  craterPool.position.y = 6.02;
  volcanoGroup.add(craterPool);

  // Pendaran kabut panas di atas mulut kawah
  const craterGlowMat = new THREE.MeshBasicMaterial({
    color: 0xff7b22,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  });
  const craterHalo = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 3.1), craterGlowMat);
  craterHalo.position.set(0, 6.45, 0.25);
  volcanoGroup.add(craterHalo);

  // 4 jalur aliran lahar cair menuruni lereng Merapi
  const lavaStreamMat = new THREE.MeshStandardMaterial({
    color: 0xff9b26,
    emissive: 0xff5e12,
    emissiveMap: lavaTex,
    map: lavaTex,
    emissiveIntensity: 1.85,
    roughness: 0.25,
    metalness: 0.05,
    fog: false,
  });
  const streamPaths: THREE.Vector3[][] = [
    [
      new THREE.Vector3(-0.35, 6.05, 0.92),
      new THREE.Vector3(-0.95, 4.45, 2.38),
      new THREE.Vector3(-1.35, 2.75, 3.85),
      new THREE.Vector3(-2.15, 0.85, 5.25),
    ],
    [
      new THREE.Vector3(0.45, 6.05, 0.88),
      new THREE.Vector3(0.88, 4.65, 2.25),
      new THREE.Vector3(1.75, 2.65, 3.72),
      new THREE.Vector3(2.45, 0.75, 5.2),
    ],
    [
      new THREE.Vector3(0.05, 6.05, 1.04),
      new THREE.Vector3(0.28, 4.15, 2.62),
      new THREE.Vector3(-0.22, 2.45, 4.02),
      new THREE.Vector3(0.18, 0.65, 5.55),
    ],
    [
      new THREE.Vector3(-0.82, 5.95, 0.56),
      new THREE.Vector3(-1.95, 4.15, 1.75),
      new THREE.Vector3(-2.95, 2.15, 3.12),
    ],
  ];
  for (let i = 0; i < streamPaths.length; i++) {
    const curve = new THREE.CatmullRomCurve3(streamPaths[i]);
    const radius = i === 2 ? 0.16 : 0.115;
    const stream = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, radius, 5, false), lavaStreamMat);
    volcanoGroup.add(stream);
  }

  // Semburan abu & bara berkala dari kawah Merapi (36 titik ringan)
  const emberTex = createEmberDotTexture();
  ownedTextures.push(emberTex);
  const plumeCount = 36;
  const plumePos = new Float32Array(plumeCount * 3);
  const plumeData: Array<{ vx: number; vy: number; vz: number; age: number; life: number; seed: number }> = [];
  for (let i = 0; i < plumeCount; i++) {
    const life = 2.0 + (i % 7) * 0.42;
    const age = (i / plumeCount) * life;
    plumeData.push({
      vx: Math.sin(i * 2.39) * 0.95,
      vy: 1.45 + (i % 5) * 0.34,
      vz: Math.cos(i * 2.39) * 0.55,
      age,
      life,
      seed: i * 1.37,
    });
  }
  const plumeGeo = new THREE.BufferGeometry();
  plumeGeo.setAttribute('position', new THREE.BufferAttribute(plumePos, 3));
  const plumeMat = new THREE.PointsMaterial({
    map: emberTex,
    color: 0xff9b38,
    size: 0.42,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const plumePoints = new THREE.Points(plumeGeo, plumeMat);
  plumePoints.position.set(0, 6.08, 0);
  volcanoGroup.add(plumePoints);
  group.add(volcanoGroup);

  // -------------------------------------------------------------------------
  // 3) Pedestal Batu Vulkanik Berfaset + Retakan Lahar & Kolam Api Tepi
  // -------------------------------------------------------------------------
  const pedestalGroup = new THREE.Group();
  const volcanicRockMat = new THREE.MeshStandardMaterial({
    color: 0x1f1917,
    roughness: 0.9,
    metalness: 0.08,
    flatShading: true,
  });
  const basaltDarkMat = new THREE.MeshStandardMaterial({
    color: 0x16110f,
    roughness: 0.92,
    metalness: 0.06,
    flatShading: true,
  });

  // Lempeng utama atas rata di y = 0 agar kaki Raden Agni menapak sempurna!
  const topSlab = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.56, 0.24, 12), volcanicRockMat);
  topSlab.position.y = -0.12;
  pedestalGroup.add(topSlab);

  const lowerStep = new THREE.Mesh(new THREE.CylinderGeometry(1.66, 1.98, 0.28, 12), basaltDarkMat);
  lowerStep.position.y = -0.34;
  pedestalGroup.add(lowerStep);

  // Retakan lahar bercahaya tepat di permukaan atas tepi pedestal
  const crackTex = createCrackedPedestalTopTexture();
  ownedTextures.push(crackTex);
  const crackMat = new THREE.MeshBasicMaterial({
    map: crackTex,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const crackDisc = new THREE.Mesh(new THREE.CircleGeometry(1.43, 24), crackMat);
  crackDisc.rotation.x = -Math.PI / 2;
  crackDisc.position.y = 0.012;
  pedestalGroup.add(crackDisc);

  // Cincin lahar bergejolak di sela bawah & tepi luar pedestal
  const pedLavaMat = new THREE.MeshStandardMaterial({
    color: 0xff8c1a,
    emissive: 0xff520a,
    emissiveMap: lavaTex,
    map: lavaTex,
    emissiveIntensity: 1.75,
    roughness: 0.26,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  const lavaRimRing = new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.055, 6, 18), pedLavaMat);
  lavaRimRing.rotation.x = Math.PI / 2;
  lavaRimRing.position.y = -0.22;
  pedestalGroup.add(lavaRimRing);

  const lavaBasePool = new THREE.Mesh(new THREE.RingGeometry(1.36, 2.38, 18), pedLavaMat);
  lavaBasePool.rotation.x = -Math.PI / 2;
  lavaBasePool.position.y = -0.44;
  pedestalGroup.add(lavaBasePool);

  // Fragmen batu vulkanik tajam mengelilingi tepi bawah pedestal
  const rockGeo = new THREE.DodecahedronGeometry(0.26, 0);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    const r = 1.62 + (i % 2) * 0.16;
    const rock = new THREE.Mesh(rockGeo, i % 2 === 0 ? volcanicRockMat : basaltDarkMat);
    rock.position.set(Math.cos(a) * r, -0.3 + (i % 3) * 0.04, Math.sin(a) * r);
    rock.scale.set(1.15, 0.72 + (i % 3) * 0.24, 0.92);
    rock.rotation.set(i * 0.4, -a, i * 0.3);
    pedestalGroup.add(rock);
  }
  group.add(pedestalGroup);

  // -------------------------------------------------------------------------
  // 4) Lidah-Lidah Api Berlapis (AdditiveBlending) & Bara Melayang (64 titik)
  // -------------------------------------------------------------------------
  const flameTex = createFlameTongueTexture();
  ownedTextures.push(flameTex);
  interface FlameEntry {
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    angle: number;
    radius: number;
    cycle: number;
    speed: number;
    height: number;
    width: number;
    phase: number;
  }
  const flames: FlameEntry[] = [];
  const flameGeo = new THREE.PlaneGeometry(1, 1);
  const flameCount = 12;
  for (let i = 0; i < flameCount; i++) {
    const fMat = new THREE.MeshBasicMaterial({
      map: flameTex,
      color: i % 3 === 0 ? 0xffd166 : i % 3 === 1 ? 0xff851b : 0xff4d14,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(flameGeo, fMat);
    const angle = (i / flameCount) * Math.PI * 2 + (i % 2) * 0.18;
    const radius = 1.38 + (i % 3) * 0.18;
    const height = 0.75 + (i % 3) * 0.24;
    const width = 0.42 + (i % 2) * 0.14;
    group.add(m);
    flames.push({
      mesh: m,
      mat: fMat,
      angle,
      radius,
      cycle: i / flameCount,
      speed: 0.42 + (i % 4) * 0.09,
      height,
      width,
      phase: i * 1.47,
    });
  }

  // 64 partikel bara api ringan beterbangan ke atas sambil meliuk tertiup angin panas
  const emberCount = 64;
  const emberPos = new Float32Array(emberCount * 3);
  const embers: Array<{
    angle: number;
    radius: number;
    y: number;
    vy: number;
    swayAmp: number;
    swayFreq: number;
    phase: number;
  }> = [];
  for (let i = 0; i < emberCount; i++) {
    const angle = (i * 2.39996) % (Math.PI * 2);
    const radius = 1.15 + ((i * 37) % 100) / 100 * 1.25;
    const y = -0.25 + (i / emberCount) * 4.0;
    embers.push({
      angle,
      radius,
      y,
      vy: 0.65 + (i % 5) * 0.22,
      swayAmp: 0.14 + (i % 3) * 0.08,
      swayFreq: 1.6 + (i % 4) * 0.45,
      phase: i * 0.91,
    });
  }
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  const emberMat = new THREE.PointsMaterial({
    map: emberTex,
    color: 0xffb347,
    size: 0.16,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const emberPoints = new THREE.Points(emberGeo, emberMat);
  group.add(emberPoints);

  // -------------------------------------------------------------------------
  // 5) Pencahayaan Dramatis Pantulan Lahar (bawah-belakang + bounce bawah)
  // -------------------------------------------------------------------------
  const lavaBackPoint = new THREE.PointLight(0xff6b1a, 4.4, 10, 1.5);
  lavaBackPoint.position.set(0, 0.45, -1.75);
  group.add(lavaBackPoint);

  const lavaUpBounce = new THREE.DirectionalLight(0xff7b24, 1.05);
  lavaUpBounce.position.set(-1.4, -1.5, 2.2);
  lavaUpBounce.castShadow = false;
  group.add(lavaUpBounce);

  // -------------------------------------------------------------------------
  // Loop update berbasis delta-time (zero GC)
  // -------------------------------------------------------------------------
  const update = (elapsed: number, dt: number, flare = 0) => {
    const b = Math.max(0, Math.min(1.2, flare));

    // Aliran tekstur lahar menuruni lereng & bergejolak di pedestal
    lavaTex.offset.y -= dt * (0.28 + b * 0.22);
    const pulse = Math.sin(elapsed * 2.8) * 0.5 + 0.5;
    craterMat.emissiveIntensity = 1.65 + pulse * 0.72 + b * 0.35;
    lavaStreamMat.emissiveIntensity = 1.55 + Math.sin(elapsed * 3.1 + 0.6) * 0.38 + b * 0.25;
    pedLavaMat.emissiveIntensity = 1.45 + Math.sin(elapsed * 3.6) * 0.42 + b * 0.65;
    craterGlowMat.opacity = 0.36 + Math.sin(elapsed * 2.2) * 0.1 + b * 0.12;
    crackMat.opacity = 0.78 + Math.sin(elapsed * 3.8) * 0.16 + b * 0.12;

    // Ombak halus cincin lahar & kolam lava pedestal
    lavaRimRing.position.y = -0.21 + Math.sin(elapsed * 2.5) * 0.025;
    const poolScale = 1 + Math.sin(elapsed * 2.1) * 0.035 + b * 0.04;
    lavaBasePool.scale.set(poolScale, poolScale, 1);
    lavaBasePool.position.y = -0.44 + Math.sin(elapsed * 2.7 + 1.0) * 0.02;

    // Intensitas sorotan cahaya lahar di badan Raden Agni
    lavaBackPoint.intensity = 4.1 + Math.sin(elapsed * 4.4) * 0.55 + b * 2.0;
    lavaUpBounce.intensity = 0.95 + Math.sin(elapsed * 3.7 + 0.8) * 0.2 + b * 0.45;

    // Semburan abu/bara berkala dari kawah Merapi
    const burst = 0.85 + Math.pow(Math.max(0, Math.sin(elapsed * 0.9)), 4) * 1.15;
    const plumeAttr = plumeGeo.attributes.position as THREE.BufferAttribute;
    const pArr = plumeAttr.array as Float32Array;
    for (let i = 0; i < plumeCount; i++) {
      const p = plumeData[i];
      p.age += dt * burst;
      if (p.age >= p.life) p.age -= p.life;
      const frac = p.age / p.life;
      pArr[i * 3] = p.vx * frac * 2.2 + Math.sin(elapsed * 1.4 + p.seed) * 0.32 * frac;
      pArr[i * 3 + 1] = p.vy * p.age * 1.08;
      pArr[i * 3 + 2] = p.vz * frac * 1.6;
    }
    plumeAttr.needsUpdate = true;

    // Lidah-lidah api menari naik dari tepi pedestal lalu memudar di atas
    for (let i = 0; i < flames.length; i++) {
      const f = flames[i];
      f.cycle = (f.cycle + dt * f.speed * (1 + b * 0.55)) % 1;
      const sway = Math.sin(elapsed * 3.2 + f.phase) * 0.14;
      const r = f.radius + Math.cos(elapsed * 2.4 + f.phase) * 0.06;
      const y = -0.26 + f.cycle * (0.95 + b * 0.28);
      f.mesh.position.set(Math.cos(f.angle) * r + sway, y + f.height * 0.45, Math.sin(f.angle) * r);
      const fade = Math.sin(f.cycle * Math.PI);
      const wScale = f.width * (0.85 + fade * 0.35 + b * 0.18);
      const hScale = f.height * (0.65 + fade * 0.6 + b * 0.3);
      f.mesh.scale.set(wScale, hScale, 1);
      f.mesh.rotation.set(0, Math.atan2(-f.mesh.position.x, -f.mesh.position.z) + Math.PI, sway * 0.7);
      f.mat.opacity = fade * (0.68 + b * 0.25);
    }

    // 64 partikel bara melayang meliuk ke atas seperti tertiup angin panas
    const emberAttr = emberGeo.attributes.position as THREE.BufferAttribute;
    const eArr = emberAttr.array as Float32Array;
    for (let i = 0; i < emberCount; i++) {
      const e = embers[i];
      e.y += dt * e.vy * (1 + b * 0.65);
      if (e.y > 3.75) {
        e.y = -0.35;
      }
      e.angle += dt * (0.35 + b * 0.28);
      const swayX = Math.sin(elapsed * e.swayFreq + e.phase) * e.swayAmp;
      const swayZ = Math.cos(elapsed * e.swayFreq * 0.8 + e.phase) * e.swayAmp;
      eArr[i * 3] = Math.cos(e.angle) * e.radius + swayX;
      eArr[i * 3 + 1] = e.y;
      eArr[i * 3 + 2] = Math.sin(e.angle) * e.radius + swayZ;
    }
    emberAttr.needsUpdate = true;
    emberMat.size = 0.15 + b * 0.05;
  };

  const dispose = () => {
    disposeObject3D(group, { skipSharedTextures: true });
    for (let i = 0; i < ownedTextures.length; i++) {
      ownedTextures[i].dispose();
    }
    ownedTextures.length = 0;
  };

  return { group, update, dispose };
}
