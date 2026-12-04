/**
 * Kinetix PropTech v6.0 — Interactive 2D/3D CAD Floorplan, Staging BOM,
 * Measurement Ruler & Wall-Clipped Sun-Shadow Projection Engine.
 */

import { computeSolarExposure } from './solarPathEngine';
import { mapSeasonIdToSolarSeason } from './microclimateEngine';
import type {
  MeasurementPin,
  ResidenceUnit36,
  RoomPolygonSpec,
  SeasonId,
  StagingStyle,
} from '../types/studioContract';

export interface StagingBomLineItem {
  code: string;
  categoryEn: string;
  categoryVi: string;
  specEn: string;
  specVi: string;
  costPerSqmVnd: number;
}

export interface StagingStyleProfile {
  id: StagingStyle;
  nameEn: string;
  nameVi: string;
  taglineEn: string;
  taglineVi: string;
  floorHex: string;
  wallHex: string;
  accentHex: string;
  furnitureHex: string;
  costPerSqmVnd: number; // Delta above developer base handover
  leadTimeWeeks: number;
  bomItems: readonly StagingBomLineItem[];
}

export const STAGING_STYLE_PROFILES: Record<StagingStyle, StagingStyleProfile> = {
  'quiet-luxury': {
    id: 'quiet-luxury',
    nameEn: 'Quiet Luxury',
    nameVi: 'Sang Trọng Tối Giản',
    taglineEn: 'Included Developer Specification · Honed Italian Travertine & Brushed Bronze',
    taglineVi: 'Tiêu Chuẩn Bàn Giao Chủ Đầu Tư · Đá Travertine Ý & Đồng Champagne',
    floorHex: '#EFE8DB',
    wallHex: '#16243D',
    accentHex: '#B48A3E',
    furnitureHex: '#C5B8A5',
    costPerSqmVnd: 0,
    leadTimeWeeks: 0,
    bomItems: [
      { code: 'QL-01', categoryEn: 'Flooring', categoryVi: 'Sàn Đá', specEn: 'Roman Navona Honed Travertine (Included)', specVi: 'Đá Travertine Ý mài mờ (Bao gồm)', costPerSqmVnd: 0 },
      { code: 'QL-02', categoryEn: 'Kitchen', categoryVi: 'Bếp', specEn: 'Gaggenau 200 Series & Calacatta Quartz (Included)', specVi: 'Thiết bị Gaggenau 200 & Đá Calacatta (Bao gồm)', costPerSqmVnd: 0 },
      { code: 'QL-03', categoryEn: 'Lighting', categoryVi: 'Chiếu Sáng', specEn: 'Lutron Architectural Dimming (Included)', specVi: 'Hệ chiếu sáng kiến trúc Lutron (Bao gồm)', costPerSqmVnd: 0 },
    ],
  },
  japandi: {
    id: 'japandi',
    nameEn: 'Japandi Sanctuary',
    nameVi: 'Thiền Đương Đại Japandi',
    taglineEn: 'Hinoki Timber Millwork, Washi Acoustic Panels & Micro-Cement Spa',
    taglineVi: 'Gỗ Hinoki Nhật, Tiêu Âm Giấy Washi & Spa Vi Xi Măng',
    floorHex: '#E5D8C2',
    wallHex: '#2C2A26',
    accentHex: '#9C7B54',
    furnitureHex: '#A79277',
    costPerSqmVnd: 11_500_000,
    leadTimeWeeks: 8,
    bomItems: [
      { code: 'JP-01', categoryEn: 'Timber Millwork', categoryVi: 'Hệ Mộc Gỗ Hinoki', specEn: 'Japanese Hinoki & Rift White Oak Joinery', specVi: 'Hệ tủ vách gỗ Hinoki & Sồi trắng nguyên tấm', costPerSqmVnd: 4_800_000 },
      { code: 'JP-02', categoryEn: 'Bespoke Furniture', categoryVi: 'Nội Thất Rời', specEn: 'Karimoku Case Study & Linen Lounge Suite', specVi: 'Bộ sofa vải lanh & bàn trà Karimoku Nhật Bản', costPerSqmVnd: 4_200_000 },
      { code: 'JP-03', categoryEn: 'Onsen & Acoustic', categoryVi: 'Onsen & Tiêu Âm', specEn: 'Hinoki Soaking Tub & Washi Cove Lighting', specVi: 'Bồn tắm gỗ Hinoki & đèn hắt Washi 2700K', costPerSqmVnd: 2_500_000 },
    ],
  },
  modernist: {
    id: 'modernist',
    nameEn: 'Milanese Modernist',
    nameVi: 'Hiện Đại Milanese',
    taglineEn: 'Smoked Walnut, Book-Matched Calacatta Viola & Poliform Gallery',
    taglineVi: 'Gỗ Óc Chó Hun Khói, Đá Calacatta Viola & Nội Thất Poliform',
    floorHex: '#DDD9D0',
    wallHex: '#0F1B2E',
    accentHex: '#C89B4F',
    furnitureHex: '#64748B',
    costPerSqmVnd: 16_800_000,
    leadTimeWeeks: 10,
    bomItems: [
      { code: 'MD-01', categoryEn: 'Stone & Millwork', categoryVi: 'Đá & Hệ Vách', specEn: 'Book-Matched Calacatta Viola & Smoked Walnut', specVi: 'Đá Calacatta Viola vân đối xứng & Óc chó hun khói', costPerSqmVnd: 6_600_000 },
      { code: 'MD-02', categoryEn: 'Italian Atelier', categoryVi: 'Nội Thất Ý', specEn: 'Poliform / Minotti Modular Salon & Dining', specVi: 'Bộ salon & phòng ăn nhập khẩu Poliform / Minotti', costPerSqmVnd: 6_800_000 },
      { code: 'MD-03', categoryEn: 'Smart Automation', categoryVi: 'Nhà Thông Minh', specEn: 'KNX / Crestron Motorized Drapes & Audio', specVi: 'Rèm tự động KNX & âm thanh đa vùng B&O', costPerSqmVnd: 3_400_000 },
    ],
  },
  'bespoke-penthouse': {
    id: 'bespoke-penthouse',
    nameEn: 'Bespoke Penthouse',
    nameVi: 'Độc Bản Thượng Lưu',
    taglineEn: 'Obsidian Marble, Gaggenau 400 + EuroCave Vault & Private Spa',
    taglineVi: 'Cẩm Thạch Đen Obsidian, Gaggenau 400, Hầm Rượu & Spa Riêng',
    floorHex: '#252B36',
    wallHex: '#090F1A',
    accentHex: '#E0B463',
    furnitureHex: '#8C7450',
    costPerSqmVnd: 26_500_000,
    leadTimeWeeks: 14,
    bomItems: [
      { code: 'BP-01', categoryEn: 'Rare Stone & Brass', categoryVi: 'Đá Quý & Đồng Đúc', specEn: 'Nero Marquina Obsidian Slab & Fluted Bronze Portals', specVi: 'Đá Nero Marquina nguyên khối & vòm đồng đúc thủ công', costPerSqmVnd: 9_800_000 },
      { code: 'BP-02', categoryEn: 'Culinary & Wine', categoryVi: 'Bếp & Hầm Rượu', specEn: 'Gaggenau 400 Flagship + 160-Bottle EuroCave Vault', specVi: 'Gaggenau 400 cao cấp & hầm rượu EuroCave 160 chai', costPerSqmVnd: 8_900_000 },
      { code: 'BP-03', categoryEn: 'Collector Furniture', categoryVi: 'Nội Thất Sưu Tầm', specEn: 'Baxter Leather Salon, Flos Chandeliers & Acoustics', specVi: 'Sofa da Baxter Ý, đèn chùm Flos & cách âm rạp phim', costPerSqmVnd: 7_800_000 },
    ],
  },
};

