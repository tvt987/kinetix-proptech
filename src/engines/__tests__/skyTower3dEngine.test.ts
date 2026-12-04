import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  DEFAULT_UNIT_36_ID,
  RESIDENCES_36,
  TOWER_TOTAL_STORIES,
  computeFloorElevationM,
  floorToWorldY,
  getFloorFootprintScale,
  getResidence36ById,
} from '../../data/residences36';
import { LANDMARK_ANCHORS, SKYLINE_OBSTACLES } from '../../data/skylineObstacles';
import {
  TOWER_CROWN_ROOF_Y,
  TOWER_WORLD_DEPTH,
  TOWER_WORLD_WIDTH,
  computeBaSonTrafficPoses,
  computeKinetixCameraPreset,
  computeMetroTrainTelemetry,
  computeRiverYachtPoses,
  computeUnit3DBayPlacement,
  evaluateMetroViaductPoint,
  evaluateUnitInteriorOverlay,
  getDefaultGoldenHourAtmosphere,
  mapFloorplanMetersToCutawayWorld,
  mapUnitRoomsToCutawayWorld,
  resolveUnitEffectiveStatus,
} from '../skyTower3dEngine';
import {
  SAIGON_DEFAULT_GOLDEN_HOUR,
  SAIGON_LAT_DEG,
  classifyDiurnalPhase,
  evaluateSaigonAtmosphere,
  formatDiurnalClock,
  lerpAtmosphereHex,
  selectPmremKeyframe,
} from '../saigonAtmosphereEngine';
import {
  DisposableRegistry,
  createArchitecturalConcretePbr,
  createArchitecturalWoodPbr,
  createAtmosphericSkyMaterial,
  createBrushedMetalPbr,
  createCausticWaterMaterial,
  createCurtainWallMullionPbr,
  createInteriorParallaxMaterial,
  createItalianTravertinePbr,
  createSectionCutawayMaterial,
  createWaterFresnelMaterial,
  detectRenderTier,
  evaluateDiurnalAtmosphere,
  updateCausticWaterUniforms,
  updateInteriorParallaxUniforms,
  updateSectionCutawayUniforms,
  updateSkyUniforms,
  updateWaterUniforms,
} from '../../graphics';
import {
  createBaSonWishbonePylonGeometry,
  createBeveledSlabGeometry,
  createBitexcoLotusGeometries,
  createCrownPortalArchGeometry,
  createCutawayFurnitureKit,
  createDistrictSkyscraperTypologies,
  createFlutedBronzeFinGeometry,
  createMetroInfrastructureGeometries,
  createPerimeterBalustradeGeometry,
  createRoyalPalmGeometries,
  createSaigonRainTreeGeometries,
  createSculptedRiverYachtGeometries,
} from '../../graphics/kinetixArchGeometry';
import { getStagingPalette, KINETIX_STAGING_PALETTES } from '../../graphics/kinetixStagingPalettes';
import {
  createHairlineLightBladeMaterial,
  createOpticalGlowBillboardMaterial,
} from '../../graphics/kinetixOpticalGlow';

