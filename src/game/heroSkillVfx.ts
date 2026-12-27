import * as THREE from 'three';
import type { CharacterDefinition } from '../types/game';
import { getGroundHeightAt } from './environments';

export type HeroVfxTheme =
  | 'api'
  | 'earth_candi'
  | 'water'
  | 'wind_forest'
  | 'shadow'
  | 'gold_keraton';

export function resolveHeroVfxTheme(hero: CharacterDefinition): HeroVfxTheme {
  const el = hero.element;
  if (el === 'api' || hero.id === 'raden-agni') return 'api';
  if (el === 'raksasa' || el === 'tanah' || hero.id === 'raksa-agung' || hero.id === 'ki-bima-bhumi') {
    return 'earth_candi';
  }
  if (el === 'air' || hero.id === 'sari-tirta') return 'water';
  if (
    el === 'udara' ||
    el === 'daun' ||
    el === 'kayu' ||
    hero.id === 'arya-bayu' ||
    hero.id === 'dewi-daun' ||
    hero.id === 'wira-rimba'
  ) {
    return 'wind_forest';
  }
  if (el === 'bayangan' || hero.id === 'karsa-bayangan') return 'shadow';
  if (el === 'besi' || hero.id === 'gatot-loha') return 'gold_keraton';
  return 'gold_keraton';
}

interface ThemePalette {
  primary: number;
  secondary: number;
  highlight: number;
  dark: number;
  lightColor: number;
  darkenArena: number; // 0..1 seberapa gelap arena saat antisipasi ulti
}

function getPaletteForHero(hero: CharacterDefinition, theme: HeroVfxTheme): ThemePalette {
  switch (theme) {
    case 'api':
      return {
        primary: 0xff5a1f,
        secondary: 0xffb703,
        highlight: 0xfff3b0,
        dark: 0x7c1d0a,
        lightColor: 0xff7b29,
        darkenArena: 0.28,
      };
    case 'earth_candi':
      return {
        primary: hero.id === 'ki-bima-bhumi' ? 0xd4af37 : 0xf59e0b,
        secondary: 0xb45309,
        highlight: 0xfde68a,
        dark: 0x7c2d12,
        lightColor: 0xfbbf24,
        darkenArena: 0.24,
      };
    case 'water':
      return {
        primary: 0x0ea5e9,
        secondary: 0x38bdf8,
        highlight: 0xe0f2fe,
        dark: 0x0c4a6e,
        lightColor: 0x7dd3fc,
        darkenArena: 0.2,
      };
    case 'wind_forest':
      if (hero.id === 'arya-bayu' || hero.element === 'udara') {
        return {
          primary: 0x34d399,
          secondary: 0x6ee7b7,
          highlight: 0xecfdf5,
          dark: 0x065f46,
          lightColor: 0xa7f3d0,
          darkenArena: 0.16,
        };
      }
      if (hero.id === 'dewi-daun' || hero.element === 'daun') {
        return {
          primary: 0x84cc16,
          secondary: 0x4ade80,
          highlight: 0xfef08a,
          dark: 0x166534,
          lightColor: 0xbef264,
          darkenArena: 0.18,
        };
      }
      return {
        primary: 0x65a30d,
        secondary: 0xa3e635,
        highlight: 0xecfccb,
        dark: 0x365314,
        lightColor: 0xd9f99d,
        darkenArena: 0.22,
      };
    case 'shadow':
      return {
        primary: 0x9333ea,
        secondary: 0xc084fc,
        highlight: 0xf3e8ff,
        dark: 0x1e1038,
        lightColor: 0xa855f7,
        darkenArena: 0.68,
      };
    case 'gold_keraton':
    default:
      return {
        primary: 0xd4af37,
        secondary: 0xfacc15,
        highlight: 0xfef9c3,
        dark: 0x78350f,
        lightColor: 0xfde047,
        darkenArena: 0.22,
      };
  }
}

interface DynamicFx {
  group: THREE.Group;
  ownedGeometries: THREE.BufferGeometry[];
  ownedMaterials: THREE.Material[];
  life: number;
  maxLife: number;
  flashLight?: THREE.PointLight;
  flashPeak?: number;
  update: (t: number, dt: number, lifeRatio: number) => void;
}

interface PendingUltimate {
  hero: CharacterDefinition;
  theme: HeroVfxTheme;
  palette: ThemePalette;
  center: THREE.Vector3;
  groundY: number;
  radius: number;
  scale: number;
  elapsed: number;
  anticipation: number;
  sparkTimer: number;
  indicatorGroup: THREE.Group;
  outerMat: THREE.MeshBasicMaterial;
  fillMat: THREE.MeshBasicMaterial;
  pulseRing: THREE.Mesh;
  pulseMat: THREE.MeshBasicMaterial;
  ownedIndicatorGeos: THREE.BufferGeometry[];
  onImpact?: () => void;
}

interface SparkItem {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  groundY: number;
  gravity: number;
  spin: number;
}

const _up = new THREE.Vector3(0, 1, 0);
const _dir = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _quat = new THREE.Quaternion();

/**
 * Sistem VFX sinematik ringan untuk seluruh 9 hero selain Kilat Jaya:
 * - Api/Bara (Raden Agni): Tebasan Naga Api & Letusan Kawah Merapi
 * - Raksasa/Bumi/Candi (Raksa Agung, Ki Bima Bhumi): Hentakan Gada Seismik & Runtuhan Candi Agung
 * - Air/Samudra (Sari Tirta): Tebasan Arus Deras & Pusaran Bahari
 * - Angin/Hutan/Daun (Arya Bayu, Dewi Daun, Wira Rimba): Tebasan Angin & Badai Topan Rimba
 * - Bayangan/Malam (Karsa Bayangan): Langkah Bayangan & Gerhana Seribu Bayangan
 * - Cahaya/Emas/Keraton (Gatot Loha): Surya Cakra & Pilar Cahaya Keraton
 *
 * Zero post-processing bloom (menggunakan AdditiveBlending & emissive ringan),
 * geometri bersama berpoligon rendah, dan pembersihan dispose() otomatis.
 */
export class HeroSkillVfxManager {
  private scene: THREE.Scene;

