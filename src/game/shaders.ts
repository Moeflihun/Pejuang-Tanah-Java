import * as THREE from 'three';
import type { GraphicsQuality } from '../types/game';

/**
 * Custom GLSL shader suite for "Pejuang Tanah Java":
 * - Atmospheric Scattering (Rayleigh + Mie) + Layered Volumetric fBM Clouds
 * - Displacement Water with impact ripples
 * - Animated noise-displaced Energy Shield Dome
 * - Foliage wind vertex sway injection
 * - Soft GPU ambient particles (fireflies / spores / embers / dust)
 * - Lightweight Radial Motion Blur post-processing shader
 */

export function qualityToLevel(quality: GraphicsQuality): number {
  if (quality === 'hemat') return 0;
  if (quality === 'tinggi') return 2;
  return 1;
}

export interface SkyShaderUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  uTime: THREE.IUniform<number>;
  uSkyTop: THREE.IUniform<THREE.Color>;
  uSkyHorizon: THREE.IUniform<THREE.Color>;
  uSunColor: THREE.IUniform<THREE.Color>;
  uSunDir: THREE.IUniform<THREE.Vector3>;
  uFogColor: THREE.IUniform<THREE.Color>;
  uWindOffset: THREE.IUniform<THREE.Vector2>;
  uStorm: THREE.IUniform<number>;
  uDefeatGlow: THREE.IUniform<number>;
  uDim: THREE.IUniform<number>;
  uCloudDensity: THREE.IUniform<number>;
  uQuality: THREE.IUniform<number>;
}

