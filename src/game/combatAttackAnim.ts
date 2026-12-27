import * as THREE from 'three';
import type { BossDefinition, WeaponStyle } from '../types/game';
import type { ArticulatedFighter } from './models';

export type CombatWeaponFamily = 'blade_fast' | 'heavy_club' | 'polearm';

export type AttackMotionKind =
  | 'diag_down'
  | 'backhand_horiz'
  | 'thrust'
  | 'low_spin'
  | 'wide_sweep'
  | 'overhead_slam'
  | 'rising_slash';

interface MotionKeyframe {
  hipDip: number;
  hipYaw: number;
  torsoRX: number;
  torsoRY: number;
  torsoRZ: number;
  headRX: number;
  headRY: number;
  armRRX: number;
  armRRY: number;
  armRRZ: number;
  armLRX: number;
  armLRY: number;
  armLRZ: number;
  wpRX: number;
  wpRY: number;
  wpRZ: number;
}

interface MotionSpec {
  windup: MotionKeyframe;
  snapEnd: MotionKeyframe;
  followEnd: MotionKeyframe;
  trailRoll: number;
  trailPitch: number;
  trailSweepDir: 1 | -1;
  trailIsThrust?: boolean;
  trailHeight: number;
  triggersMicroShake?: boolean;
}

const NEUTRAL_POSE: MotionKeyframe = {
  hipDip: 0,
  hipYaw: 0,
  torsoRX: 0,
  torsoRY: 0,
  torsoRZ: 0,
  headRX: 0,
  headRY: 0,
  armRRX: -0.15,
  armRRY: 0,
  armRRZ: -0.14,
  armLRX: 0,
  armLRY: 0,
  armLRZ: 0.14,
  wpRX: 0,
  wpRY: 0,
  wpRZ: 0,
};

