/**
 * Kinetix PropTech v6.0 — 3D Slab-Method Ray-vs-AABB Sightline Obstruction Engine
 * Evaluates exact line-of-sight rays from any residence balcony eye coordinate
 * (`unit.balconyPosM`) to Saigon landmarks (`LANDMARK_ANCHORS`) against the exact
 * shared `SKYLINE_OBSTACLES` AABB catalog used by the 3D scene.
 */

import {
  LANDMARK_ANCHORS,
  LANDMARK_LIST,
  SKYLINE_OBSTACLES,
} from '../data/skylineObstacles';
import type {
  LandmarkAnchor,
  LandmarkId,
  ResidenceUnit36,
  SightlineVerdict,
  SkylineObstacleAabb,
} from '../types/studioContract';

export interface SightlineProbeResult {
  unitId: string;
  unitCode: string;
  floor: number;
  landmarkId: LandmarkId;
  landmarkNameEn: string;
  landmarkNameVi: string;
  distanceM: number;
  bearingDeg: number; // Clockwise from True North (0=N, 90=E, 180=S, 270=W)
  elevationAngleDeg: number; // Positive = looking up, negative = looking down
  verdict: SightlineVerdict;
  clearanceMarginM: number; // >0 = clears roof by X meters; <0 = blocked by X meters below roofline
  blockingObstacleId: string | null;
  blockingObstacleNameEn: string | null;
  blockingObstacleNameVi: string | null;
  hitPointM: [number, number, number] | null;
}

export interface UnitSightlineSummary {
  unitId: string;
  unitCode: string;
  floor: number;
  probes: SightlineProbeResult[];
  clearCount: number;
  partialCount: number;
  obstructedCount: number;
  overallClearancePct: number; // 0..100
}

const RAD_TO_DEG = 180 / Math.PI;
const PARTIAL_CLEARANCE_THRESHOLD_M = 8.0;
const LATERAL_GRAZE_BUFFER_M = 4.0;

/**
 * Kay-Kajiya 3D Slab-Method Ray Segment vs AABB intersection test.
 * Segment: P(t) = origin + t * dir, for t in [tMinClamp, tMaxClamp].
 * Returns entry parameter tHit in [tMinClamp, tMaxClamp], or null if no intersection.
 */
export function intersectSegmentAabb(
  origin: readonly [number, number, number],
  dir: readonly [number, number, number],
  minB: readonly [number, number, number],
  maxB: readonly [number, number, number],
  tMinClamp = 0.02,
  tMaxClamp = 0.98
): { tEnter: number; tExit: number } | null {
  let tMin = tMinClamp;
  let tMax = tMaxClamp;

  for (let axis = 0; axis < 3; axis += 1) {
    const o = origin[axis];
    const d = dir[axis];
    const bMin = minB[axis];
    const bMax = maxB[axis];

    if (Math.abs(d) < 1e-9) {
      if (o < bMin || o > bMax) {
        return null;
      }
    } else {
      const invD = 1 / d;
      let t1 = (bMin - o) * invD;
      let t2 = (bMax - o) * invD;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMin > tMax) {
        return null;
      }
    }
  }

  return { tEnter: tMin, tExit: tMax };
}

/**
 * 2D horizontal XZ footprint slab intersection (to compute vertical roofline
 * clearance margin above buildings the sightline passes directly over).
 */
function intersectSegmentFootprintXZ(
  origin: readonly [number, number, number],
  dir: readonly [number, number, number],
  minB: readonly [number, number, number],
  maxB: readonly [number, number, number],
  lateralBufferM: number
): number | null {
  let tMin = 0.02;
  let tMax = 0.98;
  const axes: Array<0 | 2> = [0, 2];

  for (const axis of axes) {
    const o = origin[axis];
    const d = dir[axis];
    const bMin = minB[axis] - lateralBufferM;
    const bMax = maxB[axis] + lateralBufferM;

    if (Math.abs(d) < 1e-9) {
      if (o < bMin || o > bMax) return null;
    } else {
      const invD = 1 / d;
      let t1 = (bMin - o) * invD;
      let t2 = (bMax - o) * invD;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMin > tMax) return null;
    }
  }

  return (tMin + tMax) / 2;
}

/**
 * Probes exact 3D sightline from a residence's balcony eye position to a Saigon landmark.
 */