describe('saigonAtmosphereEngine — continuous 05:30–22:00 Saigon diurnal physics', () => {
  it('anchors default Golden Hour hero arrival at 17:15 (17.25h) with warm low sun & 1:1 horizon fog match', () => {
    const golden = getDefaultGoldenHourAtmosphere('vernal');
    expect(golden.hours).toBe(SAIGON_DEFAULT_GOLDEN_HOUR);
    expect(golden.clockLabel).toBe('17:15');
    expect(golden.phase).toBe('GOLDEN_HOUR');
    expect(golden.latitudeDeg).toBeCloseTo(SAIGON_LAT_DEG, 4);
    expect(golden.pmremKeyframe).toBe('golden');
    expect(golden.fogColorHex).toBe(golden.skyHorizonHex);
    expect(golden.colorTemperatureK).toBeLessThan(3000);
    expect(golden.interiorGlowFactor).toBeGreaterThan(0.65);
    expect(golden.goldenHourFactor).toBeGreaterThan(0.75);
    expect(golden.sunVector.x).toBeLessThan(-0.8); // Setting West (-X)
  });

  it('transitions smoothly across Dawn, Noon, Golden Hour, Blue Hour, and 20:30 Night Skyline', () => {
    const dawn = evaluateSaigonAtmosphere(6.0);
    const noon = evaluateSaigonAtmosphere(12.5);
    const blue = evaluateSaigonAtmosphere(18.5);
    const night = evaluateSaigonAtmosphere(20.5);

    expect(dawn.phase).toBe('DAWN');
    expect(dawn.sunVector.x).toBeGreaterThan(0.8); // Rising East (+X)
    expect(noon.phase).toBe('SOLAR_NOON');
    expect(noon.elevationDeg).toBeGreaterThan(75);
    expect(noon.interiorGlowFactor).toBeLessThan(0.1);
    expect(blue.phase).toBe('BLUE_HOUR');
    expect(night.phase).toBe('NIGHT_SKYLINE');
    expect(night.nightFactor).toBeGreaterThan(0.9);
    expect(night.starVisibility).toBeGreaterThan(0.85);
    expect(night.interiorGlowFactor).toBeGreaterThanOrEqual(0.95);
    expect(night.fogColorHex).toBe(night.skyHorizonHex);
  });

  it('selects luminance-matched PMREM keyframes cleanly across 08:30, 15:15, and 18:45 midpoints', () => {
    expect(selectPmremKeyframe(6.0)).toBe('dawn');
    expect(selectPmremKeyframe(12.5)).toBe('noon');
    expect(selectPmremKeyframe(17.25)).toBe('golden');
    expect(selectPmremKeyframe(20.5)).toBe('night');
    expect(classifyDiurnalPhase(5.75)).toBe('DAWN');
    expect(formatDiurnalClock(17.25)).toBe('17:15');
    expect(lerpAtmosphereHex('#000000', '#FFFFFF', 0.5)).toBe('#808080');
  });

  it('varies solar declination across all 4 seasons and keeps unit-length sun & moon vectors', () => {
    const summer = evaluateSaigonAtmosphere(12.5, 'summer');
    const winter = evaluateSaigonAtmosphere(12.5, 'winter');
    expect(summer.declinationDeg).toBeGreaterThan(20);
    expect(winter.declinationDeg).toBeLessThan(-20);

    for (const h of [5.5, 8.5, 12.5, 15.25, 17.25, 18.75, 20.5, 22.0]) {
      const st = evaluateSaigonAtmosphere(h);
      expect(Math.hypot(st.sunVector.x, st.sunVector.y, st.sunVector.z)).toBeCloseTo(1, 3);
      expect(Math.hypot(st.moonVector.x, st.moonVector.y, st.moonVector.z)).toBeCloseTo(1, 3);
      expect(st.fogColorHex).toBe(st.skyHorizonHex);
    }
  });
});

