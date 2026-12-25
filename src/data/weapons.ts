export type BeastKind = 'harimau' | 'serigala' | 'banteng' | 'komodo';

export interface BeastSpeciesDef {
  kind: BeastKind;
  name: string;
  attackName: string;
  primaryColor: number;
  secondaryColor: number;
  accentColor: number;
  scale: number;
  speedBase: number;
  hpFactor: number;
  dmgFactor: number;
}

export const BEAST_SPECIES: Record<BeastKind, BeastSpeciesDef> = {
  harimau: {
    kind: 'harimau',
    name: 'Harimau Loreng Ganas',
    attackName: 'Terkaman Cakar',
    primaryColor: 0xd97724,
    secondaryColor: 0x1c1410,
    accentColor: 0xffd166,
    scale: 1.12,
    speedBase: 7.4,
    hpFactor: 1.12,
    dmgFactor: 1.18,
  },
  serigala: {
    kind: 'serigala',
    name: 'Serigala Pemburu',
    attackName: 'Gigitan Taring',
    primaryColor: 0x4b5563,
    secondaryColor: 0x1f2937,
    accentColor: 0xf87171,
    scale: 1.05,
    speedBase: 8.1,
    hpFactor: 0.96,
    dmgFactor: 1.1,
  },
  banteng: {
    kind: 'banteng',
    name: 'Banteng Tanduk Baja',
    attackName: 'Serudukan Tanduk',
    primaryColor: 0x3b2419,
    secondaryColor: 0x17100c,
    accentColor: 0xeab308,
    scale: 1.24,
    speedBase: 6.4,
    hpFactor: 1.45,
    dmgFactor: 1.28,
  },
  komodo: {
    kind: 'komodo',
    name: 'Komodo Purba',
    attackName: 'Ekor & Bisa Purba',
    primaryColor: 0x365314,
    secondaryColor: 0x1a2e05,
    accentColor: 0xa3e635,
    scale: 1.18,
    speedBase: 6.8,
    hpFactor: 1.3,
    dmgFactor: 1.2,
  },
};

export interface WeaponTierDef {
  tier: number; // 0 = dasar, 1..4 = upgrade 1..4
  tierLabel: string;
  shortLabel: string;
  name: string;
  desc: string;
  damageMult: number;
  rangeMult: number;
}

export const WEAPON_TIER_BONUSES: ReadonlyArray<{
  tierLabel: string;
  shortLabel: string;
  damageMult: number;
  rangeMult: number;
}> = [
  { tierLabel: 'Dasar', shortLabel: 'Asli', damageMult: 1.0, rangeMult: 1.0 },
  { tierLabel: 'Upgrade I', shortLabel: 'Up 1', damageMult: 2.25, rangeMult: 1.08 },
  { tierLabel: 'Upgrade II', shortLabel: 'Up 2', damageMult: 3.7, rangeMult: 1.15 },
  { tierLabel: 'Upgrade III', shortLabel: 'Up 3', damageMult: 5.55, rangeMult: 1.22 },
  { tierLabel: 'Mahakarya IV', shortLabel: 'Up 4', damageMult: 8.2, rangeMult: 1.3 },
];

type WeaponCatalogEntry = { name: string; desc: string };

