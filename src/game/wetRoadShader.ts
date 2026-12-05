import * as THREE from 'three';

export interface WetRoadUniforms {
  uTime: { value: number };
  uPlayerPos: { value: THREE.Vector3 };
  uPlayerForward: { value: THREE.Vector2 };
  uBraking: { value: number };
  uNitro: { value: number };
}

export function createWetRoadUniforms(): WetRoadUniforms {
  return {
    uTime: { value: 0 },
    uPlayerPos: { value: new THREE.Vector3(0, 0, 0) },
    uPlayerForward: { value: new THREE.Vector2(0, 1) },
    uBraking: { value: 0 },
    uNitro: { value: 0 },
  };
}

export interface WetRoadMaterialOptions {
  map: THREE.Texture;
  roughnessMap: THREE.Texture;
  normalMap: THREE.Texture;
  sharedUniforms: WetRoadUniforms;
  roughness?: number;
  metalness?: number;
  clearcoat?: number;
  clearcoatRoughness?: number;
  envMapIntensity?: number;
  normalScale?: number;
  polygonOffset?: boolean;
  polygonOffsetFactor?: number;
  polygonOffsetUnits?: number;
  transparent?: boolean;
  alphaTest?: number;
  cacheKeySuffix?: string;
}

/**
 * Builds a MeshPhysicalMaterial tuned for realistic rainy night racing asphalt:
 * - Subtle tactile asphalt aggregate roughness outside puddles
 * - Shallow rainwater puddles with gentle animated raindrop ripples and controlled sheen (no blinding mirror glare)
 * - Dynamic headlight illumination, crimson brake/taillight wake, and Nitrous cyan reflection on wet tarmac
 */
