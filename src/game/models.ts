import * as THREE from 'three';
import type { BossDefinition, CharacterDefinition, WeaponStyle } from '../types/game';
import { BEAST_SPECIES, clampWeaponTier, type BeastSpeciesDef } from '../data/weapons';
import { createBatikTexture, createContactShadowTexture } from './textures';

export interface ArticulatedFighter {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  weaponPivot: THREE.Group;
  sash: THREE.Group;
  auraRing: THREE.Mesh;
  shieldDome: THREE.Mesh;
  hitMeshes: THREE.Mesh[];
  shadowPlane: THREE.Mesh;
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
    color: tier >= 3 ? 0xf1f5f9 : tier >= 1 ? 0xe2e8f0 : 0xd0d6de,
    metalness: 0.88,
    roughness: tier >= 2 ? 0.16 : 0.25,
  });
  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x262a33,
    metalness: 0.82,
    roughness: 0.3,
  });
  const gold = new THREE.MeshStandardMaterial({
    color: tier >= 4 ? 0xf5d061 : 0xd4a243,
    emissive: tier >= 3 ? 0x6b470c : 0x000000,
    emissiveIntensity: tier >= 4 ? 0.45 : tier >= 3 ? 0.22 : 0,
    metalness: 0.9,
    roughness: tier >= 3 ? 0.18 : 0.28,
  });
  const wood = new THREE.MeshStandardMaterial({
    color: tier >= 2 ? 0x3b2314 : 0x4d3420,
    roughness: 0.78,
    metalness: 0.06,
  });
  const glow = new THREE.MeshStandardMaterial({
    color: accent,
    emissive: accent,
    emissiveIntensity: 0.65 + tier * 0.24,
    roughness: 0.24,
    metalness: 0.28,
  });
  const crystal = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: accent,
    emissiveIntensity: 1.15 + tier * 0.15,
    roughness: 0.12,
    metalness: 0.1,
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

  if (style === 'keris_katana' || style === 'pedang_angin') {
    const lenScale = 1 + tier * 0.085;
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.046, 0.34, 8), wood);
    hilt.rotation.x = Math.PI / 2;
    g.add(hilt);

    // Tier 1+: ornate gold pommel & winged guard
    if (tier >= 1) {
      const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 6), gold);
      pommel.position.z = -0.18;
      g.add(pommel);
    }

    const guardW = 0.24 + tier * 0.055;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(guardW, 0.055, 0.09), gold);
    guard.position.z = 0.16;
    g.add(guard);

    if (tier >= 1) {
      // Sweeping Nusantara wing-tips on crossguard
      for (const dir of [-1, 1]) {
        const wing = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.16 + tier * 0.025, 4), gold);
        wing.position.set(dir * (guardW * 0.55), 0.02, 0.22);
        wing.rotation.z = -dir * 0.95;
        wing.rotation.x = 0.45;
        g.add(wing);
      }
    }

    if (style === 'keris_katana' && tier >= 2) {
      // Wavy keris luk segments near base + glowing spine
      for (let i = 0; i < 4; i++) {
        const seg = new THREE.Mesh(
          new THREE.BoxGeometry(0.052, 0.125 - i * 0.012, 0.24),
          i % 2 === 0 ? metal : glow,
        );
        seg.position.set((i % 2 === 0 ? 1 : -1) * 0.018, 0.02, 0.36 + i * 0.21);
        seg.rotation.y = (i % 2 === 0 ? 1 : -1) * 0.14;
        seg.castShadow = true;
        g.add(seg);
      }
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.46 * lenScale, 4), metal);
      tip.rotation.x = Math.PI / 2;
      tip.position.set(0, 0.02, 1.15 * lenScale);
      tip.castShadow = true;
      g.add(tip);
    } else {
      const bladeLen = 1.15 * lenScale;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.115 + tier * 0.008, bladeLen), metal);
      blade.position.set(0, 0.02, 0.18 + bladeLen * 0.5);
      blade.castShadow = true;
      g.add(blade);
    }

    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.036, 1.06 * lenScale), glow);
    edge.position.set(0, 0.075, 0.72 * lenScale);
    g.add(edge);

    if (style === 'pedang_angin' && tier >= 2) {
      // Secondary wind fin blade beside main blade
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.09, 0.76 * lenScale), glow);
      fin.position.set(0, -0.055, 0.68 * lenScale);
      g.add(fin);
    }

    if (tier >= 3) {
      addPommelCrystal(0.24, 1.15);
      for (let i = 0; i < 3; i++) {
        const inlay = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.03, 0.09), gold);
        inlay.position.set(0, 0.02, 0.45 + i * 0.28);
        g.add(inlay);
      }
    }
    if (tier >= 4) {
      addOrbitHalo(0.28, 0.24);
    }
  } else if (style === 'clurit_bayangan') {
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.34, 8), wood);
    hilt.rotation.x = Math.PI / 2;
    g.add(hilt);

    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.22 + tier * 0.04, 0.05, 0.08), gold);
    guard.position.z = 0.16;
    g.add(guard);

    const radius = 0.32 + tier * 0.035;
    const blade = new THREE.Mesh(
      new THREE.TorusGeometry(radius, 0.044 + tier * 0.005, 6, 14, Math.PI * (0.88 + tier * 0.04)),
      tier >= 2 ? glow : darkMetal,
    );
    blade.position.set(0, 0.18 + tier * 0.02, 0.46 + tier * 0.03);
    blade.rotation.y = Math.PI / 2;
    blade.castShadow = true;
    g.add(blade);

    if (tier >= 1) {
      const goldSpine = new THREE.Mesh(
        new THREE.TorusGeometry(radius + 0.05, 0.018, 6, 14, Math.PI * 0.8),
        gold,
      );
      goldSpine.position.copy(blade.position);
      goldSpine.rotation.y = Math.PI / 2;
      g.add(goldSpine);
    }
    if (tier >= 2) {
      const innerBlade = new THREE.Mesh(
        new THREE.TorusGeometry(radius * 0.72, 0.028, 6, 12, Math.PI * 0.78),
        metal,
      );
      innerBlade.position.set(0, 0.16, 0.44);
      innerBlade.rotation.y = Math.PI / 2;
      g.add(innerBlade);
    }
    if (tier >= 3) {
      addPommelCrystal(0.24, 1.2);
    }
    if (tier >= 4) {
      addOrbitHalo(0.46, 0.25);
    }
  } else if (style === 'tombak_cadas' || style === 'tombak_kayu') {
    const shaftLen = 2.0 + tier * 0.08;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.05, shaftLen, 8), wood);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = 0.55;
    shaft.castShadow = true;
    g.add(shaft);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.075 + tier * 0.01, 0.075, 0.16 + tier * 0.03, 8), gold);
    collar.rotation.x = Math.PI / 2;
    collar.position.z = 1.46 + tier * 0.04;
    g.add(collar);

    const tipZ = 1.78 + tier * 0.06;
    const head = new THREE.Mesh(
      new THREE.ConeGeometry(0.14 + tier * 0.018, 0.56 + tier * 0.08, 6),
      style === 'tombak_kayu' && tier < 2 ? glow : metal,
    );
    head.rotation.x = Math.PI / 2;
    head.position.z = tipZ;
    head.castShadow = true;
    g.add(head);

    if (tier >= 1) {
      const crossbar = new THREE.Mesh(new THREE.BoxGeometry(0.28 + tier * 0.06, 0.05, 0.06), gold);
      crossbar.position.z = 1.52 + tier * 0.04;
      g.add(crossbar);
    }
    if (tier >= 2) {
      // Trisula side prongs!
      for (const dir of [-1, 1]) {
        const prong = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.42 + tier * 0.04, 5), glow);
        prong.rotation.x = Math.PI / 2;
        prong.position.set(dir * (0.16 + tier * 0.02), 0, tipZ - 0.08);
        g.add(prong);
      }
    }
    if (tier >= 3) {
      addPommelCrystal(1.52 + tier * 0.04, 1.25);
      const butt = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.24, 5), gold);
      butt.rotation.x = -Math.PI / 2;
      butt.position.z = -0.45;
      g.add(butt);
    }
    if (tier >= 4) {
      addOrbitHalo(1.52 + tier * 0.04, 0.26);
    }
  } else if (style === 'gada_besi' || style === 'palu_raksasa') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.062, 1.18 + tier * 0.07, 8), wood);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = 0.46;
    g.add(shaft);

    const headZ = 1.06 + tier * 0.05;
    if (style === 'palu_raksasa') {
      const hw = 0.46 + tier * 0.055;
      const head = new THREE.Mesh(new THREE.BoxGeometry(hw, 0.42 + tier * 0.03, 0.64 + tier * 0.05), metal);
      head.position.z = headZ;
      head.castShadow = true;
      g.add(head);

      if (tier >= 1) {
        const goldCap = new THREE.Mesh(new THREE.BoxGeometry(hw + 0.04, 0.46, 0.14), gold);
        goldCap.position.z = headZ;
        g.add(goldCap);
      }
      if (tier >= 2) {
        for (const dir of [-1, 1]) {
          const cap = new THREE.Mesh(new THREE.BoxGeometry(hw * 0.9, 0.36, 0.08), glow);
          cap.position.set(0, 0, headZ + dir * (0.34 + tier * 0.025));
          g.add(cap);
        }
      }
      if (tier >= 3) {
        for (const dir of [-1, 1]) {
          const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), crystal);
          gem.position.set(dir * (hw * 0.52), 0, headZ);
          g.add(gem);
        }
      }
    } else {
      // gada_besi
      const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28 + tier * 0.028, 0), metal);
      head.position.z = headZ;
      head.castShadow = true;
      g.add(head);

      const band = new THREE.Mesh(new THREE.TorusGeometry(0.24 + tier * 0.02, 0.038, 6, 12), gold);
      band.position.z = headZ;
      g.add(band);

      if (tier >= 1) {
        const spikeCount = tier >= 2 ? 6 : 4;
        for (let i = 0; i < spikeCount; i++) {
          const a = (i / spikeCount) * Math.PI * 2;
          const sp = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.22 + tier * 0.02, 4), i % 2 === 0 ? gold : glow);
          sp.position.set(Math.cos(a) * (0.28 + tier * 0.02), Math.sin(a) * (0.28 + tier * 0.02), headZ);
          sp.rotation.z = a - Math.PI / 2;
          g.add(sp);
        }
      }
      if (tier >= 3) {
        const crown = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.28, 5), crystal);
        crown.rotation.x = Math.PI / 2;
        crown.position.z = headZ + 0.34;
        g.add(crown);
      }
    }

    if (tier >= 4) {
      addOrbitHalo(headZ, 0.36);
    }
  } else if (style === 'cambuk_air') {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.36, 8), gold);
    handle.rotation.x = Math.PI / 2;
    g.add(handle);

    const reach = 1 + tier * 0.08;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0.16),
      new THREE.Vector3(0.18, 0.08, 0.62 * reach),
      new THREE.Vector3(-0.14, 0.04, 1.12 * reach),
      new THREE.Vector3(0.08, 0.12, 1.56 * reach),
    ]);
    const whip = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.045 + tier * 0.006, 6, false), glow);
    g.add(whip);

    if (tier >= 1) {
      const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), crystal);
      pearl.position.set(0.08, 0.12, 1.56 * reach);
      g.add(pearl);
    }
    if (tier >= 2) {
      const curve2 = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0.18),
        new THREE.Vector3(-0.15, 0.06, 0.65 * reach),
        new THREE.Vector3(0.16, 0.1, 1.18 * reach),
        new THREE.Vector3(0.08, 0.12, 1.56 * reach),
      ]);
      const whip2 = new THREE.Mesh(new THREE.TubeGeometry(curve2, 14, 0.025, 5, false), gold);
      g.add(whip2);
    }
    if (tier >= 3) {
      addPommelCrystal(0.2, 1.15);
    }
    if (tier >= 4) {
      addOrbitHalo(0.32, 0.24);
    }
  } else if (style === 'kipas_daun') {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 0.34, 8), wood);
    handle.rotation.x = Math.PI / 2;
    g.add(handle);

    const radius = 0.48 + tier * 0.055;
    const fanMat = glow.clone();
    fanMat.side = THREE.DoubleSide;
    const fan = new THREE.Mesh(new THREE.CircleGeometry(radius, 10, -Math.PI * 0.44, Math.PI * 0.88), fanMat);
    fan.position.z = 0.22;
    fan.rotation.x = -Math.PI / 2;
    fan.rotation.z = -Math.PI / 2;
    g.add(fan);

    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 0.56 + tier * 0.05), gold);
    rib.position.z = 0.42;
    g.add(rib);

    if (tier >= 1) {
      for (const dir of [-1, 1]) {
        const sideRib = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.5 + tier * 0.04), gold);
        sideRib.position.set(dir * 0.18, 0, 0.38);
        sideRib.rotation.y = dir * 0.55;
        g.add(sideRib);
      }
    }
    if (tier >= 2) {
      const trimArc = new THREE.Mesh(
        new THREE.TorusGeometry(radius, 0.024, 6, 12, Math.PI * 0.85),
        gold,
      );
      trimArc.position.z = 0.22;
      trimArc.rotation.x = -Math.PI / 2;
      trimArc.rotation.z = -Math.PI * 0.92;
      g.add(trimArc);
    }
    if (tier >= 3) {
      addPommelCrystal(0.24, 1.2);
    }
    if (tier >= 4) {
      addOrbitHalo(0.32, 0.26);
    }
  } else {
    // belati_petir
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.044, 0.28, 8), wood);
    hilt.rotation.x = Math.PI / 2;
    g.add(hilt);

    const bladeLen = 0.85 + tier * 0.1;
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.08 + tier * 0.012, bladeLen, 4), glow);
    blade.rotation.x = Math.PI / 2;
    blade.position.z = 0.55 + tier * 0.05;
    g.add(blade);

    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.22 + tier * 0.05, 0.06, 0.065), gold);
    guard.position.z = 0.16;
    g.add(guard);

    if (tier >= 1) {
      for (const dir of [-1, 1]) {
        const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.04, 0.24), gold);
        bolt.position.set(dir * 0.14, 0, 0.26);
        bolt.rotation.y = dir * 0.45;
        g.add(bolt);
      }
    }
    if (tier >= 2) {
      for (const dir of [-1, 1]) {
        const sideDagger = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.52, 4), metal);
        sideDagger.rotation.x = Math.PI / 2;
        sideDagger.position.set(dir * 0.14, 0, 0.44);
        g.add(sideDagger);
      }
    }
    if (tier >= 3) {
      addPommelCrystal(0.22, 1.15);
    }
    if (tier >= 4) {
      addOrbitHalo(0.28, 0.22);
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
  const pivot = fighter.weaponPivot;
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
}

