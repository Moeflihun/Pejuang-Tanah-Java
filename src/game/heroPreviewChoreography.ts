import * as THREE from 'three';
import type { CharacterDefinition } from '../types/game';
import type { ArticulatedFighter } from './models';

export interface MartialPose {
  bodyX: number;
  bodyRotZ: number;
  upperRX: number;
  upperRY: number;
  upperRZ: number;
  headRX: number;
  headRY: number;
  armLRX: number;
  armLRY: number;
  armLRZ: number;
  armRRX: number;
  armRRY: number;
  armRRZ: number;
  wpRX: number;
  wpRZ: number;
  legLRX: number;
  legLRZ: number;
  kneeLRX: number;
  ankleLRX: number;
  legRRX: number;
  legRRZ: number;
  kneeRRX: number;
  ankleRRX: number;
}

export interface MartialState {
  phase: 'idle' | 'windup' | 'snap' | 'hold' | 'recover';
  phaseTime: number;
  jurusIndex: number;
  flare: number;
}

export interface WeaponEmissiveEntry {
  mat: THREE.MeshStandardMaterial;
  base: number;
}

export function createMartialState(): MartialState {
  return { phase: 'idle', phaseTime: 0.4, jurusIndex: 0, flare: 0 };
}

// Martial arts easing curves: slow coiled wind-up, explosive snap, silky recovery
function easeInOutSine(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return -(Math.cos(Math.PI * c) - 1) * 0.5;
}

function easeInCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * c;
}

function easeOutExpo(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c >= 1 ? 1 : 1 - Math.pow(2, -9 * c);
}

// Zero-GC reusable pose buffers
const _idlePose: MartialPose = {
  bodyX: 0, bodyRotZ: 0,
  upperRX: 0, upperRY: 0, upperRZ: 0,
  headRX: 0, headRY: 0,
  armLRX: 0, armLRY: 0, armLRZ: 0,
  armRRX: 0, armRRY: 0, armRRZ: 0,
  wpRX: 0, wpRZ: 0,
  legLRX: 0, legLRZ: 0, kneeLRX: 0, ankleLRX: 0,
  legRRX: 0, legRRZ: 0, kneeRRX: 0, ankleRRX: 0,
};
const _outPose: MartialPose = { ..._idlePose };

function lerpPose(out: MartialPose, a: MartialPose, b: MartialPose, k: number): void {
  out.bodyX = a.bodyX + (b.bodyX - a.bodyX) * k;
  out.bodyRotZ = a.bodyRotZ + (b.bodyRotZ - a.bodyRotZ) * k;
  out.upperRX = a.upperRX + (b.upperRX - a.upperRX) * k;
  out.upperRY = a.upperRY + (b.upperRY - a.upperRY) * k;
  out.upperRZ = a.upperRZ + (b.upperRZ - a.upperRZ) * k;
  out.headRX = a.headRX + (b.headRX - a.headRX) * k;
  out.headRY = a.headRY + (b.headRY - a.headRY) * k;
  out.armLRX = a.armLRX + (b.armLRX - a.armLRX) * k;
  out.armLRY = a.armLRY + (b.armLRY - a.armLRY) * k;
  out.armLRZ = a.armLRZ + (b.armLRZ - a.armLRZ) * k;
  out.armRRX = a.armRRX + (b.armRRX - a.armRRX) * k;
  out.armRRY = a.armRRY + (b.armRRY - a.armRRY) * k;
  out.armRRZ = a.armRRZ + (b.armRRZ - a.armRRZ) * k;
  out.wpRX = a.wpRX + (b.wpRX - a.wpRX) * k;
  out.wpRZ = a.wpRZ + (b.wpRZ - a.wpRZ) * k;
  out.legLRX = a.legLRX + (b.legLRX - a.legLRX) * k;
  out.legLRZ = a.legLRZ + (b.legLRZ - a.legLRZ) * k;
  out.kneeLRX = a.kneeLRX + (b.kneeLRX - a.kneeLRX) * k;
  out.ankleLRX = a.ankleLRX + (b.ankleLRX - a.ankleLRX) * k;
  out.legRRX = a.legRRX + (b.legRRX - a.legRRX) * k;
  out.legRRZ = a.legRRZ + (b.legRRZ - a.legRRZ) * k;
  out.kneeRRX = a.kneeRRX + (b.kneeRRX - a.kneeRRX) * k;
  out.ankleRRX = a.ankleRRX + (b.ankleRRX - a.ankleRRX) * k;
}

interface ChoreographyProfile {
  turntableSpeed: number;
  durIdle: number;
  durWindup: number;
  durSnap: number;
  durHold: number;
  durRecover: number;
  holdShakeAmp: number;
  impactDip: number;
  crystalSpinBase: number;
  crystalBaseEmissive: number;
  fillIdle: (out: MartialPose, weightShift: number, breath: number, elapsed: number) => void;
  windup: MartialPose[];
  snap: MartialPose[];
}

// Konvensi koordinat Three.js (karakter menghadap +Z):
// - armR di -X (tangan kanan karakter): armRRZ < 0 mengayun KELUAR ke samping kanan (aman dari badan!)
//   armRRY < 0 mengarahkan ujung senjata sedikit keluar menjauhi badan.
// - armL di +X (tangan kiri karakter): armLRZ > 0 mengayun KELUAR ke samping kiri (aman dari badan!)
//   armLRY > 0 mengarahkan lengan kiri sedikit keluar/muka.
// - upperRY < 0 memutar bahu kanan (-X) ke belakang (ancang-ancang / kuda-kuda kanan di belakang).
// - upperRY > 0 memutar bahu kanan (-X) ke depan (eksekusi / snap serangan tangan kanan).

