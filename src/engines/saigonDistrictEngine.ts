import type {
  CorridorHeatMetric,
  SaigonDistrictId,
  SaigonDistrictProfile,
} from '../types/proptech';
import { VND_PER_USD } from './currencyEngine';

export interface SaigonTransitStation {
  id: string;
  nameVi: string;
  nameEn: string;
  line: 'METRO_L1' | 'BRIDGE_4' | 'BA_SON';
  x: number;
  y: number;
}

export interface SaigonMarketSummary {
  districtCount: number;
  averagePricePerSqmVnd: number;
  averageNetYieldPct: number;
  averageAppreciationPct: number;
  highestYieldDistrict: SaigonDistrictProfile;
  highestAppreciationDistrict: SaigonDistrictProfile;
  fastestCommuteDistrict: SaigonDistrictProfile;
}

function toUsdPerSqm(vndPerSqm: number): number {
  return Math.round(vndPerSqm / VND_PER_USD);
}

/**
 * Institutional Q4 2026 Ho Chi Minh City Luxury Residential Corridor Telemetry
 * Calibrated for the 6 prime urban corridors along the Saigon River, Metro Line-1,
 * and Thu Thiem Bridge-4 appreciation spine.
 */
export const SAIGON_DISTRICTS: SaigonDistrictProfile[] = [
  {
    id: 'thu-thiem',
    code: 'TT-01',
    nameVi: 'Bán Đảo Thủ Thiêm',
    nameEn: 'Thu Thiem Peninsula',
    zoneTagVi: 'Trung Tâm Tài Chính Quốc Tế · The Kinetix Home',
    zoneTagEn: 'International Financial Center · The Kinetix Home',
    pricePerSqmVnd: 198_000_000,
    pricePerSqmUsd: toUsdPerSqm(198_000_000),
    grossRentalYieldPct: 6.8,
    netRentalYieldPct: 5.4,
    occupancyPct: 94.2,
    fiveYearAppreciationCagrPct: 8.4,
    commuteToCbdMin: 4,
    nearestMetroStationVi: 'Ga Ba Son (Metro L1) & Cầu Thủ Thiêm 4',
    nearestMetroStationEn: 'Ba Son Station (Metro L1) & Thu Thiem Bridge-4',
    metroTransitMin: 5,
    catalystHeadlineVi: 'Cầu Thủ Thiêm 4, Cầu Đi Bộ Sông Sài Gòn & Trung Tâm Tài Chính Quốc Tế',
    catalystHeadlineEn: 'Thu Thiem Bridge-4, Riverfront Pedestrian Bridge & IFC Masterplan',
    catalystTagsVi: ['Cầu Thủ Thiêm 4', 'TT Tài Chính Quốc Tế', 'Cầu Ba Son 4 Phút'],
    catalystTagsEn: ['Thu Thiem Bridge-4', 'International Financial Center', '4-Min Ba Son Bridge'],
    supplyScarcityScore: 95,
    foreignQuotaDemandPct: 98,
    isKinetixHome: true,
    map: {
      cx: 454,
      cy: 254,
      polygon: '356,192 496,174 566,224 548,312 436,334 342,292',
      labelX: 456,
      labelY: 250,
      anchor: 'middle',
    },
  },
  {
    id: 'ben-nghe',
    code: 'D1-BN',
    nameVi: 'Quận 1 · Bến Nghé',
    nameEn: 'District 1 Ben Nghe',
    zoneTagVi: 'Lõi Di Sản Tài Chính & Ngoại Giao',
    zoneTagEn: 'Historic Financial & Diplomatic Core',
    pricePerSqmVnd: 285_000_000,
    pricePerSqmUsd: toUsdPerSqm(285_000_000),
    grossRentalYieldPct: 5.4,
    netRentalYieldPct: 4.2,
    occupancyPct: 96.5,
    fiveYearAppreciationCagrPct: 5.8,
    commuteToCbdMin: 2,
    nearestMetroStationVi: 'Ga Nhà Hát TP & Ga Bến Thành (Metro L1)',
    nearestMetroStationEn: 'Opera House & Ben Thanh Hub (Metro L1)',
    metroTransitMin: 3,
    catalystHeadlineVi: 'Ga Trung Tâm Metro Line-1 Bến Thành & Khan Hiếm Quỹ Đất Di Sản Quận 1',
    catalystHeadlineEn: 'Ben Thanh Metro Line-1 Central Interchange & Heritage Land Scarcity',
    catalystTagsVi: ['Ga Bến Thành Metro L1', 'Lõi Di Sản Quận 1', 'Hạng A Ngoại Giao'],
    catalystTagsEn: ['Ben Thanh Metro Hub', 'Zero New Land Supply', 'Grade-A Diplomatic Core'],
    supplyScarcityScore: 99,
    foreignQuotaDemandPct: 96,
    isKinetixHome: false,
    map: {
      cx: 222,
      cy: 266,
      polygon: '132,226 306,228 302,314 140,316',
      labelX: 214,
      labelY: 256,
      anchor: 'middle',
    },
  },
  {
    id: 'ba-son',
    code: 'BS-MN',
    nameVi: 'Bến Du Thuyền Ba Son',
    nameEn: 'Ba Son Marina',
    zoneTagVi: 'Bờ Sông Hàng Hiệu Quận 1 · Ga Ngầm L1',
    zoneTagEn: 'Branded Heritage Waterfront · L1 Underground',
    pricePerSqmVnd: 262_000_000,
    pricePerSqmUsd: toUsdPerSqm(262_000_000),
    grossRentalYieldPct: 6.1,
    netRentalYieldPct: 4.8,
    occupancyPct: 95.0,
    fiveYearAppreciationCagrPct: 7.2,
    commuteToCbdMin: 3,
    nearestMetroStationVi: 'Ga Ngầm Ba Son (Metro Line-1 trực tiếp)',
    nearestMetroStationEn: 'Ba Son Underground Station (Direct Metro L1)',
    metroTransitMin: 2,
    catalystHeadlineVi: 'Kết Nối Trực Tiếp Ga Ngầm Ba Son, Cầu Ba Son & Bến Du Thuyền Ven Sông',
    catalystHeadlineEn: 'Direct Ba Son Underground Metro Access, Cable-Stayed Bridge & Yacht Marina',
    catalystTagsVi: ['Ga Ngầm Ba Son', 'Bến Du Thuyền', 'Branded Residences'],
    catalystTagsEn: ['Ba Son Underground L1', 'Private Yacht Marina', 'Branded Residences'],
    supplyScarcityScore: 97,
    foreignQuotaDemandPct: 97,
    isKinetixHome: false,
    map: {
      cx: 256,
      cy: 192,
      polygon: '176,164 334,164 316,220 178,218',
      labelX: 244,
      labelY: 192,
      anchor: 'middle',
    },
  },
  {
    id: 'binh-thanh',
    code: 'BT-LM',
    nameVi: 'Bình Thạnh · Landmark',
    nameEn: 'Binh Thanh Landmark',
    zoneTagVi: 'Trục Công Viên Ven Sông & Tháp Biểu Tượng',
    zoneTagEn: 'Skyscraper River Park & Corporate Corridor',
    pricePerSqmVnd: 146_000_000,
    pricePerSqmUsd: toUsdPerSqm(146_000_000),
    grossRentalYieldPct: 6.9,
    netRentalYieldPct: 5.5,
    occupancyPct: 93.8,
    fiveYearAppreciationCagrPct: 6.9,
    commuteToCbdMin: 8,
    nearestMetroStationVi: 'Ga Tân Cảng & Ga Văn Thánh (Metro L1)',
    nearestMetroStationEn: 'Tan Cang & Van Thanh Stations (Metro L1)',
    metroTransitMin: 4,
    catalystHeadlineVi: 'Ga Trung Chuyển Metro Line-1 Tân Cảng & Cụm Thuê Chuyên Gia Quốc Tế',
    catalystHeadlineEn: 'Tan Cang Metro Line-1 Viaduct & 14ha Riverside Expat Leasing Hub',
    catalystTagsVi: ['Ga Tân Cảng L1', 'Công Viên 14ha', 'Thanh Khoản Thuê Cao'],
    catalystTagsEn: ['Tan Cang Metro L1', '14ha Riverside Park', 'High Corporate Liquidity'],
    supplyScarcityScore: 84,
    foreignQuotaDemandPct: 89,
    isKinetixHome: false,
    map: {
      cx: 264,
      cy: 112,
      polygon: '164,66 324,62 372,118 346,160 192,158',
      labelX: 264,
      labelY: 108,
      anchor: 'middle',
    },
  },
  {
    id: 'thao-dien',
    code: 'TD-RV',
    nameVi: 'Thảo Điền Ven Sông',
    nameEn: 'Thao Dien Riverside',
    zoneTagVi: 'Bán Đảo Quốc Tế & Chuỗi Trường Song Ngữ',
    zoneTagEn: 'Expat River Bend & International School Enclave',
    pricePerSqmVnd: 138_000_000,
    pricePerSqmUsd: toUsdPerSqm(138_000_000),
    grossRentalYieldPct: 7.2,
    netRentalYieldPct: 5.8,
    occupancyPct: 92.6,
    fiveYearAppreciationCagrPct: 7.6,
    commuteToCbdMin: 12,
    nearestMetroStationVi: 'Ga Thảo Điền & Ga An Phú (Metro L1)',
    nearestMetroStationEn: 'Thao Dien & An Phu Stations (Metro L1)',
    metroTransitMin: 3,
    catalystHeadlineVi: 'Tuyến Metro Line-1 Rút Ngắn 9 Phút Vào Quận 1 & Lợi Suất Thuê Chuyên Gia Đỉnh',
    catalystHeadlineEn: 'Metro Line-1 9-Min Express to CBD & Highest Expat Net Rental Yield',
    catalystTagsVi: ['Ga Thảo Điền L1', 'Lợi Suất Thuê 5.8%', 'Trường Quốc Tế Anh/Mỹ'],
    catalystTagsEn: ['Thao Dien Metro L1', '5.8% Net Rental Yield', 'International School Belt'],
    supplyScarcityScore: 88,
    foreignQuotaDemandPct: 94,
    isKinetixHome: false,
    map: {
      cx: 536,
      cy: 88,
      polygon: '458,38 594,34 638,94 596,148 474,142 444,96',
      labelX: 540,
      labelY: 76,
      anchor: 'middle',
    },
  },
  {
    id: 'phu-my-hung',
    code: 'PMH-7',
    nameVi: 'Phú Mỹ Hưng · Quận 7',
    nameEn: 'Phu My Hung',
    zoneTagVi: 'Đô Thị Kiểu Mẫu Nam Sài Gòn & Cầu Thủ Thiêm 4',
    zoneTagEn: 'Southern Master-Planned Diplomatic Township',
    pricePerSqmVnd: 122_000_000,
    pricePerSqmUsd: toUsdPerSqm(122_000_000),
    grossRentalYieldPct: 6.4,
    netRentalYieldPct: 5.1,
    occupancyPct: 91.4,
    fiveYearAppreciationCagrPct: 6.5,
    commuteToCbdMin: 16,
    nearestMetroStationVi: 'Trục Kết Nối Cầu Thủ Thiêm 4 (Q7 ↔ Thủ Thiêm)',
    nearestMetroStationEn: 'Thu Thiem Bridge-4 Arterial Link (D7 to Thu Thiem)',
    metroTransitMin: 6,
    catalystHeadlineVi: 'Cầu Thủ Thiêm 4 Rút Ngắn Di Chuyển Sang Thủ Thiêm Còn 6 Phút & Hệ Sinh Thái Hồ Bán Nguyệt',
    catalystHeadlineEn: 'Thu Thiem Bridge-4 Direct 6-Min Link & Crescent Lake Diplomatic Ecosystem',
    catalystTagsVi: ['Cầu Thủ Thiêm 4', 'Hồ Bán Nguyệt', 'Cộng Đồng Chuyên Gia Hàn/Nhật'],
    catalystTagsEn: ['Thu Thiem Bridge-4', 'Crescent Lake SECC', 'Expat Family Township'],
    supplyScarcityScore: 86,
    foreignQuotaDemandPct: 87,
    isKinetixHome: false,
    map: {
      cx: 318,
      cy: 388,
      polygon: '188,350 426,358 446,420 198,422',
      labelX: 316,
      labelY: 386,
      anchor: 'middle',
    },
  },
];

