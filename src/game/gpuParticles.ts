import * as THREE from 'three';
import type { GraphicsQuality } from '../types/game';
import { qualityToLevel } from './shaders';

/**
 * Pooled GPU-accelerated particle system using a single THREE.Points draw call
 * and custom vertex/fragment ShaderMaterial with zero per-frame JS allocations.
 *
 * Particle kinds:
 * 0 = glowing ember / dust puff / generic burst
 * 1 = sharp electric spark / diamond slash arc
 * 2 = water droplet / splash ring
 * 3 = crisp crystalline shard (e.g., "Perisai Hancur!")
 * 4 = soft smoke / trail wisp
 */

const MAX_CAPACITY = 1400;

export class GpuParticleSystem {
  public readonly points: THREE.Points;
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.ShaderMaterial;

  private readonly posAttr: THREE.BufferAttribute;
  private readonly velAttr: THREE.BufferAttribute;
  private readonly colAttr: THREE.BufferAttribute;
  private readonly metaAttr: THREE.BufferAttribute; // birthTime, life, size, kind
  private readonly physAttr: THREE.BufferAttribute; // gravity, drag

  private cursor = 0;
  private activeCap = 650;
  private simTime = 0;
  private quality: GraphicsQuality = 'seimbang';
  private readonly tempColor = new THREE.Color();

  constructor(quality: GraphicsQuality) {
    this.geometry = new THREE.BufferGeometry();

    const positions = new Float32Array(MAX_CAPACITY * 3);
    const velocities = new Float32Array(MAX_CAPACITY * 3);
    const colors = new Float32Array(MAX_CAPACITY * 3);
    const metas = new Float32Array(MAX_CAPACITY * 4);
    const physics = new Float32Array(MAX_CAPACITY * 2);

    // Push all initial particles into expired state far in the past
    for (let i = 0; i < MAX_CAPACITY; i++) {
      metas[i * 4] = -100;
      metas[i * 4 + 1] = 0.01;
      metas[i * 4 + 2] = 0.0;
    }

    this.posAttr = new THREE.BufferAttribute(positions, 3);
    this.velAttr = new THREE.BufferAttribute(velocities, 3);
    this.colAttr = new THREE.BufferAttribute(colors, 3);
    this.metaAttr = new THREE.BufferAttribute(metas, 4);
    this.physAttr = new THREE.BufferAttribute(physics, 2);

    this.posAttr.setUsage(THREE.DynamicDrawUsage);
    this.velAttr.setUsage(THREE.DynamicDrawUsage);
    this.colAttr.setUsage(THREE.DynamicDrawUsage);
    this.metaAttr.setUsage(THREE.DynamicDrawUsage);
    this.physAttr.setUsage(THREE.DynamicDrawUsage);

    this.geometry.setAttribute('position', this.posAttr);
    this.geometry.setAttribute('aVel', this.velAttr);
    this.geometry.setAttribute('aColor', this.colAttr);
    this.geometry.setAttribute('aMeta', this.metaAttr);
    this.geometry.setAttribute('aPhysics', this.physAttr);

    // Wide bounding sphere so particles never get frustum-culled mid-burst
    this.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 400);

