import type { MissionPathId } from '../types/game';

export interface MissionPathSubPoint {
  label: string;
  x: number;
  y: number;
  kind: 'start' | 'waypoint' | 'secret' | 'arena' | 'puzzle' | 'relic' | 'stealth' | 'diplomacy' | 'palace' | 'goal';
}

export interface MissionPathArchetype {
  stage: 1 | 2 | 3 | 4 | 5;
  id: MissionPathId;
  name: string;
  shortName: string;
  directionLabel: string;
  routeStyleLabel: string;
  routeFlowDesc: string;
  gameplayCue: string;
  accentHex: string;
  accentSoftHex: string;
  accentStrokeHex: string;
  focusViewBox: string;
  labelPos: { x: number; y: number; align: 'start' | 'middle' | 'end' };
  /** Main mission node coordinates inside 1200x760 SVG space */
  nodePos: { x: number; y: number };
  subPoints: MissionPathSubPoint[];
  /** Subtle biome atmosphere tint applied during 3D mission start */
  moodBanner: string;
  fogTintHex?: number;
  sunTintHex?: number;
}

export const MISSION_MAP_VIEWBOX = {
  width: 1200,
  height: 760,
  hubX: 600,
  hubY: 385,
};

export const MISSION_PATHS: MissionPathArchetype[] = [
  {
    stage: 1,
    id: 'alam_liar',
    name: 'Jalur Penjelajah Alam Liar',
    shortName: 'Alam Liar',
    directionLabel: 'Arah Kiri',
    routeStyleLabel: 'Mendatar & Bercabang Luas',
    routeFlowDesc:
      'Bergerak ke arah kiri dari Hub Utama dengan pola berliku lebar seperti akar pohon (open-ended): melewati hutan belantara, sungai, tebing, dan cabang kecil berisi peti/bonus rahasia sebelum menyatu di puncak tersembunyi.',
    gameplayCue: 'Eksplorasi rimba, cabang peti rahasia & situs puncak',
    accentHex: '#63C282',
    accentSoftHex: '#183424',
    accentStrokeHex: '#3D8C5A',
    focusViewBox: '15 190 570 400',
    labelPos: { x: 86, y: 246, align: 'start' },
    nodePos: { x: 96, y: 386 },
    moodBanner: 'M1 · Alam Liar (Kiri)',
    fogTintHex: 0x6b8f6e,
    subPoints: [
      { label: 'Hutan Belantara', x: 472, y: 410, kind: 'start' },
      { label: 'Sungai', x: 360, y: 356, kind: 'waypoint' },
      { label: 'Peti Rawa', x: 318, y: 492, kind: 'secret' },
      { label: 'Tebing', x: 236, y: 418, kind: 'waypoint' },
      { label: 'Peti Akar', x: 196, y: 300, kind: 'secret' },
      { label: 'Puncak Kuno', x: 96, y: 386, kind: 'goal' },
    ],
  },
  {
    stage: 2,
    id: 'pemburu',
    name: 'Jalur Pemburu Monster Legenda',
    shortName: 'Pemburu',
    directionLabel: 'Arah Kanan',
    routeStyleLabel: 'Lurus, Menanjak & Agresif',
    routeFlowDesc:
      'Bergerak lurus menanjak tajam ke arah kanan dari Hub Utama seperti tangga arena bertahap. Jalur melebar menjadi arena bundar di setiap pertarungan musuh/bos elite, lalu menyempit menuju sarang bos di puncak kanan.',
    gameplayCue: 'Arena bundar bertahap, musuh elite & tanjakan agresif',
    accentHex: '#EE6C5F',
    accentSoftHex: '#3B1917',
    accentStrokeHex: '#B83931',
    focusViewBox: '605 110 580 390',
    labelPos: { x: 1122, y: 232, align: 'end' },
    nodePos: { x: 1122, y: 170 },
    moodBanner: 'M2 · Pemburu (Kanan)',
    sunTintHex: 0xffa678,
    subPoints: [
      { label: 'Arena I', x: 718, y: 364, kind: 'arena' },
      { label: 'Arena II', x: 826, y: 326, kind: 'arena' },
      { label: 'Arena III', x: 932, y: 282, kind: 'arena' },
      { label: 'Arena Elite', x: 1030, y: 232, kind: 'arena' },
      { label: 'Sarang Bos', x: 1122, y: 170, kind: 'goal' },
    ],
  },
  {
    stage: 3,
    id: 'teka_teki',
    name: 'Jalur Pemecah Teka-Teki Kuno',
    shortName: 'Teka-Teki',
    directionLabel: 'Arah Bawah/Tengah',
    routeStyleLabel: 'Spiral & Zig-Zag Labirin',
    routeFlowDesc:
      'Bergerak ke bawah menuju reruntuhan perut bumi di tengah peta dengan pola kotak-kotak siku tajam dan spiral ke dalam. Lorong berbatu labirin, pintu terkunci yang terhubung dengan tuas/saklar, hingga ruang relik suci di pusatnya.',
    gameplayCue: 'Lorong labirin siku, tuas/saklar & ruang relik suci',
    accentHex: '#F0C96F',
    accentSoftHex: '#332813',
    accentStrokeHex: '#C29438',
    focusViewBox: '360 405 480 350',
    labelPos: { x: 600, y: 726, align: 'middle' },
    nodePos: { x: 600, y: 590 },
    moodBanner: 'M3 · Teka-Teki Kuno (Bawah)',
    fogTintHex: 0x5c4a2b,
    subPoints: [
      { label: 'Pintu Siku', x: 600, y: 492, kind: 'puzzle' },
      { label: 'Tuas Timur', x: 744, y: 492, kind: 'puzzle' },
      { label: 'Saklar Selatan', x: 744, y: 662, kind: 'puzzle' },
      { label: 'Lorong Barat', x: 456, y: 662, kind: 'puzzle' },
      { label: 'Relik Suci', x: 600, y: 590, kind: 'relic' },
    ],
  },
  {
    stage: 4,
    id: 'bayangan',
    name: 'Jalur Bayangan & Penyusupan',
    shortName: 'Bayangan',
    directionLabel: 'Atas-Kiri (Diagonal)',
    routeStyleLabel: 'Paralel & Putus-Putus',
    routeFlowDesc:
      'Bergerak diagonal ke atas-kiri melingkari tepi peta dengan 2–3 garis sejajar terputus-putus sebagai rute alternatif. Bernuansa malam/senja melewati pos penjagaan, lorong gelap, atap bangunan, dan jalan pintas menuju benteng musuh.',
    gameplayCue: 'Suasana senja/malam, 3 rute paralel & penyusupan benteng',
    accentHex: '#7CC8F8',
    accentSoftHex: '#132638',
    accentStrokeHex: '#3A8CC4',
    focusViewBox: '15 20 570 330',
    labelPos: { x: 86, y: 68, align: 'start' },
    nodePos: { x: 152, y: 118 },
    moodBanner: 'M4 · Bayangan & Penyusupan (Atas-Kiri)',
    fogTintHex: 0x223348,
    sunTintHex: 0x9ec4e8,
    subPoints: [
      { label: 'Pos Jaga', x: 450, y: 268, kind: 'stealth' },
      { label: 'Atap Malam', x: 356, y: 162, kind: 'stealth' },
      { label: 'Lorong Gelap', x: 290, y: 224, kind: 'stealth' },
      { label: 'Benteng Musuh', x: 152, y: 118, kind: 'goal' },
    ],
  },
  {
    stage: 5,
    id: 'diplomasi',
    name: 'Jalur Diplomasi & Aliansi',
    shortName: 'Diplomasi',
    directionLabel: 'Arah Atas',
    routeStyleLabel: 'Lingkaran / Hub-and-Spoke',
    routeFlowDesc:
      'Bergerak ke arah atas lalu membentuk jaring lingkaran lebar yang menghubungkan perkemahan aliansi, dewan faksi, dan istana. Jalur utama terang dengan koneksi bolak-balik antar-titik sehingga seluruh kekuatan bersatu di klimaks akhir.',
    gameplayCue: 'Jaring lingkaran aliansi, dewan faksi & sidang istana',
    accentHex: '#E8B4F2',
    accentSoftHex: '#2E1B38',
    accentStrokeHex: '#A765B8',
    focusViewBox: '410 10 490 325',
    labelPos: { x: 676, y: 38, align: 'middle' },
    nodePos: { x: 676, y: 84 },
    moodBanner: 'M5 · Diplomasi & Aliansi (Atas)',
    sunTintHex: 0xffe4b8,
    subPoints: [
      { label: 'Gerbang Aliansi', x: 656, y: 274, kind: 'diplomacy' },
      { label: 'Perkemahan', x: 562, y: 186, kind: 'diplomacy' },
      { label: 'Dewan Faksi', x: 676, y: 174, kind: 'diplomacy' },
      { label: 'Balai Niaga', x: 790, y: 186, kind: 'diplomacy' },
      { label: 'Istana', x: 676, y: 84, kind: 'palace' },
    ],
  },
];

export const MISSION_PATH_BY_STAGE: Record<number, MissionPathArchetype> = {
  1: MISSION_PATHS[0],
  2: MISSION_PATHS[1],
  3: MISSION_PATHS[2],
  4: MISSION_PATHS[3],
  5: MISSION_PATHS[4],
};

export const MISSION_PATH_BY_ID: Record<MissionPathId, MissionPathArchetype> = {
  alam_liar: MISSION_PATHS[0],
  pemburu: MISSION_PATHS[1],
  teka_teki: MISSION_PATHS[2],
  bayangan: MISSION_PATHS[3],
  diplomasi: MISSION_PATHS[4],
};

export function getMissionPathForStage(stage: number): MissionPathArchetype {
  return MISSION_PATH_BY_STAGE[stage] ?? MISSION_PATHS[0];
}
