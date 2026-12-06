import { describe, expect, it, vi } from 'vitest';
import {
  LAZY_PRELOAD_EXCLUDE_RE,
  resolveLeanModulePreloadDeps,
} from '../../../vite.config';
import appSourceRaw from '../../App.tsx?raw';
import runtimeSourceRaw from '../../graphics/studioStageRuntime.ts?raw';
import stageSourceRaw from '../../components/SaigonSkyTower3DStage.tsx?raw';
import {
  GUIDED_TOUR_STOPS,
  GUIDED_TOUR_TOTAL_DURATION_SEC,
  advanceGuidedTour,
  createInitialGuidedTourState,
  evaluateGuidedTourCamera,
  getGuidedTourStopStartSec,
  jumpToGuidedTourStop,
  stopGuidedTour,
  toggleGuidedTour,
} from '../guidedTourDirector';
import {
  SkyTowerAudioFoley,
  computeEvtolAudioParameters,
  type MinimalAudioBuffer,
  type MinimalAudioContext,
  type MinimalAudioParam,
  type MinimalBiquadFilterNode,
  type MinimalBufferSourceNode,
  type MinimalGainNode,
  type MinimalOscillatorNode,
} from '../skyTowerAudioFoley';

const FORBIDDEN_EMOJI_AND_DINGBAT_RE = /[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u;

function createMockAudioContext() {
  let state: AudioContextState = 'running';
  let oscCount = 0;
  let gainCount = 0;
  let stoppedNodes = 0;
  let disconnectedNodes = 0;
  let suspendCalls = 0;
  let resumeCalls = 0;
  let closeCalls = 0;
  const masterTargetValues: number[] = [];

  const makeParam = (trackMaster = false): MinimalAudioParam => ({
    value: 0,
    setValueAtTime: vi.fn((v: number) => {
      if (trackMaster) masterTargetValues.push(v);
    }),
    linearRampToValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
    setTargetAtTime: vi.fn((target: number) => {
      if (trackMaster) masterTargetValues.push(target);
    }),
  });

  const ctx: MinimalAudioContext = {
    currentTime: 1.0,
    sampleRate: 44100,
    get state() {
      return state;
    },
    destination: {
      connect: vi.fn(),
      disconnect: vi.fn(),
    },
    createGain(): MinimalGainNode {
      gainCount += 1;
      const isMaster = gainCount === 1;
      return {
        gain: makeParam(isMaster),
        connect: vi.fn(),
        disconnect: vi.fn(() => {
          disconnectedNodes += 1;
        }),
      };
    },
    createOscillator(): MinimalOscillatorNode {
      oscCount += 1;
      const osc: MinimalOscillatorNode = {
        type: 'sine',
        frequency: makeParam(false),
        connect: vi.fn(),
        disconnect: vi.fn(() => {
          disconnectedNodes += 1;
        }),
        start: vi.fn(),
        stop: vi.fn(() => {
          stoppedNodes += 1;
          osc.onended?.();
        }),
        onended: null,
      };
      return osc;
    },
    createBiquadFilter(): MinimalBiquadFilterNode {
      return {
        type: 'lowpass',
        frequency: makeParam(false),
        Q: makeParam(false),
        connect: vi.fn(),
        disconnect: vi.fn(() => {
          disconnectedNodes += 1;
        }),
      };
    },
    createBuffer(_channels: number, length: number): MinimalAudioBuffer {
      const data = new Float32Array(length);
      return {
        getChannelData: () => data,
      };
    },
    createBufferSource(): MinimalBufferSourceNode {
      return {
        buffer: null,
        loop: false,
        connect: vi.fn(),
        disconnect: vi.fn(() => {
          disconnectedNodes += 1;
        }),
        start: vi.fn(),
        stop: vi.fn(() => {
          stoppedNodes += 1;
        }),
      };
    },
    async resume() {
      resumeCalls += 1;
      state = 'running';
    },
    async suspend() {
      suspendCalls += 1;
      state = 'suspended';
    },
    async close() {
      closeCalls += 1;
      state = 'closed';
    },
  };

  return {
    ctx,
    getStats: () => ({
      state,
      oscCount,
      gainCount,
      stoppedNodes,
      disconnectedNodes,
      suspendCalls,
      resumeCalls,
      closeCalls,
      masterTargetValues,
    }),
  };
}

describe('Wave 19A — T=0 Lean Bundle & ModulePreload Hygiene', () => {
  it('excludes lazy docs, finance, PDF, Three.js, and postprocessing chunks from modulePreload', () => {
    const sampleDeps = [
      'assets/react-abc123.js',
      'assets/catalog-def456.js',
      'assets/index-111222.css',
      'assets/three-999888.js',
      'assets/three-postprocessing-777666.js',
      'assets/graphics-aaa-555444.js',
      'assets/project-docs-333222.js',
      'assets/ProjectDocsDrawer-123456.js',
      'assets/finance-workbench-abcdef.js',
      'assets/pdf-dossier-fedcba.js',
      'assets/workbench-deep-010203.js',
    ];

    const kept = resolveLeanModulePreloadDeps('index.html', sampleDeps);
    expect(kept).toEqual([
      'assets/react-abc123.js',
      'assets/catalog-def456.js',
      'assets/index-111222.css',
    ]);
    expect(LAZY_PRELOAD_EXCLUDE_RE.test('assets/three-postprocessing-aaa.js')).toBe(true);
    expect(LAZY_PRELOAD_EXCLUDE_RE.test('assets/PrintableDossier-bbb.js')).toBe(true);
  });

  it('keeps App.tsx free of eager finance/CAD engine imports, gates PrintableDossier, and uses startTransition', () => {
    expect(appSourceRaw).not.toMatch(/from ['"]\.\/engines\/mortgageEngine['"]/);
    expect(appSourceRaw).not.toMatch(/from ['"]\.\/engines\/floorplanCadEngine['"]/);
    expect(appSourceRaw).toContain('isPrintMounted');
    expect(appSourceRaw).toContain('startTransition');
    expect(appSourceRaw).toContain('useDeferredValue');
    expect(appSourceRaw).toContain("import('./components/ProjectDocsDrawer')");
    expect(appSourceRaw).toContain("import('./components/PrintableDossier')");
    expect(appSourceRaw).toContain("import('./components/MortgageSimulator')");
  });

  it('removes static EffectComposer/UnrealBloomPass imports from studioStageRuntime and bypasses bloom in 3D stage', () => {
    expect(runtimeSourceRaw).not.toMatch(/import\s*\{[^}]*EffectComposer/);
    expect(runtimeSourceRaw).not.toMatch(/import\s*\{[^}]*UnrealBloomPass/);
    expect(runtimeSourceRaw).toContain("import('./postBloomPipeline')");
    expect(runtimeSourceRaw).toContain('THREE.BasicShadowMap');

    expect(stageSourceRaw).toContain('enablePostBloomOnHighGpu: false');
    expect(stageSourceRaw).toContain('stage-audio-toggle');
    expect(stageSourceRaw).toContain('stage-tour-toggle');
    expect(stageSourceRaw).not.toMatch(/backdrop-filter|backdrop-blur/i);
    expect(FORBIDDEN_EMOJI_AND_DINGBAT_RE.test(stageSourceRaw)).toBe(false);
  });
});

describe('Wave 19C — Guided Cinematic Camera Tour Kinematics', () => {
  it('defines all 4 required bilingual architectural viewpoints in exact sequence', () => {
    expect(GUIDED_TOUR_STOPS).toHaveLength(4);
    expect(GUIDED_TOUR_STOPS.map((s) => s.id)).toEqual([
      'rooftop-helipad',
      'sky-lobby',
      'penthouse-suite',
      'saigon-panorama',
    ]);
    expect(GUIDED_TOUR_TOTAL_DURATION_SEC).toBeGreaterThan(20);

    for (const stop of GUIDED_TOUR_STOPS) {
      expect(stop.labelEn.length).toBeGreaterThan(5);
      expect(stop.labelVi.length).toBeGreaterThan(5);
      expect(stop.durationSec).toBeGreaterThan(4);
      expect(FORBIDDEN_EMOJI_AND_DINGBAT_RE.test(stop.labelEn)).toBe(false);
      expect(FORBIDDEN_EMOJI_AND_DINGBAT_RE.test(stop.labelVi)).toBe(false);
    }
  });

  it('glides smoothly across all 4 stops with zero discontinuities, clamps dt spikes, and wraps cleanly', () => {
    let state = createInitialGuidedTourState();
    expect(state.active).toBe(false);

    // Inactive tour does not advance
    const idleRes = advanceGuidedTour(state, 1.0);
    expect(idleRes.nextState.elapsedSec).toBe(0);
    expect(idleRes.stopChanged).toBe(false);

    // Toggle ON starts cleanly at stop 0
    state = toggleGuidedTour(state);
    expect(state.active).toBe(true);
    expect(state.activeStopIndex).toBe(0);

    // Large dt spike is strictly clamped
    const spikeRes = advanceGuidedTour(state, 20.0, 0.05);
    expect(spikeRes.nextState.elapsedSec).toBeCloseTo(0.05, 5);

    // Walk full tour cycle in 0.05s increments and verify smooth C1 continuity & zero clipping inside tower
    let prevCam = evaluateGuidedTourCamera(state);
    const visitedStops = new Set<string>([prevCam.activeStop.id]);
    let stopChangeCount = 0;

    const totalSteps = Math.ceil((GUIDED_TOUR_TOTAL_DURATION_SEC + 0.5) / 0.05);
    for (let i = 0; i < totalSteps; i += 1) {
      const step = advanceGuidedTour(state, 0.05, 0.05);
      state = step.nextState;
      if (step.stopChanged) stopChangeCount += 1;
      const cam = evaluateGuidedTourCamera(state);
      visitedStops.add(cam.activeStop.id);

      // Smooth bounded step distance (zero camera teleport jumps, including across stop transitions & wrap!)
      const stepDist = Math.hypot(
        cam.position.x - prevCam.position.x,
        cam.position.y - prevCam.position.y,
        cam.position.z - prevCam.position.z
      );
      expect(stepDist).toBeLessThan(1.35);

      // Never clips inside the 5.6 x 4.4 tower envelope
      expect(cam.position.z).toBeGreaterThan(10.0);
      expect(Number.isFinite(cam.fov)).toBe(true);
      prevCam = cam;
    }

    expect(visitedStops.size).toBe(4);
    expect(stopChangeCount).toBeGreaterThanOrEqual(4);

    // Direct jump & stop work cleanly
    const jumped = jumpToGuidedTourStop(state, 'penthouse-suite');
    expect(jumped.active).toBe(true);
    expect(jumped.activeStopIndex).toBe(2);
    expect(jumped.elapsedSec).toBe(getGuidedTourStopStartSec('penthouse-suite'));

    const stopped = stopGuidedTour(jumped);
    expect(stopped.active).toBe(false);
  });
});

describe('Wave 19C — Procedural Web Audio Foley & Graceful Fallback', () => {
  it('starts strictly muted by default and never instantiates AudioContext until user opt-in', () => {
    const factory = vi.fn(() => createMockAudioContext().ctx);
    const foley = new SkyTowerAudioFoley({ createAudioContext: factory });

    expect(foley.enabled).toBe(false);
    expect(foley.isActivelyAudible).toBe(false);
    expect(factory).not.toHaveBeenCalled();

    // Telemetry updates and chimes are pure no-ops while muted
    foley.updateEvtolTelemetry({
      mainRotorRpm: 1.0,
      altitudeAbovePadM: 12,
      isLanded: false,
      phase: 'approach',
    });
    foley.playArchitecturalChime('floor', 24);
    expect(factory).not.toHaveBeenCalled();

    foley.dispose();
  });

  it('falls back gracefully without throwing when Web Audio API is absent or throws', () => {
    const foleyNull = new SkyTowerAudioFoley({ createAudioContext: () => null });
    expect(foleyNull.toggle()).toBe(false);
    expect(foleyNull.enabled).toBe(false);
    expect(foleyNull.isSupported).toBe(false);
    expect(() => foleyNull.playArchitecturalChime('phase', 1)).not.toThrow();
    expect(() => foleyNull.dispose()).not.toThrow();

    const foleyThrow = new SkyTowerAudioFoley({
      createAudioContext: () => {
        throw new Error('AudioContext blocked by sandbox');
      },
    });
    expect(foleyThrow.setEnabled(true)).toBe(false);
    expect(foleyThrow.isSupported).toBe(false);
    expect(() => foleyThrow.dispose()).not.toThrow();
  });

  it('synthesizes descending eVTOL rotor hum, glass chimes, and auto-silences on pause / bg-webgl / dispose', () => {
    const approachParams = computeEvtolAudioParameters({
      mainRotorRpm: 1.0,
      altitudeAbovePadM: 10,
      isLanded: false,
      phase: 'approach',
    });
    const touchdownParams = computeEvtolAudioParameters({
      mainRotorRpm: 0.25,
      altitudeAbovePadM: 0,
      isLanded: true,
      phase: 'touchdown',
    });
    const boardingParams = computeEvtolAudioParameters({
      mainRotorRpm: 0.14,
      altitudeAbovePadM: 0,
      isLanded: true,
      phase: 'boarding',
    });

    expect(approachParams.fundamentalHz).toBeGreaterThan(touchdownParams.fundamentalHz);
    expect(touchdownParams.fundamentalHz).toBeGreaterThan(boardingParams.fundamentalHz);
    expect(approachParams.rotorLevel).toBeGreaterThan(boardingParams.rotorLevel);

    const mock = createMockAudioContext();
    const foley = new SkyTowerAudioFoley({ createAudioContext: () => mock.ctx });

    // User opts in -> builds coaxial rotor graph + plays confirmation chime
    expect(foley.toggle()).toBe(true);
    expect(foley.isActivelyAudible).toBe(true);
    const afterEnable = mock.getStats();
    expect(afterEnable.oscCount).toBeGreaterThanOrEqual(5); // 3 continuous rotor/LFO + 2 chime partials

    // Floor selection glass chime allocates 2 clean transient partials
    foley.playArchitecturalChime('floor', 28);
    expect(mock.getStats().oscCount).toBe(afterEnable.oscCount + 2);

    // Touchdown transition triggers touchdown harmonic lock chime
    foley.updateEvtolTelemetry({
      mainRotorRpm: 0.9,
      altitudeAbovePadM: 5,
      isLanded: false,
      phase: 'touchdown',
    });
    const preTouchdownOsc = mock.getStats().oscCount;
    foley.updateEvtolTelemetry({
      mainRotorRpm: 0.22,
      altitudeAbovePadM: 0,
      isLanded: true,
      phase: 'touchdown',
    });
    expect(mock.getStats().oscCount).toBe(preTouchdownOsc + 2);

    // Stage pause auto-silences and suspends AudioContext
    foley.setStagePaused(true);
    expect(foley.isActivelyAudible).toBe(false);
    expect(mock.getStats().suspendCalls).toBe(1);
    expect(foley.getSnapshot().silencedByStagePause).toBe(true);

    // Chimes while paused are silent no-ops
    const oscWhilePaused = mock.getStats().oscCount;
    foley.playArchitecturalChime('tour', 1);
    expect(mock.getStats().oscCount).toBe(oscWhilePaused);

    // Unpause cleanly resumes AudioContext
    foley.setStagePaused(false);
    expect(foley.isActivelyAudible).toBe(true);
    expect(mock.getStats().resumeCalls).toBe(1);

    // Dispose cleans up every oscillator/source and closes AudioContext
    foley.dispose();
    const finalStats = mock.getStats();
    expect(finalStats.closeCalls).toBe(1);
    expect(finalStats.stoppedNodes).toBeGreaterThanOrEqual(4);
    expect(finalStats.disconnectedNodes).toBeGreaterThanOrEqual(8);
    expect(foley.isActivelyAudible).toBe(false);
  });
});
