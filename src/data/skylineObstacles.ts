/**
 * Kinetix PropTech v6.0 — Single-Source-of-Truth Saigon Skyline & Landmark AABB Geometry
 * Shared 1:1 by:
 *  - `w11-kinetix-3d`: 3D District 1, Binh Thanh, Ba Son & Thu Thiem skyline construction
 *  - `w11-kinetix-product`: Slab-method 3D Ray-vs-AABB Sightline Obstruction Engine
 *
 * Coordinate System (Right-Handed, Tower Center at (0, 0, 0)):
 *  - +X = True East (90 deg)
 *  - -X = True West (270 deg)
 *  - -Z = True North (0 deg)
 *  - +Z = True South (180 deg)
 *  - +Y = Elevation in meters above Saigon River quay datum (0m)
 *  - Scale: 1 Three.js world unit = 5.4 meters (TOWER_WORLD_SCALE = 1 / 5.4)
 */

import type {
  LandmarkAnchor,
  LandmarkId,
  SkylineObstacleAabb,
} from '../types/studioContract';

export const WORLD_METERS_PER_UNIT = 5.4;
export const TOWER_WORLD_SCALE = 1 / WORLD_METERS_PER_UNIT;

function toWorldTuple(m: [number, number, number]): [number, number, number] {
  return [
    Number((m[0] * TOWER_WORLD_SCALE).toFixed(3)),
    Number((m[1] * TOWER_WORLD_SCALE).toFixed(3)),
    Number((m[2] * TOWER_WORLD_SCALE).toFixed(3)),
  ];
}

function makeObstacle(spec: {
  id: string;
  nameEn: string;
  nameVi: string;
  district: SkylineObstacleAabb['district'];
  isLandmark?: boolean;
  landmarkId?: LandmarkId;
  centerXM: number;
  centerZM: number;
  widthXM: number;
  depthZM: number;
  heightM: number;
  baseYM?: number;
  crownStyle: SkylineObstacleAabb['crownStyle'];
}): SkylineObstacleAabb {
  const halfW = spec.widthXM / 2;
  const halfD = spec.depthZM / 2;
  const baseY = spec.baseYM ?? 0;
  const minM: [number, number, number] = [
    Number((spec.centerXM - halfW).toFixed(2)),
    Number(baseY.toFixed(2)),
    Number((spec.centerZM - halfD).toFixed(2)),
  ];
  const maxM: [number, number, number] = [
    Number((spec.centerXM + halfW).toFixed(2)),
    Number((baseY + spec.heightM).toFixed(2)),
    Number((spec.centerZM + halfD).toFixed(2)),
  ];
  return {
    id: spec.id,
    nameEn: spec.nameEn,
    nameVi: spec.nameVi,
    district: spec.district,
    isLandmark: Boolean(spec.isLandmark),
    landmarkId: spec.landmarkId,
    minM,
    maxM,
    worldMin: toWorldTuple(minM),
    worldMax: toWorldTuple(maxM),
    crownStyle: spec.crownStyle,
  };
}

/**
 * 4 Iconic Saigon Riverfront Sightline Landmarks (exact target coordinates for
 * Balcony POV aiming, 3D laser probes, and Ray-vs-AABB obstruction testing).
 */
