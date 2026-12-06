/**
 * Kinetix PropTech v6.0 — Deterministic 3D ArchViz Kinematics, Bay Placement,
 * Camera Presets (6 Modes), Overlay Tint Solver, Cutaway Polygon Mapper & River Traffic Engine.
 * Zero Three.js / DOM dependencies so every geometric invariant is 100% unit-testable.
 */
import type {
  ActiveEscrowHold,
  CameraMode,
  LandmarkId,
  OverlayMode,
  ResidenceUnit36,
  SightlineLandmarkId,
  UnitStatus36,
  Vec3,
} from '../types/studioContract';
import {
  TOWER_FOOTPRINT_DEPTH_M,
  TOWER_FOOTPRINT_WIDTH_M,
  TOWER_TOTAL_STORIES,
  computeFloorElevationM,
  floorToWorldY,
  getFloorFootprintScale,
} from '../data/residences36';
import {
  LANDMARK_ANCHORS,
  TOWER_WORLD_SCALE,
  WORLD_METERS_PER_UNIT,
} from '../data/skylineObstacles';
import {
  SAIGON_DEFAULT_GOLDEN_HOUR,
  evaluateSaigonAtmosphere,
  type SaigonAtmosphereState,
  type SaigonSeason,
} from './saigonAtmosphereEngine';

export {
  TOWER_TOTAL_STORIES,
  TOWER_WORLD_SCALE,
  WORLD_METERS_PER_UNIT,
  computeFloorElevationM,
  floorToWorldY,
  getFloorFootprintScale,
};

export const TOWER_WORLD_WIDTH = Number((TOWER_FOOTPRINT_WIDTH_M * TOWER_WORLD_SCALE).toFixed(3)); // 5.6
export const TOWER_WORLD_DEPTH = Number((TOWER_FOOTPRINT_DEPTH_M * TOWER_WORLD_SCALE).toFixed(3)); // 4.4
export const TOWER_CROWN_ROOF_Y = Number((floorToWorldY(28) + 0.88).toFixed(3));
export const TOWER_PORTAL_APEX_Y = Number((TOWER_CROWN_ROOF_Y + 2.35).toFixed(3));

export interface Unit3DBayPlacement {
  unitId: string;
  code: string;
  floor: number;
  wing: ResidenceUnit36['wing'];
  /** World-space center of the unit's recessed interior bay glow volume (behind mullions) */
  bayCenter: Vec3;
  /** World-space dimensions [width, height, depth] of the interior bay */
  baySize: [number, number, number];
  /** Generous padded invisible raycast hit-box center & dimensions */
  hitCenter: Vec3;
  hitSize: [number, number, number];
  /** World-space hairline cornice light-blade center & dimensions on the balcony slab edge */
  bladeCenter: Vec3;
  bladeSize: [number, number, number];
  /** World-space anchor for hover/comparison 3D pin */
  pinAnchor: Vec3;
}

export interface CameraPresetTarget {
  position: Vec3;
  target: Vec3;
  fov: number;
}

export interface MetroCarPose {
  index: number;
  x: number;
  y: number;
  z: number;
  yawRad: number;
}

export interface MetroTrainTelemetry {
  timeSeconds: number;
  cycleProgress: number;
  direction: 1 | -1;
  speedKmh: number;
  stationState: 'CRUISING' | 'APPROACHING_STATION' | 'BOARDING';
  nextStationEn: string;
  nextStationVi: string;
  headlightGlow: number;
  cars: MetroCarPose[];
}

export interface RiverYachtPose {
  id: string;
  x: number;
  y: number;
  z: number;
  /** Three.js Y rotation so pointed bow (+Z local) aligns with travel velocity */
  meshYawRad: number;
  /** Shader heading angle atan2(dz, dx) for WaterFresnelGLSL Kelvin V-wake alignment */
  wakeHeadingRad: number;
  wakeStrength: number;
  scale: number;
}

export interface BridgeTrafficPose {
  x: number;
  y: number;
  z: number;
  yawRad: number;
  isTaillight: boolean;
}