export const SAIGON_TRANSIT_STATIONS: SaigonTransitStation[] = [
  { id: 'st-benthanh', nameVi: 'Ga Bến Thành', nameEn: 'Ben Thanh L1', line: 'METRO_L1', x: 174, y: 298 },
  { id: 'st-opera', nameVi: 'Nhà Hát TP', nameEn: 'Opera House', line: 'METRO_L1', x: 256, y: 290 },
  { id: 'st-bason', nameVi: 'Ba Son L1', nameEn: 'Ba Son L1', line: 'METRO_L1', x: 312, y: 204 },
  { id: 'st-tancang', nameVi: 'Tân Cảng L1', nameEn: 'Tan Cang L1', line: 'METRO_L1', x: 344, y: 144 },
  { id: 'st-thaodien', nameVi: 'Thảo Điền L1', nameEn: 'Thao Dien L1', line: 'METRO_L1', x: 492, y: 126 },
  { id: 'st-anphu', nameVi: 'An Phú L1', nameEn: 'An Phu L1', line: 'METRO_L1', x: 608, y: 112 },
  { id: 'br-thuthiem4', nameVi: 'Cầu Thủ Thiêm 4', nameEn: 'Bridge-4', line: 'BRIDGE_4', x: 404, y: 344 },
  { id: 'br-bason', nameVi: 'Cầu Ba Son', nameEn: 'Ba Son Bridge', line: 'BA_SON', x: 346, y: 206 },
];