export interface StagingBomBreakdown {
  style: StagingStyle;
  unitId: string;
  interiorAreaSqm: number;
  totalFitOutDeltaVnd: number;
  leadTimeWeeks: number;
  items: Array<{
    code: string;
    categoryEn: string;
    categoryVi: string;
    specEn: string;
    specVi: string;
    amountVnd: number;
  }>;
}

export function computeStagingFitOutBom(
  unit: ResidenceUnit36,
  style: StagingStyle
): StagingBomBreakdown {
  const profile = STAGING_STYLE_PROFILES[style];
  const area = unit.interiorAreaSqm;
  const items = profile.bomItems.map((item) => ({
    code: item.code,
    categoryEn: item.categoryEn,
    categoryVi: item.categoryVi,
    specEn: item.specEn,
    specVi: item.specVi,
    amountVnd: Math.round(item.costPerSqmVnd * area),
  }));
  const totalFitOutDeltaVnd = items.reduce((sum, i) => sum + i.amountVnd, 0);

  return {
    style,
    unitId: unit.id,
    interiorAreaSqm: area,
    totalFitOutDeltaVnd,
    leadTimeWeeks: profile.leadTimeWeeks,
    items,
  };
}

export function createMeasurementPin(
  startM: [number, number],
  endM: [number, number],
  id?: string
): MeasurementPin {
  const lengthM = Number(
    Math.hypot(endM[0] - startM[0], endM[1] - startM[1]).toFixed(2)
  );
  return {
    id: id ?? `pin-${Math.round(startM[0] * 10)}-${Math.round(endM[1] * 10)}-${Math.round(lengthM * 100)}`,
    startM: [Number(startM[0].toFixed(2)), Number(startM[1].toFixed(2))],
    endM: [Number(endM[0].toFixed(2)), Number(endM[1].toFixed(2))],
    lengthM,
  };
}