export function createAtmosphericSkyMaterial(params: {
  skyTop: number;
  skyHorizon: number;
  sunColor: number;
  fogColor: number;
  sunDir?: THREE.Vector3;
  quality: GraphicsQuality;
}): THREE.ShaderMaterial {
  const uniforms: SkyShaderUniforms = {
    uTime: { value: 0 },
    uSkyTop: { value: new THREE.Color(params.skyTop) },
    uSkyHorizon: { value: new THREE.Color(params.skyHorizon) },
    uSunColor: { value: new THREE.Color(params.sunColor) },
    uSunDir: { value: (params.sunDir ?? new THREE.Vector3(0.45, 0.52, -0.72)).clone().normalize() },
    uFogColor: { value: new THREE.Color(params.fogColor) },
    uWindOffset: { value: new THREE.Vector2(0, 0) },
    uStorm: { value: 0 },
    uDefeatGlow: { value: 0 },
    uDim: { value: 0 },
    uCloudDensity: { value: 0.54 },
    uQuality: { value: qualityToLevel(params.quality) },
  };

  return new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSkyTop;
      uniform vec3 uSkyHorizon;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform vec3 uFogColor;
      uniform vec2 uWindOffset;
      uniform float uStorm;
      uniform float uDefeatGlow;
      uniform float uDim;
      uniform float uCloudDensity;
      uniform float uQuality;

      varying vec3 vWorldDir;

      // Fast 3D hash & value noise for procedural volumetric clouds
      float hash31(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      float noise3(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);

        float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
        float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
        float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
        float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
        float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
        float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
        float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
        float n111 = hash31(i + vec3(1.0, 1.0, 1.0));

        float nx00 = mix(n000, n100, f.x);
        float nx10 = mix(n010, n110, f.x);
        float nx01 = mix(n001, n101, f.x);
        float nx11 = mix(n011, n111, f.x);
        float nxy0 = mix(nx00, nx10, f.y);
        float nxy1 = mix(nx01, nx11, f.y);
        return mix(nxy0, nxy1, f.z);
      }

      float cloudFbm(vec3 p, int octaves) {
        float val = 0.0;
        float amp = 0.52;
        float freq = 1.0;
        for (int i = 0; i < 5; i++) {
          if (i >= octaves) break;
          val += amp * noise3(p * freq);
          p = p * 2.03 + vec3(1.7, 9.2, 4.3);
          amp *= 0.49;
        }
        return val;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        vec3 sunDir = normalize(uSunDir);
        float elev = clamp(dir.y, 0.0, 1.0);
        float cosTheta = max(dot(dir, sunDir), 0.0);

        // Mood-shifted palette (boss storm vs golden victory glow)
        vec3 stormTop = vec3(0.09, 0.12, 0.19);
        vec3 stormHorizon = vec3(0.22, 0.27, 0.34);
        vec3 victoryTop = vec3(0.28, 0.50, 0.78);
        vec3 victoryHorizon = vec3(1.0, 0.76, 0.46);

        vec3 topCol = mix(uSkyTop, stormTop, uStorm * 0.78);
        topCol = mix(topCol, victoryTop, uDefeatGlow * 0.55);

        vec3 horizonCol = mix(uSkyHorizon, stormHorizon, uStorm * 0.72);
        horizonCol = mix(horizonCol, victoryHorizon, uDefeatGlow * 0.65);

        vec3 sunCol = mix(uSunColor, vec3(0.75, 0.82, 0.95), uStorm * 0.55);
        sunCol = mix(sunCol, vec3(1.0, 0.86, 0.58), uDefeatGlow * 0.7);

        // Hemat quality: crisp lightweight sky gradient + subtle sun halo
        if (uQuality < 0.5) {
          float g = pow(elev, 0.58);
          vec3 col = mix(horizonCol, topCol, g);
          float sunHalo = pow(cosTheta, 12.0) * 0.35 + pow(cosTheta, 180.0) * 0.9;
          col += sunCol * sunHalo * (1.0 - uStorm * 0.6);
          if (dir.y < 0.0) {
            col = mix(horizonCol, uFogColor * 0.65, clamp(-dir.y * 4.0, 0.0, 1.0));
          }
          col *= (1.0 - uDim * 0.52);
          gl_FragColor = vec4(col, 1.0);
          return;
        }

        // Rayleigh atmospheric scattering curve
        float opticalDepth = exp(-elev * 3.1);
        vec3 rayleigh = mix(topCol, horizonCol, pow(1.0 - elev, 1.85));
        float rayleighPhase = 0.75 * (1.0 + cosTheta * cosTheta);
        vec3 sky = rayleigh * mix(0.88, 1.12, rayleighPhase * 0.5) + horizonCol * opticalDepth * 0.16;

        // Mie forward scattering glow around the sun disk
        float gMie = 0.76;
        float mieDenom = pow(max(0.05, 1.0 + gMie * gMie - 2.0 * gMie * cosTheta), 1.5);
        float miePhase = (1.0 - gMie * gMie) / (4.0 * 3.14159 * mieDenom);
        float horizonBoost = mix(0.45, 1.35, opticalDepth);
        sky += sunCol * miePhase * 0.42 * horizonBoost * (1.0 - uStorm * 0.62);

        // Crisp sun disk softened near horizon
        float sunDisk = smoothstep(0.9965, 0.9992, cosTheta);
        sky += sunCol * sunDisk * 2.2 * (1.0 - uStorm * 0.78);

        // Layered procedural volumetric clouds with sun self-shadowing (Tinggi only to protect low-end GPUs)
        if (dir.y > 0.015 && uQuality > 1.5) {
          float planeDist = 1.0 / max(dir.y + 0.11, 0.11);
          vec2 cloudUv = dir.xz * planeDist * 0.62 + uWindOffset * 0.18;
          vec3 p = vec3(cloudUv, uTime * 0.032);

          int oct = (uQuality > 1.5) ? 5 : 3;
          float n = cloudFbm(p, oct);
          float detail = (uQuality > 1.5) ? noise3(p * 3.2 + vec3(uTime * 0.04, 0.0, 2.1)) * 0.18 : 0.0;

          float coverage = clamp(uCloudDensity + uStorm * 0.24 - uDefeatGlow * 0.10, 0.22, 0.85);
          float threshold = mix(0.68, 0.32, coverage);
          float density = smoothstep(threshold, threshold + 0.28, n + detail);

          // Sample offset toward the sun for self-shadowing + bright rim (silver lining)
          vec2 sunStep = sunDir.xz * 0.14;
          float nSun = cloudFbm(p + vec3(sunStep, 0.08), (uQuality > 1.5) ? 3 : 2);
          float shadow = clamp((n - nSun) * 2.6 + 0.58, 0.16, 1.0);
          float silverLining = pow(cosTheta, 5.0) * (1.0 - density * 0.65) * 0.85;

          vec3 cloudDark = mix(mix(topCol, horizonCol, 0.38) * 0.55, vec3(0.16, 0.19, 0.25), uStorm * 0.8);
          vec3 cloudBright = mix(vec3(1.0, 0.96, 0.90), sunCol * 1.15, 0.45);
          cloudBright = mix(cloudBright, vec3(0.56, 0.62, 0.72), uStorm * 0.62);

          vec3 cloudCol = mix(cloudDark, cloudBright, shadow) + sunCol * silverLining * (1.0 - uStorm * 0.45);

          // Distant storm flash on boss fury phases
          if (uStorm > 0.25) {
            float flashWave = sin(uTime * 3.7) * sin(uTime * 11.3);
            float lightning = smoothstep(0.92, 0.99, flashWave) * uStorm;
            cloudCol += vec3(0.55, 0.68, 1.0) * lightning * density * 0.6;
          }

          // Fade clouds smoothly into aerial horizon perspective
          float horizonFade = smoothstep(0.015, 0.22, dir.y);
          sky = mix(sky, cloudCol, density * horizonFade * mix(0.84, 0.94, uStorm));

          // Secondary high-altitude wispy cirrus layer on Tinggi
          if (uQuality > 1.5) {
            vec2 cirrusUv = dir.xz * planeDist * 0.28 + uWindOffset * 0.09 + vec2(3.1, -1.7);
            float cN = cloudFbm(vec3(cirrusUv * vec2(1.9, 0.7), uTime * 0.015), 3);
            float cMask = smoothstep(0.58, 0.82, cN) * horizonFade * (1.0 - density * 0.7);
            sky = mix(sky, mix(cloudBright, sunCol, 0.3), cMask * 0.26);
          }
        }

        // Smooth aerial fog band near and below the horizon
        float belowFade = smoothstep(0.08, -0.18, dir.y);
        sky = mix(sky, mix(uFogColor, horizonCol, 0.4), belowFade);

        // Soft warm golden glow ring when boss is defeated ("Raja Tumbang")
        if (uDefeatGlow > 0.01) {
          sky += vec3(1.0, 0.84, 0.48) * pow(1.0 - elev, 2.2) * uDefeatGlow * 0.22;
        }

        sky *= (1.0 - uDim * 0.52);
        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });
}