export function createWetRoadMaterial(options: WetRoadMaterialOptions): THREE.MeshPhysicalMaterial {
  const mat = new THREE.MeshPhysicalMaterial({
    map: options.map,
    roughnessMap: options.roughnessMap,
    normalMap: options.normalMap,
    normalScale: new THREE.Vector2(options.normalScale ?? 0.44, options.normalScale ?? 0.44),
    roughness: options.roughness ?? 0.64,
    metalness: options.metalness ?? 0.04,
    clearcoat: options.clearcoat ?? 0.38,
    clearcoatRoughness: options.clearcoatRoughness ?? 0.24,
    envMapIntensity: options.envMapIntensity ?? 0.56,
    reflectivity: 0.42,
    polygonOffset: options.polygonOffset ?? false,
    polygonOffsetFactor: options.polygonOffsetFactor ?? 0,
    polygonOffsetUnits: options.polygonOffsetUnits ?? 0,
    transparent: options.transparent ?? false,
    alphaTest: options.alphaTest ?? 0,
  });

  const uniforms = options.sharedUniforms;
  mat.customProgramCacheKey = () => `rain_asphalt_v4_${options.cacheKeySuffix ?? 'main'}`;

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uPlayerPos = uniforms.uPlayerPos;
    shader.uniforms.uPlayerForward = uniforms.uPlayerForward;
    shader.uniforms.uBraking = uniforms.uBraking;
    shader.uniforms.uNitro = uniforms.uNitro;

    shader.vertexShader =
      `
      varying vec3 vWetWorldPos;
      varying vec2 vWetUv;
      varying vec3 vWetViewX;
      varying vec3 vWetViewZ;
      \n` +
      shader.vertexShader.replace(
        '#include <worldpos_vertex>',
        `
        #include <worldpos_vertex>
        vWetUv = uv;
        vWetWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vWetViewX = normalize((viewMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
        vWetViewZ = normalize((viewMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xyz);
        `,
      );

    shader.fragmentShader =
      `
      varying vec3 vWetWorldPos;
      varying vec2 vWetUv;
      varying vec3 vWetViewX;
      varying vec3 vWetViewZ;
      uniform float uTime;
      uniform vec3 uPlayerPos;
      uniform vec2 uPlayerForward;
      uniform float uBraking;
      uniform float uNitro;

      float wetHash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float wetNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = wetHash(i);
        float b = wetHash(i + vec2(1.0, 0.0));
        float c = wetHash(i + vec2(0.0, 1.0));
        float d = wetHash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      float rainPuddleField(vec2 xz) {
        float n1 = wetNoise(xz * 0.032);
        float n2 = wetNoise(xz * 0.088 + vec2(17.3, 9.1));
        float fbm = n1 * 0.68 + n2 * 0.32;
        return smoothstep(0.47, 0.78, fbm);
      }

      vec2 rainRippleGrad(vec2 xz, float t) {
        vec2 grad = vec2(0.0);
        for (int layer = 0; layer < 2; layer++) {
          float scale = layer == 0 ? 1.45 : 2.55;
          float speed = layer == 0 ? 1.35 : 1.85;
          vec2 uv = xz * scale + float(layer) * vec2(11.3, 7.7);
          vec2 cell = floor(uv);
          vec2 f = fract(uv) - 0.5;
          float h = wetHash(cell);
          float phase = fract(t * speed + h * 6.2831);
          vec2 jitter = vec2(wetHash(cell + 3.1) - 0.5, wetHash(cell + 9.4) - 0.5) * 0.42;
          vec2 d = f - jitter;
          float dist = length(d) + 0.0001;
          float radius = phase * 0.46;
          float ring = exp(-pow((dist - radius) * 22.0, 2.0));
          float fade = (1.0 - phase) * smoothstep(0.0, 0.14, phase);
          float wave = sin((dist - radius) * 38.0) * ring * fade;
          grad += (d / dist) * wave;
        }
        return grad * 0.055;
      }
      ` +
      shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <roughnessmap_fragment>',
        `
        #include <roughnessmap_fragment>
        float wetPuddle = rainPuddleField(vWetWorldPos.xz);
        // Rain-soaked darkening in puddles while keeping tactile aggregate asphalt outside
        diffuseColor.rgb *= mix(1.0, 0.74, wetPuddle * 0.65);
        roughnessFactor = mix(clamp(roughnessFactor, 0.46, 0.78), 0.18, wetPuddle * 0.85);
        `,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `
        #include <normal_fragment_maps>
        // Preserve subtle asphalt grain outside puddles; smooth out under standing water
        normal = normalize(mix(normal, nonPerturbedNormal, 0.14 + wetPuddle * 0.74));
        `,
      )
      .replace(
        '#include <clearcoat_normal_fragment_maps>',
        `
        #include <clearcoat_normal_fragment_maps>
        #ifdef USE_CLEARCOAT
          vec2 rippleGrad = rainRippleGrad(vWetWorldPos.xz, uTime);
          clearcoatNormal = normalize(clearcoatNormal + (vWetViewX * rippleGrad.x + vWetViewZ * rippleGrad.y) * wetPuddle);
        #endif
        `,
      )
      .replace(
        '#include <lights_physical_fragment>',
        `
        #include <lights_physical_fragment>
        #ifdef USE_CLEARCOAT
          material.clearcoat = mix(0.10, 0.56, wetPuddle);
          material.clearcoatRoughness = mix(0.42, 0.14, wetPuddle);
        #endif
        `,
      )
      .replace(
        '#include <opaque_fragment>',
        `
        {
          // Local coordinate frame relative to hero player car for wet ground light reflections
          vec2 relXZ = vWetWorldPos.xz - uPlayerPos.xz;
          vec2 fwd = length(uPlayerForward) > 0.0001 ? normalize(uPlayerForward) : vec2(0.0, 1.0);
          vec2 rightDir = vec2(-fwd.y, fwd.x);
          float along = dot(relXZ, fwd);
          float across = dot(relXZ, rightDir);
          float heightMask = 1.0 - smoothstep(1.2, 4.5, abs(vWetWorldPos.y - uPlayerPos.y));

          vec3 dynamicRoadGlow = vec3(0.0);

          if (heightMask > 0.01) {
            float puddleBoost = mix(0.85, 1.48, wetPuddle);

            // Wet crimson taillight + brake streak trailing behind player
            float rearMask = smoothstep(-0.8, -2.5, along) * (1.0 - smoothstep(-5.5, -20.0, along));
            float tailLanes = exp(-pow((abs(across) - 0.56) * 2.1, 2.0)) + exp(-pow(across * 1.15, 2.0)) * 0.45;
            float brakeMult = mix(0.48, 1.45, clamp(uBraking, 0.0, 1.0));
            vec3 tailReflect = vec3(0.95, 0.10, 0.05) * rearMask * tailLanes * brakeMult * 0.44 * puddleBoost;

            // Nitrous electric cyan afterburner sheen on wet asphalt
            float nitroWake = exp(-pow(across * 1.35, 2.0)) * smoothstep(-1.0, -3.0, along) * (1.0 - smoothstep(-5.0, -16.0, along));
            vec3 nitroReflect = vec3(0.14, 0.78, 1.15) * nitroWake * uNitro * 0.65 * puddleBoost;

            // Forward headlight illumination ahead of hero car on wet tarmac
            float fwdCone = smoothstep(1.2, 4.5, along) * (1.0 - smoothstep(14.0, 46.0, along));
            float headSpread = exp(-pow(across / (1.45 + max(0.0, along) * 0.14), 2.0));
            vec3 headReflect = vec3(0.85, 0.92, 1.05) * fwdCone * headSpread * 0.25 * mix(0.95, 1.25, wetPuddle);

            dynamicRoadGlow += (tailReflect + nitroReflect + headReflect) * heightMask;
          }

          outgoingLight += dynamicRoadGlow;
        }
        #include <opaque_fragment>
        `,
      );
  };

  return mat;
}