export function getDistrictById(id: SaigonDistrictId): SaigonDistrictProfile {
  return SAIGON_DISTRICTS.find((d) => d.id === id) ?? SAIGON_DISTRICTS[0];
}

export function sortSaigonDistricts(
  metric: 'YIELD' | 'PRICE' | 'APPRECIATION' | 'COMMUTE',
  districts: SaigonDistrictProfile[] = SAIGON_DISTRICTS
): SaigonDistrictProfile[] {
  return [...districts].sort((a, b) => {
    switch (metric) {
      case 'YIELD':
        return b.netRentalYieldPct - a.netRentalYieldPct;
      case 'PRICE':
        return b.pricePerSqmVnd - a.pricePerSqmVnd;
      case 'APPRECIATION':
        return b.fiveYearAppreciationCagrPct - a.fiveYearAppreciationCagrPct;
      case 'COMMUTE':
        return a.commuteToCbdMin - b.commuteToCbdMin;
      default:
        return 0;
    }
  });
}

/**
 * Returns normalized intensity [0.22 .. 1.0] for architectural choropleth rendering.
 */
export function computeDistrictHeatIntensity(
  district: SaigonDistrictProfile,
  metric: CorridorHeatMetric,
  allDistricts: SaigonDistrictProfile[] = SAIGON_DISTRICTS
): number {
  const valueOf = (d: SaigonDistrictProfile) => {
    if (metric === 'YIELD') return d.netRentalYieldPct;
    if (metric === 'PRICE') return d.pricePerSqmVnd;
    return d.fiveYearAppreciationCagrPct;
  };

  const vals = allDistricts.map(valueOf);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  if (max <= min) return 0.6;

  const norm = (valueOf(district) - min) / (max - min);
  return Number((0.22 + norm * 0.78).toFixed(3));
}