export function createDisplacementWaterMaterial(params: {
  tintHex: number;
  deepHex?: number;
  normalMap: THREE.CanvasTexture;
  quality: GraphicsQuality;
  sharedTime: THREE.IUniform<number>;
  ripples: THREE.IUniform<THREE.Vector4[]>;
}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: params.sharedTime,
      uTint: { value: new THREE.Color(params.tintHex) },
      uDeep: { value: new THREE.Color(params.deepHex ?? 0x0f3b5c) },
      uSunDir: { value: new THREE.Vector3(0.45, 0.62, -0.64).normalize() },
      uSunColor: { value: new THREE.Color(0xfff1d4) },
      uSkyColor: { value: new THREE.Color(0x9bd2ff) },
      uNormalMap: { value: params.normalMap },
      uQuality: { value: qualityToLevel(params.quality) },
      uRipples: params.ripples,
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uQuality;
      uniform vec4 uRipples[4];
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying float vRippleCrest;
      varying float vWaveH;

      void main() {
        vUv = uv;
        vec3 pos = position;
        vec4 worldPos = modelMatrix * vec4(pos, 1.0);

        float wave = 0.0;
        float rCrest = 0.0;

        if (uQuality >= 0.5) {
          wave += sin(worldPos.x * 0.72 + uTime * 2.1) * 0.045;
          wave += cos(worldPos.z * 0.48 - uTime * 1.65) * 0.038;
          if (uQuality > 1.5) {
            wave += sin((worldPos.x + worldPos.z) * 1.35 + uTime * 2.9) * 0.022;
          }
        } else {
          wave += sin(worldPos.z * 0.5 - uTime * 1.4) * 0.025;
        }

        // Expanding combat impact ripples (heavy hits, water pillars, boss stomps)
        for (int i = 0; i < 4; i++) {
          vec4 rip = uRipples[i];
          if (rip.w > 0.01) {
            float age = uTime - rip.z;
            if (age > 0.0 && age < 2.2) {
              float d = length(worldPos.xz - rip.xy);
              float radius = age * 7.2;
              float band = exp(-pow((d - radius) * 0.72, 2.0));
              float decay = (1.0 - age / 2.2) * rip.w;
              float h = sin((d - radius) * 4.5) * band * decay * 0.28;
              wave += h;
              rCrest += band * decay;
            }
          }
        }

        worldPos.y += wave;
        vWorldPos = worldPos.xyz;
        vRippleCrest = clamp(rCrest, 0.0, 1.5);
        vWaveH = wave;

        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uTint;
      uniform vec3 uDeep;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyColor;
      uniform sampler2D uNormalMap;
      uniform float uQuality;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying float vRippleCrest;
      varying float vWaveH;

      void main() {
        vec3 n = vec3(0.0, 1.0, 0.0);
        if (uQuality >= 0.5) {
          vec2 uv1 = vUv * vec2(3.0, 9.0) + vec2(0.0, -uTime * 0.14);
          vec2 uv2 = vUv * vec2(5.2, 14.0) + vec2(uTime * 0.05, -uTime * 0.22);
          vec3 n1 = texture2D(uNormalMap, uv1).rgb * 2.0 - 1.0;
          vec3 n2 = (uQuality > 1.5) ? (texture2D(uNormalMap, uv2).rgb * 2.0 - 1.0) : vec3(0.0, 0.0, 1.0);
          vec2 slope = n1.xy * 0.55 + n2.xy * 0.45;
          n = normalize(vec3(slope.x * 0.72, 1.0, slope.y * 0.72));
        }

        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(dot(viewDir, n), 0.0), 3.2);

        // Edge foam & river current streaks
        float edgeDist = min(vUv.x, 1.0 - vUv.x);
        float edgeFoam = (1.0 - smoothstep(0.0, 0.12, edgeDist)) * 0.52;
        float crestFoam = smoothstep(0.055, 0.11, vWaveH) * 0.28 + vRippleCrest * 0.65;
        float foam = clamp(edgeFoam + crestFoam, 0.0, 0.92);

        vec3 waterCol = mix(uDeep, uTint, 0.55 + 0.35 * sin(vUv.y * 28.0 - uTime * 3.0) * 0.25);
        waterCol = mix(waterCol, uSkyColor, clamp(fresnel * 0.72, 0.0, 0.78));

        // Crisp sun sparkle specular
        vec3 halfVec = normalize(normalize(uSunDir) + viewDir);
        float specPow = (uQuality > 1.5) ? 96.0 : 48.0;
        float spec = pow(max(dot(n, halfVec), 0.0), specPow);
        waterCol += uSunColor * spec * mix(0.65, 1.35, uQuality * 0.5);

        waterCol = mix(waterCol, vec3(0.90, 0.97, 1.0), foam);
        float alpha = mix(0.76, 0.93, clamp(fresnel * 0.5 + foam * 0.6, 0.0, 1.0));
        gl_FragColor = vec4(waterCol, alpha);
      }
    `,
  });
}

export function createShieldDomeMaterial(
  colorHex: number,
  accentHex: number,
  quality: GraphicsQuality,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uImpact: { value: 0 },
      uOpacity: { value: 0.58 },
      uColor: { value: new THREE.Color(colorHex) },
      uAccent: { value: new THREE.Color(accentHex) },
      uQuality: { value: qualityToLevel(quality) },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uImpact;
      uniform float uQuality;
      varying vec3 vNormalW;
      varying vec3 vPosLocal;
      varying vec3 vViewDir;
      varying float vDisp;

      float waveNoise(vec3 p) {
        return sin(p.x * 3.1 + uTime * 2.4) * cos(p.y * 2.7 - uTime * 1.9) * sin(p.z * 3.3 + uTime * 2.1);
      }

      void main() {
        vPosLocal = position;
        float wobble = waveNoise(position * 1.35);
        float shock = sin(length(position.xy) * 6.5 - uTime * 18.0) * uImpact * 0.22;
        float amp = mix(0.025, 0.065, clamp(uQuality * 0.5, 0.0, 1.0)) + uImpact * 0.14;
        float disp = wobble * amp + shock;
        vDisp = disp;

        vec3 displaced = position + normal * disp;
        vec4 worldPos = modelMatrix * vec4(displaced, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uImpact;
      uniform float uOpacity;
      uniform vec3 uColor;
      uniform vec3 uAccent;
      uniform float uQuality;

      varying vec3 vNormalW;
      varying vec3 vPosLocal;
      varying vec3 vViewDir;
      varying float vDisp;

      void main() {
        float ndotv = abs(dot(normalize(vNormalW), normalize(vViewDir)));
        float fresnel = pow(1.0 - ndotv, 2.3);

        // Energy diamond/lattice bands on the dome
        float lat = abs(sin(vPosLocal.y * 8.5 + uTime * 1.6));
        float lon = abs(sin(atan(vPosLocal.z, vPosLocal.x) * 8.0 - uTime * 0.8));
        float grid = pow(max(lat, lon), (uQuality > 0.5) ? 14.0 : 8.0);
        float scan = smoothstep(0.92, 1.0, sin(vPosLocal.y * 4.5 - uTime * 3.8));

        vec3 baseCol = mix(uColor, uAccent, clamp(fresnel * 0.75 + scan * 0.65 + uImpact * 0.75, 0.0, 1.0));
        baseCol += vec3(1.0, 0.96, 0.88) * uImpact * 0.65;

        float energy = fresnel * 0.92 + grid * 0.42 + scan * 0.32 + abs(vDisp) * 1.6 + uImpact * 0.5;
        float alpha = clamp(energy * uOpacity, 0.0, 0.92);
        gl_FragColor = vec4(baseCol * (0.95 + uImpact * 0.9), alpha);
      }
    `,
  });
}

