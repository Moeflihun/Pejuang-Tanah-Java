import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import type { CharacterDefinition, GraphicsQuality } from '../types/game';
import { createHeroModel, type ArticulatedFighter } from '../game/models';
import {
  disableShadowsOnObject,
  disposeObject3D,
  tryLoadExternalModel,
  type LoadedModelHandle,
} from '../game/modelLoader';

import {
  animateHeroPreview,
  createMartialState,
  getPreviewTurntableSpeed,
  type MartialState,
  type WeaponEmissiveEntry,
} from '../game/heroPreviewChoreography';
import {
  buildCharacterBackdrop,
  type CharacterBackdropHandle,
} from '../game/characterBackdrop';

function isSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function collectWeaponEmissiveMats(
  weaponPivot: THREE.Group,
  offhandWeaponPivot?: THREE.Group,
): WeaponEmissiveEntry[] {
  const seen = new Set<THREE.Material>();
  const entries: WeaponEmissiveEntry[] = [];
  const collectFrom = (pivot: THREE.Group) => {
    pivot.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (let i = 0; i < mats.length; i++) {
        const m = mats[i];
        if (
          m instanceof THREE.MeshStandardMaterial &&
          !seen.has(m) &&
          m.emissiveIntensity > 0.1
        ) {
          seen.add(m);
          entries.push({ mat: m, base: m.emissiveIntensity });
        }
      }
    });
  };
  collectFrom(weaponPivot);
  if (offhandWeaponPivot) collectFrom(offhandWeaponPivot);
  return entries;
}

function applyHeroPreviewShadows(fighter: ArticulatedFighter, enabled: boolean): void {
  disableShadowsOnObject(fighter.root);
  if (!enabled) return;
  fighter.root.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    if (mesh === fighter.shadowPlane || mesh === fighter.auraRing || mesh === fighter.shieldDome) {
      return;
    }
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  });
}

interface CharacterPreview3DProps {
  character: CharacterDefinition;
  weaponTier?: number;
  graphicsQuality?: GraphicsQuality;
  className?: string;
}