export const LANDMARK_ANCHORS: Record<LandmarkId, LandmarkAnchor> = {
  BASON: {
    id: 'BASON',
    nameEn: 'Ba Son Bridge',
    nameVi: 'Cầu Ba Son',
    subtitleEn: '113m Asymmetric Leaning Cable-Stayed Pylon · SW River',
    subtitleVi: 'Trụ tháp dây văng nghiêng 113m · Tây Nam Sông Sài Gòn',
    targetPosM: [-118.8, 56.0, 99.9],
    worldTarget: {
      x: Number((-118.8 * TOWER_WORLD_SCALE).toFixed(3)),
      y: Number((56.0 * TOWER_WORLD_SCALE).toFixed(3)),
      z: Number((99.9 * TOWER_WORLD_SCALE).toFixed(3)),
    },
    heightM: 113.0,
    obstacleId: 'lm-bason-bridge',
  },
  BITEXCO: {
    id: 'BITEXCO',
    nameEn: 'Bitexco Financial Tower',
    nameVi: 'Tháp Tài Chính Bitexco',
    subtitleEn: 'Sculpted Lotus Spire & Cantilevered Helipad · District 1',
    subtitleVi: 'Biểu tượng Búp Sen & Sân Đáp Trực Thăng · Quận 1',
    targetPosM: [-145.8, 76.0, -140.4],
    worldTarget: {
      x: Number((-145.8 * TOWER_WORLD_SCALE).toFixed(3)),
      y: Number((76.0 * TOWER_WORLD_SCALE).toFixed(3)),
      z: Number((-140.4 * TOWER_WORLD_SCALE).toFixed(3)),
    },
    heightM: 108.0,
    obstacleId: 'lm-bitexco-tower',
  },
  LANDMARK81: {
    id: 'LANDMARK81',
    nameEn: 'Landmark 81',
    nameVi: 'Tháp Landmark 81',
    subtitleEn: '25-Tube Bundled Spire · Binh Thanh River Bend',
    subtitleVi: 'Tháp 25 khối ống bó tre · Khúc cua sông Bình Thạnh',
    targetPosM: [151.2, 108.0, -156.6],
    worldTarget: {
      x: Number((151.2 * TOWER_WORLD_SCALE).toFixed(3)),
      y: Number((108.0 * TOWER_WORLD_SCALE).toFixed(3)),
      z: Number((-156.6 * TOWER_WORLD_SCALE).toFixed(3)),
    },
    heightM: 156.6,
    obstacleId: 'lm-landmark-81',
  },
  MARINA: {
    id: 'MARINA',
    nameEn: 'Marina Central & Yacht Basin',
    nameVi: 'Marina Central & Bến Du Thuyền',
    subtitleEn: 'Saigon Riverfront Marina & IFC Promenade · SE',
    subtitleVi: 'Bến Du Thuyền & Đại Lộ Tài Chính Sông Sài Gòn · Đông Nam',
    targetPosM: [97.2, 46.0, 124.2],
    worldTarget: {
      x: Number((97.2 * TOWER_WORLD_SCALE).toFixed(3)),
      y: Number((46.0 * TOWER_WORLD_SCALE).toFixed(3)),
      z: Number((124.2 * TOWER_WORLD_SCALE).toFixed(3)),
    },
    heightM: 86.4,
    obstacleId: 'lm-marina-central',
  },
};

export const LANDMARK_LIST: readonly LandmarkAnchor[] = [
  LANDMARK_ANCHORS.BASON,
  LANDMARK_ANCHORS.BITEXCO,
  LANDMARK_ANCHORS.LANDMARK81,
  LANDMARK_ANCHORS.MARINA,
];

/**
 * Exact AABB table for all 4 iconic landmarks + surrounding District 1,
 * Binh Thanh, Ba Son, and Thu Thiem mid-rise/high-rise structures.
 *
 * Notice the physically authentic foreground structures:
 *  - `obs-tt-riverfront-nw` (54m) sits along the NW corridor toward Bitexco:
 *    legitimately obstructs low floors (F04-F09) while F16-F28 sail cleanly over it.
 *  - `obs-tt-north-midrise` (52m) sits along the NE corridor toward Landmark 81:
 *    creates authentic partial/obstructed sightlines on F04-F06 and clear skies above F14.
 *  - `obs-tt-quay-sw` (32m) sits near the SW quay toward Ba Son Bridge:
 *    partial occlusion on F04-F05, crystal-clear on F08-F28.
 *  - `obs-tt-quay-se` (28m) sits along the SE marina promenade:
 *    partial occlusion on F04, clear from F07-F28.
 */
