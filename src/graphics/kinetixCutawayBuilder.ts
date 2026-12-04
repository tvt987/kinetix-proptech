/**
 * Kinetix PropTech v6.0 — Solid-Poché 3D Architectural Section Cutaway Builder
 * Slices cleanly at `cutawayFloor`, capping structural walls with solid obsidian-charcoal
 * poché + warm brushed-brass bevel rim (`SectionCutawayGLSL`), extruding exact 3D room
 * polygons from `residences36.ts`, live-swapping all 4 staging PBR material palettes,
 * highlighting `activeFloorplanRoomId`, animating twin express glass elevators inside the core,
 * and projecting 3D `measurementPins` onto the floorplate!
 */
import * as THREE from 'three';
import type {
  MeasurementPin,
  ResidenceUnit36,
  StagingStyle,
} from '../types/studioContract';
import {
  floorToWorldY,
  getFloorFootprintScale,
} from '../data/residences36';
import {
  TOWER_WORLD_DEPTH,
  TOWER_WORLD_WIDTH,
  mapFloorplanMetersToCutawayWorld,
  mapUnitRoomsToCutawayWorld,
} from '../engines/skyTower3dEngine';
import type { DisposableRegistry, PbrTextureStack } from './proceduralPbrFoundry';
import {
  createSectionCutawayMaterial,
  updateSectionCutawayUniforms,
} from './glslShaderLibrary';
import {
  createBeveledSlabGeometry,
  createCutawayFurnitureKit,
  createPerimeterBalustradeGeometry,
} from './kinetixArchGeometry';
import { getStagingPalette } from './kinetixStagingPalettes';

export interface CutawayTextures {
  travertine: PbrTextureStack;
  smokedOak: PbrTextureStack;
  concrete: PbrTextureStack;
  bronze: PbrTextureStack;
}

export interface KinetixCutawayController {
  readonly group: THREE.Group;
  syncState(params: {
    cutawayFloor: number | null;
    unit: ResidenceUnit36;
    stagingStyle: StagingStyle;
    activeRoomId: string | null;
    measurementPins: readonly MeasurementPin[];
    timeSec: number;
    sunDir: readonly [number, number, number];
    sunColorHex: string;
    ambientColorHex: string;
  }): void;
  disposeDynamic(): void;
}

