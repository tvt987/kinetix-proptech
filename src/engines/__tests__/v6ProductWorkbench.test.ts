import { describe, expect, it } from 'vitest';
import golden from '../../../tests/golden_vectors.json';
import {
  RESIDENCES_36,
  computeFloorElevationM,
  computePolygonAreaSqm,
  getResidence36ById,
} from '../../data/residences36';
import { LANDMARK_LIST, SKYLINE_OBSTACLES } from '../../data/skylineObstacles';
import {
  DEFAULT_FILTER_36,
  buildComparisonMetrics36,
  filterAndSortResidences36,
  getEffectiveStatus36,
} from '../residenceEngine';
import {
  STAGING_STYLE_PROFILES,
  computeFloorplanSunSimulation,
  computeStagingFitOutBom,
  createMeasurementPin,
  formatMeasurementLength,
} from '../floorplanCadEngine';
import {
  intersectSegmentAabb,
  probeAllLandmarksForUnit,
  probeSightlineById,
} from '../sightlineEngine';
import { computeElevationMicroclimate, computeUnitMicroclimate } from '../microclimateEngine';
import {
  DECREE_10_REG_TAX_CAP_VND,
  VIETNAM_BANK_LIST,
  computeVietnamStatutoryClosingCosts,
  evaluateNpv,
  evaluateVietnamBankFinance,
  solveIrrNewtonRaphson,
} from '../mortgageEngine';
import {
  THU_THIEM_14_POIS,
  THU_THIEM_LUXURY_COMPS,
  evaluateCommuteIsochrones,
} from '../saigonDistrictEngine';
import {
  VND_PER_EUR,
  VND_PER_SGD,
  convertVndToCurrency,
  formatCurrency,
  formatPricePerSqm,
} from '../currencyEngine';
import { acquireDeterministicEscrowHold } from '../apiClient';

describe('v6.0 Residences 36 Catalog & Polygon Area Conservation', () => {
  it('defines exactly 36 realistic units spanning F04–F28 across all 7 typologies', () => {
    expect(RESIDENCES_36).toHaveLength(36);
    const floors = RESIDENCES_36.map((u) => u.floor);
    expect(Math.min(...floors)).toBe(4);
    expect(Math.max(...floors)).toBe(28);

    const typologies = new Set(RESIDENCES_36.map((u) => u.typology));
    expect(typologies.size).toBe(7);
    expect(typologies).toEqual(
      new Set([
        'STUDIO',
        '1BR',
        '2BR',
        '3BR_CORNER',
        'RIVERFRONT_DUPLEX',
        'SKY_VILLA',
        'OBSIDIAN_PENTHOUSE',
      ])
    );
  });

  it('strictly conserves room polygon Shoelace area < 0.05 m² on ALL 36 units', () => {
    for (const u of RESIDENCES_36) {
      let sumAll = 0;
      let sumInt = 0;
      let sumBal = 0;
      for (const r of u.rooms) {
        const polyArea = computePolygonAreaSqm(r.polygonM);
        expect(Math.abs(polyArea - r.areaSqm)).toBeLessThan(0.02);
        sumAll += r.areaSqm;
        if (r.isBalcony) sumBal += r.areaSqm;
        else sumInt += r.areaSqm;
      }
      expect(Math.abs(sumAll - u.areaSqm)).toBeLessThan(0.05);
      expect(Math.abs(sumInt - u.interiorAreaSqm)).toBeLessThan(0.05);
      expect(Math.abs(sumBal - u.terraceSqm)).toBeLessThan(0.05);
    }
  });

  it('produces strictly monotonic floor elevations from F04 to F28 with Level-14 Sky Garden notch', () => {
    let prev = 0;
    for (let f = 4; f <= 28; f += 1) {
      const e = computeFloorElevationM(f);
      expect(e).toBeGreaterThan(prev);
      prev = e;
    }
    // Level 14 double-height sky garden step is 6.0m
    expect(computeFloorElevationM(15) - computeFloorElevationM(14)).toBeCloseTo(6.0, 2);
    // Crown floors F24..F28 are 4.4m floor-to-floor
    expect(computeFloorElevationM(28) - computeFloorElevationM(27)).toBeCloseTo(4.4, 2);
  });

  it('supports multi-facet filtering by typology, Feng Shui Trạch, sun preference, and live escrow locks', () => {
    const skyVillas = filterAndSortResidences36(RESIDENCES_36, {
      ...DEFAULT_FILTER_36,
      typology: 'SKY_VILLA',
    });
    expect(skyVillas).toHaveLength(2);
    expect(skyVillas.map((u) => u.floor).sort((a, b) => a - b)).toEqual([14, 24]);

    const dongTuTrach = filterAndSortResidences36(RESIDENCES_36, {
      ...DEFAULT_FILTER_36,
      fengShuiTrach: 'DONG_TU_TRACH',
    });
    expect(dongTuTrach.length).toBeGreaterThan(8);
    expect(dongTuTrach.every((u) => u.fengShuiTrach === 'DONG_TU_TRACH')).toBe(true);

    // Live escrow hold dynamically flips AVAILABLE unit to RESERVED in status filter
    const activeHolds = {
      'knx-28p': { holdId: 'HOLD-2026-TEST', expiresAtMs: Date.now() + 72 * 3600_000, clientMask: 'N***' },
    };
    const u28 = getResidence36ById('knx-28p')!;
    expect(getEffectiveStatus36(u28, activeHolds)).toBe('RESERVED');

    const cmp = buildComparisonMetrics36(
      [getResidence36ById('knx-04a')!, getResidence36ById('knx-14sv')!, u28],
      activeHolds,
      { downPaymentPct: 30, loanTermYears: 20, annualInterestRatePct: 9.8 }
    );
    expect(cmp).toHaveLength(3);
    expect(cmp.filter((r) => r.isQuietest)).toHaveLength(1);
    expect(cmp[2].isQuietest).toBe(true); // F28 is quietest
  });
});

