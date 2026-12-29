import * as THREE from 'three';
import type { BossDefinition, CharacterDefinition, ElementId, GraphicsQuality, WeaponStyle } from '../types/game';
import { BEAST_SPECIES, clampWeaponTier, type BeastSpeciesDef } from '../data/weapons';
import {
  createAgniFaceTextures,
  createBambooCapingTexture,
  createBatikTexture,
  createBimaFaceTexture,
  createContactShadowTexture,
  createKarsaSarungTexture,
  createKunaiRuneGripTexture,
  createParangBatikTexture,
  createRaksaFaceTexture,
  createSandGrainTexture,
  createSoftSandDotTexture,
  createStripedSarungTexture,
} from './textures';
import { createShieldDomeMaterial, patchSubsurfaceScatteringMaterial } from './shaders';
import { getArmorMetalPbrSet, getWovenBatikPbrSet } from './pbrTextures';
import { getSoftGlowHaloTexture } from './foliageTextures';

export interface ArticulatedFighter {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  weaponPivot: THREE.Group;
  offhandWeaponPivot?: THREE.Group;
  sash: THREE.Group;
  auraRing: THREE.Mesh;
  shieldDome: THREE.Mesh;
  hitMeshes: THREE.Mesh[];
  shadowPlane: THREE.Mesh;
  effectGroup?: THREE.Group;
  updateEffect?: (elapsed: number, dt: number, boost?: number) => void;
  chestCrystal?: THREE.Mesh;
  skirtMeshes?: THREE.Object3D[];
  upperBody?: THREE.Group;
  kneeL?: THREE.Group;
  kneeR?: THREE.Group;
  ankleL?: THREE.Group;
  ankleR?: THREE.Group;
}

function addShadowDisc(parent: THREE.Group, radius: number): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(radius * 2, radius * 2);
  const mat = new THREE.MeshBasicMaterial({
    map: createContactShadowTexture(),
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.03;
  parent.add(mesh);
  return mesh;
}

export function buildWeapon(style: WeaponStyle, accent: number, rawTier = 0): THREE.Group {
  const tier = clampWeaponTier(rawTier);
  const g = new THREE.Group();

  const metal = new THREE.MeshStandardMaterial({
    color: tier >= 3 ? 0xe5ebf2 : tier >= 1 ? 0xcfd7e0 : 0xb4bec9,
    metalness: 0.84,
    roughness: tier >= 2 ? 0.2 : 0.28,
    flatShading: true,
  });
  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x1c212b,
    metalness: 0.85,
    roughness: 0.28,
    flatShading: true,
  });
  const gold = new THREE.MeshStandardMaterial({
    color: tier >= 4 ? 0xf5d061 : 0xd4af37,
    emissive: tier >= 3 ? 0x6b470c : 0x000000,
    emissiveIntensity: tier >= 4 ? 0.42 : tier >= 3 ? 0.2 : 0,
    metalness: 0.85,
    roughness: tier >= 3 ? 0.2 : 0.25,
    flatShading: true,
  });
  const wood = new THREE.MeshStandardMaterial({
    color: tier >= 2 ? 0x311c10 : 0x3f2617,
    roughness: 0.84,
    metalness: 0.04,
  });
  const glow = new THREE.MeshStandardMaterial({
    color: accent,
    emissive: accent,
    emissiveIntensity: 0.65 + tier * 0.24,
    roughness: 0.24,
    metalness: 0.28,
    flatShading: true,
  });
  const crystal = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: accent,
    emissiveIntensity: 1.15 + tier * 0.15,
    roughness: 0.12,
    metalness: 0.1,
    flatShading: true,
  });

  const addPommelCrystal = (zPos: number, scale = 1) => {
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.065 * scale, 0), crystal);
    gem.position.z = zPos;
    g.add(gem);
  };

  const addOrbitHalo = (zPos: number, radius: number) => {
    const haloGroup = new THREE.Group();
    haloGroup.position.z = zPos;
    haloGroup.userData.weaponOrbit = true;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.022, 6, 18), gold);
    haloGroup.add(ring);
    const runeCount = tier >= 4 ? 4 : 2;
    for (let i = 0; i < runeCount; i++) {
      const a = (i / runeCount) * Math.PI * 2;
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.042, 0), crystal);
      orb.position.set(Math.cos(a) * radius, Math.sin(a) * radius, 0);
      haloGroup.add(orb);
    }
    g.add(haloGroup);
  };

  if (style === 'pedang_angin') {
    // Arya Bayu: Pedang Angin Kembar (Wind Trench Knife / Chakra Blade) bergagang knuckle guard gelap & bilah perak + aura angin putih-hijau
    const lenScale = 1 + tier * 0.085;
    const shinySilverMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      metalness: 0.92,
      roughness: 0.16,
      flatShading: true,
    });
    const windAuraMat = new THREE.MeshStandardMaterial({
      color: 0xd1fae5,
      emissive: 0xa7f3d0,
      emissiveIntensity: 0.9 + tier * 0.12,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const windCoreMat = new THREE.MeshBasicMaterial({
      color: 0xecfdf5,
      transparent: true,
      opacity: 0.56,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    // Gagang trench knife gelap berlilit kulit & pommel cincin logam
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 0.34, 8), darkMetal);
    hilt.rotation.x = Math.PI / 2;
    g.add(hilt);
    const gripBand1 = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.009, 5, 10), gold);
    gripBand1.position.z = -0.07;
    const gripBand2 = gripBand1.clone();
    gripBand2.position.z = 0.07;
    const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 0), darkMetal);
    pommel.position.z = -0.2;
    const pommelSpike = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.1, 4), shinySilverMat);
    pommelSpike.rotation.x = -Math.PI / 2;
    pommelSpike.position.z = -0.26;
    g.add(gripBand1, gripBand2, pommel, pommelSpike);

    // Knuckle guard khas trench knife di sisi depan tangan (4 cincin jari & batang pelindung gelap)
    const knuckleBar = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.036, 0.34), darkMetal);
    knuckleBar.position.set(0, -0.098, 0.0);
    g.add(knuckleBar);
    const knuckleTrim = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.014, 0.32), gold);
    knuckleTrim.position.set(0, -0.115, 0.0);
    g.add(knuckleTrim);
    for (const kz of [-0.115, -0.04, 0.035, 0.11]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.01, 5, 8), darkMetal);
      ring.rotation.y = Math.PI / 2;
      ring.position.set(0, -0.068, kz);
      g.add(ring);
    }
    const guardFront = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.15, 0.05), darkMetal);
    guardFront.position.set(0, -0.015, 0.175);
    const guardGold = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.036, 0.064), gold);
    guardGold.position.set(0, 0.052, 0.18);
    g.add(guardFront, guardGold);

    // Bilah perak tajam melengkung ke depan (trench blade + bevel ridge)
    const bladeLen = 0.72 * lenScale;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.135, bladeLen), shinySilverMat);
    blade.position.set(0, 0.018, 0.19 + bladeLen * 0.5);
    g.add(blade);
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.034, bladeLen * 0.88), darkMetal);
    spine.position.set(0, 0.072, 0.19 + bladeLen * 0.44);
    g.add(spine);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.078, 0.28 * lenScale, 4), shinySilverMat);
    tip.rotation.x = Math.PI / 2;
    tip.scale.set(0.22, 1.15, 1.15);
    tip.position.set(0, 0.012, 0.19 + bladeLen + 0.12 * lenScale);
    g.add(tip);

    // Aura aliran angin putih-hijau tipis (emissive #A7F3D0, AdditiveBlending) menyelimuti tepi bilah
    const auraEdge = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.088, bladeLen * 1.16), windAuraMat);
    auraEdge.position.set(0, -0.032, 0.22 + bladeLen * 0.54);
    auraEdge.userData.windAura = true;
    auraEdge.userData.auraPhase = 0;

    const auraJet = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.48 * lenScale, 4), windCoreMat);
    auraJet.rotation.x = Math.PI / 2;
    auraJet.scale.set(0.32, 1.25, 1.0);
    auraJet.position.set(0, 0.012, 0.24 + bladeLen + 0.22 * lenScale);
    auraJet.userData.windAura = true;
    auraJet.userData.auraPhase = 1.4;

    const auraSheath = new THREE.Mesh(new THREE.PlaneGeometry(bladeLen * 1.18, 0.22), windCoreMat);
    auraSheath.rotation.y = Math.PI / 2;
    auraSheath.position.set(0, 0.01, 0.22 + bladeLen * 0.55);
    auraSheath.userData.windAura = true;
    auraSheath.userData.auraPhase = 2.6;
    g.add(auraEdge, auraJet, auraSheath);

    if (tier >= 2) {
      const sideFin = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.44 * lenScale, 4), windAuraMat);
      sideFin.rotation.x = Math.PI / 2;
      sideFin.scale.set(0.28, 1.1, 1);
      sideFin.position.set(0, -0.082, 0.2 + bladeLen * 0.62);
      sideFin.userData.windAura = true;
      sideFin.userData.auraPhase = 3.5;
      g.add(sideFin);
    }
    if (tier >= 3) {
      addPommelCrystal(0.22, 1.0);
    }
    if (tier >= 4) {
      addOrbitHalo(0.24, 0.22);
    }
  } else if (style === 'keris_katana') {
    const lenScale = 1 + tier * 0.085;
    // Gagang kayu cokelat gelap dengan cincin emas & pommel oktahedron
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.36, 8), wood);
    hilt.rotation.x = Math.PI / 2;
    g.add(hilt);
    const gripRing = new THREE.Mesh(new THREE.TorusGeometry(0.047, 0.011, 6, 10), gold);
    gripRing.position.z = -0.04;
    g.add(gripRing);
    const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.064 + tier * 0.005, 0), gold);
    pommel.position.z = -0.2;
    g.add(pommel);

    // Pelindung tangan emas berbevel dengan sayap sudut
    const guardW = 0.28 + tier * 0.055;
    const guardCore = new THREE.Mesh(new THREE.BoxGeometry(guardW, 0.062, 0.095), darkMetal);
    guardCore.position.z = 0.16;
    g.add(guardCore);
    const guardTrim = new THREE.Mesh(new THREE.BoxGeometry(guardW + 0.04, 0.038, 0.11), gold);
    guardTrim.position.z = 0.17;
    g.add(guardTrim);
    const ricasso = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.135, 0.11), gold);
    ricasso.position.set(0, 0.02, 0.24);
    g.add(ricasso);

    for (const dir of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.ConeGeometry(0.044, 0.14 + tier * 0.03, 4), gold);
      wing.position.set(dir * (guardW * 0.56), 0.02, 0.22);
      wing.rotation.z = -dir * 0.98;
      wing.rotation.x = 0.42;
      g.add(wing);
    }

    if (tier >= 2) {
      // Bilah keris luk berfaset tajam + ujung meruncing
      for (let i = 0; i < 4; i++) {
        const seg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.056 - i * 0.005, 0.062 - i * 0.005, 0.25, 4),
          i % 2 === 0 ? metal : glow,
        );
        seg.rotation.x = Math.PI / 2;
        seg.scale.set(0.45, 1, 1.35);
        seg.position.set((i % 2 === 0 ? 1 : -1) * 0.022, 0.02, 0.38 + i * 0.21);
        seg.rotation.y = (i % 2 === 0 ? 1 : -1) * 0.18;
        g.add(seg);
      }
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.46 * lenScale, 4), metal);
      tip.rotation.x = Math.PI / 2;
      tip.scale.set(0.48, 1, 1.3);
      tip.position.set(0, 0.02, 1.18 * lenScale);
      g.add(tip);
    } else {
      // Bilah pedang berfaset intan tajam (diamond cross-section)
      const bladeLen = 0.96 * lenScale;
      const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.072, bladeLen, 4), metal);
      blade.rotation.x = Math.PI / 2;
      blade.scale.set(0.42, 1, 1.28);
      blade.position.set(0, 0.02, 0.26 + bladeLen * 0.5);
      g.add(blade);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.34 * lenScale, 4), metal);
      tip.rotation.x = Math.PI / 2;
      tip.scale.set(0.42, 1, 1.28);
      tip.position.set(0, 0.02, 0.26 + bladeLen + 0.16 * lenScale);
      g.add(tip);
    }

    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.032, 1.06 * lenScale), glow);
    edge.position.set(0, 0.078, 0.72 * lenScale);
    g.add(edge);

    if (tier >= 3) {
      addPommelCrystal(0.24, 1.15);
      for (let i = 0; i < 3; i++) {
        const inlay = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.03, 0.09), gold);
        inlay.position.set(0, 0.02, 0.45 + i * 0.28);
        g.add(inlay);
      }
    }
    if (tier >= 4) {
      addOrbitHalo(0.28, 0.24);
    }
  } else if (style === 'clurit_bayangan') {
    // Karsa Bayangan: Tongkat Energi Hitam-Emas dengan cincin pegangan emas & percikan listrik tipis kuning-ungu (AdditiveBlending)
    const rodBlackMat = new THREE.MeshStandardMaterial({
      color: tier >= 3 ? 0x161020 : 0x0b0812,
      metalness: 0.88,
      roughness: 0.18,
      flatShading: true,
    });
    const rodGoldMat = new THREE.MeshStandardMaterial({
      color: tier >= 4 ? 0xfce078 : 0xe5be4e,
      emissive: tier >= 2 ? 0x926410 : 0x3b2606,
      emissiveIntensity: 0.25 + tier * 0.14,
      metalness: 0.86,
      roughness: 0.22,
      flatShading: true,
    });
    const rodTipMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: accent,
      emissiveIntensity: 0.9 + tier * 0.2,
      roughness: 0.16,
      metalness: 0.25,
      flatShading: true,
    });

    const shaftLen = 1.32 + tier * 0.08;
    const centerZ = 0.28;
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.034, shaftLen, 8),
      rodBlackMat,
    );
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = centerZ;
    g.add(shaft);

    // Garis aksen emas memanjang di sisi atas tongkat
    const goldChannel = new THREE.Mesh(
      new THREE.BoxGeometry(0.016, 0.014, shaftLen - 0.12),
      rodGoldMat,
    );
    goldChannel.position.set(0, 0.032, centerZ);
    g.add(goldChannel);

    // Cincin pegangan emas & pelindung tangan di pangkal genggaman
    for (const gz of [-0.12, 0.0, 0.12]) {
      const gripBand = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.011, 6, 10), rodGoldMat);
      gripBand.position.z = gz;
      g.add(gripBand);
    }

    // Ujung emas berfaset di kedua sisi tongkat energi
    const frontZ = centerZ + shaftLen * 0.5;
    const rearZ = centerZ - shaftLen * 0.5;
    for (const [endZ, dir] of [
      [frontZ, 1],
      [rearZ, -1],
    ] as const) {
      const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.036, 0.09, 6), rodGoldMat);
      ferrule.rotation.x = Math.PI / 2;
      ferrule.position.z = endZ - dir * 0.03;
      const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.042 + tier * 0.004, 0), rodTipMat);
      tip.position.z = endZ + dir * 0.035;
      tip.scale.set(0.78, 0.78, 1.45);
      g.add(ferrule, tip);
    }

    // Percikan listrik tipis kuning-ungu di sepanjang tongkat (AdditiveBlending)
    const sparkYellowMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const sparkVioletMat = new THREE.MeshBasicMaterial({
      color: 0xc084fc,
      transparent: true,
      opacity: 0.86,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const rodSparkSpecs: Array<{ x: number; y: number; z: number; rx: number; ry: number; rz: number; len: number; violet?: boolean }> = [
      { x: 0.025, y: 0.045, z: 0.58, rx: 0.35, ry: 0.25, rz: 0.72, len: 0.24 },
      { x: -0.028, y: -0.035, z: 0.8, rx: -0.32, ry: -0.2, rz: -0.68, len: 0.22, violet: true },
      { x: 0.024, y: 0.038, z: -0.18, rx: 0.28, ry: -0.3, rz: 0.64, len: 0.19, violet: true },
      { x: -0.02, y: 0.04, z: 0.36, rx: -0.25, ry: 0.35, rz: -0.78, len: 0.2 },
    ];
    for (let i = 0; i < rodSparkSpecs.length; i++) {
      const sc = rodSparkSpecs[i];
      const arcGroup = new THREE.Group();
      arcGroup.position.set(sc.x, sc.y, sc.z);
      arcGroup.rotation.set(sc.rx, sc.ry, sc.rz);
      arcGroup.userData.rodSpark = true;
      arcGroup.userData.sparkPhase = i * 1.63;

      const mat = sc.violet ? sparkVioletMat : sparkYellowMat;
      const segA = new THREE.Mesh(new THREE.BoxGeometry(0.011, sc.len, 0.011), mat);
      segA.position.set(0, sc.len * 0.24, 0);
      segA.rotation.z = 0.52;
      const segB = new THREE.Mesh(new THREE.BoxGeometry(0.01, sc.len * 0.82, 0.01), mat);
      segB.position.set(-0.022, -sc.len * 0.2, 0);
      segB.rotation.z = -0.6;
      arcGroup.add(segA, segB);
      g.add(arcGroup);
    }

    if (tier >= 3) {
      addPommelCrystal(frontZ + 0.05, 1.05);
    }
    if (tier >= 4) {
      addOrbitHalo(centerZ + 0.18, 0.2);
    }
  } else if (style === 'tombak_cadas' || style === 'tombak_kayu') {
    const isSandSpear = style === 'tombak_cadas';
    const sandTex = isSandSpear ? createSandGrainTexture() : undefined;
    const sandShaftMat = isSandSpear
      ? new THREE.MeshStandardMaterial({
          color: 0xd4b483,
          map: sandTex,
          roughness: 0.9,
          metalness: 0.05,
          emissive: 0x92623a,
          emissiveIntensity: 0.25,
          flatShading: true,
        })
      : wood;
    const sandBladeMat = isSandSpear
      ? new THREE.MeshStandardMaterial({
          color: 0xdcb982,
          map: sandTex,
          roughness: 0.9,
          metalness: 0.05,
          emissive: 0x92623a,
          emissiveIntensity: 0.28,
          flatShading: true,
        })
      : style === 'tombak_kayu' && tier < 2
        ? glow
        : metal;
    const sandCoreMat = isSandSpear
      ? new THREE.MeshStandardMaterial({
          color: 0xc8a165,
          roughness: 0.86,
          metalness: 0.06,
          emissive: 0xb07437,
          emissiveIntensity: 0.34,
          flatShading: true,
        })
      : glow;
    const sandTrimMat = isSandSpear ? sandCoreMat : darkMetal;

    const shaftLen = 2.04 + tier * 0.08;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.052, shaftLen, 8), sandShaftMat);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = 0.56;
    g.add(shaft);

    // Ujung bawah & cincin pegangan emas (untuk tombak pasir: lilitan aliran pasir emas)
    const buttCap = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.042, 0.14, 8), sandTrimMat);
    buttCap.rotation.x = Math.PI / 2;
    buttCap.position.z = -0.44;
    g.add(buttCap);
    const buttTip = new THREE.Mesh(new THREE.ConeGeometry(0.046, 0.18 + tier * 0.02, 4), isSandSpear ? sandBladeMat : gold);
    buttTip.rotation.x = -Math.PI / 2;
    buttTip.position.z = -0.58;
    g.add(buttTip);
    const gripBand = new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.012, 6, 10), gold);
    gripBand.position.z = 0.22;
    g.add(gripBand);

    if (isSandSpear) {
      // Lilitan aliran pasir halus membalut gagang hingga kepala tombak
      for (const zBand of [-0.12, 0.62, 1.05]) {
        const sandRing = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.014, 5, 10), sandCoreMat);
        sandRing.position.z = zBand;
        sandRing.rotation.x = 0.36;
        g.add(sandRing);
      }
    }

    // Ferrule emas bertingkat & pelindung silang
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.082 + tier * 0.01, 0.068, 0.2 + tier * 0.03, 6),
      sandTrimMat,
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.z = 1.48 + tier * 0.04;
    g.add(collar);
    const collarRing = new THREE.Mesh(new THREE.TorusGeometry(0.086 + tier * 0.01, 0.018, 6, 10), gold);
    collarRing.position.z = 1.54 + tier * 0.04;
    g.add(collarRing);
    const crossbar = new THREE.Mesh(
      new THREE.BoxGeometry(0.28 + tier * 0.06, 0.052, 0.065),
      isSandSpear ? sandCoreMat : gold,
    );
    crossbar.position.z = 1.55 + tier * 0.04;
    g.add(crossbar);

    // Mata tombak berfaset 4 sisi tajam (diamond blade)
    const tipZ = 1.84 + tier * 0.06;
    const head = new THREE.Mesh(
      new THREE.ConeGeometry(0.145 + tier * 0.018, 0.6 + tier * 0.08, 4),
      sandBladeMat,
    );
    head.rotation.x = Math.PI / 2;
    head.scale.set(0.58, 1, 1.15);
    head.position.z = tipZ;
    g.add(head);
    const ridge = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.42 + tier * 0.06, 4), sandCoreMat);
    ridge.rotation.x = Math.PI / 2;
    ridge.position.z = tipZ - 0.08;
    g.add(ridge);

    if (tier >= 2) {
      // Trisula side prongs!
      for (const dir of [-1, 1]) {
        const prong = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.44 + tier * 0.04, 4), sandBladeMat);
        prong.rotation.x = Math.PI / 2;
        prong.position.set(dir * (0.17 + tier * 0.02), 0, tipZ - 0.1);
        g.add(prong);
      }
    }
    if (tier >= 3) {
      addPommelCrystal(1.56 + tier * 0.04, 1.25);
    }
    if (tier >= 4) {
      addOrbitHalo(1.55 + tier * 0.04, 0.26);
    }
  } else if (style === 'gada_besi' || style === 'palu_raksasa') {
    if (style === 'palu_raksasa') {
      // Palu Agung Majapahit (Raksa Agung): palu perang ganda raksasa batu terakota & perunggu Surya
      const darkWood = new THREE.MeshStandardMaterial({
        color: 0x3b2114,
        roughness: 0.84,
        metalness: 0.05,
      });
      const basaltIron = new THREE.MeshStandardMaterial({
        color: tier >= 3 ? 0x3b261f : 0x261a16,
        metalness: 0.72,
        roughness: 0.34,
        flatShading: true,
      });
      const terracottaBronze = new THREE.MeshStandardMaterial({
        color: tier >= 2 ? 0xa34321 : 0x8a371c,
        metalness: 0.65,
        roughness: 0.36,
        flatShading: true,
      });

      const shaftLen = 1.48 + tier * 0.09;
      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.062, 0.076, shaftLen, 8),
        darkWood,
      );
      shaft.rotation.x = Math.PI / 2;
      shaft.position.z = 0.5;
      g.add(shaft);

      // Cincin penguat gagang & ujung bawah perunggu
      for (const rz of [-0.08, 0.25, 0.62]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.016, 6, 10), gold);
        ring.position.z = rz;
        g.add(ring);
      }
      const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), gold);
      pommel.position.z = -0.28;
      g.add(pommel);

      // Kepala palu raksasa ganda berbentuk blok candi Trowulan berfaset (bukan gada berduri!)
      const headZ = 1.2 + tier * 0.06;
      const coreW = 0.72 + tier * 0.07;
      const coreH = 0.44 + tier * 0.04;
      const coreD = 0.42 + tier * 0.03;

      const centerBlock = new THREE.Mesh(
        new THREE.BoxGeometry(coreW * 0.56, coreH, coreD),
        terracottaBronze,
      );
      centerBlock.position.z = headZ;
      g.add(centerBlock);

      const centerBand = new THREE.Mesh(
        new THREE.BoxGeometry(coreW * 0.22, coreH + 0.06, coreD + 0.06),
        gold,
      );
      centerBand.position.z = headZ;
      g.add(centerBand);

      // Dua blok pemukul kiri & kanan berfaset tajam + pelat tabrak emas + permata Surya menyala
      for (const side of [-1, 1]) {
        const faceBlock = new THREE.Mesh(
          new THREE.CylinderGeometry(coreH * 0.56, coreH * 0.64, coreW * 0.28, 6),
          basaltIron,
        );
        faceBlock.rotation.z = side * (Math.PI / 2);
        faceBlock.position.set(side * (coreW * 0.36), 0, headZ);
        g.add(faceBlock);

        const rim = new THREE.Mesh(
          new THREE.TorusGeometry(coreH * 0.55, 0.032, 6, 6),
          gold,
        );
        rim.rotation.y = Math.PI / 2;
        rim.position.set(side * (coreW * 0.48), 0, headZ);
        g.add(rim);

        const runeGem = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.11 + tier * 0.015, 0),
          tier >= 2 ? crystal : glow,
        );
        runeGem.position.set(side * (coreW * 0.52), 0, headZ);
        runeGem.scale.set(0.45, 1.0, 1.0);
        g.add(runeGem);
      }

      // Mahkota tombak Surya di puncak palu
      const apex = new THREE.Mesh(
        new THREE.ConeGeometry(0.09, 0.34 + tier * 0.03, 4),
        tier >= 3 ? crystal : gold,
      );
      apex.rotation.x = Math.PI / 2;
      apex.position.z = headZ + coreD * 0.5 + 0.14;
      g.add(apex);

      if (tier >= 2) {
        for (const sy of [-1, 1]) {
          const ridge = new THREE.Mesh(new THREE.BoxGeometry(coreW * 0.82, 0.055, 0.08), glow);
          ridge.position.set(0, sy * (coreH * 0.52), headZ);
          g.add(ridge);
        }
      }
      if (tier >= 3) {
        const halo = new THREE.Mesh(new THREE.TorusGeometry(coreH * 0.78, 0.025, 6, 12), glow);
        halo.position.z = headZ;
        halo.rotation.y = Math.PI / 2;
        g.add(halo);
      }
    } else {
      // gada_besi (Gatot Loha): gada baja gelap berfaset dengan sayap/flange emas & gagang kayu
      const shaftLen = 1.24 + tier * 0.07;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.062, shaftLen, 8), wood);
      shaft.rotation.x = Math.PI / 2;
      shaft.position.z = 0.4;
      g.add(shaft);

      const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.05, 0.14, 8), darkMetal);
      pommel.rotation.x = Math.PI / 2;
      pommel.position.z = -0.22;
      g.add(pommel);
      const pommelTip = new THREE.Mesh(new THREE.OctahedronGeometry(0.056, 0), gold);
      pommelTip.position.z = -0.32;
      g.add(pommelTip);
      const gripRing = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.013, 6, 10), gold);
      gripRing.position.z = 0.16;
      g.add(gripRing);

      const headZ = 1.06 + tier * 0.05;
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.076, 0.2, 6), darkMetal);
      collar.rotation.x = Math.PI / 2;
      collar.position.z = headZ - 0.3;
      g.add(collar);
      const collarRing = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.02, 6, 10), gold);
      collarRing.position.z = headZ - 0.21;
      g.add(collarRing);

      const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28 + tier * 0.028, 0), darkMetal);
      head.position.z = headZ;
      g.add(head);

      const band = new THREE.Mesh(new THREE.TorusGeometry(0.25 + tier * 0.022, 0.032, 6, 12), gold);
      band.position.z = headZ;
      g.add(band);
      const bandCross = new THREE.Mesh(new THREE.TorusGeometry(0.25 + tier * 0.022, 0.022, 6, 12), gold);
      bandCross.rotation.x = Math.PI / 2;
      bandCross.position.z = headZ;
      g.add(bandCross);

      const spikeCount = tier >= 2 ? 6 : 4;
      for (let i = 0; i < spikeCount; i++) {
        const a = (i / spikeCount) * Math.PI * 2;
        const sp = new THREE.Mesh(
          new THREE.ConeGeometry(0.054, 0.22 + tier * 0.02, 4),
          i % 2 === 0 ? gold : tier >= 1 ? glow : metal,
        );
        sp.position.set(Math.cos(a) * (0.28 + tier * 0.02), Math.sin(a) * (0.28 + tier * 0.02), headZ);
        sp.rotation.z = a - Math.PI / 2;
        g.add(sp);
      }

      const crown = new THREE.Mesh(
        new THREE.ConeGeometry(0.075, 0.26 + tier * 0.02, 4),
        tier >= 3 ? crystal : gold,
      );
      crown.rotation.x = Math.PI / 2;
      crown.position.z = headZ + 0.34;
      g.add(crown);
    }

    const headZForHalo = style === 'palu_raksasa' ? 1.2 + tier * 0.06 : 1.06 + tier * 0.05;
    if (tier >= 4) {
      addOrbitHalo(headZForHalo, style === 'palu_raksasa' ? 0.56 : 0.38);
    }
  } else if (style === 'cambuk_air') {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.36, 8), wood);
    handle.rotation.x = Math.PI / 2;
    g.add(handle);
    const guardRing = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.016, 6, 10), gold);
    guardRing.position.z = 0.16;
    g.add(guardRing);
    const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.058, 0), gold);
    pommel.position.z = -0.2;
    g.add(pommel);

    const reach = 1 + tier * 0.08;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0.16),
      new THREE.Vector3(0.18, 0.08, 0.62 * reach),
      new THREE.Vector3(-0.14, 0.04, 1.12 * reach),
      new THREE.Vector3(0.08, 0.12, 1.56 * reach),
    ]);
    const whip = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.044 + tier * 0.006, 5, false), glow);
    g.add(whip);

    // Cincin emas pengikat sepanjang cambuk
    for (const t of [0.28, 0.56, 0.82]) {
      const pt = curve.getPoint(t);
      const segRing = new THREE.Mesh(new THREE.OctahedronGeometry(0.062, 0), gold);
      segRing.position.copy(pt);
      segRing.scale.set(0.85, 0.85, 0.55);
      g.add(segRing);
    }

    const tipSpike = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.2, 4), tier >= 1 ? crystal : metal);
    tipSpike.rotation.x = Math.PI / 2;
    tipSpike.position.set(0.08, 0.12, 1.62 * reach);
    g.add(tipSpike);

    if (tier >= 2) {
      const curve2 = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0.18),
        new THREE.Vector3(-0.15, 0.06, 0.65 * reach),
        new THREE.Vector3(0.16, 0.1, 1.18 * reach),
        new THREE.Vector3(0.08, 0.12, 1.56 * reach),
      ]);
      const whip2 = new THREE.Mesh(new THREE.TubeGeometry(curve2, 14, 0.024, 5, false), gold);
      g.add(whip2);
    }
    if (tier >= 3) {
      addPommelCrystal(0.2, 1.15);
    }
    if (tier >= 4) {
      addOrbitHalo(0.32, 0.24);
    }
  } else if (style === 'kipas_daun') {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.046, 0.36, 8), wood);
    handle.rotation.x = Math.PI / 2;
    g.add(handle);
    const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.056, 0), gold);
    pommel.position.z = -0.2;
    g.add(pommel);
    const pivotCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.058, 0.08, 6), gold);
    pivotCollar.rotation.x = Math.PI / 2;
    pivotCollar.position.z = 0.18;
    g.add(pivotCollar);

    const radius = 0.5 + tier * 0.055;
    const fanMat = glow.clone();
    fanMat.side = THREE.DoubleSide;
    const fan = new THREE.Mesh(new THREE.CircleGeometry(radius, 10, -Math.PI * 0.44, Math.PI * 0.88), fanMat);
    fan.position.z = 0.22;
    fan.rotation.x = -Math.PI / 2;
    fan.rotation.z = -Math.PI / 2;
    g.add(fan);

    // 5 bilah tulang kipas emas tajam
    for (const a of [-0.62, -0.31, 0, 0.31, 0.62]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.036, 0.56 + tier * 0.05), a === 0 ? gold : darkMetal);
      rib.position.set(Math.sin(a) * 0.28, 0, 0.22 + Math.cos(a) * 0.26);
      rib.rotation.y = a;
      g.add(rib);
      const bladeTip = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.14, 4), metal);
      bladeTip.position.set(Math.sin(a) * (radius + 0.03), 0, 0.22 + Math.cos(a) * (radius + 0.03));
      bladeTip.rotation.x = Math.PI / 2;
      bladeTip.rotation.z = -a;
      g.add(bladeTip);
    }

    const trimArc = new THREE.Mesh(
      new THREE.TorusGeometry(radius, 0.024, 5, 12, Math.PI * 0.86),
      gold,
    );
    trimArc.position.z = 0.22;
    trimArc.rotation.x = -Math.PI / 2;
    trimArc.rotation.z = -Math.PI * 0.93;
    g.add(trimArc);

    if (tier >= 3) {
      addPommelCrystal(0.24, 1.2);
    }
    if (tier >= 4) {
      addOrbitHalo(0.32, 0.26);
    }
  } else {
    // belati_petir: Kunai tiga cabang (Tri-prong Hiraishin kunai) logam gelap berlis emas,
    // gagang bertuliskan aksara emas & kilatan petir kecil (AdditiveBlending)
    const gripMat = new THREE.MeshStandardMaterial({
      map: createKunaiRuneGripTexture(),
      roughness: 0.72,
      metalness: 0.12,
    });
    const kunaiSteelMat = new THREE.MeshStandardMaterial({
      color: tier >= 3 ? 0x626b7a : 0x3b4250,
      metalness: 0.86,
      roughness: 0.24,
      flatShading: true,
    });
    const ridgeGoldMat = new THREE.MeshStandardMaterial({
      color: tier >= 4 ? 0xfce078 : 0xdcb444,
      emissive: accent,
      emissiveIntensity: 0.22 + tier * 0.16,
      metalness: 0.85,
      roughness: 0.22,
      flatShading: true,
    });

    // Gagang terbalut kain krem-emas beraksara & cincin pommel di pangkal
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.044, 0.34, 8), gripMat);
    hilt.rotation.x = Math.PI / 2;
    hilt.position.z = -0.02;
    g.add(hilt);

    const pommelRing = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.017, 6, 12), darkMetal);
    pommelRing.position.z = -0.23;
    g.add(pommelRing);

    const bolster = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.052, 0.065, 6), ridgeGoldMat);
    bolster.rotation.x = Math.PI / 2;
    bolster.position.z = 0.16;
    g.add(bolster);

    // Bilah tengah utama (tombak berlian berfaset logam gelap + garis tepi emas)
    const bladeLen = 0.86 + tier * 0.1;
    const centerBlade = new THREE.Mesh(new THREE.ConeGeometry(0.115 + tier * 0.01, bladeLen, 4), kunaiSteelMat);
    centerBlade.rotation.x = Math.PI / 2;
    centerBlade.rotation.y = Math.PI / 4;
    centerBlade.scale.set(1.05, 1, 0.36);
    centerBlade.position.z = 0.2 + bladeLen * 0.5;
    g.add(centerBlade);

    // Tulang tengah & lis emas menyala di sepanjang bilah tengah
    const centerRidge = new THREE.Mesh(new THREE.ConeGeometry(0.048, bladeLen * 0.94, 4), ridgeGoldMat);
    centerRidge.rotation.x = Math.PI / 2;
    centerRidge.rotation.y = Math.PI / 4;
    centerRidge.scale.set(0.55, 1, 0.52);
    centerRidge.position.z = 0.2 + bladeLen * 0.47;
    g.add(centerRidge);

    // Dua cabang luar menyapu ke belakang (ciri khas Tri-prong Kunai)
    for (const dir of [-1, 1] as const) {
      const shoulderArm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.042, 0.14), kunaiSteelMat);
      shoulderArm.position.set(dir * 0.115, 0, 0.26);
      shoulderArm.rotation.y = dir * 0.55;
      g.add(shoulderArm);

      const prong = new THREE.Mesh(new THREE.ConeGeometry(0.072 + tier * 0.006, 0.38 + tier * 0.03, 4), kunaiSteelMat);
      prong.rotation.x = -Math.PI / 2;
      prong.rotation.z = dir * 0.36;
      prong.scale.set(0.88, 1, 0.42);
      prong.position.set(dir * (0.195 + tier * 0.012), 0, 0.2);
      g.add(prong);

      const prongEdge = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.046, 0.24), ridgeGoldMat);
      prongEdge.position.set(dir * 0.175, 0, 0.24);
      prongEdge.rotation.y = -dir * 0.36;
      g.add(prongEdge);
    }

    // Kilatan petir kecil di bilah kunai (AdditiveBlending, sangat ringan)
    const sparkYellowMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const sparkCyanMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const sparkConfigs: Array<{ x: number; y: number; z: number; rx: number; ry: number; rz: number; len: number; cyan?: boolean }> = [
      { x: 0.05, y: 0.06, z: 0.52, rx: 0.35, ry: 0.2, rz: 0.75, len: 0.24 },
      { x: -0.06, y: 0.04, z: 0.72, rx: -0.3, ry: -0.25, rz: -0.65, len: 0.26 },
      { x: 0.12, y: 0.05, z: 0.38, rx: 0.2, ry: 0.4, rz: 0.9, len: 0.2, cyan: true },
      { x: -0.11, y: -0.04, z: 0.44, rx: -0.25, ry: -0.35, rz: -0.85, len: 0.2, cyan: true },
      { x: 0.02, y: -0.05, z: 0.86, rx: 0.4, ry: 0.15, rz: 0.55, len: 0.19 },
    ];
    for (let i = 0; i < sparkConfigs.length; i++) {
      const sc = sparkConfigs[i];
      const arcGroup = new THREE.Group();
      arcGroup.position.set(sc.x, sc.y, sc.z);
      arcGroup.rotation.set(sc.rx, sc.ry, sc.rz);
      arcGroup.userData.kunaiSpark = true;
      arcGroup.userData.sparkPhase = i * 1.47;

      const mat = sc.cyan ? sparkCyanMat : sparkYellowMat;
      const segA = new THREE.Mesh(new THREE.BoxGeometry(0.014, sc.len, 0.014), mat);
      segA.position.set(0, sc.len * 0.25, 0);
      segA.rotation.z = 0.48;
      const segB = new THREE.Mesh(new THREE.BoxGeometry(0.012, sc.len * 0.85, 0.012), mat);
      segB.position.set(-0.025, -sc.len * 0.2, 0);
      segB.rotation.z = -0.58;
      arcGroup.add(segA, segB);
      g.add(arcGroup);
    }

    if (tier >= 3) {
      addPommelCrystal(0.22, 1.15);
    }
    if (tier >= 4) {
      addOrbitHalo(0.32, 0.22);
    }
  }

  return g;
}

