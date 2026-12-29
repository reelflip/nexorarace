import { TrackLayoutId } from './types';

export interface Vec3Point {
  x: number;
  y: number;
  z: number;
}

export interface TrackLayoutConfig {
  id: TrackLayoutId;
  name: string;
  featureLabel: string;
  hasUnderpassTunnel: boolean;
  pierTValues: number[];
  skylineSeed: number;
  nominalLapSpeedMs: number;
  aceLapSpeedMs: number;
  controlPoints: Vec3Point[];
  lengthMeters: number;
  lengthKmLabel: string;
}

interface RawLayoutSpec {
  id: TrackLayoutId;
  name: string;
  featureLabel: string;
  hasUnderpassTunnel: boolean;
  pierTValues: number[];
  skylineSeed: number;
  nominalLapSpeedMs: number;
  aceLapSpeedMs: number;
  controlPoints: Array<[number, number, number]>;
}

const RAW_LAYOUTS: RawLayoutSpec[] = [
  {
    id: 'metro-loop',
    name: 'Nexora Metro Loop',
    featureLabel: 'Overpass & Tunnel',
    hasUnderpassTunnel: true,
    pierTValues: [0.72, 0.78, 0.82],
    skylineSeed: 4219,
    nominalLapSpeedMs: 44.5,
    aceLapSpeedMs: 50.0,
    controlPoints: [
      [-135, 0, -25],
      [-135, 0, 78],
      [-85, 0, 142],
      [-20, 0, 120],
      [0, 0, 56],
      [0, 0, -56],
      [46, 0, -126],
      [126, 0, -110],
      [156, 0, -25],
      [124, 0.6, 65],
      [58, 6.1, 10],
      [0, 6.8, 0],
      [-58, 6.1, -10],
      [-96, 0.6, -86],
      [-135, 0, -86],
    ],
  },
  {
    id: 'harbor-sprint',
    name: 'Harbor Skyline GP',
    featureLabel: 'High-Speed Flyover',
    hasUnderpassTunnel: false,
    pierTValues: [0.58, 0.64, 0.7],
    skylineSeed: 7331,
    nominalLapSpeedMs: 47.0,
    aceLapSpeedMs: 52.5,
    controlPoints: [
      [-155, 0, -40],
      [-155, 0, 95],
      [-110, 0, 155],
      [-20, 0, 155],
      [40, 0, 105],
      [95, 0, 130],
      [160, 0, 85],
      [165, 1.5, -10],
      [135, 5.2, -95],
      [55, 4.8, -145],
      [-35, 0.8, -135],
      [-110, 0, -140],
      [-155, 0, -105],
    ],
  },
  {
    id: 'apex-switchback',
    name: 'Apex Switchback',
    featureLabel: 'Technical S-Bends',
    hasUnderpassTunnel: false,
    pierTValues: [0.66, 0.72, 0.77],
    skylineSeed: 9187,
    nominalLapSpeedMs: 41.5,
    aceLapSpeedMs: 46.5,
    controlPoints: [
      [-125, 0, -30],
      [-125, 0, 65],
      [-70, 0, 125],
      [5, 0, 85],
      [65, 0, 120],
      [135, 0, 75],
      [120, 0, -15],
      [155, 1.2, -90],
      [85, 4.6, -140],
      [10, 2.2, -105],
      [-55, 0, -135],
      [-125, 0, -95],
    ],
  },
  {
    id: 'drift-touge',
    name: 'Nexora Drift Touge',
    featureLabel: 'Wide Hairpins & S-Sweeps',
    hasUnderpassTunnel: false,
    pierTValues: [],
    skylineSeed: 6151,
    nominalLapSpeedMs: 40.0,
    aceLapSpeedMs: 45.0,
    controlPoints: [
      [-130, 0, -20],
      [-130, 0, 75],
      [-75, 0, 145],
      [15, 0, 125],
      [65, 0, 65],
      [140, 0, 95],
      [165, 0, 10],
      [110, 0, -75],
      [40, 1.5, -135],
      [-55, 0.8, -145],
      [-130, 0, -100],
    ],
  },
];