describe('v6.0 CAD Floorplan, Measurement Ruler, 4 Staging Styles & Sun Projection', () => {
  const u28 = getResidence36ById('knx-28p')!;

  it('computes exact itemized Fit-Out BOM deltas across all 4 staging styles', () => {
    const ql = computeStagingFitOutBom(u28, 'quiet-luxury');
    const jp = computeStagingFitOutBom(u28, 'japandi');
    const md = computeStagingFitOutBom(u28, 'modernist');
    const bp = computeStagingFitOutBom(u28, 'bespoke-penthouse');

    expect(ql.totalFitOutDeltaVnd).toBe(0);
    expect(jp.totalFitOutDeltaVnd).toBeGreaterThan(0);
    expect(md.totalFitOutDeltaVnd).toBeGreaterThan(jp.totalFitOutDeltaVnd);
    expect(bp.totalFitOutDeltaVnd).toBeGreaterThan(md.totalFitOutDeltaVnd);
    expect(Object.keys(STAGING_STYLE_PROFILES)).toHaveLength(4);
  });

  it('computes exact 2-point Euclidean ruler distances in meters and feet', () => {
    const pin = createMeasurementPin([0, 0], [3, 4], 'pin-345');
    expect(pin.lengthM).toBe(5);
    expect(formatMeasurementLength(5, 'm')).toBe('5.00 m');
    expect(formatMeasurementLength(5, 'ft')).toBe('16.40 ft');
  });

  it('projects sunlit room polygons, Lux and HVAC cooling loads differently at 15:30 vs 20:30', () => {
    const afternoon = computeFloorplanSunSimulation(u28, 15.5, 'vernal');
    const night = computeFloorplanSunSimulation(u28, 20.5, 'vernal');

    expect(afternoon.directSunHit).toBe(true);
    expect(afternoon.penetrationDepthM).toBeGreaterThan(0);
    expect(afternoon.totalHvacCoolingKw).toBeGreaterThan(night.totalHvacCoolingKw);
    expect(night.directSunHit).toBe(false);
    expect(night.rooms.every((r) => r.sunlitPolygonM === null)).toBe(true);
  });
});

