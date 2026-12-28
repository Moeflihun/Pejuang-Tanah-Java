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
        primary: 0xef4444,
        secondary: 0xf97316,
        highlight: 0xfef08a,
        dark: 0x7c1d0a,
        lightColor: 0xf97316,
        darkenArena: 0.42,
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
  yaw?: number;
  origin?: THREE.Vector3;
  onImpact?: () => void;
  deferImpactCallback?: boolean;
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
  private fireParticleTex: THREE.CanvasTexture;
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

    // Tekstur partikel api radial lembut ringan (64x64) untuk Semburan Bara & bara Susanoo
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(255, 255, 255, 1)');
    g.addColorStop(0.35, 'rgba(255, 224, 150, 0.92)');
    g.addColorStop(0.7, 'rgba(255, 120, 40, 0.45)');
    g.addColorStop(1, 'rgba(255, 40, 10, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    this.fireParticleTex = new THREE.CanvasTexture(c);
    this.fireParticleTex.colorSpace = THREE.SRGBColorSpace;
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
    opts?: { radMult?: number; scale?: number; clonePos?: THREE.Vector3 },
  ): void {
    if (this.disposed) return;
    const theme = resolveHeroVfxTheme(hero);
    const palette = getPaletteForHero(hero, theme);
    const radMult = opts?.radMult ?? 1;
    const scale = opts?.scale ?? 1;

    switch (theme) {
      case 'api':
        this.spawnAgniFireBreath(origin, yaw, targets, palette, radMult, scale);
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
        this.spawnShadowRasenganSlam(origin, yaw, targets, palette, radMult, scale, opts?.clonePos);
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
    opts?: { radMult?: number; scale?: number; yaw?: number; origin?: THREE.Vector3 },
  ): void {
    if (this.disposed) return;
    const theme = resolveHeroVfxTheme(hero);
    const palette = getPaletteForHero(hero, theme);
    const gy = getGroundHeightAt(centerPos.x, centerPos.z);
    const scale = opts?.scale ?? 1;
    const anticipation = theme === 'api' ? 0.35 : 0.25;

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
      yaw: opts?.yaw,
      origin: opts?.origin ? opts.origin.clone() : undefined,
      onImpact,
      deferImpactCallback: theme === 'api',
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
        if (!u.deferImpactCallback) {
          u.onImpact?.();
        }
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
        this.spawnSusanooMerapiUlt(u);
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

  // ==================== 1. API / BARA (Raden Agni — Gaya Madara / Merapi) ====================

  /**
   * Jurus / Skill: "Semburan Bara Merapi" (Katon: Semburan Api dari Mulut)
   * - Kerucut semburan api tebal dari arah mulut (~5.6 unit), 72 partikel THREE.Points
   *   bergradasi kuning -> oranye -> merah menyala (AdditiveBlending)
   * - Bola inti api ber-scale dinamis & PointLight oranye berkedip di depan wajah (~0.75s)
   */
  private spawnAgniFireBreath(
    origin: THREE.Vector3,
    yaw: number,
    targets: THREE.Vector3[],
    pal: ThemePalette,
    radMult: number,
    scale: number,
  ): void {
    const gy = getGroundHeightAt(origin.x, origin.z);
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    const mouthX = origin.x + fx * 0.42 * scale;
    const mouthY = gy + 1.48 * scale;
    const mouthZ = origin.z + fz * 0.42 * scale;

    const group = new THREE.Group();
    const maxDist = 5.6 * radMult;
    const duration = 0.76;

    // 72 partikel api dinamis dalam kerucut meluas
    const count = 72;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const seeds = new Float32Array(count * 4); // speedMult, spreadAngle, radFrac, phase

    for (let i = 0; i < count; i++) {
      seeds[i * 4 + 0] = 0.78 + Math.random() * 0.52;
      seeds[i * 4 + 1] = Math.random() * Math.PI * 2;
      seeds[i * 4 + 2] = Math.sqrt(Math.random());
      seeds[i * 4 + 3] = Math.random(); // stagger spawn
      positions[i * 3 + 0] = mouthX;
      positions[i * 3 + 1] = mouthY;
      positions[i * 3 + 2] = mouthZ;
      colors[i * 3 + 0] = 1.0;
      colors[i * 3 + 1] = 0.92;
      colors[i * 3 + 2] = 0.35;
    }

    const ptGeo = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(positions, 3);
    const colAttr = new THREE.BufferAttribute(colors, 3);
    ptGeo.setAttribute('position', posAttr);
    ptGeo.setAttribute('color', colAttr);

    const ptMat = new THREE.PointsMaterial({
      size: 1.55 * radMult,
      map: this.fireParticleTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });
    const points = new THREE.Points(ptGeo, ptMat);
    points.frustumCulled = false;
    group.add(points);

    // Inti kobaran kerucut (6 SphereGeometry bersama low-poly ber-scale dinamis)
    const coreMat = this.makeAddMat(pal.highlight, 0.92);
    const midMat = this.makeAddMat(pal.secondary, 0.78);
    const outerMat = this.makeAddMat(pal.primary, 0.62);
    const puffs: { mesh: THREE.Mesh; frac: number; baseScale: number }[] = [];
    for (let i = 0; i < 6; i++) {
      const f = i / 5;
      const m = new THREE.Mesh(
        this.sphereGeo,
        i < 2 ? coreMat : i < 4 ? midMat : outerMat,
      );
      m.position.set(mouthX, mouthY, mouthZ);
      group.add(m);
      puffs.push({ mesh: m, frac: f, baseScale: 0.55 + f * 2.15 });
    }

    // Cahaya oranye berkedip di depan wajah/mulut selama semburan
    const mouthLight = new THREE.PointLight(0xff8c1a, 24, 15, 1.7);
    mouthLight.position.set(mouthX + fx * 1.1, mouthY + 0.15, mouthZ + fz * 1.1);
    group.add(mouthLight);

    this.pushFx({
      group,
      ownedGeometries: [ptGeo],
      ownedMaterials: [ptMat, coreMat, midMat, outerMat],
      life: duration,
      maxLife: duration,
      update: (t, _dt, ratio) => {
        const stopFade = ratio < 0.25 ? ratio / 0.25 : 1;
        for (let i = 0; i < count; i++) {
          const speedMult = seeds[i * 4 + 0];
          const ang = seeds[i * 4 + 1];
          const radFrac = seeds[i * 4 + 2];
          const phase = seeds[i * 4 + 3];

          // Siklus hidup partikel memancar cepat ke depan selama t < 0.78
          const cycle = ((t * 2.35 * speedMult) + phase) % 1;
          const dist = cycle * maxDist;
          const coneRadius = (0.14 + cycle * 2.15) * radMult * radFrac;
          const swirl = ang + t * 5.2 + cycle * 2.8;
          const offR = Math.cos(swirl) * coneRadius;
          const offY = Math.sin(swirl) * coneRadius * 0.72 + cycle * 0.35;

          const px = mouthX + fx * dist + rx * offR;
          const py = Math.max(gy + 0.2, mouthY + offY);
          const pz = mouthZ + fz * dist + rz * offR;
          positions[i * 3 + 0] = px;
          positions[i * 3 + 1] = py;
          positions[i * 3 + 2] = pz;

          // Gradasi warna: kuning terang (mulut) -> oranye -> merah membara (ujung kerucut)
          let rCol = 1.0;
          let gCol = 0.95;
          let bCol = 0.35;
          if (cycle < 0.45) {
            const k = cycle / 0.45;
            rCol = 1.0;
            gCol = THREE.MathUtils.lerp(0.95, 0.52, k);
            bCol = THREE.MathUtils.lerp(0.38, 0.08, k);
          } else {
            const k = (cycle - 0.45) / 0.55;
            rCol = THREE.MathUtils.lerp(1.0, 0.9, k);
            gCol = THREE.MathUtils.lerp(0.52, 0.12, k);
            bCol = THREE.MathUtils.lerp(0.08, 0.04, k);
          }
          const bright = (1 - cycle * 0.32) * stopFade;
          colors[i * 3 + 0] = rCol * bright;
          colors[i * 3 + 1] = gCol * bright;
          colors[i * 3 + 2] = bCol * bright;
        }
        posAttr.needsUpdate = true;
        colAttr.needsUpdate = true;
        ptMat.opacity = 0.95 * stopFade;

        // Dinamika inti kobaran kerucut
        for (let i = 0; i < puffs.length; i++) {
          const pf = puffs[i];
          const reach = Math.min(1, t / 0.22);
          const d = (0.35 + pf.frac * (maxDist * 0.78)) * reach;
          const pulse = 0.85 + Math.sin(t * 42 + i * 1.4) * 0.22;
          pf.mesh.position.set(
            mouthX + fx * d + rx * Math.sin(t * 28 + i) * 0.18 * pf.frac,
            mouthY + Math.cos(t * 24 + i) * 0.14 * pf.frac,
            mouthZ + fz * d + rz * Math.sin(t * 28 + i) * 0.18 * pf.frac,
          );
          pf.mesh.scale.setScalar(pf.baseScale * radMult * pulse * stopFade);
        }
        coreMat.opacity = 0.86 * stopFade;
        midMat.opacity = 0.68 * stopFade;
        outerMat.opacity = 0.52 * stopFade;

        // Kedipan cepat cahaya oranye di depan mulut
        const flick = 0.72 + Math.sin(t * 58) * 0.28;
        mouthLight.intensity = 24 * flick * stopFade;
      },
    });

    // Percikan api kecil pada musuh awal yang langsung terkena di area kerucut
    for (const tp of targets.slice(0, 5)) {
      this.spawnSparkBurst(tp, 6, 8.5, pal.highlight, 0.34, 0.88, 6);
    }
  }

  /**
   * Ultimate: "Bangkitnya Susanoo Merapi" (~1.15s setelah 0.35s antisipasi = total ~1.50s)
   * - Tahap 2: Siluet raksasa ksatria berzirah bersayap energi (~11 unit, #EF4444/#F97316, AdditiveBlending)
   *   bangkit tepat di belakang/di atas Raden Agni.
   * - Tahap 3: Pedang energi raksasa diangkat tinggi lalu menebas/menghantam tanah dengan keras.
   * - Tahap 4: Saat menyentuh tanah -> onImpact() (damage masif + knockback + camera shake),
   *   PointLight besar meredup cepat, shockwave ring melebar, bara naik ke atas, lalu Susanoo fade-out ~0.4s.
   */
  private spawnSusanooMerapiUlt(u: PendingUltimate): void {
    const { center, groundY: gy, radius, palette: pal } = u;
    const yaw = u.yaw ?? 0;
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    const anchorX = (u.origin ? u.origin.x : center.x) - fx * 1.45;
    const anchorZ = (u.origin ? u.origin.z : center.z) - fz * 1.45;

    const group = new THREE.Group();
    const ownedGeos: THREE.BufferGeometry[] = [];
    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      ownedGeos.push(g);
      return g;
    };

    // Material transparan membara (merah-oranye Susanoo Merapi, ringan tanpa post-processing)
    const armorMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xf97316,
      emissiveIntensity: 0.92,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      flatShading: true,
      roughness: 0.32,
      metalness: 0.25,
    });
    const wingMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const swordMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const edgeMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const slashArcMat = this.makeAddMat(0xf97316, 0.0);

    // Avatar raksasa Susanoo Merapi (tinggi ~11 unit) menghadap arah yaw Raden Agni
    const avatar = new THREE.Group();
    avatar.position.set(anchorX, gy, anchorZ);
    avatar.rotation.y = yaw;
    group.add(avatar);

    // Torso berzirah + tulang rusuk energi & inti dada berlian
    const chest = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.8, 4.1, 2.5)), armorMat);
    chest.position.set(0, 5.2, 0);
    avatar.add(chest);

    const waist = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.4, 1.9, 2.4, 6)), armorMat);
    waist.position.set(0, 2.3, 0);
    avatar.add(waist);

    // Rusuk energi samping
    for (let r = 0; r < 3; r++) {
      const rib = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(2.1 + r * 0.14, 0.16, 5, 12, Math.PI * 1.45)), edgeMat);
      rib.position.set(0, 3.6 + r * 0.85, 0.15);
      rib.rotation.set(Math.PI / 2, 0, Math.PI * 0.78);
      avatar.add(rib);
    }

    const coreGem = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.95, 0)), swordMat);
    coreGem.position.set(0, 5.3, 1.35);
    coreGem.scale.set(0.85, 1.25, 0.45);
    avatar.add(coreGem);

    // Bahu besar berzirah bertanduk
    for (const side of [-1, 1] as const) {
      const pauldron = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 1.5, 2.7)), armorMat);
      pauldron.position.set(side * 2.85, 6.75, 0.05);
      pauldron.rotation.z = -side * 0.25;
      const pSpike = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.55, 2.1, 4)), edgeMat);
      pSpike.position.set(side * 3.7, 7.65, 0.05);
      pSpike.rotation.z = -side * 0.58;
      avatar.add(pauldron, pSpike);
    }

    // Kepala ksatria kabuto-kala bertanduk besar + mata menyala kuning-putih
    const headGrp = new THREE.Group();
    headGrp.position.set(0, 8.35, 0.15);
    const skull = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.15, 2.25, 2.05)), armorMat);
    const crownCrest = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.5, 1.9, 4)), edgeMat);
    crownCrest.position.set(0, 1.85, 0.5);
    crownCrest.rotation.x = 0.22;
    const helmRim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.5, 0.35, 2.2)), edgeMat);
    helmRim.position.set(0, 0.95, 0);
    headGrp.add(skull, crownCrest, helmRim);

    for (const side of [-1, 1] as const) {
      const horn = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.32, 2.8, 4)), wingMat);
      horn.position.set(side * 1.45, 1.65, 0.25);
      horn.rotation.z = -side * 0.62;
      const eye = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.62, 0.22, 0.12)), swordMat);
      eye.position.set(side * 0.52, 0.15, 1.04);
      eye.rotation.z = -side * 0.22;
      headGrp.add(horn, eye);
    }
    avatar.add(headGrp);

    // Sepasang sayap energi raksasa membara di punggung
    const wingPivots: { pivot: THREE.Group; side: -1 | 1 }[] = [];
    for (const side of [-1, 1] as const) {
      const wp = new THREE.Group();
      wp.position.set(side * 1.5, 6.2, -1.35);
      const bladeA = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(1.75, 7.6, 4)), wingMat);
      bladeA.position.set(side * 3.1, 2.2, -0.45);
      bladeA.rotation.set(-0.22, side * 0.25, -side * 1.08);
      bladeA.scale.set(1, 1, 0.22);
      const bladeB = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(1.25, 6.0, 4)), edgeMat);
      bladeB.position.set(side * 2.8, 0.0, -0.65);
      bladeB.rotation.set(-0.18, side * 0.2, -side * 1.48);
      bladeB.scale.set(1, 1, 0.22);
      wp.add(bladeA, bladeB);
      avatar.add(wp);
      wingPivots.push({ pivot: wp, side });
    }

    // Lengan kanan raksasa memegang Pedang Energi Merapi raksasa (~9.5 unit)
    const armPivot = new THREE.Group();
    armPivot.position.set(-2.95, 6.2, 0.25);
    const armMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.35, 3.8, 1.35)), armorMat);
    armMesh.position.set(0, -1.6, 0.45);
    armPivot.add(armMesh);

    const swordGrp = new THREE.Group();
    swordGrp.position.set(0, -3.3, 0.85);
    const hilt = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 1.8, 6)), edgeMat);
    hilt.rotation.x = Math.PI / 2;
    const guard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 0.35, 0.55)), edgeMat);
    guard.position.set(0, 0, 0.9);
    const bladeOuter = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.15, 0.26, 9.6)), edgeMat);
    bladeOuter.position.set(0, 0, 5.75);
    const bladeCore = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.62, 0.32, 9.9)), swordMat);
    bladeCore.position.set(0, 0, 5.85);
    const bladeTip = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.68, 2.2, 4)), swordMat);
    bladeTip.rotation.x = Math.PI / 2;
    bladeTip.position.set(0, 0, 11.45);
    swordGrp.add(hilt, guard, bladeOuter, bladeCore, bladeTip);
    armPivot.add(swordGrp);
    avatar.add(armPivot);

    // Lengan kiri penyeimbang
    const armL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.25, 3.6, 1.25)), armorMat);
    armL.position.set(3.0, 4.9, 0.55);
    armL.rotation.set(-0.45, 0, 0.35);
    avatar.add(armL);

    // Jejak tebasan vertikal raksasa saat pedang menghantam tanah
    const slashArc = new THREE.Mesh(this.arcRibbonGeo, slashArcMat);
    slashArc.position.set(anchorX + fx * 3.8, gy + 4.8, anchorZ + fz * 3.8);
    slashArc.rotation.set(0, yaw, Math.PI / 2);
    slashArc.scale.setScalar(6.4);
    slashArc.visible = false;
    group.add(slashArc);

    // Kilatan cahaya merah-oranye besar (muncul kuat tepat saat pedang menyentuh tanah)
    const impactLight = new THREE.PointLight(0xff4d1a, 0, Math.max(30, radius * 2.8), 1.6);
    impactLight.position.set(center.x, gy + 3.8, center.z);
    group.add(impactLight);

    // Partikel bara meluncur ke atas saat hantaman (48 titik)
    const emberCount = 48;
    const emPos = new Float32Array(emberCount * 3);
    const emCol = new Float32Array(emberCount * 3);
    const emVel = new Float32Array(emberCount * 3);
    for (let i = 0; i < emberCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * radius * 0.65;
      emPos[i * 3 + 0] = center.x + Math.cos(a) * r;
      emPos[i * 3 + 1] = gy + 0.3;
      emPos[i * 3 + 2] = center.z + Math.sin(a) * r;
      emVel[i * 3 + 0] = Math.cos(a) * (2.5 + Math.random() * 8.5);
      emVel[i * 3 + 1] = 8 + Math.random() * 16;
      emVel[i * 3 + 2] = Math.sin(a) * (2.5 + Math.random() * 8.5);
      const hot = i % 3 === 0;
      emCol[i * 3 + 0] = 1.0;
      emCol[i * 3 + 1] = hot ? 0.92 : 0.38;
      emCol[i * 3 + 2] = hot ? 0.35 : 0.08;
    }
    const emGeo = trackGeo(new THREE.BufferGeometry());
    const emPosAttr = new THREE.BufferAttribute(emPos, 3);
    emGeo.setAttribute('position', emPosAttr);
    emGeo.setAttribute('color', new THREE.BufferAttribute(emCol, 3));
    const emMat = new THREE.PointsMaterial({
      size: 1.35,
      map: this.fireParticleTex,
      vertexColors: true,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const embers = new THREE.Points(emGeo, emMat);
    embers.frustumCulled = false;
    embers.visible = false;
    group.add(embers);

    const totalDur = 1.18; // + 0.35s antisipasi = ~1.53s total
    let impactFired = false;

    this.pushFx({
      group,
      ownedGeometries: ownedGeos,
      ownedMaterials: [armorMat, wingMat, swordMat, edgeMat, slashArcMat, emMat],
      life: totalDur,
      maxLife: totalDur,
      update: (t, dt) => {
        const elapsedSec = t * totalDur;

        // Fase kebangkitan (0.00 -> 0.30s), angkat pedang (0.00 -> 0.34s), hantaman (0.34 -> 0.56s), fade-out (0.76 -> 1.18s)
        const riseP = Math.min(1, elapsedSec / 0.30);
        const riseEase = 1 - Math.pow(1 - riseP, 3);
        const fadeOutP = elapsedSec > 0.76 ? Math.min(1, (elapsedSec - 0.76) / 0.42) : 0;
        const alphaScale = riseEase * (1 - fadeOutP);

        avatar.scale.setScalar(0.55 + riseEase * 0.48);
        avatar.position.y = gy - (1 - riseEase) * 2.2;

        // Kepakan sayap energi membuka gagah
        for (const w of wingPivots) {
          w.pivot.rotation.y = w.side * (0.48 - riseEase * 0.38 + Math.sin(elapsedSec * 6.5) * 0.05);
        }

        // Animasi lengan pedang: angkat tinggi lalu tebas keras ke tanah
        if (elapsedSec < 0.34) {
          const wP = elapsedSec / 0.34;
          const wEase = 1 - Math.pow(1 - wP, 2);
          armPivot.rotation.set(THREE.MathUtils.lerp(-0.9, -2.25, wEase), 0, -0.15);
          armPivot.rotation.y = THREE.MathUtils.lerp(0.1, -0.25, wEase);
        } else if (elapsedSec < 0.56) {
          const sP = (elapsedSec - 0.34) / 0.22;
          const snap = sP * sP * sP; // akselerasi hantaman keras ke tanah
          armPivot.rotation.set(THREE.MathUtils.lerp(-2.25, 0.42, snap), THREE.MathUtils.lerp(-0.25, 0.08, snap), 0);
          slashArc.visible = true;
          slashArcMat.opacity = Math.sin(sP * Math.PI) * 0.9;
        } else {
          const holdP = Math.min(1, (elapsedSec - 0.56) / 0.25);
          armPivot.rotation.set(0.42 + Math.sin(holdP * Math.PI) * 0.04, 0.08, 0);
          slashArcMat.opacity = Math.max(0, 0.55 * (1 - (elapsedSec - 0.56) / 0.22));
          if (slashArcMat.opacity <= 0.01) slashArc.visible = false;
        }

        // Picu dampak tepat saat pedang raksasa menyentuh tanah!
        if (elapsedSec >= 0.56 && !impactFired) {
          impactFired = true;
          embers.visible = true;
          impactLight.intensity = 65;
          this.spawnShockwaveRing(center, gy, pal.primary, 1.0, radius * 1.24, 0.56);
          this.spawnShockwaveRing(center, gy, pal.highlight, 0.7, radius * 0.92, 0.44, true);
          this.spawnSparkBurst(center, 18, 16.5, pal.secondary, 0.48, 0.95, 11);
          u.onImpact?.();
        }

        if (impactFired) {
          const postT = Math.max(0, elapsedSec - 0.56);
          const lFade = Math.max(0, 1 - postT / 0.48);
          impactLight.intensity = 65 * lFade * lFade;

          emMat.opacity = Math.max(0, 1 - postT / 0.62);
          for (let i = 0; i < emberCount; i++) {
            emPos[i * 3 + 0] += emVel[i * 3 + 0] * dt;
            emPos[i * 3 + 1] += emVel[i * 3 + 1] * dt;
            emPos[i * 3 + 2] += emVel[i * 3 + 2] * dt;
            emVel[i * 3 + 1] -= 11.5 * dt;
          }
          emPosAttr.needsUpdate = true;
        } else {
          impactLight.intensity = riseEase * 18;
        }

        armorMat.opacity = 0.65 * alphaScale;
        wingMat.opacity = 0.54 * alphaScale;
        edgeMat.opacity = 0.72 * alphaScale;
        swordMat.opacity = 0.92 * alphaScale;
      },
    });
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

  /**
   * Jurus / Skill Karsa Bayangan:
   * - Tahap 1 (0.00 - 0.30s): Kepulan asap bayangan ungu-hitam saat klon muncul +
   *   bola energi berputar (Shadow Rasengan) terbentuk di tangan kanan Karsa & bayangannya.
   * - Tahap 2 (0.30 - 0.50s): Karsa melompat ringan lalu menghujamkan Rasengan lurus ke tanah,
   *   diikuti hantaman serentak dari klon bayangan.
   * - Tahap 3 (0.50 - 0.98s): Ledakan AoE: kilatan PointLight ungu-emas, double shockwave ring,
   *   kubah energi transparan melebar hingga radius serangan, dan 36 partikel energi/bayangan.
   */
  private spawnShadowRasenganSlam(
    origin: THREE.Vector3,
    yaw: number,
    _targets: THREE.Vector3[],
    pal: ThemePalette,
    radMult: number,
    scale: number,
    clonePos?: THREE.Vector3,
  ): void {
    const gy = getGroundHeightAt(origin.x, origin.z);
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);

    const impactX = origin.x + fx * 1.15 * scale;
    const impactZ = origin.z + fz * 1.15 * scale;
    const impactGy = getGroundHeightAt(impactX, impactZ);
    const impactCenter = new THREE.Vector3(impactX, impactGy, impactZ);
    const blastRadius = 9.0 * radMult;

    const cOrigin = clonePos
      ? clonePos.clone()
      : new THREE.Vector3(origin.x - rx * 1.85 * scale, gy, origin.z - rz * 1.85 * scale);
    const cGy = getGroundHeightAt(cOrigin.x, cOrigin.z);

    const group = new THREE.Group();
    const ownedGeos: THREE.BufferGeometry[] = [];
    const ownedMats: THREE.Material[] = [];
    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      ownedGeos.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      ownedMats.push(m);
      return m;
    };

    // --- Helper membuat bola energi Rasengan berlapis ---
    const coreGeo = trackGeo(new THREE.SphereGeometry(0.32, 12, 10));
    const shellGeo = trackGeo(new THREE.SphereGeometry(0.56, 12, 10));
    const ribbonGeo = trackGeo(new THREE.TorusGeometry(0.68, 0.048, 6, 22));
    const ribbonThinGeo = trackGeo(new THREE.TorusGeometry(0.84, 0.032, 5, 22));

    const coreMat = trackMat(this.makeAddMat(0xfef08a, 0.96)); // inti putih-kuning terang
    const outerPurpleMat = trackMat(this.makeAddMat(0xa855f7, 0.72)); // cangkang luar ungu
    const ribbonGoldMat = trackMat(this.makeAddMat(0xfacc15, 0.92)); // pita energi emas
    const ribbonVioletMat = trackMat(this.makeAddMat(0xc084fc, 0.85)); // pita energi ungu muda

    const buildRasenganOrb = (ribbonCount: number) => {
      const orb = new THREE.Group();
      const core = new THREE.Mesh(coreGeo, coreMat);
      const shell = new THREE.Mesh(shellGeo, outerPurpleMat);
      orb.add(core, shell);
      const ribbons: THREE.Mesh[] = [];
      for (let i = 0; i < ribbonCount; i++) {
        const rm = new THREE.Mesh(
          i === ribbonCount - 1 ? ribbonThinGeo : ribbonGeo,
          i % 2 === 0 ? ribbonGoldMat : ribbonVioletMat,
        );
        rm.rotation.set(i * 1.15, i * 0.9, i * 0.6);
        orb.add(rm);
        ribbons.push(rm);
      }
      group.add(orb);
      return { orb, shell, ribbons };
    };

    const heroOrb = buildRasenganOrb(3);
    const cloneOrb = buildRasenganOrb(2);

    const heroHandStart = new THREE.Vector3(
      origin.x + fx * 0.62 * scale + rx * 0.44 * scale,
      gy + 1.32 * scale,
      origin.z + fz * 0.62 * scale + rz * 0.44 * scale,
    );
    const heroHandPeak = new THREE.Vector3(
      origin.x + fx * 0.82 * scale + rx * 0.34 * scale,
      gy + 2.15 * scale,
      origin.z + fz * 0.82 * scale + rz * 0.34 * scale,
    );
    const orbImpactPos = new THREE.Vector3(impactX, impactGy + 0.18, impactZ);

    const cYaw = Math.atan2(impactX - cOrigin.x, impactZ - cOrigin.z);
    const cloneHandStart = new THREE.Vector3(
      cOrigin.x + Math.sin(cYaw) * 0.55 * scale,
      cGy + 1.25 * scale,
      cOrigin.z + Math.cos(cYaw) * 0.55 * scale,
    );
    const cloneHandPeak = new THREE.Vector3(
      THREE.MathUtils.lerp(cOrigin.x, impactX, 0.35),
      Math.max(cGy, impactGy) + 1.85 * scale,
      THREE.MathUtils.lerp(cOrigin.z, impactZ, 0.35),
    );

    heroOrb.orb.position.copy(heroHandStart);
    cloneOrb.orb.position.copy(cloneHandStart);

    // --- Kepulan asap bayangan ungu-hitam saat klon muncul (~0.00 - 0.36s) ---
    const smokeDarkMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x1e1038,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      }),
    );
    const smokePurpleMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x7e22ce,
        transparent: true,
        opacity: 0.58,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const smokePuffs: { mesh: THREE.Mesh; start: THREE.Vector3; drift: THREE.Vector3; base: number }[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const src = i < 4 ? cOrigin : origin;
      const sgy = i < 4 ? cGy : gy;
      const pm = new THREE.Mesh(this.sphereGeo, i % 2 === 0 ? smokeDarkMat : smokePurpleMat);
      const start = new THREE.Vector3(src.x + Math.cos(a) * 0.38, sgy + 0.55 + (i % 3) * 0.34, src.z + Math.sin(a) * 0.38);
      pm.position.copy(start);
      group.add(pm);
      smokePuffs.push({
        mesh: pm,
        start,
        drift: new THREE.Vector3(Math.cos(a) * 1.45, 0.9 + (i % 2) * 0.5, Math.sin(a) * 1.45),
        base: i < 4 ? 0.95 + (i % 2) * 0.45 : 0.72,
      });
    }

    // --- Kubah energi transparan (muncul di Tahap 3 saat impact) ---
    const domeGeo = trackGeo(new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5));
    const domeMat = trackMat(this.makeAddMat(0xa855f7, 0.0));
    const domeMesh = new THREE.Mesh(domeGeo, domeMat);
    domeMesh.position.set(impactX, impactGy + 0.05, impactZ);
    domeMesh.visible = false;
    group.add(domeMesh);

    const innerDomeMat = trackMat(this.makeAddMat(0xfacc15, 0.0));
    const innerDomeMesh = new THREE.Mesh(domeGeo, innerDomeMat);
    innerDomeMesh.position.set(impactX, impactGy + 0.06, impactZ);
    innerDomeMesh.visible = false;
    group.add(innerDomeMesh);

    // --- 36 partikel percikan energi & bayangan ungu-emas (THREE.Points) ---
    const sparkCount = 36;
    const spPos = new Float32Array(sparkCount * 3);
    const spCol = new Float32Array(sparkCount * 3);
    const spVel = new Float32Array(sparkCount * 3);
    for (let i = 0; i < sparkCount; i++) {
      const a = (i / sparkCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const spd = 7.5 + Math.random() * 14.5;
      spPos[i * 3 + 0] = impactX;
      spPos[i * 3 + 1] = impactGy + 0.25;
      spPos[i * 3 + 2] = impactZ;
      spVel[i * 3 + 0] = Math.cos(a) * spd;
      spVel[i * 3 + 1] = 2.8 + Math.random() * 10.5;
      spVel[i * 3 + 2] = Math.sin(a) * spd;
      const tone = i % 3;
      if (tone === 0) {
        // Kuning emas terang
        spCol[i * 3 + 0] = 0.99;
        spCol[i * 3 + 1] = 0.85;
        spCol[i * 3 + 2] = 0.28;
      } else if (tone === 1) {
        // Ungu energi
        spCol[i * 3 + 0] = 0.72;
        spCol[i * 3 + 1] = 0.34;
        spCol[i * 3 + 2] = 0.98;
      } else {
        // Putih-ungu kilau inti
        spCol[i * 3 + 0] = 0.98;
        spCol[i * 3 + 1] = 0.92;
        spCol[i * 3 + 2] = 0.8;
      }
    }
    const spGeo = trackGeo(new THREE.BufferGeometry());
    const spPosAttr = new THREE.BufferAttribute(spPos, 3);
    spGeo.setAttribute('position', spPosAttr);
    spGeo.setAttribute('color', new THREE.BufferAttribute(spCol, 3));
    const spMat = trackMat(
      new THREE.PointsMaterial({
        size: 1.05 * radMult,
        map: this.fireParticleTex,
        vertexColors: true,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const sparkPoints = new THREE.Points(spGeo, spMat);
    sparkPoints.frustumCulled = false;
    sparkPoints.visible = false;
    group.add(sparkPoints);

    // --- Cahaya PointLight dinamis ungu-emas ---
    const flashLight = new THREE.PointLight(0xd8b4fe, 0, Math.max(24, blastRadius * 2.4), 1.7);
    flashLight.position.copy(heroHandStart);
    group.add(flashLight);

    const totalDur = 0.98; // 0.30s bentuk + 0.20s slam + 0.48s ledakan AoE
    let impactFired = false;

    this.pushFx({
      group,
      ownedGeometries: ownedGeos,
      ownedMaterials: ownedMats,
      life: totalDur,
      maxLife: totalDur,
      update: (t, dt) => {
        const elapsed = t * totalDur;

        // 1. Kepulan asap bayangan (0.00 - 0.36s)
        const smokeRatio = Math.max(0, 1 - elapsed / 0.36);
        for (const p of smokePuffs) {
          if (smokeRatio <= 0) {
            p.mesh.visible = false;
          } else {
            const grow = 1 - smokeRatio;
            p.mesh.position.copy(p.start).addScaledVector(p.drift, grow);
            p.mesh.scale.setScalar(p.base * (0.45 + grow * 1.45));
          }
        }
        smokeDarkMat.opacity = smokeRatio * 0.72;
        smokePurpleMat.opacity = smokeRatio * 0.56;

        // 2. Rotasi cepat bola Rasengan & pita energi
        const spinSpeed = elapsed < 0.3 ? 14 : 26;
        heroOrb.shell.rotation.y += dt * spinSpeed;
        heroOrb.shell.rotation.x += dt * (spinSpeed * 0.6);
        for (let i = 0; i < heroOrb.ribbons.length; i++) {
          const r = heroOrb.ribbons[i];
          r.rotation.x += dt * (spinSpeed + i * 5.2);
          r.rotation.y += dt * (spinSpeed * 0.85 - i * 3.4);
          r.rotation.z += dt * (spinSpeed * 0.6 + i * 2.5);
        }
        cloneOrb.shell.rotation.y -= dt * spinSpeed;
        for (let i = 0; i < cloneOrb.ribbons.length; i++) {
          const r = cloneOrb.ribbons[i];
          r.rotation.x -= dt * (spinSpeed + i * 4.5);
          r.rotation.z += dt * (spinSpeed * 0.75);
        }

        if (elapsed < 0.3) {
          // Tahap 1: Pembentukan Rasengan di telapak tangan
          const fP = elapsed / 0.3;
          const ease = 1 - Math.pow(1 - fP, 3);
          const pulse = 1 + Math.sin(elapsed * 44) * 0.08;
          heroOrb.orb.position.copy(heroHandStart);
          heroOrb.orb.scale.setScalar((0.2 + ease * 0.88) * scale * pulse);
          cloneOrb.orb.position.copy(cloneHandStart);
          cloneOrb.orb.scale.setScalar((0.15 + ease * 0.68) * scale * pulse);
          flashLight.color.setHex(0xc084fc);
          flashLight.position.copy(heroHandStart);
          flashLight.intensity = ease * 14;
        } else if (elapsed < 0.5) {
          // Tahap 2: Lompat ringan lalu hujamkan lurus ke tanah
          const sP = (elapsed - 0.3) / 0.2;
          if (sP < 0.34) {
            const upT = sP / 0.34;
            const upEase = 1 - Math.pow(1 - upT, 2);
            heroOrb.orb.position.lerpVectors(heroHandStart, heroHandPeak, upEase);
            cloneOrb.orb.position.lerpVectors(cloneHandStart, cloneHandPeak, upEase);
          } else {
            const downT = (sP - 0.34) / 0.66;
            const slamEase = downT * downT * downT; // akselerasi hantaman keras ke tanah
            heroOrb.orb.position.lerpVectors(heroHandPeak, orbImpactPos, slamEase);
            cloneOrb.orb.position.lerpVectors(cloneHandPeak, orbImpactPos, slamEase);
          }
          const squeeze = sP > 0.75 ? 1 + (sP - 0.75) * 0.6 : 1;
          heroOrb.orb.scale.set(1.08 * scale * squeeze, (1.08 * scale) / squeeze, 1.08 * scale * squeeze);
          cloneOrb.orb.scale.setScalar(0.84 * scale);
          flashLight.color.setHex(0xfacc15);
          flashLight.position.copy(heroOrb.orb.position);
          flashLight.intensity = 16 + sP * 14;
        } else {
          // Tahap 3: Ledakan AoE gelombang kejut tepat saat menyentuh tanah
          if (!impactFired) {
            impactFired = true;
            heroOrb.orb.visible = false;
            cloneOrb.orb.visible = false;
            domeMesh.visible = true;
            innerDomeMesh.visible = true;
            sparkPoints.visible = true;
            flashLight.position.set(impactX, impactGy + 1.8, impactZ);
            flashLight.color.setHex(0xf5d0fe);
            flashLight.intensity = 56;

            // Double expanding shockwave ring (ungu luar + emas dalam)
            this.spawnShockwaveRing(impactCenter, impactGy, pal.primary, 0.7, blastRadius * 1.08, 0.45);
            this.spawnShockwaveRing(impactCenter, impactGy, 0xfacc15, 0.45, blastRadius * 0.85, 0.36, true);
            // Pecahan serpihan energi ungu-emas rendah poligon
            this.spawnSparkBurst(impactCenter, 12, 13.5, 0xfacc15, 0.4, 0.32, 16);
          }

          const postT = Math.min(1, (elapsed - 0.5) / 0.48);
          const easeOut = 1 - Math.pow(1 - postT, 3);
          const fade = Math.max(0, 1 - postT);

          // Kilatan cahaya ungu-emas meredup cepat
          const lFade = Math.max(0, 1 - postT / 0.78);
          flashLight.intensity = 56 * lFade * lFade;

          // Kubah energi transparan melebar hingga radius serangan
          const dRad = 0.65 + easeOut * (blastRadius * 0.92);
          domeMesh.scale.set(dRad, dRad * 0.72, dRad);
          domeMat.opacity = 0.42 * fade * fade;

          const idRad = 0.45 + easeOut * (blastRadius * 0.68);
          innerDomeMesh.scale.set(idRad, idRad * 0.58, idRad);
          innerDomeMat.opacity = 0.48 * fade * fade;

          // 36 partikel percikan energi & bayangan menyebar cepat
          spMat.opacity = Math.max(0, 1 - postT * 1.05);
          for (let i = 0; i < sparkCount; i++) {
            spPos[i * 3 + 0] += spVel[i * 3 + 0] * dt;
            spPos[i * 3 + 1] += spVel[i * 3 + 1] * dt;
            spPos[i * 3 + 2] += spVel[i * 3 + 2] * dt;
            spVel[i * 3 + 1] -= 18 * dt;
            const pGy = impactGy + 0.14;
            if (spPos[i * 3 + 1] < pGy) {
              spPos[i * 3 + 1] = pGy;
              spVel[i * 3 + 1] = Math.abs(spVel[i * 3 + 1]) * 0.25;
            }
          }
          spPosAttr.needsUpdate = true;
        }
      },
    });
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
    this.fireParticleTex.dispose();
  }
}

export function executeHeroSkillVFX(
  manager: HeroSkillVfxManager,
  hero: CharacterDefinition,
  origin: THREE.Vector3,
  yaw: number,
  targets: THREE.Vector3[],
  opts?: { radMult?: number; scale?: number; clonePos?: THREE.Vector3 },
): void {
  manager.executeHeroSkillVFX(hero, origin, yaw, targets, opts);
}

export function executeHeroUltimateVFX(
  manager: HeroSkillVfxManager,
  hero: CharacterDefinition,
  centerPos: THREE.Vector3,
  radius: number,
  onImpact?: () => void,
  opts?: { radMult?: number; scale?: number; yaw?: number; origin?: THREE.Vector3 },
): void {
  manager.executeHeroUltimateVFX(hero, centerPos, radius, onImpact, opts);
}