describe('skyTower3dEngine — 36-unit F04–F28 placement, overlays, cutaway & 6 camera modes', () => {
  it('computes strictly inside-mullion interior bays and generous padded hit-boxes for all 36 units', () => {
    expect(RESIDENCES_36).toHaveLength(36);
    expect(TOWER_TOTAL_STORIES).toBe(28);
    expect(TOWER_CROWN_ROOF_Y).toBeGreaterThan(floorToWorldY(28));

    for (const unit of RESIDENCES_36) {
      const p = computeUnit3DBayPlacement(unit);
      const scale = getFloorFootprintScale(unit.floor);
      const maxHalfW = (TOWER_WORLD_WIDTH * scale) / 2;
      const maxHalfD = (TOWER_WORLD_DEPTH * scale) / 2;

      // Interior bay sits cleanly INSIDE the facade envelope (zero exterior neon bricks!)
      expect(Math.abs(p.bayCenter.x) + p.baySize[0] / 2).toBeLessThanOrEqual(maxHalfW + 0.05);
      expect(Math.abs(p.bayCenter.z) + p.baySize[2] / 2).toBeLessThanOrEqual(maxHalfD + 0.05);
      // Hit-box is strictly larger than the interior bay for effortless 3D raycast picking
      expect(p.hitSize[0]).toBeGreaterThan(p.baySize[0]);
      expect(p.hitSize[1]).toBeGreaterThan(p.baySize[1]);
    }
  });

  it('tints interior overlays cleanly for all 4 modes and flips live 72h escrow holds to Amber', () => {
    const unit = getResidence36ById(DEFAULT_UNIT_36_ID)!;
    const atmo = getDefaultGoldenHourAtmosphere();

    const pure = evaluateUnitInteriorOverlay(unit, 'archviz-pure', 'AVAILABLE', true, false, true, false, atmo);
    const avail = evaluateUnitInteriorOverlay(unit, 'availability-glow', 'AVAILABLE', false, false, true, false, atmo);
    const yieldHeat = evaluateUnitInteriorOverlay(unit, 'yield-heat', 'AVAILABLE', false, false, true, false, atmo);
    const solar = evaluateUnitInteriorOverlay(unit, 'solar-gain', 'AVAILABLE', false, false, true, false, atmo);
    const dimmed = evaluateUnitInteriorOverlay(unit, 'availability-glow', 'AVAILABLE', false, false, false, false, atmo);
    const held = evaluateUnitInteriorOverlay(unit, 'archviz-pure', 'RESERVED', false, false, true, true, atmo);

    expect(avail.colorHex).toBe('#10B981');
    expect(held.colorHex).toBe('#F59E0B');
    expect(dimmed.emissiveIntensity).toBeLessThan(avail.emissiveIntensity);
    expect(pure.opacity).toBeLessThan(avail.opacity);
    expect(yieldHeat.colorHex).toMatch(/^#[0-9A-F]{6}$/);
    expect(solar.colorHex).toMatch(/^#[0-9A-F]{6}$/);

    const eff = resolveUnitEffectiveStatus(unit, {
      [unit.id]: { holdId: 'HOLD-1', expiresAtMs: Date.now() + 72 * 3600_000, clientMask: 'TVT' },
    });
    expect(eff).toBe('RESERVED');
  });

  it('solves all 6 camera presets and aims Balcony POV directly at clicked Landmarks', () => {
    const unit = getResidence36ById('knx-24sv')!;
    const modes = ['aerial', 'riverfront', 'balcony-pov', 'cutaway', 'metro-corridor', 'night-skyline'] as const;
    for (const mode of modes) {
      const cam = computeKinetixCameraPreset(mode, unit, 0.44, 0.27, 38.5, unit.floor, null);
      expect(Number.isFinite(cam.position.x)).toBe(true);
      expect(Number.isFinite(cam.position.y)).toBe(true);
      expect(Number.isFinite(cam.position.z)).toBe(true);
      expect(cam.fov).toBeGreaterThanOrEqual(38);
      expect(cam.fov).toBeLessThanOrEqual(60);
    }

    const povToBitexco = computeKinetixCameraPreset('balcony-pov', unit, 0, 0, 38, null, 'BITEXCO');
    expect(povToBitexco.target).toEqual(LANDMARK_ANCHORS.BITEXCO.worldTarget);
    expect(povToBitexco.position).toEqual(unit.balconyWorldPos);
  });

  it('maps exact room polygons and 2D CAD measurement pins into 3D cutaway world space', () => {
    const unit = getResidence36ById('knx-28p')!;
    const worldRooms = mapUnitRoomsToCutawayWorld(unit);
    expect(worldRooms).toHaveLength(unit.rooms.length);
    for (const r of worldRooms) {
      expect(r.polygonXZ.length).toBeGreaterThanOrEqual(4);
      expect(r.widthWorld).toBeGreaterThan(0);
      expect(r.depthWorld).toBeGreaterThan(0);
    }

    const pinPt = mapFloorplanMetersToCutawayWorld(unit, [4.0, 5.0], 28);
    expect(pinPt.y).toBeGreaterThan(floorToWorldY(28));
    expect(Math.abs(pinPt.x)).toBeLessThan(TOWER_WORLD_WIDTH);
    expect(Math.abs(pinPt.z)).toBeLessThan(TOWER_WORLD_DEPTH);
    expect(computeFloorElevationM(28)).toBeGreaterThan(computeFloorElevationM(14));
  });

  it('animates Metro Line-1 3-car train, 3 Saigon River yachts with wake headings, and Ba Son traffic', () => {
    const metro = computeMetroTrainTelemetry(6.5);
    expect(metro.cars).toHaveLength(3);
    expect(evaluateMetroViaductPoint(-1).x).toBeLessThan(evaluateMetroViaductPoint(1).x);

    const yachts = computeRiverYachtPoses(12.0);
    expect(yachts).toHaveLength(3);
    for (const y of yachts) {
      expect(y.wakeStrength).toBeGreaterThan(0.5);
      expect(Number.isFinite(y.wakeHeadingRad)).toBe(true);
    }

    const traffic = computeBaSonTrafficPoses(5.0, LANDMARK_ANCHORS.BASON.worldTarget, 0.42, 12);
    expect(traffic).toHaveLength(12);
    expect(traffic.filter((t) => t.isTaillight).length).toBe(6);
    expect(SKYLINE_OBSTACLES.length).toBeGreaterThanOrEqual(20);
  });
});

describe('Procedural ArchViz Geometries, Custom GLSL Shaders, PBR Foundry & Disposal', () => {
  it('builds high-detail non-primitive ArchViz geometries exceeding 15,000 combined triangles & disposes cleanly', () => {
    const registry = new DisposableRegistry();
    const slab = registry.track(createBeveledSlabGeometry(5.6, 4.4, 0.14, 0.72));
    const bal = registry.track(createPerimeterBalustradeGeometry(5.8, 4.6, 0.24, 0.7));
    const fin = registry.track(createFlutedBronzeFinGeometry(0.11, 6.0, 0.16));
    const arch = registry.track(createCrownPortalArchGeometry(4.85, 2.15, 0.34, 0.44));
    const palm = createRoyalPalmGeometries();
    const rain = createSaigonRainTreeGeometries();
    const yacht = createSculptedRiverYachtGeometries();
    const bason = registry.track(createBaSonWishbonePylonGeometry());
    const bitexco = createBitexcoLotusGeometries(20.0);
    const metro = createMetroInfrastructureGeometries([
      new THREE.Vector3(-40, 3.35, 14),
      new THREE.Vector3(0, 3.35, 10.6),
      new THREE.Vector3(40, 3.35, 7),
    ]);
    const skyTypes = createDistrictSkyscraperTypologies();
    const furniture = createCutawayFurnitureKit();

    registry.trackMany([
      palm.trunkGeo,
      palm.frondsGeo,
      rain.trunkGeo,
      rain.canopyGeo,
      yacht.hullGeo,
      yacht.deckGeo,
      yacht.cabinGlassGeo,
      yacht.cabinRoofGeo,
      bitexco.bodyGeo,
      bitexco.helipadGeo,
      bitexco.trussGeo,
      metro.viaductGirderGeo,
      metro.yPierGeo,
      metro.stationCanopyRibsGeo,
      metro.stationGlassVaultGeo,
      metro.trainBodyGeo,
      metro.trainNoseBodyGeo,
      ...skyTypes,
      furniture.sofaGeo,
      furniture.bedGeo,
      furniture.islandGeo,
      furniture.diningGeo,
      furniture.loungeChairGeo,
    ]);

    const triCount = (g: THREE.BufferGeometry) => {
      const idx = g.getIndex();
      return idx ? idx.count / 3 : g.getAttribute('position').count / 3;
    };

    // Instanced scene budget: 28 palms + 24 rain trees + 26 slabs + 47 towers + landmarks + metro
    const instancedSceneTris =
      triCount(slab) * 26 +
      triCount(bal) * 25 +
      triCount(fin) * 30 +
      triCount(arch) +
      (triCount(palm.trunkGeo) + triCount(palm.frondsGeo)) * 28 +
      (triCount(rain.trunkGeo) + triCount(rain.canopyGeo)) * 24 +
      triCount(bason) +
      triCount(bitexco.bodyGeo) +
      triCount(metro.viaductGirderGeo) +
      triCount(skyTypes[0]) * 12 +
      triCount(skyTypes[1]) * 12 +
      triCount(skyTypes[2]) * 12 +
      triCount(skyTypes[3]) * 11;

    expect(instancedSceneTris).toBeGreaterThan(25_000);
    expect(registry.count).toBeGreaterThan(25);

    registry.disposeAll();
    expect(registry.count).toBe(0);
  });

  it('initializes all 6 custom GLSL shaders + 6 procedural PBR stacks (22+ textures) & updates uniforms cleanly', () => {
    const registry = new DisposableRegistry();
    const atmo = evaluateDiurnalAtmosphere(17.25, 'vernal');

    const water = registry.track(createWaterFresnelMaterial({ shorelineZ: 7.4 }));
    const sky = registry.track(createAtmosphericSkyMaterial(0.58));
    const parallax = registry.track(createInteriorParallaxMaterial({ gridCols: 6, gridRows: 10 }));
    const cutaway = registry.track(createSectionCutawayMaterial({ cutEnabled: true, cutHeight: 12 }));
    const caustic = registry.track(createCausticWaterMaterial());
    const glowHalo = registry.track(createOpticalGlowBillboardMaterial());
    const blade = registry.track(createHairlineLightBladeMaterial('#F7D27B'));

    updateWaterUniforms(water, atmo, 1.5, [[10, 18, 0.2, 0.9]]);
    updateSkyUniforms(sky, atmo, 1.5);
    updateInteriorParallaxUniforms(parallax, atmo);
    updateSectionCutawayUniforms(cutaway, 14.2, true);
    updateCausticWaterUniforms(caustic, atmo, 1.5);

    expect(water.userData.tvtCustomShader).toBe('WaterFresnelGLSL');
    expect(sky.userData.tvtCustomShader).toBe('AtmosphericSkyGLSL');
    expect(parallax.userData.tvtCustomShader).toBe('InteriorParallaxGLSL');
    expect(parallax.uniforms.uClipY.value).toBe(1000.0);
    expect(cutaway.userData.tvtCustomShader).toBe('SectionCutawayGLSL');
    expect(caustic.userData.tvtCustomShader).toBe('CausticWaterGLSL');
    expect(glowHalo.uniforms.uGlobalIntensity.value).toBe(1.0);
    expect(blade.uniforms.uOpacity.value).toBeCloseTo(0.92, 2);

    // Procedural PBR Foundry at 128px validates all 6 stacks (map + normal + rough + metal + emissive)
    const trav = createItalianTravertinePbr({ size: 128, registry });
    const bron = createBrushedMetalPbr({ size: 128, preset: 'fluted-bronze', registry });
    const obsi = createBrushedMetalPbr({ size: 128, preset: 'anodized-obsidian', registry });
    const conc = createArchitecturalConcretePbr({ size: 128, registry });
    const oak = createArchitecturalWoodPbr({ size: 128, preset: 'smoked-oak', registry });
    const curt = createCurtainWallMullionPbr({ size: 128, includeEmissive: true, registry });

    expect(trav.normalMap).toBeInstanceOf(THREE.DataTexture);
    expect(bron.metalnessMap).toBeInstanceOf(THREE.DataTexture);
    expect(obsi.roughnessMap).toBeInstanceOf(THREE.DataTexture);
    expect(conc.map).toBeInstanceOf(THREE.DataTexture);
    expect(oak.normalMap).toBeInstanceOf(THREE.DataTexture);
    expect(curt.emissiveMap).toBeInstanceOf(THREE.DataTexture);
    expect(registry.textureCount).toBeGreaterThanOrEqual(20);

    // Staging palettes & Dual-Tier GPU/SwiftShader command-buffer pacing profile
    expect(Object.keys(KINETIX_STAGING_PALETTES)).toHaveLength(4);
    expect(getStagingPalette('japandi').id).toBe('japandi');
    expect(getStagingPalette('unknown-fallback').id).toBe('quiet-luxury');
    const swiftProfile = detectRenderTier(null);
    expect(swiftProfile.tier).toBe('balanced-swiftshader');
    expect(swiftProfile.minFrameIntervalMs).toBeGreaterThanOrEqual(110);
    expect(swiftProfile.maxDpr).toBeLessThanOrEqual(0.85);
    expect(swiftProfile.enableBloom).toBe(false);

    registry.disposeAll();
    expect(registry.textureCount).toBe(0);
    expect(registry.count).toBe(0);
  }, 15_000);
});