export interface CutawayWorldRoom {
  id: string;
  nameEn: string;
  nameVi: string;
  zone: ResidenceUnit36['rooms'][number]['zone'];
  isBalcony: boolean;
  areaSqm: number;
  /** World-space closed polygon vertices [x, z] scaled to fit the tower floorplate cleanly */
  polygonXZ: [number, number][];
  centerXZ: [number, number];
  widthWorld: number;
  depthWorld: number;
}

export interface OverlayColorResult {
  colorHex: string;
  emissiveIntensity: number;
  opacity: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

/**
 * Resolves live effective status of any of the 36 residences, reflecting active 72h Escrow Holds.
 */
export function resolveUnitEffectiveStatus(
  unit: ResidenceUnit36,
  reservedUnitIds: Readonly<Record<string, ActiveEscrowHold>>
): UnitStatus36 {
  if (unit.status === 'SOLD') return 'SOLD';
  if (reservedUnitIds[unit.id]) return 'RESERVED';
  return unit.status;
}

/**
 * Computes exact 3D interior bay placement (strictly INSIDE the facade mullions, never exterior bricks!),
 * generous padded invisible raycast hit-box, and razor-thin balcony cornice light-blade for any unit.
 */
export function computeUnit3DBayPlacement(unit: ResidenceUnit36): Unit3DBayPlacement {
  const scale = getFloorFootprintScale(unit.floor);
  const fullW = TOWER_WORLD_WIDTH * scale;
  const fullD = TOWER_WORLD_DEPTH * scale;
  const halfW = fullW / 2;
  const halfD = fullD / 2;

  const nextFloorY =
    unit.floor < TOWER_TOTAL_STORIES ? floorToWorldY(unit.floor + 1) : TOWER_CROWN_ROOF_Y;
  const storySpanY = Math.max(0.58, nextFloorY - unit.worldY);
  const bayH = Number((storySpanY * 0.72).toFixed(3));
  const bayY = Number((unit.worldY + storySpanY * 0.48).toFixed(3));
  const corniceY = Number((unit.worldY + 0.08).toFixed(3));

  let bx = 0;
  let bz = 0;
  let bw = fullW * 0.44;
  let bd = fullD * 0.42;

  let hx = 0;
  let hz = 0;
  let hw = fullW * 0.54;
  let hd = fullD * 0.54;

  let lbx = 0;
  let lbz = 0;
  let lbw = fullW * 0.46;
  let lbd = 0.08;

  let pinX = 0;
  let pinZ = 0;

  if (unit.wing === 'CROWN_360') {
    bw = fullW * 0.84;
    bd = fullD * 0.82;
    hw = fullW + 0.65;
    hd = fullD + 0.65;
    lbw = fullW + 0.24;
    lbd = fullD + 0.24;
    pinX = halfW + 0.55;
    pinZ = halfD + 0.45;
  } else if (unit.wing === 'SE_RIVER') {
    bx = halfW * 0.44;
    bz = halfD * 0.44;
    hx = halfW * 0.52 + 0.14;
    hz = halfD * 0.54 + 0.18;
    lbx = halfW * 0.46;
    lbz = halfD + 0.12;
    lbw = halfW * 0.92;
    lbd = 0.07;
    pinX = halfW + 0.42;
    pinZ = halfD + 0.42;
  } else if (unit.wing === 'SW_SUNSET') {
    bx = -halfW * 0.44;
    bz = halfD * 0.44;
    hx = -(halfW * 0.52 + 0.14);
    hz = halfD * 0.54 + 0.18;
    lbx = -halfW * 0.46;
    lbz = halfD + 0.12;
    lbw = halfW * 0.92;
    lbd = 0.07;
    pinX = -(halfW + 0.42);
    pinZ = halfD + 0.42;
  } else if (unit.wing === 'NE_LANDMARK81') {
    bx = halfW * 0.44;
    bz = -halfD * 0.44;
    hx = halfW * 0.54 + 0.16;
    hz = -(halfD * 0.52 + 0.16);
    lbx = halfW + 0.12;
    lbz = -halfD * 0.44;
    lbw = 0.07;
    lbd = halfD * 0.88;
    pinX = halfW + 0.44;
    pinZ = -(halfD + 0.36);
  } else {
    // NW_CBD
    bx = -halfW * 0.44;
    bz = -halfD * 0.44;
    hx = -(halfW * 0.54 + 0.16);
    hz = -(halfD * 0.52 + 0.16);
    lbx = -(halfW + 0.12);
    lbz = -halfD * 0.44;
    lbw = 0.07;
    lbd = halfD * 0.88;
    pinX = -(halfW + 0.44);
    pinZ = -(halfD + 0.36);
  }

  return {
    unitId: unit.id,
    code: unit.code,
    floor: unit.floor,
    wing: unit.wing,
    bayCenter: { x: Number(bx.toFixed(3)), y: bayY, z: Number(bz.toFixed(3)) },
    baySize: [Number(bw.toFixed(3)), bayH, Number(bd.toFixed(3))],
    hitCenter: { x: Number(hx.toFixed(3)), y: bayY, z: Number(hz.toFixed(3)) },
    hitSize: [Number(hw.toFixed(3)), Number((storySpanY * 1.04).toFixed(3)), Number(hd.toFixed(3))],
    bladeCenter: { x: Number(lbx.toFixed(3)), y: corniceY, z: Number(lbz.toFixed(3)) },
    bladeSize: [Number(lbw.toFixed(3)), 0.045, Number(lbd.toFixed(3))],
    pinAnchor: { x: Number(pinX.toFixed(3)), y: Number((bayY + 0.15).toFixed(3)), z: Number(pinZ.toFixed(3)) },
  };
}

/**
 * Evaluates unit-level interior glow color behind Low-E mullions for all 4 analytical overlays
 * (`archviz-pure` default shows natural warm 2700-3400K interiors; live escrow hold pulses Amber).
 */
export function evaluateUnitInteriorOverlay(
  unit: ResidenceUnit36,
  overlayMode: OverlayMode,
  effectiveStatus: UnitStatus36,
  isSelected: boolean,
  isHovered: boolean,
  isFilteredMatch: boolean,
  isEscrowLockedLive: boolean,
  atmosphere: SaigonAtmosphereState
): OverlayColorResult {
  // Non-matching filtered units dim gracefully while preserving natural architecture
  const filterDim = isFilteredMatch ? 1.0 : 0.14;
  const duskBoost = 0.45 + 0.85 * atmosphere.interiorGlowFactor;

  if (isEscrowLockedLive) {
    return {
      colorHex: '#F59E0B',
      emissiveIntensity: (1.05 + (isSelected ? 0.35 : 0)) * filterDim,
      opacity: isFilteredMatch ? 0.78 : 0.24,
    };
  }

  if (overlayMode === 'archviz-pure') {
    // Pure Foster+Partners photographic golden/night warm interior glow behind glass
    const warmTones = ['#FFCA82', '#FFE0AD', '#F6B96E', '#FFD396'];
    const seedIdx = (unit.floor * 7 + unit.bayIndex * 3) % warmTones.length;
    const baseIntensity = (isSelected ? 0.88 : isHovered ? 0.68 : 0.28) * duskBoost * filterDim;
    return {
      colorHex: isSelected ? '#FFE3A3' : warmTones[seedIdx],
      emissiveIntensity: Number(baseIntensity.toFixed(3)),
      opacity: isSelected ? 0.42 : isHovered ? 0.32 : isFilteredMatch ? 0.14 : 0.04,
    };
  }

  if (overlayMode === 'availability-glow') {
    const statusHex =
      effectiveStatus === 'AVAILABLE'
        ? '#10B981'
        : effectiveStatus === 'RESERVED'
          ? '#F59E0B'
          : '#475569';
    return {
      colorHex: statusHex,
      emissiveIntensity: Number(((isSelected ? 1.25 : 0.72) * filterDim).toFixed(3)),
      opacity: isFilteredMatch ? (isSelected ? 0.72 : 0.48) : 0.1,
    };
  }

  if (overlayMode === 'yield-heat') {
    // Map netYieldPct (4.8%..7.2%) from deep sapphire -> emerald -> champagne gold
    const t = clamp((unit.netYieldPct - 4.6) / 2.2, 0, 1);
    const hex = t > 0.68 ? '#F5B942' : t > 0.38 ? '#10B981' : '#3B82F6';
    return {
      colorHex: hex,
      emissiveIntensity: Number(((0.55 + t * 0.65) * filterDim).toFixed(3)),
      opacity: isFilteredMatch ? (isSelected ? 0.72 : 0.5) : 0.1,
    };
  }

  // 'solar-gain': azimuth vs sun vector incidence intensity behind Low-E glazing
  const rad = Math.PI / 180;
  const relAz = ((atmosphere.azimuthDeg - unit.azimuthDeg + 540) % 360) - 180;
  const cosInc = Math.cos(Math.max(0.5, atmosphere.elevationDeg) * rad) * Math.cos(relAz * rad);
  const direct = atmosphere.rawElevationDeg > 1.5 && cosInc > 0.05 ? cosInc : 0;
  const hex = direct > 0.65 ? '#EF4444' : direct > 0.3 ? '#F59E0B' : '#38BDF8';
  return {
    colorHex: hex,
    emissiveIntensity: Number(((0.48 + direct * 0.88) * filterDim).toFixed(3)),
    opacity: isFilteredMatch ? (isSelected ? 0.72 : 0.48) : 0.1,
  };
}

/**
 * Computes exact camera destination for all 6 Wave 11 cinematic ArchViz camera modes.
 * Supports direct Balcony POV aiming at any clicked Landmark (`BASON`, `BITEXCO`, `LANDMARK81`, `MARINA`).
 */
export function computeKinetixCameraPreset(
  mode: CameraMode,
  unit: ResidenceUnit36,
  orbitAzimuthRad: number,
  orbitElevationRad: number,
  orbitDistance: number,
  cutawayFloor: number | null,
  activeLandmarkId: SightlineLandmarkId
): CameraPresetTarget {
  if (mode === 'balcony-pov') {
    let target: Vec3 = { ...unit.balconyLookTarget };
    if (activeLandmarkId && activeLandmarkId !== 'ALL') {
      const lm = LANDMARK_ANCHORS[activeLandmarkId as LandmarkId];
      if (lm) {
        target = { ...lm.worldTarget };
      }
    }
    return {
      position: { ...unit.balconyWorldPos },
      target,
      fov: 54,
    };
  }

  if (mode === 'cutaway') {
    const floor = cutawayFloor ?? unit.floor;
    const sliceY = floorToWorldY(floor);
    const dist = clamp(orbitDistance * 0.165, 7.6, 9.6);
    const el = clamp(orbitElevationRad, 0.94, 1.16);
    const targetY = Number((sliceY + 0.18).toFixed(3));
    return {
      position: {
        x: Number((Math.sin(orbitAzimuthRad) * Math.cos(el) * dist + 0.25).toFixed(3)),
        y: Number((targetY + Math.sin(el) * dist * 1.02).toFixed(3)),
        z: Number((Math.cos(orbitAzimuthRad) * Math.cos(el) * dist).toFixed(3)),
      },
      target: { x: 0.25, y: targetY, z: 0 },
      fov: 38,
    };
  }

  if (mode === 'riverfront') {
    // Low dramatic Saigon River hero angle across shimmering golden water reflections
    const dist = clamp(orbitDistance * 0.74, 24, 38);
    const az = orbitAzimuthRad;
    return {
      position: {
        x: Number((Math.sin(az) * dist + 2.4).toFixed(3)),
        y: 3.6,
        z: Number((Math.cos(az) * dist + 4.5).toFixed(3)),
      },
      target: { x: 1.8, y: 10.4, z: 0 },
      fov: 44,
    };
  }

  if (mode === 'metro-corridor') {
    // Kinetic elevated shot sweeping along Metro Line-1 curved U-girder, Sky Station & Hitachi train over North channel
    return {
      position: { x: 20.5, y: 9.6, z: -2.5 },
      target: { x: 3.5, y: 5.8, z: -17.0 },
      fov: 44,
    };
  }

  if (mode === 'night-skyline') {
    // Unobstructed panoramic night vista uniting Ba Son bend, Bitexco, Kinetix & Landmark 81
    const dist = clamp(orbitDistance * 1.04, 36, 52);
    const el = clamp(orbitElevationRad, 0.14, 0.36);
    const targetX = 3.8;
    const targetZ = -0.6;
    return {
      position: {
        x: Number((targetX + Math.sin(orbitAzimuthRad) * Math.cos(el) * dist).toFixed(3)),
        y: Number((9.6 + Math.sin(el) * dist * 0.62).toFixed(3)),
        z: Number((targetZ + Math.cos(orbitAzimuthRad) * Math.cos(el) * dist).toFixed(3)),
      },
      target: { x: targetX, y: 9.6, z: targetZ },
      fov: 48,
    };
  }

  // 'aerial' (Default Hero Arrival): Zaha Hadid / Foster+Partners golden-ratio riverfront hero framing
  // uniting The Kinetix Residences (commanding center-left star clear of right Inspector rail),
  // Ba Son cable-stayed bridge gracefully framing the far-left river bend, Bitexco & District 1 skyline,
  // Landmark 81 spire (clear of right rail!), sunlit timber waterfront promenade & sparkling Saigon River yachts!
  const dist = clamp(orbitDistance, 22, 56);
  const el = clamp(orbitElevationRad, 0.12, 0.68);
  const focusY = Number((8.9 + (unit.worldY - 11.0) * 0.05).toFixed(3));
  const targetX = 3.9;
  const targetZ = -0.6;

  return {
    position: {
      x: Number((targetX + Math.sin(orbitAzimuthRad) * Math.cos(el) * dist).toFixed(3)),
      y: Number((focusY + Math.sin(el) * dist * 0.64).toFixed(3)),
      z: Number((targetZ + Math.cos(orbitAzimuthRad) * Math.cos(el) * dist).toFixed(3)),
    },
    target: { x: targetX, y: focusY, z: targetZ },
    fov: 48,
  };
}

/**
 * Maps a unit's exact meter-based room polygons (`residences36.ts`) into world-space XZ coordinates
 * nested cleanly inside the tower's chamfered slab footprint at the cutaway floor.
 */
export function mapUnitRoomsToCutawayWorld(unit: ResidenceUnit36): CutawayWorldRoom[] {
  const scale = getFloorFootprintScale(unit.floor);
  const slabW = TOWER_WORLD_WIDTH * scale * 0.88;
  const slabD = TOWER_WORLD_DEPTH * scale * 0.86;
  const [fpW, fpD] = unit.footprintM;
  const safeW = Math.max(1, fpW);
  const safeD = Math.max(1, fpD);

  return unit.rooms.map((room) => {
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;

    const polygonXZ: [number, number][] = room.polygonM.map(([mx, my]) => {
      const nx = mx / safeW - 0.5;
      const nz = my / safeD - 0.5;
      const wx = Number((nx * slabW).toFixed(3));
      const wz = Number((nz * slabD).toFixed(3));
      minX = Math.min(minX, wx);
      maxX = Math.max(maxX, wx);
      minZ = Math.min(minZ, wz);
      maxZ = Math.max(maxZ, wz);
      return [wx, wz];
    });

    return {
      id: room.id,
      nameEn: room.nameEn,
      nameVi: room.nameVi,
      zone: room.zone,
      isBalcony: room.isBalcony,
      areaSqm: room.areaSqm,
      polygonXZ,
      centerXZ: [Number(((minX + maxX) / 2).toFixed(3)), Number(((minZ + maxZ) / 2).toFixed(3))],
      widthWorld: Number(Math.max(0.1, maxX - minX).toFixed(3)),
      depthWorld: Number(Math.max(0.1, maxZ - minZ).toFixed(3)),
    };
  });
}

/**
 * Converts a 2D CAD floorplan measurement coordinate [xM, yM] into 3D world-space [x, y, z]
 * right on top of the active Solid-Poché cutaway floorplate.
 */
export function mapFloorplanMetersToCutawayWorld(
  unit: ResidenceUnit36,
  ptM: [number, number],
  cutawayFloor: number
): Vec3 {
  const scale = getFloorFootprintScale(cutawayFloor);
  const slabW = TOWER_WORLD_WIDTH * scale * 0.88;
  const slabD = TOWER_WORLD_DEPTH * scale * 0.86;
  const nx = ptM[0] / Math.max(1, unit.footprintM[0]) - 0.5;
  const nz = ptM[1] / Math.max(1, unit.footprintM[1]) - 0.5;
  return {
    x: Number((nx * slabW).toFixed(3)),
    y: Number((floorToWorldY(cutawayFloor) + 0.42).toFixed(3)),
    z: Number((nz * slabD).toFixed(3)),
  };
}

/**
 * Smooth S-curve elevated Metro Line-1 viaduct path sweeping cleanly in front of the Thu Thiem quay.
 */
export function evaluateMetroViaductPoint(u: number): {
  x: number;
  y: number;
  z: number;
  yawRad: number;
} {
  const clampedU = clamp(u, -1.15, 1.15);
  const x = clampedU * 42;
  // Sweeps gracefully along the northern Binh Thanh / Ba Son river bend between Thu Thiem Park & D1
  // (keeps foreground Thu Thiem waterfront boardwalk & sparkling Saigon River 100% unobstructed!)
  const z = -16.8 + clampedU * 1.15 - Math.sin(clampedU * 1.25) * 0.9;
  const y = 3.55;

  const dxdU = 42;
  const dzdU = 1.15 - Math.cos(clampedU * 1.25) * 1.25 * 0.9;
  const yawRad = Math.atan2(dxdU, dzdU);

  return {
    x: Number(x.toFixed(3)),
    y,
    z: Number(z.toFixed(3)),
    yawRad: Number(yawRad.toFixed(4)),
  };
}

/**
 * Deterministic 3-car articulated Hitachi Metro Line-1 train kinematics along the viaduct.
 */
export function computeMetroTrainTelemetry(timeSeconds: number): MetroTrainTelemetry {
  const t = Number.isFinite(timeSeconds) && timeSeconds >= 0 ? timeSeconds : 0;
  const cycleDurationSec = 28;
  const cycleProgress = (t % cycleDurationSec) / cycleDurationSec;

  const forward = cycleProgress < 0.5;
  const direction: 1 | -1 = forward ? 1 : -1;
  const halfPhase = forward ? cycleProgress * 2 : (cycleProgress - 0.5) * 2;

  const rawU = forward ? -1.0 + halfPhase * 2.0 : 1.0 - halfPhase * 2.0;
  const stationDist = Math.abs(rawU - 0.16);

  let speedKmh = 76;
  let stationState: MetroTrainTelemetry['stationState'] = 'CRUISING';
  if (stationDist < 0.08) {
    stationState = 'BOARDING';
    speedKmh = Math.round(14 + (stationDist / 0.08) * 22);
  } else if (stationDist < 0.24) {
    stationState = 'APPROACHING_STATION';
    speedKmh = Math.round(36 + ((stationDist - 0.08) / 0.16) * 40);
  }

  const carSpacingU = 0.078;
  const cars: MetroCarPose[] = [0, 1, 2].map((idx) => {
    const carU = rawU - direction * idx * carSpacingU;
    const pt = evaluateMetroViaductPoint(carU);
    return {
      index: idx,
      x: pt.x,
      y: pt.y + 0.44,
      z: pt.z,
      yawRad: forward ? pt.yawRad : Number((pt.yawRad + Math.PI).toFixed(4)),
    };
  });

  return {
    timeSeconds: Number(t.toFixed(3)),
    cycleProgress: Number(cycleProgress.toFixed(4)),
    direction,
    speedKmh,
    stationState,
    nextStationEn: forward ? 'Thao Dien · An Phu' : 'Ba Son · Ben Thanh',
    nextStationVi: forward ? 'Ga Thảo Điền · An Phú' : 'Ga Ba Son · Bến Thành',
    headlightGlow: Number((0.78 + 0.22 * Math.sin(t * 2.4)).toFixed(3)),
    cars,
  };
}

/**
 * Deterministic animated poses for 3 sculpted Saigon Waterbus ferries & luxury river yachts
 * cruising smoothly along the Saigon River channel, feeding live Kelvin V-wakes into WaterFresnelGLSL.
 */
export function computeRiverYachtPoses(timeSeconds: number): RiverYachtPose[] {
  const t = Number.isFinite(timeSeconds) ? timeSeconds : 0;

  // Yacht 1: Eastbound luxury superyacht gliding clearly across the sunlit foreground Saigon River channel
  const p1 = ((t * 0.014 + 0.31) % 1) * 2 - 1;
  const x1 = p1 * 30;
  const z1 = 10.6 + Math.sin(p1 * 1.9) * 0.65;
  const dx1 = 30;
  const dz1 = Math.cos(p1 * 1.9) * 1.9 * 0.65;

  // Yacht 2: Westbound iconic golden-roof Saigon River Waterbus carving bright whitewater wake in front of promenade
  const p2 = 1 - ((t * 0.011 + 0.37) % 1) * 2;
  const x2 = p2 * 30;
  const z2 = 11.5 - Math.cos(p2 * 1.5) * 0.55;
  const dx2 = -30;
  const dz2 = -Math.sin(p2 * 1.5) * 1.5 * 0.55;

  // Yacht 3: Luxury cruiser sweeping gracefully through the West Ba Son river bend
  const p3 = ((t * 0.011 + 0.14) % 1) * 2 - 1;
  const x3 = -23.5 + Math.sin(p3 * 1.6) * 2.4;
  const z3 = p3 * 15 + 6.5;
  const dx3 = Math.cos(p3 * 1.6) * 1.6 * 2.4;
  const dz3 = 15;

  const makeYacht = (
    id: string,
    x: number,
    z: number,
    dx: number,
    dz: number,
    scale: number,
    wakeStrength: number
  ): RiverYachtPose => ({
    id,
    x: Number(x.toFixed(3)),
    y: -0.14,
    z: Number(z.toFixed(3)),
    meshYawRad: Number(Math.atan2(dx, dz).toFixed(4)),
    wakeHeadingRad: Number(Math.atan2(dz, dx).toFixed(4)),
    wakeStrength,
    scale,
  });

  return [
    makeYacht('yacht-sovereign', x1, z1, dx1, dz1, 1.12, 1.0),
    makeYacht('waterbus-saigon-01', x2, z2, dx2, dz2, 1.24, 1.08),
    makeYacht('yacht-marina-bend', x3, z3, dx3, dz3, 1.0, 0.92),
  ];
}

/**
 * Generates animated bridge traffic streaks (warm-white headlights + ruby taillights)
 * gliding across both lanes of Ba Son Bridge deck.
 */
export function computeBaSonTrafficPoses(
  timeSeconds: number,
  bridgeOrigin: Vec3,
  bridgeYawRad: number,
  vehicleCount = 12
): BridgeTrafficPose[] {
  const t = Number.isFinite(timeSeconds) ? timeSeconds : 0;
  const cosY = Math.cos(bridgeYawRad);
  const sinY = Math.sin(bridgeYawRad);
  const deckSpan = 36;
  const poses: BridgeTrafficPose[] = [];

  for (let i = 0; i < vehicleCount; i += 1) {
    const laneDir = i % 2 === 0 ? 1 : -1;
    const laneX = laneDir > 0 ? 0.58 : -0.58;
    const speed = 0.08 + (i % 3) * 0.014;
    const phase = ((t * speed + i / vehicleCount) % 1) * 2 - 1;
    const localZ = laneDir * phase * (deckSpan * 0.48);
    const localY = 2.66;

    const wx = bridgeOrigin.x + laneX * cosY + localZ * sinY;
    const wz = bridgeOrigin.z - laneX * sinY + localZ * cosY;
    poses.push({
      x: Number(wx.toFixed(3)),
      y: localY,
      z: Number(wz.toFixed(3)),
      yawRad: laneDir > 0 ? bridgeYawRad : bridgeYawRad + Math.PI,
      isTaillight: laneDir < 0,
    });
  }
  return poses;
}

/**
 * Convenience re-export so consumers & tests can evaluate Saigon atmosphere directly.
 */
export function getDefaultGoldenHourAtmosphere(
  season: SaigonSeason = 'vernal'
): SaigonAtmosphereState {
  return evaluateSaigonAtmosphere(SAIGON_DEFAULT_GOLDEN_HOUR, season);
}