export interface FoliageWindUniforms {
  uWindTime: THREE.IUniform<number>;
  uWindStrength: THREE.IUniform<number>;
  uWindDir: THREE.IUniform<THREE.Vector2>;
  uWindQuality: THREE.IUniform<number>;
}

/**
 * Inject gentle wind sway vertex displacement into foliage / grass materials.
 * Uses unique customProgramCacheKey so Three.js compiles & caches safely.
 */
export function patchFoliageWindMaterial(
  mat: THREE.MeshStandardMaterial,
  wind: FoliageWindUniforms,
  swayScale = 0.22,
): void {
  mat.customProgramCacheKey = () => `ptj_foliage_wind_${swayScale.toFixed(2)}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = wind.uWindTime;
    shader.uniforms.uWindStrength = wind.uWindStrength;
    shader.uniforms.uWindDir = wind.uWindDir;
    shader.uniforms.uWindQuality = wind.uWindQuality;

    shader.vertexShader =
      `
      uniform float uWindTime;
      uniform float uWindStrength;
      uniform vec2 uWindDir;
      uniform float uWindQuality;
      ` + shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      if (uWindQuality >= 0.5) {
        vec4 ptjWorldBase = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        #ifdef USE_INSTANCING
          ptjWorldBase = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        #endif
        float ptjPhase = ptjWorldBase.x * 0.37 + ptjWorldBase.z * 0.29 + position.y * 0.85;
        float ptjGust = sin(uWindTime * 1.9 + ptjPhase) + 0.4 * sin(uWindTime * 3.7 + ptjPhase * 1.7);
        float ptjAmp = ${swayScale.toFixed(3)} * max(0.0, uWindStrength) * smoothstep(-0.3, 1.3, position.y);
        transformed.x += uWindDir.x * ptjGust * ptjAmp;
        transformed.z += uWindDir.y * ptjGust * ptjAmp;
        transformed.y += cos(uWindTime * 2.1 + ptjPhase) * ptjAmp * 0.14;
      }
      `,
    );
  };
  mat.needsUpdate = true;
}