const MOTION_SPECS: Record<AttackMotionKind, MotionSpec> = {
  // 1) Tebasan diagonal dari kanan atas (-X, +Y) ke kiri bawah (+X, -Y)
  diag_down: {
    windup: {
      hipDip: 0.06,
      hipYaw: -0.22,
      torsoRX: -0.14,
      torsoRY: -0.44,
      torsoRZ: 0.08,
      headRX: 0.08,
      headRY: 0.34,
      armRRX: -2.05,
      armRRY: -0.32,
      armRRZ: -0.62,
      armLRX: -0.68,
      armLRY: 0.25,
      armLRZ: 0.24,
      wpRX: -0.28,
      wpRY: 0,
      wpRZ: -0.2,
    },
    snapEnd: {
      hipDip: 0.12,
      hipYaw: 0.28,
      torsoRX: 0.24,
      torsoRY: 0.56,
      torsoRZ: -0.12,
      headRX: -0.14,
      headRY: -0.4,
      armRRX: 0.42,
      armRRY: 0.46,
      armRRZ: -0.22,
      armLRX: 0.52,
      armLRY: -0.22,
      armLRZ: 0.38,
      wpRX: 0.72,
      wpRY: 0,
      wpRZ: -0.32,
    },
    followEnd: {
      hipDip: 0.14,
      hipYaw: 0.34,
      torsoRX: 0.27,
      torsoRY: 0.64,
      torsoRZ: -0.14,
      headRX: -0.16,
      headRY: -0.44,
      armRRX: 0.55,
      armRRY: 0.54,
      armRRZ: -0.26,
      armLRX: 0.6,
      armLRY: -0.24,
      armLRZ: 0.42,
      wpRX: 0.78,
      wpRY: 0,
      wpRZ: -0.36,
    },
    trailRoll: -0.68,
    trailPitch: 0.14,
    trailSweepDir: 1,
    trailHeight: 1.24,
  },

  // 2) Tebasan balik horizontal (backhand slash) menyapu dari kiri (+X) ke kanan (-X)
  backhand_horiz: {
    windup: {
      hipDip: 0.08,
      hipYaw: 0.28,
      torsoRX: 0.12,
      torsoRY: 0.62,
      torsoRZ: -0.06,
      headRX: -0.06,
      headRY: -0.42,
      armRRX: -1.12,
      armRRY: 0.92,
      armRRZ: -0.18,
      armLRX: 0.25,
      armLRY: -0.3,
      armLRZ: 0.42,
      wpRX: 0.18,
      wpRY: 0,
      wpRZ: -1.18,
    },
    snapEnd: {
      hipDip: 0.11,
      hipYaw: -0.32,
      torsoRX: 0.18,
      torsoRY: -0.62,
      torsoRZ: 0.12,
      headRX: -0.1,
      headRY: 0.44,
      armRRX: -1.24,
      armRRY: -0.96,
      armRRZ: -0.78,
      armLRX: -0.52,
      armLRY: 0.28,
      armLRZ: 0.36,
      wpRX: 0.36,
      wpRY: 0,
      wpRZ: -1.32,
    },
    followEnd: {
      hipDip: 0.12,
      hipYaw: -0.38,
      torsoRX: 0.2,
      torsoRY: -0.7,
      torsoRZ: 0.14,
      headRX: -0.12,
      headRY: 0.48,
      armRRX: -1.26,
      armRRY: -1.06,
      armRRZ: -0.84,
      armLRX: -0.58,
      armLRY: 0.32,
      armLRZ: 0.4,
      wpRX: 0.42,
      wpRY: 0,
      wpRZ: -1.36,
    },
    trailRoll: 0.12,
    trailPitch: 0.04,
    trailSweepDir: -1,
    trailHeight: 1.18,
  },

  // 3) Tusukan lurus cepat ke depan (thrust)
  thrust: {
    windup: {
      hipDip: 0.1,
      hipYaw: -0.26,
      torsoRX: 0.04,
      torsoRY: -0.52,
      torsoRZ: 0.05,
      headRX: 0.02,
      headRY: 0.4,
      armRRX: 0.56,
      armRRY: -0.18,
      armRRZ: -0.32,
      armLRX: -0.88,
      armLRY: 0.28,
      armLRZ: 0.2,
      wpRX: 1.15,
      wpRY: 0,
      wpRZ: 0,
    },
    snapEnd: {
      hipDip: 0.16,
      hipYaw: 0.2,
      torsoRX: 0.28,
      torsoRY: 0.34,
      torsoRZ: -0.06,
      headRX: -0.18,
      headRY: -0.26,
      armRRX: -1.52,
      armRRY: 0.12,
      armRRZ: -0.16,
      armLRX: 0.65,
      armLRY: -0.22,
      armLRZ: 0.38,
      wpRX: 1.48,
      wpRY: 0,
      wpRZ: 0,
    },
    followEnd: {
      hipDip: 0.17,
      hipYaw: 0.22,
      torsoRX: 0.3,
      torsoRY: 0.38,
      torsoRZ: -0.07,
      headRX: -0.2,
      headRY: -0.28,
      armRRX: -1.56,
      armRRY: 0.14,
      armRRZ: -0.16,
      armLRX: 0.7,
      armLRY: -0.24,
      armLRZ: 0.4,
      wpRX: 1.52,
      wpRY: 0,
      wpRZ: 0,
    },
    trailRoll: 0,
    trailPitch: 0,
    trailSweepDir: 1,
    trailIsThrust: true,
    trailHeight: 1.18,
  },

  // 4) Tebasan putar rendah bertenaga (finisher / low spin cleave)
  low_spin: {
    windup: {
      hipDip: 0.14,
      hipYaw: -0.35,
      torsoRX: 0.16,
      torsoRY: -0.68,
      torsoRZ: 0.1,
      headRX: -0.08,
      headRY: 0.46,
      armRRX: -0.58,
      armRRY: -0.74,
      armRRZ: -0.82,
      armLRX: -0.65,
      armLRY: 0.35,
      armLRZ: 0.36,
      wpRX: 0.35,
      wpRY: 0,
      wpRZ: 1.15,
    },
    snapEnd: {
      hipDip: 0.22,
      hipYaw: 0.42,
      torsoRX: 0.3,
      torsoRY: 0.78,
      torsoRZ: -0.14,
      headRX: -0.16,
      headRY: -0.5,
      armRRX: -0.88,
      armRRY: 0.88,
      armRRZ: -0.34,
      armLRX: 0.72,
      armLRY: -0.35,
      armLRZ: 0.46,
      wpRX: 0.48,
      wpRY: 0,
      wpRZ: 1.32,
    },
    followEnd: {
      hipDip: 0.24,
      hipYaw: 0.48,
      torsoRX: 0.32,
      torsoRY: 0.88,
      torsoRZ: -0.16,
      headRX: -0.18,
      headRY: -0.54,
      armRRX: -0.92,
      armRRY: 0.96,
      armRRZ: -0.32,
      armLRX: 0.78,
      armLRY: -0.38,
      armLRZ: 0.5,
      wpRX: 0.52,
      wpRY: 0,
      wpRZ: 1.36,
    },
    trailRoll: 0.18,
    trailPitch: -0.06,
    trailSweepDir: 1,
    trailHeight: 0.88,
  },

  // 5) Ayunan menyapu lebar (Gada berat & Tombak panjang)
  wide_sweep: {
    windup: {
      hipDip: 0.1,
      hipYaw: -0.34,
      torsoRX: -0.1,
      torsoRY: -0.66,
      torsoRZ: 0.12,
      headRX: 0.06,
      headRY: 0.48,
      armRRX: -1.18,
      armRRY: -0.78,
      armRRZ: -0.88,
      armLRX: -0.52,
      armLRY: 0.32,
      armLRZ: 0.34,
      wpRX: 0.22,
      wpRY: 0,
      wpRZ: 1.18,
    },
    snapEnd: {
      hipDip: 0.15,
      hipYaw: 0.38,
      torsoRX: 0.24,
      torsoRY: 0.72,
      torsoRZ: -0.14,
      headRX: -0.12,
      headRY: -0.48,
      armRRX: -1.28,
      armRRY: 0.82,
      armRRZ: -0.26,
      armLRX: 0.58,
      armLRY: -0.28,
      armLRZ: 0.44,
      wpRX: 0.36,
      wpRY: 0,
      wpRZ: 1.34,
    },
    followEnd: {
      hipDip: 0.17,
      hipYaw: 0.44,
      torsoRX: 0.26,
      torsoRY: 0.82,
      torsoRZ: -0.16,
      headRX: -0.14,
      headRY: -0.52,
      armRRX: -1.32,
      armRRY: 0.9,
      armRRZ: -0.24,
      armLRX: 0.64,
      armLRY: -0.32,
      armLRZ: 0.48,
      wpRX: 0.4,
      wpRY: 0,
      wpRZ: 1.38,
    },
    trailRoll: -0.1,
    trailPitch: 0.05,
    trailSweepDir: 1,
    trailHeight: 1.18,
  },

  // 6) Hantaman palu/gada keras dari atas ke depan bawah (+ getaran kamera mikro)
  overhead_slam: {
    windup: {
      hipDip: 0.05,
      hipYaw: -0.14,
      torsoRX: -0.28,
      torsoRY: -0.22,
      torsoRZ: 0.04,
      headRX: 0.18,
      headRY: 0.18,
      armRRX: -2.62,
      armRRY: -0.14,
      armRRZ: -0.28,
      armLRX: -1.88,
      armLRY: 0.14,
      armLRZ: 0.22,
      wpRX: -0.24,
      wpRY: 0,
      wpRZ: 0,
    },
    snapEnd: {
      hipDip: 0.22,
      hipYaw: 0.16,
      torsoRX: 0.4,
      torsoRY: 0.24,
      torsoRZ: -0.06,
      headRX: -0.22,
      headRY: -0.2,
      armRRX: 0.34,
      armRRY: 0.12,
      armRRZ: -0.22,
      armLRX: 0.72,
      armLRY: -0.16,
      armLRZ: 0.36,
      wpRX: 0.78,
      wpRY: 0,
      wpRZ: 0,
    },
    followEnd: {
      hipDip: 0.25,
      hipYaw: 0.18,
      torsoRX: 0.44,
      torsoRY: 0.26,
      torsoRZ: -0.06,
      headRX: -0.24,
      headRY: -0.22,
      armRRX: 0.46,
      armRRY: 0.14,
      armRRZ: -0.24,
      armLRX: 0.78,
      armLRY: -0.18,
      armLRZ: 0.4,
      wpRX: 0.84,
      wpRY: 0,
      wpRZ: 0,
    },
    trailRoll: -1.52,
    trailPitch: 0.06,
    trailSweepDir: 1,
    trailHeight: 1.32,
    triggersMicroShake: true,
  },

  // 7) Tebasan naik diagonal dari kiri bawah ke kanan atas
  rising_slash: {
    windup: {
      hipDip: 0.14,
      hipYaw: 0.24,
      torsoRX: 0.2,
      torsoRY: 0.5,
      torsoRZ: -0.1,
      headRX: -0.12,
      headRY: -0.36,
      armRRX: 0.25,
      armRRY: 0.65,
      armRRZ: -0.24,
      armLRX: -0.42,
      armLRY: -0.2,
      armLRZ: 0.36,
      wpRX: 0.45,
      wpRY: 0,
      wpRZ: -0.7,
    },
    snapEnd: {
      hipDip: 0.04,
      hipYaw: -0.24,
      torsoRX: -0.14,
      torsoRY: -0.48,
      torsoRZ: 0.12,
      headRX: 0.1,
      headRY: 0.36,
      armRRX: -2.02,
      armRRY: -0.52,
      armRRZ: -0.68,
      armLRX: 0.52,
      armLRY: 0.24,
      armLRZ: 0.38,
      wpRX: 0.12,
      wpRY: 0,
      wpRZ: -0.55,
    },
    followEnd: {
      hipDip: 0.03,
      hipYaw: -0.28,
      torsoRX: -0.16,
      torsoRY: -0.54,
      torsoRZ: 0.14,
      headRX: 0.12,
      headRY: 0.4,
      armRRX: -2.14,
      armRRY: -0.58,
      armRRZ: -0.72,
      armLRX: 0.58,
      armLRY: 0.28,
      armLRZ: 0.42,
      wpRX: 0.08,
      wpRY: 0,
      wpRZ: -0.58,
    },
    trailRoll: 0.72,
    trailPitch: -0.12,
    trailSweepDir: -1,
    trailHeight: 1.24,
  },
};

