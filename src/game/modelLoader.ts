import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { getModelConfig, type AssetModelConfig, type ModelAssetKey } from './modelConfig';

THREE.Cache.enabled = true;

// Decoder Draco ringan via CDN resmi Google (digunakan otomatis bila .GLB dikompresi Draco)
const DRACO_DECODER_PATH = 'https://www.gstatic.com/draco/versioned/decoders/1.5.6/';

let sharedDracoLoader: DRACOLoader | null = null;
let sharedGltfLoader: GLTFLoader | null = null;

function getGltfLoader(): GLTFLoader {
  if (!sharedGltfLoader) {
    sharedGltfLoader = new GLTFLoader();
    try {
      sharedDracoLoader = new DRACOLoader();
      sharedDracoLoader.setDecoderPath(DRACO_DECODER_PATH);
      sharedDracoLoader.setDecoderConfig({ type: 'js' });
      sharedGltfLoader.setDRACOLoader(sharedDracoLoader);
    } catch {
      // Tetap lanjutkan dengan GLTFLoader standar jika inisialisasi Draco gagal
    }
  }
  return sharedGltfLoader;
}

interface CachedGltfEntry {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
  hasSkinnedMesh: boolean;
  refCount: number;
}

const loadedCache = new Map<string, CachedGltfEntry>();
const missingUrls = new Set<string>();
const inFlightLoads = new Map<string, Promise<CachedGltfEntry | null>>();

const TEXTURE_MATERIAL_KEYS = [
  'map',
  'alphaMap',
  'aoMap',
  'bumpMap',
  'displacementMap',
  'emissiveMap',
  'envMap',
  'lightMap',
  'metalnessMap',
  'normalMap',
  'roughnessMap',
  'specularMap',
] as const;

export interface LoadedModelHandle {
  group: THREE.Group;
  mixer: THREE.AnimationMixer | null;
  actions: Map<string, THREE.AnimationAction>;
  activeAction: THREE.AnimationAction | null;
  isExternal: boolean;
  url: string;
  setAnimationState: (state: 'idle' | 'walk' | string) => void;
  update: (dt: number) => void;
  dispose: () => void;
}

export interface LoadModelOptions {
  /** Override skala dari modelConfig */
  scale?: number;
  /** Override offset Y dari modelConfig */
  positionY?: number;
  /** Override rotasi Y (radian) dari modelConfig */
  rotationY?: number;
  /** Matikan shadow pada mesh .GLB secara default (true) */
  disableShadows?: boolean;
  /** Nama klip animasi awal yang diprioritaskan */
  initialAnimation?: string;
}

/**
 * Menonaktifkan castShadow & receiveShadow pada seluruh mesh dalam objek.
 */
export function disableShadowsOnObject(root: THREE.Object3D): void {
  root.traverse((obj) => {
    obj.castShadow = false;
    obj.receiveShadow = false;
  });
}

function disposeMaterialAndTextures(
  mat: THREE.Material,
  skipSharedTextures: boolean,
  disposedTextures: Set<THREE.Texture>,
): void {
  const rec = mat as unknown as Record<string, unknown>;
  for (const key of TEXTURE_MATERIAL_KEYS) {
    const val = rec[key];
    if (val instanceof THREE.Texture && !disposedTextures.has(val)) {
      if (skipSharedTextures && val.userData?.sharedCache === true) continue;
      disposedTextures.add(val);
      val.dispose();
    }
  }
  mat.dispose();
}

/**
 * Membersihkan geometry, material, dan texture dari hierarki Object3D
 * agar penggunaan memori RAM & GPU tetap rendah (terutama di HP & laptop 6 GB RAM).
 */
