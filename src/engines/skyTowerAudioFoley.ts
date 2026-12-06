/**
 * Kinetix PropTech Wave 19C — Opt-In Procedural Web Audio Saigon SkyTower & eVTOL Foley Engine
 *
 * Design invariants:
 *  - MUTED BY DEFAULT (`enabled = false`): zero AudioContext allocation until explicit user gesture.
 *  - Zero external audio assets: 100% procedural Web Audio API synthesis.
 *  - Synthesizes:
 *      1. Smooth electric coaxial eVTOL rotor hum descending on rooftop touchdown
 *         (triangle coaxial fundamental + sine 5th harmonic + bandpass aerodynamic rotor wash + blade LFO).
 *      2. Refined architectural glass chime on floor/unit selection, flight phase transitions, and tour stops.
 *  - Auto-silences smoothly on `tvt:pause-bg-webgl`, `document.hidden`, Docs/modal overlays, or stage pause.
 *  - Graceful fallback when Web Audio API is unavailable (SSR, Vitest, restricted browsers).
 */

import type { HelipadFlightPhase } from './helipadFlightDirector';

export type ArchitecturalChimeKind = 'floor' | 'phase' | 'tour' | 'touchdown';

export interface EvtolAudioTelemetry {
  readonly mainRotorRpm: number; // 0..1
  readonly altitudeAbovePadM: number; // >= 0
  readonly isLanded: boolean;
  readonly phase: HelipadFlightPhase;
}

export interface SkyTowerAudioFoleySnapshot {
  readonly enabled: boolean;
  readonly supported: boolean;
  readonly activelyAudible: boolean;
  readonly silencedByVisibility: boolean;
  readonly silencedByBgPause: boolean;
  readonly silencedByStagePause: boolean;
}

/** Minimal Web Audio structural surface so real AudioContext & deterministic test doubles both type-check cleanly. */
export interface MinimalAudioParam {
  value: number;
  setValueAtTime(value: number, startTime: number): unknown;
  linearRampToValueAtTime(value: number, endTime: number): unknown;
  exponentialRampToValueAtTime(value: number, endTime: number): unknown;
  setTargetAtTime(target: number, startTime: number, timeConstant: number): unknown;
}

export interface MinimalAudioNode {
  connect(destination: MinimalAudioNode | MinimalAudioParam): unknown;
  disconnect(): void;
}

export interface MinimalGainNode extends MinimalAudioNode {
  readonly gain: MinimalAudioParam;
}

export interface MinimalOscillatorNode extends MinimalAudioNode {
  type: OscillatorType;
  readonly frequency: MinimalAudioParam;
  start(when?: number): void;
  stop(when?: number): void;
  onended: (() => void) | null;
}

export interface MinimalBiquadFilterNode extends MinimalAudioNode {
  type: BiquadFilterType;
  readonly frequency: MinimalAudioParam;
  readonly Q: MinimalAudioParam;
}

export interface MinimalAudioBuffer {
  getChannelData(channel: number): Float32Array;
}

export interface MinimalBufferSourceNode extends MinimalAudioNode {
  buffer: MinimalAudioBuffer | null;
  loop: boolean;
  start(when?: number): void;
  stop(when?: number): void;
}

export interface MinimalAudioContext {
  readonly currentTime: number;
  readonly sampleRate: number;
  readonly state: AudioContextState;
  readonly destination: MinimalAudioNode;
  createGain(): MinimalGainNode;
  createOscillator(): MinimalOscillatorNode;
  createBiquadFilter(): MinimalBiquadFilterNode;
  createBuffer(channels: number, length: number, sampleRate: number): MinimalAudioBuffer;
  createBufferSource(): MinimalBufferSourceNode;
  resume(): Promise<void>;
  suspend(): Promise<void>;
  close(): Promise<void>;
}

export interface SkyTowerAudioFoleyOptions {
  /** Optional custom factory for deterministic unit tests. */
  readonly createAudioContext?: () => MinimalAudioContext | null;
  /** Optional master gain ceiling (default 0.18 for refined architectural ambience). */
  readonly masterVolume?: number;
}

