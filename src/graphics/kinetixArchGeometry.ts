/**
 * Kinetix PropTech v6.0 — Bespoke Foster+Partners / Mir.no Procedural Geometry Foundry
 * Zero PS1 primitives: chamfered ExtrudeGeometry slabs, recessed corner loggias,
 * curved Royal Palms & multi-canopy Rain Trees, Ba Son leaning wishbone pylon,
 * lotus Bitexco, swept U-girder Metro viaduct & beveled Hitachi train, pointed-bow yachts,
 * 4 sculpted District 1 skyscraper typologies, and solid-poché cutaway furniture.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Safely normalizes attributes (non-indexed, position + normal + uv) and merges geometries,
 * disposing all temporary source buffers so zero GPU memory leaks.
 */
export function safeMergeGeometries(
  sourceGeos: THREE.BufferGeometry[],
  preserveColor = false
): THREE.BufferGeometry {
  const normalized: THREE.BufferGeometry[] = [];
  for (const raw of sourceGeos) {
    const g = raw.index ? raw.toNonIndexed() : raw.clone();
    if (!g.getAttribute('normal')) {
      g.computeVertexNormals();
    }
    const count = g.getAttribute('position').count;
    if (!g.getAttribute('uv')) {
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    if (preserveColor && !g.getAttribute('color')) {
      const cols = new Float32Array(count * 3);
      cols.fill(1);
      g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    }
    // Strip unexpected attributes so mergeGeometries never fails
    for (const key of Object.keys(g.attributes)) {
      if (key !== 'position' && key !== 'normal' && key !== 'uv' && (!preserveColor || key !== 'color')) {
        g.deleteAttribute(key);
      }
    }
    normalized.push(g);
    raw.dispose();
  }
  const merged = mergeGeometries(normalized, false);
  for (const g of normalized) {
    g.dispose();
  }
  if (!merged) {
    throw new Error('safeMergeGeometries: failed to merge normalized BufferGeometries');
  }
  return merged;
}

/**
 * Creates a rounded-chamfer architectural floorplate Shape centered at (0, 0).
 * Used for stepped podium terraces, cantilevered floor slabs, sky-garden decks, and crown caps.
 */
export function createChamferedRectShape(
  width: number,
  depth: number,
  cornerRadius: number
): THREE.Shape {
  const hw = width / 2;
  const hd = depth / 2;
  const r = Math.min(cornerRadius, hw * 0.42, hd * 0.42);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hd);
  shape.lineTo(hw - r, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
  shape.lineTo(hw, hd - r);
  shape.quadraticCurveTo(hw, hd, hw - r, hd);
  shape.lineTo(-hw + r, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
  shape.lineTo(-hw, -hd + r);
  shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
  return shape;
}

/**
 * Builds a beveled horizontal architectural slab centered in X/Y/Z with flat XZ orientation.
 */
export function createBeveledSlabGeometry(
  width: number,
  depth: number,
  thickness: number,
  cornerRadius: number,
  bevelSize = 0.032
): THREE.BufferGeometry {
  const shape = createChamferedRectShape(
    Math.max(0.2, width - bevelSize * 2),
    Math.max(0.2, depth - bevelSize * 2),
    Math.max(0.05, cornerRadius - bevelSize)
  );
  const extrudeDepth = Math.max(0.02, thickness - bevelSize * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: extrudeDepth,
    bevelEnabled: true,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments: 1,
    curveSegments: 5,
  });
  geo.rotateX(-Math.PI / 2);
  geo.center();
  // Normalize UVs in world meters for clean veined travertine PBR mapping
  const pos = geo.getAttribute('position');
  const uv = geo.getAttribute('uv');
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    uv.setXY(i, (x + z) * 0.22, (y + z * 0.5) * 0.22);
  }
  uv.needsUpdate = true;
  return geo;
}

/**
 * Builds a sweeping Zaha Hadid cantilevered curved balcony shape in 2D XY
 * (after rotateX(-PI/2), y=-hd maps to +Z South facing the Saigon River).
 */
export function createSweepingCurvedBalconyShape(
  width: number,
  depth: number,
  cornerRadius: number,
  frontFlare = 0.58,
  sideFlare = 0.22
): THREE.Shape {
  const hw = width / 2;
  const hd = depth / 2;
  const r = Math.min(cornerRadius, hw * 0.44, hd * 0.44);
  const shape = new THREE.Shape();

  // Start at South-West corner tangent (y = -hd maps to +Z riverfront)
  shape.moveTo(-hw + r, -hd);
  // Sweeping riverfront cantilevered convex curve bowing toward Saigon River (+Z)
  shape.bezierCurveTo(
    -hw * 0.45, -(hd + frontFlare),
    hw * 0.45, -(hd + frontFlare),
    hw - r, -hd
  );
  // Smooth South-East curved balcony corner
  shape.quadraticCurveTo(hw + sideFlare * 0.35, -hd, hw + sideFlare * 0.35, -hd + r);
  // Gentle sculptural convex curve along East facade (+X)
  shape.quadraticCurveTo(hw + sideFlare, 0, hw, hd - r);
  // North-East corner
  shape.quadraticCurveTo(hw, hd, hw - r, hd);
  // Subtle curved North edge (-Z facing District 1)
  shape.quadraticCurveTo(0, hd + frontFlare * 0.38, -hw + r, hd);
  // North-West corner
  shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
  // Gentle sculptural convex curve along West facade (-X)
  shape.quadraticCurveTo(-(hw + sideFlare), 0, -(hw + sideFlare * 0.35), -hd + r);
  // Smooth South-West corner close
  shape.quadraticCurveTo(-(hw + sideFlare * 0.35), -hd, -hw + r, -hd);
  return shape;
}

/**
 * Builds a sweeping Zaha Hadid / Foster+Partners cantilevered curved balcony slab.
 */
