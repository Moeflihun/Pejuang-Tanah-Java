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

  if (style === 'keris_katana' || style === 'pedang_angin') {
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

    if (style === 'keris_katana' && tier >= 2) {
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

    if (style === 'pedang_angin') {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.072, (tier >= 2 ? 0.82 : 0.56) * lenScale), glow);
      fin.position.set(0, -0.052, 0.62 * lenScale);
      g.add(fin);
    }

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
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.36, 8), wood);
    hilt.rotation.x = Math.PI / 2;
    g.add(hilt);
    const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), gold);
    pommel.position.z = -0.2;
    g.add(pommel);
    const gripRing = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.011, 6, 10), gold);
    gripRing.position.z = 0.02;
    g.add(gripRing);

    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.24 + tier * 0.04, 0.056, 0.09), gold);
    guard.position.z = 0.16;
    g.add(guard);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.052, 0.12, 6), darkMetal);
    collar.rotation.x = Math.PI / 2;
    collar.position.z = 0.23;
    g.add(collar);

    const radius = 0.34 + tier * 0.035;
    const blade = new THREE.Mesh(
      new THREE.TorusGeometry(radius, 0.044 + tier * 0.005, 4, 14, Math.PI * (0.9 + tier * 0.04)),
      tier >= 2 ? glow : darkMetal,
    );
    blade.position.set(0, 0.18 + tier * 0.02, 0.48 + tier * 0.03);
    blade.rotation.y = Math.PI / 2;
    g.add(blade);

    // Punggung bilah emas berfaset + ujung sabit tajam
    const goldSpine = new THREE.Mesh(
      new THREE.TorusGeometry(radius + 0.048, 0.018, 4, 14, Math.PI * 0.84),
      gold,
    );
    goldSpine.position.copy(blade.position);
    goldSpine.rotation.y = Math.PI / 2;
    g.add(goldSpine);

    const sickleTip = new THREE.Mesh(new THREE.ConeGeometry(0.046, 0.24, 4), metal);
    sickleTip.position.set(0, 0.18 + tier * 0.02 + radius * 0.12, 0.48 + tier * 0.03 + radius * 0.94);
    sickleTip.rotation.x = -Math.PI * 0.82;
    g.add(sickleTip);

    if (tier >= 2) {
      const innerBlade = new THREE.Mesh(
        new THREE.TorusGeometry(radius * 0.72, 0.026, 4, 12, Math.PI * 0.78),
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
    const shaftLen = 2.04 + tier * 0.08;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.052, shaftLen, 8), wood);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = 0.56;
    g.add(shaft);

    // Ujung bawah besi (buttcap) & cincin pegangan emas
    const buttCap = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.042, 0.14, 8), darkMetal);
    buttCap.rotation.x = Math.PI / 2;
    buttCap.position.z = -0.44;
    g.add(buttCap);
    const buttTip = new THREE.Mesh(new THREE.ConeGeometry(0.046, 0.18 + tier * 0.02, 4), gold);
    buttTip.rotation.x = -Math.PI / 2;
    buttTip.position.z = -0.58;
    g.add(buttTip);
    const gripBand = new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.012, 6, 10), gold);
    gripBand.position.z = 0.22;
    g.add(gripBand);

    // Ferrule emas bertingkat & pelindung silang
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.082 + tier * 0.01, 0.068, 0.2 + tier * 0.03, 6), darkMetal);
    collar.rotation.x = Math.PI / 2;
    collar.position.z = 1.48 + tier * 0.04;
    g.add(collar);
    const collarRing = new THREE.Mesh(new THREE.TorusGeometry(0.086 + tier * 0.01, 0.018, 6, 10), gold);
    collarRing.position.z = 1.54 + tier * 0.04;
    g.add(collarRing);
    const crossbar = new THREE.Mesh(new THREE.BoxGeometry(0.28 + tier * 0.06, 0.052, 0.065), gold);
    crossbar.position.z = 1.55 + tier * 0.04;
    g.add(crossbar);

    // Mata tombak berfaset 4 sisi tajam (diamond blade)
    const tipZ = 1.84 + tier * 0.06;
    const head = new THREE.Mesh(
      new THREE.ConeGeometry(0.145 + tier * 0.018, 0.6 + tier * 0.08, 4),
      style === 'tombak_kayu' && tier < 2 ? glow : metal,
    );
    head.rotation.x = Math.PI / 2;
    head.scale.set(0.58, 1, 1.15);
    head.position.z = tipZ;
    g.add(head);
    const ridge = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.42 + tier * 0.06, 4), glow);
    ridge.rotation.x = Math.PI / 2;
    ridge.position.z = tipZ - 0.08;
    g.add(ridge);

    if (tier >= 2) {
      // Trisula side prongs!
      for (const dir of [-1, 1]) {
        const prong = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.44 + tier * 0.04, 4), glow);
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
      // Gagang kayu cokelat gelap berujung besi & cincin pengunci logam
      const darkWood = new THREE.MeshStandardMaterial({
        color: 0x3a2417,
        roughness: 0.84,
        metalness: 0.04,
      });
      const darkIron = new THREE.MeshStandardMaterial({
        color: tier >= 3 ? 0x3b4452 : 0x272c35,
        metalness: 0.86,
        roughness: 0.28,
        flatShading: true,
      });
      const spikeSteel = new THREE.MeshStandardMaterial({
        color: tier >= 2 ? 0xd4af37 : 0x6b7280,
        metalness: 0.9,
        roughness: 0.22,
        flatShading: true,
      });

      const shaftLen = 1.28 + tier * 0.08;
      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.052, 0.068, shaftLen, 8),
        darkWood,
      );
      shaft.rotation.x = Math.PI / 2;
      shaft.position.z = 0.42;
      g.add(shaft);

      // Ujung bawah besi (iron pommel buttcap) + cincin pegangan emas
      const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.054, 0.16, 8), darkIron);
      pommel.rotation.x = Math.PI / 2;
      pommel.position.z = -0.22;
      g.add(pommel);
      const pommelTip = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.14, 6), gold);
      pommelTip.rotation.x = -Math.PI / 2;
      pommelTip.position.z = -0.35;
      g.add(pommelTip);

      const gripRing = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.014, 6, 12), gold);
      gripRing.position.z = 0.18;
      g.add(gripRing);

      // Leher penyangga kepala gada berlapis baja gelap & emas
      const headZ = 1.12 + tier * 0.06;
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.082, 0.22, 8), darkIron);
      collar.rotation.x = Math.PI / 2;
      collar.position.z = headZ - 0.34;
      g.add(collar);
      const collarBand = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.022, 6, 12), gold);
      collarBand.position.z = headZ - 0.24;
      g.add(collarBand);

      // Kepala gada besi gelap berfaset (oktahedron/dodecahedron tajam)
      const headR = 0.29 + tier * 0.032;
      const head = new THREE.Mesh(new THREE.OctahedronGeometry(headR, 1), darkIron);
      head.position.z = headZ;
      g.add(head);

      // Sabuk emas bersegi mengitari kepala gada
      const equatorBand = new THREE.Mesh(
        new THREE.TorusGeometry(headR * 0.94, 0.026, 6, 12),
        gold,
      );
      equatorBand.position.z = headZ;
      g.add(equatorBand);

      // 12 duri kerucut logam tajam di sekeliling kepala gada (4 tengah + 4 atas + 4 bawah)
      const upVec = new THREE.Vector3(0, 1, 0);
      const dirVec = new THREE.Vector3();
      const spikeRings: Array<{ count: number; lat: number; offset: number; len: number; rad: number }> = [
        { count: 4, lat: 0, offset: 0, len: 0.26 + tier * 0.025, rad: 0.056 },
        { count: 4, lat: Math.PI / 4, offset: Math.PI / 4, len: 0.22 + tier * 0.02, rad: 0.048 },
        { count: 4, lat: -Math.PI / 4, offset: Math.PI / 4, len: 0.22 + tier * 0.02, rad: 0.048 },
      ];
      for (const ring of spikeRings) {
        for (let i = 0; i < ring.count; i++) {
          const theta = ring.offset + (i / ring.count) * Math.PI * 2;
          dirVec.set(
            Math.cos(ring.lat) * Math.cos(theta),
            Math.cos(ring.lat) * Math.sin(theta),
            Math.sin(ring.lat),
          ).normalize();
          const useGoldSpike = tier >= 1 && ring.lat === 0;
          const sp = new THREE.Mesh(
            new THREE.ConeGeometry(ring.rad, ring.len, 5),
            useGoldSpike ? gold : spikeSteel,
          );
          sp.quaternion.setFromUnitVectors(upVec, dirVec);
          sp.position.set(
            dirVec.x * (headR * 0.88 + ring.len * 0.34),
            dirVec.y * (headR * 0.88 + ring.len * 0.34),
            headZ + dirVec.z * (headR * 0.88 + ring.len * 0.34),
          );
          g.add(sp);
        }
      }

      // Duri mahkota depan di ujung gada (total 13 duri tajam)
      const crownSpike = new THREE.Mesh(
        new THREE.ConeGeometry(0.068, 0.28 + tier * 0.03, 6),
        tier >= 3 ? crystal : tier >= 1 ? gold : spikeSteel,
      );
      crownSpike.rotation.x = Math.PI / 2;
      crownSpike.position.z = headZ + headR + 0.09;
      g.add(crownSpike);

      if (tier >= 2) {
        const coreRing = new THREE.Mesh(
          new THREE.TorusGeometry(headR * 0.96, 0.022, 6, 12),
          glow,
        );
        coreRing.rotation.x = Math.PI / 2;
        coreRing.position.z = headZ;
        g.add(coreRing);
      }
      if (tier >= 3) {
        for (const dir of [-1, 1]) {
          const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), crystal);
          gem.position.set(dir * (headR + 0.02), 0, headZ);
          g.add(gem);
        }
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

    const headZForHalo = style === 'palu_raksasa' ? 1.12 + tier * 0.06 : 1.06 + tier * 0.05;
    if (tier >= 4) {
      addOrbitHalo(headZForHalo, 0.38);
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
    // belati_petir: belati berfaset tajam dengan pegangan kayu gelap & pelindung sayap emas
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.046, 0.3, 8), wood);
    hilt.rotation.x = Math.PI / 2;
    g.add(hilt);
    const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.054, 0), gold);
    pommel.position.z = -0.18;
    g.add(pommel);
    const gripRing = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.011, 6, 10), gold);
    gripRing.position.z = 0.0;
    g.add(gripRing);

    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.26 + tier * 0.05, 0.058, 0.075), gold);
    guard.position.z = 0.16;
    g.add(guard);

    const bladeLen = 0.88 + tier * 0.1;
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.088 + tier * 0.012, bladeLen, 4), glow);
    blade.rotation.x = Math.PI / 2;
    blade.scale.set(0.48, 1, 1.2);
    blade.position.z = 0.18 + bladeLen * 0.5;
    g.add(blade);
    const coreBlade = new THREE.Mesh(new THREE.ConeGeometry(0.054, bladeLen * 0.72, 4), metal);
    coreBlade.rotation.x = Math.PI / 2;
    coreBlade.scale.set(0.48, 1, 1.2);
    coreBlade.position.z = 0.22 + bladeLen * 0.36;
    g.add(coreBlade);

    for (const dir of [-1, 1]) {
      const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.036, 0.24), gold);
      bolt.position.set(dir * 0.15, 0, 0.26);
      bolt.rotation.y = dir * 0.48;
      g.add(bolt);
    }
    if (tier >= 2) {
      for (const dir of [-1, 1]) {
        const sideDagger = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.52, 4), metal);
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

  const isRaksa = char.id === 'raksa-agung';

  // Global PBR material standard untuk seluruh 10 karakter
  const primaryMat = new THREE.MeshStandardMaterial({
    color: char.colorPrimary,
    roughness: 0.3,
    metalness: 0.78,
    flatShading: true,
  });
  const batikTex = createBatikTexture(
    isRaksa ? '#374151' : char.colorHex,
    '#D4AF37',
  );
  const clothMat = new THREE.MeshStandardMaterial({
    map: batikTex,
    roughness: 0.85,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: char.colorSecondary,
    roughness: 0.28,
    metalness: 0.78,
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

  const body = new THREE.Group();
  body.position.y = 0.95;
  root.add(body);

  // Legs (pivoted at hip) — armored thighs, metallic shins, gold knee guards & shin ridges
  const makeLeg = (xOff: number) => {
    const leg = new THREE.Group();
    leg.position.set(xOff, -0.02, 0);
    const thigh = new THREE.Mesh(
      new THREE.BoxGeometry(isRaksa ? 0.29 : 0.27, 0.5, isRaksa ? 0.3 : 0.28),
      blackSteelMat,
    );
    thigh.position.y = -0.25;
    const shin = new THREE.Mesh(
      new THREE.CylinderGeometry(isRaksa ? 0.13 : 0.118, isRaksa ? 0.11 : 0.1, 0.44, 8),
      primaryMat,
    );
    shin.position.y = -0.68;
    const wrap = new THREE.Mesh(
      new THREE.BoxGeometry(isRaksa ? 0.26 : 0.24, isRaksa ? 0.12 : 0.11, isRaksa ? 0.38 : 0.35),
      goldMat,
    );
    wrap.position.set(0, -0.88, 0.05);
    const knee = new THREE.Mesh(new THREE.OctahedronGeometry(isRaksa ? 0.11 : 0.095, 0), goldMat);
    knee.position.set(0, -0.49, 0.155);
    knee.scale.set(1.05, 0.95, 0.65);
    const shinRidge = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.3, 0.055), goldMat);
    shinRidge.position.set(0, -0.7, 0.125);
    leg.add(thigh, shin, wrap, knee, shinRidge);

    hitMeshes.push(thigh, shin);
    return leg;
  };
  const legL = makeLeg(isRaksa ? -0.2 : -0.185);
  const legR = makeLeg(isRaksa ? 0.2 : 0.185);
  body.add(legL, legR);

  // Torso (layered metallic chestplate + bevelled gold frame + batik jarik skirt)
  const torsoW = isRaksa ? 0.74 : 0.7;
  const torsoD = isRaksa ? 0.46 : 0.43;
  const torso = new THREE.Mesh(new THREE.BoxGeometry(torsoW, 0.74, torsoD), primaryMat);
  torso.position.y = 0.36;
  body.add(torso);
  hitMeshes.push(torso);

  const chestW = isRaksa ? 0.62 : 0.58;
  const chestD = isRaksa ? 0.51 : 0.48;
  const chestTrim = new THREE.Mesh(new THREE.BoxGeometry(chestW, isRaksa ? 0.4 : 0.38, chestD), blackSteelMat);
  chestTrim.position.y = 0.48;
  body.add(chestTrim);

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
  const chestEmblem = new THREE.Mesh(new THREE.OctahedronGeometry(isRaksa ? 0.115 : 0.098, 0), isRaksa ? goldMat : accentMat);
  chestEmblem.position.set(0, 0.49, chestD * 0.5 + 0.045);
  chestEmblem.scale.set(1.0, 1.22, 0.45);
  const chestFrameGem = new THREE.Mesh(new THREE.OctahedronGeometry(isRaksa ? 0.065 : 0.056, 0), goldMat);
  chestFrameGem.position.set(0, 0.49, chestD * 0.5 + 0.032);
  chestFrameGem.scale.set(1.6, 1.6, 0.38);
  const backPlate = new THREE.Mesh(new THREE.BoxGeometry(chestW - 0.06, 0.4, 0.075), blackSteelMat);
  backPlate.position.set(0, 0.48, -(chestD * 0.5 - 0.005));
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.31, 0.11, 8), goldMat);
  collar.position.y = 0.74;
  body.add(topBevel, bottomBevel, leftBevel, rightBevel, chestPlateFront, chestFrameGem, chestEmblem, backPlate, collar);

  const waistBelt = new THREE.Mesh(
    new THREE.BoxGeometry(isRaksa ? 0.82 : 0.78, isRaksa ? 0.17 : 0.16, isRaksa ? 0.52 : 0.49),
    goldMat,
  );
  waistBelt.position.y = 0.06;
  body.add(waistBelt);

  const buckle = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), blackSteelMat);
  buckle.position.set(0, 0.06, isRaksa ? 0.28 : 0.26);
  buckle.scale.set(1.2, 0.9, 0.45);
  body.add(buckle);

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

  // Shoulder pauldrons — sambungan bahu bulat & dua lapis zirah bahu berbevel emas untuk semua hero
  const buildPauldron = (side: -1 | 1) => {
    const pg = new THREE.Group();
    pg.position.set(side * (isRaksa ? 0.47 : 0.44), isRaksa ? 0.67 : 0.65, 0);
    pg.rotation.z = -side * (isRaksa ? 0.22 : 0.24);
    const joint = new THREE.Mesh(new THREE.SphereGeometry(isRaksa ? 0.14 : 0.125, 10, 8), blackSteelMat);
    joint.position.set(-side * 0.04, -0.06, 0);
    const upper = new THREE.Mesh(
      new THREE.BoxGeometry(isRaksa ? 0.32 : 0.28, isRaksa ? 0.14 : 0.13, isRaksa ? 0.42 : 0.38),
      primaryMat,
    );
    upper.position.y = 0.05;
    const lower = new THREE.Mesh(
      new THREE.BoxGeometry(isRaksa ? 0.28 : 0.25, isRaksa ? 0.14 : 0.125, isRaksa ? 0.36 : 0.33),
      blackSteelMat,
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
    return pg;
  };
  body.add(buildPauldron(-1), buildPauldron(1));

  // Flowing sash tails (kain batik matte + pita aksen)
  const sash = new THREE.Group();
  sash.position.set(0, 0.64, -0.22);
  const tail1 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.075, 0.92), clothMat);
  tail1.position.set(0.08, -0.05, -0.45);
  tail1.rotation.x = 0.32;
  const tail2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.065, 0.72), isRaksa ? goldMat : accentMat);
  tail2.position.set(-0.1, -0.12, -0.35);
  tail2.rotation.x = 0.45;
  sash.add(tail1, tail2);
  body.add(sash);

  // Head
  const head = new THREE.Group();
  head.position.set(0, isRaksa ? 0.81 : 0.79, 0);
  const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.44), skinMat);
  cranium.position.y = 0.24;
  head.add(cranium);
  hitMeshes.push(cranium);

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
  body.add(head);

  // Arms — lengan baja metalik, pelindung pergelangan tangan emas, cincin baja & kepalan tangan
  const makeArm = (xOff: number) => {
    const arm = new THREE.Group();
    arm.position.set(xOff, isRaksa ? 0.63 : 0.62, 0);
    const upper = new THREE.Mesh(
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

    hitMeshes.push(upper);
    return arm;
  };
  const armL = makeArm(isRaksa ? -0.49 : -0.46);
  const armR = makeArm(isRaksa ? 0.49 : 0.46);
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
