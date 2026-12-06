import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  ELEVATOR_MAX_Y,
  ELEVATOR_MIN_Y,
  HELIPAD_CENTER_WORLD,
  HELIPAD_DECK_Y,
  HELIPAD_FLIGHT_PHASES,
  advanceHelipadDirector,
  createInitialHelipadDirectorState,
  evaluateHelipadChoreography,
  getHelipadPhaseSpec,
  getNextHelipadPhase,
  selectHelipadPhase,
  toggleHelipadAutoCycle,
} from '../helipadFlightDirector';
import {
  DisposableRegistry,
  createArchitecturalConcretePbr,
  createBrushedMetalPbr,
  createItalianTravertinePbr,
} from '../../graphics';
import { buildLivingSkyTowerActors } from '../../graphics/livingSkyTowerActors';

describe('helipadFlightDirector — Wave 18 Living World & Rooftop Helipad Choreography', () => {
  it('defines all 4 bilingual EN/VI interactive flight phases and initializes mid-approach for hero arrival', () => {
    expect(HELIPAD_FLIGHT_PHASES).toHaveLength(4);
    expect(HELIPAD_FLIGHT_PHASES.map((p) => p.id)).toEqual([
      'approach',
      'touchdown',
      'boarding',
      'departure',
    ]);
    for (const p of HELIPAD_FLIGHT_PHASES) {
      expect(p.labelEn.length).toBeGreaterThan(3);
      expect(p.labelVi.length).toBeGreaterThan(3);
      expect(p.durationSec).toBeGreaterThan(5);
    }

    const init = createInitialHelipadDirectorState();
    expect(init.activePhase).toBe('approach');
    expect(init.autoCycle).toBe(true);

    const frame = evaluateHelipadChoreography(init);
    expect(frame.aircraft.isLanded).toBe(false);
    expect(frame.aircraft.altitudeAbovePadM).toBeGreaterThan(4);
    expect(frame.aircraft.mainRotorRpm).toBeCloseTo(1.0, 2);
    expect(frame.helipad.beaconMode).toBe('amber-pulse');
    expect(frame.helipad.ringColorHex).toBe('#F59E0B');
  });

  it('descends cleanly and lands dead-center on the glowing emerald H helipad in Phase 2 (touchdown)', () => {
    const init = createInitialHelipadDirectorState();
    const startTouchdown = selectHelipadPhase(init, 'touchdown', true);
    expect(startTouchdown.activePhase).toBe('touchdown');
    expect(startTouchdown.autoCycle).toBe(false);

    // Mid-flare descent (0.3s) is still airborne descending toward pad
    const midState = { ...startTouchdown, phaseElapsedSec: 0.3, totalElapsedSec: 3.0 };
    const midFrame = evaluateHelipadChoreography(midState);
    expect(midFrame.aircraft.altitudeAbovePadM).toBeGreaterThan(0);
    expect(midFrame.aircraft.y).toBeGreaterThan(HELIPAD_DECK_Y);

    // Completed touchdown (1.2s) sits flush dead-center on the rooftop H pad with emerald ring & visible VIPs
    const landedState = { ...startTouchdown, phaseElapsedSec: 1.2, totalElapsedSec: 3.9 };
    const landedFrame = evaluateHelipadChoreography(landedState);
    expect(landedFrame.aircraft.isLanded).toBe(true);
    expect(landedFrame.aircraft.altitudeAbovePadM).toBe(0);
    expect(landedFrame.aircraft.x).toBeCloseTo(HELIPAD_CENTER_WORLD.x, 2);
    expect(landedFrame.aircraft.y).toBeCloseTo(HELIPAD_DECK_Y, 3);
    expect(landedFrame.aircraft.z).toBeCloseTo(HELIPAD_CENTER_WORLD.z, 2);
    expect(landedFrame.helipad.ringColorHex).toBe('#10B981');
    expect(landedFrame.vips[0].visible).toBe(true);
    expect(landedFrame.vips[1].visible).toBe(true);

    // Rotors spool down after touchdown
    const spooledDown = evaluateHelipadChoreography({
      ...startTouchdown,
      phaseElapsedSec: 3.8,
      totalElapsedSec: 6.5,
    });
    expect(spooledDown.aircraft.mainRotorRpm).toBeLessThan(0.3);
    expect(spooledDown.aircraft.airspeedKts).toBe(0);
  });

  it('advances VIP passengers across the rooftop sky-bridge & syncs panoramic glass elevators to Penthouse F28 in Phase 3 (boarding)', () => {
    const base = selectHelipadPhase(createInitialHelipadDirectorState(), 'boarding', true);
    const early = evaluateHelipadChoreography({ ...base, phaseElapsedSec: 0.4, totalElapsedSec: 10 });
    const mid = evaluateHelipadChoreography({ ...base, phaseElapsedSec: 3.2, totalElapsedSec: 12.8 });

    expect(early.aircraft.isLanded).toBe(true);
    expect(mid.aircraft.isLanded).toBe(true);
    expect(mid.helipad.ringColorHex).toBe('#10B981');

    // VIPs walk closer to the landed eVTOL (+X direction toward HELIPAD_CENTER_WORLD.x)
    expect(mid.vips[0].x).toBeGreaterThan(early.vips[0].x);
    expect(mid.vips[1].x).toBeGreaterThan(early.vips[1].x);

    // Both panoramic glass elevators ascend smoothly to Penthouse Crown
    expect(mid.elevators[0].y).toBeGreaterThan(early.elevators[0].y);
    expect(mid.elevators[1].y).toBeGreaterThan(early.elevators[1].y);
    expect(mid.elevators[0].floorApprox).toBeGreaterThanOrEqual(27);
    expect(mid.elevators[1].floorApprox).toBeGreaterThanOrEqual(25);
  });

  it('spools rotors back to 100%, activates amber strobe, and climbs cleanly into Saigon sky in Phase 4 (departure)', () => {
    const base = selectHelipadPhase(createInitialHelipadDirectorState(), 'departure', true);
    const spool = evaluateHelipadChoreography({ ...base, phaseElapsedSec: 0.8, totalElapsedSec: 20 });
    const climb = evaluateHelipadChoreography({ ...base, phaseElapsedSec: 4.5, totalElapsedSec: 23.7 });

    expect(spool.aircraft.isLanded).toBe(true);
    expect(spool.helipad.beaconMode).toBe('amber-strobe');
    expect(spool.helipad.ringColorHex).toBe('#F59E0B');
    expect(spool.vips[0].visible).toBe(false); // VIPs safely aboard cabin
    expect(spool.concierge.visible).toBe(true);

    expect(climb.aircraft.isLanded).toBe(false);
    expect(climb.aircraft.mainRotorRpm).toBeCloseTo(1.0, 2);
    expect(climb.aircraft.altitudeAbovePadM).toBeGreaterThan(15);
    expect(climb.aircraft.y).toBeGreaterThan(HELIPAD_DECK_Y + 2.5);
    expect(climb.aircraft.airspeedKts).toBeGreaterThan(35);
  });

  it('cycles deterministically across all 4 phases with clamped dt and animates 14 boulevard EVs & 3 boardwalk guests', () => {
    let st = createInitialHelipadDirectorState();
    expect(getNextHelipadPhase('departure')).toBe('approach');

    // Large dt spike is strictly clamped so a tab switch never teleports across multiple phases
    const afterSpike = advanceHelipadDirector(st, 45.0, 0.05);
    expect(afterSpike.phaseElapsedSec - st.phaseElapsedSec).toBeCloseTo(0.05, 5);

    // Step smoothly through full cycle
    const visited = new Set<string>([st.activePhase]);
    for (let step = 0; step < 900; step += 1) {
      st = advanceHelipadDirector(st, 0.05, 0.05);
      visited.add(st.activePhase);
    }
    expect(visited.size).toBe(4);

    // Auto-cycle toggle flips cleanly
    const toggled = toggleHelipadAutoCycle(st);
    expect(toggled.autoCycle).toBe(false);

    // Verify all secondary living world actors (elevators, 14 boulevard EVs, 3 promenade guests)
    const frame = evaluateHelipadChoreography(st);
    expect(frame.elevators).toHaveLength(2);
    for (const el of frame.elevators) {
      expect(el.y).toBeGreaterThanOrEqual(ELEVATOR_MIN_Y - 0.01);
      expect(el.y).toBeLessThanOrEqual(ELEVATOR_MAX_Y + 0.01);
    }
    expect(frame.boulevardCars).toHaveLength(14);
    expect(frame.promenadeGuests).toHaveLength(3);
    expect(getHelipadPhaseSpec(frame.phase).id).toBe(frame.phase);
  });

  it('builds the Three.js Living Sky Tower scene with ZERO PointLights and disposes 100% cleanly', () => {
    const registry = new DisposableRegistry();
    const travertine = createItalianTravertinePbr({ size: 128, registry });
    const bronze = createBrushedMetalPbr({ size: 128, preset: 'champagne-gold', registry });
    const concrete = createArchitecturalConcretePbr({ size: 128, registry });

    const living = buildLivingSkyTowerActors({ travertine, bronze, concrete }, registry);

    let pointLightCount = 0;
    let meshCount = 0;
    living.group.traverse((obj) => {
      if (obj instanceof THREE.PointLight) pointLightCount += 1;
      if (obj instanceof THREE.Mesh) meshCount += 1;
    });
    expect(pointLightCount).toBe(0);
    expect(meshCount).toBeGreaterThan(40);

    // Run updateFrame across normal & cutaway modes with pre-allocated scratch buffers
    const choreography = evaluateHelipadChoreography(
      selectHelipadPhase(createInitialHelipadDirectorState(), 'touchdown', true)
    );
    living.updateFrame({
      choreography,
      dt: 0.016,
      elapsedSec: 2.0,
      isCutawayActive: false,
      nightFactor: 0.1,
      scratchMatrix: new THREE.Matrix4(),
      scratchQuat: new THREE.Quaternion(),
      scratchEuler: new THREE.Euler(),
      scratchVecA: new THREE.Vector3(),
      scratchVecB: new THREE.Vector3(),
      scratchColor: new THREE.Color(),
    });
    living.updateFrame({
      choreography,
      dt: 0.016,
      elapsedSec: 2.05,
      isCutawayActive: true,
      nightFactor: 0.9,
      scratchMatrix: new THREE.Matrix4(),
      scratchQuat: new THREE.Quaternion(),
      scratchEuler: new THREE.Euler(),
      scratchVecA: new THREE.Vector3(),
      scratchVecB: new THREE.Vector3(),
      scratchColor: new THREE.Color(),
    });

    expect(registry.count).toBeGreaterThan(50);
    registry.disposeAll();
    expect(registry.count).toBe(0);
    expect(registry.textureCount).toBe(0);
  });
});