export function disposeObject3D(
  root: THREE.Object3D,
  options?: { skipSharedTextures?: boolean },
): void {
  const skipSharedTextures = options?.skipSharedTextures ?? true;
  const disposedGeometries = new Set<THREE.BufferGeometry>();
  const disposedMaterials = new Set<THREE.Material>();
  const disposedTextures = new Set<THREE.Texture>();

  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
      if (obj.geometry && !disposedGeometries.has(obj.geometry)) {
        if (!(skipSharedTextures && obj.geometry.userData?.sharedCache === true)) {
          disposedGeometries.add(obj.geometry);
          obj.geometry.dispose();
        }
      }
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m && !disposedMaterials.has(m)) {
          if (skipSharedTextures && m.userData?.sharedCache === true) continue;
          disposedMaterials.add(m);
          disposeMaterialAndTextures(m, skipSharedTextures, disposedTextures);
        }
      }
    } else if (obj instanceof THREE.Points) {
      if (obj.geometry && !disposedGeometries.has(obj.geometry)) {
        if (!(skipSharedTextures && obj.geometry.userData?.sharedCache === true)) {
          disposedGeometries.add(obj.geometry);
          obj.geometry.dispose();
        }
      }
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m && !disposedMaterials.has(m)) {
          if (skipSharedTextures && m.userData?.sharedCache === true) continue;
          disposedMaterials.add(m);
          disposeMaterialAndTextures(m, skipSharedTextures, disposedTextures);
        }
      }
    } else if (obj instanceof THREE.Sprite) {
      const m = obj.material;
      if (m && !disposedMaterials.has(m)) {
        if (!(skipSharedTextures && m.userData?.sharedCache === true)) {
          disposedMaterials.add(m);
          disposeMaterialAndTextures(m, skipSharedTextures, disposedTextures);
        }
      }
    }
  });
}

/**
 * Mengecek apakah ArrayBuffer adalah file GLB biner valid (`glTF` magic 0x46546C67)
 * atau JSON glTF valid, supaya respons HTML SPA fallback (200 OK index.html)
 * dari server dev/preview tidak menimbulkan error parsing atau crash.
 */
function isValidGltfBuffer(buffer: ArrayBuffer, url: string): boolean {
  if (buffer.byteLength < 12) return false;
  const view = new DataView(buffer);
  const magic = view.getUint32(0, true);
  if (magic === 0x46546c67) {
    // Magic header "glTF" biner (.glb)
    return true;
  }
  if (url.toLowerCase().endsWith('.gltf')) {
    const firstByte = new Uint8Array(buffer, 0, 1)[0];
    return firstByte === 0x7b /* '{' */;
  }
  return false;
}

async function fetchAndParseGltf(url: string): Promise<CachedGltfEntry | null> {
  if (missingUrls.has(url)) return null;
  const cached = loadedCache.get(url);
  if (cached) return cached;

  const existing = inFlightLoads.get(url);
  if (existing) return existing;

  const promise = (async (): Promise<CachedGltfEntry | null> => {
    try {
      const res = await fetch(url, { method: 'GET' });
      if (!res.ok) {
        missingUrls.add(url);
        return null;
      }
      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      if (contentType.includes('text/html')) {
        // Server preview/SPA mengembalikan index.html untuk file .glb yang belum ada
        missingUrls.add(url);
        return null;
      }
      const buffer = await res.arrayBuffer();
      if (!isValidGltfBuffer(buffer, url)) {
        missingUrls.add(url);
        return null;
      }

      const loader = getGltfLoader();
      const gltf = await new Promise<GLTF>((resolve, reject) => {
        loader.parse(buffer, '', resolve, reject);
      });

      const rootScene = gltf.scene;
      disableShadowsOnObject(rootScene);

      let hasSkinnedMesh = false;
      rootScene.traverse((obj) => {
        if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
          hasSkinnedMesh = true;
        }
        // Optimasi ringan: nonaktifkan anisotropy berlebihan pada tekstur eksternal
        if (obj instanceof THREE.Mesh) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const mat of mats) {
            if (!mat) continue;
            const rec = mat as unknown as Record<string, unknown>;
            if (rec.map instanceof THREE.Texture) {
              rec.map.colorSpace = THREE.SRGBColorSpace;
              rec.map.anisotropy = Math.min(rec.map.anisotropy || 1, 4);
            }
          }
        }
      });

      const entry: CachedGltfEntry = {
        scene: rootScene,
        animations: gltf.animations || [],
        hasSkinnedMesh,
        refCount: 0,
      };
      loadedCache.set(url, entry);
      return entry;
    } catch {
      missingUrls.add(url);
      return null;
    } finally {
      inFlightLoads.delete(url);
    }
  })();

  inFlightLoads.set(url, promise);
  return promise;
}

