/**
 * Kinetix PropTech Wave 19C — Guided Cinematic Camera Tour Director
 * Pure TypeScript deterministic camera glide kinematics (zero Three.js / DOM dependencies):
 *
 * Smoothly glides across 4 signature architectural viewpoints:
 *   1. Rooftop Helipad & eVTOL Touchdown
 *   2. Sky Lobby (Level 14 Botanical Garden Notch)
 *   3. Penthouse Living Suite (Level 28 Crown & Infinity Pool)
 *   4. Saigon River Panorama (Full Skyline, Ba Son Bridge & Waterfront)
 */

import type { Vec3 } from '../types/studioContract';
import { floorToWorldY } from '../data/residences36';
import { HELIPAD_CENTER_WORLD, type HelipadFlightPhase } from './helipadFlightDirector';
import { TOWER_CROWN_ROOF_Y } from './skyTower3dEngine';

export type GuidedTourStopId =
  | 'rooftop-helipad'
  | 'sky-lobby'
  | 'penthouse-suite'
  | 'saigon-panorama';

export interface GuidedTourStopSpec {
  readonly id: GuidedTourStopId;
  readonly index: 0 | 1 | 2 | 3;
  readonly durationSec: number;
  readonly labelEn: string;
  readonly labelVi: string;
  readonly shortEn: string;
  readonly shortVi: string;
  readonly startPos: Vec3;
  readonly endPos: Vec3;
  readonly startTarget: Vec3;
  readonly endTarget: Vec3;
  readonly startFov: number;
  readonly endFov: number;
  readonly preferredFlightPhase: HelipadFlightPhase;
}

export interface GuidedTourState {
  readonly active: boolean;
  readonly elapsedSec: number;
  readonly activeStopIndex: number;
}

export interface GuidedTourAdvanceResult {
  readonly nextState: GuidedTourState;
  readonly stopChanged: boolean;
  readonly activeStop: GuidedTourStopSpec;
}

export interface GuidedTourCameraSample {
  readonly position: Vec3;
  readonly target: Vec3;
  readonly fov: number;
  readonly activeStop: GuidedTourStopSpec;
  readonly nextStop: GuidedTourStopSpec;
  readonly stopProgress01: number;
  readonly totalProgress01: number;
}

const SKY_LOBBY_Y = Number((floorToWorldY(14) + 0.58).toFixed(3));
const PENTHOUSE_SUITE_Y = Number((floorToWorldY(28) + 0.42).toFixed(3));
const HELIPAD_FOCUS_Y = Number((TOWER_CROWN_ROOF_Y + 0.45).toFixed(3));