// ---------------------------------------------------------------------------
// 1. Raden Agni (Pencak Silat Bara Merapi)
// ---------------------------------------------------------------------------
const RADEN_AGNI_PROFILE: ChoreographyProfile = {
  turntableSpeed: 0.46,
  durIdle: 2.45,
  durWindup: 0.42,
  durSnap: 0.14,
  durHold: 0.35,
  durRecover: 0.56,
  holdShakeAmp: 0.006,
  impactDip: 0,
  crystalSpinBase: 0.9,
  crystalBaseEmissive: 0.65,
  fillIdle: (out, weightShift, breath, elapsed) => {
    out.bodyX = weightShift * 0.048;
    out.bodyRotZ = -weightShift * 0.025;
    out.upperRX = 0.11 + breath * 0.024;
    out.upperRY = -0.22 + weightShift * 0.05;
    out.upperRZ = weightShift * 0.02;
    out.headRX = -0.07 - breath * 0.02;
    out.headRY = 0.22 - weightShift * 0.04 + Math.sin(elapsed * 0.95) * 0.07;
    // Tangan kiri (+X) siaga di samping-depan dada; tangan kanan (-X) pegang senjata di samping kanan
    out.armLRX = -0.94 + breath * 0.055;
    out.armLRY = 0.22;
    out.armLRZ = 0.28 + weightShift * 0.03;
    out.armRRX = -0.18 - breath * 0.04;
    out.armRRY = -0.22;
    out.armRRZ = -0.34 - weightShift * 0.025;
    out.wpRX = -0.22;
    out.wpRZ = 0.12;
    out.legLRX = -0.34 - weightShift * 0.03;
    out.legLRZ = -0.04;
    out.kneeLRX = 0.54 + weightShift * 0.04 + breath * 0.025;
    out.ankleLRX = -(out.legLRX + out.kneeLRX);
    out.legRRX = 0.18 - weightShift * 0.02;
    out.legRRZ = 0.05;
    out.kneeRRX = 0.28 - weightShift * 0.03 + breath * 0.02;
    out.ankleRRX = -(out.legRRX + out.kneeRRX);
  },
  windup: [
    // Jurus 1 — Tebasan Naga Api (bahu kanan mundur ke belakang, pedang terangkat di samping kanan atas)
    {
      bodyX: -0.05, bodyRotZ: 0.04,
      upperRX: 0.04, upperRY: -0.52, upperRZ: 0.04,
      headRX: -0.08, headRY: 0.44,
      armLRX: -1.12, armLRY: 0.18, armLRZ: 0.36,
      armRRX: -2.24, armRRY: -0.32, armRRZ: -0.58,
      wpRX: -0.32, wpRZ: -0.18,
      legLRX: -0.32, legLRZ: -0.04, kneeLRX: 0.54, ankleLRX: -0.22,
      legRRX: 0.22, legRRZ: 0.05, kneeRRX: 0.26, ankleRRX: -0.48,
    },
    // Jurus 2 — Pukulan Lurus & Tangkisan (tarik senjata di samping pinggul kanan)
    {
      bodyX: -0.05, bodyRotZ: 0.03,
      upperRX: 0.08, upperRY: -0.42, upperRZ: 0.03,
      headRX: -0.06, headRY: 0.38,
      armLRX: -0.62, armLRY: 0.18, armLRZ: 0.42,
      armRRX: 0.52, armRRY: -0.22, armRRZ: -0.34,
      wpRX: -0.16, wpRZ: 0.1,
      legLRX: -0.34, legLRZ: -0.04, kneeLRX: 0.56, ankleLRX: -0.22,
      legRRX: 0.2, legRRZ: 0.04, kneeRRX: 0.28, ankleRRX: -0.48,
    },
    // Jurus 3 — Langkah & Tendangan Sabit Rendah
    {
      bodyX: -0.05, bodyRotZ: 0.05,
      upperRX: 0.1, upperRY: -0.38, upperRZ: 0.05,
      headRX: -0.05, headRY: 0.34,
      armLRX: -1.08, armLRY: 0.22, armLRZ: 0.3,
      armRRX: -0.78, armRRY: -0.22, armRRZ: -0.38,
      wpRX: 0.14, wpRZ: 0.12,
      legLRX: -0.28, legLRZ: -0.04, kneeLRX: 0.48, ankleLRX: -0.2,
      legRRX: -0.48, legRRZ: -0.1, kneeRRX: 1.02, ankleRRX: -0.25,
    },
  ],
  snap: [
    // Jurus 1 — Tebasan Naga Api (cambuk bahu kanan ke depan, tebasan diagonal bersih di depan-kanan badan, hikite kiri)
    {
      bodyX: 0.06, bodyRotZ: -0.04,
      upperRX: 0.22, upperRY: 0.56, upperRZ: -0.06,
      headRX: -0.14, headRY: -0.5,
      armLRX: 0.52, armLRY: 0.16, armLRZ: 0.26,
      armRRX: -1.18, armRRY: 0.14, armRRZ: -0.24,
      wpRX: 0.82, wpRZ: 0.2,
      legLRX: -0.46, legLRZ: -0.06, kneeLRX: 0.68, ankleLRX: -0.22,
      legRRX: 0.26, legRRZ: 0.06, kneeRRX: 0.22, ankleRRX: -0.48,
    },
    // Jurus 2 — Pukulan Lurus & Tangkisan (tangkisan kiri atas + dorongan kanan lurus tajam di samping-depan bahu)
    {
      bodyX: 0.06, bodyRotZ: -0.04,
      upperRX: 0.18, upperRY: 0.52, upperRZ: -0.04,
      headRX: -0.12, headRY: -0.48,
      armLRX: -1.86, armLRY: 0.26, armLRZ: 0.52,
      armRRX: -1.48, armRRY: -0.08, armRRZ: -0.22,
      wpRX: 0.92, wpRZ: 0.0,
      legLRX: -0.44, legLRZ: -0.05, kneeLRX: 0.64, ankleLRX: -0.2,
      legRRX: 0.24, legRRZ: 0.06, kneeRRX: 0.24, ankleRRX: -0.48,
    },
    // Jurus 3 — Tendangan Sabit Rendah (kaki kanan menyentak ke depan-luar, lengan kanan tetap di luar badan)
    {
      bodyX: -0.06, bodyRotZ: 0.07,
      upperRX: -0.1, upperRY: 0.3, upperRZ: -0.1,
      headRX: 0.08, headRY: -0.28,
      armLRX: -1.16, armLRY: 0.28, armLRZ: 0.44,
      armRRX: 0.18, armRRY: -0.24, armRRZ: -0.46,
      wpRX: -0.2, wpRZ: 0.14,
      legLRX: -0.24, legLRZ: -0.02, kneeLRX: 0.42, ankleLRX: -0.18,
      legRRX: -1.26, legRRZ: -0.2, kneeRRX: 0.22, ankleRRX: 0.42,
    },
  ],
};

