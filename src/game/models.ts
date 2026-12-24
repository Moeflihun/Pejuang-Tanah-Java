import * as THREE from 'three';
import type { BossDefinition, CharacterDefinition, WeaponStyle } from '../types/game';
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

function buildWeapon(style: WeaponStyle, accent: number): THREE.Group {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({
    color: 0xd9dde3,
    metalness: 0.85,
    roughness: 0.22,
  });
  const gold = new THREE.MeshStandardMaterial({
    color: 0xd4a243,
    metalness: 0.88,
    roughness: 0.28,
  });
  const wood = new THREE.MeshStandardMaterial({
    color: 0x4d3420,
    roughness: 0.82,
    metalness: 0.05,
  });
  const glow = new THREE.MeshStandardMaterial({
    color: accent,
    emissive: accent,
    emissiveIntensity: 0.75,
    roughness: 0.3,
    metalness: 0.2,
  });

  if (style === 'keris_katana' || style === 'pedang_angin' || style === 'clurit_bayangan') {
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.3, 8), wood);
    hilt.rotation.x = Math.PI / 2;
    g.add(hilt);

    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.08), gold);
    guard.position.z = 0.16;
    g.add(guard);

    const bladeGeo = style === 'clurit_bayangan'
      ? new THREE.TorusGeometry(0.32, 0.042, 6, 12, Math.PI * 0.85)
      : new THREE.BoxGeometry(0.055, 0.11, 1.15);
    const blade = new THREE.Mesh(bladeGeo, style === 'clurit_bayangan' ? glow : metal);
    if (style === 'clurit_bayangan') {
      blade.position.set(0, 0.18, 0.45);
      blade.rotation.y = Math.PI / 2;
    } else {
      blade.position.set(0, 0.02, 0.74);
    }
    blade.castShadow = true;
    g.add(blade);

    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.03, 1.05), glow);
    edge.position.set(0, 0.07, 0.72);
    if (style !== 'clurit_bayangan') g.add(edge);
  } else if (style === 'tombak_cadas' || style === 'tombak_kayu') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 2.0, 8), wood);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = 0.55;
    shaft.castShadow = true;
    g.add(shaft);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.14, 8), gold);
    collar.rotation.x = Math.PI / 2;
    collar.position.z = 1.45;
    g.add(collar);

    const head = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.56, 6), style === 'tombak_kayu' ? glow : metal);
    head.rotation.x = Math.PI / 2;
    head.position.z = 1.76;
    head.castShadow = true;
    g.add(head);
  } else if (style === 'gada_besi' || style === 'palu_raksasa') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.15, 8), wood);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = 0.45;
    g.add(shaft);

    const head = style === 'palu_raksasa'
      ? new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.62), metal)
      : new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), metal);
    head.position.z = 1.05;
    head.castShadow = true;
    g.add(head);

    const band = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.035, 6, 10), gold);
    band.position.z = 1.05;
    g.add(band);
  } else if (style === 'cambuk_air') {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.34, 8), gold);
    handle.rotation.x = Math.PI / 2;
    g.add(handle);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0.16),
      new THREE.Vector3(0.18, 0.08, 0.62),
      new THREE.Vector3(-0.14, 0.04, 1.12),
      new THREE.Vector3(0.08, 0.12, 1.56),
    ]);
    const whip = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.045, 6, false), glow);
    g.add(whip);
  } else if (style === 'kipas_daun') {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.32, 8), wood);
    handle.rotation.x = Math.PI / 2;
    g.add(handle);
    const fan = new THREE.Mesh(new THREE.CircleGeometry(0.48, 8, -Math.PI * 0.42, Math.PI * 0.84), glow);
    fan.position.z = 0.22;
    fan.rotation.x = -Math.PI / 2;
    fan.rotation.z = -Math.PI / 2;
    const mat = fan.material as THREE.MeshStandardMaterial;
    mat.side = THREE.DoubleSide;
    g.add(fan);
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.54), gold);
    rib.position.z = 0.42;
    g.add(rib);
  } else {
    // belati_petir
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.042, 0.26, 8), wood);
    hilt.rotation.x = Math.PI / 2;
    g.add(hilt);
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.85, 4), glow);
    blade.rotation.x = Math.PI / 2;
    blade.position.z = 0.55;
    g.add(blade);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.06), gold);
    guard.position.z = 0.15;
    g.add(guard);
  }

  return g;
}

export function createHeroModel(char: CharacterDefinition): ArticulatedFighter {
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
  weaponPivot.add(buildWeapon(char.weaponStyle, char.colorAccent));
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
