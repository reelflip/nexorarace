import * as THREE from 'three';

const MAX_RAIN_DROPS = 540;
const BOX_W = 40;
const BOX_H = 20;
const BOX_D = 46;

interface RainDrop {
  rx: number;
  ry: number;
  rz: number;
  speed: number;
  streakLen: number;
}

/**
 * GPU-instanced falling night rain streaks tracking a wrapping volume around the camera.
 * Uses 1 draw call, dynamic camera-facing streak billboarding, and zero per-frame allocations.
 */
export class RainWeatherSystem {
  public readonly mesh: THREE.InstancedMesh;
  private readonly geometry: THREE.PlaneGeometry;
  private readonly material: THREE.ShaderMaterial;
  private readonly metaAttr: THREE.InstancedBufferAttribute;
  private readonly metaArray: Float32Array;
  private readonly drops: RainDrop[] = [];
  private intensity = 1.0;

  constructor(fogColor: THREE.Color, fogDensity: number) {
    this.geometry = new THREE.PlaneGeometry(0.02, 1.0);
    this.metaArray = new Float32Array(MAX_RAIN_DROPS * 4);
    this.metaAttr = new THREE.InstancedBufferAttribute(this.metaArray, 4);
    this.metaAttr.setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('aMeta', this.metaAttr);

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uFogColor: { value: fogColor.clone() },
        uFogDensity: { value: fogDensity },
        uGlobalAlpha: { value: 0.52 },
        uSlantX: { value: -0.14 },
        uSlantZ: { value: -0.1 },
      },
      vertexShader: /* glsl */ `
        attribute vec4 aMeta; // x=streakLen, y=opacity, z=unused, w=unused
        uniform float uSlantX;
        uniform float uSlantZ;
        varying vec2 vUv;
        varying float vOpacity;
        varying float vFogDepth;

        void main() {
          vUv = uv;
          vOpacity = aMeta.y;

          if (vOpacity <= 0.002) {
            gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
            vFogDepth = 0.0;
            return;
          }

          vec3 worldCenter = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          vec3 streakDir = normalize(vec3(uSlantX, -1.0, uSlantZ));
          vec3 toCam = normalize(cameraPosition - worldCenter);
          vec3 sideDir = normalize(cross(streakDir, toCam));
          if (length(sideDir) < 0.001) {
            sideDir = vec3(1.0, 0.0, 0.0);
          }

          vec3 worldPos = worldCenter
            + sideDir * position.x
            + streakDir * (position.y * aMeta.x);

          vec4 mvPos = viewMatrix * vec4(worldPos, 1.0);
          vFogDepth = -mvPos.z;
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        uniform float uGlobalAlpha;
        varying vec2 vUv;
        varying float vOpacity;
        varying float vFogDepth;

        void main() {
          float edgeX = 1.0 - abs(vUv.x * 2.0 - 1.0);
          float edgeY = sin(vUv.y * 3.14159265);
          float distFade = smoothstep(42.0, 6.0, vFogDepth) * smoothstep(0.6, 2.4, vFogDepth);
          float alpha = edgeX * edgeY * vOpacity * uGlobalAlpha * distFade;
          if (alpha <= 0.004) discard;

          vec3 rainCol = mix(vec3(0.70, 0.85, 1.0), vec3(0.92, 0.96, 1.0), edgeY);
          float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
          rainCol = mix(rainCol, uFogColor, clamp(fogFactor * 0.7, 0.0, 1.0));

          gl_FragColor = vec4(rainCol, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, MAX_RAIN_DROPS);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;

    const identity = new THREE.Matrix4();
    for (let i = 0; i < MAX_RAIN_DROPS; i++) {
      this.mesh.setMatrixAt(i, identity);
      this.drops.push({
        rx: (Math.random() - 0.5) * BOX_W,
        ry: (Math.random() - 0.5) * BOX_H,
        rz: (Math.random() - 0.5) * BOX_D,
        speed: 25 + Math.random() * 11,
        streakLen: 0.95 + Math.random() * 0.75,
      });
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  public setTargetIntensity(target: number, dt: number): void {
    this.intensity += (target - this.intensity) * Math.min(1, dt * 8);
    this.material.uniforms.uGlobalAlpha.value = 0.5 * Math.max(0, Math.min(1, this.intensity));
    this.mesh.visible = this.intensity > 0.02;
  }

  public update(
    dt: number,
    focusX: number,
    focusY: number,
    focusZ: number,
    carVx: number,
    carVz: number,
    speedMs: number,
  ): void {
    if (!this.mesh.visible) return;

    const matArr = this.mesh.instanceMatrix.array as Float32Array;
    const speedFactor = Math.min(1.6, Math.abs(speedMs) / 55);
    // Subtle streak slant from wind + apparent camera speed
    const slantX = -0.14 - Math.max(-0.45, Math.min(0.45, carVx * 0.012));
    const slantZ = -0.1 - Math.max(-0.45, Math.min(0.45, carVz * 0.012));
    this.material.uniforms.uSlantX.value = slantX;
    this.material.uniforms.uSlantZ.value = slantZ;

    const halfW = BOX_W * 0.5;
    const halfH = BOX_H * 0.5;
    const halfD = BOX_D * 0.5;

    for (let i = 0; i < MAX_RAIN_DROPS; i++) {
      const d = this.drops[i];
      d.ry -= d.speed * dt;
      d.rx += slantX * d.speed * 0.12 * dt;
      d.rz += slantZ * d.speed * 0.12 * dt;

      // Wrap relative offsets cleanly around moving camera/car volume
      let relX = d.rx - focusX;
      let relY = d.ry - (focusY + 4.5);
      let relZ = d.rz - focusZ;

      relX = ((((relX + halfW) % BOX_W) + BOX_W) % BOX_W) - halfW;
      relY = ((((relY + halfH) % BOX_H) + BOX_H) % BOX_H) - halfH;
      relZ = ((((relZ + halfD) % BOX_D) + BOX_D) % BOX_D) - halfD;

      d.rx = focusX + relX;
      d.ry = focusY + 4.5 + relY;
      d.rz = focusZ + relZ;

      const matOffset = i * 16;
      matArr[matOffset + 12] = d.rx;
      matArr[matOffset + 13] = d.ry;
      matArr[matOffset + 14] = d.rz;

      const metaBase = i * 4;
      this.metaArray[metaBase] = d.streakLen * (1 + speedFactor * 0.48);
      this.metaArray[metaBase + 1] = 0.55 + (i % 5) * 0.09;
    }

    this.mesh.instanceMatrix.needsUpdate = true;
    this.metaAttr.needsUpdate = true;
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