function sampleClosedCentripetalSpline(points: Vec3Point[], sampleCount: number): Vec3Point[] {
  const n = points.length;
  const distPow = (a: Vec3Point, b: Vec3Point) => {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dz = b.z - a.z;
    return Math.max(1e-4, Math.pow(dx * dx + dy * dy + dz * dz, 0.25));
  };

  const out: Vec3Point[] = [];
  for (let i = 0; i < sampleCount; i++) {
    const u = (i / sampleCount) * n;
    const seg = Math.floor(u) % n;
    const localT = u - Math.floor(u);

    const p0 = points[(seg - 1 + n) % n];
    const p1 = points[seg];
    const p2 = points[(seg + 1) % n];
    const p3 = points[(seg + 2) % n];

    const t0 = 0;
    const t1 = t0 + distPow(p0, p1);
    const t2 = t1 + distPow(p1, p2);
    const t3 = t2 + distPow(p2, p3);
    const t = t1 + (t2 - t1) * localT;

    const lerp = (a: Vec3Point, b: Vec3Point, ta: number, tb: number): Vec3Point => {
      const denom = tb - ta || 1;
      const w1 = (tb - t) / denom;
      const w2 = (t - ta) / denom;
      return { x: a.x * w1 + b.x * w2, y: a.y * w1 + b.y * w2, z: a.z * w1 + b.z * w2 };
    };

    const a1 = lerp(p0, p1, t0, t1);
    const a2 = lerp(p1, p2, t1, t2);
    const a3 = lerp(p2, p3, t2, t3);
    const b1 = lerp(a1, a2, t0, t2);
    const b2 = lerp(a2, a3, t1, t3);
    out.push(lerp(b1, b2, t1, t2));
  }
  return out;
}

function computeClosedSplineLength(samples: Vec3Point[]): number {
  let len = 0;
  for (let i = 0; i < samples.length; i++) {
    const a = samples[i];
    const b = samples[(i + 1) % samples.length];
    len += Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
  }
  return len;
}

const SPLINE_SAMPLES_CACHE = new Map<TrackLayoutId, Vec3Point[]>();

export const TRACK_LAYOUTS: TrackLayoutConfig[] = RAW_LAYOUTS.map((spec) => {
  const controlPoints: Vec3Point[] = spec.controlPoints.map(([x, y, z]) => ({ x, y, z }));
  const samples = sampleClosedCentripetalSpline(controlPoints, 120);
  SPLINE_SAMPLES_CACHE.set(spec.id, samples);
  const lengthMeters = computeClosedSplineLength(samples);
  return {
    id: spec.id,
    name: spec.name,
    featureLabel: spec.featureLabel,
    hasUnderpassTunnel: spec.hasUnderpassTunnel,
    pierTValues: spec.pierTValues,
    skylineSeed: spec.skylineSeed,
    nominalLapSpeedMs: spec.nominalLapSpeedMs,
    aceLapSpeedMs: spec.aceLapSpeedMs,
    controlPoints,
    lengthMeters,
    lengthKmLabel: `${(lengthMeters / 1000).toFixed(2)} km`,
  };
});

export function getTrackLayoutConfig(layoutId: TrackLayoutId): TrackLayoutConfig {
  return TRACK_LAYOUTS.find((l) => l.id === layoutId) ?? TRACK_LAYOUTS[0];
}

export function getMinimapPreviewForLayout(layoutId: TrackLayoutId): {
  points: Array<{ x: number; z: number }>;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
} {
  const cfg = getTrackLayoutConfig(layoutId);
  const samples = SPLINE_SAMPLES_CACHE.get(cfg.id) ?? sampleClosedCentripetalSpline(cfg.controlPoints, 120);
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  const points: Array<{ x: number; z: number }> = [];
  for (let i = 0; i < samples.length; i++) {
    const p = samples[i];
    points.push({ x: p.x, z: p.z });
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
  }
  return { points, bounds: { minX, maxX, minZ, maxZ } };
}
