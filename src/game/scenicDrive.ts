import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { EffectiveCarSpecs, InputState, ScenicBiome, ScenicTimeOfDay } from './types';

const SEGMENT_LEN = 24;
const SEGMENT_COUNT = 34; // 816m active endless scenic corridor
const Z_ROWS = 6; // 4m longitudinal mesh resolution for crisp cliffside shoulders & bends
const ROAD_HALF_WIDTH = 5.2;

// Tightly graded cross-section X offsets around road centerline
const TERRAIN_OFFSETS_X: number[] = [
  -440, -330, -240, -170, -120, -82, -56, -38, -25, -17, -11.5, -8.2, -6.2, -5.5,
  0,
  5.5, 6.2, 8.2, 11.5, 17, 25, 38, 56, 82, 120, 170, 240, 330, 440,
];
const GRID_COLS = TERRAIN_OFFSETS_X.length - 1;

const PINE_SLOTS_PER_CHUNK = 28;
const BROAD_SLOTS_PER_CHUNK = 16;
const CACTUS_SLOTS_PER_CHUNK = 16;
const ROCK_SLOTS_PER_CHUNK = 8;
const GRASS_SLOTS_PER_CHUNK = 68;
const BUSH_SLOTS_PER_CHUNK = 10;
const BOLLARD_SLOTS_PER_CHUNK = 2;
const GUARD_POSTS_PER_CHUNK = 8; // 4 per side * 2
const GUARD_RAILS_PER_CHUNK = 6; // 3 spans per side * 2

export interface ScenicStepResult {
  distanceKm: number;
  speedMs: number;
  offroad: boolean;
  cruiseControl: boolean;
  biome: ScenicBiome;
  timeOfDay: ScenicTimeOfDay;
  eventBanner: string | null;
  skidIntensity: number;
  smokeIntensity: number;
  nitroRatio: number;
  nitroActive: boolean;
  collisionImpact: number;
}

export interface ScenicAtmosphere {
  skyTopHex: number;
  skyMidHex: number;
  skyHorizonHex: number;
  fogHex: number;
  fogDensity: number;
  dirLightHex: number;
  dirLightIntensity: number;
  fillLightHex: number;
  fillLightIntensity: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
  sunElevation: number;
  sunAzimuth: number;
  sunColorHex: number;
  starIntensity: number;
  headlightsOn: boolean;
}

function hexToLinearTuple(hex: number): [number, number, number] {
  const c = new THREE.Color(hex); // THREE.Color converts sRGB hex -> linear RGB automatically
  return [c.r, c.g, c.b];
}

interface BiomePalette {
  grassNear: [number, number, number];
  grassSunlit: [number, number, number];
  hillFar: [number, number, number];
  valleyFloor: [number, number, number];
  rockStrataHex: number;
  shoulderHex: [number, number, number];
  pineShades: number[];
  broadShades: number[];
  grassShades: number[];
  bushShades: number[];
  cactusShades: number[];
  trunkHex: number;
  rockHex: number;
  waterHex: number;
  ridgeHex: number;
}

const BIOME_PALETTES: Record<ScenicBiome, BiomePalette> = {
  alpine: {
    grassNear: hexToLinearTuple(0x4f6126),
    grassSunlit: hexToLinearTuple(0x697831),
    hillFar: hexToLinearTuple(0x435733),
    valleyFloor: hexToLinearTuple(0x4d684c),
    rockStrataHex: 0x524638,
    shoulderHex: hexToLinearTuple(0x525731),
    pineShades: [0xcad9c5, 0xd8e4d2, 0xb8ccb4, 0xe2ebd9, 0xc2d4be],
    broadShades: [0xcfe0b6, 0xdbe6bd, 0xc3d4aa, 0xe4ecc5],
    grassShades: [0x828b45, 0x6f7b38, 0x919850, 0x636f32],
    bushShades: [0xd4e2c2, 0xc4d6b2, 0xe0ebd0],
    cactusShades: [0x4d7c0f],
    trunkHex: 0x685240,
    rockHex: 0x736c63,
    waterHex: 0x165e7e,
    ridgeHex: 0x56748f,
  },
  canyon: {
    grassNear: hexToLinearTuple(0x9a5934),
    grassSunlit: hexToLinearTuple(0xb87040),
    hillFar: hexToLinearTuple(0xa15c36),
    valleyFloor: hexToLinearTuple(0xad6d42),
    rockStrataHex: 0x7a341c,
    shoulderHex: hexToLinearTuple(0x825438),
    pineShades: [0xb4c788, 0xc4d498],
    broadShades: [0xc5c086, 0xd1ca92, 0xb5b37c],
    grassShades: [0x9e8449, 0x8d703b, 0xaa9257],
    bushShades: [0xc6cb8d, 0xd2d49a],
    cactusShades: [0x588c14, 0x679c1d, 0x4b7812, 0x71a629],
    trunkHex: 0x6b4e38,
    rockHex: 0x9c4d29,
    waterHex: 0x166485,
    ridgeHex: 0x85492e,
  },
  coast: {
    grassNear: hexToLinearTuple(0x4c6628),
    grassSunlit: hexToLinearTuple(0x647a32),
    hillFar: hexToLinearTuple(0x4b6844),
    valleyFloor: hexToLinearTuple(0x567554),
    rockStrataHex: 0x5c554b,
    shoulderHex: hexToLinearTuple(0x66654a),
    pineShades: [0xc6dbc4, 0xd2e4cf, 0xdcebd8, 0xbad0b8],
    broadShades: [0xc8deb2, 0xd5e6be, 0xdfebc8],
    grassShades: [0x828c47, 0x707b3a, 0x939a54],
    bushShades: [0xcbe0bd, 0xd7e8cb],
    cactusShades: [0x4d7c0f],
    trunkHex: 0x684e3b,
    rockHex: 0x7a746b,
    waterHex: 0x1c698c,
    ridgeHex: 0x4f7185,
  },
};

export function getScenicAtmosphere(
  biome: ScenicBiome,
  timeOfDay: ScenicTimeOfDay,
): ScenicAtmosphere {
  if (timeOfDay === 'night') {
    return {
      skyTopHex: 0x050a18,
      skyMidHex: 0x0e1a36,
      skyHorizonHex: biome === 'canyon' ? 0x271c38 : 0x1b2f52,
      fogHex: biome === 'canyon' ? 0x211a30 : 0x182b4c,
      fogDensity: 0.00185,
      dirLightHex: 0xb9d6ff,
      dirLightIntensity: 1.05,
      fillLightHex: 0x4b6ca1,
      fillLightIntensity: 0.62,
      hemiSkyHex: 0x4f74ae,
      hemiGroundHex: 0x121b2b,
      hemiIntensity: 0.7,
      sunElevation: 0.38,
      sunAzimuth: 0.24,
      sunColorHex: 0xe6f0ff,
      starIntensity: 1.0,
      headlightsOn: true,
    };
  }

  if (timeOfDay === 'day') {
    return {
      skyTopHex: biome === 'canyon' ? 0x3b6da8 : 0x3f679c,
      skyMidHex: biome === 'canyon' ? 0x7ca2c9 : 0x638dba,
      skyHorizonHex: biome === 'canyon' ? 0xd9c2aa : 0x93b4d4,
      fogHex: biome === 'canyon' ? 0xd2bca5 : 0x8aaece,
      fogDensity: 0.00175,
      dirLightHex: 0xfff6e5,
      dirLightIntensity: 1.72,
      fillLightHex: 0x8bb4de,
      fillLightIntensity: 0.62,
      hemiSkyHex: 0x9ec4e8,
      hemiGroundHex: biome === 'canyon' ? 0x693b24 : 0x384523,
      hemiIntensity: 0.78,
      sunElevation: 0.58,
      sunAzimuth: -0.45,
      sunColorHex: 0xfff9ea,
      starIntensity: 0.0,
      headlightsOn: false,
    };
  }

  // Warm Golden Hour dusk
  return {
    skyTopHex: biome === 'canyon' ? 0x2e1a47 : 0x253b6b,
    skyMidHex: biome === 'canyon' ? 0x8b3a59 : 0x6d6188,
    skyHorizonHex: biome === 'canyon' ? 0xf68443 : 0xf2a163,
    fogHex: biome === 'canyon' ? 0xd47d4f : 0xcf946c,
    fogDensity: 0.00155,
    dirLightHex: 0xffba73,
    dirLightIntensity: 1.75,
    fillLightHex: 0x86a8ff,
    fillLightIntensity: 0.64,
    hemiSkyHex: 0xfdba74,
    hemiGroundHex: biome === 'canyon' ? 0x4d2517 : 0x2a3c28,
    hemiIntensity: 0.76,
    sunElevation: 0.17,
    sunAzimuth: 0.22,
    sunColorHex: 0xffd28e,
    starIntensity: 0.08,
    headlightsOn: false,
  };
}

