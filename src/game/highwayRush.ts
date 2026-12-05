import * as THREE from 'three';
import { ProceduralTextureSet } from './textures';
import { createTrafficVehicleMesh, TrafficMeshHandles, TrafficVehicleKind } from './trafficModel';
import { createUrbanTreeAssets, UrbanTreeAssetBundle } from './treeModel';
import { EffectiveCarSpecs, InputState } from './types';
import { createWetRoadMaterial, createWetRoadUniforms, WetRoadUniforms } from './wetRoadShader';

export const HIGHWAY_LANE_CENTERS = [-5.4, -1.8, 1.8, 5.4];
const ROAD_WIDTH = 16.4;
const BARRIER_LIMIT_X = 7.35;
const CHUNK_LENGTH = 44;
const CHUNK_COUNT = 12; // 528m active scrolling expressway
const TOTAL_SPAN = CHUNK_LENGTH * CHUNK_COUNT;
const TRAFFIC_COUNT = 18;
const HAZARD_COUNT = 2;
const BOOST_GATE_COUNT = 2;

interface HighwayChunk {
  group: THREE.Group;
  zBase: number;
}

interface TrafficActor {
  mesh: TrafficMeshHandles;
  lane: number;
  x: number;
  z: number;
  speedMs: number;
  oncoming: boolean;
  wheelAngle: number;
  nearMissed: boolean;
}

interface HazardZone {
  group: THREE.Group;
  lane: number;
  x: number;
  z: number;
  halfLen: number;
  active: boolean;
  hit: boolean;
  strobeMats: THREE.MeshBasicMaterial[];
}

interface BoostGate {
  group: THREE.Group;
  lane: number;
  x: number;
  z: number;
  active: boolean;
  triggered: boolean;
  archMat: THREE.MeshBasicMaterial;
}

export interface HighwayStepResult {
  score: number;
  distanceKm: number;
  comboMultiplier: number;
  comboTimerRatio: number;
  nearMissCount: number;
  maxCombo: number;
  wallImpact: number;
  skidIntensity: number;
  rearSmokeIntensity: number;
  frontSmokeIntensity: number;
  crashed: boolean;
  eventBanner: string | null;
  nitroRatio: number;
  nitroActive: boolean;
  oncomingActive: boolean;
  nitroTriggeredNow: boolean;
}