export function createHeroModel(char: CharacterDefinition, weaponTier = 0): ArticulatedFighter {
  const root = new THREE.Group();
  const hitMeshes: THREE.Mesh[] = [];

  const shadowPlane = addShadowDisc(root, 0.95);

  const primaryMat = new THREE.MeshStandardMaterial({
    color: char.colorPrimary,
    roughness: 0.65,
    metalness: 0.12,
  });
  const batikTex = createBatikTexture(char.colorHex, '#D4A243');
  const clothMat = new THREE.MeshStandardMaterial({
    map: batikTex,
    roughness: 0.72,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: char.colorSecondary,
    roughness: 0.75,
    metalness: 0.1,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd4a243,
    metalness: 0.85,
    roughness: 0.28,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: char.skinColor,
    roughness: 0.62,
    metalness: 0.02,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: char.colorAccent,
    emissive: char.colorAccent,
    emissiveIntensity: 0.55,
    roughness: 0.35,
  });

  const body = new THREE.Group();
  body.position.y = 0.95;
  root.add(body);

  // Legs (pivoted at hip)
  const makeLeg = (xOff: number) => {
    const leg = new THREE.Group();
    leg.position.set(xOff, -0.02, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.5, 0.28), darkMat);
    thigh.position.y = -0.25;
    thigh.castShadow = true;
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.44, 8), primaryMat);
    shin.position.y = -0.68;
    shin.castShadow = true;
    const wrap = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.1, 0.34), goldMat);
    wrap.position.set(0, -0.88, 0.05);
    leg.add(thigh, shin, wrap);
    hitMeshes.push(thigh, shin);
    return leg;
  };
  const legL = makeLeg(-0.18);
  const legR = makeLeg(0.18);
  body.add(legL, legR);

  // Torso (layered tunic + armor chestplate + batik jarik skirt)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.72, 0.42), primaryMat);
  torso.position.y = 0.36;
  torso.castShadow = true;
  body.add(torso);
  hitMeshes.push(torso);

  const chestTrim = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.36, 0.46), darkMat);
  chestTrim.position.y = 0.48;
  body.add(chestTrim);

  const waistBelt = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.16, 0.48), goldMat);
  waistBelt.position.y = 0.06;
  body.add(waistBelt);

  const jarik = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.46, 0.36, 10), clothMat);
  jarik.position.y = -0.14;
  body.add(jarik);

  // Shoulder pauldrons
  const pauldronL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.34), goldMat);
  pauldronL.position.set(-0.42, 0.65, 0);
  pauldronL.rotation.z = 0.28;
  const pauldronR = pauldronL.clone();
  pauldronR.position.x = 0.42;
  pauldronR.rotation.z = -0.28;
  body.add(pauldronL, pauldronR);

  // Flowing ninja scarf / sash tails
  const sash = new THREE.Group();
  sash.position.set(0, 0.64, -0.22);
  const tail1 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.92), clothMat);
  tail1.position.set(0.08, -0.05, -0.45);
  tail1.rotation.x = 0.32;
  const tail2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.07, 0.72), accentMat);
  tail2.position.set(-0.1, -0.12, -0.35);
  tail2.rotation.x = 0.45;
  sash.add(tail1, tail2);
  body.add(sash);

  // Head
  const head = new THREE.Group();
  head.position.set(0, 0.78, 0);
  const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.44), skinMat);
  cranium.position.y = 0.24;
  cranium.castShadow = true;
  head.add(cranium);
  hitMeshes.push(cranium);

  // Eyes + headband
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.12, 0.47), primaryMat);
  band.position.y = 0.36;
  head.add(band);
  const emblem = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.05), goldMat);
  emblem.position.set(0, 0.36, 0.24);
  head.add(emblem);

  const eyeMat = new THREE.MeshBasicMaterial({ color: char.colorAccent });
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 0.04), eyeMat);
  eyeL.position.set(-0.1, 0.24, 0.225);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.1;
  head.add(eyeL, eyeR);

  // Signature headgear
  if (char.headgear === 'caping') {
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.58, 0.28, 12), new THREE.MeshStandardMaterial({ color: 0xb8965c, roughness: 0.88 }));
    hat.position.y = 0.56;
    hat.castShadow = true;
    head.add(hat);
  } else if (char.headgear === 'mahkota') {
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.26, 8), goldMat);
    crown.position.y = 0.52;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.28, 4), goldMat);
    spike.position.set(0, 0.68, 0.05);
    head.add(crown, spike);
  } else if (char.headgear === 'blangkon') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.27, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), clothMat);
    cap.position.y = 0.34;
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), goldMat);
    knot.position.set(0, 0.34, -0.27);
    head.add(cap, knot);
  } else if (char.headgear === 'udeng') {
    const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.075, 6, 12), clothMat);
    wrap.rotation.x = Math.PI / 2;
    wrap.position.y = 0.42;
    const crest = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 4), accentMat);
    crest.position.set(0, 0.54, 0.14);
    head.add(wrap, crest);
  } else if (char.headgear === 'tudung') {
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.52, 0.52), darkMat);
    hood.position.set(0, 0.28, -0.04);
    head.add(hood);
  } else {
    // ikat_kepala with spiky hair
    const hair = new THREE.Mesh(new THREE.DodecahedronGeometry(0.26, 0), darkMat);
    hair.position.set(0, 0.48, -0.04);
    hair.scale.set(1.05, 0.72, 1.1);
    head.add(hair);
  }
  body.add(head);

  // Arms
  const makeArm = (xOff: number) => {
    const arm = new THREE.Group();
    arm.position.set(xOff, 0.62, 0);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.58, 8), primaryMat);
    upper.position.y = -0.28;
    upper.castShadow = true;
    const bracer = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.1, 0.22, 8), goldMat);
    bracer.position.y = -0.46;
    arm.add(upper, bracer);
    hitMeshes.push(upper);
    return arm;
  };
  const armL = makeArm(-0.44);
  const armR = makeArm(0.44);
  body.add(armL, armR);

  // Weapon pivot on right hand
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0, -0.52, 0.1);
  weaponPivot.add(buildWeapon(char.weaponStyle, char.colorAccent, weaponTier));
  armR.add(weaponPivot);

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

  // Iron/Elemental Shield Dome
  const shieldDome = new THREE.Mesh(
    new THREE.SphereGeometry(1.32, 16, 12),
    new THREE.MeshBasicMaterial({
      color: char.colorAccent,
      transparent: true,
      opacity: 0,
      wireframe: true,
      depthWrite: false,
    }),
  );
  shieldDome.position.y = 1.15;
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