// ---------------------------------------------------------------------------
// 2. Tipe Gada / Palu / Raksasa (Gatot Loha & Raksa Agung)
// ---------------------------------------------------------------------------
function makeHeavyProfile(isTitan: boolean): ChoreographyProfile {
  return {
    turntableSpeed: isTitan ? 0.38 : 0.42,
    durIdle: isTitan ? 2.85 : 2.7,
    durWindup: isTitan ? 0.68 : 0.6,
    durSnap: isTitan ? 0.17 : 0.16,
    durHold: 0.35,
    durRecover: isTitan ? 0.78 : 0.7,
    holdShakeAmp: isTitan ? 0.022 : 0.016,
    impactDip: isTitan ? 0.045 : 0.032,
    crystalSpinBase: 0.55,
    crystalBaseEmissive: isTitan ? 0.42 : 0.6,
    fillIdle: (out, weightShift, breath, elapsed) => {
      out.bodyX = weightShift * 0.036;
      out.bodyRotZ = -weightShift * 0.018;
      out.upperRX = 0.09 + breath * 0.022;
      out.upperRY = -0.16 + weightShift * 0.045;
      out.upperRZ = weightShift * 0.016;
      out.headRX = -0.06 - breath * 0.016;
      out.headRY = 0.16 - weightShift * 0.04 + Math.sin(elapsed * 0.72) * 0.05;
      out.armLRX = -0.78 + breath * 0.04;
      out.armLRY = 0.2;
      out.armLRZ = 0.34 + weightShift * 0.025;
      out.armRRX = -0.34 - breath * 0.03;
      out.armRRY = -0.22;
      out.armRRZ = -0.38 - weightShift * 0.02;
      out.wpRX = -0.45;
      out.wpRZ = 0.08;
      out.legLRX = -0.38 - weightShift * 0.025;
      out.legLRZ = -0.09;
      out.kneeLRX = 0.62 + weightShift * 0.03 + breath * 0.02;
      out.ankleLRX = -(out.legLRX + out.kneeLRX);
      out.legRRX = 0.16 - weightShift * 0.02;
      out.legRRZ = 0.1;
      out.kneeRRX = 0.36 - weightShift * 0.025 + breath * 0.018;
      out.ankleRRX = -(out.legRRX + out.kneeRRX);
    },
    windup: [
      // Jurus 1 — Smashing Slam (angkat palu/gada tinggi di samping kanan atas)
      {
        bodyX: -0.04, bodyRotZ: 0.03,
        upperRX: -0.24, upperRY: -0.48, upperRZ: 0.06,
        headRX: 0.14, headRY: 0.4,
        armLRX: -1.96, armLRY: 0.2, armLRZ: 0.36,
        armRRX: -2.6, armRRY: -0.22, armRRZ: -0.42,
        wpRX: -0.4, wpRZ: -0.08,
        legLRX: -0.3, legLRZ: -0.08, kneeLRX: 0.48, ankleLRX: -0.18,
        legRRX: 0.24, legRRZ: 0.1, kneeRRX: 0.28, ankleRRX: -0.52,
      },
      // Jurus 2 — Sapuan Berat Samping (tarik senjata lebar di samping kanan-belakang)
      {
        bodyX: -0.08, bodyRotZ: 0.05,
        upperRX: 0.14, upperRY: -0.68, upperRZ: 0.06,
        headRX: -0.1, headRY: 0.58,
        armLRX: -0.96, armLRY: 0.26, armLRZ: 0.34,
        armRRX: 0.32, armRRY: -0.48, armRRZ: -0.76,
        wpRX: -0.24, wpRZ: -0.14,
        legLRX: -0.38, legLRZ: -0.1, kneeLRX: 0.64, ankleLRX: -0.26,
        legRRX: 0.22, legRRZ: 0.12, kneeRRX: 0.38, ankleRRX: -0.6,
      },
      // Jurus 3 — Hentakan Tanah (angkat lutut kanan, senjata terangkat di samping kanan)
      {
        bodyX: -0.04, bodyRotZ: 0.04,
        upperRX: -0.12, upperRY: -0.28, upperRZ: 0.04,
        headRX: 0.04, headRY: 0.24,
        armLRX: -1.35, armLRY: 0.22, armLRZ: 0.44,
        armRRX: -2.28, armRRY: -0.18, armRRZ: -0.36,
        wpRX: -0.48, wpRZ: 0,
        legLRX: -0.26, legLRZ: -0.06, kneeLRX: 0.48, ankleLRX: -0.22,
        legRRX: -1.04, legRRZ: -0.1, kneeRRX: 1.18, ankleRRX: -0.08,
      },
    ],
    snap: [
      // Jurus 1 — Smashing Slam (banting ke depan-bawah di samping-depan kanan + jongkok kokoh)
      {
        bodyX: 0.04, bodyRotZ: -0.03,
        upperRX: 0.34, upperRY: 0.48, upperRZ: -0.06,
        headRX: -0.24, headRY: -0.44,
        armLRX: 0.42, armLRY: 0.16, armLRZ: 0.32,
        armRRX: -0.82, armRRY: -0.08, armRRZ: -0.26,
        wpRX: 0.62, wpRZ: 0.06,
        legLRX: -0.58, legLRZ: -0.1, kneeLRX: 0.9, ankleLRX: -0.32,
        legRRX: 0.22, legRRZ: 0.12, kneeRRX: 0.44, ankleRRX: -0.66,
      },
      // Jurus 2 — Sapuan Berat Samping (ayunan depan bertenaga jauh di depan dada)
      {
        bodyX: 0.08, bodyRotZ: -0.05,
        upperRX: 0.2, upperRY: 0.66, upperRZ: -0.06,
        headRX: -0.14, headRY: -0.6,
        armLRX: 0.58, armLRY: 0.16, armLRZ: 0.3,
        armRRX: -1.32, armRRY: 0.12, armRRZ: -0.24,
        wpRX: 0.48, wpRZ: 0.28,
        legLRX: -0.52, legLRZ: -0.1, kneeLRX: 0.82, ankleLRX: -0.3,
        legRRX: 0.26, legRRZ: 0.12, kneeRRX: 0.34, ankleRRX: -0.6,
      },
      // Jurus 3 — Hentakan Tanah (tancapkan palu/gada ke depan-bawah di samping badan)
      {
        bodyX: 0.02, bodyRotZ: -0.02,
        upperRX: 0.28, upperRY: 0.3, upperRZ: -0.04,
        headRX: -0.2, headRY: -0.28,
        armLRX: -0.92, armLRY: 0.24, armLRZ: 0.58,
        armRRX: -0.84, armRRY: -0.1, armRRZ: -0.28,
        wpRX: 0.78, wpRZ: 0,
        legLRX: -0.56, legLRZ: -0.1, kneeLRX: 0.88, ankleLRX: -0.32,
        legRRX: -0.16, legRRZ: 0.1, kneeRRX: 0.54, ankleRRX: -0.38,
      },
    ],
  };
}