export class HighwayRushWorld {
  public readonly group = new THREE.Group();
  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];
  private localTextures: THREE.Texture[] = [];
  private treeAssets: UrbanTreeAssetBundle | null = null;
  private horizonSpire: THREE.Group | null = null;

  private chunks: HighwayChunk[] = [];
  private traffic: TrafficActor[] = [];
  private hazards: HazardZone[] = [];
  private boostGates: BoostGate[] = [];
  private animClock = 0;

  // Player state on expressway (+Z = forward, X = lateral across 4 lanes)
  public playerX = -1.8;
  public playerZ = 0;
  public playerVx = 0;
  public playerSpeed = 0;
  public playerHeading = 0;
  public steerVisual = 0;
  public wheelSpinAngle = 0;
  public chassisPitch = 0;
  public chassisRoll = 0;
  public chassisHeave = 0;
  private chassisHeaveVel = 0;
  public wheelTravel: [number, number, number, number] = [0, 0, 0, 0];
  private wheelVel: [number, number, number, number] = [0, 0, 0, 0];
  public braking = false;
  public drifting = false;

  // Nitro state
  public nitroAmount = 100;
  public nitroCapacity = 100;
  public nitroActive = false;
  private wasNitroActive = false;

  // Score & Near-Miss Combo State
  public score = 0;
  public comboMultiplier = 1;
  public comboTimer = 0;
  public readonly comboDuration = 4.0;
  public nearMissCount = 0;
  public maxCombo = 1;
  public crashed = false;

  constructor(
    textures: ProceduralTextureSet,
    wetRoadUniforms: WetRoadUniforms = createWetRoadUniforms(),
  ) {
    this.buildEnvironment(textures, wetRoadUniforms);
    this.buildTraffic(textures);
    this.buildEscalationProps();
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

  private createHighwayRoadTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#111622';
    ctx.fillRect(0, 0, 512, 512);

    // Balanced tarmac aggregate grain for natural rainy asphalt texture
    let hSeed = 7711;
    const hRand = () => {
      hSeed = (hSeed * 16807) % 2147483647;
      return (hSeed - 1) / 2147483646;
    };
    for (let i = 0; i < 11000; i++) {
      const shade = 15 + Math.floor(hRand() * 18);
      ctx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 10})`;
      const sz = hRand() < 0.22 ? 2 : 1.5;
      ctx.fillRect(hRand() * 512, hRand() * 512, sz, sz);
    }

    // Rain-slicked tire lanes along the 4 lanes
    [80, 194, 318, 432].forEach((lx) => {
      const rut = ctx.createLinearGradient(lx - 34, 0, lx + 34, 0);
      rut.addColorStop(0, 'rgba(6, 9, 15, 0)');
      rut.addColorStop(0.5, 'rgba(6, 9, 15, 0.40)');
      rut.addColorStop(1, 'rgba(6, 9, 15, 0)');
      ctx.fillStyle = rut;
      ctx.fillRect(lx - 34, 0, 68, 512);
    });

    // Subtle warm crimson median strip wash under double amber lines
    const medGrad = ctx.createLinearGradient(232, 0, 280, 0);
    medGrad.addColorStop(0, 'rgba(130, 38, 32, 0)');
    medGrad.addColorStop(0.5, 'rgba(130, 38, 32, 0.30)');
    medGrad.addColorStop(1, 'rgba(130, 38, 32, 0)');
    ctx.fillStyle = medGrad;
    ctx.fillRect(232, 0, 48, 512);

    // Outer shoulder solid white lines
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(16, 0, 9, 512);
    ctx.fillRect(487, 0, 9, 512);

    // 4-lane dashed white dividers + double amber oncoming divider down the center
    ctx.fillStyle = '#CBD5E1';
    for (let y = 24; y < 512; y += 128) {
      ctx.fillRect(136, y, 7, 62);
      ctx.fillRect(369, y, 7, 62);
    }
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(247, 0, 5, 512);
    ctx.fillRect(260, 0, 5, 512);

    // Subtle directional forward lane arrows
    ctx.fillStyle = 'rgba(226, 232, 240, 0.8)';
    [80, 194].forEach((ax, idx) => {
      const ay = idx === 0 ? 140 : 370;
      ctx.beginPath();
      ctx.moveTo(ax, ay - 30);
      ctx.lineTo(ax - 14, ay - 6);
      ctx.lineTo(ax - 5, ay - 6);
      ctx.lineTo(ax - 5, ay + 28);
      ctx.lineTo(ax + 5, ay + 28);
      ctx.lineTo(ax + 5, ay - 6);
      ctx.lineTo(ax + 14, ay - 6);
      ctx.closePath();
      ctx.fill();
    });

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 2);
    tex.needsUpdate = true;
    this.localTextures.push(tex);
    return tex;
  }

  private buildEnvironment(
    textures: ProceduralTextureSet,
    wetRoadUniforms: WetRoadUniforms,
  ): void {
    // Twilight sky dome (reusing sky gradient)
    const skyGeo = this.trackGeo(new THREE.SphereGeometry(720, 28, 18));
    const skyMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: textures.sky,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      }),
    );
    const skyMesh = new THREE.Mesh(skyGeo, skyMat);
    this.group.add(skyMesh);

    const hwyRoadTex = this.createHighwayRoadTexture();
    const roadMat = this.trackMat(
      createWetRoadMaterial({
        map: hwyRoadTex,
        roughnessMap: textures.asphaltRoughness,
        normalMap: textures.asphaltNormal,
        sharedUniforms: wetRoadUniforms,
        roughness: 0.64,
        metalness: 0.04,
        clearcoat: 0.38,
        clearcoatRoughness: 0.24,
        envMapIntensity: 0.56,
        normalScale: 0.44,
        cacheKeySuffix: 'highway',
      }),
    );

    const crosswalkMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.crosswalk,
        roughness: 0.28,
        metalness: 0.12,
        transparent: true,
        alphaTest: 0.08,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );

    const barrierMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.barrier,
        roughness: 0.78,
        metalness: 0.1,
      }),
    );

    const groundMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.urbanGround,
        roughness: 0.92,
        metalness: 0.08,
      }),
    );

    const poleMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.75, roughness: 0.35 }),
    );
    const lampMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfff3d6,
        emissive: 0xffb347,
        emissiveIntensity: 2.8,
      }),
    );
    const roadGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: textures.glowHalo,
        color: 0xffa94d,
        transparent: true,
        opacity: 0.27,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    const gantryMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.32 }),
    );
    const gantryAccentMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfb923c,
        emissive: 0xf97316,
        emissiveIntensity: 2.2,
      }),
    );

    const podiumMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.buildingPodium,
        roughness: 0.42,
        metalness: 0.35,
        emissive: 0xffe4b5,
        emissiveMap: textures.buildingPodium,
        emissiveIntensity: 0.38,
      }),
    );
    const roofCapMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x161c28, roughness: 0.75, metalness: 0.4 }),
    );
    const metalTrimMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x2a3345, roughness: 0.3, metalness: 0.85 }),
    );
    const crownGlowMats = [
      new THREE.Color(1.65, 0.75, 0.25),
      new THREE.Color(0.28, 1.35, 1.85),
      new THREE.Color(1.75, 1.25, 0.35),
      new THREE.Color(1.45, 0.28, 0.72),
    ].map((col) => this.trackMat(new THREE.MeshBasicMaterial({ color: col, toneMapped: false })));
    const bldgMats = textures.buildings.map((bTex, vIdx) =>
      this.trackMat(
        new THREE.MeshStandardMaterial({
          map: bTex,
          emissiveMap: textures.buildingEmissives[vIdx],
          emissive: 0xffe8c2,
          emissiveIntensity: 1.18,
          roughness: vIdx === 0 || vIdx === 2 ? 0.28 : 0.62,
          metalness: vIdx === 0 || vIdx === 2 ? 0.62 : 0.24,
        }),
      ),
    );

    const roadGeo = this.trackGeo(new THREE.PlaneGeometry(ROAD_WIDTH, CHUNK_LENGTH));
    roadGeo.rotateX(-Math.PI / 2);
    const crosswalkGeo = this.trackGeo(new THREE.PlaneGeometry(ROAD_WIDTH - 0.8, 3.8));
    crosswalkGeo.rotateX(-Math.PI / 2);
    const groundGeo = this.trackGeo(new THREE.PlaneGeometry(240, CHUNK_LENGTH));
    groundGeo.rotateX(-Math.PI / 2);
    const wallGeo = this.trackGeo(new THREE.BoxGeometry(0.65, 1.05, CHUNK_LENGTH));
    const poleGeo = this.trackGeo(new THREE.CylinderGeometry(0.11, 0.15, 6.2, 8));
    const lampGeo = this.trackGeo(new THREE.BoxGeometry(1.3, 0.2, 0.48));
    const glowGeo = this.trackGeo(new THREE.PlaneGeometry(13.5, 16.5));
    glowGeo.rotateX(-Math.PI / 2);
    const pillarGeo = this.trackGeo(new THREE.BoxGeometry(0.65, 7.2, 0.65));
    const beamGeo = this.trackGeo(new THREE.BoxGeometry(ROAD_WIDTH + 2.6, 1.15, 0.85));
    const stripGeo = this.trackGeo(new THREE.BoxGeometry(ROAD_WIDTH + 1.2, 0.22, 0.92));
    const bldgGeo = this.trackGeo(new THREE.BoxGeometry(1, 1, 1));
    const octBldgGeo = this.trackGeo(new THREE.CylinderGeometry(0.6, 0.64, 1, 8, 1));
    octBldgGeo.rotateY(Math.PI / 8);
    const spireGeo = this.trackGeo(new THREE.CylinderGeometry(0.06, 0.32, 1, 6));
    const treeAssets = createUrbanTreeAssets(textures);
    this.treeAssets = treeAssets;
    const canopyDepthMat = this.trackMat(
      new THREE.MeshDepthMaterial({
        depthPacking: THREE.RGBADepthPacking,
        map: textures.treeLeafCluster,
        alphaTest: 0.4,
      }),
    );

    for (let i = 0; i < CHUNK_COUNT; i++) {
      const chunkGroup = new THREE.Group();
      const zBase = (i - 2) * CHUNK_LENGTH;
      chunkGroup.position.z = zBase;

      const ground = new THREE.Mesh(groundGeo, groundMat);
      ground.position.y = -0.15;
      chunkGroup.add(ground);

      const road = new THREE.Mesh(roadGeo, roadMat);
      road.position.y = 0.01;
      road.receiveShadow = true;
      chunkGroup.add(road);

      [-ROAD_WIDTH * 0.5 - 0.32, ROAD_WIDTH * 0.5 + 0.32].forEach((x) => {
        const wall = new THREE.Mesh(wallGeo, barrierMat);
        wall.position.set(x, 0.52, 0);
        wall.castShadow = true;
        wall.receiveShadow = true;
        chunkGroup.add(wall);
      });

      // Streetlights on alternating sides
      [-1, 1].forEach((side) => {
        const pole = new THREE.Mesh(poleGeo, poleMat);
        pole.position.set(side * (ROAD_WIDTH * 0.5 + 1.1), 3.1, side > 0 ? 0 : CHUNK_LENGTH * 0.5);
        chunkGroup.add(pole);

        const lamp = new THREE.Mesh(lampGeo, lampMat);
        lamp.position.set(side * (ROAD_WIDTH * 0.5 + 0.35), 6.1, pole.position.z);
        chunkGroup.add(lamp);

        const glow = new THREE.Mesh(glowGeo, roadGlowMat);
        glow.position.set(side * (ROAD_WIDTH * 0.5 - 2.6), 0.04, pole.position.z);
        chunkGroup.add(glow);
      });

      // Overhead illuminated expressway gantry + zebra crosswalk every 3rd chunk
      if (i % 3 === 0) {
        const cw = new THREE.Mesh(crosswalkGeo, crosswalkMat);
        cw.position.set(0, 0.025, 0);
        cw.receiveShadow = true;
        chunkGroup.add(cw);

        [-ROAD_WIDTH * 0.5 - 0.95, ROAD_WIDTH * 0.5 + 0.95].forEach((x) => {
          const p = new THREE.Mesh(pillarGeo, gantryMat);
          p.position.set(x, 3.6, 0);
          chunkGroup.add(p);
        });
        const beam = new THREE.Mesh(beamGeo, gantryMat);
        beam.position.set(0, 7.1, 0);
        chunkGroup.add(beam);

        const strip = new THREE.Mesh(stripGeo, gantryAccentMat);
        strip.position.set(0, 7.1, 0);
        chunkGroup.add(strip);
      }

      // Urban boulevard shade trees in precast planters flanking the expressway shoulders
      [-1, 1].forEach((side, sIdx) => {
        const tx = side * (ROAD_WIDTH * 0.5 + 3.25);
        const tz = side > 0 ? -11 : 11;
        const variantIdx = (i + sIdx) % 2 === 0 ? 0 : 1;
        const variant = treeAssets.variants[variantIdx];
        const tScale = 0.92 + ((i * 3 + sIdx) % 4) * 0.08;
        const yaw = i * 1.45 + sIdx * 2.1;

        const planter = new THREE.Mesh(treeAssets.planterGeo, treeAssets.planterMat);
        planter.position.set(tx, -0.1, tz);
        planter.receiveShadow = true;
        chunkGroup.add(planter);

        const soil = new THREE.Mesh(treeAssets.soilGeo, treeAssets.soilMat);
        soil.position.set(tx, 0.35, tz);
        soil.receiveShadow = true;
        chunkGroup.add(soil);

        const bark = new THREE.Mesh(variant.barkGeo, treeAssets.barkMat);
        bark.position.set(tx, 0, tz);
        bark.rotation.set(0, yaw, 0);
        bark.scale.set(tScale, tScale, tScale);
        bark.castShadow = true;
        bark.receiveShadow = true;
        chunkGroup.add(bark);

        const canopy = new THREE.Mesh(variant.canopyGeo, treeAssets.canopyMat);
        canopy.position.set(tx, 0, tz);
        canopy.rotation.set(0, yaw, 0);
        canopy.scale.set(tScale, tScale, tScale);
        canopy.castShadow = true;
        canopy.receiveShadow = true;
        canopy.customDepthMaterial = canopyDepthMat;
        chunkGroup.add(canopy);
      });

      // Flanking composite architectural skyline towers along both sides of the expressway
      [-1, 1].forEach((side, sIdx) => {
        for (let b = 0; b < 2; b++) {
          const h = 32 + ((i * 19 + b * 23 + sIdx * 11) % 64);
          const w = 14 + ((i * 7 + b * 13) % 12);
          const d = 14 + ((i * 11 + b * 5) % 14);
          const xDist = ROAD_WIDTH * 0.5 + 14 + b * 22 + ((i * 5 + sIdx * 9) % 10);
          const zOff = (b - 0.5) * (CHUNK_LENGTH * 0.5);
          const bx = side * xDist;
          const isOct = (i + b + sIdx) % 4 === 3;
          const podiumH = 7.2 + ((i + b) % 3) * 1.1;
          const shaftH = h * 0.66;
          const crownH = h - shaftH;

          // Street-level retail podium base
          const podium = new THREE.Mesh(isOct ? octBldgGeo : bldgGeo, podiumMat);
          podium.position.set(bx, podiumH * 0.5 - 0.2, zOff);
          podium.scale.set(w * 1.12, podiumH, d * 1.12);
          chunkGroup.add(podium);

          // Main tower shaft
          const matIdx = (i + b + sIdx) % bldgMats.length;
          const shaft = new THREE.Mesh(isOct ? octBldgGeo : bldgGeo, bldgMats[matIdx]);
          shaft.position.set(bx, podiumH + shaftH * 0.5 - 0.25, zOff);
          shaft.scale.set(w, shaftH, d);
          chunkGroup.add(shaft);

          // Upper stepped setback crown
          const crownMat = bldgMats[(matIdx + 1) % bldgMats.length];
          const crown = new THREE.Mesh(isOct ? octBldgGeo : bldgGeo, crownMat);
          const crownY = podiumH + shaftH + crownH * 0.5 - 0.3;
          crown.position.set(bx, crownY, zOff);
          crown.scale.set(w * 0.68, crownH, d * 0.68);
          chunkGroup.add(crown);

          // Dark parapet + glowing architectural crown band + rooftop mechanical unit/spire
          const topY = podiumH + shaftH + crownH - 0.3;
          const parapet = new THREE.Mesh(bldgGeo, roofCapMat);
          parapet.position.set(bx, topY + 0.35, zOff);
          parapet.scale.set(w * 0.73, 0.8, d * 0.73);
          chunkGroup.add(parapet);

          const neonBand = new THREE.Mesh(bldgGeo, crownGlowMats[(i + b + sIdx) % crownGlowMats.length]);
          neonBand.position.set(bx, topY - 0.5, zOff);
          neonBand.scale.set(w * 0.74, 0.38, d * 0.74);
          chunkGroup.add(neonBand);

          if (b === 0) {
            const signH = Math.min(18, shaftH * 0.45);
            const signStrip = new THREE.Mesh(bldgGeo, crownGlowMats[(i + sIdx) % crownGlowMats.length]);
            signStrip.position.set(bx - side * (w * 0.5 + 0.35), podiumH + signH * 0.5 + 3.0, zOff);
            signStrip.scale.set(0.45, signH, 1.5);
            chunkGroup.add(signStrip);
          }

          if (h > 64 || isOct) {
            const spireH = 10 + ((i + sIdx) % 4) * 3;
            const spire = new THREE.Mesh(spireGeo, metalTrimMat);
            spire.position.set(bx, topY + spireH * 0.5 + 0.6, zOff);
            spire.scale.set(1, spireH, 1);
            chunkGroup.add(spire);
          } else {
            const hvac = new THREE.Mesh(bldgGeo, metalTrimMat);
            hvac.position.set(bx, topY + 1.4, zOff);
            hvac.scale.set(w * 0.34, 1.8, d * 0.34);
            chunkGroup.add(hvac);
          }
        }
      });

      this.chunks.push({ group: chunkGroup, zBase });
      this.group.add(chunkGroup);
    }

    // Distant Illuminated Horizon Broadcast Spire Landmark (tracks forward horizon down the expressway)
    const spireGroup = new THREE.Group();
    const ringWhiteMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 1.75, 2.2), toneMapped: false }),
    );
    const ringAmberMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.15, 0.35), toneMapped: false }),
    );
    const baseS = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(5.5, 11.5, 92, 6)), metalTrimMat);
    baseS.position.y = 46;
    const midS = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(2.6, 5.5, 76, 6)), metalTrimMat);
    midS.position.y = 130;
    const topS = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.18, 1.6, 58, 6)), metalTrimMat);
    topS.position.y = 196;
    spireGroup.add(baseS, midS, topS);

    [
      { y: 54, r: 8.6, mat: ringWhiteMat },
      { y: 92, r: 7.4, mat: ringWhiteMat },
      { y: 128, r: 5.2, mat: ringAmberMat },
      { y: 164, r: 3.9, mat: ringWhiteMat },
      { y: 192, r: 1.8, mat: ringWhiteMat },
      { y: 224, r: 0.9, mat: ringAmberMat },
    ].forEach((d) => {
      const rGeo = this.trackGeo(new THREE.TorusGeometry(d.r, 0.95, 6, 18));
      rGeo.rotateX(Math.PI / 2);
      const rMesh = new THREE.Mesh(rGeo, d.mat);
      rMesh.position.y = d.y;
      spireGroup.add(rMesh);
    });
    spireGroup.position.set(14, -4, 340);
    this.horizonSpire = spireGroup;
    this.group.add(spireGroup);
  }

  private buildTraffic(textures: ProceduralTextureSet): void {
    const kinds: TrafficVehicleKind[] = ['sedan', 'suv', 'sedan', 'van', 'truck', 'sedan'];
    for (let i = 0; i < TRAFFIC_COUNT; i++) {
      const kind = kinds[i % kinds.length];
      const mesh = createTrafficVehicleMesh(kind, i, textures.contactShadow);
      this.group.add(mesh.root);
      const lane = i % 4;
      const oncoming = lane >= 2;
      mesh.root.rotation.y = oncoming ? Math.PI : 0;
      this.traffic.push({
        mesh,
        lane,
        x: HIGHWAY_LANE_CENTERS[lane],
        z: 65 + i * 24,
        speedMs: oncoming ? -(16 + (i % 4) * 2.4) : 21 + (i % 5) * 2.6,
        oncoming,
        wheelAngle: 0,
        nearMissed: false,
      });
    }
  }

  private buildEscalationProps(): void {
    // 1. Outer-Lane Roadwork Cone Closure Zones
    const coneBaseGeo = this.trackGeo(new THREE.BoxGeometry(0.46, 0.06, 0.46));
    const coneBodyGeo = this.trackGeo(new THREE.ConeGeometry(0.18, 0.68, 10));
    const coneStripeGeo = this.trackGeo(new THREE.CylinderGeometry(0.11, 0.145, 0.16, 10));
    const coneBaseMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85, metalness: 0.1 }),
    );
    const coneOrangeMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xff5a1f,
        emissive: 0x7c2d12,
        emissiveIntensity: 0.35,
        roughness: 0.45,
      }),
    );
    const coneStripeMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        emissive: 0xffffff,
        emissiveIntensity: 0.45,
        roughness: 0.25,
      }),
    );
    const hazardStripGeo = this.trackGeo(new THREE.PlaneGeometry(3.15, 26));
    hazardStripGeo.rotateX(-Math.PI / 2);
    const hazardStripMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
      }),
    );
    const pylonPoleGeo = this.trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 1.35, 8));
    const pylonBeaconGeo = this.trackGeo(new THREE.SphereGeometry(0.16, 10, 8));

    for (let i = 0; i < HAZARD_COUNT; i++) {
      const hGroup = new THREE.Group();
      hGroup.visible = false;

      const strip = new THREE.Mesh(hazardStripGeo, hazardStripMat);
      strip.position.y = 0.028;
      hGroup.add(strip);

      for (let c = 0; c < 6; c++) {
        const cz = -11.5 + c * 4.6;
        const cx = (c % 2 === 0 ? -1 : 1) * 0.72;
        const base = new THREE.Mesh(coneBaseGeo, coneBaseMat);
        base.position.set(cx, 0.04, cz);
        const body = new THREE.Mesh(coneBodyGeo, coneOrangeMat);
        body.position.set(cx, 0.38, cz);
        const stripe = new THREE.Mesh(coneStripeGeo, coneStripeMat);
        stripe.position.set(cx, 0.42, cz);
        hGroup.add(base, body, stripe);
      }

      const strobeMats: THREE.MeshBasicMaterial[] = [];
      [-12.6, 12.6].forEach((pz) => {
        const pole = new THREE.Mesh(pylonPoleGeo, coneBaseMat);
        pole.position.set(0, 0.68, pz);
        const strobeMat = this.trackMat(
          new THREE.MeshBasicMaterial({ color: 0xf59e0b, toneMapped: false }),
        );
        strobeMats.push(strobeMat);
        const beacon = new THREE.Mesh(pylonBeaconGeo, strobeMat);
        beacon.position.set(0, 1.42, pz);
        hGroup.add(pole, beacon);
      });

      this.group.add(hGroup);
      this.hazards.push({
        group: hGroup,
        lane: 0,
        x: HIGHWAY_LANE_CENTERS[0],
        z: -200,
        halfLen: 13.0,
        active: false,
        hit: false,
        strobeMats,
      });
    }

    // 2. Glowing Cyan Boost / Multiplier Gates (Single-Lane Expressway Gates)
    const gatePillarGeo = this.trackGeo(new THREE.BoxGeometry(0.24, 3.6, 0.24));
    const gateTopGeo = this.trackGeo(new THREE.BoxGeometry(3.45, 0.28, 0.32));
    const gatePadGeo = this.trackGeo(new THREE.PlaneGeometry(3.1, 4.2));
    gatePadGeo.rotateX(-Math.PI / 2);
    const gatePostDarkMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.8 }),
    );
    const gatePadMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.28,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );

    for (let i = 0; i < BOOST_GATE_COUNT; i++) {
      const gGroup = new THREE.Group();
      gGroup.visible = false;

      const archMat = this.trackMat(
        new THREE.MeshBasicMaterial({ color: new THREE.Color(0.25, 1.5, 2.0), toneMapped: false }),
      );

      [-1.62, 1.62].forEach((px) => {
        const post = new THREE.Mesh(gatePillarGeo, gatePostDarkMat);
        post.position.set(px, 1.8, 0);
        const strip = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(0.12, 3.45, 0.3)),
          archMat,
        );
        strip.position.set(px, 1.8, 0);
        gGroup.add(post, strip);
      });
      const beam = new THREE.Mesh(gateTopGeo, archMat);
      beam.position.set(0, 3.65, 0);
      const pad = new THREE.Mesh(gatePadGeo, gatePadMat);
      pad.position.set(0, 0.032, 0);
      gGroup.add(beam, pad);

      this.group.add(gGroup);
      this.boostGates.push({
        group: gGroup,
        lane: 1,
        x: HIGHWAY_LANE_CENTERS[1],
        z: -200,
        active: false,
        triggered: false,
        archMat,
      });
    }
  }

  public reset(startingRun: boolean, nitroCapacity = 100): void {
    this.playerX = HIGHWAY_LANE_CENTERS[1];
    this.playerZ = 0;
    this.playerVx = 0;
    this.playerSpeed = startingRun ? 24 : 46;
    this.playerHeading = 0;
    this.steerVisual = 0;
    this.wheelSpinAngle = 0;
    this.chassisPitch = 0;
    this.chassisRoll = 0;
    this.chassisHeave = 0;
    this.chassisHeaveVel = 0;
    this.wheelTravel = [0, 0, 0, 0];
    this.wheelVel = [0, 0, 0, 0];
    this.braking = false;
    this.drifting = false;
    this.animClock = 0;

    this.nitroCapacity = nitroCapacity;
    this.nitroAmount = nitroCapacity;
    this.nitroActive = false;
    this.wasNitroActive = false;

    this.score = 0;
    this.comboMultiplier = 1;
    this.comboTimer = 0;
    this.nearMissCount = 0;
    this.maxCombo = 1;
    this.crashed = false;

    this.chunks.forEach((c, idx) => {
      c.zBase = (idx - 2) * CHUNK_LENGTH;
      c.group.position.z = c.zBase;
    });
    if (this.horizonSpire) {
      this.horizonSpire.position.set(14, -4, 340);
    }

    // Hide escalation zones until player clears initial warm-up distance
    this.hazards.forEach((h) => {
      h.active = false;
      h.hit = false;
      h.z = -200;
      h.group.visible = false;
    });
    this.boostGates.forEach((g) => {
      g.active = false;
      g.triggered = false;
      g.z = -200;
      g.group.visible = false;
    });

    // Place initial traffic cleanly ahead with guaranteed open lanes
    this.traffic.forEach((t, idx) => {
      const wave = Math.floor(idx / 3);
      const laneOffset = (idx + wave) % 4;
      const oncoming = laneOffset >= 2;
      t.lane = laneOffset;
      t.oncoming = oncoming;
      t.x = HIGHWAY_LANE_CENTERS[laneOffset];
      t.z = (oncoming ? 140 : 75) + idx * 24 + (idx % 3) * 8;
      t.speedMs = oncoming ? -(16 + (idx % 4) * 2.4) : 21 + (idx % 4) * 2.8;
      t.nearMissed = false;
      t.mesh.root.position.set(t.x, 0.014, t.z);
      t.mesh.root.rotation.y = oncoming ? Math.PI : 0;
    });
  }

  private isLaneBlockedByHazard(lane: number, z: number, padZ: number): boolean {
    for (let i = 0; i < this.hazards.length; i++) {
      const h = this.hazards[i];
      if (!h.active) continue;
      if (h.lane === lane && Math.abs(h.z - z) < h.halfLen + padZ) {
        return true;
      }
    }
    return false;
  }

  private findSafeTrafficSpawn(actor: TrafficActor, minZ: number): void {
    const speedEscalation = Math.min(12, (this.playerZ / 950) * 1.6);
    for (let attempt = 0; attempt < 18; attempt++) {
      const candidateLane = Math.floor(Math.random() * 4);
      const oncoming = candidateLane >= 2;
      const candidateZ = minZ + (oncoming ? 65 : 0) + Math.random() * 165;

      if (this.isLaneBlockedByHazard(candidateLane, candidateZ, 28)) {
        continue;
      }

      let sameLaneBlocked = false;
      const nearbyOccupiedLanes = new Set<number>();

      for (let i = 0; i < this.traffic.length; i++) {
        const other = this.traffic[i];
        if (other === actor) continue;
        const dz = Math.abs(other.z - candidateZ);
        const minGap = (oncoming ? 44 : 28) + actor.mesh.halfLength + other.mesh.halfLength;
        if (other.lane === candidateLane && dz < minGap) {
          sameLaneBlocked = true;
          break;
        }
        if (dz < 18) {
          nearbyOccupiedLanes.add(other.lane);
        }
      }

      // Ensure at least 2 lanes stay navigable across roadwork closures
      for (let h = 0; h < this.hazards.length; h++) {
        const haz = this.hazards[h];
        if (haz.active && Math.abs(haz.z - candidateZ) < haz.halfLen + 18) {
          nearbyOccupiedLanes.add(haz.lane);
        }
      }

      if (!sameLaneBlocked && nearbyOccupiedLanes.size < 2) {
        actor.lane = candidateLane;
        actor.oncoming = oncoming;
        actor.x = HIGHWAY_LANE_CENTERS[candidateLane];
        actor.z = candidateZ;
        actor.speedMs = oncoming
          ? -(16 + Math.random() * 9 + speedEscalation * 0.5)
          : 20 + Math.random() * 12 + speedEscalation;
        actor.nearMissed = false;
        actor.mesh.root.rotation.y = oncoming ? Math.PI : 0;
        return;
      }
    }

    const fallbackLane = (actor.lane + 1) % 2; // Safe same-direction fallback lane
    actor.lane = fallbackLane;
    actor.oncoming = false;
    actor.x = HIGHWAY_LANE_CENTERS[fallbackLane];
    actor.z = minZ + 195;
    actor.speedMs = 24 + speedEscalation;
    actor.nearMissed = false;
    actor.mesh.root.rotation.y = 0;
  }

  private spawnHazardZone(haz: HazardZone, minZ: number): void {
    const outerLanes: [number, number] = [0, 3];
    for (let attempt = 0; attempt < 10; attempt++) {
      const lane = outerLanes[Math.floor(Math.random() * outerLanes.length)];
      const z = minZ + Math.random() * 140;

      // Avoid stacking two roadwork zones near the same Z slice
      let conflict = false;
      for (let i = 0; i < this.hazards.length; i++) {
        const other = this.hazards[i];
        if (other !== haz && other.active && Math.abs(other.z - z) < 110) {
          conflict = true;
          break;
        }
      }
      for (let i = 0; i < this.boostGates.length; i++) {
        const gate = this.boostGates[i];
        if (gate.active && gate.lane === lane && Math.abs(gate.z - z) < 36) {
          conflict = true;
          break;
        }
      }
      if (!conflict) {
        haz.lane = lane;
        haz.x = HIGHWAY_LANE_CENTERS[lane];
        haz.z = z;
        haz.active = true;
        haz.hit = false;
        haz.group.position.set(haz.x, 0.014, haz.z);
        haz.group.visible = true;
        return;
      }
    }
  }

  private spawnBoostGate(gate: BoostGate, minZ: number): void {
    for (let attempt = 0; attempt < 10; attempt++) {
      const lane = Math.floor(Math.random() * 4);
      const z = minZ + Math.random() * 150;
      if (this.isLaneBlockedByHazard(lane, z, 28)) continue;
      let conflict = false;
      for (let i = 0; i < this.boostGates.length; i++) {
        const other = this.boostGates[i];
        if (other !== gate && other.active && Math.abs(other.z - z) < 95) {
          conflict = true;
          break;
        }
      }
      if (!conflict) {
        gate.lane = lane;
        gate.x = HIGHWAY_LANE_CENTERS[lane];
        gate.z = z;
        gate.active = true;
        gate.triggered = false;
        gate.group.position.set(gate.x, 0.014, gate.z);
        gate.group.visible = true;
        return;
      }
    }
  }

  public computeAttractInput(): InputState {
    // Autopilot weaves cleanly along standard forward lanes (0 & 1) in menu preview
    let blockedCenter = false;
    let bestLane = 1;
    let bestClearance = -1;

    for (let lane = 0; lane < 2; lane++) {
      const lx = HIGHWAY_LANE_CENTERS[lane];
      let minDist = 200;
      for (let i = 0; i < this.traffic.length; i++) {
        const t = this.traffic[i];
        const dz = t.z - this.playerZ;
        if (dz > -4 && dz < 110 && Math.abs(t.x - lx) < 2.2) {
          if (dz < minDist) minDist = dz;
        }
      }
      for (let i = 0; i < this.hazards.length; i++) {
        const h = this.hazards[i];
        if (!h.active) continue;
        const dz = h.z - h.halfLen - this.playerZ;
        if (dz > -8 && dz < 105 && Math.abs(h.x - lx) < 2.2) {
          if (dz < minDist) minDist = dz;
        }
      }
      if (Math.abs(lx - this.playerX) < 1.8 && minDist < 42) {
        blockedCenter = true;
      }
      if (minDist > bestClearance) {
        bestClearance = minDist;
        bestLane = lane;
      }
    }

    const targetX = blockedCenter ? HIGHWAY_LANE_CENTERS[bestLane] : this.playerX;
    const dx = targetX - this.playerX;
    return {
      accelerate: this.playerSpeed < 54,
      brake: false,
      steerLeft: dx > 0.35,
      steerRight: dx < -0.35,
      handbrake: false,
      nitro: false,
    };
  }

  public step(
    input: InputState,
    dt: number,
    isActiveGame: boolean,
    specs?: EffectiveCarSpecs,
  ): HighwayStepResult {
    let eventBanner: string | null = null;
    let wallImpact = 0;
    this.animClock += dt;

    // 1. Nitro activation, drain & passive refill on oncoming risk
    const wantNitro = isActiveGame && !this.crashed && input.nitro && !input.brake && this.nitroAmount > 2;
    this.nitroActive = wantNitro;
    const nitroTriggeredNow = this.nitroActive && !this.wasNitroActive;
    this.wasNitroActive = this.nitroActive;

    if (this.nitroActive) {
      this.nitroAmount = Math.max(0, this.nitroAmount - 26 * dt);
    }

    const oncomingActive = isActiveGame && !this.crashed && this.playerX > 0.25;
    if (oncomingActive && !this.nitroActive) {
      this.nitroAmount = Math.min(
        this.nitroCapacity,
        this.nitroAmount + 9.5 * (specs?.nitroRefillMult ?? 1) * dt,
      );
    }

    // 2. Player forward speed scaled by Garage Upgrades + Nitro Boost
    const minCruise = isActiveGame ? 18 : 34;
    const speedMult = isActiveGame && specs ? specs.topSpeedMult : 1.0;
    const accelMult = isActiveGame && specs ? specs.accelMult : 1.0;
    const handlingMult = isActiveGame && specs ? specs.handlingMult : 1.0;
    const nitroBoostMult = this.nitroActive ? 1 + 0.17 * (specs?.nitroPowerMult ?? 1.0) : 1.0;
    const topSpeed = 79.0 * speedMult * nitroBoostMult; // Up to ~340+ km/h with hypercar + nitro
    this.braking = input.brake || input.handbrake;

    if ((input.accelerate || this.nitroActive) && !input.brake) {
      const ratio = Math.max(0, this.playerSpeed / topSpeed);
      const accelBoost = this.nitroActive ? 1.6 : 1.0;
      this.playerSpeed = Math.min(
        topSpeed,
        this.playerSpeed + 28 * accelMult * accelBoost * (1 - 0.58 * ratio * ratio) * dt,
      );
    } else if (input.brake) {
      this.playerSpeed = Math.max(minCruise, this.playerSpeed - 46 * handlingMult * dt);
    } else {
      this.playerSpeed = Math.max(minCruise, this.playerSpeed - (this.playerSpeed * 0.18 + 1.2) * dt);
    }

    // 3. Crisp lane-weaving lateral physics (+X = left, -X = right)
    const steerInput = (input.steerLeft ? 1 : 0) - (input.steerRight ? 1 : 0);
    const maxLatSpeed = (13.5 + Math.min(4.5, this.playerSpeed * 0.06)) * handlingMult;
    const targetVx = steerInput * maxLatSpeed;
    const responsiveness = (input.handbrake ? 14 : 11.5) * handlingMult;
    this.playerVx += (targetVx - this.playerVx) * Math.min(1, dt * responsiveness);

    this.playerX += this.playerVx * dt;
    this.playerZ += this.playerSpeed * dt;

    // Update heading before clamping so rotated car footprint never clips side barriers
    const targetHeading = Math.max(
      -0.28,
      Math.min(0.28, (this.playerVx / Math.max(20, this.playerSpeed)) * 1.15),
    );
    this.playerHeading += (targetHeading - this.playerHeading) * Math.min(1, dt * 12);

    const latExtent =
      Math.abs(Math.sin(this.playerHeading)) * 2.52 +
      Math.abs(Math.cos(this.playerHeading)) * 1.24;
    const safeLimitX = Math.min(BARRIER_LIMIT_X, ROAD_WIDTH * 0.5 - latExtent - 0.16);

    // Barrier clamp with gentle rebound & deflection
    if (Math.abs(this.playerX) > safeLimitX) {
      const sign = Math.sign(this.playerX);
      wallImpact = Math.min(1, Math.abs(this.playerVx) / 11);
      this.playerX = sign * safeLimitX;
      this.playerVx = -sign * Math.abs(this.playerVx) * 0.35;
      this.playerSpeed = Math.max(minCruise, this.playerSpeed * 0.94);
      if (this.playerHeading * sign > 0) {
        this.playerHeading *= 0.4;
      }
    }

    // Visual chassis & 4-wheel coilover spring-damper dynamics
    this.steerVisual += (steerInput * 0.38 - this.steerVisual) * Math.min(1, dt * 14);
    this.wheelSpinAngle += (this.playerSpeed / 0.36) * dt;

    const hwyBumpScale = Math.min(1, this.playerSpeed / 12);
    const sampleHwyBump = (zPos: number, xPos: number, sideSign: number): number => {
      const joint = ((zPos % 22) + 22) % 22;
      const seam = joint < 0.7 ? Math.sin((joint / 0.7) * Math.PI) * 0.032 : 0;
      const laneEdgeDist = Math.min(
        Math.abs(xPos + 3.6),
        Math.abs(xPos),
        Math.abs(xPos - 3.6),
      );
      const reflector = laneEdgeDist < 0.24 ? Math.max(0, Math.sin(zPos * 4.5)) * 0.022 : 0;
      const chatter =
        Math.max(0, Math.sin(zPos * 1.2 + sideSign * 0.8) * 0.005 + Math.sin(zPos * 2.9) * 0.004);
      return Math.min(0.08, (seam + reflector + chatter) * hwyBumpScale);
    };

    const hwyTargets: [number, number, number, number] = [
      sampleHwyBump(this.playerZ + 1.42, this.playerX + 0.94, 1),
      sampleHwyBump(this.playerZ + 1.42, this.playerX - 0.94, -1),
      sampleHwyBump(this.playerZ - 1.38, this.playerX + 0.96, 1),
      sampleHwyBump(this.playerZ - 1.38, this.playerX - 0.96, -1),
    ];

    const subDt = dt * 0.5;
    for (let w = 0; w < 4; w++) {
      let pos = this.wheelTravel[w];
      let vel = this.wheelVel[w];
      const target = hwyTargets[w];
      for (let s = 0; s < 2; s++) {
        const acc = (target - pos) * 240 - vel * 21;
        vel += acc * subDt;
        pos += vel * subDt;
      }
      this.wheelTravel[w] = Math.max(0, Math.min(0.085, pos));
      this.wheelVel[w] = vel;
    }

    const avgHwyBump =
      (this.wheelTravel[0] + this.wheelTravel[1] + this.wheelTravel[2] + this.wheelTravel[3]) * 0.25;
    const targetHeave = avgHwyBump * 0.35 - (this.nitroActive ? 0.012 : 0) - wallImpact * 0.03;
    const heaveAcc = (targetHeave - this.chassisHeave) * 145 - this.chassisHeaveVel * 14;
    this.chassisHeaveVel += heaveAcc * dt;
    this.chassisHeave = Math.max(-0.055, Math.min(0.035, this.chassisHeave + this.chassisHeaveVel * dt));

    const frontAvg = (this.wheelTravel[0] + this.wheelTravel[1]) * 0.5;
    const rearAvg = (this.wheelTravel[2] + this.wheelTravel[3]) * 0.5;
    const leftAvg = (this.wheelTravel[0] + this.wheelTravel[2]) * 0.5;
    const rightAvg = (this.wheelTravel[1] + this.wheelTravel[3]) * 0.5;

    const targetPitch =
      (this.braking ? 0.038 : this.nitroActive ? -0.048 : input.accelerate ? -0.025 : 0) +
      (rearAvg - frontAvg) * 0.22;
    const targetRoll = -steerInput * 0.055 + (rightAvg - leftAvg) * 0.18;
    this.chassisPitch += (targetPitch - this.chassisPitch) * Math.min(1, dt * 11);
    this.chassisRoll += (targetRoll - this.chassisRoll) * Math.min(1, dt * 11);
    this.drifting = input.handbrake && Math.abs(this.playerVx) > 4.5;

    // 4. Recycle scrolling highway chunks seamlessly ahead of player
    for (let i = 0; i < this.chunks.length; i++) {
      const c = this.chunks[i];
      if (c.zBase < this.playerZ - CHUNK_LENGTH * 2.5) {
        c.zBase += TOTAL_SPAN;
        c.group.position.z = c.zBase;
      }
    }
    if (this.horizonSpire) {
      this.horizonSpire.position.z = this.playerZ + 340;
    }

    // 4b. Escalation: Roadwork Cone Hazard Zones (unlock after 320m) & Cyan Boost Gates (unlock after 220m)
    const strobeFlash = Math.sin(this.animClock * 11.0) > 0;
    for (let i = 0; i < this.hazards.length; i++) {
      const haz = this.hazards[i];
      if (isActiveGame && this.playerZ > 320 + i * 160 && (!haz.active || haz.z < this.playerZ - 26)) {
        this.spawnHazardZone(haz, this.playerZ + 175 + i * 95);
      }
      if (!haz.active) continue;

      const sCol = strobeFlash ? 0xfbbf24 : 0x451a03;
      for (let s = 0; s < haz.strobeMats.length; s++) {
        haz.strobeMats[s].color.setHex(sCol);
      }

      if (isActiveGame && !this.crashed && !haz.hit) {
        const dx = Math.abs(haz.x - this.playerX);
        const dz = Math.abs(haz.z - this.playerZ);
        if (dx < 1.55 && dz < haz.halfLen) {
          haz.hit = true;
          this.playerSpeed = Math.max(minCruise, this.playerSpeed * 0.72);
          this.comboMultiplier = 1;
          this.comboTimer = 0;
          wallImpact = Math.max(wallImpact, 0.48);
          eventBanner = 'ROADWORK CONE HIT! COMBO LOST';
        }
      }
    }

    const gatePulse = 0.72 + Math.sin(this.animClock * 5.2) * 0.28;
    for (let i = 0; i < this.boostGates.length; i++) {
      const gate = this.boostGates[i];
      if (isActiveGame && this.playerZ > 220 + i * 150 && (!gate.active || gate.z < this.playerZ - 20)) {
        this.spawnBoostGate(gate, this.playerZ + 185 + i * 110);
      }
      if (!gate.active) continue;

      gate.archMat.color.setRGB(0.2 * gatePulse, 1.45 * gatePulse, 2.0 * gatePulse);

      if (isActiveGame && !this.crashed && !gate.triggered) {
        const dx = Math.abs(gate.x - this.playerX);
        const dz = Math.abs(gate.z - this.playerZ);
        if (dx < 1.68 && dz < 2.2) {
          gate.triggered = true;
          this.comboMultiplier = Math.min(10, this.comboMultiplier + 1);
          if (this.comboMultiplier > this.maxCombo) {
            this.maxCombo = this.comboMultiplier;
          }
          this.comboTimer = this.comboDuration;
          const gateBonus = 500 * this.comboMultiplier;
          this.score += gateBonus;
          this.nitroAmount = Math.min(
            this.nitroCapacity,
            this.nitroAmount + 30 * (specs?.nitroRefillMult ?? 1),
          );
          eventBanner = `BOOST GATE! +${gateBonus} (${this.comboMultiplier}x)`;
        }
      }
    }

    // 5. Step traffic, check near-misses & collisions (per-vehicle dimensions)
    for (let i = 0; i < this.traffic.length; i++) {
      const t = this.traffic[i];
      t.z += t.speedMs * dt;
      t.wheelAngle += (Math.abs(t.speedMs) / 0.32) * dt;

      if (t.z < this.playerZ - 32) {
        this.findSafeTrafficSpawn(t, this.playerZ + 175);
      }

      t.mesh.root.position.set(t.x, 0.014, t.z);
      for (let w = 0; w < t.mesh.wheels.length; w++) {
        t.mesh.wheels[w].rotation.x = t.wheelAngle;
      }

      if (isActiveGame && !this.crashed) {
        const dx = Math.abs(t.x - this.playerX);
        const dz = Math.abs(t.z - this.playerZ);

        // Hard traffic crash hitbox scaled by vehicle footprint
        if (dx < t.mesh.halfWidth + 0.92 && dz < t.mesh.halfLength + 1.98) {
          this.crashed = true;
          this.playerSpeed = 0;
          this.nitroActive = false;
          wallImpact = 1.0;
          break;
        }

        // High-speed near-miss detection (+ Nitro Refill + Oncoming 2x Bonus!)
        if (!t.nearMissed && dx < t.mesh.halfWidth + 2.15 && dz < t.mesh.halfLength + 2.75 && this.playerSpeed > 28) {
          t.nearMissed = true;
          this.nearMissCount += 1;
          this.comboMultiplier = Math.min(10, this.comboMultiplier + 1);
          if (this.comboMultiplier > this.maxCombo) {
            this.maxCombo = this.comboMultiplier;
          }
          this.comboTimer = this.comboDuration;
          const oncomingBonus = t.oncoming ? 2 : 1;
          const bonus = 250 * this.comboMultiplier * oncomingBonus;
          this.score += bonus;

          const nitroGain = (t.oncoming ? 34 : 22) * (specs?.nitroRefillMult ?? 1);
          this.nitroAmount = Math.min(this.nitroCapacity, this.nitroAmount + nitroGain);

          eventBanner = t.oncoming
            ? `ONCOMING PASS! +${bonus} (${this.comboMultiplier}x)`
            : `NEAR MISS! +${bonus} (${this.comboMultiplier}x)`;
        }
      }
    }

    // 6. Continuous speed-scaled score (2x in oncoming lanes!) & combo decay
    if (isActiveGame && !this.crashed) {
      if (this.comboTimer > 0) {
        this.comboTimer -= dt;
        if (this.comboTimer <= 0) {
          this.comboTimer = 0;
          this.comboMultiplier = 1;
        }
      }
      const oncomingMult = oncomingActive ? 2 : 1;
      const speedBonusRate = Math.max(0, (this.playerSpeed - 18) * 3.8);
      this.score += speedBonusRate * this.comboMultiplier * oncomingMult * dt;
    }

    const swerveScrub =
      Math.abs(this.playerVx) > 5.8 && this.playerSpeed > 24
        ? Math.min(0.82, ((Math.abs(this.playerVx) - 5.8) / 8.5) * Math.min(1, this.playerSpeed / 46))
        : 0;
    const hwyLaunchSpin =
      this.nitroActive && this.playerSpeed < 29 ? 0.55 * (1 - this.playerSpeed / 29) : 0;
    const rearSmokeIntensity = Math.min(1, Math.max(this.drifting ? 0.85 : 0, swerveScrub, hwyLaunchSpin));
    const frontSmokeIntensity =
      this.braking && this.playerSpeed > 26
        ? Math.min(0.7, ((this.playerSpeed - 26) / 38) * 0.7)
        : 0;

    return {
      score: Math.round(this.score),
      distanceKm: this.playerZ / 1000,
      comboMultiplier: this.comboMultiplier,
      comboTimerRatio: this.comboDuration > 0 ? this.comboTimer / this.comboDuration : 0,
      nearMissCount: this.nearMissCount,
      maxCombo: this.maxCombo,
      wallImpact,
      skidIntensity: this.drifting ? 0.65 : 0,
      rearSmokeIntensity,
      frontSmokeIntensity,
      crashed: this.crashed,
      eventBanner,
      nitroRatio: this.nitroCapacity > 0 ? Math.max(0, Math.min(1, this.nitroAmount / this.nitroCapacity)) : 0,
      nitroActive: this.nitroActive,
      oncomingActive,
      nitroTriggeredNow,
    };
  }

  public dispose(): void {
    this.traffic.forEach((t) => t.mesh.dispose());
    this.treeAssets?.dispose();
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.localTextures.forEach((t) => t.dispose());
  }
}
