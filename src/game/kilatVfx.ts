import * as THREE from 'three';

interface LightningTrailFx {
  group: THREE.Group;
  ownedGeometries: THREE.BufferGeometry[];
  ownedMaterials: THREE.Material[];
  life: number;
  maxLife: number;
  flickerPhase: number;
  isSkyBolt: boolean;
  flashLight?: THREE.PointLight;
  flashPeak?: number;
}

interface AfterimageFx {
  group: THREE.Group;
  materials: THREE.MeshBasicMaterial[];
  life: number;
  maxLife: number;
  baseOpacity: number;
}

interface SparkShard {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  gravity: number;
  groundY: number;
}

interface SparkBurstFx {
  group: THREE.Group;
  shards: SparkShard[];
  material: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
}

interface ShockwaveRingFx {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  startScale: number;
  endScale: number;
  life: number;
  maxLife: number;
}

interface SkyStrikeIndicatorFx {
  group: THREE.Group;
  outerRing: THREE.Mesh;
  innerFill: THREE.Mesh;
  pulseRing: THREE.Mesh;
  outerMat: THREE.MeshBasicMaterial;
  fillMat: THREE.MeshBasicMaterial;
  pulseMat: THREE.MeshBasicMaterial;
  center: THREE.Vector3;
  radius: number;
  elapsed: number;
  anticipation: number;
  sparkTimer: number;
  struck: boolean;
  lingerTimer: number;
}

const _up = new THREE.Vector3(0, 1, 0);
const _segDir = new THREE.Vector3();
const _segMid = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _perpA = new THREE.Vector3();
const _perpB = new THREE.Vector3();

/**
 * Modul VFX petir ringan khusus Kilat Jaya (tanpa post-processing bloom):
 * - Jejak zigzag "Kilat Hiraishin" & siluet afterimage semi-transparan
 * - Indikator radius, tiang petir bercabang dari langit (y = 25 -> 0),
 *   kilatan PointLight singkat, gelombang kejut tanah, dan percikan listrik
 * Semua objek sementara otomatis di-dispose begitu animasi selesai (0.25–0.6 dtk).
 */
export class KilatVfxManager {
  private scene: THREE.Scene;