// ---------------------------------------------------------------------------
// 3. Tipe Pedang / Keris / Bilah Cepat (Arya Bayu)
// ---------------------------------------------------------------------------
const BLADE_PROFILE: ChoreographyProfile = {
  turntableSpeed: 0.5,
  durIdle: 2.32,
  durWindup: 0.38,
  durSnap: 0.12,
  durHold: 0.35,
  durRecover: 0.52,
  holdShakeAmp: 0.008,
  impactDip: 0,
  crystalSpinBase: 1.2,
  crystalBaseEmissive: 0.65,
  fillIdle: (out, weightShift, breath, elapsed) => {
    out.bodyX = weightShift * 0.056;
    out.bodyRotZ = -weightShift * 0.03;
    out.upperRX = 0.13 + breath * 0.026;
    out.upperRY = -0.28 + weightShift * 0.06;
    out.upperRZ = weightShift * 0.024;
    out.headRX = -0.09 - breath * 0.02;
    out.headRY = 0.28 - weightShift * 0.05 + Math.sin(elapsed * 1.15) * 0.08;
    out.armLRX = -1.04 + breath * 0.06;
    out.armLRY = 0.24;
    out.armLRZ = 0.28 + weightShift * 0.035;
    out.armRRX = -0.22 - breath * 0.05;
    out.armRRY = -0.26;
    out.armRRZ = -0.36 - weightShift * 0.03;
    out.wpRX = -0.18;
    out.wpRZ = 0.14;
    out.legLRX = -0.38 - weightShift * 0.035;
    out.legLRZ = -0.05;
    out.kneeLRX = 0.58 + weightShift * 0.045 + breath * 0.028;
    out.ankleLRX = -(out.legLRX + out.kneeLRX);
    out.legRRX = 0.22 - weightShift * 0.025;
    out.legRRZ = 0.06;
    out.kneeRRX = 0.26 - weightShift * 0.03 + breath * 0.02;
    out.ankleRRX = -(out.legRRX + out.kneeRRX);
  },
  windup: [
    // Jurus 1 — Tebasan Diagonal Melengkung
    {
      bodyX: -0.06, bodyRotZ: 0.05,
      upperRX: 0.04, upperRY: -0.58, upperRZ: 0.05,
      headRX: -0.08, headRY: 0.5,
      armLRX: -1.24, armLRY: 0.2, armLRZ: 0.4,
      armRRX: -2.35, armRRY: -0.34, armRRZ: -0.56,
      wpRX: -0.36, wpRZ: -0.18,
      legLRX: -0.36, legLRZ: -0.05, kneeLRX: 0.58, ankleLRX: -0.22,
      legRRX: 0.24, legRRZ: 0.06, kneeRRX: 0.26, ankleRRX: -0.5,
    },
    // Jurus 2 — Tusukan Lurus Cepat (Thrust)
    {
      bodyX: -0.05, bodyRotZ: 0.03,
      upperRX: 0.08, upperRY: -0.44, upperRZ: 0.03,
      headRX: -0.06, headRY: 0.42,
      armLRX: -0.58, armLRY: 0.16, armLRZ: 0.46,
      armRRX: 0.56, armRRY: -0.2, armRRZ: -0.34,
      wpRX: -0.1, wpRZ: 0.08,
      legLRX: -0.38, legLRZ: -0.04, kneeLRX: 0.6, ankleLRX: -0.22,
      legRRX: 0.22, legRRZ: 0.05, kneeRRX: 0.28, ankleRRX: -0.5,
    },
    // Jurus 3 — Tangkisan Menyapu & Tebasan Rendah
    {
      bodyX: -0.06, bodyRotZ: 0.04,
      upperRX: 0.22, upperRY: -0.46, upperRZ: 0.06,
      headRX: -0.16, headRY: 0.42,
      armLRX: -1.42, armLRY: 0.24, armLRZ: 0.52,
      armRRX: 0.26, armRRY: -0.36, armRRZ: -0.58,
      wpRX: 0.14, wpRZ: -0.16,
      legLRX: -0.44, legLRZ: -0.06, kneeLRX: 0.7, ankleLRX: -0.26,
      legRRX: 0.24, legRRZ: 0.08, kneeRRX: 0.34, ankleRRX: -0.58,
    },
  ],
  snap: [
    // Jurus 1 — Tebasan Diagonal + Hikite
    {
      bodyX: 0.07, bodyRotZ: -0.05,
      upperRX: 0.24, upperRY: 0.64, upperRZ: -0.08,
      headRX: -0.16, headRY: -0.58,
      armLRX: 0.56, armLRY: 0.16, armLRZ: 0.26,
      armRRX: -1.24, armRRY: 0.16, armRRZ: -0.24,
      wpRX: 0.84, wpRZ: 0.24,
      legLRX: -0.5, legLRZ: -0.06, kneeLRX: 0.74, ankleLRX: -0.24,
      legRRX: 0.28, legRRZ: 0.06, kneeRRX: 0.22, ankleRRX: -0.5,
    },
    // Jurus 2 — Tusukan Lurus Cepat + Tangkisan Atas
    {
      bodyX: 0.06, bodyRotZ: -0.04,
      upperRX: 0.2, upperRY: 0.56, upperRZ: -0.04,
      headRX: -0.14, headRY: -0.54,
      armLRX: -1.94, armLRY: 0.28, armLRZ: 0.54,
      armRRX: -1.52, armRRY: -0.08, armRRZ: -0.22,
      wpRX: 0.94, wpRZ: 0,
      legLRX: -0.52, legLRZ: -0.06, kneeLRX: 0.76, ankleLRX: -0.24,
      legRRX: 0.28, legRRZ: 0.06, kneeRRX: 0.2, ankleRRX: -0.48,
    },
    // Jurus 3 — Tangkisan Menyapu & Tebasan Rendah
    {
      bodyX: 0.08, bodyRotZ: -0.05,
      upperRX: 0.26, upperRY: 0.62, upperRZ: -0.06,
      headRX: -0.18, headRY: -0.58,
      armLRX: -1.22, armLRY: 0.52, armLRZ: 0.66,
      armRRX: -1.36, armRRY: 0.14, armRRZ: -0.24,
      wpRX: 0.58, wpRZ: 0.34,
      legLRX: -0.54, legLRZ: -0.08, kneeLRX: 0.82, ankleLRX: -0.28,
      legRRX: 0.24, legRRZ: 0.08, kneeRRX: 0.3, ankleRRX: -0.54,
    },
  ],
};