export function setHeroWeaponTier(
  fighter: ArticulatedFighter,
  style: WeaponStyle,
  accent: number,
  tier: number,
): void {
  const replacePivotWeapon = (pivot: THREE.Group) => {
    while (pivot.children.length > 0) {
      const child = pivot.children[0];
      pivot.remove(child);
      child.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
    }
    pivot.add(buildWeapon(style, accent, tier));
  };
  replacePivotWeapon(fighter.weaponPivot);
  if (fighter.offhandWeaponPivot) {
    replacePivotWeapon(fighter.offhandWeaponPivot);
  }
}

/**
 * Efek visual aura/elemen unik di sekeliling tubuh masing-masing dari 10 karakter.
 * Ringan di HP (geometri low-poly, tanpa PointLight & tanpa alokasi di loop update).
 */
function buildElementalBodyEffect(
  element: ElementId,
  accentHex: number,
): { group: THREE.Group; update: (elapsed: number, dt: number, boost?: number) => void } {
  const group = new THREE.Group();
  const makeBasic = (color: number, opacity: number, additive = false) =>
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });

  if (element === 'api') {
    // Raden Agni: lidah api menyala berputar naik secara asinkron + bara api Merapi
    const flames: Array<{ m: THREE.Mesh; angle: number; radius: number; speed: number; baseY: number; phase: number }> = [];
    const outerMat = makeBasic(0xff5214, 0.85, true);
    const innerMat = makeBasic(0xffe066, 0.92, true);
    const emberMat = makeBasic(0xff9f1c, 0.9, true);
    const coneGeo = new THREE.ConeGeometry(0.14, 0.48, 4);
    const coreGeo = new THREE.ConeGeometry(0.08, 0.3, 4);
    const emberGeo = new THREE.OctahedronGeometry(0.055, 0);

    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(coneGeo, outerMat);
      const core = new THREE.Mesh(coreGeo, innerMat);
      core.position.y = -0.05;
      m.add(core);
      group.add(m);
      const phase = (i / 6) * Math.PI * 2;
      flames.push({
        m,
        angle: phase,
        radius: 0.72 + (i % 2) * 0.14,
        speed: 1.5 + (i % 3) * 0.28,
        baseY: 0.42 + (i % 3) * 0.34,
        phase,
      });
    }
    const embers: Array<{ m: THREE.Mesh; angle: number; phase: number; radius: number; cycle: number; speed: number }> = [];
    for (let i = 0; i < 6; i++) {
      const em = new THREE.Mesh(emberGeo, emberMat);
      group.add(em);
      const phase = (i / 6) * Math.PI * 2 + 0.5;
      embers.push({
        m: em,
        angle: phase,
        phase,
        radius: 0.82 + (i % 2) * 0.18,
        cycle: i / 6,
        speed: 0.55 + (i % 3) * 0.16,
      });
    }
    return {
      group,
      update: (t, dt, boost = 0) => {
        const b = Math.max(0, Math.min(1.5, boost));
        const speedMult = 1 + b * 1.9;
        const sizeMult = 1 + b * 0.32;
        outerMat.opacity = Math.min(1, 0.78 + b * 0.2 + Math.sin(t * 9.5) * 0.06);
        innerMat.opacity = Math.min(1, 0.86 + b * 0.14 + Math.cos(t * 13.2) * 0.06);
        emberMat.opacity = Math.min(1, 0.84 + b * 0.16);
        for (let i = 0; i < flames.length; i++) {
          const f = flames[i];
          f.angle += dt * f.speed * speedMult;
          const lift = (Math.sin(t * (3.2 + i * 0.35) + f.phase) * 0.5 + 0.5) * (0.52 + b * 0.18);
          const r = f.radius + Math.sin(t * 2.4 + f.phase) * 0.06;
          f.m.position.set(Math.cos(f.angle) * r, f.baseY + lift, Math.sin(f.angle) * r);
          const flicker = 0.76 + Math.sin(t * (10 + i * 1.3) + f.phase) * 0.24 + Math.cos(t * 17 + i) * 0.08;
          f.m.scale.set(0.95 * sizeMult, Math.max(0.4, flicker * 1.15 * sizeMult), 0.95 * sizeMult);
          f.m.rotation.set(Math.sin(t * 7 + i) * 0.18, -f.angle, Math.cos(t * 6 + i) * 0.18);
        }
        for (let i = 0; i < embers.length; i++) {
          const e = embers[i];
          e.angle += dt * 1.45 * speedMult;
          e.cycle = (e.cycle + dt * e.speed * (1 + b * 0.85)) % 1;
          const er = e.radius - e.cycle * 0.18;
          e.m.position.set(Math.cos(e.angle) * er, 0.28 + e.cycle * 2.15, Math.sin(e.angle) * er);
          const sc = Math.sin(e.cycle * Math.PI) * (1.2 + b * 0.35);
          e.m.scale.setScalar(Math.max(0.05, sc));
          e.m.rotation.y = t * (4 + b * 3) + i;
        }
      },
    };
  }

  if (element === 'air') {
    // Sari Tirta: 3 lengkungan pita pusaran air biru muda (AdditiveBlending) + 10 tetesan air & kabut berkilau
    const ribbonMat = makeBasic(0x38bdf8, 0.56, true);
    const ribbon2Mat = makeBasic(0xbae6fd, 0.5, true);
    const ribbon3Mat = makeBasic(0x7dd3fc, 0.46, true);
    const dropMat = makeBasic(0xe0f2fe, 0.88, true);

    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.048, 5, 28, Math.PI * 1.48), ribbonMat);
    ring1.position.y = 1.02;
    ring1.rotation.set(Math.PI * 0.43, 0.3, 0);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.038, 5, 24, Math.PI * 1.38), ribbon2Mat);
    ring2.position.y = 1.32;
    ring2.rotation.set(Math.PI * 0.56, -0.34, 0.8);
    const ring3 = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.03, 5, 24, Math.PI * 1.2), ribbon3Mat);
    ring3.position.y = 0.64;
    ring3.rotation.set(Math.PI * 0.5, 0.16, 1.6);
    group.add(ring1, ring2, ring3);

    const dropGeo = new THREE.SphereGeometry(0.068, 6, 6);
    const drops: Array<{ m: THREE.Mesh; phase: number; r: number; yOff: number }> = [];
    for (let i = 0; i < 10; i++) {
      const m = new THREE.Mesh(dropGeo, i % 3 === 0 ? dropMat : ribbon3Mat);
      m.scale.set(0.8, 1.45, 0.8);
      group.add(m);
      drops.push({
        m,
        phase: (i / 10) * Math.PI * 2,
        r: 0.74 + (i % 3) * 0.14,
        yOff: 0.48 + (i % 4) * 0.32,
      });
    }

    // Mist droplet points ringan di sekeliling tubuh
    const mistCount = 20;
    const mistPos = new Float32Array(mistCount * 3);
    const mistGeo = new THREE.BufferGeometry();
    mistGeo.setAttribute('position', new THREE.BufferAttribute(mistPos, 3));
    const mistMat = new THREE.PointsMaterial({
      color: 0xbae6fd,
      map: createSoftSandDotTexture(),
      size: 0.14,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });
    const mistPoints = new THREE.Points(mistGeo, mistMat);
    mistPoints.frustumCulled = false;
    group.add(mistPoints);

    let waterAngle = 0;
    return {
      group,
      update: (t, dt, boost = 0) => {
        const b = Math.max(0, Math.min(1.5, boost));
        const speedMult = 1 + b * 1.95;
        waterAngle += dt * speedMult;
        ribbonMat.opacity = Math.min(0.92, 0.56 + b * 0.24);
        ribbon2Mat.opacity = Math.min(0.9, 0.5 + b * 0.26);
        ribbon3Mat.opacity = Math.min(0.88, 0.46 + b * 0.24);
        dropMat.opacity = Math.min(1, 0.86 + b * 0.14);
        mistMat.opacity = Math.min(0.95, 0.68 + b * 0.22);

        ring1.rotation.z = waterAngle * 2.7;
        ring1.position.y = 0.98 + Math.sin(t * 2.2) * 0.16;
        ring1.scale.setScalar(1 + b * 0.14);
        ring2.rotation.z = -waterAngle * 3.1;
        ring2.position.y = 1.32 + Math.cos(t * 2.6) * 0.14;
        ring2.scale.setScalar(1 + b * 0.16);
        ring3.rotation.z = waterAngle * 2.1;
        ring3.position.y = 0.62 + Math.sin(t * 1.9 + 1.2) * 0.14;
        ring3.scale.setScalar(1 + b * 0.12);

        for (let i = 0; i < drops.length; i++) {
          const d = drops[i];
          const a = waterAngle * 2.4 + d.phase;
          const dr = d.r + b * 0.12;
          d.m.position.set(
            Math.cos(a) * dr,
            d.yOff + Math.sin(t * 3.6 + d.phase * 2) * (0.28 + b * 0.08),
            Math.sin(a) * dr,
          );
          const sc = 0.92 + b * 0.28;
          d.m.scale.set(0.8 * sc, 1.45 * sc, 0.8 * sc);
          d.m.rotation.z = Math.sin(t * 3 + i) * 0.35;
        }

        const attr = mistGeo.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < mistCount; i++) {
          const cyc = (t * 0.55 + i / mistCount) % 1;
          const a = waterAngle * 1.85 + i * 2.399;
          const r = 0.62 + Math.sin(cyc * Math.PI) * 0.44 + b * 0.16;
          attr.setXYZ(i, Math.cos(a) * r, 0.22 + cyc * 1.85, Math.sin(a) * r);
        }
        attr.needsUpdate = true;
      },
    };
  }

  if (element === 'kilat') {
    // Kilat Jaya: sambaran zigzag listrik kuning-putih berkedip di sekitar tubuh + percikan cepat
    const boltMat = makeBasic(0xfacc15, 0.95, true);
    const coreMat = makeBasic(0xfefce8, 0.95, true);
    const sparkGeo = new THREE.OctahedronGeometry(0.06, 0);
    const bolts: Array<{ g: THREE.Group; phase: number }> = [];
    for (let i = 0; i < 5; i++) {
      const bg = new THREE.Group();
      const seg1 = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.34, 0.045), i % 2 === 0 ? boltMat : coreMat);
      seg1.position.set(0, 0.14, 0);
      seg1.rotation.z = 0.48;
      const seg2 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.3, 0.04), boltMat);
      seg2.position.set(0.06, -0.08, 0);
      seg2.rotation.z = -0.62;
      const seg3 = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.28, 0.032), coreMat);
      seg3.position.set(-0.04, -0.28, 0);
      seg3.rotation.z = 0.42;
      bg.add(seg1, seg2, seg3);
      group.add(bg);
      bolts.push({ g: bg, phase: i * 1.93 });
    }
    const sparks: Array<{ m: THREE.Mesh; phase: number }> = [];
    for (let i = 0; i < 6; i++) {
      const s = new THREE.Mesh(sparkGeo, i % 2 === 0 ? boltMat : coreMat);
      group.add(s);
      sparks.push({ m: s, phase: (i / 6) * Math.PI * 2 });
    }
    let boltClock = 0;
    let sparkAngle = 0;
    return {
      group,
      update: (t, dt, boost = 0) => {
        const b = Math.max(0, Math.min(1.5, boost));
        boltClock += dt * (1 + b * 2.1);
        sparkAngle += dt * (1 + b * 2.2);
        boltMat.opacity = Math.min(1, 0.85 + b * 0.15);
        for (let i = 0; i < bolts.length; i++) {
          const bl = bolts[i];
          const flick = Math.sin(t * 28 + bl.phase * 5) + Math.sin(t * 43 + bl.phase * 2) + b * 1.25;
          bl.g.visible = flick > -0.25;
          if (!bl.g.visible) continue;
          const step = Math.floor(boltClock * 14 + i * 2.1);
          const a = step * 2.399 + bl.phase;
          const r = 0.68 + ((step * 37) % 10) * 0.025 + b * 0.08;
          bl.g.position.set(Math.cos(a) * r, 0.62 + ((step * 17) % 10) * 0.12, Math.sin(a) * r);
          bl.g.rotation.set(Math.sin(step * 1.7) * 0.7, -a, Math.cos(step * 2.3) * 0.8);
          bl.g.scale.setScalar((0.8 + ((step * 13) % 5) * 0.12) * (1 + b * 0.34));
        }
        for (let i = 0; i < sparks.length; i++) {
          const s = sparks[i];
          const a = sparkAngle * 5.2 + s.phase;
          const r = 0.76 + Math.sin(t * 12 + i) * 0.12 + b * 0.12;
          s.m.position.set(Math.cos(a) * r, 0.85 + Math.cos(t * 9 + s.phase * 3) * 0.55, Math.sin(a) * r);
          s.m.scale.setScalar((0.75 + Math.abs(Math.sin(t * 18 + i)) * 0.75) * (1 + b * 0.38));
        }
      },
    };
  }

  if (element === 'tanah') {
    // Ki Bima Bhumi: pita pusaran pasir cokelat-emas (#C8A165) + partikel pasir lembut & serpihan basalt
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x8b6743, roughness: 0.92, metalness: 0.05, flatShading: true });
    const sandRibbonMat = makeBasic(0xc8a165, 0.56, false);
    const sandRibbon2Mat = makeBasic(0xe5c996, 0.42, true);
    const veinMat = makeBasic(0xd4af37, 0.55, true);

    const groundRing = new THREE.Mesh(new THREE.RingGeometry(0.78, 0.96, 12), veinMat);
    groundRing.rotation.x = -Math.PI / 2;
    groundRing.position.y = 0.09;
    group.add(groundRing);

    const sandSwirlLow = new THREE.Mesh(
      new THREE.TorusGeometry(0.84, 0.048, 5, 24, Math.PI * 1.48),
      sandRibbonMat,
    );
    sandSwirlLow.position.y = 0.36;
    sandSwirlLow.rotation.set(Math.PI * 0.46, 0.18, 0);

    const sandSwirlMid = new THREE.Mesh(
      new THREE.TorusGeometry(0.78, 0.036, 5, 22, Math.PI * 1.25),
      sandRibbon2Mat,
    );
    sandSwirlMid.position.y = 0.95;
    sandSwirlMid.rotation.set(Math.PI * 0.54, -0.28, 1.1);
    group.add(sandSwirlLow, sandSwirlMid);

    const shardGeo = new THREE.DodecahedronGeometry(0.11, 0);
    const shards: Array<{ m: THREE.Mesh; phase: number; r: number; y: number }> = [];
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(shardGeo, rockMat);
      m.scale.set(0.95, 1.18, 0.72);
      group.add(m);
      shards.push({ m, phase: (i / 4) * Math.PI * 2, r: 0.94 + (i % 2) * 0.12, y: 0.55 + (i % 2) * 0.42 });
    }

    // Partikel pasir lembut berputar di sekitar tubuh dan kaki (THREE.Points ringan)
    const sandCount = 28;
    const sandPos = new Float32Array(sandCount * 3);
    const sandGeo = new THREE.BufferGeometry();
    sandGeo.setAttribute('position', new THREE.BufferAttribute(sandPos, 3));
    const sandPtsMat = new THREE.PointsMaterial({
      color: 0xc8a165,
      map: createSoftSandDotTexture(),
      size: 0.18,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      sizeAttenuation: true,
    });
    const sandPoints = new THREE.Points(sandGeo, sandPtsMat);
    sandPoints.frustumCulled = false;
    group.add(sandPoints);

    let earthAngle = 0;
    return {
      group,
      update: (t, dt, boost = 0) => {
        const b = Math.max(0, Math.min(1.5, boost));
        earthAngle += dt * (1 + b * 2.1);
        veinMat.opacity = Math.min(0.92, 0.5 + b * 0.3);
        sandRibbonMat.opacity = Math.min(0.84, 0.54 + b * 0.24);
        sandRibbon2Mat.opacity = Math.min(0.82, 0.42 + b * 0.28);
        sandPtsMat.size = 0.17 + b * 0.08;

        groundRing.rotation.z = earthAngle * 0.95;
        groundRing.scale.setScalar(1 + b * 0.2);

        sandSwirlLow.rotation.z = earthAngle * 2.2;
        sandSwirlLow.position.y = 0.34 + Math.sin(t * 2.1) * 0.12;
        sandSwirlLow.scale.setScalar(1 + b * 0.16);

        sandSwirlMid.rotation.z = -earthAngle * 1.9;
        sandSwirlMid.position.y = 0.96 + Math.cos(t * 1.8) * 0.14;
        sandSwirlMid.scale.setScalar(1 + b * 0.18);

        for (let i = 0; i < shards.length; i++) {
          const s = shards[i];
          const a = earthAngle * 1.15 + s.phase;
          const sr = s.r + b * 0.22;
          s.m.position.set(Math.cos(a) * sr, s.y + Math.sin(t * 2.0 + s.phase) * 0.14 + b * 0.2, Math.sin(a) * sr);
          s.m.rotation.set(earthAngle * 0.8 + i, earthAngle * 1.1, i * 0.5);
          const sc = 1 + b * 0.18;
          s.m.scale.set(0.95 * sc, 1.18 * sc, 0.72 * sc);
        }

        const attr = sandGeo.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < sandCount; i++) {
          const cyc = (t * (0.36 + b * 0.28) + i / sandCount) % 1;
          const a = earthAngle * 2.25 + i * 2.399;
          const r = 0.64 + Math.sin(cyc * Math.PI) * (0.34 + b * 0.22) + (i % 3) * 0.08;
          attr.setXYZ(i, Math.cos(a) * r, 0.12 + cyc * 1.85, Math.sin(a) * r);
        }
        attr.needsUpdate = true;
      },
    };
  }

  if (element === 'udara') {
    // Arya Bayu: 3 pita pusaran angin semi-transparan (#CCFBF1, opacity 0.45, AdditiveBlending) + helai hembusan angin
    const arcMat = makeBasic(0xccfbf1, 0.45, true);
    const arc2Mat = makeBasic(0xa7f3d0, 0.42, true);
    const arcs: Array<{ m: THREE.Mesh; speed: number; baseY: number; baseR: number }> = [];
    const ribbonSpecs = [
      { r: 0.78, tube: 0.044, arcLen: Math.PI * 1.48, y: 0.36, tiltX: Math.PI * 0.47, tiltY: 0.14, speed: 3.1 },
      { r: 0.92, tube: 0.042, arcLen: Math.PI * 1.38, y: 0.96, tiltX: Math.PI * 0.56, tiltY: -0.26, speed: -3.7 },
      { r: 0.84, tube: 0.034, arcLen: Math.PI * 1.32, y: 1.46, tiltX: Math.PI * 0.44, tiltY: 0.28, speed: 4.2 },
    ];
    for (let i = 0; i < ribbonSpecs.length; i++) {
      const rs = ribbonSpecs[i];
      const m = new THREE.Mesh(
        new THREE.TorusGeometry(rs.r, rs.tube, 5, 24, rs.arcLen),
        i % 2 === 0 ? arcMat : arc2Mat,
      );
      m.rotation.set(rs.tiltX, rs.tiltY, i * 2.1);
      m.position.y = rs.y;
      m.scale.set(1, 1, 0.45);
      group.add(m);
      arcs.push({ m, speed: rs.speed, baseY: rs.y, baseR: rs.r });
    }
    const wispGeo = new THREE.BoxGeometry(0.035, 0.025, 0.36);
    const wisps: Array<{ m: THREE.Mesh; phase: number; cycle: number }> = [];
    for (let i = 0; i < 6; i++) {
      const w = new THREE.Mesh(wispGeo, arcMat);
      group.add(w);
      wisps.push({ m: w, phase: (i / 6) * Math.PI * 2, cycle: i / 6 });
    }
    let windAngle = 0;
    return {
      group,
      update: (t, dt, boost = 0) => {
        const b = Math.max(0, Math.min(1.5, boost));
        const speedMult = 1 + b * 2.4;
        windAngle += dt * speedMult;
        arcMat.opacity = Math.min(0.88, 0.45 + b * 0.28);
        arc2Mat.opacity = Math.min(0.82, 0.42 + b * 0.26);
        for (let i = 0; i < arcs.length; i++) {
          const ar = arcs[i];
          ar.m.rotation.z = windAngle * ar.speed + i * 2.1;
          ar.m.position.y = ar.baseY + Math.sin(t * 2.8 + i * 1.3) * 0.12;
          const sc = 1 + b * 0.24;
          ar.m.scale.set(sc, sc, 0.45 * (1 + b * 0.3));
        }
        for (let i = 0; i < wisps.length; i++) {
          const w = wisps[i];
          w.cycle = (w.cycle + dt * 1.35 * (1 + b * 1.15)) % 1;
          const a = windAngle * 4.4 + w.phase;
          const r = 0.68 + w.cycle * 0.38 + b * 0.22;
          w.m.position.set(Math.cos(a) * r, 0.24 + w.cycle * 1.85, Math.sin(a) * r);
          w.m.rotation.y = -a;
          w.m.scale.setScalar((Math.sin(w.cycle * Math.PI) * 1.05 + 0.08) * (1 + b * 0.32));
        }
      },
    };
  }

  if (element === 'besi') {
    // Gatot Loha: 4 perisai pelat baja heksagonal bertepi emas + cincin giroskop logam
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.9, roughness: 0.22, flatShading: true });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, emissive: 0xd4af37, emissiveIntensity: 0.08, metalness: 0.88, roughness: 0.25, flatShading: true });
    const gyro = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.025, 6, 20), trimMat);
    gyro.position.y = 1.15;
    gyro.rotation.set(0.95, 0.35, 0);
    group.add(gyro);

    const plateGeo = new THREE.CylinderGeometry(0.18, 0.14, 0.045, 6);
    const rimGeo = new THREE.TorusGeometry(0.165, 0.018, 4, 6);
    const plates: Array<{ g: THREE.Group; phase: number }> = [];
    for (let i = 0; i < 4; i++) {
      const pg = new THREE.Group();
      const plate = new THREE.Mesh(plateGeo, steelMat);
      plate.rotation.x = Math.PI / 2;
      const rim = new THREE.Mesh(rimGeo, trimMat);
      pg.add(plate, rim);
      group.add(pg);
      plates.push({ g: pg, phase: (i / 4) * Math.PI * 2 });
    }
    let steelAngle = 0;
    return {
      group,
      update: (t, dt, boost = 0) => {
        const b = Math.max(0, Math.min(1.5, boost));
        steelAngle += dt * (1 + b * 2.1);
        trimMat.emissiveIntensity = 0.08 + b * 0.95;
        gyro.rotation.y = steelAngle * 1.35;
        gyro.rotation.z = steelAngle * 0.7;
        gyro.scale.setScalar(1 + b * 0.12);
        for (let i = 0; i < plates.length; i++) {
          const p = plates[i];
          const a = steelAngle * 1.6 + p.phase;
          const r = 0.92 + b * 0.16;
          p.g.position.set(Math.cos(a) * r, 1.08 + Math.sin(t * 2.2 + p.phase) * 0.14, Math.sin(a) * r);
          p.g.rotation.y = -a + Math.PI / 2;
          p.g.scale.setScalar(1 + b * 0.16);
        }
      },
    };
  }

  if (element === 'daun') {
    // Dewi Daun: 9 helai daun zamrud berputar naik membentuk spiral + serbuk sari emas
    const leafMat1 = makeBasic(0x4ade80, 0.9, false);
    const leafMat2 = makeBasic(0x84cc16, 0.88, false);
    const pollenMat = makeBasic(0xfde047, 0.85, true);
    const leafGeo = new THREE.OctahedronGeometry(0.12, 0);
    const pollenGeo = new THREE.OctahedronGeometry(0.042, 0);

    const leaves: Array<{ m: THREE.Mesh; phase: number; speed: number; r: number; cycle: number }> = [];
    for (let i = 0; i < 9; i++) {
      const m = new THREE.Mesh(leafGeo, i % 2 === 0 ? leafMat1 : leafMat2);
      m.scale.set(0.55, 1.45, 0.14);
      group.add(m);
      leaves.push({
        m,
        phase: (i / 9) * Math.PI * 2,
        speed: 1.9 + (i % 3) * 0.35,
        r: 0.74 + (i % 3) * 0.14,
        cycle: i / 9,
      });
    }
    const pollens: Array<{ m: THREE.Mesh; phase: number }> = [];
    for (let i = 0; i < 5; i++) {
      const p = new THREE.Mesh(pollenGeo, pollenMat);
      group.add(p);
      pollens.push({ m: p, phase: i * 1.25 });
    }
    let leafAngle = 0;
    return {
      group,
      update: (t, dt, boost = 0) => {
        const b = Math.max(0, Math.min(1.5, boost));
        const speedMult = 1 + b * 2.0;
        leafAngle += dt * speedMult;
        pollenMat.opacity = Math.min(1, 0.82 + b * 0.18);
        for (let i = 0; i < leaves.length; i++) {
          const l = leaves[i];
          l.cycle = (l.cycle + dt * 0.38 * (1 + b * 1.1)) % 1;
          const a = leafAngle * l.speed + l.phase;
          const r = l.r + Math.sin(l.cycle * Math.PI * 2) * 0.12 + b * 0.12;
          l.m.position.set(Math.cos(a) * r, 0.25 + l.cycle * 1.95, Math.sin(a) * r);
          l.m.rotation.set(leafAngle * 2.6 + i, -a, leafAngle * 3.1 + l.phase);
          const sc = 1 + b * 0.24;
          l.m.scale.set(0.55 * sc, 1.45 * sc, 0.14 * sc);
        }
        for (let i = 0; i < pollens.length; i++) {
          const p = pollens[i];
          const a = -leafAngle * 1.5 + p.phase;
          p.m.position.set(Math.cos(a) * (0.85 + b * 0.1), 0.85 + Math.sin(t * 2.5 + p.phase) * 0.55, Math.sin(a) * (0.85 + b * 0.1));
          p.m.scale.setScalar((0.7 + Math.sin(t * 6 + i) * 0.35) * (1 + b * 0.4));
        }
      },
    };
  }

  if (element === 'bayangan') {
    // Karsa Bayangan: gumpalan kabut bayangan ungu-hitam + bara gerhana ungu neon
    const darkWispMat = makeBasic(0x1b0b29, 0.72, false);
    const violetMat = makeBasic(0xc084fc, 0.85, true);
    const ringMat = makeBasic(0x3b0764, 0.48, false);
    const shadowRing = new THREE.Mesh(new THREE.RingGeometry(0.62, 1.04, 18), ringMat);
    shadowRing.rotation.x = -Math.PI / 2;
    shadowRing.position.y = 0.06;
    group.add(shadowRing);

    const wispGeo = new THREE.DodecahedronGeometry(0.16, 0);
    const orbGeo = new THREE.OctahedronGeometry(0.068, 0);
    const wisps: Array<{ m: THREE.Mesh; phase: number; y: number }> = [];
    for (let i = 0; i < 5; i++) {
      const m = new THREE.Mesh(wispGeo, darkWispMat);
      m.scale.set(0.95, 1.5, 0.65);
      group.add(m);
      wisps.push({ m, phase: (i / 5) * Math.PI * 2, y: 0.45 + (i % 3) * 0.34 });
    }
    const orbs: Array<{ m: THREE.Mesh; phase: number }> = [];
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(orbGeo, violetMat);
      group.add(m);
      orbs.push({ m, phase: (i / 4) * Math.PI * 2 });
    }
    let shadowAngle = 0;
    return {
      group,
      update: (t, dt, boost = 0) => {
        const b = Math.max(0, Math.min(1.5, boost));
        shadowAngle += dt * (1 + b * 2.1);
        ringMat.opacity = Math.min(0.9, 0.48 + b * 0.34);
        violetMat.opacity = Math.min(1, 0.84 + b * 0.16);
        shadowRing.rotation.z = -shadowAngle * 1.4;
        const rs = 0.96 + Math.sin(t * 2.8) * 0.08 + b * 0.18;
        shadowRing.scale.setScalar(rs);
        for (let i = 0; i < wisps.length; i++) {
          const w = wisps[i];
          const a = -shadowAngle * 1.85 + w.phase;
          const r = 0.72 + Math.sin(t * 2.4 + i) * 0.1 + b * 0.14;
          w.m.position.set(Math.cos(a) * r, w.y + Math.sin(t * 3.1 + w.phase) * 0.22, Math.sin(a) * r);
          w.m.rotation.set(shadowAngle * 1.2 + i, -a, Math.sin(t * 2 + i) * 0.4);
          const sc = 1 + b * 0.2;
          w.m.scale.set(0.95 * sc, 1.5 * sc, 0.65 * sc);
        }
        for (let i = 0; i < orbs.length; i++) {
          const o = orbs[i];
          const a = shadowAngle * 2.4 + o.phase;
          const or = 0.86 + b * 0.12;
          o.m.position.set(Math.cos(a) * or, 1.15 + Math.cos(t * 3.2 + o.phase) * 0.4, Math.sin(a) * or);
          o.m.rotation.y = shadowAngle * 4;
          o.m.scale.setScalar((0.8 + Math.sin(t * 7 + i) * 0.25) * (1 + b * 0.42));
        }
      },
    };
  }

  if (element === 'raksasa') {
    // Raksa Agung: cincin seismik emas Surya Majapahit di tanah + serpihan batu candi terakota mengorbit
    const terracottaMat = new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.72, metalness: 0.22, flatShading: true });
    const amberGlow = makeBasic(0xf59e0b, 0.72, true);
    const pulseRing = new THREE.Mesh(new THREE.RingGeometry(0.86, 1.08, 12), amberGlow);
    pulseRing.rotation.x = -Math.PI / 2;
    pulseRing.position.y = 0.08;
    group.add(pulseRing);

    const shardGeo = new THREE.BoxGeometry(0.18, 0.34, 0.12);
    const goldEdgeGeo = new THREE.BoxGeometry(0.2, 0.06, 0.14);
    const monoliths: Array<{ g: THREE.Group; phase: number }> = [];
    for (let i = 0; i < 6; i++) {
      const mg = new THREE.Group();
      const s = new THREE.Mesh(shardGeo, terracottaMat);
      const cap = new THREE.Mesh(goldEdgeGeo, amberGlow);
      cap.position.y = 0.16;
      mg.add(s, cap);
      group.add(mg);
      monoliths.push({ g: mg, phase: (i / 6) * Math.PI * 2 });
    }
    let titanAngle = 0;
    return {
      group,
      update: (t, dt, boost = 0) => {
        const b = Math.max(0, Math.min(1.5, boost));
        titanAngle += dt * (1 + b * 1.9);
        pulseRing.rotation.z = titanAngle * 0.75;
        const ps = 0.94 + Math.sin(t * 3.0) * 0.12 + b * 0.32;
        pulseRing.scale.setScalar(ps);
        amberGlow.opacity = Math.min(1, 0.52 + Math.sin(t * 3.4) * 0.2 + b * 0.42);
        for (let i = 0; i < monoliths.length; i++) {
          const m = monoliths[i];
          const a = titanAngle * 1.1 + m.phase;
          const mr = 0.96 + b * 0.22;
          m.g.position.set(Math.cos(a) * mr, 0.72 + Math.sin(t * 1.9 + m.phase) * 0.18 + (i % 2) * 0.26 + b * 0.24, Math.sin(a) * mr);
          m.g.rotation.set(Math.sin(t + i) * 0.2, -a, Math.cos(t * 1.3 + i) * 0.18);
          m.g.scale.setScalar(1 + b * 0.2);
        }
      },
    };
  }

  // element === 'kayu' (Wira Rimba): dua sulur akar naik melilit + tunas daun & spora hutan
  const vineMat = new THREE.MeshStandardMaterial({ color: 0x5c3d22, roughness: 0.85, metalness: 0.05 });
  const sproutMat = makeBasic(accentHex || 0x86efac, 0.88, false);
  const sporeMat = makeBasic(0xbef264, 0.85, true);
  const vines: THREE.Mesh[] = [];
  for (let s = 0; s < 2; s++) {
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 12; k++) {
      const f = k / 12;
      const a = f * Math.PI * 2.2 + s * Math.PI;
      const r = 0.74 + Math.sin(f * Math.PI) * 0.14;
      pts.push(new THREE.Vector3(Math.cos(a) * r, 0.18 + f * 1.55, Math.sin(a) * r));
    }
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, 0.042, 5, false), vineMat);
    group.add(tube);
    vines.push(tube);
  }
  const budGeo = new THREE.OctahedronGeometry(0.085, 0);
  const buds: Array<{ m: THREE.Mesh; phase: number; isSpore: boolean }> = [];
  for (let i = 0; i < 6; i++) {
    const isSpore = i % 2 === 1;
    const m = new THREE.Mesh(budGeo, isSpore ? sporeMat : sproutMat);
    if (!isSpore) m.scale.set(0.65, 1.35, 0.28);
    group.add(m);
    buds.push({ m, phase: (i / 6) * Math.PI * 2, isSpore });
  }
  let woodAngle = 0;
  return {
    group,
    update: (t, dt, boost = 0) => {
      const b = Math.max(0, Math.min(1.5, boost));
      woodAngle += dt * (1 + b * 1.95);
      sporeMat.opacity = Math.min(1, 0.82 + b * 0.18);
      vines[0].rotation.y = woodAngle * 0.65;
      vines[1].rotation.y = woodAngle * 0.65 + 0.08 * Math.sin(t * 2.0);
      vines[0].scale.setScalar(1 + b * 0.08);
      vines[1].scale.setScalar(1 + b * 0.08);
      for (let i = 0; i < buds.length; i++) {
        const bd = buds[i];
        const a = woodAngle * (bd.isSpore ? 1.55 : 0.95) + bd.phase;
        const r = (bd.isSpore ? 0.88 : 0.78) + b * 0.14;
        bd.m.position.set(Math.cos(a) * r, 0.55 + ((i % 3) * 0.42) + Math.sin(t * 2.4 + bd.phase) * 0.18, Math.sin(a) * r);
        bd.m.rotation.set(woodAngle * 1.5, -a, woodAngle * 2.0);
        const sc = 1 + b * 0.3;
        if (bd.isSpore) bd.m.scale.setScalar(sc);
        else bd.m.scale.set(0.65 * sc, 1.35 * sc, 0.28 * sc);
      }
    },
  };
}