describe('v6.0 Ray-vs-AABB Sightline Engine & Elevation Microclimate Physics', () => {
  it('detects exact ray-vs-AABB hit vs miss via slab method', () => {
    const hit = intersectSegmentAabb([0, 5, 0], [100, 0, 0], [40, 0, -5], [60, 10, 5]);
    expect(hit).not.toBeNull();
    expect(hit!.tEnter).toBeCloseTo(0.4, 3);

    const miss = intersectSegmentAabb([0, 20, 0], [100, 0, 0], [40, 0, -5], [60, 10, 5]);
    expect(miss).toBeNull();
  });

  it('verifies low floors face legitimate urban obstructions while F22–F28 clear 100% of landmarks', () => {
    expect(LANDMARK_LIST).toHaveLength(4);
    expect(SKYLINE_OBSTACLES.length).toBeGreaterThanOrEqual(20);

    const f04 = getResidence36ById('knx-04a')!;
    const f04Bitexco = probeSightlineById(f04, 'BITEXCO');
    expect(f04Bitexco.verdict).toBe('OBSTRUCTED');
    expect(f04Bitexco.blockingObstacleId).toBe('obs-tt-riverfront-nw');
    expect(f04Bitexco.clearanceMarginM).toBeLessThan(0);

    for (const highUnit of RESIDENCES_36.filter((u) => u.floor >= 22)) {
      const summary = probeAllLandmarksForUnit(highUnit);
      expect(summary.clearCount).toBe(4);
      expect(summary.overallClearancePct).toBe(100);
    }
  });

  it('enforces strict elevation monotonicity for acoustics, wind shear, and PM2.5', () => {
    const f04 = computeUnitMicroclimate(getResidence36ById('knx-04a')!, 17.25, 'vernal');
    const f14 = computeUnitMicroclimate(getResidence36ById('knx-14sv')!, 17.25, 'vernal');
    const f28 = computeUnitMicroclimate(getResidence36ById('knx-28p')!, 17.25, 'vernal');

    expect(f28.exteriorAcousticDb).toBeLessThan(f14.exteriorAcousticDb);
    expect(f14.exteriorAcousticDb).toBeLessThan(f04.exteriorAcousticDb);
    expect(f28.interiorAcousticDb).toBeGreaterThanOrEqual(24.0);

    expect(f28.windSpeedMs).toBeGreaterThan(f14.windSpeedMs);
    expect(f14.windSpeedMs).toBeGreaterThan(f04.windSpeedMs);

    expect(f28.pm25UgM3).toBeLessThan(f14.pm25UgM3);
    expect(f14.pm25UgM3).toBeLessThan(f04.pm25UgM3);

    const directPowerLaw = computeElevationMicroclimate({ elevationM: 100, floor: 27, azimuthDeg: 180 });
    expect(directPowerLaw.windSpeedMs).toBeCloseTo(3.2 * Math.pow(10, 0.28), 2);
  });
});