export const GUIDED_TOUR_STOPS: readonly GuidedTourStopSpec[] = [
  {
    id: 'rooftop-helipad',
    index: 0,
    durationSec: 7.0,
    labelEn: 'Rooftop Helipad & eVTOL Touchdown',
    labelVi: 'Sân Đỗ Trực Thăng & eVTOL Hạ Cánh',
    shortEn: 'Helipad',
    shortVi: 'Sân Đỗ',
    startPos: { x: 11.4, y: Number((HELIPAD_CENTER_WORLD.y + 6.4).toFixed(3)), z: 18.2 },
    endPos: { x: 8.1, y: Number((HELIPAD_CENTER_WORLD.y + 5.1).toFixed(3)), z: 15.8 },
    startTarget: { x: 3.15, y: HELIPAD_FOCUS_Y, z: 0.78 },
    endTarget: { x: 3.55, y: Number((HELIPAD_FOCUS_Y + 0.25).toFixed(3)), z: 0.86 },
    startFov: 44,
    endFov: 43,
    preferredFlightPhase: 'touchdown',
  },
  {
    id: 'sky-lobby',
    index: 1,
    durationSec: 6.5,
    labelEn: 'Sky Lobby & Botanical Notch',
    labelVi: 'Sảnh Tầng Không & Vườn Treo F14',
    shortEn: 'Sky Lobby',
    shortVi: 'Sảnh F14',
    startPos: { x: 6.2, y: Number((SKY_LOBBY_Y + 2.4).toFixed(3)), z: 17.8 },
    endPos: { x: -5.4, y: Number((SKY_LOBBY_Y + 1.4).toFixed(3)), z: 17.2 },
    startTarget: { x: 0.4, y: SKY_LOBBY_Y, z: 0.25 },
    endTarget: { x: -0.2, y: Number((SKY_LOBBY_Y + 0.12).toFixed(3)), z: 0.2 },
    startFov: 43,
    endFov: 42,
    preferredFlightPhase: 'boarding',
  },
  {
    id: 'penthouse-suite',
    index: 2,
    durationSec: 6.5,
    labelEn: 'Penthouse Living Suite (F28)',
    labelVi: 'Penthouse Living Suite (Tầng 28)',
    shortEn: 'Penthouse',
    shortVi: 'Penthouse',
    startPos: { x: -7.2, y: Number((PENTHOUSE_SUITE_Y + 1.9).toFixed(3)), z: 14.8 },
    endPos: { x: 4.8, y: Number((PENTHOUSE_SUITE_Y + 2.7).toFixed(3)), z: 14.2 },
    startTarget: { x: 0.2, y: PENTHOUSE_SUITE_Y, z: 0.25 },
    endTarget: { x: 0.85, y: Number((PENTHOUSE_SUITE_Y + 0.35).toFixed(3)), z: 0.25 },
    startFov: 42,
    endFov: 43,
    preferredFlightPhase: 'boarding',
  },
  {
    id: 'saigon-panorama',
    index: 3,
    durationSec: 7.5,
    labelEn: 'Saigon River Panorama',
    labelVi: 'Toàn Cảnh Sông Sài Gòn',
    shortEn: 'River Panorama',
    shortVi: 'Sông Sài Gòn',
    startPos: { x: 14.6, y: 12.8, z: 27.6 },
    endPos: { x: 7.2, y: 15.2, z: 40.6 },
    startTarget: { x: 3.1, y: 10.2, z: -0.4 },
    endTarget: { x: 3.9, y: 9.0, z: -0.6 },
    startFov: 46,
    endFov: 48,
    preferredFlightPhase: 'approach',
  },
] as const;

export const GUIDED_TOUR_TOTAL_DURATION_SEC = GUIDED_TOUR_STOPS.reduce(
  (sum, stop) => sum + stop.durationSec,
  0
);

const TRANSITION_BLEND_FRACTION = 0.28; // Last 28% of each stop blends seamlessly into next stop!

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smootherstep(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * x * (x * (x * 6 - 15) + 10);
}

function lerpVec3(a: Vec3, b: Vec3, t: number): Vec3 {
  return {
    x: Number(lerp(a.x, b.x, t).toFixed(3)),
    y: Number(lerp(a.y, b.y, t).toFixed(3)),
    z: Number(lerp(a.z, b.z, t).toFixed(3)),
  };
}

function findStopWindow(elapsedSec: number): {
  stopIndex: number;
  localSec: number;
  stop: GuidedTourStopSpec;
  nextStop: GuidedTourStopSpec;
} {
  const wrapped =
    ((elapsedSec % GUIDED_TOUR_TOTAL_DURATION_SEC) + GUIDED_TOUR_TOTAL_DURATION_SEC) %
    GUIDED_TOUR_TOTAL_DURATION_SEC;

  let cursor = 0;
  for (let i = 0; i < GUIDED_TOUR_STOPS.length; i += 1) {
    const stop = GUIDED_TOUR_STOPS[i];
    if (wrapped < cursor + stop.durationSec || i === GUIDED_TOUR_STOPS.length - 1) {
      return {
        stopIndex: i,
        localSec: clamp(wrapped - cursor, 0, stop.durationSec),
        stop,
        nextStop: GUIDED_TOUR_STOPS[(i + 1) % GUIDED_TOUR_STOPS.length],
      };
    }
    cursor += stop.durationSec;
  }

  return {
    stopIndex: 0,
    localSec: 0,
    stop: GUIDED_TOUR_STOPS[0],
    nextStop: GUIDED_TOUR_STOPS[1],
  };
}

export function getGuidedTourStopStartSec(stopId: GuidedTourStopId): number {
  let acc = 0;
  for (const stop of GUIDED_TOUR_STOPS) {
    if (stop.id === stopId) return acc;
    acc += stop.durationSec;
  }
  return 0;
}