export function createHeroModel(
  char: CharacterDefinition,
  weaponTier = 0,
  graphicsQuality: GraphicsQuality = 'hemat',
): ArticulatedFighter {
  const root = new THREE.Group();
  const hitMeshes: THREE.Mesh[] = [];

  const shadowPlane = addShadowDisc(root, 0.95);

  const isRaksa = char.id === 'raksa-agung';
  const isAgni = char.id === 'raden-agni';
  const isBima = char.id === 'ki-bima-bhumi';
  const isTirta = char.id === 'sari-tirta';
  const isArya = char.id === 'arya-bayu';
  const isKilat = char.id === 'kilat-jaya';
  const isKarsa = char.id === 'karsa-bayangan';

  // Global PBR material standard untuk seluruh 10 karakter
  const primaryMat = new THREE.MeshStandardMaterial({
    color: isArya ? 0x166534 : char.colorPrimary,
    roughness: isKilat ? 0.56 : isKarsa ? 0.38 : isRaksa ? 0.36 : isArya ? 0.42 : 0.3,
    metalness: isKilat ? 0.28 : isKarsa ? 0.55 : isRaksa ? 0.62 : isArya ? 0.48 : 0.78,
    flatShading: true,
  });
  const batikTex = createBatikTexture(
    isRaksa ? '#6E2C1B' : isArya ? '#14532D' : char.colorHex,
    isRaksa ? '#F59E0B' : '#D4AF37',
  );
  const clothMat = new THREE.MeshStandardMaterial({
    map: batikTex,
    roughness: 0.85,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: char.colorSecondary,
    roughness: isKilat ? 0.55 : 0.28,
    metalness: isKilat ? 0.24 : 0.78,
    flatShading: true,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd4af37,
    metalness: 0.85,
    roughness: 0.25,
    flatShading: true,
  });
  const blackSteelMat = new THREE.MeshStandardMaterial({
    color: 0x161920,
    metalness: 0.85,
    roughness: 0.25,
    flatShading: true,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: char.skinColor,
    roughness: 0.62,
    metalness: 0.02,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: char.colorAccent,
    emissive: char.colorAccent,
    emissiveIntensity: 0.62,
    roughness: 0.28,
    metalness: 0.22,
    flatShading: true,
  });

  // Material khusus Kilat Jaya (sesuai ilustrasi referensi)
  const kilatNavyMat = isKilat
    ? new THREE.MeshStandardMaterial({
        color: 0x17254a,
        roughness: 0.58,
        metalness: 0.24,
        flatShading: true,
      })
    : primaryMat;
  const kilatTealMat = isKilat
    ? new THREE.MeshStandardMaterial({
        color: 0x205675,
        roughness: 0.5,
        metalness: 0.26,
        flatShading: true,
      })
    : primaryMat;
  const kilatHairMat = isKilat
    ? new THREE.MeshStandardMaterial({
        color: 0x171a21,
        roughness: 0.76,
        metalness: 0.08,
        flatShading: true,
      })
    : darkMat;
  const kilatSilverMat = isKilat
    ? new THREE.MeshStandardMaterial({
        color: 0xc8d0dc,
        metalness: 0.88,
        roughness: 0.22,
        flatShading: true,
      })
    : goldMat;
  const kilatLeatherMat = isKilat
    ? new THREE.MeshStandardMaterial({
        color: 0x6b472e,
        roughness: 0.82,
        metalness: 0.05,
        flatShading: true,
      })
    : darkMat;
  const kilatLeatherDarkMat = isKilat
    ? new THREE.MeshStandardMaterial({
        color: 0x452b1a,
        roughness: 0.84,
        metalness: 0.05,
        flatShading: true,
      })
    : darkMat;
  const kilatParchmentMat = isKilat
    ? new THREE.MeshStandardMaterial({
        color: 0xe6d7b2,
        roughness: 0.86,
        metalness: 0.02,
        flatShading: true,
      })
    : clothMat;
  const kilatParangMat = isKilat
    ? new THREE.MeshStandardMaterial({
        map: createParangBatikTexture('#152242', '#d4af37'),
        roughness: 0.72,
        metalness: 0.14,
        side: THREE.DoubleSide,
      })
    : clothMat;
  const kilatSarungMat = isKilat
    ? new THREE.MeshStandardMaterial({
        map: createStripedSarungTexture('#1a2c64', '#d4af37'),
        roughness: 0.78,
        metalness: 0.08,
        side: THREE.DoubleSide,
      })
    : clothMat;

  const karsaArmorMat = isKarsa
    ? new THREE.MeshStandardMaterial({
        color: 0x1b0c2e,
        roughness: 0.36,
        metalness: 0.58,
        flatShading: true,
      })
    : primaryMat;
  const karsaObsidianMat = isKarsa
    ? new THREE.MeshStandardMaterial({
        color: 0x0b0512,
        roughness: 0.42,
        metalness: 0.48,
        flatShading: true,
      })
    : blackSteelMat;
  const karsaHairMat = isKarsa
    ? new THREE.MeshStandardMaterial({
        color: 0x16141d,
        roughness: 0.78,
        metalness: 0.08,
        flatShading: true,
      })
    : darkMat;
  const karsaGoldMat = isKarsa
    ? new THREE.MeshStandardMaterial({
        color: 0xe6c152,
        metalness: 0.84,
        roughness: 0.24,
        flatShading: true,
      })
    : goldMat;
  const karsaCrystalMat = isKarsa
    ? new THREE.MeshStandardMaterial({
        color: 0xf5d0fe,
        emissive: 0xd946ef,
        emissiveIntensity: 0.88,
        roughness: 0.14,
        metalness: 0.18,
        flatShading: true,
      })
    : accentMat;
  const karsaSarungMat = isKarsa
    ? new THREE.MeshStandardMaterial({
        map: createKarsaSarungTexture('#2c1644', '#e8c456'),
        roughness: 0.78,
        metalness: 0.08,
        side: THREE.DoubleSide,
      })
    : clothMat;

  const body = new THREE.Group();
  body.position.y = 0.95;
  root.add(body);

  // Legs (pivoted at hip -> knee -> ankle) — paha, lutut & pergelangan kaki berartikulasi
  const makeLeg = (xOff: number) => {
    const leg = new THREE.Group();
    leg.position.set(xOff, -0.02, 0);
    const thigh = new THREE.Mesh(
      new THREE.BoxGeometry(isRaksa ? 0.29 : 0.27, 0.5, isRaksa ? 0.3 : 0.28),
      isKilat ? kilatNavyMat : isKarsa ? karsaObsidianMat : blackSteelMat,
    );
    thigh.position.y = -0.25;
    leg.add(thigh);

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.49, 0);
    let shin: THREE.Mesh;

    const anklePivot = new THREE.Group();
    anklePivot.position.set(0, -0.39, 0);

    if (isKilat) {
      // Kilat Jaya: celana biru tua, pelilit tulang kering dengan dua lis emas & sandal pendekar terbuka
      const pantCuff = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.13, 0.26), kilatNavyMat);
      pantCuff.position.y = -0.06;
      shin = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.29, 0.21), kilatNavyMat);
      shin.position.y = -0.23;
      const shinBandTop = new THREE.Mesh(new THREE.BoxGeometry(0.218, 0.036, 0.226), goldMat);
      shinBandTop.position.y = -0.14;
      const shinBandBot = new THREE.Mesh(new THREE.BoxGeometry(0.218, 0.036, 0.226), goldMat);
      shinBandBot.position.y = -0.32;
      kneePivot.add(pantCuff, shin, shinBandTop, shinBandBot);

      // Sandal terbuka (sol biru tua + tali emas + jari kaki kulit terlihat di depan)
      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.048, 0.36), kilatNavyMat);
      sole.position.set(0, -0.031, 0.055);
      const soleTrim = new THREE.Mesh(new THREE.BoxGeometry(0.248, 0.018, 0.368), blackSteelMat);
      soleTrim.position.set(0, -0.008, 0.055);
      const toes = new THREE.Mesh(new THREE.BoxGeometry(0.205, 0.058, 0.115), skinMat);
      toes.position.set(0, 0.018, 0.165);
      const footStrap = new THREE.Mesh(new THREE.BoxGeometry(0.235, 0.068, 0.12), kilatNavyMat);
      footStrap.position.set(0, 0.024, 0.03);
      const footStrapGold = new THREE.Mesh(new THREE.BoxGeometry(0.242, 0.022, 0.13), goldMat);
      footStrapGold.position.set(0, 0.052, 0.03);
      anklePivot.add(sole, soleTrim, toes, footStrap, footStrapGold);
    } else if (isKarsa) {
      // Karsa Bayangan: pelindung kaki hitam-ungu dengan tulang kering & wajik lutut emas + sepatu tempur emas
      shin = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.4, 0.24), karsaArmorMat);
      shin.position.y = -0.19;
      const knee = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), karsaGoldMat);
      knee.position.set(0, 0, 0.14);
      knee.scale.set(1.05, 1.15, 0.52);
      const shinRidge = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.3, 0.05), karsaGoldMat);
      shinRidge.position.set(0, -0.21, 0.125);
      kneePivot.add(shin, knee, shinRidge);

      const bootBase = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.11, 0.36), karsaGoldMat);
      bootBase.position.set(0, 0, 0.05);
      const bootCuff = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.055, 0.26), karsaObsidianMat);
      bootCuff.position.set(0, 0.055, 0.01);
      anklePivot.add(bootBase, bootCuff);
    } else {
      shin = new THREE.Mesh(
        new THREE.CylinderGeometry(isRaksa ? 0.13 : 0.118, isRaksa ? 0.11 : 0.1, 0.44, 8),
        primaryMat,
      );
      shin.position.y = -0.19;
      const knee = new THREE.Mesh(new THREE.OctahedronGeometry(isRaksa ? 0.11 : 0.095, 0), goldMat);
      knee.position.set(0, 0, 0.155);
      knee.scale.set(1.05, 0.95, 0.65);
      const shinRidge = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.3, 0.055), goldMat);
      shinRidge.position.set(0, -0.21, 0.125);
      kneePivot.add(shin, knee, shinRidge);

      const wrap = new THREE.Mesh(
        new THREE.BoxGeometry(isRaksa ? 0.26 : 0.24, isRaksa ? 0.12 : 0.11, isRaksa ? 0.38 : 0.35),
        goldMat,
      );
      wrap.position.set(0, 0, 0.05);
      anklePivot.add(wrap);
    }

    kneePivot.add(anklePivot);
    leg.add(kneePivot);
    hitMeshes.push(thigh, shin);
    return { leg, kneePivot, anklePivot };
  };
  const legLData = makeLeg(isRaksa ? -0.2 : -0.185);
  const legRData = makeLeg(isRaksa ? 0.2 : 0.185);
  const legL = legLData.leg;
  const legR = legRData.leg;
  body.add(legL, legR);

  // Upper body pivot at waist (allows independent hip/leg planting vs torso twist in martial arts!)
  const upperBody = new THREE.Group();
  upperBody.position.set(0, 0, 0);
  body.add(upperBody);

  const skirtMeshes: THREE.Object3D[] = [];
  let chestEmblem: THREE.Mesh | undefined;
  let sash: THREE.Group;

  if (isKilat) {
    // 1) Baju beskap biru tua beraksen garis & kancing emas vertikal + kerah pelindung dada emas
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.74, 0.42), kilatNavyMat);
    torso.position.y = 0.36;
    upperBody.add(torso);
    hitMeshes.push(torso);

    const innerNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 0.12, 8), kilatNavyMat);
    innerNeck.position.y = 0.75;
    const innerNeckGold = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.018, 6, 12), goldMat);
    innerNeckGold.rotation.x = Math.PI / 2;
    innerNeckGold.position.y = 0.79;
    upperBody.add(innerNeck, innerNeckGold);

    // Pelindung dada/leher emas (gorget) + dua kancing bulat emas di bahu dada
    const gorget = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.11, 6), goldMat);
    gorget.position.set(0, 0.64, 0.06);
    gorget.scale.set(1.15, 1, 0.92);
    upperBody.add(gorget);

    const centerPlacket = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.47, 0.036), goldMat);
    centerPlacket.position.set(0, 0.35, 0.218);
    upperBody.add(centerPlacket);

    for (const side of [-1, 1] as const) {
      const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.028, 8), goldMat);
      stud.rotation.x = Math.PI / 2;
      stud.position.set(side * 0.16, 0.56, 0.225);
      upperBody.add(stud);
    }

    // 3 kancing pengait horizontal emas vertikal di tengah beskap
    for (const yPos of [0.46, 0.34, 0.22]) {
      const claspBar = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.03, 0.034), goldMat);
      claspBar.position.set(0, yPos, 0.222);
      const claspGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), goldMat);
      claspGem.position.set(0, yPos, 0.238);
      claspGem.scale.set(1.1, 0.9, 0.5);
      upperBody.add(claspBar, claspGem);
    }

    // 2) Jubah luar biru tua berkerah tinggi megah & berlis emas
    // Kerah tinggi melengkung di belakang dan samping kepala (aman saat kepala menoleh)
    const backCollar = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.29, 0.06), kilatNavyMat);
    backCollar.position.set(0, 0.84, -0.25);
    backCollar.rotation.x = -0.28;
    const backCollarTrim = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.04, 0.068), goldMat);
    backCollarTrim.position.set(0, 0.98, -0.29);
    backCollarTrim.rotation.x = -0.28;
    upperBody.add(backCollar, backCollarTrim);

    for (const side of [-1, 1] as const) {
      const sideCollar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.29, 0.42), kilatNavyMat);
      sideCollar.position.set(side * 0.37, 0.83, -0.05);
      sideCollar.rotation.z = -side * 0.34;
      sideCollar.rotation.y = side * 0.16;
      const sideCollarTopTrim = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.038, 0.44), goldMat);
      sideCollarTopTrim.position.set(side * 0.42, 0.965, -0.05);
      sideCollarTopTrim.rotation.z = -side * 0.34;
      sideCollarTopTrim.rotation.y = side * 0.16;
      const sideCollarFrontTrim = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.3, 0.04), goldMat);
      sideCollarFrontTrim.position.set(side * 0.35, 0.82, 0.15);
      sideCollarFrontTrim.rotation.z = -side * 0.32;

      // Lapel depan jubah & lapisan bahu jubah berlis emas
      const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.56, 0.08), kilatNavyMat);
      lapel.position.set(side * 0.26, 0.38, 0.215);
      lapel.rotation.z = side * 0.06;
      const lapelEdge = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.58, 0.09), goldMat);
      lapelEdge.position.set(side * 0.185, 0.38, 0.22);
      lapelEdge.rotation.z = side * 0.06;

      const coatShoulder = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.44), kilatNavyMat);
      coatShoulder.position.set(side * 0.46, 0.67, 0);
      coatShoulder.rotation.z = -side * 0.24;
      const shoulderGold = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.044, 0.46), goldMat);
      shoulderGold.position.set(side * 0.47, 0.72, 0);
      shoulderGold.rotation.z = -side * 0.24;

      upperBody.add(
        sideCollar,
        sideCollarTopTrim,
        sideCollarFrontTrim,
        lapel,
        lapelEdge,
        coatShoulder,
        shoulderGold,
      );
    }

    // 3) Sabuk kulit cokelat + tas pinggang kulit kiri (+X) + gulungan perkamen di belakang (-Z)
    const leatherBelt = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.11, 0.47), kilatLeatherDarkMat);
    leatherBelt.position.y = 0.04;
    upperBody.add(leatherBelt);

    const beltBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.05), goldMat);
    beltBuckle.position.set(0, 0.04, 0.245);
    upperBody.add(beltBuckle);

    // Tas pinggang kulit cokelat di pinggang kiri karakter (+X)
    const pouchGroup = new THREE.Group();
    pouchGroup.position.set(0.41, -0.05, 0.07);
    pouchGroup.rotation.set(0.06, 0.12, 0.24);
    const pouchBody = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.2, 0.2), kilatLeatherMat);
    const pouchFlap = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.1, 0.215), kilatLeatherDarkMat);
    pouchFlap.position.set(0.012, 0.045, 0);
    const pouchStud = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.036, 0.036), goldMat);
    pouchStud.position.set(0.09, -0.005, 0);
    pouchGroup.add(pouchBody, pouchFlap, pouchStud);
    upperBody.add(pouchGroup);

    // Gulungan perkamen di punggung bawah (-Z)
    const scrollGroup = new THREE.Group();
    scrollGroup.position.set(0.06, 0.08, -0.3);
    scrollGroup.rotation.z = 0.12;
    const scrollPaper = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.092, 0.52, 10), kilatParchmentMat);
    scrollPaper.rotation.z = Math.PI / 2;
    const scrollCore = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.64, 8), kilatLeatherDarkMat);
    scrollCore.rotation.z = Math.PI / 2;
    scrollGroup.add(scrollPaper, scrollCore);
    for (const dir of [-1, 1] as const) {
      const capBand = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.098, 0.06, 10), kilatNavyMat);
      capBand.rotation.z = Math.PI / 2;
      capBand.position.x = dir * 0.17;
      const capGold = new THREE.Mesh(new THREE.TorusGeometry(0.096, 0.015, 6, 10), goldMat);
      capGold.rotation.y = Math.PI / 2;
      capGold.position.x = dir * 0.2;
      scrollGroup.add(capBand, capGold);
    }
    upperBody.add(scrollGroup);

    // 4) Kain sarung batik garis biru-emas di pinggang
    const sarungWrap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.355, 0.44, 0.38, 8),
      kilatSarungMat,
    );
    sarungWrap.position.y = -0.15;
    sarungWrap.scale.set(1.06, 1, 0.72);
    body.add(sarungWrap);

    const sarungFrontPanel = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.4, 0.045), kilatSarungMat);
    sarungFrontPanel.position.set(0, -0.16, 0.27);
    sarungFrontPanel.rotation.x = -0.18;
    body.add(sarungFrontPanel);

    const sarungFrontTrim = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.04, 0.052), goldMat);
    sarungFrontTrim.position.set(0, -0.35, 0.305);
    sarungFrontTrim.rotation.x = -0.18;
    body.add(sarungFrontTrim);
    skirtMeshes.push(sarungWrap, sarungFrontPanel, sarungFrontTrim);

    // 5) Bagian bawah jubah panjang mengembang dengan lis emas & motif Batik Parang emas
    for (const side of [-1, 1] as const) {
      const coatWing = new THREE.Group();
      coatWing.position.set(side * 0.36, -0.02, 0.02);
      coatWing.rotation.z = side * 0.28;

      const wingUpper = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.44, 0.56), kilatNavyMat);
      wingUpper.position.set(0, -0.22, -0.04);
      const wingParang = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.24, 0.6), kilatParangMat);
      wingParang.position.set(0, -0.54, -0.04);
      const wingFrontGold = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.68, 0.042), goldMat);
      wingFrontGold.position.set(0, -0.33, 0.255);
      const wingBotGold = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.61), goldMat);
      wingBotGold.position.set(0, -0.66, -0.04);
      coatWing.add(wingUpper, wingParang, wingFrontGold, wingBotGold);
      body.add(coatWing);
      skirtMeshes.push(coatWing);
    }

    const coatBackUpper = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.46, 0.055), kilatNavyMat);
    coatBackUpper.position.set(0, -0.24, -0.29);
    coatBackUpper.rotation.x = 0.22;
    const coatBackParang = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.24, 0.058), kilatParangMat);
    coatBackParang.position.set(0, -0.56, -0.36);
    coatBackParang.rotation.x = 0.22;
    const coatBackGold = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.04, 0.064), goldMat);
    coatBackGold.position.set(0, -0.675, -0.385);
    coatBackGold.rotation.x = 0.22;
    body.add(coatBackUpper, coatBackParang, coatBackGold);
    skirtMeshes.push(coatBackUpper, coatBackParang, coatBackGold);

    // Sash belakang ringan (pita ujung ikat kepala / tali jubah atas, bebas benturan gulungan)
    sash = new THREE.Group();
    sash.position.set(0, 0.68, -0.26);
    const ribbonL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.032, 0.42), kilatNavyMat);
    ribbonL.position.set(0.09, -0.04, -0.2);
    ribbonL.rotation.set(0.32, 0.22, 0);
    const ribbonR = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.03, 0.36), kilatTealMat);
    ribbonR.position.set(-0.08, -0.08, -0.17);
    ribbonR.rotation.set(0.45, -0.18, 0);
    sash.add(ribbonL, ribbonR);
    upperBody.add(sash);
  } else if (isKarsa) {
    // Karsa Bayangan: Zirah hitam-ungu berbingkai emas cerah, permata dada ungu-pink, & sarung batik garis ungu-emas
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.74, 0.43), karsaArmorMat);
    torso.position.y = 0.36;
    upperBody.add(torso);
    hitMeshes.push(torso);

    const chestInset = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.38, 0.47), karsaObsidianMat);
    chestInset.position.y = 0.47;
    upperBody.add(chestInset);

    const topBevel = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.046, 0.49), karsaGoldMat);
    topBevel.position.y = 0.67;
    const bottomBevel = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.046, 0.49), karsaGoldMat);
    bottomBevel.position.y = 0.27;
    const leftBevel = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.44, 0.49), karsaGoldMat);
    leftBevel.position.set(-0.3, 0.47, 0);
    const rightBevel = leftBevel.clone();
    rightBevel.position.x = 0.3;

    // Permata wajik ungu-pink bercahaya di tengah dada dengan bingkai gelap
    const gemBacking = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.06), karsaArmorMat);
    gemBacking.position.set(0, 0.47, 0.22);
    chestEmblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.115, 0), karsaCrystalMat);
    chestEmblem.position.set(0, 0.47, 0.27);
    chestEmblem.scale.set(1.0, 1.24, 0.46);

    const backPlate = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.42, 0.07), karsaObsidianMat);
    backPlate.position.set(0, 0.47, -0.23);

    // Pelindung leher/kerah emas megah di atas dada
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.33, 0.13, 6), karsaGoldMat);
    collar.position.set(0, 0.72, 0.02);
    collar.scale.set(1.12, 1, 0.94);

    upperBody.add(
      topBevel,
      bottomBevel,
      leftBevel,
      rightBevel,
      gemBacking,
      chestEmblem,
      backPlate,
      collar,
    );

    // Sabuk pinggang emas dengan gesper berlian hitam-ungu
    const waistBelt = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.15, 0.49), karsaGoldMat);
    waistBelt.position.y = 0.06;
    const buckle = new THREE.Mesh(new THREE.OctahedronGeometry(0.088, 0), karsaObsidianMat);
    buckle.position.set(0, 0.06, 0.26);
    buckle.scale.set(1.25, 0.9, 0.45);
    upperBody.add(waistBelt, buckle);

    // Zirah bahu hitam-ungu berlapis pelat emas & duri bahu emas
    for (const side of [-1, 1] as const) {
      const pg = new THREE.Group();
      pg.position.set(side * 0.47, 0.65, 0);
      pg.rotation.z = -side * 0.24;
      const joint = new THREE.Mesh(new THREE.SphereGeometry(0.125, 10, 8), karsaObsidianMat);
      joint.position.set(-side * 0.05, -0.06, 0);
      const lower = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.13, 0.34), karsaObsidianMat);
      lower.position.set(side * 0.05, -0.055, 0);
      const mid = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.11, 0.38), karsaArmorMat);
      mid.position.y = 0.03;
      const goldPlate = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.055, 0.42), karsaGoldMat);
      goldPlate.position.y = 0.105;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.14, 4), karsaGoldMat);
      spike.position.set(side * 0.075, 0.19, 0);
      spike.rotation.z = -side * 0.32;
      pg.add(joint, lower, mid, goldPlate, spike);
      upperBody.add(pg);
    }

    // Kain sarung batik garis ungu-emas di pinggang
    const sarungWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.355, 0.45, 0.39, 8), karsaSarungMat);
    sarungWrap.position.y = -0.15;
    sarungWrap.scale.set(1.06, 1, 0.74);
    const sarungFrontPanel = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.41, 0.048), karsaSarungMat);
    sarungFrontPanel.position.set(0, -0.16, 0.27);
    sarungFrontPanel.rotation.x = -0.18;
    const sarungFrontTrim = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.038, 0.054), karsaGoldMat);
    sarungFrontTrim.position.set(0, -0.355, 0.305);
    sarungFrontTrim.rotation.x = -0.18;
    body.add(sarungWrap, sarungFrontPanel, sarungFrontTrim);
    skirtMeshes.push(sarungWrap, sarungFrontPanel, sarungFrontTrim);

    // Pita kain bayangan halus di belakang pinggang (agar animasi sash tetap luwes)
    sash = new THREE.Group();
    sash.position.set(0, 0.08, -0.25);
    const tail1 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.46), karsaArmorMat);
    tail1.position.set(0.07, -0.04, -0.22);
    tail1.rotation.x = 0.45;
    const tail2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.035, 0.38), karsaGoldMat);
    tail2.position.set(-0.07, -0.07, -0.18);
    tail2.rotation.x = 0.52;
    sash.add(tail1, tail2);
    upperBody.add(sash);
  } else {
    // Torso (layered metallic chestplate + bevelled gold frame + batik jarik skirt)
    const torsoW = isRaksa ? 0.74 : 0.7;
    const torsoD = isRaksa ? 0.46 : 0.43;
    const torso = new THREE.Mesh(new THREE.BoxGeometry(torsoW, 0.74, torsoD), primaryMat);
    torso.position.y = 0.36;
    upperBody.add(torso);
    hitMeshes.push(torso);

    const chestW = isRaksa ? 0.62 : 0.58;
    const chestD = isRaksa ? 0.51 : 0.48;
    const chestTrim = new THREE.Mesh(new THREE.BoxGeometry(chestW, isRaksa ? 0.4 : 0.38, chestD), blackSteelMat);
    chestTrim.position.y = 0.48;
    upperBody.add(chestTrim);

    // Bevel bingkai emas tipis, pelindung dada berlapis & kerah emas untuk semua karakter
    const topBevel = new THREE.Mesh(new THREE.BoxGeometry(chestW + 0.06, 0.044, chestD + 0.02), goldMat);
    topBevel.position.y = isRaksa ? 0.69 : 0.68;
    const bottomBevel = new THREE.Mesh(new THREE.BoxGeometry(chestW + 0.02, 0.044, chestD + 0.02), goldMat);
    bottomBevel.position.y = isRaksa ? 0.27 : 0.28;
    const leftBevel = new THREE.Mesh(new THREE.BoxGeometry(0.044, isRaksa ? 0.46 : 0.44, chestD + 0.02), goldMat);
    leftBevel.position.set(-(chestW * 0.5 + 0.01), 0.48, 0);
    const rightBevel = leftBevel.clone();
    rightBevel.position.x = chestW * 0.5 + 0.01;
    const chestPlateFront = new THREE.Mesh(
      new THREE.BoxGeometry(isRaksa ? 0.36 : 0.32, isRaksa ? 0.28 : 0.26, 0.08),
      primaryMat,
    );
    chestPlateFront.position.set(0, 0.49, chestD * 0.5 - 0.005);
    const chestCrystalMat = isRaksa ? goldMat.clone() : accentMat.clone();
    if (isRaksa) {
      chestCrystalMat.emissive.setHex(0xf59e0b);
      chestCrystalMat.emissiveIntensity = 0.38;
    }
    chestEmblem = new THREE.Mesh(
      new THREE.OctahedronGeometry(isRaksa ? 0.115 : 0.098, 0),
      chestCrystalMat,
    );
    chestEmblem.position.set(0, 0.49, chestD * 0.5 + 0.045);
    chestEmblem.scale.set(1.0, 1.22, 0.45);
    const chestFrameGem = new THREE.Mesh(new THREE.OctahedronGeometry(isRaksa ? 0.065 : 0.056, 0), goldMat);
    chestFrameGem.position.set(0, 0.49, chestD * 0.5 + 0.032);
    chestFrameGem.scale.set(1.6, 1.6, 0.38);
    const backPlate = new THREE.Mesh(new THREE.BoxGeometry(chestW - 0.06, 0.4, 0.075), blackSteelMat);
    backPlate.position.set(0, 0.48, -(chestD * 0.5 - 0.005));
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.31, 0.11, 8), goldMat);
    collar.position.y = 0.74;
    upperBody.add(topBevel, bottomBevel, leftBevel, rightBevel, chestPlateFront, chestFrameGem, chestEmblem, backPlate, collar);

    const aryaLeatherMat = isArya
      ? new THREE.MeshStandardMaterial({
          color: 0x4b2e19,
          roughness: 0.82,
          metalness: 0.06,
        })
      : goldMat;
    const aryaDeepGreenMat = isArya
      ? new THREE.MeshStandardMaterial({
          color: 0x14532d,
          roughness: 0.48,
          metalness: 0.36,
          flatShading: true,
        })
      : blackSteelMat;

    const waistBelt = new THREE.Mesh(
      new THREE.BoxGeometry(isRaksa ? 0.82 : 0.78, isRaksa ? 0.17 : 0.16, isRaksa ? 0.52 : 0.49),
      isArya ? aryaLeatherMat : goldMat,
    );
    waistBelt.position.y = 0.06;
    upperBody.add(waistBelt);

    const buckle = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.095, 0),
      isArya ? goldMat : blackSteelMat,
    );
    buckle.position.set(0, 0.06, isRaksa ? 0.28 : 0.26);
    buckle.scale.set(1.2, 0.9, 0.45);
    upperBody.add(buckle);

    const jarik = new THREE.Mesh(
      new THREE.CylinderGeometry(isRaksa ? 0.37 : 0.355, isRaksa ? 0.49 : 0.465, isRaksa ? 0.4 : 0.37, 10),
      clothMat,
    );
    jarik.position.y = -0.14;
    body.add(jarik);

    const jarikTrim = new THREE.Mesh(new THREE.TorusGeometry(isRaksa ? 0.48 : 0.455, 0.024, 6, 10), goldMat);
    jarikTrim.rotation.x = Math.PI / 2;
    jarikTrim.position.y = -0.32;
    body.add(jarikTrim);
    skirtMeshes.push(jarik, jarikTrim);

    // Shoulder pauldrons — sambungan bahu bulat & dua lapis zirah bahu berbevel emas untuk semua hero
    const buildPauldron = (side: -1 | 1) => {
      const pg = new THREE.Group();
      pg.position.set(side * (isRaksa ? 0.5 : 0.47), isRaksa ? 0.67 : 0.65, 0);
      pg.rotation.z = -side * (isRaksa ? 0.22 : 0.24);
      const joint = new THREE.Mesh(
        new THREE.SphereGeometry(isRaksa ? 0.14 : 0.125, 10, 8),
        isArya ? aryaDeepGreenMat : blackSteelMat,
      );
      joint.position.set(-side * 0.05, -0.06, 0);
      const upper = new THREE.Mesh(
        new THREE.BoxGeometry(isRaksa ? 0.32 : 0.28, isRaksa ? 0.14 : 0.13, isRaksa ? 0.42 : 0.38),
        primaryMat,
      );
      upper.position.y = 0.05;
      const lower = new THREE.Mesh(
        new THREE.BoxGeometry(isRaksa ? 0.28 : 0.25, isRaksa ? 0.14 : 0.125, isRaksa ? 0.36 : 0.33),
        isArya ? aryaDeepGreenMat : blackSteelMat,
      );
      lower.position.set(side * 0.055, -0.055, 0);
      const goldRim = new THREE.Mesh(
        new THREE.BoxGeometry(isRaksa ? 0.35 : 0.31, 0.048, isRaksa ? 0.45 : 0.41),
        goldMat,
      );
      goldRim.position.y = 0.118;
      const crest = new THREE.Mesh(new THREE.ConeGeometry(isRaksa ? 0.06 : 0.05, isRaksa ? 0.16 : 0.13, 4), goldMat);
      crest.position.set(side * 0.075, 0.195, 0);
      crest.rotation.z = -side * 0.35;
      pg.add(joint, upper, lower, goldRim, crest);

      // Paku-paku keling emas kecil untuk Arya Bayu
      if (isArya) {
        const rivetGeo = new THREE.OctahedronGeometry(0.022, 0);
        for (const rz of [-0.13, 0, 0.13]) {
          const rFront = new THREE.Mesh(rivetGeo, goldMat);
          rFront.position.set(side * 0.145, 0.045, rz);
          const rLow = new THREE.Mesh(rivetGeo, goldMat);
          rLow.position.set(side * 0.185, -0.055, rz * 0.85);
          pg.add(rFront, rLow);
        }
      }
      return pg;
    };
    upperBody.add(buildPauldron(-1), buildPauldron(1));

    // Raksa Agung: lencana Surya Majapahit melayang di belakang bahu (siluet raksasa yang berbeda jelas dari Gatot Loha!)
    if (isRaksa) {
      const suryaBack = new THREE.Group();
      suryaBack.position.set(0, 0.86, -0.34);
      const haloRing = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.032, 6, 12), goldMat);
      suryaBack.add(haloRing);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const ray = new THREE.Mesh(new THREE.ConeGeometry(0.055, i % 2 === 0 ? 0.24 : 0.15, 4), i % 2 === 0 ? accentMat : goldMat);
        ray.position.set(Math.cos(a) * 0.56, Math.sin(a) * 0.56, 0);
        ray.rotation.z = a - Math.PI / 2;
        suryaBack.add(ray);
      }
      upperBody.add(suryaBack);
    }

    // Flowing sash tails (kain batik matte + pita aksen)
    sash = new THREE.Group();
    sash.position.set(0, 0.64, -0.22);
    const tail1 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.075, 0.92), clothMat);
    tail1.position.set(0.08, -0.05, -0.45);
    tail1.rotation.x = 0.32;
    const tail2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.065, 0.72), accentMat);
    tail2.position.set(-0.1, -0.12, -0.35);
    tail2.rotation.x = 0.45;
    sash.add(tail1, tail2);
    upperBody.add(sash);
  }

  // Head
  const head = new THREE.Group();
  head.position.set(0, isRaksa ? 0.81 : 0.79, 0);
  const cranium = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.46, 0.44),
    skinMat,
  );
  cranium.position.y = 0.24;
  head.add(cranium);
  hitMeshes.push(cranium);

  if (isKilat) {
    // Telinga blocky & garis ekspresi tegas
    for (const side of [-1, 1] as const) {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 0.08), skinMat);
      ear.position.set(side * 0.245, 0.23, -0.01);
      head.add(ear);
    }
    const mouthLine = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.02, 0.02),
      new THREE.MeshBasicMaterial({ color: 0x8f5d3e }),
    );
    mouthLine.position.set(0, 0.11, 0.225);
    head.add(mouthLine);

    // Ikat kepala biru tua + pelat perak berpakui + emblem wajik emas di dahi
    const headband = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.115, 0.48), kilatNavyMat);
    headband.position.set(0, 0.375, 0);
    head.add(headband);

    // Simpul & pita ekor ikat kepala di belakang kiri (+X, -Z)
    const knot = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, 0.09), kilatNavyMat);
    knot.position.set(0.24, 0.37, -0.22);
    const bandTail1 = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.07, 0.22), kilatNavyMat);
    bandTail1.position.set(0.32, 0.41, -0.28);
    bandTail1.rotation.set(0.25, 0.65, 0.2);
    const bandTail2 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, 0.18), kilatNavyMat);
    bandTail2.position.set(0.31, 0.32, -0.27);
    bandTail2.rotation.set(-0.32, 0.55, -0.15);
    head.add(knot, bandTail1, bandTail2);

    const silverPlate = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.115, 0.045), kilatSilverMat);
    silverPlate.position.set(0, 0.375, 0.24);
    head.add(silverPlate);

    for (const rx of [-0.1, 0.1]) {
      for (const ry of [0.34, 0.41]) {
        const rivet = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.018, 0.018), blackSteelMat);
        rivet.position.set(rx, ry, 0.262);
        head.add(rivet);
      }
    }

    const diamondEmblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.062, 0), goldMat);
    diamondEmblem.position.set(0, 0.375, 0.268);
    diamondEmblem.scale.set(1.15, 0.95, 0.45);
    head.add(diamondEmblem);

    // Alis tajam & mata menyala biru-kuning elektrik
    const eyeGlowOuterMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
    const eyeCoreMat = new THREE.MeshBasicMaterial({ color: 0x67e8f9 });
    for (const side of [-1, 1] as const) {
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.025, 0.03), kilatHairMat);
      brow.position.set(side * 0.105, 0.292, 0.226);
      brow.rotation.z = -side * 0.18;
      const eyeOuter = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.056, 0.026), eyeGlowOuterMat);
      eyeOuter.position.set(side * 0.105, 0.242, 0.224);
      const eyeCore = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.044, 0.032), eyeCoreMat);
      eyeCore.position.set(side * 0.102, 0.242, 0.228);
      head.add(brow, eyeOuter, eyeCore);
    }

    // Rambut hitam pekat berduri tajam (spiky) berlapis di atas, samping, dan poni dahi
    const hairCap = new THREE.Mesh(new THREE.BoxGeometry(0.51, 0.18, 0.49), kilatHairMat);
    hairCap.position.set(0, 0.49, -0.02);
    const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.34, 0.11), kilatHairMat);
    hairBack.position.set(0, 0.28, -0.22);
    head.add(hairCap, hairBack);

    // Mahkota duri rambut atas & belakang (multi-tier pyramid spikes)
    const crownSpikes: Array<[number, number, number, number, number, number, number, number]> = [
      // [x, y, z, rx, rz, radius, height, ry]
      [0, 0.72, 0.02, -0.1, 0, 0.115, 0.34, 0.2],
      [-0.14, 0.67, 0.06, 0.15, 0.42, 0.095, 0.28, 0.5],
      [0.14, 0.67, 0.06, 0.15, -0.42, 0.095, 0.28, -0.5],
      [-0.24, 0.6, 0.02, 0.08, 0.78, 0.09, 0.26, 0.1],
      [0.24, 0.6, 0.02, 0.08, -0.78, 0.09, 0.26, -0.1],
      [0, 0.68, -0.14, -0.48, 0, 0.105, 0.3, 0.4],
      [-0.18, 0.62, -0.14, -0.35, 0.52, 0.09, 0.27, 0.3],
      [0.18, 0.62, -0.14, -0.35, -0.52, 0.09, 0.27, -0.3],
      [-0.27, 0.49, -0.1, -0.18, 1.02, 0.08, 0.24, 0.2],
      [0.27, 0.49, -0.1, -0.18, -1.02, 0.08, 0.24, -0.2],
      [0, 0.58, 0.16, 0.45, 0, 0.088, 0.24, 0],
      [-0.14, 0.55, 0.17, 0.38, 0.36, 0.08, 0.22, 0.2],
      [0.14, 0.55, 0.17, 0.38, -0.36, 0.08, 0.22, -0.2],
      [0, 0.52, -0.25, -0.92, 0, 0.095, 0.26, 0.3],
      [-0.16, 0.46, -0.25, -0.82, 0.45, 0.082, 0.23, 0],
      [0.16, 0.46, -0.25, -0.82, -0.45, 0.082, 0.23, 0],
    ];
    for (const [x, y, z, rx, rz, rad, h, ry] of crownSpikes) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 4), kilatHairMat);
      spike.position.set(x, y, z);
      spike.rotation.set(rx, ry, rz);
      head.add(spike);
    }

    // Poni tajam di dahi & cambang runcing di samping wajah
    const bangOffsets: Array<[number, number, number, number]> = [
      [-0.17, 0.42, 0.235, 0.16],
      [-0.08, 0.415, 0.255, 0.06],
      [0.08, 0.415, 0.255, -0.06],
      [0.17, 0.42, 0.235, -0.16],
    ];
    for (const [bx, by, bz, brz] of bangOffsets) {
      const bang = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.13, 4), kilatHairMat);
      bang.position.set(bx, by, bz);
      bang.rotation.set(Math.PI + 0.18, 0, brz);
      head.add(bang);
    }
    for (const side of [-1, 1] as const) {
      const sideburn = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.24, 4), kilatHairMat);
      sideburn.position.set(side * 0.235, 0.22, 0.11);
      sideburn.rotation.set(Math.PI - 0.1, 0, -side * 0.12);
      const sideFlank = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.22, 4), kilatHairMat);
      sideFlank.position.set(side * 0.26, 0.36, -0.04);
      sideFlank.rotation.set(Math.PI * 0.85, 0, side * 0.45);
      head.add(sideburn, sideFlank);
    }
  } else if (isKarsa) {
    // Telinga, ekspresi tegas, & 3 garis kumis pipi khas referensi visual
    for (const side of [-1, 1] as const) {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 0.08), skinMat);
      ear.position.set(side * 0.245, 0.23, -0.01);
      head.add(ear);
    }
    const faceMarkMat = new THREE.MeshBasicMaterial({ color: 0x26161e });
    const mouthLine = new THREE.Mesh(
      new THREE.BoxGeometry(0.115, 0.018, 0.02),
      new THREE.MeshBasicMaterial({ color: 0x8f5d3e }),
    );
    mouthLine.position.set(0, 0.105, 0.225);
    head.add(mouthLine);

    for (const side of [-1, 1] as const) {
      for (let w = 0; w < 3; w++) {
        const whisker = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.013, 0.016), faceMarkMat);
        whisker.position.set(side * 0.165, 0.184 - w * 0.032, 0.223);
        whisker.rotation.z = side * (w - 1) * -0.08;
        head.add(whisker);
      }
    }

    // Ikat kepala hitam-ungu + simpul pita belakang + pelat emas & emblem wajik emas di dahi
    const headband = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.115, 0.48), karsaArmorMat);
    headband.position.set(0, 0.375, 0);
    head.add(headband);

    const knot = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, 0.09), karsaObsidianMat);
    knot.position.set(0.24, 0.37, -0.22);
    const bandTail1 = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.07, 0.22), karsaObsidianMat);
    bandTail1.position.set(0.32, 0.41, -0.28);
    bandTail1.rotation.set(0.25, 0.65, 0.2);
    const bandTail2 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, 0.18), karsaObsidianMat);
    bandTail2.position.set(0.31, 0.32, -0.27);
    bandTail2.rotation.set(-0.32, 0.55, -0.15);
    head.add(knot, bandTail1, bandTail2);

    const goldPlate = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.11, 0.042), karsaGoldMat);
    goldPlate.position.set(0, 0.375, 0.24);
    head.add(goldPlate);

    for (const rx of [-0.105, 0.105]) {
      for (const ry of [0.34, 0.41]) {
        const rivet = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.016, 0.018), karsaObsidianMat);
        rivet.position.set(rx, ry, 0.261);
        head.add(rivet);
      }
    }

    const wajikCenter = new THREE.Mesh(new THREE.OctahedronGeometry(0.056, 0), karsaGoldMat);
    wajikCenter.position.set(0, 0.376, 0.268);
    wajikCenter.scale.set(1.18, 0.94, 0.46);
    const wajikWingL = new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), karsaGoldMat);
    wajikWingL.position.set(-0.058, 0.37, 0.264);
    wajikWingL.scale.set(1.1, 0.72, 0.4);
    const wajikWingR = wajikWingL.clone();
    wajikWingR.position.x = 0.058;
    head.add(wajikCenter, wajikWingL, wajikWingR);

    // Alis tegas & mata ungu-pink menyala
    const karsaEyeOuterMat = new THREE.MeshBasicMaterial({ color: 0xf0abfc });
    const karsaEyeCoreMat = new THREE.MeshBasicMaterial({ color: 0xd946ef });
    const karsaEyeGlintMat = new THREE.MeshBasicMaterial({ color: 0xfdf4ff });
    for (const side of [-1, 1] as const) {
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.112, 0.024, 0.03), karsaHairMat);
      brow.position.set(side * 0.105, 0.292, 0.226);
      brow.rotation.z = -side * 0.18;
      const eyeRim = new THREE.Mesh(new THREE.BoxGeometry(0.106, 0.016, 0.028), karsaHairMat);
      eyeRim.position.set(side * 0.105, 0.268, 0.224);
      const eyeOuter = new THREE.Mesh(new THREE.BoxGeometry(0.096, 0.054, 0.026), karsaEyeOuterMat);
      eyeOuter.position.set(side * 0.105, 0.242, 0.224);
      const eyeCore = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.044, 0.031), karsaEyeCoreMat);
      eyeCore.position.set(side * 0.102, 0.242, 0.228);
      const eyeGlint = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.034), karsaEyeGlintMat);
      eyeGlint.position.set(side * 0.102, 0.244, 0.23);
      head.add(brow, eyeRim, eyeOuter, eyeCore, eyeGlint);
    }

    // Rambut hitam pekat berduri tajam (spiky) berlapis di atas, belakang, dahi, & cambang
    const hairCap = new THREE.Mesh(new THREE.BoxGeometry(0.51, 0.16, 0.49), karsaHairMat);
    hairCap.position.set(0, 0.48, -0.02);
    const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.34, 0.11), karsaHairMat);
    hairBack.position.set(0, 0.28, -0.22);
    head.add(hairCap, hairBack);

    const karsaSpikes: Array<[number, number, number, number, number, number, number, number]> = [
      [0, 0.7, 0.03, -0.06, 0, 0.115, 0.33, 0.25],
      [-0.13, 0.66, 0.06, 0.12, 0.32, 0.095, 0.28, 0.4],
      [0.13, 0.66, 0.06, 0.12, -0.32, 0.095, 0.28, -0.4],
      [-0.24, 0.59, 0.02, 0.06, 0.68, 0.088, 0.25, 0.15],
      [0.24, 0.59, 0.02, 0.06, -0.68, 0.088, 0.25, -0.15],
      [0, 0.67, -0.13, -0.42, 0, 0.105, 0.29, 0.35],
      [-0.17, 0.61, -0.13, -0.32, 0.48, 0.088, 0.26, 0.25],
      [0.17, 0.61, -0.13, -0.32, -0.48, 0.088, 0.26, -0.25],
      [0, 0.57, 0.15, 0.38, 0, 0.085, 0.22, 0],
      [-0.14, 0.55, 0.16, 0.34, 0.32, 0.078, 0.21, 0.2],
      [0.14, 0.55, 0.16, 0.34, -0.32, 0.078, 0.21, -0.2],
      [0, 0.52, -0.24, -0.88, 0, 0.09, 0.24, 0.3],
    ];
    for (const [x, y, z, rx, rz, rad, h, ry] of karsaSpikes) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 4), karsaHairMat);
      spike.position.set(x, y, z);
      spike.rotation.set(rx, ry, rz);
      head.add(spike);
    }

    for (const side of [-1, 1] as const) {
      const sideburn = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.21, 4), karsaHairMat);
      sideburn.position.set(side * 0.232, 0.23, 0.11);
      sideburn.rotation.set(Math.PI - 0.1, 0, -side * 0.1);
      const templeSpike = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.2, 4), karsaHairMat);
      templeSpike.position.set(side * 0.255, 0.37, -0.02);
      templeSpike.rotation.set(Math.PI * 0.85, 0, side * 0.42);
      head.add(sideburn, templeSpike);
    }
  } else if (isRaksa) {
    // Raksa Agung — Wajah anime Choji (CanvasTexture + spiral merah pipi), rambut cokelat berduri tebal,
    // serta ikat kepala merah-emas beremblem wajik emas & tanduk Kala Trowulan
    const raksaFaceTex = createRaksaFaceTexture('#9e623d');
    const raksaFaceMat = new THREE.MeshStandardMaterial({
      map: raksaFaceTex,
      roughness: 0.64,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const facePlate = new THREE.Mesh(new THREE.PlaneGeometry(0.456, 0.448), raksaFaceMat);
    facePlate.position.set(0, 0.24, 0.2215);
    head.add(facePlate);

    // Telinga & anting kecil di samping kepala
    for (const side of [-1, 1] as const) {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.125, 0.085), skinMat);
      ear.position.set(side * 0.242, 0.225, 0.0);
      const stud = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.024, 0.02), goldMat);
      stud.position.set(side * 0.252, 0.175, 0.015);
      head.add(ear, stud);
    }

    // Ikat kepala merah-emas kerajaan Jawa + emblem wajik emas di dahi
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.51, 0.105, 0.48), primaryMat);
    band.position.set(0, 0.39, 0.0);
    const bandRimTop = new THREE.Mesh(new THREE.BoxGeometry(0.518, 0.018, 0.488), goldMat);
    bandRimTop.position.set(0, 0.442, 0.0);
    const bandRimBot = new THREE.Mesh(new THREE.BoxGeometry(0.518, 0.018, 0.488), goldMat);
    bandRimBot.position.set(0, 0.338, 0.0);
    const wajikEmblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.072, 0), goldMat);
    wajikEmblem.position.set(0, 0.39, 0.256);
    wajikEmblem.scale.set(1.22, 0.96, 0.48);
    head.add(band, bandRimTop, bandRimBot, wajikEmblem);

    // Mahkota tanduk Kala emas Trowulan yang sudah ada (tetap menyatu dengan ikat kepala & rambut)
    for (const side of [-1, 1] as const) {
      const hornAnchor = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.12, 0.13), goldMat);
      hornAnchor.position.set(side * 0.255, 0.405, 0.06);
      const hornBase = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.078, 0.22, 6), goldMat);
      hornBase.position.set(side * 0.3, 0.47, 0.04);
      hornBase.rotation.z = -side * 1.05;
      const hornTip = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.34, 6), accentMat);
      hornTip.position.set(side * 0.41, 0.65, 0.06);
      hornTip.rotation.z = -side * 0.32;
      const cheekGuard = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.25, 0.16), goldMat);
      cheekGuard.position.set(side * 0.285, 0.26, -0.02);
      cheekGuard.rotation.z = -side * 0.16;
      head.add(hornAnchor, hornBase, hornTip, cheekGuard);
    }

    // Rambut cokelat tebal berduri lebat (Choji-style spiky mane) — material dibagi agar ringan di HP
    const raksaHairMat = new THREE.MeshStandardMaterial({
      color: 0x7c4a2d,
      roughness: 0.78,
      metalness: 0.06,
      flatShading: true,
    });
    const raksaHairDarkMat = new THREE.MeshStandardMaterial({
      color: 0x57311b,
      roughness: 0.82,
      metalness: 0.04,
      flatShading: true,
    });

    const hairCap = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.15, 0.46), raksaHairMat);
    hairCap.position.set(0, 0.48, -0.03);
    const hairBackBlock = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.44, 0.14), raksaHairDarkMat);
    hairBackBlock.position.set(0, 0.23, -0.23);
    head.add(hairCap, hairBackBlock);

    // Susunan duri rambut atas (menyebar seperti surai tebal di atas ikat kepala)
    const raksaCrownSpikes: Array<[number, number, number, number, number, number, number, number, boolean]> = [
      [0, 0.7, 0.02, -0.08, 0, 0.125, 0.36, 0.2, false],
      [-0.13, 0.67, 0.04, -0.05, 0.34, 0.11, 0.33, 0.3, false],
      [0.13, 0.67, 0.04, -0.05, -0.34, 0.11, 0.33, -0.3, false],
      [-0.25, 0.6, 0.0, -0.04, 0.68, 0.105, 0.3, 0.15, false],
      [0.25, 0.6, 0.0, -0.04, -0.68, 0.105, 0.3, -0.15, false],
      [0, 0.66, -0.13, -0.44, 0, 0.12, 0.34, 0.4, true],
      [-0.17, 0.62, -0.13, -0.36, 0.48, 0.105, 0.32, 0.25, true],
      [0.17, 0.62, -0.13, -0.36, -0.48, 0.105, 0.32, -0.25, true],
      [-0.08, 0.59, 0.14, 0.34, 0.22, 0.085, 0.22, 0.1, false],
      [0.08, 0.59, 0.14, 0.34, -0.22, 0.085, 0.22, -0.1, false],
    ];
    for (const [x, y, z, rx, rz, rad, h, ry, dark] of raksaCrownSpikes) {
      const sp = new THREE.Mesh(
        new THREE.ConeGeometry(rad, h, 4),
        dark ? raksaHairDarkMat : raksaHairMat,
      );
      sp.position.set(x, y, z);
      sp.rotation.set(rx, ry, rz);
      head.add(sp);
    }

    // Duri samping & surai belakang mengembang ke arah bahu
    for (const side of [-1, 1] as const) {
      const sideSpecs: Array<[number, number, number, number, number, number, number, boolean]> = [
        [side * 0.31, 0.47, -0.08, -0.15, -side * 1.05, 0.1, 0.29, false],
        [side * 0.35, 0.31, -0.1, -0.18, -side * 1.32, 0.11, 0.33, true],
        [side * 0.34, 0.15, -0.14, 0.1, -side * 2.18, 0.11, 0.34, false],
        [side * 0.26, 0.04, -0.2, 0.22, -side * 2.6, 0.115, 0.36, true],
      ];
      for (const [x, y, z, rx, rz, rad, h, dark] of sideSpecs) {
        const sp = new THREE.Mesh(
          new THREE.ConeGeometry(rad, h, 4),
          dark ? raksaHairDarkMat : raksaHairMat,
        );
        sp.position.set(x, y, z);
        sp.rotation.set(rx, 0, rz);
        head.add(sp);
      }
    }
    const backManeSpecs: Array<[number, number, number, number, number, number, number, boolean]> = [
      [0, 0.46, -0.29, -0.92, 0, 0.12, 0.32, false],
      [-0.16, 0.4, -0.29, -0.98, 0.32, 0.11, 0.31, true],
      [0.16, 0.4, -0.29, -0.98, -0.32, 0.11, 0.31, true],
      [0, 0.05, -0.29, -2.72, 0, 0.13, 0.36, false],
      [-0.15, 0.06, -0.28, -2.65, 0.22, 0.115, 0.34, true],
      [0.15, 0.06, -0.28, -2.65, -0.22, 0.115, 0.34, true],
    ];
    for (const [x, y, z, rx, rz, rad, h, dark] of backManeSpecs) {
      const sp = new THREE.Mesh(
        new THREE.ConeGeometry(rad, h, 4),
        dark ? raksaHairDarkMat : raksaHairMat,
      );
      sp.position.set(x, y, z);
      sp.rotation.set(rx, 0, rz);
      head.add(sp);
    }
  } else if (isAgni) {
    // Raden Agni — Wajah anime Madara (CanvasTexture + emissiveMap: seringai tipis, mata kanan merah-oranye bara,
    // mata kiri ungu Rinnegan), rambut hitam panjang berduri liar, & udheng batik merah-emas di dahi
    const agniFace = createAgniFaceTextures('#c28e64');
    const agniFaceMat = new THREE.MeshStandardMaterial({
      map: agniFace.map,
      emissive: 0xffffff,
      emissiveMap: agniFace.emissiveMap,
      emissiveIntensity: 0.95,
      roughness: 0.58,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const facePlate = new THREE.Mesh(new THREE.PlaneGeometry(0.456, 0.448), agniFaceMat);
    facePlate.position.set(0, 0.24, 0.2215);
    head.add(facePlate);

    // Telinga ramping di balik helaian rambut samping
    for (const side of [-1, 1] as const) {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.115, 0.075), skinMat);
      ear.position.set(side * 0.236, 0.22, 0.005);
      head.add(ear);
    }

    // Udheng batik merah-emas Jawa + lipatan simpul depan & emblem Surya Majapahit emas di dahi
    const udhengBand = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.105, 0.48), clothMat);
    udhengBand.position.set(0, 0.395, 0.005);
    const udhengRimTop = new THREE.Mesh(new THREE.BoxGeometry(0.51, 0.016, 0.488), goldMat);
    udhengRimTop.position.set(0, 0.448, 0.005);
    const udhengRimBot = new THREE.Mesh(new THREE.BoxGeometry(0.51, 0.016, 0.488), goldMat);
    udhengRimBot.position.set(0, 0.342, 0.005);
    head.add(udhengBand, udhengRimTop, udhengRimBot);

    // Lipatan ikatan udheng menyilang di tengah dahi
    const knotFoldL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.078, 0.042), clothMat);
    knotFoldL.position.set(-0.072, 0.405, 0.246);
    knotFoldL.rotation.z = -0.26;
    const knotFoldR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.078, 0.042), clothMat);
    knotFoldR.position.set(0.072, 0.405, 0.246);
    knotFoldR.rotation.z = 0.26;
    const udhengCrest = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 0), goldMat);
    udhengCrest.position.set(0, 0.415, 0.268);
    udhengCrest.scale.set(1.18, 1.18, 0.42);
    const udhengGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), accentMat);
    udhengGem.position.set(0, 0.415, 0.285);
    const udhengTip = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.14, 4), clothMat);
    udhengTip.position.set(-0.09, 0.48, 0.21);
    udhengTip.rotation.set(0.25, 0.2, 0.48);
    head.add(knotFoldL, knotFoldR, udhengCrest, udhengGem, udhengTip);

    // Rambut hitam pekat (#111827) panjang berduri liar (Madara-style) — material dibagi agar ringan di HP
    const agniHairMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.72,
      metalness: 0.12,
      flatShading: true,
    });
    const agniHairHiMat = new THREE.MeshStandardMaterial({
      color: 0x1f2937,
      roughness: 0.68,
      metalness: 0.16,
      flatShading: true,
    });

    const hairCap = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 0.47), agniHairMat);
    hairCap.position.set(0, 0.478, -0.028);
    const hairBackCurtain = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.56, 0.13), agniHairMat);
    hairBackCurtain.position.set(0, 0.15, -0.23);
    head.add(hairCap, hairBackCurtain);

    // Mahkota duri liar atas & belakang
    const agniCrownSpikes: Array<[number, number, number, number, number, number, number, number, boolean]> = [
      [0, 0.72, 0.01, -0.14, 0, 0.12, 0.39, 0.22, false],
      [-0.14, 0.67, 0.02, -0.1, 0.38, 0.105, 0.35, 0.35, true],
      [0.14, 0.67, 0.02, -0.1, -0.38, 0.105, 0.35, -0.35, true],
      [-0.25, 0.59, -0.02, -0.08, 0.72, 0.102, 0.33, 0.15, false],
      [0.25, 0.59, -0.02, -0.08, -0.72, 0.102, 0.33, -0.15, false],
      [0, 0.65, -0.15, -0.5, 0, 0.12, 0.36, 0.4, false],
      [-0.18, 0.6, -0.15, -0.42, 0.54, 0.102, 0.34, 0.25, true],
      [0.18, 0.6, -0.15, -0.42, -0.54, 0.102, 0.34, -0.25, true],
      [-0.07, 0.58, 0.14, 0.38, 0.18, 0.075, 0.22, 0.05, true],
      [0.08, 0.58, 0.14, 0.38, -0.22, 0.075, 0.22, -0.05, false],
    ];
    for (const [x, y, z, rx, rz, rad, h, ry, hi] of agniCrownSpikes) {
      const sp = new THREE.Mesh(
        new THREE.ConeGeometry(rad, h, 4),
        hi ? agniHairHiMat : agniHairMat,
      );
      sp.position.set(x, y, z);
      sp.rotation.set(rx, ry, rz);
      head.add(sp);
    }

    // Helaian poni tajam di dahi (rapi di sela udheng tanpa menutupi kedua mata bercahaya)
    const bangSpecs: Array<[number, number, number, number, number]> = [
      [0.0, 0.295, 0.236, 0.05, 0.15],
      [-0.185, 0.295, 0.23, 0.18, 0.17],
      [0.185, 0.295, 0.23, -0.18, 0.17],
    ];
    for (const [bx, by, bz, brz, bh] of bangSpecs) {
      const bang = new THREE.Mesh(new THREE.ConeGeometry(0.036, bh, 4), agniHairMat);
      bang.position.set(bx, by, bz);
      bang.rotation.set(Math.PI - 0.12, 0, brz);
      head.add(bang);
    }

    // Helaian rambut panjang tajam membingkai kedua sisi pipi hingga melewati bahu
    for (const side of [-1, 1] as const) {
      const lockSpecs: Array<[number, number, number, number, number, number, number, boolean]> = [
        [side * 0.26, 0.24, 0.12, Math.PI - 0.12, -side * 0.18, 0.068, 0.36, false],
        [side * 0.31, 0.08, 0.03, Math.PI - 0.08, -side * 0.28, 0.085, 0.44, true],
        [side * 0.33, 0.39, -0.06, -0.18, -side * 1.15, 0.095, 0.32, false],
        [side * 0.34, 0.21, -0.12, -0.14, -side * 1.62, 0.098, 0.36, true],
        [side * 0.29, -0.08, -0.16, Math.PI + 0.12, -side * 0.22, 0.105, 0.48, false],
      ];
      for (const [x, y, z, rx, rz, rad, h, hi] of lockSpecs) {
        const lk = new THREE.Mesh(
          new THREE.ConeGeometry(rad, h, 4),
          hi ? agniHairHiMat : agniHairMat,
        );
        lk.position.set(x, y, z);
        lk.rotation.set(rx, 0, rz);
        head.add(lk);
      }
    }

    // Surai belakang panjang menjuntai liar melewati punggung bahu
    const agniBackSpecs: Array<[number, number, number, number, number, number, number, boolean]> = [
      [0, -0.16, -0.25, Math.PI + 0.2, 0, 0.13, 0.48, false],
      [-0.14, -0.12, -0.24, Math.PI + 0.22, 0.22, 0.115, 0.46, true],
      [0.14, -0.12, -0.24, Math.PI + 0.22, -0.22, 0.115, 0.46, true],
      [-0.24, -0.06, -0.23, Math.PI + 0.18, 0.4, 0.105, 0.44, false],
      [0.24, -0.06, -0.23, Math.PI + 0.18, -0.4, 0.105, 0.44, false],
      [-0.11, 0.32, -0.3, -1.12, 0.28, 0.105, 0.33, false],
      [0.11, 0.32, -0.3, -1.12, -0.28, 0.105, 0.33, true],
    ];
    for (const [x, y, z, rx, rz, rad, h, hi] of agniBackSpecs) {
      const bm = new THREE.Mesh(
        new THREE.ConeGeometry(rad, h, 4),
        hi ? agniHairHiMat : agniHairMat,
      );
      bm.position.set(x, y, z);
      bm.rotation.set(rx, 0, rz);
      head.add(bm);
    }
  } else if (isBima) {
    // Ki Bima Bhumi — Gaya Gaara: wajah tegas/tenang berlingkar mata gelap, rambut hitam berduri pendek, & udheng cokelat-emas
    const bimaFaceTex = createBimaFaceTexture('#b68158');
    const bimaFaceMat = new THREE.MeshStandardMaterial({
      map: bimaFaceTex,
      roughness: 0.64,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const facePlate = new THREE.Mesh(new THREE.PlaneGeometry(0.456, 0.448), bimaFaceMat);
    facePlate.position.set(0, 0.24, 0.2215);
    head.add(facePlate);

    for (const side of [-1, 1] as const) {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 0.08), skinMat);
      ear.position.set(side * 0.238, 0.23, 0.005);
      head.add(ear);
    }

    // Udheng batik cokelat-emas Jawa menyatu rapi di dahi
    const udhengBand = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.11, 0.48), clothMat);
    udhengBand.position.set(0, 0.4, 0.005);
    const udhengRimTop = new THREE.Mesh(new THREE.BoxGeometry(0.51, 0.016, 0.488), goldMat);
    udhengRimTop.position.set(0, 0.455, 0.005);
    const udhengRimBot = new THREE.Mesh(new THREE.BoxGeometry(0.51, 0.016, 0.488), goldMat);
    udhengRimBot.position.set(0, 0.345, 0.005);
    const knotFoldL = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.075, 0.042), clothMat);
    knotFoldL.position.set(-0.07, 0.408, 0.246);
    knotFoldL.rotation.z = -0.25;
    const knotFoldR = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.075, 0.042), clothMat);
    knotFoldR.position.set(0.07, 0.408, 0.246);
    knotFoldR.rotation.z = 0.25;
    const udhengCrest = new THREE.Mesh(new THREE.OctahedronGeometry(0.064, 0), goldMat);
    udhengCrest.position.set(0, 0.415, 0.268);
    udhengCrest.scale.set(1.18, 1.12, 0.42);
    const udhengGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.03, 0), accentMat);
    udhengGem.position.set(0, 0.415, 0.285);
    head.add(udhengBand, udhengRimTop, udhengRimBot, knotFoldL, knotFoldR, udhengCrest, udhengGem);

    // Rambut hitam pekat (#111827) berduri pendek mengarah ke atas, samping, dan belakang
    const bimaHairMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.74,
      metalness: 0.12,
      flatShading: true,
    });
    const bimaHairHiMat = new THREE.MeshStandardMaterial({
      color: 0x1f2937,
      roughness: 0.7,
      metalness: 0.15,
      flatShading: true,
    });

    const hairCap = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.145, 0.475), bimaHairMat);
    hairCap.position.set(0, 0.485, -0.02);
    const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.34, 0.11), bimaHairMat);
    hairBack.position.set(0, 0.28, -0.225);
    head.add(hairCap, hairBack);

    const bimaSpikes: Array<[number, number, number, number, number, number, number, boolean]> = [
      [0, 0.65, 0.02, -0.1, 0, 0.105, 0.25, false],
      [-0.13, 0.62, 0.03, -0.08, 0.36, 0.095, 0.23, true],
      [0.13, 0.62, 0.03, -0.08, -0.36, 0.095, 0.23, true],
      [-0.23, 0.56, -0.02, -0.06, 0.76, 0.092, 0.22, false],
      [0.23, 0.56, -0.02, -0.06, -0.76, 0.092, 0.22, false],
      [0, 0.61, -0.13, -0.45, 0, 0.105, 0.24, false],
      [-0.16, 0.57, -0.14, -0.4, 0.52, 0.092, 0.22, true],
      [0.16, 0.57, -0.14, -0.4, -0.52, 0.092, 0.22, true],
      [-0.08, 0.56, 0.14, 0.42, 0.18, 0.072, 0.18, true],
      [0.08, 0.56, 0.14, 0.42, -0.18, 0.072, 0.18, false],
    ];
    for (const [x, y, z, rx, rz, rad, h, hi] of bimaSpikes) {
      const sp = new THREE.Mesh(
        new THREE.ConeGeometry(rad, h, 4),
        hi ? bimaHairHiMat : bimaHairMat,
      );
      sp.position.set(x, y, z);
      sp.rotation.set(rx, 0, rz);
      head.add(sp);
    }

    // Duri samping & poni pendek rapi di bawah udheng (tanpa menutupi mata Gaara)
    for (const side of [-1, 1] as const) {
      const sideSpike = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.21, 4), bimaHairMat);
      sideSpike.position.set(side * 0.27, 0.36, 0.03);
      sideSpike.rotation.set(0.05, 0, -side * 1.15);
      const templeLock = new THREE.Mesh(new THREE.ConeGeometry(0.044, 0.16, 4), bimaHairHiMat);
      templeLock.position.set(side * 0.22, 0.28, 0.19);
      templeLock.rotation.set(Math.PI - 0.1, 0, -side * 0.16);
      const backSpike = new THREE.Mesh(new THREE.ConeGeometry(0.082, 0.2, 4), bimaHairMat);
      backSpike.position.set(side * 0.14, 0.36, -0.29);
      backSpike.rotation.set(-1.15, 0, -side * 0.28);
      head.add(sideSpike, templeLock, backSpike);
    }
    const centerBang = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.11, 4), bimaHairMat);
    centerBang.position.set(0, 0.31, 0.232);
    centerBang.rotation.set(Math.PI - 0.12, 0, 0.08);
    head.add(centerBang);
  } else if (isTirta) {
    // Sari Tirta — kembalikan wajah asli bergaya blocky dengan mata menyala biru-cyan (char.colorAccent)
    const eyeMat = new THREE.MeshBasicMaterial({ color: char.colorAccent });
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 0.04), eyeMat);
    eyeL.position.set(-0.1, 0.24, 0.225);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.1;
    head.add(eyeL, eyeR);

    for (const side of [-1, 1] as const) {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.11, 0.072), skinMat);
      ear.position.set(side * 0.236, 0.22, 0.005);
      head.add(ear);
    }

    // Udheng/ikat kepala batik biru laut bermotif emas di dahi
    const udhengBand = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.105, 0.48), clothMat);
    udhengBand.position.set(0, 0.398, 0.005);
    const udhengRimTop = new THREE.Mesh(new THREE.BoxGeometry(0.51, 0.015, 0.488), goldMat);
    udhengRimTop.position.set(0, 0.45, 0.005);
    const udhengRimBot = new THREE.Mesh(new THREE.BoxGeometry(0.51, 0.015, 0.488), goldMat);
    udhengRimBot.position.set(0, 0.346, 0.005);
    const knotL = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.072, 0.04), clothMat);
    knotL.position.set(-0.07, 0.405, 0.246);
    knotL.rotation.z = -0.25;
    const knotR = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.072, 0.04), clothMat);
    knotR.position.set(0.07, 0.405, 0.246);
    knotR.rotation.z = 0.25;
    const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.062, 0), goldMat);
    crest.position.set(0, 0.412, 0.268);
    crest.scale.set(1.16, 1.1, 0.42);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.028, 0), accentMat);
    gem.position.set(0, 0.412, 0.285);
    head.add(udhengBand, udhengRimTop, udhengRimBot, knotL, knotR, crest, gem);

    // Kembalikan rambut asli Sari Tirta (ikat_kepala berlapis gelap + hiasan emas & pin atas)
    const hair = new THREE.Mesh(new THREE.DodecahedronGeometry(0.275, 0), darkMat);
    hair.position.set(0, 0.49, -0.04);
    hair.scale.set(1.06, 0.74, 1.12);
    const tuftL = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 4), darkMat);
    tuftL.position.set(-0.22, 0.52, -0.06);
    tuftL.rotation.z = 0.65;
    const tuftR = tuftL.clone();
    tuftR.position.x = 0.22;
    tuftR.rotation.z = -0.65;
    const studL = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), goldMat);
    studL.position.set(-0.26, 0.36, 0.12);
    const studR = studL.clone();
    studR.position.x = 0.26;
    const topPin = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.18, 4), accentMat);
    topPin.position.set(0, 0.66, -0.02);
    head.add(hair, tuftL, tuftR, studL, studR, topPin);
  } else if (isArya) {
    // Arya Bayu — kembalikan wajah asli bergaya blocky dengan mata menyala hijau zamrud (char.colorAccent)
    const eyeMat = new THREE.MeshBasicMaterial({ color: char.colorAccent });
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 0.04), eyeMat);
    eyeL.position.set(-0.1, 0.24, 0.225);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.1;
    head.add(eyeL, eyeR);

    for (const side of [-1, 1] as const) {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.12, 0.075), skinMat);
      ear.position.set(side * 0.238, 0.22, 0.005);
      head.add(ear);
    }

    // Ikat kepala hitam-perak + emblem wajik / Surya Majapahit emas di dahi
    const bandMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.72,
      metalness: 0.18,
    });
    const silverPlateMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      metalness: 0.86,
      roughness: 0.22,
      flatShading: true,
    });
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.105, 0.48), bandMat);
    band.position.set(0, 0.37, 0.005);
    const silverPlate = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.088, 0.028), silverPlateMat);
    silverPlate.position.set(0, 0.37, 0.246);
    const suryaDiamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), goldMat);
    suryaDiamond.position.set(0, 0.37, 0.264);
    suryaDiamond.scale.set(1.22, 1.05, 0.42);
    const suryaGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 0), accentMat);
    suryaGem.position.set(0, 0.37, 0.278);
    // 4 sinar kecil Surya Majapahit di sudut wajik
    for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
      const ray = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.044, 4), goldMat);
      ray.position.set(Math.cos(a) * 0.056, 0.37 + Math.sin(a) * 0.046, 0.262);
      ray.rotation.z = a - Math.PI / 2;
      head.add(ray);
    }
    head.add(band, silverPlate, suryaDiamond, suryaGem);

    // Rambut hitam pekat (#1E293B) berduri pendek menyembul di belakang dan samping
    const aryaHairMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.72,
      metalness: 0.14,
      flatShading: true,
    });
    const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.32, 0.13), aryaHairMat);
    hairBack.position.set(0, 0.25, -0.22);
    head.add(hairBack);

    const aryaSideBackSpikes: Array<[number, number, number, number, number, number, number]> = [
      [-0.27, 0.32, 0.02, 0.08, 1.18, 0.068, 0.22],
      [0.27, 0.32, 0.02, 0.08, -1.18, 0.068, 0.22],
      [-0.28, 0.2, -0.09, -0.18, 1.38, 0.066, 0.21],
      [0.28, 0.2, -0.09, -0.18, -1.38, 0.066, 0.21],
      [0, 0.28, -0.3, -1.25, 0, 0.095, 0.24],
      [-0.14, 0.26, -0.28, -1.22, 0.34, 0.082, 0.22],
      [0.14, 0.26, -0.28, -1.22, -0.34, 0.082, 0.22],
      [-0.1, 0.14, -0.26, Math.PI + 0.3, 0.26, 0.078, 0.22],
      [0.1, 0.14, -0.26, Math.PI + 0.3, -0.26, 0.078, 0.22],
    ];
    for (const [x, y, z, rx, rz, rad, h] of aryaSideBackSpikes) {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 4), aryaHairMat);
      sp.position.set(x, y, z);
      sp.rotation.set(rx, 0, rz);
      head.add(sp);
    }

    // Topi Caping anyaman bambu kerucut lebar (#C29B61) berlist hitam rapi di headGroup
    const capingMat = new THREE.MeshStandardMaterial({
      map: createBambooCapingTexture(),
      roughness: 0.86,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    const capBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.29, 0.08, 10), bandMat);
    capBase.position.y = 0.445;
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.68, 0.31, 18), capingMat);
    hat.position.y = 0.56;
    const hatBlackRim = new THREE.Mesh(new THREE.TorusGeometry(0.675, 0.026, 6, 20), bandMat);
    hatBlackRim.rotation.x = Math.PI / 2;
    hatBlackRim.position.y = 0.415;
    const hatGoldRing = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.016, 6, 14), goldMat);
    hatGoldRing.rotation.x = Math.PI / 2;
    hatGoldRing.position.y = 0.625;
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.15, 4), goldMat);
    finial.position.y = 0.745;
    head.add(capBase, hat, hatBlackRim, hatGoldRing, finial);
  } else {
    // Armored headband + faceted gold forehead emblem
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.13, 0.48), isRaksa ? blackSteelMat : primaryMat);
    band.position.y = 0.36;
    head.add(band);
    const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.072, 0), goldMat);
    emblem.position.set(0, 0.36, 0.25);
    emblem.scale.set(1.25, 0.95, 0.5);
    head.add(emblem);

    const eyeMat = new THREE.MeshBasicMaterial({ color: isRaksa ? 0xfde047 : char.colorAccent });
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 0.04), eyeMat);
    eyeL.position.set(-0.1, 0.24, 0.225);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.1;
    head.add(eyeL, eyeR);

    // Signature headgear — seluruh tipe penutup kepala dipertebal & diberi aksen emas/baja
    if (char.headgear === 'caping') {
      const strawMat = new THREE.MeshStandardMaterial({ color: 0x9c7b46, roughness: 0.88, metalness: 0.04 });
      const hat = new THREE.Mesh(new THREE.ConeGeometry(0.6, 0.3, 12), strawMat);
      hat.position.y = 0.56;
      const hatRim = new THREE.Mesh(new THREE.TorusGeometry(0.59, 0.025, 6, 16), goldMat);
      hatRim.rotation.x = Math.PI / 2;
      hatRim.position.y = 0.42;
      const capBase = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.28, 0.09, 8), blackSteelMat);
      capBase.position.y = 0.46;
      const finial = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.18, 4), goldMat);
      finial.position.y = 0.76;
      head.add(hat, hatRim, capBase, finial);
    } else if (isRaksa) {
      // Helm perang bertanduk Kala Trowulan untuk Raksa Agung (sangat berbeda dari mahkota Gatot Loha!)
      const helmDome = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.24, 6), darkMat);
      helmDome.position.y = 0.47;
      const helmRidge = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, 0.46), goldMat);
      helmRidge.position.set(0, 0.56, 0.02);
      const browPlate = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.11, 0.14), primaryMat);
      browPlate.position.set(0, 0.42, 0.22);
      const kalaGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.082, 0), accentMat);
      kalaGem.position.set(0, 0.46, 0.28);
      // Sepasang tanduk melengkung gagah khas raksasa/Kala
      for (const side of [-1, 1]) {
        const hornBase = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.082, 0.24, 6), goldMat);
        hornBase.position.set(side * 0.29, 0.46, 0.04);
        hornBase.rotation.z = -side * 1.15;
        const hornTip = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.34, 6), accentMat);
        hornTip.position.set(side * 0.41, 0.64, 0.06);
        hornTip.rotation.z = -side * 0.35;
        const cheekGuard = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.26, 0.24), primaryMat);
        cheekGuard.position.set(side * 0.26, 0.25, 0.08);
        cheekGuard.rotation.z = -side * 0.12;
        head.add(hornBase, hornTip, cheekGuard);
      }
      head.add(helmDome, helmRidge, browPlate, kalaGem);
    } else if (char.headgear === 'mahkota') {
      // Mahkota Majapahit bertingkat kokoh seperti figur aksi
      const baseBand = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.26, 0.16, 8), blackSteelMat);
      baseBand.position.y = 0.49;
      const goldRim = new THREE.Mesh(new THREE.TorusGeometry(0.275, 0.032, 6, 8), goldMat);
      goldRim.rotation.x = Math.PI / 2;
      goldRim.position.y = 0.44;
      const crownTier = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.28, 0.18, 8), goldMat);
      crownTier.position.y = 0.58;
      const centerSpike = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.34, 4), goldMat);
      centerSpike.position.set(0, 0.78, 0.05);
      const sideSpikeL = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.22, 4), goldMat);
      sideSpikeL.position.set(-0.18, 0.68, 0.02);
      sideSpikeL.rotation.z = 0.28;
      const sideSpikeR = sideSpikeL.clone();
      sideSpikeR.position.x = 0.18;
      sideSpikeR.rotation.z = -0.28;
      const earFinL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.18), goldMat);
      earFinL.position.set(-0.27, 0.36, -0.02);
      earFinL.rotation.z = -0.18;
      const earFinR = earFinL.clone();
      earFinR.position.x = 0.27;
      earFinR.rotation.z = 0.18;
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), accentMat);
      gem.position.set(0, 0.58, 0.25);
      head.add(baseBand, goldRim, crownTier, centerSpike, sideSpikeL, sideSpikeR, earFinL, earFinR, gem);
    } else if (char.headgear === 'blangkon') {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), clothMat);
      cap.position.y = 0.35;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.026, 6, 12), goldMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.42;
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), clothMat);
      knot.position.set(0, 0.35, -0.27);
      const knotBand = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.02, 6, 8), goldMat);
      knotBand.position.set(0, 0.35, -0.24);
      const crest = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 4), accentMat);
      crest.position.set(0, 0.54, 0.17);
      crest.rotation.x = 0.3;
      head.add(cap, rim, knot, knotBand, crest);
    } else if (char.headgear === 'udeng') {
      const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.082, 6, 12), clothMat);
      wrap.rotation.x = Math.PI / 2;
      wrap.position.y = 0.43;
      const goldWrap = new THREE.Mesh(new THREE.TorusGeometry(0.285, 0.022, 6, 12), goldMat);
      goldWrap.rotation.x = Math.PI / 2;
      goldWrap.position.y = 0.42;
      const crest = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.28, 4), goldMat);
      crest.position.set(0, 0.56, 0.15);
      crest.rotation.x = 0.2;
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 0), accentMat);
      gem.position.set(0, 0.5, 0.24);
      const flapL = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.2, 0.18), goldMat);
      flapL.position.set(-0.27, 0.42, -0.02);
      flapL.rotation.z = -0.22;
      const flapR = flapL.clone();
      flapR.position.x = 0.27;
      flapR.rotation.z = 0.22;
      head.add(wrap, goldWrap, crest, gem, flapL, flapR);
    } else if (char.headgear === 'tudung') {
      const hood = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.53, 0.53), darkMat);
      hood.position.set(0, 0.29, -0.04);
      const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.57, 0.08, 0.54), goldMat);
      cowl.position.set(0, 0.53, -0.04);
      const visorL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 0.09), goldMat);
      visorL.position.set(-0.255, 0.29, 0.21);
      const visorR = visorL.clone();
      visorR.position.x = 0.255;
      const crest = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.2, 4), accentMat);
      crest.position.set(0, 0.56, -0.24);
      crest.rotation.x = -0.6;
      head.add(hood, cowl, visorL, visorR, crest);
    } else {
      // ikat_kepala dengan rambut tajam berlapis & studi emas di pelipis
      const hair = new THREE.Mesh(new THREE.DodecahedronGeometry(0.275, 0), darkMat);
      hair.position.set(0, 0.49, -0.04);
      hair.scale.set(1.06, 0.74, 1.12);
      const tuftL = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 4), darkMat);
      tuftL.position.set(-0.22, 0.52, -0.06);
      tuftL.rotation.z = 0.65;
      const tuftR = tuftL.clone();
      tuftR.position.x = 0.22;
      tuftR.rotation.z = -0.65;
      const studL = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), goldMat);
      studL.position.set(-0.26, 0.36, 0.12);
      const studR = studL.clone();
      studR.position.x = 0.26;
      const topPin = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.18, 4), accentMat);
      topPin.position.set(0, 0.66, -0.02);
      head.add(hair, tuftL, tuftR, studL, studR, topPin);
    }
  }
  upperBody.add(head);

  // Arms — lengan baja metalik / lengan jubah biru tua beraksen teal-emas + kepalan tangan
  const makeArm = (xOff: number) => {
    const arm = new THREE.Group();
    arm.position.set(xOff, isRaksa ? 0.63 : 0.62, 0);
    let upper: THREE.Mesh;

    if (isKilat) {
      upper = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.31, 0.21), kilatNavyMat);
      upper.position.y = -0.17;
      const goldMid = new THREE.Mesh(new THREE.BoxGeometry(0.216, 0.036, 0.226), goldMat);
      goldMid.position.y = -0.32;
      const tealForearm = new THREE.Mesh(new THREE.BoxGeometry(0.212, 0.22, 0.222), kilatTealMat);
      tealForearm.position.y = -0.44;
      const wristGoldTop = new THREE.Mesh(new THREE.BoxGeometry(0.224, 0.034, 0.234), goldMat);
      wristGoldTop.position.y = -0.52;
      const wristGoldBot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.034, 0.23), goldMat);
      wristGoldBot.position.y = -0.57;
      const fist = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.14, 0.16), skinMat);
      fist.position.y = -0.63;
      arm.add(upper, goldMid, tealForearm, wristGoldTop, wristGoldBot, fist);
    } else if (isKarsa) {
      upper = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.32, 0.22), karsaArmorMat);
      upper.position.y = -0.17;
      const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.215, 0.24, 0.225), karsaObsidianMat);
      forearm.position.y = -0.44;
      const cuffTop = new THREE.Mesh(new THREE.BoxGeometry(0.232, 0.042, 0.242), karsaGoldMat);
      cuffTop.position.y = -0.34;
      const cuffBot = new THREE.Mesh(new THREE.BoxGeometry(0.228, 0.048, 0.238), karsaGoldMat);
      cuffBot.position.y = -0.55;
      const fist = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.145, 0.165), skinMat);
      fist.position.y = -0.63;
      arm.add(upper, forearm, cuffTop, cuffBot, fist);
    } else {
      upper = new THREE.Mesh(
        new THREE.CylinderGeometry(isRaksa ? 0.125 : 0.115, isRaksa ? 0.108 : 0.1, 0.58, 8),
        primaryMat,
      );
      upper.position.y = -0.28;
      const bracer = new THREE.Mesh(
        new THREE.CylinderGeometry(isRaksa ? 0.132 : 0.122, isRaksa ? 0.118 : 0.108, isRaksa ? 0.26 : 0.24, 8),
        goldMat,
      );
      bracer.position.y = -0.45;
      const cuffTop = new THREE.Mesh(new THREE.TorusGeometry(isRaksa ? 0.132 : 0.122, 0.02, 6, 8), blackSteelMat);
      cuffTop.rotation.x = Math.PI / 2;
      cuffTop.position.y = -0.34;
      const cuffBot = new THREE.Mesh(new THREE.TorusGeometry(isRaksa ? 0.12 : 0.11, 0.02, 6, 8), blackSteelMat);
      cuffBot.rotation.x = Math.PI / 2;
      cuffBot.position.y = -0.56;
      const fist = new THREE.Mesh(new THREE.BoxGeometry(isRaksa ? 0.16 : 0.15, 0.14, isRaksa ? 0.17 : 0.155), skinMat);
      fist.position.y = -0.62;
      arm.add(upper, bracer, cuffTop, cuffBot, fist);
    }

    hitMeshes.push(upper);
    return arm;
  };
  // Dalam koordinat +Z menghadap depan: tangan kanan karakter berada di -X, tangan kiri di +X
  const armR = makeArm(isRaksa ? -0.54 : -0.51);
  const armL = makeArm(isRaksa ? 0.54 : 0.51);
  armR.rotation.z = -0.14;
  armL.rotation.z = 0.14;
  upperBody.add(armL, armR);

  // Weapon pivot digenggam tepat oleh tangan kanan, sedikit keluar agar tidak menembus paha/badan
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(-0.02, -0.6, 0.08);
  weaponPivot.add(buildWeapon(char.weaponStyle, char.colorAccent, weaponTier));
  armR.add(weaponPivot);

  // Ki Bima Bhumi: Guci Pasir besar di punggung + aliran partikel pasir dari guci menuju gagang & ujung bilah tombak
  let bimaSandStreamGeo: THREE.BufferGeometry | undefined;
  let bimaSandStreamMat: THREE.PointsMaterial | undefined;
  let bimaBladeSandGeo: THREE.BufferGeometry | undefined;
  let bimaBladeSandMat: THREE.PointsMaterial | undefined;
  let bimaGourdSandRing: THREE.Mesh | undefined;
  const _bimaGourdMouthLocal = new THREE.Vector3(-0.05, 0.96, -0.44);
  const _bimaHandLocal = new THREE.Vector3();
  const _bimaTipLocal = new THREE.Vector3();
  const _bimaMidLocal = new THREE.Vector3();
  const _bimaQuat = new THREE.Quaternion();
  const _bimaWeapTipRef = new THREE.Vector3(0, 0, 2.08 + weaponTier * 0.06);

  if (isBima) {
    const gourdGroup = new THREE.Group();
    gourdGroup.position.set(0.0, 0.44, -0.44);
    gourdGroup.rotation.set(-0.06, 0, 0.14);
    upperBody.add(gourdGroup);

    const gourdMat = new THREE.MeshStandardMaterial({
      color: 0xe6d2b1,
      roughness: 0.84,
      metalness: 0.04,
      flatShading: true,
    });
    const corkMat = new THREE.MeshStandardMaterial({
      color: 0x4b2e19,
      roughness: 0.9,
      metalness: 0.04,
    });
    const sandLipMat = new THREE.MeshStandardMaterial({
      color: 0xc8a165,
      emissive: 0x92623a,
      emissiveIntensity: 0.25,
      roughness: 0.92,
      metalness: 0.05,
    });

    // Badan guci bawah (SphereGeometry besar) & atas (SphereGeometry kecil) + leher silinder
    const lowerBulb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), gourdMat);
    lowerBulb.position.set(0, -0.1, 0);
    lowerBulb.scale.set(0.98, 1.08, 0.9);
    const waistCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.14, 10), goldMat);
    waistCollar.position.set(0, 0.21, 0);
    const waistSash = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.026, 6, 12), clothMat);
    waistSash.rotation.x = Math.PI / 2;
    waistSash.position.set(0, 0.21, 0);
    const upperBulb = new THREE.Mesh(new THREE.SphereGeometry(0.225, 12, 9), gourdMat);
    upperBulb.position.set(0, 0.36, 0);
    upperBulb.scale.set(0.98, 0.96, 0.92);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.105, 0.16, 10), gourdMat);
    neck.position.set(0, 0.56, 0);
    const neckBand = new THREE.Mesh(new THREE.TorusGeometry(0.116, 0.02, 6, 10), goldMat);
    neckBand.rotation.x = Math.PI / 2;
    neckBand.position.set(0, 0.55, 0);
    const mouthRim = new THREE.Mesh(new THREE.CylinderGeometry(0.128, 0.112, 0.06, 10), corkMat);
    mouthRim.position.set(0, 0.65, 0);
    const sandCorePlug = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.075, 0.08, 8), sandLipMat);
    sandCorePlug.position.set(0, 0.665, 0);
    bimaGourdSandRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.135, 0.024, 5, 12),
      new THREE.MeshBasicMaterial({ color: 0xc8a165, transparent: true, opacity: 0.72, depthWrite: false }),
    );
    bimaGourdSandRing.rotation.x = Math.PI / 2;
    bimaGourdSandRing.position.set(0, 0.68, 0);
    gourdGroup.add(lowerBulb, waistCollar, waistSash, upperBulb, neck, neckBand, mouthRim, sandCorePlug, bimaGourdSandRing);

    // Sabuk & selempang emas penghubung guci ke torso agar menempel kuat
    const lowerBand = new THREE.Mesh(new THREE.TorusGeometry(0.305, 0.022, 6, 12), goldMat);
    lowerBand.rotation.x = Math.PI / 2;
    lowerBand.position.set(0, -0.09, 0);
    gourdGroup.add(lowerBand);

    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.032, 6, 16), goldMat);
    strap.position.set(0, 0.45, -0.06);
    strap.rotation.set(0.28, Math.PI / 2, 0.78);
    strap.scale.set(0.95, 1.05, 0.68);
    upperBody.add(strap);

    // Hitung titik mulut guci di ruang lokal upperBody (dipakai aliran partikel pasir)
    _bimaGourdMouthLocal.set(0, 0.71, 0).applyEuler(gourdGroup.rotation).add(gourdGroup.position);

    const dotTex = createSoftSandDotTexture();

    // Pita partikel pasir ringan mengalir dari mulut guci -> tangan -> sepanjang bilah tombak
    const streamCount = 26;
    const streamPos = new Float32Array(streamCount * 3);
    bimaSandStreamGeo = new THREE.BufferGeometry();
    bimaSandStreamGeo.setAttribute('position', new THREE.BufferAttribute(streamPos, 3));
    bimaSandStreamMat = new THREE.PointsMaterial({
      color: 0xdcb982,
      map: dotTex,
      size: 0.145,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      sizeAttenuation: true,
    });
    const streamPoints = new THREE.Points(bimaSandStreamGeo, bimaSandStreamMat);
    streamPoints.frustumCulled = false;
    upperBody.add(streamPoints);

    // Partikel pasir berkilau di sekitar gagang & mata tombak (melebar/menyembur saat serangan/jurus!)
    const bladeCount = 20;
    const bladePos = new Float32Array(bladeCount * 3);
    bimaBladeSandGeo = new THREE.BufferGeometry();
    bimaBladeSandGeo.setAttribute('position', new THREE.BufferAttribute(bladePos, 3));
    bimaBladeSandMat = new THREE.PointsMaterial({
      color: 0xe5c996,
      map: dotTex,
      size: 0.155,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
      sizeAttenuation: true,
    });
    const bladePoints = new THREE.Points(bimaBladeSandGeo, bimaBladeSandMat);
    bladePoints.frustumCulled = false;
    weaponPivot.add(bladePoints);
  }

  // Karsa Bayangan & Arya Bayu memegang senjata kedua di tangan kiri
  let offhandWeaponPivot: THREE.Group | undefined;
  if (isKarsa || isArya) {
    offhandWeaponPivot = new THREE.Group();
    offhandWeaponPivot.position.set(0.02, -0.6, 0.08);
    offhandWeaponPivot.rotation.set(0.06, 0.14, 0.08);
    offhandWeaponPivot.add(buildWeapon(char.weaponStyle, char.colorAccent, weaponTier));
    armL.add(offhandWeaponPivot);
  }

  // Karsa Bayangan: 6 bola energi hitam-ungu mengilap (Truth-Seeking Orbs) + aura/jubah api emas-ungu di punggung
  let karsaOrbsGroup: THREE.Group | undefined;
  const karsaOrbItems: Array<{ holder: THREE.Group; mesh: THREE.Mesh; ring: THREE.Mesh; baseX: number; baseY: number; baseZ: number; phase: number }> = [];
  const karsaFlameTongues: Array<{ mesh: THREE.Mesh; baseScaleY: number; baseRotZ: number; phase: number; mat: THREE.MeshBasicMaterial; baseOpacity: number }> = [];
  const karsaEmbers: Array<{ mesh: THREE.Mesh; phase: number; xSpan: number; speed: number }> = [];

  if (isKarsa) {
    karsaOrbsGroup = new THREE.Group();
    karsaOrbsGroup.position.set(0, 0.72, -0.44);
    upperBody.add(karsaOrbsGroup);

    const orbCoreMat = new THREE.MeshStandardMaterial({
      color: 0x0f041c,
      emissive: 0x581c87,
      emissiveIntensity: 0.52,
      metalness: 0.82,
      roughness: 0.14,
      flatShading: true,
    });
    const orbHaloMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.58,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const orbGeo = new THREE.IcosahedronGeometry(0.155, 1);
    const orbRingGeo = new THREE.RingGeometry(0.165, 0.2, 14);

    // Susun 6 bola energi membentuk setengah lingkaran di belakang punggung & kepala
    for (let i = 0; i < 6; i++) {
      const frac = i / 5;
      const angle = THREE.MathUtils.lerp(Math.PI * 1.08, -Math.PI * 0.08, frac);
      const r = 0.86;
      const bx = Math.cos(angle) * r;
      const by = Math.sin(angle) * r - 0.04;
      const bz = -Math.abs(Math.cos(angle)) * 0.07;

      const holder = new THREE.Group();
      holder.position.set(bx, by, bz);
      const mesh = new THREE.Mesh(orbGeo, orbCoreMat);
      const ring = new THREE.Mesh(orbRingGeo, orbHaloMat);
      holder.add(mesh, ring);
      karsaOrbsGroup.add(holder);
      karsaOrbItems.push({ holder, mesh, ring, baseX: bx, baseY: by, baseZ: bz, phase: i * 1.05 });
    }

    // Lapisan jubah/aura energi api emas dan ungu (AdditiveBlending, ringan) di belakang bahu & punggung
    const cloakAuraGroup = new THREE.Group();
    cloakAuraGroup.position.set(0, 0.42, -0.25);
    upperBody.add(cloakAuraGroup);

    const flameGoldMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.4,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const flameAmberMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const flamePurpleMat = new THREE.MeshBasicMaterial({
      color: 0xa855f7,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const flameSpecs: Array<{
      x: number;
      y: number;
      z: number;
      rx: number;
      ry: number;
      rz: number;
      rad: number;
      h: number;
      sz: number;
      mat: THREE.MeshBasicMaterial;
      baseOpacity: number;
      phase: number;
    }> = [
      // Lidah api emas utama menjulang di belakang tengkuk/kepala
      { x: 0.04, y: 0.56, z: -0.04, rx: -0.1, ry: 0.15, rz: -0.08, rad: 0.36, h: 1.05, sz: 0.22, mat: flameGoldMat, baseOpacity: 0.42, phase: 0.2 },
      { x: -0.18, y: 0.44, z: -0.03, rx: -0.08, ry: -0.2, rz: 0.24, rad: 0.28, h: 0.85, sz: 0.2, mat: flameAmberMat, baseOpacity: 0.36, phase: 1.1 },
      { x: 0.22, y: 0.42, z: -0.03, rx: -0.08, ry: 0.2, rz: -0.28, rad: 0.28, h: 0.84, sz: 0.2, mat: flameAmberMat, baseOpacity: 0.36, phase: 2.3 },
      // Sayap jubah energi emas menyapu turun ke kiri dan kanan punggung
      { x: -0.5, y: -0.2, z: -0.05, rx: 0.18, ry: -0.22, rz: 2.68, rad: 0.34, h: 1.24, sz: 0.2, mat: flameGoldMat, baseOpacity: 0.42, phase: 0.7 },
      { x: 0.5, y: -0.2, z: -0.05, rx: 0.18, ry: 0.22, rz: -2.68, rad: 0.34, h: 1.24, sz: 0.2, mat: flameGoldMat, baseOpacity: 0.42, phase: 1.8 },
      // Lapisan luar kobaran energi ungu di bahu & sayap jubah
      { x: -0.62, y: -0.1, z: -0.1, rx: 0.14, ry: -0.28, rz: 2.46, rad: 0.32, h: 1.18, sz: 0.2, mat: flamePurpleMat, baseOpacity: 0.34, phase: 2.9 },
      { x: 0.62, y: -0.1, z: -0.1, rx: 0.14, ry: 0.28, rz: -2.46, rad: 0.32, h: 1.18, sz: 0.2, mat: flamePurpleMat, baseOpacity: 0.34, phase: 3.7 },
      { x: -0.44, y: 0.34, z: -0.09, rx: -0.12, ry: -0.24, rz: 0.52, rad: 0.26, h: 0.82, sz: 0.2, mat: flamePurpleMat, baseOpacity: 0.32, phase: 4.4 },
      { x: 0.44, y: 0.34, z: -0.09, rx: -0.12, ry: 0.24, rz: -0.52, rad: 0.26, h: 0.82, sz: 0.2, mat: flamePurpleMat, baseOpacity: 0.32, phase: 5.1 },
    ];
    for (const fs of flameSpecs) {
      const m = new THREE.Mesh(new THREE.ConeGeometry(fs.rad, fs.h, 4), fs.mat);
      m.position.set(fs.x, fs.y, fs.z);
      m.rotation.set(fs.rx, fs.ry, fs.rz);
      m.scale.set(1, 1, fs.sz);
      cloakAuraGroup.add(m);
      karsaFlameTongues.push({
        mesh: m,
        baseScaleY: 1,
        baseRotZ: fs.rz,
        phase: fs.phase,
        mat: fs.mat,
        baseOpacity: fs.baseOpacity,
      });
    }

    const emberGeo = new THREE.OctahedronGeometry(0.032, 0);
    for (let i = 0; i < 6; i++) {
      const em = new THREE.Mesh(emberGeo, i % 2 === 0 ? flameAmberMat : flamePurpleMat);
      cloakAuraGroup.add(em);
      karsaEmbers.push({
        mesh: em,
        phase: i / 6,
        xSpan: (i % 2 === 0 ? 1 : -1) * (0.28 + (i % 3) * 0.18),
        speed: 0.38 + (i % 3) * 0.1,
      });
    }
  }

  // Aura ring (visible on buff / ultimate)
  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(0.85, 1.18, 24),
    new THREE.MeshBasicMaterial({
      color: char.colorAccent,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.08;
  root.add(auraRing);

  // Animated noise-displaced Fresnel elemental shield dome
  const shieldDome = new THREE.Mesh(
    new THREE.SphereGeometry(1.34, 24, 18),
    createShieldDomeMaterial(char.colorAccent, char.colorPrimary, 'seimbang'),
  );
  (shieldDome.material as THREE.ShaderMaterial).uniforms.uOpacity.value = 0;
  shieldDome.position.y = 1.15;
  shieldDome.visible = false;
  root.add(shieldDome);

  // Signature Elemental Body Visual Effect (aktif terus di arena & layar pilih pejuang!)
  const elementalEffect = buildElementalBodyEffect(char.element, char.colorAccent);
  root.add(elementalEffect.group);

  // Untuk Kilat Jaya & Karsa Bayangan, kedipkan kilatan listrik tipis di senjata + animasikan Orbs & jubah energi
  const animateWeaponSparks = (pivot: THREE.Group, elapsed: number, b: number, phaseOffset: number) => {
    const weaponGroup = pivot.children[0];
    if (!weaponGroup) return;
    for (let i = 0; i < weaponGroup.children.length; i++) {
      const child = weaponGroup.children[i];
      if (child.userData.kunaiSpark || child.userData.rodSpark) {
        const phase = ((child.userData.sparkPhase as number) || 0) + phaseOffset;
        const flick = Math.sin(elapsed * 32 + phase * 4.3) + Math.cos(elapsed * 47 + phase * 2.1) + b * 1.1;
        child.visible = flick > -0.35;
        if (child.visible) {
          const sc = 0.88 + ((Math.sin(elapsed * 25 + phase) * 0.5 + 0.5) * 0.35 + b * 0.25);
          child.scale.setScalar(sc);
        }
      }
    }
  };

  const updateEffect = isKilat
    ? (elapsed: number, dt: number, boost = 0) => {
        elementalEffect.update(elapsed, dt, boost);
        const b = Math.max(0, Math.min(1.5, boost));
        animateWeaponSparks(weaponPivot, elapsed, b, 0);
      }
    : isKarsa
      ? (elapsed: number, dt: number, boost = 0) => {
          elementalEffect.update(elapsed, dt, boost);
          const b = Math.max(0, Math.min(1.5, boost));
          animateWeaponSparks(weaponPivot, elapsed, b, 0);
          if (offhandWeaponPivot) {
            animateWeaponSparks(offhandWeaponPivot, elapsed, b, 1.9);
          }
          if (karsaOrbsGroup) {
            karsaOrbsGroup.position.y = 0.72 + Math.sin(elapsed * 2.1) * 0.055;
            karsaOrbsGroup.rotation.z = Math.sin(elapsed * 0.95) * 0.14;
            for (let i = 0; i < karsaOrbItems.length; i++) {
              const item = karsaOrbItems[i];
              item.holder.position.y = item.baseY + Math.sin(elapsed * 2.8 + item.phase) * 0.04;
              item.holder.position.z = item.baseZ + Math.cos(elapsed * 2.2 + item.phase) * 0.025;
              item.mesh.rotation.y += dt * (1.2 + b * 1.4);
              item.mesh.rotation.x += dt * 0.7;
              item.ring.scale.setScalar(1 + Math.sin(elapsed * 4.2 + item.phase) * 0.06 + b * 0.14);
            }
          }
          for (let i = 0; i < karsaFlameTongues.length; i++) {
            const ft = karsaFlameTongues[i];
            const wave = Math.sin(elapsed * 6.2 + ft.phase);
            ft.mesh.scale.y = ft.baseScaleY + wave * 0.12 + b * 0.16;
            ft.mesh.rotation.z = ft.baseRotZ + Math.cos(elapsed * 4.8 + ft.phase) * 0.045;
            ft.mat.opacity = Math.min(0.75, ft.baseOpacity + wave * 0.06 + b * 0.14);
          }
          for (let i = 0; i < karsaEmbers.length; i++) {
            const em = karsaEmbers[i];
            const cyc = (elapsed * em.speed + em.phase) % 1;
            em.mesh.position.set(
              em.xSpan + Math.sin(elapsed * 3.5 + i) * 0.08,
              -0.35 + cyc * 1.35,
              -0.08 + Math.cos(elapsed * 2.7 + i) * 0.04,
            );
            em.mesh.scale.setScalar((1 - cyc * 0.65) * (0.9 + b * 0.35));
            em.mesh.rotation.y = elapsed * 3.2 + i;
          }
        }
      : isBima
        ? (elapsed: number, dt: number, boost = 0) => {
            elementalEffect.update(elapsed, dt, boost);
            const b = Math.max(0, Math.min(1.5, boost));
            if (bimaGourdSandRing) {
              bimaGourdSandRing.rotation.z = elapsed * (2.6 + b * 2.5);
              bimaGourdSandRing.scale.setScalar(1 + Math.sin(elapsed * 4.5) * 0.08 + b * 0.28);
            }
            if (bimaSandStreamGeo && bimaSandStreamMat) {
              // Transform posisi tangan & ujung tombak ke ruang lokal upperBody (tanpa alokasi objek baru)
              _bimaHandLocal.copy(weaponPivot.position).applyEuler(armR.rotation).add(armR.position);
              _bimaQuat.setFromEuler(armR.rotation);
              _bimaTipLocal
                .copy(_bimaWeapTipRef)
                .applyEuler(weaponPivot.rotation)
                .add(weaponPivot.position)
                .applyQuaternion(_bimaQuat)
                .add(armR.position);
              _bimaMidLocal.set(
                (_bimaGourdMouthLocal.x + _bimaHandLocal.x) * 0.5 - 0.34,
                Math.max(_bimaGourdMouthLocal.y, _bimaHandLocal.y) + 0.16,
                (_bimaGourdMouthLocal.z + _bimaHandLocal.z) * 0.5 - 0.16,
              );

              const sAttr = bimaSandStreamGeo.getAttribute('position') as THREE.BufferAttribute;
              const sc = sAttr.count;
              const speed = 0.65 + b * 0.85;
              const spread = 0.032 + b * 0.11;
              bimaSandStreamMat.size = 0.135 + b * 0.065;
              for (let i = 0; i < sc; i++) {
                const u = (elapsed * speed + i / sc) % 1;
                let px: number;
                let py: number;
                let pz: number;
                if (u < 0.52) {
                  // Kurva kuadratik Bezier dari mulut guci melewati bahu kanan ke gagang tombak
                  const s = u / 0.52;
                  const inv = 1 - s;
                  px = inv * inv * _bimaGourdMouthLocal.x + 2 * inv * s * _bimaMidLocal.x + s * s * _bimaHandLocal.x;
                  py = inv * inv * _bimaGourdMouthLocal.y + 2 * inv * s * _bimaMidLocal.y + s * s * _bimaHandLocal.y;
                  pz = inv * inv * _bimaGourdMouthLocal.z + 2 * inv * s * _bimaMidLocal.z + s * s * _bimaHandLocal.z;
                } else {
                  // Mengalir lurus dari gagang menuju ujung bilah pasir
                  const s = (u - 0.52) / 0.48;
                  px = THREE.MathUtils.lerp(_bimaHandLocal.x, _bimaTipLocal.x, s);
                  py = THREE.MathUtils.lerp(_bimaHandLocal.y, _bimaTipLocal.y, s);
                  pz = THREE.MathUtils.lerp(_bimaHandLocal.z, _bimaTipLocal.z, s);
                }
                const ang = elapsed * (5.2 + b * 4.5) + i * 1.9;
                const amp = spread * (0.4 + Math.sin(u * Math.PI) * 0.9);
                sAttr.setXYZ(i, px + Math.cos(ang) * amp, py + Math.sin(ang * 1.15) * amp, pz + Math.sin(ang) * amp);
              }
              sAttr.needsUpdate = true;
            }
            if (bimaBladeSandGeo && bimaBladeSandMat) {
              const bAttr = bimaBladeSandGeo.getAttribute('position') as THREE.BufferAttribute;
              const bc = bAttr.count;
              // Saat menyerang/jurus (boost > 0), partikel pasir pada bilah melebar & menyembur mengikuti tebasan!
              const flare = 0.065 + b * 0.34;
              const tipSpan = 2.08 + weaponTier * 0.06;
              bimaBladeSandMat.size = 0.14 + b * 0.11;
              bimaBladeSandMat.opacity = Math.min(1, 0.78 + b * 0.22);
              for (let i = 0; i < bc; i++) {
                const cyc = (elapsed * (0.9 + b * 1.45) + i / bc) % 1;
                const z = 0.05 + cyc * tipSpan + b * 0.22;
                const a = elapsed * (4.4 + b * 5.8) + i * 2.399;
                const rad = flare * (0.35 + cyc * 0.85);
                bAttr.setXYZ(i, Math.cos(a) * rad, Math.sin(a) * rad * (1 - b * 0.25), z);
              }
              bAttr.needsUpdate = true;
            }
          }
        : isArya
          ? (elapsed: number, dt: number, boost = 0) => {
              elementalEffect.update(elapsed, dt, boost);
              const b = Math.max(0, Math.min(1.5, boost));
              const pulseBladeWind = (pivot: THREE.Group, phaseOffset: number) => {
                const weaponGroup = pivot.children[0];
                if (!weaponGroup) return;
                for (let i = 0; i < weaponGroup.children.length; i++) {
                  const child = weaponGroup.children[i];
                  if (child.userData.windAura) {
                    const phase = ((child.userData.auraPhase as number) || 0) + phaseOffset;
                    const wave = Math.sin(elapsed * 8.5 + phase) * 0.5 + 0.5;
                    const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial | THREE.MeshBasicMaterial;
                    if ('emissiveIntensity' in mat) {
                      mat.emissiveIntensity = 0.72 + wave * 0.45 + b * 0.5;
                    }
                    mat.opacity = Math.min(0.95, 0.48 + wave * 0.24 + b * 0.22);
                    const sc = 0.94 + wave * 0.12 + b * 0.18;
                    if (child.userData.baseScaleX === undefined) {
                      child.userData.baseScaleX = child.scale.x;
                    }
                    child.scale.x = (child.userData.baseScaleX as number) * sc;
                  }
                }
              };
              pulseBladeWind(weaponPivot, 0);
              if (offhandWeaponPivot) {
                pulseBladeWind(offhandWeaponPivot, 1.5);
              }
            }
          : elementalEffect.update;

  // Comprehensive PBR sheen, lightweight SSS (Tinggi only), and zero-cost additive glow halos for Hemat/Seimbang
  // (Never mutates custom face CanvasTextures or hair geometry for Sari Tirta, Arya Bayu, Raksa Agung, Raden Agni, or Ki Bima Bhumi)
  const useSss = graphicsQuality === 'tinggi';
  const useExtraPbr = graphicsQuality !== 'hemat';
  const metalPbr = useExtraPbr ? getArmorMetalPbrSet() : null;
  const batikPbr = useExtraPbr ? getWovenBatikPbrSet() : null;
  const sssDone = new WeakSet<THREE.Material>();
  const accentColHex = new THREE.Color(char.accentHex).getHex();

  // 1) Woven batik micro-normal/roughness (Seimbang/Tinggi) + fabric SSS (Tinggi only)
  const clothTargets: THREE.Object3D[] = [sash, ...(skirtMeshes ?? [])];
  for (const target of clothTargets) {
    target.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      const mat = mesh.material;
      if (!(mat instanceof THREE.MeshStandardMaterial) || sssDone.has(mat)) return;
      if (mat.emissiveIntensity > 0.6) return;
      sssDone.add(mat);
      if (batikPbr) {
        if (!mat.normalMap) {
          mat.normalMap = batikPbr.normalMap;
          mat.normalScale.set(0.38, 0.38);
        }
        if (!mat.roughnessMap) {
          mat.roughnessMap = batikPbr.roughnessMap;
        }
      }
      if (useSss && mat.metalness < 0.2) {
        patchSubsurfaceScatteringMaterial(mat, {
          colorHex: mat.color.getHex(),
          intensity: 0.24,
          power: 2.6,
          keyTag: `cloth_${char.element}`,
        });
      }
    });
  }

  // 2) Forged pamor steel/gold PBR (Seimbang/Tinggi) + emissive edges & soft zero-cost glow halo sprite on blades
  const weaponTargets: THREE.Object3D[] = offhandWeaponPivot
    ? [weaponPivot, offhandWeaponPivot]
    : [weaponPivot];
  const haloTex = getSoftGlowHaloTexture();
  for (const wt of weaponTargets) {
    let hasGlowingWeaponPart = false;
    wt.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      const mat = mesh.material;
      if (!(mat instanceof THREE.MeshStandardMaterial) || sssDone.has(mat)) return;
      sssDone.add(mat);
      if (metalPbr && mat.metalness >= 0.55 && !mat.normalMap && !mat.map) {
        mat.normalMap = metalPbr.normalMap;
        mat.normalScale.set(0.45, 0.45);
        mat.roughnessMap = metalPbr.roughnessMap;
        mat.metalnessMap = metalPbr.metalnessMap ?? null;
        mat.needsUpdate = true;
      }
      if (mat.emissiveIntensity >= 0.45) {
        hasGlowingWeaponPart = true;
      }
      if (mat.emissiveIntensity >= 0.85 && mat.emissiveIntensity < 1.1) {
        mat.emissiveIntensity = Math.min(1.08, mat.emissiveIntensity * 1.08);
      }
    });
    if (hasGlowingWeaponPart || weaponTier >= 1) {
      const wHaloMat = new THREE.SpriteMaterial({
        map: haloTex,
        color: accentColHex,
        transparent: true,
        opacity: graphicsQuality === 'tinggi' ? 0.14 : 0.26,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const wHalo = new THREE.Sprite(wHaloMat);
      wHalo.position.set(0, 0.34, 0.08);
      const hSize = 0.72 + weaponTier * 0.09;
      wHalo.scale.set(hSize, hSize, 1);
      wHalo.userData.isGlowHalo = true;
      wt.add(wHalo);
    }
  }

  // 3) Lightweight warm SSS on hero skin & crystals (Tinggi only) + zero-cost chest emblem halo sprite
  const isSkinLikeColor = (c: THREE.Color): boolean => {
    const r = c.r;
    const g = c.g;
    const b = c.b;
    return r > 0.52 && g > 0.28 && g < r * 0.92 && b < g * 0.88 && r - b > 0.16;
  };
  root.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    if (mesh === shadowPlane || mesh === shieldDome || mesh === auraRing) return;
    const mat = mesh.material;
    if (!(mat instanceof THREE.MeshStandardMaterial) || sssDone.has(mat)) return;
    if (mat.emissiveIntensity >= 0.9 && mat.emissiveIntensity < 1.15) {
      mat.emissiveIntensity = Math.min(1.08, mat.emissiveIntensity * 1.06);
    }
    if (useSss && !mat.map && mat.metalness < 0.2 && mat.emissiveIntensity < 0.25 && isSkinLikeColor(mat.color)) {
      sssDone.add(mat);
      patchSubsurfaceScatteringMaterial(mat, {
        colorHex: 0xff9266,
        intensity: 0.16,
        power: 2.8,
        keyTag: 'skin',
      });
    } else if (mesh === chestEmblem && mat.transparent === false && mat.emissiveIntensity > 0.3) {
      sssDone.add(mat);
      mat.emissiveIntensity = Math.min(mat.emissiveIntensity, 1.05);
      if (useSss) {
        patchSubsurfaceScatteringMaterial(mat, {
          colorHex: accentColHex,
          intensity: 0.22,
          power: 2.2,
          keyTag: `gem_${char.element}`,
        });
      }
      const cHalo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: haloTex,
          color: accentColHex,
          transparent: true,
          opacity: graphicsQuality === 'tinggi' ? 0.12 : 0.22,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      cHalo.scale.set(0.56, 0.56, 1);
      cHalo.userData.isGlowHalo = true;
      chestEmblem.add(cHalo);
    }
  });

  return {
    root,
    body,
    head,
    armL,
    armR,
    legL,
    legR,
    weaponPivot,
    offhandWeaponPivot,
    sash,
    auraRing,
    shieldDome,
    hitMeshes,
    shadowPlane,
    effectGroup: elementalEffect.group,
    updateEffect,
    chestCrystal: isKilat ? undefined : chestEmblem,
    skirtMeshes,
    upperBody,
    kneeL: legLData.kneePivot,
    kneeR: legRData.kneePivot,
    ankleL: legLData.anklePivot,
    ankleR: legRData.anklePivot,
  };
}

