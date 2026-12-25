import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Crown, RotateCcw, Sparkles, X } from 'lucide-react';
import { CHARACTERS } from '../data/characters';
import { sfx } from '../lib/audio';
import { ElementCrest } from './Icons';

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

interface CoronationCeremonyProps {
  onClose: () => void;
}

const PHASES = [
  {
    eyebrow: 'Penghargaan Tertinggi Rakyat Nusantara',
    title: 'Terima Kasih, Penyelamat Tanah Java!',
    body: 'Terima kasih atas pengorbanan, keberanian, dan keteguhan hati yang telah menyelamatkan seluruh wilayah Tanah Java dari cengkeraman penjajah.',
  },
  {
    eyebrow: 'Kemenangan Paripurna · 10 Wilayah · 50 Misi Tuntas',
    title: 'Selamat Atas Kemenangan Agung!',
    body: 'Kesepuluh pendekar telah menaklukkan seluruh benteng, hewan buas pengawal, dan panglima lawan. Kedamaian dan kemerdekaan kini kembali bersinar.',
  },
  {
    eyebrow: 'Titah Keraton Agung Tanah Java',
    title: 'Penobatan Resmi Sebagai Raja',
    body: 'Dengan mahkota emas Nusantara ini, seluruh rakyat menobatkanmu sebagai Raja Agung Tanah Java — Pelindung Keadilan, Iman, dan Kedaulatan Negeri!',
  },
];