export function buildKinetixCutaway(
  textures: CutawayTextures,
  registry: DisposableRegistry
): KinetixCutawayController {
  const group = new THREE.Group();
  group.name = 'kinetix-solid-poche-cutaway';
  group.visible = false;

  const dynamicFloorGroup = new THREE.Group();
  const measurementGroup = new THREE.Group();
  group.add(dynamicFloorGroup, measurementGroup);

  // Shared sculpted miniature furniture geometries (disposed via registry)
  const furnitureKit = createCutawayFurnitureKit();
  registry.trackMany([
    furnitureKit.sofaGeo,
    furnitureKit.bedGeo,
    furnitureKit.islandGeo,
    furnitureKit.diningGeo,
    furnitureKit.loungeChairGeo,
  ]);

  // Custom SectionCutawayGLSL structural poché perimeter shell (solid dark fill + warm brass cut rim!)
  const sectionWallMat = createSectionCutawayMaterial({
    baseColorHex: '#EAE2D4',
    pocheColorHex: '#1D222B',
    rimColorHex: '#D8B067',
    rimWidth: 0.14,
    cutHeight: 1000,
    cutEnabled: true,
  });
  registry.track(sectionWallMat);

  // Live-swapped Staging PBR Materials with warm architectural gallery bounce lift (zero extra PointLight shader overhead!)
  const floorPrimaryMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0xe7dccb,
      map: textures.travertine.map,
      normalMap: textures.travertine.normalMap,
      roughnessMap: textures.travertine.roughnessMap,
      emissive: new THREE.Color('#4A3B28'),
      emissiveIntensity: 0.36,
      roughness: 0.42,
      metalness: 0.06,
    })
  );
  const floorSecondaryMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0xcbb89d,
      map: textures.smokedOak.map,
      normalMap: textures.smokedOak.normalMap,
      roughnessMap: textures.smokedOak.roughnessMap,
      emissive: new THREE.Color('#3D2E1E'),
      emissiveIntensity: 0.32,
      roughness: 0.52,
      metalness: 0.04,
    })
  );
  const floorBalconyMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0xd8cebe,
      map: textures.concrete.map,
      normalMap: textures.concrete.normalMap,
      roughnessMap: textures.concrete.roughnessMap,
      emissive: new THREE.Color('#3B342A'),
      emissiveIntensity: 0.28,
      roughness: 0.56,
      metalness: 0.05,
    })
  );
  const partitionWallMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0xf3ede3,
      emissive: new THREE.Color('#52483B'),
      emissiveIntensity: 0.34,
      roughness: 0.62,
      metalness: 0.02,
    })
  );
  const pocheCapMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0x161b26,
      roughness: 0.48,
      metalness: 0.22,
    })
  );
  const brassRimMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0xd6b065,
      map: textures.bronze.map,
      roughnessMap: textures.bronze.roughnessMap,
      metalnessMap: textures.bronze.metalnessMap,
      emissive: new THREE.Color('#D8A852'),
      emissiveIntensity: 0.48,
      roughness: 0.24,
      metalness: 0.88,
    })
  );
  const sofaMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0xf4eee4,
      emissive: new THREE.Color('#4E4438'),
      emissiveIntensity: 0.36,
      roughness: 0.74,
    })
  );
  const bedMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0xfaf7f2,
      emissive: new THREE.Color('#544C42'),
      emissiveIntensity: 0.38,
      roughness: 0.72,
    })
  );
  const kitchenMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0xf5f0e8,
      map: textures.travertine.map,
      emissive: new THREE.Color('#504639'),
      emissiveIntensity: 0.36,
      roughness: 0.24,
      metalness: 0.08,
    })
  );
  const activeRoomHighlightMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: 0xf6cf78,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    })
  );
  const rulerLineMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0xf9d884,
      emissive: new THREE.Color('#F5B942'),
      emissiveIntensity: 1.45,
      toneMapped: false,
    })
  );

  // Express glass elevator core visible cleanly when sliced
  const coreGlassMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0x5da9d6,
      emissive: new THREE.Color('#1d6fa3'),
      emissiveIntensity: 0.45,
      roughness: 0.14,
      metalness: 0.28,
      transparent: true,
      opacity: 0.52,
    })
  );
  const liftCabMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0xffe4a8,
      emissive: new THREE.Color('#F5A623'),
      emissiveIntensity: 1.4,
      toneMapped: false,
    })
  );
  const liftCabGeo = registry.track(new THREE.BoxGeometry(0.28, 0.36, 0.28));
  const liftCabA = new THREE.Mesh(liftCabGeo, liftCabMat);
  const liftCabB = new THREE.Mesh(liftCabGeo, liftCabMat);

  // High-contrast interior staging accent materials (turquoise infinity pool + contrasting woven salon rug)
  const poolTileMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0x22b8dc,
      emissive: new THREE.Color('#14A2C8'),
      emissiveIntensity: 0.58,
      roughness: 0.16,
      metalness: 0.12,
    })
  );
  const salonRugMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0x3b485b,
      emissive: new THREE.Color('#1B2432'),
      emissiveIntensity: 0.35,
      roughness: 0.92,
      metalness: 0.02,
    })
  );
  const accentThrowMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0xd8a852,
      emissive: new THREE.Color('#7C5A22'),
      emissiveIntensity: 0.4,
      roughness: 0.68,
      metalness: 0.08,
    })
  );

  group.add(liftCabA, liftCabB);

  const dynamicDisposables: Array<{ dispose(): void }> = [];
  const measurementDisposables: Array<{ dispose(): void }> = [];
  const roomHighlightMeshes = new Map<string, THREE.Mesh>();

  let builtKey = '';
  let builtPinSignature = '';
  let lastStyle: StagingStyle | null = null;

  const clearDynamicFloor = () => {
    while (dynamicFloorGroup.children.length > 0) {
      dynamicFloorGroup.remove(dynamicFloorGroup.children[0]);
    }
    for (const d of dynamicDisposables) {
      d.dispose();
    }
    dynamicDisposables.length = 0;
    roomHighlightMeshes.clear();
  };

  const clearMeasurements = () => {
    while (measurementGroup.children.length > 0) {
      measurementGroup.remove(measurementGroup.children[0]);
    }
    for (const d of measurementDisposables) {
      d.dispose();
    }
    measurementDisposables.length = 0;
  };

  const applyStagingStyle = (style: StagingStyle) => {
    if (lastStyle === style) return;
    lastStyle = style;
    const pal = getStagingPalette(style);
    floorPrimaryMat.color.set(pal.floorPrimaryHex);
    floorPrimaryMat.roughness = pal.floorRoughness;
    floorPrimaryMat.metalness = pal.floorMetalness;
    floorSecondaryMat.color.set(pal.floorSecondaryHex);
    floorBalconyMat.color.set(pal.floorBalconyHex);
    partitionWallMat.color.set(pal.wallPlasterHex);
    pocheCapMat.color.set(pal.wallPocheCapHex);
    brassRimMat.color.set(pal.trimMetalHex);
    brassRimMat.metalness = pal.trimMetalness;
    brassRimMat.roughness = pal.trimRoughness;
    sofaMat.color.set(pal.sofaHex);
    bedMat.color.set(pal.bedLinenHex);
    kitchenMat.color.set(pal.kitchenStoneHex);
  };

  const rebuildFloorplate = (cutawayFloor: number, unit: ResidenceUnit36) => {
    clearDynamicFloor();
    const sliceY = floorToWorldY(cutawayFloor);
    const scale = getFloorFootprintScale(cutawayFloor);
    const slabW = TOWER_WORLD_WIDTH * scale;
    const slabD = TOWER_WORLD_DEPTH * scale;
    const wallH = 0.40;

    // 1. Solid architectural foundation sub-slab
    const baseDeckGeo = createBeveledSlabGeometry(slabW + 0.36, slabD + 0.36, 0.14, 0.72 * scale, 0.025);
    dynamicDisposables.push(baseDeckGeo);
    const baseDeck = new THREE.Mesh(baseDeckGeo, pocheCapMat);
    baseDeck.position.set(0, sliceY + 0.02, 0);
    baseDeck.receiveShadow = true;
    dynamicFloorGroup.add(baseDeck);

    // 2. SectionCutawayGLSL perimeter structural wall ring with solid poché + brushed-brass top bevel!
    const perimShellGeo = createPerimeterBalustradeGeometry(
      slabW,
      slabD,
      wallH + 0.18,
      0.66 * scale,
      0.16
    );
    dynamicDisposables.push(perimShellGeo);
    const perimShell = new THREE.Mesh(perimShellGeo, sectionWallMat);
    perimShell.position.set(0, sliceY + 0.06, 0);
    perimShell.castShadow = true;
    dynamicFloorGroup.add(perimShell);

    // 3. Crisp physical brushed-brass section bevel rim crowning the exact cut line
    const brassRimGeo = createPerimeterBalustradeGeometry(
      slabW + 0.03,
      slabD + 0.03,
      0.038,
      0.66 * scale,
      0.18
    );
    dynamicDisposables.push(brassRimGeo);
    const brassRim = new THREE.Mesh(brassRimGeo, brassRimMat);
    brassRim.position.set(0, sliceY + wallH + 0.06, 0);
    dynamicFloorGroup.add(brassRim);

    // 4. Illuminated central express lift shaft core
    const coreGeo = new THREE.BoxGeometry(0.95, sliceY + 0.35, 0.85);
    dynamicDisposables.push(coreGeo);
    const coreShaft = new THREE.Mesh(coreGeo, coreGlassMat);
    coreShaft.position.set(0, (sliceY + 0.35) / 2, -slabD * 0.28);
    dynamicFloorGroup.add(coreShaft);

    // 5. Extruded 3D Rooms from exact `residences36.ts` polygons + Solid-Poché Interior Partitions + Furniture!
    const worldRooms = mapUnitRoomsToCutawayWorld(unit);
    for (const room of worldRooms) {
      if (room.polygonXZ.length < 3) continue;

      const shape = new THREE.Shape();
      room.polygonXZ.forEach(([rx, rz], idx) => {
        if (idx === 0) shape.moveTo(rx, -rz);
        else shape.lineTo(rx, -rz);
      });
      shape.closePath();

      // Floor surface tile with live-swapped staging PBR material
      const floorGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.045, bevelEnabled: false });
      floorGeo.rotateX(-Math.PI / 2);
      dynamicDisposables.push(floorGeo);

      const isPoolTerrace =
        room.isBalcony && /pool|infinity|spa|hồ bơi/i.test(`${room.nameEn} ${room.nameVi}`);
      const floorMat = isPoolTerrace
        ? poolTileMat
        : room.isBalcony
          ? floorBalconyMat
          : room.zone === 'bedroom' || room.zone === 'study'
            ? floorSecondaryMat
            : floorPrimaryMat;
      const floorMesh = new THREE.Mesh(floorGeo, floorMat);
      floorMesh.position.set(0, sliceY + 0.095, 0);
      floorMesh.receiveShadow = true;
      dynamicFloorGroup.add(floorMesh);

      // Interactive room highlight overlay mesh (pulsed when hovered/selected in 2D CAD Studio)
      const hlGeo = new THREE.ShapeGeometry(shape);
      hlGeo.rotateX(-Math.PI / 2);
      dynamicDisposables.push(hlGeo);
      const hlMesh = new THREE.Mesh(hlGeo, activeRoomHighlightMat);
      hlMesh.position.set(0, sliceY + 0.148, 0);
      hlMesh.visible = false;
      dynamicFloorGroup.add(hlMesh);
      roomHighlightMeshes.set(room.id, hlMesh);

      // Solid interior partition walls around non-balcony rooms with charcoal poché top cap!
      if (!room.isBalcony) {
        const w = Math.max(0.18, room.widthWorld);
        const d = Math.max(0.18, room.depthWorld);
        const [cx, cz] = room.centerXZ;
        const t = 0.055;

        const wallSpecs: Array<[number, number, number, number]> = [
          [cx, cz - d / 2, w, t],
          [cx - w / 2, cz, t, d],
        ];
        for (const [wx, wz, ww, wd] of wallSpecs) {
          const wGeo = new THREE.BoxGeometry(ww, wallH * 0.88, wd);
          const capGeo = new THREE.BoxGeometry(ww + 0.01, 0.032, wd + 0.01);
          dynamicDisposables.push(wGeo, capGeo);

          const wMesh = new THREE.Mesh(wGeo, partitionWallMat);
          wMesh.position.set(wx, sliceY + 0.12 + (wallH * 0.88) / 2, wz);
          wMesh.castShadow = true;
          wMesh.receiveShadow = true;

          const capMesh = new THREE.Mesh(capGeo, pocheCapMat);
          capMesh.position.set(wx, sliceY + 0.12 + wallH * 0.88 + 0.016, wz);
          dynamicFloorGroup.add(wMesh, capMesh);
        }
      }

      // Sculpted miniature architectural furniture fitted inside each room zone
      const [cx, cz] = room.centerXZ;
      const fitScale = Math.min(1.18, Math.max(0.68, Math.min(room.widthWorld, room.depthWorld) * 0.80));
      if (room.zone === 'living') {
        const rugGeo = new THREE.BoxGeometry(
          Math.min(room.widthWorld * 0.62, 1.35),
          0.025,
          Math.min(room.depthWorld * 0.56, 1.05)
        );
        dynamicDisposables.push(rugGeo);
        const rug = new THREE.Mesh(rugGeo, salonRugMat);
        rug.position.set(cx - room.widthWorld * 0.08, sliceY + 0.145, cz);
        dynamicFloorGroup.add(rug);

        const sofa = new THREE.Mesh(furnitureKit.sofaGeo, sofaMat);
        sofa.position.set(cx - room.widthWorld * 0.12, sliceY + 0.16, cz);
        sofa.scale.setScalar(fitScale);
        sofa.castShadow = true;
        dynamicFloorGroup.add(sofa);

        if (room.widthWorld > 1.2) {
          const dining = new THREE.Mesh(furnitureKit.diningGeo, accentThrowMat);
          dining.position.set(cx + room.widthWorld * 0.24, sliceY + 0.15, cz - room.depthWorld * 0.18);
          dining.scale.setScalar(fitScale * 0.86);
          dynamicFloorGroup.add(dining);
        }
      } else if (room.zone === 'bedroom') {
        const bed = new THREE.Mesh(furnitureKit.bedGeo, bedMat);
        bed.position.set(cx, sliceY + 0.15, cz);
        bed.scale.setScalar(fitScale * 0.96);
        bed.castShadow = true;
        const throwGeo = new THREE.BoxGeometry(0.46 * fitScale, 0.08, 0.24 * fitScale);
        dynamicDisposables.push(throwGeo);
        const throwMesh = new THREE.Mesh(throwGeo, accentThrowMat);
        throwMesh.position.set(cx, sliceY + 0.24, cz + 0.16 * fitScale);
        dynamicFloorGroup.add(bed, throwMesh);
      } else if (room.zone === 'kitchen') {
        const island = new THREE.Mesh(furnitureKit.islandGeo, kitchenMat);
        island.position.set(cx, sliceY + 0.15, cz);
        island.scale.setScalar(fitScale * 1.02);
        island.castShadow = true;
        dynamicFloorGroup.add(island);
      } else if (room.isBalcony && !isPoolTerrace) {
        const count = Math.min(2, Math.max(1, Math.floor(room.widthWorld / 1.6)));
        for (let b = 0; b < count; b += 1) {
          const offsetX = count === 1 ? 0 : (b / (count - 1) - 0.5) * (room.widthWorld * 0.56);
          const chair = new THREE.Mesh(furnitureKit.loungeChairGeo, sofaMat);
          chair.position.set(cx + offsetX, sliceY + 0.15, cz);
          chair.scale.setScalar(0.88);
          dynamicFloorGroup.add(chair);
        }
      }
    }
  };

  const rebuildMeasurementPins = (
    pins: readonly MeasurementPin[],
    unit: ResidenceUnit36,
    cutawayFloor: number
  ) => {
    clearMeasurements();
    const postGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.42, 8);
    const capGeo = new THREE.SphereGeometry(0.06, 10, 8);
    measurementDisposables.push(postGeo, capGeo);

    for (const pin of pins) {
      const a = mapFloorplanMetersToCutawayWorld(unit, pin.startM, cutawayFloor);
      const b = mapFloorplanMetersToCutawayWorld(unit, pin.endM, cutawayFloor);
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const len = Math.hypot(dx, dz);
      if (len < 0.05) continue;

      const beamGeo = new THREE.BoxGeometry(0.04, 0.04, len);
      measurementDisposables.push(beamGeo);
      const beam = new THREE.Mesh(beamGeo, rulerLineMat);
      beam.position.set((a.x + b.x) / 2, a.y + 0.18, (a.z + b.z) / 2);
      beam.rotation.y = Math.atan2(dx, dz);
      measurementGroup.add(beam);

      for (const pt of [a, b]) {
        const post = new THREE.Mesh(postGeo, rulerLineMat);
        post.position.set(pt.x, pt.y, pt.z);
        const cap = new THREE.Mesh(capGeo, rulerLineMat);
        cap.position.set(pt.x, pt.y + 0.22, pt.z);
        measurementGroup.add(post, cap);
      }
    }
  };

  return {
    group,

    syncState({
      cutawayFloor,
      unit,
      stagingStyle,
      activeRoomId,
      measurementPins,
      timeSec,
      sunDir,
      sunColorHex,
      ambientColorHex,
    }) {
      if (cutawayFloor === null) {
        group.visible = false;
        return;
      }

      group.visible = true;
      applyStagingStyle(stagingStyle);

      const sliceY = floorToWorldY(cutawayFloor);
      const cutTopY = sliceY + 0.46;
      updateSectionCutawayUniforms(sectionWallMat, cutTopY, true);
      (sectionWallMat.uniforms.uSunDirection.value as THREE.Vector3).set(
        sunDir[0],
        sunDir[1],
        sunDir[2]
      );
      (sectionWallMat.uniforms.uSunColor.value as THREE.Color).set(sunColorHex);
      (sectionWallMat.uniforms.uAmbientColor.value as THREE.Color).set(ambientColorHex);

      const nextKey = `${cutawayFloor}:${unit.id}`;
      if (builtKey !== nextKey) {
        builtKey = nextKey;
        rebuildFloorplate(cutawayFloor, unit);
      }

      const pinSig = `${nextKey}|${measurementPins.map((p) => `${p.id}:${p.lengthM}`).join(',')}`;
      if (builtPinSignature !== pinSig) {
        builtPinSignature = pinSig;
        rebuildMeasurementPins(measurementPins, unit, cutawayFloor);
      }

      // Pulse active CAD floorplan room highlight
      const pulse = 0.26 + 0.24 * Math.sin(timeSec * 4.2);
      activeRoomHighlightMat.opacity = pulse;
      for (const [rid, mesh] of roomHighlightMeshes.entries()) {
        mesh.visible = activeRoomId === rid;
      }

      // Animate express glass elevator cabs inside core below the cut plane
      const maxLiftY = Math.max(2.2, sliceY - 0.12);
      const coreZ = -(TOWER_WORLD_DEPTH * getFloorFootprintScale(cutawayFloor)) * 0.28;
      liftCabA.position.set(-0.22, 1.4 + ((Math.sin(timeSec * 0.72) + 1) / 2) * (maxLiftY - 1.4), coreZ);
      liftCabB.position.set(0.22, 1.4 + ((Math.cos(timeSec * 0.56) + 1) / 2) * (maxLiftY - 1.4), coreZ);
    },

    disposeDynamic() {
      clearDynamicFloor();
      clearMeasurements();
    },
  };
}