interface GuardSharedAssets {
  geos: {
    legUpper: THREE.BoxGeometry;
    shin: THREE.CylinderGeometry;
    boot: THREE.BoxGeometry;
    knee: THREE.OctahedronGeometry;
    torso: THREE.BoxGeometry;
    chestPlate: THREE.BoxGeometry;
    chestBevelH: THREE.BoxGeometry;
    chestEmblem: THREE.OctahedronGeometry;
    belt: THREE.BoxGeometry;
    buckle: THREE.OctahedronGeometry;
    tabard: THREE.CylinderGeometry;
    pauldronJoint: THREE.SphereGeometry;
    pauldronPlate: THREE.BoxGeometry;
    pauldronRim: THREE.BoxGeometry;
    pauldronSpike: THREE.ConeGeometry;
    head: THREE.BoxGeometry;
    helmDome: THREE.CylinderGeometry;
    helmBrim: THREE.TorusGeometry;
    helmBadge: THREE.OctahedronGeometry;
    helmPlume: THREE.ConeGeometry;
    visor: THREE.BoxGeometry;
    armUpper: THREE.CylinderGeometry;
    bracer: THREE.CylinderGeometry;
    fist: THREE.BoxGeometry;
    swordHilt: THREE.CylinderGeometry;
    swordGuard: THREE.BoxGeometry;
    swordBlade: THREE.CylinderGeometry;
    swordTip: THREE.ConeGeometry;
    swordPommel: THREE.OctahedronGeometry;
    spearShaft: THREE.CylinderGeometry;
    spearCollar: THREE.CylinderGeometry;
    spearCross: THREE.BoxGeometry;
    spearTip: THREE.ConeGeometry;
    spearButt: THREE.ConeGeometry;
    maceShaft: THREE.CylinderGeometry;
    maceHead: THREE.DodecahedronGeometry;
    maceBand: THREE.TorusGeometry;
    maceSpike: THREE.ConeGeometry;
    auraRing: THREE.RingGeometry;
    shieldDummy: THREE.SphereGeometry;
  };
  mats: {
    darkSteel: THREE.MeshStandardMaterial;
    matteCloth: THREE.MeshStandardMaterial;
    eliteCloth: THREE.MeshStandardMaterial;
    bronzeTrim: THREE.MeshStandardMaterial;
    goldTrim: THREE.MeshStandardMaterial;
    helmTan: THREE.MeshStandardMaterial;
    weaponSteel: THREE.MeshStandardMaterial;
    darkWood: THREE.MeshStandardMaterial;
    eyeAmber: THREE.MeshStandardMaterial;
    eyeCrimson: THREE.MeshStandardMaterial;
    auraMat: THREE.MeshBasicMaterial;
    hiddenMat: THREE.MeshBasicMaterial;
  };
}