export function summarizeSaigonMarket(
  districts: SaigonDistrictProfile[] = SAIGON_DISTRICTS
): SaigonMarketSummary {
  const count = Math.max(1, districts.length);
  const avgPrice = Math.round(
    districts.reduce((s, d) => s + d.pricePerSqmVnd, 0) / count
  );
  const avgNetYield = Number(
    (districts.reduce((s, d) => s + d.netRentalYieldPct, 0) / count).toFixed(2)
  );
  const avgAppreciation = Number(
    (districts.reduce((s, d) => s + d.fiveYearAppreciationCagrPct, 0) / count).toFixed(2)
  );

  const highestYieldDistrict = sortSaigonDistricts('YIELD', districts)[0];
  const highestAppreciationDistrict = sortSaigonDistricts('APPRECIATION', districts)[0];
  const fastestCommuteDistrict = sortSaigonDistricts('COMMUTE', districts)[0];

  return {
    districtCount: districts.length,
    averagePricePerSqmVnd: avgPrice,
    averageNetYieldPct: avgNetYield,
    averageAppreciationPct: avgAppreciation,
    highestYieldDistrict,
    highestAppreciationDistrict,
    fastestCommuteDistrict,
  };
}

// =============================================================================
// KINETIX PROPTECH v6.0 — THU THIEM COMMUTE ISOCHRONE EXPLORER (14 REAL POIs)
// & 5-PROJECT LUXURY COMPARABLE BENCHMARK MATRIX
// =============================================================================