export function getHeroWeaponFamily(style: WeaponStyle): CombatWeaponFamily {
  if (style === 'gada_besi' || style === 'palu_raksasa') return 'heavy_club';
  if (style === 'tombak_cadas' || style === 'tombak_kayu' || style === 'cambuk_air') return 'polearm';
  return 'blade_fast';
}

export function getBossWeaponFamily(weaponType?: BossDefinition['weaponType']): CombatWeaponFamily {
  if (weaponType === 'war_hammer') return 'heavy_club';
  if (weaponType === 'halberd') return 'polearm';
  return 'blade_fast';
}

export function getGuardWeaponFamily(kind: 'melee' | 'ranged' | 'elite'): CombatWeaponFamily {
  if (kind === 'elite') return 'heavy_club';
  if (kind === 'ranged') return 'polearm';
  return 'blade_fast';
}

export function getAttackMotionKind(
  family: CombatWeaponFamily,
  comboIdx: number,
  isFinisher = false,
): AttackMotionKind {
  const c = ((comboIdx % 3) + 3) % 3;
  if (family === 'heavy_club') {
    if (c === 0) return 'wide_sweep';
    if (c === 1) return 'overhead_slam';
    return 'rising_slash';
  }
  if (family === 'polearm') {
    if (isFinisher) return 'wide_sweep';
    return c % 2 === 0 ? 'wide_sweep' : 'thrust';
  }
  // blade_fast: kombo 3 arah bergantian (+ low_spin untuk finisher ke-4)
  if (isFinisher) return 'low_spin';
  if (c === 0) return 'diag_down';
  if (c === 1) return 'backhand_horiz';
  return 'thrust';
}