let cachedGuardAssets: GuardSharedAssets | null = null;

function markShared<T extends { userData: Record<string, unknown> }>(asset: T): T {
  asset.userData.sharedCache = true;
  return asset;
}

function getGuardSharedAssets(): GuardSharedAssets {
  if (cachedGuardAssets) return cachedGuardAssets;

  const geos: GuardSharedAssets['geos'] = {
    legUpper: markShared(new THREE.BoxGeometry(0.24, 0.44, 0.25)),
    shin: markShared(new THREE.CylinderGeometry(0.105, 0.09, 0.4, 6)),
    boot: markShared(new THREE.BoxGeometry(0.22, 0.12, 0.31)),
    knee: markShared(new THREE.OctahedronGeometry(0.085, 0)),
    torso: markShared(new THREE.BoxGeometry(0.64, 0.72, 0.4)),
    chestPlate: markShared(new THREE.BoxGeometry(0.54, 0.34, 0.45)),
    chestBevelH: markShared(new THREE.BoxGeometry(0.58, 0.04, 0.47)),
    chestEmblem: markShared(new THREE.OctahedronGeometry(0.072, 0)),
    belt: markShared(new THREE.BoxGeometry(0.7, 0.14, 0.45)),
    buckle: markShared(new THREE.OctahedronGeometry(0.08, 0)),
    tabard: markShared(new THREE.CylinderGeometry(0.32, 0.39, 0.28, 8)),
    pauldronJoint: markShared(new THREE.SphereGeometry(0.11, 8, 6)),
    pauldronPlate: markShared(new THREE.BoxGeometry(0.24, 0.12, 0.32)),
    pauldronRim: markShared(new THREE.BoxGeometry(0.26, 0.04, 0.34)),
    pauldronSpike: markShared(new THREE.ConeGeometry(0.045, 0.14, 4)),
    head: markShared(new THREE.BoxGeometry(0.42, 0.42, 0.4)),
    helmDome: markShared(new THREE.CylinderGeometry(0.2, 0.29, 0.22, 8)),
    helmBrim: markShared(new THREE.TorusGeometry(0.27, 0.032, 5, 10)),
    helmBadge: markShared(new THREE.OctahedronGeometry(0.055, 0)),
    helmPlume: markShared(new THREE.ConeGeometry(0.065, 0.26, 4)),
    visor: markShared(new THREE.BoxGeometry(0.26, 0.055, 0.04)),
    armUpper: markShared(new THREE.CylinderGeometry(0.105, 0.092, 0.52, 7)),
    bracer: markShared(new THREE.CylinderGeometry(0.112, 0.098, 0.2, 7)),
    fist: markShared(new THREE.BoxGeometry(0.135, 0.125, 0.14)),
    swordHilt: markShared(new THREE.CylinderGeometry(0.038, 0.044, 0.32, 6)),
    swordGuard: markShared(new THREE.BoxGeometry(0.24, 0.05, 0.08)),
    swordBlade: markShared(new THREE.CylinderGeometry(0.042, 0.06, 0.88, 4)),
    swordTip: markShared(new THREE.ConeGeometry(0.045, 0.26, 4)),
    swordPommel: markShared(new THREE.OctahedronGeometry(0.052, 0)),
    spearShaft: markShared(new THREE.CylinderGeometry(0.038, 0.044, 1.62, 6)),
    spearCollar: markShared(new THREE.CylinderGeometry(0.068, 0.058, 0.14, 6)),
    spearCross: markShared(new THREE.BoxGeometry(0.22, 0.045, 0.055)),
    spearTip: markShared(new THREE.ConeGeometry(0.11, 0.42, 4)),
    spearButt: markShared(new THREE.ConeGeometry(0.042, 0.14, 4)),
    maceShaft: markShared(new THREE.CylinderGeometry(0.045, 0.054, 1.12, 6)),
    maceHead: markShared(new THREE.DodecahedronGeometry(0.23, 0)),
    maceBand: markShared(new THREE.TorusGeometry(0.21, 0.026, 5, 10)),
    maceSpike: markShared(new THREE.ConeGeometry(0.045, 0.18, 4)),
    auraRing: markShared(new THREE.RingGeometry(0.65, 0.82, 16)),
    shieldDummy: markShared(new THREE.SphereGeometry(0.1, 6, 6)),
  };

  const mats: GuardSharedAssets['mats'] = {
    darkSteel: markShared(
      new THREE.MeshStandardMaterial({
        color: 0x1e242e,
        metalness: 0.58,
        roughness: 0.46,
        flatShading: true,
      }),
    ),
    matteCloth: markShared(
      new THREE.MeshStandardMaterial({
        color: 0x22201f,
        metalness: 0.05,
        roughness: 0.86,
      }),
    ),
    eliteCloth: markShared(
      new THREE.MeshStandardMaterial({
        color: 0x3b1216,
        metalness: 0.05,
        roughness: 0.85,
      }),
    ),
    bronzeTrim: markShared(
      new THREE.MeshStandardMaterial({
        color: 0xb48a45,
        metalness: 0.65,
        roughness: 0.38,
        flatShading: true,
      }),
    ),
    goldTrim: markShared(
      new THREE.MeshStandardMaterial({
        color: 0xd4af37,
        metalness: 0.82,
        roughness: 0.28,
        flatShading: true,
      }),
    ),
    helmTan: markShared(
      new THREE.MeshStandardMaterial({
        color: 0x9b8a6b,
        metalness: 0.18,
        roughness: 0.78,
        flatShading: true,
      }),
    ),
    weaponSteel: markShared(
      new THREE.MeshStandardMaterial({
        color: 0xadb6c2,
        metalness: 0.78,
        roughness: 0.3,
        flatShading: true,
      }),
    ),
    darkWood: markShared(
      new THREE.MeshStandardMaterial({
        color: 0x3b2416,
        metalness: 0.04,
        roughness: 0.85,
      }),
    ),
    eyeAmber: markShared(
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xd97706,
        emissiveIntensity: 0.85,
        roughness: 0.3,
      }),
    ),
    eyeCrimson: markShared(
      new THREE.MeshStandardMaterial({
        color: 0xff5a4f,
        emissive: 0xdc2626,
        emissiveIntensity: 1.0,
        roughness: 0.26,
      }),
    ),
    auraMat: markShared(
      new THREE.MeshBasicMaterial({
        color: 0xff3b30,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    ),
    hiddenMat: markShared(new THREE.MeshBasicMaterial({ visible: false })),
  };

  cachedGuardAssets = { geos, mats };
  return cachedGuardAssets;
}