const PENTATONIC_GLASS_HZ = [587.33, 659.25, 739.99, 880.0, 987.77, 1174.66, 1318.51] as const;

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function defaultCreateAudioContext(): MinimalAudioContext | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    AudioContext?: new () => MinimalAudioContext;
    webkitAudioContext?: new () => MinimalAudioContext;
  };
  const Ctor = win.AudioContext ?? win.webkitAudioContext;
  if (typeof Ctor !== 'function') return null;
  try {
    return new Ctor();
  } catch {
    return null;
  }
}

/**
 * Computes deterministic coaxial eVTOL synthesis parameters from live choreography telemetry.
 * Exported purely so unit tests can assert pitch descent during touchdown & idle hush on pad.
 */
export function computeEvtolAudioParameters(telemetry: EvtolAudioTelemetry): {
  fundamentalHz: number;
  coaxialHarmonicHz: number;
  bladeLfoHz: number;
  washFilterHz: number;
  masterLowpassHz: number;
  rotorLevel: number;
} {
  const rpm = clamp(Number.isFinite(telemetry.mainRotorRpm) ? telemetry.mainRotorRpm : 0.2, 0, 1);
  const altM = Math.max(0, Number.isFinite(telemetry.altitudeAbovePadM) ? telemetry.altitudeAbovePadM : 0);

  // Subtle proximity attenuation so distant approach swells softly as aircraft nears the helipad
  const proximityGain = clamp(1.0 - Math.max(0, altM - 16) * 0.015, 0.45, 1.0);
  // Subtle descent pitch relief when flaring onto the rooftop helipad
  const phaseScale =
    telemetry.phase === 'touchdown'
      ? 0.92
      : telemetry.phase === 'boarding'
        ? 0.78
        : telemetry.phase === 'departure'
          ? 1.04
          : 1.0;

  const fundamentalHz = Number(((56 + rpm * 66) * phaseScale).toFixed(2));
  const coaxialHarmonicHz = Number((fundamentalHz * 1.5 + 1.4).toFixed(2));
  const bladeLfoHz = Number((4.8 + rpm * 8.4).toFixed(2));
  const washFilterHz = Number((180 + rpm * 360).toFixed(2));
  const masterLowpassHz = Number((320 + rpm * 640).toFixed(2));

  const baseLevel = telemetry.isLanded ? 0.045 + rpm * 0.11 : 0.08 + rpm * 0.24;
  const rotorLevel = Number(clamp(baseLevel * proximityGain, 0.02, 0.34).toFixed(4));

  return {
    fundamentalHz,
    coaxialHarmonicHz,
    bladeLfoHz,
    washFilterHz,
    masterLowpassHz,
    rotorLevel,
  };
}

export class SkyTowerAudioFoley {
  private readonly contextFactory: () => MinimalAudioContext | null;
  private readonly masterVolume: number;

  private ctx: MinimalAudioContext | null = null;
  private masterGain: MinimalGainNode | null = null;
  private rotorGain: MinimalGainNode | null = null;
  private rotorLowpass: MinimalBiquadFilterNode | null = null;
  private rotorFundamentalOsc: MinimalOscillatorNode | null = null;
  private rotorCoaxialOsc: MinimalOscillatorNode | null = null;
  private rotorWashFilter: MinimalBiquadFilterNode | null = null;
  private rotorWashGain: MinimalGainNode | null = null;
  private rotorNoiseSource: MinimalBufferSourceNode | null = null;
  private rotorBladeLfo: MinimalOscillatorNode | null = null;
  private rotorBladeLfoGain: MinimalGainNode | null = null;

  private userEnabled = false; // Strictly muted by default!
  private supported = true;
  private documentHidden = false;
  private bgWebglPaused = false;
  private stagePaused = false;
  private disposed = false;
  private lastLandedState = false;
  private lastTelemetry: EvtolAudioTelemetry = {
    mainRotorRpm: 0.4,
    altitudeAbovePadM: 12,
    isLanded: false,
    phase: 'approach',
  };

  public constructor(options: SkyTowerAudioFoleyOptions = {}) {
    this.contextFactory = options.createAudioContext ?? defaultCreateAudioContext;
    this.masterVolume = clamp(options.masterVolume ?? 0.18, 0.02, 0.5);

    if (typeof document !== 'undefined') {
      this.documentHidden = Boolean(document.hidden);
      document.addEventListener('visibilitychange', this.handleVisibilityChange);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('tvt:pause-bg-webgl', this.handleBgWebglPause as EventListener);
    }
  }