export function getMotionSpec(kind: AttackMotionKind): MotionSpec {
  return MOTION_SPECS[kind];
}

function easeInOutQuad(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function easeOutQuint(t: number): number {
  return 1 - Math.pow(1 - t, 5);
}

function easeOutSine(t: number): number {
  return Math.sin((t * Math.PI) / 2);
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

const _poseOut: MotionKeyframe = { ...NEUTRAL_POSE };

function lerpPose(a: MotionKeyframe, b: MotionKeyframe, t: number): MotionKeyframe {
  _poseOut.hipDip = a.hipDip + (b.hipDip - a.hipDip) * t;
  _poseOut.hipYaw = a.hipYaw + (b.hipYaw - a.hipYaw) * t;
  _poseOut.torsoRX = a.torsoRX + (b.torsoRX - a.torsoRX) * t;
  _poseOut.torsoRY = a.torsoRY + (b.torsoRY - a.torsoRY) * t;
  _poseOut.torsoRZ = a.torsoRZ + (b.torsoRZ - a.torsoRZ) * t;
  _poseOut.headRX = a.headRX + (b.headRX - a.headRX) * t;
  _poseOut.headRY = a.headRY + (b.headRY - a.headRY) * t;
  _poseOut.armRRX = a.armRRX + (b.armRRX - a.armRRX) * t;
  _poseOut.armRRY = a.armRRY + (b.armRRY - a.armRRY) * t;
  _poseOut.armRRZ = a.armRRZ + (b.armRRZ - a.armRRZ) * t;
  _poseOut.armLRX = a.armLRX + (b.armLRX - a.armLRX) * t;
  _poseOut.armLRY = a.armLRY + (b.armLRY - a.armLRY) * t;
  _poseOut.armLRZ = a.armLRZ + (b.armLRZ - a.armLRZ) * t;
  _poseOut.wpRX = a.wpRX + (b.wpRX - a.wpRX) * t;
  _poseOut.wpRY = a.wpRY + (b.wpRY - a.wpRY) * t;
  _poseOut.wpRZ = a.wpRZ + (b.wpRZ - a.wpRZ) * t;
  return _poseOut;
}

/**
 * Mengaplikasikan koordinasi seluruh tubuh (pinggul/body -> torso/upperBody -> kepala -> bahu/lengan -> pergelangan senjata)
 * berdasarkan fase: Ancang-ancang (~20%), Ayunan Cepat/Snap (~35%), Follow-through (~20%), dan Pemulihan (~25%).
 */
export function applyAttackPoseToFighter(
  model: ArticulatedFighter,
  kind: AttackMotionKind,
  family: CombatWeaponFamily,
  rawProgress: number,
  baseHipY: number,
  runLegSwing = 0,
): { inSnapPhase: boolean; isHeavyImpact: boolean } {
  const spec = MOTION_SPECS[kind];
  const p = Math.max(0, Math.min(1, rawProgress));
  const wEnd = family === 'heavy_club' ? 0.26 : 0.2;
  const sEnd = family === 'heavy_club' ? 0.58 : 0.55;
  const fEnd = family === 'heavy_club' ? 0.78 : 0.75;

  let pose: MotionKeyframe;
  let inSnapPhase = false;

  if (p < wEnd) {
    const u = easeInOutQuad(p / wEnd);
    pose = lerpPose(NEUTRAL_POSE, spec.windup, u);
  } else if (p < sEnd) {
    inSnapPhase = true;
    const u = easeOutQuint((p - wEnd) / (sEnd - wEnd));
    pose = lerpPose(spec.windup, spec.snapEnd, u);
  } else if (p < fEnd) {
    const u = easeOutSine((p - sEnd) / (fEnd - sEnd));
    pose = lerpPose(spec.snapEnd, spec.followEnd, u);
  } else {
    const u = easeInOutCubic((p - fEnd) / (1 - fEnd));
    pose = lerpPose(spec.followEnd, NEUTRAL_POSE, u);
  }

  model.body.position.y = baseHipY - pose.hipDip;
  model.body.rotation.y = pose.hipYaw;

  if (model.upperBody) {
    model.upperBody.rotation.set(pose.torsoRX, pose.torsoRY, pose.torsoRZ);
    model.head.rotation.set(pose.headRX, pose.headRY, 0);
  } else {
    model.body.rotation.x = pose.torsoRX * 0.5;
    model.head.rotation.set(pose.headRX, pose.headRY, 0);
  }

  // Jaga agar lengan tetap berada di samping badan (tidak menembus tubuh)
  const safeArmRRZ = Math.min(-0.14, pose.armRRZ);
  const safeArmLRZ = Math.max(0.14, pose.armLRZ);
  model.armR.rotation.set(pose.armRRX, pose.armRRY, safeArmRRZ);
  model.armL.rotation.set(pose.armLRX, pose.armLRY, safeArmLRZ);
  model.weaponPivot.rotation.set(pose.wpRX, pose.wpRY, pose.wpRZ);
  if (model.offhandWeaponPivot) {
    model.offhandWeaponPivot.rotation.set(0.06 + pose.wpRX * 0.28, 0.14, 0.08 - pose.wpRZ * 0.3);
  }

  // Kaki sedikit menapak melebar mengikuti momentum serang (atau lari jika masih bergerak)
  const legSpread = inSnapPhase || (p >= sEnd && p < fEnd) ? 0.16 : 0;
  model.legL.rotation.x = runLegSwing * 0.55 - legSpread;
  model.legR.rotation.x = -runLegSwing * 0.55 + legSpread;

  return {
    inSnapPhase,
    isHeavyImpact: Boolean(spec.triggersMicroShake && inSnapPhase),
  };
}

/**
 * Mengembalikan rotasi sendi torso/kepala/lengan/pinggul ke sikap siap normal secara mulus.
 */
export function resetCombatUpperPose(
  model: ArticulatedFighter,
  runSwing: number,
  isEnemy = false,
): void {
  model.body.rotation.y = 0;
  model.body.rotation.x = 0;
  if (model.upperBody) {
    model.upperBody.rotation.set(0, 0, 0);
  }
  model.head.rotation.set(0, 0, 0);
  model.armL.rotation.y = 0;
  model.armL.rotation.z = 0.14;
  model.armL.rotation.x = -runSwing * (isEnemy ? 0.45 : 0.6);
  model.armR.rotation.y = 0;
  model.armR.rotation.z = -0.14;
  model.armR.rotation.x = runSwing * (isEnemy ? 0.45 : 0.55) - 0.15;
  model.weaponPivot.rotation.set(0, 0, 0);
  if (model.offhandWeaponPivot) {
    model.offhandWeaponPivot.rotation.set(0.06, 0.14, 0.08);
  }
}

/**
 * Memetakan fase `windup` dan `recover` musuh ke progres kurva 4-fase (0..1)
 * tanpa mengubah waktu hit/telegraph/cooldown musuh.
 */
export function mapEnemyPhaseToAttackProgress(
  phase: 'windup' | 'recover',
  phaseNorm01: number,
  family: CombatWeaponFamily,
): number {
  const n = Math.max(0, Math.min(1, phaseNorm01));
  const wEnd = family === 'heavy_club' ? 0.26 : 0.2;
  const sMid = family === 'heavy_club' ? 0.48 : 0.45;
  if (phase === 'windup') {
    // 0..0.82 waktu windup = ancang-ancang tarik ke belakang; 0.82..1.0 = awal ayunan snap menukik
    if (n < 0.82) {
      return (n / 0.82) * wEnd;
    }
    return wEnd + ((n - 0.82) / 0.18) * (sMid - wEnd);
  }
  // Phase recover meneruskan sisa snap -> follow-through -> kembali mulus
  return sMid + n * (1 - sMid);
}

interface ActiveSlashTrail {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
  sweepSpin: number;
  isThrust: boolean;
  forwardDir: THREE.Vector3;
  baseOpacity: number;
}

/**
 * Mengelola pita jejak tebasan melengkung ringan (AdditiveBlending, 0.15-0.20s fade)
 * dengan pembersihan geometry & material melalui dispose() segera setelah selesai.
 */
export class SlashTrailManager {
  private scene: THREE.Scene;
  private trails: ActiveSlashTrail[] = [];

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  spawn(
    origin: THREE.Vector3,
    yaw: number,
    kind: AttackMotionKind,
    colorHex: number,
    scaleMult = 1,
    duration = 0.18,
  ): void {
    const spec = MOTION_SPECS[kind];
    const maxLife = Math.max(0.14, Math.min(0.22, duration));
    const dirX = Math.sin(yaw);
    const dirZ = Math.cos(yaw);

    if (spec.trailIsThrust) {
      const geo = new THREE.ConeGeometry(0.32 * scaleMult, 2.35 * scaleMult, 6, 1, true);
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.86,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(
        origin.x + dirX * 1.35 * scaleMult,
        origin.y + spec.trailHeight * scaleMult,
        origin.z + dirZ * 1.35 * scaleMult,
      );
      mesh.rotation.order = 'YXZ';
      mesh.rotation.y = yaw;
      mesh.rotation.x = Math.PI / 2;
      this.scene.add(mesh);

      this.trails.push({
        mesh,
        life: maxLife,
        maxLife,
        startScale: 0.85,
        endScale: 1.28,
        sweepSpin: 0,
        isThrust: true,
        forwardDir: new THREE.Vector3(dirX, 0, dirZ),
        baseOpacity: 0.86,
      });
      return;
    }

    // Pita jejak tebasan melengkung bergradasi (crescent arc)
    const innerR = (kind === 'wide_sweep' || kind === 'low_spin' ? 1.45 : 1.22) * scaleMult;
    const outerR = (kind === 'wide_sweep' || kind === 'low_spin' ? 2.75 : 2.35) * scaleMult;
    const arcSpan = kind === 'wide_sweep' || kind === 'low_spin' ? Math.PI * 1.15 : Math.PI * 0.92;
    const geo = new THREE.RingGeometry(innerR, outerR, 18, 1, -arcSpan * 0.5, arcSpan);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(
      origin.x + dirX * 0.85 * scaleMult,
      origin.y + spec.trailHeight * scaleMult,
      origin.z + dirZ * 0.85 * scaleMult,
    );
    // Orientasikan bidang tebasan sesuai arah hadap + kemiringan diagonal/horizontal/vertikal
    mesh.rotation.order = 'YXZ';
    mesh.rotation.y = yaw;
    mesh.rotation.x = -Math.PI / 2 + spec.trailPitch;
    mesh.rotation.z = spec.trailRoll + Math.PI / 2 - spec.trailSweepDir * 0.35;
    this.scene.add(mesh);

    this.trails.push({
      mesh,
      life: maxLife,
      maxLife,
      startScale: 0.92,
      endScale: 1.18,
      sweepSpin: spec.trailSweepDir * 4.2,
      isThrust: false,
      forwardDir: new THREE.Vector3(dirX, 0, dirZ),
      baseOpacity: 0.88,
    });
  }

  update(dt: number): void {
    for (let i = this.trails.length - 1; i >= 0; i--) {
      const tr = this.trails[i];
      tr.life -= dt;
      if (tr.life <= 0) {
        this.scene.remove(tr.mesh);
        tr.mesh.geometry.dispose();
        (tr.mesh.material as THREE.Material).dispose();
        this.trails.splice(i, 1);
        continue;
      }
      const ratio = Math.max(0, tr.life / tr.maxLife);
      const progress = 1 - ratio;
      const sc = THREE.MathUtils.lerp(tr.startScale, tr.endScale, progress);
      tr.mesh.scale.setScalar(sc);
      if (tr.isThrust) {
        tr.mesh.position.addScaledVector(tr.forwardDir, dt * 8.5);
      } else {
        tr.mesh.rotation.z += tr.sweepSpin * dt;
      }
      (tr.mesh.material as THREE.MeshBasicMaterial).opacity = Math.pow(ratio, 1.35) * tr.baseOpacity;
    }
  }

  dispose(): void {
    for (let i = 0; i < this.trails.length; i++) {
      const tr = this.trails[i];
      this.scene.remove(tr.mesh);
      tr.mesh.geometry.dispose();
      (tr.mesh.material as THREE.Material).dispose();
    }
    this.trails = [];
  }
}