export type CommuteTransportMode = 'CAR' | 'METRO' | 'WATERBUS' | 'WALK';
export type TrafficRegime = 'OFF_PEAK' | 'RUSH_HOUR';

export interface ThuThiemPoi {
  id: string;
  nameEn: string;
  nameVi: string;
  category: 'FINANCE' | 'TRANSIT' | 'CULTURE' | 'EDUCATION' | 'AVIATION' | 'LIFESTYLE';
  distanceKm: number;
  /** SVG coordinates inside 660x440 Thu Thiem / D1 cartographic viewport */
  x: number;
  y: number;
  /** Travel minutes [Off-Peak, Rush Hour] per mode (null = mode impractical/unavailable) */
  minutesByMode: Record<CommuteTransportMode, [number, number] | null>;
}

/**
 * 14 Real Thu Thiem, District 1, Ba Son, Binh Thanh & Thao Dien POIs
 * anchored to The Kinetix Thu Thiem at SVG origin (430, 240).
 */
export const THU_THIEM_14_POIS: readonly ThuThiemPoi[] = [
  { id: 'poi-bason-bridge', nameEn: 'Ba Son Bridge Deck', nameVi: 'Cầu Ba Son', category: 'TRANSIT', distanceKm: 0.7, x: 350, y: 210, minutesByMode: { CAR: [3, 5], METRO: [4, 4], WATERBUS: [4, 5], WALK: [8, 8] } },
  { id: 'poi-bason-metro', nameEn: 'Ba Son Metro L1 Station', nameVi: 'Ga Ngầm Ba Son (Metro L1)', category: 'TRANSIT', distanceKm: 1.1, x: 312, y: 204, minutesByMode: { CAR: [4, 7], METRO: [5, 5], WATERBUS: [6, 7], WALK: [13, 13] } },
  { id: 'poi-saigon-waterbus', nameEn: 'Thu Thiem Waterbus Pier', nameVi: 'Bến Tàu Thủy Thủ Thiêm', category: 'TRANSIT', distanceKm: 0.5, x: 392, y: 258, minutesByMode: { CAR: [2, 3], METRO: null, WATERBUS: [2, 2], WALK: [6, 6] } },
  { id: 'poi-opera-house', nameEn: 'Saigon Opera House (D1)', nameVi: 'Nhà Hát Thành Phố Q.1', category: 'CULTURE', distanceKm: 1.9, x: 256, y: 282, minutesByMode: { CAR: [6, 11], METRO: [7, 7], WATERBUS: [9, 10], WALK: [22, 22] } },
  { id: 'poi-bitexco', nameEn: 'Bitexco Financial Tower', nameVi: 'Tháp Tài Chính Bitexco', category: 'FINANCE', distanceKm: 2.1, x: 238, y: 306, minutesByMode: { CAR: [7, 13], METRO: [9, 9], WATERBUS: [10, 11], WALK: [25, 25] } },
  { id: 'poi-nguyen-hue', nameEn: 'Nguyen Hue Boulevard', nameVi: 'Phố Đi Bộ Nguyễn Huệ', category: 'LIFESTYLE', distanceKm: 1.8, x: 248, y: 294, minutesByMode: { CAR: [6, 12], METRO: [8, 8], WATERBUS: [8, 9], WALK: [20, 20] } },
  { id: 'poi-benthanh-hub', nameEn: 'Ben Thanh Central Metro Hub', nameVi: 'Ga Trung Tâm Bến Thành', category: 'TRANSIT', distanceKm: 2.7, x: 174, y: 298, minutesByMode: { CAR: [9, 16], METRO: [10, 10], WATERBUS: [14, 15], WALK: [32, 32] } },
  { id: 'poi-landmark81', nameEn: 'Landmark 81 & Vinhomes Park', nameVi: 'Landmark 81 & Công Viên 14ha', category: 'LIFESTYLE', distanceKm: 2.8, x: 326, y: 120, minutesByMode: { CAR: [8, 14], METRO: [9, 9], WATERBUS: [11, 12], WALK: [34, 34] } },
  { id: 'poi-ifc-plaza', nameEn: 'Thu Thiem Central Plaza & IFC', nameVi: 'Quảng Trường & TT Tài Chính Thủ Thiêm', category: 'FINANCE', distanceKm: 0.9, x: 468, y: 238, minutesByMode: { CAR: [3, 5], METRO: [6, 6], WATERBUS: null, WALK: [10, 10] } },
  { id: 'poi-thiso-mall', nameEn: 'Thiso Mall Sala & Emart', nameVi: 'Thiso Mall Sala Thủ Thiêm', category: 'LIFESTYLE', distanceKm: 2.2, x: 526, y: 268, minutesByMode: { CAR: [6, 10], METRO: null, WATERBUS: null, WALK: [24, 24] } },
  { id: 'poi-bis-thaodien', nameEn: 'British International School (BIS)', nameVi: 'Trường Quốc Tế Anh (BIS Thảo Điền)', category: 'EDUCATION', distanceKm: 5.4, x: 528, y: 90, minutesByMode: { CAR: [13, 21], METRO: [14, 14], WATERBUS: [16, 17], WALK: null } },
  { id: 'poi-ishcmc', nameEn: 'ISHCMC International School', nameVi: 'Trường Quốc Tế ISHCMC', category: 'EDUCATION', distanceKm: 4.9, x: 492, y: 120, minutesByMode: { CAR: [11, 18], METRO: [12, 12], WATERBUS: [15, 16], WALK: null } },
  { id: 'poi-pmh-bridge4', nameEn: 'Phu My Hung via Bridge-4', nameVi: 'Phú Mỹ Hưng (Qua Cầu Thủ Thiêm 4)', category: 'FINANCE', distanceKm: 5.8, x: 326, y: 388, minutesByMode: { CAR: [12, 19], METRO: null, WATERBUS: null, WALK: null } },
  { id: 'poi-tan-son-nhat', nameEn: 'Tan Son Nhat Int. Airport (SGN)', nameVi: 'Sân Bay Quốc Tế Tân Sơn Nhất', category: 'AVIATION', distanceKm: 9.2, x: 122, y: 82, minutesByMode: { CAR: [20, 34], METRO: [24, 24], WATERBUS: null, WALK: null } },
];

