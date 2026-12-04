/**
 * Kinetix PropTech v6.0 — Saigon Riverfront Environment, Landmarks, Botanical Foliage & Metro Builder
 * 100% synced 1:1 with `skylineObstacles.ts` AABBs & `LANDMARK_ANCHORS`:
 *  - WaterFresnelGLSL Saigon River w/ 4-octave Gerstner/FBM normals, GGX sun/moon glitter,
 *    12 analytic skyline/tower/bridge reflection lobes, shoreline quay foam, & 3 Kelvin boat wakes
 *  - Thu Thiem curved peninsula, granite quay promenade & glowing bollards
 *  - 52 Instanced Botanical Trees (28 curved 10-frond Royal Palms + 24 branching multi-canopy Rain Trees)
 *  - Iconic Ba Son Cable-Stayed Bridge (leaning wishbone pylon, dual-plane harp + backstay cables, animated traffic)
 *  - Sculpted Lotus Bitexco Financial Tower w/ cantilevered helipad & diagonal steel under-truss
 *  - Bundled 25-Tube Landmark 81 w/ illuminated LED ribs & spire
 *  - Marina Central + 47+ varied-crown instanced District 1 / Thu Thiem skyscrapers + aviation beacons
 *  - Swept curved U-girder Metro Line-1 viaduct, flared Y-piers, rib-vaulted Sky Station & beveled 3-car Hitachi train
 *  - 3 Sculpted pointed-bow Saigon Waterbus ferries / river yachts + Balcony POV terrace + Sightline Laser Probes
 */
import * as THREE from 'three';
import type {
  LandmarkId,
  ResidenceUnit36,
  SightlineLandmarkId,
} from '../types/studioContract';
import {
  LANDMARK_ANCHORS,
  LANDMARK_LIST,
  SKYLINE_OBSTACLES,
  TOWER_WORLD_SCALE,
} from '../data/skylineObstacles';
import {
  computeBaSonTrafficPoses,
  computeMetroTrainTelemetry,
  computeRiverYachtPoses,
  evaluateMetroViaductPoint,
  type MetroTrainTelemetry,
} from '../engines/skyTower3dEngine';
import type { SaigonAtmosphereState } from '../engines/saigonAtmosphereEngine';
import type { DiurnalAtmosphereState } from './proceduralPmrem';
import type { DisposableRegistry, PbrTextureStack } from './proceduralPbrFoundry';
import {
  createWaterFresnelMaterial,
  updateWaterUniforms,
} from './glslShaderLibrary';
import {
  SightlineLaserProbes,
  evaluateRayAabbSightline,
  type ProjectedSightlineBadge,
  type SightlineProbeInput,
  type SkylineAabbObstacle,
} from './spatialToolsOverlay';
import {
  createBaSonWishbonePylonGeometry,
  createBeveledSlabGeometry,
  createBitexcoLotusGeometries,
  createDistrictSkyscraperTypologies,
  createMetroInfrastructureGeometries,
  createRoyalPalmGeometries,
  createSaigonRainTreeGeometries,
  createSculptedRiverYachtGeometries,
} from './kinetixArchGeometry';
import { createOpticalGlowBillboardMaterial } from './kinetixOpticalGlow';

export interface EnvironmentTextures {
  travertine: PbrTextureStack;
  concrete: PbrTextureStack;
  bronze: PbrTextureStack;
  curtainWall: PbrTextureStack;
}

export interface KinetixEnvironmentController {
  readonly group: THREE.Group;
  readonly sightlineProbes: SightlineLaserProbes;
  updateFrame(params: {
    kitAtmo: DiurnalAtmosphereState;
    saigonAtmo: SaigonAtmosphereState;
    elapsedSec: number;
    isBalconyPov: boolean;
    isCutawayActive: boolean;
    selectedUnit: ResidenceUnit36;
    activeLandmarkId: SightlineLandmarkId;
    scratchMatrix: THREE.Matrix4;
    scratchQuat: THREE.Quaternion;
    scratchEuler: THREE.Euler;
    scratchVecA: THREE.Vector3;
    scratchVecB: THREE.Vector3;
  }): MetroTrainTelemetry;
  updateSightlines(params: {
    unit: ResidenceUnit36;
    showSightlineLasers: boolean;
    activeLandmarkId: SightlineLandmarkId;
  }): void;
  projectSightlineBadges(
    camera: THREE.Camera,
    viewportWidth: number,
    viewportHeight: number
  ): ProjectedSightlineBadge[];
  disposeDynamic(): void;
}

const BASON_BRIDGE_ORIGIN = {
  x: LANDMARK_ANCHORS.BASON.worldTarget.x, // -22.0
  y: 0,
  z: LANDMARK_ANCHORS.BASON.worldTarget.z, // 18.5
};
const BASON_BRIDGE_YAW = 0.42;

