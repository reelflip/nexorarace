import * as THREE from 'three';

/**
 * Generates a procedural Night-City HDR-like PMREM environment map containing
 * dark stormy indigo sky, dark asphalt nadir, warm sodium-amber overhead
 * streetlamp strips, and vivid urban neon signage bars so car clearcoat and
 * wet road puddles reflect rich metropolitan night lights instead of flat
 * white studio boxes.
 */
export function createNightCityEnvironment(
  renderer: THREE.WebGLRenderer,
): THREE.WebGLRenderTarget {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x050811);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Gradient sky hemisphere dome (deep midnight top -> hazy blue-violet horizon)
  const skyGeo = trackGeo(new THREE.SphereGeometry(60, 24, 16));
  const skyMat = trackMat(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: /* glsl */ `
        varying vec3 vPos;
        void main() {
          vPos = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vPos;
        void main() {
          float h = vPos.y;
          vec3 zenith = vec3(0.018, 0.028, 0.068);
          vec3 midSky = vec3(0.065, 0.105, 0.215);
          vec3 horizonGlow = vec3(0.24, 0.16, 0.18);
          vec3 ground = vec3(0.02, 0.024, 0.036);

          vec3 col = mix(ground, horizonGlow, smoothstep(-0.12, 0.04, h));
          col = mix(col, midSky, smoothstep(0.04, 0.28, h));
          col = mix(col, zenith, smoothstep(0.28, 0.85, h));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
  );
  envScene.add(new THREE.Mesh(skyGeo, skyMat));

  // Warm overhead sodium-amber streetlamp light bars along left/right lanes
  const lampStripGeo = trackGeo(new THREE.BoxGeometry(1.4, 0.65, 8.5));
  const warmAmberMat = trackMat(
    new THREE.MeshBasicMaterial({ color: new THREE.Color(4.5, 2.55, 0.95) }),
  );
  const coolWhiteMat = trackMat(
    new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 3.8, 4.6) }),
  );

  for (let i = -3; i <= 3; i++) {
    const z = i * 14;
    [-11, 11].forEach((x, sideIdx) => {
      const strip = new THREE.Mesh(
        lampStripGeo,
        (i + sideIdx) % 3 === 0 ? coolWhiteMat : warmAmberMat,
      );
      strip.position.set(x, 10.5, z);
      envScene.add(strip);
    });
  }

  // Vibrant metropolitan vertical neon signage panels flanking the street canyon
  const signGeo = trackGeo(new THREE.PlaneGeometry(3.2, 13.0));
  const neonColors = [
    new THREE.Color(0.45, 2.7, 3.8), // Electric cyan
    new THREE.Color(3.8, 0.55, 1.15), // Tokyo crimson/magenta
    new THREE.Color(3.6, 2.1, 0.55), // Warm gold/amber
    new THREE.Color(0.45, 2.8, 1.85), // Emerald mint
    new THREE.Color(2.6, 2.9, 3.6), // Crisp xenon white
  ];

  const neonMats = neonColors.map((col) =>
    trackMat(new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide })),
  );

  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2;
    const radius = 24 + (i % 3) * 6;
    const panel = new THREE.Mesh(signGeo, neonMats[i % neonMats.length]);
    panel.position.set(Math.cos(angle) * radius, 7.5 + (i % 4) * 3.8, Math.sin(angle) * radius);
    panel.lookAt(0, panel.position.y, 0);
    envScene.add(panel);
  }

  // Horizon warm city glow band & overhead gantry accent bar
  const gantryBarGeo = trackGeo(new THREE.BoxGeometry(18, 0.85, 1.1));
  const gantryBarMat = trackMat(
    new THREE.MeshBasicMaterial({ color: new THREE.Color(4.0, 1.7, 0.45) }),
  );
  [-22, 22].forEach((z) => {
    const bar = new THREE.Mesh(gantryBarGeo, gantryBarMat);
    bar.position.set(0, 9.2, z);
    envScene.add(bar);
  });

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTarget = pmrem.fromScene(envScene, 0.035);
  pmrem.dispose();
  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => m.dispose());

  return envTarget;
}
