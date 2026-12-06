import type { Residence, ResidenceFilterState } from '../types/proptech';
import type {
  ActiveEscrowHold,
  ResidenceUnit36,
  UnitStatus36,
} from '../types/studioContract';
import { analyzeMortgageAndRoi } from './mortgageEngine';
import { probeAllLandmarksForUnit } from './sightlineEngine';
import { computeUnitMicroclimate } from './microclimateEngine';
import {
  DEFAULT_FILTER_36,
  computeResidenceGrossYieldPct,
  computeResidenceMonthlyMaintenance,
  computeResidencePricePerSqm,
  filterAndSortResidences36,
  getEffectiveStatus36,
  type Residence36FilterState,
  type SortOption36,
} from './residenceFilterCore';

export {
  DEFAULT_FILTER_36,
  computeResidenceGrossYieldPct,
  computeResidenceMonthlyMaintenance,
  computeResidencePricePerSqm,
  filterAndSortResidences36,
  getEffectiveStatus36,
  type Residence36FilterState,
  type SortOption36,
};

// =============================================================================
// LEGACY v5 EXPORTS (Preserved for 100% backward test compatibility)
// =============================================================================

export function computeResidenceNetYieldPct(residence: Residence | ResidenceUnit36): number {
  const analysis = analyzeMortgageAndRoi({
    propertyPriceVnd: residence.priceVnd,
    downPaymentPct: 30,
    loanTermYears: 20,
    annualInterestRatePct: 7.5,
    estimatedMonthlyRentVnd: residence.estMonthlyRentVnd,
    monthlyMaintenanceFeeVnd: computeResidenceMonthlyMaintenance(residence),
    annualAppreciationPct: 6.0,
  });
  return analysis.netRentalYieldPct;
}

export function filterAndSortResidences(
  residences: Residence[],
  filters: ResidenceFilterState,
  shortlistIds?: string[]
): Residence[] {
  const shortlistSet = shortlistIds ? new Set(shortlistIds) : null;
  const filtered = residences.filter((unit) => {
    if (filters.shortlistOnly && shortlistSet && !shortlistSet.has(unit.id)) return false;
    if (filters.tier !== 'ALL' && unit.tier !== filters.tier) return false;
    if (filters.orientation !== 'ALL' && unit.orientation !== filters.orientation) return false;
    if (filters.status !== 'ALL' && unit.status !== filters.status) return false;
    if (filters.floor !== null && unit.floor !== filters.floor) return false;
    if (unit.priceVnd > filters.maxPriceVnd) return false;
    return true;
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    switch (filters.sortBy) {
      case 'PRICE_ASC':
        return a.priceVnd - b.priceVnd;
      case 'PRICE_DESC':
        return b.priceVnd - a.priceVnd;
      case 'FLOOR_DESC':
        return b.floor - a.floor || a.priceVnd - b.priceVnd;
      case 'AREA_DESC':
        return b.areaSqm - a.areaSqm;
      case 'YIELD_DESC':
        return computeResidenceNetYieldPct(b) - computeResidenceNetYieldPct(a);
      default:
        return 0;
    }
  });

  return sorted;
}

export interface ComparisonMetricsRow {
  residence: Residence;
  pricePerSqmVnd: number;
  monthlyMaintenanceVnd: number;
  monthlyMortgageVnd: number;
  netYieldPct: number;
  grossYieldPct: number;
  isBestPricePerSqm: boolean;
  isHighestNetYield: boolean;
}

