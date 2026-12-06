/**
 * Kinetix PropTech Wave 18 — Living World & Rooftop Helipad Flight Choreography Engine
 * Pure TypeScript deterministic kinematics (zero Three.js / DOM dependencies):
 *  - 4 interactive executive eVTOL / luxury helicopter flight phases:
 *      1. approach   (Sky Approach / Máy Bay Tiếp Cận)
 *      2. touchdown  (Helipad Touchdown / Hạ Cánh Sân Thượng)
 *      3. boarding   (VIP Boarding / Đón Khách VIP)
 *      4. departure  (Departure Climb / Cất Cánh Bay Lên)
 *  - Synchronized rooftop VIP Penthouse passengers & Sky-Concierge choreography
 *  - Twin glowing glass panoramic express elevators on West tower flank
 *  - Animated luxury boulevard EVs along Thu Thiem & District 1 riverside avenues
 *  - Strolling Saigon waterfront boardwalk promenade residents
 */

import { TOWER_CROWN_ROOF_Y, floorToWorldY } from './skyTower3dEngine';
import { WORLD_METERS_PER_UNIT } from '../data/skylineObstacles';

export type HelipadFlightPhase = 'approach' | 'touchdown' | 'boarding' | 'departure';
export type HelipadBeaconMode = 'amber-pulse' | 'emerald-solid' | 'amber-strobe';

export interface HelipadPhaseSpec {
  readonly id: HelipadFlightPhase;
  readonly stepNumber: 1 | 2 | 3 | 4;
  readonly labelEn: string;
  readonly labelVi: string;
  readonly shortEn: string;
  readonly shortVi: string;
  readonly statusEn: string;
  readonly statusVi: string;
  readonly durationSec: number;
  readonly beaconMode: HelipadBeaconMode;
}

/** Exact world-space center of the cantilevered circular rooftop Sky-Helipad on East-SE Crown Wing */
export const HELIPAD_CENTER_WORLD = {
  x: 4.35,
  y: Number((TOWER_CROWN_ROOF_Y + 0.72).toFixed(3)),
  z: 0.95,
} as const;

/** Exact top surface Y of the helipad landing deck where aircraft skids touch down flush */
export const HELIPAD_DECK_Y = Number((HELIPAD_CENTER_WORLD.y + 0.1).toFixed(3));
export const HELIPAD_RADIUS = 1.88;
export const SKY_BRIDGE_LOUNGE_X = 1.65;
export const SKY_BRIDGE_APRON_X = 2.72;

/** Twin Panoramic Glass Express Elevator vertical travel bounds (F04 Podium .. F28 Penthouse) */
export const ELEVATOR_MIN_Y = Number((floorToWorldY(4) + 0.4).toFixed(3));
export const ELEVATOR_MAX_Y = Number((floorToWorldY(28) + 0.2).toFixed(3));

export const HELIPAD_FLIGHT_PHASES: readonly HelipadPhaseSpec[] = [
  {
    id: 'approach',
    stepNumber: 1,
    labelEn: 'Sky Approach',
    labelVi: 'Máy Bay Tiếp Cận',
    shortEn: 'Approach',
    shortVi: 'Tiếp Cận',
    statusEn: 'FINAL APPROACH · HELIPAD CLEAR',
    statusVi: 'TIẾP CẬN SÂN ĐỖ · ĐÈN VÀNG',
    durationSec: 10.5,
    beaconMode: 'amber-pulse',
  },
  {
    id: 'touchdown',
    stepNumber: 2,
    labelEn: 'Helipad Touchdown',
    labelVi: 'Hạ Cánh Sân Thượng',
    shortEn: 'Touchdown',
    shortVi: 'Hạ Cánh',
    statusEn: 'TOUCHDOWN LOCKED · PAD GREEN',
    statusVi: 'ĐÃ HẠ CÁNH · SÂN ĐỖ XANH',
    durationSec: 7.5,
    beaconMode: 'emerald-solid',
  },
  {
    id: 'boarding',
    stepNumber: 3,
    labelEn: 'VIP Boarding',
    labelVi: 'Đón Khách VIP',
    shortEn: 'VIP Board',
    shortVi: 'Đón VIP',
    statusEn: 'VIP BOARDING · LIFTS AT F28',
    statusVi: 'ĐÓN KHÁCH VIP · THANG LÊN F28',
    durationSec: 8.0,
    beaconMode: 'emerald-solid',
  },
  {
    id: 'departure',
    stepNumber: 4,
    labelEn: 'Departure Climb',
    labelVi: 'Cất Cánh Bay Lên',
    shortEn: 'Departure',
    shortVi: 'Cất Cánh',
    statusEn: 'ROTORS 100% · SAIGON CLIMB',
    statusVi: 'CẤT CÁNH · HƯỚNG SÔNG SÀI GÒN',
    durationSec: 8.0,
    beaconMode: 'amber-strobe',
  },
] as const;

