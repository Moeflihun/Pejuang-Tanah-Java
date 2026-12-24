export type BranchPathId =
  | 'alam_liar'
  | 'pemburu'
  | 'teka_teki'
  | 'bayangan'
  | 'diplomasi';

export type BranchNodeKind =
  | 'start'
  | 'main'
  | 'secret'
  | 'arena'
  | 'boss'
  | 'puzzle'
  | 'relic'
  | 'stealth'
  | 'diplomacy'
  | 'palace';

export interface BranchPathMeta {
  id: BranchPathId;
  order: number;
  name: string;
  shortName: string;
  directionLabel: string;
  routeStyleLabel: string;
  gameplayFocus: string;
  accentHex: string;
  accentSoftHex: string;
  accentStrokeHex: string;
  description: string;
  /** Focus box inside the 1200x760 SVG coordinate space */
  focusViewBox: string;
  labelPos: { x: number; y: number; align: 'start' | 'middle' | 'end' };
}

export interface BranchNodeDef {
  id: string;
  pathId: BranchPathId;
  title: string;
  subtitle: string;
  description: string;
  objective: string;
  kind: BranchNodeKind;
  x: number;
  y: number;
  /** Node IDs that must be completed to unlock this node. Empty = unlocked from Hub Utama. */
  requires: string[];
  /** For pemburu nodes that launch the 3D WebGL battle engine (stage 1..5). */
  combatStage?: number;
  /** Reward label shown in detail panel. */
  rewardLabel: string;
  /** Difficulty tag (plain text). */
  difficulty: 'Santai' | 'Menengah' | 'Tinggi' | 'Bos Elite';
  /** Base bonus score awarded locally when cleared. */
  bonusScore: number;
  /** Seed index used by mini-modes to vary layout/puzzle/dialogue per node. */
  variantIndex: number;
  /** Optional bidirectional visual links for Hub-and-Spoke diplomacy nodes. */
  extraLinks?: string[];
  /** Whether this node is an optional secret/branch node. */
  optional?: boolean;
}

export const MAP_VIEWBOX = { width: 1200, height: 760, hubX: 600, hubY: 385 };

export const BRANCH_PATHS: BranchPathMeta[] = [
  {
    id: 'alam_liar',
    order: 1,
    name: 'Penjelajah Alam Liar',
    shortName: 'Alam Liar',
    directionLabel: 'Kiri',
    routeStyleLabel: 'Berliku & Bercabang Luas',
    gameplayFocus: 'Eksplorasi bebas, koleksi item alam, peti rahasia',
    accentHex: '#63C282',
    accentSoftHex: '#183424',
    accentStrokeHex: '#3D8C5A',
    description:
      'Menyusuri hutan belantara, sungai, dan tebing purba ke arah barat dengan beberapa cabang tersembunyi berisi peti pusaka.',
    focusViewBox: '10 175 560 440',
    labelPos: { x: 100, y: 248, align: 'start' },
  },
  {
    id: 'pemburu',
    order: 2,
    name: 'Pemburu Monster Legenda',
    shortName: 'Pemburu',
    directionLabel: 'Kanan',
    routeStyleLabel: 'Lurus Menanjak & Arena Bertahap',
    gameplayFocus: 'Pertarungan 3D intens, gelombang cepat & bos elite',
    accentHex: '#EE6C5F',
    accentSoftHex: '#3B1917',
    accentStrokeHex: '#B83931',
    description:
      'Lintasan lurus menanjak ke puncak timur. Setiap titik melebar menjadi arena pertarungan penuh sebelum sarang bos akhir.',
    focusViewBox: '615 110 575 400',
    labelPos: { x: 1122, y: 210, align: 'end' },
  },
  {
    id: 'teka_teki',
    order: 3,
    name: 'Pemecah Teka-Teki Kuno',
    shortName: 'Teka-Teki',
    directionLabel: 'Bawah',
    routeStyleLabel: 'Spiral & Zig-Zag Labirin',
    gameplayFocus: 'Logika saklar, sandi kuno & jebakan berirama',
    accentHex: '#F0C96F',
    accentSoftHex: '#332813',
    accentStrokeHex: '#C29438',
    description:
      'Menuruni reruntuhan bawah tanah berbentuk labirin siku-siku yang berputar spiral menuju ruang relik suci di pusatnya.',
    focusViewBox: '360 400 480 355',
    labelPos: { x: 600, y: 726, align: 'middle' },
  },
  {
    id: 'bayangan',
    order: 4,
    name: 'Bayangan & Penyusupan',
    shortName: 'Bayangan',
    directionLabel: 'Atas-Kiri',
    routeStyleLabel: 'Paralel & Putus-Putus',
    gameplayFocus: 'Stealth malam, hindari sorot penjaga & sabotase',
    accentHex: '#7CC8F8',
    accentSoftHex: '#132638',
    accentStrokeHex: '#3A8CC4',
    description:
      'Tiga rute paralel putus-putus menyusuri atap dan lorong gelap menuju benteng musuh di sudut barat laut.',
    focusViewBox: '20 15 560 320',
    labelPos: { x: 86, y: 66, align: 'start' },
  },
  {
    id: 'diplomasi',
    order: 5,
    name: 'Diplomasi & Aliansi',
    shortName: 'Diplomasi',
    directionLabel: 'Atas',
    routeStyleLabel: 'Lingkaran Hub-and-Spoke',
    gameplayFocus: 'Dialog pilihan ganda, keputusan moral & aliansi faksi',
    accentHex: '#E8B4F2',
    accentSoftHex: '#2E1B38',
    accentStrokeHex: '#A765B8',
    description:
      'Jaring lingkaran terang di utara yang menghubungkan perkemahan aliansi, dewan faksi, balai rakyat, dan istana.',
    focusViewBox: '410 10 490 325',
    labelPos: { x: 675, y: 38, align: 'middle' },
  },
];