export function createSculptedWaveSlabGeometry(
  width: number,
  depth: number,
  thickness: number,
  cornerRadius: number,
  frontFlare = 0.58,
  sideFlare = 0.22,
  bevelSize = 0.03
): THREE.BufferGeometry {
  const shape = createSweepingCurvedBalconyShape(
    Math.max(0.4, width - bevelSize * 2),
    Math.max(0.4, depth - bevelSize * 2),
    Math.max(0.08, cornerRadius - bevelSize),
    frontFlare,
    sideFlare
  );
  const extrudeDepth = Math.max(0.02, thickness - bevelSize * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: extrudeDepth,
    bevelEnabled: true,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments: 1,
    curveSegments: 6,
  });
  geo.rotateX(-Math.PI / 2);
  geo.center();
  const pos = geo.getAttribute('position');
  const uv = geo.getAttribute('uv');
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    uv.setXY(i, (x + z) * 0.22, (y + z * 0.5) * 0.22);
  }
  uv.needsUpdate = true;
  return geo;
}

/**
 * Builds a matching sweeping curved glass balustrade / champagne-titanium handrail ring
 * following the exact cantilevered curved balcony perimeter.
 */
export function createSculptedWaveBalustradeGeometry(
  width: number,
  depth: number,
  height: number,
  cornerRadius: number,
  frontFlare = 0.58,
  sideFlare = 0.22,
  thickness = 0.045
): THREE.BufferGeometry {
  const outer = createSweepingCurvedBalconyShape(width, depth, cornerRadius, frontFlare, sideFlare);
  const inner = createSweepingCurvedBalconyShape(
    Math.max(0.4, width - thickness * 2),
    Math.max(0.4, depth - thickness * 2),
    Math.max(0.06, cornerRadius - thickness),
    Math.max(0.04, frontFlare - thickness * 0.7),
    Math.max(0.02, sideFlare - thickness * 0.6)
  );
  outer.holes.push(inner);

  const geo = new THREE.ExtrudeGeometry(outer, {
    depth: height,
    bevelEnabled: false,
    curveSegments: 6,
  });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

/**
 * Creates organic multi-layered cascading tropical sky-garden foliage clusters
 * with sunlit chartreuse-to-emerald vertex colors for Levels 12, 14, 20, 28 & boardwalk planters.
 */
export function createSkyGardenFoliageClusterGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const tufts: Array<[number, number, number, number, number, number]> = [
    [0.0, 0.24, 0.0, 0.44, 0.26, 0.36],
    [-0.30, 0.16, 0.14, 0.34, 0.22, 0.28],
    [0.32, 0.18, 0.10, 0.36, 0.24, 0.30],
    [0.08, 0.12, 0.26, 0.32, 0.20, 0.26],
    [-0.14, 0.28, -0.10, 0.28, 0.22, 0.26],
  ];
  for (let c = 0; c < tufts.length; c += 1) {
    const [cx, cy, cz, rx, ry, rz] = tufts[c];
    const g = new THREE.SphereGeometry(1, 6, 5);
    const pos = g.getAttribute('position');
    const cols = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i += 1) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const n = 1 + 0.16 * Math.sin(vx * 5.8 + c * 2.1) * Math.cos(vz * 5.2 - c);
      pos.setXYZ(i, cx + vx * rx * n, cy + vy * ry * n, cz + vz * rz * n);
      const upLit = Math.min(1, Math.max(0, (vy + 0.9) / 1.8));
      // Rich deep botanical rainforest emerald -> sunlit leaf highlight (zero neon cartoon green!)
      cols[i * 3] = 0.24 + 0.34 * upLit;
      cols[i * 3 + 1] = 0.48 + 0.40 * upLit;
      cols[i * 3 + 2] = 0.22 + 0.20 * upLit;
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    g.computeVertexNormals();
    parts.push(g);
  }
  return safeMergeGeometries(parts, true);
}

/**
 * Builds a smooth curved glass balustrade ring + recessed balcony parapet following
 * the tower's rounded-chamfer perimeter.
 */
export function createPerimeterBalustradeGeometry(
  width: number,
  depth: number,
  height: number,
  cornerRadius: number,
  thickness = 0.045
): THREE.BufferGeometry {
  const outer = createChamferedRectShape(width, depth, cornerRadius);
  const inner = createChamferedRectShape(
    Math.max(0.2, width - thickness * 2),
    Math.max(0.2, depth - thickness * 2),
    Math.max(0.04, cornerRadius - thickness)
  );
  outer.holes.push(inner);

  const geo = new THREE.ExtrudeGeometry(outer, {
    depth: height,
    bevelEnabled: false,
    curveSegments: 5,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, 0);
  return geo;
}

/**
 * Creates a fluted vertical architectural bronze fin with subtle chamfered ribs.
 */
export function createFlutedBronzeFinGeometry(
  width: number,
  height: number,
  depth: number
): THREE.BufferGeometry {
  const hw = width / 2;
  const hd = depth / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hd);
  shape.lineTo(hw, -hd);
  shape.lineTo(hw * 0.78, 0);
  shape.lineTo(hw, hd * 0.55);
  shape.lineTo(hw * 0.45, hd);
  shape.lineTo(-hw * 0.45, hd);
  shape.lineTo(-hw, hd * 0.55);
  shape.lineTo(-hw * 0.78, 0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: false,
  });
  geo.rotateX(-Math.PI / 2);
  geo.center();
  return geo;
}

/**
 * Creates the iconic illuminated arched champagne-bronze portal crown spanning the rooftop penthouse.
 */