const PHASE_ORDER: readonly HelipadFlightPhase[] = [
  'approach',
  'touchdown',
  'boarding',
  'departure',
];

export interface HelipadFlightDirectorState {
  activePhase: HelipadFlightPhase;
  phaseElapsedSec: number;
  autoCycle: boolean;
  totalElapsedSec: number;
}

export interface AircraftTelemetryPose {
  x: number;
  y: number;
  z: number;
  yawRad: number;
  pitchRad: number;
  rollRad: number;
  altitudeAbovePadM: number;
  airspeedKts: number;
  mainRotorRpm: number; // 0..1 normalized
  tailRotorRpm: number; // 0..1 normalized
  rotorBlurOpacity: number; // 0..0.42
  spotlightOpacity: number; // 0..0.38
  navStrobeOn: boolean;
  isLanded: boolean;
  cabinDoorGlow: number;
}

export interface HelipadPadVisualState {
  beaconMode: HelipadBeaconMode;
  ringColorHex: string;
  ringEmissiveIntensity: number;
  beaconPulse01: number;
  activeChaserIndex: number;
}

export interface RooftopActorPose {
  id: 'concierge' | 'vip-gentleman' | 'vip-lady';
  visible: boolean;
  x: number;
  y: number;
  z: number;
  yawRad: number;
  walkCyclePhase: number;
  strideAmplitude: number;
  rightArmRaiseRad: number;
  leftArmRaiseRad: number;
  headTurnRad: number;
  wandColorHex?: string;
}

export interface PanoramicElevatorPose {
  id: 'lift-south' | 'lift-north';
  x: number;
  y: number;
  z: number;
  floorApprox: number;
  direction: 'UP' | 'DOWN' | 'HOLD';
  interiorGlow: number;
}

export interface BoulevardCarPose {
  id: string;
  x: number;
  y: number;
  z: number;
  yawRad: number;
  laneDir: 1 | -1;
  colorVariant: 0 | 1 | 2 | 3;
}

export interface PromenadeGuestPose {
  id: string;
  x: number;
  y: number;
  z: number;
  yawRad: number;
  walkCyclePhase: number;
  strideAmplitude: number;
}

export interface FlightCameraFocusTarget {
  distance: number;
  azimuthRad: number;
  elevationRad: number;
  targetX: number;
  targetY: number;
  targetZ: number;
}

export interface HelipadChoreographyFrame {
  phase: HelipadFlightPhase;
  phaseSpec: HelipadPhaseSpec;
  phaseProgress: number; // 0..1
  aircraft: AircraftTelemetryPose;
  helipad: HelipadPadVisualState;
  concierge: RooftopActorPose;
  vips: readonly [RooftopActorPose, RooftopActorPose];
  elevators: readonly [PanoramicElevatorPose, PanoramicElevatorPose];
  boulevardCars: readonly BoulevardCarPose[];
  promenadeGuests: readonly PromenadeGuestPose[];
  cameraFocus: FlightCameraFocusTarget;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge1 <= edge0) return x >= edge1 ? 1 : 0;
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function easeOutCubic(t: number): number {
  const c = clamp(t, 0, 1);
  return 1 - Math.pow(1 - c, 3);
}

function easeInOutSine(t: number): number {
  const c = clamp(t, 0, 1);
  return -(Math.cos(Math.PI * c) - 1) / 2;
}

export function getHelipadPhaseSpec(phase: HelipadFlightPhase): HelipadPhaseSpec {
  return HELIPAD_FLIGHT_PHASES.find((p) => p.id === phase) ?? HELIPAD_FLIGHT_PHASES[0];
}

export function getNextHelipadPhase(phase: HelipadFlightPhase): HelipadFlightPhase {
  const idx = PHASE_ORDER.indexOf(phase);
  return PHASE_ORDER[(idx + 1) % PHASE_ORDER.length];
}

/**
 * Creates the initial Living World director state.
 * Begins cleanly in `approach` at 2.4s so the executive eVTOL is immediately prominent
 * descending across the upper Saigon sky toward the glowing rooftop helipad on frame 1!
 */
export function createInitialHelipadDirectorState(): HelipadFlightDirectorState {
  return {
    activePhase: 'approach',
    phaseElapsedSec: 2.4,
    autoCycle: true,
    totalElapsedSec: 2.4,
  };
}