export function createGuardModel(variant: 'melee' | 'ranged' | 'elite'): ArticulatedFighter {
  const root = new THREE.Group();
  const hitMeshes: THREE.Mesh[] = [];
  const scale = variant === 'elite' ? 1.16 : 1.0;
  const shadowPlane = addShadowDisc(root, 0.85 * scale);

  const tunicColor = variant === 'elite' ? 0x6b141a : variant === 'ranged' ? 0x2d4034 : 0x363b42;
  const trimColor = variant === 'elite' ? 0xd4a243 : 0xb59f6e;

  const tunicMat = new THREE.MeshStandardMaterial({ color: tunicColor, roughness: 0.72 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e1d1c, roughness: 0.82 });
  const trimMat = new THREE.MeshStandardMaterial({ color: trimColor, metalness: 0.72, roughness: 0.35 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc99c7c, roughness: 0.65 });

  const body = new THREE.Group();
  body.position.y = 0.9;
  body.scale.setScalar(scale);
  root.add(body);

  const makeLeg = (xOff: number) => {
    const leg = new THREE.Group();
    leg.position.set(xOff, 0, 0);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.86, 0.26), darkMat);
    mesh.position.y = -0.45;
    mesh.castShadow = true;
    leg.add(mesh);
    hitMeshes.push(mesh);
    return leg;
  };
  const legL = makeLeg(-0.17);
  const legR = makeLeg(0.17);
  body.add(legL, legR);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.72, 0.4), tunicMat);
  torso.position.y = 0.36;
  torso.castShadow = true;
  body.add(torso);
  hitMeshes.push(torso);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.14, 0.43), trimMat);
  belt.position.y = 0.1;
  body.add(belt);

  const sash = new THREE.Group();
  body.add(sash);

  const head = new THREE.Group();
  head.position.set(0, 0.78, 0);
  const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.4), skinMat);
  cranium.position.y = 0.22;
  head.add(cranium);
  hitMeshes.push(cranium);

  // Colonial pith helmet / shako
  const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.31, 0.22, 10), variant === 'elite' ? trimMat : new THREE.MeshStandardMaterial({ color: 0xc2b08d, roughness: 0.82 }));
  helm.position.y = 0.46;
  helm.castShadow = true;
  head.add(helm);
  const eyeGlow = new THREE.Mesh(
    new THREE.BoxGeometry(0.26, 0.06, 0.04),
    new THREE.MeshBasicMaterial({ color: variant === 'elite' ? 0xff4d4d : 0xffe29a }),
  );
  eyeGlow.position.set(0, 0.22, 0.21);
  head.add(eyeGlow);
  body.add(head);

  const makeArm = (xOff: number) => {
    const arm = new THREE.Group();
    arm.position.set(xOff, 0.6, 0);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.09, 0.56, 8), tunicMat);
    m.position.y = -0.26;
    arm.add(m);
    hitMeshes.push(m);
    return arm;
  };
  const armL = makeArm(-0.4);
  const armR = makeArm(0.4);
  body.add(armL, armR);

  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0, -0.46, 0.14);
  const metal = new THREE.MeshStandardMaterial({ color: 0xbcc2c9, metalness: 0.82, roughness: 0.25 });
  if (variant === 'ranged') {
    // Melee spear / tombak guard (no gunfire on regular guards)
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.042, 1.55, 6), new THREE.MeshStandardMaterial({ color: 0x543822 }));
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = 0.48;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.38, 5), metal);
    tip.rotation.x = Math.PI / 2;
    tip.position.z = 1.32;
    weaponPivot.add(shaft, tip);
  } else if (variant === 'elite') {
    // Heavy steel war club / gada
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 1.1, 6), new THREE.MeshStandardMaterial({ color: 0x422a1b }));
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = 0.42;
    const mace = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), trimMat);
    mace.position.z = 0.96;
    weaponPivot.add(shaft, mace);
  } else {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.11, 1.08), metal);
    blade.position.z = 0.52;
    weaponPivot.add(blade);
  }
  armR.add(weaponPivot);

  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(0.65, 0.82, 16),
    new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }),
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