export function createCrownPortalArchGeometry(
  spanWidth: number,
  archHeight: number,
  thickness: number,
  depth: number
): THREE.BufferGeometry {
  const hw = spanWidth / 2;
  const rOut = hw;
  const rIn = Math.max(0.2, hw - thickness);
  const legH = Math.max(0.4, archHeight - rOut * 0.42);

  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0);
  shape.lineTo(-hw, legH);
  shape.quadraticCurveTo(-hw, archHeight, 0, archHeight);
  shape.quadraticCurveTo(hw, archHeight, hw, legH);
  shape.lineTo(hw, 0);
  shape.lineTo(rIn, 0);
  shape.lineTo(rIn, legH);
  shape.quadraticCurveTo(rIn, archHeight - thickness, 0, archHeight - thickness);
  shape.quadraticCurveTo(-rIn, archHeight - thickness, -rIn, legH);
  shape.lineTo(-rIn, 0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.025,
    bevelSegments: 2,
    curveSegments: 16,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

/**
 * Creates a genuine curved Royal Palm trunk + crownshaft AND 10 arched compound fronds.
 * Zero dodecahedrons! Designed for 2-draw-call InstancedMesh rendering of 25-35 palms.
 */
export function createRoyalPalmGeometries(): {
  trunkGeo: THREE.BufferGeometry;
  frondsGeo: THREE.BufferGeometry;
} {
  // 1. Gently arched tapered palm trunk along CatmullRomCurve3
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.08, 0.72, 0.04),
    new THREE.Vector3(0.18, 1.48, 0.08),
    new THREE.Vector3(0.14, 2.28, 0.05),
    new THREE.Vector3(0.06, 2.82, 0.02),
  ]);
  const trunkTube = new THREE.TubeGeometry(curve, 8, 0.13, 6, false);
  const tPos = trunkTube.getAttribute('position');
  for (let i = 0; i < tPos.count; i += 1) {
    const y = tPos.getY(i);
    const t = Math.min(1, Math.max(0, y / 2.82));
    const center = curve.getPoint(t);
    // Flared base -> graceful slender upper stem -> subtle bark ring ripples
    const ringRipple = 1 + Math.sin(t * Math.PI * 16) * 0.045;
    const taper = (1.18 - t * 0.48) * ringRipple;
    tPos.setXYZ(
      i,
      center.x + (tPos.getX(i) - center.x) * taper,
      y,
      center.z + (tPos.getZ(i) - center.z) * taper
    );
  }
  trunkTube.computeVertexNormals();

  // Smooth crownshaft cylinder atop the trunk
  const shaft = new THREE.CylinderGeometry(0.085, 0.105, 0.46, 8);
  shaft.translate(0.06, 2.98, 0.02);
  const trunkGeo = safeMergeGeometries([trunkTube, shaft]);

  // 2. 14 Arched multi-tier compound curved palm fronds (3 lush tiers: 6 sweeping lower + 5 arching mid + 3 ascending upper)
  const frondPieces: THREE.BufferGeometry[] = [];
  const crownOrigin = new THREE.Vector3(0.06, 3.16, 0.02);

  const buildSingleFrond = (
    azimuth: number,
    length: number,
    rise: number,
    droop: number,
    maxHalfWidth: number,
    tierLight: number
  ): THREE.BufferGeometry => {
    const segs = 5;
    const verts: number[] = [];
    const uvs: number[] = [];
    const cols: number[] = [];
    const cosA = Math.cos(azimuth);
    const sinA = Math.sin(azimuth);

    const sampleSpine = (u: number) => {
      const r = u * length;
      const y = Math.sin(u * Math.PI * 0.74) * rise - u * u * droop;
      return {
        x: crownOrigin.x + cosA * r,
        y: crownOrigin.y + y,
        z: crownOrigin.z + sinA * r,
      };
    };

    const sideX = -sinA;
    const sideZ = cosA;

    const pushColor = (u: number, isEdge: boolean) => {
      // Deep lush tropical palm emerald AO (darker core near crownshaft, vibrant sunlit emerald along frond)
      const sun = tierLight * (0.58 + 0.42 * u) * (isEdge ? 1.05 : 0.86);
      cols.push(0.28 * sun, 0.72 * sun, 0.24 * sun);
    };

    for (let s = 0; s < segs; s += 1) {
      const u0 = s / segs;
      const u1 = (s + 1) / segs;
      const p0 = sampleSpine(u0);
      const p1 = sampleSpine(u1);
      const w0 = Math.sin(Math.pow(u0, 0.62) * Math.PI) * maxHalfWidth;
      const w1 = Math.sin(Math.pow(u1, 0.62) * Math.PI) * maxHalfWidth;
      const vDip0 = -w0 * 0.30;
      const vDip1 = -w1 * 0.30;

      const l0 = [p0.x + sideX * w0, p0.y + vDip0, p0.z + sideZ * w0];
      const l1 = [p1.x + sideX * w1, p1.y + vDip1, p1.z + sideZ * w1];
      const r0 = [p0.x - sideX * w0, p0.y + vDip0, p0.z - sideZ * w0];
      const r1 = [p1.x - sideX * w1, p1.y + vDip1, p1.z - sideZ * w1];

      verts.push(
        p0.x, p0.y, p0.z, l0[0], l0[1], l0[2], p1.x, p1.y, p1.z,
        p1.x, p1.y, p1.z, l0[0], l0[1], l0[2], l1[0], l1[1], l1[2]
      );
      uvs.push(u0, 0.5, u0, 0, u1, 0.5, u1, 0.5, u0, 0, u1, 0);
      pushColor(u0, false); pushColor(u0, true); pushColor(u1, false);
      pushColor(u1, false); pushColor(u0, true); pushColor(u1, true);

      verts.push(
        p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, r0[0], r0[1], r0[2],
        p1.x, p1.y, p1.z, r1[0], r1[1], r1[2], r0[0], r0[1], r0[2]
      );
      uvs.push(u0, 0.5, u1, 0.5, u0, 1, u1, 0.5, u1, 1, u0, 1);
      pushColor(u0, false); pushColor(u1, false); pushColor(u0, true);
      pushColor(u1, false); pushColor(u1, true); pushColor(u0, true);
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    g.computeVertexNormals();
    return g;
  };

  for (let i = 0; i < 6; i += 1) {
    const az = (i / 6) * Math.PI * 2 + 0.15;
    frondPieces.push(buildSingleFrond(az, 1.48 + (i % 2) * 0.15, 0.36, 0.72, 0.32, 0.84));
  }
  for (let i = 0; i < 5; i += 1) {
    const az = (i / 5) * Math.PI * 2 + 0.45;
    frondPieces.push(buildSingleFrond(az, 1.32, 0.62, 0.42, 0.28, 0.98));
  }
  for (let i = 0; i < 3; i += 1) {
    const az = (i / 3) * Math.PI * 2 + 0.92;
    frondPieces.push(buildSingleFrond(az, 0.96, 0.84, 0.14, 0.22, 1.12));
  }

  const frondsGeo = safeMergeGeometries(frondPieces, true);
  return { trunkGeo, frondsGeo };
}