  public get enabled(): boolean {
    return this.userEnabled;
  }

  public get isSupported(): boolean {
    return this.supported;
  }

  public get isActivelyAudible(): boolean {
    return (
      !this.disposed &&
      this.supported &&
      this.userEnabled &&
      !this.documentHidden &&
      !this.bgWebglPaused &&
      !this.stagePaused &&
      this.ctx !== null
    );
  }

  public getSnapshot(): SkyTowerAudioFoleySnapshot {
    return {
      enabled: this.userEnabled,
      supported: this.supported,
      activelyAudible: this.isActivelyAudible,
      silencedByVisibility: this.documentHidden,
      silencedByBgPause: this.bgWebglPaused,
      silencedByStagePause: this.stagePaused,
    };
  }

  /**
   * Explicitly enables or disables audio from a user gesture.
   * Returns `true` if audio is now enabled and initialized, `false` otherwise.
   */
  public setEnabled(nextEnabled: boolean): boolean {
    if (this.disposed) return false;
    this.userEnabled = Boolean(nextEnabled);

    if (this.userEnabled) {
      if (!this.ensureAudioGraph()) {
        this.userEnabled = false;
        this.supported = false;
        return false;
      }
      this.syncAudioPowerState();
      if (this.isActivelyAudible) {
        this.applyRotorTelemetry(this.lastTelemetry);
        this.playArchitecturalChime('phase', 2);
      }
      return true;
    }

    this.syncAudioPowerState();
    return false;
  }

  public toggle(): boolean {
    return this.setEnabled(!this.userEnabled);
  }

  public setStagePaused(paused: boolean): void {
    if (this.disposed || this.stagePaused === paused) return;
    this.stagePaused = paused;
    this.syncAudioPowerState();
  }

  /**
   * Modulates the continuous electric coaxial eVTOL hum in real time (zero allocations).
   */
  public updateEvtolTelemetry(telemetry: EvtolAudioTelemetry): void {
    const justLanded = !this.lastLandedState && telemetry.isLanded;
    this.lastLandedState = telemetry.isLanded;
    this.lastTelemetry = telemetry;

    if (!this.isActivelyAudible) return;
    this.applyRotorTelemetry(telemetry);
    if (justLanded) {
      this.playArchitecturalChime('touchdown', 4);
    }
  }

  /**
   * Plays a refined crystalline architectural glass chime on floor, phase, or tour selection.
   * Strictly no-op when muted, hidden, paused, or Docs/modals are open.
   */
  public playArchitecturalChime(kind: ArchitecturalChimeKind, accentIndex = 0): void {
    if (!this.isActivelyAudible || !this.ctx || !this.masterGain) return;

    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const idx = Math.abs(Math.round(accentIndex)) % PENTATONIC_GLASS_HZ.length;

      let baseHz: number = PENTATONIC_GLASS_HZ[idx];
      let harmonicRatio = 2.002;
      let peakGain = 0.22;
      let decaySec = 0.46;

      if (kind === 'floor') {
        baseHz = PENTATONIC_GLASS_HZ[(idx + 1) % PENTATONIC_GLASS_HZ.length];
        peakGain = 0.2;
        decaySec = 0.42;
      } else if (kind === 'tour') {
        baseHz = PENTATONIC_GLASS_HZ[(idx + 2) % PENTATONIC_GLASS_HZ.length];
        harmonicRatio = 1.5;
        peakGain = 0.24;
        decaySec = 0.56;
      } else if (kind === 'touchdown') {
        baseHz = 587.33; // Warm D5 lock-in confirmation
        harmonicRatio = 1.498;
        peakGain = 0.25;
        decaySec = 0.62;
      }

      const envGain = ctx.createGain();
      envGain.gain.setValueAtTime(0.0001, now);
      envGain.gain.linearRampToValueAtTime(peakGain, now + 0.014);
      envGain.gain.exponentialRampToValueAtTime(0.0001, now + decaySec);
      envGain.connect(this.masterGain);

      const primaryOsc = ctx.createOscillator();
      primaryOsc.type = 'sine';
      primaryOsc.frequency.setValueAtTime(baseHz, now);
      primaryOsc.connect(envGain);

      const shimmerGain = ctx.createGain();
      shimmerGain.gain.setValueAtTime(0.32, now);
      shimmerGain.connect(envGain);

      const shimmerOsc = ctx.createOscillator();
      shimmerOsc.type = 'sine';
      shimmerOsc.frequency.setValueAtTime(baseHz * harmonicRatio, now);
      shimmerOsc.connect(shimmerGain);

      const stopAt = now + decaySec + 0.04;
      primaryOsc.onended = () => {
        try {
          primaryOsc.disconnect();
          shimmerOsc.disconnect();
          shimmerGain.disconnect();
          envGain.disconnect();
        } catch {
          // ignore disconnect cleanup errors
        }
      };

      primaryOsc.start(now);
      shimmerOsc.start(now);
      primaryOsc.stop(stopAt);
      shimmerOsc.stop(stopAt);
    } catch {
      // Defensive: never throw from audio foley
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.userEnabled = false;

    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('tvt:pause-bg-webgl', this.handleBgWebglPause as EventListener);
    }