export function buildKinetixEnvironment(
  textures: EnvironmentTextures,
  towerHaloAnchors: ReadonlyArray<{
    position: [number, number, number];
    scale: number;
    colorHex: string;
  }>,
  registry: DisposableRegistry
): KinetixEnvironmentController {
  const group = new THREE.Group();
  group.name = 'kinetix-saigon-environment';
  const dummy = new THREE.Object3D();

  // =========================================================================
  // 1. WATERFRESNELGLSL SAIGON RIVER W/ 12 REFLECTORS & 3 KELVIN BOAT WAKES
  // =========================================================================
  const riverReflectors = [
    // The Kinetix Tower primary molten golden/amber river reflection
    { x: 0, z: 0, width: 4.2, heightWeight: 1.55, colorHex: '#FFBD6E' },
    // Ba Son Bridge illuminated wishbone pylon
    { x: BASON_BRIDGE_ORIGIN.x, z: BASON_BRIDGE_ORIGIN.z, width: 3.4, heightWeight: 1.35, colorHex: '#FFD485' },
    // Bitexco Financial Tower
    { x: LANDMARK_ANCHORS.BITEXCO.worldTarget.x, z: LANDMARK_ANCHORS.BITEXCO.worldTarget.z, width: 2.9, heightWeight: 1.3, colorHex: '#9DCBFF' },
    // Landmark 81 LED spire
    { x: LANDMARK_ANCHORS.LANDMARK81.worldTarget.x, z: LANDMARK_ANCHORS.LANDMARK81.worldTarget.z, width: 3.8, heightWeight: 2.1, colorHex: '#FFE599' },
    // Marina Central Tower
    { x: LANDMARK_ANCHORS.MARINA.worldTarget.x, z: LANDMARK_ANCHORS.MARINA.worldTarget.z, width: 2.6, heightWeight: 1.05, colorHex: '#84DAFF' },
    // Key District 1 / Binh Thanh / Thu Thiem towers
    { x: -18, z: -32, width: 2.5, heightWeight: 1.0, colorHex: '#FFC27A' },
    { x: -12, z: -35, width: 2.6, heightWeight: 1.0, colorHex: '#FFD08E' },
    { x: 9, z: -36, width: 2.5, heightWeight: 0.95, colorHex: '#A8D0FF' },
    { x: 16, z: -33, width: 2.6, heightWeight: 1.1, colorHex: '#FFC175' },
    { x: -33, z: -27, width: 2.6, heightWeight: 1.0, colorHex: '#8EC2FA' },
    { x: 34, z: -27, width: 2.6, heightWeight: 1.0, colorHex: '#FFD18A' },
    { x: 35, z: 42, width: 2.7, heightWeight: 1.0, colorHex: '#FFC57C' },
  ];

  const waterMat = createWaterFresnelMaterial({
    waveScale: 0.24,
    waveSpeed: 0.95,
    shorelineZ: 7.45,
    shorelineWidth: 2.35,
    reflectors: riverReflectors,
  });
  registry.track(waterMat);

  const riverGeo = registry.track(new THREE.PlaneGeometry(520, 520, 20, 20));
  riverGeo.rotateX(-Math.PI / 2);
  const riverMesh = new THREE.Mesh(riverGeo, waterMat);
  riverMesh.position.set(0, -0.24, 0);
  riverMesh.receiveShadow = true;
  group.add(riverMesh);

  // =========================================================================
  // 2. THU THIEM CURVED PENINSULA, GRANITE QUAY, PARKLAND & FAR RIVERBANKS
  // =========================================================================
  const quayStoneMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0xdccdb8,
      map: textures.travertine.map,
      normalMap: textures.travertine.normalMap,
      roughnessMap: textures.travertine.roughnessMap,
      roughness: 0.68,
      metalness: 0.05,
    })
  );

  const concreteMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0xebe6dc,
      map: textures.concrete.map,
      normalMap: textures.concrete.normalMap,
      roughnessMap: textures.concrete.roughnessMap,
      roughness: 0.56,
      metalness: 0.06,
    })
  );

  const bronzeMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0xc9a059,
      map: textures.bronze.map,
      normalMap: textures.bronze.normalMap,
      roughnessMap: textures.bronze.roughnessMap,
      metalnessMap: textures.bronze.metalnessMap,
      roughness: 0.28,
      metalness: 0.88,
    })
  );

  const parklandMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0x3b6c4a,
      roughness: 0.9,
      metalness: 0.02,
    })
  );

  const farBankMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0x3a4659,
      map: textures.concrete.map,
      roughness: 0.90,
      metalness: 0.04,
    })
  );

  // Curved sculpted Thu Thiem Peninsula parcel
  const peninsulaGeo = registry.track(createBeveledSlabGeometry(38.5, 20.6, 1.32, 3.8, 0.14));
  const peninsula = new THREE.Mesh(peninsulaGeo, quayStoneMat);
  peninsula.position.set(-0.4, -0.66, -2.55);
  peninsula.receiveShadow = true;
  group.add(peninsula);

  // Sculpted West & East emerald riverfront botanical parks
  const westParkGeo = registry.track(createBeveledSlabGeometry(10.8, 15.2, 0.18, 1.6, 0.04));
  const westPark = new THREE.Mesh(westParkGeo, parklandMat);
  westPark.position.set(-12.4, 0.04, -2.1);
  westPark.receiveShadow = true;

  const eastParkGeo = registry.track(createBeveledSlabGeometry(10.2, 15.2, 0.18, 1.6, 0.04));
  const eastPark = new THREE.Mesh(eastParkGeo, parklandMat);
  eastPark.position.set(11.9, 0.04, -2.1);
  eastPark.receiveShadow = true;
  group.add(westPark, eastPark);

  // Granite riverfront promenade parapet wall along South & East waterfront
  const quaySouthGeo = registry.track(createBeveledSlabGeometry(36.2, 2.0, 0.42, 0.65, 0.05));
  const quaySouth = new THREE.Mesh(quaySouthGeo, quayStoneMat);
  quaySouth.position.set(-0.4, 0.06, 7.15);
  quaySouth.receiveShadow = true;
  quaySouth.castShadow = true;
  group.add(quaySouth);

  // Warm illuminated waterfront quay bollards (InstancedMesh — 1 draw call!)
  const bollardGeo = registry.track(new THREE.CylinderGeometry(0.06, 0.08, 0.48, 8));
  const bollardMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0xffd58a,
      emissive: new THREE.Color('#FFB84D'),
      emissiveIntensity: 1.4,
      roughness: 0.35,
      toneMapped: false,
    })
  );
  const bollardXs = [-16, -12.5, -9, -5.5, 5.5, 9, 12.5, 16];
  const bollards = new THREE.InstancedMesh(bollardGeo, bollardMat, bollardXs.length);
  const envHalos: Array<{ position: [number, number, number]; scale: number; colorHex: string }> = [
    ...towerHaloAnchors,
  ];
  bollardXs.forEach((bx, idx) => {
    dummy.position.set(bx, 0.44, 7.65);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    bollards.setMatrixAt(idx, dummy.matrix);
    envHalos.push({ position: [bx, 0.65, 7.65], scale: 0.95, colorHex: '#FFBA5A' });
  });
  bollards.instanceMatrix.needsUpdate = true;
  group.add(bollards);

  // Distant District 1 / Binh Thanh Bach Dang Wharf riverfront embankment (tucked under D1 towers — zero dark horizon shelf!)
  const farQuayMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0x3b485c,
      roughness: 0.92,
      metalness: 0.04,
    })
  );
  const northBankGeo = registry.track(createBeveledSlabGeometry(132, 30, 0.72, 6.5, 0.12));
  const northBank = new THREE.Mesh(northBankGeo, farQuayMat);
  northBank.position.set(0, -0.44, -37.2);
  northBank.receiveShadow = true;

  const bachDangParkGeo = registry.track(createBeveledSlabGeometry(126, 4.4, 0.16, 2.0, 0.04));
  const bachDangPark = new THREE.Mesh(bachDangParkGeo, parklandMat);
  bachDangPark.position.set(0, -0.04, -23.6);
  bachDangPark.receiveShadow = true;

  const southFarBankGeo = registry.track(createBeveledSlabGeometry(150, 30, 0.78, 6.0, 0.12));
  const southFarBank = new THREE.Mesh(southFarBankGeo, farBankMat);
  southFarBank.position.set(4, -0.52, 54);
  southFarBank.receiveShadow = true;
  group.add(northBank, bachDangPark, southFarBank);

  // =========================================================================
  // 3. 52 INSTANCED BOTANICAL TREES (28 CURVED ROYAL PALMS + 24 MULTI-CANOPY RAIN TREES)
  // ZERO DodecahedronGeometry lollipops!
  // =========================================================================
  const { trunkGeo: palmTrunkGeo, frondsGeo: palmFrondsGeo } = createRoyalPalmGeometries();
  const { trunkGeo: rainTrunkGeo, canopyGeo: rainCanopyGeo } = createSaigonRainTreeGeometries();
  registry.trackMany([palmTrunkGeo, palmFrondsGeo, rainTrunkGeo, rainCanopyGeo]);

  const palmTrunkMat = registry.track(new THREE.MeshStandardMaterial({ color: 0x7a6a58, roughness: 0.88 }));
  const palmFrondMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0x2f6e44,
      roughness: 0.66,
      metalness: 0.04,
      side: THREE.DoubleSide,
    })
  );
  const rainTrunkMat = registry.track(new THREE.MeshStandardMaterial({ color: 0x5c4938, roughness: 0.92 }));
  const rainCanopyMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0x3f7b4f,
      vertexColors: true,
      roughness: 0.76,
      metalness: 0.02,
    })
  );

  // 28 Curved Royal Palms lining Thu Thiem boulevard, quay promenade, and podium gateway
  const palmSpots: Array<[number, number, number, number]> = [
    [-16.2, 5.8, 0.82, 0.3],
    [-13.8, 6.0, 0.94, 1.1],
    [-11.2, 5.9, 0.86, 2.2],
    [-8.6, 5.7, 0.96, 0.7],
    [-6.2, 5.5, 0.88, 3.4],
    [6.2, 5.5, 0.90, 1.9],
    [8.6, 5.8, 0.95, 4.1],
    [11.2, 5.9, 0.88, 0.4],
    [13.8, 6.0, 0.92, 2.8],
    [16.2, 5.8, 0.84, 5.0],
    [-16.4, 2.6, 0.85, 1.4],
    [-16.2, -1.2, 0.92, 3.6],
    [-16.0, -5.2, 0.88, 0.8],
    [-15.6, -8.8, 0.80, 2.5],
    [16.2, 2.4, 0.86, 4.7],
    [16.0, -1.4, 0.90, 1.7],
    [15.8, -5.4, 0.85, 3.1],
    [15.4, -8.8, 0.82, 0.2],
    [-8.8, 2.2, 0.86, 2.9],
    [8.8, 2.2, 0.88, 5.4],
    [-8.6, -6.4, 0.90, 1.2],
    [-4.6, -9.2, 0.84, 3.8],
    [0.2, -9.6, 0.88, 0.9],
    [4.8, -9.2, 0.86, 4.4],
    [8.8, -6.4, 0.92, 2.1],
    [-12.2, -9.5, 0.82, 5.2],
    [12.2, -9.5, 0.84, 1.6],
    [-10.4, 3.8, 0.78, 3.3],
  ];

  const palmTrunks = new THREE.InstancedMesh(palmTrunkGeo, palmTrunkMat, palmSpots.length);
  const palmFronds = new THREE.InstancedMesh(palmFrondsGeo, palmFrondMat, palmSpots.length);
  palmFronds.receiveShadow = true;
  palmSpots.forEach(([px, pz, sc, rot], idx) => {
    dummy.position.set(px, 0.04, pz);
    dummy.rotation.set(0, rot, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    palmTrunks.setMatrixAt(idx, dummy.matrix);
    palmFronds.setMatrixAt(idx, dummy.matrix);
  });
  palmTrunks.instanceMatrix.needsUpdate = true;
  palmFronds.instanceMatrix.needsUpdate = true;
  group.add(palmTrunks, palmFronds);

  // 24 Sculpted Multi-Canopy Saigon Rain Trees across West & East parks and distant bank
  const rainTreeSpots: Array<[number, number, number, number]> = [
    [-13.4, 2.2, 0.92, 0.5],
    [-11.4, -0.8, 1.04, 1.9],
    [-13.8, -4.2, 0.88, 3.2],
    [-10.2, -5.8, 0.96, 4.5],
    [-13.2, -7.4, 0.84, 0.9],
    [-8.6, -1.8, 0.78, 2.4],
    [12.8, 2.4, 0.94, 1.3],
    [10.8, -0.6, 1.02, 2.8],
    [13.6, -4.0, 0.90, 4.1],
    [10.4, -5.6, 0.92, 0.6],
    [13.2, -7.6, 0.86, 3.5],
    [9.2, -2.4, 0.80, 5.1],
    [-14.8, 0.4, 0.82, 2.1],
    [14.6, 0.6, 0.84, 4.8],
    [-7.8, -8.4, 0.76, 1.5],
    [7.8, -8.4, 0.78, 3.9],
    // Far bank riverside promenade trees
    [-22, -22.5, 1.15, 0.4],
    [-14, -23.0, 1.22, 1.8],
    [-4, -23.5, 1.18, 3.1],
    [6, -23.0, 1.24, 4.6],
    [15, -22.8, 1.16, 0.9],
    [24, -22.5, 1.20, 2.3],
    [-31, -22.0, 1.12, 3.7],
    [32, -22.2, 1.14, 5.2],
  ];

  const rainTrunks = new THREE.InstancedMesh(rainTrunkGeo, rainTrunkMat, rainTreeSpots.length);
  const rainCanopies = new THREE.InstancedMesh(rainCanopyGeo, rainCanopyMat, rainTreeSpots.length);
  rainCanopies.receiveShadow = true;
  rainTreeSpots.forEach(([rx, rz, sc, rot], idx) => {
    dummy.position.set(rx, 0.04, rz);
    dummy.rotation.set(0, rot, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    rainTrunks.setMatrixAt(idx, dummy.matrix);
    rainCanopies.setMatrixAt(idx, dummy.matrix);
  });
  rainTrunks.instanceMatrix.needsUpdate = true;
  rainCanopies.instanceMatrix.needsUpdate = true;
  group.add(rainTrunks, rainCanopies);

  // =========================================================================
  // 4. ICONIC BA SON CABLE-STAYED BRIDGE (SYNCED TO LANDMARK_ANCHORS.BASON)
  // =========================================================================
  const bridgeGroup = new THREE.Group();
  bridgeGroup.position.set(BASON_BRIDGE_ORIGIN.x, 0, BASON_BRIDGE_ORIGIN.z);
  bridgeGroup.rotation.y = BASON_BRIDGE_YAW;

  const bridgePylonMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0xf4efe6,
      map: textures.concrete.map,
      normalMap: textures.concrete.normalMap,
      roughnessMap: textures.concrete.roughnessMap,
      emissive: new THREE.Color('#FFBE6B'),
      emissiveIntensity: 0.14,
      roughness: 0.42,
      metalness: 0.08,
    })
  );

  // Asymmetric leaning wishbone pylon scaled to 113m (~20.9 world units!)
  const pylonGeo = registry.track(createBaSonWishbonePylonGeometry());
  const pylonMesh = new THREE.Mesh(pylonGeo, bridgePylonMat);
  pylonMesh.scale.set(1.06, 1.08, 1.06);
  pylonMesh.castShadow = true;
  pylonMesh.receiveShadow = true;
  bridgeGroup.add(pylonMesh);

  // Sculpted concrete box-girder bridge deck + roadway dark asphalt + architectural side barriers
  const bridgeDeckGeo = registry.track(createBeveledSlabGeometry(2.85, 44, 0.42, 0.12, 0.04));
  const bridgeDeck = new THREE.Mesh(bridgeDeckGeo, concreteMat);
  bridgeDeck.position.set(0, 2.38, 2.0);
  bridgeDeck.castShadow = true;
  bridgeDeck.receiveShadow = true;
  bridgeGroup.add(bridgeDeck);

  const asphaltMat = registry.track(new THREE.MeshStandardMaterial({ color: 0x262c36, roughness: 0.82 }));
  const roadGeo = registry.track(new THREE.BoxGeometry(2.3, 0.06, 43.8));
  const roadMesh = new THREE.Mesh(roadGeo, asphaltMat);
  roadMesh.position.set(0, 2.61, 2.0);
  bridgeGroup.add(roadMesh);

  // Grounded concrete bridge approach piers descending cleanly into Saigon River
  for (const pierZ of [-14.5, 16.5]) {
    const bPier = new THREE.Mesh(
      registry.track(new THREE.CylinderGeometry(0.45, 0.62, 3.2, 8)),
      concreteMat
    );
    bPier.position.set(0, 0.78, pierZ);
    bridgeGroup.add(bPier);
  }

  // Dual-plane tensioned harp stay cables + rear backstay cables (InstancedMesh — 1 draw call!)
  const cableUnitGeo = registry.track(new THREE.CylinderGeometry(0.024, 0.024, 1.0, 5));
  const cableMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0xf6eedf,
      emissive: new THREE.Color('#FFD796'),
      emissiveIntensity: 0.35,
      roughness: 0.28,
      metalness: 0.72,
    })
  );
  const cablePairs: Array<[THREE.Vector3, THREE.Vector3]> = [];
  // 10 pairs of forward harp stay cables (both deck edges)
  for (let c = 0; c < 10; c += 1) {
    const frac = c / 9;
    const anchorY = 9.2 + frac * 10.6;
    const anchorZ = 1.65 + frac * 2.4;
    const deckZ = 5.4 + frac * 16.5;
    for (const sideX of [-1.22, 1.22]) {
      const topX = sideX * (0.45 * (1 - frac));
      cablePairs.push([
        new THREE.Vector3(topX, anchorY, anchorZ),
        new THREE.Vector3(sideX, 2.55, deckZ),
      ]);
    }
  }
  // 4 pairs of taut rear backstay anchor cables
  for (let b = 0; b < 4; b += 1) {
    const frac = b / 3;
    const anchorY = 12.6 + frac * 6.8;
    const anchorZ = 2.4 + frac * 1.5;
    const deckZ = -(6.2 + frac * 10.8);
    for (const sideX of [-1.22, 1.22]) {
      cablePairs.push([
        new THREE.Vector3(0, anchorY, anchorZ),
        new THREE.Vector3(sideX, 2.55, deckZ),
      ]);
    }
  }

  const cablesInstanced = new THREE.InstancedMesh(cableUnitGeo, cableMat, cablePairs.length);
  const upAxis = new THREE.Vector3(0, 1, 0);
  const cableDir = new THREE.Vector3();
  const cableMid = new THREE.Vector3();
  const cableQuat = new THREE.Quaternion();
  cablePairs.forEach(([pA, pB], idx) => {
    cableDir.subVectors(pB, pA);
    const len = cableDir.length();
    cableMid.addVectors(pA, pB).multiplyScalar(0.5);
    cableQuat.setFromUnitVectors(upAxis, cableDir.normalize());
    dummy.position.copy(cableMid);
    dummy.quaternion.copy(cableQuat);
    dummy.scale.set(1, len, 1);
    dummy.updateMatrix();
    cablesInstanced.setMatrixAt(idx, dummy.matrix);
  });
  cablesInstanced.instanceMatrix.needsUpdate = true;
  bridgeGroup.add(cablesInstanced);
  // Sleek champagne-bronze architectural finial spire atop Ba Son leaning wishbone pylon
  const basonFinial = new THREE.Mesh(
    registry.track(new THREE.CylinderGeometry(0.03, 0.11, 2.2, 8)),
    bronzeMat
  );
  basonFinial.position.set(0, 21.4, 4.0);
  bridgeGroup.add(basonFinial);
  group.add(bridgeGroup);

  // Refined subtle architectural tip finial halo on Ba Son wishbone apex (zero oversized sun-orb!)
  const basonApexWorld = new THREE.Vector3(0, 22.4, 4.0)
    .applyAxisAngle(upAxis, BASON_BRIDGE_YAW)
    .add(new THREE.Vector3(BASON_BRIDGE_ORIGIN.x, 0, BASON_BRIDGE_ORIGIN.z));
  envHalos.push(
    { position: [basonApexWorld.x, basonApexWorld.y, basonApexWorld.z], scale: 1.05, colorHex: '#FFE09E' },
    { position: [BASON_BRIDGE_ORIGIN.x, 8.8, BASON_BRIDGE_ORIGIN.z], scale: 1.15, colorHex: '#FFB65C' }
  );

  // Animated Instanced Ba Son Bridge traffic headlight / taillight streaks (1 draw call!)
  const trafficCount = 12;
  const trafficGeo = registry.track(new THREE.BoxGeometry(0.18, 0.09, 0.72));
  const trafficMat = registry.track(
    new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })
  );
  const bridgeTraffic = new THREE.InstancedMesh(trafficGeo, trafficMat, trafficCount);
  const headCol = new THREE.Color('#FFF3D1').multiplyScalar(1.6);
  const tailCol = new THREE.Color('#FF3B3B').multiplyScalar(1.5);
  for (let i = 0; i < trafficCount; i += 1) {
    bridgeTraffic.setColorAt(i, i % 2 === 0 ? headCol : tailCol);
  }
  if (bridgeTraffic.instanceColor) bridgeTraffic.instanceColor.needsUpdate = true;
  group.add(bridgeTraffic);

  // =========================================================================
  // 5. SCULPTED LOTUS BITEXCO & BUNDLED 25-TUBE LANDMARK 81 (SLEEK LOW-E GLASS!)
  // =========================================================================
  const landmarkGlassMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0xd4eafc,
      map: textures.curtainWall.map,
      normalMap: textures.curtainWall.normalMap,
      roughnessMap: textures.curtainWall.roughnessMap,
      emissiveMap: textures.curtainWall.emissiveMap,
      emissive: new THREE.Color('#FFE2A8'),
      emissiveIntensity: 0.22,
      roughness: 0.14,
      metalness: 0.62,
      envMapIntensity: 1.85,
    })
  );

  // Bitexco Financial Tower (synced 1:1 to LANDMARK_ANCHORS.BITEXCO = [-27, 0, -26])
  const bitexcoAnchor = LANDMARK_ANCHORS.BITEXCO;
  const bitexcoH = bitexcoAnchor.heightM * TOWER_WORLD_SCALE; // 20.0
  const bitexcoGroup = new THREE.Group();
  bitexcoGroup.position.set(bitexcoAnchor.worldTarget.x, 0, bitexcoAnchor.worldTarget.z);
  bitexcoGroup.rotation.y = 0.52;
  const { bodyGeo: bitBodyGeo, helipadGeo: bitPadGeo, trussGeo: bitTrussGeo } =
    createBitexcoLotusGeometries(bitexcoH);
  registry.trackMany([bitBodyGeo, bitPadGeo, bitTrussGeo]);

  const bitBody = new THREE.Mesh(bitBodyGeo, landmarkGlassMat);
  bitBody.castShadow = true;
  const bitPad = new THREE.Mesh(bitPadGeo, quayStoneMat);
  const bitTruss = new THREE.Mesh(bitTrussGeo, bronzeMat);
  bitexcoGroup.add(bitBody, bitPad, bitTruss);
  group.add(bitexcoGroup);
  envHalos.push({
    position: [bitexcoAnchor.worldTarget.x, bitexcoH + 0.3, bitexcoAnchor.worldTarget.z],
    scale: 2.2,
    colorHex: '#9AD4FF',
  });

  // Landmark 81 — Authentic 5x5 Bundled 25-Tube Bamboo-Cluster Architecture (1 InstancedMesh draw call!)
  const lm81Anchor = LANDMARK_ANCHORS.LANDMARK81;
  const lm81Group = new THREE.Group();
  lm81Group.position.set(lm81Anchor.worldTarget.x, 0, lm81Anchor.worldTarget.z);
  const tubeUnitGeo = registry.track(new THREE.BoxGeometry(0.76, 1.0, 0.76));
  const lm81Tubes = new THREE.InstancedMesh(tubeUnitGeo, landmarkGlassMat, 25);
  // Exact stepped 5x5 height matrix (normalized to ~25.5 world units roof + 4.0 spire = 29.5 ~ 159m)
  const tubeHeights = [
    10.2, 13.4, 15.8, 12.6, 9.6,
    13.8, 18.2, 21.4, 17.6, 12.8,
    16.2, 22.0, 25.4, 21.2, 15.0,
    13.2, 18.8, 22.6, 17.4, 12.2,
    9.8, 13.0, 15.6, 12.4, 9.2,
  ];
  let tubeIdx = 0;
  for (let gx = -2; gx <= 2; gx += 1) {
    for (let gz = -2; gz <= 2; gz += 1) {
      const h = tubeHeights[tubeIdx];
      dummy.position.set(gx * 0.78, h / 2, gz * 0.78);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, h, 1);
      dummy.updateMatrix();
      lm81Tubes.setMatrixAt(tubeIdx, dummy.matrix);
      tubeIdx += 1;
    }
  }
  lm81Tubes.instanceMatrix.needsUpdate = true;
  lm81Tubes.castShadow = true;
  lm81Group.add(lm81Tubes);

  // Glowing LED spire & vertical crown ribs on Landmark 81
  const lmLedMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0xfff0c4,
      emissive: new THREE.Color('#FFD27A'),
      emissiveIntensity: 1.8,
      toneMapped: false,
    })
  );
  const lmSpire = new THREE.Mesh(registry.track(new THREE.CylinderGeometry(0.04, 0.20, 4.4, 8)), lmLedMat);
  lmSpire.position.set(0, 27.6, 0);
  lm81Group.add(lmSpire);
  group.add(lm81Group);
  envHalos.push(
    { position: [lm81Anchor.worldTarget.x, 29.8, lm81Anchor.worldTarget.z], scale: 3.6, colorHex: '#FFE291' },
    { position: [lm81Anchor.worldTarget.x, 25.4, lm81Anchor.worldTarget.z], scale: 2.9, colorHex: '#7CC8FF' }
  );

  // Marina Central Pavilion & Floating Yacht Piers (synced 1:1 to LANDMARK_ANCHORS.MARINA)
  const marinaAnchor = LANDMARK_ANCHORS.MARINA;
  const marinaObs = SKYLINE_OBSTACLES.find((o) => o.landmarkId === 'MARINA');
  if (marinaObs) {
    const mw = marinaObs.worldMax[0] - marinaObs.worldMin[0];
    const mh = marinaObs.worldMax[1] - marinaObs.worldMin[1];
    const md = marinaObs.worldMax[2] - marinaObs.worldMin[2];
    const marinaGeo = registry.track(createBeveledSlabGeometry(mw, md, mh, 0.85, 0.08));
    // Mask horizontal roof faces so Marina roof is clean dark architectural deck
    const mNorm = marinaGeo.getAttribute('normal');
    const mUv = marinaGeo.getAttribute('uv');
    if (mNorm && mUv) {
      for (let i = 0; i < mNorm.count; i += 1) {
        if (Math.abs(mNorm.getY(i)) > 0.65) mUv.setXY(i, 0.015, 0.015);
      }
      mUv.needsUpdate = true;
    }
    const marinaMesh = new THREE.Mesh(marinaGeo, landmarkGlassMat);
    marinaMesh.position.set(marinaAnchor.worldTarget.x, mh / 2, marinaAnchor.worldTarget.z);
    group.add(marinaMesh);

    const pierGeo = registry.track(new THREE.BoxGeometry(5.8, 0.24, 1.25));
    const pierMesh = new THREE.Mesh(pierGeo, quayStoneMat);
    pierMesh.position.set(marinaAnchor.worldTarget.x - 3.6, 0.02, marinaAnchor.worldTarget.z - 2.6);
    pierMesh.rotation.y = -0.35;
    group.add(pierMesh);
    envHalos.push({
      position: [marinaAnchor.worldTarget.x, mh + 0.4, marinaAnchor.worldTarget.z],
      scale: 2.4,
      colorHex: '#7AD8FF',
    });
  }

  // =========================================================================
  // 6. 47+ VARIED-CROWN INSTANCED DISTRICT 1 / THU THIEM SKYSCRAPERS + AVIATION BEACONS
  // (All 19 non-landmark SKYLINE_OBSTACLES at EXACT AABB coords + 28 distant horizon towers!)
  // =========================================================================
  const skyscraperMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0xc2daf0,
      map: textures.curtainWall.map,
      normalMap: textures.curtainWall.normalMap,
      roughnessMap: textures.curtainWall.roughnessMap,
      emissiveMap: textures.curtainWall.emissiveMap,
      emissive: new THREE.Color('#FFE0A2'),
      emissiveIntensity: 0.18,
      roughness: 0.18,
      metalness: 0.58,
      envMapIntensity: 1.65,
    })
  );

  // Dedicated warm honed-travertine & glass cultural pavilion material for low-rise quay halls
  const quayPavilionMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0xe6dccb,
      map: textures.travertine.map,
      normalMap: textures.travertine.normalMap,
      roughnessMap: textures.travertine.roughnessMap,
      emissive: new THREE.Color('#FFCA80'),
      emissiveIntensity: 0.12,
      roughness: 0.42,
      metalness: 0.14,
    })
  );

  const typologies = createDistrictSkyscraperTypologies();
  registry.trackMany(typologies);

  interface SkyscraperInstanceSpec {
    x: number;
    z: number;
    w: number;
    h: number;
    d: number;
    rotY: number;
    typeIdx: number;
    hasBeacon: boolean;
  }

  const allSkyscrapers: SkyscraperInstanceSpec[] = [];

  // (a) Exact 19 non-landmark AABBs from `SKYLINE_OBSTACLES` -> 1:1 Ray-vs-AABB parity!
  SKYLINE_OBSTACLES.filter((o) => !o.isLandmark).forEach((obs, idx) => {
    const cx = (obs.worldMin[0] + obs.worldMax[0]) / 2;
    const cz = (obs.worldMin[2] + obs.worldMax[2]) / 2;
    const w = obs.worldMax[0] - obs.worldMin[0];
    const h = obs.worldMax[1] - obs.worldMin[1];
    const d = obs.worldMax[2] - obs.worldMin[2];

    // Low-rise Thu Thiem waterfront galleries tucked cleanly INSIDE the island promenade
    // (100% grounded on dry island, zero water overhang, zero Metro intersection, zero podium obstruction!)
    if (obs.id === 'obs-tt-quay-sw' || obs.id === 'obs-tt-quay-se') {
      const isSw = obs.id === 'obs-tt-quay-sw';
      const px = isSw ? -14.2 : 13.8;
      const pz = 2.4;
      const pw = isSw ? 4.4 : 4.2;
      const pd = isSw ? 3.4 : 3.2;
      const ph = isSw ? 2.25 : 2.1;

      const plinthH = 0.42;
      const glassH = ph - 0.74;
      const roofH = 0.32;

      const plinthGeo = registry.track(createBeveledSlabGeometry(pw, pd, plinthH, 0.48, 0.04));
      const plinthMesh = new THREE.Mesh(plinthGeo, quayPavilionMat);
      plinthMesh.position.set(px, plinthH / 2 + 0.02, pz);
      plinthMesh.castShadow = true;
      plinthMesh.receiveShadow = true;

      const glassGeo = registry.track(
        createBeveledSlabGeometry(pw * 0.90, pd * 0.88, glassH, 0.38, 0.02)
      );
      const glassMesh = new THREE.Mesh(glassGeo, landmarkGlassMat);
      glassMesh.position.set(px, plinthH + glassH / 2 + 0.02, pz);
      glassMesh.castShadow = true;

      const roofGeo = registry.track(createBeveledSlabGeometry(pw + 0.36, pd + 0.32, roofH, 0.56, 0.05));
      const roofMesh = new THREE.Mesh(roofGeo, quayPavilionMat);
      roofMesh.position.set(px, plinthH + glassH + roofH / 2 + 0.02, pz);
      roofMesh.castShadow = true;
      roofMesh.receiveShadow = true;

      group.add(plinthMesh, glassMesh, roofMesh);
      return;
    }

    const typeIdx =
      obs.crownStyle === 'stepped'
        ? 0
        : obs.crownStyle === 'spire'
          ? 1
          : idx % 2 === 0
            ? 2
            : 3;
    allSkyscrapers.push({
      x: cx,
      z: cz,
      w,
      h,
      d,
      rotY: 0,
      typeIdx,
      hasBeacon: h >= 11.5,
    });
  });

  // (b) 28 sculpted background skyline towers expanding the Saigon metropolitan horizon (47 total!)
  const horizonSpecs: Array<[number, number, number, number, number, number]> = [
    [-46, -34, 3.8, 12.6, 3.4, 0],
    [-40, -40, 4.2, 15.2, 3.6, 1],
    [-32, -44, 3.6, 13.8, 3.2, 2],
    [-24, -46, 4.0, 16.4, 3.5, 0],
    [-16, -48, 3.8, 14.2, 3.4, 3],
    [-8, -46, 4.4, 17.2, 3.6, 1],
    [2, -45, 3.9, 13.6, 3.4, 2],
    [11, -47, 4.1, 15.8, 3.5, 0],
    [20, -44, 3.6, 14.4, 3.2, 3],
    [30, -46, 4.0, 16.0, 3.6, 1],
    [39, -38, 3.8, 13.4, 3.2, 2],
    [46, -32, 4.0, 11.8, 3.4, 0],
    [52, -26, 3.6, 10.6, 3.0, 3],
    [-52, -26, 3.8, 11.4, 3.2, 2],
    [-42, -24, 3.2, 9.6, 2.8, 1],
    [42, -22, 3.4, 10.2, 3.0, 0],
    [-22, -38, 3.2, 11.8, 2.8, 2],
    [-3, -34, 3.4, 10.4, 2.9, 3],
    [18, -40, 3.5, 13.2, 3.0, 1],
    [26, -36, 3.2, 11.4, 2.8, 0],
    // Distant South / East Thu Thiem skyline
    [-44, 42, 3.8, 12.2, 3.4, 2],
    [-34, 48, 4.0, 13.8, 3.4, 0],
    [-18, 49, 3.6, 11.2, 3.2, 3],
    [4, 52, 4.2, 12.8, 3.6, 1],
    [18, 50, 3.8, 14.0, 3.4, 2],
    [44, 46, 4.0, 13.2, 3.4, 0],
    [52, 34, 3.6, 11.6, 3.2, 3],
    [-48, 30, 3.6, 10.8, 3.0, 1],
  ];
  for (const [hx, hz, hw, hh, hd, tIdx] of horizonSpecs) {
    allSkyscrapers.push({
      x: hx,
      z: hz,
      w: hw,
      h: hh,
      d: hd,
      rotY: ((hx + hz) % 3) * 0.08,
      typeIdx: tIdx,
      hasBeacon: hh >= 14.0,
    });
  }

  // Batch into 4 InstancedMeshes (1 per crown typology = 4 draw calls for 47 skyscrapers!)
  const beaconPositions: Array<[number, number, number]> = [];
  for (let t = 0; t < 4; t += 1) {
    const groupSpecs = allSkyscrapers.filter((s) => s.typeIdx === t);
    if (groupSpecs.length === 0) continue;
    const inst = new THREE.InstancedMesh(typologies[t], skyscraperMat, groupSpecs.length);
    inst.receiveShadow = true;
    const tint = new THREE.Color();
    groupSpecs.forEach((spec, idx) => {
      dummy.position.set(spec.x, 0, spec.z);
      dummy.rotation.set(0, spec.rotY, 0);
      dummy.scale.set(spec.w, spec.h, spec.d);
      dummy.updateMatrix();
      inst.setMatrixAt(idx, dummy.matrix);
      // Subtle architectural facade tonal diversity (cool sapphire glass / silver steel / warm titanium)
      const shade = 0.86 + ((idx * 37 + t * 19) % 10) * 0.024;
      tint.setRGB(shade * 0.88, shade * 0.96, shade * 1.08);
      inst.setColorAt(idx, tint);

      if (spec.hasBeacon) {
        beaconPositions.push([spec.x, spec.h + 0.16, spec.z]);
      }
    });
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    group.add(inst);
  }

  // Instanced Rooftop Red Aviation Obstruction Beacons (1 draw call!)
  const roofBeaconGeo = registry.track(new THREE.SphereGeometry(0.11, 6, 5));
  const roofBeaconMat = registry.track(
    new THREE.MeshBasicMaterial({ color: 0xff3b3b, toneMapped: false })
  );
  const roofBeacons = new THREE.InstancedMesh(roofBeaconGeo, roofBeaconMat, Math.max(1, beaconPositions.length));
  beaconPositions.forEach(([bx, by, bz], idx) => {
    dummy.position.set(bx, by, bz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    roofBeacons.setMatrixAt(idx, dummy.matrix);
    if (idx < 10) {
      envHalos.push({ position: [bx, by, bz], scale: 0.9, colorHex: '#FF3636' });
    }
  });
  roofBeacons.instanceMatrix.needsUpdate = true;
  group.add(roofBeacons);

  // =========================================================================
  // 7. SWEPT CURVED U-GIRDER METRO LINE-1 VIADUCT, Y-PIERS, SKY STATION & 3-CAR HITACHI TRAIN
  // =========================================================================
  const viaductSamplePts: THREE.Vector3[] = [];
  for (let i = 0; i <= 24; i += 1) {
    const u = -1.14 + (i / 24) * 2.28;
    const pt = evaluateMetroViaductPoint(u);
    viaductSamplePts.push(new THREE.Vector3(pt.x, pt.y, pt.z));
  }
  const metroGeos = createMetroInfrastructureGeometries(viaductSamplePts);
  registry.trackMany([
    metroGeos.viaductGirderGeo,
    metroGeos.yPierGeo,
    metroGeos.stationCanopyRibsGeo,
    metroGeos.stationGlassVaultGeo,
    metroGeos.trainBodyGeo,
    metroGeos.trainNoseBodyGeo,
  ]);

  const viaductMesh = new THREE.Mesh(metroGeos.viaductGirderGeo, concreteMat);
  viaductMesh.castShadow = true;
  viaductMesh.receiveShadow = true;
  group.add(viaductMesh);

  // 11 Sculpted Flared Concrete Y-Piers (1 draw call!)
  const pierCount = 11;
  const yPiers = new THREE.InstancedMesh(metroGeos.yPierGeo, concreteMat, pierCount);
  yPiers.castShadow = true;
  yPiers.receiveShadow = true;
  for (let p = 0; p < pierCount; p += 1) {
    const u = -0.98 + (p / (pierCount - 1)) * 1.96;
    const pt = evaluateMetroViaductPoint(u);
    dummy.position.set(pt.x, -0.18, pt.z);
    dummy.rotation.set(0, pt.yawRad, 0);
    dummy.scale.set(1, (pt.y + 0.14) / 3.22, 1);
    dummy.updateMatrix();
    yPiers.setMatrixAt(p, dummy.matrix);
  }
  yPiers.instanceMatrix.needsUpdate = true;
  group.add(yPiers);

  // Rib-Vaulted Elevated Glass Sky Station (at u = 0.44 — clear of all Thu Thiem pavilions!)
  const stPt = evaluateMetroViaductPoint(0.44);
  const stationGroup = new THREE.Group();
  stationGroup.position.set(stPt.x, stPt.y + 0.14, stPt.z);
  stationGroup.rotation.y = stPt.yawRad;

  const stationGlassMat = registry.track(
    new THREE.MeshPhysicalMaterial({
      color: 0xcbe8ff,
      emissive: new THREE.Color('#38BDF8'),
      emissiveIntensity: 0.28,
      roughness: 0.12,
      metalness: 0.18,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
    })
  );
  const stationRibs = new THREE.Mesh(metroGeos.stationCanopyRibsGeo, bronzeMat);
  stationRibs.castShadow = true;
  const stationVault = new THREE.Mesh(metroGeos.stationGlassVaultGeo, stationGlassMat);
  stationGroup.add(stationRibs, stationVault);
  group.add(stationGroup);

  // Articulated Beveled 3-Car Hitachi HCMC Metro Line-1 Train
  const trainShellMat = registry.track(
    new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.22, metalness: 0.56 })
  );
  const trainStripeMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: new THREE.Color('#0284C7'),
      emissiveIntensity: 0.9,
      roughness: 0.24,
    })
  );
  const trainWinMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0xfff3cc,
      emissive: new THREE.Color('#FBBF24'),
      emissiveIntensity: 1.25,
      roughness: 0.16,
      toneMapped: false,
    })
  );
  const trainHeadlightMat = registry.track(
    new THREE.MeshBasicMaterial({ color: 0xdff6ff, toneMapped: false })
  );

  const stripeGeo = registry.track(new THREE.BoxGeometry(1.11, 0.14, 2.75));
  const winGeo = registry.track(new THREE.BoxGeometry(1.09, 0.22, 2.45));
  const noseLampGeo = registry.track(new THREE.BoxGeometry(0.74, 0.12, 0.10));
  const metroCarGroups: THREE.Group[] = [0, 1, 2].map((idx) => {
    const car = new THREE.Group();
    const shell = new THREE.Mesh(
      idx === 0 ? metroGeos.trainNoseBodyGeo : metroGeos.trainBodyGeo,
      trainShellMat
    );
    shell.castShadow = true;
    const stripe = new THREE.Mesh(stripeGeo, trainStripeMat);
    stripe.position.y = -0.14;
    const win = new THREE.Mesh(winGeo, trainWinMat);
    win.position.y = 0.11;
    car.add(shell, stripe, win);

    if (idx === 0) {
      const lamp = new THREE.Mesh(noseLampGeo, trainHeadlightMat);
      lamp.position.set(0, -0.06, 1.56);
      car.add(lamp);
    }
    group.add(car);
    return car;
  });

  // =========================================================================
  // 8. 3 SCULPTED POINTED-BOW SAIGON RIVER YACHTS / WATERBUS CRUISERS
  // =========================================================================
  const yachtGeos = createSculptedRiverYachtGeometries();
  registry.trackMany([
    yachtGeos.hullGeo,
    yachtGeos.deckGeo,
    yachtGeos.cabinGlassGeo,
    yachtGeos.cabinRoofGeo,
  ]);
  const yachtHullMat = registry.track(
    new THREE.MeshStandardMaterial({ color: 0xf8f6f2, roughness: 0.22, metalness: 0.18 })
  );
  const yachtTeakMat = registry.track(
    new THREE.MeshStandardMaterial({ color: 0x9c7348, roughness: 0.62, metalness: 0.05 })
  );
  const yachtGlassMat = registry.track(
    new THREE.MeshPhysicalMaterial({
      color: 0x162538,
      emissive: new THREE.Color('#FFCB7A'),
      emissiveIntensity: 0.52,
      roughness: 0.08,
      metalness: 0.35,
      reflectivity: 0.95,
    })
  );

  const yachtGroups: THREE.Group[] = [0, 1, 2].map(() => {
    const yGrp = new THREE.Group();
    const hull = new THREE.Mesh(yachtGeos.hullGeo, yachtHullMat);
    hull.castShadow = true;
    const deck = new THREE.Mesh(yachtGeos.deckGeo, yachtTeakMat);
    const cabin = new THREE.Mesh(yachtGeos.cabinGlassGeo, yachtGlassMat);
    const roof = new THREE.Mesh(yachtGeos.cabinRoofGeo, yachtHullMat);
    yGrp.add(hull, deck, cabin, roof);
    group.add(yGrp);
    return yGrp;
  });

  // =========================================================================
  // 9. SINGLE-PASS NATIVE GLSL OPTICAL HDR GLOW HALOS (SWIFTSHADER & GPU PARITY!)
  // =========================================================================
  const haloPlaneGeo = registry.track(new THREE.PlaneGeometry(1, 1));
  const haloMat = createOpticalGlowBillboardMaterial();
  haloMat.userData.tvtCustomShader = 'OpticalGlowHDRGLSL';
  registry.track(haloMat);
  const haloMesh = new THREE.InstancedMesh(haloPlaneGeo, haloMat, envHalos.length);
  haloMesh.frustumCulled = false;
  haloMesh.renderOrder = 6;
  const hColor = new THREE.Color();
  envHalos.forEach((anchor, idx) => {
    dummy.position.set(anchor.position[0], anchor.position[1], anchor.position[2]);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(anchor.scale, anchor.scale, 1);
    dummy.updateMatrix();
    haloMesh.setMatrixAt(idx, dummy.matrix);
    hColor.set(anchor.colorHex);
    haloMesh.setColorAt(idx, hColor);
  });
  haloMesh.instanceMatrix.needsUpdate = true;
  if (haloMesh.instanceColor) haloMesh.instanceColor.needsUpdate = true;
  group.add(haloMesh);

  // =========================================================================
  // 10. BALCONY POV ARCHITECTURAL TERRACE BALUSTRADE (SHOWN ONLY IN BALCONY POV)
  // =========================================================================
  const balconyPovGroup = new THREE.Group();
  balconyPovGroup.visible = false;
  const povFloorGeo = registry.track(new THREE.BoxGeometry(5.6, 0.10, 1.85));
  const povFloor = new THREE.Mesh(povFloorGeo, quayStoneMat);
  povFloor.position.set(0, -1.04, 0.72);
  const povGlassGeo = registry.track(new THREE.BoxGeometry(5.5, 0.42, 0.035));
  const povGlassMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0xbce0f5,
      roughness: 0.10,
      metalness: 0.22,
      transparent: true,
      opacity: 0.18,
    })
  );
  const povGlass = new THREE.Mesh(povGlassGeo, povGlassMat);
  povGlass.position.set(0, -0.78, 1.56);
  const povRailGeo = registry.track(new THREE.BoxGeometry(5.6, 0.04, 0.065));
  const povRail = new THREE.Mesh(povRailGeo, bronzeMat);
  povRail.position.set(0, -0.56, 1.56);
  const povSoffitGeo = registry.track(new THREE.BoxGeometry(5.8, 0.12, 1.9));
  const povSoffit = new THREE.Mesh(povSoffitGeo, quayStoneMat);
  povSoffit.position.set(0, 1.24, 0.65);
  balconyPovGroup.add(povFloor, povGlass, povRail, povSoffit);
  group.add(balconyPovGroup);

  // =========================================================================
  // 11. INTERACTIVE 3D SIGHTLINE LASER PROBES (SYNCED 1:1 TO SKYLINE_OBSTACLES)
  // =========================================================================
  const sightlineProbes = new SightlineLaserProbes();
  group.add(sightlineProbes.group);

  const worldObstaclesForSightline: SkylineAabbObstacle[] = SKYLINE_OBSTACLES.map((o) => ({
    id: o.id,
    name: o.nameEn,
    min: o.worldMin,
    max: o.worldMax,
  }));

  let lastSightlineSig = '';
  const boatUniformTuples: Array<[number, number, number, number]> = [
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ];

  return {
    group,
    sightlineProbes,

    updateFrame({
      kitAtmo,
      saigonAtmo,
      elapsedSec,
      isBalconyPov,
      isCutawayActive,
      selectedUnit,
      activeLandmarkId,
      scratchMatrix,
      scratchQuat,
      scratchEuler,
      scratchVecA,
      scratchVecB,
    }) {
      // Hide floating tower/crown optical halos during Solid-Poche Cutaway close-up
      haloMesh.visible = !isCutawayActive;
      // 1. Update 3 sculpted river yachts & live Kelvin V-wakes in WaterFresnelGLSL
      const yachtPoses = computeRiverYachtPoses(elapsedSec);
      for (let i = 0; i < yachtPoses.length; i += 1) {
        const yp = yachtPoses[i];
        const yg = yachtGroups[i];
        yg.position.set(yp.x, yp.y + Math.sin(elapsedSec * 1.8 + i) * 0.025, yp.z);
        yg.rotation.y = yp.meshYawRad;
        yg.scale.setScalar(yp.scale);
        boatUniformTuples[i][0] = yp.x;
        boatUniformTuples[i][1] = yp.z;
        boatUniformTuples[i][2] = yp.wakeHeadingRad;
        boatUniformTuples[i][3] = yp.wakeStrength;
      }

      updateWaterUniforms(waterMat, kitAtmo, elapsedSec, boatUniformTuples);
      // Calibrate water fog factor for world-scale river distance (zero horizon fog seam!)
      waterMat.uniforms.uFogDensity.value = Math.max(0.0022, kitAtmo.fogDensity * 4.8);

      // 2. Update illuminated skyline, Ba Son pylon, bollards & single-pass optical glow halos
      const glow = saigonAtmo.interiorGlowFactor;
      const night = saigonAtmo.nightFactor;
      // Refined Golden-Hour sapphire-silver glass reflections -> subtle cosmopolitan night office sparkle at 20:30!
      skyscraperMat.emissiveIntensity = 0.03 + glow * 0.10 + night * 0.56;
      landmarkGlassMat.emissiveIntensity = 0.05 + glow * 0.14 + night * 0.66;
      bridgePylonMat.emissiveIntensity = 0.04 + glow * 0.24 + night * 0.45;
      cableMat.emissiveIntensity = 0.08 + glow * 0.35 + night * 0.55;
      lmLedMat.emissiveIntensity = 0.75 + glow * 1.65;
      bollardMat.emissiveIntensity = 0.4 + glow * 1.55;
      stationGlassMat.emissiveIntensity = 0.14 + glow * 0.55;
      yachtGlassMat.emissiveIntensity = 0.18 + glow * 0.82;

      haloMat.uniforms.uTime.value = elapsedSec;
      haloMat.uniforms.uGlobalIntensity.value = 0.34 + glow * 0.68 + night * 0.25;

      // 3. Animate Ba Son Bridge traffic headlight/taillight streaks (zero-allocation matrix update)
      const trafficPoses = computeBaSonTrafficPoses(
        elapsedSec,
        BASON_BRIDGE_ORIGIN,
        BASON_BRIDGE_YAW,
        trafficCount
      );
      scratchVecB.set(1, 1, 1);
      for (let i = 0; i < trafficPoses.length; i += 1) {
        const tp = trafficPoses[i];
        scratchVecA.set(tp.x, tp.y, tp.z);
        scratchEuler.set(0, tp.yawRad, 0);
        scratchQuat.setFromEuler(scratchEuler);
        scratchMatrix.compose(scratchVecA, scratchQuat, scratchVecB);
        bridgeTraffic.setMatrixAt(i, scratchMatrix);
      }
      bridgeTraffic.instanceMatrix.needsUpdate = true;

      // 4. Animate 3-Car Articulated Hitachi Metro Line-1 Train (offset +3.2s puts train in hero frame on arrival!)
      const metro = computeMetroTrainTelemetry(elapsedSec + 3.2);
      for (let i = 0; i < metro.cars.length; i += 1) {
        const c = metro.cars[i];
        metroCarGroups[i].position.set(c.x, c.y, c.z);
        metroCarGroups[i].rotation.y = c.yawRad;
      }

      // 5. Align Balcony POV architectural foreground terrace if active
      balconyPovGroup.visible = isBalconyPov;
      if (isBalconyPov) {
        const bp = selectedUnit.balconyWorldPos;
        let look = selectedUnit.balconyLookTarget;
        if (activeLandmarkId && activeLandmarkId !== 'ALL') {
          const lm = LANDMARK_ANCHORS[activeLandmarkId as LandmarkId];
          if (lm) look = lm.worldTarget;
        }
        balconyPovGroup.position.set(bp.x, bp.y, bp.z);
        balconyPovGroup.rotation.y = Math.atan2(look.x - bp.x, look.z - bp.z);
      }

      return metro;
    },

    updateSightlines({ unit, showSightlineLasers, activeLandmarkId }) {
      const sig = `${unit.id}:${showSightlineLasers}:${activeLandmarkId ?? 'none'}`;
      if (sig === lastSightlineSig) return;
      lastSightlineSig = sig;

      if (!showSightlineLasers) {
        sightlineProbes.group.visible = false;
        return;
      }

      sightlineProbes.group.visible = true;
      const origin: readonly [number, number, number] = [
        unit.balconyWorldPos.x,
        unit.balconyWorldPos.y,
        unit.balconyWorldPos.z,
      ];
      const targets =
        activeLandmarkId && activeLandmarkId !== 'ALL'
          ? [LANDMARK_ANCHORS[activeLandmarkId as LandmarkId]].filter(Boolean)
          : LANDMARK_LIST;

      const probes: SightlineProbeInput[] = targets.map((lm) => {
        const target: readonly [number, number, number] = [
          lm.worldTarget.x,
          lm.worldTarget.y,
          lm.worldTarget.z,
        ];
        const evalWorld = evaluateRayAabbSightline(
          origin,
          target,
          worldObstaclesForSightline,
          lm.obstacleId
        );
        // Scale world-unit distance back to true architectural meters for crisp badge labels
        return {
          id: lm.id,
          label: lm.nameEn,
          originWorld: origin,
          targetWorld: target,
          evaluation: {
            ...evalWorld,
            distanceMeters: Number((evalWorld.distanceMeters / TOWER_WORLD_SCALE).toFixed(0)),
          },
        };
      });

      sightlineProbes.setProbes(probes);
    },

    projectSightlineBadges(camera, viewportWidth, viewportHeight) {
      if (!sightlineProbes.group.visible) return [];
      return sightlineProbes.projectBadges(camera, viewportWidth, viewportHeight);
    },

    disposeDynamic() {
      sightlineProbes.dispose();
    },
  };
}