/**
 * Creates a sculpted multi-limb Saigon Rain Tree (Samanea saman) with branching boughs
 * and a layered organic umbrella multi-canopy (ZERO dodecahedron lollipops!).
 */
export function createSaigonRainTreeGeometries(): {
  trunkGeo: THREE.BufferGeometry;
  canopyGeo: THREE.BufferGeometry;
} {
  const trunkParts: THREE.BufferGeometry[] = [];
  // Main flared trunk
  const mainTrunk = new THREE.CylinderGeometry(0.14, 0.24, 1.15, 8);
  mainTrunk.translate(0, 0.57, 0);
  trunkParts.push(mainTrunk);

  // 4 spreading boughs rising into an umbrella crown
  const boughSpecs: Array<[number, number, number, number]> = [
    [0.35, 0.45, 0.92, 0.08],
    [2.1, 0.48, 0.88, 0.075],
    [3.85, 0.42, 0.95, 0.08],
    [5.35, 0.52, 0.84, 0.072],
  ];
  for (const [az, tilt, len, rad] of boughSpecs) {
    const limb = new THREE.CylinderGeometry(rad * 0.58, rad, len, 7);
    limb.translate(0, len / 2, 0);
    limb.rotateZ(tilt);
    limb.rotateY(az);
    limb.translate(0, 1.04, 0);
    trunkParts.push(limb);
  }
  const trunkGeo = safeMergeGeometries(trunkParts);

  // Layered asymmetric umbrella foliage clusters using smoothly perturbed oblate spheres
  // with subtle vertex-color ambient occlusion (darker inner underside, warm sunlit crown)
  const canopyParts: THREE.BufferGeometry[] = [];
  const clusterSpecs: Array<[number, number, number, number, number, number]> = [
    [0.0, 2.08, 0.0, 1.18, 0.46, 1.12],
    [0.64, 1.88, 0.36, 0.84, 0.38, 0.78],
    [-0.68, 1.92, 0.28, 0.88, 0.40, 0.82],
    [0.24, 1.84, -0.68, 0.82, 0.36, 0.76],
    [-0.36, 1.82, -0.58, 0.76, 0.35, 0.72],
  ];

  for (let c = 0; c < clusterSpecs.length; c += 1) {
    const [cx, cy, cz, rx, ry, rz] = clusterSpecs[c];
    const lobe = new THREE.SphereGeometry(1, 7, 5);
    const pos = lobe.getAttribute('position');
    const cols = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i += 1) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      // Organic botanical leaf-tuft perturbation
      const tuft =
        1 +
        0.13 * Math.sin(vx * 5.2 + c * 1.7) * Math.cos(vz * 4.8 + c) +
        0.08 * Math.cos(vy * 6.4 + vx * 3.1);
      // Flatten underside slightly like tropical Samanea canopy
      const yScale = vy < 0 ? ry * 0.72 : ry * 1.05;
      pos.setXYZ(i, cx + vx * rx * tuft, cy + vy * yScale * tuft, cz + vz * rz * tuft);

      // Vertex AO: deeper emerald underneath, warm sunlit leaf crown above
      const shade = 0.62 + 0.44 * Math.min(1, Math.max(0, (vy + 0.85) / 1.7));
      cols[i * 3] = shade * (0.94 + (c % 2) * 0.06);
      cols[i * 3 + 1] = shade * (1.02 + ((c + 1) % 3) * 0.03);
      cols[i * 3 + 2] = shade * 0.88;
    }
    lobe.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    lobe.computeVertexNormals();
    canopyParts.push(lobe);
  }
  const canopyGeo = safeMergeGeometries(canopyParts, true);
  return { trunkGeo, canopyGeo };
}

/**
 * Builds a pointed-bow luxury Saigon river yacht / Waterbus cruiser (ZERO rectangular blocks!).
 */
export function createSculptedRiverYachtGeometries(): {
  hullGeo: THREE.BufferGeometry;
  deckGeo: THREE.BufferGeometry;
  cabinGlassGeo: THREE.BufferGeometry;
  cabinRoofGeo: THREE.BufferGeometry;
} {
  // Tapered pointed-bow hull silhouette in XZ plane
  const hullShape = new THREE.Shape();
  hullShape.moveTo(0, 1.85); // sharp pointed bow (+Z forward)
  hullShape.quadraticCurveTo(0.42, 1.15, 0.56, 0.15);
  hullShape.lineTo(0.50, -1.45);
  hullShape.lineTo(-0.50, -1.45);
  hullShape.lineTo(-0.56, 0.15);
  hullShape.quadraticCurveTo(-0.42, 1.15, 0, 1.85);

  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 0.28,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 2,
    curveSegments: 10,
  });
  hullGeo.rotateX(-Math.PI / 2);
  // Subtle sheer rise toward bow
  const hPos = hullGeo.getAttribute('position');
  for (let i = 0; i < hPos.count; i += 1) {
    const z = hPos.getZ(i);
    const y = hPos.getY(i);
    const bowLift = Math.max(0, z) * 0.08;
    // Taper keel narrower at bottom
    const xTaper = y < 0.05 ? 0.72 : 1.0;
    hPos.setXYZ(i, hPos.getX(i) * xTaper, y + bowLift, z);
  }
  hullGeo.computeVertexNormals();

  // Teak foredeck & aft cockpit platform
  const deckShape = new THREE.Shape();
  deckShape.moveTo(0, 1.62);
  deckShape.quadraticCurveTo(0.35, 1.02, 0.47, 0.12);
  deckShape.lineTo(0.42, -1.32);
  deckShape.lineTo(-0.42, -1.32);
  deckShape.lineTo(-0.47, 0.12);
  deckShape.quadraticCurveTo(-0.35, 1.02, 0, 1.62);
  const deckGeo = new THREE.ExtrudeGeometry(deckShape, { depth: 0.05, bevelEnabled: false, curveSegments: 8 });
  deckGeo.rotateX(-Math.PI / 2);
  deckGeo.translate(0, 0.31, 0);

  // Sleek panoramic curved wheelhouse glass
  const cabinShape = new THREE.Shape();
  cabinShape.moveTo(0, 0.92);
  cabinShape.quadraticCurveTo(0.34, 0.72, 0.38, 0.15);
  cabinShape.lineTo(0.34, -0.78);
  cabinShape.lineTo(-0.34, -0.78);
  cabinShape.lineTo(-0.38, 0.15);
  cabinShape.quadraticCurveTo(-0.34, 0.72, 0, 0.92);
  const cabinGlassGeo = new THREE.ExtrudeGeometry(cabinShape, {
    depth: 0.30,
    bevelEnabled: false,
    curveSegments: 8,
  });
  cabinGlassGeo.rotateX(-Math.PI / 2);
  cabinGlassGeo.translate(0, 0.34, -0.08);
  // Slope windshield back gracefully
  const cPos = cabinGlassGeo.getAttribute('position');
  for (let i = 0; i < cPos.count; i += 1) {
    if (cPos.getY(i) > 0.5 && cPos.getZ(i) > 0.2) {
      cPos.setZ(i, cPos.getZ(i) - 0.24);
      cPos.setX(i, cPos.getX(i) * 0.88);
    }
  }
  cabinGlassGeo.computeVertexNormals();

  // Overhanging aerodynamic flybridge roof
  const roofGeo = new THREE.ExtrudeGeometry(cabinShape, {
    depth: 0.06,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 2,
    curveSegments: 8,
  });
  roofGeo.rotateX(-Math.PI / 2);
  roofGeo.scale(0.92, 1, 0.86);
  roofGeo.translate(0, 0.64, -0.18);

  return { hullGeo, deckGeo, cabinGlassGeo, cabinRoofGeo: roofGeo };
}

