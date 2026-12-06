/**
 * Kinetix PropTech v6.0 — 5-Tier Sculpted Foster+Partners / Mir.no ArchViz Tower Builder
 * Tiers:
 *  - T0 (G–F03): Stepped Italian Travertine Podium, warm glowing double-height lobby,
 *                cantilevered fluted-bronze porte-cochere, granite quay stairs, CausticWaterGLSL reflection pool
 *  - T1 (F04–F13): Chamfered beveled floorplates, planar InteriorParallaxGLSL curtain walls +
 *                  physically recessed curved corner loggia balconies (zero UV distortion!), instanced fluted bronze fins
 *  - T2 (F14–F15): Carved double-height botanical sky-garden notch w/ 8 fluted megacolumns, smoked-oak soffit & sky-trees
 *  - T3 (F15–F23): Tapered mid-tower w/ stepped West solar brise-soleil louvre fins
 *  - T4 (F24–F28): Level-24 setback sky-villa terrace + F27–F28 Obsidian Penthouse crown,
 *                  rooftop CausticWaterGLSL infinity pool & illuminated arched bronze portal
 * Plus 36 addressable unit interior bays, hairline cornice blades, #1/#2/#3 compare markers,
 * and 1-draw-call InstancedMesh invisible raycast hit-boxes.
 */
import * as THREE from 'three';
import type {
  ActiveEscrowHold,
  OverlayMode,
  ResidenceUnit36,
} from '../types/studioContract';
import {
  floorToWorldY,
  getFloorFootprintScale,
} from '../data/residences36';
import {
  TOWER_CROWN_ROOF_Y,
  TOWER_WORLD_DEPTH,
  TOWER_WORLD_WIDTH,
  computeUnit3DBayPlacement,
  evaluateUnitInteriorOverlay,
  resolveUnitEffectiveStatus,
  type Unit3DBayPlacement,
} from '../engines/skyTower3dEngine';
import type { SaigonAtmosphereState } from '../engines/saigonAtmosphereEngine';
import type { DiurnalAtmosphereState } from './proceduralPmrem';
import {
  DisposableRegistry,
  type PbrTextureStack,
} from './proceduralPbrFoundry';
import {
  createCausticWaterMaterial,
  createInteriorParallaxMaterial,
  updateCausticWaterUniforms,
  updateInteriorParallaxUniforms,
} from './glslShaderLibrary';
import {
  createBeveledSlabGeometry,
  createCrownPortalArchGeometry,
  createFlutedBronzeFinGeometry,
  createSaigonRainTreeGeometries,
  createSculptedWaveBalustradeGeometry,
  createSculptedWaveSlabGeometry,
  createSkyGardenFoliageClusterGeometry,
} from './kinetixArchGeometry';
import { createHairlineLightBladeMaterial } from './kinetixOpticalGlow';

export interface TowerMaterialPalette {
  travertine: PbrTextureStack;
  bronze: PbrTextureStack;
  obsidianMetal: PbrTextureStack;
  concrete: PbrTextureStack;
  smokedOak: PbrTextureStack;
  curtainWall: PbrTextureStack;
}

export interface KinetixTowerController {
  readonly group: THREE.Group;
  readonly hitInstancedMesh: THREE.InstancedMesh;
  readonly placements: readonly Unit3DBayPlacement[];
  readonly placementById: ReadonlyMap<string, Unit3DBayPlacement>;
  readonly opticalHaloAnchors: ReadonlyArray<{
    position: [number, number, number];
    scale: number;
    colorHex: string;
  }>;
  updateAtmosphere(
    kitAtmo: DiurnalAtmosphereState,
    saigonAtmo: SaigonAtmosphereState,
    timeSec: number
  ): void;
  updateUnitStates(params: {
    residences: readonly ResidenceUnit36[];
    selectedUnitId: string;
    hoveredUnitId: string | null;
    filteredUnitIds: ReadonlySet<string>;
    comparisonUnitIds: readonly string[];
    highlightCompareIn3D: boolean;
    reservedUnitIds: Readonly<Record<string, ActiveEscrowHold>>;
    overlayMode: OverlayMode;
    atmosphere: SaigonAtmosphereState;
    timeSec: number;
    scratchMatrix: THREE.Matrix4;
    scratchColor: THREE.Color;
    scratchVecA: THREE.Vector3;
    scratchVecB: THREE.Vector3;
    scratchQuat: THREE.Quaternion;
  }): void;
  setCutawayClip(cutHeightWorldY: number | null): void;
}