export function formatMeasurementLength(lengthM: number, unit: 'm' | 'ft'): string {
  if (unit === 'ft') {
    const feet = lengthM * 3.28084;
    return `${feet.toFixed(2)} ft`;
  }
  return `${lengthM.toFixed(2)} m`;
}

export interface RoomSunExposureTelemetry {
  roomId: string;
  nameEn: string;
  nameVi: string;
  isBalcony: boolean;
  directSunHit: boolean;
  sunlitPolygonM: [number, number][] | null;
  sunlitFractionPct: number;
  estimatedLux: number;
  hvacCoolingLoadKw: number;
}

export interface FloorplanSunSimulation {
  unitId: string;
  localHour: number;
  season: SeasonId;
  solarAltitudeDeg: number;
  solarAzimuthDeg: number;
  relativeAzimuthDeg: number;
  directSunHit: boolean;
  penetrationDepthM: number;
  exteriorIrradianceWm2: number;
  interiorSolarGainWm2: number;
  totalHvacCoolingKw: number;
  rooms: RoomSunExposureTelemetry[];
}

function getRoomBounds(room: RoomPolygonSpec): {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
} {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [x, y] of room.polygonM) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return { minX, maxX, minY, maxY };
}

/**
 * Projects wall-clipped sunlight patches across every room polygon in the unit
 * from the exact shared Saigon solar geometry, computing per-room daylight Lux
 * and sensible HVAC cooling load (kW).
 */