/**
 * Creates the iconic asymmetric leaning wishbone pylon of Ba Son Bridge (Thu Thiem 2 Bridge).
 * Sweeps twin arched tapered concrete legs inward and forward toward Thu Thiem with cross-bracing.
 */
export function createBaSonWishbonePylonGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  const leftCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.1, -0.4, 0.0),
    new THREE.Vector3(-1.85, 3.6, 0.45),
    new THREE.Vector3(-1.12, 8.2, 1.35),
    new THREE.Vector3(-0.32, 12.6, 2.35),
    new THREE.Vector3(0.0, 15.8, 3.05),
  ]);
  const rightCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(2.1, -0.4, 0.0),
    new THREE.Vector3(1.85, 3.6, 0.45),
    new THREE.Vector3(1.12, 8.2, 1.35),
    new THREE.Vector3(0.32, 12.6, 2.35),
    new THREE.Vector3(0.0, 15.8, 3.05),
  ]);

  const buildTaperedLeg = (curve: THREE.CatmullRomCurve3): THREE.BufferGeometry => {
    const tube = new THREE.TubeGeometry(curve, 22, 0.42, 8, false);
    const pos = tube.getAttribute('position');
    for (let i = 0; i < pos.count; i += 1) {
      const y = pos.getY(i);
      const t = Math.min(1, Math.max(0, (y + 0.4) / 16.2));
      const c = curve.getPoint(t);
      const scale = 1.24 - t * 0.56;
      pos.setXYZ(
        i,
        c.x + (pos.getX(i) - c.x) * scale,
        y,
        c.z + (pos.getZ(i) - c.z) * scale * 1.18
      );
    }
    tube.computeVertexNormals();
    return tube;
  };

  parts.push(buildTaperedLeg(leftCurve), buildTaperedLeg(rightCurve));

  // Upper single leaning spine tip above wishbone convergence
  const crestCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 15.4, 2.95),
    new THREE.Vector3(0, 17.6, 3.48),
    new THREE.Vector3(0, 19.2, 3.85),
  ]);
  const crest = new THREE.TubeGeometry(crestCurve, 10, 0.34, 8, false);
  const crPos = crest.getAttribute('position');
  for (let i = 0; i < crPos.count; i += 1) {
    const t = Math.min(1, Math.max(0, (crPos.getY(i) - 15.4) / 3.8));
    const c = crestCurve.getPoint(t);
    const s = 1.0 - t * 0.48;
    crPos.setXYZ(i, c.x + (crPos.getX(i) - c.x) * s, crPos.getY(i), c.z + (crPos.getZ(i) - c.z) * s * 1.3);
  }
  crest.computeVertexNormals();
  parts.push(crest);

  // Architectural deck saddle & upper cross-tie struts
  const lowerCross = new THREE.BoxGeometry(3.8, 0.42, 0.65);
  lowerCross.translate(0, 2.35, 0.28);
  const midCross = new THREE.BoxGeometry(2.3, 0.34, 0.52);
  midCross.translate(0, 8.2, 1.35);
  const basePierL = new THREE.CylinderGeometry(0.68, 0.86, 1.4, 10);
  basePierL.translate(-2.1, -0.35, 0);
  const basePierR = new THREE.CylinderGeometry(0.68, 0.86, 1.4, 10);
  basePierR.translate(2.1, -0.35, 0);
  parts.push(lowerCross, midCross, basePierL, basePierR);

  return safeMergeGeometries(parts);
}

/**
 * Builds the iconic sculpted lotus-bud Bitexco Financial Tower + cantilevered helipad & under-truss.
 */
