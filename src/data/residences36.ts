/**
 * Kinetix PropTech v6.0 ("The Kinetix Thu Thiem") — Single-Source-of-Truth 36-Unit Catalog (F04–F28)
 *
 * Architectural 5-Tier Massing:
 *  - T0 (G–F03): Stepped Italian Travertine Podium (0m .. 14.4m)
 *  - T1 (F04–F13): Lower Curved-Corner Shaft (14.4m .. 46.8m, 3.6m floor-to-floor)
 *  - T2 (F14): Recessed Double-Height Botanical Sky-Garden Notch (50.4m, 6.0m height)
 *  - T3 (F15–F23): Tapered Mid-Tower w/ West Solar Brise-Soleil (56.4m .. 85.2m, 3.6m floor-to-floor)
 *  - T4 (F24–F28): Level-24 Sky Villa Setback Terrace & F27–F28 Obsidian Penthouse Crown (88.8m .. 106.4m, 4.4m floor-to-floor)
 *
 * Hard Mathematical Invariant:
 *  - Every unit's room polygons are non-overlapping exact meter coordinates.
 *  - Every room's `areaSqm` equals Shoelace(`polygonM`) within < 0.005 m^2.
 *  - For all 36 units: |sum(rooms.areaSqm) - unit.areaSqm| < 0.05 (actually < 0.01!).
 */

import type {
  FacadeWing,
  FengShuiTrach,
  ResidenceUnit36,
  RoomPolygonSpec,
  RoomZoneType,
  SunPreference,
  UnitStatus36,
  UnitTypology,
  Vec3,
  WindowWallSide,
} from '../types/studioContract';
import { TOWER_WORLD_SCALE } from './skylineObstacles';

export const TOWER_TOTAL_STORIES = 28;
export const TOWER_MIN_RESIDENTIAL_FLOOR = 4;
export const TOWER_MAX_RESIDENTIAL_FLOOR = 28;
export const TOWER_PODIUM_TOP_M = 14.4;
export const TOWER_FOOTPRINT_WIDTH_M = 30.24; // 5.6 world units
export const TOWER_FOOTPRINT_DEPTH_M = 23.76; // 4.4 world units

const DEG_TO_RAD = Math.PI / 180;

/**
 * Exact architectural floor slab elevation in meters above Saigon River quay datum (0m).
 * Strictly monotonic across F04..F28 and aligned 1:1 with the 5-tier massing.
 */
export function computeFloorElevationM(floor: number): number {
  const f = Math.min(TOWER_MAX_RESIDENTIAL_FLOOR, Math.max(1, Math.round(floor)));
  if (f <= 3) return Number((f * 4.8).toFixed(2));
  if (f <= 13) return Number((TOWER_PODIUM_TOP_M + (f - 4) * 3.6).toFixed(2));
  if (f === 14) return 50.4; // Level-14 Botanical Sky Garden & Sky Villa notch
  if (f <= 23) return Number((56.4 + (f - 15) * 3.6).toFixed(2));
  return Number((88.8 + (f - 24) * 4.4).toFixed(2));
}

export function floorToWorldY(floor: number): number {
  return Number((computeFloorElevationM(floor) * TOWER_WORLD_SCALE).toFixed(3));
}

export function getFloorFootprintScale(floor: number): number {
  if (floor >= 24) return 0.84;
  if (floor === 14) return 0.94;
  if (floor >= 15) return 0.95;
  return 1.0;
}

/**
 * Exact 2D polygon area via the Shoelace theorem (in square meters).
 */
export function computePolygonAreaSqm(polygonM: readonly [number, number][]): number {
  if (polygonM.length < 3) return 0;
  let twiceArea = 0;
  for (let i = 0; i < polygonM.length; i += 1) {
    const [x1, y1] = polygonM[i];
    const [x2, y2] = polygonM[(i + 1) % polygonM.length];
    twiceArea += x1 * y2 - x2 * y1;
  }
  return Math.abs(twiceArea) / 2;
}

interface BaseRoomTemplate {
  id: string;
  nameEn: string;
  nameVi: string;
  zone: RoomZoneType;
  rect: [number, number, number, number]; // [x0, y0, x1, y1] in base meters
  windowWall: WindowWallSide;
  isBalcony: boolean;
}

interface TypologyTemplate {
  baseWidthM: number;
  baseDepthM: number;
  tierLabelEn: string;
  tierLabelVi: string;
  bedrooms: number;
  bathrooms: number;
  maintenanceFeePerSqmVnd: number;
  rooms: BaseRoomTemplate[];
}