// ---------------------------------------------------------------------------
// 4. Tipe Tombak / Senjata Panjang / Petir (Ki Bima Bhumi, Wira Rimba, Kilat Jaya)
// ---------------------------------------------------------------------------
function makeSpearLightningProfile(isLightning: boolean): ChoreographyProfile {
  return {
    turntableSpeed: isLightning ? 0.54 : 0.44,
    durIdle: isLightning ? 2.2 : 2.55,
    durWindup: isLightning ? 0.34 : 0.48,
    durSnap: isLightning ? 0.11 : 0.13,
    durHold: 0.35,
    durRecover: isLightning ? 0.48 : 0.6,
    holdShakeAmp: isLightning ? 0.012 : 0.008,
    impactDip: 0,
    crystalSpinBase: isLightning ? 2.1 : 0.85,
    crystalBaseEmissive: 0.65,
    fillIdle: (out, weightShift, breath, elapsed) => {
      out.bodyX = weightShift * (isLightning ? 0.058 : 0.044);
      out.bodyRotZ = -weightShift * 0.026;
      out.upperRX = (isLightning ? 0.16 : 0.1) + breath * 0.022;
      out.upperRY = -0.34 + weightShift * 0.055;
      out.upperRZ = weightShift * 0.02;
      out.headRX = (isLightning ? -0.11 : -0.06) - breath * 0.018;
      out.headRY = 0.34 - weightShift * 0.05 + Math.sin(elapsed * (isLightning ? 1.35 : 0.88)) * 0.06;
      out.armLRX = -1.16 + breath * 0.05;
      out.armLRY = 0.24;
      out.armLRZ = 0.26 + weightShift * 0.03;
      out.armRRX = -0.44 - breath * 0.035;
      out.armRRY = -0.28;
      out.armRRZ = -0.44 - weightShift * 0.02;
      out.wpRX = -0.18;
      out.wpRZ = 0.12;
      out.legLRX = -0.42 - weightShift * 0.03;
      out.legLRZ = -0.06;
      out.kneeLRX = 0.62 + weightShift * 0.035 + breath * 0.02;
      out.ankleLRX = -(out.legLRX + out.kneeLRX);
      out.legRRX = 0.24 - weightShift * 0.025;
      out.legRRZ = 0.07;
      out.kneeRRX = 0.26 - weightShift * 0.025 + breath * 0.018;
      out.ankleRRX = -(out.legRRX + out.kneeRRX);
    },
    windup: [
      // Jurus 1 — Putaran Pinggul Lebar & Tusukan Lurus (tarik tombak/belati jauh ke samping kanan-belakang)
      {
        bodyX: -0.08, bodyRotZ: 0.05,
        upperRX: 0.06, upperRY: -0.74, upperRZ: 0.04,
        headRX: -0.06, headRY: 0.66,
        armLRX: -1.32, armLRY: 0.34, armLRZ: 0.32,
        armRRX: 0.44, armRRY: -0.28, armRRZ: -0.44,
        wpRX: -0.05, wpRZ: 0.04,
        legLRX: -0.36, legLRZ: -0.06, kneeLRX: 0.54, ankleLRX: -0.18,
        legRRX: 0.26, legRRZ: 0.08, kneeRRX: 0.34, ankleRRX: -0.6,
      },
      // Jurus 2 — Ayunan Memutar Setengah Lingkaran
      {
        bodyX: -0.08, bodyRotZ: 0.05,
        upperRX: 0.1, upperRY: -0.82, upperRZ: 0.05,
        headRX: -0.08, headRY: 0.72,
        armLRX: -1.04, armLRY: 0.24, armLRZ: 0.44,
        armRRX: -1.08, armRRY: -0.62, armRRZ: -0.76,
        wpRX: 0.22, wpRZ: -0.25,
        legLRX: -0.4, legLRZ: -0.07, kneeLRX: 0.62, ankleLRX: -0.22,
        legRRX: 0.24, legRRZ: 0.09, kneeRRX: 0.3, ankleRRX: -0.54,
      },
      // Jurus 3 — Sambaran Menukik Berjangkauan Jauh
      {
        bodyX: -0.05, bodyRotZ: 0.04,
        upperRX: -0.16, upperRY: -0.56, upperRZ: 0.06,
        headRX: 0.1, headRY: 0.48,
        armLRX: -1.68, armLRY: 0.24, armLRZ: 0.42,
        armRRX: -2.4, armRRY: -0.32, armRRZ: -0.5,
        wpRX: -0.3, wpRZ: -0.14,
        legLRX: -0.34, legLRZ: -0.05, kneeLRX: 0.52, ankleLRX: -0.18,
        legRRX: 0.26, legRRZ: 0.07, kneeRRX: 0.24, ankleRRX: -0.5,
      },
    ],
    snap: [
      // Jurus 1 — Tusukan Tombak/Petir Lurus Penuh Momentum
      {
        bodyX: 0.08, bodyRotZ: -0.05,
        upperRX: 0.24, upperRY: 0.72, upperRZ: -0.05,
        headRX: -0.16, headRY: -0.68,
        armLRX: 0.62, armLRY: 0.18, armLRZ: 0.28,
        armRRX: -1.56, armRRY: -0.08, armRRZ: -0.24,
        wpRX: 0.98, wpRZ: 0,
        legLRX: -0.56, legLRZ: -0.08, kneeLRX: 0.8, ankleLRX: -0.24,
        legRRX: 0.32, legRRZ: 0.08, kneeRRX: 0.2, ankleRRX: -0.52,
      },
      // Jurus 2 — Sapuan Setengah Lingkaran Penuh
      {
        bodyX: 0.09, bodyRotZ: -0.06,
        upperRX: 0.16, upperRY: 0.78, upperRZ: -0.06,
        headRX: -0.12, headRY: -0.72,
        armLRX: 0.48, armLRY: 0.18, armLRZ: 0.32,
        armRRX: -1.38, armRRY: 0.14, armRRZ: -0.28,
        wpRX: 0.52, wpRZ: 0.32,
        legLRX: -0.5, legLRZ: -0.08, kneeLRX: 0.72, ankleLRX: -0.22,
        legRRX: 0.28, legRRZ: 0.08, kneeRRX: 0.24, ankleRRX: -0.52,
      },
      // Jurus 3 — Sambaran Diagonal Tajam
      {
        bodyX: 0.07, bodyRotZ: -0.05,
        upperRX: 0.28, upperRY: 0.6, upperRZ: -0.08,
        headRX: -0.2, headRY: -0.56,
        armLRX: 0.5, armLRY: 0.16, armLRZ: 0.28,
        armRRX: -1.16, armRRY: 0.08, armRRZ: -0.26,
        wpRX: 0.78, wpRZ: 0.18,
        legLRX: -0.54, legLRZ: -0.08, kneeLRX: 0.78, ankleLRX: -0.24,
        legRRX: 0.26, legRRZ: 0.08, kneeRRX: 0.24, ankleRRX: -0.5,
      },
    ],
  };
}