export function createBitexcoLotusGeometries(totalHeight = 20.5): {
  bodyGeo: THREE.BufferGeometry;
  helipadGeo: THREE.BufferGeometry;
  trussGeo: THREE.BufferGeometry;
} {
  // Smooth lofted elliptical lotus bud silhouette
  const radialSegs = 24;
  const heightSegs = 18;
  const body = new THREE.CylinderGeometry(1, 1, totalHeight, radialSegs, heightSegs, false);
  body.translate(0, totalHeight / 2, 0);

  const pos = body.getAttribute('position');
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = Math.min(1, Math.max(0, y / totalHeight));
    // Swells slightly above podium then tapers delicately like a lotus bud
    const profile = 1.95 * (1 - 0.56 * Math.pow(t, 1.35)) + 0.16 * Math.sin(t * Math.PI);
    const rx = profile * 1.18;
    const rz = profile * 0.82;
    // Signature diagonal slanted crown cut on top 12%
    let yAdj = y;
    if (t > 0.86) {
      const crownFrac = (t - 0.86) / 0.14;
      yAdj -= crownFrac * (x > 0 ? x * 1.15 : x * 0.45);
    }
    pos.setXYZ(i, x * rx, Math.max(0, yAdj), z * rz);
  }
  body.computeVertexNormals();

  // Cantilevered circular helipad at 52nd floor (~74% tower height)
  const padY = totalHeight * 0.74;
  const padX = 2.45;
  const padDisc = new THREE.CylinderGeometry(1.58, 1.46, 0.24, 24);
  padDisc.translate(padX, padY, 0);
  const padBridge = new THREE.BoxGeometry(2.1, 0.22, 1.05);
  padBridge.translate(padX * 0.52, padY - 0.02, 0);
  const helipadGeo = safeMergeGeometries([padDisc, padBridge]);

  // Sculptural diagonal steel under-truss supporting the cantilevered helipad
  const trussParts: THREE.BufferGeometry[] = [];
  for (const zOff of [-0.52, 0.52]) {
    const strut = new THREE.CylinderGeometry(0.065, 0.085, 2.85, 6);
    strut.rotateZ(-0.78);
    strut.translate(padX * 0.58, padY - 1.02, zOff);
    trussParts.push(strut);

    const subStrut = new THREE.CylinderGeometry(0.05, 0.06, 2.05, 6);
    subStrut.rotateZ(-0.46);
    subStrut.translate(padX * 0.72, padY - 0.92, zOff * 0.7);
    trussParts.push(subStrut);
  }
  const trussGeo = safeMergeGeometries(trussParts);

  return { bodyGeo: body, helipadGeo, trussGeo };
}

/**
 * Builds swept curved U-girder Metro Line-1 viaduct, sculptural flared Y-pier,
 * rib-vaulted sky station ribs, and aerodynamic beveled Hitachi train carriage geometry.
 */
export function createMetroInfrastructureGeometries(
  viaductPoints: THREE.Vector3[]
): {
  viaductGirderGeo: THREE.BufferGeometry;
  yPierGeo: THREE.BufferGeometry;
  stationCanopyRibsGeo: THREE.BufferGeometry;
  stationGlassVaultGeo: THREE.BufferGeometry;
  trainBodyGeo: THREE.BufferGeometry;
  trainNoseBodyGeo: THREE.BufferGeometry;
} {
  // 1. Continuous swept curved U-girder box-trough along CatmullRomCurve3
  const curve = new THREE.CatmullRomCurve3(viaductPoints);
  const uShape = new THREE.Shape();
  // Cross-section in local XY (extrudePath sweeps along curve; orient so +Y is up)
  uShape.moveTo(-0.78, -0.34);
  uShape.lineTo(0.78, -0.34);
  uShape.lineTo(0.92, 0.02);
  uShape.lineTo(0.92, 0.34);
  uShape.lineTo(0.76, 0.34);
  uShape.lineTo(0.76, 0.06);
  uShape.lineTo(-0.76, 0.06);
  uShape.lineTo(-0.76, 0.34);
  uShape.lineTo(-0.92, 0.34);
  uShape.lineTo(-0.92, 0.02);
  uShape.closePath();

  // Build custom ribbon sweep with guaranteed world-up (+Y) Frenet frame so trough never twists!
  const steps = 56;
  const profilePts = uShape.getPoints(1);
  // Triangulate clean rectangular-profile swept U-girder via custom explicit ring frames
  const ringProfile: Array<[number, number]> = [
    [-0.78, -0.34],
    [0.78, -0.34],
    [0.92, 0.0],
    [0.92, 0.32],
    [0.74, 0.32],
    [0.74, 0.05],
    [-0.74, 0.05],
    [-0.74, 0.32],
    [-0.92, 0.32],
    [-0.92, 0.0],
  ];
  const pCount = ringProfile.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3();

  for (let s = 0; s <= steps; s += 1) {
    const u = s / steps;
    const pt = curve.getPoint(u);
    const tangent = curve.getTangent(u).normalize();
    right.crossVectors(tangent, up).normalize();
    for (let k = 0; k < pCount; k += 1) {
      const [px, py] = ringProfile[k];
      positions.push(pt.x + right.x * px, pt.y + py, pt.z + right.z * px);
      uvs.push(u * 28, k / pCount);
    }
  }
  for (let s = 0; s < steps; s += 1) {
    for (let k = 0; k < pCount; k += 1) {
      const nextK = (k + 1) % pCount;
      const a = s * pCount + k;
      const b = s * pCount + nextK;
      const c = (s + 1) * pCount + nextK;
      const d = (s + 1) * pCount + k;
      indices.push(a, b, d, b, c, d);
    }
  }
  void profilePts;
  const viaductGirderGeo = new THREE.BufferGeometry();
  viaductGirderGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  viaductGirderGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  viaductGirderGeo.setIndex(indices);
  viaductGirderGeo.computeVertexNormals();

  // 2. Sculptural flared concrete Y-pier supporting the viaduct
  const pierShape = new THREE.Shape();
  pierShape.moveTo(-0.36, 0);
  pierShape.lineTo(0.36, 0);
  pierShape.lineTo(0.28, 1.95);
  pierShape.quadraticCurveTo(0.36, 2.55, 0.96, 3.02);
  pierShape.lineTo(0.96, 3.22);
  pierShape.lineTo(-0.96, 3.22);
  pierShape.lineTo(-0.96, 3.02);
  pierShape.quadraticCurveTo(-0.36, 2.55, -0.28, 1.95);
  pierShape.closePath();

  const yPierGeo = new THREE.ExtrudeGeometry(pierShape, {
    depth: 0.54,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2,
    curveSegments: 8,
  });
  yPierGeo.translate(0, 0, -0.27);

  // 3. Rib-vaulted glass elevated Sky Station canopy (arched steel ribs + curved glass vault running ALONG +Z track)
  const ribParts: THREE.BufferGeometry[] = [];
  const ribArch = new THREE.Shape();
  ribArch.absarc(0, 0, 1.55, 0, Math.PI, false);
  const ribHole = new THREE.Path();
  ribHole.absarc(0, 0, 1.44, Math.PI, 0, true);
  ribArch.holes.push(ribHole);
  for (let i = -3; i <= 3; i += 1) {
    const r = new THREE.ExtrudeGeometry(ribArch, { depth: 0.11, bevelEnabled: false, curveSegments: 12 });
    r.translate(0, 0.38, i * 1.12 - 0.055);
    ribParts.push(r);
  }
  for (const ang of [0.35, 1.05, Math.PI / 2, Math.PI - 1.05, Math.PI - 0.35]) {
    const purlin = new THREE.BoxGeometry(0.07, 0.07, 7.1);
    purlin.translate(Math.cos(ang) * 1.5, 0.38 + Math.sin(ang) * 1.5, 0);
    ribParts.push(purlin);
  }
  const stationCanopyRibsGeo = safeMergeGeometries(ribParts);

  const vaultCyl = new THREE.CylinderGeometry(1.52, 1.52, 7.2, 16, 1, true, 0, Math.PI);
  vaultCyl.rotateZ(Math.PI / 2);
  vaultCyl.rotateY(Math.PI / 2);
  vaultCyl.translate(0, 0.38, 0);

  // 4. Sleek beveled Hitachi Metro carriage + sloped aerodynamic nose car
  const carProfile = new THREE.Shape();
  carProfile.moveTo(-0.46, -0.36);
  carProfile.lineTo(0.46, -0.36);
  carProfile.quadraticCurveTo(0.54, -0.34, 0.54, -0.22);
  carProfile.lineTo(0.52, 0.24);
  carProfile.quadraticCurveTo(0.48, 0.40, 0.28, 0.42);
  carProfile.lineTo(-0.28, 0.42);
  carProfile.quadraticCurveTo(-0.48, 0.40, -0.52, 0.24);
  carProfile.lineTo(-0.54, -0.22);
  carProfile.quadraticCurveTo(-0.54, -0.34, -0.46, -0.36);

  const trainBodyGeo = new THREE.ExtrudeGeometry(carProfile, {
    depth: 2.86,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.04,
    bevelSegments: 2,
    curveSegments: 6,
  });
  trainBodyGeo.translate(0, 0, -1.43);

  // Nose car: gently taper front Z > 0.85 into aerodynamic bullet profile
  const trainNoseBodyGeo = new THREE.ExtrudeGeometry(carProfile, {
    depth: 3.12,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.045,
    bevelSegments: 3,
    curveSegments: 6,
  });
  trainNoseBodyGeo.translate(0, 0, -1.56);
  const nPos = trainNoseBodyGeo.getAttribute('position');
  for (let i = 0; i < nPos.count; i += 1) {
    const z = nPos.getZ(i);
    if (z > 0.85) {
      const f = Math.min(1, (z - 0.85) / 0.82);
      const y = nPos.getY(i);
      const xScale = 1 - f * 0.22;
      const yDrop = y > 0 ? -f * f * 0.22 : f * 0.04;
      nPos.setXYZ(i, nPos.getX(i) * xScale, y + yDrop, z);
    }
  }
  trainNoseBodyGeo.computeVertexNormals();

  return {
    viaductGirderGeo,
    yPierGeo,
    stationCanopyRibsGeo,
    stationGlassVaultGeo: vaultCyl,
    trainBodyGeo,
    trainNoseBodyGeo,
  };
}