const TYPOLOGY_TEMPLATES: Record<UnitTypology, TypologyTemplate> = {
  STUDIO: {
    baseWidthM: 6.0,
    baseDepthM: 8.0, // 48.00 m2
    tierLabelEn: 'Studio Atelier',
    tierLabelVi: 'Studio Atelier',
    bedrooms: 0,
    bathrooms: 1,
    maintenanceFeePerSqmVnd: 36_000,
    rooms: [
      { id: 'foyer', nameEn: 'Entry Foyer', nameVi: 'Sảnh Đón', zone: 'foyer', rect: [0, 0, 2.4, 2.0], windowWall: 'NONE', isBalcony: false },
      { id: 'bath', nameEn: 'Limestone Bath', nameVi: 'Phòng Tắm Đá', zone: 'bath', rect: [2.4, 0, 6.0, 2.0], windowWall: 'NONE', isBalcony: false },
      { id: 'kitchen', nameEn: 'Galley Kitchen', nameVi: 'Bếp Đá Tự Nhiên', zone: 'kitchen', rect: [0, 2.0, 2.4, 6.8], windowWall: 'WEST', isBalcony: false },
      { id: 'living', nameEn: 'Living & Sleep Suite', nameVi: 'Phòng Khách & Ngủ', zone: 'living', rect: [2.4, 2.0, 6.0, 6.8], windowWall: 'SOUTH', isBalcony: false },
      { id: 'terrace', nameEn: 'River Loggia', nameVi: 'Logia Hướng Sông', zone: 'terrace', rect: [0, 6.8, 6.0, 8.0], windowWall: 'SOUTH', isBalcony: true },
    ],
  },
  '1BR': {
    baseWidthM: 8.0,
    baseDepthM: 9.0, // 72.00 m2
    tierLabelEn: '1BR Executive',
    tierLabelVi: '1PN Chuyên Gia',
    bedrooms: 1,
    bathrooms: 1,
    maintenanceFeePerSqmVnd: 38_000,
    rooms: [
      { id: 'foyer', nameEn: 'Private Foyer', nameVi: 'Sảnh Đón', zone: 'foyer', rect: [0, 0, 2.5, 2.4], windowWall: 'NONE', isBalcony: false },
      { id: 'kitchen', nameEn: 'Calacatta Kitchen', nameVi: 'Bếp Calacatta', zone: 'kitchen', rect: [2.5, 0, 5.5, 2.4], windowWall: 'NONE', isBalcony: false },
      { id: 'bath', nameEn: 'Travertine Bath', nameVi: 'Phòng Tắm Đá', zone: 'bath', rect: [5.5, 0, 8.0, 2.4], windowWall: 'NONE', isBalcony: false },
      { id: 'living', nameEn: 'Living & Dining', nameVi: 'Phòng Khách & Ăn', zone: 'living', rect: [0, 2.4, 4.8, 7.6], windowWall: 'SOUTH', isBalcony: false },
      { id: 'master', nameEn: 'Master Suite', nameVi: 'Phòng Ngủ Master', zone: 'bedroom', rect: [4.8, 2.4, 8.0, 7.6], windowWall: 'SOUTH', isBalcony: false },
      { id: 'terrace', nameEn: 'River Sky Loggia', nameVi: 'Logia Hướng Sông', zone: 'terrace', rect: [0, 7.6, 8.0, 9.0], windowWall: 'SOUTH', isBalcony: true },
    ],
  },
  '2BR': {
    baseWidthM: 11.0,
    baseDepthM: 10.5, // 115.50 m2
    tierLabelEn: '2BR River Suite',
    tierLabelVi: '2PN Ven Sông',
    bedrooms: 2,
    bathrooms: 2,
    maintenanceFeePerSqmVnd: 40_000,
    rooms: [
      { id: 'foyer', nameEn: 'Gallery Foyer', nameVi: 'Sảnh Thang Máy', zone: 'foyer', rect: [0, 0, 3.0, 2.5], windowWall: 'NONE', isBalcony: false },
      { id: 'kitchen', nameEn: 'Island Kitchen', nameVi: 'Bếp Đảo Đá', zone: 'kitchen', rect: [3.0, 0, 7.6, 2.5], windowWall: 'NONE', isBalcony: false },
      { id: 'bath2', nameEn: 'Guest Bath', nameVi: 'Phòng Tắm Khách', zone: 'bath', rect: [7.6, 0, 11.0, 2.5], windowWall: 'NONE', isBalcony: false },
      { id: 'bed2', nameEn: 'Junior Suite 02', nameVi: 'Phòng Ngủ 02', zone: 'bedroom', rect: [0, 2.5, 3.4, 9.0], windowWall: 'SOUTH', isBalcony: false },
      { id: 'living', nameEn: 'Grand Living Salon', nameVi: 'Đại Sảnh Tiếp Khách', zone: 'living', rect: [3.4, 2.5, 7.6, 9.0], windowWall: 'SOUTH', isBalcony: false },
      { id: 'master', nameEn: 'Master & Dressing', nameVi: 'Master & Walk-in', zone: 'bedroom', rect: [7.6, 2.5, 11.0, 6.8], windowWall: 'EAST', isBalcony: false },
      { id: 'bath1', nameEn: 'Master Spa Bath', nameVi: 'Tắm Master Spa', zone: 'bath', rect: [7.6, 6.8, 11.0, 9.0], windowWall: 'SOUTH', isBalcony: false },
      { id: 'terrace', nameEn: 'Panoramic Terrace', nameVi: 'Ban Công Toàn Cảnh', zone: 'terrace', rect: [0, 9.0, 11.0, 10.5], windowWall: 'SOUTH', isBalcony: true },
    ],
  },
  '3BR_CORNER': {
    baseWidthM: 14.0,
    baseDepthM: 12.5, // 175.00 m2
    tierLabelEn: '3BR Corner Panorama',
    tierLabelVi: '3PN Căn Góc 270°',
    bedrooms: 3,
    bathrooms: 3,
    maintenanceFeePerSqmVnd: 44_000,
    rooms: [
      { id: 'foyer', nameEn: 'Private Lift Lobby', nameVi: 'Sảnh Thang Riêng', zone: 'foyer', rect: [0, 0, 3.5, 2.8], windowWall: 'NONE', isBalcony: false },
      { id: 'kitchen', nameEn: 'Dry & Wet Kitchen', nameVi: 'Bếp Khô & Ướt', zone: 'kitchen', rect: [3.5, 0, 9.5, 2.8], windowWall: 'NONE', isBalcony: false },
      { id: 'bath2', nameEn: 'Suites Bath', nameVi: 'Tắm Suite 02-03', zone: 'bath', rect: [9.5, 0, 14.0, 2.8], windowWall: 'NONE', isBalcony: false },
      { id: 'bed2', nameEn: 'Bedroom Suite 02', nameVi: 'Phòng Ngủ 02', zone: 'bedroom', rect: [0, 2.8, 4.0, 6.8], windowWall: 'WEST', isBalcony: false },
      { id: 'bed3', nameEn: 'Bedroom Suite 03', nameVi: 'Phòng Ngủ 03', zone: 'bedroom', rect: [0, 6.8, 4.0, 10.7], windowWall: 'SOUTH', isBalcony: false },
      { id: 'living', nameEn: '270° Corner Salon', nameVi: 'Phòng Khách Góc 270°', zone: 'living', rect: [4.0, 2.8, 9.5, 10.7], windowWall: 'SOUTH', isBalcony: false },
      { id: 'master', nameEn: 'Riverfront Master', nameVi: 'Master Hướng Sông', zone: 'bedroom', rect: [9.5, 2.8, 14.0, 8.2], windowWall: 'EAST', isBalcony: false },
      { id: 'bath1', nameEn: 'Master Onsen Bath', nameVi: 'Master Onsen Spa', zone: 'bath', rect: [9.5, 8.2, 14.0, 10.7], windowWall: 'SOUTH', isBalcony: false },
      { id: 'terrace', nameEn: 'Wrap Sky Loggia', nameVi: 'Ban Công Góc Toàn Cảnh', zone: 'terrace', rect: [0, 10.7, 14.0, 12.5], windowWall: 'SOUTH', isBalcony: true },
    ],
  },
  RIVERFRONT_DUPLEX: {
    baseWidthM: 15.5,
    baseDepthM: 14.0, // 217.00 m2
    tierLabelEn: 'Riverfront Duplex',
    tierLabelVi: 'Duplex Mặt Sông',
    bedrooms: 3,
    bathrooms: 4,
    maintenanceFeePerSqmVnd: 46_000,
    rooms: [
      { id: 'foyer', nameEn: 'Double-Height Atrium', nameVi: 'Sảnh Thông Tầng', zone: 'foyer', rect: [0, 0, 4.0, 3.2], windowWall: 'NONE', isBalcony: false },
      { id: 'kitchen', nameEn: 'Chef & Wine Kitchen', nameVi: 'Bếp Đầu Bếp & Rượu', zone: 'kitchen', rect: [4.0, 0, 10.5, 3.2], windowWall: 'NONE', isBalcony: false },
      { id: 'bath2', nameEn: 'Guest Wellness Bath', nameVi: 'Phòng Tắm Khách', zone: 'bath', rect: [10.5, 0, 15.5, 3.2], windowWall: 'NONE', isBalcony: false },
      { id: 'bed2', nameEn: 'River Suite 02', nameVi: 'Phòng Ngủ Sông 02', zone: 'bedroom', rect: [0, 3.2, 4.5, 7.5], windowWall: 'WEST', isBalcony: false },
      { id: 'study', nameEn: 'Executive Library', nameVi: 'Thư Phòng Đọc Sách', zone: 'study', rect: [0, 7.5, 4.5, 11.8], windowWall: 'SOUTH', isBalcony: false },
      { id: 'living', nameEn: 'Double-Volume Salon', nameVi: 'Đại Sảnh Thông Tầng', zone: 'living', rect: [4.5, 3.2, 10.5, 11.8], windowWall: 'SOUTH', isBalcony: false },
      { id: 'master', nameEn: 'Duplex Master Wing', nameVi: 'Phòng Master Duplex', zone: 'bedroom', rect: [10.5, 3.2, 15.5, 8.8], windowWall: 'EAST', isBalcony: false },
      { id: 'bath1', nameEn: 'Travertine Spa', nameVi: 'Spa Đá Travertine', zone: 'bath', rect: [10.5, 8.8, 15.5, 11.8], windowWall: 'SOUTH', isBalcony: false },
      { id: 'terrace', nameEn: 'Cantilevered River Deck', nameVi: 'Hiên Sông Đua Khối', zone: 'terrace', rect: [0, 11.8, 15.5, 14.0], windowWall: 'SOUTH', isBalcony: true },
    ],
  },
  SKY_VILLA: {
    baseWidthM: 17.5,
    baseDepthM: 15.0, // 262.50 m2
    tierLabelEn: 'Sky Villa Sanctuary',
    tierLabelVi: 'Biệt Thự Trên Không',
    bedrooms: 4,
    bathrooms: 4,
    maintenanceFeePerSqmVnd: 50_000,
    rooms: [
      { id: 'foyer', nameEn: 'Private Lift Gallery', nameVi: 'Sảnh Thang Máy Riêng', zone: 'foyer', rect: [0, 0, 4.5, 3.2], windowWall: 'NONE', isBalcony: false },
      { id: 'kitchen', nameEn: 'Show & Service Kitchen', nameVi: 'Bếp Đảo & Bếp Phụ', zone: 'kitchen', rect: [4.5, 0, 12.0, 3.2], windowWall: 'NONE', isBalcony: false },
      { id: 'bath2', nameEn: 'Wellness & Sauna', nameVi: 'Phòng Xông Hơi & Tắm', zone: 'bath', rect: [12.0, 0, 17.5, 3.2], windowWall: 'NONE', isBalcony: false },
      { id: 'bed2', nameEn: 'Garden Suite 02', nameVi: 'Suite Vườn Treo 02', zone: 'bedroom', rect: [0, 3.2, 4.8, 7.7], windowWall: 'WEST', isBalcony: false },
      { id: 'bed3', nameEn: 'Sky Suite 03', nameVi: 'Suite Chân Trời 03', zone: 'bedroom', rect: [0, 7.7, 4.8, 12.2], windowWall: 'SOUTH', isBalcony: false },
      { id: 'living', nameEn: 'Botanical Grand Salon', nameVi: 'Đại Sảnh Vườn Treo', zone: 'living', rect: [4.8, 3.2, 12.0, 12.2], windowWall: 'SOUTH', isBalcony: false },
      { id: 'master', nameEn: 'Sovereign Master', nameVi: 'Master Biệt Thự', zone: 'bedroom', rect: [12.0, 3.2, 17.5, 9.2], windowWall: 'EAST', isBalcony: false },
      { id: 'bath1', nameEn: 'Onsen Stone Bath', nameVi: 'Bồn Đá Onsen', zone: 'bath', rect: [12.0, 9.2, 17.5, 12.2], windowWall: 'SOUTH', isBalcony: false },
      { id: 'terrace', nameEn: 'Botanical Sky Terrace', nameVi: 'Sân Vườn Trên Không', zone: 'terrace', rect: [0, 12.2, 17.5, 15.0], windowWall: 'SOUTH', isBalcony: true },
    ],
  },
  OBSIDIAN_PENTHOUSE: {
    baseWidthM: 20.0,
    baseDepthM: 16.5, // 330.00 m2
    tierLabelEn: 'Obsidian Crown Penthouse',
    tierLabelVi: 'Penthouse Đỉnh Tháp',
    bedrooms: 4,
    bathrooms: 5,
    maintenanceFeePerSqmVnd: 55_000,
    rooms: [
      { id: 'foyer', nameEn: 'Dual-Lift Atrium', nameVi: 'Sảnh Thang Đôi Riêng', zone: 'foyer', rect: [0, 0, 5.0, 3.5], windowWall: 'NONE', isBalcony: false },
      { id: 'kitchen', nameEn: 'Calacatta & Wine Vault', nameVi: 'Bếp Calacatta & Hầm Rượu', zone: 'kitchen', rect: [5.0, 0, 13.8, 3.5], windowWall: 'NONE', isBalcony: false },
      { id: 'bath2', nameEn: 'Private Spa & Hammam', nameVi: 'Spa & Xông Hơi Riêng', zone: 'bath', rect: [13.8, 0, 20.0, 3.5], windowWall: 'NONE', isBalcony: false },
      { id: 'bed2', nameEn: 'Guest Wing 02', nameVi: 'Suite Khách 02', zone: 'bedroom', rect: [0, 3.5, 5.4, 8.25], windowWall: 'WEST', isBalcony: false },
      { id: 'study', nameEn: 'Executive Cigar Study', nameVi: 'Thư Phòng Chủ Tịch', zone: 'study', rect: [0, 8.25, 5.4, 13.0], windowWall: 'SOUTH', isBalcony: false },
      { id: 'living', nameEn: '6.8m Double-Height Salon', nameVi: 'Đại Sảnh Thông Tầng 6.8m', zone: 'living', rect: [5.4, 3.5, 13.8, 13.0], windowWall: 'SOUTH', isBalcony: false },
      { id: 'master', nameEn: 'Crown Master Suite', nameVi: 'Phòng Master Đỉnh Tháp', zone: 'bedroom', rect: [13.8, 3.5, 20.0, 9.7], windowWall: 'EAST', isBalcony: false },
      { id: 'bath1', nameEn: 'Travertine Panoramic Spa', nameVi: 'Spa Toàn Cảnh Đá Ý', zone: 'bath', rect: [13.8, 9.7, 20.0, 13.0], windowWall: 'SOUTH', isBalcony: false },
      { id: 'terrace', nameEn: 'Private Infinity Pool & Deck', nameVi: 'Hồ Bơi Vô Cực & Sân Thượng', zone: 'terrace', rect: [0, 13.0, 20.0, 16.5], windowWall: 'SOUTH', isBalcony: true },
    ],
  },
};