const HERO_WEAPON_CATALOG: Record<string, WeaponCatalogEntry[]> = {
  'raden-agni': [
    { name: 'Keris-Katana Bara', desc: 'Bilah tempaan awal berpijar api desa Merapi.' },
    { name: 'Keris-Katana Nyala', desc: 'Pelindung emas ganda dan bilah api yang menembus zirah Misi 2.' },
    { name: 'Pedang Naga Merapi', desc: 'Ukir naga menyala dengan tebasan gelombang bara tajam.' },
    { name: 'Pusaka Surya Mataram', desc: 'Kristal inti matahari di pangkal gagang memancarkan aura sakti.' },
    { name: 'Mahakarya Agni Dewata', desc: 'Bilah legendaris berlingkar api abadi pemusnah tiran kolonial.' },
  ],
  'ki-bima-bhumi': [
    { name: 'Tombak Cadas Purba', desc: 'Tombak batu dasar penjaga bukit Parahyangan.' },
    { name: 'Tombak Granit Runcing', desc: 'Mata tombak bercabang emas penghancur perisai Misi 2.' },
    { name: 'Trisula Cadas Kembar', desc: 'Tiga ujung runcing berlapis batu mulia Parahyangan.' },
    { name: 'Tombak Sukma Bumi', desc: 'Inti kristal bumi berputar di leher tombak menggetarkan tanah.' },
    { name: 'Mahakarya Buana Jaya', desc: 'Tombak kerajaan bertabur rune emas pemecah benteng terkuat.' },
  ],
  'sari-tirta': [
    { name: 'Cambuk Air Pusaka', desc: 'Cambuk aliran laut dasar milik pendekar Pantura.' },
    { name: 'Cambuk Arus Mutiara', desc: 'Simpul mutiara samudra dengan jangkauan sabetan lebih luas.' },
    { name: 'Cambuk Ombak Segara', desc: 'Aliran air kembar bercahaya biru menghempaskan barisan musuh.' },
    { name: 'Cambuk Tujuh Samudra', desc: 'Kristal bahari menyatu dengan cincin gelombang energi.' },
    { name: 'Mahakarya Nyi Roro Tirta', desc: 'Pusaka laut agung berlingkar arus cahaya tak terhentikan.' },
  ],
  'arya-bayu': [
    { name: 'Pedang Angin Kembar', desc: 'Bilah ringan standar penjelajah dataran tinggi Dieng.' },
    { name: 'Pedang Sayap Garuda', desc: 'Pelindung bersayap emas dengan tebasan angin lebih tajam.' },
    { name: 'Pedang Badai Dieng', desc: 'Bilah berbilur pusaran angin yang membelah kabut dan baja.' },
    { name: 'Pusaka Mega Nusantara', desc: 'Bilah kembar berinti kristal langit dengan jangkauan angin luas.' },
    { name: 'Mahakarya Bayu Sakti', desc: 'Pedang dewa angin bermahkota sayap emas dan halo topan.' },
  ],
  'kilat-jaya': [
    { name: 'Belati Petir Kembar', desc: 'Belati bertegangan kilat awal khas Sunda Kelapa.' },
    { name: 'Belati Kilau Halintar', desc: 'Pelindung emas bersiku petir yang mempercepat sambaran.' },
    { name: 'Belati Guntur Sakti', desc: 'Tiga bilah prisma berlistrik dengan daya tusuk tinggi.' },
    { name: 'Pusaka Surya Kilat', desc: 'Inti petir bercincin tegangan tinggi menumbangkan elit.' },
    { name: 'Mahakarya Indra Halilintar', desc: 'Belati maharaja petir dikelilingi orbit kilat abadi.' },
  ],
  'gatot-loha': [
    { name: 'Gada Besi Tempa', desc: 'Gada besi tempaan awal pandai besi Kediri.' },
    { name: 'Gada Baja Berduri', desc: 'Kepala gada bertabur paku emas penghancur formasi.' },
    { name: 'Gada Cakra Kencana', desc: 'Cincin ganda emas membungkus inti logam padat Kediri.' },
    { name: 'Pusaka Wesi Kuning', desc: 'Gada keramat memancarkan energi logam kuning bercahaya.' },
    { name: 'Mahakarya Brajamusti', desc: 'Gada raksasa berlingkar energi suci penghancur segala baja.' },
  ],
  'dewi-daun': [
    { name: 'Kipas Daun Tajam', desc: 'Kipas bilah bambu daun dasar penjaga Banyuwangi.' },
    { name: 'Kipas Sutra Rimba', desc: 'Rangka emas bersayap ganda dengan ujung daun berkilau.' },
    { name: 'Kipas Sekar Wangi', desc: 'Kipas berlapis ganda bertatah permata zamrud rimba.' },
    { name: 'Pusaka Cempaka Sakti', desc: 'Kipas agung memancarkan aura daun bercahaya setiap kibasan.' },
    { name: 'Mahakarya Dewi Alas', desc: 'Kipas pusaka bermahkota rimba dengan lingkaran energi alam.' },
  ],
  'karsa-bayangan': [
    { name: 'Clurit Bayangan', desc: 'Sabit lengkung gelap warisan pendekar malam Banten.' },
    { name: 'Clurit Bulan Sabit', desc: 'Sabit bergagang emas berkilau ungu yang tajam menyayat.' },
    { name: 'Clurit Gerhana Kembar', desc: 'Dua lengkungan bayangan bertumpuk membelah pertahanan.' },
    { name: 'Pusaka Malam Banten', desc: 'Kristal ungu gelap berpijar di tengah lengkungan sabit.' },
    { name: 'Mahakarya Karsa Purnama', desc: 'Sabit bayangan agung berorbit cincin gerhana abadi.' },
  ],
  'raksa-agung': [
    { name: 'Palu Agung Majapahit', desc: 'Palu batu berat dasar peninggalan Trowulan.' },
    { name: 'Palu Gapura Emas', desc: 'Kepala palu ganda berlapis emas Majapahit penuh wibawa.' },
    { name: 'Palu Surya Trowulan', desc: 'Duri samping dan pita emas meningkatkan daya hantam.' },
    { name: 'Pusaka Gajah Mada', desc: 'Inti permata menyala merah di kedua sisi palu raksasa.' },
    { name: 'Mahakarya Amukti Palapa', desc: 'Palu kekaisaran dengan cincin cahaya berputar menggentarkan bumi.' },
  ],
  'wira-rimba': [
    { name: 'Tombak Kayu Ulin', desc: 'Tombak kayu ulin kuat dasar penjaga Alas Purwo.' },
    { name: 'Tombak Akar Berduri', desc: 'Cabang tanduk emas dan mata kayu bergetah bercahaya.' },
    { name: 'Trisula Rimba Purba', desc: 'Tiga pucuk tombak hidup berurat cahaya zamrud.' },
    { name: 'Pusaka Kalpataru', desc: 'Tombak keramat berinti permata hijau dengan sulur emas.' },
    { name: 'Mahakarya Jati Agung', desc: 'Pusaka suci hutan Nusantara dikelilingi halo kehidupan.' },
  ],
};

