import type { MissionPathId } from '../types/game';

/**
 * Kunci aset model 3D eksternal (.GLB dari Tripo3D / Blender)
 * Semua file ditempatkan di folder `public/models/` sehingga dapat diakses
 * melalui URL `/models/<nama_file>.glb`.
 */
export type ModelAssetKey =
  | 'pejuang'
  | 'pohon_hutan'
  | 'batu_alam'
  | 'monster_legenda'
  | 'candi_kuno'
  | 'prasasti'
  | 'prajurit_penjaga'
  | 'pendopo_aliansi'
  | 'tokoh_aliansi'
  | 'monumen_hub';

export interface AssetModelConfig {
  /** Kunci unik aset */
  key: ModelAssetKey;
  /** Path file .GLB relatif terhadap folder `public/` */
  url: string;
  /** Label deskriptif (Bahasa Indonesia) */
  label: string;
  /** Kelompok penggunaan */
  category: string;
  /** Skala seragam model hasil ekspor Tripo3D */
  scale: number;
  /** Offset tinggi vertikal (sumbu Y) agar model menapak tanah */
  positionY: number;
  /** Rotasi awal sumbu Y dalam radian (mis. Math.PI untuk membalik arah hadap) */
  rotationY: number;
  /** Nama animasi idle yang diprioritaskan (cocok sebagian / tidak peka huruf besar-kecil) */
  idleAnimation?: string;
  /** Nama animasi berjalan yang diprioritaskan */
  walkAnimation?: string;
  /** Animasi default jika model statis/prop memiliki klip bawaan */
  defaultAnimation?: string;
}

/**
 * ============================================================================
 * KONFIGURASI UTAMA MODEL 3D EKSTERNAL (TRIPO3D .GLB)
 * ============================================================================
 * Ubah nilai `url`, `scale`, `positionY`, atau `rotationY` di bawah ini
 * sesuai ukuran & orientasi hasil ekspor Tripo3D Anda.
 * Jika file .GLB belum tersedia di `public/models/`, gim otomatis menampilkan
 * objek geometris Three.js bawaan (fallback aman tanpa crash).
 */
export const MODEL_CONFIG: Record<ModelAssetKey, AssetModelConfig> = {
  // Karakter Utama
  pejuang: {
    key: 'pejuang',
    url: '/models/pejuang.glb',
    label: 'Karakter Utama (Pejuang)',
    category: 'Karakter Utama',
    scale: 1.0,
    positionY: 0,
    rotationY: 0,
    idleAnimation: 'idle',
    walkAnimation: 'walk',
    defaultAnimation: 'idle',
  },

  // Jalur Penjelajah Alam Liar
  pohon_hutan: {
    key: 'pohon_hutan',
    url: '/models/pohon_hutan.glb',
    label: 'Pohon Hutan',
    category: 'Jalur Penjelajah Alam Liar',
    scale: 1.4,
    positionY: 0,
    rotationY: 0,
  },
  batu_alam: {
    key: 'batu_alam',
    url: '/models/batu_alam.glb',
    label: 'Batu Alam',
    category: 'Jalur Penjelajah Alam Liar',
    scale: 1.1,
    positionY: 0,
    rotationY: 0,
  },

  // Jalur Pemburu Monster Legenda
  monster_legenda: {
    key: 'monster_legenda',
    url: '/models/monster_legenda.glb',
    label: 'Monster Legenda',
    category: 'Jalur Pemburu Monster Legenda',
    scale: 1.25,
    positionY: 0,
    rotationY: 0,
    idleAnimation: 'idle',
    walkAnimation: 'walk',
    defaultAnimation: 'idle',
  },

  // Jalur Pemecah Teka-Teki Kuno
  candi_kuno: {
    key: 'candi_kuno',
    url: '/models/candi_kuno.glb',
    label: 'Candi Kuno',
    category: 'Jalur Pemecah Teka-Teki Kuno',
    scale: 2.2,
    positionY: 0,
    rotationY: 0,
  },
  prasasti: {
    key: 'prasasti',
    url: '/models/prasasti.glb',
    label: 'Prasasti Kuno',
    category: 'Jalur Pemecah Teka-Teki Kuno',
    scale: 1.15,
    positionY: 0,
    rotationY: 0,
  },

  // Jalur Bayangan & Penyusupan
  prajurit_penjaga: {
    key: 'prajurit_penjaga',
    url: '/models/prajurit_penjaga.glb',
    label: 'Prajurit Penjaga',
    category: 'Jalur Bayangan & Penyusupan',
    scale: 1.0,
    positionY: 0,
    rotationY: 0,
    idleAnimation: 'idle',
    walkAnimation: 'walk',
    defaultAnimation: 'idle',
  },

  // Jalur Diplomasi & Aliansi
  pendopo_aliansi: {
    key: 'pendopo_aliansi',
    url: '/models/pendopo_aliansi.glb',
    label: 'Pendopo Aliansi',
    category: 'Jalur Diplomasi & Aliansi',
    scale: 2.0,
    positionY: 0,
    rotationY: 0,
  },
  tokoh_aliansi: {
    key: 'tokoh_aliansi',
    url: '/models/tokoh_aliansi.glb',
    label: 'Tokoh Aliansi',
    category: 'Jalur Diplomasi & Aliansi',
    scale: 1.0,
    positionY: 0,
    rotationY: 0,
    idleAnimation: 'idle',
    walkAnimation: 'walk',
    defaultAnimation: 'idle',
  },

  // Pusat Hub Misi
  monumen_hub: {
    key: 'monumen_hub',
    url: '/models/monumen_hub.glb',
    label: 'Monumen Hub Misi',
    category: 'Pusat Hub Misi',
    scale: 2.4,
    positionY: 0,
    rotationY: 0,
  },
};

/**
 * Pemetaan aset 3D eksternal berdasarkan jalur misi.
 */
export const MISSION_PATH_MODELS: Record<MissionPathId, ModelAssetKey[]> = {
  alam_liar: ['pohon_hutan', 'batu_alam'],
  pemburu: ['monster_legenda'],
  teka_teki: ['candi_kuno', 'prasasti'],
  bayangan: ['prajurit_penjaga'],
  diplomasi: ['pendopo_aliansi', 'tokoh_aliansi'],
};

const MODEL_BY_URL = new Map<string, AssetModelConfig>();
for (const entry of Object.values(MODEL_CONFIG)) {
  MODEL_BY_URL.set(entry.url, entry);
}

export function getModelConfig(keyOrUrl: ModelAssetKey | string): AssetModelConfig | undefined {
  if (keyOrUrl in MODEL_CONFIG) {
    return MODEL_CONFIG[keyOrUrl as ModelAssetKey];
  }
  return MODEL_BY_URL.get(keyOrUrl);
}