/**
 * Generates 4 distinct sculpted District 1 / Thu Thiem skyscraper geometries
 * normalized to unit height (y in [0, 1]) and unit footprint (width/depth ~ 1)
 * for low-draw-call InstancedMesh skyline massing (ZERO bare shoeboxes!).
 */
export function createDistrictSkyscraperTypologies(): [
  THREE.BufferGeometry,
  THREE.BufferGeometry,
  THREE.BufferGeometry,
  THREE.BufferGeometry
] {
  // Typology 0: Stepped Ziggurat Setback with Vertical Accent Fins & Illuminated Crown Lantern
  const t0a = new THREE.BoxGeometry(1.0, 0.68, 0.90);
  t0a.translate(0, 0.34, 0);
  const t0b = new THREE.BoxGeometry(0.76, 0.24, 0.70);
  t0b.translate(0, 0.80, 0);
  const t0c = new THREE.BoxGeometry(0.46, 0.08, 0.46);
  t0c.translate(0, 0.96, 0);
  const t0finL = new THREE.BoxGeometry(0.08, 0.92, 0.96);
  t0finL.translate(-0.46, 0.46, 0);
  const t0finR = new THREE.BoxGeometry(0.08, 0.92, 0.96);
  t0finR.translate(0.46, 0.46, 0);
  const geo0 = safeMergeGeometries([t0a, t0b, t0c, t0finL, t0finR]);

  // Typology 1: Diagonal Chamfered Wedge Glass Tower with Sculpted Vertical Spine
  const t1 = new THREE.BoxGeometry(0.95, 1.0, 0.88, 1, 6, 1);
  t1.translate(0, 0.5, 0);
  const p1 = t1.getAttribute('position');
  for (let i = 0; i < p1.count; i += 1) {
    const y = p1.getY(i);
    if (y > 0.72) {
      const f = (y - 0.72) / 0.28;
      const z = p1.getZ(i);
      if (z > 0) {
        p1.setY(i, y - f * 0.16);
      }
      p1.setX(i, p1.getX(i) * (1 - f * 0.14));
    }
  }
  t1.computeVertexNormals();
  const t1Spine = new THREE.BoxGeometry(0.10, 0.98, 0.94);
  t1Spine.translate(0, 0.49, 0);
  const geo1 = safeMergeGeometries([t1, t1Spine]);

  // Typology 2: Sculpted Chamfered-Corner High-Rise with Sky-Deck Setback & Roof Crown
  const s2 = createChamferedRectShape(0.98, 0.86, 0.24);
  const t2a = new THREE.ExtrudeGeometry(s2, { depth: 0.76, bevelEnabled: false, curveSegments: 6 });
  t2a.rotateX(-Math.PI / 2);
  const s2Mid = createChamferedRectShape(0.84, 0.74, 0.20);
  const t2b = new THREE.ExtrudeGeometry(s2Mid, { depth: 0.16, bevelEnabled: false, curveSegments: 6 });
  t2b.rotateX(-Math.PI / 2);
  t2b.translate(0, 0.76, 0);
  const s2Top = createChamferedRectShape(0.62, 0.54, 0.14);
  const t2c = new THREE.ExtrudeGeometry(s2Top, { depth: 0.08, bevelEnabled: false, curveSegments: 6 });
  t2c.rotateX(-Math.PI / 2);
  t2c.translate(0, 0.92, 0);
  const geo2 = safeMergeGeometries([t2a, t2b, t2c]);

  // Typology 3: Twin-Blade Architectural Podium + Linked Sky-Crown Bridge
  const t3p = new THREE.BoxGeometry(1.06, 0.16, 0.92);
  t3p.translate(0, 0.08, 0);
  const t3l = new THREE.BoxGeometry(0.42, 0.84, 0.78);
  t3l.translate(-0.27, 0.58, 0);
  const t3r = new THREE.BoxGeometry(0.42, 0.78, 0.78);
  t3r.translate(0.27, 0.55, 0);
  const t3b = new THREE.BoxGeometry(0.64, 0.08, 0.58);
  t3b.translate(0, 0.89, 0);
  const geo3 = safeMergeGeometries([t3p, t3l, t3r, t3b]);

  // Remap horizontal roof faces (|normal.y| > 0.65) to unlit mullion corner UV (0.015, 0.015)
  const maskRoofUvs = (g: THREE.BufferGeometry): THREE.BufferGeometry => {
    const nAttr = g.getAttribute('normal');
    const uvAttr = g.getAttribute('uv');
    if (nAttr && uvAttr) {
      for (let i = 0; i < nAttr.count; i += 1) {
        if (Math.abs(nAttr.getY(i)) > 0.65) {
          uvAttr.setXY(i, 0.015, 0.015);
        }
      }
      uvAttr.needsUpdate = true;
    }
    return g;
  };

  return [maskRoofUvs(geo0), maskRoofUvs(geo1), maskRoofUvs(geo2), maskRoofUvs(geo3)];
}