function hash1(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function hash2(ix: number, iz: number): number {
  const s = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function noise1(x: number): number {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  const a = hash1(i);
  const b = hash1(i + 1);
  return (a + (b - a) * u) * 2 - 1;
}

function fbm1(x: number): number {
  return noise1(x) * 0.62 + noise1(x * 2.07 + 13.7) * 0.28 + noise1(x * 4.19 + 41.3) * 0.1;
}

function noise2(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  const v = a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
  return v * 2 - 1;
}

function fbm2(x: number, z: number): number {
  return (
    noise2(x, z) * 0.58 +
    noise2(x * 2.03 + 17.3, z * 2.03 - 9.1) * 0.28 +
    noise2(x * 4.11 - 23.4, z * 4.11 + 31.7) * 0.14
  );
}

function colorizePlaneAo(geo: THREE.BufferGeometry, innerShade: number, outerShade: number): void {
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const r = Math.hypot(pos.getX(i), pos.getZ(i));
    const y = pos.getY(i);
    const t = THREE.MathUtils.clamp(r * 0.35 + y * 0.12, 0, 1);
    const s = THREE.MathUtils.lerp(innerShade, outerShade, t);
    col[i * 3] = s;
    col[i * 3 + 1] = s;
    col[i * 3 + 2] = s;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
}

interface ObstacleCollider {
  x: number;
  z: number;
  radius: number;
  kind: 'tree' | 'rock' | 'cactus' | 'bollard';
}

interface ScenicChunk {
  index: number;
  zStart: number;
  group: THREE.Group;
  terrainMesh: THREE.Mesh;
  terrainGeo: THREE.BufferGeometry;
  roadMesh: THREE.Mesh;
  roadGeo: THREE.BufferGeometry;
  colliders: ObstacleCollider[];
  hasGuardrailLeft: boolean;
  hasGuardrailRight: boolean;
}

export class ScenicDriveWorld {
  public readonly group = new THREE.Group();
  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];
  private localTextures: THREE.Texture[] = [];

  private chunks: ScenicChunk[] = [];
  private skyMesh!: THREE.Mesh;
  private skyShaderMat!: THREE.ShaderMaterial;
  private ridgeMesh!: THREE.Mesh;
  private ridgeMat!: THREE.MeshStandardMaterial;
  private cloudGroup!: THREE.Group;
  private cloudMat!: THREE.MeshBasicMaterial;
  private oceanMesh!: THREE.Mesh;

  private roadMat!: THREE.MeshStandardMaterial;
  private terrainMat!: THREE.MeshStandardMaterial;
  private terrainDetailTex!: THREE.CanvasTexture;
  private terrainUniforms = {
    uDetailTex: { value: null as THREE.Texture | null },
    uRockColor: { value: new THREE.Color(0x524638) },
    uValleyFogColor: { value: new THREE.Color(0x8aaece) },
    uRoadRefY: { value: 18.0 },
  };
  private waterMat!: THREE.MeshStandardMaterial;
  private pineCrownMat!: THREE.MeshStandardMaterial;
  private broadCrownMat!: THREE.MeshStandardMaterial;
  private grassTuftMat!: THREE.MeshStandardMaterial;
  private bushMat!: THREE.MeshStandardMaterial;
  private cactusMat!: THREE.MeshStandardMaterial;
  private trunkMat!: THREE.MeshStandardMaterial;
  private rockMat!: THREE.MeshStandardMaterial;
  private treeAoMat!: THREE.MeshBasicMaterial;
  private bollardMat!: THREE.MeshStandardMaterial;
  private guardPostMat!: THREE.MeshStandardMaterial;
  private guardRailMat!: THREE.MeshStandardMaterial;

  // Instanced meshes
  private pineTrunkInst!: THREE.InstancedMesh;
  private pineCrownInst!: THREE.InstancedMesh;
  private broadTrunkInst!: THREE.InstancedMesh;
  private broadCrownInst!: THREE.InstancedMesh;
  private grassTuftInst!: THREE.InstancedMesh;
  private bushInst!: THREE.InstancedMesh;
  private cactusInst!: THREE.InstancedMesh;
  private rockInst!: THREE.InstancedMesh;
  private treeAoInst!: THREE.InstancedMesh;
  private bollardInst!: THREE.InstancedMesh;
  private guardPostInst!: THREE.InstancedMesh;
  private guardRailInst!: THREE.InstancedMesh;

  private readonly tmpObj = new THREE.Object3D();
  private readonly tmpColor = new THREE.Color();
  private readonly sunDirVec = new THREE.Vector3(-0.35, 0.55, 0.76).normalize();
  private readonly maxAnisotropy: number;

  public biome: ScenicBiome = 'alpine';
  public timeOfDay: ScenicTimeOfDay = 'day';

  public playerX = 2.0;
  public playerY = 0;
  public playerZ = 0;
  public playerHeading = 0;
  public playerSpeed = 0;
  public steerVisual = 0;
  public wheelSpinAngle = 0;
  public chassisPitch = 0;
  public chassisRoll = 0;
  public chassisHeave = 0;
  private chassisHeaveVel = 0;
  public wheelTravel: [number, number, number, number] = [0, 0, 0, 0];
  public roadPitch = 0;
  public braking = false;
  public drifting = false;

  public nitroAmount = 100;
  public nitroCapacity = 100;
  public nitroActive = false;
  public cruiseControl = false;
  public offroad = false;

  private distanceMeters = 0;
  private nextMilestoneKm = 1;
  private worldClock = 0;
  private oceanTimeUniform = { value: 0 };

  constructor(_glowHaloTexture?: THREE.Texture, maxAnisotropy = 4) {
    this.maxAnisotropy = Math.max(1, maxAnisotropy);
    this.buildMaterials();
    this.buildSkyAndClouds();
    this.buildHorizonRidges();
    this.buildInstancedPools();
    this.buildChunks();
    this.setBiomeAndTime('alpine', 'day');
    this.reset(false);
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  private createScenicRoadTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#5f5d59';
    ctx.fillRect(0, 0, 512, 512);

    let seed = 4321;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < 28000; i++) {
      const v = 72 + Math.floor(rand() * 38);
      ctx.fillStyle = `rgb(${v + 2}, ${v}, ${v - 2})`;
      ctx.fillRect(rand() * 512, rand() * 512, 2, 2);
    }

    [138, 374].forEach((tx) => {
      const g = ctx.createLinearGradient(tx - 46, 0, tx + 46, 0);
      g.addColorStop(0, 'rgba(34, 33, 31, 0)');
      g.addColorStop(0.5, 'rgba(34, 33, 31, 0.25)');
      g.addColorStop(1, 'rgba(34, 33, 31, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(tx - 46, 0, 92, 512);
    });

    ctx.fillStyle = '#e5e7eb';
    ctx.fillRect(14, 0, 8, 512);
    ctx.fillRect(490, 0, 8, 512);

    ctx.fillStyle = '#eceef0';
    for (let y = 14; y < 512; y += 170) {
      ctx.fillRect(251, y, 10, 74);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 2);
    tex.anisotropy = this.maxAnisotropy;
    tex.needsUpdate = true;
    this.localTextures.push(tex);
    return tex;
  }

  private createTerrainDetailTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;
    const img = ctx.createImageData(512, 512);
    const data = img.data;

    for (let y = 0; y < 512; y++) {
      for (let x = 0; x < 512; x++) {
        const u = (x / 512) * Math.PI * 2;
        const v = (y / 512) * Math.PI * 2;
        const nx = Math.cos(u) * 2.4;
        const ny = Math.sin(u) * 2.4;
        const nz = Math.cos(v) * 2.4;
        const nw = Math.sin(v) * 2.4;

        const rockMacro = fbm2(nx * 2.2 + nz * 1.5, ny * 2.2 + nw * 1.5) * 0.5 + 0.5;
        const rockVeins = Math.abs(fbm2(nx * 5.8 - nw * 2.2, ny * 5.8 + nz * 2.2));
        const bladeGrain = hash2(x * 1.13, y * 1.71);
        const clumpNoise = fbm2(nx * 3.8 + ny * 1.1, nz * 3.8 - nw * 1.1) * 0.5 + 0.5;

        const idx = (y * 512 + x) * 4;
        data[idx] = Math.round(
          THREE.MathUtils.clamp(rockMacro * 0.55 + (1 - rockVeins) * 0.35 + bladeGrain * 0.1, 0, 1) * 255,
        );
        data[idx + 1] = Math.round(
          THREE.MathUtils.clamp(0.28 + clumpNoise * 0.42 + bladeGrain * 0.3, 0, 1) * 255,
        );
        data[idx + 2] = Math.round(
          THREE.MathUtils.clamp(rockVeins * 0.6 + bladeGrain * 0.4, 0, 1) * 255,
        );
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = this.maxAnisotropy;
    tex.needsUpdate = true;
    this.localTextures.push(tex);
    return tex;
  }

  private createBarkTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#4e3b2b';
    ctx.fillRect(0, 0, 128, 256);

    let seed = 9182;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < 420; i++) {
      const x = rand() * 128;
      const y = rand() * 256;
      const h = 14 + rand() * 38;
      const w = 1.5 + rand() * 3;
      const v = Math.floor(38 + rand() * 44);
      ctx.fillStyle = `rgba(${v + 12}, ${v}, ${Math.floor(v * 0.72)}, 0.55)`;
      ctx.fillRect(x, y, w, h);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = this.maxAnisotropy;
    tex.needsUpdate = true;
    this.localTextures.push(tex);
    return tex;
  }

  private createRockTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#736c63';
    ctx.fillRect(0, 0, 256, 256);

    let seed = 6611;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < 5000; i++) {
      const v = 72 + Math.floor(rand() * 68);
      ctx.fillStyle = `rgba(${v + 4}, ${v}, ${v - 5}, 0.45)`;
      ctx.fillRect(rand() * 256, rand() * 256, 2 + rand() * 4, 2 + rand() * 4);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.needsUpdate = true;
    this.localTextures.push(tex);
    return tex;
  }

  // Painted organic pine/spruce bough & needle alpha-cutout card texture
  private createPineBranchTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, 512, 512);

    let seed = 31415;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    // Woody dark brown twig backbone from bottom-center upward
    const drawTwig = (x1: number, y1: number, x2: number, y2: number, lw: number) => {
      ctx.strokeStyle = '#3b2c1e';
      ctx.lineWidth = lw;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      // Radiating pine needles along twig
      const steps = Math.max(8, Math.floor(Math.hypot(x2 - x1, y2 - y1) / 5.5));
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const px = THREE.MathUtils.lerp(x1, x2, t);
        const py = THREE.MathUtils.lerp(y1, y2, t);
        const ang = Math.atan2(y2 - y1, x2 - x1);
        for (let n = 0; n < 7; n++) {
          const side = n % 2 === 0 ? -1 : 1;
          const nAng = ang + side * (0.45 + rand() * 0.72) + (rand() - 0.5) * 0.25;
          const nLen = (15 + rand() * 20) * (1.1 - t * 0.35);
          const nx = px + Math.cos(nAng) * nLen;
          const ny = py + Math.sin(nAng) * nLen;

          const r = 24 + Math.floor(rand() * 24 + t * 14);
          const g = 58 + Math.floor(rand() * 38 + t * 24);
          const b = 34 + Math.floor(rand() * 22);
          ctx.strokeStyle = `rgb(${r}, ${g}, ${b})`;
          ctx.lineWidth = 2.2 + rand() * 1.4;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(nx, ny);
          ctx.stroke();
        }
      }
    };

    drawTwig(256, 480, 256, 54, 7);
    const branches = [
      [256, 420, 82, 345],
      [256, 415, 430, 340],
      [256, 355, 72, 268],
      [256, 350, 440, 262],
      [256, 285, 96, 195],
      [256, 280, 416, 192],
      [256, 215, 130, 132],
      [256, 210, 382, 128],
      [256, 148, 168, 84],
      [256, 146, 344, 82],
      [256, 98, 205, 48],
      [256, 96, 307, 48],
    ];
    for (const [x1, y1, x2, y2] of branches) {
      drawTwig(x1, y1, x2, y2, 4);
      // Secondary sub-twigs
      const mx = (x1 + x2) * 0.55;
      const my = (y1 + y2) * 0.55;
      drawTwig(mx, my, x2 + (rand() - 0.5) * 44, y2 - 22 - rand() * 28, 2.4);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAnisotropy;
    tex.needsUpdate = true;
    this.localTextures.push(tex);
    return tex;
  }

  // Painted organic deciduous leaf-cluster alpha-cutout card texture
  private createLeafClusterTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, 512, 512);

    let seed = 8821;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    // Subtle interior twigs
    ctx.strokeStyle = '#3f2f21';
    ctx.lineWidth = 4;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + rand() * 0.3;
      ctx.beginPath();
      ctx.moveTo(256, 270);
      ctx.lineTo(256 + Math.cos(a) * 145, 250 + Math.sin(a) * 145);
      ctx.stroke();
    }

    // 320 individual crisp oak/birch leaves clustered organically with air gaps
    for (let i = 0; i < 320; i++) {
      const lobe = i % 5;
      const lobeCenters = [
        [256, 238, 128],
        [168, 255, 94],
        [344, 255, 94],
        [208, 152, 88],
        [308, 155, 88],
      ];
      const [cx, cy, rad] = lobeCenters[lobe];
      const ang = rand() * Math.PI * 2;
      const r = Math.pow(rand(), 0.68) * rad;
      const lx = cx + Math.cos(ang) * r;
      const ly = cy + Math.sin(ang) * r;
      const leafRot = rand() * Math.PI * 2;
      const leafLen = 15 + rand() * 14;
      const leafW = 8 + rand() * 7;

      const distNorm = r / rad;
      const brightBoost = (1 - distNorm * 0.4) * (0.75 + rand() * 0.45);
      const red = Math.round(THREE.MathUtils.clamp((54 + rand() * 26) * brightBoost, 24, 150));
      const grn = Math.round(THREE.MathUtils.clamp((88 + rand() * 34) * brightBoost, 40, 178));
      const blu = Math.round(THREE.MathUtils.clamp((32 + rand() * 16) * brightBoost, 16, 90));

      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(leafRot);
      ctx.fillStyle = `rgb(${red}, ${grn}, ${blu})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, leafLen, leafW, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAnisotropy;
    tex.needsUpdate = true;
    this.localTextures.push(tex);
    return tex;
  }

  // Leafy wildflower shrub texture matching roadside bushes in Slow Roads screenshot
  private createBushTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, 256, 256);

    let seed = 4519;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < 180; i++) {
      const ang = rand() * Math.PI * 2;
      const r = Math.pow(rand(), 0.7) * 92;
      const lx = 128 + Math.cos(ang) * r;
      const ly = 148 + Math.sin(ang) * r * 0.78 - r * 0.14;
      const red = 46 + Math.floor(rand() * 32);
      const grn = 76 + Math.floor(rand() * 44);
      const blu = 28 + Math.floor(rand() * 20);
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(rand() * Math.PI * 2);
      ctx.fillStyle = `rgb(${red}, ${grn}, ${blu})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, 10 + rand() * 8, 6 + rand() * 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Tiny white wildflower blossoms
    for (let i = 0; i < 24; i++) {
      const ang = rand() * Math.PI * 2;
      const r = rand() * 76;
      const fx = 128 + Math.cos(ang) * r;
      const fy = 134 + Math.sin(ang) * r * 0.72;
      ctx.fillStyle = '#f1f5f9';
      ctx.beginPath();
      ctx.arc(fx, fy, 2.2 + rand() * 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAnisotropy;
    tex.needsUpdate = true;
    this.localTextures.push(tex);
    return tex;
  }

  private createGrassTuftTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, 128, 128);

    let seed = 7711;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < 38; i++) {
      const bx = 18 + rand() * 92;
      const topX = bx + (rand() - 0.5) * 42;
      const topY = 10 + rand() * 48;
      const w = 2.8 + rand() * 2.6;
      const shade = Math.floor(178 + rand() * 70);
      ctx.fillStyle = `rgb(${shade}, ${shade + 6}, ${Math.floor(shade * 0.82)})`;
      ctx.beginPath();
      ctx.moveTo(bx - w * 0.5, 128);
      ctx.lineTo(bx + w * 0.5, 128);
      ctx.quadraticCurveTo((bx + topX) * 0.5 + (rand() - 0.5) * 6, (128 + topY) * 0.5, topX, topY);
      ctx.closePath();
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    this.localTextures.push(tex);
    return tex;
  }

  private createSoftAoTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
    g.addColorStop(0, 'rgba(8, 14, 10, 0.54)');
    g.addColorStop(0.55, 'rgba(10, 18, 12, 0.22)');
    g.addColorStop(1, 'rgba(10, 18, 12, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.localTextures.push(tex);
    return tex;
  }

  private createCloudTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    const puffs = [
      [75, 74, 46, 0.34],
      [124, 58, 54, 0.38],
      [172, 72, 44, 0.32],
      [105, 76, 38, 0.28],
      [152, 78, 36, 0.26],
    ];
    for (const [cx, cy, r, a] of puffs) {
      const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
      g.addColorStop(0, `rgba(255, 255, 255, ${a})`);
      g.addColorStop(0.6, `rgba(255, 255, 255, ${a * 0.45})`);
      g.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.localTextures.push(tex);
    return tex;
  }

  private createBollardTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 64, 128);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 18, 64, 24);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(14, 24, 36, 12);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.localTextures.push(tex);
    return tex;
  }

  private buildMaterials(): void {
    const roadTex = this.createScenicRoadTexture();
    this.roadMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: roadTex,
        roughness: 0.86,
        metalness: 0.03,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );

    this.terrainDetailTex = this.createTerrainDetailTexture();
    this.terrainUniforms.uDetailTex.value = this.terrainDetailTex;

    this.terrainMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.95,
        metalness: 0.01,
      }),
    );
    this.terrainMat.onBeforeCompile = (shader) => {
      shader.uniforms.uDetailTex = this.terrainUniforms.uDetailTex;
      shader.uniforms.uRockColor = this.terrainUniforms.uRockColor;
      shader.uniforms.uValleyFogColor = this.terrainUniforms.uValleyFogColor;
      shader.uniforms.uRoadRefY = this.terrainUniforms.uRoadRefY;

      shader.vertexShader =
        `varying vec3 vTerrainWorldPos;\nvarying vec3 vTerrainWorldNormal;\n` +
        shader.vertexShader.replace(
          '#include <worldpos_vertex>',
          `
          #include <worldpos_vertex>
          vTerrainWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
          vTerrainWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
          `,
        );

      shader.fragmentShader =
        `uniform sampler2D uDetailTex;\nuniform vec3 uRockColor;\nuniform vec3 uValleyFogColor;\nuniform float uRoadRefY;\nvarying vec3 vTerrainWorldPos;\nvarying vec3 vTerrainWorldNormal;\n` +
        shader.fragmentShader
          .replace(
            '#include <color_fragment>',
            `
            #include <color_fragment>
            vec4 dNear = texture2D(uDetailTex, vTerrainWorldPos.xz * 0.16);
            vec4 dMid = texture2D(uDetailTex, vTerrainWorldPos.xz * 0.032);
            float micro = dNear.g * 0.62 + dMid.g * 0.38;
            diffuseColor.rgb *= mix(0.68, 1.32, micro);

            // Crisp rocky cut-bank strata on steep hillsides
            float steep = clamp(1.0 - max(vTerrainWorldNormal.y, 0.0), 0.0, 1.0);
            float rockMask = smoothstep(0.06, 0.24, steep + (dNear.r - 0.5) * 0.18 + (dMid.r - 0.5) * 0.1);
            vec3 rockShade = uRockColor * mix(0.48, 1.45, dNear.r * 0.68 + dMid.b * 0.32);
            diffuseColor.rgb = mix(diffuseColor.rgb, rockShade, rockMask * 0.9);
            `,
          )
          .replace(
            '#include <dithering_fragment>',
            `
            float valleyDepth = clamp((uRoadRefY - 3.5 - vTerrainWorldPos.y) * 0.015, 0.0, 0.45);
            gl_FragColor.rgb = mix(gl_FragColor.rgb, uValleyFogColor, valleyDepth);
            #include <dithering_fragment>
            `,
          );
    };

    this.waterMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1c698c,
        roughness: 0.2,
        metalness: 0.45,
      }),
    );
    this.waterMat.onBeforeCompile = (shader) => {
      shader.uniforms.uOceanTime = this.oceanTimeUniform;
      shader.vertexShader =
        `uniform float uOceanTime;\n` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          transformed.y += sin(position.x * 0.08 + uOceanTime * 1.4) * 0.18 + cos(position.z * 0.06 - uOceanTime * 1.1) * 0.14;
          `,
        );
    };

    this.trunkMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.createBarkTexture(),
        color: 0xffffff,
        roughness: 0.94,
      }),
    );

    this.pineCrownMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.createPineBranchTexture(),
        color: 0xffffff,
        vertexColors: true,
        alphaTest: 0.34,
        side: THREE.DoubleSide,
        roughness: 0.88,
      }),
    );

    this.broadCrownMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.createLeafClusterTexture(),
        color: 0xffffff,
        vertexColors: true,
        alphaTest: 0.34,
        side: THREE.DoubleSide,
        roughness: 0.86,
      }),
    );

    this.grassTuftMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.createGrassTuftTexture(),
        color: 0xffffff,
        alphaTest: 0.36,
        side: THREE.DoubleSide,
        roughness: 0.9,
      }),
    );

    this.bushMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.createBushTexture(),
        color: 0xffffff,
        vertexColors: true,
        alphaTest: 0.34,
        side: THREE.DoubleSide,
        roughness: 0.88,
      }),
    );

    this.cactusMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        roughness: 0.82,
      }),
    );

    this.rockMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.createRockTexture(),
        color: 0xffffff,
        roughness: 0.95,
      }),
    );

    this.treeAoMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: this.createSoftAoTexture(),
        transparent: true,
        depthWrite: false,
        opacity: 0.72,
      }),
    );

    this.bollardMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.createBollardTexture(),
        roughness: 0.45,
      }),
    );

    this.guardPostMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3b4046,
        roughness: 0.62,
        metalness: 0.52,
      }),
    );

    this.guardRailMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xa2a9b0,
        roughness: 0.42,
        metalness: 0.62,
      }),
    );

    this.ridgeMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x56748f,
        roughness: 0.96,
        metalness: 0.02,
      }),
    );

    this.cloudMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: this.createCloudTexture(),
        color: 0xffffff,
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
  }

  private buildSkyAndClouds(): void {
    const skyGeo = this.trackGeo(new THREE.SphereGeometry(1180, 32, 20));
    this.skyShaderMat = this.trackMat(
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          uTopColor: { value: new THREE.Color(0x3f679c) },
          uMidColor: { value: new THREE.Color(0x638dba) },
          uHorizonColor: { value: new THREE.Color(0x93b4d4) },
          uSunDir: { value: this.sunDirVec.clone() },
          uSunColor: { value: new THREE.Color(0xfff9ea) },
          uStars: { value: 0.0 },
        },
        vertexShader: `
          varying vec3 vWorldDir;
          void main() {
            vWorldDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uTopColor;
          uniform vec3 uMidColor;
          uniform vec3 uHorizonColor;
          uniform vec3 uSunDir;
          uniform vec3 uSunColor;
          uniform float uStars;
          varying vec3 vWorldDir;

          float hashStar(vec3 p) {
            p = fract(p * vec3(443.897, 441.423, 437.195));
            p += dot(p, p.yzx + 19.19);
            return fract((p.x + p.y) * p.z);
          }

          void main() {
            vec3 dir = normalize(vWorldDir);
            float h = clamp(dir.y, -0.25, 1.0);
            float horizonBand = smoothstep(-0.08, 0.24, h);
            float upperBand = smoothstep(0.18, 0.78, h);

            vec3 col = mix(uHorizonColor * 0.78, uHorizonColor, smoothstep(-0.2, 0.02, h));
            col = mix(col, uMidColor, horizonBand);
            col = mix(col, uTopColor, upperBand);

            float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
            float mieGlow = pow(sunDot, 7.0) * 0.34 + pow(sunDot, 42.0) * 0.48;
            float disc = smoothstep(0.9986, 0.9994, sunDot);
            col += uSunColor * (mieGlow + disc * 1.35);

            if (uStars > 0.02 && h > 0.06) {
              vec3 cell = floor(dir * 260.0);
              float s = hashStar(cell);
              if (s > 0.9962) {
                float b = (s - 0.9962) / 0.0038;
                col += vec3(0.85, 0.92, 1.0) * b * uStars * smoothstep(0.06, 0.3, h);
              }
            }

            gl_FragColor = vec4(col, 1.0);
          }
        `,
      }),
    );
    this.skyMesh = new THREE.Mesh(skyGeo, this.skyShaderMat);
    this.group.add(this.skyMesh);

    this.cloudGroup = new THREE.Group();
    const cloudPlane = this.trackGeo(new THREE.PlaneGeometry(165, 82));
    cloudPlane.rotateX(Math.PI / 2);
    for (let i = 0; i < 18; i++) {
      const ang = (i / 18) * Math.PI * 2 + 0.14;
      const rad = 260 + (i % 4) * 125;
      const m = new THREE.Mesh(cloudPlane, this.cloudMat);
      m.position.set(Math.sin(ang) * rad, 138 + (i % 3) * 18, Math.cos(ang) * rad);
      m.scale.set(0.9 + (i % 3) * 0.42, 1, 0.85 + (i % 2) * 0.35);
      m.rotation.y = ang * 0.6;
      this.cloudGroup.add(m);
    }
    this.group.add(this.cloudGroup);

    const oceanGeo = this.trackGeo(new THREE.PlaneGeometry(1800, 1800, 48, 48));
    oceanGeo.rotateX(-Math.PI / 2);
    this.oceanMesh = new THREE.Mesh(oceanGeo, this.waterMat);
    this.oceanMesh.visible = false;
    this.group.add(this.oceanMesh);
  }

  private buildHorizonRidges(): void {
    const segs = 128;
    const innerR = 660;
    const outerR = 760;
    const positions: number[] = [];
    const indices: number[] = [];

    for (let i = 0; i <= segs; i++) {
      const t = (i / segs) * Math.PI * 2;
      const cos = Math.cos(t);
      const sin = Math.sin(t);
      const ridgeH =
        26 +
        Math.abs(Math.sin(t * 5.0 + 0.4)) * 38 +
        Math.abs(Math.cos(t * 11.0 - 1.2)) * 20 +
        Math.sin(t * 23.0) * 7;

      positions.push(sin * outerR, -45, cos * outerR);
      positions.push(sin * innerR, ridgeH, cos * innerR);

      if (i < segs) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, b, c, b, d, c);
      }
    }

    const ridgeGeo = this.trackGeo(new THREE.BufferGeometry());
    ridgeGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    ridgeGeo.setIndex(indices);
    ridgeGeo.computeVertexNormals();
    this.ridgeMesh = new THREE.Mesh(ridgeGeo, this.ridgeMat);
    this.group.add(this.ridgeMesh);
  }

  private buildInstancedPools(): void {
    // 1. REAL 3D BOTANICAL PINE / SPRUCE (furrowed trunk + 12 intersecting pine bough needle cards!)
    const pineTrunkGeo = this.trackGeo(new THREE.CylinderGeometry(0.08, 0.28, 7.4, 8));
    pineTrunkGeo.translate(0, 3.7, 0);

    const pineParts: THREE.BufferGeometry[] = [];
    // Vertical intersecting spire panels + drooping spiral bough skirts
    for (let v = 0; v < 4; v++) {
      const vp = new THREE.PlaneGeometry(4.4, 8.0);
      vp.rotateY((v / 4) * Math.PI);
      vp.translate(0, 5.2, 0);
      pineParts.push(vp);
    }
    const tiers = [
      { y: 2.8, droop: 0.32, scale: 2.75, count: 5 },
      { y: 4.3, droop: 0.28, scale: 2.35, count: 5 },
      { y: 5.7, droop: 0.24, scale: 1.85, count: 4 },
      { y: 7.0, droop: 0.2, scale: 1.3, count: 4 },
    ];
    for (const tier of tiers) {
      for (let i = 0; i < tier.count; i++) {
        const bp = new THREE.PlaneGeometry(tier.scale * 1.15, tier.scale);
        // Anchor bottom stem edge at the trunk origin, then extend outward and droop downward
        bp.translate(0, tier.scale * 0.44, 0);
        bp.rotateX(Math.PI / 2 + tier.droop);
        bp.rotateY((i / tier.count) * Math.PI * 2 + tier.y * 0.55);
        bp.translate(0, tier.y, 0);
        pineParts.push(bp);
      }
    }
    const pineCrownGeo = this.trackGeo(mergeGeometries(pineParts, false));
    pineParts.forEach((g) => g.dispose());
    pineCrownGeo.computeVertexNormals();
    colorizePlaneAo(pineCrownGeo, 0.58, 1.0);

    // 2. REAL 3D DECIDUOUS OAK / MEADOW TREE (branching trunk + 9 intersecting leaf-cluster cards!)
    const mainTrunk = new THREE.CylinderGeometry(0.14, 0.32, 3.8, 8);
    mainTrunk.translate(0, 1.9, 0);
    const limbL = new THREE.CylinderGeometry(0.08, 0.14, 2.2, 6);
    limbL.rotateZ(0.45);
    limbL.translate(-0.55, 3.3, 0.15);
    const limbR = new THREE.CylinderGeometry(0.08, 0.13, 2.1, 6);
    limbR.rotateZ(-0.48);
    limbR.translate(0.55, 3.4, -0.15);
    const broadTrunkGeo = this.trackGeo(mergeGeometries([mainTrunk, limbL, limbR], false));
    mainTrunk.dispose();
    limbL.dispose();
    limbR.dispose();

    const broadParts: THREE.BufferGeometry[] = [];
    const cardOffsets = [
      [0, 4.6, 0, 4.6, 4.4, 0, 0],
      [0, 4.6, 0, 4.6, 4.4, Math.PI / 3, 0.12],
      [0, 4.6, 0, 4.6, 4.4, (2 * Math.PI) / 3, -0.12],
      [-1.15, 4.15, 0.7, 3.3, 3.1, 0.5, 0.35],
      [1.15, 4.2, -0.6, 3.3, 3.1, 2.1, -0.32],
      [0.35, 5.45, 0.2, 3.1, 2.9, 1.2, 0.25],
      [0, 4.9, 0, 4.2, 4.2, 0.4, Math.PI / 2 - 0.18],
    ];
    for (const [ox, oy, oz, w, h, ry, rx] of cardOffsets) {
      const cp = new THREE.PlaneGeometry(w, h);
      cp.rotateX(rx);
      cp.rotateY(ry);
      cp.translate(ox, oy, oz);
      broadParts.push(cp);
    }
    const broadCrownGeo = this.trackGeo(mergeGeometries(broadParts, false));
    broadParts.forEach((g) => g.dispose());
    broadCrownGeo.computeVertexNormals();
    colorizePlaneAo(broadCrownGeo, 0.56, 1.0);

    // 3. Tall Verge Grass Tuft (3 crossed blade cards)
    const g1 = new THREE.PlaneGeometry(1.15, 0.82);
    g1.translate(0, 0.39, 0);
    const g2 = g1.clone();
    g2.rotateY(Math.PI / 3);
    const g3 = g1.clone();
    g3.rotateY((2 * Math.PI) / 3);
    const grassGeo = this.trackGeo(mergeGeometries([g1, g2, g3], false));
    g1.dispose();
    g2.dispose();
    g3.dispose();

    // 4. Wildflower Roadside Bush (4 intersecting shrub leaf cards)
    const bushParts: THREE.BufferGeometry[] = [];
    for (let b = 0; b < 4; b++) {
      const bp = new THREE.PlaneGeometry(2.1, 1.65);
      bp.rotateX((b % 2 === 0 ? 1 : -1) * 0.22);
      bp.rotateY((b / 4) * Math.PI);
      bp.translate(0, 0.78, 0);
      bushParts.push(bp);
    }
    const bushGeo = this.trackGeo(mergeGeometries(bushParts, false));
    bushParts.forEach((g) => g.dispose());
    bushGeo.computeVertexNormals();
    colorizePlaneAo(bushGeo, 0.65, 1.0);

    // 5. Canyon Saguaro Cactus
    const cStem = new THREE.CylinderGeometry(0.3, 0.36, 4.6, 8);
    cStem.translate(0, 2.3, 0);
    const cCap = new THREE.SphereGeometry(0.3, 8, 6);
    cCap.translate(0, 4.6, 0);
    const cArmL = new THREE.CylinderGeometry(0.19, 0.22, 1.75, 7);
    cArmL.rotateZ(0.35);
    cArmL.translate(-0.68, 2.75, 0);
    const cArmR = new THREE.CylinderGeometry(0.18, 0.21, 1.55, 7);
    cArmR.rotateZ(-0.34);
    cArmR.translate(0.64, 3.15, 0);
    const cactusGeo = this.trackGeo(mergeGeometries([cStem, cCap, cArmL, cArmR], false));
    cStem.dispose();
    cCap.dispose();
    cArmL.dispose();
    cArmR.dispose();
    cactusGeo.computeVertexNormals();
    colorizePlaneAo(cactusGeo, 0.68, 1.0);

    // 6. Natural Weathered Boulder Outcrop (smooth subdivided stone displaced organically, NO PS1 hexagons!)
    const rockGeo = this.trackGeo(new THREE.IcosahedronGeometry(1.35, 2));
    const rPos = rockGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < rPos.count; i++) {
      const vx = rPos.getX(i);
      const vy = rPos.getY(i);
      const vz = rPos.getZ(i);
      const disp = 1 + fbm2(vx * 1.9 + vy * 1.1, vz * 1.9 - vy * 0.8) * 0.28;
      rPos.setXYZ(i, vx * disp * 1.25, vy * disp * 0.62, vz * disp * 1.05);
    }
    rockGeo.translate(0, 0.36, 0);
    rockGeo.computeVertexNormals();

    // 7. Grounded Tree AO Shadow Disc
    const aoGeo = this.trackGeo(new THREE.PlaneGeometry(6.2, 6.2));
    aoGeo.rotateX(-Math.PI / 2);

    // 8. Roadside Reflector Bollard & Continuous Metallic W-Beam Guardrail
    const bollardGeo = this.trackGeo(new THREE.BoxGeometry(0.14, 0.88, 0.14));
    bollardGeo.translate(0, 0.44, 0);

    const guardPostGeo = this.trackGeo(new THREE.BoxGeometry(0.12, 0.82, 0.14));
    guardPostGeo.translate(0, 0.41, 0);

    const gTop = new THREE.BoxGeometry(0.12, 0.11, SEGMENT_LEN / 3 + 0.55);
    gTop.translate(0, 0.08, 0);
    const gMid = new THREE.BoxGeometry(0.08, 0.08, SEGMENT_LEN / 3 + 0.55);
    const gBot = new THREE.BoxGeometry(0.12, 0.11, SEGMENT_LEN / 3 + 0.55);
    gBot.translate(0, -0.08, 0);
    const guardRailGeo = this.trackGeo(mergeGeometries([gTop, gMid, gBot], false));
    gTop.dispose();
    gMid.dispose();
    gBot.dispose();
    guardRailGeo.computeVertexNormals();

    const makeInst = (
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      count: number,
      castShadow: boolean,
      receiveShadow = false,
      withColors = false,
    ): THREE.InstancedMesh => {
      const inst = new THREE.InstancedMesh(geo, mat, count);
      inst.frustumCulled = false;
      inst.castShadow = castShadow;
      inst.receiveShadow = receiveShadow;
      if (withColors) {
        inst.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
      }
      this.group.add(inst);
      return inst;
    };

    const totalPines = SEGMENT_COUNT * PINE_SLOTS_PER_CHUNK;
    const totalBroad = SEGMENT_COUNT * BROAD_SLOTS_PER_CHUNK;
    const totalGrass = SEGMENT_COUNT * GRASS_SLOTS_PER_CHUNK;
    const totalBush = SEGMENT_COUNT * BUSH_SLOTS_PER_CHUNK;
    const totalCactus = SEGMENT_COUNT * CACTUS_SLOTS_PER_CHUNK;
    const totalRocks = SEGMENT_COUNT * ROCK_SLOTS_PER_CHUNK;
    const totalAo = totalPines + totalBroad;
    const totalBollards = SEGMENT_COUNT * BOLLARD_SLOTS_PER_CHUNK;
    const totalGuardPosts = SEGMENT_COUNT * GUARD_POSTS_PER_CHUNK;
    const totalGuardRails = SEGMENT_COUNT * GUARD_RAILS_PER_CHUNK;

    this.pineTrunkInst = makeInst(pineTrunkGeo, this.trunkMat, totalPines, true);
    this.pineCrownInst = makeInst(pineCrownGeo, this.pineCrownMat, totalPines, true, true, true);
    this.broadTrunkInst = makeInst(broadTrunkGeo, this.trunkMat, totalBroad, true);
    this.broadCrownInst = makeInst(broadCrownGeo, this.broadCrownMat, totalBroad, true, true, true);
    this.grassTuftInst = makeInst(grassGeo, this.grassTuftMat, totalGrass, false, true, true);
    this.bushInst = makeInst(bushGeo, this.bushMat, totalBush, true, true, true);
    this.cactusInst = makeInst(cactusGeo, this.cactusMat, totalCactus, true, false, true);
    this.rockInst = makeInst(rockGeo, this.rockMat, totalRocks, true, true);
    this.treeAoInst = makeInst(aoGeo, this.treeAoMat, totalAo, false);
    this.bollardInst = makeInst(bollardGeo, this.bollardMat, totalBollards, true);
    this.guardPostInst = makeInst(guardPostGeo, this.guardPostMat, totalGuardPosts, true);
    this.guardRailInst = makeInst(guardRailGeo, this.guardRailMat, totalGuardRails, true);
  }

  public getRoadCenterX(z: number): number {
    if (this.biome === 'canyon') {
      return fbm1(z * 0.0026 + 4.1) * 76 + Math.sin(z * 0.0056) * 30;
    }
    if (this.biome === 'coast') {
      return fbm1(z * 0.0022 + 11.4) * 58 + Math.cos(z * 0.0046) * 24;
    }
    return fbm1(z * 0.0022 + 1.9) * 70 + Math.sin(z * 0.0045) * 26;
  }

  public getRoadSlopeDxDz(z: number): number {
    const dz = 0.6;
    return (this.getRoadCenterX(z + dz) - this.getRoadCenterX(z - dz)) / (dz * 2);
  }

  public getRoadHeight(z: number): number {
    if (this.biome === 'coast') {
      return 11.5 + fbm1(z * 0.0026 + 27.5) * 6.8 + Math.sin(z * 0.0062) * 2.2;
    }
    if (this.biome === 'canyon') {
      return 12.0 + fbm1(z * 0.003 + 18.2) * 12.5 + Math.cos(z * 0.0072) * 3.1;
    }
    return 18.0 + fbm1(z * 0.0025 + 9.4) * 14.0 + Math.sin(z * 0.0064) * 3.8;
  }

  public getRoadPitch(z: number): number {
    const dz = 0.8;
    return Math.atan2(this.getRoadHeight(z + dz) - this.getRoadHeight(z - dz), dz * 2);
  }

  private getRidgeCrossSlope(z: number): number {
    return 0.82 * Math.cos(z * 0.0014) + 0.34 * fbm1(z * 0.002 + 3.7);
  }

  public getTerrainHeight(x: number, z: number): number {
    const cx = this.getRoadCenterX(z);
    const roadY = this.getRoadHeight(z);
    const dx = x - cx;
    const absDx = Math.abs(dx);

    if (absDx <= ROAD_HALF_WIDTH + 0.45) {
      return roadY - 0.14;
    }

    const distOut = absDx - (ROAD_HALF_WIDTH + 0.45);
    const nLarge = fbm2(x * 0.0045, z * 0.0045);
    const nMed = fbm2(x * 0.014 + 31.2, z * 0.014 - 14.8);
    const nFine = fbm2(x * 0.042 - 7.1, z * 0.042 + 19.3);

    if (this.biome === 'coast' && dx > 0) {
      const bluff = Math.min(1, distOut / 34);
      const bluffSmooth = bluff * bluff * (3 - 2 * bluff);
      const shoreRipple = fbm2(x * 0.025, z * 0.025) * 1.1;
      return THREE.MathUtils.lerp(roadY - 0.16, -3.4, bluffSmooth) + shoreRipple * bluffSmooth;
    }

    if (this.biome === 'canyon') {
      const blend = Math.min(1, distOut / 16);
      const smooth = blend * blend * (3 - 2 * blend);
      const sideFactor = dx * this.getRidgeCrossSlope(z);
      const raw = Math.abs(nLarge) * 28 + nMed * 6.5;
      const mesaStep = Math.floor(raw / 7) * 7 + (raw % 7) * 0.35;
      const slopeShift = THREE.MathUtils.clamp(sideFactor * 0.36, -24, 38);
      return roadY - 0.14 + smooth * (mesaStep * 0.72 + slopeShift);
    }

    const ridgeBias = this.getRidgeCrossSlope(z);
    const signedSide = Math.sign(dx || 1) * ridgeBias;

    if (signedSide >= 0) {
      const cutBlend = Math.min(1, distOut / 8);
      const cutSmooth = cutBlend * cutBlend * (3 - 2 * cutBlend);
      const climb =
        Math.pow(distOut, 0.88) * (0.42 + Math.max(0, signedSide) * 0.44) +
        nLarge * 8.5 +
        nMed * 3.4 +
        nFine * 0.85;
      return roadY - 0.14 + cutSmooth * Math.max(0, Math.min(82, climb));
    }

    const dropBlend = Math.min(1, distOut / 32);
    const dropSmooth = dropBlend * dropBlend * (3 - 2 * dropBlend);
    const valleyDrop = -Math.min(42, Math.pow(distOut, 0.92) * (0.58 + Math.abs(signedSide) * 0.42));
    const meadowWaves = nLarge * 5.2 + nMed * 2.1;
    const farFoothill = distOut > 165 ? Math.pow((distOut - 165) * 0.055, 1.35) * 14 : 0;
    return roadY - 0.14 + dropSmooth * (valleyDrop + meadowWaves + farFoothill);
  }

  public getSurfaceHeightAt(x: number, z: number): number {
    const centerX = this.getRoadCenterX(z);
    if (Math.abs(x - centerX) <= ROAD_HALF_WIDTH + 0.65) {
      return this.getRoadHeight(z) + 0.06;
    }
    return this.getTerrainHeight(x, z);
  }

  private buildChunks(): void {
    for (let c = 0; c < SEGMENT_COUNT; c++) {
      const chunkGroup = new THREE.Group();
      const zStart = (c - 4) * SEGMENT_LEN;

      const terrVertCount = (GRID_COLS + 1) * (Z_ROWS + 1);
      const terrPos = new Float32Array(terrVertCount * 3);
      const terrCol = new Float32Array(terrVertCount * 3);
      const terrIndices: number[] = [];
      for (let iz = 0; iz < Z_ROWS; iz++) {
        for (let ix = 0; ix < GRID_COLS; ix++) {
          const a = iz * (GRID_COLS + 1) + ix;
          const b = a + 1;
          const d = a + (GRID_COLS + 1);
          const e = d + 1;
          terrIndices.push(a, d, b, b, d, e);
        }
      }
      const terrainGeo = this.trackGeo(new THREE.BufferGeometry());
      terrainGeo.setAttribute('position', new THREE.BufferAttribute(terrPos, 3));
      terrainGeo.setAttribute('color', new THREE.BufferAttribute(terrCol, 3));
      terrainGeo.setIndex(terrIndices);
      const terrainMesh = new THREE.Mesh(terrainGeo, this.terrainMat);
      terrainMesh.receiveShadow = true;
      chunkGroup.add(terrainMesh);

      const roadVertCount = 2 * (Z_ROWS + 1);
      const roadPos = new Float32Array(roadVertCount * 3);
      const roadUvs = new Float32Array(roadVertCount * 2);
      const roadIndices: number[] = [];
      for (let iz = 0; iz <= Z_ROWS; iz++) {
        const v = iz / Z_ROWS;
        roadUvs[iz * 4] = 0;
        roadUvs[iz * 4 + 1] = v;
        roadUvs[iz * 4 + 2] = 1;
        roadUvs[iz * 4 + 3] = v;
        if (iz < Z_ROWS) {
          const a = iz * 2;
          const b = a + 1;
          const d = a + 2;
          const e = d + 1;
          roadIndices.push(a, d, b, b, d, e);
        }
      }
      const roadGeo = this.trackGeo(new THREE.BufferGeometry());
      roadGeo.setAttribute('position', new THREE.BufferAttribute(roadPos, 3));
      roadGeo.setAttribute('uv', new THREE.BufferAttribute(roadUvs, 2));
      roadGeo.setIndex(roadIndices);
      const roadMesh = new THREE.Mesh(roadGeo, this.roadMat);
      roadMesh.receiveShadow = true;
      chunkGroup.add(roadMesh);

      this.group.add(chunkGroup);
      const chunk: ScenicChunk = {
        index: c,
        zStart,
        group: chunkGroup,
        terrainMesh,
        terrainGeo,
        roadMesh,
        roadGeo,
        colliders: [],
        hasGuardrailLeft: false,
        hasGuardrailRight: false,
      };
      this.chunks.push(chunk);
      this.updateChunkGeometry(chunk, zStart);
    }
  }

  private setZeroInstance(inst: THREE.InstancedMesh, slot: number): void {
    this.tmpObj.position.set(0, -500, 0);
    this.tmpObj.scale.set(0, 0, 0);
    this.tmpObj.rotation.set(0, 0, 0);
    this.tmpObj.updateMatrix();
    inst.setMatrixAt(slot, this.tmpObj.matrix);
  }

  private updateChunkGeometry(chunk: ScenicChunk, zStart: number): void {
    chunk.zStart = zStart;
    chunk.group.position.set(0, 0, zStart);

    const pal = BIOME_PALETTES[this.biome];

    // 1. Update Asphalt Road Mesh perpendicular to curve tangent
    const roadPosAttr = chunk.roadGeo.getAttribute('position') as THREE.BufferAttribute;
    const roadArr = roadPosAttr.array as Float32Array;
    for (let iz = 0; iz <= Z_ROWS; iz++) {
      const localZ = (iz / Z_ROWS) * SEGMENT_LEN;
      const zWorld = zStart + localZ;
      const cx = this.getRoadCenterX(zWorld);
      const y = this.getRoadHeight(zWorld);
      const slope = this.getRoadSlopeDxDz(zWorld);
      const len = Math.hypot(1, slope);
      const nx = 1 / len;
      const nz = -slope / len;

      const idx = iz * 6;
      roadArr[idx] = cx - nx * ROAD_HALF_WIDTH;
      roadArr[idx + 1] = y + 0.06;
      roadArr[idx + 2] = localZ - nz * ROAD_HALF_WIDTH;

      roadArr[idx + 3] = cx + nx * ROAD_HALF_WIDTH;
      roadArr[idx + 4] = y + 0.06;
      roadArr[idx + 5] = localZ + nz * ROAD_HALF_WIDTH;
    }
    roadPosAttr.needsUpdate = true;
    chunk.roadGeo.computeVertexNormals();
    chunk.roadGeo.computeBoundingSphere();

    // 2. Update Wide Asymmetric Hillside + Valley Terrain Mesh (Linear RGB calibrated)
    const tPosAttr = chunk.terrainGeo.getAttribute('position') as THREE.BufferAttribute;
    const tColAttr = chunk.terrainGeo.getAttribute('color') as THREE.BufferAttribute;
    const tPos = tPosAttr.array as Float32Array;
    const tCol = tColAttr.array as Float32Array;

    for (let iz = 0; iz <= Z_ROWS; iz++) {
      const localZ = (iz / Z_ROWS) * SEGMENT_LEN;
      const zWorld = zStart + localZ;
      const cx = this.getRoadCenterX(zWorld);
      const roadY = this.getRoadHeight(zWorld);

      for (let ix = 0; ix <= GRID_COLS; ix++) {
        const offsetX = TERRAIN_OFFSETS_X[ix];
        const xWorld = cx + offsetX;
        const yWorld = this.getTerrainHeight(xWorld, zWorld);

        const vi = (iz * (GRID_COLS + 1) + ix) * 3;
        tPos[vi] = xWorld;
        tPos[vi + 1] = yWorld;
        tPos[vi + 2] = localZ;

        const absOff = Math.abs(offsetX);
        const sunNoise = fbm2(xWorld * 0.015 + 5.3, zWorld * 0.015 - 3.1) * 0.5 + 0.5;
        let r = THREE.MathUtils.lerp(pal.grassNear[0], pal.grassSunlit[0], sunNoise);
        let g = THREE.MathUtils.lerp(pal.grassNear[1], pal.grassSunlit[1], sunNoise);
        let b = THREE.MathUtils.lerp(pal.grassNear[2], pal.grassSunlit[2], sunNoise);

        if (absOff <= ROAD_HALF_WIDTH + 1.8) {
          const vBlend = Math.min(1, Math.max(0, (absOff - ROAD_HALF_WIDTH) / 1.8));
          r = THREE.MathUtils.lerp(pal.shoulderHex[0], r, vBlend);
          g = THREE.MathUtils.lerp(pal.shoulderHex[1], g, vBlend);
          b = THREE.MathUtils.lerp(pal.shoulderHex[2], b, vBlend);
        } else if (this.biome === 'coast' && offsetX > ROAD_HALF_WIDTH + 6) {
          const sandBlend = Math.min(1, (offsetX - (ROAD_HALF_WIDTH + 6)) / 18);
          r = THREE.MathUtils.lerp(r, 0.58, sandBlend);
          g = THREE.MathUtils.lerp(g, 0.49, sandBlend);
          b = THREE.MathUtils.lerp(b, 0.27, sandBlend);
        } else {
          const heightDiff = yWorld - roadY;
          if (heightDiff < -6) {
            const vBlend = Math.min(1, (-heightDiff - 6) / 22);
            r = THREE.MathUtils.lerp(r, pal.valleyFloor[0], vBlend);
            g = THREE.MathUtils.lerp(g, pal.valleyFloor[1], vBlend);
            b = THREE.MathUtils.lerp(b, pal.valleyFloor[2], vBlend);
          } else if (absOff > 36) {
            const fBlend = Math.min(1, (absOff - 36) / 110);
            r = THREE.MathUtils.lerp(r, pal.hillFar[0], fBlend);
            g = THREE.MathUtils.lerp(g, pal.hillFar[1], fBlend);
            b = THREE.MathUtils.lerp(b, pal.hillFar[2], fBlend);
          }
        }

        tCol[vi] = r;
        tCol[vi + 1] = g;
        tCol[vi + 2] = b;
      }
    }
    tPosAttr.needsUpdate = true;
    tColAttr.needsUpdate = true;
    chunk.terrainGeo.computeVertexNormals();
    chunk.terrainGeo.computeBoundingSphere();

    this.populateChunkInstances(chunk, zStart, pal);
  }

  private populateChunkInstances(chunk: ScenicChunk, zStart: number, pal: BiomePalette): void {
    const chunkIdx = chunk.index;
    chunk.colliders.length = 0;
    const chunkCell = Math.round(zStart / SEGMENT_LEN);
    let seed = Math.abs(chunkCell * 73856093 + 19349663) % 2147483647 || 1337;
    const rand = () => {
      seed = (seed * 48271) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const aoOffsetBase = chunkIdx * (PINE_SLOTS_PER_CHUNK + BROAD_SLOTS_PER_CHUNK);

    // A) Real Multi-Card 3D Conifer Pines
    const pineBase = chunkIdx * PINE_SLOTS_PER_CHUNK;
    for (let i = 0; i < PINE_SLOTS_PER_CHUNK; i++) {
      const slot = pineBase + i;
      const aoSlot = aoOffsetBase + i;
      const localZ = rand() * SEGMENT_LEN;
      const zWorld = zStart + localZ;
      const side: -1 | 1 = rand() < 0.5 ? -1 : 1;
      const distOut = ROAD_HALF_WIDTH + 9.0 + Math.pow(rand(), 1.1) * 240;
      const px = this.getRoadCenterX(zWorld) + side * distOut;
      const py = this.getTerrainHeight(px, zWorld);
      const roadY = this.getRoadHeight(zWorld);

      const forestMask = fbm2(px * 0.015 + 41.2, zWorld * 0.015 - 17.5);
      const tooHighCutBank = py > roadY + 11.5;
      const coastWaterSide = this.biome === 'coast' && side === 1;

      if (this.biome === 'canyon' || coastWaterSide || tooHighCutBank || forestMask < -0.14) {
        this.setZeroInstance(this.pineTrunkInst, slot);
        this.setZeroInstance(this.pineCrownInst, slot);
        this.setZeroInstance(this.treeAoInst, aoSlot);
        continue;
      }

      const s = (0.78 + rand() * 0.78) * (1 + Math.max(0, forestMask) * 0.35);
      const leanX = (rand() - 0.5) * 0.05;
      const leanZ = (rand() - 0.5) * 0.05;
      const rotY = rand() * Math.PI * 2;

      this.tmpObj.position.set(px, py - 0.14, zWorld);
      this.tmpObj.rotation.set(leanX, rotY, leanZ);
      this.tmpObj.scale.set(s, s * (0.9 + rand() * 0.25), s);
      this.tmpObj.updateMatrix();
      this.pineTrunkInst.setMatrixAt(slot, this.tmpObj.matrix);
      this.pineCrownInst.setMatrixAt(slot, this.tmpObj.matrix);

      this.tmpColor.setHex(pal.pineShades[i % pal.pineShades.length]);
      this.tmpColor.offsetHSL((rand() - 0.5) * 0.02, 0, (rand() - 0.5) * 0.05);
      this.pineCrownInst.setColorAt(slot, this.tmpColor);

      this.tmpObj.position.set(px, py + 0.04, zWorld);
      this.tmpObj.rotation.set(0, 0, 0);
      this.tmpObj.scale.setScalar(s * 0.92);
      this.tmpObj.updateMatrix();
      this.treeAoInst.setMatrixAt(aoSlot, this.tmpObj.matrix);

      chunk.colliders.push({ x: px, z: zWorld, radius: Math.max(0.55, 0.72 * s), kind: 'tree' });
    }

    // B) Real Multi-Card 3D Deciduous Oak & Valley Grove Trees
    const broadBase = chunkIdx * BROAD_SLOTS_PER_CHUNK;
    for (let i = 0; i < BROAD_SLOTS_PER_CHUNK; i++) {
      const slot = broadBase + i;
      const aoSlot = aoOffsetBase + PINE_SLOTS_PER_CHUNK + i;
      const localZ = rand() * SEGMENT_LEN;
      const zWorld = zStart + localZ;
      const side: -1 | 1 = i % 2 === 0 ? -1 : 1;
      const distOut = ROAD_HALF_WIDTH + 9.0 + Math.pow(rand(), 1.05) * 210;
      const px = this.getRoadCenterX(zWorld) + side * distOut;
      const py = this.getTerrainHeight(px, zWorld);
      const roadY = this.getRoadHeight(zWorld);

      const groveNoise = fbm2(px * 0.018 - 12.1, zWorld * 0.018 + 28.4);
      const coastWaterSide = this.biome === 'coast' && side === 1;
      const canyonSparse = this.biome === 'canyon' && groveNoise < 0.15;

      if (coastWaterSide || canyonSparse || py > roadY + 8.5 || groveNoise < -0.15) {
        this.setZeroInstance(this.broadTrunkInst, slot);
        this.setZeroInstance(this.broadCrownInst, slot);
        this.setZeroInstance(this.treeAoInst, aoSlot);
        continue;
      }

      const s = 0.8 + rand() * 0.65;
      const rotY = rand() * Math.PI * 2;
      this.tmpObj.position.set(px, py - 0.12, zWorld);
      this.tmpObj.rotation.set((rand() - 0.5) * 0.05, rotY, (rand() - 0.5) * 0.05);
      this.tmpObj.scale.set(s * (0.9 + rand() * 0.2), s, s * (0.9 + rand() * 0.2));
      this.tmpObj.updateMatrix();
      this.broadTrunkInst.setMatrixAt(slot, this.tmpObj.matrix);
      this.broadCrownInst.setMatrixAt(slot, this.tmpObj.matrix);

      this.tmpColor.setHex(pal.broadShades[i % pal.broadShades.length]);
      this.broadCrownInst.setColorAt(slot, this.tmpColor);

      this.tmpObj.position.set(px, py + 0.04, zWorld);
      this.tmpObj.rotation.set(0, 0, 0);
      this.tmpObj.scale.setScalar(s * 0.96);
      this.tmpObj.updateMatrix();
      this.treeAoInst.setMatrixAt(aoSlot, this.tmpObj.matrix);

      chunk.colliders.push({ x: px, z: zWorld, radius: Math.max(0.6, 0.78 * s), kind: 'tree' });
    }

    // C) Dense Tall Verge Grass Tufts along shoulders & hill toe
    const grassBase = chunkIdx * GRASS_SLOTS_PER_CHUNK;
    for (let i = 0; i < GRASS_SLOTS_PER_CHUNK; i++) {
      const slot = grassBase + i;
      const localZ = rand() * SEGMENT_LEN;
      const zWorld = zStart + localZ;
      const side: -1 | 1 = i % 2 === 0 ? -1 : 1;
      const sl = this.getRoadSlopeDxDz(zWorld);
      const slLen = Math.hypot(1, sl);
      const offFromEdge = 0.3 + Math.pow(rand(), 1.7) * 9.5;
      const px = this.getRoadCenterX(zWorld) + (side * (ROAD_HALF_WIDTH + offFromEdge)) / slLen;
      const pz = zWorld - (side * sl * (ROAD_HALF_WIDTH + offFromEdge)) / slLen;
      const py = this.getTerrainHeight(px, pz);

      if (this.biome === 'coast' && side === 1 && py < -1.0) {
        this.setZeroInstance(this.grassTuftInst, slot);
        continue;
      }

      const s = 0.85 + rand() * 0.85;
      this.tmpObj.position.set(px, py - 0.06, pz);
      this.tmpObj.rotation.set(0, rand() * Math.PI * 2, 0);
      this.tmpObj.scale.set(s * (0.9 + rand() * 0.4), s * (0.9 + rand() * 0.6), s * (0.9 + rand() * 0.4));
      this.tmpObj.updateMatrix();
      this.grassTuftInst.setMatrixAt(slot, this.tmpObj.matrix);

      this.tmpColor.setHex(pal.grassShades[i % pal.grassShades.length]);
      this.tmpColor.offsetHSL((rand() - 0.5) * 0.02, 0, (rand() - 0.5) * 0.06);
      this.grassTuftInst.setColorAt(slot, this.tmpColor);
    }

    // D) Wildflower Roadside Bushes (Real leafy shrubs instead of icosahedron spheres)
    const bushBase = chunkIdx * BUSH_SLOTS_PER_CHUNK;
    for (let i = 0; i < BUSH_SLOTS_PER_CHUNK; i++) {
      const slot = bushBase + i;
      if (this.biome === 'canyon' || rand() < 0.45) {
        this.setZeroInstance(this.bushInst, slot);
        continue;
      }
      const localZ = rand() * SEGMENT_LEN;
      const zWorld = zStart + localZ;
      const side: -1 | 1 = i % 2 === 0 ? -1 : 1;
      const distOut = ROAD_HALF_WIDTH + 2.8 + rand() * 14;
      const px = this.getRoadCenterX(zWorld) + side * distOut;
      const py = this.getTerrainHeight(px, zWorld);
      if (this.biome === 'coast' && side === 1 && py < 0) {
        this.setZeroInstance(this.bushInst, slot);
        continue;
      }
      const s = 0.72 + rand() * 0.78;
      this.tmpObj.position.set(px, py - 0.08, zWorld);
      this.tmpObj.rotation.set(0, rand() * Math.PI * 2, 0);
      this.tmpObj.scale.setScalar(s);
      this.tmpObj.updateMatrix();
      this.bushInst.setMatrixAt(slot, this.tmpObj.matrix);
      this.tmpColor.setHex(pal.bushShades[i % pal.bushShades.length]);
      this.bushInst.setColorAt(slot, this.tmpColor);
    }

    // E) Canyon Saguaro Cacti
    const cactusBase = chunkIdx * CACTUS_SLOTS_PER_CHUNK;
    for (let i = 0; i < CACTUS_SLOTS_PER_CHUNK; i++) {
      const slot = cactusBase + i;
      if (this.biome !== 'canyon') {
        this.setZeroInstance(this.cactusInst, slot);
        continue;
      }
      const localZ = rand() * SEGMENT_LEN;
      const zWorld = zStart + localZ;
      const side: -1 | 1 = i % 2 === 0 ? -1 : 1;
      const distOut = ROAD_HALF_WIDTH + 6.5 + Math.pow(rand(), 1.3) * 140;
      const px = this.getRoadCenterX(zWorld) + side * distOut;
      const py = this.getTerrainHeight(px, zWorld);
      const s = 0.75 + rand() * 0.65;

      this.tmpObj.position.set(px, py - 0.1, zWorld);
      this.tmpObj.rotation.set(0, rand() * Math.PI * 2, 0);
      this.tmpObj.scale.setScalar(s);
      this.tmpObj.updateMatrix();
      this.cactusInst.setMatrixAt(slot, this.tmpObj.matrix);

      this.tmpColor.setHex(pal.cactusShades[i % pal.cactusShades.length]);
      this.cactusInst.setColorAt(slot, this.tmpColor);

      chunk.colliders.push({ x: px, z: zWorld, radius: Math.max(0.45, 0.65 * s), kind: 'cactus' });
    }

    // F) Smooth Weathered Fieldstones & Hillside Boulders
    const rockBase = chunkIdx * ROCK_SLOTS_PER_CHUNK;
    for (let i = 0; i < ROCK_SLOTS_PER_CHUNK; i++) {
      const slot = rockBase + i;
      if (rand() < 0.35) {
        this.setZeroInstance(this.rockInst, slot);
        continue;
      }
      const localZ = rand() * SEGMENT_LEN;
      const zWorld = zStart + localZ;
      const side: -1 | 1 = i % 2 === 0 ? -1 : 1;
      const distOut = ROAD_HALF_WIDTH + 8.5 + Math.pow(rand(), 1.15) * 125;
      const px = this.getRoadCenterX(zWorld) + side * distOut;
      const py = this.getTerrainHeight(px, zWorld);

      if (this.biome === 'coast' && side === 1 && py < -1.0) {
        this.setZeroInstance(this.rockInst, slot);
        continue;
      }

      const s = 0.65 + rand() * 1.15;
      this.tmpObj.position.set(px, py - 0.18, zWorld);
      this.tmpObj.rotation.set(rand() * 0.35, rand() * Math.PI * 2, rand() * 0.35);
      this.tmpObj.scale.set(s * (0.9 + rand() * 0.4), s * (0.65 + rand() * 0.4), s);
      this.tmpObj.updateMatrix();
      this.rockInst.setMatrixAt(slot, this.tmpObj.matrix);

      chunk.colliders.push({ x: px, z: zWorld, radius: 1.25 * s, kind: 'rock' });
    }

    // G) Drop-Off Continuous Steel W-Beam Guardrails + Opposite-Side Bollards
    const bollardBase = chunkIdx * BOLLARD_SLOTS_PER_CHUNK;
    const guardPostBase = chunkIdx * GUARD_POSTS_PER_CHUNK;
    const guardRailBase = chunkIdx * GUARD_RAILS_PER_CHUNK;

    const midZ = zStart + SEGMENT_LEN * 0.5;
    const cxMid = this.getRoadCenterX(midZ);
    const roadYMid = this.getRoadHeight(midZ);
    const slopeA = this.getRoadSlopeDxDz(zStart);
    const slopeB = this.getRoadSlopeDxDz(zStart + SEGMENT_LEN);
    const curvature = Math.abs(slopeB - slopeA);
    const dropLeft = roadYMid - this.getTerrainHeight(cxMid - 12, midZ);
    const dropRight = roadYMid - this.getTerrainHeight(cxMid + 12, midZ);

    chunk.hasGuardrailLeft = dropLeft > 1.25 || curvature > 0.085;
    chunk.hasGuardrailRight = this.biome === 'coast' || dropRight > 1.25 || curvature > 0.085;

    for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
      const side: -1 | 1 = sideIdx === 0 ? -1 : 1;
      const showGuardrail = side === -1 ? chunk.hasGuardrailLeft : chunk.hasGuardrailRight;

      const bSlot = bollardBase + sideIdx;
      const slopeMid = this.getRoadSlopeDxDz(midZ);
      const lenMid = Math.hypot(1, slopeMid);
      const isUphill =
        side === -1
          ? this.getTerrainHeight(cxMid - 10, midZ) > roadYMid + 0.8
          : this.getTerrainHeight(cxMid + 10, midZ) > roadYMid + 0.8;

      if (showGuardrail || isUphill) {
        this.setZeroInstance(this.bollardInst, bSlot);
      } else {
        const bx = cxMid + (side * (ROAD_HALF_WIDTH + 0.72)) / lenMid;
        const bz = midZ - (side * slopeMid * (ROAD_HALF_WIDTH + 0.72)) / lenMid;
        this.tmpObj.position.set(bx, roadYMid - 0.04, bz);
        this.tmpObj.rotation.set(0, Math.atan(slopeMid), 0);
        this.tmpObj.scale.setScalar(1);
        this.tmpObj.updateMatrix();
        this.bollardInst.setMatrixAt(bSlot, this.tmpObj.matrix);
        chunk.colliders.push({ x: bx, z: bz, radius: 0.28, kind: 'bollard' });
      }

      for (let p = 0; p < 4; p++) {
        const gpSlot = guardPostBase + sideIdx * 4 + p;
        if (!showGuardrail) {
          this.setZeroInstance(this.guardPostInst, gpSlot);
        } else {
          const pz = zStart + (p / 3) * SEGMENT_LEN;
          const sl = this.getRoadSlopeDxDz(pz);
          const len = Math.hypot(1, sl);
          const gx = this.getRoadCenterX(pz) + (side * (ROAD_HALF_WIDTH + 0.62)) / len;
          const gz = pz - (side * sl * (ROAD_HALF_WIDTH + 0.62)) / len;
          const gy = this.getRoadHeight(pz);
          this.tmpObj.position.set(gx, gy - 0.08, gz);
          this.tmpObj.rotation.set(0, Math.atan(sl), 0);
          this.tmpObj.scale.setScalar(1);
          this.tmpObj.updateMatrix();
          this.guardPostInst.setMatrixAt(gpSlot, this.tmpObj.matrix);
        }
      }

      for (let sIdx = 0; sIdx < 3; sIdx++) {
        const grSlot = guardRailBase + sideIdx * 3 + sIdx;
        if (!showGuardrail) {
          this.setZeroInstance(this.guardRailInst, grSlot);
        } else {
          const z0 = zStart + (sIdx / 3) * SEGMENT_LEN;
          const z1 = zStart + ((sIdx + 1) / 3) * SEGMENT_LEN;
          const zMid = (z0 + z1) * 0.5;
          const sl0 = this.getRoadSlopeDxDz(z0);
          const sl1 = this.getRoadSlopeDxDz(z1);
          const len0 = Math.hypot(1, sl0);
          const len1 = Math.hypot(1, sl1);
          const x0 = this.getRoadCenterX(z0) + (side * (ROAD_HALF_WIDTH + 0.54)) / len0;
          const x1 = this.getRoadCenterX(z1) + (side * (ROAD_HALF_WIDTH + 0.54)) / len1;
          const y0 = this.getRoadHeight(z0);
          const y1 = this.getRoadHeight(z1);
          const yaw = Math.atan2(x1 - x0, z1 - z0);
          const pitch = -Math.atan2(y1 - y0, Math.hypot(x1 - x0, z1 - z0));

          this.tmpObj.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5 + 0.52, zMid);
          this.tmpObj.rotation.set(pitch, yaw, 0, 'YXZ');
          this.tmpObj.scale.setScalar(1);
          this.tmpObj.updateMatrix();
          this.guardRailInst.setMatrixAt(grSlot, this.tmpObj.matrix);
        }
      }
    }

    this.pineTrunkInst.instanceMatrix.needsUpdate = true;
    this.pineCrownInst.instanceMatrix.needsUpdate = true;
    if (this.pineCrownInst.instanceColor) this.pineCrownInst.instanceColor.needsUpdate = true;
    this.broadTrunkInst.instanceMatrix.needsUpdate = true;
    this.broadCrownInst.instanceMatrix.needsUpdate = true;
    if (this.broadCrownInst.instanceColor) this.broadCrownInst.instanceColor.needsUpdate = true;
    this.grassTuftInst.instanceMatrix.needsUpdate = true;
    if (this.grassTuftInst.instanceColor) this.grassTuftInst.instanceColor.needsUpdate = true;
    this.bushInst.instanceMatrix.needsUpdate = true;
    if (this.bushInst.instanceColor) this.bushInst.instanceColor.needsUpdate = true;
    this.cactusInst.instanceMatrix.needsUpdate = true;
    if (this.cactusInst.instanceColor) this.cactusInst.instanceColor.needsUpdate = true;
    this.rockInst.instanceMatrix.needsUpdate = true;
    this.treeAoInst.instanceMatrix.needsUpdate = true;
    this.bollardInst.instanceMatrix.needsUpdate = true;
    this.guardPostInst.instanceMatrix.needsUpdate = true;
    this.guardRailInst.instanceMatrix.needsUpdate = true;
  }

  public setBiomeAndTime(biome: ScenicBiome, timeOfDay: ScenicTimeOfDay): void {
    this.biome = biome;
    this.timeOfDay = timeOfDay;

    const pal = BIOME_PALETTES[biome];
    this.trunkMat.color.setHex(pal.trunkHex);
    this.rockMat.color.setHex(pal.rockHex);
    this.waterMat.color.setHex(pal.waterHex);
    this.ridgeMat.color.setHex(pal.ridgeHex);
    this.oceanMesh.visible = biome === 'coast';

    const atmo = getScenicAtmosphere(biome, timeOfDay);
    this.terrainUniforms.uRockColor.value.setHex(pal.rockStrataHex);
    this.terrainUniforms.uValleyFogColor.value.setHex(atmo.fogHex);

    this.skyShaderMat.uniforms.uTopColor.value.setHex(atmo.skyTopHex);
    this.skyShaderMat.uniforms.uMidColor.value.setHex(atmo.skyMidHex);
    this.skyShaderMat.uniforms.uHorizonColor.value.setHex(atmo.skyHorizonHex);
    this.skyShaderMat.uniforms.uSunColor.value.setHex(atmo.sunColorHex);
    this.skyShaderMat.uniforms.uStars.value = atmo.starIntensity;

    const cosE = Math.cos(atmo.sunElevation);
    this.sunDirVec
      .set(Math.sin(atmo.sunAzimuth) * cosE, Math.sin(atmo.sunElevation), Math.cos(atmo.sunAzimuth) * cosE)
      .normalize();
    this.skyShaderMat.uniforms.uSunDir.value.copy(this.sunDirVec);

    this.cloudMat.color.setHex(
      timeOfDay === 'night' ? 0x263b5e : timeOfDay === 'day' ? 0xf8fafc : 0xffcfa3,
    );
    this.cloudMat.opacity = timeOfDay === 'night' ? 0.14 : timeOfDay === 'day' ? 0.28 : 0.42;
    this.treeAoMat.opacity = timeOfDay === 'night' ? 0.35 : 0.72;

    for (const ch of this.chunks) {
      this.updateChunkGeometry(ch, ch.zStart);
    }
    this.syncSkyPosition();
  }

  public reset(forActiveDrive: boolean, nitroCap = 100): void {
    this.playerZ = 0;
    this.playerX = this.getRoadCenterX(0) + 1.95;
    this.playerY = this.getRoadHeight(0) + 0.06;
    this.playerHeading = Math.atan(this.getRoadSlopeDxDz(0));
    this.playerSpeed = forActiveDrive ? 0 : 21;
    this.steerVisual = 0;
    this.wheelSpinAngle = 0;
    this.chassisPitch = 0;
    this.chassisRoll = 0;
    this.chassisHeave = 0;
    this.chassisHeaveVel = 0;
    this.roadPitch = -this.getRoadPitch(0);
    this.braking = false;
    this.drifting = false;
    this.nitroCapacity = nitroCap;
    this.nitroAmount = nitroCap;
    this.nitroActive = false;
    this.cruiseControl = false;
    this.offroad = false;
    this.distanceMeters = 0;
    this.nextMilestoneKm = 1;
    this.terrainUniforms.uRoadRefY.value = this.playerY;

    for (let c = 0; c < this.chunks.length; c++) {
      this.updateChunkGeometry(this.chunks[c], (c - 4) * SEGMENT_LEN);
    }
    this.syncSkyPosition();
  }

  private syncSkyPosition(): void {
    this.skyMesh.position.set(this.playerX, this.playerY, this.playerZ);
    this.ridgeMesh.position.set(this.playerX, this.playerY * 0.25, this.playerZ);
    this.cloudGroup.position.set(
      this.playerX + Math.sin(this.worldClock * 0.015) * 35,
      this.playerY * 0.35,
      this.playerZ,
    );
    if (this.oceanMesh.visible) {
      this.oceanMesh.position.set(this.playerX + 420, -3.2, this.playerZ + 180);
    }
  }

  public computeAttractInput(): InputState {
    const lookAheadZ = this.playerZ + 15;
    const targetX = this.getRoadCenterX(lookAheadZ) + 1.95;
    const desiredHeading = Math.atan2(targetX - this.playerX, lookAheadZ - this.playerZ);
    let err = desiredHeading - this.playerHeading;
    while (err > Math.PI) err -= Math.PI * 2;
    while (err < -Math.PI) err += Math.PI * 2;

    return {
      accelerate: this.playerSpeed < 22,
      brake: false,
      steerLeft: err > 0.04,
      steerRight: err < -0.04,
      handbrake: false,
      nitro: false,
    };
  }

  public step(
    input: InputState,
    dt: number,
    isActivePlay: boolean,
    carSpecs?: EffectiveCarSpecs,
  ): ScenicStepResult {
    const clampedDt = Math.min(0.05, Math.max(0.001, dt));
    this.worldClock += clampedDt;
    this.oceanTimeUniform.value = this.worldClock;

    if (isActivePlay && input.brake && this.cruiseControl) {
      this.cruiseControl = false;
    }

    const topMult = carSpecs?.topSpeedMult ?? 1;
    const accelMult = carSpecs?.accelMult ?? 1;
    const handlingMult = carSpecs?.handlingMult ?? 1;
    const nitroCap = carSpecs?.nitroCapacity ?? this.nitroCapacity;
    this.nitroCapacity = nitroCap;

    const canNitro = isActivePlay && input.nitro && this.nitroAmount > 1.5 && this.playerSpeed > 5;
    this.nitroActive = canNitro;
    if (canNitro) {
      this.nitroAmount = Math.max(0, this.nitroAmount - 26 * clampedDt);
    } else {
      this.nitroAmount = Math.min(
        nitroCap,
        this.nitroAmount + 12 * (carSpecs?.nitroRefillMult ?? 1) * clampedDt,
      );
    }

    const centerX = this.getRoadCenterX(this.playerZ);
    const distFromCenter = Math.abs(this.playerX - centerX);
    this.offroad = distFromCenter > ROAD_HALF_WIDTH + 0.65;

    const baseTopSpeed = (this.offroad ? 34 : 54) * topMult * (this.nitroActive ? 1.24 : 1);
    const cruiseTarget = this.offroad ? 20 : 28.5;

    let targetAccel = 0;
    if (input.accelerate || this.nitroActive) {
      const accelForce = (this.nitroActive ? 24 : 16) * accelMult;
      targetAccel = accelForce * Math.max(0.1, 1 - this.playerSpeed / baseTopSpeed);
    } else if (input.brake) {
      targetAccel = this.playerSpeed > 0.5 ? -28 : -8;
    } else if (isActivePlay && this.cruiseControl) {
      const diff = cruiseTarget - this.playerSpeed;
      targetAccel = THREE.MathUtils.clamp(diff * 2.2, -10, 9);
    } else {
      const drag = this.offroad ? 5.2 : 2.4;
      targetAccel =
        -Math.sign(this.playerSpeed) *
        Math.min(Math.abs(this.playerSpeed) * 0.4 + drag, Math.abs(this.playerSpeed) / clampedDt);
    }

    this.playerSpeed = THREE.MathUtils.clamp(
      this.playerSpeed + targetAccel * clampedDt,
      -12,
      baseTopSpeed,
    );

    const steerRaw = (input.steerLeft ? 1 : 0) - (input.steerRight ? 1 : 0);
    this.steerVisual = THREE.MathUtils.damp(this.steerVisual, steerRaw * 0.42, 10, clampedDt);

    const speedFactor = Math.min(1, Math.abs(this.playerSpeed) / 14);
    const turnRate =
      steerRaw *
      (this.drifting ? 1.65 : 1.28) *
      handlingMult *
      speedFactor *
      (this.playerSpeed >= 0 ? 1 : -1);
    this.playerHeading += turnRate * clampedDt;

    const prevX = this.playerX;
    const prevZ = this.playerZ;
    this.playerX += Math.sin(this.playerHeading) * this.playerSpeed * clampedDt;
    this.playerZ += Math.cos(this.playerHeading) * this.playerSpeed * clampedDt;

    const newCenter = this.getRoadCenterX(this.playerZ);
    const maxRight = this.biome === 'coast' ? 18 : 78;
    if (this.playerX - newCenter > maxRight) {
      this.playerX = newCenter + maxRight;
      this.playerHeading = THREE.MathUtils.damp(this.playerHeading, 0, 4, clampedDt);
    } else if (this.playerX - newCenter < -78) {
      this.playerX = newCenter - 78;
      this.playerHeading = THREE.MathUtils.damp(this.playerHeading, 0, 4, clampedDt);
    }

    let collisionImpact = 0;
    if (isActivePlay) {
      let fwdX = Math.sin(this.playerHeading);
      let fwdZ = Math.cos(this.playerHeading);
      const carCircleR = 0.96;

      const slope = this.getRoadSlopeDxDz(this.playerZ);
      const slopeLen = Math.hypot(1, slope);
      const perpLat = (this.playerX - newCenter) / slopeLen;
      let activeGuardLeft = false;
      let activeGuardRight = false;
      for (const ch of this.chunks) {
        if (this.playerZ >= ch.zStart && this.playerZ <= ch.zStart + SEGMENT_LEN) {
          activeGuardLeft = ch.hasGuardrailLeft;
          activeGuardRight = ch.hasGuardrailRight;
          break;
        }
      }
      const barrierLimit = ROAD_HALF_WIDTH - 0.18;
      if (activeGuardLeft && perpLat < -barrierLimit && perpLat > -(ROAD_HALF_WIDTH + 1.4)) {
        const push = (-barrierLimit - perpLat) * slopeLen;
        this.playerX += push;
        const impact = Math.min(1, Math.abs(this.playerSpeed) / 36);
        collisionImpact = Math.max(collisionImpact, impact * 0.7);
        this.playerHeading = THREE.MathUtils.damp(this.playerHeading, Math.atan(slope), 12, clampedDt);
        this.playerSpeed *= 0.88;
      } else if (activeGuardRight && perpLat > barrierLimit && perpLat < ROAD_HALF_WIDTH + 1.4) {
        const push = (barrierLimit - perpLat) * slopeLen;
        this.playerX += push;
        const impact = Math.min(1, Math.abs(this.playerSpeed) / 36);
        collisionImpact = Math.max(collisionImpact, impact * 0.7);
        this.playerHeading = THREE.MathUtils.damp(this.playerHeading, Math.atan(slope), 12, clampedDt);
        this.playerSpeed *= 0.88;
      }

      for (const ch of this.chunks) {
        if (this.playerZ < ch.zStart - 6 || this.playerZ > ch.zStart + SEGMENT_LEN + 6) continue;
        const list = ch.colliders;
        for (let i = 0; i < list.length; i++) {
          const obs = list[i];
          const minDist = carCircleR + obs.radius;
          const minDistSq = minDist * minDist;

          for (let part = 0; part < 2; part++) {
            const offsetAlong = part === 0 ? 1.15 : -1.05;
            const cx = this.playerX + fwdX * offsetAlong;
            const cz = this.playerZ + fwdZ * offsetAlong;
            const dx = cx - obs.x;
            const dz = cz - obs.z;
            const dSq = dx * dx + dz * dz;
            if (dSq >= minDistSq) continue;

            const dist = Math.sqrt(dSq) || 0.001;
            const nx = dx / dist;
            const nz = dz / dist;
            const pen = minDist - dist;
            this.playerX += nx * pen;
            this.playerZ += nz * pen;

            const vx = fwdX * this.playerSpeed;
            const vz = fwdZ * this.playerSpeed;
            const vn = vx * nx + vz * nz;
            if (vn < 0) {
              const impact = Math.min(1, Math.abs(vn) / 22);
              collisionImpact = Math.max(collisionImpact, impact);

              const newVx = (vx - 1.32 * vn * nx) * 0.72;
              const newVz = (vz - 1.32 * vn * nz) * 0.72;
              const alongDot = newVx * fwdX + newVz * fwdZ;
              this.playerSpeed = THREE.MathUtils.clamp(alongDot, -10, baseTopSpeed);

              const cross = fwdX * nz - fwdZ * nx;
              this.playerHeading += Math.sign(cross || 1) * impact * 0.24;
              fwdX = Math.sin(this.playerHeading);
              fwdZ = Math.cos(this.playerHeading);

              this.chassisHeaveVel += 1.5 * impact;
            }
          }
        }
      }
    }

    const fwdX = Math.sin(this.playerHeading);
    const fwdZ = Math.cos(this.playerHeading);
    const yFront = this.getSurfaceHeightAt(this.playerX + fwdX * 1.4, this.playerZ + fwdZ * 1.4);
    const yRear = this.getSurfaceHeightAt(this.playerX - fwdX * 1.4, this.playerZ - fwdZ * 1.4);
    const yCenter = this.getSurfaceHeightAt(this.playerX, this.playerZ);
    const targetSurfaceY = Math.max(yCenter, (yFront + yRear) * 0.5);
    this.playerY = THREE.MathUtils.damp(this.playerY, targetSurfaceY, 22, clampedDt);
    this.terrainUniforms.uRoadRefY.value = this.getRoadHeight(this.playerZ);
    this.roadPitch = THREE.MathUtils.damp(
      this.roadPitch,
      Math.atan2(yRear - yFront, 2.8),
      16,
      clampedDt,
    );

    const movedMeters = Math.hypot(this.playerX - prevX, this.playerZ - prevZ);
    if (isActivePlay && this.playerSpeed > 0.5) {
      this.distanceMeters += movedMeters;
    }

    this.drifting = Boolean(
      input.handbrake && Math.abs(this.playerSpeed) > 10 && Math.abs(steerRaw) > 0,
    );
    this.braking = Boolean(input.brake && this.playerSpeed > 1);
    this.wheelSpinAngle += (this.playerSpeed / 0.34) * clampedDt;

    const targetPitch = targetAccel * -0.0022 - collisionImpact * 0.045;
    const targetRoll = -steerRaw * Math.min(0.055, Math.abs(this.playerSpeed) * 0.0016);
    this.chassisPitch = THREE.MathUtils.damp(this.chassisPitch, targetPitch, 9, clampedDt);
    this.chassisRoll = THREE.MathUtils.damp(this.chassisRoll, targetRoll, 9, clampedDt);

    const bump = this.offroad ? Math.sin(this.playerZ * 1.9 + this.playerX * 1.4) * 0.045 : 0;
    const springF = (bump - this.chassisHeave) * 58 - this.chassisHeaveVel * 9;
    this.chassisHeaveVel += springF * clampedDt;
    this.chassisHeave += this.chassisHeaveVel * clampedDt;

    const recycleThreshold = this.playerZ - SEGMENT_LEN * 5;
    let maxZ = -Infinity;
    for (const c of this.chunks) {
      if (c.zStart > maxZ) maxZ = c.zStart;
    }
    for (const c of this.chunks) {
      if (c.zStart < recycleThreshold) {
        maxZ += SEGMENT_LEN;
        this.updateChunkGeometry(c, maxZ);
      }
    }

    this.syncSkyPosition();

    const distanceKm = this.distanceMeters / 1000;
    let eventBanner: string | null = null;
    if (isActivePlay && distanceKm >= this.nextMilestoneKm) {
      eventBanner = `${this.nextMilestoneKm}.0 KM SCENIC CRUISE`;
      this.nextMilestoneKm += 1;
    }

    const skidIntensity = this.drifting ? 0.55 : 0;
    const smokeIntensity = this.offroad && Math.abs(this.playerSpeed) > 7 ? 0.45 : skidIntensity;

    return {
      distanceKm,
      speedMs: this.playerSpeed,
      offroad: this.offroad,
      cruiseControl: this.cruiseControl,
      biome: this.biome,
      timeOfDay: this.timeOfDay,
      eventBanner,
      skidIntensity,
      smokeIntensity,
      nitroRatio: nitroCap > 0 ? this.nitroAmount / nitroCap : 0,
      nitroActive: this.nitroActive,
      collisionImpact,
    };
  }

  public dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.localTextures.forEach((t) => t.dispose());
    this.geometries = [];
    this.materials = [];
    this.localTextures = [];
  }
}