// ---------------------------------------------------------------------------
// 5. Tipe Panah / Jarak Jauh / Elemen Alam & Bayangan (Sari Tirta, Dewi Daun, Karsa Bayangan)
// ---------------------------------------------------------------------------
const RANGED_ELEMENTAL_PROFILE: ChoreographyProfile = {
  turntableSpeed: 0.44,
  durIdle: 2.65,
  durWindup: 0.54,
  durSnap: 0.12,
  durHold: 0.35,
  durRecover: 0.62,
  holdShakeAmp: 0.005,
  impactDip: 0,
  crystalSpinBase: 1.0,
  crystalBaseEmissive: 0.65,
  fillIdle: (out, weightShift, breath, elapsed) => {
    out.bodyX = weightShift * 0.042;
    out.bodyRotZ = -weightShift * 0.022;
    out.upperRX = 0.09 + breath * 0.02;
    out.upperRY = -0.46 + weightShift * 0.045;
    out.upperRZ = weightShift * 0.015;
    out.headRX = -0.06 - breath * 0.014;
    out.headRY = 0.46 - weightShift * 0.04 + Math.sin(elapsed * 0.85) * 0.05;
    out.armLRX = -1.28 + breath * 0.04;
    out.armLRY = 0.28;
    out.armLRZ = 0.24 + weightShift * 0.02;
    out.armRRX = -0.14 - breath * 0.03;
    out.armRRY = -0.28;
    out.armRRZ = -0.34 - weightShift * 0.02;
    out.wpRX = -0.14;
    out.wpRZ = 0.12;
    out.legLRX = -0.36 - weightShift * 0.028;
    out.legLRZ = -0.05;
    out.kneeLRX = 0.58 + weightShift * 0.035 + breath * 0.02;
    out.ankleLRX = -(out.legLRX + out.kneeLRX);
    out.legRRX = 0.22 - weightShift * 0.022;
    out.legRRZ = 0.06;
    out.kneeRRX = 0.3 - weightShift * 0.025 + breath * 0.016;
    out.ankleRRX = -(out.legRRX + out.kneeRRX);
  },
  windup: [
    // Jurus 1 — Bidikan Rendah Menyamping & Tarikan Lengan Perlahan ke belakang kanan
    {
      bodyX: -0.05, bodyRotZ: 0.03,
      upperRX: 0.12, upperRY: -0.78, upperRZ: 0.04,
      headRX: -0.08, headRY: 0.72,
      armLRX: -1.5, armLRY: 0.46, armLRZ: 0.24,
      armRRX: -1.16, armRRY: -0.44, armRRZ: -0.78,
      wpRX: -0.22, wpRZ: -0.12,
      legLRX: -0.44, legLRZ: -0.06, kneeLRX: 0.72, ankleLRX: -0.28,
      legRRX: 0.26, legRRZ: 0.08, kneeRRX: 0.36, ankleRRX: -0.62,
    },
    // Jurus 2 — Coil Elemen Rendah dari Samping Kanan
    {
      bodyX: -0.06, bodyRotZ: 0.04,
      upperRX: 0.2, upperRY: -0.62, upperRZ: 0.06,
      headRX: -0.12, headRY: 0.56,
      armLRX: -1.14, armLRY: 0.28, armLRZ: 0.46,
      armRRX: 0.36, armRRY: -0.42, armRRZ: -0.62,
      wpRX: -0.28, wpRZ: -0.16,
      legLRX: -0.46, legLRZ: -0.06, kneeLRX: 0.74, ankleLRX: -0.28,
      legRRX: 0.22, legRRZ: 0.08, kneeRRX: 0.34, ankleRRX: -0.56,
    },
    // Jurus 3 — Pose Siaga Rendah Menahan Fokus
    {
      bodyX: -0.02, bodyRotZ: 0.01,
      upperRX: 0.24, upperRY: -0.56, upperRZ: 0.03,
      headRX: -0.18, headRY: 0.52,
      armLRX: -1.36, armLRY: 0.36, armLRZ: 0.34,
      armRRX: -0.24, armRRY: -0.32, armRRZ: -0.42,
      wpRX: 0.14, wpRZ: 0.12,
      legLRX: -0.52, legLRZ: -0.08, kneeLRX: 0.86, ankleLRX: -0.34,
      legRRX: 0.24, legRRZ: 0.08, kneeRRX: 0.46, ankleRRX: -0.7,
    },
  ],
  snap: [
    // Jurus 1 — Pelepasan Snap Singkat & Seimbang
    {
      bodyX: 0.04, bodyRotZ: -0.03,
      upperRX: 0.12, upperRY: 0.44, upperRZ: -0.03,
      headRX: -0.08, headRY: -0.42,
      armLRX: -1.48, armLRY: 0.38, armLRZ: 0.32,
      armRRX: -1.48, armRRY: -0.08, armRRZ: -0.28,
      wpRX: 0.78, wpRZ: 0.1,
      legLRX: -0.46, legLRZ: -0.06, kneeLRX: 0.72, ankleLRX: -0.26,
      legRRX: 0.26, legRRZ: 0.08, kneeRRX: 0.32, ankleRRX: -0.58,
    },
    // Jurus 2 — Cambuk/Kipas Elemen Melambung Cepat
    {
      bodyX: 0.06, bodyRotZ: -0.04,
      upperRX: 0.1, upperRY: 0.58, upperRZ: -0.06,
      headRX: -0.08, headRY: -0.54,
      armLRX: 0.42, armLRY: 0.16, armLRZ: 0.32,
      armRRX: -1.42, armRRY: 0.1, armRRZ: -0.26,
      wpRX: 0.68, wpRZ: 0.28,
      legLRX: -0.48, legLRZ: -0.06, kneeLRX: 0.74, ankleLRX: -0.26,
      legRRX: 0.24, legRRZ: 0.08, kneeRRX: 0.28, ankleRRX: -0.52,
    },
    // Jurus 3 — Lepasan Cepat dari Siaga Rendah
    {
      bodyX: 0.05, bodyRotZ: -0.04,
      upperRX: 0.18, upperRY: 0.42, upperRZ: -0.04,
      headRX: -0.14, headRY: -0.4,
      armLRX: -1.24, armLRY: 0.44, armLRZ: 0.48,
      armRRX: -1.52, armRRY: -0.06, armRRZ: -0.26,
      wpRX: 0.88, wpRZ: 0.06,
      legLRX: -0.52, legLRZ: -0.08, kneeLRX: 0.82, ankleLRX: -0.3,
      legRRX: 0.26, legRRZ: 0.08, kneeRRX: 0.34, ankleRRX: -0.6,
    },
  ],
};