    const safeStop = (node: { stop: (when?: number) => void } | null) => {
      if (!node) return;
      try {
        node.stop();
      } catch {
        // already stopped
      }
    };
    const safeDisconnect = (node: MinimalAudioNode | null) => {
      if (!node) return;
      try {
        node.disconnect();
      } catch {
        // ignore
      }
    };

    safeStop(this.rotorFundamentalOsc);
    safeStop(this.rotorCoaxialOsc);
    safeStop(this.rotorNoiseSource);
    safeStop(this.rotorBladeLfo);

    safeDisconnect(this.rotorFundamentalOsc);
    safeDisconnect(this.rotorCoaxialOsc);
    safeDisconnect(this.rotorNoiseSource);
    safeDisconnect(this.rotorBladeLfo);
    safeDisconnect(this.rotorBladeLfoGain);
    safeDisconnect(this.rotorWashFilter);
    safeDisconnect(this.rotorWashGain);
    safeDisconnect(this.rotorLowpass);
    safeDisconnect(this.rotorGain);
    safeDisconnect(this.masterGain);

    this.rotorFundamentalOsc = null;
    this.rotorCoaxialOsc = null;
    this.rotorNoiseSource = null;
    this.rotorBladeLfo = null;
    this.rotorBladeLfoGain = null;
    this.rotorWashFilter = null;
    this.rotorWashGain = null;
    this.rotorLowpass = null;
    this.rotorGain = null;
    this.masterGain = null;