export function createGuardModel(variant: 'melee' | 'ranged' | 'elite'): ArticulatedFighter {
  const { geos, mats } = getGuardSharedAssets();
  const root = new THREE.Group();
  const hitMeshes: THREE.Mesh[] = [];
  const scale = variant === 'elite' ? 1.16 : 1.0;
  const shadowPlane = addShadowDisc(root, 0.85 * scale);

  const isElite = variant === 'elite';
  const tunicColor = isElite ? 0x5c141c : variant === 'ranged' ? 0x26382f : 0x2f3540;
  const trimMat = isElite ? mats.goldTrim : mats.bronzeTrim;
  const clothMat = isElite ? mats.eliteCloth : mats.matteCloth;

  // Material per-prajurit khusus untuk hitMeshes agar efek flash saat kena pukulan tidak menular
  const tunicMat = new THREE.MeshStandardMaterial({
    color: tunicColor,
    metalness: isElite ? 0.58 : 0.46,
    roughness: isElite ? 0.46 : 0.54,
    flatShading: true,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x1b1e24,
    metalness: 0.08,
    roughness: 0.85,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xc29372,
    metalness: 0.02,
    roughness: 0.68,
  });

  const body = new THREE.Group();
  body.position.y = 0.9;
  body.scale.setScalar(scale);
  root.add(body);

  const makeLeg = (xOff: number) => {
    const leg = new THREE.Group();
    leg.position.set(xOff, -0.02, 0);
    const thigh = new THREE.Mesh(geos.legUpper, pantsMat);
    thigh.position.y = -0.22;
    const shin = new THREE.Mesh(geos.shin, mats.darkSteel);
    shin.position.y = -0.62;
    const boot = new THREE.Mesh(geos.boot, trimMat);
    boot.position.set(0, -0.84, 0.04);
    const knee = new THREE.Mesh(geos.knee, trimMat);
    knee.position.set(0, -0.44, 0.13);
    knee.scale.set(1, 0.9, 0.58);
    leg.add(thigh, shin, boot, knee);
    hitMeshes.push(thigh);
    return leg;
  };
  const legL = makeLeg(-0.17);
  const legR = makeLeg(0.17);
  body.add(legL, legR);

  // Upper body pivot at waist/hip so torso twist/lean articulates cleanly without detaching joints
  const upperBody = new THREE.Group();
  upperBody.position.set(0, 0, 0);
  body.add(upperBody);

  // Torso berzirah redup + panel dada baja gelap berlis perunggu/emas
  const torso = new THREE.Mesh(geos.torso, tunicMat);
  torso.position.y = 0.36;
  upperBody.add(torso);
  hitMeshes.push(torso);

  const chestPlate = new THREE.Mesh(geos.chestPlate, mats.darkSteel);
  chestPlate.position.y = 0.48;
  const bevelTop = new THREE.Mesh(geos.chestBevelH, trimMat);
  bevelTop.position.y = 0.66;
  const bevelBot = new THREE.Mesh(geos.chestBevelH, trimMat);
  bevelBot.position.y = 0.3;
  const emblem = new THREE.Mesh(geos.chestEmblem, trimMat);
  emblem.position.set(0, 0.48, 0.245);
  emblem.scale.set(1, 1.2, 0.45);
  upperBody.add(chestPlate, bevelTop, bevelBot, emblem);

  const belt = new THREE.Mesh(geos.belt, trimMat);
  belt.position.y = 0.08;
  const buckle = new THREE.Mesh(geos.buckle, mats.darkSteel);
  buckle.position.set(0, 0.08, 0.24);
  buckle.scale.set(1.15, 0.85, 0.45);
  const tabard = new THREE.Mesh(geos.tabard, clothMat);
  tabard.position.y = -0.1;
  upperBody.add(belt, buckle);
  body.add(tabard);

  // Shoulder pauldrons (lebih besar & berduri pada prajurit elite)
  const buildGuardPauldron = (side: -1 | 1) => {
    const pg = new THREE.Group();
    pg.position.set(side * 0.41, 0.63, 0);
    pg.rotation.z = -side * 0.26;
    const joint = new THREE.Mesh(geos.pauldronJoint, mats.darkSteel);
    joint.position.set(-side * 0.03, -0.05, 0);
    const plate = new THREE.Mesh(geos.pauldronPlate, tunicMat);
    plate.position.y = 0.04;
    const rim = new THREE.Mesh(geos.pauldronRim, trimMat);
    rim.position.y = 0.1;
    pg.add(joint, plate, rim);
    if (isElite) {
      const spike = new THREE.Mesh(geos.pauldronSpike, trimMat);
      spike.position.set(side * 0.06, 0.18, 0);
      spike.rotation.z = -side * 0.32;
      pg.add(spike);
    }
    return pg;
  };
  upperBody.add(buildGuardPauldron(-1), buildGuardPauldron(1));

  const sash = new THREE.Group();
  upperBody.add(sash);

  // Head + Upgraded Shako / Pith Helmet
  const head = new THREE.Group();
  head.position.set(0, 0.78, 0);
  const cranium = new THREE.Mesh(geos.head, skinMat);
  cranium.position.y = 0.22;
  head.add(cranium);
  hitMeshes.push(cranium);

  const helm = new THREE.Mesh(geos.helmDome, isElite ? mats.darkSteel : mats.helmTan);
  helm.position.y = 0.45;
  const brim = new THREE.Mesh(geos.helmBrim, trimMat);
  brim.rotation.x = Math.PI / 2;
  brim.position.y = 0.36;
  const helmBadge = new THREE.Mesh(geos.helmBadge, trimMat);
  helmBadge.position.set(0, 0.44, 0.25);
  helmBadge.scale.set(1.1, 1.0, 0.45);
  head.add(helm, brim, helmBadge);

  if (isElite) {
    const plume = new THREE.Mesh(geos.helmPlume, mats.eyeCrimson);
    plume.position.set(0, 0.66, 0.02);
    head.add(plume);
  }

  const eyeGlow = new THREE.Mesh(geos.visor, isElite ? mats.eyeCrimson : mats.eyeAmber);
  eyeGlow.position.set(0, 0.22, 0.21);
  head.add(eyeGlow);
  upperBody.add(head);

  const makeArm = (xOff: number) => {
    const arm = new THREE.Group();
    arm.position.set(xOff, 0.6, 0);
    const upper = new THREE.Mesh(geos.armUpper, tunicMat);
    upper.position.y = -0.26;
    const bracer = new THREE.Mesh(geos.bracer, trimMat);
    bracer.position.y = -0.43;
    const fist = new THREE.Mesh(geos.fist, skinMat);
    fist.position.y = -0.56;
    arm.add(upper, bracer, fist);
    hitMeshes.push(upper);
    return arm;
  };
  const armR = makeArm(-0.46);
  const armL = makeArm(0.46);
  armR.rotation.z = -0.12;
  armL.rotation.z = 0.12;
  upperBody.add(armL, armR);

  // Senjata prajurit digenggam di tangan kanan (-X) dengan jarak aman dari samping badan
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(-0.02, -0.55, 0.1);
  if (variant === 'ranged') {
    const shaft = new THREE.Mesh(geos.spearShaft, mats.darkWood);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = 0.5;
    const collar = new THREE.Mesh(geos.spearCollar, mats.darkSteel);
    collar.rotation.x = Math.PI / 2;
    collar.position.z = 1.24;
    const cross = new THREE.Mesh(geos.spearCross, trimMat);
    cross.position.z = 1.28;
    const tip = new THREE.Mesh(geos.spearTip, mats.weaponSteel);
    tip.rotation.x = Math.PI / 2;
    tip.scale.set(0.62, 1, 1.15);
    tip.position.z = 1.5;
    const butt = new THREE.Mesh(geos.spearButt, trimMat);
    butt.rotation.x = -Math.PI / 2;
    butt.position.z = -0.36;
    weaponPivot.add(shaft, collar, cross, tip, butt);
  } else if (isElite) {
    const shaft = new THREE.Mesh(geos.maceShaft, mats.darkWood);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = 0.42;
    const pommel = new THREE.Mesh(geos.swordPommel, trimMat);
    pommel.position.z = -0.18;
    const mace = new THREE.Mesh(geos.maceHead, mats.darkSteel);
    mace.position.z = 0.98;
    const band = new THREE.Mesh(geos.maceBand, trimMat);
    band.position.z = 0.98;
    weaponPivot.add(shaft, pommel, mace, band);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const sp = new THREE.Mesh(geos.maceSpike, trimMat);
      sp.position.set(Math.cos(a) * 0.25, Math.sin(a) * 0.25, 0.98);
      sp.rotation.z = a - Math.PI / 2;
      weaponPivot.add(sp);
    }
    const crown = new THREE.Mesh(geos.maceSpike, mats.weaponSteel);
    crown.rotation.x = Math.PI / 2;
    crown.position.z = 1.26;
    weaponPivot.add(crown);
  } else {
    const hilt = new THREE.Mesh(geos.swordHilt, mats.darkWood);
    hilt.rotation.x = Math.PI / 2;
    const pommel = new THREE.Mesh(geos.swordPommel, trimMat);
    pommel.position.z = -0.18;
    const guard = new THREE.Mesh(geos.swordGuard, trimMat);
    guard.position.z = 0.16;
    const blade = new THREE.Mesh(geos.swordBlade, mats.weaponSteel);
    blade.rotation.x = Math.PI / 2;
    blade.scale.set(0.45, 1, 1.25);
    blade.position.z = 0.6;
    const tip = new THREE.Mesh(geos.swordTip, mats.weaponSteel);
    tip.rotation.x = Math.PI / 2;
    tip.scale.set(0.45, 1, 1.25);
    tip.position.z = 1.15;
    weaponPivot.add(hilt, pommel, guard, blade, tip);
  }
  armR.add(weaponPivot);

  const auraRing = new THREE.Mesh(geos.auraRing, mats.auraMat);
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.05;
  root.add(auraRing);

  const shieldDome = new THREE.Mesh(geos.shieldDummy, mats.hiddenMat);
  root.add(shieldDome);

  return {
    root,
    body,
    upperBody,
    head,
    armL,
    armR,
    legL,
    legR,
    weaponPivot,
    sash,
    auraRing,
    shieldDome,
    hitMeshes,
    shadowPlane,
  };
}