/**
 * Builds sculpted miniature architectural furniture groups for the Solid-Poché 3D Cutaway.
 */
export function createCutawayFurnitureKit(): {
  sofaGeo: THREE.BufferGeometry;
  bedGeo: THREE.BufferGeometry;
  islandGeo: THREE.BufferGeometry;
  diningGeo: THREE.BufferGeometry;
  loungeChairGeo: THREE.BufferGeometry;
} {
  // L-shaped designer sectional sofa + low travertine coffee table
  const sBaseA = new THREE.BoxGeometry(0.92, 0.11, 0.36);
  sBaseA.translate(0, 0.07, -0.14);
  const sBackA = new THREE.BoxGeometry(0.92, 0.18, 0.09);
  sBackA.translate(0, 0.16, -0.29);
  const sChaise = new THREE.BoxGeometry(0.36, 0.11, 0.68);
  sChaise.translate(-0.28, 0.07, 0.04);
  const sTable = new THREE.BoxGeometry(0.44, 0.08, 0.28);
  sTable.translate(0.18, 0.05, 0.24);
  const sofaGeo = safeMergeGeometries([sBaseA, sBackA, sChaise, sTable]);

  // Master platform bed + upholstered headboard + twin nightstands
  const bBase = new THREE.BoxGeometry(0.68, 0.12, 0.78);
  bBase.translate(0, 0.06, 0);
  const bHead = new THREE.BoxGeometry(0.92, 0.28, 0.07);
  bHead.translate(0, 0.15, -0.37);
  const bPilL = new THREE.BoxGeometry(0.26, 0.06, 0.16);
  bPilL.translate(-0.16, 0.14, -0.24);
  const bPilR = new THREE.BoxGeometry(0.26, 0.06, 0.16);
  bPilR.translate(0.16, 0.14, -0.24);
  const bedGeo = safeMergeGeometries([bBase, bHead, bPilL, bPilR]);

  // Calacatta waterfall kitchen island + 3 minimalist stools
  const kCounter = new THREE.BoxGeometry(0.76, 0.22, 0.34);
  kCounter.translate(0, 0.11, 0);
  const stools: THREE.BufferGeometry[] = [kCounter];
  for (const sx of [-0.24, 0, 0.24]) {
    const stool = new THREE.CylinderGeometry(0.065, 0.055, 0.15, 8);
    stool.translate(sx, 0.075, 0.24);
    stools.push(stool);
  }
  const islandGeo = safeMergeGeometries(stools);

  // Oval architectural dining table + 4 chairs
  const dTop = new THREE.CylinderGeometry(0.34, 0.34, 0.04, 12);
  dTop.scale(1.3, 1, 0.82);
  dTop.translate(0, 0.18, 0);
  const dPed = new THREE.CylinderGeometry(0.09, 0.12, 0.16, 8);
  dPed.translate(0, 0.08, 0);
  const dParts: THREE.BufferGeometry[] = [dTop, dPed];
  for (const [cx, cz] of [[-0.22, 0.30], [0.22, 0.30], [-0.22, -0.30], [0.22, -0.30]]) {
    const ch = new THREE.BoxGeometry(0.12, 0.14, 0.12);
    ch.translate(cx, 0.07, cz);
    dParts.push(ch);
  }
  const diningGeo = safeMergeGeometries(dParts);

  // Balcony sun lounger / chaise
  const lSeat = new THREE.BoxGeometry(0.24, 0.06, 0.56);
  lSeat.translate(0, 0.05, 0);
  const lBack = new THREE.BoxGeometry(0.24, 0.14, 0.05);
  lBack.rotateX(-0.45);
  lBack.translate(0, 0.11, -0.25);
  const loungeChairGeo = safeMergeGeometries([lSeat, lBack]);

  return { sofaGeo, bedGeo, islandGeo, diningGeo, loungeChairGeo };
}