  // Geometri bersama berpoligon rendah agar hemat memori & draw call di HP
  private boltSegGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 5, 1, true);
  private sparkGeo = new THREE.BoxGeometry(0.11, 0.11, 0.48);
  private ringGeo = new THREE.RingGeometry(0.84, 1.0, 32);
  private thinRingGeo = new THREE.RingGeometry(0.92, 1.0, 36);
  private discGeo = new THREE.CircleGeometry(1.0, 32);

  // Geometri siluet afterimage ninja Kilat Jaya (dibagikan antar semua bayangan)
  private ghostTorsoGeo = new THREE.BoxGeometry(0.62, 0.72, 0.34);
  private ghostHeadGeo = new THREE.BoxGeometry(0.46, 0.46, 0.46);
  private ghostLimbGeo = new THREE.BoxGeometry(0.22, 0.62, 0.22);
  private ghostSashGeo = new THREE.BoxGeometry(0.28, 0.44, 0.1);
  private ghostBladeGeo = new THREE.BoxGeometry(0.08, 0.1, 0.78);

  private trails: LightningTrailFx[] = [];
  private afterimages: AfterimageFx[] = [];
  private bursts: SparkBurstFx[] = [];
  private rings: ShockwaveRingFx[] = [];
  private indicators: SkyStrikeIndicatorFx[] = [];

  private activeDim = 0;
  private disposed = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.ringGeo.rotateX(-Math.PI / 2);
    this.thinRingGeo.rotateX(-Math.PI / 2);
    this.discGeo.rotateX(-Math.PI / 2);
  }

  /** Faktor penggelapan langit arena (0 = normal, 1 = redup dramatis) */
  get skyDarkenFactor(): number {
    return this.activeDim;
  }

  /**
   * Garis petir zigzag penghubung antara dua titik (Kilat Hiraishin).
   * Memakai inti silinder tipis + garis luar AdditiveBlending agar tajam di layar HP.
   */
  spawnChainBolt(from: THREE.Vector3, to: THREE.Vector3, duration = 0.26): void {
    if (this.disposed) return;
    const group = new THREE.Group();
    const ownedGeometries: THREE.BufferGeometry[] = [];
    const ownedMaterials: THREE.Material[] = [];

    const start = from.clone();
    start.y += 1.05;
    const end = to.clone();
    end.y += 1.05;

    const dist = start.distanceTo(end);
    const segments = Math.max(4, Math.min(9, Math.round(dist * 0.9)));
    const jitter = Math.min(0.95, Math.max(0.32, dist * 0.08));

    const mainPts = this.buildZigzagPoints(start, end, segments, jitter, 0.28);

    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xfef9c3,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const outerMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const lineYellowMat = new THREE.LineBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const lineCyanMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    ownedMaterials.push(coreMat, outerMat, lineYellowMat, lineCyanMat);

    // Segmen silinder tipis menyambung sepanjang jalur zigzag
    for (let i = 0; i < mainPts.length - 1; i++) {
      this.addCylinderSegment(group, mainPts[i], mainPts[i + 1], 0.075, coreMat);
      this.addCylinderSegment(group, mainPts[i], mainPts[i + 1], 0.16, outerMat);
    }

    // Garis luar zigzag elektrik ganda (#FACC15 & #38BDF8)
    const yellowLineGeo = new THREE.BufferGeometry().setFromPoints(mainPts);
    ownedGeometries.push(yellowLineGeo);
    group.add(new THREE.Line(yellowLineGeo, lineYellowMat));

    const sidePts = this.buildZigzagPoints(start, end, Math.max(4, segments - 1), jitter * 1.45, 0.52);
    const cyanLineGeo = new THREE.BufferGeometry().setFromPoints(sidePts);
    ownedGeometries.push(cyanLineGeo);
    group.add(new THREE.Line(cyanLineGeo, lineCyanMat));

    this.scene.add(group);
    this.trails.push({
      group,
      ownedGeometries,
      ownedMaterials,
      life: duration,
      maxLife: duration,
      flickerPhase: Math.random() * Math.PI * 2,
      isSkyBolt: false,
    });
  }

  /**
   * Bayangan siluet kuning/biru semi-transparan di titik asal lompatan.
   */
  spawnAfterimage(pos: THREE.Vector3, yaw: number, useCyan = false, scale = 1, duration = 0.34): void {
    if (this.disposed) return;
    // Batasi maksimal 10 afterimage aktif sekaligus untuk jaga performa
    if (this.afterimages.length >= 10) {
      this.disposeAfterimage(this.afterimages.shift()!);
    }

    const group = new THREE.Group();
    const primaryColor = useCyan ? 0x38bdf8 : 0xfacc15;
    const secondaryColor = useCyan ? 0xfacc15 : 0x38bdf8;
    const baseOpacity = 0.62;

    const primaryMat = new THREE.MeshBasicMaterial({
      color: primaryColor,
      transparent: true,
      opacity: baseOpacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const secondaryMat = new THREE.MeshBasicMaterial({
      color: secondaryColor,
      transparent: true,
      opacity: baseOpacity * 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const torso = new THREE.Mesh(this.ghostTorsoGeo, primaryMat);
    torso.position.set(0, 1.02, 0.06);
    torso.rotation.x = 0.24; // sedikit condong maju gaya kuda-kuda cepat
    group.add(torso);

    const head = new THREE.Mesh(this.ghostHeadGeo, primaryMat);
    head.position.set(0, 1.62, 0.14);
    group.add(head);

    const legL = new THREE.Mesh(this.ghostLimbGeo, secondaryMat);
    legL.position.set(0.18, 0.36, 0.16);
    legL.rotation.x = -0.32;
    group.add(legL);

    const legR = new THREE.Mesh(this.ghostLimbGeo, secondaryMat);
    legR.position.set(-0.18, 0.36, -0.18);
    legR.rotation.x = 0.36;
    group.add(legR);

    const armL = new THREE.Mesh(this.ghostLimbGeo, secondaryMat);
    armL.position.set(0.42, 1.08, 0.24);
    armL.rotation.set(-0.95, 0, -0.25);
    group.add(armL);

    const armR = new THREE.Mesh(this.ghostLimbGeo, primaryMat);
    armR.position.set(-0.44, 1.04, -0.18);
    armR.rotation.set(0.85, 0, 0.28);
    group.add(armR);

    const blade = new THREE.Mesh(this.ghostBladeGeo, secondaryMat);
    blade.position.set(-0.46, 0.92, 0.26);
    blade.rotation.x = 0.35;
    group.add(blade);

    const sash = new THREE.Mesh(this.ghostSashGeo, secondaryMat);
    sash.position.set(0, 1.18, -0.24);
    sash.rotation.x = 0.65;
    group.add(sash);

    group.position.copy(pos);
    group.rotation.y = yaw;
    group.scale.setScalar(scale);
    this.scene.add(group);

    this.afterimages.push({
      group,
      materials: [primaryMat, secondaryMat],
      life: duration,
      maxLife: duration,
      baseOpacity,
    });
  }

  /**
   * Percikan listrik tajam menyebar ke segala arah saat mengenai musuh atau tanah.
   */
  spawnSparkBurst(
    pos: THREE.Vector3,
    count = 10,
    speed = 11,
    colorHex = 0x38bdf8,
    duration = 0.32,
    yOffset = 0.95,
  ): void {
    if (this.disposed) return;
    if (this.bursts.length >= 16) {
      this.disposeBurst(this.bursts.shift()!);
    }

    const group = new THREE.Group();
    const material = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const shards: SparkShard[] = [];
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this.sparkGeo, material);
      mesh.position.set(pos.x, pos.y + yOffset, pos.z);
      const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.55;
      const spd = speed * (0.55 + Math.random() * 0.75);
      const vy = (Math.random() * 0.8 + 0.25) * speed * 0.55;
      const vel = new THREE.Vector3(Math.cos(angle) * spd, vy, Math.sin(angle) * spd);
      mesh.lookAt(mesh.position.x + vel.x, mesh.position.y + vel.y, mesh.position.z + vel.z);
      mesh.scale.setScalar(0.7 + Math.random() * 0.75);
      group.add(mesh);
      shards.push({
        mesh,
        vel,
        gravity: 18,
        groundY: pos.y + 0.08,
      });
    }

    this.scene.add(group);
    this.bursts.push({
      group,
      shards,
      material,
      life: duration,
      maxLife: duration,
    });
  }

  /**
   * Cincin gelombang kejut AdditiveBlending yang melebar cepat di permukaan tanah.
   */
  spawnShockwaveRing(
    pos: THREE.Vector3,
    groundY: number,
    colorHex: number,
    startScale: number,
    endScale: number,
    duration = 0.42,
    thin = false,
  ): void {
    if (this.disposed) return;
    const material = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(thin ? this.thinRingGeo : this.ringGeo, material);
    mesh.position.set(pos.x, groundY + 0.14, pos.z);
    mesh.scale.setScalar(startScale);
    this.scene.add(mesh);
    this.rings.push({
      mesh,
      material,
      startScale,
      endScale,
      life: duration,
      maxLife: duration,
    });
  }

  /**
   * Tahap 1 Ultimate: indikator radius petir berkedip cepat di tanah selama 0.25 dtk.
   */
  spawnSkyStrikeIndicator(
    center: THREE.Vector3,
    groundY: number,
    radius: number,
    anticipation = 0.25,
  ): void {
    if (this.disposed) return;
    const group = new THREE.Group();
    group.position.set(center.x, groundY + 0.12, center.z);

    const outerMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const fillMat = new THREE.MeshBasicMaterial({
      color: 0x0ea5e9,
      transparent: true,
      opacity: 0.2,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const pulseMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const outerRing = new THREE.Mesh(this.thinRingGeo, outerMat);
    outerRing.scale.setScalar(radius);
    group.add(outerRing);

    const innerFill = new THREE.Mesh(this.discGeo, fillMat);
    innerFill.position.y = -0.02;
    innerFill.scale.setScalar(radius);
    group.add(innerFill);

    const pulseRing = new THREE.Mesh(this.ringGeo, pulseMat);
    pulseRing.position.y = 0.02;
    pulseRing.scale.setScalar(radius * 0.25);
    group.add(pulseRing);

    this.scene.add(group);
    this.indicators.push({
      group,
      outerRing,
      innerFill,
      pulseRing,
      outerMat,
      fillMat,
      pulseMat,
      center: new THREE.Vector3(center.x, groundY, center.z),
      radius,
      elapsed: 0,
      anticipation,
      sparkTimer: 0,
      struck: false,
      lingerTimer: 0.22,
    });
  }

  /**
   * Tahap 2 & 3 Ultimate: tiang petir raksasa bercabang menghujam dari langit (y = 25 -> groundY).
   */
  spawnSkyBolt(
    x: number,
    groundY: number,
    z: number,
    opts?: {
      thickness?: number;
      duration?: number;
      branches?: number;
      withFlashLight?: boolean;
      flashIntensity?: number;
      flashDistance?: number;
    },
  ): void {
    if (this.disposed) return;
    const thickness = opts?.thickness ?? 0.28;
    const duration = opts?.duration ?? 0.42;
    const branchCount = opts?.branches ?? 3;

    const group = new THREE.Group();
    const ownedGeometries: THREE.BufferGeometry[] = [];
    const ownedMaterials: THREE.Material[] = [];

    const top = new THREE.Vector3(x + (Math.random() - 0.5) * 1.4, groundY + 25, z + (Math.random() - 0.5) * 1.4);
    const hit = new THREE.Vector3(x, groundY, z);

    const mainPts = this.buildZigzagPoints(top, hit, 10, 1.55, 0.2);

    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sheathMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const branchMat = new THREE.LineBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const outerArcMat = new THREE.LineBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    ownedMaterials.push(coreMat, sheathMat, branchMat, outerArcMat);

    // Batang utama meruncing ringan dari langit ke titik benturan
    for (let i = 0; i < mainPts.length - 1; i++) {
      const t = i / (mainPts.length - 1);
      const rCore = thickness * (1.15 - t * 0.25);
      const rSheath = rCore * 2.25;
      this.addCylinderSegment(group, mainPts[i], mainPts[i + 1], rCore, coreMat);
      this.addCylinderSegment(group, mainPts[i], mainPts[i + 1], rSheath, sheathMat);
    }

    // Cabang-cabang samping miring ke bawah untuk siluet halintar alami
    for (let b = 0; b < branchCount; b++) {
      const startIdx = 2 + Math.floor(Math.random() * Math.max(1, mainPts.length - 5));
      const bStart = mainPts[startIdx];
      const ang = Math.random() * Math.PI * 2;
      const spread = 2.6 + Math.random() * 2.8;
      const drop = 4.5 + Math.random() * 4.5;
      const bEnd = new THREE.Vector3(
        bStart.x + Math.cos(ang) * spread,
        Math.max(groundY + 1.2, bStart.y - drop),
        bStart.z + Math.sin(ang) * spread,
      );
      const bPts = this.buildZigzagPoints(bStart, bEnd, 4, 0.75, 0.2);
      const bGeo = new THREE.BufferGeometry().setFromPoints(bPts);
      ownedGeometries.push(bGeo);
      group.add(new THREE.Line(bGeo, b % 2 === 0 ? outerArcMat : branchMat));

      // Pertebal segmen pangkal cabang
      if (bPts.length >= 2) {
        this.addCylinderSegment(group, bPts[0], bPts[1], thickness * 0.42, coreMat);
      }
    }

    // Garis luar zigzag biru-putih melingkupi batang utama
    const arcGeo = new THREE.BufferGeometry().setFromPoints(
      this.buildZigzagPoints(top, hit, 9, 2.25, 0.22),
    );
    ownedGeometries.push(arcGeo);
    group.add(new THREE.Line(arcGeo, outerArcMat));

    let flashLight: THREE.PointLight | undefined;
    const flashPeak = opts?.flashIntensity ?? 42;
    if (opts?.withFlashLight) {
      flashLight = new THREE.PointLight(0xbde8ff, flashPeak, opts.flashDistance ?? 36, 1.8);
      flashLight.position.set(x, groundY + 3.2, z);
      group.add(flashLight);
    }

    this.scene.add(group);
    this.trails.push({
      group,
      ownedGeometries,
      ownedMaterials,
      life: duration,
      maxLife: duration,
      flickerPhase: Math.random() * Math.PI * 2,
      isSkyBolt: true,
      flashLight,
      flashPeak,
    });
  }

  /** Tandai indikator langit sudah mengeksekusi sambaran agar mulai meredup bersih */
  markIndicatorsStruck(): void {
    for (const ind of this.indicators) {
      ind.struck = true;
    }
  }

  update(dt: number, isSkyAnticipating: boolean, clockTime: number): void {
    if (this.disposed) return;

    // Redupkan langit saat antisipasi ulti, pulihkan mulus setelah sambaran selesai
    const hasSkyFlash = this.trails.some((t) => t.isSkyBolt && t.life > t.maxLife * 0.4);
    const dimTarget = isSkyAnticipating ? 1 : hasSkyFlash ? 0.25 : 0;
    const dampSpeed = isSkyAnticipating ? 14 : hasSkyFlash ? 12 : 4.5;
    this.activeDim = THREE.MathUtils.damp(this.activeDim, dimTarget, dampSpeed, dt);
    if (this.activeDim < 0.005 && dimTarget === 0) this.activeDim = 0;

    // Update jejak petir & tiang petir langit
    for (let i = this.trails.length - 1; i >= 0; i--) {
      const tr = this.trails[i];
      tr.life -= dt;
      if (tr.life <= 0) {
        this.disposeTrail(tr);
        this.trails.splice(i, 1);
        continue;
      }
      const ratio = tr.life / tr.maxLife;
      const flicker = tr.isSkyBolt
        ? 0.72 + Math.abs(Math.sin(clockTime * 68 + tr.flickerPhase)) * 0.35
        : 0.8 + Math.abs(Math.sin(clockTime * 52 + tr.flickerPhase)) * 0.25;
      const alpha = Math.pow(ratio, tr.isSkyBolt ? 0.75 : 1.0) * flicker;
      for (const m of tr.ownedMaterials) {
        if ('opacity' in m) {
          (m as THREE.MeshBasicMaterial | THREE.LineBasicMaterial).opacity = Math.min(1, alpha);
        }
      }
      if (tr.flashLight && tr.flashPeak) {
        // Kilatan biru-putih terang di awal lalu cepat meredup
        const flashRatio = Math.max(0, (ratio - 0.15) / 0.85);
        tr.flashLight.intensity = tr.flashPeak * flashRatio * flashRatio;
      }
    }

    // Update siluet afterimage
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      const img = this.afterimages[i];
      img.life -= dt;
      if (img.life <= 0) {
        this.disposeAfterimage(img);
        this.afterimages.splice(i, 1);
        continue;
      }
      const ratio = img.life / img.maxLife;
      const eased = ratio * ratio;
      img.materials[0].opacity = img.baseOpacity * eased;
      img.materials[1].opacity = img.baseOpacity * 0.72 * eased;
      img.group.scale.y = THREE.MathUtils.lerp(1.06, 1.0, ratio);
    }

    // Update percikan listrik
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.life -= dt;
      if (b.life <= 0) {
        this.disposeBurst(b);
        this.bursts.splice(i, 1);
        continue;
      }
      const ratio = b.life / b.maxLife;
      b.material.opacity = ratio;
      for (const s of b.shards) {
        s.vel.y -= s.gravity * dt;
        s.mesh.position.addScaledVector(s.vel, dt);
        if (s.mesh.position.y < s.groundY) {
          s.mesh.position.y = s.groundY;
          s.vel.y = Math.abs(s.vel.y) * 0.35;
        }
        s.mesh.lookAt(
          s.mesh.position.x + s.vel.x,
          s.mesh.position.y + s.vel.y,
          s.mesh.position.z + s.vel.z,
        );
        s.mesh.scale.set(ratio, ratio, 0.5 + ratio * 0.8);
      }
    }

    // Update cincin gelombang kejut
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.scene.remove(r.mesh);
        r.material.dispose();
        this.rings.splice(i, 1);
        continue;
      }
      const t = 1 - r.life / r.maxLife;
      const easeOut = 1 - Math.pow(1 - t, 3);
      r.mesh.scale.setScalar(THREE.MathUtils.lerp(r.startScale, r.endScale, easeOut));
      r.material.opacity = (1 - t) * 0.92;
    }

    // Update indikator radius petir (berkedip cepat saat antisipasi 0.25 dtk)
    for (let i = this.indicators.length - 1; i >= 0; i--) {
      const ind = this.indicators[i];
      ind.elapsed += dt;
      if (!ind.struck) {
        const blink = Math.sin(ind.elapsed * 52) > 0 ? 1 : 0.42;
        const p = Math.min(1, ind.elapsed / Math.max(0.05, ind.anticipation));
        ind.outerMat.opacity = 0.92 * blink;
        ind.fillMat.opacity = 0.14 + p * 0.24 * blink;
        ind.pulseRing.scale.setScalar(THREE.MathUtils.lerp(ind.radius * 0.2, ind.radius * 0.98, p));
        ind.pulseMat.opacity = 0.95;

        // Percikan statis kecil naik dari pinggiran lingkaran saat mengisi muatan
        ind.sparkTimer -= dt;
        if (ind.sparkTimer <= 0) {
          ind.sparkTimer = 0.08;
          const a = Math.random() * Math.PI * 2;
          const r = ind.radius * (0.45 + Math.random() * 0.5);
          const sp = new THREE.Vector3(
            ind.center.x + Math.cos(a) * r,
            ind.center.y,
            ind.center.z + Math.sin(a) * r,
          );
          this.spawnSparkBurst(sp, 3, 4.5, 0xfacc15, 0.18, 0.2);
        }
      } else {
        ind.lingerTimer -= dt;
        if (ind.lingerTimer <= 0) {
          this.disposeIndicator(ind);
          this.indicators.splice(i, 1);
          continue;
        }
        const ratio = ind.lingerTimer / 0.22;
        ind.outerMat.opacity = ratio * 0.8;
        ind.fillMat.opacity = ratio * 0.22;
        ind.pulseMat.opacity = 0;
      }
    }
  }

  private addCylinderSegment(
    group: THREE.Group,
    a: THREE.Vector3,
    b: THREE.Vector3,
    radius: number,
    material: THREE.Material,
  ): void {
    _segDir.subVectors(b, a);
    const len = _segDir.length();
    if (len < 0.001) return;
    _segMid.addVectors(a, b).multiplyScalar(0.5);
    _segDir.normalize();
    _tmpQuat.setFromUnitVectors(_up, _segDir);

    const seg = new THREE.Mesh(this.boltSegGeo, material);
    seg.position.copy(_segMid);
    seg.quaternion.copy(_tmpQuat);
    seg.scale.set(radius * 2, len * 1.03, radius * 2);
    group.add(seg);
  }

  private buildZigzagPoints(
    start: THREE.Vector3,
    end: THREE.Vector3,
    segments: number,
    jitter: number,
    verticalBias = 0.3,
  ): THREE.Vector3[] {
    const pts: THREE.Vector3[] = [start.clone()];
    _segDir.subVectors(end, start).normalize();
    if (Math.abs(_segDir.y) > 0.9) {
      _perpA.set(1, 0, 0);
    } else {
      _perpA.set(0, 1, 0);
    }
    _perpB.crossVectors(_segDir, _perpA).normalize();
    _perpA.crossVectors(_perpB, _segDir).normalize();

    for (let i = 1; i < segments; i++) {
      const t = i / segments;
      const p = new THREE.Vector3().lerpVectors(start, end, t);
      const envelope = Math.sin(t * Math.PI); // tajam di tengah, tepat di ujung
      const offB = (Math.random() - 0.5) * 2 * jitter * (0.45 + envelope * 0.65);
      const offA = (Math.random() - 0.5) * 2 * jitter * (0.3 + verticalBias * envelope);
      p.addScaledVector(_perpB, offB);
      p.addScaledVector(_perpA, offA);
      pts.push(p);
    }
    pts.push(end.clone());
    return pts;
  }

  private disposeTrail(tr: LightningTrailFx): void {
    this.scene.remove(tr.group);
    if (tr.flashLight) {
      tr.group.remove(tr.flashLight);
      tr.flashLight.dispose();
    }
    for (const g of tr.ownedGeometries) g.dispose();
    for (const m of tr.ownedMaterials) m.dispose();
  }

  private disposeAfterimage(img: AfterimageFx): void {
    this.scene.remove(img.group);
    for (const m of img.materials) m.dispose();
  }

  private disposeBurst(b: SparkBurstFx): void {
    this.scene.remove(b.group);
    b.material.dispose();
  }

  private disposeIndicator(ind: SkyStrikeIndicatorFx): void {
    this.scene.remove(ind.group);
    ind.outerMat.dispose();
    ind.fillMat.dispose();
    ind.pulseMat.dispose();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const tr of this.trails) this.disposeTrail(tr);
    for (const img of this.afterimages) this.disposeAfterimage(img);
    for (const b of this.bursts) this.disposeBurst(b);
    for (const r of this.rings) {
      this.scene.remove(r.mesh);
      r.material.dispose();
    }
    for (const ind of this.indicators) this.disposeIndicator(ind);
    this.trails = [];
    this.afterimages = [];
    this.bursts = [];
    this.rings = [];
    this.indicators = [];

    this.boltSegGeo.dispose();
    this.sparkGeo.dispose();
    this.ringGeo.dispose();
    this.thinRingGeo.dispose();
    this.discGeo.dispose();
    this.ghostTorsoGeo.dispose();
    this.ghostHeadGeo.dispose();
    this.ghostLimbGeo.dispose();
    this.ghostSashGeo.dispose();
    this.ghostBladeGeo.dispose();
  }
}