export function createAmbientParticleMaterial(quality: GraphicsQuality): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(0xdcf5aa) },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 1.5) },
      uQuality: { value: qualityToLevel(quality) },
    },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      attribute float aSize;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vFlicker;

      void main() {
        vec3 p = position;
        p.y += sin(uTime * 1.3 + aSeed * 6.2831) * 0.45;
        p.x += cos(uTime * 0.9 + aSeed * 12.1) * 0.3;
        vFlicker = 0.42 + 0.58 * sin(uTime * 2.8 + aSeed * 19.7);

        vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPos;
        gl_PointSize = clamp(aSize * uPixelRatio * (120.0 / max(-mvPos.z, 2.0)), 1.5, 18.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying float vFlicker;

      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c);
        if (d > 0.5) discard;
        float glow = exp(-d * d * 14.0);
        float core = smoothstep(0.22, 0.0, d);
        gl_FragColor = vec4(mix(uColor, vec3(1.0, 0.98, 0.88), core * 0.65), glow * vFlicker * 0.92);
      }
    `,
  });
}

/**
 * Lightweight directional radial motion blur pass for dashes, high combos,
 * ultimate skills, and boss shockwaves (disabled on Hemat / software WebGL).
 */
export function createRadialMotionBlurShader() {
  return {
    uniforms: {
      tDiffuse: { value: null as THREE.Texture | null },
      uStrength: { value: 0 },
      uCenter: { value: new THREE.Vector2(0.5, 0.5) },
      uDirection: { value: new THREE.Vector2(0.0, 0.0) },
      uTaps: { value: 6 },
      uChromatic: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse;
      uniform float uStrength;
      uniform vec2 uCenter;
      uniform vec2 uDirection;
      uniform float uTaps;
      uniform float uChromatic;
      varying vec2 vUv;

      void main() {
        if (uStrength <= 0.001) {
          gl_FragColor = texture2D(tDiffuse, vUv);
          return;
        }

        vec2 radial = vUv - uCenter;
        float edgeMask = smoothstep(0.06, 0.72, length(radial));
        vec2 vel = (radial * uStrength * 0.048 * edgeMask) + (uDirection * uStrength * 0.022);

        vec4 acc = vec4(0.0);
        float total = 0.0;
        for (int i = 0; i < 10; i++) {
          float fi = float(i);
          if (fi >= uTaps) break;
          float t = fi / max(uTaps - 1.0, 1.0);
          float w = 1.0 - t * 0.58;
          vec2 sampleUv = clamp(vUv - vel * t, vec2(0.001), vec2(0.999));
          acc += texture2D(tDiffuse, sampleUv) * w;
          total += w;
        }
        vec4 col = acc / max(total, 1.0);

        // Subtle chromatic shock fringe on heavy impacts/ultimates
        if (uChromatic > 0.001) {
          vec2 cOff = radial * uChromatic * 0.012 * edgeMask;
          col.r = mix(col.r, texture2D(tDiffuse, clamp(vUv + cOff, vec2(0.001), vec2(0.999))).r, 0.45);
          col.b = mix(col.b, texture2D(tDiffuse, clamp(vUv - cOff, vec2(0.001), vec2(0.999))).b, 0.45);
        }

        gl_FragColor = col;
      }
    `,
  };
}