export function buildKinetixTower(
  residences: readonly ResidenceUnit36[],
  materials: TowerMaterialPalette,
  registry: DisposableRegistry
): KinetixTowerController {
  const group = new THREE.Group();
  group.name = 'kinetix-5tier-tower';

  const clipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1000);
  const clippedMaterials: THREE.Material[] = [];
  const parallaxMaterials: THREE.ShaderMaterial[] = [];
  const causticMaterials: THREE.ShaderMaterial[] = [];

  const registerClipped = <T extends THREE.Material>(m: T): T => {
    // Always keep 1 clipping plane bound (constant=1000 when inactive) so Three.js NEVER recompiles
    // 12 PBR shaders on SwiftShader when toggling Cutaway <-> Aerial / Balcony POV!
    m.clippingPlanes = [clipPlane];
    clippedMaterials.push(m);
    registry.track(m);
    return m;
  };

  // Shared museum-grade sunlit PBR Materials (pearl-ivory travertine, brushed champagne-titanium, azure Low-E glass)
  const travertineMat = registerClipped(
    new THREE.MeshStandardMaterial({
      color: 0xfbf7f0,
      map: materials.travertine.map,
      normalMap: materials.travertine.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughnessMap: materials.travertine.roughnessMap,
      roughness: 0.46,
      metalness: 0.06,
      envMapIntensity: 1.15,
    })
  );

  const warmPlinthStoneMat = registerClipped(
    new THREE.MeshStandardMaterial({
      color: 0xf1e8da,
      map: materials.travertine.map,
      normalMap: materials.travertine.normalMap,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughnessMap: materials.travertine.roughnessMap,
      roughness: 0.54,
      metalness: 0.06,
      envMapIntensity: 1.1,
    })
  );

  const flutedBronzeMat = registerClipped(
    new THREE.MeshStandardMaterial({
      color: 0xf2e7d2,
      map: materials.bronze.map,
      normalMap: materials.bronze.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughnessMap: materials.bronze.roughnessMap,
      metalnessMap: materials.bronze.metalnessMap,
      roughness: 0.20,
      metalness: 0.88,
      envMapIntensity: 1.55,
    })
  );

  const obsidianBronzeMat = registerClipped(
    new THREE.MeshStandardMaterial({
      color: 0x62738a,
      map: materials.obsidianMetal.map,
      normalMap: materials.obsidianMetal.normalMap,
      roughnessMap: materials.obsidianMetal.roughnessMap,
      metalnessMap: materials.obsidianMetal.metalnessMap,
      roughness: 0.22,
      metalness: 0.86,
      envMapIntensity: 1.55,
    })
  );

  const smokedOakMat = registerClipped(
    new THREE.MeshStandardMaterial({
      color: 0xc99662,
      map: materials.smokedOak.map,
      normalMap: materials.smokedOak.normalMap,
      roughnessMap: materials.smokedOak.roughnessMap,
      roughness: 0.52,
      metalness: 0.04,
    })
  );

  const cornerLoggiaGlassMat = registerClipped(
    new THREE.MeshStandardMaterial({
      color: 0x9bd7fa,
      normalMap: materials.curtainWall.normalMap,
      normalScale: new THREE.Vector2(0.14, 0.14),
      roughnessMap: materials.curtainWall.roughnessMap,
      roughness: 0.07,
      metalness: 0.28,
      envMapIntensity: 1.85,
      transparent: true,
      opacity: 0.44,
    })
  );

  const recessedCoreGlassMat = registerClipped(
    new THREE.MeshStandardMaterial({
      color: 0x5288b5,
      map: materials.curtainWall.map,
      normalMap: materials.curtainWall.normalMap,
      roughnessMap: materials.curtainWall.roughnessMap,
      emissiveMap: materials.curtainWall.emissiveMap,
      emissive: new THREE.Color('#FFCA80'),
      emissiveIntensity: 0.18,
      roughness: 0.10,
      metalness: 0.52,
      envMapIntensity: 1.75,
    })
  );

  const warmLobbyGlassMat = registerClipped(
    new THREE.MeshStandardMaterial({
      color: 0xdff2ff,
      emissive: new THREE.Color('#FFCA78'),
      emissiveIntensity: 0.32,
      roughness: 0.10,
      metalness: 0.34,
      envMapIntensity: 1.65,
      transparent: true,
      opacity: 0.90,
    })
  );

  const warmCoveLedMat = registerClipped(
    new THREE.MeshStandardMaterial({
      color: 0xfff5db,
      emissive: new THREE.Color('#FFD98A'),
      emissiveIntensity: 1.55,
      roughness: 0.18,
      toneMapped: false,
    })
  );

  const poolCopingMat = registerClipped(
    new THREE.MeshStandardMaterial({
      color: 0x2c3746,
      map: materials.concrete.map,
      normalMap: materials.concrete.normalMap,
      roughnessMap: materials.concrete.roughnessMap,
      roughness: 0.36,
      metalness: 0.18,
    })
  );

  const skyFoliageMat = registerClipped(
    new THREE.MeshStandardMaterial({
      color: 0x358249,
      vertexColors: true,
      roughness: 0.68,
      metalness: 0.02,
    })
  );

  const skyTrunkMat = registerClipped(
    new THREE.MeshStandardMaterial({
      color: 0x765f48,
      roughness: 0.86,
    })
  );

  // =========================================================================
  // TIER T0 (G–F03): STEPPED TRAVERTINE PODIUM, GLOWING LOBBY & CAUSTIC POOL
  // =========================================================================
  const t0BaseGeo = registry.track(createBeveledSlabGeometry(13.2, 10.2, 0.92, 1.35, 0.06));
  const t0Base = new THREE.Mesh(t0BaseGeo, warmPlinthStoneMat);
  t0Base.position.set(0, 0.46, 0.45);
  t0Base.castShadow = true;
  t0Base.receiveShadow = true;
  group.add(t0Base);

  const t0MidGeo = registry.track(createBeveledSlabGeometry(10.6, 8.2, 0.78, 1.15, 0.05));
  const t0Mid = new THREE.Mesh(t0MidGeo, travertineMat);
  t0Mid.position.set(0, 1.31, 0.25);
  t0Mid.castShadow = true;
  t0Mid.receiveShadow = true;
  group.add(t0Mid);

  const podiumTopY = floorToWorldY(4); // 2.667
  const t0CrownDeckGeo = registry.track(createBeveledSlabGeometry(8.6, 6.8, 0.34, 0.95, 0.04));
  const t0CrownDeck = new THREE.Mesh(t0CrownDeckGeo, travertineMat);
  t0CrownDeck.position.set(0, podiumTopY - 0.17, 0);
  t0CrownDeck.castShadow = true;
  t0CrownDeck.receiveShadow = true;
  group.add(t0CrownDeck);

  // Warm double-height recessed glazed arrival lobby atrium + coffered bronze ceiling
  const lobbyGlassGeo = registry.track(createBeveledSlabGeometry(7.2, 5.6, 1.72, 0.72, 0.02));
  const lobbyGlass = new THREE.Mesh(lobbyGlassGeo, warmLobbyGlassMat);
  lobbyGlass.position.set(0, 1.62, 0.15);
  group.add(lobbyGlass);

  // Exposed fluted travertine colonnade framing the double-height lobby
  const lobbyColGeo = registry.track(new THREE.CylinderGeometry(0.14, 0.17, 1.84, 12));
  const lobbyCols = new THREE.InstancedMesh(lobbyColGeo, travertineMat, 10);
  lobbyCols.castShadow = true;
  lobbyCols.receiveShadow = true;
  const tmpMat = new THREE.Matrix4();
  const lobbyColCoords: Array<[number, number]> = [
    [-3.85, 3.15],
    [-1.95, 3.15],
    [0.0, 3.15],
    [1.95, 3.15],
    [3.85, 3.15],
    [-3.85, -2.95],
    [-1.95, -2.95],
    [0.0, -2.95],
    [1.95, -2.95],
    [3.85, -2.95],
  ];
  lobbyColCoords.forEach(([cx, cz], idx) => {
    tmpMat.makeTranslation(cx, 1.62, cz);
    lobbyCols.setMatrixAt(idx, tmpMat);
  });
  lobbyCols.instanceMatrix.needsUpdate = true;
  group.add(lobbyCols);

  // Cantilevered fluted-bronze porte-cochere canopy + recessed warm architectural LED soffit strip
  const porteGeo = registry.track(createBeveledSlabGeometry(6.6, 2.85, 0.24, 0.42, 0.035));
  const porteCochere = new THREE.Mesh(porteGeo, flutedBronzeMat);
  porteCochere.position.set(0, 2.28, 4.15);
  porteCochere.castShadow = true;
  porteCochere.receiveShadow = true;
  group.add(porteCochere);

  const porteLedGeo = registry.track(new THREE.BoxGeometry(5.9, 0.055, 2.2));
  const porteLed = new THREE.Mesh(porteLedGeo, warmCoveLedMat);
  porteLed.position.set(0, 2.13, 4.15);
  group.add(porteLed);

  // Elevated Riverfront Podium Shimmering Turquoise Infinity Sky-Pool + Cascading Glass Weir
  const podiumPoolDeckGeo = registry.track(createSculptedWaveSlabGeometry(12.2, 3.85, 0.36, 0.65, 0.42, 0.12, 0.035));
  const podiumPoolDeck = new THREE.Mesh(podiumPoolDeckGeo, travertineMat);
  podiumPoolDeck.position.set(0, 1.08, 4.95);
  podiumPoolDeck.castShadow = true;
  podiumPoolDeck.receiveShadow = true;
  group.add(podiumPoolDeck);

  // Warm sunlit teak poolside lounge terrace flanking the elevated infinity pool
  const teakDeckGeo = registry.track(createBeveledSlabGeometry(13.0, 2.25, 0.10, 0.42, 0.02));
  const teakDeck = new THREE.Mesh(teakDeckGeo, smokedOakMat);
  teakDeck.position.set(0, 1.24, 3.65);
  teakDeck.receiveShadow = true;
  group.add(teakDeck);

  const podiumCausticMat = createCausticWaterMaterial({
    scale: 1.45,
    poolDeepHex: '#006E9C',
    poolShallowHex: '#18CBE3',
    causticColorHex: '#E6FDFF',
    causticIntensity: 1.85,
  });
  registry.track(podiumCausticMat);
  causticMaterials.push(podiumCausticMat);

  // Upper cantilevered turquoise infinity lap pool right on the podium riverfront terrace!
  const podiumPoolGeo = registry.track(new THREE.PlaneGeometry(10.8, 2.75, 16, 8));
  podiumPoolGeo.rotateX(-Math.PI / 2);
  const podiumPool = new THREE.Mesh(podiumPoolGeo, podiumCausticMat);
  podiumPool.position.set(0, 1.29, 5.18);
  group.add(podiumPool);

  // Luminous turquoise glass infinity weir edge & waterfall curtain spilling into lower reflection basin
  const podiumWeirMat = registerClipped(
    new THREE.MeshStandardMaterial({
      color: 0x38d9f5,
      emissive: new THREE.Color('#22C8E8'),
      emissiveIntensity: 0.72,
      roughness: 0.10,
      metalness: 0.18,
      transparent: true,
      opacity: 0.88,
    })
  );
  const podiumWeirEdge = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(10.85, 0.84, 0.14)),
    podiumWeirMat
  );
  podiumWeirEdge.position.set(0, 0.86, 6.56);
  group.add(podiumWeirEdge);

  // Lower tranquil boardwalk-level reflection basin catching the infinity cascade
  const basinFrameGeo = registry.track(createBeveledSlabGeometry(12.6, 2.15, 0.26, 0.42, 0.03));
  const basinFrame = new THREE.Mesh(basinFrameGeo, warmPlinthStoneMat);
  basinFrame.position.set(0, 0.15, 6.85);
  basinFrame.receiveShadow = true;
  group.add(basinFrame);

  const lowerPoolGeo = registry.track(new THREE.PlaneGeometry(11.6, 1.42, 14, 4));
  lowerPoolGeo.rotateX(-Math.PI / 2);
  const lowerPool = new THREE.Mesh(lowerPoolGeo, podiumCausticMat);
  lowerPool.position.set(0, 0.305, 6.92);
  group.add(lowerPool);

  // Stepped white-travertine riverfront amphitheater stairs flanking the reflection pool
  for (let st = 0; st < 3; st += 1) {
    const stepGeo = registry.track(new THREE.BoxGeometry(14.8 - st * 0.45, 0.15, 0.48));
    const stepMesh = new THREE.Mesh(stepGeo, travertineMat);
    stepMesh.position.set(0, 0.08 + st * 0.15, 7.62 - st * 0.32);
    stepMesh.receiveShadow = true;
    group.add(stepMesh);
  }

  // =========================================================================
  // HELPER: MOUNT PLANAR INTERIOR-PARALLAX CURTAIN WALLS + RECESSED CORNER LOGGIAS
  // (Eliminates curved-corner UV stretching completely!)
  // =========================================================================
  const mountSculptedShaftTier = (cfg: {
    yBottom: number;
    yTop: number;
    scale: number;
    floorCount: number;
    seed: number;
    occupancy: number;
    mullionHex: string;
  }) => {
    const h = cfg.yTop - cfg.yBottom;
    const midY = (cfg.yBottom + cfg.yTop) / 2;
    const w = TOWER_WORLD_WIDTH * cfg.scale;
    const d = TOWER_WORLD_DEPTH * cfg.scale;
    const cornerCut = 0.72 * cfg.scale;

    // Inset recessed dark-bronze corner core backing (creates true physical depth behind open corner loggias)
    const coreGeo = registry.track(
      createBeveledSlabGeometry(w - 0.52, d - 0.52, h - 0.06, 0.56 * cfg.scale, 0.02)
    );
    const coreMesh = new THREE.Mesh(coreGeo, recessedCoreGlassMat);
    coreMesh.position.set(0, midY, 0);
    coreMesh.castShadow = true;
    coreMesh.receiveShadow = true;
    group.add(coreMesh);

    // 4 Planar InteriorParallaxGLSL Facades (N/S and E/W between corner loggias => zero UV stretch!)
    const nsMat = createInteriorParallaxMaterial({
      gridCols: 6,
      gridRows: Math.max(2, cfg.floorCount),
      roomDepth: 0.72,
      seed: cfg.seed,
      occupancyRatio: cfg.occupancy,
      mullionWidth: 0.044,
      transomWidth: 0.042,
      mullionColorHex: cfg.mullionHex,
    });
    registry.track(nsMat);
    parallaxMaterials.push(nsMat);

    const ewMat = createInteriorParallaxMaterial({
      gridCols: 4,
      gridRows: Math.max(2, cfg.floorCount),
      roomDepth: 0.72,
      seed: cfg.seed + 31,
      occupancyRatio: cfg.occupancy,
      mullionWidth: 0.048,
      transomWidth: 0.042,
      mullionColorHex: cfg.mullionHex,
    });
    registry.track(ewMat);
    parallaxMaterials.push(ewMat);

    const nsW = Math.max(1.2, w - cornerCut * 2);
    const ewW = Math.max(1.0, d - cornerCut * 2);

    const southGeo = registry.track(new THREE.PlaneGeometry(nsW, h));
    const southMesh = new THREE.Mesh(southGeo, nsMat);
    southMesh.position.set(0, midY, d / 2 - 0.06);
    group.add(southMesh);

    const northGeo = registry.track(new THREE.PlaneGeometry(nsW, h));
    const northMesh = new THREE.Mesh(northGeo, nsMat);
    northMesh.position.set(0, midY, -(d / 2 - 0.06));
    northMesh.rotation.y = Math.PI;
    group.add(northMesh);

    const eastGeo = registry.track(new THREE.PlaneGeometry(ewW, h));
    const eastMesh = new THREE.Mesh(eastGeo, ewMat);
    eastMesh.position.set(w / 2 - 0.06, midY, 0);
    eastMesh.rotation.y = Math.PI / 2;
    group.add(eastMesh);

    const westGeo = registry.track(new THREE.PlaneGeometry(ewW, h));
    const westMesh = new THREE.Mesh(westGeo, ewMat);
    westMesh.position.set(-(w / 2 - 0.06), midY, 0);
    westMesh.rotation.y = -Math.PI / 2;
    group.add(westMesh);
  };

  // =========================================================================
  // TIER T1 (F04–F13): LOWER CURVED-CORNER SHAFT
  // =========================================================================
  const yF04 = floorToWorldY(4);
  const yF12 = floorToWorldY(12);
  const yF14 = floorToWorldY(14);
  const yF15 = floorToWorldY(15);
  const yF20 = floorToWorldY(20);
  const yF24 = floorToWorldY(24);
  const yF27 = floorToWorldY(27);

  mountSculptedShaftTier({
    yBottom: yF04,
    yTop: yF14,
    scale: 1.0,
    floorCount: 10,
    seed: 108,
    occupancy: 0.72,
    mullionHex: '#4A5E75',
  });

  // =========================================================================
  // TIER T2 (F14): CARVED DOUBLE-HEIGHT BOTANICAL SKY-GARDEN NOTCH
  // =========================================================================
  const notchH = yF15 - yF14; // ~1.111 world units (6.0m double-height!)
  // Deeply recessed inner glass pavilion (0.68 scale) leaving genuine carved 2-story terrace void!
  const skyCoreW = TOWER_WORLD_WIDTH * 0.68;
  const skyCoreD = TOWER_WORLD_DEPTH * 0.66;
  const skyPavilionMat = createInteriorParallaxMaterial({
    gridCols: 4,
    gridRows: 1,
    roomDepth: 0.85,
    seed: 414,
    occupancyRatio: 0.94,
    mullionWidth: 0.04,
    transomWidth: 0.035,
    mullionColorHex: '#50647A',
  });
  registry.track(skyPavilionMat);
  parallaxMaterials.push(skyPavilionMat);

  const skyPavGeo = registry.track(new THREE.BoxGeometry(skyCoreW, notchH - 0.14, skyCoreD));
  const skyPavMesh = new THREE.Mesh(skyPavGeo, skyPavilionMat);
  skyPavMesh.position.set(0, yF14 + notchH / 2, 0);
  group.add(skyPavMesh);

  // Slatted smoked-oak timber soffit lining the underside of F15 above the sky-garden notch
  const skySoffitGeo = registry.track(
    createSculptedWaveSlabGeometry(TOWER_WORLD_WIDTH * 0.99, TOWER_WORLD_DEPTH * 0.98, 0.10, 0.72, 0.62, 0.22, 0.02)
  );
  const skySoffit = new THREE.Mesh(skySoffitGeo, smokedOakMat);
  skySoffit.position.set(0, yF15 - 0.09, 0);
  group.add(skySoffit);

  // Warm recessed uplight cove band illuminating the sky-garden notch at dusk & night
  const skyGlowRingGeo = registry.track(
    createSculptedWaveBalustradeGeometry(
      TOWER_WORLD_WIDTH * 0.96,
      TOWER_WORLD_DEPTH * 0.96,
      0.06,
      0.70,
      0.58,
      0.20,
      0.06
    )
  );
  const skyGlowRing = new THREE.Mesh(skyGlowRingGeo, warmCoveLedMat);
  skyGlowRing.position.set(0, yF15 - 0.17, 0);
  group.add(skyGlowRing);

  // 8 Tapered Fluted Travertine Structural Megacolumns exposed inside the Level-14 Notch
  const megaColGeo = registry.track(new THREE.CylinderGeometry(0.14, 0.18, notchH - 0.08, 12));
  const megaCols = new THREE.InstancedMesh(megaColGeo, travertineMat, 8);
  megaCols.castShadow = true;
  const mcW = TOWER_WORLD_WIDTH * 0.44;
  const mcD = TOWER_WORLD_DEPTH * 0.43;
  const megaCoords: Array<[number, number]> = [
    [-mcW, mcD],
    [0, mcD],
    [mcW, mcD],
    [mcW, 0],
    [mcW, -mcD],
    [0, -mcD],
    [-mcW, -mcD],
    [-mcW, 0],
  ];
  megaCoords.forEach(([mx, mz], idx) => {
    tmpMat.makeTranslation(mx, yF14 + notchH / 2, mz);
    megaCols.setMatrixAt(idx, tmpMat);
  });
  megaCols.instanceMatrix.needsUpdate = true;
  group.add(megaCols);

  // =========================================================================
  // LUSH MULTI-TIER BOTANICAL SKY-GARDENS AT LEVELS 12, 14, 20 & 28 (INSTANCED!)
  // =========================================================================
  const { trunkGeo: skyTreeTrunkGeo, canopyGeo: skyTreeCanopyGeo } = createSaigonRainTreeGeometries();
  const foliageClusterGeo = createSkyGardenFoliageClusterGeometry();
  registry.trackMany([skyTreeTrunkGeo, skyTreeCanopyGeo, foliageClusterGeo]);

  // Sculpted botanical sky-trees tucked cleanly inside Levels 12, 14, 20 & 28 curved sky-gardens
  const skyTreeSpots: Array<[number, number, number, number]> = [
    // Level 12 cantilevered curved sky-garden terrace corners
    [-2.42, yF12 + 0.08, 2.02, 0.28],
    [2.42, yF12 + 0.08, 2.00, 0.29],
    // Level 14 double-height botanical notch
    [-2.18, yF14 + 0.08, 1.82, 0.34],
    [-0.95, yF14 + 0.08, 2.08, 0.30],
    [0.98, yF14 + 0.08, 2.06, 0.31],
    [2.20, yF14 + 0.08, 1.78, 0.34],
    [-2.12, yF14 + 0.08, -1.52, 0.30],
    [2.10, yF14 + 0.08, -1.52, 0.30],
    [2.42, yF14 + 0.08, 0.35, 0.28],
    [-2.42, yF14 + 0.08, -0.35, 0.28],
    // Level 20 cantilevered curved sky-garden terrace corners
    [-2.24, yF20 + 0.08, 1.92, 0.28],
    [2.26, yF20 + 0.08, 1.90, 0.29],
    [2.40, yF20 + 0.08, 0.42, 0.26],
    // Level 28 crown rooftop sky-garden terrace (flanking infinity pool & cantilevered helipad)
    [-2.08, TOWER_CROWN_ROOF_Y + 0.14, 1.48, 0.30],
    [-2.15, TOWER_CROWN_ROOF_Y + 0.14, -0.35, 0.28],
    [-1.18, TOWER_CROWN_ROOF_Y + 0.14, -1.55, 0.28],
  ];

  const dummy = new THREE.Object3D();
  const skyTrunks = new THREE.InstancedMesh(skyTreeTrunkGeo, skyTrunkMat, skyTreeSpots.length);
  const skyCanopies = new THREE.InstancedMesh(skyTreeCanopyGeo, skyFoliageMat, skyTreeSpots.length);
  skyTreeSpots.forEach(([sx, sy, sz, sc], idx) => {
    dummy.position.set(sx, sy, sz);
    dummy.rotation.set(0, idx * 1.15, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    skyTrunks.setMatrixAt(idx, dummy.matrix);
    skyCanopies.setMatrixAt(idx, dummy.matrix);
  });
  skyTrunks.instanceMatrix.needsUpdate = true;
  skyCanopies.instanceMatrix.needsUpdate = true;
  group.add(skyTrunks, skyCanopies);

  // Lush cascading curved-balcony planter greenery tucked cleanly INSIDE the curved glass balustrades
  // at Levels 12, 14, 20 & 28 (refined botanical accents — zero oversized protruding rings!)
  const skyGardenBands: Array<{ y: number; scale: number; flareZ: number }> = [
    { y: yF12 + 0.08, scale: 1.03, flareZ: 0.50 },
    { y: yF14 + 0.08, scale: 0.96, flareZ: 0.44 },
    { y: yF20 + 0.08, scale: 0.99, flareZ: 0.46 },
    { y: TOWER_CROWN_ROOF_Y + 0.14, scale: 0.88, flareZ: 0.36 },
  ];
  const foliageSpecs: Array<[number, number, number, number, number]> = [];
  for (const band of skyGardenBands) {
    const hw = (TOWER_WORLD_WIDTH * band.scale) / 2;
    const hd = (TOWER_WORLD_DEPTH * band.scale) / 2;
    // Tucked inside curved South riverfront terrace planter trough
    for (let k = -4; k <= 4; k += 1) {
      const frac = k / 4;
      const fx = frac * (hw * 0.90);
      const archZ = hd + band.flareZ * (1 - frac * frac * 0.78);
      foliageSpecs.push([fx, band.y, archZ, 0.56 + (Math.abs(k) % 2) * 0.11, k * 0.85]);
    }
    // East & West lush curved terrace corner accents
    for (const side of [-1, 1]) {
      for (const zf of [-0.35, 0.25, 0.72]) {
        foliageSpecs.push([side * (hw - 0.04), band.y, zf * hd, 0.52, side + zf * 2.1]);
      }
    }
  }
  const skyPlanterGreenery = new THREE.InstancedMesh(
    foliageClusterGeo,
    skyFoliageMat,
    foliageSpecs.length
  );
  foliageSpecs.forEach(([fx, fy, fz, sc, rot], idx) => {
    dummy.position.set(fx, fy, fz);
    dummy.rotation.set(0, rot, 0);
    dummy.scale.set(sc * 1.15, sc * 0.78, sc * 0.95);
    dummy.updateMatrix();
    skyPlanterGreenery.setMatrixAt(idx, dummy.matrix);
  });
  skyPlanterGreenery.instanceMatrix.needsUpdate = true;
  group.add(skyPlanterGreenery);

  // =========================================================================
  // TIER T3 (F15–F23): TAPERED MID-TOWER W/ SCULPTURAL CHAMPAGNE-TITANIUM DIAGRID
  // =========================================================================
  mountSculptedShaftTier({
    yBottom: yF15,
    yTop: yF24,
    scale: 0.95,
    floorCount: 9,
    seed: 215,
    occupancy: 0.76,
    mullionHex: '#465A72',
  });

  const midHalfW = (TOWER_WORLD_WIDTH * 0.95) / 2;
  const midHalfD = (TOWER_WORLD_DEPTH * 0.95) / 2;

  // =========================================================================
  // TIER T4 (F24–F28): SETBACK SKY-VILLA TERRACE + PENTHOUSE CROWN
  // =========================================================================
  mountSculptedShaftTier({
    yBottom: yF24,
    yTop: TOWER_CROWN_ROOF_Y,
    scale: 0.84,
    floorCount: 5,
    seed: 328,
    occupancy: 0.86,
    mullionHex: '#3A4C63',
  });

  // Penthouse F27–F28 Sculpted Brushed-Titanium Corner Framing Piers
  const crownW = TOWER_WORLD_WIDTH * 0.84;
  const crownD = TOWER_WORLD_DEPTH * 0.84;
  const phH = TOWER_CROWN_ROOF_Y - yF27;
  const phPierGeo = registry.track(createFlutedBronzeFinGeometry(0.14, phH + 0.24, 0.16));
  const phPiers = new THREE.InstancedMesh(phPierGeo, obsidianBronzeMat, 8);
  const phCoords: Array<[number, number]> = [
    [-crownW / 2 - 0.04, crownD / 2 + 0.04],
    [crownW / 2 + 0.04, crownD / 2 + 0.04],
    [-crownW / 2 - 0.04, -crownD / 2 - 0.04],
    [crownW / 2 + 0.04, -crownD / 2 - 0.04],
    [0, crownD / 2 + 0.06],
    [0, -crownD / 2 - 0.06],
    [crownW / 2 + 0.06, 0],
    [-crownW / 2 - 0.06, 0],
  ];
  phCoords.forEach(([px, pz], idx) => {
    tmpMat.makeTranslation(px, yF27 + phH / 2, pz);
    phPiers.setMatrixAt(idx, tmpMat);
  });
  phPiers.instanceMatrix.needsUpdate = true;
  group.add(phPiers);

  // =========================================================================
  // SWEEPING ZAHA HADID CANTILEVERED CURVED WAVE SLABS + GLASS BALUSTRADES + TITANIUM HANDRAILS
  // Expressive cantilevered sky-garden terraces at Levels 12, 14, 20, 24 & 28!
  // =========================================================================
  const unitSlabGeo = registry.track(
    createSculptedWaveSlabGeometry(TOWER_WORLD_WIDTH + 0.42, TOWER_WORLD_DEPTH + 0.40, 0.135, 0.78, 0.62, 0.24, 0.028)
  );
  const unitBalustradeGeo = registry.track(
    createSculptedWaveBalustradeGeometry(
      TOWER_WORLD_WIDTH + 0.30,
      TOWER_WORLD_DEPTH + 0.28,
      0.24,
      0.75,
      0.58,
      0.21,
      0.042
    )
  );
  const unitHandrailGeo = registry.track(
    createSculptedWaveBalustradeGeometry(
      TOWER_WORLD_WIDTH + 0.33,
      TOWER_WORLD_DEPTH + 0.31,
      0.036,
      0.76,
      0.59,
      0.22,
      0.056
    )
  );

  const floorNumbers: number[] = [];
  for (let f = 4; f <= 28; f += 1) {
    floorNumbers.push(f);
  }
  const slabInstanced = new THREE.InstancedMesh(unitSlabGeo, travertineMat, floorNumbers.length + 1);
  slabInstanced.castShadow = true;
  slabInstanced.receiveShadow = true;

  const balustradeInstanced = new THREE.InstancedMesh(
    unitBalustradeGeo,
    cornerLoggiaGlassMat,
    floorNumbers.length
  );
  const handrailInstanced = new THREE.InstancedMesh(
    unitHandrailGeo,
    flutedBronzeMat,
    floorNumbers.length
  );

  floorNumbers.forEach((f, idx) => {
    const y = floorToWorldY(f);
    const baseScale = getFloorFootprintScale(f);
    // Subtle organic wave undulation across floors + dramatic cantilevered curved sky-gardens at F12, F14, F20, F24, F28!
    const organicWave = 1.0 + Math.sin((f - 4) * 0.55) * 0.032;
    const skyGardenBoost =
      f === 12
        ? 1.15
        : f === 14
          ? 1.16
          : f === 20
            ? 1.16
            : f === 24
              ? 1.14
              : f === 28
                ? 1.16
                : organicWave;
    const sx = baseScale * skyGardenBoost;
    const sz = baseScale * (f === 12 || f === 14 || f === 20 || f === 28 ? skyGardenBoost * 1.04 : skyGardenBoost);
    const sy = f === 12 || f === 14 || f === 20 || f === 24 || f === 28 ? 1.55 : 1.0;

    dummy.position.set(0, y, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    slabInstanced.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(0, y + 0.06, 0);
    dummy.scale.set(sx, 1.0, sz);
    dummy.updateMatrix();
    balustradeInstanced.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(0, y + 0.30, 0);
    dummy.scale.set(sx, 1.0, sz);
    dummy.updateMatrix();
    handrailInstanced.setMatrixAt(idx, dummy.matrix);
  });

  // Expressive cantilevered Level-28 rooftop crown sky-terrace cap (index = floorNumbers.length)
  dummy.position.set(0, TOWER_CROWN_ROOF_Y, 0);
  dummy.rotation.set(0, 0, 0);
  dummy.scale.set(1.01, 1.75, 1.05);
  dummy.updateMatrix();
  slabInstanced.setMatrixAt(floorNumbers.length, dummy.matrix);

  slabInstanced.instanceMatrix.needsUpdate = true;
  balustradeInstanced.instanceMatrix.needsUpdate = true;
  handrailInstanced.instanceMatrix.needsUpdate = true;
  group.add(slabInstanced, balustradeInstanced, handrailInstanced);

  // =========================================================================
  // BRUSHED CHAMPAGNE-TITANIUM VERTICAL FINS & ARCHITECTURAL DIAGRID EXOSKELETON
  // (Single InstancedMesh draw call across T1, T3 & T4!)
  // =========================================================================
  const finUnitGeo = registry.track(createFlutedBronzeFinGeometry(0.10, 1.0, 0.14));
  const finSpecs: Array<{ pos: [number, number, number]; dir: [number, number, number]; len: number }> = [];
  const pushSegment = (a: [number, number, number], b: [number, number, number]) => {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const dz = b[2] - a[2];
    const len = Math.hypot(dx, dy, dz);
    if (len < 0.05) return;
    finSpecs.push({
      pos: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
      dir: [dx / len, dy / len, dz / len],
      len,
    });
  };

  // Vertical slender champagne-titanium architectural fins on T1, T3, T4
  const addVerticalFaceFins = (y0: number, y1: number, hw: number, hd: number) => {
    for (const fx of [-hw * 0.72, -hw * 0.36, 0, hw * 0.36, hw * 0.72]) {
      pushSegment([fx, y0, hd + 0.08], [fx, y1, hd + 0.08]);
      pushSegment([fx, y0, -(hd + 0.08)], [fx, y1, -(hd + 0.08)]);
    }
    for (const fz of [-hd * 0.56, 0, hd * 0.56]) {
      pushSegment([hw + 0.08, y0, fz], [hw + 0.08, y1, fz]);
      pushSegment([-(hw + 0.08), y0, fz], [-(hw + 0.08), y1, fz]);
    }
  };
  addVerticalFaceFins(yF04, yF14, TOWER_WORLD_WIDTH / 2, TOWER_WORLD_DEPTH / 2);
  addVerticalFaceFins(yF15, yF24, midHalfW, midHalfD);
  addVerticalFaceFins(yF24, TOWER_CROWN_ROOF_Y, crownW / 2, crownD / 2);

  // Sculptural intersecting Foster+Partners Champagne-Titanium Diagrid X-Bracing on South, East & West facades!
  const addDiagridTier = (y0: number, y1: number, hw: number, hd: number, baysY: number) => {
    const stepY = (y1 - y0) / baysY;
    const xs = [-hw * 0.74, -hw * 0.25, hw * 0.25, hw * 0.74];
    for (let by = 0; by < baysY; by += 1) {
      const ya = y0 + by * stepY;
      const yb = ya + stepY;
      // Front (+Z) & Back (-Z) sweeping champagne-titanium diagrid diamonds
      for (let i = 0; i < xs.length - 1; i += 1) {
        const xL = xs[i];
        const xR = xs[i + 1];
        const zFront = hd + 0.14;
        pushSegment([xL, ya, zFront], [xR, yb, zFront]);
        pushSegment([xR, ya, zFront], [xL, yb, zFront]);
        pushSegment([xL, ya, -zFront], [xR, yb, -zFront]);
      }
      // East (+X) & West (-X) sleek diagrid ribs
      const zPts = [-hd * 0.62, 0, hd * 0.62];
      for (let j = 0; j < zPts.length - 1; j += 1) {
        const xSide = hw + 0.13;
        pushSegment([xSide, ya, zPts[j]], [xSide, yb, zPts[j + 1]]);
        pushSegment([xSide, ya, zPts[j + 1]], [xSide, yb, zPts[j]]);
        pushSegment([-xSide, ya, zPts[j]], [-xSide, yb, zPts[j + 1]]);
        pushSegment([-xSide, ya, zPts[j + 1]], [-xSide, yb, zPts[j]]);
      }
    }
  };
  addDiagridTier(yF04, yF14, TOWER_WORLD_WIDTH / 2, TOWER_WORLD_DEPTH / 2, 2);
  addDiagridTier(yF15, yF24, midHalfW, midHalfD, 2);
  addDiagridTier(yF24, TOWER_CROWN_ROOF_Y, crownW / 2, crownD / 2, 1);

  const flutedFinsInstanced = new THREE.InstancedMesh(
    finUnitGeo,
    flutedBronzeMat,
    finSpecs.length
  );
  flutedFinsInstanced.castShadow = true;
  const upVec = new THREE.Vector3(0, 1, 0);
  const segDir = new THREE.Vector3();
  const segQuat = new THREE.Quaternion();
  finSpecs.forEach((spec, idx) => {
    segDir.set(spec.dir[0], spec.dir[1], spec.dir[2]).normalize();
    segQuat.setFromUnitVectors(upVec, segDir);
    dummy.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
    dummy.quaternion.copy(segQuat);
    dummy.scale.set(1, spec.len, 1);
    dummy.updateMatrix();
    flutedFinsInstanced.setMatrixAt(idx, dummy.matrix);
  });
  flutedFinsInstanced.instanceMatrix.needsUpdate = true;
  group.add(flutedFinsInstanced);

  // =========================================================================
  // LEVEL-28 CROWN: CANTILEVERED TURQUOISE INFINITY SKY-POOL, GLOWING ARCH & ILLUMINATED HELIPAD
  // =========================================================================
  const roofPoolDeckGeo = registry.track(createSculptedWaveSlabGeometry(4.95, 2.25, 0.24, 0.42, 0.36, 0.10, 0.03));
  const roofPoolDeck = new THREE.Mesh(roofPoolDeckGeo, poolCopingMat);
  roofPoolDeck.position.set(-0.22, TOWER_CROWN_ROOF_Y + 0.20, 0.96);
  roofPoolDeck.castShadow = true;

  const roofCausticMat = createCausticWaterMaterial({
    scale: 1.75,
    poolDeepHex: '#006896',
    poolShallowHex: '#18CCE6',
    causticColorHex: '#E4FCFF',
    causticIntensity: 1.75,
  });
  registry.track(roofCausticMat);
  causticMaterials.push(roofCausticMat);

  const roofPoolWaterGeo = registry.track(new THREE.PlaneGeometry(4.45, 1.78, 14, 6));
  roofPoolWaterGeo.rotateX(-Math.PI / 2);
  const roofPoolWater = new THREE.Mesh(roofPoolWaterGeo, roofCausticMat);
  roofPoolWater.position.set(-0.22, TOWER_CROWN_ROOF_Y + 0.335, 0.98);

  // Backlit glowing turquoise acrylic glass infinity weir at the front cantilever of the crown pool
  const roofWeirMat = registerClipped(
    new THREE.MeshStandardMaterial({
      color: 0x67e8f9,
      emissive: new THREE.Color('#22D3EE'),
      emissiveIntensity: 1.45,
      roughness: 0.12,
      toneMapped: false,
    })
  );
  const roofWeirGeo = registry.track(new THREE.BoxGeometry(4.52, 0.22, 0.10));
  const roofWeir = new THREE.Mesh(roofWeirGeo, roofWeirMat);
  roofWeir.position.set(-0.22, TOWER_CROWN_ROOF_Y + 0.25, 1.94);

  // Sculpted Twin-Ribbon Illuminated Champagne-Titanium Crown Arch (Zaha Hadid signature silhouette!)
  const portalArchGeo = registry.track(createCrownPortalArchGeometry(5.15, 2.35, 0.22, 0.34));
  const portalArch = new THREE.Mesh(portalArchGeo, flutedBronzeMat);
  portalArch.position.set(0, TOWER_CROWN_ROOF_Y + 0.14, -0.45);
  portalArch.castShadow = true;

  const portalSecondaryGeo = registry.track(createCrownPortalArchGeometry(4.35, 1.92, 0.14, 0.24));
  const portalSecondary = new THREE.Mesh(portalSecondaryGeo, flutedBronzeMat);
  portalSecondary.position.set(0, TOWER_CROWN_ROOF_Y + 0.14, 0.18);
  portalSecondary.rotation.x = 0.12;
  portalSecondary.castShadow = true;

  const portalGlowGeo = registry.track(createCrownPortalArchGeometry(4.82, 2.16, 0.08, 0.16));
  const portalGlow = new THREE.Mesh(portalGlowGeo, warmCoveLedMat);
  portalGlow.position.set(0, TOWER_CROWN_ROOF_Y + 0.14, -0.45);

  // Illuminated Cantilevered Circular Rooftop Helipad protruding gracefully on East-SE Crown Wing!
  const helipadGroup = new THREE.Group();
  helipadGroup.position.set(2.92, TOWER_CROWN_ROOF_Y + 0.48, 0.35);

  const heliPadBase = new THREE.Mesh(
    registry.track(new THREE.CylinderGeometry(1.24, 1.10, 0.18, 24)),
    poolCopingMat
  );
  heliPadBase.castShadow = true;

  const heliRim = new THREE.Mesh(
    registry.track(new THREE.TorusGeometry(1.22, 0.055, 8, 28)),
    flutedBronzeMat
  );
  heliRim.rotation.x = Math.PI / 2;
  heliRim.position.y = 0.06;

  const heliRingMat = registerClipped(
    new THREE.MeshStandardMaterial({
      color: 0xfff8e6,
      emissive: new THREE.Color('#FFE299'),
      emissiveIntensity: 1.6,
      roughness: 0.2,
      toneMapped: false,
    })
  );
  const heliAimRing = new THREE.Mesh(
    registry.track(new THREE.RingGeometry(0.76, 0.90, 24)),
    heliRingMat
  );
  heliAimRing.rotation.x = -Math.PI / 2;
  heliAimRing.position.y = 0.098;

  // Crisp glowing 'H' helipad emblem (3 thin bars)
  const hBarL = new THREE.Mesh(registry.track(new THREE.BoxGeometry(0.12, 0.02, 0.72)), heliRingMat);
  hBarL.position.set(-0.24, 0.10, 0);
  const hBarR = new THREE.Mesh(registry.track(new THREE.BoxGeometry(0.12, 0.02, 0.72)), heliRingMat);
  hBarR.position.set(0.24, 0.10, 0);
  const hBarC = new THREE.Mesh(registry.track(new THREE.BoxGeometry(0.48, 0.02, 0.12)), heliRingMat);
  hBarC.position.set(0, 0.10, 0);

  // Cantilever champagne-titanium structural under-truss anchoring helipad cleanly to crown shaft
  const heliStrutA = new THREE.Mesh(registry.track(new THREE.CylinderGeometry(0.065, 0.085, 1.95, 8)), flutedBronzeMat);
  heliStrutA.position.set(-0.78, -0.58, 0.30);
  heliStrutA.rotation.z = -0.78;
  const heliStrutB = new THREE.Mesh(registry.track(new THREE.CylinderGeometry(0.065, 0.085, 1.95, 8)), flutedBronzeMat);
  heliStrutB.position.set(-0.78, -0.58, -0.30);
  heliStrutB.rotation.z = -0.78;

  // 8 Perimeter Emerald-Gold Helipad Guide Lights (InstancedMesh)
  const heliLightGeo = registry.track(new THREE.SphereGeometry(0.058, 6, 5));
  const heliLightMat = registerClipped(
    new THREE.MeshBasicMaterial({ color: 0x34d399, toneMapped: false })
  );
  const heliLights = new THREE.InstancedMesh(heliLightGeo, heliLightMat, 8);
  for (let i = 0; i < 8; i += 1) {
    const ang = (i / 8) * Math.PI * 2;
    dummy.position.set(Math.cos(ang) * 1.18, 0.11, Math.sin(ang) * 1.18);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    heliLights.setMatrixAt(i, dummy.matrix);
  }
  heliLights.instanceMatrix.needsUpdate = true;

  helipadGroup.add(heliPadBase, heliRim, heliAimRing, hBarL, hBarR, hBarC, heliStrutA, heliStrutB, heliLights);

  // Slender champagne-titanium lightning/aviation spire + red obstruction beacon
  const spireGeo = registry.track(new THREE.CylinderGeometry(0.022, 0.075, 2.1, 8));
  const spireMesh = new THREE.Mesh(spireGeo, flutedBronzeMat);
  spireMesh.position.set(0, TOWER_CROWN_ROOF_Y + 3.45, -0.45);

  const beaconMat = registerClipped(
    new THREE.MeshStandardMaterial({
      color: 0xff5a5a,
      emissive: new THREE.Color('#FF2A2A'),
      emissiveIntensity: 2.2,
      toneMapped: false,
    })
  );
  const beaconMesh = new THREE.Mesh(registry.track(new THREE.SphereGeometry(0.10, 10, 8)), beaconMat);
  beaconMesh.position.set(0, TOWER_CROWN_ROOF_Y + 4.52, -0.45);

  // Group rooftop crown assembly so Cutaway mode cleanly hides rooftop infinity pool, arch & helipad!
  const rooftopCrownGroup = new THREE.Group();
  rooftopCrownGroup.name = 'kinetix-rooftop-crown';
  rooftopCrownGroup.add(
    roofPoolDeck,
    roofPoolWater,
    roofWeir,
    portalArch,
    portalSecondary,
    portalGlow,
    helipadGroup,
    spireMesh,
    beaconMesh
  );
  group.add(rooftopCrownGroup);

  // =========================================================================
  // 36 ADDRESSABLE UNITS: INTERIOR GLOW BAYS + HAIRLINE CORNICE BLADES + 1-DRAW-CALL HIT-BOXES
  // (ZERO exterior neon bricks!)
  // =========================================================================
  const placements = residences.map((u) => computeUnit3DBayPlacement(u));
  const placementById = new Map<string, Unit3DBayPlacement>(placements.map((p) => [p.unitId, p]));

  // Interior architectural bay volume sitting CLEANLY BEHIND mullions (subtle glow in archviz-pure!)
  const unitBayGeo = registry.track(new THREE.BoxGeometry(1, 1, 1));
  const unitBayMat = registerClipped(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const unitBayInstanced = new THREE.InstancedMesh(unitBayGeo, unitBayMat, residences.length);
  unitBayInstanced.renderOrder = 2;

  const initColor = new THREE.Color('#FFCA82');
  placements.forEach((p, idx) => {
    dummy.position.set(p.bayCenter.x, p.bayCenter.y, p.bayCenter.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(p.baySize[0], p.baySize[1], p.baySize[2]);
    dummy.updateMatrix();
    unitBayInstanced.setMatrixAt(idx, dummy.matrix);
    unitBayInstanced.setColorAt(idx, initColor);
  });
  unitBayInstanced.instanceMatrix.needsUpdate = true;
  if (unitBayInstanced.instanceColor) unitBayInstanced.instanceColor.needsUpdate = true;
  group.add(unitBayInstanced);

  // Generous padded invisible 36-unit raycast hit-boxes in a SINGLE draw call!
  const hitBoxGeo = registry.track(new THREE.BoxGeometry(1, 1, 1));
  const hitBoxMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
    colorWrite: false,
  });
  registry.track(hitBoxMat);
  const hitInstancedMesh = new THREE.InstancedMesh(hitBoxGeo, hitBoxMat, residences.length);
  hitInstancedMesh.name = 'kinetix-36-unit-hitboxes';
  placements.forEach((p, idx) => {
    dummy.position.set(p.hitCenter.x, p.hitCenter.y, p.hitCenter.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(p.hitSize[0], p.hitSize[1], p.hitSize[2]);
    dummy.updateMatrix();
    hitInstancedMesh.setMatrixAt(idx, dummy.matrix);
  });
  hitInstancedMesh.instanceMatrix.needsUpdate = true;
  hitInstancedMesh.computeBoundingSphere();
  group.add(hitInstancedMesh);

  // Champagne-Gold Hairline Cornice Light-Blades (selected + hovered + up to 3 comparison pins)
  const bladeGeo = registry.track(new THREE.BoxGeometry(1, 1, 1));
  const selectedBladeMat = createHairlineLightBladeMaterial('#F7D27B');
  selectedBladeMat.userData.tvtCustomShader = 'HairlineLightBladeGLSL';
  registry.track(selectedBladeMat);
  const selectedBlade = new THREE.Mesh(bladeGeo, selectedBladeMat);
  selectedBlade.renderOrder = 4;
  group.add(selectedBlade);

  const hoverBladeMat = createHairlineLightBladeMaterial('#FFF3D1');
  registry.track(hoverBladeMat);
  const hoverBlade = new THREE.Mesh(bladeGeo, hoverBladeMat);
  hoverBlade.visible = false;
  hoverBlade.renderOrder = 4;
  group.add(hoverBlade);

  const compareColors = ['#38BDF8', '#F59E0B', '#34D399'];
  const compareBlades = compareColors.map((hex) => {
    const m = createHairlineLightBladeMaterial(hex);
    registry.track(m);
    const mesh = new THREE.Mesh(bladeGeo, m);
    mesh.visible = false;
    mesh.renderOrder = 4;
    group.add(mesh);
    return { mesh, mat: m };
  });

  // Optical HDR glow anchors on the tower (ignites richly at Golden Hour & Night; subtle in daylight)
  const opticalHaloAnchors: Array<{
    position: [number, number, number];
    scale: number;
    colorHex: string;
  }> = [
    { position: [0, TOWER_CROWN_ROOF_Y + 4.52, -0.45], scale: 1.15, colorHex: '#FF3B3B' },
    { position: [0, TOWER_CROWN_ROOF_Y + 2.38, -0.45], scale: 3.4, colorHex: '#FFD985' },
    { position: [-2.05, yF14 + 0.52, 2.25], scale: 2.0, colorHex: '#FFBD66' },
    { position: [2.05, yF14 + 0.52, 2.25], scale: 2.0, colorHex: '#FFBD66' },
    { position: [0, 2.18, 4.4], scale: 2.8, colorHex: '#FFCC7A' },
  ];

  let activeCutY: number | null = null;

  return {
    group,
    hitInstancedMesh,
    placements,
    placementById,
    opticalHaloAnchors,

    updateAtmosphere(kitAtmo, saigonAtmo, timeSec) {
      for (const pm of parallaxMaterials) {
        updateInteriorParallaxUniforms(pm, kitAtmo);
      }
      for (const cm of causticMaterials) {
        updateCausticWaterUniforms(cm, kitAtmo, timeSec);
      }
      const glow = saigonAtmo.interiorGlowFactor;
      const night = saigonAtmo.nightFactor;
      const dayEnv = 1.0 - night * 0.72;
      travertineMat.envMapIntensity = 1.12 * dayEnv;
      warmPlinthStoneMat.envMapIntensity = 1.08 * dayEnv;
      flutedBronzeMat.envMapIntensity = 1.55 * (0.42 + 0.58 * dayEnv);
      obsidianBronzeMat.envMapIntensity = 1.50 * (0.35 + 0.65 * dayEnv);
      cornerLoggiaGlassMat.envMapIntensity = 1.80 * (0.28 + 0.72 * dayEnv);
      recessedCoreGlassMat.envMapIntensity = 1.75 * (0.22 + 0.78 * dayEnv);
      recessedCoreGlassMat.emissiveIntensity = 0.08 + glow * 0.95 + night * 0.45;
      warmLobbyGlassMat.emissiveIntensity = 0.28 + glow * 1.25;
      warmCoveLedMat.emissiveIntensity = 0.72 + glow * 1.45;
      roofWeirMat.emissiveIntensity = 0.78 + glow * 1.25;
      beaconMat.emissiveIntensity = (1.1 + glow * 1.8) * (0.65 + 0.35 * Math.sin(timeSec * 3.8));
      selectedBladeMat.uniforms.uTime.value = timeSec;
      hoverBladeMat.uniforms.uTime.value = timeSec;
      for (const cb of compareBlades) {
        cb.mat.uniforms.uTime.value = timeSec;
      }
    },

    updateUnitStates({
      residences: units,
      selectedUnitId,
      hoveredUnitId,
      filteredUnitIds,
      comparisonUnitIds,
      highlightCompareIn3D,
      reservedUnitIds,
      overlayMode,
      atmosphere,
      timeSec,
      scratchMatrix,
      scratchColor,
      scratchVecA,
      scratchVecB,
      scratchQuat,
    }) {
      const hasActiveFilter = filteredUnitIds.size > 0 && filteredUnitIds.size < units.length;
      const overlayOpacityScale = overlayMode === 'archviz-pure' ? 0.24 : 0.62;
      unitBayMat.opacity = overlayOpacityScale;
      scratchQuat.identity();

      for (let i = 0; i < units.length; i += 1) {
        const unit = units[i];
        const p = placements[i];
        if (!p) continue;

        const isCutHidden = activeCutY !== null && unit.worldY > activeCutY - 0.12;
        if (isCutHidden) {
          scratchVecA.set(0, -999, 0);
          scratchVecB.set(0.001, 0.001, 0.001);
          scratchMatrix.compose(scratchVecA, scratchQuat, scratchVecB);
          unitBayInstanced.setMatrixAt(i, scratchMatrix);
          continue;
        }

        const effStatus = resolveUnitEffectiveStatus(unit, reservedUnitIds);
        const isSelected = unit.id === selectedUnitId;
        const isHovered = unit.id === hoveredUnitId;
        const isMatch = !hasActiveFilter || filteredUnitIds.has(unit.id);
        const isLiveEscrow = Boolean(reservedUnitIds[unit.id]);

        const evalRes = evaluateUnitInteriorOverlay(
          unit,
          overlayMode,
          effStatus,
          isSelected,
          isHovered,
          isMatch,
          isLiveEscrow,
          atmosphere
        );

        scratchVecA.set(p.bayCenter.x, p.bayCenter.y, p.bayCenter.z);
        const pulseScale = isSelected ? 1.0 + 0.015 * Math.sin(timeSec * 3.5) : 1.0;
        scratchVecB.set(
          p.baySize[0] * pulseScale,
          p.baySize[1],
          p.baySize[2] * pulseScale
        );
        scratchMatrix.compose(scratchVecA, scratchQuat, scratchVecB);
        unitBayInstanced.setMatrixAt(i, scratchMatrix);

        scratchColor.set(evalRes.colorHex).multiplyScalar(Math.min(1.6, evalRes.emissiveIntensity));
        unitBayInstanced.setColorAt(i, scratchColor);
      }

      unitBayInstanced.instanceMatrix.needsUpdate = true;
      if (unitBayInstanced.instanceColor) {
        unitBayInstanced.instanceColor.needsUpdate = true;
      }

      // Position razor-sharp champagne-gold hairline cornice light-blade on selected unit
      const selPlacement = placementById.get(selectedUnitId);
      if (selPlacement && (activeCutY === null || selPlacement.bladeCenter.y <= activeCutY)) {
        selectedBlade.visible = true;
        selectedBlade.position.set(
          selPlacement.bladeCenter.x,
          selPlacement.bladeCenter.y,
          selPlacement.bladeCenter.z
        );
        selectedBlade.scale.set(
          selPlacement.bladeSize[0],
          selPlacement.bladeSize[1],
          selPlacement.bladeSize[2]
        );
      } else {
        selectedBlade.visible = false;
      }

      // Position hover cornice light-blade
      const hovPlacement =
        hoveredUnitId && hoveredUnitId !== selectedUnitId
          ? placementById.get(hoveredUnitId)
          : undefined;
      if (hovPlacement && (activeCutY === null || hovPlacement.bladeCenter.y <= activeCutY)) {
        hoverBlade.visible = true;
        hoverBlade.position.set(
          hovPlacement.bladeCenter.x,
          hovPlacement.bladeCenter.y,
          hovPlacement.bladeCenter.z
        );
        hoverBlade.scale.set(
          hovPlacement.bladeSize[0],
          hovPlacement.bladeSize[1],
          hovPlacement.bladeSize[2]
        );
      } else {
        hoverBlade.visible = false;
      }

      // Simultaneous #1 / #2 / #3 comparison light-blades when highlightCompareIn3D is enabled
      for (let c = 0; c < compareBlades.length; c += 1) {
        const cb = compareBlades[c];
        const cid = highlightCompareIn3D ? comparisonUnitIds[c] : undefined;
        const cp = cid ? placementById.get(cid) : undefined;
        if (cp && (activeCutY === null || cp.bladeCenter.y <= activeCutY)) {
          cb.mesh.visible = true;
          cb.mesh.position.set(cp.bladeCenter.x, cp.bladeCenter.y + 0.04, cp.bladeCenter.z);
          cb.mesh.scale.set(cp.bladeSize[0] * 1.04, 0.06, cp.bladeSize[2] * 1.04);
        } else {
          cb.mesh.visible = false;
        }
      }
    },

    setCutawayClip(cutHeightWorldY) {
      activeCutY = cutHeightWorldY;
      const enabled = cutHeightWorldY !== null;
      const yLimit = cutHeightWorldY ?? 1000;
      // Uniform-only plane constant update (zero shader recompilation!)
      clipPlane.constant = yLimit;
      rooftopCrownGroup.visible = !enabled;
      // Avoid 25-story transparent interior bay overdraw underneath the steep top-down Cutaway floorplate
      unitBayInstanced.visible = !enabled;
      void clippedMaterials;

      for (const pm of parallaxMaterials) {
        pm.uniforms.uClipY.value = yLimit;
        pm.uniforms.uClipEnabled.value = enabled ? 1.0 : 0.0;
      }
    },
  };
}