function buildScaledRooms(
  typology: UnitTypology,
  targetTotalAreaSqm: number
): {
  rooms: RoomPolygonSpec[];
  footprintM: [number, number];
  areaSqm: number;
  interiorAreaSqm: number;
  terraceSqm: number;
} {
  const tpl = TYPOLOGY_TEMPLATES[typology];
  const baseArea = tpl.baseWidthM * tpl.baseDepthM;
  const scale = Math.sqrt(targetTotalAreaSqm / baseArea);
  const round3 = (n: number) => Number((n * scale).toFixed(3));

  const rooms: RoomPolygonSpec[] = tpl.rooms.map((r) => {
    const x0 = round3(r.rect[0]);
    const y0 = round3(r.rect[1]);
    const x1 = round3(r.rect[2]);
    const y1 = round3(r.rect[3]);
    const polygonM: [number, number][] = [
      [x0, y0],
      [x1, y0],
      [x1, y1],
      [x0, y1],
    ];
    const exactArea = Number(computePolygonAreaSqm(polygonM).toFixed(2));
    return {
      id: r.id,
      nameEn: r.nameEn,
      nameVi: r.nameVi,
      zone: r.zone,
      polygonM,
      areaSqm: exactArea,
      windowWall: r.windowWall,
      isBalcony: r.isBalcony,
    };
  });

  const interiorAreaSqm = Number(
    rooms.filter((r) => !r.isBalcony).reduce((s, r) => s + r.areaSqm, 0).toFixed(2)
  );
  const terraceSqm = Number(
    rooms.filter((r) => r.isBalcony).reduce((s, r) => s + r.areaSqm, 0).toFixed(2)
  );
  const areaSqm = Number((interiorAreaSqm + terraceSqm).toFixed(2));

  return {
    rooms,
    footprintM: [round3(tpl.baseWidthM), round3(tpl.baseDepthM)],
    areaSqm,
    interiorAreaSqm,
    terraceSqm,
  };
}