export const BRANCH_NODES: BranchNodeDef[] = [
  // =========================================================================
  // 1. JALUR PENJELAJAH ALAM LIAR (Kiri — Berliku Lebar & Bercabang Akar)
  // =========================================================================
  {
    id: 'alam-1',
    pathId: 'alam_liar',
    title: 'Hutan Belantara',
    subtitle: 'Gerbang Barat',
    description: 'Jalan setapak rimba jati tempat petunjuk pertama peta kuno tersebar.',
    objective: 'Kumpulkan 3 item alam lalu temukan batu penunjuk arah.',
    kind: 'start',
    x: 472,
    y: 410,
    requires: [],
    rewardLabel: 'Peta Lembah · +250 Skor',
    difficulty: 'Santai',
    bonusScore: 250,
    variantIndex: 0,
  },
  {
    id: 'alam-2',
    pathId: 'alam_liar',
    title: 'Jembatan Sungai',
    subtitle: 'Aliran Jernih',
    description: 'Persimpangan sungai yang bercabang ke rawa tersembunyi di selatan.',
    objective: 'Seberangi sungai sambil mengumpulkan tanaman obat & pusaka.',
    kind: 'main',
    x: 360,
    y: 356,
    requires: ['alam-1'],
    rewardLabel: 'Minyak Rimba · +320 Skor',
    difficulty: 'Santai',
    bonusScore: 320,
    variantIndex: 1,
  },
  {
    id: 'alam-secret-1',
    pathId: 'alam_liar',
    title: 'Peti Rawa Kuno',
    subtitle: 'Cabang Rahasia Selatan',
    description: 'Sudut sunyi di bawah pepohonan bakau yang menyimpan peti peninggalan.',
    objective: 'Buka peti rahasia tersembunyi tanpa tersesat di rawa.',
    kind: 'secret',
    x: 318,
    y: 492,
    requires: ['alam-2'],
    rewardLabel: 'Relik Rawa · +500 Skor',
    difficulty: 'Menengah',
    bonusScore: 500,
    variantIndex: 2,
    optional: true,
  },
  {
    id: 'alam-3',
    pathId: 'alam_liar',
    title: 'Tebing Purba',
    subtitle: 'Jalur Berbatu',
    description: 'Tebing terjal dengan celah tersembunyi menuju gua akar raksasa.',
    objective: 'Telusuri jalur tebing dan kumpulkan fragmen prasasti.',
    kind: 'main',
    x: 236,
    y: 418,
    requires: ['alam-2'],
    rewardLabel: 'Prasasti Barat · +380 Skor',
    difficulty: 'Menengah',
    bonusScore: 380,
    variantIndex: 3,
  },
  {
    id: 'alam-secret-2',
    pathId: 'alam_liar',
    title: 'Peti Akar Raksasa',
    subtitle: 'Cabang Rahasia Utara',
    description: 'Akar beringin purba yang menyembunyikan simpanan emas leluhur.',
    objective: 'Ambil peti bonus dan seluruh kristal embun di sela akar.',
    kind: 'secret',
    x: 196,
    y: 300,
    requires: ['alam-3'],
    rewardLabel: 'Peti Beringin · +550 Skor',
    difficulty: 'Menengah',
    bonusScore: 550,
    variantIndex: 4,
    optional: true,
  },
  {
    id: 'alam-4',
    pathId: 'alam_liar',
    title: 'Puncak Tersembunyi',
    subtitle: 'Situs Kuno Barat',
    description: 'Titik temu seluruh cabang alam liar di puncak batu berkabut.',
    objective: 'Satukan seluruh tanda alam untuk membuka altar puncak.',
    kind: 'relic',
    x: 96,
    y: 386,
    requires: ['alam-3'],
    rewardLabel: 'Lencana Penjelajah · +800 Skor',
    difficulty: 'Menengah',
    bonusScore: 800,
    variantIndex: 5,
  },

  // =========================================================================
  // 2. JALUR PEMBURU MONSTER LEGENDA (Kanan — Lurus, Menanjak & Arena)
  // =========================================================================
  {
    id: 'buru-1',
    pathId: 'pemburu',
    title: 'Gerbang Arena',
    subtitle: 'Undakan I',
    description: 'Arena bundar pertama tempat penjaga timur menguji ketangguhan pendekar.',
    objective: 'Selesaikan pertarungan 3D Misi 1 & rebut gulungan.',
    kind: 'arena',
    x: 718,
    y: 364,
    requires: [],
    combatStage: 1,
    rewardLabel: 'Material Besi · Skor Arena',
    difficulty: 'Menengah',
    bonusScore: 400,
    variantIndex: 0,
  },
  {
    id: 'buru-2',
    pathId: 'pemburu',
    title: 'Arena Rimba',
    subtitle: 'Undakan II',
    description: 'Tangga batu naik menuju arena luas dengan gelombang musuh lebih cepat.',
    objective: 'Taklukkan gelombang & Raja Pos di Misi 2.',
    kind: 'arena',
    x: 826,
    y: 326,
    requires: ['buru-1'],
    combatStage: 2,
    rewardLabel: 'Taring Rimba · Skor Tinggi',
    difficulty: 'Menengah',
    bonusScore: 550,
    variantIndex: 1,
  },
  {
    id: 'buru-3',
    pathId: 'pemburu',
    title: 'Arena Bara',
    subtitle: 'Undakan III',
    description: 'Pelataran tinggi penuh bara tempat prajurit elite berjaga ketat.',
    objective: 'Bertahan dan kalahkan pasukan elite di Misi 3.',
    kind: 'arena',
    x: 932,
    y: 282,
    requires: ['buru-2'],
    combatStage: 3,
    rewardLabel: 'Batu Api · Skor Tinggi',
    difficulty: 'Tinggi',
    bonusScore: 700,
    variantIndex: 2,
  },
  {
    id: 'buru-4',
    pathId: 'pemburu',
    title: 'Arena Golem',
    subtitle: 'Undakan IV',
    description: 'Puncak berundak keempat yang dijaga golem tanah bertubuh cadas.',
    objective: 'Tembus perisai elemen dan menangkan Misi 4.',
    kind: 'arena',
    x: 1030,
    y: 232,
    requires: ['buru-3'],
    combatStage: 4,
    rewardLabel: 'Inti Cadas · Skor Elite',
    difficulty: 'Tinggi',
    bonusScore: 850,
    variantIndex: 3,
  },
  {
    id: 'buru-5',
    pathId: 'pemburu',
    title: 'Sarang Bos Akhir',
    subtitle: 'Puncak Timur',
    description: 'Puncak tertinggi tanah timur tempat raja monster legenda menanti.',
    objective: 'Tumbangkan Bos Terakhir di Misi 5 dan rebut pusaka.',
    kind: 'boss',
    x: 1122,
    y: 170,
    requires: ['buru-4'],
    combatStage: 5,
    rewardLabel: 'Trofi Pemburu · +1200 Skor',
    difficulty: 'Bos Elite',
    bonusScore: 1200,
    variantIndex: 4,
  },

  // =========================================================================
  // 3. JALUR PEMECAH TEKA-TEKI KUNO (Bawah/Tengah — Spiral & Zig-Zag Labirin)
  // =========================================================================
  {
    id: 'teki-1',
    pathId: 'teka_teki',
    title: 'Pintu Siku',
    subtitle: 'Lapisan Luar',
    description: 'Lorong berbatu bersudut tajam dengan dua tuas pembuka segel pertama.',
    objective: 'Nyalakan urutan saklar sesuai simbol batu kuno.',
    kind: 'puzzle',
    x: 600,
    y: 492,
    requires: [],
    rewardLabel: 'Kunci Batu I · +300 Skor',
    difficulty: 'Santai',
    bonusScore: 300,
    variantIndex: 0,
  },
  {
    id: 'teki-2',
    pathId: 'teka_teki',
    title: 'Lorong Tuas',
    subtitle: 'Sudut Timur Bawah',
    description: 'Jalur siku ke arah timur dengan pintu berantai dan saklar warna.',
    objective: 'Aktifkan 3 tuas berurutan untuk membuka pintu berbatu.',
    kind: 'puzzle',
    x: 744,
    y: 492,
    requires: ['teki-1'],
    rewardLabel: 'Kunci Batu II · +380 Skor',
    difficulty: 'Menengah',
    bonusScore: 380,
    variantIndex: 1,
  },
  {
    id: 'teki-3',
    pathId: 'teka_teki',
    title: 'Ruang Sandi',
    subtitle: 'Sudut Selatan Timur',
    description: 'Ubin aksara kuno yang harus ditekan sesuai urutan angka sandi.',
    objective: 'Pecahkan urutan 4 sandi untuk menonaktifkan segel.',
    kind: 'puzzle',
    x: 744,
    y: 662,
    requires: ['teki-2'],
    rewardLabel: 'Sandi Emas · +450 Skor',
    difficulty: 'Menengah',
    bonusScore: 450,
    variantIndex: 2,
  },
  {
    id: 'teki-4',
    pathId: 'teka_teki',
    title: 'Jebakan Irama',
    subtitle: 'Sudut Barat Bawah',
    description: 'Koridor berduri yang membuka dan menutup secara berirama.',
    objective: 'Seberangi jebakan berirama dengan menekan saklar pengunci.',
    kind: 'puzzle',
    x: 456,
    y: 662,
    requires: ['teki-3'],
    rewardLabel: 'Segel Batin · +520 Skor',
    difficulty: 'Tinggi',
    bonusScore: 520,
    variantIndex: 3,
  },
  {
    id: 'teki-5',
    pathId: 'teka_teki',
    title: 'Relik Suci',
    subtitle: 'Pusat Spiral',
    description: 'Ruang tengah perut bumi tempat relik cahaya abadi bersemayam.',
    objective: 'Satukan pola sandi akhir untuk mengambil Relik Suci.',
    kind: 'relic',
    x: 600,
    y: 590,
    requires: ['teki-4'],
    rewardLabel: 'Relik Labirin · +950 Skor',
    difficulty: 'Tinggi',
    bonusScore: 950,
    variantIndex: 4,
  },

  // =========================================================================
  // 4. JALUR BAYANGAN & PENYUSUPAN (Atas-Kiri — Paralel & Putus-Putus)
  // =========================================================================
  {
    id: 'bayang-1',
    pathId: 'bayangan',
    title: 'Pos Penjagaan',
    subtitle: 'Tepi Senja',
    description: 'Pos pengawas luar dengan celah gelap menuju dua jalur paralel.',
    objective: 'Lewati sorot obor penjaga tanpa terdeteksi.',
    kind: 'stealth',
    x: 450,
    y: 268,
    requires: [],
    rewardLabel: 'Kunci Gerbang · +320 Skor',
    difficulty: 'Menengah',
    bonusScore: 320,
    variantIndex: 0,
  },
  {
    id: 'bayang-2a',
    pathId: 'bayangan',
    title: 'Atap Malam',
    subtitle: 'Jalur Atas Paralel',
    description: 'Lintasan genteng tinggi dengan jarak pandang luas namun sedikit pelindung.',
    objective: 'Menyusup cepat di atap dan curi surat sandi.',
    kind: 'stealth',
    x: 356,
    y: 162,
    requires: ['bayang-1'],
    rewardLabel: 'Surat Sandi · +460 Skor',
    difficulty: 'Menengah',
    bonusScore: 460,
    variantIndex: 1,
    optional: true,
  },
  {
    id: 'bayang-2b',
    pathId: 'bayangan',
    title: 'Lorong Gelap',
    subtitle: 'Jalur Tengah Paralel',
    description: 'Gang sempit penuh bayangan di antara tembok gudang logistik.',
    objective: 'Bersembunyi di balik bayangan dan ambil dokumen rahasia.',
    kind: 'stealth',
    x: 290,
    y: 224,
    requires: ['bayang-1'],
    rewardLabel: 'Dokumen Rahasia · +460 Skor',
    difficulty: 'Menengah',
    bonusScore: 460,
    variantIndex: 2,
  },
  {
    id: 'bayang-3',
    pathId: 'bayangan',
    title: 'Benteng Sabotase',
    subtitle: 'Sudut Barat Laut',
    description: 'Menara logistik musuh yang dijaga patroli bergantian.',
    objective: 'Sabotase dua pusat lampu lalu keluar tanpa ketahuan.',
    kind: 'stealth',
    x: 152,
    y: 118,
    requires: ['bayang-2b'],
    rewardLabel: 'Lencana Bayangan · +880 Skor',
    difficulty: 'Tinggi',
    bonusScore: 880,
    variantIndex: 3,
  },

  // =========================================================================
  // 5. JALUR DIPLOMASI & ALIANSI (Atas — Lingkaran Hub-and-Spoke)
  // =========================================================================
  {
    id: 'diplo-1',
    pathId: 'diplomasi',
    title: 'Gerbang Aliansi',
    subtitle: 'Balai Utara',
    description: 'Pintu masuk lingkaran perundingan yang menghubungkan semua faksi besar.',
    objective: 'Pilih sikap pembuka untuk memperoleh mandat negosiasi.',
    kind: 'diplomacy',
    x: 656,
    y: 274,
    requires: [],
    rewardLabel: 'Mandat Damai · +280 Skor',
    difficulty: 'Santai',
    bonusScore: 280,
    variantIndex: 0,
    extraLinks: ['diplo-2', 'diplo-3', 'diplo-4'],
  },
  {
    id: 'diplo-2',
    pathId: 'diplomasi',
    title: 'Perkemahan Barat',
    subtitle: 'Faksi Rakyat',
    description: 'Tenda para sesepuh desa yang menuntut jaminan keamanan panen.',
    objective: 'Rundingkan dukungan rakyat dengan keputusan adil.',
    kind: 'diplomacy',
    x: 562,
    y: 186,
    requires: ['diplo-1'],
    rewardLabel: 'Dukungan Rakyat · +420 Skor',
    difficulty: 'Santai',
    bonusScore: 420,
    variantIndex: 1,
    extraLinks: ['diplo-3', 'diplo-5'],
  },
  {
    id: 'diplo-3',
    pathId: 'diplomasi',
    title: 'Dewan Faksi',
    subtitle: 'Pusat Jaring Utara',
    description: 'Meja bundar para panglima yang terbelah antara perang dan perdamaian.',
    objective: 'Seimbangkan suara faksi dalam dua keputusan moral.',
    kind: 'diplomacy',
    x: 676,
    y: 174,
    requires: ['diplo-1'],
    rewardLabel: 'Stempel Dewan · +480 Skor',
    difficulty: 'Menengah',
    bonusScore: 480,
    variantIndex: 2,
    extraLinks: ['diplo-4', 'diplo-5'],
  },
  {
    id: 'diplo-4',
    pathId: 'diplomasi',
    title: 'Balai Saudagar',
    subtitle: 'Faksi Timur Utara',
    description: 'Gedung pertemuan niaga yang memegang jalur pasokan pangan dan senjata.',
    objective: 'Tentukan perjanjian pasokan tanpa mengorbankan rakyat.',
    kind: 'diplomacy',
    x: 790,
    y: 186,
    requires: ['diplo-1'],
    rewardLabel: 'Piagam Niaga · +420 Skor',
    difficulty: 'Santai',
    bonusScore: 420,
    variantIndex: 3,
    extraLinks: ['diplo-5'],
  },
  {
    id: 'diplo-5',
    pathId: 'diplomasi',
    title: 'Istana Keraton',
    subtitle: 'Sidang Agung',
    description: 'Titik tertinggi jaringan diplomasi untuk mengesahkan akhir cerita aliansi.',
    objective: 'Sampaikan keputusan akhir berdasarkan dukungan faksi.',
    kind: 'palace',
    x: 676,
    y: 84,
    requires: ['diplo-1'],
    rewardLabel: 'Akhir Aliansi · +900 Skor',
    difficulty: 'Menengah',
    bonusScore: 900,
    variantIndex: 4,
  },
];

export const BRANCH_PATH_BY_ID: Record<BranchPathId, BranchPathMeta> = BRANCH_PATHS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<BranchPathId, BranchPathMeta>,
);

export const BRANCH_NODE_BY_ID: Record<string, BranchNodeDef> = BRANCH_NODES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<string, BranchNodeDef>,
);

export function getNodesForPath(pathId: BranchPathId): BranchNodeDef[] {
  return BRANCH_NODES.filter((n) => n.pathId === pathId);
}