describe('v6.0 Vietnam 5-Bank Finance, Statutory Closing Costs, IRR & 4-Currency', () => {
  it('applies Circular 219 VAT (12% land deduction), 2% sinking fund, and Decree 10 500M reg-tax cap', () => {
    const mid = computeVietnamStatutoryClosingCosts(24_100_000_000, 0);
    expect(mid.vatTaxableBaseVnd).toBe(Math.round(24_100_000_000 * 0.88));
    expect(mid.vatVnd).toBe(Math.round(mid.vatTaxableBaseVnd * 0.1));
    expect(mid.maintenanceSinkingFundVnd).toBe(Math.round(24_100_000_000 * 0.02));
    expect(mid.registrationTaxVnd).toBe(120_500_000);
    expect(mid.registrationTaxCapped).toBe(false);

    const trophy = computeVietnamStatutoryClosingCosts(120_000_000_000, 1_500_000_000);
    expect(trophy.registrationTaxVnd).toBe(DECREE_10_REG_TAX_CAP_VND);
    expect(trophy.registrationTaxCapped).toBe(true);
    expect(trophy.totalClosingCostsVnd).toBe(trophy.totalStatutoryFeesVnd + 1_500_000_000);
  });

  it('amortizes all 5 Vietnam banks through Grace -> Teaser -> Floating to exact 0 with |NPV(irr)| < 1e-4', () => {
    expect(VIETNAM_BANK_LIST).toHaveLength(5);
    const u18 = getResidence36ById('knx-18a')!;
    for (const bank of VIETNAM_BANK_LIST) {
      const res = evaluateVietnamBankFinance({
        propertyPriceVnd: u18.priceVnd,
        downPaymentPct: 30,
        loanTermYears: 20,
        bankId: bank.id,
        graceMonths: 12,
        rateShockPct: 2,
        earlyPrepayYear: 2,
        estimatedMonthlyRentVnd: u18.estMonthlyRentVnd,
        monthlyMaintenanceFeeVnd: Math.round(u18.areaSqm * u18.maintenanceFeePerSqmVnd),
        annualAppreciationPct: 7.0,
        monthlyIncomeVnd: 500_000_000,
      });

      expect(res.finalEndingBalanceVnd).toBe(0);
      expect(res.graceMonthlyPaymentVnd).toBeLessThan(res.teaserMonthlyPaymentVnd);
      expect(res.floatingMonthlyPaymentVnd).toBeGreaterThan(res.teaserMonthlyPaymentVnd);
      expect(res.earlyPrepayPenaltyVnd).toBeGreaterThan(0);
      expect(Math.abs(res.tenYearNpvAtIrrVnd)).toBeLessThan(1e-4);
      expect(Math.abs(evaluateNpv(res.tenYearIrrDecimal, res.cashflowsTenYear))).toBeLessThan(1e-4);
    }
  });

  it('converges Newton-Raphson IRR accurately on synthetic cashflow vectors', () => {
    const cf = [-10_000_000_000, 1_200_000_000, 1_200_000_000, 1_200_000_000, 1_200_000_000, 15_000_000_000];
    const sol = solveIrrNewtonRaphson(cf);
    expect(sol.irrPct).toBeGreaterThan(15);
    expect(Math.abs(sol.npvAtIrrVnd)).toBeLessThan(1e-4);
  });

  it('formats and converts all 4 institutional currencies (VND, USD, SGD, EUR)', () => {
    expect(convertVndToCurrency(VND_PER_SGD * 1000, 'SGD')).toBeCloseTo(1000, 4);
    expect(convertVndToCurrency(VND_PER_EUR * 1000, 'EUR')).toBeCloseTo(1000, 4);
    expect(formatCurrency(VND_PER_SGD * 1_500_000, 'SGD', 'en', { compact: true })).toBe('S$1.50M');
    expect(formatCurrency(VND_PER_EUR * 1_200_000, 'EUR', 'en', { compact: true })).toBe('€1.20M');
    expect(formatPricePerSqm(VND_PER_EUR * 8000, 1, 'EUR', 'en')).toBe('€8,000/m²');
  });
});