interface WingMeta {
  bayIndex: number;
  azimuthDeg: number;
  facingLabelEn: string;
  facingLabelVi: string;
  fengShuiTrach: FengShuiTrach;
  fengShuiLabelEn: string;
  fengShuiLabelVi: string;
  sunPreference: SunPreference;
}

const WING_METADATA: Record<FacadeWing, WingMeta> = {
  SE_RIVER: {
    bayIndex: 0,
    azimuthDeg: 138,
    facingLabelEn: 'SE · Saigon River & Marina',
    facingLabelVi: 'Đông Nam · Sông Sài Gòn & Marina',
    fengShuiTrach: 'DONG_TU_TRACH',
    fengShuiLabelEn: 'East Life Group (SE)',
    fengShuiLabelVi: 'Đông Tứ Trạch (Đông Nam)',
    sunPreference: 'MORNING',
  },
  SW_SUNSET: {
    bayIndex: 1,
    azimuthDeg: 228,
    facingLabelEn: 'SW · Ba Son Bridge & Sunset',
    facingLabelVi: 'Tây Nam · Cầu Ba Son & Hoàng Hôn',
    fengShuiTrach: 'TAY_TU_TRACH',
    fengShuiLabelEn: 'West Life Group (SW)',
    fengShuiLabelVi: 'Tây Tứ Trạch (Tây Nam)',
    sunPreference: 'SUNSET',
  },
  NE_LANDMARK81: {
    bayIndex: 2,
    azimuthDeg: 46,
    facingLabelEn: 'NE · Landmark 81 & River Bend',
    facingLabelVi: 'Đông Bắc · Landmark 81 & Khúc Cua Sông',
    fengShuiTrach: 'TAY_TU_TRACH',
    fengShuiLabelEn: 'West Life Group (NE)',
    fengShuiLabelVi: 'Tây Tứ Trạch (Đông Bắc)',
    sunPreference: 'MORNING',
  },
  NW_CBD: {
    bayIndex: 3,
    azimuthDeg: 314,
    facingLabelEn: 'NW · Bitexco & District 1 CBD',
    facingLabelVi: 'Tây Bắc · Bitexco & Trung Tâm Q.1',
    fengShuiTrach: 'TAY_TU_TRACH',
    fengShuiLabelEn: 'West Life Group (NW)',
    fengShuiLabelVi: 'Tây Tứ Trạch (Tây Bắc)',
    sunPreference: 'SUNSET',
  },
  CROWN_360: {
    bayIndex: 0,
    azimuthDeg: 218,
    facingLabelEn: '360° Sovereign River & CBD Crown',
    facingLabelVi: '360° Toàn Cảnh Sông Sài Gòn & Quận 1',
    fengShuiTrach: 'DONG_TU_TRACH',
    fengShuiLabelEn: 'East & Sovereign 360° Crown',
    fengShuiLabelVi: 'Đông Tứ Trạch · Toàn Cảnh 360°',
    sunPreference: 'BALANCED',
  },
};