export function createBossModel(boss: BossDefinition): ArticulatedFighter {
  const root = new THREE.Group();
  const hitMeshes: THREE.Mesh[] = [];
  const s = boss.scale;
  const el = boss.element ?? 'api';
  const shadowPlane = addShadowDisc(root, (el === 'tanah' ? 1.55 : 1.35) * s);

  // Material PBR gelap berwibawa + perunggu/emas kusam + forged pamor metallic sheen
  const armorPbr = getArmorMetalPbrSet();
  const primaryMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(boss.colorPrimary).lerp(new THREE.Color(0x1e293b), el === 'tanah' ? 0.18 : 0.28),
    normalMap: armorPbr.normalMap,
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughnessMap: armorPbr.roughnessMap,
    metalnessMap: armorPbr.metalnessMap,
    roughness: el === 'tanah' ? 0.62 : 0.42,
    metalness: el === 'tanah' ? 0.62 : 0.85,
    flatShading: true,
  });
  const obsidianMat = new THREE.MeshStandardMaterial({
    color: 0x1a2130,
    normalMap: armorPbr.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: armorPbr.roughnessMap,
    metalness: 0.9,
    roughness: 0.36,
    flatShading: true,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: el === 'tanah' ? 0xb45309 : 0xd4af37,
    roughnessMap: armorPbr.roughnessMap,
    metalness: 0.9,
    roughness: 0.34,
    flatShading: true,
  });
  const weaponSteelMat = new THREE.MeshStandardMaterial({
    color: 0xabb6c6,
    normalMap: armorPbr.normalMap,
    normalScale: new THREE.Vector2(0.48, 0.48),
    roughnessMap: armorPbr.roughnessMap,
    metalnessMap: armorPbr.metalnessMap,
    metalness: 0.94,
    roughness: 0.3,
    flatShading: true,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x342013,
    roughness: 0.84,
    metalness: 0.04,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: boss.colorGlow,
    emissive: boss.colorGlow,
    emissiveIntensity: 1.05,
    roughness: 0.22,
    metalness: 0.15,
    flatShading: true,
  });
  const capeColor =
    el === 'air'
      ? 0x0c4a6e
      : el === 'duri'
        ? 0x14331d
        : el === 'tanah'
          ? 0x4b3826
          : el === 'angin'
            ? 0x334155
            : 0x5f1119;
  const capeMat = new THREE.MeshStandardMaterial({
    color: capeColor,
    roughness: el === 'air' ? 0.38 : 0.85,
    metalness: el === 'air' ? 0.22 : 0.05,
    transparent: el === 'air' || el === 'angin',
    opacity: el === 'air' ? 0.82 : el === 'angin' ? 0.88 : 1,
    side: THREE.DoubleSide,
  });

  const body = new THREE.Group();
  body.position.y = (el === 'tanah' ? 1.02 : 0.96) * s;
  body.scale.setScalar(s);
  root.add(body);

  // Legs — lapis baja tebal, pelindung lutut berfaset, & sepatu perang beraksen emas/perunggu
  const makeLeg = (xOff: number) => {
    const leg = new THREE.Group();
    leg.position.set(xOff, 0, 0);
    const lGeo =
      el === 'tanah'
        ? new THREE.BoxGeometry(0.42, 0.88, 0.44)
        : new THREE.BoxGeometry(0.32, 0.9, 0.34);
    const l = new THREE.Mesh(lGeo, primaryMat);
    l.position.y = -0.45;
    const knee = new THREE.Mesh(
      new THREE.OctahedronGeometry(el === 'tanah' ? 0.16 : 0.125, 0),
      accentMat,
    );
    knee.position.set(0, -0.42, el === 'tanah' ? 0.24 : 0.19);
    knee.scale.set(1.1, 0.95, 0.62);
    const shinRidge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.36, 0.07), obsidianMat);
    shinRidge.position.set(0, -0.66, el === 'tanah' ? 0.23 : 0.18);
    const boot = new THREE.Mesh(
      new THREE.BoxGeometry(el === 'tanah' ? 0.48 : 0.36, 0.22, el === 'tanah' ? 0.52 : 0.44),
      accentMat,
    );
    boot.position.set(0, -0.82, 0.05);
    leg.add(l, knee, shinRidge, boot);
    hitMeshes.push(l);
    return leg;
  };
  const legL = makeLeg(el === 'tanah' ? -0.3 : -0.24);
  const legR = makeLeg(el === 'tanah' ? 0.3 : 0.24);
  body.add(legL, legR);

  // Upper body pivot at waist/hip so boss torso twists & leans cleanly from the hip
  const upperBody = new THREE.Group();
  upperBody.position.set(0, 0, 0);
  body.add(upperBody);

  // Torso — pelindung dada obsidian berbevel + bingkai emas + retakan energi bercahaya
  const torsoWidth = el === 'tanah' ? 1.18 : el === 'angin' ? 0.82 : 0.94;
  const torsoDepth = el === 'tanah' ? 0.74 : 0.58;
  const torso = new THREE.Mesh(new THREE.BoxGeometry(torsoWidth, 0.9, torsoDepth), primaryMat);
  torso.position.y = 0.45;
  upperBody.add(torso);
  hitMeshes.push(torso);

  const chestW = torsoWidth * 0.88;
  const chestD = torsoDepth + 0.08;
  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(chestW, 0.48, chestD), obsidianMat);
  chestPlate.position.y = 0.54;
  const topBevel = new THREE.Mesh(new THREE.BoxGeometry(chestW + 0.08, 0.06, chestD + 0.02), accentMat);
  topBevel.position.y = 0.79;
  const botBevel = new THREE.Mesh(new THREE.BoxGeometry(chestW + 0.04, 0.06, chestD + 0.02), accentMat);
  botBevel.position.y = 0.29;
  const leftBevel = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.54, chestD + 0.02), accentMat);
  leftBevel.position.set(-(chestW * 0.5 + 0.01), 0.54, 0);
  const rightBevel = leftBevel.clone();
  rightBevel.position.x = chestW * 0.5 + 0.01;
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 0.14, 8), accentMat);
  collar.position.y = 0.88;
  const waistBelt = new THREE.Mesh(new THREE.BoxGeometry(torsoWidth + 0.1, 0.18, torsoDepth + 0.1), accentMat);
  waistBelt.position.y = 0.06;
  const buckle = new THREE.Mesh(new THREE.OctahedronGeometry(0.125, 0), obsidianMat);
  buckle.position.set(0, 0.06, torsoDepth * 0.5 + 0.08);
  buckle.scale.set(1.25, 0.9, 0.45);
  upperBody.add(chestPlate, topBevel, botBevel, leftBevel, rightBevel, collar, waistBelt, buckle);

  // Retakan energi tipis bercahaya di dada agar bos tampak mengancam
  for (const dir of [-1, 1]) {
    const crack = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.3, 0.03), glowMat);
    crack.position.set(dir * 0.18, 0.54, chestD * 0.5 + 0.008);
    crack.rotation.z = dir * 0.38;
    upperBody.add(crack);
  }

  // Ornamen elemen khas tiap bos
  if (el === 'air') {
    const scaleSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.72, 0.52, 8), capeMat);
    scaleSkirt.position.y = -0.06;
    const chestWave = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.048, 6, 12), glowMat);
    chestWave.position.set(0, 0.54, chestD * 0.5 + 0.02);
    body.add(scaleSkirt);
    upperBody.add(chestWave);
  } else if (el === 'duri') {
    const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), glowMat);
    chestCore.position.set(0, 0.54, chestD * 0.5 + 0.04);
    upperBody.add(chestCore);
    for (let i = -1; i <= 1; i += 2) {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.46, 4), glowMat);
      sp.position.set(i * 0.34, 0.6, chestD * 0.5 + 0.06);
      sp.rotation.x = Math.PI * 0.38;
      sp.rotation.z = -i * 0.3;
      upperBody.add(sp);
    }
    const vineSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.58, 0.42, 7), accentMat);
    vineSkirt.position.y = -0.05;
    body.add(vineSkirt);
  } else if (el === 'tanah') {
    const runeCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), glowMat);
    runeCore.position.set(0, 0.54, chestD * 0.5 + 0.04);
    upperBody.add(runeCore);
  } else if (el === 'angin') {
    const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.56, 0.52, 8), capeMat);
    vest.position.y = 0.04;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), glowMat);
    gem.position.set(0, 0.54, chestD * 0.5 + 0.04);
    upperBody.add(vest, gem);
  } else {
    const lavaCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.21, 0), glowMat);
    lavaCore.position.set(0, 0.54, chestD * 0.5 + 0.04);
    const warSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.64, 0.42, 8), obsidianMat);
    warSkirt.position.y = -0.06;
    body.add(warSkirt);
    upperBody.add(lavaCore);
  }

  // Pelindung bahu (pauldron) besar berlapis dengan sambungan bulat & tanduk/duri tajam
  const addBossPauldronBase = (dir: -1 | 1, xPos: number, yPos: number) => {
    const pg = new THREE.Group();
    pg.position.set(dir * xPos, yPos, 0);
    const joint = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), obsidianMat);
    joint.position.set(-dir * 0.06, -0.08, 0);
    const lower = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.18, 0.48), obsidianMat);
    lower.position.set(dir * 0.06, -0.06, 0);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.18, 0.54), primaryMat);
    upper.position.y = 0.08;
    const rim = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.06, 0.58), accentMat);
    rim.position.y = 0.18;
    pg.add(joint, lower, upper, rim);
    pg.rotation.z = -dir * 0.22;
    upperBody.add(pg);
    return pg;
  };

  if (el === 'air') {
    for (const dir of [-1, 1] as const) {
      const pg = addBossPauldronBase(dir, 0.64, 0.8);
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.56, 4), glowMat);
      fin.position.set(dir * 0.08, 0.36, 0);
      fin.rotation.z = -dir * 0.5;
      pg.add(fin);
    }
  } else if (el === 'duri') {
    for (const dir of [-1, 1] as const) {
      const pg = addBossPauldronBase(dir, 0.62, 0.8);
      const sp1 = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.52, 4), glowMat);
      sp1.position.set(0, 0.42, 0);
      sp1.rotation.z = -dir * 0.35;
      const sp2 = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.38, 4), accentMat);
      sp2.position.set(dir * 0.24, 0.2, 0.12);
      sp2.rotation.z = -dir * 1.05;
      pg.add(sp1, sp2);
    }
  } else if (el === 'tanah') {
    for (const dir of [-1, 1] as const) {
      const pg = addBossPauldronBase(dir, 0.8, 0.82);
      const crag = new THREE.Mesh(new THREE.DodecahedronGeometry(0.3, 0), primaryMat);
      crag.position.set(dir * 0.08, 0.3, 0);
      const shard = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.36, 4), glowMat);
      shard.position.set(dir * 0.12, 0.52, 0);
      pg.add(crag, shard);
    }
  } else if (el === 'angin') {
    for (const dir of [-1, 1] as const) {
      const pg = addBossPauldronBase(dir, 0.6, 0.8);
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.1, 0.34), obsidianMat);
      wing.position.set(dir * 0.26, 0.24, -0.04);
      wing.rotation.z = dir * 0.45;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.42, 4), glowMat);
      tip.position.set(dir * 0.34, 0.1, 0);
      tip.rotation.z = -dir * 1.28;
      wing.add(tip);
      pg.add(wing);
    }
  } else {
    for (const dir of [-1, 1] as const) {
      const pg = addBossPauldronBase(dir, 0.64, 0.8);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.48, 4), glowMat);
      flame.position.set(dir * 0.06, 0.38, 0);
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.36, 4), accentMat);
      horn.position.set(dir * 0.24, 0.24, 0.14);
      horn.rotation.z = -dir * 0.72;
      pg.add(flame, horn);
    }
  }

  // Flowing Cape / Back Silhouette per element
  const sash = new THREE.Group();
  sash.position.set(0, 0.82, -0.34);
  if (el === 'tanah') {
    for (let i = -1; i <= 1; i++) {
      const crystal = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.72 - Math.abs(i) * 0.14, 4), i === 0 ? glowMat : accentMat);
      crystal.position.set(i * 0.3, -0.1, -0.16);
      crystal.rotation.x = -0.55;
      sash.add(crystal);
    }
  } else if (el === 'angin') {
    for (const dir of [-1, 1]) {
      const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.55, 0.05), capeMat);
      ribbon.position.set(dir * 0.28, -0.68, -0.18);
      ribbon.rotation.x = 0.32;
      ribbon.rotation.z = dir * 0.18;
      sash.add(ribbon);
    }
  } else if (el === 'duri') {
    const cloak = new THREE.Mesh(new THREE.BoxGeometry(0.96, 1.2, 0.08), capeMat);
    cloak.position.set(0, -0.54, -0.12);
    cloak.rotation.x = 0.2;
    const backSpike = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.56, 4), glowMat);
    backSpike.position.set(0, 0.2, -0.14);
    backSpike.rotation.x = -0.9;
    sash.add(cloak, backSpike);
  } else {
    const cape = new THREE.Mesh(new THREE.BoxGeometry(el === 'air' ? 1.14 : 1.04, 1.36, 0.08), capeMat);
    cape.position.set(0, -0.58, -0.15);
    cape.rotation.x = 0.24;
    const capeTrim = new THREE.Mesh(new THREE.BoxGeometry(el === 'air' ? 1.16 : 1.06, 0.07, 0.09), accentMat);
    capeTrim.position.set(0, -1.24, -0.3);
    sash.add(cape, capeTrim);
  }
  upperBody.add(sash);

  // Distinct Head / Mahkota / Tanduk Berfaset Tajam + Mata Emissive
  const head = new THREE.Group();
  head.position.set(0, el === 'tanah' ? 0.98 : 0.95, 0);
  if (el === 'tanah') {
    const block = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.46, 0.54), primaryMat);
    block.position.y = 0.23;
    const slit = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.1, 0.08), glowMat);
    slit.position.set(0, 0.24, 0.28);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.08, 0.58), accentMat);
    brow.position.set(0, 0.46, 0);
    const crownRock = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.36, 4), glowMat);
    crownRock.position.set(0, 0.64, 0);
    head.add(block, slit, brow, crownRock);
    hitMeshes.push(block);
  } else if (el === 'angin') {
    const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.46, 0.46), obsidianMat);
    cranium.position.y = 0.23;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.08, 0.07), glowMat);
    visor.position.set(0, 0.26, 0.24);
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.78, 0.36, 10), primaryMat);
    hat.position.y = 0.58;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.03, 5, 14), accentMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.41;
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.28, 4), glowMat);
    finial.position.y = 0.86;
    head.add(cranium, visor, hat, rim, finial);
    hitMeshes.push(cranium);
  } else if (el === 'air') {
    const mask = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.48, 0.48), primaryMat);
    mask.position.y = 0.24;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.11, 0.08), glowMat);
    visor.position.set(0, 0.26, 0.25);
    const crownBand = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.27, 0.12, 8), accentMat);
    crownBand.position.y = 0.5;
    const crown = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.52, 4), glowMat);
    crown.position.set(0, 0.74, 0.02);
    const finL = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.44, 4), accentMat);
    finL.position.set(-0.29, 0.58, -0.02);
    finL.rotation.z = 0.52;
    const finR = finL.clone();
    finR.position.x = 0.29;
    finR.rotation.z = -0.52;
    head.add(mask, visor, crownBand, crown, finL, finR);
    hitMeshes.push(mask);
  } else if (el === 'duri') {
    const mask = new THREE.Mesh(new THREE.DodecahedronGeometry(0.3, 0), obsidianMat);
    mask.position.y = 0.26;
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.065, 0.06), glowMat);
    eyeL.position.set(-0.1, 0.28, 0.26);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.1;
    const antlerL = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.58, 4), accentMat);
    antlerL.position.set(-0.25, 0.6, 0);
    antlerL.rotation.z = 0.52;
    const antlerR = antlerL.clone();
    antlerR.position.x = 0.25;
    antlerR.rotation.z = -0.52;
    const crest = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.46, 4), glowMat);
    crest.position.set(0, 0.64, 0.06);
    head.add(mask, eyeL, eyeR, antlerL, antlerR, crest);
    hitMeshes.push(mask);
  } else {
    // api: mahkota tanduk obsidian & emas yang gagah
    const helm = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.5, 0.5), obsidianMat);
    helm.position.y = 0.25;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.032, 6, 8), accentMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.47;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.11, 0.08), glowMat);
    visor.position.set(0, 0.26, 0.26);
    const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.58, 4), accentMat);
    hornL.position.set(-0.29, 0.62, 0.04);
    hornL.rotation.z = 0.46;
    hornL.rotation.x = 0.16;
    const hornR = hornL.clone();
    hornR.position.x = 0.29;
    hornR.rotation.z = -0.46;
    const emberCrest = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42, 4), glowMat);
    emberCrest.position.set(0, 0.72, 0.06);
    head.add(helm, rim, visor, hornL, hornR, emberCrest);
    hitMeshes.push(helm);
  }
  upperBody.add(head);

  // Arms — lengan baja tebal + gauntlet emas/perunggu + kepalan tangan
  const makeArm = (xOff: number) => {
    const arm = new THREE.Group();
    arm.position.set(xOff, el === 'tanah' ? 0.72 : 0.7, 0);
    const rTop = el === 'tanah' ? 0.2 : 0.145;
    const rBot = el === 'tanah' ? 0.22 : 0.125;
    const a = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, 0.74, 8), primaryMat);
    a.position.y = -0.34;
    const cuff = new THREE.Mesh(
      el === 'tanah'
        ? new THREE.BoxGeometry(0.44, 0.3, 0.44)
        : new THREE.CylinderGeometry(0.175, 0.155, 0.26, 8),
      accentMat,
    );
    cuff.position.y = -0.58;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(el === 'tanah' ? 0.24 : 0.175, 0.025, 5, 8), obsidianMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -0.45;
    const fist = new THREE.Mesh(
      new THREE.BoxGeometry(el === 'tanah' ? 0.32 : 0.2, el === 'tanah' ? 0.22 : 0.18, el === 'tanah' ? 0.32 : 0.2),
      obsidianMat,
    );
    fist.position.y = -0.74;
    arm.add(a, cuff, ring, fist);
    hitMeshes.push(a);
    return arm;
  };
  const armR = makeArm(el === 'tanah' ? -0.82 : -0.66);
  const armL = makeArm(el === 'tanah' ? 0.82 : 0.66);
  armR.rotation.z = -0.12;
  armL.rotation.z = 0.12;
  upperBody.add(armL, armR);

  // Senjata bos digenggam di tangan kanan (-X) di samping badan
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(-0.03, -0.72, 0.14);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.07, 1.62, 8), woodMat);
  shaft.rotation.x = Math.PI / 2;
  shaft.position.z = 0.56;
  const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), accentMat);
  pommel.position.z = -0.28;
  weaponPivot.add(shaft, pommel);

  if (el === 'air') {
    const crossbar = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.08, 0.1), accentMat);
    crossbar.position.z = 1.24;
    const centerProng = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.72, 4), glowMat);
    centerProng.rotation.x = Math.PI / 2;
    centerProng.scale.set(0.6, 1, 1.2);
    centerProng.position.z = 1.64;
    const sideL = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.5, 4), weaponSteelMat);
    sideL.rotation.x = Math.PI / 2;
    sideL.position.set(-0.24, 0, 1.5);
    const sideR = sideL.clone();
    sideR.position.x = 0.24;
    weaponPivot.add(crossbar, centerProng, sideL, sideR);
  } else if (el === 'duri') {
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.09, 0.12), accentMat);
    guard.position.z = 0.34;
    const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 1.38, 4), obsidianMat);
    blade.rotation.x = Math.PI / 2;
    blade.scale.set(0.45, 1, 1.35);
    blade.position.z = 1.04;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.38, 4), weaponSteelMat);
    tip.rotation.x = Math.PI / 2;
    tip.scale.set(0.45, 1, 1.35);
    tip.position.z = 1.9;
    weaponPivot.add(guard, blade, tip);
    for (let i = 0; i < 4; i++) {
      const th = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.3, 4), glowMat);
      th.position.set(i % 2 === 0 ? 0.16 : -0.16, 0, 0.58 + i * 0.28);
      th.rotation.z = i % 2 === 0 ? -Math.PI / 2 : Math.PI / 2;
      weaponPivot.add(th);
    }
  } else if (el === 'tanah') {
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.1, 0.22, 6), accentMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.z = 0.96;
    const hammer = new THREE.Mesh(new THREE.OctahedronGeometry(0.44, 1), obsidianMat);
    hammer.position.z = 1.36;
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.055, 5, 10), accentMat);
    band.position.z = 1.36;
    weaponPivot.add(collar, hammer, band);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.32, 4), i % 2 === 0 ? glowMat : accentMat);
      sp.position.set(Math.cos(a) * 0.44, Math.sin(a) * 0.44, 1.36);
      sp.rotation.z = a - Math.PI / 2;
      weaponPivot.add(sp);
    }
  } else if (el === 'angin') {
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.075, 0.18, 6), accentMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.z = 0.92;
    const blade = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.068, 4, 14, Math.PI * 0.92), glowMat);
    blade.position.set(0, 0.14, 1.08);
    blade.rotation.y = Math.PI / 2;
    const spine = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.025, 4, 14, Math.PI * 0.84), accentMat);
    spine.position.copy(blade.position);
    spine.rotation.y = Math.PI / 2;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.32, 4), weaponSteelMat);
    tip.position.set(0, 0.22, 1.56);
    tip.rotation.x = -Math.PI * 0.8;
    weaponPivot.add(collar, blade, spine, tip);
  } else {
    // api: Pedang Besar Obsidian Bara berfaset tajam
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.11, 0.14), accentMat);
    guard.position.z = 0.36;
    const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 1.36, 4), obsidianMat);
    blade.rotation.x = Math.PI / 2;
    blade.scale.set(0.45, 1, 1.45);
    blade.position.z = 1.08;
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.28, 1.24), glowMat);
    edge.position.z = 1.06;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.42, 4), glowMat);
    tip.rotation.x = Math.PI / 2;
    tip.scale.set(0.45, 1, 1.45);
    tip.position.z = 1.94;
    weaponPivot.add(guard, blade, edge, tip);
  }
  armR.add(weaponPivot);

  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(1.15 * s, 1.5 * s, 28),
    new THREE.MeshBasicMaterial({
      color: boss.colorGlow,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.06;
  root.add(auraRing);

  // Animated noise-displaced Fresnel energy shield dome (distorts on impact!)
  const shieldDome = new THREE.Mesh(
    new THREE.IcosahedronGeometry((el === 'tanah' ? 1.72 : 1.54) * s, 3),
    createShieldDomeMaterial(boss.colorGlow, boss.colorAccent, 'seimbang'),
  );
  (shieldDome.material as THREE.ShaderMaterial).uniforms.uOpacity.value = 0.56;
  shieldDome.position.y = 1.25 * s;
  root.add(shieldDome);

  return {
    root,
    body,
    upperBody,
    head,
    armL,
    armR,
    legL,
    legR,
    weaponPivot,
    sash,
    auraRing,
    shieldDome,
    hitMeshes,
    shadowPlane,
  };
}

export function createScrollModel(): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xf7e7be,
    emissive: 0xd4a243,
    emissiveIntensity: 0.38,
    roughness: 0.45,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: 0x8f1d26,
    metalness: 0.45,
    roughness: 0.38,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf0c96f,
    emissive: 0xd4a243,
    emissiveIntensity: 0.7,
    metalness: 0.8,
    roughness: 0.2,
  });

  const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.15, 16), bodyMat);
  roll.rotation.z = Math.PI / 2;
  roll.rotation.y = 0.35;
  roll.position.y = 1.25;
  roll.castShadow = true;
  g.add(roll);

  const capL = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.16, 16), capMat);
  capL.position.x = -0.6;
  roll.add(capL);
  const capR = capL.clone();
  capR.position.x = 0.6;
  roll.add(capR);

  const ribbon = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.045, 8, 16), goldMat);
  ribbon.rotation.y = Math.PI / 2;
  roll.add(ribbon);

  const halo = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.22, 24),
    new THREE.MeshBasicMaterial({ color: 0xf0c96f, side: THREE.DoubleSide, transparent: true, opacity: 0.75, depthWrite: false }),
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.06;
  g.add(halo);

  // Tall beacon beam so scroll is unmissable in 3D space
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.85, 14, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xf0c96f,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  beam.position.y = 7;
  g.add(beam);

  return g;
}