export const ISOCHRONE_RINGS_MIN = [5, 10, 15, 20] as const;

export interface PoiCommuteEvaluation {
  poi: ThuThiemPoi;
  minutes: number | null;
  ringBucketMin: 5 | 10 | 15 | 20 | null;
  withinMaxRing: boolean;
}

export function evaluateCommuteIsochrones(
  mode: CommuteTransportMode,
  regime: TrafficRegime,
  maxMinutes: 5 | 10 | 15 | 20 = 20
): PoiCommuteEvaluation[] {
  const idx = regime === 'OFF_PEAK' ? 0 : 1;
  return THU_THIEM_14_POIS.map((poi) => {
    const pair = poi.minutesByMode[mode];
    const minutes = pair ? pair[idx] : null;
    let ringBucketMin: 5 | 10 | 15 | 20 | null = null;
    if (minutes !== null) {
      if (minutes <= 5) ringBucketMin = 5;
      else if (minutes <= 10) ringBucketMin = 10;
      else if (minutes <= 15) ringBucketMin = 15;
      else if (minutes <= 20) ringBucketMin = 20;
    }
    return {
      poi,
      minutes,
      ringBucketMin,
      withinMaxRing: minutes !== null && minutes <= maxMinutes,
    };
  });
}

export interface LuxuryCompProject {
  id: string;
  name: string;
  developer: string;
  isKinetix: boolean;
  pricePerSqmVnd: number;
  pricePerSqmUsd: number;
  netRentalYieldPct: number;
  fiveYearCagrPct: number;
  riverFrontageM: number;
  glazingAcousticDb: number;
  handoverStatusEn: string;
  handoverStatusVi: string;
  privateLiftRatioPct: number;
  keyEdgeEn: string;
  keyEdgeVi: string;
}

/**
 * 5-Project Thu Thiem Peninsula Institutional Comparable Matrix
 */
