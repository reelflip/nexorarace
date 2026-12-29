import * as THREE from 'three';
import { buildArchitecturalSkyline, CitySkylinePlacement } from './cityArchitecture';
import { ProceduralTextureSet } from './textures';
import { getTrackLayoutConfig } from './trackLayouts';
import { TrackLayoutId } from './types';
import { createWetRoadMaterial, createWetRoadUniforms, WetRoadUniforms } from './wetRoadShader';

export interface TrackSample {
  index: number;
  t: number;
  distance: number;
  position: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3; // Horizontal right vector (tangent x up)
  normal: THREE.Vector3; // Surface normal
}

export interface TrackProjection {
  sample: TrackSample;
  lateralOffset: number; // + = right of center, - = left of center
  distanceSq: number;
  headingAngle: number;
}

export interface DriftClippingZone {
  index: number;
  x: number;
  y: number;
  z: number;
  heading: number;
  sideSign: -1 | 1;
  radius: number;
}

export interface CityCircuit {
  layoutId: TrackLayoutId;
  layoutName: string;
  curve: THREE.CatmullRomCurve3;
  samples: TrackSample[];
  totalLength: number;
  roadHalfWidth: number;
  barrierHalfWidth: number;
  roadSurfaceOffset: number;
  checkpointDistances: number[];
  driftClippingZones: DriftClippingZone[];
  group: THREE.Group;
  getClosestSample: (x: number, y: number, z: number, hintIndex?: number) => TrackProjection;
  getSampleAtDistance: (distance: number) => TrackSample;
  getHeightAtDistance: (distance: number) => number;
  isPointInUnderpass: (x: number, y: number, z: number) => boolean;
  updateVisuals: (timeSec: number) => void;
  getMinimapPath: () => { points: Array<{ x: number; z: number }>; bounds: { minX: number; maxX: number; minZ: number; maxZ: number } };
  dispose: () => void;
}

const SAMPLE_COUNT = 640;
const ROAD_WIDTH = 18;
const ROAD_HALF_WIDTH = ROAD_WIDTH * 0.5;
const BARRIER_HALF_WIDTH = ROAD_HALF_WIDTH + 0.7;