    this.material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 1.5) },
        uSizeBoost: { value: 1.0 },
        uQuality: { value: qualityToLevel(quality) },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aVel;
        attribute vec3 aColor;
        attribute vec4 aMeta;    // x=birthTime, y=life, z=size, w=kind
        attribute vec2 aPhysics; // x=gravity, y=drag

        uniform float uTime;
        uniform float uPixelRatio;
        uniform float uSizeBoost;

        varying vec3 vColor;
        varying float vAlpha;
        varying float vKind;
        varying float vAge01;

        void main() {
          float age = uTime - aMeta.x;
          float life = max(aMeta.y, 0.001);
          if (age < 0.0 || age > life || aMeta.z <= 0.001) {
            vAlpha = 0.0;
            vColor = vec3(0.0);
            vKind = 0.0;
            vAge01 = 1.0;
            gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
            gl_PointSize = 0.0;
            return;
          }

          float t = age / life;
          vAge01 = t;
          vKind = aMeta.w;
          vColor = aColor;

          // Analytic damped ballistic motion — zero per-frame CPU updates
          float drag = max(aPhysics.y, 0.15);
          float dampedTime = (1.0 - exp(-drag * age)) / drag;
          vec3 worldPos = position + aVel * dampedTime;
          worldPos.y -= 0.5 * aPhysics.x * age * age;

          vec4 mvPos = modelViewMatrix * vec4(worldPos, 1.0);
          gl_Position = projectionMatrix * mvPos;

          float shrink = mix(1.0, 0.18, t * t);
          if (aMeta.w > 3.5) {
            // Smoke/wisp expands softly
            shrink = mix(0.65, 1.65, t);
          }
          float px = aMeta.z * shrink * uSizeBoost * uPixelRatio * (190.0 / max(-mvPos.z, 1.8));
          gl_PointSize = clamp(px, 1.5, 48.0);

          vAlpha = pow(max(1.0 - t, 0.0), aMeta.w > 3.5 ? 1.45 : 1.08);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vAlpha;
        varying float vKind;
        varying float vAge01;

        void main() {
          if (vAlpha <= 0.005) discard;
          vec2 c = gl_PointCoord - 0.5;
          float d = length(c);

          float shape = 0.0;
          vec3 col = vColor;

          if (vKind < 0.5) {
            // Soft glowing ember / energy orb
            if (d > 0.5) discard;
            float halo = exp(-d * d * 13.0);
            float core = smoothstep(0.24, 0.0, d);
            shape = halo * 0.92;
            col = mix(vColor, vec3(1.0, 0.98, 0.9), core * 0.65 * (1.0 - vAge01 * 0.6));
          } else if (vKind < 1.5) {
            // Crisp electric diamond / lightning spark
            float diamond = abs(c.x) * 1.15 + abs(c.y) * 1.15;
            float crossArm = exp(-min(abs(c.x), abs(c.y)) * 18.0) * smoothstep(0.5, 0.05, d);
            shape = clamp(smoothstep(0.46, 0.02, diamond) * 0.95 + crossArm * 0.72, 0.0, 1.0);
            if (shape < 0.02) discard;
            col = mix(vColor, vec3(1.0, 1.0, 1.0), smoothstep(0.26, 0.0, diamond) * 0.85);
          } else if (vKind < 2.5) {
            // Water droplet / splash halo
            if (d > 0.5) discard;
            float ring = smoothstep(0.48, 0.30, d) * smoothstep(0.06, 0.28, d);
            float core = smoothstep(0.26, 0.0, d);
            shape = clamp(core * 0.78 + ring * 0.55, 0.0, 1.0);
            col = mix(vColor, vec3(0.92, 0.98, 1.0), core * 0.75);
          } else if (vKind < 3.5) {
            // Shattered shield crystal shard
            float ang = vAge01 * 4.5 + vColor.r * 6.2;
            vec2 r = vec2(
              c.x * cos(ang) - c.y * sin(ang),
              c.x * sin(ang) + c.y * cos(ang)
            );
            float shard = max(abs(r.x) * 1.9, abs(r.y) * 0.95);
            if (shard > 0.44) discard;
            shape = smoothstep(0.44, 0.14, shard);
            col = mix(vColor, vec3(1.0, 0.96, 0.86), smoothstep(0.25, 0.0, shard) * 0.6);
          } else {
            // Soft drifting mist / aura wisp
            if (d > 0.5) discard;
            shape = exp(-d * d * 9.0) * 0.42;
          }

          gl_FragColor = vec4(col, shape * vAlpha);
        }
      `,
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 14;
    this.setQuality(quality);
  }

  public setQuality(quality: GraphicsQuality): void {
    this.quality = quality;
    const lvl = qualityToLevel(quality);
    this.material.uniforms.uQuality.value = lvl;
    this.material.uniforms.uPixelRatio.value =
      quality === 'hemat' ? 1.0 : Math.min(window.devicePixelRatio || 1, 1.5);
    this.material.uniforms.uSizeBoost.value =
      quality === 'hemat' ? 0.9 : quality === 'tinggi' ? 1.15 : 1.0;
    this.activeCap = quality === 'hemat' ? 240 : quality === 'tinggi' ? MAX_CAPACITY : 680;
    if (this.cursor >= this.activeCap) this.cursor = 0;
    this.geometry.setDrawRange(0, this.activeCap);
  }

  public update(time: number): void {
    this.simTime = time;
    this.material.uniforms.uTime.value = time;
  }

  public clear(): void {
    const metas = this.metaAttr.array as Float32Array;
    for (let i = 0; i < MAX_CAPACITY; i++) {
      metas[i * 4] = -100;
      metas[i * 4 + 2] = 0;
    }
    this.metaAttr.needsUpdate = true;
    this.cursor = 0;
  }

  private emitOne(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    r: number,
    g: number,
    b: number,
    life: number,
    size: number,
    gravity: number,
    drag: number,
    kind: number,
  ): void {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.activeCap;

    const i3 = i * 3;
    const i4 = i * 4;
    const i2 = i * 2;

    const pos = this.posAttr.array as Float32Array;
    const vel = this.velAttr.array as Float32Array;
    const col = this.colAttr.array as Float32Array;
    const meta = this.metaAttr.array as Float32Array;
    const phys = this.physAttr.array as Float32Array;

    pos[i3] = x;
    pos[i3 + 1] = y;
    pos[i3 + 2] = z;

    vel[i3] = vx;
    vel[i3 + 1] = vy;
    vel[i3 + 2] = vz;

    col[i3] = r;
    col[i3 + 1] = g;
    col[i3 + 2] = b;

    meta[i4] = this.simTime;
    meta[i4 + 1] = life;
    meta[i4 + 2] = size;
    meta[i4 + 3] = kind;

    phys[i2] = gravity;
    phys[i2 + 1] = drag;
  }

  private flush(): void {
    this.posAttr.needsUpdate = true;
    this.velAttr.needsUpdate = true;
    this.colAttr.needsUpdate = true;
    this.metaAttr.needsUpdate = true;
    this.physAttr.needsUpdate = true;
  }

  private scaleCount(count: number): number {
    if (this.quality === 'hemat') return Math.max(2, Math.round(count * 0.48));
    if (this.quality === 'tinggi') return Math.round(count * 1.65);
    return count;
  }

  public burst(
    pos: THREE.Vector3,
    colorHex: number,
    count = 10,
    speed = 5,
    scale = 1,
    gravity = 12,
    kind = 0,
  ): void {
    this.tempColor.setHex(colorHex);
    const n = this.scaleCount(count);
    for (let i = 0; i < n; i++) {
      const theta = Math.random() * Math.PI * 2;
      const spd = speed * (0.38 + Math.random() * 0.85);
      const vx = Math.cos(theta) * spd;
      const vz = Math.sin(theta) * spd;
      const vy = (0.42 + Math.random() * 0.95) * speed * 0.95;
      const jitter = 0.82 + Math.random() * 0.32;
      this.emitOne(
        pos.x + (Math.random() - 0.5) * 0.25,
        pos.y + (Math.random() - 0.5) * 0.25,
        pos.z + (Math.random() - 0.5) * 0.25,
        vx,
        vy,
        vz,
        Math.min(1, this.tempColor.r * jitter),
        Math.min(1, this.tempColor.g * jitter),
        Math.min(1, this.tempColor.b * jitter),
        0.26 + Math.random() * 0.34,
        (0.18 + Math.random() * 0.16) * scale,
        gravity,
        1.8 + Math.random() * 1.6,
        kind,
      );
    }
    this.flush();
  }

  /** Crisp high-voltage electric spark & aura trail burst (Kilat Jaya). */
  public burstElectric(pos: THREE.Vector3, count = 14, scale = 1.0): void {
    const n = this.scaleCount(count);
    for (let i = 0; i < n; i++) {
      const theta = Math.random() * Math.PI * 2;
      const spd = (3.5 + Math.random() * 8.2) * scale;
      const isWhite = Math.random() > 0.55;
      const r = isWhite ? 0.98 : 0.28;
      const g = isWhite ? 0.96 : 0.88;
      const b = 1.0;
      this.emitOne(
        pos.x + (Math.random() - 0.5) * 0.3,
        pos.y + (Math.random() - 0.5) * 0.3,
        pos.z + (Math.random() - 0.5) * 0.3,
        Math.cos(theta) * spd,
        (Math.random() - 0.15) * spd * 0.85,
        Math.sin(theta) * spd,
        r,
        g,
        b,
        0.16 + Math.random() * 0.24,
        (0.24 + Math.random() * 0.18) * scale,
        3.5,
        3.8,
        1,
      );
    }
    this.flush();
  }

  /** Swirling water droplets & sea mist (Raja Samudra "Gelombang Samudra"). */
  public burstWaterSplash(pos: THREE.Vector3, count = 20, scale = 1.1): void {
    const n = this.scaleCount(count);
    for (let i = 0; i < n; i++) {
      const theta = Math.random() * Math.PI * 2;
      const spd = (2.8 + Math.random() * 6.5) * scale;
      const cyan = Math.random();
      this.emitOne(
        pos.x + (Math.random() - 0.5) * 0.7,
        pos.y + Math.random() * 0.35,
        pos.z + (Math.random() - 0.5) * 0.7,
        Math.cos(theta) * spd,
        (3.8 + Math.random() * 6.2) * scale,
        Math.sin(theta) * spd,
        0.22 + cyan * 0.48,
        0.72 + cyan * 0.24,
        1.0,
        0.38 + Math.random() * 0.42,
        (0.22 + Math.random() * 0.22) * scale,
        15.5,
        1.2,
        2,
      );
    }
    this.flush();
  }

  /** Crystalline shattering barrier fragments ("Perisai Hancur!"). */
  public burstShieldShatter(pos: THREE.Vector3, colorHex: number, count = 36, scale = 1.25): void {
    this.tempColor.setHex(colorHex);
    const n = this.scaleCount(count);
    for (let i = 0; i < n; i++) {
      const theta = Math.random() * Math.PI * 2;
      const elev = (Math.random() - 0.2) * Math.PI * 0.65;
      const spd = (4.8 + Math.random() * 9.5) * scale;
      const cosE = Math.cos(elev);
      const bright = 0.85 + Math.random() * 0.45;
      this.emitOne(
        pos.x + Math.cos(theta) * 1.15 * cosE,
        pos.y + Math.sin(elev) * 1.05,
        pos.z + Math.sin(theta) * 1.15 * cosE,
        Math.cos(theta) * cosE * spd,
        Math.sin(elev) * spd + 2.5,
        Math.sin(theta) * cosE * spd,
        Math.min(1, this.tempColor.r * bright),
        Math.min(1, this.tempColor.g * bright),
        Math.min(1, this.tempColor.b * bright),
        0.48 + Math.random() * 0.45,
        (0.28 + Math.random() * 0.26) * scale,
        14.0,
        1.4,
        3,
      );
    }
    this.flush();
  }

  /** Lightweight trail spark emitted along dashes, sprints, and weapon swings. */
  public emitTrail(
    pos: THREE.Vector3,
    colorHex: number,
    size = 0.24,
    life = 0.24,
    kind = 0,
  ): void {
    this.tempColor.setHex(colorHex);
    this.emitOne(
      pos.x + (Math.random() - 0.5) * 0.22,
      pos.y + (Math.random() - 0.5) * 0.22,
      pos.z + (Math.random() - 0.5) * 0.22,
      (Math.random() - 0.5) * 1.2,
      0.6 + Math.random() * 1.4,
      (Math.random() - 0.5) * 1.2,
      this.tempColor.r,
      this.tempColor.g,
      this.tempColor.b,
      life,
      size,
      -0.8,
      2.6,
      kind,
    );
    this.flush();
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