export function createShurikenMesh(colorHex: number): THREE.Mesh {
  const geo = new THREE.OctahedronGeometry(0.26, 0);
  geo.scale(1.1, 0.18, 1.1);
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.5,
    metalness: 0.85,
    roughness: 0.2,
  });
  return new THREE.Mesh(geo, mat);
}

/**
 * Fierce Quadruped Beast Companion (Harimau, Serigala, Banteng, Komodo)
 * accompanying bosses in Missions 2, 3, 4, and 5 across all 10 heroes.
 */
export function createBeastModel(speciesInput?: BeastSpeciesDef): ArticulatedFighter {
  const species = speciesInput ?? BEAST_SPECIES.harimau;
  const kind = species.kind;
  const s = species.scale;
  const root = new THREE.Group();
  const hitMeshes: THREE.Mesh[] = [];
  const shadowPlane = addShadowDisc(root, 1.15 * s);

  // Material kulit/bulu/sisik alami matte (bukan plastik) + mata emissive mistis
  const primaryMat = new THREE.MeshStandardMaterial({
    color: species.primaryColor,
    roughness: kind === 'komodo' ? 0.84 : 0.78,
    metalness: kind === 'banteng' ? 0.08 : 0.05,
    flatShading: true,
  });
  const secondaryMat = new THREE.MeshStandardMaterial({
    color: species.secondaryColor,
    roughness: 0.82,
    metalness: 0.08,
    flatShading: true,
  });
  const hornMat = new THREE.MeshStandardMaterial({
    color: 0xede1c4,
    roughness: 0.42,
    metalness: 0.14,
    flatShading: true,
  });
  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0xb45309,
    metalness: 0.76,
    roughness: 0.32,
    flatShading: true,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: species.accentColor,
    emissive: species.accentColor,
    emissiveIntensity: 1.0,
    roughness: 0.25,
    flatShading: true,
  });

  const body = new THREE.Group();
  body.position.y = (kind === 'komodo' ? 0.52 : 0.76) * s;
  body.scale.setScalar(s);
  root.add(body);

  // Tubuh berfaset (bahu lebar → pinggang ramping → pinggul berotot)
  const torsoLen = kind === 'komodo' ? 1.72 : 1.4;
  const torsoH = kind === 'komodo' ? 0.42 : kind === 'banteng' ? 0.68 : 0.54;
  const torsoW = kind === 'banteng' ? 0.76 : kind === 'komodo' ? 0.62 : 0.54;

  const chestGeo = new THREE.CylinderGeometry(torsoW * 0.52, torsoW * 0.6, torsoLen * 0.56, 7);
  chestGeo.rotateX(Math.PI / 2);
  const torso = new THREE.Mesh(chestGeo, primaryMat);
  torso.position.set(0, 0.12, torsoLen * 0.18);
  torso.scale.set(1.06, torsoH / Math.max(0.2, torsoW), 1);
  body.add(torso);
  hitMeshes.push(torso);

  const hipGeo = new THREE.CylinderGeometry(torsoW * 0.54, torsoW * 0.44, torsoLen * 0.54, 7);
  hipGeo.rotateX(Math.PI / 2);
  const haunch = new THREE.Mesh(hipGeo, primaryMat);
  haunch.position.set(0, 0.06, -torsoLen * 0.24);
  haunch.scale.set(0.96, (torsoH * 0.92) / Math.max(0.2, torsoW), 1);
  body.add(haunch);
  hitMeshes.push(haunch);

  if (kind === 'harimau') {
    for (let i = -1; i <= 1; i++) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(torsoW + 0.08, torsoH * 0.7, 0.13), secondaryMat);
      stripe.position.set(0, 0.14, i * 0.36);
      stripe.rotation.x = i * 0.12;
      body.add(stripe);
    }
    const ruff = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.36, 6), secondaryMat);
    ruff.rotation.x = Math.PI / 2;
    ruff.position.set(0, 0.16, torsoLen * 0.46);
    body.add(ruff);
  } else if (kind === 'banteng') {
    const hump = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), secondaryMat);
    hump.position.set(0, 0.42, 0.34);
    hump.scale.set(1.05, 0.9, 1.15);
    const dewlap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.46, 5), secondaryMat);
    dewlap.rotation.x = Math.PI * 0.88;
    dewlap.position.set(0, -0.1, 0.56);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.04, 5, 8), bronzeMat);
    collar.position.set(0, 0.2, 0.58);
    body.add(hump, dewlap, collar);
    hitMeshes.push(hump);
  } else if (kind === 'serigala') {
    const ruff = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.56, 7), secondaryMat);
    ruff.rotation.x = Math.PI / 2;
    ruff.position.set(0, 0.2, 0.5);
    for (let i = -1; i <= 1; i++) {
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.28, 4), secondaryMat);
      tuft.position.set(0, 0.38, i * 0.24);
      tuft.rotation.x = -0.7;
      body.add(tuft);
    }
    body.add(ruff);
  } else {
    // komodo: sisik punggung berfaset & duri energi mistis
    for (let i = -2; i <= 2; i++) {
      const scalePlate = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16, 0), secondaryMat);
      scalePlate.position.set(0, 0.26, i * 0.29);
      scalePlate.scale.set(1.4, 0.55, 0.9);
      const ridge = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.26, 4), glowMat);
      ridge.position.set(0, 0.38, i * 0.29);
      ridge.rotation.x = -0.25;
      body.add(scalePlate, ridge);
    }
  }

  // Head berfaset tajam + moncong atas/bawah + taring/tanduk + mata bercahaya
  const head = new THREE.Group();
  head.position.set(0, kind === 'komodo' ? 0.18 : 0.36, torsoLen * 0.5 + 0.12);

  const cranium = new THREE.Mesh(
    new THREE.DodecahedronGeometry(kind === 'banteng' ? 0.31 : 0.26, 0),
    primaryMat,
  );
  cranium.scale.set(kind === 'banteng' ? 1.15 : 1.0, 0.85, 1.12);
  head.add(cranium);
  hitMeshes.push(cranium);

  const snoutLen = kind === 'komodo' ? 0.52 : 0.34;
  const snout = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.18, snoutLen, 5),
    secondaryMat,
  );
  snout.rotation.x = Math.PI / 2;
  snout.position.set(0, -0.02, 0.22 + snoutLen * 0.38);
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.085, snoutLen * 0.88), secondaryMat);
  jaw.position.set(0, -0.15, 0.2 + snoutLen * 0.32);
  jaw.rotation.x = 0.16;
  head.add(snout, jaw);

  for (const dir of [-1, 1]) {
    // Alis tajam & mata mistis menyala
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.055, 0.1), secondaryMat);
    brow.position.set(dir * 0.14, 0.14, 0.22);
    brow.rotation.z = -dir * 0.28;
    const eye = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), glowMat);
    eye.position.set(dir * 0.14, 0.075, 0.25);
    eye.scale.set(1.2, 0.72, 0.65);
    head.add(brow, eye);

    if (kind === 'banteng') {
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.018, 5, 8), bronzeMat);
      collar.position.set(dir * 0.24, 0.18, 0.04);
      collar.rotation.y = Math.PI / 2;
      const hornBase = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.34, 5), hornMat);
      hornBase.position.set(dir * 0.32, 0.24, 0.06);
      hornBase.rotation.z = -dir * 1.1;
      hornBase.rotation.x = 0.25;
      const hornTip = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.28, 4), hornMat);
      hornTip.position.set(dir * 0.44, 0.38, 0.16);
      hornTip.rotation.z = -dir * 0.25;
      hornTip.rotation.x = 0.52;
      head.add(collar, hornBase, hornTip);
    } else if (kind === 'harimau' || kind === 'serigala') {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.24, 4), secondaryMat);
      ear.position.set(dir * 0.17, 0.26, -0.05);
      ear.rotation.z = -dir * 0.24;
      ear.rotation.x = -0.22;
      const fang = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.15, 4), hornMat);
      fang.position.set(dir * 0.09, -0.16, 0.38);
      fang.rotation.x = Math.PI + 0.14;
      const lowerFang = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.09, 4), hornMat);
      lowerFang.position.set(dir * 0.07, -0.12, 0.42);
      head.add(ear, fang, lowerFang);
    } else {
      const crest = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.18, 4), glowMat);
      crest.position.set(dir * 0.12, 0.2, -0.08);
      crest.rotation.x = -0.5;
      const fang = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.11, 4), hornMat);
      fang.position.set(dir * 0.08, -0.13, 0.48);
      fang.rotation.x = Math.PI;
      head.add(crest, fang);
    }
  }
  body.add(head);

  // 4 Kaki berotot berfaset dengan cakar gading tajam (atau kuku belah pada banteng)
  const makeBeastLeg = (xOff: number, zOff: number) => {
    const limb = new THREE.Group();
    limb.position.set(xOff, -0.08, zOff);
    const legH = kind === 'komodo' ? 0.42 : 0.64;
    const shoulder = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), primaryMat);
    shoulder.position.y = -0.04;
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.085, legH * 0.92, 6), primaryMat);
    upper.position.y = -legH * 0.48;
    const paw = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.11, 0.26), secondaryMat);
    paw.position.set(0, -legH + 0.04, 0.05);
    limb.add(shoulder, upper, paw);

    if (kind === 'banteng') {
      for (const cx of [-0.055, 0.055]) {
        const hoof = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.11, 4), hornMat);
        hoof.rotation.x = Math.PI / 2;
        hoof.position.set(cx, -legH + 0.03, 0.2);
        limb.add(hoof);
      }
    } else {
      for (const cx of [-0.068, 0, 0.068]) {
        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.12, 4), hornMat);
        claw.rotation.x = Math.PI * 0.56;
        claw.position.set(cx, -legH + 0.025, 0.2);
        limb.add(claw);
      }
    }
    hitMeshes.push(upper);
    return limb;
  };

  const legX = torsoW * 0.44;
  const frontZ = torsoLen * 0.34;
  const backZ = -torsoLen * 0.34;
  const armL = makeBeastLeg(-legX, frontZ);
  const armR = makeBeastLeg(legX, frontZ);
  const legL = makeBeastLeg(-legX, backZ);
  const legR = makeBeastLeg(legX, backZ);
  body.add(armL, armR, legL, legR);

  // Ekor bertingkat melengkung (3 segmen meruncing + ujung mistis bercahaya)
  const sash = new THREE.Group();
  sash.position.set(0, 0.12, -torsoLen * 0.48);
  const segLen = kind === 'komodo' ? 0.44 : 0.32;
  const seg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.115, segLen, 6), primaryMat);
  seg1.rotation.x = Math.PI / 2 + 0.2;
  seg1.position.set(0, -0.02, -segLen * 0.45);
  const seg2 = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.084, segLen, 6), secondaryMat);
  seg2.rotation.x = Math.PI / 2 + 0.36;
  seg2.position.set(0, -0.1, -segLen * 1.25);
  const seg3 = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.058, segLen * 0.9, 5), secondaryMat);
  seg3.rotation.x = Math.PI / 2 + 0.18;
  seg3.position.set(0, -0.2, -segLen * 1.98);
  const tailTip = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.26, 4), glowMat);
  tailTip.rotation.x = -Math.PI / 2;
  tailTip.position.set(0, -0.24, -segLen * 2.52);
  sash.add(seg1, seg2, seg3, tailTip);
  body.add(sash);

  const weaponPivot = new THREE.Group();
  body.add(weaponPivot);

  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(0.82 * s, 1.08 * s, 20),
    new THREE.MeshBasicMaterial({
      color: species.accentColor,
      transparent: true,
      opacity: 0.26,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.05;
  root.add(auraRing);

  const shieldDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.1, 6, 6),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  root.add(shieldDome);

  return {
    root,
    body,
    head,
    armL,
    armR,
    legL,
    legR,
    weaponPivot,
    sash,
    auraRing,
    shieldDome,
    hitMeshes,
    shadowPlane,
  };
}
