/**
 * Kinetix PropTech — Zero-Finance Pure T=0 Residence Filter & Status Core
 * Decoupled cleanly from mortgageEngine so the initial T=0 bundle never pulls in
 * secondary finance calculators or amortization schedules.
 */
import type { Residence } from '../types/proptech';
import type {
  ActiveEscrowHold,
  FacadeWing,
  FengShuiTrach,
  ResidenceUnit36,
  SunPreference,
  UnitStatus36,
  UnitTypology,
} from '../types/studioContract';

export function computeResidencePricePerSqm(residence: Residence | ResidenceUnit36): number {
  if (residence.areaSqm <= 0) return 0;
  return Math.round(residence.priceVnd / residence.areaSqm);
}

export function computeResidenceMonthlyMaintenance(residence: Residence | ResidenceUnit36): number {
  return Math.round(residence.areaSqm * residence.maintenanceFeePerSqmVnd);
}

export function computeResidenceGrossYieldPct(residence: Residence | ResidenceUnit36): number {
  if (residence.priceVnd <= 0) return 0;
  return ((residence.estMonthlyRentVnd * 12) / residence.priceVnd) * 100;
}

export type SortOption36 =
  | 'FLOOR_DESC'
  | 'PRICE_ASC'
  | 'PRICE_DESC'
  | 'AREA_DESC'
  | 'YIELD_DESC'
  | 'VIEW_DESC';

export interface Residence36FilterState {
  typology: UnitTypology | 'ALL';
  wing: FacadeWing | 'ALL';
  status: UnitStatus36 | 'ALL';
  fengShuiTrach: FengShuiTrach | 'ALL';
  sunPreference: SunPreference | 'ALL';
  minFloor: number;
  maxFloor: number;
  maxPriceVnd: number;
  minAreaSqm: number;
  minViewScore: number;
  shortlistOnly: boolean;
  sortBy: SortOption36;
}

export const DEFAULT_FILTER_36: Residence36FilterState = {
  typology: 'ALL',
  wing: 'ALL',
  status: 'ALL',
  fengShuiTrach: 'ALL',
  sunPreference: 'ALL',
  minFloor: 4,
  maxFloor: 28,
  maxPriceVnd: 100_000_000_000,
  minAreaSqm: 40,
  minViewScore: 70,
  shortlistOnly: false,
  sortBy: 'FLOOR_DESC',
};

export function getEffectiveStatus36(
  unit: ResidenceUnit36,
  reservedUnitIds: Record<string, ActiveEscrowHold>,
  nowMs = Date.now()
): UnitStatus36 {
  if (unit.status === 'SOLD') return 'SOLD';
  const hold = reservedUnitIds[unit.id];
  if (hold && hold.expiresAtMs > nowMs) return 'RESERVED';
  return unit.status;
}

export function filterAndSortResidences36(
  residences: readonly ResidenceUnit36[],
  filters: Residence36FilterState,
  reservedUnitIds: Record<string, ActiveEscrowHold> = {},
  shortlistIds: readonly string[] = []
): ResidenceUnit36[] {
  const shortlistSet = new Set(shortlistIds);
  const nowMs = Date.now();

  const filtered = residences.filter((u) => {
    const effStatus = getEffectiveStatus36(u, reservedUnitIds, nowMs);
    if (filters.shortlistOnly && !shortlistSet.has(u.id)) return false;
    if (filters.typology !== 'ALL' && u.typology !== filters.typology) return false;
    if (filters.wing !== 'ALL' && u.wing !== filters.wing) return false;
    if (filters.status !== 'ALL' && effStatus !== filters.status) return false;
    if (filters.fengShuiTrach !== 'ALL' && u.fengShuiTrach !== filters.fengShuiTrach) {
      return false;
    }
    if (filters.sunPreference !== 'ALL' && u.sunPreference !== filters.sunPreference) {
      return false;
    }
    if (u.floor < filters.minFloor || u.floor > filters.maxFloor) return false;
    if (u.priceVnd > filters.maxPriceVnd) return false;
    if (u.areaSqm < filters.minAreaSqm) return false;
    if (u.viewScore < filters.minViewScore) return false;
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
        return b.floor - a.floor || a.bayIndex - b.bayIndex;
      case 'AREA_DESC':
        return b.areaSqm - a.areaSqm;
      case 'YIELD_DESC':
        return b.netYieldPct - a.netYieldPct;
      case 'VIEW_DESC':
        return b.viewScore - a.viewScore || b.floor - a.floor;
      default:
        return 0;
    }
  });
  return sorted;
}
