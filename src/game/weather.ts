import * as THREE from 'three';
import type { GraphicsQuality } from '../types/game';
import type { ZoneInfo } from './environments';

interface WeatherParticle {
  ox: number; // local offset X around player
  oy: number; // local offset Y above player ground
  oz: number; // local offset Z around player
  speed: number;
  phase: number;
  rotSpeed: number;
  scale: number;
}

const _dummy = new THREE.Object3D();

export class WeatherSystem {
  private group = new THREE.Group();
  private rainMesh: THREE.InstancedMesh;
  private windMesh: THREE.InstancedMesh;
  private sandMesh: THREE.InstancedMesh;
  private leafMesh: THREE.InstancedMesh;
  private heatMesh: THREE.InstancedMesh;

  private rainData: WeatherParticle[] = [];
  private windData: WeatherParticle[] = [];
  private sandData: WeatherParticle[] = [];
  private leafData: WeatherParticle[] = [];
  private heatData: WeatherParticle[] = [];

  private rainOpacity = 0;
  private windOpacity = 0;
  private sandOpacity = 0;
  private leafOpacity = 0;
  private heatOpacity = 0;

  public lightningFlash = 0;
  private lightningCooldown = 6;
  private time = 0;
  private qualityRatio = 0.78;

  public setQuality(quality: GraphicsQuality): void {
    this.qualityRatio = quality === 'hemat' ? 0.38 : quality === 'tinggi' ? 1.0 : 0.74;
    this.rainMesh.count = Math.max(12, Math.round(this.rainData.length * this.qualityRatio));
    this.windMesh.count = Math.max(6, Math.round(this.windData.length * this.qualityRatio));
    this.sandMesh.count = Math.max(12, Math.round(this.sandData.length * this.qualityRatio));
    this.leafMesh.count = Math.max(10, Math.round(this.leafData.length * this.qualityRatio));
    this.heatMesh.count = Math.max(8, Math.round(this.heatData.length * this.qualityRatio));
  }