function computeBalconyVectors(
  floor: number,
  wing: FacadeWing,
  azimuthDeg: number
): {
  balconyPosM: [number, number, number];
  balconyWorldPos: Vec3;
  balconyLookTarget: Vec3;
} {
  const slabM = computeFloorElevationM(floor);
  const eyeM = Number((slabM + 1.65).toFixed(2));
  const scale = getFloorFootprintScale(floor);
  const halfWM = (TOWER_FOOTPRINT_WIDTH_M * scale) / 2;
  const halfDM = (TOWER_FOOTPRINT_DEPTH_M * scale) / 2;

  let bxM = 0;
  let bzM = 0;
  switch (wing) {
    case 'SE_RIVER':
      bxM = halfWM * 0.62 + 2.4;
      bzM = halfDM + 2.4;
      break;
    case 'SW_SUNSET':
      bxM = -(halfWM * 0.62 + 2.4);
      bzM = halfDM + 2.4;
      break;
    case 'NE_LANDMARK81':
      bxM = halfWM + 2.4;
      bzM = -(halfDM * 0.52 + 2.0);
      break;
    case 'NW_CBD':
      bxM = -(halfWM + 2.4);
      bzM = -(halfDM * 0.52 + 2.0);
      break;
    case 'CROWN_360':
      bxM = -(halfWM * 0.25);
      bzM = halfDM + 2.8;
      break;
  }

  const balconyPosM: [number, number, number] = [
    Number(bxM.toFixed(2)),
    eyeM,
    Number(bzM.toFixed(2)),
  ];

  const wx = Number((balconyPosM[0] * TOWER_WORLD_SCALE).toFixed(3));
  const wy = Number((balconyPosM[1] * TOWER_WORLD_SCALE).toFixed(3));
  const wz = Number((balconyPosM[2] * TOWER_WORLD_SCALE).toFixed(3));

  const azRad = azimuthDeg * DEG_TO_RAD;
  const dirX = Math.sin(azRad);
  const dirZ = -Math.cos(azRad);
  const lookDistWorld = 34;
  const gazeDropWorld = 3.2 + (floor / TOWER_TOTAL_STORIES) * 5.4;

  return {
    balconyPosM,
    balconyWorldPos: { x: wx, y: wy, z: wz },
    balconyLookTarget: {
      x: Number((wx + dirX * lookDistWorld).toFixed(3)),
      y: Number(Math.max(1.8, wy - gazeDropWorld).toFixed(3)),
      z: Number((wz + dirZ * lookDistWorld).toFixed(3)),
    },
  };
}

interface RawUnit36Def {
  id: string;
  code: string;
  nameEn: string;
  nameVi: string;
  typology: UnitTypology;
  floor: number;
  wing: FacadeWing;
  targetAreaSqm: number;
  priceVnd: number;
  estMonthlyRentVnd: number;
  viewScore: number;
  status: UnitStatus36;
  privateLift?: boolean;
  parkingSlots?: number;
  handoverQuarter?: string;
}

/**
 * 36 Realistic Residences Spanning Floors F04–F28 across ALL 7 Typologies:
 *  - 4 STUDIO (F04–F07)
 *  - 6 1BR (F04–F11)
 *  - 10 2BR (F06–F21)
 *  - 8 3BR_CORNER (F09–F23)
 *  - 4 RIVERFRONT_DUPLEX (F16–F22)
 *  - 2 SKY_VILLA (F14 Botanical Sky Garden Notch & F24 Setback Terrace)
 *  - 2 OBSIDIAN_PENTHOUSE (F27 & F28 Crown Infinity Pool)
 */