export const SKYLINE_OBSTACLES: readonly SkylineObstacleAabb[] = [
  // 4 Primary Iconic Landmarks
  makeObstacle({
    id: 'lm-bason-bridge',
    nameEn: 'Ba Son Cable-Stayed Bridge',
    nameVi: 'Cầu Dây Văng Ba Son',
    district: 'BA_SON',
    isLandmark: true,
    landmarkId: 'BASON',
    centerXM: -118.8,
    centerZM: 99.9,
    widthXM: 24.0,
    depthZM: 64.0,
    heightM: 113.0,
    crownStyle: 'wishbone-pylon',
  }),
  makeObstacle({
    id: 'lm-bitexco-tower',
    nameEn: 'Bitexco Financial Tower',
    nameVi: 'Tháp Tài Chính Bitexco',
    district: 'D1',
    isLandmark: true,
    landmarkId: 'BITEXCO',
    centerXM: -145.8,
    centerZM: -140.4,
    widthXM: 22.0,
    depthZM: 22.0,
    heightM: 108.0,
    crownStyle: 'lotus',
  }),
  makeObstacle({
    id: 'lm-landmark-81',
    nameEn: 'Landmark 81',
    nameVi: 'Tháp Landmark 81',
    district: 'BINH_THANH',
    isLandmark: true,
    landmarkId: 'LANDMARK81',
    centerXM: 151.2,
    centerZM: -156.6,
    widthXM: 28.0,
    depthZM: 28.0,
    heightM: 156.6,
    crownStyle: 'spire',
  }),
  makeObstacle({
    id: 'lm-marina-central',
    nameEn: 'Marina Central Tower',
    nameVi: 'Tháp Marina Central',
    district: 'THU_THIEM',
    isLandmark: true,
    landmarkId: 'MARINA',
    centerXM: 97.2,
    centerZM: 124.2,
    widthXM: 24.0,
    depthZM: 22.0,
    heightM: 86.4,
    crownStyle: 'marina-pavilion',
  }),

  // Foreground / Mid-Corridor Urban Massing (authentic lower-floor sightline occluders)
  makeObstacle({
    id: 'obs-tt-riverfront-nw',
    nameEn: 'Metropole Crest Mid-Rise',
    nameVi: 'Khối Tháp Metropole Crest',
    district: 'THU_THIEM',
    centerXM: -72.0,
    centerZM: -68.0,
    widthXM: 26.0,
    depthZM: 24.0,
    heightM: 56.0,
    crownStyle: 'stepped',
  }),
  makeObstacle({
    id: 'obs-tt-north-midrise',
    nameEn: 'Thu Thiem North Pavilion Tower',
    nameVi: 'Tháp Bắc Thủ Thiêm',
    district: 'THU_THIEM',
    centerXM: 74.0,
    centerZM: -76.0,
    widthXM: 24.0,
    depthZM: 22.0,
    heightM: 54.0,
    crownStyle: 'stepped',
  }),
  makeObstacle({
    id: 'obs-tt-quay-sw',
    nameEn: 'Ba Son Quay Cultural Hall',
    nameVi: 'Nhà Văn Hóa Bến Ba Son',
    district: 'BA_SON',
    centerXM: -62.0,
    centerZM: 54.0,
    widthXM: 22.0,
    depthZM: 20.0,
    heightM: 32.0,
    crownStyle: 'flat',
  }),
  makeObstacle({
    id: 'obs-tt-quay-se',
    nameEn: 'Saigon Marina Yacht Pavilion',
    nameVi: 'Khối Câu Lạc Bộ Du Thuyền',
    district: 'THU_THIEM',
    centerXM: 48.0,
    centerZM: 62.0,
    widthXM: 20.0,
    depthZM: 18.0,
    heightM: 28.0,
    crownStyle: 'flat',
  }),

  // District 1 Core Skyline (Across Saigon River, North-West & West Bank)
  makeObstacle({
    id: 'obs-d1-vietcombank',
    nameEn: 'Vietcombank Tower D1',
    nameVi: 'Tháp Vietcombank Q.1',
    district: 'D1',
    centerXM: -97.2,
    centerZM: -172.8,
    widthXM: 19.0,
    depthZM: 17.0,
    heightM: 76.0,
    crownStyle: 'stepped',
  }),
  makeObstacle({
    id: 'obs-d1-saigon-centre',
    nameEn: 'Saigon Centre Phase 2',
    nameVi: 'Saigon Centre Giai Đoạn 2',
    district: 'D1',
    centerXM: -64.8,
    centerZM: -189.0,
    widthXM: 22.0,
    depthZM: 19.0,
    heightM: 78.0,
    crownStyle: 'flat',
  }),
  makeObstacle({
    id: 'obs-d1-times-square',
    nameEn: 'Times Square Nguyen Hue',
    nameVi: 'Times Square Nguyễn Huệ',
    district: 'D1',
    centerXM: -27.0,
    centerZM: -205.2,
    widthXM: 24.0,
    depthZM: 20.0,
    heightM: 64.0,
    crownStyle: 'flat',
  }),
  makeObstacle({
    id: 'obs-d1-hilton',
    nameEn: 'Hilton Saigon Tower',
    nameVi: 'Tháp Hilton Saigon',
    district: 'D1',
    centerXM: 48.6,
    centerZM: -194.4,
    widthXM: 20.0,
    depthZM: 18.0,
    heightM: 72.0,
    crownStyle: 'stepped',
  }),
  makeObstacle({
    id: 'obs-d1-nexus',
    nameEn: 'The Nexus Ton Duc Thang',
    nameVi: 'Tháp The Nexus Tôn Đức Thắng',
    district: 'D1',
    centerXM: 86.4,
    centerZM: -178.2,
    widthXM: 19.0,
    depthZM: 17.0,
    heightM: 84.0,
    crownStyle: 'stepped',
  }),
  makeObstacle({
    id: 'obs-d1-grand-marina-a',
    nameEn: 'Grand Marina Sea Tower',
    nameVi: 'Tháp Sea Grand Marina',
    district: 'BA_SON',
    centerXM: 113.4,
    centerZM: -194.4,
    widthXM: 18.0,
    depthZM: 18.0,
    heightM: 74.0,
    crownStyle: 'flat',
  }),
  makeObstacle({
    id: 'obs-d1-ifc-one',
    nameEn: 'IFC One Saigon',
    nameVi: 'Tháp IFC One Saigon',
    district: 'D1',
    centerXM: -178.2,
    centerZM: -145.8,
    widthXM: 20.0,
    depthZM: 18.0,
    heightM: 72.0,
    crownStyle: 'spire',
  }),
  makeObstacle({
    id: 'obs-d1-sunwah',
    nameEn: 'Sunwah Pearl West',
    nameVi: 'Sunwah Pearl Tây',
    district: 'D1',
    centerXM: -156.6,
    centerZM: -183.6,
    widthXM: 18.0,
    depthZM: 16.0,
    heightM: 58.0,
    crownStyle: 'flat',
  }),

  // Binh Thanh & Thao Dien Horizon Towers (NE)
  makeObstacle({
    id: 'obs-bt-pearl-1',
    nameEn: 'Vinhomes Central Park Tower 1',
    nameVi: 'Vinhomes Central Park T1',
    district: 'BINH_THANH',
    centerXM: 183.6,
    centerZM: -145.8,
    widthXM: 20.0,
    depthZM: 18.0,
    heightM: 76.0,
    crownStyle: 'stepped',
  }),
  makeObstacle({
    id: 'obs-bt-pearl-2',
    nameEn: 'Sunwah Pearl Golden House',
    nameVi: 'Sunwah Pearl Golden House',
    district: 'BINH_THANH',
    centerXM: 135.0,
    centerZM: -118.8,
    widthXM: 18.0,
    depthZM: 16.0,
    heightM: 62.0,
    crownStyle: 'flat',
  }),

  // Thu Thiem Peninsula Context Towers (SE & SW Waterfront)
  makeObstacle({
    id: 'obs-tt-empire-linden',
    nameEn: 'Empire City Linden Residences',
    nameVi: 'Empire City Linden',
    district: 'THU_THIEM',
    centerXM: 151.2,
    centerZM: 205.2,
    widthXM: 21.0,
    depthZM: 18.0,
    heightM: 68.0,
    crownStyle: 'stepped',
  }),
  makeObstacle({
    id: 'obs-tt-empire-cove',
    nameEn: 'Empire City Cove Tower',
    nameVi: 'Tháp Empire City Cove',
    district: 'THU_THIEM',
    centerXM: 189.0,
    centerZM: 226.8,
    widthXM: 19.0,
    depthZM: 18.0,
    heightM: 82.0,
    crownStyle: 'stepped',
  }),
  makeObstacle({
    id: 'obs-tt-zeit-t1',
    nameEn: 'Thu Thiem Zeit River T1',
    nameVi: 'Thủ Thiêm Zeit River T1',
    district: 'THU_THIEM',
    centerXM: 226.8,
    centerZM: 183.6,
    widthXM: 20.0,
    depthZM: 17.0,
    heightM: 58.0,
    crownStyle: 'flat',
  }),
  makeObstacle({
    id: 'obs-tt-lotte-eco',
    nameEn: 'Lotte Eco Smart IFC',
    nameVi: 'Lotte Eco Smart IFC',
    district: 'THU_THIEM',
    centerXM: -140.4,
    centerZM: 216.0,
    widthXM: 22.0,
    depthZM: 19.0,
    heightM: 76.0,
    crownStyle: 'stepped',
  }),
  makeObstacle({
    id: 'obs-tt-metropole-opera',
    nameEn: 'The Opera Residence Metropole',
    nameVi: 'The Opera Residence Metropole',
    district: 'THU_THIEM',
    centerXM: -183.6,
    centerZM: 183.6,
    widthXM: 21.0,
    depthZM: 19.0,
    heightM: 84.0,
    crownStyle: 'stepped',
  }),
];

export function getLandmarkAnchor(id: LandmarkId): LandmarkAnchor {
  return LANDMARK_ANCHORS[id];
}