export function clampWeaponTier(tier: number): number {
  if (!Number.isFinite(tier)) return 0;
  return Math.max(0, Math.min(4, Math.round(tier)));
}

export function getHeroWeapons(charId: string): WeaponTierDef[] {
  const entries = HERO_WEAPON_CATALOG[charId] ?? HERO_WEAPON_CATALOG['raden-agni'];
  return WEAPON_TIER_BONUSES.map((bonus, tier) => {
    const item = entries[tier] ?? entries[0];
    return {
      tier,
      tierLabel: bonus.tierLabel,
      shortLabel: bonus.shortLabel,
      name: item.name,
      desc: item.desc,
      damageMult: bonus.damageMult,
      rangeMult: bonus.rangeMult,
    };
  });
}

export function getWeaponForTier(charId: string, tier: number): WeaponTierDef {
  const all = getHeroWeapons(charId);
  return all[clampWeaponTier(tier)] ?? all[0];
}

/**
 * Enemy durability scaling across missions 1..5.
 * Designed so the upgraded weapon unlocked after Mission N makes Mission N+1 feel smooth & empowered,
 * while fighting Mission N+1 with a lower/starter weapon is noticeably tougher.
 */
const STAGE_ENEMY_HP_MULTS = [1.0, 2.05, 3.4, 5.1, 7.4] as const;
const STAGE_ENEMY_DMG_MULTS = [1.0, 1.24, 1.5, 1.8, 2.15] as const;

export function getStageEnemyHpMult(stage: number): number {
  const idx = Math.max(0, Math.min(4, Math.round(stage) - 1));
  return STAGE_ENEMY_HP_MULTS[idx];
}

export function getStageEnemyDmgMult(stage: number): number {
  const idx = Math.max(0, Math.min(4, Math.round(stage) - 1));
  return STAGE_ENEMY_DMG_MULTS[idx];
}

const BEAST_ORDER: BeastKind[] = ['harimau', 'serigala', 'banteng', 'komodo'];

export function getBeastCompanionCountForPost(stage: number, postNumber: number): number {
  if (stage < 2) return 0;
  if (stage >= 4 && postNumber === 10) return 2;
  return 1;
}

export function getBeastArchetypeForPost(
  stage: number,
  heroOrder: number,
  postNumber: number,
  beastIdx: number,
): BeastSpeciesDef {
  const idx =
    (Math.max(0, stage - 2) + Math.max(0, heroOrder - 1) + Math.max(0, postNumber - 1) + beastIdx) %
    BEAST_ORDER.length;
  return BEAST_SPECIES[BEAST_ORDER[idx]];
}