export function createCityCircuit(
  textures: ProceduralTextureSet,
  layoutId: TrackLayoutId = 'metro-loop',
  wetRoadUniforms: WetRoadUniforms = createWetRoadUniforms(),
): CityCircuit {
  const layoutConfig = getTrackLayoutConfig(layoutId);
  const curve = new THREE.CatmullRomCurve3(
    layoutConfig.controlPoints.map((p) => new THREE.Vector3(p.x, p.y, p.z)),
    true,
    'centripetal',
    0.5,
  );
  const totalLength = curve.getLength();

  const samples: TrackSample[] = [];
  const worldUp = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const t = i / SAMPLE_COUNT;
    const position = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    const flatTangent = new THREE.Vector3(tangent.x, 0, tangent.z).normalize();
    const right = new THREE.Vector3().crossVectors(flatTangent, worldUp).normalize();
    const normal = new THREE.Vector3().crossVectors(right, tangent).normalize();
    samples.push({
      index: i,
      t,
      distance: t * totalLength,
      position,
      tangent,
      right,
      normal,
    });
  }

  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const localTextures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    localTextures.push(t);
    return t;
  };

  // 1. Twilight Sky Dome
  const skyGeo = trackGeo(new THREE.SphereGeometry(680, 32, 20));
  const skyMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: textures.sky,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    }),
  );
  group.add(new THREE.Mesh(skyGeo, skyMat));

  // 2. Base Urban City-Block Ground Plane (below road level so road never Z-fights)
  const groundGeo = trackGeo(new THREE.PlaneGeometry(1100, 1100));
  groundGeo.rotateX(-Math.PI / 2);
  const groundMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.urbanGround,
      roughness: 0.92,
      metalness: 0.08,
    }),
  );
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.position.y = -0.18;
  groundMesh.receiveShadow = true;
  group.add(groundMesh);

  // 3. Build Closed-Loop Asphalt Ribbon, Raised Curbs, & Concrete Barriers
  const buildRibbon = (
    halfWidthStart: number,
    halfWidthEnd: number,
    heightOffsetStart: number,
    heightOffsetEnd: number,
    uRepeat: number,
    vScale: number,
    DoubleSided = false,
  ): THREE.BufferGeometry => {
    const pos: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let i = 0; i <= SAMPLE_COUNT; i++) {
      const s = samples[i % SAMPLE_COUNT];
      const v = (i / SAMPLE_COUNT) * totalLength * vScale;

      const pLeft = s.position
        .clone()
        .addScaledVector(s.right, halfWidthStart)
        .addScaledVector(worldUp, heightOffsetStart);
      const pRight = s.position
        .clone()
        .addScaledVector(s.right, halfWidthEnd)
        .addScaledVector(worldUp, heightOffsetEnd);

      pos.push(pLeft.x, pLeft.y, pLeft.z, pRight.x, pRight.y, pRight.z);
      uvs.push(0, v, uRepeat, v);

      if (i < SAMPLE_COUNT) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, b, c, b, d, c);
        if (DoubleSided) {
          indices.push(a, c, b, b, c, d);
        }
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return trackGeo(geo);
  };

  // Main Rainy Urban Asphalt Surface with subtle aggregate roughness & shallow water sheen
  const roadGeo = buildRibbon(-ROAD_HALF_WIDTH, ROAD_HALF_WIDTH, 0.02, 0.02, 1, 0.08, false);
  const roadMat = trackMat(
    createWetRoadMaterial({
      map: textures.asphalt,
      roughnessMap: textures.asphaltRoughness,
      normalMap: textures.asphaltNormal,
      sharedUniforms: wetRoadUniforms,
      roughness: 0.64,
      metalness: 0.04,
      clearcoat: 0.38,
      clearcoatRoughness: 0.24,
      envMapIntensity: 0.56,
      normalScale: 0.44,
      cacheKeySuffix: 'circuit',
    }),
  );
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  // Bridge underside deck slab (for realism when driving underneath)
  const deckUnderGeo = buildRibbon(-ROAD_HALF_WIDTH - 1.1, ROAD_HALF_WIDTH + 1.1, -0.55, -0.55, 1, 0.05, true);
  const deckUnderMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.85,
      metalness: 0.15,
    }),
  );
  group.add(new THREE.Mesh(deckUnderGeo, deckUnderMat));

  // Left & Right Curbs
  const curbMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.curb,
      roughness: 0.65,
      metalness: 0.05,
    }),
  );
  const leftCurbGeo = buildRibbon(-ROAD_HALF_WIDTH - 0.8, -ROAD_HALF_WIDTH + 0.05, 0.05, 0.03, 1, 0.25);
  const rightCurbGeo = buildRibbon(ROAD_HALF_WIDTH - 0.05, ROAD_HALF_WIDTH + 0.8, 0.03, 0.05, 1, 0.25);
  const leftCurb = new THREE.Mesh(leftCurbGeo, curbMat);
  const rightCurb = new THREE.Mesh(rightCurbGeo, curbMat);
  leftCurb.receiveShadow = true;
  rightCurb.receiveShadow = true;
  group.add(leftCurb, rightCurb);

  // Left & Right Concrete Jersey Barrier Walls (Extruded vertical walls)
  const barrierMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.barrier,
      roughness: 0.8,
      metalness: 0.1,
      side: THREE.DoubleSide,
    }),
  );

  const buildBarrierWall = (sideSign: -1 | 1): THREE.BufferGeometry => {
    const xOffsetInner = sideSign * BARRIER_HALF_WIDTH;
    const xOffsetOuter = sideSign * (BARRIER_HALF_WIDTH + 0.45);
    const wallHeight = 1.05;
    const pos: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let i = 0; i <= SAMPLE_COUNT; i++) {
      const s = samples[i % SAMPLE_COUNT];
      const v = (i / SAMPLE_COUNT) * totalLength * 0.22;

      const b0 = s.position.clone().addScaledVector(s.right, xOffsetInner).addScaledVector(worldUp, -0.5);
      const t0 = s.position.clone().addScaledVector(s.right, xOffsetInner).addScaledVector(worldUp, wallHeight);
      const t1 = s.position.clone().addScaledVector(s.right, xOffsetOuter).addScaledVector(worldUp, wallHeight);
      const b1 = s.position.clone().addScaledVector(s.right, xOffsetOuter).addScaledVector(worldUp, -0.5);

      pos.push(
        b0.x, b0.y, b0.z,
        t0.x, t0.y, t0.z,
        t1.x, t1.y, t1.z,
        b1.x, b1.y, b1.z,
      );
      uvs.push(v, 0, v, 1, v, 0.2, v, 0);

      if (i < SAMPLE_COUNT) {
        const base = i * 4;
        const next = (i + 1) * 4;
        // Inner face
        indices.push(base, base + 1, next, base + 1, next + 1, next);
        // Top cap
        indices.push(base + 1, base + 2, next + 1, base + 2, next + 2, next + 1);
        // Outer face
        indices.push(base + 2, base + 3, next + 2, base + 3, next + 3, next + 2);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return trackGeo(geo);
  };

  const leftWall = new THREE.Mesh(buildBarrierWall(-1), barrierMat);
  const rightWall = new THREE.Mesh(buildBarrierWall(1), barrierMat);
  leftWall.castShadow = true;
  leftWall.receiveShadow = true;
  rightWall.castShadow = true;
  rightWall.receiveShadow = true;
  group.add(leftWall, rightWall);

  // 4. Start / Finish Line Strip & Illuminated Gantry
  const startSample = samples[0];
  const sfStripGeo = trackGeo(new THREE.PlaneGeometry(ROAD_WIDTH, 4.2));
  sfStripGeo.rotateX(-Math.PI / 2);
  const sfStripMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.startFinish,
      roughness: 0.6,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const sfStrip = new THREE.Mesh(sfStripGeo, sfStripMat);
  sfStrip.position.copy(startSample.position).add(new THREE.Vector3(0, 0.05, 0));
  sfStrip.rotation.y = Math.atan2(startSample.tangent.x, startSample.tangent.z);
  group.add(sfStrip);

  const gantryGroup = new THREE.Group();
  gantryGroup.position.copy(startSample.position);
  gantryGroup.rotation.y = Math.atan2(startSample.tangent.x, startSample.tangent.z);

  const gantryPillarMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8, roughness: 0.3 }),
  );
  const gantryAccentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfb923c,
      emissive: 0xf97316,
      emissiveIntensity: 2.2,
      roughness: 0.25,
    }),
  );

  // Urban Zebra Crosswalk strips before Start/Finish & key urban intersections
  const crosswalkGeo = trackGeo(new THREE.PlaneGeometry(ROAD_WIDTH - 0.8, 3.6));
  crosswalkGeo.rotateX(-Math.PI / 2);
  const crosswalkMat = trackMat(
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
  const cwOffsets = [0.015, 0.17, 0.34, 0.51, 0.68, 0.85];
  cwOffsets.forEach((tVal) => {
    const s = samples[Math.floor(tVal * SAMPLE_COUNT) % SAMPLE_COUNT];
    const cw = new THREE.Mesh(crosswalkGeo, crosswalkMat);
    cw.position.copy(s.position).addScaledVector(s.normal, 0.036);
    cw.quaternion.setFromUnitVectors(worldUp, s.normal);
    cw.rotateY(Math.atan2(s.tangent.x, s.tangent.z));
    cw.receiveShadow = true;
    group.add(cw);
  });

  const pillarGeo = trackGeo(new THREE.BoxGeometry(0.9, 7.6, 0.9));
  [-BARRIER_HALF_WIDTH - 0.72, BARRIER_HALF_WIDTH + 0.72].forEach((x) => {
    const pillar = new THREE.Mesh(pillarGeo, gantryPillarMat);
    pillar.position.set(x, 3.8, 0);
    pillar.castShadow = true;
    gantryGroup.add(pillar);
  });

  const crossBeamGeo = trackGeo(new THREE.BoxGeometry(ROAD_WIDTH + 4.4, 1.4, 1.1));
  const crossBeam = new THREE.Mesh(crossBeamGeo, gantryPillarMat);
  crossBeam.position.set(0, 7.3, 0);
  crossBeam.castShadow = true;
  gantryGroup.add(crossBeam);

  const lightStripGeo = trackGeo(new THREE.BoxGeometry(ROAD_WIDTH + 2.2, 0.25, 1.18));
  const lightStrip = new THREE.Mesh(lightStripGeo, gantryAccentMat);
  lightStrip.position.set(0, 7.3, 0);
  gantryGroup.add(lightStrip);
  group.add(gantryGroup);

  // 5. Bridge Piers & Curved Underpass Tunnel Portal Structure
  const pierGeo = trackGeo(new THREE.BoxGeometry(1.5, 7.2, 2.0));
  layoutConfig.pierTValues.forEach((t) => {
    const s = samples[Math.floor(t * SAMPLE_COUNT) % SAMPLE_COUNT];
    if (s.position.y > 2.0) {
      const pierYaw = Math.atan2(s.tangent.x, s.tangent.z);
      [-ROAD_HALF_WIDTH + 1.2, ROAD_HALF_WIDTH - 1.2].forEach((offset) => {
        const p = s.position.clone().addScaledVector(s.right, offset);
        // Never place a pier inside or close to any lower road segment
        let clearOfLowerRoad = true;
        for (let k = 0; k < SAMPLE_COUNT; k += 2) {
          const other = samples[k];
          if (other.position.y >= s.position.y - 0.5) continue;
          const dx = p.x - other.position.x;
          const dz = p.z - other.position.z;
          if (dx * dx + dz * dz < (BARRIER_HALF_WIDTH + 2.5) ** 2) {
            clearOfLowerRoad = false;
            break;
          }
        }
        if (clearOfLowerRoad) {
          const topY = s.position.y - 0.55;
          const bottomY = -0.35;
          const pierHeight = Math.max(0.8, topY - bottomY);
          const pier = new THREE.Mesh(pierGeo, gantryPillarMat);
          pier.position.set(p.x, bottomY + pierHeight * 0.5, p.z);
          pier.rotation.y = pierYaw;
          pier.scale.y = pierHeight / 7.2;
          pier.castShadow = true;
          group.add(pier);
        }
      });
    }
  });

  let underpassBounds: { minX: number; maxX: number; minZ: number; maxZ: number; maxY: number } | null = null;

  if (layoutConfig.hasUnderpassTunnel) {
    // Curved Underpass Tunnel Side Walls, Covered Concrete Ceiling & Warm Recessed Luminaire Strips
    const tunnelIndices: number[] = [];
    for (let i = 0; i < SAMPLE_COUNT; i++) {
      const sp = samples[i].position;
      if (sp.y < 1.2 && Math.abs(sp.z) <= 15 && Math.abs(sp.x) < 16) {
        tunnelIndices.push(i);
      }
    }

    if (tunnelIndices.length >= 2) {
      underpassBounds = { minX: -16, maxX: 16, minZ: -15, maxZ: 15, maxY: 5.8 };

      const tunnelMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0x1e2532, roughness: 0.78, metalness: 0.2 }),
      );
      const tunnelCeilingMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0x151b26, roughness: 0.85, metalness: 0.15 }),
      );
      const tunnelLedMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 1.9 }),
      );
      const ceilingLightMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0xfff3d6, emissive: 0xffb347, emissiveIntensity: 2.5 }),
      );

      const buildCurvedTunnelWall = (sideSign: -1 | 1, innerOff: number, outerOff: number, yMin: number, yMax: number): THREE.BufferGeometry => {
        const pos: number[] = [];
        const indices: number[] = [];
        const n = tunnelIndices.length;

        for (let k = 0; k < n; k++) {
          const s = samples[tunnelIndices[k]];
          const inB = s.position.clone().addScaledVector(s.right, sideSign * innerOff);
          const outB = s.position.clone().addScaledVector(s.right, sideSign * outerOff);
          pos.push(
            inB.x, yMin, inB.z,
            inB.x, yMax, inB.z,
            outB.x, yMax, outB.z,
            outB.x, yMin, outB.z,
          );
          if (k < n - 1) {
            const b = k * 4;
            const nx = (k + 1) * 4;
            if (sideSign > 0) {
              indices.push(b, b + 1, nx, b + 1, nx + 1, nx);
              indices.push(b + 1, b + 2, nx + 1, b + 2, nx + 2, nx + 1);
              indices.push(b + 2, b + 3, nx + 2, b + 3, nx + 3, nx + 2);
            } else {
              indices.push(b, nx, b + 1, b + 1, nx, nx + 1);
              indices.push(b + 1, nx + 1, b + 2, b + 2, nx + 1, nx + 2);
              indices.push(b + 2, nx + 2, b + 3, b + 3, nx + 2, nx + 3);
            }
          }
        }
        // End caps at entry & exit portals
        const last = (n - 1) * 4;
        if (sideSign > 0) {
          indices.push(0, 3, 1, 1, 3, 2);
          indices.push(last, last + 1, last + 3, last + 1, last + 2, last + 3);
        } else {
          indices.push(0, 1, 3, 1, 2, 3);
          indices.push(last, last + 3, last + 1, last + 1, last + 3, last + 2);
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        geo.setIndex(indices);
        geo.computeVertexNormals();
        return trackGeo(geo);
      };

      const buildTunnelRoofSlab = (leftOff: number, rightOff: number, yBottom: number, yTop: number): THREE.BufferGeometry => {
        const pos: number[] = [];
        const indices: number[] = [];
        const n = tunnelIndices.length;
        for (let k = 0; k < n; k++) {
          const s = samples[tunnelIndices[k]];
          const pL = s.position.clone().addScaledVector(s.right, leftOff);
          const pR = s.position.clone().addScaledVector(s.right, rightOff);
          pos.push(
            pL.x, yBottom, pL.z,
            pR.x, yBottom, pR.z,
            pR.x, yTop, pR.z,
            pL.x, yTop, pL.z,
          );
          if (k < n - 1) {
            const b = k * 4;
            const nx = (k + 1) * 4;
            // Bottom soffit face (facing down toward road)
            indices.push(b, b + 1, nx, b + 1, nx + 1, nx);
            // Top cap
            indices.push(b + 2, b + 3, nx + 2, b + 3, nx + 3, nx + 2);
            // Side edges
            indices.push(b, nx, b + 3, b + 3, nx, nx + 3);
            indices.push(b + 1, b + 2, nx + 1, b + 2, nx + 2, nx + 1);
          }
        }
        const last = (n - 1) * 4;
        indices.push(0, 3, 1, 1, 3, 2);
        indices.push(last, last + 1, last + 3, last + 1, last + 2, last + 3);

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        geo.setIndex(indices);
        geo.computeVertexNormals();
        return trackGeo(geo);
      };

      const innerWallOffset = BARRIER_HALF_WIDTH + 0.55;
      const outerWallOffset = BARRIER_HALF_WIDTH + 1.85;
      ([-1, 1] as const).forEach((sideSign) => {
        const wall = new THREE.Mesh(
          buildCurvedTunnelWall(sideSign, innerWallOffset, outerWallOffset, -0.4, 5.95),
          tunnelMat,
        );
        wall.receiveShadow = true;
        group.add(wall);

        const led = new THREE.Mesh(
          buildCurvedTunnelWall(sideSign, innerWallOffset - 0.08, innerWallOffset + 0.04, 4.45, 4.65),
          tunnelLedMat,
        );
        group.add(led);
      });

      // Covered Concrete Ceiling Slab (y = 5.65..5.95, cleanly below y = 6.25 overpass deck underside!)
      const ceilingSlab = new THREE.Mesh(
        buildTunnelRoofSlab(-outerWallOffset, outerWallOffset, 5.65, 5.95),
        tunnelCeilingMat,
      );
      ceilingSlab.receiveShadow = true;
      group.add(ceilingSlab);

      // Recessed twin ceiling luminaire strips running down the covered underpass soffit
      [-3.4, 3.4].forEach((cx) => {
        const strip = new THREE.Mesh(
          buildTunnelRoofSlab(cx - 0.24, cx + 0.24, 5.59, 5.66),
          ceilingLightMat,
        );
        group.add(strip);
      });

      // Portal entry & exit fascia headers
      const portalHeaderGeo = trackGeo(new THREE.BoxGeometry(outerWallOffset * 2, 0.72, 0.85));
      [tunnelIndices[0], tunnelIndices[tunnelIndices.length - 1]].forEach((sIdx) => {
        const ps = samples[sIdx];
        const header = new THREE.Mesh(portalHeaderGeo, tunnelMat);
        header.position.set(ps.position.x, 5.56, ps.position.z);
        header.rotation.y = Math.atan2(ps.tangent.x, ps.tangent.z);
        group.add(header);
      });
    }
  }

  // 6. Ordered Checkpoints (6 total: index 0 is finish line, 1..5 around the track)
  const numCheckpoints = 6;
  const checkpointDistances: number[] = [];
  const cpPillarGeo = trackGeo(new THREE.BoxGeometry(0.45, 4.6, 0.45));
  const cpBeamGeo = trackGeo(new THREE.BoxGeometry(ROAD_WIDTH + 3.0, 0.28, 0.35));
  const isDriftTrack = layoutConfig.id === 'drift-touge';
  const cpMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: isDriftTrack ? 0xf97316 : 0x38bdf8,
      emissive: isDriftTrack ? 0xea580c : 0x0ea5e9,
      emissiveIntensity: isDriftTrack ? 1.6 : 1.1,
      roughness: 0.3,
    }),
  );

  for (let i = 0; i < numCheckpoints; i++) {
    const dist = (i / numCheckpoints) * totalLength;
    checkpointDistances.push(dist);
    if (i > 0) {
      const s = samples[Math.floor((i / numCheckpoints) * SAMPLE_COUNT) % SAMPLE_COUNT];
      const arch = new THREE.Group();
      arch.position.copy(s.position);
      arch.rotation.y = Math.atan2(s.tangent.x, s.tangent.z);

      [-BARRIER_HALF_WIDTH - 0.55, BARRIER_HALF_WIDTH + 0.55].forEach((x) => {
        const p = new THREE.Mesh(cpPillarGeo, gantryPillarMat);
        p.position.set(x, 2.3, 0);
        arch.add(p);
      });
      const beam = new THREE.Mesh(cpBeamGeo, cpMat);
      beam.position.set(0, 4.7, 0);
      arch.add(beam);
      group.add(arch);
    }
  }

  // 6b. Glowing Animated Chevron Corner Warning Signs + Drift King Apex Clipping Zones
  const chevronCanvas = document.createElement('canvas');
  chevronCanvas.width = 256;
  chevronCanvas.height = 128;
  const chCtx = chevronCanvas.getContext('2d')!;
  chCtx.fillStyle = '#0B0F17';
  chCtx.fillRect(0, 0, 256, 128);
  chCtx.strokeStyle = '#F97316';
  chCtx.lineWidth = 6;
  chCtx.strokeRect(3, 3, 250, 122);
  const drawChevron = (cx: number, fill: string) => {
    chCtx.fillStyle = fill;
    chCtx.beginPath();
    chCtx.moveTo(cx - 24, 22);
    chCtx.lineTo(cx + 8, 22);
    chCtx.lineTo(cx + 34, 64);
    chCtx.lineTo(cx + 8, 106);
    chCtx.lineTo(cx - 24, 106);
    chCtx.lineTo(cx + 2, 64);
    chCtx.closePath();
    chCtx.fill();
  };
  drawChevron(54, '#F59E0B');
  drawChevron(126, '#F97316');
  drawChevron(198, '#FACC15');
  const chevronTex = trackTex(new THREE.CanvasTexture(chevronCanvas));
  chevronTex.colorSpace = THREE.SRGBColorSpace;
  chevronTex.needsUpdate = true;

  const chevronBoardMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: chevronTex,
      emissiveMap: chevronTex,
      emissive: 0xff9f2e,
      emissiveIntensity: 1.5,
      roughness: 0.28,
      metalness: 0.25,
    }),
  );
  const signPostGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.09, 2.5, 8));
  const signBoardGeo = trackGeo(new THREE.BoxGeometry(2.6, 1.15, 0.14));

  const cornerCandidates: Array<{ idx: number; absTurn: number; turnRight: boolean }> = [];
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const sPrev = samples[(i - 8 + SAMPLE_COUNT) % SAMPLE_COUNT];
    const sCurr = samples[i];
    const sNext = samples[(i + 8) % SAMPLE_COUNT];
    const dTanX = sNext.tangent.x - sPrev.tangent.x;
    const dTanZ = sNext.tangent.z - sPrev.tangent.z;
    const turnRightVal = dTanX * sCurr.right.x + dTanZ * sCurr.right.z;
    const absTurn = Math.abs(turnRightVal);
    if (absTurn > 0.21) {
      cornerCandidates.push({ idx: i, absTurn, turnRight: turnRightVal >= 0 });
    }
  }

  const selectedCorners: Array<{ idx: number; absTurn: number; turnRight: boolean }> = [];
  const sortedBySharpness = [...cornerCandidates].sort((a, b) => b.absTurn - a.absTurn);
  for (let i = 0; i < sortedBySharpness.length && selectedCorners.length < 7; i++) {
    const c = sortedBySharpness[i];
    const tooClose = selectedCorners.some((picked) => {
      const diff = Math.abs(picked.idx - c.idx);
      return Math.min(diff, SAMPLE_COUNT - diff) < 42;
    });
    if (!tooClose) {
      selectedCorners.push(c);
    }
  }

  const isSpotClearOfRoad = (px: number, py: number, pz: number, clearanceRadius: number): boolean => {
    const minSq = clearanceRadius * clearanceRadius;
    for (let k = 0; k < SAMPLE_COUNT; k += 4) {
      const other = samples[k];
      if (Math.abs(other.position.y - py) > 2.2) continue;
      const dx = px - other.position.x;
      const dz = pz - other.position.z;
      if (dx * dx + dz * dz < minSq) return false;
    }
    return true;
  };

  selectedCorners.forEach((corner) => {
    const outsideSide: -1 | 1 = corner.turnRight ? -1 : 1;
    [-12, -3].forEach((offsetSamples) => {
      const s = samples[(corner.idx + offsetSamples + SAMPLE_COUNT) % SAMPLE_COUNT];
      const signPos = s.position.clone().addScaledVector(s.right, outsideSide * (BARRIER_HALF_WIDTH + 1.15));
      if (!isSpotClearOfRoad(signPos.x, s.position.y, signPos.z, BARRIER_HALF_WIDTH + 0.55)) {
        return;
      }

      const boardGroup = new THREE.Group();
      boardGroup.position.set(signPos.x, s.position.y, signPos.z);
      const baseYaw = Math.atan2(-s.tangent.x, -s.tangent.z);
      boardGroup.rotation.y = baseYaw + outsideSide * 0.28;

      const postL = new THREE.Mesh(signPostGeo, gantryPillarMat);
      postL.position.set(-0.9, 1.25, 0);
      const postR = new THREE.Mesh(signPostGeo, gantryPillarMat);
      postR.position.set(0.9, 1.25, 0);
      const board = new THREE.Mesh(signBoardGeo, chevronBoardMat);
      board.position.set(0, 2.05, 0);
      if (!corner.turnRight) {
        board.scale.x = -1;
      }
      boardGroup.add(postL, postR, board);
      group.add(boardGroup);
    });
  });

  // Drift King Glowing Apex Clipping Zones along Drift Touge corners
  const driftClippingZones: DriftClippingZone[] = [];
  const clippingZoneMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  const clippingPylonMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf97316,
      emissiveIntensity: 2.2,
      roughness: 0.2,
    }),
  );

  if (isDriftTrack) {
    const orderedCorners = [...selectedCorners].sort((a, b) => a.idx - b.idx);
    const clipStripGeo = trackGeo(new THREE.PlaneGeometry(2.1, 6.2));
    clipStripGeo.rotateX(-Math.PI / 2);
    const clipBorderGeo = trackGeo(new THREE.PlaneGeometry(2.35, 6.45));
    clipBorderGeo.rotateX(-Math.PI / 2);
    const clipPylonGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.14, 1.55, 8));

    orderedCorners.forEach((corner, zIdx) => {
      const s = samples[corner.idx];
      const insideSide: -1 | 1 = corner.turnRight ? 1 : -1;
      const zoneCenter = s.position
        .clone()
        .addScaledVector(s.right, insideSide * (ROAD_HALF_WIDTH - 1.35));
      const yaw = Math.atan2(s.tangent.x, s.tangent.z);

      const zoneMesh = new THREE.Mesh(clipStripGeo, clippingZoneMat);
      zoneMesh.position.set(zoneCenter.x, s.position.y + 0.048, zoneCenter.z);
      zoneMesh.rotation.y = yaw;
      group.add(zoneMesh);

      const borderMesh = new THREE.Mesh(clipBorderGeo, cpMat);
      borderMesh.position.set(zoneCenter.x, s.position.y + 0.044, zoneCenter.z);
      borderMesh.rotation.y = yaw;
      group.add(borderMesh);

      [-2.8, 2.8].forEach((alongOffset) => {
        const pSpot = s.position
          .clone()
          .addScaledVector(s.tangent, alongOffset)
          .addScaledVector(s.right, insideSide * (BARRIER_HALF_WIDTH + 0.55));
        if (isSpotClearOfRoad(pSpot.x, s.position.y, pSpot.z, BARRIER_HALF_WIDTH + 0.3)) {
          const pylon = new THREE.Mesh(clipPylonGeo, clippingPylonMat);
          pylon.position.set(pSpot.x, s.position.y + 0.78, pSpot.z);
          group.add(pylon);
        }
      });

      driftClippingZones.push({
        index: zIdx,
        x: zoneCenter.x,
        y: s.position.y,
        z: zoneCenter.z,
        heading: yaw,
        sideSign: insideSide,
        radius: 4.35,
      });
    });
  }

  // 7. Instanced Streetlights along outer track edge with Warm Golden Wet Asphalt Pools
  const poleCount = 44;
  const poleGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.16, 6.2, 8));
  const lampHeadGeo = trackGeo(new THREE.BoxGeometry(1.3, 0.20, 0.48));
  const poleMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.75, roughness: 0.35 }),
  );
  const lampMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff3d6,
      emissive: 0xffb347,
      emissiveIntensity: 2.8,
    }),
  );

  const polesInst = new THREE.InstancedMesh(poleGeo, poleMat, poleCount);
  const lampsInst = new THREE.InstancedMesh(lampHeadGeo, lampMat, poleCount);
  const roadGlowGeo = trackGeo(new THREE.PlaneGeometry(13.5, 16.5));
  roadGlowGeo.rotateX(-Math.PI / 2);
  const roadGlowMat = trackMat(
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
  const roadGlowInst = new THREE.InstancedMesh(roadGlowGeo, roadGlowMat, poleCount);
  const dummy = new THREE.Object3D();

  for (let i = 0; i < poleCount; i++) {
    const s = samples[Math.floor((i / poleCount) * SAMPLE_COUNT) % SAMPLE_COUNT];
    const side = i % 2 === 0 ? 1 : -1;
    const basePos = s.position.clone().addScaledVector(s.right, side * (BARRIER_HALF_WIDTH + 0.9));
    const yaw = Math.atan2(s.right.x * -side, s.right.z * -side);

    dummy.position.set(basePos.x, basePos.y + 3.1, basePos.z);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    polesInst.setMatrixAt(i, dummy.matrix);

    const headPos = basePos.clone().addScaledVector(s.right, -side * 0.65);
    dummy.position.set(headPos.x, basePos.y + 6.1, headPos.z);
    dummy.updateMatrix();
    lampsInst.setMatrixAt(i, dummy.matrix);

    const glowPos = basePos.clone().addScaledVector(s.right, -side * 3.8);
    dummy.position.set(glowPos.x, basePos.y + 0.055, glowPos.z);
    dummy.quaternion.setFromUnitVectors(worldUp, s.normal);
    dummy.updateMatrix();
    roadGlowInst.setMatrixAt(i, dummy.matrix);
    dummy.quaternion.identity();
  }
  polesInst.instanceMatrix.needsUpdate = true;
  lampsInst.instanceMatrix.needsUpdate = true;
  roadGlowInst.instanceMatrix.needsUpdate = true;
  polesInst.computeBoundingSphere();
  lampsInst.computeBoundingSphere();
  roadGlowInst.computeBoundingSphere();
  group.add(polesInst, lampsInst, roadGlowInst);

  // 8. Instanced Metropolitan Skyscrapers (guaranteed clear of all track segments!)
  const isClearOfTrack = (x: number, z: number, minDist: number): boolean => {
    const minSq = minDist * minDist;
    for (let i = 0; i < SAMPLE_COUNT; i += 2) {
      const p = samples[i].position;
      const dx = x - p.x;
      const dz = z - p.z;
      if (dx * dx + dz * dz < minSq) return false;
    }
    return true;
  };

  // Deterministic pseudo-random generator for consistent city skyline per layout
  let seed = layoutConfig.skylineSeed;
  const rand = (): number => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  const placements: CitySkylinePlacement[] = [];
  for (let attempt = 0; attempt < 900 && placements.length < 115; attempt++) {
    const angle = rand() * Math.PI * 2;
    const radius = 35 + rand() * 290;
    const x = Math.cos(angle) * radius * 1.15;
    const z = Math.sin(angle) * radius * 1.15;
    const w = 14 + rand() * 20;
    const d = 14 + rand() * 20;
    const clearance = Math.max(w, d) * 0.72 + ROAD_HALF_WIDTH + 10;

    if (!isClearOfTrack(x, z, clearance)) continue;

    // Avoid overlapping already placed buildings
    let overlaps = false;
    for (let j = 0; j < placements.length; j++) {
      const b = placements[j];
      const distSq = (x - b.x) ** 2 + (z - b.z) ** 2;
      const minB = (Math.max(w, d) + Math.max(b.w, b.d)) * 0.62;
      if (distSq < minB * minB) {
        overlaps = true;
        break;
      }
    }
    if (overlaps) continue;

    const h = 30 + rand() * 92;
    placements.push({
      x,
      z,
      w,
      h,
      d,
      rot: Math.floor(rand() * 4) * (Math.PI / 2),
      variant: attempt % textures.buildings.length,
      archetype: (placements.length % 4) as 0 | 1 | 2 | 3,
    });
  }

  const cityArch = buildArchitecturalSkyline(
    textures,
    placements,
    samples,
    ROAD_HALF_WIDTH,
    layoutConfig.hasUnderpassTunnel,
    layoutConfig.skylineSeed,
  );
  group.add(cityArch.group);

  // Track query functions (segment-interpolated so wall clearance matches linear barrier segments)
  const getClosestSample = (x: number, y: number, z: number, hintIndex?: number): TrackProjection => {
    let bestIdx = 0;
    let bestDistSq = Infinity;

    if (hintIndex !== undefined) {
      const windowRadius = 32;
      for (let offset = -windowRadius; offset <= windowRadius; offset++) {
        const idx = ((hintIndex + offset) % SAMPLE_COUNT + SAMPLE_COUNT) % SAMPLE_COUNT;
        const s = samples[idx];
        const dx = x - s.position.x;
        const dy = y - s.position.y;
        const dz = z - s.position.z;
        // Weight Y strongly so overpass and underpass never confuse each other
        const distSq = dx * dx + dz * dz + dy * dy * 4.0;
        if (distSq < bestDistSq) {
          bestDistSq = distSq;
          bestIdx = idx;
        }
      }
    }

    // Fallback global search if car jumped or no hint
    if (hintIndex === undefined || bestDistSq > 900) {
      bestDistSq = Infinity;
      for (let i = 0; i < SAMPLE_COUNT; i++) {
        const s = samples[i];
        const dx = x - s.position.x;
        const dy = y - s.position.y;
        const dz = z - s.position.z;
        const distSq = dx * dx + dz * dz + dy * dy * 4.0;
        if (distSq < bestDistSq) {
          bestDistSq = distSq;
          bestIdx = i;
        }
      }
    }

    // Refine onto the exact linear segment connecting neighboring track samples
    const prevIdx = (bestIdx - 1 + SAMPLE_COUNT) % SAMPLE_COUNT;
    const nextIdx = (bestIdx + 1) % SAMPLE_COUNT;

    const evalSeg = (idxA: number, idxB: number) => {
      const a = samples[idxA];
      const b = samples[idxB];
      const abX = b.position.x - a.position.x;
      const abZ = b.position.z - a.position.z;
      const lenSq = abX * abX + abZ * abZ;
      const alpha =
        lenSq > 0.0001
          ? Math.max(0, Math.min(1, ((x - a.position.x) * abX + (z - a.position.z) * abZ) / lenSq))
          : 0;
      const px = a.position.x + abX * alpha;
      const py = a.position.y + (b.position.y - a.position.y) * alpha;
      const pz = a.position.z + abZ * alpha;
      const dx = x - px;
      const dy = y - py;
      const dz = z - pz;
      return {
        a,
        b,
        alpha,
        distSq: dx * dx + dz * dz + dy * dy * 4.0,
        px,
        py,
        pz,
      };
    };

    const segPrev = evalSeg(prevIdx, bestIdx);
    const segNext = evalSeg(bestIdx, nextIdx);
    const seg = segPrev.distSq <= segNext.distSq ? segPrev : segNext;

    const pos = new THREE.Vector3(seg.px, seg.py, seg.pz);
    const right = seg.a.right.clone().lerp(seg.b.right, seg.alpha).normalize();
    const tangent = seg.a.tangent.clone().lerp(seg.b.tangent, seg.alpha).normalize();
    const normal = seg.a.normal.clone().lerp(seg.b.normal, seg.alpha).normalize();

    const distA = seg.a.distance;
    const distB = seg.b.index === 0 && seg.a.index === SAMPLE_COUNT - 1 ? totalLength : seg.b.distance;
    const interpDist = (distA + (distB - distA) * seg.alpha) % totalLength;

    const refinedSample: TrackSample = {
      index: bestIdx,
      t: interpDist / totalLength,
      distance: interpDist,
      position: pos,
      tangent,
      right,
      normal,
    };

    const relX = x - pos.x;
    const relZ = z - pos.z;
    const lateralOffset = relX * right.x + relZ * right.z;
    const headingAngle = Math.atan2(tangent.x, tangent.z);

    return {
      sample: refinedSample,
      lateralOffset,
      distanceSq: seg.distSq,
      headingAngle,
    };
  };

  const getSampleAtDistance = (distance: number): TrackSample => {
    const wrapped = ((distance % totalLength) + totalLength) % totalLength;
    const idx = Math.floor((wrapped / totalLength) * SAMPLE_COUNT) % SAMPLE_COUNT;
    return samples[idx];
  };

  const getHeightAtDistance = (distance: number): number => {
    const wrapped = ((distance % totalLength) + totalLength) % totalLength;
    const exactIdx = (wrapped / totalLength) * SAMPLE_COUNT;
    const idxA = Math.floor(exactIdx) % SAMPLE_COUNT;
    const idxB = (idxA + 1) % SAMPLE_COUNT;
    const frac = exactIdx - Math.floor(exactIdx);
    return samples[idxA].position.y + (samples[idxB].position.y - samples[idxA].position.y) * frac;
  };

  const getMinimapPath = () => {
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    const points: Array<{ x: number; z: number }> = [];
    for (let i = 0; i < SAMPLE_COUNT; i += 4) {
      const p = samples[i].position;
      points.push({ x: p.x, z: p.z });
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    }
    return { points, bounds: { minX, maxX, minZ, maxZ } };
  };

  const isPointInUnderpass = (x: number, y: number, z: number): boolean => {
    if (!underpassBounds) return false;
    return (
      x >= underpassBounds.minX &&
      x <= underpassBounds.maxX &&
      z >= underpassBounds.minZ &&
      z <= underpassBounds.maxZ &&
      y < underpassBounds.maxY
    );
  };

  const updateVisuals = (timeSec: number): void => {
    const pulse = 0.5 + 0.5 * Math.sin(timeSec * 5.2);
    chevronBoardMat.emissiveIntensity = 1.05 + pulse * 1.15;
    if (isDriftTrack) {
      clippingZoneMat.opacity = 0.52 + pulse * 0.34;
      clippingPylonMat.emissiveIntensity = 1.6 + pulse * 1.4;
    }
  };

  return {
    layoutId: layoutConfig.id,
    layoutName: layoutConfig.name,
    curve,
    samples,
    totalLength,
    roadHalfWidth: ROAD_HALF_WIDTH,
    barrierHalfWidth: BARRIER_HALF_WIDTH,
    roadSurfaceOffset: 0.02,
    checkpointDistances,
    driftClippingZones,
    group,
    getClosestSample,
    getSampleAtDistance,
    getHeightAtDistance,
    isPointInUnderpass,
    updateVisuals,
    getMinimapPath,
    dispose: () => {
      cityArch.dispose();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      localTextures.forEach((t) => t.dispose());
    },
  };
}