  // Geometri bersama low-poly untuk menjaga performa HP & RAM 6 GB
  private ringGeo = new THREE.RingGeometry(0.84, 1.0, 32);
  private thinRingGeo = new THREE.RingGeometry(0.92, 1.0, 36);
  private discGeo = new THREE.CircleGeometry(1.0, 30);
  private arcRibbonGeo = new THREE.RingGeometry(0.72, 1.0, 22, 1, -Math.PI * 0.58, Math.PI * 1.16);
  private segCylGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 6, 1, true);
  private pillarGeo = new THREE.CylinderGeometry(0.46, 0.88, 1, 7, 1, true);
  private beamGeo = new THREE.CylinderGeometry(0.9, 1.0, 1, 14, 1, true);
  private sphereGeo = new THREE.SphereGeometry(0.5, 9, 7);
  private boulderGeo = new THREE.DodecahedronGeometry(0.85, 0);
  private shardGeo = new THREE.BoxGeometry(0.14, 0.14, 0.44);
  private crackGeo = new THREE.BoxGeometry(0.22, 0.06, 1.0);
  private chakraGeo = new THREE.TorusGeometry(0.72, 0.11, 6, 18);
  private tornadoRingGeo = new THREE.TorusGeometry(1.0, 0.08, 5, 22);

  // Siluet afterimage / bayangan bersama
  private ghostTorsoGeo = new THREE.BoxGeometry(0.62, 0.72, 0.34);
  private ghostHeadGeo = new THREE.BoxGeometry(0.46, 0.46, 0.46);
  private ghostLimbGeo = new THREE.BoxGeometry(0.22, 0.62, 0.22);
  private ghostSashGeo = new THREE.BoxGeometry(0.28, 0.46, 0.1);

  private activeFx: DynamicFx[] = [];
  private pendingUlts: PendingUltimate[] = [];
  private activeDim = 0;
  private disposed = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.ringGeo.rotateX(-Math.PI / 2);
    this.thinRingGeo.rotateX(-Math.PI / 2);
    this.discGeo.rotateX(-Math.PI / 2);
    this.arcRibbonGeo.rotateX(-Math.PI / 2);
    this.chakraGeo.rotateX(Math.PI / 2);
    this.tornadoRingGeo.rotateX(Math.PI / 2);
  }

  get skyDarkenFactor(): number {
    return this.activeDim;
  }

  /**
   * Fungsi utama VFX Skill aktif untuk semua hero selain Kilat Jaya.
   */
  executeHeroSkillVFX(
    hero: CharacterDefinition,
    origin: THREE.Vector3,
    yaw: number,
    targets: THREE.Vector3[],
    opts?: { radMult?: number; scale?: number },
  ): void {
    if (this.disposed) return;
    const theme = resolveHeroVfxTheme(hero);
    const palette = getPaletteForHero(hero, theme);
    const radMult = opts?.radMult ?? 1;
    const scale = opts?.scale ?? 1;

    switch (theme) {
      case 'api':
        this.spawnFireDragonSlash(origin, yaw, targets, palette, radMult);
        break;
      case 'earth_candi':
        this.spawnSeismicMaceSlam(origin, palette, radMult, scale);
        break;
      case 'water':
        this.spawnRushingTideSlash(origin, yaw, targets, palette, radMult, scale);
        break;
      case 'wind_forest':
        this.spawnWindArrowBarrage(origin, yaw, targets, palette, radMult);
        break;
      case 'shadow':
        this.spawnShadowStepDash(origin, yaw, targets, palette, scale);
        break;
      case 'gold_keraton':
      default:
        this.spawnSuryaCakra(origin, yaw, targets, palette, radMult);
        break;
    }
  }

  /**
   * Fungsi utama VFX Ultimate sinematik (0.25 dtk antisipasi indikator tanah -> dampak utama).
   */
  executeHeroUltimateVFX(
    hero: CharacterDefinition,
    centerPos: THREE.Vector3,
    radius: number,
    onImpact?: () => void,
    opts?: { radMult?: number; scale?: number },
  ): void {
    if (this.disposed) return;
    const theme = resolveHeroVfxTheme(hero);
    const palette = getPaletteForHero(hero, theme);
    const gy = getGroundHeightAt(centerPos.x, centerPos.z);
    const scale = opts?.scale ?? 1;
    const anticipation = 0.25;

    const indicatorGroup = new THREE.Group();
    indicatorGroup.position.set(centerPos.x, gy + 0.14, centerPos.z);
    const ownedIndicatorGeos: THREE.BufferGeometry[] = [];

    const outerMat = new THREE.MeshBasicMaterial({
      color: palette.primary,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const fillMat = new THREE.MeshBasicMaterial({
      color: palette.secondary,
      transparent: true,
      opacity: 0.18,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const pulseMat = new THREE.MeshBasicMaterial({
      color: palette.highlight,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const outerRing = new THREE.Mesh(this.thinRingGeo, outerMat);
    outerRing.scale.setScalar(radius);
    indicatorGroup.add(outerRing);

    const fillDisc = new THREE.Mesh(this.discGeo, fillMat);
    fillDisc.position.y = -0.02;
    fillDisc.scale.setScalar(radius);
    indicatorGroup.add(fillDisc);

    const pulseRing = new THREE.Mesh(this.ringGeo, pulseMat);
    pulseRing.position.y = 0.02;
    pulseRing.scale.setScalar(radius * 0.25);
    indicatorGroup.add(pulseRing);

    // Ornamen retakan bumi untuk Earth/Candi atau mandala garis untuk Keraton Emas
    if (theme === 'earth_candi' || theme === 'gold_keraton') {
      const spokeCount = theme === 'gold_keraton' ? 8 : 6;
      for (let i = 0; i < spokeCount; i++) {
        const a = (i / spokeCount) * Math.PI * 2;
        const spoke = new THREE.Mesh(this.crackGeo, pulseMat);
        spoke.scale.set(theme === 'gold_keraton' ? 0.55 : 1.0, 1, radius * 0.85);
        spoke.position.set(Math.cos(a) * radius * 0.44, 0.01, Math.sin(a) * radius * 0.44);
        spoke.rotation.y = -a + Math.PI / 2;
        indicatorGroup.add(spoke);
      }
    }

    this.scene.add(indicatorGroup);
    this.pendingUlts.push({
      hero,
      theme,
      palette,
      center: new THREE.Vector3(centerPos.x, gy, centerPos.z),
      groundY: gy,
      radius,
      scale,
      elapsed: 0,
      anticipation,
      sparkTimer: 0,
      indicatorGroup,
      outerMat,
      fillMat,
      pulseRing,
      pulseMat,
      ownedIndicatorGeos,
      onImpact,
    });
  }

  /** Hentikan dan bersihkan semua ulti tertunda saat respawn/mati */
  clearPending(): void {
    for (const p of this.pendingUlts) {
      this.disposePendingIndicator(p);
    }
    this.pendingUlts = [];
  }

  update(dt: number, clockTime: number): void {
    if (this.disposed) return;

    // 1. Update indikator antisipasi 0.25 dtk & eksekusi dampak saat siap
    let maxDimTarget = 0;
    for (let i = this.pendingUlts.length - 1; i >= 0; i--) {
      const u = this.pendingUlts[i];
      u.elapsed += dt;
      maxDimTarget = Math.max(maxDimTarget, u.palette.darkenArena);
      const p = Math.min(1, u.elapsed / Math.max(0.05, u.anticipation));
      const blink = Math.sin(clockTime * 54 + i) > 0 ? 1 : 0.45;
      u.outerMat.opacity = 0.94 * blink;
      u.fillMat.opacity = 0.14 + p * 0.24 * blink;
      u.pulseRing.scale.setScalar(THREE.MathUtils.lerp(u.radius * 0.22, u.radius * 0.99, p));
      u.pulseMat.opacity = 0.92;
      if (u.theme === 'gold_keraton' || u.theme === 'water') {
        u.indicatorGroup.rotation.y += dt * 2.8;
      }

      u.sparkTimer -= dt;
      if (u.sparkTimer <= 0) {
        u.sparkTimer = 0.08;
        const a = Math.random() * Math.PI * 2;
        const r = u.radius * (0.4 + Math.random() * 0.55);
        this.spawnSparkBurst(
          new THREE.Vector3(u.center.x + Math.cos(a) * r, u.groundY, u.center.z + Math.sin(a) * r),
          3,
          5.2,
          u.palette.highlight,
          0.22,
          0.25,
          -4,
        );
      }

      if (u.elapsed >= u.anticipation) {
        this.disposePendingIndicator(u);
        this.pendingUlts.splice(i, 1);
        this.triggerUltimateImpact(u);
        u.onImpact?.();
      }
    }

    const dimSpeed = maxDimTarget > this.activeDim ? 14 : 4.2;
    this.activeDim = THREE.MathUtils.damp(this.activeDim, maxDimTarget, dimSpeed, dt);
    if (this.activeDim < 0.004 && maxDimTarget === 0) this.activeDim = 0;

    // 2. Update seluruh efek aktif sementara
    for (let i = this.activeFx.length - 1; i >= 0; i--) {
      const fx = this.activeFx[i];
      fx.life -= dt;
      if (fx.life <= 0) {
        this.disposeDynamicFx(fx);
        this.activeFx.splice(i, 1);
        continue;
      }
      const ratio = fx.life / fx.maxLife;
      const t = 1 - ratio;
      fx.update(t, dt, ratio);
      if (fx.flashLight && fx.flashPeak) {
        const fr = Math.max(0, (ratio - 0.12) / 0.88);
        fx.flashLight.intensity = fx.flashPeak * fr * fr;
      }
    }
  }

  private triggerUltimateImpact(u: PendingUltimate): void {
    switch (u.theme) {
      case 'api':
        this.spawnMerapiEruptionUlt(u.center, u.groundY, u.radius, u.palette);
        break;
      case 'earth_candi':
        this.spawnCandiCollapseUlt(u.center, u.groundY, u.radius, u.palette);
        break;
      case 'water':
        this.spawnTsunamiVortexUlt(u.center, u.groundY, u.radius, u.palette);
        break;
      case 'wind_forest':
        this.spawnForestTyphoonUlt(u.center, u.groundY, u.radius, u.palette);
        break;
      case 'shadow':
        this.spawnShadowEclipseUlt(u.center, u.groundY, u.radius, u.palette, u.scale);
        break;
      case 'gold_keraton':
      default:
        this.spawnKeratonLightPillarUlt(u.center, u.groundY, u.radius, u.palette);
        break;
    }
  }

  // ==================== 1. API / BARA (Raden Agni) ====================

  private spawnFireDragonSlash(
    origin: THREE.Vector3,
    yaw: number,
    targets: THREE.Vector3[],
    pal: ThemePalette,
    radMult: number,
  ): void {
    const gy = getGroundHeightAt(origin.x, origin.z);
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);

    // Pita tebasan lidah api melengkung + bola gelombang api menyapu ke depan
    const group = new THREE.Group();
    const arcMat = this.makeAddMat(pal.primary, 0.94);
    const coreMat = this.makeAddMat(pal.highlight, 0.92);
    const outerMat = this.makeAddMat(pal.secondary, 0.78);

    const arcA = new THREE.Mesh(this.arcRibbonGeo, arcMat);
    arcA.position.set(origin.x + fx * 1.4, gy + 1.15, origin.z + fz * 1.4);
    arcA.rotation.y = yaw;
    arcA.scale.setScalar(3.4 * radMult);
    group.add(arcA);

    const arcB = new THREE.Mesh(this.arcRibbonGeo, coreMat);
    arcB.position.set(origin.x + fx * 1.6, gy + 1.25, origin.z + fz * 1.6);
    arcB.rotation.set(0.28, yaw, 0);
    arcB.scale.setScalar(2.6 * radMult);
    group.add(arcB);

    const fireBall = new THREE.Mesh(this.sphereGeo, outerMat);
    fireBall.position.set(origin.x + fx * 1.8, gy + 1.1, origin.z + fz * 1.8);
    fireBall.scale.setScalar(1.35 * radMult);
    group.add(fireBall);

    const light = new THREE.PointLight(pal.lightColor, 18, 16, 1.8);
    light.position.set(origin.x + fx * 2.2, gy + 1.6, origin.z + fz * 2.2);
    group.add(light);

    this.pushFx({
      group,
      ownedGeometries: [],
      ownedMaterials: [arcMat, coreMat, outerMat],
      life: 0.42,
      maxLife: 0.42,
      flashLight: light,
      flashPeak: 18,
      update: (t, dt, ratio) => {
        const push = t * 6.8 * radMult;
        arcA.scale.setScalar((3.4 + t * 4.4) * radMult);
        arcA.position.set(origin.x + fx * (1.4 + push * 0.45), gy + 1.15, origin.z + fz * (1.4 + push * 0.45));
        arcA.rotation.y += dt * 5.2;
        arcB.scale.setScalar((2.6 + t * 3.8) * radMult);
        arcB.rotation.y -= dt * 6.0;
        fireBall.position.set(origin.x + fx * (1.8 + push), gy + 1.1 + Math.sin(t * Math.PI) * 0.5, origin.z + fz * (1.8 + push));
        fireBall.scale.setScalar((1.35 + t * 1.4) * radMult * (0.5 + ratio * 0.5));
        arcMat.opacity = ratio * 0.94;
        coreMat.opacity = ratio * 0.92;
        outerMat.opacity = ratio * 0.78;
      },
    });

    this.spawnShockwaveRing(origin, gy, pal.primary, 0.7, 6.8 * radMult, 0.36);
    this.spawnSparkBurst(origin, 14, 12.5, pal.secondary, 0.42, 1.0, 4);
    for (const tp of targets.slice(0, 4)) {
      this.spawnSparkBurst(tp, 7, 9.5, pal.highlight, 0.32, 0.95, 6);
    }
  }

  private spawnMerapiEruptionUlt(
    center: THREE.Vector3,
    gy: number,
    radius: number,
    pal: ThemePalette,
  ): void {
    const group = new THREE.Group();
    const magmaMat = this.makeAddMat(pal.primary, 0.95);
    const goldMat = this.makeAddMat(pal.secondary, 0.9);
    const coreMat = this.makeAddMat(pal.highlight, 0.96);

    // 7 pilar semburan magma di dalam radius
    const pillars: { mesh: THREE.Mesh; maxH: number; delay: number }[] = [];
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.25;
      const r = i === 0 ? 0 : radius * (0.36 + (i % 2) * 0.34);
      const px = center.x + Math.cos(a) * r;
      const pz = center.z + Math.sin(a) * r;
      const pgy = getGroundHeightAt(px, pz);
      const m = new THREE.Mesh(this.pillarGeo, i % 2 === 0 ? magmaMat : goldMat);
      const maxH = i === 0 ? 11.5 : 6.8 + (i % 3) * 1.6;
      m.position.set(px, pgy, pz);
      m.scale.set(i === 0 ? 1.55 : 0.95, 0.1, i === 0 ? 1.55 : 0.95);
      group.add(m);
      pillars.push({ mesh: m, maxH, delay: i * 0.025 });
    }

    // 5 meteor bara api jatuh dari langit (y = 20 -> tanah)
    const meteors: { mesh: THREE.Mesh; start: THREE.Vector3; end: THREE.Vector3 }[] = [];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.5;
      const r = radius * (0.2 + Math.random() * 0.62);
      const ex = center.x + Math.cos(a) * r;
      const ez = center.z + Math.sin(a) * r;
      const egy = getGroundHeightAt(ex, ez);
      const start = new THREE.Vector3(ex + 5.5, egy + 20, ez - 3.2);
      const end = new THREE.Vector3(ex, egy + 0.3, ez);
      const meteor = new THREE.Mesh(this.sphereGeo, i === 0 ? coreMat : magmaMat);
      meteor.position.copy(start);
      meteor.scale.setScalar(1.35);
      group.add(meteor);
      meteors.push({ mesh: meteor, start, end });
    }

    const light = new THREE.PointLight(pal.lightColor, 46, Math.max(28, radius * 2.6), 1.8);
    light.position.set(center.x, gy + 4.5, center.z);
    group.add(light);

    this.pushFx({
      group,
      ownedGeometries: [],
      ownedMaterials: [magmaMat, goldMat, coreMat],
      life: 0.56,
      maxLife: 0.56,
      flashLight: light,
      flashPeak: 46,
      update: (t, _dt, ratio) => {
        for (const pl of pillars) {
          const lt = Math.max(0, Math.min(1, (t - pl.delay) / 0.85));
          const h = lt < 0.25 ? (lt / 0.25) * pl.maxH : pl.maxH * (1 - (lt - 0.25) / 0.75 * 0.55);
          pl.mesh.scale.y = Math.max(0.1, h);
          pl.mesh.position.y = gy + h * 0.45;
        }
        for (const mt of meteors) {
          const mtT = Math.min(1, t / 0.38);
          mt.mesh.position.lerpVectors(mt.start, mt.end, mtT * mtT);
          const sc = mtT < 1 ? 1.35 : 1.35 * (1 + (t - 0.38) * 3.0) * Math.max(0.05, ratio);
          mt.mesh.scale.setScalar(sc);
        }
        magmaMat.opacity = ratio * 0.95;
        goldMat.opacity = ratio * 0.9;
        coreMat.opacity = ratio * 0.96;
      },
    });

    this.spawnShockwaveRing(center, gy, pal.primary, 0.9, radius * 1.16, 0.52);
    this.spawnShockwaveRing(center, gy, pal.secondary, 0.6, radius * 0.86, 0.42, true);
    this.spawnSparkBurst(center, 22, 16, pal.secondary, 0.5, 0.8, 10);
    this.spawnSparkBurst(center, 12, 13, pal.highlight, 0.4, 1.2, 6);
  }

  // ==================== 2. RAKSASA / BUMI / CANDI ====================

  private spawnSeismicMaceSlam(
    origin: THREE.Vector3,
    pal: ThemePalette,
    radMult: number,
    scale: number,
  ): void {
    const gy = getGroundHeightAt(origin.x, origin.z);
    const group = new THREE.Group();
    const crackMat = this.makeAddMat(pal.primary, 0.95);
    const dustMat = this.makeAddMat(pal.highlight, 0.65);

    const cracks: THREE.Mesh[] = [];
    const maxLen = 6.2 * radMult * Math.min(1.4, Math.sqrt(scale));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
      const c = new THREE.Mesh(this.crackGeo, i % 2 === 0 ? crackMat : dustMat);
      c.position.set(origin.x + Math.cos(a) * 1.1, gy + 0.14, origin.z + Math.sin(a) * 1.1);
      c.rotation.y = -a + Math.PI / 2;
      c.scale.set(1.15, 1, 0.5);
      group.add(c);
      cracks.push(c);
    }

    const light = new THREE.PointLight(pal.lightColor, 20, 18, 1.9);
    light.position.set(origin.x, gy + 1.8, origin.z);
    group.add(light);

    this.pushFx({
      group,
      ownedGeometries: [],
      ownedMaterials: [crackMat, dustMat],
      life: 0.48,
      maxLife: 0.48,
      flashLight: light,
      flashPeak: 20,
      update: (t, _dt, ratio) => {
        const ease = 1 - Math.pow(1 - t, 3);
        for (let i = 0; i < cracks.length; i++) {
          cracks[i].scale.z = 0.5 + maxLen * ease;
        }
        crackMat.opacity = ratio * 0.95;
        dustMat.opacity = ratio * 0.65;
      },
    });

    this.spawnShockwaveRing(origin, gy, pal.primary, 0.6, maxLen * 1.05, 0.42);
    this.spawnSparkBurst(origin, 14, 10.5, pal.highlight, 0.44, 0.35, 18);
  }

  private spawnCandiCollapseUlt(
    center: THREE.Vector3,
    gy: number,
    radius: number,
    pal: ThemePalette,
  ): void {
    const group = new THREE.Group();
    const brickMat = new THREE.MeshStandardMaterial({
      color: 0x8d4430,
      emissive: pal.secondary,
      emissiveIntensity: 0.4,
      roughness: 0.85,
      metalness: 0.1,
      transparent: true,
      opacity: 1,
    });
    const goldCrackMat = this.makeAddMat(pal.primary, 0.95);

    const boulders: { mesh: THREE.Mesh; startY: number; endY: number; rot: number }[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      const r = i === 0 ? 0.6 : radius * (0.35 + (i % 2) * 0.34);
      const bx = center.x + Math.cos(a) * r;
      const bz = center.z + Math.sin(a) * r;
      const bgy = getGroundHeightAt(bx, bz);
      const bm = new THREE.Mesh(this.boulderGeo, brickMat);
      const sc = i === 0 ? 2.4 : 1.35 + (i % 3) * 0.35;
      const startY = bgy + 16 + i * 1.8;
      bm.position.set(bx, startY, bz);
      bm.scale.set(sc * 1.1, sc, sc);
      group.add(bm);
      boulders.push({ mesh: bm, startY, endY: bgy + sc * 0.42, rot: (i % 2 === 0 ? 1 : -1) * 3.8 });
    }

    const cracks: THREE.Mesh[] = [];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const cm = new THREE.Mesh(this.crackGeo, goldCrackMat);
      cm.position.set(center.x + Math.cos(a) * 1.2, gy + 0.14, center.z + Math.sin(a) * 1.2);
      cm.rotation.y = -a + Math.PI / 2;
      cm.scale.set(1.4, 1, 0.8);
      group.add(cm);
      cracks.push(cm);
    }

    const light = new THREE.PointLight(pal.lightColor, 38, Math.max(26, radius * 2.4), 1.8);
    light.position.set(center.x, gy + 3.5, center.z);
    group.add(light);

    this.pushFx({
      group,
      ownedGeometries: [],
      ownedMaterials: [brickMat, goldCrackMat],
      life: 0.6,
      maxLife: 0.6,
      flashLight: light,
      flashPeak: 38,
      update: (t, dt, ratio) => {
        const dropT = Math.min(1, t / 0.34);
        const dropEase = dropT * dropT;
        for (const b of boulders) {
          b.mesh.position.y = THREE.MathUtils.lerp(b.startY, b.endY, dropEase);
          if (dropT < 1) {
            b.mesh.rotation.x += b.rot * dt;
            b.mesh.rotation.z += b.rot * 0.6 * dt;
          }
        }
        const crackEase = Math.min(1, t / 0.45);
        for (const c of cracks) {
          c.scale.z = 0.8 + radius * 1.02 * crackEase;
        }
        const fade = ratio < 0.45 ? ratio / 0.45 : 1;
        brickMat.opacity = fade;
        goldCrackMat.opacity = ratio * 0.95;
      },
    });

    this.spawnShockwaveRing(center, gy, pal.primary, 0.9, radius * 1.15, 0.55);
    this.spawnShockwaveRing(center, gy, pal.highlight, 0.5, radius * 0.82, 0.44, true);
    this.spawnSparkBurst(center, 22, 14.5, pal.highlight, 0.5, 0.5, 16);
  }

  // ==================== 3. AIR / SAMUDRA (Sari Tirta) ====================

  private spawnRushingTideSlash(
    origin: THREE.Vector3,
    yaw: number,
    targets: THREE.Vector3[],
    pal: ThemePalette,
    radMult: number,
    scale: number,
  ): void {
    const gy = getGroundHeightAt(origin.x, origin.z);
    const group = new THREE.Group();
    const ribbonMat = this.makeAddMat(pal.secondary, 0.9);
    const foamMat = this.makeAddMat(pal.highlight, 0.85);

    const ringA = new THREE.Mesh(this.arcRibbonGeo, ribbonMat);
    ringA.position.set(origin.x, gy + 1.05, origin.z);
    ringA.rotation.y = yaw;
    ringA.scale.setScalar(3.6 * radMult);
    group.add(ringA);

    const ringB = new THREE.Mesh(this.arcRibbonGeo, foamMat);
    ringB.position.set(origin.x, gy + 1.28, origin.z);
    ringB.rotation.set(0.24, yaw + Math.PI, 0);
    ringB.scale.setScalar(2.8 * radMult);
    group.add(ringB);

    const light = new THREE.PointLight(pal.lightColor, 16, 15, 1.8);
    light.position.set(origin.x, gy + 1.6, origin.z);
    group.add(light);

    this.pushFx({
      group,
      ownedGeometries: [],
      ownedMaterials: [ribbonMat, foamMat],
      life: 0.42,
      maxLife: 0.42,
      flashLight: light,
      flashPeak: 16,
      update: (t, dt, ratio) => {
        ringA.rotation.y += dt * 11;
        ringA.scale.setScalar((3.6 + t * 3.8) * radMult);
        ringB.rotation.y -= dt * 13;
        ringB.scale.setScalar((2.8 + t * 3.2) * radMult);
        ribbonMat.opacity = ratio * 0.9;
        foamMat.opacity = ratio * 0.85;
      },
    });

    this.spawnAfterimage(origin, yaw, pal.secondary, pal.highlight, scale, 0.34);
    this.spawnShockwaveRing(origin, gy, pal.secondary, 0.6, 6.2 * radMult, 0.38);
    this.spawnSparkBurst(origin, 14, 10.5, pal.highlight, 0.4, 0.9, 10);
    for (const tp of targets.slice(0, 3)) {
      this.spawnSparkBurst(tp, 6, 8.5, pal.secondary, 0.32, 0.85, 8);
    }
  }

  private spawnTsunamiVortexUlt(
    center: THREE.Vector3,
    gy: number,
    radius: number,
    pal: ThemePalette,
  ): void {
    const group = new THREE.Group();
    const waterMat = this.makeAddMat(pal.primary, 0.82);
    const foamMat = this.makeAddMat(pal.highlight, 0.88);

    // 4 cincin pusaran air berputar + 6 pilar semburan ombak
    const whorls: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      const wm = new THREE.Mesh(this.tornadoRingGeo, i % 2 === 0 ? waterMat : foamMat);
      wm.position.set(center.x, gy + 0.5 + i * 1.15, center.z);
      wm.scale.setScalar(radius * (0.42 + i * 0.16));
      group.add(wm);
      whorls.push(wm);
    }

    const spouts: { mesh: THREE.Mesh; baseAngle: number; r: number }[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const r = radius * 0.58;
      const sm = new THREE.Mesh(this.pillarGeo, i % 2 === 0 ? waterMat : foamMat);
      sm.position.set(center.x + Math.cos(a) * r, gy + 2.5, center.z + Math.sin(a) * r);
      sm.scale.set(0.95, 6.2, 0.95);
      group.add(sm);
      spouts.push({ mesh: sm, baseAngle: a, r });
    }

    const light = new THREE.PointLight(pal.lightColor, 34, Math.max(26, radius * 2.4), 1.8);
    light.position.set(center.x, gy + 4.0, center.z);
    group.add(light);

    this.pushFx({
      group,
      ownedGeometries: [],
      ownedMaterials: [waterMat, foamMat],
      life: 0.58,
      maxLife: 0.58,
      flashLight: light,
      flashPeak: 34,
      update: (t, _dt, ratio) => {
        for (let i = 0; i < whorls.length; i++) {
          const w = whorls[i];
          w.position.y = gy + 0.5 + i * 1.15 + t * 2.8;
          w.rotation.z = t * (8 + i * 2.2);
          w.scale.setScalar(radius * (0.42 + i * 0.16) * (1 + t * 0.35));
        }
        for (const sp of spouts) {
          const ang = sp.baseAngle + t * 5.2;
          sp.mesh.position.x = center.x + Math.cos(ang) * sp.r * (1 + t * 0.3);
          sp.mesh.position.z = center.z + Math.sin(ang) * sp.r * (1 + t * 0.3);
          const h = t < 0.35 ? (t / 0.35) * 9.5 : 9.5 * Math.max(0.15, ratio * 1.4);
          sp.mesh.scale.y = h;
          sp.mesh.position.y = gy + h * 0.45;
        }
        waterMat.opacity = ratio * 0.82;
        foamMat.opacity = ratio * 0.88;
      },
    });

    this.spawnShockwaveRing(center, gy, pal.secondary, 0.8, radius * 1.18, 0.52);
    this.spawnSparkBurst(center, 22, 14.5, pal.highlight, 0.5, 1.0, 12);
  }

  // ==================== 4. ANGIN / HUTAN / DAUN ====================

  private spawnWindArrowBarrage(
    origin: THREE.Vector3,
    yaw: number,
    targets: THREE.Vector3[],
    pal: ThemePalette,
    radMult: number,
  ): void {
    const start = origin.clone();
    start.y += 1.25;
    const endTargets =
      targets.length > 0
        ? targets.slice(0, 6)
        : [
            new THREE.Vector3(
              origin.x + Math.sin(yaw) * 8.5 * radMult,
              origin.y + 1.0,
              origin.z + Math.cos(yaw) * 8.5 * radMult,
            ),
            new THREE.Vector3(
              origin.x + Math.sin(yaw + 0.28) * 7.8 * radMult,
              origin.y + 1.1,
              origin.z + Math.cos(yaw + 0.28) * 7.8 * radMult,
            ),
            new THREE.Vector3(
              origin.x + Math.sin(yaw - 0.28) * 7.8 * radMult,
              origin.y + 1.1,
              origin.z + Math.cos(yaw - 0.28) * 7.8 * radMult,
            ),
          ];

    const group = new THREE.Group();
    const matA = this.makeAddMat(pal.primary, 0.94);
    const matB = this.makeAddMat(pal.highlight, 0.95);
    const streaks: { mesh: THREE.Mesh; from: THREE.Vector3; to: THREE.Vector3; delay: number }[] = [];

    for (let i = 0; i < endTargets.length; i++) {
      const to = endTargets[i].clone();
      to.y += 1.05;
      const from = start.clone();
      from.x += (Math.random() - 0.5) * 0.8;
      from.z += (Math.random() - 0.5) * 0.8;

      _dir.subVectors(to, from);
      const len = Math.max(0.5, _dir.length());
      _dir.normalize();
      _quat.setFromUnitVectors(_up, _dir);

      const m = new THREE.Mesh(this.segCylGeo, i % 2 === 0 ? matA : matB);
      m.position.copy(from);
      m.quaternion.copy(_quat);
      m.scale.set(0.14, Math.min(len, 2.8), 0.14);
      group.add(m);
      streaks.push({ mesh: m, from, to, delay: i * 0.04 });
      this.spawnSparkBurst(endTargets[i], 6, 9, pal.secondary, 0.28, 1.0, 4);
    }

    this.pushFx({
      group,
      ownedGeometries: [],
      ownedMaterials: [matA, matB],
      life: 0.36,
      maxLife: 0.36,
      update: (t, _dt, ratio) => {
        for (const s of streaks) {
          const lt = Math.max(0, Math.min(1, (t - s.delay) / 0.55));
          _mid.lerpVectors(s.from, s.to, lt);
          s.mesh.position.copy(_mid);
          s.mesh.scale.set(0.14 * (0.4 + ratio * 0.6), 2.4 * (1 - lt * 0.25), 0.14 * (0.4 + ratio * 0.6));
        }
        matA.opacity = ratio * 0.94;
        matB.opacity = ratio * 0.95;
      },
    });

    this.spawnShockwaveRing(origin, getGroundHeightAt(origin.x, origin.z), pal.secondary, 0.5, 5.4 * radMult, 0.32, true);
  }

  private spawnForestTyphoonUlt(
    center: THREE.Vector3,
    gy: number,
    radius: number,
    pal: ThemePalette,
  ): void {
    const group = new THREE.Group();
    const matA = this.makeAddMat(pal.primary, 0.88);
    const matB = this.makeAddMat(pal.highlight, 0.92);

    const bands: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(this.tornadoRingGeo, i % 2 === 0 ? matA : matB);
      m.position.set(center.x, gy + 0.6 + i * 1.4, center.z);
      m.scale.setScalar(radius * (0.28 + i * 0.14));
      group.add(m);
      bands.push(m);
    }

    const leaves: { mesh: THREE.Mesh; angle: number; r: number; h: number }[] = [];
    for (let i = 0; i < 18; i++) {
      const lm = new THREE.Mesh(this.shardGeo, i % 2 === 0 ? matA : matB);
      const a = (i / 18) * Math.PI * 2;
      const r = radius * (0.25 + (i % 4) * 0.2);
      const h = (i % 6) * 1.3;
      lm.position.set(center.x + Math.cos(a) * r, gy + 0.6 + h, center.z + Math.sin(a) * r);
      group.add(lm);
      leaves.push({ mesh: lm, angle: a, r, h });
    }

    const light = new THREE.PointLight(pal.lightColor, 32, Math.max(24, radius * 2.2), 1.8);
    light.position.set(center.x, gy + 4.8, center.z);
    group.add(light);

    this.pushFx({
      group,
      ownedGeometries: [],
      ownedMaterials: [matA, matB],
      life: 0.56,
      maxLife: 0.56,
      flashLight: light,
      flashPeak: 32,
      update: (t, _dt, ratio) => {
        const burst = t > 0.72 ? (t - 0.72) / 0.28 : 0;
        for (let i = 0; i < bands.length; i++) {
          const b = bands[i];
          b.rotation.z = t * (12 + i * 1.5);
          b.position.y = gy + 0.6 + i * 1.4 + t * 2.6;
          b.scale.setScalar(radius * (0.28 + i * 0.14) * (1 + burst * 0.65));
        }
        for (const l of leaves) {
          const ang = l.angle + t * 11;
          const curR = l.r * (1 + burst * 0.8);
          l.mesh.position.set(center.x + Math.cos(ang) * curR, gy + 0.6 + l.h + t * 5.2, center.z + Math.sin(ang) * curR);
          l.mesh.rotation.set(t * 9, ang, t * 7);
        }
        matA.opacity = ratio * 0.88;
        matB.opacity = ratio * 0.92;
      },
    });

    this.spawnShockwaveRing(center, gy, pal.secondary, 0.7, radius * 1.16, 0.52);
    this.spawnSparkBurst(center, 18, 13.5, pal.highlight, 0.48, 1.2, -3);
  }

  // ==================== 5. BAYANGAN / MALAM (Karsa Bayangan) ====================

  private spawnShadowStepDash(
    origin: THREE.Vector3,
    yaw: number,
    targets: THREE.Vector3[],
    pal: ThemePalette,
    scale: number,
  ): void {
    const gy = getGroundHeightAt(origin.x, origin.z);
    this.spawnAfterimage(origin, yaw, pal.dark, pal.primary, scale, 0.36);
    this.spawnSparkBurst(origin, 12, 9.5, pal.primary, 0.36, 0.9, -2);
    this.spawnShockwaveRing(origin, gy, pal.primary, 0.5, 4.4, 0.32, true);

    const strikeList = targets.slice(0, 3);
    for (let i = 0; i < strikeList.length; i++) {
      const tp = strikeList[i];
      const ang = Math.atan2(origin.x - tp.x, origin.z - tp.z) + Math.PI;
      const behind = new THREE.Vector3(tp.x + Math.sin(ang) * 1.1, getGroundHeightAt(tp.x, tp.z), tp.z + Math.cos(ang) * 1.1);
      this.spawnAfterimage(behind, ang + Math.PI, pal.dark, pal.secondary, scale, 0.38);
      this.spawnCrossSlash(tp, pal.secondary, pal.highlight);
      this.spawnSparkBurst(tp, 8, 10, pal.highlight, 0.3, 1.0, 2);
    }
  }

  private spawnCrossSlash(pos: THREE.Vector3, colA: number, colB: number): void {
    const group = new THREE.Group();
    const matA = this.makeAddMat(colA, 0.95);
    const matB = this.makeAddMat(colB, 0.92);
    const s1 = new THREE.Mesh(this.segCylGeo, matA);
    const s2 = new THREE.Mesh(this.segCylGeo, matB);
    s1.position.set(pos.x, pos.y + 1.15, pos.z);
    s2.position.set(pos.x, pos.y + 1.15, pos.z);
    s1.rotation.set(0.4, 0, Math.PI / 4);
    s2.rotation.set(-0.4, 0, -Math.PI / 4);
    s1.scale.set(0.14, 3.1, 0.14);
    s2.scale.set(0.12, 3.1, 0.12);
    group.add(s1, s2);

    this.pushFx({
      group,
      ownedGeometries: [],
      ownedMaterials: [matA, matB],
      life: 0.28,
      maxLife: 0.28,
      update: (t, _dt, ratio) => {
        s1.scale.y = 3.1 * (0.85 + t * 0.65);
        s2.scale.y = 3.1 * (0.85 + t * 0.65);
        matA.opacity = ratio * 0.95;
        matB.opacity = ratio * 0.92;
      },
    });
  }

  private spawnShadowEclipseUlt(
    center: THREE.Vector3,
    gy: number,
    radius: number,
    pal: ThemePalette,
    scale: number,
  ): void {
    const group = new THREE.Group();
    const darkMat = this.makeAddMat(pal.primary, 0.85);
    const brightMat = this.makeAddMat(pal.highlight, 0.95);

    // 6 siluet bayangan menyerbu serentak dari pinggir radius ke tengah
    const rushers: { obj: THREE.Group; start: THREE.Vector3; end: THREE.Vector3 }[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const sx = center.x + Math.cos(a) * radius * 0.92;
      const sz = center.z + Math.sin(a) * radius * 0.92;
      const g = this.buildGhostGroup(darkMat, brightMat);
      const start = new THREE.Vector3(sx, getGroundHeightAt(sx, sz), sz);
      const end = new THREE.Vector3(center.x + Math.cos(a) * 0.6, gy, center.z + Math.sin(a) * 0.6);
      g.position.copy(start);
      g.rotation.y = Math.atan2(end.x - start.x, end.z - start.z);
      g.scale.setScalar(scale * 1.15);
      group.add(g);
      rushers.push({ obj: g, start, end });
    }

    const light = new THREE.PointLight(pal.lightColor, 38, Math.max(26, radius * 2.5), 1.8);
    light.position.set(center.x, gy + 3.2, center.z);
    group.add(light);

    this.pushFx({
      group,
      ownedGeometries: [],
      ownedMaterials: [darkMat, brightMat],
      life: 0.5,
      maxLife: 0.5,
      flashLight: light,
      flashPeak: 38,
      update: (t, _dt, ratio) => {
        const dashT = Math.min(1, t / 0.42);
        const ease = dashT * dashT;
        for (const r of rushers) {
          r.obj.position.lerpVectors(r.start, r.end, ease);
        }
        darkMat.opacity = ratio * 0.85;
        brightMat.opacity = ratio * 0.95;
      },
    });

    this.spawnShockwaveRing(center, gy, pal.primary, 0.8, radius * 1.16, 0.48);
    this.spawnShockwaveRing(center, gy, pal.secondary, 0.4, radius * 0.82, 0.36, true);
    this.spawnSparkBurst(center, 22, 15.5, pal.secondary, 0.46, 0.9, 2);
  }

  // ==================== 6. CAHAYA / EMAS / KERATON (Gatot Loha) ====================

  private spawnSuryaCakra(
    origin: THREE.Vector3,
    yaw: number,
    targets: THREE.Vector3[],
    pal: ThemePalette,
    radMult: number,
  ): void {
    const waypoints: THREE.Vector3[] = [];
    if (targets.length > 0) {
      for (const tp of targets.slice(0, 4)) {
        const p = tp.clone();
        p.y += 1.1;
        waypoints.push(p);
      }
    } else {
      waypoints.push(
        new THREE.Vector3(
          origin.x + Math.sin(yaw) * 7.5 * radMult,
          origin.y + 1.15,
          origin.z + Math.cos(yaw) * 7.5 * radMult,
        ),
      );
    }
    const start = origin.clone();
    start.y += 1.15;
    waypoints.unshift(start);
    waypoints.push(start.clone());

    const group = new THREE.Group();
    const goldMat = this.makeAddMat(pal.secondary, 0.95);
    const coreMat = this.makeAddMat(pal.highlight, 0.96);

    const disc = new THREE.Mesh(this.chakraGeo, goldMat);
    disc.position.copy(start);
    disc.scale.setScalar(1.35 * radMult);
    group.add(disc);

    const inner = new THREE.Mesh(this.discGeo, coreMat);
    inner.position.copy(start);
    inner.scale.setScalar(0.55 * radMult);
    group.add(inner);

    const light = new THREE.PointLight(pal.lightColor, 20, 14, 1.8);
    light.position.copy(start);
    group.add(light);

    const segCount = waypoints.length - 1;
    this.pushFx({
      group,
      ownedGeometries: [],
      ownedMaterials: [goldMat, coreMat],
      life: 0.48,
      maxLife: 0.48,
      flashLight: light,
      flashPeak: 20,
      update: (t, dt, ratio) => {
        const scaled = t * segCount;
        const idx = Math.min(segCount - 1, Math.floor(scaled));
        const localT = scaled - idx;
        _mid.lerpVectors(waypoints[idx], waypoints[idx + 1], localT);
        disc.position.copy(_mid);
        inner.position.copy(_mid);
        light.position.copy(_mid);
        disc.rotation.z += dt * 20;
        goldMat.opacity = ratio * 0.95;
        coreMat.opacity = ratio * 0.96;
      },
    });

    for (const tp of targets.slice(0, 4)) {
      this.spawnSparkBurst(tp, 7, 10, pal.secondary, 0.34, 1.0, 4);
    }
    this.spawnShockwaveRing(origin, getGroundHeightAt(origin.x, origin.z), pal.primary, 0.5, 5.2 * radMult, 0.34, true);
  }

  private spawnKeratonLightPillarUlt(
    center: THREE.Vector3,
    gy: number,
    radius: number,
    pal: ThemePalette,
  ): void {
    const group = new THREE.Group();
    const beamMat = this.makeAddMat(pal.secondary, 0.72);
    const coreMat = this.makeAddMat(pal.highlight, 0.94);

    // Pilar cahaya matahari raksasa turun dari langit (y = 26 -> tanah)
    const outerBeam = new THREE.Mesh(this.beamGeo, beamMat);
    outerBeam.position.set(center.x, gy + 13, center.z);
    outerBeam.scale.set(radius * 0.68, 26, radius * 0.68);
    group.add(outerBeam);

    const innerBeam = new THREE.Mesh(this.beamGeo, coreMat);
    innerBeam.position.set(center.x, gy + 13, center.z);
    innerBeam.scale.set(radius * 0.3, 26, radius * 0.3);
    group.add(innerBeam);

    const halo = new THREE.Mesh(this.tornadoRingGeo, coreMat);
    halo.position.set(center.x, gy + 1.2, center.z);
    halo.scale.setScalar(radius * 0.75);
    group.add(halo);

    const light = new THREE.PointLight(pal.lightColor, 50, Math.max(30, radius * 2.8), 1.8);
    light.position.set(center.x, gy + 5.5, center.z);
    group.add(light);

    this.pushFx({
      group,
      ownedGeometries: [],
      ownedMaterials: [beamMat, coreMat],
      life: 0.58,
      maxLife: 0.58,
      flashLight: light,
      flashPeak: 50,
      update: (t, _dt, ratio) => {
        const w = (1 + t * 0.35) * (0.45 + ratio * 0.55);
        outerBeam.scale.set(radius * 0.68 * w, 26, radius * 0.68 * w);
        innerBeam.scale.set(radius * 0.3 * w, 26, radius * 0.3 * w);
        halo.position.y = gy + 1.2 + t * 6.5;
        halo.scale.setScalar(radius * (0.75 + t * 0.42));
        beamMat.opacity = ratio * 0.72;
        coreMat.opacity = ratio * 0.94;
      },
    });

    this.spawnShockwaveRing(center, gy, pal.primary, 0.8, radius * 1.18, 0.52);
    this.spawnShockwaveRing(center, gy, pal.highlight, 0.5, radius * 0.86, 0.42, true);
    this.spawnSparkBurst(center, 22, 15.5, pal.highlight, 0.48, 1.0, -4);
  }

  // ==================== Helper Primitif Ringan ====================

  private makeAddMat(color: number, opacity: number): THREE.MeshBasicMaterial {
    return new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
  }

  private buildGhostGroup(primaryMat: THREE.Material, secondaryMat: THREE.Material): THREE.Group {
    const g = new THREE.Group();
    const torso = new THREE.Mesh(this.ghostTorsoGeo, primaryMat);
    torso.position.set(0, 1.02, 0.06);
    torso.rotation.x = 0.24;
    g.add(torso);

    const head = new THREE.Mesh(this.ghostHeadGeo, primaryMat);
    head.position.set(0, 1.62, 0.14);
    g.add(head);

    const legL = new THREE.Mesh(this.ghostLimbGeo, secondaryMat);
    legL.position.set(0.18, 0.36, 0.16);
    legL.rotation.x = -0.32;
    g.add(legL);

    const legR = new THREE.Mesh(this.ghostLimbGeo, secondaryMat);
    legR.position.set(-0.18, 0.36, -0.18);
    legR.rotation.x = 0.36;
    g.add(legR);

    const armL = new THREE.Mesh(this.ghostLimbGeo, secondaryMat);
    armL.position.set(0.42, 1.08, 0.24);
    armL.rotation.set(-0.95, 0, -0.25);
    g.add(armL);

    const armR = new THREE.Mesh(this.ghostLimbGeo, primaryMat);
    armR.position.set(-0.44, 1.04, -0.18);
    armR.rotation.set(0.85, 0, 0.28);
    g.add(armR);

    const sash = new THREE.Mesh(this.ghostSashGeo, secondaryMat);
    sash.position.set(0, 1.18, -0.24);
    sash.rotation.x = 0.65;
    g.add(sash);
    return g;
  }

  private spawnAfterimage(
    pos: THREE.Vector3,
    yaw: number,
    primaryColor: number,
    secondaryColor: number,
    scale = 1,
    duration = 0.34,
  ): void {
    const pMat = this.makeAddMat(primaryColor, 0.62);
    const sMat = this.makeAddMat(secondaryColor, 0.48);
    const group = this.buildGhostGroup(pMat, sMat);
    group.position.copy(pos);
    group.rotation.y = yaw;
    group.scale.setScalar(scale);

    this.pushFx({
      group,
      ownedGeometries: [],
      ownedMaterials: [pMat, sMat],
      life: duration,
      maxLife: duration,
      update: (_t, _dt, ratio) => {
        const e = ratio * ratio;
        pMat.opacity = 0.62 * e;
        sMat.opacity = 0.48 * e;
      },
    });
  }

  private spawnShockwaveRing(
    pos: THREE.Vector3,
    groundY: number,
    colorHex: number,
    startScale: number,
    endScale: number,
    duration = 0.42,
    thin = false,
  ): void {
    const mat = this.makeAddMat(colorHex, 0.92);
    const mesh = new THREE.Mesh(thin ? this.thinRingGeo : this.ringGeo, mat);
    mesh.position.set(pos.x, groundY + 0.14, pos.z);
    mesh.scale.setScalar(startScale);
    const group = new THREE.Group();
    group.add(mesh);

    this.pushFx({
      group,
      ownedGeometries: [],
      ownedMaterials: [mat],
      life: duration,
      maxLife: duration,
      update: (t, _dt, ratio) => {
        const easeOut = 1 - Math.pow(1 - t, 3);
        mesh.scale.setScalar(THREE.MathUtils.lerp(startScale, endScale, easeOut));
        mat.opacity = ratio * 0.92;
      },
    });
  }

  private spawnSparkBurst(
    pos: THREE.Vector3,
    count: number,
    speed: number,
    colorHex: number,
    duration: number,
    yOffset = 0.9,
    gravity = 14,
  ): void {
    const group = new THREE.Group();
    const mat = this.makeAddMat(colorHex, 1);
    const shards: SparkItem[] = [];
    const baseGy = getGroundHeightAt(pos.x, pos.z) + 0.08;

    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.shardGeo, mat);
      m.position.set(pos.x, pos.y + yOffset, pos.z);
      const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
      const spd = speed * (0.5 + Math.random() * 0.75);
      const vy = (Math.random() * 0.75 + 0.25) * speed * 0.5;
      const vel = new THREE.Vector3(Math.cos(ang) * spd, vy, Math.sin(ang) * spd);
      m.lookAt(m.position.x + vel.x, m.position.y + vel.y, m.position.z + vel.z);
      group.add(m);
      shards.push({ mesh: m, vel, groundY: baseGy, gravity, spin: (Math.random() - 0.5) * 8 });
    }

    this.pushFx({
      group,
      ownedGeometries: [],
      ownedMaterials: [mat],
      life: duration,
      maxLife: duration,
      update: (_t, dt, ratio) => {
        mat.opacity = ratio;
        for (const s of shards) {
          s.vel.y -= s.gravity * dt;
          s.mesh.position.addScaledVector(s.vel, dt);
          if (s.mesh.position.y < s.groundY) {
            s.mesh.position.y = s.groundY;
            s.vel.y = Math.abs(s.vel.y) * 0.35;
          }
          s.mesh.scale.set(ratio, ratio, 0.45 + ratio * 0.75);
        }
      },
    });
  }

  private pushFx(fx: DynamicFx): void {
    // Batasi maksimal 28 efek aktif sekaligus demi RAM 6 GB & FPS stabil di HP
    if (this.activeFx.length >= 28) {
      this.disposeDynamicFx(this.activeFx.shift()!);
    }
    this.scene.add(fx.group);
    this.activeFx.push(fx);
  }

  private disposePendingIndicator(u: PendingUltimate): void {
    this.scene.remove(u.indicatorGroup);
    u.outerMat.dispose();
    u.fillMat.dispose();
    u.pulseMat.dispose();
    for (const g of u.ownedIndicatorGeos) g.dispose();
  }

  private disposeDynamicFx(fx: DynamicFx): void {
    this.scene.remove(fx.group);
    if (fx.flashLight) {
      fx.group.remove(fx.flashLight);
      fx.flashLight.dispose();
    }
    for (const g of fx.ownedGeometries) g.dispose();
    for (const m of fx.ownedMaterials) m.dispose();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clearPending();
    for (const fx of this.activeFx) this.disposeDynamicFx(fx);
    this.activeFx = [];

    this.ringGeo.dispose();
    this.thinRingGeo.dispose();
    this.discGeo.dispose();
    this.arcRibbonGeo.dispose();
    this.segCylGeo.dispose();
    this.pillarGeo.dispose();
    this.beamGeo.dispose();
    this.sphereGeo.dispose();
    this.boulderGeo.dispose();
    this.shardGeo.dispose();
    this.crackGeo.dispose();
    this.chakraGeo.dispose();
    this.tornadoRingGeo.dispose();
    this.ghostTorsoGeo.dispose();
    this.ghostHeadGeo.dispose();
    this.ghostLimbGeo.dispose();
    this.ghostSashGeo.dispose();
  }
}

export function executeHeroSkillVFX(
  manager: HeroSkillVfxManager,
  hero: CharacterDefinition,
  origin: THREE.Vector3,
  yaw: number,
  targets: THREE.Vector3[],
  opts?: { radMult?: number; scale?: number },
): void {
  manager.executeHeroSkillVFX(hero, origin, yaw, targets, opts);
}

export function executeHeroUltimateVFX(
  manager: HeroSkillVfxManager,
  hero: CharacterDefinition,
  centerPos: THREE.Vector3,
  radius: number,
  onImpact?: () => void,
  opts?: { radMult?: number; scale?: number },
): void {
  manager.executeHeroUltimateVFX(hero, centerPos, radius, onImpact, opts);
}