export function CharacterPreview3D({
  character,
  weaponTier = 0,
  graphicsQuality = 'hemat',
  className = '',
}: CharacterPreview3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const heroGroupRef = useRef<THREE.Group | null>(null);
  const heroModelRef = useRef<ArticulatedFighter | null>(null);
  const weaponGlowsRef = useRef<WeaponEmissiveEntry[]>([]);
  const externalHandleRef = useRef<LoadedModelHandle | null>(null);
  const ringMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const pedRef = useRef<THREE.Mesh | null>(null);
  const pedRingRef = useRef<THREE.Mesh | null>(null);
  const hemiRef = useRef<THREE.HemisphereLight | null>(null);
  const keyRef = useRef<THREE.DirectionalLight | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const composerRef = useRef<EffectComposer | null>(null);
  const bloomRef = useRef<UnrealBloomPass | null>(null);
  const softwareRef = useRef<boolean>(false);
  const backdropRef = useRef<CharacterBackdropHandle | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const charRef = useRef<CharacterDefinition>(character);
  const weaponTierRef = useRef<number>(weaponTier);
  const qualityRef = useRef<GraphicsQuality>(graphicsQuality);
  const martialStateRef = useRef<MartialState>(createMartialState());
  charRef.current = character;
  weaponTierRef.current = weaponTier;
  qualityRef.current = graphicsQuality;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const software = isSoftwareWebGL();
    softwareRef.current = software;
    const isHemat = qualityRef.current === 'hemat';
    const dprCap = isHemat ? 1.0 : qualityRef.current === 'seimbang' ? 1.25 : 1.5;
    const renderer = new THREE.WebGLRenderer({
      antialias: !software && !isHemat,
      alpha: true,
      powerPreference: 'high-performance',
    });
    rendererRef.current = renderer;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.86;
    renderer.setPixelRatio(software ? 1 : Math.min(window.devicePixelRatio || 1, dprCap));
    const initShadows = !software && !isHemat;
    renderer.shadowMap.enabled = initShadows;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    const w = container.clientWidth || 320;
    const h = container.clientHeight || 300;
    renderer.setSize(w, h);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.3;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(36, w / Math.max(1, h), 0.1, 80);
    camera.position.set(0, 1.85, 5.4);
    camera.lookAt(0, 1.12, 0);

    const hemi = new THREE.HemisphereLight(0xf3e8d2, 0x20242c, 0.62);
    hemiRef.current = hemi;
    scene.add(hemi);
    // Warm front-top key light with tight PCFShadowMap frustum
    const key = new THREE.DirectionalLight(0xffd9a0, 1.55);
    key.position.set(3.8, 5.8, 4.6);
    key.castShadow = initShadows;
    const sSize = qualityRef.current === 'hemat' ? 512 : 1024;
    key.shadow.mapSize.set(sSize, sSize);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 16;
    key.shadow.camera.left = -2.6;
    key.shadow.camera.right = 2.6;
    key.shadow.camera.top = 3.6;
    key.shadow.camera.bottom = -1.2;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.02;
    keyRef.current = key;
    scene.add(key);
    // Subtle cool-blue back rim light untuk menonjolkan siluet bahu emas, mahkota, & gada berduri
    const rim = new THREE.DirectionalLight(0x7cc4ff, 0.72);
    rim.position.set(-4.2, 3.6, -4.5);
    rim.castShadow = false;
    scene.add(rim);

    // Lazy EffectComposer + UnrealBloomPass ONLY on Tinggi GPU (zero post-processing cost on Hemat & Seimbang)
    const ensureComposer = (want: boolean, cw: number, ch: number, dpr: number) => {
      if (want && !software) {
        if (!composerRef.current) {
          const c = new EffectComposer(renderer);
          c.setPixelRatio(dpr);
          c.setSize(cw, ch);
          c.addPass(new RenderPass(scene, camera));
          const bp = new UnrealBloomPass(new THREE.Vector2(cw, ch), 0.16, 0.3, 1.2);
          c.addPass(bp);
          c.addPass(new OutputPass());
          composerRef.current = c;
          bloomRef.current = bp;
        } else {
          composerRef.current.setPixelRatio(dpr);
          composerRef.current.setSize(cw, ch);
          bloomRef.current?.resolution.set(cw, ch);
        }
      } else if (composerRef.current) {
        bloomRef.current?.dispose();
        composerRef.current.dispose();
        composerRef.current = null;
        bloomRef.current = null;
      }
    };
    (renderer as THREE.WebGLRenderer & { __ensurePreviewComposer?: typeof ensureComposer }).__ensurePreviewComposer =
      ensureComposer;
    ensureComposer(
      qualityRef.current === 'tinggi',
      w,
      h,
      software ? 1 : Math.min(window.devicePixelRatio || 1, dprCap),
    );

    // Ornate Nusantara pedestal
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(1.35, 1.55, 0.24, 24),
      new THREE.MeshStandardMaterial({ color: 0x221b18, roughness: 0.72, metalness: 0.25 }),
    );
    ped.position.y = -0.12;
    ped.receiveShadow = true;
    pedRef.current = ped;
    scene.add(ped);

    const ringMat = new THREE.MeshBasicMaterial({
      color: charRef.current.colorAccent,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
    });
    ringMatRef.current = ringMat;
    const pedRing = new THREE.Mesh(new THREE.RingGeometry(1.18, 1.32, 32), ringMat);
    pedRing.rotation.x = -Math.PI / 2;
    pedRing.position.y = 0.02;
    pedRingRef.current = pedRing;
    scene.add(pedRing);

    const initial = createHeroModel(charRef.current, weaponTierRef.current, qualityRef.current);
    applyHeroPreviewShadows(initial, initShadows);
    heroGroupRef.current = initial.root;
    heroModelRef.current = initial;
    weaponGlowsRef.current = collectWeaponEmissiveMats(
      initial.weaponPivot,
      initial.offhandWeaponPivot,
    );
    scene.add(initial.root);

    let frameId = 0;
    let disposed = false;
    let angle = 0.35;
    let elapsed = 0;
    const clock = new THREE.Clock();

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 90);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) frameId = window.setTimeout(poll, 8);
        else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 90);
        }
      };
      frameId = window.setTimeout(poll, 8);
    };

    const disposeGroup = (obj: THREE.Object3D) => {
      disposeObject3D(obj, { skipSharedTextures: true });
    };

    let contextLost = false;
    const onLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
    };
    const onRestored = () => {
      contextLost = false;
    };
    renderer.domElement.addEventListener('webglcontextlost', onLost);
    renderer.domElement.addEventListener('webglcontextrestored', onRestored);

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(0.05, clock.getDelta());
      if (!contextLost) {
        angle += dt * getPreviewTurntableSpeed(charRef.current);
        elapsed += dt;
        if (heroGroupRef.current) {
          heroGroupRef.current.rotation.y = angle;
        }
        if (externalHandleRef.current) {
          externalHandleRef.current.update(dt);
        }
        let energyBoost = 0;
        if (heroModelRef.current) {
          if (!externalHandleRef.current) {
            energyBoost = animateHeroPreview(
              heroModelRef.current,
              martialStateRef.current,
              charRef.current,
              weaponGlowsRef.current,
              elapsed,
              dt,
            );
          }
          heroModelRef.current.updateEffect?.(elapsed, dt, energyBoost);
          for (const child of heroModelRef.current.weaponPivot.children) {
            if (child.userData.weaponOrbit) {
              child.rotation.z += dt * (3.0 + energyBoost * 3.5);
            }
          }
          if (heroModelRef.current.offhandWeaponPivot) {
            for (const child of heroModelRef.current.offhandWeaponPivot.children) {
              if (child.userData.weaponOrbit) {
                child.rotation.z -= dt * (3.0 + energyBoost * 3.5);
              }
            }
          }
        }
        backdropRef.current?.update(elapsed, dt, energyBoost);
        if (!software && qualityRef.current === 'tinggi' && composerRef.current) {
          composerRef.current.render();
        } else {
          renderer.render(scene, camera);
        }
      }
      if (software) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };
    tick();

    const updateCameraSize = () => {
      const nw = Math.max(1, container.clientWidth || 320);
      const nh = Math.max(1, container.clientHeight || 300);
      const aspect = nw / nh;
      camera.aspect = aspect;
      const dist = aspect < 0.75 ? 6.9 : aspect < 0.95 ? 6.0 : aspect > 1.45 ? 5.1 : 5.4;
      camera.position.set(0, 1.72, dist);
      camera.lookAt(0, 1.05, 0);
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
      if (composerRef.current) {
        composerRef.current.setSize(nw, nh);
        bloomRef.current?.resolution.set(nw, nh);
      }
    };
    updateCameraSize();

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateCameraSize) : null;
    ro?.observe(container);
    window.addEventListener('resize', updateCameraSize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro?.disconnect();
      window.removeEventListener('resize', updateCameraSize);
      renderer.domElement.removeEventListener('webglcontextlost', onLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onRestored);
      externalHandleRef.current?.dispose();
      externalHandleRef.current = null;
      if (backdropRef.current) {
        scene.remove(backdropRef.current.group);
        backdropRef.current.dispose();
        backdropRef.current = null;
      }
      scene.fog = null;
      if (heroGroupRef.current) disposeGroup(heroGroupRef.current);
      disposeGroup(ped);
      disposeGroup(pedRing);
      bloomRef.current?.dispose();
      composerRef.current?.dispose();
      scene.environment?.dispose();
      renderer.dispose();
      rendererRef.current = null;
      composerRef.current = null;
      bloomRef.current = null;
      keyRef.current = null;
      container.innerHTML = '';
    };
  }, []);

  // React cleanly when user switches graphicsQuality between Hemat / Seimbang / Tinggi
  useEffect(() => {
    const renderer = rendererRef.current;
    const key = keyRef.current;
    const software = softwareRef.current;
    const isHemat = graphicsQuality === 'hemat';
    const shadowsEnabled = !software && !isHemat;
    const dprCap = isHemat ? 1.0 : graphicsQuality === 'seimbang' ? 1.25 : 1.5;
    const nextDpr = software ? 1 : Math.min(window.devicePixelRatio || 1, dprCap);
    if (renderer) {
      renderer.setPixelRatio(nextDpr);
      renderer.shadowMap.enabled = shadowsEnabled;
      const helper = (
        renderer as THREE.WebGLRenderer & {
          __ensurePreviewComposer?: (want: boolean, cw: number, ch: number, dpr: number) => void;
        }
      ).__ensurePreviewComposer;
      const c = mountRef.current;
      helper?.(
        graphicsQuality === 'tinggi',
        Math.max(1, c?.clientWidth || 320),
        Math.max(1, c?.clientHeight || 300),
        nextDpr,
      );
    }
    if (key) {
      key.castShadow = shadowsEnabled;
      const sz = isHemat ? 512 : 1024;
      if (key.shadow.mapSize.x !== sz) {
        key.shadow.mapSize.set(sz, sz);
        key.shadow.map?.dispose();
        key.shadow.map = null;
      }
    }
    if (heroModelRef.current) {
      applyHeroPreviewShadows(heroModelRef.current, shadowsEnabled);
    }
    backdropRef.current?.setQuality?.(graphicsQuality);
  }, [graphicsQuality]);

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    let cancelled = false;
    martialStateRef.current = createMartialState();
    const shadowsEnabled = !softwareRef.current && qualityRef.current !== 'hemat';

    if (externalHandleRef.current) {
      externalHandleRef.current.dispose();
      externalHandleRef.current = null;
    }
    if (heroGroupRef.current) {
      scene.remove(heroGroupRef.current);
      disposeObject3D(heroGroupRef.current, { skipSharedTextures: true });
    }
    const rebuilt = createHeroModel(character, weaponTier, qualityRef.current);
    applyHeroPreviewShadows(rebuilt, shadowsEnabled);
    heroGroupRef.current = rebuilt.root;
    heroModelRef.current = rebuilt;
    weaponGlowsRef.current = collectWeaponEmissiveMats(
      rebuilt.weaponPivot,
      rebuilt.offhandWeaponPivot,
    );
    scene.add(rebuilt.root);
    if (ringMatRef.current) {
      ringMatRef.current.color.setHex(character.colorAccent);
    }

    // Bangun diorama latar & pedestal 3D sesuai tema masing-masing karakter; dispose saat pindah hero
    if (backdropRef.current) {
      scene.remove(backdropRef.current.group);
      backdropRef.current.dispose();
      backdropRef.current = null;
    }
    const backdrop = buildCharacterBackdrop(character, qualityRef.current, softwareRef.current);
    backdropRef.current = backdrop;
    scene.add(backdrop.group);
    scene.fog = new THREE.FogExp2(backdrop.fogColor, backdrop.fogDensity);
    if (pedRef.current) pedRef.current.visible = false;
    if (pedRingRef.current) pedRingRef.current.visible = false;
    if (hemiRef.current) {
      hemiRef.current.color.setHex(backdrop.hemiSky);
      hemiRef.current.groundColor.setHex(backdrop.hemiGround);
    }

    // Jika /models/pejuang.glb tersedia, tampilkan model Tripo3D otomatis beserta animasinya
    void tryLoadExternalModel('pejuang').then((handle) => {
      if (!handle) return;
      if (cancelled || heroGroupRef.current !== rebuilt.root) {
        handle.dispose();
        return;
      }
      const keepVisible = new Set<THREE.Object3D>([
        rebuilt.auraRing,
        rebuilt.shieldDome,
        rebuilt.shadowPlane,
      ]);
      if (rebuilt.effectGroup) {
        keepVisible.add(rebuilt.effectGroup);
      }
      for (const child of rebuilt.root.children) {
        if (!keepVisible.has(child)) {
          child.visible = false;
        }
      }
      rebuilt.root.add(handle.group);
      externalHandleRef.current = handle;
    });

    return () => {
      cancelled = true;
    };
  }, [character, weaponTier]);

  return <div ref={mountRef} className={`w-full h-full ${className}`} />;
}
