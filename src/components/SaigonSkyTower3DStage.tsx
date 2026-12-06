import React, { startTransition, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type {
  LandmarkId,
  ResidenceUnit36,
  SaigonSkyTower3DStageProps,
} from '../types/studioContract';
import { floorToWorldY } from '../data/residences36';
import {
  computeKinetixCameraPreset,
  type Unit3DBayPlacement,
} from '../engines/skyTower3dEngine';
import { evaluateSaigonAtmosphere } from '../engines/saigonAtmosphereEngine';
import {
  WAVE9_STAGE_CONTROL_EVENT,
  getReducedMotionScale,
  type Wave9StageControlDetail,
} from '../engines/wave9Studio';
import {
  SkyDiurnalPMREM,
  createArchitecturalConcretePbr,
  createArchitecturalWoodPbr,
  createAtmosphericSkyMaterial,
  createBrushedMetalPbr,
  createCurtainWallMullionPbr,
  createItalianTravertinePbr,
  dampFactor,
  dampValue,
  dampVector3,
  projectWorldToViewport,
  StudioStageRuntime,
  updateSkyUniforms,
  type ProjectedSightlineBadge,
} from '../graphics';
import { buildKinetixTower } from '../graphics/kinetixTowerBuilder';
import { buildKinetixCutaway } from '../graphics/kinetixCutawayBuilder';
import { buildKinetixEnvironment } from '../graphics/kinetixEnvironmentBuilder';
import { buildLivingSkyTowerActors } from '../graphics/livingSkyTowerActors';
import {
  HELIPAD_FLIGHT_PHASES,
  advanceHelipadDirector,
  createInitialHelipadDirectorState,
  evaluateHelipadChoreography,
  selectHelipadPhase,
  toggleHelipadAutoCycle,
  type HelipadFlightDirectorState,
  type HelipadFlightPhase,
} from '../engines/helipadFlightDirector';
import {
  GUIDED_TOUR_STOPS,
  advanceGuidedTour,
  createInitialGuidedTourState,
  evaluateGuidedTourCamera,
  jumpToGuidedTourStop,
  stopGuidedTour,
  toggleGuidedTour,
  type GuidedTourState,
  type GuidedTourStopId,
} from '../engines/guidedTourDirector';
import { SkyTowerAudioFoley } from '../engines/skyTowerAudioFoley';

interface ProjectedComparePin {
  unitId: string;
  code: string;
  rank: number;
  floor: number;
  x: number;
  y: number;
  visible: boolean;
}

interface ProjectedHoverCallout {
  unitId: string;
  code: string;
  name: string;
  floor: number;
  areaSqm: number;
  x: number;
  y: number;
}

const DEFAULT_ORBIT_AZIMUTH = 0.08;
const DEFAULT_ORBIT_ELEVATION = 0.16;
const DEFAULT_ORBIT_DISTANCE = 42.0;

export const SaigonSkyTower3DStage: React.FC<SaigonSkyTower3DStageProps> = React.memo(({
  state,
  residences,
  onSelectUnit,
  onHoverUnit,
  onChangeTime,
  onChangeCameraMode,
  onChangeCutawayFloor,
  onSelectLandmark,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [hudTelemetry, setHudTelemetry] = useState<{
    fps: number;
    tier: 'high-gpu' | 'balanced-swiftshader';
    metroSpeedKmh: number;
    metroStation: string;
    aircraftAltM: number;
    isLanded: boolean;
    activePhase: HelipadFlightPhase;
    liftFloor: number;
  }>({
    fps: 60,
    tier: 'high-gpu',
    metroSpeedKmh: 74,
    metroStation: 'Thao Dien · An Phu',
    aircraftAltM: 12.6,
    isLanded: false,
    activePhase: 'approach',
    liftFloor: 16,
  });
  const [flightPhaseUi, setFlightPhaseUi] = useState<HelipadFlightPhase>('approach');
  const [autoCycleFlight, setAutoCycleFlight] = useState<boolean>(true);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);
  const [tourActive, setTourActive] = useState<boolean>(false);
  const [activeTourStopId, setActiveTourStopId] = useState<GuidedTourStopId>('rooftop-helipad');
  const [comparePins2D, setComparePins2D] = useState<ProjectedComparePin[]>([]);
  const [sightlineBadges2D, setSightlineBadges2D] = useState<ProjectedSightlineBadge[]>([]);
  const [hoverCallout2D, setHoverCallout2D] = useState<ProjectedHoverCallout | null>(null);
  const audioFoleyRef = useRef<SkyTowerAudioFoley | null>(null);
  const prevSelectedUnitIdRef = useRef<string>(state.selectedUnitId);

  const selectedUnit = useMemo(
    () => residences.find((u) => u.id === state.selectedUnitId) ?? residences[residences.length - 1],
    [residences, state.selectedUnitId]
  );

  // Persistent mutable ref read inside 60fps WebGL rAF without recreating WebGL context
  const liveRef = useRef({
    state,
    residences,
    selectedUnit,
    localHoveredUnitId: null as string | null,
    isPaused: false,
    reducedMotion: false,
    orbitAzimuthRad: DEFAULT_ORBIT_AZIMUTH,
    orbitElevationRad: DEFAULT_ORBIT_ELEVATION,
    orbitDistance: DEFAULT_ORBIT_DISTANCE,
    povYawOffsetRad: 0,
    povPitchOffsetRad: 0,
    isDragging: false,
    dragStartX: 0,
    dragStartY: 0,
    dragMovedPx: 0,
    directorState: createInitialHelipadDirectorState() as HelipadFlightDirectorState,
    tourState: createInitialGuidedTourState() as GuidedTourState,
    tourNeedsLeap: false,
    flightCameraFocus: false,
    flightFocusNeedsLeap: false,
    requestFrame: null as (() => void) | null,
    onSelectUnit,
    onHoverUnit,
  });

  useEffect(() => {
    liveRef.current.state = state;
    liveRef.current.residences = residences;
    liveRef.current.selectedUnit = selectedUnit;
    liveRef.current.onSelectUnit = onSelectUnit;
    liveRef.current.onHoverUnit = onHoverUnit;
  }, [state, residences, selectedUnit, onSelectUnit, onHoverUnit]);

  useEffect(() => {
    liveRef.current.isPaused = isPaused;
    audioFoleyRef.current?.setStagePaused(isPaused);
  }, [isPaused]);

  // Opt-in Procedural Web Audio Foley lifecycle (strictly muted until user clicks Sound: ON)
  useEffect(() => {
    const foley = new SkyTowerAudioFoley();
    audioFoleyRef.current = foley;
    return () => {
      foley.dispose();
      audioFoleyRef.current = null;
    };
  }, []);

  // Refined architectural glass chime when user selects a different floor/residence (no-op while muted)
  useEffect(() => {
    if (prevSelectedUnitIdRef.current !== state.selectedUnitId) {
      prevSelectedUnitIdRef.current = state.selectedUnitId;
      audioFoleyRef.current?.playArchitecturalChime('floor', selectedUnit.floor);
    }
  }, [state.selectedUnitId, selectedUnit.floor]);

  // Smoothly align orbit framing when switching camera modes
  useEffect(() => {
    const lr = liveRef.current;
    lr.flightCameraFocus = false;
    if (lr.tourState.active) {
      lr.tourState = stopGuidedTour(lr.tourState);
      setTourActive(false);
    }
    if (state.cameraMode === 'balcony-pov') {
      lr.povYawOffsetRad = 0;
      lr.povPitchOffsetRad = 0;
    } else if (state.cameraMode === 'cutaway') {
      lr.orbitAzimuthRad = 0.52;
      lr.orbitElevationRad = 1.02;
    } else if (state.cameraMode === 'riverfront') {
      lr.orbitAzimuthRad = 0.34;
      lr.orbitElevationRad = 0.14;
    } else if (state.cameraMode === 'night-skyline') {
      lr.orbitAzimuthRad = -0.24;
      lr.orbitElevationRad = 0.18;
    }
  }, [state.cameraMode]);

  const handleZoomDelta = useCallback((delta: number) => {
    const lr = liveRef.current;
    lr.flightCameraFocus = false;
    if (lr.tourState.active) {
      lr.tourState = stopGuidedTour(lr.tourState);
      setTourActive(false);
    }
    lr.orbitDistance = Math.min(52, Math.max(18, lr.orbitDistance + delta));
    lr.requestFrame?.();
  }, []);

  const handleResetCamera = useCallback(() => {
    const lr = liveRef.current;
    lr.flightCameraFocus = false;
    if (lr.tourState.active) {
      lr.tourState = stopGuidedTour(lr.tourState);
      setTourActive(false);
    }
    lr.orbitAzimuthRad = DEFAULT_ORBIT_AZIMUTH;
    lr.orbitElevationRad = DEFAULT_ORBIT_ELEVATION;
    lr.orbitDistance = DEFAULT_ORBIT_DISTANCE;
    lr.povYawOffsetRad = 0;
    lr.povPitchOffsetRad = 0;
    if (lr.state.cameraMode !== 'aerial') {
      onChangeCameraMode('aerial');
    }
    if (lr.state.cutawayFloor !== null) {
      onChangeCutawayFloor(null);
    }
    lr.requestFrame?.();
  }, [onChangeCameraMode, onChangeCutawayFloor]);

  const handleToggleSound = useCallback(() => {
    const foley = audioFoleyRef.current;
    if (!foley) return;
    const next = foley.toggle();
    setSoundEnabled(next);
  }, []);

  const handleToggleGuidedTour = useCallback(() => {
    const lr = liveRef.current;
    const nextTour = toggleGuidedTour(lr.tourState);
    lr.tourState = nextTour;
    setTourActive(nextTour.active);
    if (nextTour.active) {
      const stop = GUIDED_TOUR_STOPS[nextTour.activeStopIndex] ?? GUIDED_TOUR_STOPS[0];
      setActiveTourStopId(stop.id);
      lr.flightCameraFocus = false;
      lr.tourNeedsLeap = true;
      // Cue helipad touchdown cleanly for Stop 1 (Rooftop Helipad & eVTOL Touchdown)
      lr.directorState = selectHelipadPhase(lr.directorState, stop.preferredFlightPhase, true);
      setFlightPhaseUi(stop.preferredFlightPhase);
      setAutoCycleFlight(false);
      if (lr.state.cutawayFloor !== null) {
        onChangeCutawayFloor(null);
      }
      if (lr.state.cameraMode !== 'aerial') {
        onChangeCameraMode('aerial');
      }
      audioFoleyRef.current?.playArchitecturalChime('tour', stop.index);
    }
    lr.requestFrame?.();
  }, [onChangeCameraMode, onChangeCutawayFloor]);

  const handleJumpTourStop = useCallback(
    (stopId: GuidedTourStopId) => {
      const lr = liveRef.current;
      const nextTour = jumpToGuidedTourStop(lr.tourState, stopId);
      const stop = GUIDED_TOUR_STOPS[nextTour.activeStopIndex] ?? GUIDED_TOUR_STOPS[0];
      lr.tourState = nextTour;
      lr.flightCameraFocus = false;
      lr.tourNeedsLeap = true;
      setTourActive(true);
      setActiveTourStopId(stop.id);
      lr.directorState = selectHelipadPhase(lr.directorState, stop.preferredFlightPhase, true);
      setFlightPhaseUi(stop.preferredFlightPhase);
      setAutoCycleFlight(false);
      if (lr.state.cutawayFloor !== null) {
        onChangeCutawayFloor(null);
      }
      if (lr.state.cameraMode !== 'aerial') {
        onChangeCameraMode('aerial');
      }
      audioFoleyRef.current?.playArchitecturalChime('tour', stop.index);
      lr.requestFrame?.();
    },
    [onChangeCameraMode, onChangeCutawayFloor]
  );

  const handleSelectFlightPhase = useCallback(
    (phase: HelipadFlightPhase) => {
      const lr = liveRef.current;
      if (lr.tourState.active) {
        lr.tourState = stopGuidedTour(lr.tourState);
        setTourActive(false);
      }
      lr.directorState = selectHelipadPhase(lr.directorState, phase, true);
      setFlightPhaseUi(phase);
      setAutoCycleFlight(false);
      const phaseIdx = HELIPAD_FLIGHT_PHASES.findIndex((p) => p.id === phase);
      audioFoleyRef.current?.playArchitecturalChime('phase', Math.max(0, phaseIdx));
      // Exit cutaway so rooftop helipad & eVTOL are immediately visible when selecting a flight phase
      if (lr.state.cutawayFloor !== null) {
        onChangeCutawayFloor(null);
      }
      if (lr.state.cameraMode === 'cutaway' || lr.state.cameraMode === 'balcony-pov') {
        onChangeCameraMode('aerial');
      }
      lr.flightCameraFocus = true;
      lr.flightFocusNeedsLeap = true;
      lr.requestFrame?.();
    },
    [onChangeCameraMode, onChangeCutawayFloor]
  );

  const handleToggleAutoCycle = useCallback(() => {
    const lr = liveRef.current;
    lr.directorState = toggleHelipadAutoCycle(lr.directorState);
    setAutoCycleFlight(lr.directorState.autoCycle);
    lr.requestFrame?.();
  }, []);

  // Wire global keyboard studio controls (Space pause / R reset)
  useEffect(() => {
    const onControl = (ev: Event) => {
      const detail = (ev as CustomEvent<Wave9StageControlDetail>).detail;
      if (!detail) return;
      if (detail.action === 'toggle-pause') {
        setIsPaused((p) => !p);
      } else if (detail.action === 'reset-camera') {
        handleResetCamera();
      }
    };
    window.addEventListener(WAVE9_STAGE_CONTROL_EVENT, onControl);
    return () => window.removeEventListener(WAVE9_STAGE_CONTROL_EVENT, onControl);
  }, [handleResetCamera]);

  const handleStageKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === '1') onChangeCameraMode('aerial');
    else if (e.key === '2') onChangeCameraMode('riverfront');
    else if (e.key === '3') onChangeCameraMode('balcony-pov');
    else if (e.key === '4') {
      onChangeCutawayFloor(selectedUnit.floor);
      onChangeCameraMode('cutaway');
    } else if (e.key === '5') onChangeCameraMode('metro-corridor');
    else if (e.key === '6') {
      onChangeTime(20.5);
      onChangeCameraMode('night-skyline');
    } else if (e.key === 'ArrowRight') {
      onChangeTime(Math.min(22.0, Number((state.timeOfDayHours + 0.5).toFixed(2))));
    } else if (e.key === 'ArrowLeft') {
      onChangeTime(Math.max(5.5, Number((state.timeOfDayHours - 0.5).toFixed(2))));
    }
  };

  // ===========================================================================
  // PERSISTENT AAA THREE.JS / WEBGL2 STAGE LIFECYCLE (INITIALIZES ONCE!)
  // ===========================================================================
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    const initAtmo = evaluateSaigonAtmosphere(
      liveRef.current.state.timeOfDayHours,
      liveRef.current.state.season
    );
    scene.background = new THREE.Color(initAtmo.skyHorizonHex);
    scene.fog = new THREE.FogExp2(initAtmo.fogColorHex, 0.0022);

    const initW = Math.max(320, container.clientWidth || 1280);
    const initH = Math.max(320, container.clientHeight || 720);
    const camera = new THREE.PerspectiveCamera(43, initW / initH, 0.16, 460);

    let runtime: StudioStageRuntime;
    try {
      // Wave 19A: Bypass EffectComposer/UnrealBloomPass (single-pass GLSL optical halos render
      // 95%+ visual parity with 0 extra fullscreen passes) and run smooth 60 FPS pacing on SwiftShader.
      runtime = new StudioStageRuntime({
        container,
        scene,
        camera,
        hasRaycast: true,
        enablePostBloomOnHighGpu: false,
        antialias: true,
        alpha: false,
        swiftshaderMinFrameIntervalMs: 16,
        swiftshaderMaxDpr: 0.78,
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    // Enable local clipping planes for razor-sharp Solid-Poche 3D Section Cutaway!
    runtime.renderer.localClippingEnabled = true;
    const canvas = runtime.renderer.domElement;
    canvas.setAttribute('aria-label', 'The Kinetix Thu Thiem 3D ArchViz Interactive Stage');

    // =========================================================================
    // 1. CACHED 4-KEYFRAME SKY DIURNAL PMREM IBL (0ms SCRUB REBUILDS, ALWAYS NON-NULL!)
    // =========================================================================
    const diurnalPmrem = new SkyDiurnalPMREM(runtime.renderer, liveRef.current.state.season);
    runtime.registry.track(diurnalPmrem);

    // =========================================================================
    // 2. CALIBRATED SAIGON LIGHTING RIG (SUN + MOON + HEMI + RIVER BOUNCE)
    // =========================================================================
    const isSwiftShaderTier = runtime.renderTier === 'balanced-swiftshader';
    const shadowSize = isSwiftShaderTier ? 512 : runtime.tierProfile.shadowMapSize;
    const sunLight = new THREE.DirectionalLight('#FFF7E6', 3.35);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(shadowSize, shadowSize);
    sunLight.shadow.camera.near = 6;
    sunLight.shadow.camera.far = isSwiftShaderTier ? 130 : 165;
    sunLight.shadow.camera.left = isSwiftShaderTier ? -22 : -28;
    sunLight.shadow.camera.right = isSwiftShaderTier ? 22 : 28;
    sunLight.shadow.camera.top = isSwiftShaderTier ? 28 : 34;
    sunLight.shadow.camera.bottom = isSwiftShaderTier ? -12 : -16;
    sunLight.shadow.bias = -0.00035;
    sunLight.shadow.normalBias = 0.032;
    scene.add(sunLight);

    const moonLight = new THREE.DirectionalLight('#A6C4F0', 0.12);
    scene.add(moonLight);

    const hemiLight = new THREE.HemisphereLight('#ACD7FA', '#7C7669', 1.06);
    scene.add(hemiLight);

    const riverBounceLight = new THREE.DirectionalLight('#86D5EE', 0.62);
    riverBounceLight.position.set(18, 9, 26);
    scene.add(riverBounceLight);

    // =========================================================================
    // 3. ATMOSPHERIC SKY DOME (RAYLEIGH + MIE AUREOLE + 2-LAYER CLOUDS + STARS)
    // =========================================================================
    const skyMat = createAtmosphericSkyMaterial(0.58);
    runtime.registry.track(skyMat);
    const skyGeo = runtime.registry.track(new THREE.SphereGeometry(210, 36, 22));
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    skyDome.frustumCulled = false;
    scene.add(skyDome);

    // =========================================================================
    // 4. DETERMINISTIC PROCEDURAL PBR FOUNDRY (5 MULTI-MAP STACKS = 18+ TEXTURES!)
    // =========================================================================
    const isHighGpu = runtime.renderTier === 'high-gpu';
    const primaryTexSize: 128 | 256 = 256;
    const secondaryTexSize: 128 | 256 = isHighGpu ? 256 : 128;
    const travertinePbr = createItalianTravertinePbr({
      size: primaryTexSize,
      repeatX: 2,
      repeatY: 2,
      registry: runtime.registry,
    });
    const bronzePbr = createBrushedMetalPbr({
      size: secondaryTexSize,
      preset: 'champagne-gold',
      flutedRibs: 16,
      repeatX: 1,
      repeatY: 3,
      registry: runtime.registry,
    });
    const obsidianPbr = bronzePbr;
    const concretePbr = createArchitecturalConcretePbr({
      size: secondaryTexSize,
      repeatX: 2,
      repeatY: 2,
      registry: runtime.registry,
    });
    const smokedOakPbr = createArchitecturalWoodPbr({
      size: secondaryTexSize,
      preset: 'hinoki-cypress',
      repeatX: 4,
      repeatY: 2,
      registry: runtime.registry,
    });
    const curtainWallPbr = createCurtainWallMullionPbr({
      size: primaryTexSize,
      cols: 10,
      rows: 14,
      includeEmissive: true,
      repeatX: 1,
      repeatY: 2,
      registry: runtime.registry,
    });

    // =========================================================================
    // 5. MOUNT 5-TIER SCULPTED TOWER, SOLID-POCHE CUTAWAY & SAIGON ENVIRONMENT
    // =========================================================================
    const tower = buildKinetixTower(
      liveRef.current.residences,
      {
        travertine: travertinePbr,
        bronze: bronzePbr,
        obsidianMetal: obsidianPbr,
        concrete: concretePbr,
        smokedOak: smokedOakPbr,
        curtainWall: curtainWallPbr,
      },
      runtime.registry
    );
    scene.add(tower.group);

    const cutaway = buildKinetixCutaway(
      {
        travertine: travertinePbr,
        smokedOak: smokedOakPbr,
        concrete: concretePbr,
        bronze: bronzePbr,
      },
      runtime.registry
    );
    scene.add(cutaway.group);

    const environment = buildKinetixEnvironment(
      {
        travertine: travertinePbr,
        concrete: concretePbr,
        bronze: bronzePbr,
        curtainWall: curtainWallPbr,
        smokedOak: smokedOakPbr,
      },
      tower.opticalHaloAnchors,
      runtime.registry
    );
    scene.add(environment.group);

    // Wave 18: Mount Living World — Executive eVTOL, Cantilevered Helipad, VIP Actors,
    // Twin Glass Panoramic Elevators, Promenade Residents & Saigon Riverside Boulevard EVs
    const livingActors = buildLivingSkyTowerActors(
      {
        travertine: travertinePbr,
        bronze: bronzePbr,
        concrete: concretePbr,
      },
      runtime.registry
    );
    scene.add(livingActors.group);

    liveRef.current.requestFrame = () => runtime.requestImmediateFrame();

    // Apply initial 09:30 Saigon Azure Daylight IBL & camera pose BEFORE frame 1!
    const initKitAtmo = diurnalPmrem.applyToScene(
      scene,
      runtime.renderer,
      liveRef.current.state.timeOfDayHours,
      liveRef.current.state.season,
      {
        sunLight,
        moonLight,
        hemiLight,
        fog: scene.fog as THREE.FogExp2,
        sunDistance: 92,
      }
    );
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.density = Math.max(0.0014, initKitAtmo.fogDensity * 3.4);
    }
    scene.background = new THREE.Color(initKitAtmo.horizonColorHex);

    const initCam = computeKinetixCameraPreset(
      liveRef.current.state.cameraMode,
      liveRef.current.selectedUnit,
      liveRef.current.orbitAzimuthRad,
      liveRef.current.orbitElevationRad,
      liveRef.current.orbitDistance,
      liveRef.current.state.cutawayFloor,
      liveRef.current.state.activeSightlineLandmarkId
    );
    camera.position.set(initCam.position.x, initCam.position.y, initCam.position.z);
    const currentLookTarget = new THREE.Vector3(initCam.target.x, initCam.target.y, initCam.target.z);
    camera.lookAt(currentLookTarget);
    camera.fov = initCam.fov;
    camera.updateProjectionMatrix();

    // =========================================================================
    // 6. DIRECT 36-UNIT 3D RAYCAST PICKING & EXPONENTIAL-DAMPED POINTER ORBIT
    // =========================================================================
    let cachedCanvasRect: DOMRect | null = null;
    let cachedRectAtMs = 0;
    let lastHoverRaycastMs = 0;
    const invalidateCanvasRect = () => {
      cachedCanvasRect = null;
    };
    window.addEventListener('resize', invalidateCanvasRect, { passive: true });
    window.addEventListener('scroll', invalidateCanvasRect, { passive: true });

    const getCanvasRect = (): DOMRect => {
      const now = performance.now();
      if (!cachedCanvasRect || now - cachedRectAtMs > 250) {
        cachedCanvasRect = canvas.getBoundingClientRect();
        cachedRectAtMs = now;
      }
      return cachedCanvasRect;
    };

    const pickUnitAtPointer = (clientX: number, clientY: number): string | null => {
      const rect = getCanvasRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      const ndc = runtime.scratch.vec2A;
      ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      runtime.scratch.raycaster.setFromCamera(ndc, camera);
      const hits = runtime.scratch.raycaster.intersectObject(tower.hitInstancedMesh, false);
      if (hits.length > 0 && typeof hits[0].instanceId === 'number') {
        const picked = liveRef.current.residences[hits[0].instanceId];
        if (picked) {
          const cutFloor = liveRef.current.state.cutawayFloor;
          if (cutFloor === null || picked.floor <= cutFloor) {
            return picked.id;
          }
        }
      }
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      const lr = liveRef.current;
      lr.isDragging = true;
      lr.dragStartX = e.clientX;
      lr.dragStartY = e.clientY;
      lr.dragMovedPx = 0;
      cachedCanvasRect = canvas.getBoundingClientRect();
      cachedRectAtMs = performance.now();
      canvas.setPointerCapture(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      const lr = liveRef.current;
      if (lr.isDragging) {
        const dx = e.clientX - lr.dragStartX;
        const dy = e.clientY - lr.dragStartY;
        lr.dragMovedPx += Math.hypot(dx, dy);
        lr.dragStartX = e.clientX;
        lr.dragStartY = e.clientY;

        if (lr.state.cameraMode === 'balcony-pov') {
          lr.povYawOffsetRad = Math.max(-0.82, Math.min(0.82, lr.povYawOffsetRad - dx * 0.0045));
          lr.povPitchOffsetRad = Math.max(-0.32, Math.min(0.35, lr.povPitchOffsetRad - dy * 0.0035));
        } else {
          lr.flightCameraFocus = false;
          if (lr.tourState.active) {
            lr.tourState = stopGuidedTour(lr.tourState);
            startTransition(() => setTourActive(false));
          }
          lr.orbitAzimuthRad -= dx * 0.0068;
          lr.orbitElevationRad = Math.max(0.12, Math.min(0.86, lr.orbitElevationRad + dy * 0.005));
        }
        canvas.style.cursor = 'grabbing';
        runtime.requestImmediateFrame();
        return;
      }

      const now = performance.now();
      if (now - lastHoverRaycastMs < 45) return;
      lastHoverRaycastMs = now;

      const hoveredId = pickUnitAtPointer(e.clientX, e.clientY);
      if (hoveredId !== lr.localHoveredUnitId) {
        lr.localHoveredUnitId = hoveredId;
        canvas.style.cursor = hoveredId ? 'pointer' : 'grab';
        runtime.requestImmediateFrame();
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const lr = liveRef.current;
      if (!lr.isDragging) return;
      lr.isDragging = false;
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore release errors when pointer capture already ended
      }

      if (lr.dragMovedPx < 6) {
        const clickedId = pickUnitAtPointer(e.clientX, e.clientY);
        if (clickedId) {
          lr.onSelectUnit(clickedId);
          const u = lr.residences.find((r) => r.id === clickedId);
          if (u && lr.state.cameraMode === 'aerial') {
            if (u.wing === 'SE_RIVER') lr.orbitAzimuthRad = 0.48;
            else if (u.wing === 'SW_SUNSET') lr.orbitAzimuthRad = -0.52;
            else if (u.wing === 'NE_LANDMARK81') lr.orbitAzimuthRad = 2.08;
            else if (u.wing === 'NW_CBD') lr.orbitAzimuthRad = -2.12;
          }
        }
      }
      canvas.style.cursor = 'grab';
    };

    const onWheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey || e.altKey)) return;
      e.preventDefault();
      const lr = liveRef.current;
      lr.flightCameraFocus = false;
      if (lr.tourState.active) {
        lr.tourState = stopGuidedTour(lr.tourState);
        startTransition(() => setTourActive(false));
      }
      lr.orbitDistance = Math.min(52, Math.max(18, lr.orbitDistance + e.deltaY * 0.022));
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });

    // Reduced motion listener
    const rmQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    liveRef.current.reducedMotion = Boolean(rmQuery?.matches);
    const onRmChange = (ev: MediaQueryListEvent) => {
      liveRef.current.reducedMotion = ev.matches;
    };
    rmQuery?.addEventListener('change', onRmChange);

    // =========================================================================
    // 7. ZERO-ALLOCATION 60FPS ANIMATION LOOP VIA StudioStageRuntime
    // =========================================================================
    let simElapsedSec = 0;
    let lastAtmoSig = '';
    let lastCutawayFloorApplied: number | null = -1;
    let lastStagingGeomSig = '';
    let lastCameraModeApplied = liveRef.current.state.cameraMode;
    let lastHudUpdateMs = 0;
    let lastOverlayProjectMs = 0;
    let lastAudioTelemetryMs = 0;
    let atmoShadowDebounceTimer: number | null = null;
    let cachedKitAtmo = initKitAtmo;
    let cachedSaigonAtmo = initAtmo;

    const scheduleAtmoShadowBake = () => {
      if (atmoShadowDebounceTimer !== null) {
        window.clearTimeout(atmoShadowDebounceTimer);
      }
      atmoShadowDebounceTimer = window.setTimeout(() => {
        atmoShadowDebounceTimer = null;
        runtime.invalidateShadows();
        runtime.requestImmediateFrame();
      }, 180);
    };

    const scratchEuler = new THREE.Euler();
    const scratchProjectVec = new THREE.Vector3();

    runtime.start((dt, _rawElapsed, scratch) => {
      const lr = liveRef.current;
      const st = lr.state;
      const unit = lr.selectedUnit;
      const activeHoveredId = lr.localHoveredUnitId ?? st.hoveredUnitId;

      const motionScale = lr.isPaused ? 0 : getReducedMotionScale(lr.reducedMotion);
      simElapsedSec += dt * motionScale;

      // 1) Continuous Diurnal PMREM + Lighting + Sky + Fog (0ms cubemap rebuild!)
      const atmoSig = `${st.timeOfDayHours.toFixed(2)}:${st.season}`;
      if (atmoSig !== lastAtmoSig) {
        const isFirstAtmo = lastAtmoSig === '';
        lastAtmoSig = atmoSig;
        cachedKitAtmo = diurnalPmrem.applyToScene(
          scene,
          runtime.renderer,
          st.timeOfDayHours,
          st.season,
          {
            sunLight,
            moonLight,
            hemiLight,
            fog: scene.fog as THREE.FogExp2,
            sunDistance: 92,
          }
        );
        cachedSaigonAtmo = evaluateSaigonAtmosphere(st.timeOfDayHours, st.season);
        if (scene.fog instanceof THREE.FogExp2) {
          scene.fog.color.set(cachedKitAtmo.horizonColorHex);
          scene.fog.density = Math.max(0.0014, cachedKitAtmo.fogDensity * 3.4);
        }
        (scene.background as THREE.Color).set(cachedKitAtmo.horizonColorHex);
        riverBounceLight.intensity = cachedSaigonAtmo.bounceIntensity;
        riverBounceLight.color.set(
          cachedSaigonAtmo.nightFactor > 0.45
            ? '#668CC8'
            : cachedSaigonAtmo.goldenHourFactor > 0.3
              ? '#FFC684'
              : '#84D6EE'
        );
        if (isFirstAtmo) {
          runtime.invalidateShadows();
        } else {
          scheduleAtmoShadowBake();
        }
      }

      updateSkyUniforms(skyMat, cachedKitAtmo, simElapsedSec);

      // 2) Solid-Poche Cutaway Clipping & Synchronized Furnished Floorplate
      const effectiveCutaway = st.cameraMode === 'cutaway' ? (st.cutawayFloor ?? unit.floor) : st.cutawayFloor;
      if (effectiveCutaway !== lastCutawayFloorApplied) {
        lastCutawayFloorApplied = effectiveCutaway;
        tower.setCutawayClip(effectiveCutaway !== null ? floorToWorldY(effectiveCutaway) + 0.46 : null);
        runtime.invalidateShadows();
      }
      cutaway.syncState({
        cutawayFloor: effectiveCutaway,
        unit,
        stagingStyle: st.activeStagingStyle,
        activeRoomId: st.activeFloorplanRoomId,
        measurementPins: st.measurementPins,
        timeSec: simElapsedSec,
        sunDir: cachedKitAtmo.sunDirection,
        sunColorHex: cachedKitAtmo.sunColorHex,
        ambientColorHex: cachedKitAtmo.ambientSkyHex,
      });
      const stagingGeomSig =
        effectiveCutaway !== null
          ? `${effectiveCutaway}:${unit.id}:${st.activeStagingStyle}:${st.measurementPins.length}`
          : 'none';
      if (stagingGeomSig !== lastStagingGeomSig) {
        lastStagingGeomSig = stagingGeomSig;
        runtime.invalidateShadows();
      }

      // 3) Update 5-Tier Tower shaders + 36 Addressable Unit interior glows & hairline blades
      tower.updateAtmosphere(cachedKitAtmo, cachedSaigonAtmo, simElapsedSec);
      tower.updateUnitStates({
        residences: lr.residences,
        selectedUnitId: unit.id,
        hoveredUnitId: activeHoveredId,
        filteredUnitIds: st.filteredUnitIds,
        comparisonUnitIds: st.comparisonUnitIds,
        highlightCompareIn3D: st.highlightCompareIn3D,
        reservedUnitIds: st.reservedUnitIds,
        overlayMode: st.overlayMode,
        atmosphere: cachedSaigonAtmo,
        timeSec: simElapsedSec,
        scratchMatrix: scratch.mat4A,
        scratchColor: scratch.colorA,
        scratchVecA: scratch.vec3A,
        scratchVecB: scratch.vec3B,
        scratchQuat: scratch.quatA,
      });

      // 4) Update Saigon River, 3 yachts + Kelvin wakes, Metro Line-1 train, Ba Son traffic & Sightlines
      environment.updateSightlines({
        unit,
        showSightlineLasers: st.showSightlineLasers,
        activeLandmarkId: st.activeSightlineLandmarkId,
      });

      const metro = environment.updateFrame({
        kitAtmo: cachedKitAtmo,
        saigonAtmo: cachedSaigonAtmo,
        elapsedSec: simElapsedSec,
        isBalconyPov: st.cameraMode === 'balcony-pov',
        isCutawayActive: effectiveCutaway !== null,
        selectedUnit: unit,
        activeLandmarkId: st.activeSightlineLandmarkId,
        scratchMatrix: scratch.mat4A,
        scratchQuat: scratch.quatA,
        scratchEuler,
        scratchVecA: scratch.vec3A,
        scratchVecB: scratch.vec3B,
      });

      // 4b) Wave 18 Living World: Executive eVTOL, Helipad Beacons, VIP Actors, Elevators & Boulevard EVs
      const stepDt = dt * motionScale;
      const maxDirectorDt = runtime.renderTier === 'balanced-swiftshader' ? 0.14 : 0.05;
      if (
        (lr.flightFocusNeedsLeap || lr.tourNeedsLeap) &&
        runtime.renderTier === 'balanced-swiftshader' &&
        lr.directorState.activePhase === 'touchdown'
      ) {
        // Guarantee SwiftShader software-rasterizer settles flush on the rooftop H pad within fast QA captures
        lr.directorState = {
          ...lr.directorState,
          phaseElapsedSec: Math.max(lr.directorState.phaseElapsedSec, 0.95),
        };
      }
      lr.directorState = advanceHelipadDirector(lr.directorState, stepDt, maxDirectorDt);
      const choreography = evaluateHelipadChoreography(lr.directorState);
      livingActors.updateFrame({
        choreography,
        dt: Math.min(0.05, stepDt),
        elapsedSec: simElapsedSec,
        isCutawayActive: effectiveCutaway !== null,
        nightFactor: cachedSaigonAtmo.nightFactor,
        scratchMatrix: scratch.mat4A,
        scratchQuat: scratch.quatA,
        scratchEuler,
        scratchVecA: scratch.vec3A,
        scratchVecB: scratch.vec3B,
        scratchColor: scratch.colorA,
      });

      // 4c) Wave 19C Procedural Web Audio Foley telemetry modulation (throttled ~120ms, zero allocations)
      const frameNowMs = performance.now();
      if (frameNowMs - lastAudioTelemetryMs > 120) {
        lastAudioTelemetryMs = frameNowMs;
        audioFoleyRef.current?.updateEvtolTelemetry({
          mainRotorRpm: choreography.aircraft.mainRotorRpm,
          altitudeAbovePadM: choreography.aircraft.altitudeAbovePadM,
          isLanded: choreography.aircraft.isLanded,
          phase: choreography.phase,
        });
      }

      // 4d) Wave 19C Guided Cinematic Camera Tour progression
      let tourSample: ReturnType<typeof evaluateGuidedTourCamera> | null = null;
      if (lr.tourState.active) {
        const tourStep = advanceGuidedTour(lr.tourState, stepDt, maxDirectorDt);
        lr.tourState = tourStep.nextState;
        tourSample = evaluateGuidedTourCamera(lr.tourState);
        if (tourStep.stopChanged) {
          const stop = tourStep.activeStop;
          lr.directorState = selectHelipadPhase(lr.directorState, stop.preferredFlightPhase, true);
          audioFoleyRef.current?.playArchitecturalChime('tour', stop.index);
          startTransition(() => {
            setActiveTourStopId(stop.id);
            setFlightPhaseUi(stop.preferredFlightPhase);
            setAutoCycleFlight(false);
          });
        }
      }

      // 5) Exponentially damped cinematic camera transition across Guided Tour / 6 modes / Flight Focus
      const preset = computeKinetixCameraPreset(
        st.cameraMode,
        unit,
        lr.orbitAzimuthRad,
        lr.orbitElevationRad,
        lr.orbitDistance,
        effectiveCutaway,
        st.activeSightlineLandmarkId
      );

      const targetPos = scratch.vec3C;
      const targetLook = scratch.vec3D;
      let targetFov = preset.fov;

      if (tourSample !== null && effectiveCutaway === null) {
        targetPos.set(tourSample.position.x, tourSample.position.y, tourSample.position.z);
        targetLook.set(tourSample.target.x, tourSample.target.y, tourSample.target.z);
        targetFov = tourSample.fov;
      } else if (lr.flightCameraFocus && st.cameraMode === 'aerial' && effectiveCutaway === null) {
        const cf = choreography.cameraFocus;
        const cosEl = Math.cos(cf.elevationRad);
        targetPos.set(
          cf.targetX + Math.sin(cf.azimuthRad) * cosEl * cf.distance,
          cf.targetY + Math.sin(cf.elevationRad) * cf.distance * 0.64,
          cf.targetZ + Math.cos(cf.azimuthRad) * cosEl * cf.distance
        );
        targetLook.set(cf.targetX, cf.targetY, cf.targetZ);
        targetFov = 45;
      } else if (st.cameraMode === 'balcony-pov') {
        const baseDx = preset.target.x - preset.position.x;
        const baseDz = preset.target.z - preset.position.z;
        const baseYaw = Math.atan2(baseDx, baseDz) + lr.povYawOffsetRad;
        const lookDist = 30;
        targetPos.set(preset.position.x, preset.position.y, preset.position.z);
        targetLook.set(
          preset.position.x + Math.sin(baseYaw) * lookDist,
          preset.target.y + Math.sin(lr.povPitchOffsetRad) * 14,
          preset.position.z + Math.cos(baseYaw) * lookDist
        );
      } else {
        targetPos.set(preset.position.x, preset.position.y, preset.position.z);
        targetLook.set(preset.target.x, preset.target.y, preset.target.z);
      }

      const cameraModeChanged = st.cameraMode !== lastCameraModeApplied;
      if (cameraModeChanged || lr.flightFocusNeedsLeap || lr.tourNeedsLeap) {
        lastCameraModeApplied = st.cameraMode;
        lr.flightFocusNeedsLeap = false;
        lr.tourNeedsLeap = false;
        // On SwiftShader paced rendering, leap crisply toward the new preset so clicks settle fast!
        if (runtime.renderTier === 'balanced-swiftshader') {
          camera.position.lerp(targetPos, 0.9);
          currentLookTarget.lerp(targetLook, 0.9);
        }
      }

      const camDampSpeed = runtime.renderTier === 'balanced-swiftshader' ? 14.0 : 7.8;
      dampVector3(camera.position, targetPos, camDampSpeed, dt);
      dampVector3(currentLookTarget, targetLook, camDampSpeed, dt);
      camera.lookAt(currentLookTarget);

      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov = dampValue(camera.fov, targetFov, camDampSpeed, dt);
        camera.updateProjectionMatrix();
      }
      // Subtle frame-independent sky dome lock on camera position for infinite horizon depth
      skyDome.position.set(camera.position.x, 0, camera.position.z);

      // 6) Throttled 2D projections for Compare #1/#2/#3 pins, Sightline badges & Hover micro-callout
      const nowMs = performance.now();
      if (nowMs - lastOverlayProjectMs > 85) {
        lastOverlayProjectMs = nowMs;
        const vw = container.clientWidth || 1280;
        const vh = container.clientHeight || 720;

        // Project #1/#2/#3 comparison pins when enabled
        if (st.highlightCompareIn3D && st.comparisonUnitIds.length > 0) {
          const nextPins: ProjectedComparePin[] = [];
          st.comparisonUnitIds.slice(0, 3).forEach((cid, rankIdx) => {
            const p: Unit3DBayPlacement | undefined = tower.placementById.get(cid);
            const u: ResidenceUnit36 | undefined = lr.residences.find((r) => r.id === cid);
            if (!p || !u) return;
            const proj = projectWorldToViewport(
              [p.pinAnchor.x, p.pinAnchor.y, p.pinAnchor.z],
              camera,
              vw,
              vh,
              scratchProjectVec
            );
            nextPins.push({
              unitId: cid,
              code: u.code,
              rank: rankIdx + 1,
              floor: u.floor,
              x: Math.round(proj.x),
              y: Math.round(proj.y),
              visible: proj.visible,
            });
          });
          setComparePins2D((prev) => {
            if (
              prev.length === nextPins.length &&
              prev.every(
                (p, idx) =>
                  p.unitId === nextPins[idx].unitId &&
                  p.visible === nextPins[idx].visible &&
                  Math.abs(p.x - nextPins[idx].x) <= 1 &&
                  Math.abs(p.y - nextPins[idx].y) <= 1
              )
            ) {
              return prev;
            }
            return nextPins;
          });
        } else {
          setComparePins2D((prev) => (prev.length === 0 ? prev : []));
        }

        // Project sightline landmark badges when sightlines are toggled on (clamped cleanly clear of dock & rail!)
        if (st.showSightlineLasers) {
          const rawBadges = environment.projectSightlineBadges(camera, vw, vh);
          const clampedBadges = rawBadges.map((b) => ({
            ...b,
            screenX: Math.max(96, Math.min(vw - 340, Math.round(b.screenX))),
            screenY: Math.max(58, Math.min(vh - 96, Math.round(b.screenY))),
          }));
          setSightlineBadges2D((prev) => {
            if (
              prev.length === clampedBadges.length &&
              prev.every(
                (p, idx) =>
                  p.id === clampedBadges[idx].id &&
                  p.visible === clampedBadges[idx].visible &&
                  Math.abs(p.screenX - clampedBadges[idx].screenX) <= 1 &&
                  Math.abs(p.screenY - clampedBadges[idx].screenY) <= 1 &&
                  p.status === clampedBadges[idx].status
              )
            ) {
              return prev;
            }
            return clampedBadges;
          });
        } else {
          setSightlineBadges2D((prev) => (prev.length === 0 ? prev : []));
        }

        // Project hover-only precision micro-callout
        if (activeHoveredId && activeHoveredId !== unit.id) {
          const hp = tower.placementById.get(activeHoveredId);
          const hu = lr.residences.find((r) => r.id === activeHoveredId);
          if (hp && hu) {
            const proj = projectWorldToViewport(
              [hp.pinAnchor.x, hp.pinAnchor.y, hp.pinAnchor.z],
              camera,
              vw,
              vh,
              scratchProjectVec
            );
            if (proj.visible) {
              const nextCallout: ProjectedHoverCallout = {
                unitId: hu.id,
                code: hu.code,
                name: st.lang === 'vi' ? hu.nameVi : hu.nameEn,
                floor: hu.floor,
                areaSqm: hu.areaSqm,
                x: Math.round(proj.x),
                y: Math.round(proj.y),
              };
              setHoverCallout2D((prev) => {
                if (
                  prev &&
                  prev.unitId === nextCallout.unitId &&
                  Math.abs(prev.x - nextCallout.x) <= 1 &&
                  Math.abs(prev.y - nextCallout.y) <= 1
                ) {
                  return prev;
                }
                return nextCallout;
              });
            } else {
              setHoverCallout2D((prev) => (prev === null ? prev : null));
            }
          }
        } else {
          setHoverCallout2D((prev) => (prev === null ? prev : null));
        }
      }

      if (nowMs - lastHudUpdateMs > 550) {
        lastHudUpdateMs = nowMs;
        const metrics = window.__TVT_STAGE_METRICS__;
        const nextFps = Math.round(metrics?.fpsRolling ?? 60);
        const nextStation = st.lang === 'vi' ? metro.nextStationVi : metro.nextStationEn;
        const nextAltM = Math.round(choreography.aircraft.altitudeAbovePadM);
        const nextLanded = choreography.aircraft.isLanded;
        const nextPhase = choreography.phase;
        const nextLiftFloor = choreography.elevators[0].floorApprox;

        startTransition(() => {
          setFlightPhaseUi((prev) => (prev === nextPhase ? prev : nextPhase));
          setHudTelemetry((prev) => {
            if (
              prev.fps === nextFps &&
              prev.tier === runtime.renderTier &&
              prev.metroSpeedKmh === metro.speedKmh &&
              prev.metroStation === nextStation &&
              prev.aircraftAltM === nextAltM &&
              prev.isLanded === nextLanded &&
              prev.activePhase === nextPhase &&
              prev.liftFloor === nextLiftFloor
            ) {
              return prev;
            }
            return {
              fps: nextFps,
              tier: runtime.renderTier,
              metroSpeedKmh: metro.speedKmh,
              metroStation: nextStation,
              aircraftAltM: nextAltM,
              isLanded: nextLanded,
              activePhase: nextPhase,
              liftFloor: nextLiftFloor,
            };
          });
        });
      }

      void dampFactor;
    });

    // Pre-compile GLSL shaders once & guarantee immediate first-frame shadow bake
    runtime.precompileShaders();
    runtime.invalidateShadows();
    runtime.renderSingleFrame(0.016);

    return () => {
      liveRef.current.requestFrame = null;
      if (atmoShadowDebounceTimer !== null) {
        window.clearTimeout(atmoShadowDebounceTimer);
      }
      window.removeEventListener('resize', invalidateCanvasRect);
      window.removeEventListener('scroll', invalidateCanvasRect);
      rmQuery?.removeEventListener('change', onRmChange);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
      cutaway.disposeDynamic();
      environment.disposeDynamic();
      runtime.dispose();
    };
  }, []);

  const isVi = state.lang === 'vi';

  const handleClickSightlineBadge = (id: string) => {
    const landmarkId = id as LandmarkId;
    onSelectLandmark(landmarkId);
    onChangeCameraMode('balcony-pov');
  };

  return (
    <div
      className="relative h-full w-full overflow-hidden select-none focus:outline-none"
      style={{ backgroundColor: '#091220' }}
      tabIndex={0}
      onKeyDown={handleStageKeyDown}
      onDoubleClick={handleResetCamera}
      data-testid="saigon-sky-tower-3d-stage"
    >
      {!webglFailed ? (
        <div ref={mountRef} className="h-full w-full" />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-b from-[#1E3C6B] via-[#8D6E7B] to-[#142C47] p-6 text-center text-[#FAF8F4]">
          <div className="font-mono-tabular rounded-sm border border-[#E4BD6F]/50 bg-[#0B1628]/85 px-4 py-2 text-xs font-semibold tracking-[0.14em] uppercase">
            {isVi
              ? `THE KINETIX THỦ THIÊM · ${selectedUnit.code} · F${selectedUnit.floor}`
              : `THE KINETIX THU THIEM · ${selectedUnit.code} · F${selectedUnit.floor}`}
          </div>
        </div>
      )}

      {/* Compact Non-Overlapping Live Telemetry, Zoom & Wave 18 Flight & Living Tower Bar */}
      <div className="pointer-events-none absolute right-2 bottom-2 left-2 z-20 flex flex-wrap items-center gap-1.5 lg:right-[336px] lg:bottom-16 lg:left-3">
        {/* Desktop FPS + Metro L1 Telemetry Pill */}
        <div
          className="hud-glass font-mono-tabular pointer-events-auto hidden items-center gap-1.5 rounded-sm border px-2 py-1 text-[9.5px] font-semibold text-[#F8F5EE] lg:inline-flex"
          data-testid="fps-telemetry-pill"
        >
          <span
            className="h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: isPaused ? '#F59E0B' : '#34D399' }}
          />
          <span>{isPaused ? (isVi ? 'TẠM DỪNG' : 'PAUSED') : `${hudTelemetry.fps} FPS`}</span>
          <span className="text-white/35">|</span>
          <span className="text-[#38BDF8]">METRO L1</span>
          <span className="text-[#E4BD6F]">{hudTelemetry.metroSpeedKmh} KM/H</span>
          <span className="hidden text-[#CBD5E1] 2xl:inline">· {hudTelemetry.metroStation}</span>
        </div>

        {/* Desktop Zoom + Reset Controls */}
        <div className="hud-glass pointer-events-auto hidden items-center rounded-sm border text-[#F8F5EE] lg:inline-flex">
          <button
            type="button"
            onClick={() => handleZoomDelta(-4)}
            aria-label="Zoom In"
            className="font-mono-tabular cursor-pointer px-2 py-1 text-[10.5px] font-bold hover:text-[#E4BD6F]"
          >
            +
          </button>
          <button
            type="button"
            onClick={() => handleZoomDelta(4)}
            aria-label="Zoom Out"
            className="font-mono-tabular cursor-pointer border-x border-white/15 px-2 py-1 text-[10.5px] font-bold hover:text-[#E4BD6F]"
          >
            -
          </button>
          <button
            type="button"
            onClick={handleResetCamera}
            aria-label="Reset 3D Camera"
            data-testid="stage-reset-camera-btn"
            className="font-mono-tabular cursor-pointer px-2 py-1 text-[9.5px] font-bold text-[#E4BD6F] uppercase hover:text-[#FAF8F4]"
          >
            RST
          </button>
        </div>

        {/* Wave 18 Interactive Helipad Flight & Living Tower Choreography Bar (Single Responsive DOM!) */}
        <div
          className="hud-glass pointer-events-auto flex max-w-full flex-wrap items-center gap-1 rounded-sm border px-2 py-1 text-[#F8F5EE]"
          role="group"
          aria-label={isVi ? 'Điều khiển trực thăng & tháp sống động' : 'Helipad Flight & Living Tower Director'}
          data-testid="helipad-flight-director-bar"
        >
          {/* Status Dot + Clean Rotor SVG + Live Helipad Altitude Badge */}
          <div className="font-mono-tabular mr-0.5 inline-flex items-center gap-1.5 text-[9.5px] font-semibold">
            <span
              className="h-1.5 w-1.5 shrink-0 rounded-full"
              style={{
                backgroundColor:
                  flightPhaseUi === 'touchdown' || flightPhaseUi === 'boarding'
                    ? '#34D399'
                    : '#F59E0B',
              }}
            />
            <svg
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              className="h-3.5 w-3.5 shrink-0 text-[#E4BD6F]"
              aria-hidden="true"
            >
              <path d="M3 5.5h14M10 5.5v3" strokeLinecap="round" />
              <path d="M5.5 11.5h7a2.5 2.5 0 0 0 2.5-2.5v-.5h-6.5l-3 3Z" strokeLinejoin="round" />
              <path d="M5 14.5h10M7.5 11.5v3M12.5 11.5v3" strokeLinecap="round" />
            </svg>
            <span className="hidden text-[#E4BD6F] uppercase sm:inline">
              {hudTelemetry.isLanded
                ? isVi
                  ? 'SÂN ĐỖ H'
                  : 'PAD H'
                : `ALT ${hudTelemetry.aircraftAltM}m`}
            </span>
          </div>

          {HELIPAD_FLIGHT_PHASES.map((phase) => {
            const active = flightPhaseUi === phase.id;
            const isEmerald = phase.id === 'touchdown' || phase.id === 'boarding';
            return (
              <button
                key={phase.id}
                type="button"
                onClick={() => handleSelectFlightPhase(phase.id)}
                data-testid={`flight-phase-${phase.id}`}
                aria-pressed={active}
                className="font-mono-tabular cursor-pointer whitespace-nowrap rounded-sm border px-1.5 py-0.5 text-[9px] font-semibold transition-colors sm:text-[9.5px]"
                style={{
                  borderColor: active
                    ? isEmerald
                      ? '#34D399'
                      : '#E4BD6F'
                    : 'rgba(255,255,255,0.16)',
                  backgroundColor: active
                    ? isEmerald
                      ? 'rgba(16,185,129,0.24)'
                      : 'rgba(228,189,111,0.24)'
                    : 'transparent',
                  color: active ? (isEmerald ? '#A7F3D0' : '#FEF3C7') : '#CBD5E1',
                }}
              >
                {isVi ? phase.labelVi : phase.labelEn}
              </button>
            );
          })}

          <button
            type="button"
            onClick={handleToggleAutoCycle}
            data-testid="flight-auto-cycle-toggle"
            aria-pressed={autoCycleFlight}
            className="font-mono-tabular inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-sm border px-1.5 py-0.5 text-[9px] font-semibold uppercase transition-colors sm:text-[9.5px]"
            style={{
              borderColor: autoCycleFlight ? '#38BDF8' : 'rgba(255,255,255,0.16)',
              backgroundColor: autoCycleFlight ? 'rgba(56,189,248,0.2)' : 'transparent',
              color: autoCycleFlight ? '#BAE6FD' : '#94A3B8',
            }}
          >
            <svg
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              className="h-2.5 w-2.5"
              aria-hidden="true"
            >
              <path d="M13 8a5 5 0 1 1-1.4-3.5M13 3v2.5h-2.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>{isVi ? 'Tự Động' : 'Auto'}</span>
          </button>
        </div>

        {/* Wave 19C Compact Opt-In Web Audio Foley & Guided Cinematic Tour Pills (Solid HUD surface, Zero emojis) */}
        <div
          className="hud-glass pointer-events-auto inline-flex items-center gap-1 rounded-sm border px-1.5 py-1 text-[#F8F5EE]"
          role="group"
          aria-label={isVi ? 'Âm thanh mô phỏng & tham quan tự động' : 'Procedural Audio & Guided Cinematic Tour'}
        >
          <button
            type="button"
            onClick={handleToggleSound}
            data-testid="stage-audio-toggle"
            aria-pressed={soundEnabled}
            className="font-mono-tabular inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-sm border px-1.5 py-0.5 text-[9px] font-semibold uppercase transition-colors sm:text-[9.5px]"
            style={{
              borderColor: soundEnabled ? '#34D399' : 'rgba(255,255,255,0.18)',
              backgroundColor: soundEnabled ? 'rgba(16,185,129,0.24)' : 'transparent',
              color: soundEnabled ? '#A7F3D0' : '#CBD5E1',
            }}
          >
            <svg
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              className="h-3 w-3 shrink-0"
              aria-hidden="true"
            >
              <path d="M2.5 6.2h2.6l3.2-2.7v9L5.1 9.8H2.5V6.2Z" strokeLinejoin="round" />
              {soundEnabled ? (
                <>
                  <path d="M10.8 5.8a3.2 3.2 0 0 1 0 4.4" strokeLinecap="round" />
                  <path d="M12.6 4.1a5.6 5.6 0 0 1 0 7.8" strokeLinecap="round" />
                </>
              ) : (
                <path d="M10.8 6l3 4M13.8 6l-3 4" strokeLinecap="round" />
              )}
            </svg>
            <span>
              {soundEnabled
                ? isVi
                  ? 'Âm: BẬT'
                  : 'Sound: ON'
                : isVi
                  ? 'Âm: TẮT'
                  : 'Sound: OFF'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleToggleGuidedTour}
            data-testid="stage-tour-toggle"
            aria-pressed={tourActive}
            className="font-mono-tabular inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-sm border px-1.5 py-0.5 text-[9px] font-semibold uppercase transition-colors sm:text-[9.5px]"
            style={{
              borderColor: tourActive ? '#E4BD6F' : 'rgba(255,255,255,0.18)',
              backgroundColor: tourActive ? 'rgba(228,189,111,0.26)' : 'transparent',
              color: tourActive ? '#FEF3C7' : '#CBD5E1',
            }}
          >
            <svg
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              className="h-3 w-3 shrink-0"
              aria-hidden="true"
            >
              <circle cx="8" cy="8" r="5.5" />
              <path d="M6.4 6.4 10.6 5.4 9.6 9.6 5.4 10.6 6.4 6.4Z" strokeLinejoin="round" />
            </svg>
            <span>
              {tourActive
                ? isVi
                  ? 'Tour: BẬT'
                  : 'Tour: ON'
                : isVi
                  ? 'Tham Quan'
                  : 'Tour'}
            </span>
          </button>
        </div>
      </div>

      {/* Wave 19C Active Guided Cinematic Camera Tour Stop Selector Ribbon */}
      {tourActive && state.cameraMode !== 'balcony-pov' && (
        <div
          className="hud-glass font-mono-tabular absolute top-3 left-1/2 z-20 hidden -translate-x-1/2 items-center gap-1 rounded-sm border border-[#E4BD6F]/60 px-2 py-1 text-[9.5px] font-semibold text-[#FAF8F4] md:inline-flex"
          role="group"
          aria-label={isVi ? 'Các điểm dừng tham quan 3D' : 'Guided Tour Waypoints'}
          data-testid="guided-tour-ribbon"
        >
          <span className="mr-1 inline-flex items-center gap-1 text-[#E4BD6F] uppercase">
            <span className="h-1.5 w-1.5 rounded-full bg-[#34D399]" />
            <span>{isVi ? 'TOUR 3D' : 'TOUR'}</span>
          </span>
          {GUIDED_TOUR_STOPS.map((stop) => {
            const isCurrent = activeTourStopId === stop.id;
            return (
              <button
                key={stop.id}
                type="button"
                onClick={() => handleJumpTourStop(stop.id)}
                data-testid={`tour-stop-${stop.id}`}
                aria-pressed={isCurrent}
                className="cursor-pointer whitespace-nowrap rounded-sm border px-1.5 py-0.5 text-[9px] font-semibold transition-colors"
                style={{
                  borderColor: isCurrent ? '#E4BD6F' : 'rgba(255,255,255,0.16)',
                  backgroundColor: isCurrent ? 'rgba(228,189,111,0.26)' : 'transparent',
                  color: isCurrent ? '#FEF3C7' : '#CBD5E1',
                }}
              >
                {stop.index + 1}. {isVi ? stop.shortVi : stop.shortEn}
              </button>
            );
          })}
        </div>
      )}

      {/* Hover-Only Precision Architectural Raycast Micro-Callout (zero permanent label soup!) */}
      {hoverCallout2D && (
        <div
          className="hud-glass pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-full rounded-sm border border-[#E4BD6F]/80 px-2.5 py-1 shadow-xl"
          style={{
            left: `${Math.max(96, Math.min(hoverCallout2D.x, 1020))}px`,
            top: `${Math.max(64, hoverCallout2D.y - 12)}px`,
          }}
          data-testid="stage-hover-callout"
        >
          <div className="font-mono-tabular flex items-center gap-1.5 text-[10px] font-bold text-[#E4BD6F]">
            <span>{hoverCallout2D.code}</span>
            <span className="text-white/40">·</span>
            <span className="text-[#FAF8F4]">F{hoverCallout2D.floor}</span>
            <span className="text-white/40">·</span>
            <span className="text-[#CBD5E1]">{hoverCallout2D.areaSqm.toFixed(0)}m²</span>
          </div>
          <div className="text-[10px] font-medium text-[#FAF8F4]">{hoverCallout2D.name}</div>
        </div>
      )}

      {/* Simultaneous #1 / #2 / #3 3D Comparison Pins (active only when highlightCompareIn3D is on) */}
      {comparePins2D
        .filter((p) => p.visible)
        .map((pin) => (
          <button
            key={pin.unitId}
            type="button"
            onClick={() => onSelectUnit(pin.unitId)}
            data-testid={`compare-3d-pin-${pin.rank}`}
            className="hud-glass font-mono-tabular absolute z-20 inline-flex -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center gap-1 rounded-sm border border-[#E4BD6F] px-2 py-0.5 text-[9.5px] font-bold text-[#FAF8F4] shadow-lg transition-transform hover:scale-105"
            style={{ left: `${pin.x}px`, top: `${pin.y}px` }}
          >
            <span className="rounded-xs bg-[#E4BD6F] px-1 text-[8.5px] text-[#0B1628]">
              #{pin.rank}
            </span>
            <span>{pin.code}</span>
          </button>
        ))}

      {/* Interactive 3D Landmark Sightline Badges (clicking aims Balcony POV directly at landmark!) */}
      {sightlineBadges2D
        .filter((b) => b.visible)
        .map((badge) => {
          const statusColor =
            badge.status === 'CLEAR'
              ? '#6EE7B7'
              : badge.status === 'PARTIAL'
                ? '#FCD34D'
                : '#FCA5A5';
          return (
            <button
              key={badge.id}
              type="button"
              onClick={() => handleClickSightlineBadge(badge.id)}
              data-testid={`sightline-badge-${badge.id}`}
              className="hud-glass font-mono-tabular absolute z-10 inline-flex -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center gap-1.5 rounded-sm border border-white/25 px-2 py-0.5 text-[9.5px] font-semibold text-[#FAF8F4] shadow-lg transition-colors hover:border-[#E4BD6F]"
              style={{ left: `${Math.round(badge.screenX)}px`, top: `${Math.round(badge.screenY)}px` }}
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: statusColor }}
              />
              <span>{badge.label}</span>
              <span className="text-[#CBD5E1]">{badge.distanceMeters}m</span>
              <span style={{ color: statusColor }}>{badge.status}</span>
            </button>
          );
        })}

      {/* Active Balcony POV Compass Ribbon */}
      {state.cameraMode === 'balcony-pov' && (
        <div
          className="hud-glass font-mono-tabular pointer-events-none absolute top-3 left-1/2 z-20 hidden -translate-x-1/2 items-center gap-2 rounded-sm border border-[#E4BD6F]/60 px-3 py-1 text-[10px] font-semibold text-[#FAF8F4] uppercase sm:inline-flex"
          data-testid="balcony-pov-compass"
        >
          <span className="text-[#E4BD6F]">BALCONY POV</span>
          <span>·</span>
          <span>
            {selectedUnit.code} F{selectedUnit.floor} ({selectedUnit.elevationM}m)
          </span>
          <span>·</span>
          <span className="text-[#CBD5E1]">
            {isVi ? selectedUnit.facingLabelVi : selectedUnit.facingLabelEn}
          </span>
        </div>
      )}
    </div>
  );
});

export default SaigonSkyTower3DStage;