    if (this.ctx) {
      const closingCtx = this.ctx;
      this.ctx = null;
      try {
        void closingCtx.close();
      } catch {
        // ignore close failure
      }
    }
  }

  private readonly handleVisibilityChange = (): void => {
    if (typeof document === 'undefined' || this.disposed) return;
    this.documentHidden = Boolean(document.hidden);
    this.syncAudioPowerState();
  };

  private readonly handleBgWebglPause = (ev: Event): void => {
    if (this.disposed) return;
    const detail = (ev as CustomEvent<boolean | { paused?: boolean }>).detail;
    const paused =
      typeof detail === 'boolean'
        ? detail
        : typeof detail === 'object' && detail !== null && typeof detail.paused === 'boolean'
          ? detail.paused
          : Boolean(detail);
    if (this.bgWebglPaused === paused) return;
    this.bgWebglPaused = paused;
    this.syncAudioPowerState();
  };

  private ensureAudioGraph(): boolean {
    if (this.ctx) return true;
    let ctx: MinimalAudioContext | null = null;
    try {
      ctx = this.contextFactory();
    } catch {
      this.supported = false;
      this.ctx = null;
      return false;
    }
    if (!ctx) {
      this.supported = false;
      return false;
    }

    try {
      const now = ctx.currentTime;
      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.0001, now);
      masterGain.connect(ctx.destination);

      const rotorLowpass = ctx.createBiquadFilter();
      rotorLowpass.type = 'lowpass';
      rotorLowpass.frequency.setValueAtTime(520, now);
      rotorLowpass.Q.setValueAtTime(0.85, now);

      const rotorGain = ctx.createGain();
      rotorGain.gain.setValueAtTime(0.08, now);
      rotorLowpass.connect(rotorGain);
      rotorGain.connect(masterGain);

      // Coaxial electric rotor fundamental + harmonic fifth
      const fundamentalOsc = ctx.createOscillator();
      fundamentalOsc.type = 'triangle';
      fundamentalOsc.frequency.setValueAtTime(84, now);
      fundamentalOsc.connect(rotorLowpass);

      const coaxialGain = ctx.createGain();
      coaxialGain.gain.setValueAtTime(0.45, now);
      coaxialGain.connect(rotorLowpass);

      const coaxialOsc = ctx.createOscillator();
      coaxialOsc.type = 'sine';
      coaxialOsc.frequency.setValueAtTime(127.4, now);
      coaxialOsc.connect(coaxialGain);

      // Deterministic filtered rotor air-wash loop (no Math.random jitter!)
      const sampleRate = Math.max(8000, ctx.sampleRate || 44100);
      const noiseLen = Math.floor(sampleRate * 1.5);
      const noiseBuffer = ctx.createBuffer(1, noiseLen, sampleRate);
      const ch = noiseBuffer.getChannelData(0);
      let seed = 0x51a7c3d1;
      for (let i = 0; i < noiseLen; i += 1) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        ch[i] = ((seed / 0xffffffff) * 2 - 1) * 0.28;
      }

      const noiseSource = ctx.createBufferSource();
      noiseSource.buffer = noiseBuffer;
      noiseSource.loop = true;

      const washFilter = ctx.createBiquadFilter();
      washFilter.type = 'bandpass';
      washFilter.frequency.setValueAtTime(320, now);
      washFilter.Q.setValueAtTime(2.2, now);

      const washGain = ctx.createGain();
      washGain.gain.setValueAtTime(0.24, now);

      const bladeLfo = ctx.createOscillator();
      bladeLfo.type = 'sine';
      bladeLfo.frequency.setValueAtTime(8.5, now);

      const bladeLfoGain = ctx.createGain();
      bladeLfoGain.gain.setValueAtTime(0.075, now);
      bladeLfo.connect(bladeLfoGain);
      bladeLfoGain.connect(washGain.gain);

      noiseSource.connect(washFilter);
      washFilter.connect(washGain);
      washGain.connect(rotorLowpass);

      fundamentalOsc.start(now);
      coaxialOsc.start(now);
      noiseSource.start(now);
      bladeLfo.start(now);

      this.ctx = ctx;
      this.masterGain = masterGain;
      this.rotorLowpass = rotorLowpass;
      this.rotorGain = rotorGain;
      this.rotorFundamentalOsc = fundamentalOsc;
      this.rotorCoaxialOsc = coaxialOsc;
      this.rotorWashFilter = washFilter;
      this.rotorWashGain = washGain;
      this.rotorNoiseSource = noiseSource;
      this.rotorBladeLfo = bladeLfo;
      this.rotorBladeLfoGain = bladeLfoGain;
      return true;
    } catch {
      this.supported = false;
      this.ctx = null;
      return false;
    }
  }

  private applyRotorTelemetry(telemetry: EvtolAudioTelemetry): void {
    if (
      !this.ctx ||
      !this.rotorFundamentalOsc ||
      !this.rotorCoaxialOsc ||
      !this.rotorBladeLfo ||
      !this.rotorWashFilter ||
      !this.rotorLowpass ||
      !this.rotorGain
    ) {
      return;
    }
    const params = computeEvtolAudioParameters(telemetry);
    const now = this.ctx.currentTime;
    const tau = 0.085;
    this.rotorFundamentalOsc.frequency.setTargetAtTime(params.fundamentalHz, now, tau);
    this.rotorCoaxialOsc.frequency.setTargetAtTime(params.coaxialHarmonicHz, now, tau);
    this.rotorBladeLfo.frequency.setTargetAtTime(params.bladeLfoHz, now, tau);
    this.rotorWashFilter.frequency.setTargetAtTime(params.washFilterHz, now, tau);
    this.rotorLowpass.frequency.setTargetAtTime(params.masterLowpassHz, now, tau);
    this.rotorGain.gain.setTargetAtTime(params.rotorLevel, now, tau);
  }

  private syncAudioPowerState(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (this.isActivelyAudible) {
      this.masterGain.gain.setTargetAtTime(this.masterVolume, now, 0.06);
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {
          // ignore autoplay resume guard
        });
      }
    } else {
      this.masterGain.gain.setTargetAtTime(0.0001, now, 0.045);
      if (this.ctx.state === 'running') {
        void this.ctx.suspend().catch(() => {
          // ignore suspend guard
        });
      }
    }
  }
}