export const THU_THIEM_LUXURY_COMPS: readonly LuxuryCompProject[] = [
  {
    id: 'comp-kinetix',
    name: 'The Kinetix Thu Thiem',
    developer: 'Kinetix Architectural Atelier',
    isKinetix: true,
    pricePerSqmVnd: 198_000_000,
    pricePerSqmUsd: toUsdPerSqm(198_000_000),
    netRentalYieldPct: 5.9,
    fiveYearCagrPct: 8.6,
    riverFrontageM: 210,
    glazingAcousticDb: 44,
    handoverStatusEn: 'Q4 2027 – Q2 2028 · Low-Density 36 Bespoke Bays',
    handoverStatusVi: 'Q4/2027 – Q2/2028 · Mật Độ Thấp 36 Căn Độc Bản',
    privateLiftRatioPct: 68,
    keyEdgeEn: 'Level-14 Botanical Sky-Garden, 44dB Triple Low-E & 1:1 Direct River Sightlines',
    keyEdgeVi: 'Vườn Treo Tầng 14, Kính Low-E 44dB & Tầm Nhìn Sông Trực Diện',
  },
  {
    id: 'comp-empire-city',
    name: 'Empire City (Cove / Narra)',
    developer: 'Keppel Land · Tien Phuoc · Gaw',
    isKinetix: false,
    pricePerSqmVnd: 235_000_000,
    pricePerSqmUsd: toUsdPerSqm(235_000_000),
    netRentalYieldPct: 5.1,
    fiveYearCagrPct: 7.9,
    riverFrontageM: 185,
    glazingAcousticDb: 38,
    handoverStatusEn: 'Handed Over (Cove) / Under Construction (Narra)',
    handoverStatusVi: 'Đã Bàn Giao (Cove) / Đang Thi Công (Narra)',
    privateLiftRatioPct: 45,
    keyEdgeEn: 'Established Cove waterfront community & Empire 88 Tower masterplan',
    keyEdgeVi: 'Cộng đồng cư dân Cove hiện hữu & tổ hợp Tháp Empire 88',
  },
  {
    id: 'comp-metropole',
    name: 'The Metropole Thu Thiem (Opera)',
    developer: 'SonKim Land · Quoc Loc Phat',
    isKinetix: false,
    pricePerSqmVnd: 248_000_000,
    pricePerSqmUsd: toUsdPerSqm(248_000_000),
    netRentalYieldPct: 5.3,
    fiveYearCagrPct: 8.1,
    riverFrontageM: 140,
    glazingAcousticDb: 40,
    handoverStatusEn: 'Completed Phases 1–3 · High Liquidity Secondary',
    handoverStatusVi: 'Hoàn Thiện GĐ 1–3 · Thanh Khoản Thứ Cấp Cao',
    privateLiftRatioPct: 52,
    keyEdgeEn: 'Immediate Ba Son Bridge footstep & Philharmonic Theater plaza',
    keyEdgeVi: 'Ngay chân cầu Ba Son & Quảng trường Nhà Hát Giao Hưởng',
  },
  {
    id: 'comp-zeit-river',
    name: 'Thu Thiem Zeit River',
    developer: 'GS E&C (Korea)',
    isKinetix: false,
    pricePerSqmVnd: 186_000_000,
    pricePerSqmUsd: toUsdPerSqm(186_000_000),
    netRentalYieldPct: 5.5,
    fiveYearCagrPct: 7.4,
    riverFrontageM: 95,
    glazingAcousticDb: 36,
    handoverStatusEn: 'Phase 1 Delivered · Smart-Home Automation',
    handoverStatusVi: 'Bàn Giao GĐ 1 · Chuẩn Smart-Home Hàn Quốc',
    privateLiftRatioPct: 35,
    keyEdgeEn: 'Competitive entry price/m² on Nguyen Co Thach arterial boulevard',
    keyEdgeVi: 'Đơn giá cạnh tranh ngay mặt tiền đại lộ Nguyễn Cơ Thạch',
  },
  {
    id: 'comp-lotte-eco',
    name: 'Lotte Eco Smart City IFC',
    developer: 'Lotte Group (Korea)',
    isKinetix: false,
    pricePerSqmVnd: 224_000_000,
    pricePerSqmUsd: toUsdPerSqm(224_000_000),
    netRentalYieldPct: 5.2,
    fiveYearCagrPct: 8.3,
    riverFrontageM: 170,
    glazingAcousticDb: 39,
    handoverStatusEn: 'Future Phase · Mixed-Use Commercial IFC Core',
    handoverStatusVi: 'Đang Phát Triển · Lõi Thương Mại Tài Chính IFC',
    privateLiftRatioPct: 40,
    keyEdgeEn: 'Integrated 50-story commercial tower, retail podium & smart-city hub',
    keyEdgeVi: 'Tích hợp tháp thương mại 50 tầng & trung tâm bán lẻ thông minh',
  },
];