function findMatchingClip(
  clips: THREE.AnimationClip[],
  preferredName?: string,
): THREE.AnimationClip | undefined {
  if (clips.length === 0) return undefined;
  if (preferredName) {
    const q = preferredName.toLowerCase();
    const exact = clips.find((c) => c.name.toLowerCase() === q);
    if (exact) return exact;
    const partial = clips.find((c) => c.name.toLowerCase().includes(q));
    if (partial) return partial;
  }
  return undefined;
}

function cloneMaterialDeep(mat: THREE.Material): THREE.Material {
  // Clone material per instance agar efek flash/opacity per entitas tidak memengaruhi entitas lain,
  // namun tetap berbagi buffer tekstur dari cache selama instance hidup.
  return mat.clone();
}

function createInstanceFromEntry(
  entry: CachedGltfEntry,
  config: AssetModelConfig | undefined,
  options: LoadModelOptions | undefined,
  url: string,
): LoadedModelHandle {
  entry.refCount += 1;
  const rawClone = (
    entry.hasSkinnedMesh || entry.animations.length > 0
      ? SkeletonUtils.clone(entry.scene)
      : entry.scene.clone(true)
  ) as THREE.Group;

  // Pastikan setiap mesh instance tidak mengaktifkan shadow map berat & memakai material aman
  rawClone.traverse((obj) => {
    if (options?.disableShadows !== false) {
      obj.castShadow = false;
      obj.receiveShadow = false;
    }
    if (obj instanceof THREE.Mesh) {
      if (Array.isArray(obj.material)) {
        obj.material = obj.material.map((m) => cloneMaterialDeep(m));
      } else if (obj.material) {
        obj.material = cloneMaterialDeep(obj.material);
      }
    }
  });

  const wrapper = new THREE.Group();
  wrapper.name = `glb_${config?.key ?? 'custom'}`;
  wrapper.userData.isExternalGlb = true;
  wrapper.userData.glbUrl = url;

  const scale = options?.scale ?? config?.scale ?? 1;
  const posY = options?.positionY ?? config?.positionY ?? 0;
  const rotY = options?.rotationY ?? config?.rotationY ?? 0;

  rawClone.scale.setScalar(scale);
  rawClone.position.y = posY;
  rawClone.rotation.y = rotY;
  wrapper.add(rawClone);

  // Setup AnimationMixer otomatis jika file .GLB memiliki animasi bawaan
  let mixer: THREE.AnimationMixer | null = null;
  const actions = new Map<string, THREE.AnimationAction>();
  let activeAction: THREE.AnimationAction | null = null;
  let currentState = '';

  if (entry.animations.length > 0) {
    mixer = new THREE.AnimationMixer(rawClone);
    for (const clip of entry.animations) {
      const action = mixer.clipAction(clip);
      actions.set(clip.name.toLowerCase(), action);
    }

    const idleClip = findMatchingClip(entry.animations, config?.idleAnimation ?? 'idle');
    const walkClip = findMatchingClip(entry.animations, config?.walkAnimation ?? 'walk');
    if (idleClip) actions.set('__idle__', mixer.clipAction(idleClip));
    if (walkClip) actions.set('__walk__', mixer.clipAction(walkClip));

    const initialName = options?.initialAnimation ?? config?.defaultAnimation ?? config?.idleAnimation;
    const initialClip =
      findMatchingClip(entry.animations, initialName) ??
      idleClip ??
      walkClip ??
      entry.animations[0];

    if (initialClip) {
      const initAct = mixer.clipAction(initialClip);
      initAct.reset().play();
      activeAction = initAct;
      currentState = initialName?.toLowerCase() ?? initialClip.name.toLowerCase();
    }
  }

  const setAnimationState = (state: 'idle' | 'walk' | string): void => {
    if (!mixer || actions.size === 0) return;
    const key = state.toLowerCase();
    if (key === currentState) return;

    let next: THREE.AnimationAction | undefined;
    if (key === 'idle') {
      next = actions.get('__idle__') ?? Array.from(actions.values())[0];
    } else if (key === 'walk') {
      next = actions.get('__walk__') ?? actions.get('__idle__');
    } else {
      next = actions.get(key);
      if (!next) {
        for (const [k, act] of actions.entries()) {
          if (k.includes(key)) {
            next = act;
            break;
          }
        }
      }
    }

    if (!next || next === activeAction) return;
    next.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).play();
    if (activeAction) {
      activeAction.crossFadeTo(next, 0.22, false);
    }
    activeAction = next;
    currentState = key;
  };

  let handleDisposed = false;
  return {
    group: wrapper,
    mixer,
    actions,
    activeAction,
    isExternal: true,
    url,
    setAnimationState,
    update: (dt: number) => {
      if (mixer && !handleDisposed) {
        mixer.update(dt);
      }
    },
    dispose: () => {
      if (handleDisposed) return;
      handleDisposed = true;
      entry.refCount = Math.max(0, entry.refCount - 1);
      if (mixer) {
        mixer.stopAllAction();
        mixer.uncacheRoot(rawClone);
        mixer = null;
      }
      actions.clear();
      activeAction = null;
      // Bebaskan material clone instance (geometri & tekstur prototype dibebaskan saat cache dibersihkan)
      wrapper.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if (m) m.dispose();
          }
        }
      });
    },
  };
}