export interface SubsurfaceScatteringOpts {
  colorHex: number;
  intensity: number;
  power?: number;
  sunDir?: THREE.Vector3;
  keyTag: string;
  /** Optional shared wind uniforms to chain wind sway + SSS safely on foliage cards. */
  wind?: FoliageWindUniforms;
  swayScale?: number;
}

/**
 * Lightweight Subsurface Scattering (SSS) wrap-lighting approximation injected via
 * `onBeforeCompile`. Safe for foliage cards, character skin tones, thin cloth capes/sashes,
 * and translucent elemental crystals without expensive multi-pass rendering.
 */
export function patchSubsurfaceScatteringMaterial(
  mat: THREE.MeshStandardMaterial,
  opts: SubsurfaceScatteringOpts,
): void {
  const power = opts.power ?? 2.4;
  const sunDir = (opts.sunDir ?? new THREE.Vector3(0.45, 0.58, -0.68)).clone().normalize();
  const sssColor = new THREE.Color(opts.colorHex);
  const hasWind = Boolean(opts.wind);
  const swayScale = opts.swayScale ?? 0.2;

  mat.customProgramCacheKey = () =>
    `ptj_sss_${opts.keyTag}_${hasWind ? `w${swayScale.toFixed(2)}` : 'nw'}`;

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSssColor = { value: sssColor };
    shader.uniforms.uSssIntensity = { value: opts.intensity };
    shader.uniforms.uSssPower = { value: power };
    shader.uniforms.uSssSunDir = { value: sunDir };

    if (hasWind && opts.wind) {
      shader.uniforms.uWindTime = opts.wind.uWindTime;
      shader.uniforms.uWindStrength = opts.wind.uWindStrength;
      shader.uniforms.uWindDir = opts.wind.uWindDir;
      shader.uniforms.uWindQuality = opts.wind.uWindQuality;

      shader.vertexShader =
        `
        uniform float uWindTime;
        uniform float uWindStrength;
        uniform vec2 uWindDir;
        uniform float uWindQuality;
        ` + shader.vertexShader;

      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        if (uWindQuality >= 0.5) {
          vec4 ptjWorldBase = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          #ifdef USE_INSTANCING
            ptjWorldBase = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          #endif
          float ptjPhase = ptjWorldBase.x * 0.39 + ptjWorldBase.z * 0.31 + position.y * 0.9;
          float ptjGust = sin(uWindTime * 1.95 + ptjPhase) + 0.38 * sin(uWindTime * 3.8 + ptjPhase * 1.6);
          float ptjAmp = ${swayScale.toFixed(3)} * max(0.0, uWindStrength) * smoothstep(-0.1, 1.1, position.y);
          transformed.x += uWindDir.x * ptjGust * ptjAmp;
          transformed.z += uWindDir.y * ptjGust * ptjAmp;
          transformed.y += cos(uWindTime * 2.2 + ptjPhase) * ptjAmp * 0.12;
        }
        `,
      );
    }

    shader.vertexShader = `varying vec3 vSssWorldPos;\nvarying vec3 vSssWorldNormal;\n` + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <worldpos_vertex>',
      `
      #include <worldpos_vertex>
      vec4 ptjSssWp = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        ptjSssWp = instanceMatrix * ptjSssWp;
      #endif
      ptjSssWp = modelMatrix * ptjSssWp;
      vSssWorldPos = ptjSssWp.xyz;
      mat3 ptjSssNm = mat3(modelMatrix);
      #ifdef USE_INSTANCING
        ptjSssNm = ptjSssNm * mat3(instanceMatrix);
      #endif
      vSssWorldNormal = normalize(ptjSssNm * objectNormal);
      `,
    );

    shader.fragmentShader =
      `
      uniform vec3 uSssColor;
      uniform float uSssIntensity;
      uniform float uSssPower;
      uniform vec3 uSssSunDir;
      varying vec3 vSssWorldPos;
      varying vec3 vSssWorldNormal;
      ` + shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      vec3 ptjViewD = normalize(cameraPosition - vSssWorldPos);
      vec3 ptjN = normalize(vSssWorldNormal);
      float ptjWrap = clamp((dot(ptjN, uSssSunDir) + 0.35) / 1.35, 0.0, 1.0);
      float ptjBack = pow(clamp(dot(ptjViewD, -uSssSunDir + ptjN * 0.25), 0.0, 1.0), uSssPower);
      float ptjRim = pow(1.0 - abs(dot(ptjN, ptjViewD)), 2.8) * 0.22;
      float ptjSss = (ptjBack * 0.48 + ptjWrap * 0.08 + ptjRim * 0.18) * (uSssIntensity * 0.42);
      outgoingLight += uSssColor * ptjSss;
      #include <opaque_fragment>
      `,
    );
  };
  mat.needsUpdate = true;
}