const HEAVY_TITAN_PROFILE = makeHeavyProfile(true);
const HEAVY_MACE_PROFILE = makeHeavyProfile(false);
const SPEAR_PROFILE = makeSpearLightningProfile(false);
const LIGHTNING_PROFILE = makeSpearLightningProfile(true);

function getProfileForCharacter(char: CharacterDefinition): ChoreographyProfile {
  if (char.id === 'raden-agni') return RADEN_AGNI_PROFILE;
  if (char.weaponStyle === 'palu_raksasa') return HEAVY_TITAN_PROFILE;
  if (char.weaponStyle === 'gada_besi') return HEAVY_MACE_PROFILE;
  if (char.weaponStyle === 'tombak_cadas' || char.weaponStyle === 'tombak_kayu') return SPEAR_PROFILE;
  if (char.element === 'kilat' || char.weaponStyle === 'belati_petir') return LIGHTNING_PROFILE;
  if (char.weaponStyle === 'pedang_angin' || char.weaponStyle === 'keris_katana') return BLADE_PROFILE;
  return RANGED_ELEMENTAL_PROFILE;
}

export function getPreviewTurntableSpeed(char: CharacterDefinition): number {
  return getProfileForCharacter(char).turntableSpeed;
}

const LEG_THIGH_LEN = 0.49;
const LEG_SHIN_LEN = 0.39;
const BOOT_HALF_H = 0.055;