function createFallbackHandle(
  fallbackMeshFn: () => THREE.Object3D,
  url: string,
): LoadedModelHandle {
  const obj = fallbackMeshFn();
  const group = obj instanceof THREE.Group ? obj : new THREE.Group().add(obj);
  disableShadowsOnObject(group);

  let handleDisposed = false;
  return {
    group,
    mixer: null,
    actions: new Map(),
    activeAction: null,
    isExternal: false,
    url,
    setAnimationState: () => {},
    update: () => {},
    dispose: () => {
      if (handleDisposed) return;
      handleDisposed = true;
      disposeObject3D(group, { skipSharedTextures: true });
    },
  };
}

/**
 * Helper async aman untuk memuat model 3D berformat .GLB (Tripo3D / Blender).
 * Jika file belum ada di `public/models/` atau gagal dimuat, otomatis memanggil
 * `fallbackMeshFn()` sehingga gim tetap berjalan lancar tanpa crash di preview.
 *
 * Contoh penggunaan:
 * ```ts
 * const model = await loadModel('/models/pejuang.glb', () => createHeroModel(char).root);
 * scene.add(model.group);
 * ```
 */
export async function loadModel(
  urlOrKey: ModelAssetKey | string,
  fallbackMeshFn: () => THREE.Object3D,
  options?: LoadModelOptions,
): Promise<LoadedModelHandle> {
  const config = getModelConfig(urlOrKey);
  const url = config ? config.url : urlOrKey;

  const entry = await fetchAndParseGltf(url);
  if (!entry) {
    return createFallbackHandle(fallbackMeshFn, url);
  }

  return createInstanceFromEntry(entry, config, options, url);
}

/**
 * Versi opsional yang hanya mengembalikan handle jika file .GLB berhasil dimuat.
 * Cocok dipakai untuk menggantikan visual prosedural yang sudah tampil secara instan
 * tanpa menimbulkan duplikasi pembuatan mesh fallback.
 */
export async function tryLoadExternalModel(
  urlOrKey: ModelAssetKey | string,
  options?: LoadModelOptions,
): Promise<LoadedModelHandle | null> {
  const config = getModelConfig(urlOrKey);
  const url = config ? config.url : urlOrKey;
  const entry = await fetchAndParseGltf(url);
  if (!entry) return null;
  return createInstanceFromEntry(entry, config, options, url);
}

/**
 * Mengecek apakah URL aset sudah terdeteksi ada di cache (pernah berhasil dimuat).
 */
export function hasCachedExternalModel(urlOrKey: ModelAssetKey | string): boolean {
  const config = getModelConfig(urlOrKey);
  const url = config ? config.url : urlOrKey;
  return loadedCache.has(url);
}

/**
 * Membersihkan seluruh cache prototype GLB, geometry, material, dan texture dari RAM/GPU.
 * Panggil saat keluar dari arena atau berpindah jalur misi bila ingin menghemat memori maksimal.
 */
export function clearLoadedModelCache(): void {
  for (const [url, entry] of loadedCache.entries()) {
    if (entry.refCount > 0) continue;
    disposeObject3D(entry.scene, { skipSharedTextures: false });
    loadedCache.delete(url);
  }
  if (loadedCache.size === 0) {
    THREE.Cache.clear();
  }
}

/**
 * Melepaskan status "missing" agar URL dapat dicek ulang (misal setelah user mengunggah .GLB baru).
 */
export function resetMissingModelCache(): void {
  missingUrls.clear();
}