export function probeSightlineToLandmark(
  unit: ResidenceUnit36,
  landmark: LandmarkAnchor,
  obstacles: readonly SkylineObstacleAabb[] = SKYLINE_OBSTACLES
): SightlineProbeResult {
  const origin = unit.balconyPosM;
  const target = landmark.targetPosM;
  const dx = target[0] - origin[0];
  const dy = target[1] - origin[1];
  const dz = target[2] - origin[2];
  const dir: [number, number, number] = [dx, dy, dz];

  const horizDistM = Math.hypot(dx, dz);
  const distanceM = Math.hypot(dx, dy, dz);
  // Bearing clockwise from True North (-Z=N, +X=E)
  const rawBearing = Math.atan2(dx, -dz) * RAD_TO_DEG;
  const bearingDeg = Number((((rawBearing % 360) + 360) % 360).toFixed(1));
  const elevationAngleDeg = Number(
    (Math.atan2(dy, Math.max(0.01, horizDistM)) * RAD_TO_DEG).toFixed(2)
  );

  let worstBlockingObstacle: SkylineObstacleAabb | null = null;
  let worstHitT = Infinity;
  let worstHitMarginM = Infinity;

  let tightestClearanceObstacle: SkylineObstacleAabb | null = null;
  let minClearanceM = 99.0;

  for (const obs of obstacles) {
    if (obs.id === landmark.obstacleId) continue;

    // 1. Exact 3D Ray-vs-AABB hit check
    const hit = intersectSegmentAabb(origin, dir, obs.minM, obs.maxM, 0.02, 0.98);
    if (hit !== null) {
      const rayYAtHit = origin[1] + dy * hit.tEnter;
      const deficitM = rayYAtHit - obs.maxM[1]; // <= 0
      if (hit.tEnter < worstHitT) {
        worstHitT = hit.tEnter;
        worstBlockingObstacle = obs;
        worstHitMarginM = deficitM;
      }
      continue;
    }

    // 2. Check overhead roofline clearance when ray passes over building XZ footprint
    const tOver = intersectSegmentFootprintXZ(
      origin,
      dir,
      obs.minM,
      obs.maxM,
      LATERAL_GRAZE_BUFFER_M
    );
    if (tOver !== null) {
      const rayYOver = origin[1] + dy * tOver;
      const clearance = rayYOver - obs.maxM[1];
      if (clearance < minClearanceM) {
        minClearanceM = clearance;
        tightestClearanceObstacle = obs;
      }
    }
  }

  if (worstBlockingObstacle !== null) {
    const hitPointM: [number, number, number] = [
      Number((origin[0] + dx * worstHitT).toFixed(2)),
      Number((origin[1] + dy * worstHitT).toFixed(2)),
      Number((origin[2] + dz * worstHitT).toFixed(2)),
    ];
    return {
      unitId: unit.id,
      unitCode: unit.code,
      floor: unit.floor,
      landmarkId: landmark.id,
      landmarkNameEn: landmark.nameEn,
      landmarkNameVi: landmark.nameVi,
      distanceM: Number(distanceM.toFixed(1)),
      bearingDeg,
      elevationAngleDeg,
      verdict: 'OBSTRUCTED',
      clearanceMarginM: Number(worstHitMarginM.toFixed(2)),
      blockingObstacleId: worstBlockingObstacle.id,
      blockingObstacleNameEn: worstBlockingObstacle.nameEn,
      blockingObstacleNameVi: worstBlockingObstacle.nameVi,
      hitPointM,
    };
  }

  const verdict: SightlineVerdict =
    minClearanceM < PARTIAL_CLEARANCE_THRESHOLD_M ? 'PARTIAL' : 'CLEAR';

  return {
    unitId: unit.id,
    unitCode: unit.code,
    floor: unit.floor,
    landmarkId: landmark.id,
    landmarkNameEn: landmark.nameEn,
    landmarkNameVi: landmark.nameVi,
    distanceM: Number(distanceM.toFixed(1)),
    bearingDeg,
    elevationAngleDeg,
    verdict,
    clearanceMarginM: Number(minClearanceM.toFixed(2)),
    blockingObstacleId:
      verdict === 'PARTIAL' && tightestClearanceObstacle
        ? tightestClearanceObstacle.id
        : null,
    blockingObstacleNameEn:
      verdict === 'PARTIAL' && tightestClearanceObstacle
        ? tightestClearanceObstacle.nameEn
        : null,
    blockingObstacleNameVi:
      verdict === 'PARTIAL' && tightestClearanceObstacle
        ? tightestClearanceObstacle.nameVi
        : null,
    hitPointM: null,
  };
}

export function probeAllLandmarksForUnit(
  unit: ResidenceUnit36,
  obstacles: readonly SkylineObstacleAabb[] = SKYLINE_OBSTACLES
): UnitSightlineSummary {
  const probes = LANDMARK_LIST.map((lm) =>
    probeSightlineToLandmark(unit, lm, obstacles)
  );
  const clearCount = probes.filter((p) => p.verdict === 'CLEAR').length;
  const partialCount = probes.filter((p) => p.verdict === 'PARTIAL').length;
  const obstructedCount = probes.filter((p) => p.verdict === 'OBSTRUCTED').length;
  const overallClearancePct = Math.round(
    ((clearCount * 1.0 + partialCount * 0.55) / probes.length) * 100
  );

  return {
    unitId: unit.id,
    unitCode: unit.code,
    floor: unit.floor,
    probes,
    clearCount,
    partialCount,
    obstructedCount,
    overallClearancePct,
  };
}

export function probeSightlineById(
  unit: ResidenceUnit36,
  landmarkId: LandmarkId,
  obstacles: readonly SkylineObstacleAabb[] = SKYLINE_OBSTACLES
): SightlineProbeResult {
  return probeSightlineToLandmark(unit, LANDMARK_ANCHORS[landmarkId], obstacles);
}
