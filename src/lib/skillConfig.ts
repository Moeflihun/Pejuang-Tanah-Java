import type {
  CharacterDefinition,
  CharacterSkillOverride,
  GlobalGameConfig,
} from '../types/game';

export const DEFAULT_JUTSU_CHAKRA = 26;
export const DEFAULT_JUTSU_COOLDOWN = 3.0;
export const DEFAULT_ULTIMATE_CHAKRA = 65;
export const DEFAULT_ULTIMATE_COOLDOWN = 9.0;

export const ALLOWED_CHARACTER_IDS = [
  'raden-agni',
  'ki-bima-bhumi',
  'sari-tirta',
  'arya-bayu',
  'kilat-jaya',
  'gatot-loha',
  'dewi-daun',
  'karsa-bayangan',
  'raksa-agung',
  'wira-rimba',
] as const;

export interface ResolvedCharacterSkill {
  jutsuName: string;
  jutsuDesc: string;
  jutsuChakra: number;
  jutsuCooldown: number;
  jutsuDamageMult: number;
  jutsuRadiusMult: number;
  ultimateName: string;
  ultimateDesc: string;
  ultimateChakra: number;
  ultimateCooldown: number;
  ultimateDamageMult: number;
  ultimateRadiusMult: number;
}

function clamp(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

export function createDefaultSkillOverride(char?: CharacterDefinition): CharacterSkillOverride {
  return {
    jutsuName: char?.jutsuName ?? '',
    jutsuDesc: char?.jutsuDesc ?? '',
    jutsuChakra: DEFAULT_JUTSU_CHAKRA,
    jutsuCooldown: DEFAULT_JUTSU_COOLDOWN,
    jutsuDamageMult: 1.0,
    jutsuRadiusMult: 1.0,
    ultimateName: char?.ultimateName ?? '',
    ultimateDesc: char?.ultimateDesc ?? '',
    ultimateChakra: DEFAULT_ULTIMATE_CHAKRA,
    ultimateCooldown: DEFAULT_ULTIMATE_COOLDOWN,
    ultimateDamageMult: 1.0,
    ultimateRadiusMult: 1.0,
  };
}

export function sanitizeSkillOverride(raw: unknown): CharacterSkillOverride {
  const src = (raw && typeof raw === 'object' ? raw : {}) as Partial<CharacterSkillOverride>;
  const out: CharacterSkillOverride = {
    jutsuChakra: Math.round(clamp(src.jutsuChakra, 5, 100, DEFAULT_JUTSU_CHAKRA)),
    jutsuCooldown: round2(clamp(src.jutsuCooldown, 0.5, 30, DEFAULT_JUTSU_COOLDOWN)),
    jutsuDamageMult: round2(clamp(src.jutsuDamageMult, 0.3, 5.0, 1.0)),
    jutsuRadiusMult: round2(clamp(src.jutsuRadiusMult, 0.5, 2.5, 1.0)),
    ultimateChakra: Math.round(clamp(src.ultimateChakra, 10, 100, DEFAULT_ULTIMATE_CHAKRA)),
    ultimateCooldown: round2(clamp(src.ultimateCooldown, 1.0, 60, DEFAULT_ULTIMATE_COOLDOWN)),
    ultimateDamageMult: round2(clamp(src.ultimateDamageMult, 0.3, 5.0, 1.0)),
    ultimateRadiusMult: round2(clamp(src.ultimateRadiusMult, 0.5, 2.5, 1.0)),
  };
  if (typeof src.jutsuName === 'string' && src.jutsuName.trim()) {
    out.jutsuName = src.jutsuName.trim().slice(0, 48);
  }
  if (typeof src.jutsuDesc === 'string' && src.jutsuDesc.trim()) {
    out.jutsuDesc = src.jutsuDesc.trim().slice(0, 180);
  }
  if (typeof src.ultimateName === 'string' && src.ultimateName.trim()) {
    out.ultimateName = src.ultimateName.trim().slice(0, 48);
  }
  if (typeof src.ultimateDesc === 'string' && src.ultimateDesc.trim()) {
    out.ultimateDesc = src.ultimateDesc.trim().slice(0, 180);
  }
  return out;
}

export function sanitizeCharacterSkillsMap(
  raw: unknown,
): Record<string, CharacterSkillOverride> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const allowed = new Set<string>(ALLOWED_CHARACTER_IDS);
  const result: Record<string, CharacterSkillOverride> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!allowed.has(key)) continue;
    result[key] = sanitizeSkillOverride(val);
  }
  return result;
}