export function animateHeroPreview(
  model: ArticulatedFighter,
  state: MartialState,
  char: CharacterDefinition,
  weaponGlows: WeaponEmissiveEntry[],
  elapsed: number,
  dt: number,
): number {
  const profile = getProfileForCharacter(char);
  const weightShift = Math.sin(elapsed * 1.45);
  const breath = Math.sin(elapsed * 2.5);

  // 1) Kuda-kuda dasar bela diri yang hidup (napas + weight shifting)
  profile.fillIdle(_idlePose, weightShift, breath, elapsed);

  // 2) State machine jurus: idle -> windup (lambat) -> snap (cepat) -> hold (0.35s) -> recover (luwes)
  state.phaseTime += dt;
  const wPose = profile.windup[state.jurusIndex % profile.windup.length];
  const sPose = profile.snap[state.jurusIndex % profile.snap.length];
  let targetFlare = 0;

  if (state.phase === 'idle') {
    lerpPose(_outPose, _idlePose, _idlePose, 1);
    if (state.phaseTime >= profile.durIdle) {
      state.phase = 'windup';
      state.phaseTime = 0;
    }
  } else if (state.phase === 'windup') {
    const t = Math.min(1, state.phaseTime / profile.durWindup);
    lerpPose(_outPose, _idlePose, wPose, easeInCubic(t));
    targetFlare = 0.22 * t;
    if (state.phaseTime >= profile.durWindup) {
      state.phase = 'snap';
      state.phaseTime = 0;
    }
  } else if (state.phase === 'snap') {
    const t = Math.min(1, state.phaseTime / profile.durSnap);
    lerpPose(_outPose, wPose, sPose, easeOutExpo(t));
    targetFlare = 0.35 + 0.65 * easeOutExpo(t);
    if (state.phaseTime >= profile.durSnap) {
      state.phase = 'hold';
      state.phaseTime = 0;
    }
  } else if (state.phase === 'hold') {
    const t = Math.min(1, state.phaseTime / profile.durHold);
    lerpPose(_outPose, sPose, sPose, 1);
    _outPose.upperRX += Math.sin(elapsed * 26) * profile.holdShakeAmp;
    targetFlare = 0.85 - t * 0.15;
    if (state.phaseTime >= profile.durHold) {
      state.phase = 'recover';
      state.phaseTime = 0;
    }
  } else {
    const t = Math.min(1, state.phaseTime / profile.durRecover);
    lerpPose(_outPose, sPose, _idlePose, easeInOutSine(t));
    targetFlare = (1 - t) * 0.65;
    if (state.phaseTime >= profile.durRecover) {
      state.phase = 'idle';
      state.phaseTime = 0;
      state.jurusIndex = (state.jurusIndex + 1) % profile.windup.length;
    }
  }

  state.flare = THREE.MathUtils.damp(state.flare, targetFlare, 14, dt);

  // Jaga jarak aman kedua lengan di samping badan (armR di -X <= -0.18, armL di +X >= +0.18)
  const safeArmRRZ = Math.min(-0.18, _outPose.armRRZ);
  const safeArmLRZ = Math.max(0.18, _outPose.armLRZ);

  // 3) Kunci kaki tumpuan tepat di atas permukaan pedestal (y = 0.02)
  const reachL =
    LEG_THIGH_LEN * Math.cos(_outPose.legLRX) +
    LEG_SHIN_LEN * Math.cos(_outPose.legLRX + _outPose.kneeLRX) +
    BOOT_HALF_H;
  const reachR =
    LEG_THIGH_LEN * Math.cos(_outPose.legRRX) +
    LEG_SHIN_LEN * Math.cos(_outPose.legRRX + _outPose.kneeRRX) +
    BOOT_HALF_H;
  const impactOffset =
    profile.impactDip > 0 && state.phase === 'hold'
      ? Math.sin((state.phaseTime / profile.durHold) * Math.PI) * profile.impactDip * -1
      : 0;
  const groundedHipY = 0.02 + Math.max(reachL, reachR) + impactOffset;
  const breathLift = state.phase === 'idle' ? breath * 0.014 : 0;

  model.body.position.set(_outPose.bodyX, groundedHipY, 0);
  model.body.rotation.set(0, 0, _outPose.bodyRotZ);

  if (model.upperBody) {
    model.upperBody.position.y = breathLift;
    model.upperBody.rotation.set(_outPose.upperRX, _outPose.upperRY, _outPose.upperRZ);
  }
  model.head.rotation.set(_outPose.headRX, _outPose.headRY, 0);
  model.armL.rotation.set(_outPose.armLRX, _outPose.armLRY, safeArmLRZ);
  model.armR.rotation.set(_outPose.armRRX, _outPose.armRRY, safeArmRRZ);
  model.weaponPivot.rotation.set(_outPose.wpRX, 0, _outPose.wpRZ);
  if (model.offhandWeaponPivot) {
    model.offhandWeaponPivot.rotation.set(0.06 + _outPose.wpRX * 0.35, 0.14, 0.08 - _outPose.wpRZ * 0.45);
  }

  model.legL.rotation.set(_outPose.legLRX, 0, _outPose.legLRZ);
  model.legR.rotation.set(_outPose.legRRX, 0, _outPose.legRRZ);
  if (model.kneeL) model.kneeL.rotation.x = _outPose.kneeLRX;
  if (model.kneeR) model.kneeR.rotation.x = _outPose.kneeRRX;
  if (model.ankleL) model.ankleL.rotation.x = _outPose.ankleLRX;
  if (model.ankleR) model.ankleR.rotation.x = _outPose.ankleRRX;

  model.sash.rotation.x = 0.28 + Math.sin(elapsed * 3.8) * 0.1 + state.flare * 0.34;
  model.sash.rotation.z = -_outPose.upperRY * 0.25;

  // 4) Pulse & lonjakan emisi kristal dada saat fase Eksekusi/Snap
  if (model.chestCrystal) {
    const pulseScale = 1 + Math.sin(elapsed * 4.5) * 0.06 + state.flare * 0.45;
    model.chestCrystal.scale.set(1.0 * pulseScale, 1.22 * pulseScale, 0.45 * pulseScale);
    model.chestCrystal.rotation.z += dt * (profile.crystalSpinBase + state.flare * 11.5);
    const mat = model.chestCrystal.material;
    if (mat instanceof THREE.MeshStandardMaterial) {
      mat.emissiveIntensity =
        profile.crystalBaseEmissive + Math.sin(elapsed * 4.8) * 0.14 + state.flare * 1.55;
    }
  }

  // 5) Lonjakan emisi aksen senjata saat fase Eksekusi/Snap
  for (let i = 0; i < weaponGlows.length; i++) {
    const entry = weaponGlows[i];
    entry.mat.emissiveIntensity = entry.base + state.flare * 1.25;
  }

  return state.flare;
}