export function createBossModel(boss: BossDefinition): ArticulatedFighter {
  const root = new THREE.Group();
  const hitMeshes: THREE.Mesh[] = [];
  const s = boss.scale;
  const el = boss.element ?? 'api';
  const shadowPlane = addShadowDisc(root, (el === 'tanah' ? 1.55 : 1.35) * s);

  const primaryMat = new THREE.MeshStandardMaterial({
    color: boss.colorPrimary,
    roughness: el === 'tanah' ? 0.88 : el === 'air' ? 0.34 : 0.48,
    metalness: el === 'tanah' ? 0.08 : el === 'angin' ? 0.52 : 0.35,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: boss.colorAccent,
    metalness: el === 'tanah' || el === 'duri' ? 0.28 : 0.82,
    roughness: el === 'tanah' ? 0.78 : 0.26,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: boss.colorGlow,
    emissive: boss.colorGlow,
    emissiveIntensity: 0.9,
    roughness: 0.24,
  });
  const capeColor =
    el === 'air'
      ? 0x0e7490
      : el === 'duri'
        ? 0x1e4226
        : el === 'tanah'
          ? 0x6b533b
          : el === 'angin'
            ? 0xdbeafe
            : 0x7f1d1d;
  const capeMat = new THREE.MeshStandardMaterial({
    color: capeColor,
    roughness: el === 'air' ? 0.3 : 0.72,
    transparent: el === 'air' || el === 'angin',
    opacity: el === 'air' ? 0.82 : el === 'angin' ? 0.88 : 1,
    side: THREE.DoubleSide,
  });

  const body = new THREE.Group();
  body.position.y = (el === 'tanah' ? 1.02 : 0.96) * s;
  body.scale.setScalar(s);
  root.add(body);

  // Legs styled per element
  const makeLeg = (xOff: number) => {
    const leg = new THREE.Group();
    leg.position.set(xOff, 0, 0);
    const lGeo =
      el === 'tanah'
        ? new THREE.BoxGeometry(0.42, 0.9, 0.44)
        : new THREE.BoxGeometry(0.3, 0.92, 0.32);
    const l = new THREE.Mesh(lGeo, primaryMat);
    l.position.y = -0.45;
    l.castShadow = true;
    const boot = new THREE.Mesh(
      new THREE.BoxGeometry(el === 'tanah' ? 0.46 : 0.34, 0.22, el === 'tanah' ? 0.5 : 0.42),
      accentMat,
    );
    boot.position.set(0, -0.82, 0.05);
    leg.add(l, boot);
    hitMeshes.push(l);
    return leg;
  };
  const legL = makeLeg(el === 'tanah' ? -0.3 : -0.24);
  const legR = makeLeg(el === 'tanah' ? 0.3 : 0.24);
  body.add(legL, legR);

  // Torso & distinctive outfit per element
  const torsoWidth = el === 'tanah' ? 1.18 : el === 'angin' ? 0.78 : 0.9;
  const torsoDepth = el === 'tanah' ? 0.74 : 0.56;
  const torso = new THREE.Mesh(new THREE.BoxGeometry(torsoWidth, 0.88, torsoDepth), primaryMat);
  torso.position.y = 0.44;
  torso.castShadow = true;
  body.add(torso);
  hitMeshes.push(torso);

  // Layered tunic / skirt / armor trim
  if (el === 'air') {
    const scaleSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.68, 0.54, 10), capeMat);
    scaleSkirt.position.y = -0.05;
    body.add(scaleSkirt);
    const chestWave = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.055, 6, 14), glowMat);
    chestWave.position.set(0, 0.52, 0.3);
    body.add(chestWave);
  } else if (el === 'duri') {
    const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.19, 0), glowMat);
    chestCore.position.set(0, 0.5, 0.31);
    body.add(chestCore);
    // Razor thorn spikes protruding across chest & waist
    for (let i = -1; i <= 1; i += 2) {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.42, 5), glowMat);
      sp.position.set(i * 0.32, 0.56, 0.32);
      sp.rotation.x = Math.PI * 0.38;
      sp.rotation.z = -i * 0.3;
      body.add(sp);
    }
    const vineSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.56, 0.42, 7), accentMat);
    vineSkirt.position.y = -0.04;
    body.add(vineSkirt);
  } else if (el === 'tanah') {
    // Golem glowing rune chestplate + boulder spine crystals
    const runePlate = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.48, 0.8), accentMat);
    runePlate.position.y = 0.52;
    body.add(runePlate);
    const runeCore = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.84), glowMat);
    runeCore.position.set(0, 0.52, 0.02);
    body.add(runeCore);
  } else if (el === 'angin') {
    // Sleek layered sash vest + wind crest
    const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.54, 0.56, 8), accentMat);
    vest.position.y = 0.1;
    body.add(vest);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), glowMat);
    gem.position.set(0, 0.56, 0.3);
    body.add(gem);
  } else {
    // api: volcanic keraton chestplate + lava core
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.18, 0.62), accentMat);
    belt.position.y = 0.06;
    const lavaCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), glowMat);
    lavaCore.position.set(0, 0.52, 0.3);
    body.add(belt, lavaCore);
    const warSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.6, 0.4, 8), primaryMat);
    warSkirt.position.y = -0.06;
    body.add(warSkirt);
  }

  // Distinct Shoulder Armor per element
  if (el === 'air') {
    for (const dir of [-1, 1]) {
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.68, 5), glowMat);
      fin.position.set(dir * 0.62, 0.86, 0);
      fin.rotation.z = -dir * 0.85;
      body.add(fin);
    }
  } else if (el === 'duri') {
    for (const dir of [-1, 1]) {
      const pad = new THREE.Mesh(new THREE.DodecahedronGeometry(0.26, 0), primaryMat);
      pad.position.set(dir * 0.58, 0.78, 0);
      const spike1 = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.48, 5), glowMat);
      spike1.position.set(0, 0.34, 0);
      spike1.rotation.z = -dir * 0.45;
      const spike2 = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.38, 5), accentMat);
      spike2.position.set(dir * 0.2, 0.16, 0.12);
      spike2.rotation.z = -dir * 1.1;
      pad.add(spike1, spike2);
      body.add(pad);
    }
  } else if (el === 'tanah') {
    for (const dir of [-1, 1]) {
      const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38, 0), primaryMat);
      boulder.position.set(dir * 0.78, 0.82, 0);
      const crag = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.38, 0.26), accentMat);
      crag.position.set(dir * 0.08, 0.24, 0);
      crag.rotation.set(0.3, 0.4, -dir * 0.25);
      boulder.add(crag);
      body.add(boulder);
    }
  } else if (el === 'angin') {
    for (const dir of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.12, 0.36), capeMat);
      wing.position.set(dir * 0.62, 0.82, -0.04);
      wing.rotation.z = dir * 0.42;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.42, 4), glowMat);
      tip.position.set(dir * 0.34, 0.12, 0);
      tip.rotation.z = -dir * 1.3;
      wing.add(tip);
      body.add(wing);
    }
  } else {
    // api: blazing twin ember shoulder vents
    for (const dir of [-1, 1]) {
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.28, 0.44), primaryMat);
      pad.position.set(dir * 0.6, 0.78, 0);
      pad.rotation.z = -dir * 0.22;
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.46, 5), glowMat);
      flame.position.set(0, 0.3, 0);
      pad.add(flame);
      body.add(pad);
    }
  }

  // Flowing Cape / Back Silhouette per element
  const sash = new THREE.Group();
  sash.position.set(0, 0.8, -0.32);
  if (el === 'tanah') {
    // Golem has protruding glowing rocky spine crystals instead of a cloth cape
    for (let i = -1; i <= 1; i++) {
      const crystal = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.68 - Math.abs(i) * 0.14, 5), i === 0 ? glowMat : accentMat);
      crystal.position.set(i * 0.3, -0.1, -0.16);
      crystal.rotation.x = -0.55;
      sash.add(crystal);
    }
  } else if (el === 'angin') {
    // Twin long flowing gale ribbons
    for (const dir of [-1, 1]) {
      const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.55, 0.05), capeMat);
      ribbon.position.set(dir * 0.28, -0.68, -0.18);
      ribbon.rotation.x = 0.32;
      ribbon.rotation.z = dir * 0.18;
      sash.add(ribbon);
    }
  } else if (el === 'duri') {
    const cloak = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.15, 0.08), capeMat);
    cloak.position.set(0, -0.52, -0.12);
    cloak.rotation.x = 0.2;
    const backSpike = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.52, 5), glowMat);
    backSpike.position.set(0, 0.18, -0.14);
    backSpike.rotation.x = -0.9;
    sash.add(cloak, backSpike);
  } else {
    // air / api billowing royal war cape
    const cape = new THREE.Mesh(
      new THREE.BoxGeometry(el === 'air' ? 1.12 : 1.0, 1.32, 0.08),
      capeMat,
    );
    cape.position.set(0, -0.58, -0.15);
    cape.rotation.x = 0.25;
    sash.add(cape);
  }
  body.add(sash);

  // Distinct Head / Face Mask / Headgear per element
  const head = new THREE.Group();
  head.position.set(0, el === 'tanah' ? 0.96 : 0.92, 0);
  if (el === 'tanah') {
    // Monolithic flat rune golem head
    const block = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.44, 0.54), primaryMat);
    block.position.y = 0.22;
    block.castShadow = true;
    const slit = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.1, 0.08), glowMat);
    slit.position.set(0, 0.22, 0.28);
    const crownRock = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.3), accentMat);
    crownRock.position.set(0, 0.5, 0);
    head.add(block, slit, crownRock);
    hitMeshes.push(block);
  } else if (el === 'angin') {
    // Storm ronin conical hat (caping badai) + face veil
    const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.44), primaryMat);
    cranium.position.y = 0.23;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.07), glowMat);
    visor.position.set(0, 0.26, 0.23);
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.76, 0.36, 12), accentMat);
    hat.position.y = 0.58;
    hat.castShadow = true;
    const hatBand = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.04, 6, 14), glowMat);
    hatBand.rotation.x = Math.PI / 2;
    hatBand.position.y = 0.48;
    head.add(cranium, visor, hat, hatBand);
    hitMeshes.push(cranium);
  } else if (el === 'air') {
    // Sea spirit coral-fin crown & glowing aqua mask
    const mask = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.48, 0.46), primaryMat);
    mask.position.y = 0.24;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.08), glowMat);
    visor.position.set(0, 0.26, 0.24);
    const crown = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.48, 5), glowMat);
    crown.position.set(0, 0.66, 0.02);
    const finL = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.42, 4), accentMat);
    finL.position.set(-0.28, 0.52, -0.02);
    finL.rotation.z = 0.55;
    const finR = finL.clone();
    finR.position.x = 0.28;
    finR.rotation.z = -0.55;
    head.add(mask, visor, crown, finL, finR);
    hitMeshes.push(mask);
  } else if (el === 'duri') {
    // Horned wooden/thorn tribal mask
    const mask = new THREE.Mesh(new THREE.DodecahedronGeometry(0.29, 0), primaryMat);
    mask.position.y = 0.26;
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.07, 0.06), glowMat);
    eyeL.position.set(-0.1, 0.28, 0.25);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.1;
    const antlerL = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.54, 5), accentMat);
    antlerL.position.set(-0.24, 0.58, 0);
    antlerL.rotation.z = 0.52;
    const antlerR = antlerL.clone();
    antlerR.position.x = 0.24;
    antlerR.rotation.z = -0.52;
    const crest = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.42, 5), glowMat);
    crest.position.set(0, 0.6, 0.06);
    head.add(mask, eyeL, eyeR, antlerL, antlerR, crest);
    hitMeshes.push(mask);
  } else {
    // api: volcanic demon samurai helm with sweeping golden-lava horns
    const helm = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.5, 0.48), primaryMat);
    helm.position.y = 0.25;
    helm.castShadow = true;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.12, 0.08), glowMat);
    visor.position.set(0, 0.26, 0.25);
    const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.5, 5), accentMat);
    hornL.position.set(-0.28, 0.58, 0.04);
    hornL.rotation.z = 0.48;
    hornL.rotation.x = 0.18;
    const hornR = hornL.clone();
    hornR.position.x = 0.28;
    hornR.rotation.z = -0.48;
    const emberCrest = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), glowMat);
    emberCrest.position.set(0, 0.58, 0.14);
    head.add(helm, visor, hornL, hornR, emberCrest);
    hitMeshes.push(helm);
  }
  body.add(head);

  // Arms
  const makeArm = (xOff: number) => {
    const arm = new THREE.Group();
    arm.position.set(xOff, el === 'tanah' ? 0.72 : 0.7, 0);
    const rTop = el === 'tanah' ? 0.2 : 0.14;
    const rBot = el === 'tanah' ? 0.24 : 0.12;
    const a = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, 0.76, 8), primaryMat);
    a.position.y = -0.35;
    a.castShadow = true;
    const cuff = new THREE.Mesh(
      el === 'tanah'
        ? new THREE.BoxGeometry(0.42, 0.34, 0.42)
        : new THREE.CylinderGeometry(0.17, 0.16, 0.22, 8),
      accentMat,
    );
    cuff.position.y = -0.6;
    arm.add(a, cuff);
    hitMeshes.push(a);
    return arm;
  };
  const armL = makeArm(el === 'tanah' ? -0.76 : -0.58);
  const armR = makeArm(el === 'tanah' ? 0.76 : 0.58);
  body.add(armL, armR);

  // Distinct Elemental Weapon
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0, -0.64, 0.14);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.55, 8), accentMat);
  shaft.rotation.x = Math.PI / 2;
  shaft.position.z = 0.6;
  weaponPivot.add(shaft);

  if (el === 'air') {
    // Glowing Trisula (Trident)
    const centerProng = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.65, 5), glowMat);
    centerProng.rotation.x = Math.PI / 2;
    centerProng.position.z = 1.58;
    const sideL = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.46, 5), glowMat);
    sideL.rotation.x = Math.PI / 2;
    sideL.position.set(-0.22, 0, 1.46);
    const sideR = sideL.clone();
    sideR.position.x = 0.22;
    const crossbar = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.07, 0.08), accentMat);
    crossbar.position.z = 1.24;
    weaponPivot.add(centerProng, sideL, sideR, crossbar);
  } else if (el === 'duri') {
    // Spiked Thorn Greatblade
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 1.38), primaryMat);
    blade.position.z = 1.0;
    for (let i = 0; i < 4; i++) {
      const th = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.28, 4), glowMat);
      th.position.set(i % 2 === 0 ? 0.16 : -0.16, 0, 0.55 + i * 0.26);
      th.rotation.z = i % 2 === 0 ? -Math.PI / 2 : Math.PI / 2;
      weaponPivot.add(th);
    }
    weaponPivot.add(blade);
  } else if (el === 'tanah') {
    // Colossal Stone Crag Hammer
    const hammer = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.52, 0.72), primaryMat);
    hammer.position.z = 1.32;
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.14, 0.76), glowMat);
    band.position.z = 1.32;
    weaponPivot.add(hammer, band);
  } else if (el === 'angin') {
    // Curved Gale Crescent Blade
    const blade = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.07, 6, 14, Math.PI * 0.9), glowMat);
    blade.position.set(0, 0.12, 1.05);
    blade.rotation.y = Math.PI / 2;
    weaponPivot.add(blade);
  } else {
    // api: Molten Flame Greatsword
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.26, 1.52), glowMat);
    blade.position.z = 1.08;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.1, 0.12), accentMat);
    guard.position.z = 0.36;
    weaponPivot.add(blade, guard);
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

  const shieldDome = new THREE.Mesh(
    new THREE.IcosahedronGeometry((el === 'tanah' ? 1.72 : 1.52) * s, 1),
    new THREE.MeshBasicMaterial({
      color: boss.colorGlow,
      transparent: true,
      opacity: 0.26,
      wireframe: true,
      depthWrite: false,
    }),
  );
  shieldDome.position.y = 1.25 * s;
  const shieldCore = new THREE.Mesh(
    new THREE.SphereGeometry((el === 'tanah' ? 1.6 : 1.42) * s, 16, 12),
    new THREE.MeshBasicMaterial({
      color: boss.colorAccent,
      transparent: true,
      opacity: 0.12,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  shieldDome.add(shieldCore);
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

  const primaryMat = new THREE.MeshStandardMaterial({
    color: species.primaryColor,
    roughness: kind === 'komodo' ? 0.82 : 0.65,
    metalness: kind === 'banteng' ? 0.24 : 0.1,
  });
  const secondaryMat = new THREE.MeshStandardMaterial({
    color: species.secondaryColor,
    roughness: 0.72,
    metalness: 0.15,
  });
  const hornMat = new THREE.MeshStandardMaterial({
    color: 0xf1e7d0,
    roughness: 0.35,
    metalness: 0.2,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: species.accentColor,
    emissive: species.accentColor,
    emissiveIntensity: 0.9,
    roughness: 0.28,
  });

  const body = new THREE.Group();
  body.position.y = (kind === 'komodo' ? 0.52 : 0.76) * s;
  body.scale.setScalar(s);
  root.add(body);

  // Quadruped torso + shoulders
  const torsoLen = kind === 'komodo' ? 1.75 : 1.38;
  const torsoH = kind === 'komodo' ? 0.42 : kind === 'banteng' ? 0.68 : 0.56;
  const torsoW = kind === 'banteng' ? 0.74 : kind === 'komodo' ? 0.62 : 0.54;
  const torso = new THREE.Mesh(new THREE.BoxGeometry(torsoW, torsoH, torsoLen), primaryMat);
  torso.position.y = 0.08;
  torso.castShadow = true;
  body.add(torso);
  hitMeshes.push(torso);

  if (kind === 'harimau') {
    for (let i = -1; i <= 1; i++) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(torsoW + 0.04, torsoH * 0.82, 0.16), secondaryMat);
      stripe.position.set(0, 0.1, i * 0.38);
      body.add(stripe);
    }
  } else if (kind === 'banteng') {
    const hump = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), secondaryMat);
    hump.position.set(0, 0.42, 0.34);
    body.add(hump);
    hitMeshes.push(hump);
  } else if (kind === 'serigala') {
    const ruff = new THREE.Mesh(new THREE.ConeGeometry(0.44, 0.56, 7), secondaryMat);
    ruff.rotation.x = Math.PI / 2;
    ruff.position.set(0, 0.22, 0.54);
    body.add(ruff);
  } else {
    // komodo dorsal ridge plates
    for (let i = -2; i <= 2; i++) {
      const ridge = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.24, 4), glowMat);
      ridge.position.set(0, 0.38, i * 0.28);
      body.add(ridge);
    }
  }

  // Head + Snout + Fangs/Horns + Glowing Predator Eyes
  const head = new THREE.Group();
  head.position.set(0, kind === 'komodo' ? 0.16 : 0.36, torsoLen * 0.5 + 0.12);

  const cranium = new THREE.Mesh(
    new THREE.BoxGeometry(kind === 'banteng' ? 0.52 : 0.44, 0.38, 0.46),
    primaryMat,
  );
  cranium.castShadow = true;
  head.add(cranium);
  hitMeshes.push(cranium);

  const snout = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.22, kind === 'komodo' ? 0.48 : 0.32),
    secondaryMat,
  );
  snout.position.set(0, -0.06, 0.32);
  head.add(snout);

  for (const dir of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.05), glowMat);
    eye.position.set(dir * 0.14, 0.08, 0.24);
    head.add(eye);

    if (kind === 'banteng') {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.48, 5), hornMat);
      horn.position.set(dir * 0.28, 0.24, 0.04);
      horn.rotation.z = -dir * 0.95;
      horn.rotation.x = 0.35;
      head.add(horn);
    } else if (kind === 'harimau' || kind === 'serigala') {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.2, 4), secondaryMat);
      ear.position.set(dir * 0.16, 0.26, -0.06);
      head.add(ear);
      const fang = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.14, 4), hornMat);
      fang.position.set(dir * 0.09, -0.18, 0.4);
      fang.rotation.x = Math.PI;
      head.add(fang);
    }
  }
  body.add(head);

  // 4 Articulated Legs: armL/armR = front paws, legL/legR = hind paws
  const makeBeastLeg = (xOff: number, zOff: number) => {
    const limb = new THREE.Group();
    limb.position.set(xOff, -0.12, zOff);
    const legH = kind === 'komodo' ? 0.42 : 0.64;
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.2, legH, 0.22), primaryMat);
    upper.position.y = -legH * 0.48;
    upper.castShadow = true;
    const paw = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.28), secondaryMat);
    paw.position.set(0, -legH + 0.04, 0.05);
    limb.add(upper, paw);
    hitMeshes.push(upper);
    return limb;
  };

  const legX = torsoW * 0.42;
  const frontZ = torsoLen * 0.35;
  const backZ = -torsoLen * 0.35;
  const armL = makeBeastLeg(-legX, frontZ);
  const armR = makeBeastLeg(legX, frontZ);
  const legL = makeBeastLeg(-legX, backZ);
  const legR = makeBeastLeg(legX, backZ);
  body.add(armL, armR, legL, legR);

  // Articulated Tail (sash pivot)
  const sash = new THREE.Group();
  sash.position.set(0, 0.16, -torsoLen * 0.5);
  const tailLen = kind === 'komodo' ? 1.15 : 0.85;
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, tailLen), secondaryMat);
  tail.position.set(0, -0.05, -tailLen * 0.46);
  tail.rotation.x = 0.28;
  const tailTip = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), glowMat);
  tailTip.position.set(0, -0.18, -tailLen * 0.92);
  sash.add(tail, tailTip);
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
