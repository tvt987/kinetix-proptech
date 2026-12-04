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
  createPerimeterBalustradeGeometry,
  createSaigonRainTreeGeometries,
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

  // Shared high-craft PBR Materials (with full normalMap + roughnessMap + metalnessMap!)
  const travertineMat = registerClipped(
    new THREE.MeshStandardMaterial({
      color: 0xf6efe4,
      map: materials.travertine.map,
      normalMap: materials.travertine.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: materials.travertine.roughnessMap,
      roughness: 0.62,
      metalness: 0.04,
    })
  );

  const warmPlinthStoneMat = registerClipped(
    new THREE.MeshStandardMaterial({
      color: 0xe6dac7,
      map: materials.travertine.map,
      normalMap: materials.travertine.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: materials.travertine.roughnessMap,
      roughness: 0.68,
      metalness: 0.05,
    })
  );

  const flutedBronzeMat = registerClipped(
    new THREE.MeshStandardMaterial({
      color: 0xe8ca8e,
      map: materials.bronze.map,
      normalMap: materials.bronze.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: materials.bronze.roughnessMap,
      metalnessMap: materials.bronze.metalnessMap,
      roughness: 0.24,
      metalness: 0.88,
    })
  );

  const obsidianBronzeMat = registerClipped(
    new THREE.MeshStandardMaterial({
      color: 0x424a59,
      map: materials.obsidianMetal.map,
      normalMap: materials.obsidianMetal.normalMap,
      roughnessMap: materials.obsidianMetal.roughnessMap,
      metalnessMap: materials.obsidianMetal.metalnessMap,
      roughness: 0.26,
      metalness: 0.84,
    })
  );

  const smokedOakMat = registerClipped(
    new THREE.MeshStandardMaterial({
      color: 0xb68a5c,
      map: materials.smokedOak.map,
      normalMap: materials.smokedOak.normalMap,
      roughnessMap: materials.smokedOak.roughnessMap,
      roughness: 0.58,
      metalness: 0.04,
    })
  );

  const cornerLoggiaGlassMat = registerClipped(
    new THREE.MeshStandardMaterial({
      color: 0x8db3cc,
      normalMap: materials.curtainWall.normalMap,
      normalScale: new THREE.Vector2(0.18, 0.18),
      roughnessMap: materials.curtainWall.roughnessMap,
      roughness: 0.10,
      metalness: 0.24,
      envMapIntensity: 1.45,
      transparent: true,
      opacity: 0.44,
    })
  );

  const recessedCoreGlassMat = registerClipped(
    new THREE.MeshStandardMaterial({
      color: 0x263b52,
      map: materials.curtainWall.map,
      normalMap: materials.curtainWall.normalMap,
      roughnessMap: materials.curtainWall.roughnessMap,
      emissiveMap: materials.curtainWall.emissiveMap,
      emissive: new THREE.Color('#FFCA80'),
      emissiveIntensity: 0.58,
      roughness: 0.14,
      metalness: 0.45,
      envMapIntensity: 1.4,
    })
  );

  const warmLobbyGlassMat = registerClipped(
    new THREE.MeshStandardMaterial({
      color: 0xffe4bd,
      emissive: new THREE.Color('#FFBE66'),
      emissiveIntensity: 0.85,
      roughness: 0.14,
      metalness: 0.24,
      transparent: true,
      opacity: 0.92,
    })
  );

  const warmCoveLedMat = registerClipped(
    new THREE.MeshStandardMaterial({
      color: 0xfff0cc,
      emissive: new THREE.Color('#FFC86B'),
      emissiveIntensity: 1.65,
      roughness: 0.2,
      toneMapped: false,
    })
  );

  const poolCopingMat = registerClipped(
    new THREE.MeshStandardMaterial({
      color: 0x252c36,
      map: materials.concrete.map,
      normalMap: materials.concrete.normalMap,
      roughnessMap: materials.concrete.roughnessMap,
      roughness: 0.42,
      metalness: 0.16,
    })
  );

  const skyFoliageMat = registerClipped(
    new THREE.MeshStandardMaterial({
      color: 0x3b7a57,
      vertexColors: true,
      roughness: 0.72,
      metalness: 0.02,
    })
  );

  const skyTrunkMat = registerClipped(
    new THREE.MeshStandardMaterial({
      color: 0x624f3d,
      roughness: 0.88,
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

  // Waterfront CausticWaterGLSL reflection basin framed in honed travertine coping + granite promenade steps
  const basinFrameGeo = registry.track(createBeveledSlabGeometry(10.4, 2.65, 0.28, 0.36, 0.03));
  const basinFrame = new THREE.Mesh(basinFrameGeo, warmPlinthStoneMat);
  basinFrame.position.set(0, 0.14, 6.28);
  basinFrame.receiveShadow = true;
  group.add(basinFrame);

  const podiumCausticMat = createCausticWaterMaterial({
    scale: 1.5,
    poolDeepHex: '#0a5e85',
    poolShallowHex: '#25a8cc',
    causticColorHex: '#d8fbff',
    causticIntensity: 1.55,
  });
  registry.track(podiumCausticMat);
  causticMaterials.push(podiumCausticMat);

  const podiumPoolGeo = registry.track(new THREE.PlaneGeometry(9.75, 2.08, 12, 6));
  podiumPoolGeo.rotateX(-Math.PI / 2);
  const podiumPool = new THREE.Mesh(podiumPoolGeo, podiumCausticMat);
  podiumPool.position.set(0, 0.315, 6.28);
  group.add(podiumPool);

  // Stepped waterfront granite promenade stairs flanking the reflection pool
  for (let st = 0; st < 3; st += 1) {
    const stepGeo = registry.track(new THREE.BoxGeometry(14.2 - st * 0.4, 0.16, 0.52));
    const stepMesh = new THREE.Mesh(stepGeo, warmPlinthStoneMat);
    stepMesh.position.set(0, 0.08 + st * 0.16, 7.28 - st * 0.36);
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
  const yF14 = floorToWorldY(14);
  const yF15 = floorToWorldY(15);
  const yF24 = floorToWorldY(24);
  const yF27 = floorToWorldY(27);

  mountSculptedShaftTier({
    yBottom: yF04,
    yTop: yF14,
    scale: 1.0,
    floorCount: 10,
    seed: 108,
    occupancy: 0.72,
    mullionHex: '#33291F',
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
    mullionColorHex: '#4A3928',
  });
  registry.track(skyPavilionMat);
  parallaxMaterials.push(skyPavilionMat);

  const skyPavGeo = registry.track(new THREE.BoxGeometry(skyCoreW, notchH - 0.14, skyCoreD));
  const skyPavMesh = new THREE.Mesh(skyPavGeo, skyPavilionMat);
  skyPavMesh.position.set(0, yF14 + notchH / 2, 0);
  group.add(skyPavMesh);

  // Slatted smoked-oak timber soffit lining the underside of F15 above the sky-garden notch
  const skySoffitGeo = registry.track(
    createBeveledSlabGeometry(TOWER_WORLD_WIDTH * 0.97, TOWER_WORLD_DEPTH * 0.97, 0.10, 0.68, 0.02)
  );
  const skySoffit = new THREE.Mesh(skySoffitGeo, smokedOakMat);
  skySoffit.position.set(0, yF15 - 0.09, 0);
  group.add(skySoffit);

  // Warm recessed uplight cove band illuminating the sky-garden notch at dusk & night
  const skyGlowRingGeo = registry.track(
    createPerimeterBalustradeGeometry(
      TOWER_WORLD_WIDTH * 0.94,
      TOWER_WORLD_DEPTH * 0.94,
      0.06,
      0.66,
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

  // Sculpted Botanical Sky-Garden Trees tucked inside the Level-14 recessed terrace (InstancedMesh!)
  const { trunkGeo: skyTreeTrunkGeo, canopyGeo: skyTreeCanopyGeo } = createSaigonRainTreeGeometries();
  registry.track(skyTreeTrunkGeo);
  registry.track(skyTreeCanopyGeo);
  const skyTreeSpots: Array<[number, number, number]> = [
    [-2.05, 1.55, 0.34],
    [-0.95, 1.72, 0.30],
    [1.02, 1.68, 0.32],
    [2.08, 1.52, 0.35],
    [-2.12, -1.52, 0.32],
    [2.10, -1.55, 0.33],
    [2.32, 0.38, 0.28],
    [-2.32, -0.35, 0.29],
  ];
  const skyTrunks = new THREE.InstancedMesh(skyTreeTrunkGeo, skyTrunkMat, skyTreeSpots.length);
  const skyCanopies = new THREE.InstancedMesh(skyTreeCanopyGeo, skyFoliageMat, skyTreeSpots.length);
  const dummy = new THREE.Object3D();
  skyTreeSpots.forEach(([sx, sz, sc], idx) => {
    dummy.position.set(sx, yF14 + 0.08, sz);
    dummy.rotation.set(0, idx * 1.15, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    skyTrunks.setMatrixAt(idx, dummy.matrix);
    skyCanopies.setMatrixAt(idx, dummy.matrix);
  });
  skyTrunks.instanceMatrix.needsUpdate = true;
  skyCanopies.instanceMatrix.needsUpdate = true;
  group.add(skyTrunks, skyCanopies);

  // =========================================================================
  // TIER T3 (F15–F23): TAPERED MID-TOWER W/ STEPPED WEST BRISE-SOLEIL FINS
  // =========================================================================
  mountSculptedShaftTier({
    yBottom: yF15,
    yTop: yF24,
    scale: 0.95,
    floorCount: 9,
    seed: 215,
    occupancy: 0.76,
    mullionHex: '#31261D',
  });

  // Stepped West Solar Brise-Soleil Angled Bronze Louvre Fins (catching 17:15 golden sun!)
  const westFinGeo = registry.track(createFlutedBronzeFinGeometry(0.08, yF24 - yF15, 0.32));
  const westLouvreCount = 12;
  const westLouvres = new THREE.InstancedMesh(westFinGeo, flutedBronzeMat, westLouvreCount);
  westLouvres.castShadow = true;
  const midHalfW = (TOWER_WORLD_WIDTH * 0.95) / 2;
  const midHalfD = (TOWER_WORLD_DEPTH * 0.95) / 2;
  for (let i = 0; i < westLouvreCount; i += 1) {
    const zFrac = -0.78 + (i / (westLouvreCount - 1)) * 1.56;
    dummy.position.set(-(midHalfW + 0.14), (yF15 + yF24) / 2, zFrac * midHalfD);
    dummy.rotation.set(0, 0.32, 0); // Angled to catch low western golden sun!
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    westLouvres.setMatrixAt(i, dummy.matrix);
  }
  westLouvres.instanceMatrix.needsUpdate = true;
  group.add(westLouvres);

  // =========================================================================
  // TIER T4 (F24–F28): SETBACK SKY-VILLA TERRACE + OBSIDIAN PENTHOUSE CROWN
  // =========================================================================
  mountSculptedShaftTier({
    yBottom: yF24,
    yTop: TOWER_CROWN_ROOF_Y,
    scale: 0.84,
    floorCount: 5,
    seed: 328,
    occupancy: 0.86,
    mullionHex: '#1F222A',
  });

  // Obsidian Penthouse F27–F28 Sculpted Dark-Bronze Corner Framing Piers
  const crownW = TOWER_WORLD_WIDTH * 0.84;
  const crownD = TOWER_WORLD_DEPTH * 0.84;
  const phH = TOWER_CROWN_ROOF_Y - yF27;
  const phPierGeo = registry.track(createFlutedBronzeFinGeometry(0.15, phH + 0.24, 0.16));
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
  // INSTANCED CANTILEVERED TRAVERTINE SLABS + RECESSED GLASS BALUSTRADES + BRONZE HANDRAILS
  // (Floors F04..F28 + Rooftop Cap = 26 slabs in just 3 draw calls total!)
  // =========================================================================
  const unitSlabGeo = registry.track(
    createBeveledSlabGeometry(TOWER_WORLD_WIDTH + 0.36, TOWER_WORLD_DEPTH + 0.36, 0.13, 0.72, 0.028)
  );
  const unitBalustradeGeo = registry.track(
    createPerimeterBalustradeGeometry(
      TOWER_WORLD_WIDTH + 0.26,
      TOWER_WORLD_DEPTH + 0.26,
      0.24,
      0.70,
      0.04
    )
  );
  const unitHandrailGeo = registry.track(
    createPerimeterBalustradeGeometry(
      TOWER_WORLD_WIDTH + 0.29,
      TOWER_WORLD_DEPTH + 0.29,
      0.036,
      0.71,
      0.055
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
    // Expressive cantilever boost at Sky-Garden F14, Setback Sky-Villa F24, and Penthouse F28
    const cantileverBoost = f === 14 || f === 24 || f === 28 ? 1.055 : 1.0;
    const sx = baseScale * cantileverBoost;
    const sz = baseScale * cantileverBoost;
    const sy = f === 14 || f === 24 ? 1.45 : 1.0;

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

  // Rooftop crown slab cap (index = floorNumbers.length)
  dummy.position.set(0, TOWER_CROWN_ROOF_Y, 0);
  dummy.rotation.set(0, 0, 0);
  dummy.scale.set(0.87, 1.65, 0.87);
  dummy.updateMatrix();
  slabInstanced.setMatrixAt(floorNumbers.length, dummy.matrix);

  slabInstanced.instanceMatrix.needsUpdate = true;
  balustradeInstanced.instanceMatrix.needsUpdate = true;
  handrailInstanced.instanceMatrix.needsUpdate = true;
  group.add(slabInstanced, balustradeInstanced, handrailInstanced);

  // =========================================================================
  // INSTANCED VERTICAL FLUTED BRONZE ARCHITECTURAL FINS (T1 & T3 — 1 DRAW CALL!)
  // =========================================================================
  const finUnitGeo = registry.track(createFlutedBronzeFinGeometry(0.11, 1.0, 0.16));
  const finSpecs: Array<[number, number, number, number]> = [];
  // Lower shaft T1 rhythmic facade fins
  const t1H = yF14 - yF04;
  const t1MidY = (yF04 + yF14) / 2;
  for (const fx of [-2.05, -1.02, 0.0, 1.02, 2.05]) {
    finSpecs.push([fx, t1MidY, TOWER_WORLD_DEPTH / 2 + 0.08, t1H]);
    finSpecs.push([fx, t1MidY, -(TOWER_WORLD_DEPTH / 2 + 0.08), t1H]);
  }
  for (const fz of [-1.25, 0.0, 1.25]) {
    finSpecs.push([TOWER_WORLD_WIDTH / 2 + 0.08, t1MidY, fz, t1H]);
    finSpecs.push([-(TOWER_WORLD_WIDTH / 2 + 0.08), t1MidY, fz, t1H]);
  }
  // Tapered mid-tower T3 rhythmic fins (N/S/E; West has the angled brise-soleil!)
  const t3H = yF24 - yF15;
  const t3MidY = (yF15 + yF24) / 2;
  for (const fx of [-1.92, -0.96, 0.0, 0.96, 1.92]) {
    finSpecs.push([fx, t3MidY, midHalfD + 0.07, t3H]);
    finSpecs.push([fx, t3MidY, -(midHalfD + 0.07), t3H]);
  }
  for (const fz of [-1.18, 0.0, 1.18]) {
    finSpecs.push([midHalfW + 0.07, t3MidY, fz, t3H]);
  }

  const flutedFinsInstanced = new THREE.InstancedMesh(
    finUnitGeo,
    flutedBronzeMat,
    finSpecs.length
  );
  flutedFinsInstanced.castShadow = true;
  finSpecs.forEach(([x, y, z, h], idx) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, h, 1);
    dummy.updateMatrix();
    flutedFinsInstanced.setMatrixAt(idx, dummy.matrix);
  });
  flutedFinsInstanced.instanceMatrix.needsUpdate = true;
  group.add(flutedFinsInstanced);

  // =========================================================================
  // ROOFTOP CANTILEVERED CAUSTIC INFINITY POOL + ILLUMINATED ARCHED BRONZE CROWN
  // =========================================================================
  const roofPoolDeckGeo = registry.track(createBeveledSlabGeometry(4.35, 2.05, 0.24, 0.28, 0.03));
  const roofPoolDeck = new THREE.Mesh(roofPoolDeckGeo, poolCopingMat);
  roofPoolDeck.position.set(0, TOWER_CROWN_ROOF_Y + 0.20, 0.72);
  roofPoolDeck.castShadow = true;

  const roofCausticMat = createCausticWaterMaterial({
    scale: 1.8,
    poolDeepHex: '#074c72',
    poolShallowHex: '#1aa6cc',
    causticColorHex: '#bdf6ff',
    causticIntensity: 1.25,
  });
  registry.track(roofCausticMat);
  causticMaterials.push(roofCausticMat);

  const roofPoolWaterGeo = registry.track(new THREE.PlaneGeometry(3.88, 1.58, 14, 6));
  roofPoolWaterGeo.rotateX(-Math.PI / 2);
  const roofPoolWater = new THREE.Mesh(roofPoolWaterGeo, roofCausticMat);
  roofPoolWater.position.set(0, TOWER_CROWN_ROOF_Y + 0.335, 0.72);
  group.add(roofPoolWater);

  // Backlit turquoise-gold water infinity weir strip at front edge of rooftop pool
  const roofWeirMat = registerClipped(
    new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: new THREE.Color('#38BDF8'),
      emissiveIntensity: 1.5,
      roughness: 0.15,
      toneMapped: false,
    })
  );
  const roofWeirGeo = registry.track(new THREE.BoxGeometry(3.92, 0.08, 0.08));
  const roofWeir = new THREE.Mesh(roofWeirGeo, roofWeirMat);
  roofWeir.position.set(0, TOWER_CROWN_ROOF_Y + 0.28, 1.56);
  group.add(roofWeir);

  // Sculpted Illuminated Arched Champagne-Bronze Portal Crown (slender museum-grade proportions)
  const portalArchGeo = registry.track(createCrownPortalArchGeometry(4.55, 1.85, 0.20, 0.30));
  const portalArch = new THREE.Mesh(portalArchGeo, flutedBronzeMat);
  portalArch.position.set(0, TOWER_CROWN_ROOF_Y + 0.14, -0.52);
  portalArch.castShadow = true;
  group.add(portalArch);

  const portalGlowGeo = registry.track(createCrownPortalArchGeometry(4.22, 1.68, 0.075, 0.14));
  const portalGlow = new THREE.Mesh(portalGlowGeo, warmCoveLedMat);
  portalGlow.position.set(0, TOWER_CROWN_ROOF_Y + 0.14, -0.52);
  group.add(portalGlow);

  // Slender bronze lightning/aviation spire + red obstruction beacon
  const spireGeo = registry.track(new THREE.CylinderGeometry(0.022, 0.07, 2.0, 8));
  const spireMesh = new THREE.Mesh(spireGeo, flutedBronzeMat);
  spireMesh.position.set(0, TOWER_CROWN_ROOF_Y + 2.85, -0.52);
  group.add(spireMesh);

  const beaconMat = registerClipped(
    new THREE.MeshStandardMaterial({
      color: 0xff5a5a,
      emissive: new THREE.Color('#FF2A2A'),
      emissiveIntensity: 2.2,
      toneMapped: false,
    })
  );
  const beaconMesh = new THREE.Mesh(registry.track(new THREE.SphereGeometry(0.10, 10, 8)), beaconMat);
  beaconMesh.position.set(0, TOWER_CROWN_ROOF_Y + 3.88, -0.52);

  // Group rooftop crown assembly so Cutaway mode cleanly hides rooftop infinity pool & portal arch!
  const rooftopCrownGroup = new THREE.Group();
  rooftopCrownGroup.name = 'kinetix-rooftop-crown';
  rooftopCrownGroup.add(
    roofPoolDeck,
    roofPoolWater,
    roofWeir,
    portalArch,
    portalGlow,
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

  // Optical HDR glow anchors on the tower (for native single-pass SwiftShader parity!)
  const opticalHaloAnchors: Array<{
    position: [number, number, number];
    scale: number;
    colorHex: string;
  }> = [
    { position: [0, TOWER_CROWN_ROOF_Y + 4.44, -0.52], scale: 1.25, colorHex: '#FF3B3B' },
    { position: [0, TOWER_CROWN_ROOF_Y + 2.15, -0.52], scale: 3.8, colorHex: '#FFD27A' },
    { position: [-1.85, yF14 + 0.52, 1.95], scale: 2.2, colorHex: '#FFBD66' },
    { position: [1.85, yF14 + 0.52, 1.95], scale: 2.2, colorHex: '#FFBD66' },
    { position: [0, 2.08, 4.4], scale: 3.1, colorHex: '#FFCC7A' },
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
      recessedCoreGlassMat.emissiveIntensity = 0.25 + glow * 0.95;
      warmLobbyGlassMat.emissiveIntensity = 0.45 + glow * 1.15;
      warmCoveLedMat.emissiveIntensity = 0.85 + glow * 1.35;
      roofWeirMat.emissiveIntensity = 0.8 + glow * 1.2;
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