export function resolveCharacterSkill(
  char: CharacterDefinition,
  config?: GlobalGameConfig | null,
): ResolvedCharacterSkill {
  const ov = config?.characterSkills?.[char.id];
  if (!ov) {
    return {
      jutsuName: char.jutsuName,
      jutsuDesc: char.jutsuDesc,
      jutsuChakra: DEFAULT_JUTSU_CHAKRA,
      jutsuCooldown: DEFAULT_JUTSU_COOLDOWN,
      jutsuDamageMult: 1.0,
      jutsuRadiusMult: 1.0,
      ultimateName: char.ultimateName,
      ultimateDesc: char.ultimateDesc,
      ultimateChakra: DEFAULT_ULTIMATE_CHAKRA,
      ultimateCooldown: DEFAULT_ULTIMATE_COOLDOWN,
      ultimateDamageMult: 1.0,
      ultimateRadiusMult: 1.0,
    };
  }
  return {
    jutsuName: ov.jutsuName?.trim() || char.jutsuName,
    jutsuDesc: ov.jutsuDesc?.trim() || char.jutsuDesc,
    jutsuChakra: Math.round(clamp(ov.jutsuChakra, 5, 100, DEFAULT_JUTSU_CHAKRA)),
    jutsuCooldown: round2(clamp(ov.jutsuCooldown, 0.5, 30, DEFAULT_JUTSU_COOLDOWN)),
    jutsuDamageMult: round2(clamp(ov.jutsuDamageMult, 0.3, 5.0, 1.0)),
    jutsuRadiusMult: round2(clamp(ov.jutsuRadiusMult, 0.5, 2.5, 1.0)),
    ultimateName: ov.ultimateName?.trim() || char.ultimateName,
    ultimateDesc: ov.ultimateDesc?.trim() || char.ultimateDesc,
    ultimateChakra: Math.round(clamp(ov.ultimateChakra, 10, 100, DEFAULT_ULTIMATE_CHAKRA)),
    ultimateCooldown: round2(clamp(ov.ultimateCooldown, 1.0, 60, DEFAULT_ULTIMATE_COOLDOWN)),
    ultimateDamageMult: round2(clamp(ov.ultimateDamageMult, 0.3, 5.0, 1.0)),
    ultimateRadiusMult: round2(clamp(ov.ultimateRadiusMult, 0.5, 2.5, 1.0)),
  };
}

export function applyCharacterSkills(
  char: CharacterDefinition,
  config?: GlobalGameConfig | null,
): CharacterDefinition {
  const sk = resolveCharacterSkill(char, config);
  if (
    sk.jutsuName === char.jutsuName &&
    sk.jutsuDesc === char.jutsuDesc &&
    sk.ultimateName === char.ultimateName &&
    sk.ultimateDesc === char.ultimateDesc
  ) {
    return char;
  }
  return {
    ...char,
    jutsuName: sk.jutsuName,
    jutsuDesc: sk.jutsuDesc,
    ultimateName: sk.ultimateName,
    ultimateDesc: sk.ultimateDesc,
  };
}

export function isSkillCustomized(
  char: CharacterDefinition,
  ov?: CharacterSkillOverride,
): boolean {
  if (!ov) return false;
  return (
    Boolean(ov.jutsuName && ov.jutsuName.trim() !== char.jutsuName) ||
    Boolean(ov.jutsuDesc && ov.jutsuDesc.trim() !== char.jutsuDesc) ||
    ov.jutsuChakra !== DEFAULT_JUTSU_CHAKRA ||
    ov.jutsuCooldown !== DEFAULT_JUTSU_COOLDOWN ||
    ov.jutsuDamageMult !== 1.0 ||
    ov.jutsuRadiusMult !== 1.0 ||
    Boolean(ov.ultimateName && ov.ultimateName.trim() !== char.ultimateName) ||
    Boolean(ov.ultimateDesc && ov.ultimateDesc.trim() !== char.ultimateDesc) ||
    ov.ultimateChakra !== DEFAULT_ULTIMATE_CHAKRA ||
    ov.ultimateCooldown !== DEFAULT_ULTIMATE_COOLDOWN ||
    ov.ultimateDamageMult !== 1.0 ||
    ov.ultimateRadiusMult !== 1.0
  );
}