/**
 * Transitions the director directly to a user-selected flight phase.
 * By default pauses auto-cycle so the user can inspect the selected phase uninterrupted.
 */
export function selectHelipadPhase(
  state: HelipadFlightDirectorState,
  phase: HelipadFlightPhase,
  pauseAutoCycle = true
): HelipadFlightDirectorState {
  return {
    activePhase: phase,
    phaseElapsedSec: 0,
    autoCycle: pauseAutoCycle ? false : state.autoCycle,
    totalElapsedSec: state.totalElapsedSec,
  };
}

/**
 * Toggles continuous 4-phase living-world auto-cycle choreography.
 */
export function toggleHelipadAutoCycle(
  state: HelipadFlightDirectorState
): HelipadFlightDirectorState {
  return {
    ...state,
    autoCycle: !state.autoCycle,
  };
}

/**
 * Advances the flight director by `rawDtSec` (strictly clamped to <= 0.14s to guard tab switches).
 */
export function advanceHelipadDirector(
  state: HelipadFlightDirectorState,
  rawDtSec: number,
  maxDtSec = 0.14
): HelipadFlightDirectorState {
  const dt = Number.isFinite(rawDtSec) && rawDtSec > 0 ? Math.min(maxDtSec, rawDtSec) : 0;
  if (dt === 0) return state;

  const spec = getHelipadPhaseSpec(state.activePhase);
  let nextPhase = state.activePhase;
  let nextPhaseElapsed = state.phaseElapsedSec + dt;
  const nextTotal = state.totalElapsedSec + dt;

  if (state.autoCycle && nextPhaseElapsed >= spec.durationSec) {
    nextPhase = getNextHelipadPhase(state.activePhase);
    nextPhaseElapsed = nextPhaseElapsed - spec.durationSec;
  }

  return {
    activePhase: nextPhase,
    phaseElapsedSec: nextPhaseElapsed,
    autoCycle: state.autoCycle,
    totalElapsedSec: nextTotal,
  };
}

/**
 * Maps a world Y altitude on the tower shaft to approximate residential floor number (F04..F28).
 */
function worldYToFloorApprox(y: number): number {
  const frac = clamp((y - ELEVATOR_MIN_Y) / Math.max(0.001, ELEVATOR_MAX_Y - ELEVATOR_MIN_Y), 0, 1);
  return Math.round(4 + frac * 24);
}

/**
 * Evaluates exact deterministic transforms for the eVTOL helicopter, illuminated rooftop helipad,
 * VIP Penthouse residents, Sky-Concierge, twin panoramic glass elevators, boulevard EVs,
 * and waterfront boardwalk strolling residents.
 */