export function createInitialGuidedTourState(): GuidedTourState {
  return {
    active: false,
    elapsedSec: 0,
    activeStopIndex: 0,
  };
}

export function toggleGuidedTour(state: GuidedTourState): GuidedTourState {
  if (state.active) {
    return {
      ...state,
      active: false,
    };
  }
  return {
    active: true,
    elapsedSec: 0,
    activeStopIndex: 0,
  };
}

export function stopGuidedTour(state: GuidedTourState): GuidedTourState {
  if (!state.active) return state;
  return {
    ...state,
    active: false,
  };
}

export function jumpToGuidedTourStop(
  _state: GuidedTourState,
  stopId: GuidedTourStopId
): GuidedTourState {
  const stopIndex = Math.max(
    0,
    GUIDED_TOUR_STOPS.findIndex((s) => s.id === stopId)
  );
  return {
    active: true,
    elapsedSec: getGuidedTourStopStartSec(stopId),
    activeStopIndex: stopIndex,
  };
}

export function advanceGuidedTour(
  state: GuidedTourState,
  rawDtSec: number,
  maxDtSec = 0.05
): GuidedTourAdvanceResult {
  if (!state.active) {
    const { stop } = findStopWindow(state.elapsedSec);
    return { nextState: state, stopChanged: false, activeStop: stop };
  }

  const dt = Number.isFinite(rawDtSec) && rawDtSec > 0 ? Math.min(maxDtSec, rawDtSec) : 0;
  const nextElapsed = (state.elapsedSec + dt) % GUIDED_TOUR_TOTAL_DURATION_SEC;
  const win = findStopWindow(nextElapsed);
  const stopChanged = win.stopIndex !== state.activeStopIndex;

  return {
    nextState: {
      active: true,
      elapsedSec: nextElapsed,
      activeStopIndex: win.stopIndex,
    },
    stopChanged,
    activeStop: win.stop,
  };
}

/**
 * Evaluates smooth, C2-continuous camera pose & look target along the 4-stop architectural tour.
 * Smoothly dollies across each viewpoint and cross-blends seamlessly into the next stop.
 */
export function evaluateGuidedTourCamera(state: GuidedTourState): GuidedTourCameraSample {
  const { localSec, stop, nextStop } = findStopWindow(state.elapsedSec);
  const stopProgress01 = clamp(localSec / stop.durationSec, 0, 1);
  const totalProgress01 = clamp(
    ((state.elapsedSec % GUIDED_TOUR_TOTAL_DURATION_SEC) + GUIDED_TOUR_TOTAL_DURATION_SEC) %
      GUIDED_TOUR_TOTAL_DURATION_SEC /
      GUIDED_TOUR_TOTAL_DURATION_SEC,
    0,
    1
  );

  const glideCutoff = 1 - TRANSITION_BLEND_FRACTION;
  if (stopProgress01 <= glideCutoff) {
    const glideT = smootherstep(stopProgress01 / glideCutoff);
    return {
      position: lerpVec3(stop.startPos, stop.endPos, glideT),
      target: lerpVec3(stop.startTarget, stop.endTarget, glideT),
      fov: Number(lerp(stop.startFov, stop.endFov, glideT).toFixed(2)),
      activeStop: stop,
      nextStop,
      stopProgress01: Number(stopProgress01.toFixed(4)),
      totalProgress01: Number(totalProgress01.toFixed(4)),
    };
  }

  // Seamless cross-stop transition blend from stop.end -> nextStop.start
  const blendT = smootherstep((stopProgress01 - glideCutoff) / TRANSITION_BLEND_FRACTION);
  return {
    position: lerpVec3(stop.endPos, nextStop.startPos, blendT),
    target: lerpVec3(stop.endTarget, nextStop.startTarget, blendT),
    fov: Number(lerp(stop.endFov, nextStop.startFov, blendT).toFixed(2)),
    activeStop: stop,
    nextStop,
    stopProgress01: Number(stopProgress01.toFixed(4)),
    totalProgress01: Number(totalProgress01.toFixed(4)),
  };
}