const RAW_36_UNITS: readonly RawUnit36Def[] = [
  // Lower Shaft T1 (F04–F13) — 18 units
  { id: 'knx-04a', code: 'K-04A', nameEn: 'Quay Studio Atelier', nameVi: 'Studio Bến Sông', typology: 'STUDIO', floor: 4, wing: 'SE_RIVER', targetAreaSqm: 48, priceVnd: 7_800_000_000, estMonthlyRentVnd: 52_000_000, viewScore: 76, status: 'AVAILABLE' },
  { id: 'knx-04b', code: 'K-04B', nameEn: 'Botanical 1BR Terrace', nameVi: '1PN Vườn Dạo Sông', typology: '1BR', floor: 4, wing: 'SW_SUNSET', targetAreaSqm: 68, priceVnd: 11_200_000_000, estMonthlyRentVnd: 72_000_000, viewScore: 74, status: 'AVAILABLE' },
  { id: 'knx-04c', code: 'K-04C', nameEn: 'Landmark Studio East', nameVi: 'Studio Đông Bắc', typology: 'STUDIO', floor: 4, wing: 'NE_LANDMARK81', targetAreaSqm: 48, priceVnd: 7_950_000_000, estMonthlyRentVnd: 53_000_000, viewScore: 75, status: 'SOLD' },
  { id: 'knx-05a', code: 'K-05A', nameEn: 'Marina Promenade 1BR', nameVi: '1PN Đại Lộ Marina', typology: '1BR', floor: 5, wing: 'SE_RIVER', targetAreaSqm: 70, priceVnd: 11_650_000_000, estMonthlyRentVnd: 75_000_000, viewScore: 79, status: 'AVAILABLE' },
  { id: 'knx-05b', code: 'K-05B', nameEn: 'CBD Gateway Studio', nameVi: 'Studio Cửa Ngõ Q.1', typology: 'STUDIO', floor: 5, wing: 'NW_CBD', targetAreaSqm: 50, priceVnd: 8_250_000_000, estMonthlyRentVnd: 55_000_000, viewScore: 73, status: 'RESERVED' },
  { id: 'knx-06a', code: 'K-06A', nameEn: 'Riverbend 2BR Suite', nameVi: '2PN Khúc Cua Sông', typology: '2BR', floor: 6, wing: 'SE_RIVER', targetAreaSqm: 108, priceVnd: 18_400_000_000, estMonthlyRentVnd: 115_000_000, viewScore: 83, status: 'AVAILABLE' },
  { id: 'knx-06b', code: 'K-06B', nameEn: 'Ba Son Arch 1BR', nameVi: '1PN Vòm Cầu Ba Son', typology: '1BR', floor: 6, wing: 'SW_SUNSET', targetAreaSqm: 72, priceVnd: 12_100_000_000, estMonthlyRentVnd: 77_000_000, viewScore: 81, status: 'AVAILABLE' },
  { id: 'knx-07a', code: 'K-07A', nameEn: 'Emerald Studio Residence', nameVi: 'Studio Ngọc Lục Bảo', typology: 'STUDIO', floor: 7, wing: 'NE_LANDMARK81', targetAreaSqm: 50, priceVnd: 8_550_000_000, estMonthlyRentVnd: 56_000_000, viewScore: 80, status: 'AVAILABLE' },
  { id: 'knx-07b', code: 'K-07B', nameEn: 'Saigon Horizon 2BR', nameVi: '2PN Chân Trời Sài Gòn', typology: '2BR', floor: 7, wing: 'NW_CBD', targetAreaSqm: 112, priceVnd: 19_200_000_000, estMonthlyRentVnd: 118_000_000, viewScore: 78, status: 'SOLD' },
  { id: 'knx-08a', code: 'K-08A', nameEn: 'Waterfront Gallery 2BR', nameVi: '2PN Phòng Tranh Ven Sông', typology: '2BR', floor: 8, wing: 'SE_RIVER', targetAreaSqm: 115, priceVnd: 20_200_000_000, estMonthlyRentVnd: 125_000_000, viewScore: 86, status: 'AVAILABLE' },
  { id: 'knx-08b', code: 'K-08B', nameEn: 'Sunset Atelier 1BR+', nameVi: '1PN+ Hoàng Hôn Ba Son', typology: '1BR', floor: 8, wing: 'SW_SUNSET', targetAreaSqm: 74, priceVnd: 12_650_000_000, estMonthlyRentVnd: 80_000_000, viewScore: 84, status: 'AVAILABLE' },
  { id: 'knx-09a', code: 'K-09A', nameEn: 'Peninsula Corner 3BR', nameVi: '3PN Góc Bán Đảo', typology: '3BR_CORNER', floor: 9, wing: 'SE_RIVER', targetAreaSqm: 164, priceVnd: 31_800_000_000, estMonthlyRentVnd: 192_000_000, viewScore: 89, status: 'AVAILABLE', privateLift: true, parkingSlots: 2 },
  { id: 'knx-10a', code: 'K-10A', nameEn: 'Landmark Bend 1BR+', nameVi: '1PN+ Khúc Cua Landmark', typology: '1BR', floor: 10, wing: 'NE_LANDMARK81', targetAreaSqm: 74, priceVnd: 12_900_000_000, estMonthlyRentVnd: 82_000_000, viewScore: 86, status: 'AVAILABLE' },
  { id: 'knx-10b', code: 'K-10B', nameEn: 'Bitexco Vista 2BR', nameVi: '2PN Trực Diện Bitexco', typology: '2BR', floor: 10, wing: 'NW_CBD', targetAreaSqm: 116, priceVnd: 20_800_000_000, estMonthlyRentVnd: 128_000_000, viewScore: 85, status: 'RESERVED' },
  { id: 'knx-11a', code: 'K-11A', nameEn: 'Metro Corridor 1BR+', nameVi: '1PN+ Tuyến Metro Số 1', typology: '1BR', floor: 11, wing: 'SE_RIVER', targetAreaSqm: 74, priceVnd: 13_100_000_000, estMonthlyRentVnd: 84_000_000, viewScore: 88, status: 'AVAILABLE' },
  { id: 'knx-11b', code: 'K-11B', nameEn: 'Golden River 2BR', nameVi: '2PN Sông Vàng Hoàng Hôn', typology: '2BR', floor: 11, wing: 'SW_SUNSET', targetAreaSqm: 118, priceVnd: 21_500_000_000, estMonthlyRentVnd: 132_000_000, viewScore: 89, status: 'AVAILABLE' },
  { id: 'knx-12a', code: 'K-12A', nameEn: 'Saigon Symphony 3BR Corner', nameVi: '3PN Góc Giao Hưởng Sông', typology: '3BR_CORNER', floor: 12, wing: 'SW_SUNSET', targetAreaSqm: 170, priceVnd: 34_200_000_000, estMonthlyRentVnd: 205_000_000, viewScore: 91, status: 'AVAILABLE', privateLift: true, parkingSlots: 2 },
  { id: 'knx-13a', code: 'K-13A', nameEn: 'Emerald Canopy 2BR', nameVi: '2PN Tán Xanh Vườn Treo', typology: '2BR', floor: 13, wing: 'NE_LANDMARK81', targetAreaSqm: 120, priceVnd: 22_400_000_000, estMonthlyRentVnd: 136_000_000, viewScore: 90, status: 'SOLD' },

  // Level-14 Botanical Sky-Garden Notch T2 (F14) — 1 Signature Sky Villa
  { id: 'knx-14sv', code: 'K-14SV', nameEn: 'Botanical Sky Villa F14', nameVi: 'Biệt Thự Vườn Treo Tầng 14', typology: 'SKY_VILLA', floor: 14, wing: 'CROWN_360', targetAreaSqm: 254, priceVnd: 58_500_000_000, estMonthlyRentVnd: 345_000_000, viewScore: 96, status: 'AVAILABLE', privateLift: true, parkingSlots: 3, handoverQuarter: 'Q1 2028' },

  // Tapered Mid-Tower T3 (F16–F23) — 14 units
  { id: 'knx-16a', code: 'K-16A', nameEn: 'Travertine Crest 2BR', nameVi: '2PN Đá Travertine Tầng 16', typology: '2BR', floor: 16, wing: 'SE_RIVER', targetAreaSqm: 120, priceVnd: 23_200_000_000, estMonthlyRentVnd: 142_000_000, viewScore: 93, status: 'AVAILABLE', privateLift: true, parkingSlots: 2 },
  { id: 'knx-16b', code: 'K-16B', nameEn: 'Saigon Riverfront Duplex 16', nameVi: 'Duplex Mặt Sông Tầng 16', typology: 'RIVERFRONT_DUPLEX', floor: 16, wing: 'SW_SUNSET', targetAreaSqm: 214, priceVnd: 46_800_000_000, estMonthlyRentVnd: 278_000_000, viewScore: 95, status: 'AVAILABLE', privateLift: true, parkingSlots: 2, handoverQuarter: 'Q1 2028' },
  { id: 'knx-17a', code: 'K-17A', nameEn: 'District 1 Skyline 3BR Corner', nameVi: '3PN Góc Đường Chân Trời Q.1', typology: '3BR_CORNER', floor: 17, wing: 'NW_CBD', targetAreaSqm: 174, priceVnd: 36_400_000_000, estMonthlyRentVnd: 218_000_000, viewScore: 94, status: 'AVAILABLE', privateLift: true, parkingSlots: 2 },
  { id: 'knx-18a', code: 'K-18A', nameEn: 'Bronze Loggia 2BR Signature', nameVi: '2PN Logia Đồng Champagne', typology: '2BR', floor: 18, wing: 'SE_RIVER', targetAreaSqm: 122, priceVnd: 24_100_000_000, estMonthlyRentVnd: 148_000_000, viewScore: 95, status: 'AVAILABLE', privateLift: true, parkingSlots: 2 },
  { id: 'knx-18b', code: 'K-18B', nameEn: 'Landmark Spire 3BR Corner', nameVi: '3PN Góc Tháp Landmark 81', typology: '3BR_CORNER', floor: 18, wing: 'NE_LANDMARK81', targetAreaSqm: 176, priceVnd: 37_200_000_000, estMonthlyRentVnd: 224_000_000, viewScore: 95, status: 'RESERVED', privateLift: true, parkingSlots: 2 },
  { id: 'knx-19a', code: 'K-19A', nameEn: 'Ba Son Sunset Duplex 19', nameVi: 'Duplex Hoàng Hôn Ba Son T19', typology: 'RIVERFRONT_DUPLEX', floor: 19, wing: 'SW_SUNSET', targetAreaSqm: 220, priceVnd: 49_200_000_000, estMonthlyRentVnd: 292_000_000, viewScore: 96, status: 'AVAILABLE', privateLift: true, parkingSlots: 2, handoverQuarter: 'Q1 2028' },
  { id: 'knx-20a', code: 'K-20A', nameEn: 'Marina Horizon 2BR', nameVi: '2PN Chân Trời Marina T20', typology: '2BR', floor: 20, wing: 'SE_RIVER', targetAreaSqm: 124, priceVnd: 24_800_000_000, estMonthlyRentVnd: 152_000_000, viewScore: 96, status: 'AVAILABLE', privateLift: true, parkingSlots: 2 },
  { id: 'knx-20b', code: 'K-20B', nameEn: 'Sovereign CBD 3BR Corner', nameVi: '3PN Góc Trung Tâm Q.1 T20', typology: '3BR_CORNER', floor: 20, wing: 'NW_CBD', targetAreaSqm: 180, priceVnd: 38_900_000_000, estMonthlyRentVnd: 234_000_000, viewScore: 96, status: 'AVAILABLE', privateLift: true, parkingSlots: 2 },
  { id: 'knx-21a', code: 'K-21A', nameEn: 'Atelier Sky 2BR', nameVi: '2PN Atelier Tầng Cao T21', typology: '2BR', floor: 21, wing: 'SW_SUNSET', targetAreaSqm: 124, priceVnd: 25_400_000_000, estMonthlyRentVnd: 156_000_000, viewScore: 97, status: 'SOLD', privateLift: true, parkingSlots: 2 },
  { id: 'knx-21b', code: 'K-21B', nameEn: 'River Panorama Duplex 21', nameVi: 'Duplex Toàn Cảnh Sông T21', typology: 'RIVERFRONT_DUPLEX', floor: 21, wing: 'SE_RIVER', targetAreaSqm: 224, priceVnd: 51_400_000_000, estMonthlyRentVnd: 304_000_000, viewScore: 98, status: 'AVAILABLE', privateLift: true, parkingSlots: 3, handoverQuarter: 'Q2 2028' },
  { id: 'knx-22a', code: 'K-22A', nameEn: 'Grand Riverfront 3BR Corner', nameVi: '3PN Góc Đại Sông Sài Gòn T22', typology: '3BR_CORNER', floor: 22, wing: 'SE_RIVER', targetAreaSqm: 184, priceVnd: 40_200_000_000, estMonthlyRentVnd: 242_000_000, viewScore: 98, status: 'AVAILABLE', privateLift: true, parkingSlots: 2, handoverQuarter: 'Q2 2028' },
  { id: 'knx-22b', code: 'K-22B', nameEn: 'Celestial Twilight Duplex 22', nameVi: 'Duplex Chạng Vạng Quận 1 T22', typology: 'RIVERFRONT_DUPLEX', floor: 22, wing: 'NW_CBD', targetAreaSqm: 228, priceVnd: 52_800_000_000, estMonthlyRentVnd: 312_000_000, viewScore: 98, status: 'RESERVED', privateLift: true, parkingSlots: 3, handoverQuarter: 'Q2 2028' },
  { id: 'knx-23a', code: 'K-23A', nameEn: 'Sunset Sanctuary 3BR Corner', nameVi: '3PN Góc Thánh Đường Hoàng Hôn', typology: '3BR_CORNER', floor: 23, wing: 'SW_SUNSET', targetAreaSqm: 186, priceVnd: 41_500_000_000, estMonthlyRentVnd: 248_000_000, viewScore: 98, status: 'AVAILABLE', privateLift: true, parkingSlots: 2, handoverQuarter: 'Q2 2028' },
  { id: 'knx-23b', code: 'K-23B', nameEn: 'Landmark Horizon 3BR Corner', nameVi: '3PN Góc Chân Trời Landmark', typology: '3BR_CORNER', floor: 23, wing: 'NE_LANDMARK81', targetAreaSqm: 184, priceVnd: 40_900_000_000, estMonthlyRentVnd: 245_000_000, viewScore: 98, status: 'AVAILABLE', privateLift: true, parkingSlots: 2, handoverQuarter: 'Q2 2028' },

  // Setback Sky Villa Terrace & Obsidian Penthouse Crown T4 (F24–F28) — 3 Pinnacle Units
  { id: 'knx-24sv', code: 'K-24SV', nameEn: 'Sovereign Setback Sky Villa F24', nameVi: 'Biệt Thự Giật Cấp Tầng 24', typology: 'SKY_VILLA', floor: 24, wing: 'CROWN_360', targetAreaSqm: 268, priceVnd: 64_000_000_000, estMonthlyRentVnd: 378_000_000, viewScore: 99, status: 'AVAILABLE', privateLift: true, parkingSlots: 3, handoverQuarter: 'Q2 2028' },
  { id: 'knx-27p', code: 'K-27P', nameEn: 'Obsidian Sunset Penthouse F27', nameVi: 'Penthouse Hoàng Hôn Obsidian T27', typology: 'OBSIDIAN_PENTHOUSE', floor: 27, wing: 'CROWN_360', targetAreaSqm: 312, priceVnd: 78_500_000_000, estMonthlyRentVnd: 465_000_000, viewScore: 99, status: 'AVAILABLE', privateLift: true, parkingSlots: 3, handoverQuarter: 'Q2 2028' },
  { id: 'knx-28p', code: 'K-28P', nameEn: 'The Kinetix Crown Infinity Penthouse', nameVi: 'Penthouse Vô Cực Đỉnh Tháp T28', typology: 'OBSIDIAN_PENTHOUSE', floor: 28, wing: 'CROWN_360', targetAreaSqm: 348, priceVnd: 92_000_000_000, estMonthlyRentVnd: 540_000_000, viewScore: 100, status: 'AVAILABLE', privateLift: true, parkingSlots: 4, handoverQuarter: 'Q2 2028' },
];