  constructor(scene: THREE.Scene, isSoftwareGl: boolean) {
    const scaleCount = (n: number) => (isSoftwareGl ? Math.max(16, Math.round(n * 0.45)) : n);

    const makePool = (count: number, spanX: number, spanY: number, spanZ: number, minSpd: number, maxSpd: number): WeatherParticle[] => {
      const arr: WeatherParticle[] = [];
      for (let i = 0; i < count; i++) {
        arr.push({
          ox: (Math.random() - 0.5) * spanX,
          oy: Math.random() * spanY,
          oz: (Math.random() - 0.5) * spanZ,
          speed: minSpd + Math.random() * (maxSpd - minSpd),
          phase: Math.random() * Math.PI * 2,
          rotSpeed: 1.5 + Math.random() * 3.5,
          scale: 0.7 + Math.random() * 0.75,
        });
      }
      return arr;
    };

    // 1. Rain streaks
    const rainCount = scaleCount(180);
    this.rainData = makePool(rainCount, 58, 28, 48, 28, 38);
    this.rainMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.06, 1.85, 0.06),
      new THREE.MeshBasicMaterial({ color: 0xc2e2ff, transparent: true, opacity: 0, depthWrite: false }),
      rainCount,
    );
    this.rainMesh.frustumCulled = false;

    // 2. Wind gust ribbons (deburan angin kencang)
    const windCount = scaleCount(34);
    this.windData = makePool(windCount, 68, 16, 46, 22, 34);
    this.windMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(4.8, 0.11, 0.11),
      new THREE.MeshBasicMaterial({ color: 0xe6f4ff, transparent: true, opacity: 0, depthWrite: false }),
      windCount,
    );
    this.windMesh.frustumCulled = false;

    // 3. Blowing desert sand & dust grains
    const sandCount = scaleCount(150);
    this.sandData = makePool(sandCount, 62, 16, 48, 14, 24);
    this.sandMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.24, 0.24, 0.24),
      new THREE.MeshBasicMaterial({ color: 0xe8bc76, transparent: true, opacity: 0, depthWrite: false }),
      sandCount,
    );
    this.sandMesh.frustumCulled = false;

    // 4. Falling tumbling colorful leaves
    const leafCount = scaleCount(90);
    this.leafData = makePool(leafCount, 56, 22, 46, 2.2, 4.2);
    this.leafMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.46, 0.08, 0.34),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }),
      leafCount,
    );
    this.leafMesh.frustumCulled = false;
    const leafPalette = [0x4c9e45, 0x8cc642, 0xd9a02b, 0xc7542a, 0xebe06d];
    const col = new THREE.Color();
    for (let i = 0; i < leafCount; i++) {
      col.setHex(leafPalette[i % leafPalette.length]);
      this.leafMesh.setColorAt(i, col);
    }

    // 5. Rising warm heatwave motes / golden dust in sunny weather
    const heatCount = scaleCount(50);
    this.heatData = makePool(heatCount, 52, 14, 42, 0.8, 1.9);
    this.heatMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.22, 0.22, 0.22),
      new THREE.MeshBasicMaterial({ color: 0xffe49c, transparent: true, opacity: 0, depthWrite: false }),
      heatCount,
    );
    this.heatMesh.frustumCulled = false;

    this.group.add(this.rainMesh, this.windMesh, this.sandMesh, this.leafMesh, this.heatMesh);
    scene.add(this.group);
  }

  update(dt: number, anchorX: number, anchorY: number, anchorZ: number, zone: ZoneInfo): void {
    this.time += dt;
    const kind = zone.weatherKind;
    const windStr = zone.windStrength;
    const wx = zone.windDirX;
    const wz = zone.windDirZ;

    // Smoothly fade active weather layers in/out when entering a new zone
    this.rainOpacity = THREE.MathUtils.damp(this.rainOpacity, kind === 'hujan_deras' ? 0.65 : 0, 2.5, dt);
    this.windOpacity = THREE.MathUtils.damp(
      this.windOpacity,
      kind === 'angin_kencang' ? 0.56 : kind === 'hujan_deras' || kind === 'badai_pasir' ? 0.26 : 0,
      2.5,
      dt,
    );
    this.sandOpacity = THREE.MathUtils.damp(
      this.sandOpacity,
      kind === 'badai_pasir' ? 0.72 : kind === 'angin_kencang' ? 0.24 : 0,
      2.5,
      dt,
    );
    this.leafOpacity = THREE.MathUtils.damp(
      this.leafOpacity,
      kind === 'daun_gugur' ? 0.92 : kind === 'angin_kencang' ? 0.52 : zone.zoneKey === 'valley' ? 0.28 : 0,
      2.5,
      dt,
    );
    this.heatOpacity = THREE.MathUtils.damp(this.heatOpacity, kind === 'cerah_panas' ? 0.62 : 0, 2.5, dt);

    // Occasional lightning flash during heavy rain!
    if (kind === 'hujan_deras') {
      this.lightningCooldown -= dt;
      if (this.lightningCooldown <= 0) {
        this.lightningFlash = 1.0;
        this.lightningCooldown = 5.5 + Math.random() * 8;
      }
    }
    this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.8);

    // Rain update
    this.rainMesh.visible = this.rainOpacity > 0.02;
    if (this.rainMesh.visible) {
      (this.rainMesh.material as THREE.MeshBasicMaterial).opacity = this.rainOpacity;
      const tilt = wx * windStr * 0.14;
      for (let i = 0; i < this.rainData.length; i++) {
        const p = this.rainData[i];
        p.oy -= p.speed * dt;
        p.ox += wx * windStr * 3.2 * dt;
        p.oz += wz * windStr * 1.4 * dt;
        if (p.oy < -1) {
          p.oy = 26;
          p.ox = (Math.random() - 0.5) * 58;
          p.oz = (Math.random() - 0.5) * 48;
        }
        _dummy.position.set(anchorX + p.ox, anchorY + p.oy, anchorZ + p.oz);
        _dummy.rotation.set(0, 0, -tilt);
        _dummy.scale.set(1, p.scale, 1);
        _dummy.updateMatrix();
        this.rainMesh.setMatrixAt(i, _dummy.matrix);
      }
      this.rainMesh.instanceMatrix.needsUpdate = true;
    }

    // Wind gust ribbons update
    this.windMesh.visible = this.windOpacity > 0.02;
    if (this.windMesh.visible) {
      (this.windMesh.material as THREE.MeshBasicMaterial).opacity = this.windOpacity;
      const yaw = Math.atan2(-wz, wx);
      for (let i = 0; i < this.windData.length; i++) {
        const p = this.windData[i];
        p.ox += wx * p.speed * windStr * 0.85 * dt;
        p.oz += wz * p.speed * windStr * 0.4 * dt;
        if (p.ox > 34) p.ox = -34;
        if (p.ox < -34) p.ox = 34;
        if (p.oz > 23) p.oz = -23;
        if (p.oz < -23) p.oz = 23;
        _dummy.position.set(
          anchorX + p.ox,
          anchorY + 1.2 + p.oy + Math.sin(this.time * 4 + p.phase) * 0.65,
          anchorZ + p.oz,
        );
        _dummy.rotation.set(0, yaw, 0);
        _dummy.scale.set(p.scale * (0.85 + windStr * 0.25), 1, 1);
        _dummy.updateMatrix();
        this.windMesh.setMatrixAt(i, _dummy.matrix);
      }
      this.windMesh.instanceMatrix.needsUpdate = true;
    }

    // Blowing sand/dust update
    this.sandMesh.visible = this.sandOpacity > 0.02;
    if (this.sandMesh.visible) {
      (this.sandMesh.material as THREE.MeshBasicMaterial).opacity = this.sandOpacity;
      for (let i = 0; i < this.sandData.length; i++) {
        const p = this.sandData[i];
        p.ox += wx * p.speed * windStr * 0.68 * dt;
        p.oz += wz * p.speed * windStr * 0.35 * dt;
        p.oy += Math.sin(this.time * 2.8 + p.phase) * 0.9 * dt;
        if (p.ox > 31) p.ox = -31;
        if (p.ox < -31) p.ox = 31;
        if (p.oz > 24) p.oz = -24;
        if (p.oz < -24) p.oz = 24;
        if (p.oy < 0.2) p.oy = 12;
        if (p.oy > 15) p.oy = 1;
        _dummy.position.set(anchorX + p.ox, anchorY + p.oy, anchorZ + p.oz);
        _dummy.rotation.set(this.time * p.rotSpeed, this.time * p.rotSpeed * 0.7, 0);
        _dummy.scale.setScalar(p.scale);
        _dummy.updateMatrix();
        this.sandMesh.setMatrixAt(i, _dummy.matrix);
      }
      this.sandMesh.instanceMatrix.needsUpdate = true;
    }

    // Falling tumbling leaves update
    this.leafMesh.visible = this.leafOpacity > 0.02;
    if (this.leafMesh.visible) {
      (this.leafMesh.material as THREE.MeshBasicMaterial).opacity = this.leafOpacity;
      for (let i = 0; i < this.leafData.length; i++) {
        const p = this.leafData[i];
        p.oy -= p.speed * dt;
        p.ox += (wx * windStr * 3.8 + Math.sin(this.time * 2.4 + p.phase) * 2.1) * dt;
        p.oz += (wz * windStr * 1.4 + Math.cos(this.time * 1.9 + p.phase) * 1.1) * dt;
        if (p.ox > 28) p.ox = -28;
        if (p.ox < -28) p.ox = 28;
        if (p.oy < -0.5) {
          p.oy = 19 + Math.random() * 4;
          p.ox = (Math.random() - 0.5) * 54;
          p.oz = (Math.random() - 0.5) * 44;
        }
        _dummy.position.set(anchorX + p.ox, anchorY + p.oy, anchorZ + p.oz);
        _dummy.rotation.set(
          this.time * p.rotSpeed + p.phase,
          this.time * p.rotSpeed * 0.6,
          Math.sin(this.time * 3 + p.phase) * 0.9,
        );
        _dummy.scale.setScalar(p.scale);
        _dummy.updateMatrix();
        this.leafMesh.setMatrixAt(i, _dummy.matrix);
      }
      this.leafMesh.instanceMatrix.needsUpdate = true;
    }

    // Heatwave glowing motes update
    this.heatMesh.visible = this.heatOpacity > 0.02;
    if (this.heatMesh.visible) {
      (this.heatMesh.material as THREE.MeshBasicMaterial).opacity = this.heatOpacity;
      for (let i = 0; i < this.heatData.length; i++) {
        const p = this.heatData[i];
        p.oy += p.speed * dt;
        p.ox += Math.sin(this.time * 1.4 + p.phase) * 0.8 * dt;
        if (p.oy > 14) p.oy = 0.4;
        _dummy.position.set(anchorX + p.ox, anchorY + p.oy, anchorZ + p.oz);
        _dummy.rotation.set(0, this.time + p.phase, 0);
        _dummy.scale.setScalar(p.scale * 0.75);
        _dummy.updateMatrix();
        this.heatMesh.setMatrixAt(i, _dummy.matrix);
      }
      this.heatMesh.instanceMatrix.needsUpdate = true;
    }
  }

  dispose(scene: THREE.Scene): void {
    scene.remove(this.group);
    for (const m of [this.rainMesh, this.windMesh, this.sandMesh, this.leafMesh, this.heatMesh]) {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
  }
}