export function CoronationCeremony({ onClose }: CoronationCeremonyProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [replayNonce, setReplayNonce] = useState(0);

  useEffect(() => {
    setPhaseIdx(0);
    sfx.coronation();
    const t1 = window.setTimeout(() => setPhaseIdx(1), 2400);
    const t2 = window.setTimeout(() => {
      setPhaseIdx(2);
      sfx.victory();
    }, 5200);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [replayNonce]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const software = isSoftwareWebGL();
    const renderer = new THREE.WebGLRenderer({
      antialias: !software,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    renderer.setPixelRatio(software ? 1 : Math.min(window.devicePixelRatio || 1, 2));

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    renderer.setSize(w, h);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x110b09);
    scene.fog = new THREE.FogExp2(0x110b09, 0.045);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(42, w / Math.max(1, h), 0.1, 80);
    camera.position.set(0, 3.2, 8.8);
    camera.lookAt(0, 2.0, 0);

    const hemi = new THREE.HemisphereLight(0xffe7b8, 0x2a140d, 1.15);
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight(0xffcf70, 2.8);
    keyLight.position.set(4.5, 9, 6);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0xd9383a, 1.35);
    rimLight.position.set(-5, 5, -4);
    scene.add(rimLight);
    const crownSpot = new THREE.PointLight(0xffdf7a, 4.2, 16, 1.4);
    crownSpot.position.set(0, 4.8, 1.4);
    scene.add(crownSpot);

    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xf4c752,
      roughness: 0.22,
      metalness: 0.88,
      emissive: 0x3b2404,
      emissiveIntensity: 0.35,
    });
    const darkGoldMat = new THREE.MeshStandardMaterial({
      color: 0xb68124,
      roughness: 0.32,
      metalness: 0.78,
    });
    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0x241a16,
      roughness: 0.78,
      metalness: 0.15,
    });
    const velvetMat = new THREE.MeshStandardMaterial({
      color: 0x8f1924,
      roughness: 0.68,
      metalness: 0.08,
    });
    const rubyMat = new THREE.MeshStandardMaterial({
      color: 0xff2f4a,
      emissive: 0xb81028,
      emissiveIntensity: 0.75,
      roughness: 0.15,
      metalness: 0.4,
    });
    const emeraldMat = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x059669,
      emissiveIntensity: 0.65,
      roughness: 0.18,
      metalness: 0.35,
    });

    const stageRoot = new THREE.Group();
    scene.add(stageRoot);

    // 3 stepped Keraton royal dais tiers
    const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.7, 0.32, 32), stoneMat);
    tier1.position.y = 0.16;
    stageRoot.add(tier1);
    const tier1Trim = new THREE.Mesh(new THREE.TorusGeometry(4.42, 0.045, 8, 48), darkGoldMat);
    tier1Trim.rotation.x = Math.PI / 2;
    tier1Trim.position.y = 0.32;
    stageRoot.add(tier1Trim);

    const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.5, 0.32, 32), stoneMat);
    tier2.position.y = 0.48;
    stageRoot.add(tier2);
    const carpet = new THREE.Mesh(new THREE.CylinderGeometry(2.95, 2.95, 0.06, 32), velvetMat);
    carpet.position.y = 0.66;
    stageRoot.add(carpet);

    // Royal Throne behind pedestal
    const throne = new THREE.Group();
    throne.position.set(0, 0.68, -1.35);
    stageRoot.add(throne);

    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.35, 1.3), velvetMat);
    seat.position.y = 0.48;
    throne.add(seat);
    const seatBase = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.42, 1.42), darkGoldMat);
    seatBase.position.y = 0.21;
    throne.add(seatBase);

    const backPlate = new THREE.Mesh(new THREE.BoxGeometry(1.75, 2.45, 0.24), velvetMat);
    backPlate.position.set(0, 1.72, -0.56);
    throne.add(backPlate);
    const backFrame = new THREE.Mesh(new THREE.BoxGeometry(1.98, 2.6, 0.18), goldMat);
    backFrame.position.set(0, 1.72, -0.64);
    throne.add(backFrame);

    // Gunungan Keraton crest above throne
    const gunungan = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.35, 4), goldMat);
    gunungan.rotation.y = Math.PI / 4;
    gunungan.position.set(0, 3.45, -0.6);
    throne.add(gunungan);
    const crestGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), rubyMat);
    crestGem.position.set(0, 3.18, -0.35);
    throne.add(crestGem);

    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.52, 1.25), goldMat);
      arm.position.set(side * 0.96, 0.85, -0.02);
      throne.add(arm);
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 3.2, 8), darkGoldMat);
      pillar.position.set(side * 2.35, 1.6, -1.65);
      throne.add(pillar);
      const flameTop = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), goldMat);
      flameTop.position.set(side * 2.35, 3.42, -1.65);
      throne.add(flameTop);
    }

    // Cushion Pedestal in front of throne holding the Royal Crown
    const cushionPed = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.82, 0.95, 16), darkGoldMat);
    cushionPed.position.set(0, 1.15, 0.85);
    stageRoot.add(cushionPed);
    const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.66, 0.18, 24), velvetMat);
    cushion.position.set(0, 1.68, 0.85);
    stageRoot.add(cushion);

    // Royal Nusantara Golden Crown (Mahkota Raja)
    const crown = new THREE.Group();
    crown.position.set(0, 4.1, 0.85);
    stageRoot.add(crown);

    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.58, 0.34, 24, 1, true), goldMat);
    band.material.side = THREE.DoubleSide;
    crown.add(band);
    const rimTop = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.055, 8, 28), goldMat);
    rimTop.rotation.x = Math.PI / 2;
    rimTop.position.y = 0.16;
    crown.add(rimTop);
    const rimBot = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.055, 8, 28), darkGoldMat);
    rimBot.rotation.x = Math.PI / 2;
    rimBot.position.y = -0.16;
    crown.add(rimBot);
    const velvetCap = new THREE.Mesh(new THREE.SphereGeometry(0.56, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), velvetMat);
    velvetCap.position.y = 0.04;
    crown.add(velvetCap);

    // 8 ornate golden crown spires + alternating jewels
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const isCardinal = i % 2 === 0;
      const spireH = isCardinal ? 0.62 : 0.42;
      const spire = new THREE.Mesh(new THREE.ConeGeometry(isCardinal ? 0.14 : 0.1, spireH, 4), goldMat);
      spire.position.set(Math.sin(a) * 0.62, 0.16 + spireH * 0.45, Math.cos(a) * 0.62);
      spire.rotation.y = a;
      crown.add(spire);

      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(isCardinal ? 0.095 : 0.07, 0),
        isCardinal ? rubyMat : emeraldMat,
      );
      gem.position.set(Math.sin(a) * 0.65, 0.0, Math.cos(a) * 0.65);
      crown.add(gem);
    }
    const apexOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), rubyMat);
    apexOrb.position.y = 0.72;
    crown.add(apexOrb);

    // Glowing light beam & orbiting royal halo around crown
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xf7d06b,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const lightBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.85, 6.4, 24, 1, true), beamMat);
    lightBeam.position.set(0, 3.6, 0.85);
    stageRoot.add(lightBeam);

    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xffe484,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
    });
    const haloRing = new THREE.Mesh(new THREE.RingGeometry(0.98, 1.09, 40), haloMat);
    haloRing.rotation.x = Math.PI / 2;
    haloRing.position.set(0, 2.35, 0.85);
    stageRoot.add(haloRing);

    // Rising celebratory gold & emerald sparkles
    const sparkles: { mesh: THREE.Mesh; speed: number; radius: number; angle: number; baseY: number }[] = [];
    const sparkGeo = new THREE.OctahedronGeometry(0.065, 0);
    const sparkPalette = [0xf6d365, 0xffe599, 0x7dd196, 0xff6b6b];
    const sparkCount = software ? 42 : 84;
    for (let i = 0; i < sparkCount; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: sparkPalette[i % sparkPalette.length],
        transparent: true,
        opacity: 0.85,
      });
      const mesh = new THREE.Mesh(sparkGeo, mat);
      const radius = 1.1 + Math.random() * 4.2;
      const angle = Math.random() * Math.PI * 2;
      const baseY = Math.random() * 6.0;
      mesh.position.set(Math.cos(angle) * radius, baseY, Math.sin(angle) * radius);
      scene.add(mesh);
      sparkles.push({ mesh, speed: 0.6 + Math.random() * 1.15, radius, angle, baseY });
    }

    let frameId = 0;
    let disposed = false;
    let elapsed = 0;
    let last = performance.now();

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 85);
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
          frameId = window.setTimeout(cb, 85);
        }
      };
      frameId = window.setTimeout(poll, 8);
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
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      elapsed += dt;

      if (!contextLost) {
        // Majestic crown descent from 4.35 -> 2.15 over the first 3.8s, then hover
        const descendT = Math.min(1, elapsed / 3.8);
        const eased = 1 - Math.pow(1 - descendT, 3);
        crown.position.y = 4.35 - eased * 2.1 + Math.sin(elapsed * 2.2) * 0.08;
        crown.rotation.y += dt * 0.95;

        haloRing.position.y = crown.position.y - 0.12;
        haloRing.rotation.z += dt * 1.4;
        haloMat.opacity = 0.48 + Math.sin(elapsed * 3.5) * 0.22;
        beamMat.opacity = 0.11 + Math.sin(elapsed * 2.6) * 0.04;

        // Gentle orbital camera glide
        camera.position.x = Math.sin(elapsed * 0.35) * 1.15;
        camera.position.y = 3.1 + Math.sin(elapsed * 0.5) * 0.22;
        camera.lookAt(0, 2.05, -0.1);

        for (const s of sparkles) {
          s.baseY += s.speed * dt;
          if (s.baseY > 6.4) s.baseY = 0.15;
          s.angle += dt * 0.35;
          s.mesh.position.set(Math.cos(s.angle) * s.radius, s.baseY, Math.sin(s.angle) * s.radius);
          s.mesh.rotation.y += dt * 2.4;
          s.mesh.rotation.x += dt * 1.6;
        }

        renderer.render(scene, camera);
      }

      if (software) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };
    tick();

    const updateSize = () => {
      const nw = Math.max(1, container.clientWidth || window.innerWidth);
      const nh = Math.max(1, container.clientHeight || window.innerHeight);
      camera.aspect = nw / nh;
      camera.position.z = nw / nh < 0.85 ? 10.6 : 8.4;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    updateSize();

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateSize) : null;
    ro?.observe(container);
    window.addEventListener('resize', updateSize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro?.disconnect();
      window.removeEventListener('resize', updateSize);
      renderer.domElement.removeEventListener('webglcontextlost', onLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onRestored);
      stageRoot.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      sparkGeo.dispose();
      for (const s of sparkles) {
        (s.mesh.material as THREE.Material).dispose();
      }
      scene.environment?.dispose();
      renderer.dispose();
      container.innerHTML = '';
    };
  }, [replayNonce]);

  const currentPhase = PHASES[phaseIdx];

  return (
    <div className="fixed inset-0 z-[110] w-full h-full max-h-[100dvh] bg-[#110B09] overflow-hidden flex flex-col justify-between select-none">
      {/* 3D Keraton Coronation Canvas */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full pointer-events-none" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0F0A08]/70 via-transparent to-[#0F0A08]/95" />

      {/* Top Royal Header */}
      <header className="relative z-10 flex items-center justify-between gap-2 px-4 sm:px-6 py-3 safe-pad-top safe-pad-x">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#1D1410]/90 border border-[#F0C96F]/60">
          <Crown className="w-4 h-4 text-[#F0C96F]" />
          <span className="text-[11px] sm:text-xs font-bold tracking-wide text-[#F0C96F]">
            Penobatan Agung Raja Tanah Java
          </span>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1A1310]/90 hover:bg-[#2A1F1A] border border-white/20 text-xs text-[#F5EFE2]"
          aria-label="Tutup"
        >
          <X className="w-4 h-4" />
          <span className="hidden sm:inline">Tutup</span>
        </button>
      </header>

      {/* Bottom Proclamation & Hero Seal Card */}
      <main className="relative z-10 mt-auto px-3 sm:px-6 pb-4 sm:pb-6 safe-pad-x safe-pad-bottom flex justify-center">
        <div className="w-full max-w-2xl rounded-2xl bg-[#16100D]/92 border-2 border-[#F0C96F]/75 shadow-[0_0_55px_rgba(240,201,111,0.28)] overflow-hidden">
          <div className="batik-band px-4 sm:px-6 py-3.5 sm:py-4 text-center border-b border-[#D4A243]/30">
            <div className="inline-flex items-center gap-1.5 text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-[#F0C96F] mb-1">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{currentPhase.eyebrow}</span>
              <Sparkles className="w-3.5 h-3.5" />
            </div>
            <h1 className="font-display text-lg sm:text-2xl lg:text-3xl font-bold text-[#FFF4D6] leading-tight">
              {currentPhase.title}
            </h1>
            <p className="text-xs sm:text-sm text-[#E5D7BC] leading-relaxed mt-1.5 max-w-xl mx-auto">
              {currentPhase.body}
            </p>
          </div>

          <div className="px-4 sm:px-6 py-3 space-y-3">
            {/* Phase selector pills */}
            <div className="flex items-center justify-center gap-2">
              {['Terima Kasih', 'Selamat Menang', 'Nobatkan Raja'].map((label, idx) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => {
                    sfx.click();
                    setPhaseIdx(idx);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[10px] sm:text-xs font-semibold border transition-colors ${
                    phaseIdx === idx
                      ? 'bg-[#8F1D26] text-[#FFF4D6] border-[#F0C96F]'
                      : 'bg-[#221915] text-[#C9BFA9] border-white/10 hover:text-[#F5EFE2]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* 10 Liberated Heroes Seal Strip */}
            <div className="flex flex-wrap items-center justify-center gap-1.5 py-1">
              {CHARACTERS.map((ch) => (
                <div
                  key={ch.id}
                  title={`${ch.name} · ${ch.region}`}
                  className="w-6 h-6 sm:w-7 sm:h-7 rounded-md flex items-center justify-center border border-[#F0C96F]/55"
                  style={{ backgroundColor: ch.colorHex }}
                >
                  <ElementCrest element={ch.element} color={ch.accentHex} size={14} />
                </div>
              ))}
            </div>

            {/* Actions */}
            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={() => {
                  sfx.click();
                  setReplayNonce((n) => n + 1);
                }}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#231A15] hover:bg-[#32251E] text-[#F0C96F] text-xs sm:text-sm font-semibold border border-[#D4A243]/55"
              >
                <RotateCcw className="w-4 h-4 shrink-0" />
                <span>Putar Ulang Penobatan</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  sfx.click();
                  onClose();
                }}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-lg bg-gradient-to-b from-[#D4A243] to-[#A6781E] hover:from-[#F0C96F] hover:to-[#BA8826] text-[#1A120B] text-xs sm:text-sm font-bold shadow-lg"
              >
                <Crown className="w-4 h-4 shrink-0" />
                <span>Kembali ke Daftar Pejuang</span>
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