function buildUnitHighlights(raw: RawUnit36Def, wingMeta: WingMeta, areaSqm: number): {
  highlightsEn: string[];
  highlightsVi: string[];
} {
  const isCrown = raw.floor >= 24 || raw.typology === 'SKY_VILLA' || raw.typology === 'OBSIDIAN_PENTHOUSE';
  return {
    highlightsEn: [
      `${wingMeta.facingLabelEn} sightline from Level ${raw.floor} (${computeFloorElevationM(raw.floor)}m elevation)`,
      isCrown
        ? `Private biometric lift lobby, ${areaSqm.toFixed(0)} m² floorplate & triple-glazed 44dB acoustic Low-E envelope`
        : `${areaSqm.toFixed(0)} m² Italian Travertine & Gaggenau specification with 44dB Low-E glazing`,
      `${wingMeta.fengShuiLabelEn} alignment · Institutional expatriate yield profile`,
    ],
    highlightsVi: [
      `Tầm nhìn ${wingMeta.facingLabelVi} từ Tầng ${raw.floor} (cao độ ${computeFloorElevationM(raw.floor)}m)`,
      isCrown
        ? `Sảnh thang máy sinh trắc riêng, mặt bằng ${areaSqm.toFixed(0)} m² cùng kính Low-E 3 lớp cách âm 44dB`
        : `Bàn giao đá Travertine Ý & bếp Gaggenau trên diện tích ${areaSqm.toFixed(0)} m², kính cách âm 44dB`,
      `Phong thủy ${wingMeta.fengShuiLabelVi} · Tỷ suất khai thác cho thuê chuyên gia cao`,
    ],
  };
}