/**
 * Layered animated volumetric mist card for arenas & "Pilih Pejuang" themed backdrop haze.
 * Smooth radial + vertical edge fade guarantees zero hard polygon edges.
 */
export function createVolumetricMistMaterial(
  colorHex: number,
  quality: GraphicsQuality,
  opacityScale = 0.28,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacityScale },
      uSpeed: { value: 0.14 },
      uQuality: { value: qualityToLevel(quality) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uSpeed;
      uniform float uQuality;
      varying vec2 vUv;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float mistFbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          if (i >= 3 && uQuality < 1.5) break;
          v += a * noise2(p);
          p = p * 2.04 + vec2(3.1, 1.7);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 c = vUv - 0.5;
        float radial = 1.0 - smoothstep(0.12, 0.5, length(c * vec2(1.0, 1.15)));
        float vert = smoothstep(0.0, 0.28, vUv.y) * (1.0 - smoothstep(0.68, 1.0, vUv.y));
        if (uQuality < 1.5) {
          float wave = 0.72 + 0.28 * sin(vUv.x * 6.2831 + uTime * uSpeed * 4.5);
          float alphaSimple = radial * vert * wave * uOpacity * 0.85;
          if (alphaSimple <= 0.004) discard;
          gl_FragColor = vec4(uColor, alphaSimple);
          return;
        }
        vec2 uv1 = vUv * vec2(2.6, 1.8) + vec2(uTime * uSpeed, -uTime * uSpeed * 0.22);
        vec2 uv2 = vUv * vec2(4.2, 2.5) + vec2(-uTime * uSpeed * 0.65, uTime * uSpeed * 0.14);
        float n = mistFbm(uv1) * 0.62 + mistFbm(uv2) * 0.38;
        float alpha = radial * vert * smoothstep(0.22, 0.85, n) * uOpacity;
        if (alpha <= 0.004) discard;
        gl_FragColor = vec4(uColor * (0.85 + n * 0.35), alpha);
      }
    `,
  });
}

/**
 * Diagonal crepuscular god-ray light shaft filtering through forest canopy or showcase lights.
 */
export function createGodRayMaterial(
  colorHex: number,
  quality: GraphicsQuality,
  opacityScale = 0.14,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacityScale },
      uQuality: { value: qualityToLevel(quality) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;

      void main() {
        float xFade = sin(vUv.x * 3.14159);
        xFade = pow(max(xFade, 0.0), 2.1);
        float yFade = smoothstep(0.0, 0.32, vUv.y) * pow(1.0 - vUv.y, 0.65);
        float shimmer = 0.72 + 0.28 * sin(vUv.x * 11.0 + uTime * 0.7) * cos(uTime * 0.45 + vUv.y * 3.0);
        float rays = 0.55 + 0.45 * sin(vUv.x * 19.0 - uTime * 0.28);
        float alpha = xFade * yFade * shimmer * rays * uOpacity;
        if (alpha <= 0.003) discard;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
}

/**
 * Dual-scrolling animated normal shader material for Raja Samudra's water pillars,
 * waterfalls, and elemental geysers.
 */
export function createAnimatedWaterPillarMaterial(
  colorHex: number,
  deepHex: number,
  normalMap: THREE.CanvasTexture,
  quality: GraphicsQuality,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
      uDeep: { value: new THREE.Color(deepHex) },
      uNormalMap: { value: normalMap },
      uOpacity: { value: 0.86 },
      uQuality: { value: qualityToLevel(quality) },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec3 p = position;
        float bulge = sin(uv.y * 12.0 - uTime * 9.0) * 0.08 + cos(uv.x * 12.56 + uTime * 5.0) * 0.04;
        p += normal * bulge;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform vec3 uDeep;
      uniform sampler2D uNormalMap;
      uniform float uOpacity;
      uniform float uQuality;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;

      void main() {
        vec2 uv1 = vUv * vec2(2.0, 3.0) + vec2(0.0, -uTime * 1.4);
        vec2 uv2 = vUv * vec2(3.4, 5.2) + vec2(uTime * 0.25, -uTime * 2.1);
        vec3 n1 = texture2D(uNormalMap, uv1).rgb * 2.0 - 1.0;
        vec3 n2 = (uQuality > 0.5) ? (texture2D(uNormalMap, uv2).rgb * 2.0 - 1.0) : vec3(0.0, 0.0, 1.0);
        vec3 n = normalize(vNormalW + vec3((n1.x + n2.x) * 0.32, (n1.y + n2.y) * 0.16, 0.0));

        float ndotv = abs(dot(n, normalize(vViewDir)));
        float fresnel = pow(1.0 - ndotv, 2.2);
        float foam = smoothstep(0.62, 0.96, (n1.y * 0.5 + n2.x * 0.5) + 0.5) * 0.55;
        float topBottom = smoothstep(0.0, 0.16, vUv.y) * (1.0 - smoothstep(0.84, 1.0, vUv.y));

        vec3 col = mix(uDeep, uColor, clamp(ndotv * 0.6 + fresnel * 0.8 + 0.2, 0.0, 1.0));
        col = mix(col, vec3(0.92, 0.98, 1.0), clamp(foam + fresnel * 0.45, 0.0, 0.88));
        col *= 1.15;
        float alpha = clamp((0.45 + fresnel * 0.5 + foam * 0.3) * uOpacity * mix(0.65, 1.0, topBottom), 0.0, 0.92);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * Dual-scrolling animated normal puddle / wet stone shimmer overlay.
 */
export function createDualScrollPuddleOverlayMaterial(
  tintHex: number,
  normalMap: THREE.CanvasTexture,
  quality: GraphicsQuality,
  sharedTime: THREE.IUniform<number>,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    uniforms: {
      uTime: sharedTime,
      uTint: { value: new THREE.Color(tintHex) },
      uNormalMap: { value: normalMap },
      uQuality: { value: qualityToLevel(quality) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uTint;
      uniform sampler2D uNormalMap;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      void main() {
        vec2 p = vUv - 0.5;
        float mask = 1.0 - smoothstep(0.28, 0.49, length(p));
        if (mask <= 0.01) discard;
        vec2 uv1 = vUv * 2.4 + vec2(uTime * 0.04, -uTime * 0.05);
        vec2 uv2 = vUv * 3.8 + vec2(-uTime * 0.05, uTime * 0.03);
        vec3 n1 = texture2D(uNormalMap, uv1).rgb * 2.0 - 1.0;
        vec3 n2 = texture2D(uNormalMap, uv2).rgb * 2.0 - 1.0;
        vec3 n = normalize(vec3((n1.x + n2.x) * 0.25, 1.0, (n1.y + n2.y) * 0.25));
        vec3 vd = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(dot(vd, n), 0.0), 2.8);
        vec3 col = mix(uTint, vec3(0.86, 0.94, 1.0), clamp(fresnel * 0.72, 0.0, 0.85));
        gl_FragColor = vec4(col, mask * (0.28 + fresnel * 0.46));
      }
    `,
  });
}

/**
 * Lightweight Fresnel glossy sheen disk for "Pilih Pejuang" pedestal on Seimbang quality.
 */
export function createPedestalFresnelSheenMaterial(colorHex: number): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: 0.14,
    metalness: 0.28,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    reflectivity: 0.95,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
}