export function computeFloorplanSunSimulation(
  unit: ResidenceUnit36,
  timeOfDayHours: number,
  season: SeasonId
): FloorplanSunSimulation {
  const isDaylight = timeOfDayHours >= 6.0 && timeOfDayHours <= 18.0;
  const clampedHour = Math.min(18.0, Math.max(6.0, timeOfDayHours));
  const solar = computeSolarExposure({
    localHour: clampedHour,
    season: mapSeasonIdToSolarSeason(season),
    facadeAzimuthDeg: unit.azimuthDeg,
    overhangDepthM: unit.overhangDepthM,
    ceilingHeightM: unit.ceilingHeightM,
  });

  const activeDirect = isDaylight && solar.directSunHit && solar.penetrationDepthM > 0.05;
  const [, depthM] = unit.footprintM;
  const relAzRad = (solar.relativeAzimuthDeg * Math.PI) / 180;
  const skewShift = Math.tan(Math.max(-1.1, Math.min(1.1, relAzRad))) * 0.65;

  const rooms: RoomSunExposureTelemetry[] = unit.rooms.map((room) => {
    const b = getRoomBounds(room);
    const roomW = Math.max(0.1, b.maxX - b.minX);
    const roomH = Math.max(0.1, b.maxY - b.minY);
    const isGlazedFacadeRoom = room.windowWall === 'SOUTH' || room.isBalcony;
    const isSideGlazed = room.windowWall === 'EAST' || room.windowWall === 'WEST';

    if (!isDaylight) {
      // Evening artificial warm ambient + baseline internal appliance HVAC load
      const nightHvacKw = room.isBalcony ? 0 : Number((room.areaSqm * 0.022).toFixed(2));
      return {
        roomId: room.id,
        nameEn: room.nameEn,
        nameVi: room.nameVi,
        isBalcony: room.isBalcony,
        directSunHit: false,
        sunlitPolygonM: null,
        sunlitFractionPct: 0,
        estimatedLux: room.isBalcony ? 35 : 160,
        hvacCoolingLoadKw: nightHvacKw,
      };
    }

    let sunlitPolygonM: [number, number][] | null = null;
    let sunlitFraction = 0;

    if (activeDirect && isGlazedFacadeRoom) {
      const penetration = Math.min(roomH, solar.penetrationDepthM);
      const yTop = Math.max(b.minY, b.maxY - penetration);
      const xShift = Math.max(-roomW * 0.45, Math.min(roomW * 0.45, skewShift * penetration));
      const p0: [number, number] = [Number(b.minX.toFixed(2)), Number(b.maxY.toFixed(2))];
      const p1: [number, number] = [Number(b.maxX.toFixed(2)), Number(b.maxY.toFixed(2))];
      const p2: [number, number] = [
        Number(Math.min(b.maxX, Math.max(b.minX, b.maxX + xShift)).toFixed(2)),
        Number(yTop.toFixed(2)),
      ];
      const p3: [number, number] = [
        Number(Math.min(b.maxX, Math.max(b.minX, b.minX + xShift)).toFixed(2)),
        Number(yTop.toFixed(2)),
      ];
      sunlitPolygonM = [p0, p1, p2, p3];
      sunlitFraction = Math.min(1, penetration / roomH);
    } else if (activeDirect && isSideGlazed) {
      const sideDepth = Math.min(roomW * 0.55, solar.penetrationDepthM * 0.48);
      if (room.windowWall === 'EAST') {
        sunlitPolygonM = [
          [Number(b.maxX.toFixed(2)), Number(b.minY.toFixed(2))],
          [Number(b.maxX.toFixed(2)), Number(b.maxY.toFixed(2))],
          [Number((b.maxX - sideDepth).toFixed(2)), Number(b.maxY.toFixed(2))],
          [Number((b.maxX - sideDepth).toFixed(2)), Number(b.minY.toFixed(2))],
        ];
      } else {
        sunlitPolygonM = [
          [Number(b.minX.toFixed(2)), Number(b.minY.toFixed(2))],
          [Number((b.minX + sideDepth).toFixed(2)), Number(b.minY.toFixed(2))],
          [Number((b.minX + sideDepth).toFixed(2)), Number(b.maxY.toFixed(2))],
          [Number(b.minX.toFixed(2)), Number(b.maxY.toFixed(2))],
        ];
      }
      sunlitFraction = Math.min(0.65, sideDepth / roomW);
    }

    // Distance factor from glazed south facade for diffuse daylight decay
    const distFromGlassM = Math.max(0, depthM - b.maxY);
    const diffuseDecay = Math.exp(-distFromGlassM / 7.5);
    const estimatedLux = Math.round(
      room.isBalcony
        ? Math.max(220, solar.naturalDaylightLux * 1.45)
        : Math.max(
            120,
            solar.naturalDaylightLux * diffuseDecay * (0.45 + 0.75 * sunlitFraction)
          )
    );

    // Sensible HVAC cooling load (kW) = envelope base + transmitted Low-E solar gain
    const solarGainKw = room.isBalcony
      ? 0
      : (solar.interiorSolarGainWm2 * room.areaSqm * (0.25 + 0.75 * sunlitFraction)) /
        1000 /
        2.6; // glass-to-floor area ratio
    const baseInternalKw = room.isBalcony ? 0 : room.areaSqm * 0.032;
    const hvacCoolingLoadKw = Number((baseInternalKw + solarGainKw).toFixed(2));

    return {
      roomId: room.id,
      nameEn: room.nameEn,
      nameVi: room.nameVi,
      isBalcony: room.isBalcony,
      directSunHit: sunlitPolygonM !== null,
      sunlitPolygonM,
      sunlitFractionPct: Math.round(sunlitFraction * 100),
      estimatedLux,
      hvacCoolingLoadKw,
    };
  });

  const totalHvacCoolingKw = Number(
    rooms.reduce((sum, r) => sum + r.hvacCoolingLoadKw, 0).toFixed(2)
  );

  return {
    unitId: unit.id,
    localHour: Number(timeOfDayHours.toFixed(2)),
    season,
    solarAltitudeDeg: isDaylight ? solar.solarAltitudeDeg : 0,
    solarAzimuthDeg: isDaylight ? solar.solarAzimuthDeg : 270,
    relativeAzimuthDeg: solar.relativeAzimuthDeg,
    directSunHit: activeDirect,
    penetrationDepthM: activeDirect ? solar.penetrationDepthM : 0,
    exteriorIrradianceWm2: isDaylight ? solar.exteriorFacadeIrradianceWm2 : 0,
    interiorSolarGainWm2: isDaylight ? solar.interiorSolarGainWm2 : 0,
    totalHvacCoolingKw,
    rooms,
  };
}