describe('v6.0 Thu Thiem Isochrones (14 POIs), 5-Project Luxury Comps & 409 Escrow Twin', () => {
  it('evaluates 14 real Thu Thiem / D1 POIs across 4 modes and Off-Peak vs Rush Hour', () => {
    expect(THU_THIEM_14_POIS).toHaveLength(14);
    expect(THU_THIEM_LUXURY_COMPS).toHaveLength(5);

    const carOffPeak = evaluateCommuteIsochrones('CAR', 'OFF_PEAK', 15);
    const carRush = evaluateCommuteIsochrones('CAR', 'RUSH_HOUR', 15);
    const metroRush = evaluateCommuteIsochrones('METRO', 'RUSH_HOUR', 15);

    expect(carOffPeak.filter((e) => e.withinMaxRing).length).toBeGreaterThanOrEqual(
      carRush.filter((e) => e.withinMaxRing).length
    );
    // Metro is immune to rush hour traffic
    const metroOffPeak = evaluateCommuteIsochrones('METRO', 'OFF_PEAK', 15);
    expect(metroRush.map((m) => m.minutes)).toEqual(metroOffPeak.map((m) => m.minutes));
  });

  it('enforces 201 Created, 200 Idempotent Replay, and 409 Conflict on contending buyer & SOLD unit', () => {
    const first = acquireDeterministicEscrowHold(
      'idem-001',
      { unitId: 'knx-28p', buyerName: 'Buyer A', buyerEmail: 'a@kinetix.vn', depositAmountVnd: 200_000_000 },
      {},
      {}
    );
    expect(first.response.httpStatus).toBe(201);
    expect(first.nextActiveHolds['knx-28p']).toBeDefined();

    // Idempotent retry -> 200 OK with same holdId
    const retry = acquireDeterministicEscrowHold(
      'idem-001',
      { unitId: 'knx-28p', buyerName: 'Buyer A', buyerEmail: 'a@kinetix.vn', depositAmountVnd: 200_000_000 },
      first.nextActiveHolds,
      first.nextIdempotencyLedger
    );
    expect(retry.response.httpStatus).toBe(200);
    expect(retry.response.holdId).toBe(first.response.holdId);

    // Contending buyer -> 409 Conflict!
    const contender = acquireDeterministicEscrowHold(
      'idem-002',
      { unitId: 'knx-28p', buyerName: 'Buyer B', buyerEmail: 'b@rival.sg', depositAmountVnd: 200_000_000 },
      first.nextActiveHolds,
      first.nextIdempotencyLedger
    );
    expect(contender.response.httpStatus).toBe(409);

    // Permanently SOLD unit -> 409 Conflict
    const sold = acquireDeterministicEscrowHold(
      'idem-sold',
      { unitId: 'knx-04c', buyerName: 'Late Buyer', buyerEmail: 'c@kinetix.vn', depositAmountVnd: 200_000_000 },
      first.nextActiveHolds,
      first.nextIdempotencyLedger
    );
    expect(sold.response.httpStatus).toBe(409);
  });

  it('matches every single golden vector entry in shared tests/golden_vectors.json', () => {
    for (const entry of golden.vietnamFiveBankFinance) {
      const actual = evaluateVietnamBankFinance({
        ...entry.input,
        bankId: entry.input.bankId as 'VCB' | 'TCB' | 'BIDV' | 'HSBC' | 'SCB',
      });
      expect(actual.graceMonthlyPaymentVnd).toBe(entry.expected.graceMonthlyPaymentVnd);
      expect(actual.teaserMonthlyPaymentVnd).toBe(entry.expected.teaserMonthlyPaymentVnd);
      expect(actual.floatingMonthlyPaymentVnd).toBe(entry.expected.floatingMonthlyPaymentVnd);
      expect(actual.tenYearNetIrrPct).toBe(entry.expected.tenYearNetIrrPct);
      expect(Math.abs(actual.tenYearNpvAtIrrVnd)).toBeLessThan(entry.expected.tenYearNpvAtIrrAbsMax);
    }

    for (const entry of golden.sightlineProbes) {
      const unit = getResidence36ById(entry.unitId)!;
      const actual = probeAllLandmarksForUnit(unit);
      for (let i = 0; i < entry.probes.length; i += 1) {
        expect(actual.probes[i].verdict).toBe(entry.probes[i].verdict);
        expect(actual.probes[i].blockingObstacleId).toBe(entry.probes[i].blockingObstacleId);
      }
    }
  });
});