export function evaluateHelipadChoreography(
  state: HelipadFlightDirectorState
): HelipadChoreographyFrame {
  const spec = getHelipadPhaseSpec(state.activePhase);
  const tPhase = Math.max(0, state.phaseElapsedSec);
  const tGlobal = Math.max(0, state.totalElapsedSec);
  const phaseProgress = clamp(tPhase / spec.durationSec, 0, 1);

  const padX = HELIPAD_CENTER_WORLD.x;
  const padY = HELIPAD_DECK_Y;
  const padZ = HELIPAD_CENTER_WORLD.z;

  // ---------------------------------------------------------------------------
  // 1. EXECUTIVE eVTOL / LUXURY HELICOPTER KINEMATICS
  // ---------------------------------------------------------------------------
  let acX: number = padX;
  let acY: number = padY;
  let acZ: number = padZ;
  let acYaw = -Math.PI * 0.56; // Nose angled gracefully toward West-SW Saigon River / skyline
  let acPitch = 0;
  let acRoll = 0;
  let mainRotorRpm = 1.0;
  let tailRotorRpm = 1.0;
  let spotlightOpacity = 0.0;
  let isLanded = false;
  let cabinDoorGlow = 0.2;
  let airspeedKts = 0;

  if (state.activePhase === 'approach') {
    // Smooth sweeping approach arc from Saigon skyline down to final hover-flare right near the helipad.
    // When manual-locked in Approach, holds a graceful live hover-flare near the tower crown so the aircraft
    // stays heroically framed right above & east of the helipad!
    const sweepT = easeOutCubic(clamp(tPhase / 6.2, 0, 1));
    const hoverBob = Math.sin(tGlobal * 1.9) * 0.16;
    const hoverDriftX = Math.sin(tGlobal * 0.65) * 0.32 * smoothstep(0.65, 1.0, sweepT);
    const hoverDriftZ = Math.cos(tGlobal * 0.55) * 0.22 * smoothstep(0.65, 1.0, sweepT);

    acX = lerp(11.6, padX + 2.55, sweepT) + hoverDriftX;
    acY = lerp(padY + 3.05, padY + 1.68, sweepT) + hoverBob;
    acZ = lerp(3.45, padZ + 1.08, sweepT) + hoverDriftZ;

    // Gentle banked turn aligning with the cantilevered helipad
    acYaw = lerp(-Math.PI * 0.66, -Math.PI * 0.55, sweepT) + Math.sin(tGlobal * 0.7) * 0.04;
    acPitch = lerp(-0.11, 0.04, smoothstep(0.55, 1.0, sweepT));
    acRoll = lerp(0.16, 0.03, sweepT) + Math.sin(tGlobal * 1.1) * 0.025;
    mainRotorRpm = 1.0;
    tailRotorRpm = 1.0;
    spotlightOpacity = 0.34;
    isLanded = false;
    cabinDoorGlow = 0.22;
    airspeedKts = Math.round(lerp(68, 12, sweepT));
  } else if (state.activePhase === 'touchdown') {
    // Crisp precision flare & vertical descent completing flush on the H pad by 0.55s
    // so both real-time 60 FPS users and 1.5s SwiftShader QA see a rock-solid dead-center touchdown!
    const descendT = easeOutCubic(clamp(tPhase / 0.55, 0, 1));
    const spoolDownT = smoothstep(0.55, 3.2, tPhase);

    acX = lerp(padX + 0.95, padX, descendT);
    acY = lerp(padY + 1.15, padY, descendT);
    acZ = lerp(padZ + 0.42, padZ, descendT);

    acYaw = lerp(-Math.PI * 0.58, -Math.PI * 0.52, descendT);
    acPitch = lerp(0.045, 0, descendT);
    acRoll = lerp(0.05, 0, descendT);
    mainRotorRpm = lerp(0.95, 0.22, spoolDownT);
    tailRotorRpm = lerp(0.95, 0.18, spoolDownT);
    spotlightOpacity = lerp(0.26, 0.0, smoothstep(0.32, 0.62, tPhase));
    isLanded = descendT >= 0.99;
    cabinDoorGlow = lerp(0.24, 1.05, smoothstep(0.5, 1.2, tPhase));
    airspeedKts = Math.round(lerp(12, 0, descendT));
  } else if (state.activePhase === 'boarding') {
    // Firmly parked flush on the illuminated emerald H pad; rotors gently idling; cabin illuminated
    acX = padX;
    acY = padY;
    acZ = padZ;
    acYaw = -Math.PI * 0.52;
    acPitch = 0;
    acRoll = 0;
    mainRotorRpm = 0.14;
    tailRotorRpm = 0.1;
    spotlightOpacity = 0.04;
    isLanded = true;
    cabinDoorGlow = 1.15 + 0.18 * Math.sin(tGlobal * 2.8);
    airspeedKts = 0;
  } else {
    // 'departure': Rotor spool-up (0..1.4s), vertical liftoff & graceful sweeping climb into Saigon skyline
    const spoolT = smoothstep(0.0, 1.35, tPhase);
    const climbT = easeInOutSine(clamp((tPhase - 1.25) / 5.4, 0, 1));
    const liftVertical = smoothstep(1.15, 2.55, tPhase);

    acX = lerp(padX, padX + 11.4, climbT * climbT * 0.72 + climbT * 0.28);
    acY = padY + liftVertical * 1.45 + climbT * 4.4;
    acZ = lerp(padZ, padZ - 4.8, climbT);

    acYaw = lerp(-Math.PI * 0.52, Math.PI * 0.34, smoothstep(1.6, 4.2, tPhase));
    acPitch = lerp(0, -0.14, smoothstep(1.5, 3.2, tPhase));
    acRoll = lerp(0, -0.16, smoothstep(1.8, 3.8, tPhase)) * (1 - smoothstep(4.8, 6.8, tPhase) * 0.45);
    mainRotorRpm = lerp(0.2, 1.0, spoolT);
    tailRotorRpm = lerp(0.15, 1.0, spoolT);
    spotlightOpacity = lerp(0.08, 0.28, spoolT) * (1 - smoothstep(2.6, 4.8, tPhase));
    isLanded = tPhase < 1.22;
    cabinDoorGlow = lerp(0.95, 0.22, spoolT);
    airspeedKts = Math.round(lerp(0, 84, climbT));
  }

  const altitudeAbovePadM = Number(
    (Math.max(0, acY - padY) * WORLD_METERS_PER_UNIT).toFixed(1)
  );
  const navStrobeOn = (tGlobal * 2.2) % 1 < 0.32;
  const rotorBlurOpacity = Number(clamp((mainRotorRpm - 0.22) * 0.48, 0, 0.38).toFixed(3));

  // ---------------------------------------------------------------------------
  // 2. ILLUMINATED ROOFTOP HELIPAD BEACON & RING STATE
  // ---------------------------------------------------------------------------
  const beaconPulse01 = Number((0.5 + 0.5 * Math.sin(tGlobal * (spec.beaconMode === 'amber-strobe' ? 9.5 : 4.2))).toFixed(3));
  const isEmeraldPad =
    state.activePhase === 'boarding' ||
    (state.activePhase === 'touchdown' && tPhase >= 0.45);
  const ringColorHex = isEmeraldPad ? '#10B981' : '#F59E0B';
  const ringEmissiveIntensity = isEmeraldPad
    ? 1.75 + 0.25 * Math.sin(tGlobal * 2.6)
    : 1.25 + 0.85 * beaconPulse01;
  const activeChaserIndex = Math.floor(tGlobal * 8) % 12;

  // ---------------------------------------------------------------------------
  // 3. ROOFTOP VIP PENTHOUSE RESIDENTS & SKY-CONCIERGE CHOREOGRAPHY
  // ---------------------------------------------------------------------------
  const deckActorY = HELIPAD_DECK_Y;

  // Concierge stands cleanly on the West helipad apron / sky-bridge threshold,
  // marshalling during approach, welcoming VIPs on touchdown/boarding, waving at departure
  let conciergeX = SKY_BRIDGE_APRON_X + 0.14;
  let conciergeZ = padZ - 0.62;
  let conciergeYaw = Math.PI * 0.45;
  let conciergeRightArm = 0.12;
  let conciergeLeftArm = 0.12;
  let conciergeStride = 0;
  let conciergeWandHex = '#F59E0B';

  if (state.activePhase === 'approach') {
    conciergeX = SKY_BRIDGE_APRON_X + 0.08;
    conciergeZ = padZ - 0.68;
    conciergeYaw = Math.PI * 0.48; // Facing +X toward approaching aircraft
    conciergeRightArm = 2.15 + Math.sin(tGlobal * 5.2) * 0.36;
    conciergeLeftArm = 2.05 - Math.sin(tGlobal * 5.2) * 0.36;
    conciergeWandHex = '#F59E0B';
  } else if (state.activePhase === 'touchdown') {
    const stepT = smoothstep(0.65, 1.4, tPhase);
    conciergeX = lerp(SKY_BRIDGE_APRON_X + 0.08, SKY_BRIDGE_APRON_X + 0.42, stepT);
    conciergeZ = lerp(padZ - 0.68, padZ - 0.56, stepT);
    conciergeYaw = lerp(Math.PI * 0.48, Math.PI * 0.18, stepT); // Turns warmly toward VIPs & aircraft
    conciergeRightArm = lerp(1.9, 1.25 + Math.sin(tGlobal * 3.0) * 0.16, stepT);
    conciergeLeftArm = 0.18;
    conciergeStride = stepT > 0.05 && stepT < 0.95 ? 0.55 : 0;
    conciergeWandHex = isEmeraldPad ? '#10B981' : '#F59E0B';
  } else if (state.activePhase === 'boarding') {
    conciergeX = SKY_BRIDGE_APRON_X + 0.52;
    conciergeZ = padZ - 0.58;
    conciergeYaw = Math.PI * 0.15; // Guiding VIPs toward starboard cabin door
    conciergeRightArm = 1.38 + Math.sin(tGlobal * 3.2) * 0.14;
    conciergeLeftArm = 0.25;
    conciergeWandHex = '#10B981';
  } else {
    // Departure: steps safely back near sky-lounge glass railing and waves farewell
    const retreatT = smoothstep(0.0, 1.0, tPhase);
    conciergeX = lerp(SKY_BRIDGE_APRON_X + 0.42, SKY_BRIDGE_LOUNGE_X + 0.55, retreatT);
    conciergeZ = padZ - 0.52;
    conciergeYaw = Math.PI * 0.48;
    conciergeRightArm = 2.35 + Math.sin(tGlobal * 6.0) * 0.28;
    conciergeLeftArm = 0.15;
    conciergeStride = retreatT > 0.05 && retreatT < 0.95 ? 0.5 : 0;
    conciergeWandHex = '#F59E0B';
  }

  const concierge: RooftopActorPose = {
    id: 'concierge',
    visible: true,
    x: Number(conciergeX.toFixed(3)),
    y: deckActorY,
    z: Number(conciergeZ.toFixed(3)),
    yawRad: Number(conciergeYaw.toFixed(3)),
    walkCyclePhase: tGlobal * 5.8,
    strideAmplitude: conciergeStride,
    rightArmRaiseRad: Number(conciergeRightArm.toFixed(3)),
    leftArmRaiseRad: Number(conciergeLeftArm.toFixed(3)),
    headTurnRad: Number((Math.sin(tGlobal * 1.1) * 0.14).toFixed(3)),
    wandColorHex: conciergeWandHex,
  };

  // VIP Gentleman & Lady:
  // - Approach: waiting visibly at the rooftop Sky-Lounge exit terrace watching the helicopter descend!
  // - Touchdown: emerge onto the illuminated glass VIP Sky-Bridge & helipad apron right as rotors slow!
  // - Boarding: walk gracefully all the way up to the starboard cabin door of the landed eVTOL!
  // - Departure: safely aboard the climbing eVTOL!
  let vipVisible = true;
  let vipProgress = 0.08;
  let vipWalking = false;

  if (state.activePhase === 'approach') {
    vipVisible = true;
    vipProgress = 0.12 + 0.04 * Math.sin(tGlobal * 0.8);
    vipWalking = false;
  } else if (state.activePhase === 'touchdown') {
    vipVisible = true;
    // Step briskly out onto the sunlit VIP sky-bridge / helipad apron so VIPs greet the landed eVTOL cleanly!
    const walkOut = smoothstep(0.15, 0.95, tPhase);
    vipProgress = lerp(0.16, 0.62, walkOut);
    vipWalking = walkOut > 0.03 && walkOut < 0.97;
  } else if (state.activePhase === 'boarding') {
    const boardWalk = smoothstep(0.0, 4.6, tPhase);
    vipProgress = lerp(0.45, 0.96, boardWalk);
    vipWalking = boardWalk < 0.94;
    vipVisible = tPhase < 6.4;
  } else {
    // Safely seated inside the eVTOL cabin during departure
    vipVisible = false;
    vipProgress = 1.0;
    vipWalking = false;
  }

  const gentX = lerp(SKY_BRIDGE_LOUNGE_X + 0.22, padX - 0.72, vipProgress);
  const gentZ = lerp(padZ + 0.24, padZ + 0.44, vipProgress);
  const ladyX = lerp(SKY_BRIDGE_LOUNGE_X - 0.08, padX - 1.12, vipProgress);
  const ladyZ = lerp(padZ - 0.18, padZ + 0.02, vipProgress);

  const vipGentleman: RooftopActorPose = {
    id: 'vip-gentleman',
    visible: vipVisible,
    x: Number(gentX.toFixed(3)),
    y: deckActorY,
    z: Number(gentZ.toFixed(3)),
    yawRad: Number((Math.PI * 0.44).toFixed(3)),
    walkCyclePhase: tGlobal * 6.2,
    strideAmplitude: vipWalking ? 0.62 : 0,
    rightArmRaiseRad: state.activePhase === 'touchdown' && !vipWalking ? 0.35 : 0.08,
    leftArmRaiseRad: 0.08,
    headTurnRad: Number((Math.sin(tGlobal * 0.9) * 0.12).toFixed(3)),
  };

  const vipLady: RooftopActorPose = {
    id: 'vip-lady',
    visible: vipVisible,
    x: Number(ladyX.toFixed(3)),
    y: deckActorY,
    z: Number(ladyZ.toFixed(3)),
    yawRad: Number((Math.PI * 0.42).toFixed(3)),
    walkCyclePhase: tGlobal * 6.2 + 1.2,
    strideAmplitude: vipWalking ? 0.56 : 0,
    rightArmRaiseRad:
      state.activePhase === 'touchdown' || state.activePhase === 'boarding'
        ? Number((1.65 + Math.sin(tGlobal * 4.4) * 0.22).toFixed(3))
        : 0.14,
    leftArmRaiseRad: 0.18,
    headTurnRad: Number((Math.cos(tGlobal * 0.85) * 0.14).toFixed(3)),
  };

  // ---------------------------------------------------------------------------
  // 4. TWIN GLOWING GLASS PANORAMIC ELEVATORS (WEST EXPRESS CORE, x = -3.84)
  // ---------------------------------------------------------------------------
  const liftSpan = ELEVATOR_MAX_Y - ELEVATOR_MIN_Y;
  let liftSouthNorm: number;
  let liftNorthNorm: number;
  let liftSouthDir: 'UP' | 'DOWN' | 'HOLD';
  let liftNorthDir: 'UP' | 'DOWN' | 'HOLD';

  if (state.activePhase === 'boarding') {
    // Both express panoramic lifts smoothly converge up to Penthouse Level 28 for VIP arrivals!
    const syncUp = smoothstep(0.0, 2.4, tPhase);
    liftSouthNorm = lerp(0.58, 0.98, syncUp);
    liftNorthNorm = lerp(0.34, 0.92, syncUp);
    liftSouthDir = syncUp < 0.96 ? 'UP' : 'HOLD';
    liftNorthDir = syncUp < 0.96 ? 'UP' : 'HOLD';
  } else if (state.activePhase === 'touchdown') {
    // Express South Lift shoots straight to Penthouse crown to bring VIPs up while North Lift serves mid-tower
    const rushUp = smoothstep(0.0, 1.4, tPhase);
    liftSouthNorm = lerp(0.62, 0.98, rushUp);
    const northOsc = 0.5 + 0.42 * Math.sin(tGlobal * 0.42 + 1.4);
    liftNorthNorm = northOsc;
    liftSouthDir = rushUp < 0.96 ? 'UP' : 'HOLD';
    liftNorthDir = Math.cos(tGlobal * 0.42 + 1.4) >= 0 ? 'UP' : 'DOWN';
  } else {
    // Continuous rhythmic panoramic elevator choreography spanning F04..F28
    const southPhase = tGlobal * 0.46;
    const northPhase = tGlobal * 0.38 + Math.PI * 0.85;
    liftSouthNorm = 0.5 + 0.46 * Math.sin(southPhase);
    liftNorthNorm = 0.5 + 0.46 * Math.sin(northPhase);
    liftSouthDir = Math.cos(southPhase) >= 0 ? 'UP' : 'DOWN';
    liftNorthDir = Math.cos(northPhase) >= 0 ? 'UP' : 'DOWN';
  }

  const liftSouthY = Number((ELEVATOR_MIN_Y + liftSouthNorm * liftSpan).toFixed(3));
  const liftNorthY = Number((ELEVATOR_MIN_Y + liftNorthNorm * liftSpan).toFixed(3));

  const elevators: readonly [PanoramicElevatorPose, PanoramicElevatorPose] = [
    {
      id: 'lift-south',
      x: -3.84,
      y: liftSouthY,
      z: 0.78,
      floorApprox: worldYToFloorApprox(liftSouthY),
      direction: liftSouthDir,
      interiorGlow: state.activePhase === 'boarding' ? 1.65 : 1.35,
    },
    {
      id: 'lift-north',
      x: -3.84,
      y: liftNorthY,
      z: -0.44,
      floorApprox: worldYToFloorApprox(liftNorthY),
      direction: liftNorthDir,
      interiorGlow: state.activePhase === 'boarding' ? 1.55 : 1.25,
    },
  ];

  // ---------------------------------------------------------------------------
  // 5. ANIMATED SAIGON RIVERSIDE BOULEVARD LUXURY EVs (14 CARS ON 2 AVENUES)
  // ---------------------------------------------------------------------------
  const boulevardCars: BoulevardCarPose[] = [];

  // (A) 6 Luxury EVs cruising twin lanes along Thu Thiem Grand Avenue (z = -11.1, dry peninsula!)
  for (let i = 0; i < 6; i += 1) {
    const laneDir: 1 | -1 = i % 2 === 0 ? 1 : -1;
    const speed = 0.055 + (i % 3) * 0.011;
    const frac = ((tGlobal * speed + i / 6) % 1);
    const x = laneDir > 0 ? lerp(-17.4, 17.4, frac) : lerp(17.4, -17.4, frac);
    const z = laneDir > 0 ? -10.75 : -11.45;
    boulevardCars.push({
      id: `tt-ev-${i}`,
      x: Number(x.toFixed(3)),
      y: 0.08,
      z,
      yawRad: laneDir > 0 ? Math.PI / 2 : -Math.PI / 2,
      laneDir,
      colorVariant: (i % 4) as 0 | 1 | 2 | 3,
    });
  }

  // (B) 8 Luxury EVs cruising twin lanes along District 1 Ton Duc Thang Riverfront Avenue (z = -21.2)
  for (let j = 0; j < 8; j += 1) {
    const laneDir: 1 | -1 = j % 2 === 0 ? 1 : -1;
    const speed = 0.042 + (j % 4) * 0.008;
    const frac = ((tGlobal * speed + j / 8 + 0.13) % 1);
    const x = laneDir > 0 ? lerp(-38.0, 38.0, frac) : lerp(38.0, -38.0, frac);
    const z = laneDir > 0 ? -20.85 : -21.55;
    boulevardCars.push({
      id: `d1-ev-${j}`,
      x: Number(x.toFixed(3)),
      y: 0.06,
      z,
      yawRad: laneDir > 0 ? Math.PI / 2 : -Math.PI / 2,
      laneDir,
      colorVariant: ((j + 1) % 4) as 0 | 1 | 2 | 3,
    });
  }

  // ---------------------------------------------------------------------------
  // 6. 3 STROLLING WATERFRONT BOARDWALK RESIDENTS (z = 8.32, CLEAR OF STAIRS!)
  // ---------------------------------------------------------------------------
  const guestConfigs: Array<{ id: string; minX: number; maxX: number; z: number; speed: number; offset: number }> = [
    { id: 'walk-west', minX: -14.8, maxX: -7.8, z: 8.32, speed: 0.12, offset: 0.15 },
    { id: 'walk-center', minX: -4.2, maxX: 4.8, z: 8.38, speed: 0.1, offset: 0.52 },
    { id: 'walk-east', minX: 8.2, maxX: 15.2, z: 8.32, speed: 0.11, offset: 0.78 },
  ];
  const promenadeGuests: PromenadeGuestPose[] = guestConfigs.map((cfg) => {
    const cycle = (tGlobal * cfg.speed + cfg.offset) % 2;
    const goingEast = cycle < 1;
    const u = goingEast ? cycle : 2 - cycle;
    const x = lerp(cfg.minX, cfg.maxX, easeInOutSine(u));
    return {
      id: cfg.id,
      x: Number(x.toFixed(3)),
      y: 0.21,
      z: cfg.z,
      yawRad: goingEast ? Math.PI / 2 : -Math.PI / 2,
      walkCyclePhase: tGlobal * 5.2 + cfg.offset * 6,
      strideAmplitude: 0.48,
    };
  });

  // ---------------------------------------------------------------------------
  // 7. CINEMATIC CAMERA FOCUS SUGGESTION PER PHASE (OPTIONAL WHEN USER CLICKS)
  // ---------------------------------------------------------------------------
  let cameraFocus: FlightCameraFocusTarget;
  if (state.activePhase === 'touchdown') {
    cameraFocus = {
      distance: 23.0,
      azimuthRad: 0.34,
      elevationRad: 0.48,
      targetX: 2.75,
      targetY: 18.2,
      targetZ: 0.65,
    };
  } else if (state.activePhase === 'boarding') {
    cameraFocus = {
      distance: 19.5,
      azimuthRad: 0.36,
      elevationRad: 0.5,
      targetX: 2.95,
      targetY: 19.1,
      targetZ: 0.72,
    };
  } else if (state.activePhase === 'departure') {
    cameraFocus = {
      distance: 32.0,
      azimuthRad: 0.18,
      elevationRad: 0.28,
      targetX: 4.2,
      targetY: 17.0,
      targetZ: 0.0,
    };
  } else {
    cameraFocus = {
      distance: 36.0,
      azimuthRad: 0.12,
      elevationRad: 0.22,
      targetX: 3.9,
      targetY: 14.2,
      targetZ: 0.0,
    };
  }

  return {
    phase: state.activePhase,
    phaseSpec: spec,
    phaseProgress: Number(phaseProgress.toFixed(4)),
    aircraft: {
      x: Number(acX.toFixed(3)),
      y: Number(acY.toFixed(3)),
      z: Number(acZ.toFixed(3)),
      yawRad: Number(acYaw.toFixed(4)),
      pitchRad: Number(acPitch.toFixed(4)),
      rollRad: Number(acRoll.toFixed(4)),
      altitudeAbovePadM,
      airspeedKts,
      mainRotorRpm: Number(mainRotorRpm.toFixed(3)),
      tailRotorRpm: Number(tailRotorRpm.toFixed(3)),
      rotorBlurOpacity,
      spotlightOpacity: Number(spotlightOpacity.toFixed(3)),
      navStrobeOn,
      isLanded,
      cabinDoorGlow: Number(cabinDoorGlow.toFixed(3)),
    },
    helipad: {
      beaconMode: spec.beaconMode,
      ringColorHex,
      ringEmissiveIntensity: Number(ringEmissiveIntensity.toFixed(3)),
      beaconPulse01,
      activeChaserIndex,
    },
    concierge,
    vips: [vipGentleman, vipLady],
    elevators,
    boulevardCars,
    promenadeGuests,
    cameraFocus,
  };
}