export function buildComparisonMetrics(
  residences: Residence[],
  assumptions: {
    downPaymentPct: number;
    loanTermYears: number;
    annualInterestRatePct: number;
  }
): ComparisonMetricsRow[] {
  if (residences.length === 0) return [];

  const baseRows = residences.map((residence) => {
    const monthlyMaintenanceVnd = computeResidenceMonthlyMaintenance(residence);
    const analysis = analyzeMortgageAndRoi({
      propertyPriceVnd: residence.priceVnd,
      downPaymentPct: assumptions.downPaymentPct,
      loanTermYears: assumptions.loanTermYears,
      annualInterestRatePct: assumptions.annualInterestRatePct,
      estimatedMonthlyRentVnd: residence.estMonthlyRentVnd,
      monthlyMaintenanceFeeVnd: monthlyMaintenanceVnd,
      annualAppreciationPct: 6.0,
    });

    return {
      residence,
      pricePerSqmVnd: computeResidencePricePerSqm(residence),
      monthlyMaintenanceVnd,
      monthlyMortgageVnd: analysis.monthlyPaymentVnd,
      netYieldPct: analysis.netRentalYieldPct,
      grossYieldPct: analysis.grossRentalYieldPct,
    };
  });

  const minPricePerSqm = Math.min(...baseRows.map((r) => r.pricePerSqmVnd));
  const maxNetYield = Math.max(...baseRows.map((r) => r.netYieldPct));

  return baseRows.map((row) => ({
    ...row,
    isBestPricePerSqm: baseRows.length > 1 && row.pricePerSqmVnd === minPricePerSqm,
    isHighestNetYield: baseRows.length > 1 && Math.abs(row.netYieldPct - maxNetYield) < 0.001,
  }));
}

// =============================================================================
// v6.0 3D COMPARISON METRICS (Re-exports filter helpers from residenceFilterCore)
// =============================================================================

export interface ComparisonMetricsRow36 {
  unit: ResidenceUnit36;
  effectiveStatus: UnitStatus36;
  pricePerSqmVnd: number;
  monthlyMaintenanceVnd: number;
  monthlyMortgageVnd: number;
  netYieldPct: number;
  grossYieldPct: number;
  sightlineClearancePct: number;
  clearLandmarkCount: number;
  exteriorAcousticDb: number;
  interiorAcousticDb: number;
  windSpeedMs: number;
  pm25UgM3: number;
  isBestPricePerSqm: boolean;
  isHighestNetYield: boolean;
  isQuietest: boolean;
}

export function buildComparisonMetrics36(
  units: readonly ResidenceUnit36[],
  reservedUnitIds: Record<string, ActiveEscrowHold>,
  assumptions: {
    downPaymentPct: number;
    loanTermYears: number;
    annualInterestRatePct: number;
  }
): ComparisonMetricsRow36[] {
  if (units.length === 0) return [];
  const nowMs = Date.now();

  const base = units.map((unit) => {
    const monthlyMaintenanceVnd = computeResidenceMonthlyMaintenance(unit);
    const analysis = analyzeMortgageAndRoi({
      propertyPriceVnd: unit.priceVnd,
      downPaymentPct: assumptions.downPaymentPct,
      loanTermYears: assumptions.loanTermYears,
      annualInterestRatePct: assumptions.annualInterestRatePct,
      estimatedMonthlyRentVnd: unit.estMonthlyRentVnd,
      monthlyMaintenanceFeeVnd: monthlyMaintenanceVnd,
      annualAppreciationPct: 7.0,
    });
    const sightline = probeAllLandmarksForUnit(unit);
    const micro = computeUnitMicroclimate(unit);

    return {
      unit,
      effectiveStatus: getEffectiveStatus36(unit, reservedUnitIds, nowMs),
      pricePerSqmVnd: computeResidencePricePerSqm(unit),
      monthlyMaintenanceVnd,
      monthlyMortgageVnd: analysis.monthlyPaymentVnd,
      netYieldPct: unit.netYieldPct,
      grossYieldPct: unit.grossYieldPct,
      sightlineClearancePct: sightline.overallClearancePct,
      clearLandmarkCount: sightline.clearCount,
      exteriorAcousticDb: micro.exteriorAcousticDb,
      interiorAcousticDb: micro.interiorAcousticDb,
      windSpeedMs: micro.windSpeedMs,
      pm25UgM3: micro.pm25UgM3,
    };
  });

  const minPsm = Math.min(...base.map((r) => r.pricePerSqmVnd));
  const maxYield = Math.max(...base.map((r) => r.netYieldPct));
  const minExtDb = Math.min(...base.map((r) => r.exteriorAcousticDb));

  return base.map((row) => ({
    ...row,
    isBestPricePerSqm: base.length > 1 && row.pricePerSqmVnd === minPsm,
    isHighestNetYield: base.length > 1 && Math.abs(row.netYieldPct - maxYield) < 0.01,
    isQuietest: base.length > 1 && Math.abs(row.exteriorAcousticDb - minExtDb) < 0.05,
  }));
}