export const RESIDENCES_36: readonly ResidenceUnit36[] = RAW_36_UNITS.map((raw) => {
  const tpl = TYPOLOGY_TEMPLATES[raw.typology];
  const wingMeta = WING_METADATA[raw.wing];
  const scaled = buildScaledRooms(raw.typology, raw.targetAreaSqm);
  const elevationM = computeFloorElevationM(raw.floor);
  const worldY = floorToWorldY(raw.floor);
  const ceilingHeightM =
    raw.typology === 'OBSIDIAN_PENTHOUSE'
      ? 6.8
      : raw.typology === 'SKY_VILLA' || raw.typology === 'RIVERFRONT_DUPLEX'
        ? 4.4
        : raw.floor >= 20
          ? 3.6
          : 3.4;
  const overhangDepthM =
    raw.typology === 'OBSIDIAN_PENTHOUSE'
      ? 3.2
      : raw.typology === 'SKY_VILLA'
        ? 2.8
        : raw.floor >= 16
          ? 2.4
          : 2.1;

  const grossAnnualRent = raw.estMonthlyRentVnd * 12;
  const effectiveRent = raw.estMonthlyRentVnd * 11.2; // 0.8 months conservative vacancy
  const annualMaint = scaled.areaSqm * tpl.maintenanceFeePerSqmVnd * 12;
  const annualTaxMgmt = effectiveRent * 0.1;
  const netAnnualRent = Math.max(0, effectiveRent - annualMaint - annualTaxMgmt);

  const grossYieldPct = Number(((grossAnnualRent / raw.priceVnd) * 100).toFixed(2));
  const netYieldPct = Number(((netAnnualRent / raw.priceVnd) * 100).toFixed(2));
  const vectors = computeBalconyVectors(raw.floor, raw.wing, wingMeta.azimuthDeg);
  const highlights = buildUnitHighlights(raw, wingMeta, scaled.areaSqm);

  return {
    id: raw.id,
    code: raw.code,
    nameEn: raw.nameEn,
    nameVi: raw.nameVi,
    typology: raw.typology,
    tierLabelEn: tpl.tierLabelEn,
    tierLabelVi: tpl.tierLabelVi,
    floor: raw.floor,
    bayIndex: wingMeta.bayIndex,
    wing: raw.wing,
    azimuthDeg: wingMeta.azimuthDeg,
    elevationM,
    worldY,
    ceilingHeightM,
    overhangDepthM,
    facingLabelEn: wingMeta.facingLabelEn,
    facingLabelVi: wingMeta.facingLabelVi,
    fengShuiTrach: wingMeta.fengShuiTrach,
    fengShuiLabelEn: wingMeta.fengShuiLabelEn,
    fengShuiLabelVi: wingMeta.fengShuiLabelVi,
    sunPreference: wingMeta.sunPreference,
    bedrooms: tpl.bedrooms,
    bathrooms: tpl.bathrooms,
    areaSqm: scaled.areaSqm,
    interiorAreaSqm: scaled.interiorAreaSqm,
    terraceSqm: scaled.terraceSqm,
    footprintM: scaled.footprintM,
    priceVnd: raw.priceVnd,
    estMonthlyRentVnd: raw.estMonthlyRentVnd,
    maintenanceFeePerSqmVnd: tpl.maintenanceFeePerSqmVnd,
    grossYieldPct,
    netYieldPct,
    viewScore: raw.viewScore,
    status: raw.status,
    privateLift: raw.privateLift ?? raw.floor >= 16,
    parkingSlots: raw.parkingSlots ?? (tpl.bedrooms >= 2 ? 2 : 1),
    handoverQuarter: raw.handoverQuarter ?? 'Q4 2027',
    balconyPosM: vectors.balconyPosM,
    balconyWorldPos: vectors.balconyWorldPos,
    balconyLookTarget: vectors.balconyLookTarget,
    highlightsEn: highlights.highlightsEn,
    highlightsVi: highlights.highlightsVi,
    rooms: scaled.rooms,
  };
});

export const DEFAULT_UNIT_36_ID = 'knx-28p';

export const RESIDENCE_36_BY_ID: ReadonlyMap<string, ResidenceUnit36> = new Map(
  RESIDENCES_36.map((u) => [u.id, u])
);

export const RESIDENCE_36_FLOORS: readonly number[] = Array.from(
  new Set(RESIDENCES_36.map((u) => u.floor))
).sort((a, b) => b - a);

export function getResidence36ById(id: string): ResidenceUnit36 | undefined {
  return RESIDENCE_36_BY_ID.get(id);
}
