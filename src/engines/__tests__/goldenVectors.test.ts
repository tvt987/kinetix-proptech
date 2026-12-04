import { describe, expect, it } from 'vitest';
import golden from '../../../tests/golden_vectors.json';
import { RESIDENCES_36, computePolygonAreaSqm, getResidence36ById } from '../../data/residences36';
import { probeAllLandmarksForUnit } from '../sightlineEngine';
import { computeUnitMicroclimate } from '../microclimateEngine';
import {
  evaluateVietnamBankFinance,
  computeVietnamStatutoryClosingCosts,
  type VietnamBankId,
} from '../mortgageEngine';
import { computeSolarExposure } from '../solarPathEngine';
import type { SolarSeason } from '../../types/proptech';

describe('Step-0 Golden Vectors Cross-Language Parity Proof (Vitest <-> .NET 10 xUnit)', () => {
  it('validates all 36 units, spotlight dimensions, and polygon area conservation < 0.05 m²', () => {
    expect(RESIDENCES_36).toHaveLength(golden.areaConservation.totalUnits);
    const floors = RESIDENCES_36.map((u) => u.floor);
    expect(Math.min(...floors)).toBe(golden.areaConservation.minFloor);
    expect(Math.max(...floors)).toBe(golden.areaConservation.maxFloor);
    expect(new Set(RESIDENCES_36.map((u) => u.typology)).size).toBe(
      golden.areaConservation.typologyCount
    );

    for (const u of RESIDENCES_36) {
      const sumR = u.rooms.reduce((s, r) => s + r.areaSqm, 0);
      expect(Math.abs(sumR - u.areaSqm)).toBeLessThan(golden.areaConservation.maxAreaDeltaSqm);
      for (const r of u.rooms) {
        expect(Math.abs(computePolygonAreaSqm(r.polygonM) - r.areaSqm)).toBeLessThan(0.02);
      }
    }

    for (const spot of golden.areaConservation.spotlightUnits) {
      const u = getResidence36ById(spot.id)!;
      expect(u).toBeDefined();
      expect(u.code).toBe(spot.code);
      expect(u.floor).toBe(spot.floor);
      expect(u.priceVnd).toBe(spot.priceVnd);
      expect(u.rooms).toHaveLength(spot.roomCount);
      expect(Math.abs(u.areaSqm - spot.areaSqm)).toBeLessThan(0.05);
    }
  });

  it('matches every Vietnam statutory closing-cost golden vector (Circular 219 & Decree 10 cap)', () => {
    for (const entry of golden.vietnamClosingCosts) {
      const actual = computeVietnamStatutoryClosingCosts(
        entry.propertyPriceVnd,
        entry.fitOutBomVnd
      );
      expect(actual).toEqual(entry.expected);
    }
  });

  it('matches all 5 Vietnam banks two-phase schedules, prepayment penalties, and |NPV(irr)| < 1e-4', () => {
    expect(golden.vietnamFiveBankFinance).toHaveLength(5);
    for (const entry of golden.vietnamFiveBankFinance) {
      const actual = evaluateVietnamBankFinance({
        ...entry.input,
        bankId: entry.input.bankId as VietnamBankId,
      });
      expect(actual.loanPrincipalVnd).toBe(entry.expected.loanPrincipalVnd);
      expect(actual.totalCashAtClosingVnd).toBe(entry.expected.totalCashAtClosingVnd);
      expect(actual.graceMonthlyPaymentVnd).toBe(entry.expected.graceMonthlyPaymentVnd);
      expect(actual.teaserMonthlyPaymentVnd).toBe(entry.expected.teaserMonthlyPaymentVnd);
      expect(actual.floatingMonthlyPaymentVnd).toBe(entry.expected.floatingMonthlyPaymentVnd);
      expect(actual.finalEndingBalanceVnd).toBe(0);
      expect(actual.earlyPrepayPenaltyVnd).toBe(entry.expected.earlyPrepayPenaltyVnd);
      expect(actual.tenYearNetIrrPct).toBe(entry.expected.tenYearNetIrrPct);
      expect(Math.abs(actual.tenYearNpvAtIrrVnd)).toBeLessThan(
        entry.expected.tenYearNpvAtIrrAbsMax
      );
      expect(actual.tenYearMoic).toBe(entry.expected.tenYearMoic);
      expect(actual.peakMonthlyDtiPct).toBe(entry.expected.peakMonthlyDtiPct);
      expect(actual.dtiSafetyTier).toBe(entry.expected.dtiSafetyTier);
    }
  });

  it('matches every Ray-vs-AABB sightline probe across low, mid, and crown floors', () => {
    for (const entry of golden.sightlineProbes) {
      const unit = getResidence36ById(entry.unitId)!;
      const actual = probeAllLandmarksForUnit(unit);
      expect(actual.probes).toHaveLength(entry.probes.length);
      for (let i = 0; i < entry.probes.length; i += 1) {
        expect(actual.probes[i].landmarkId).toBe(entry.probes[i].landmarkId);
        expect(actual.probes[i].verdict).toBe(entry.probes[i].verdict);
        expect(actual.probes[i].distanceM).toBe(entry.probes[i].distanceM);
        expect(actual.probes[i].bearingDeg).toBe(entry.probes[i].bearingDeg);
        expect(actual.probes[i].clearanceMarginM).toBe(entry.probes[i].clearanceMarginM);
        expect(actual.probes[i].blockingObstacleId).toBe(entry.probes[i].blockingObstacleId);
      }
    }
  });

  it('matches every elevation microclimate and Saigon solar golden vector', () => {
    for (const entry of golden.elevationMicroclimate) {
      const unit = getResidence36ById(entry.unitId)!;
      const actual = computeUnitMicroclimate(unit, 17.25, 'vernal');
      expect(actual.exteriorAcousticDb).toBe(entry.expected.exteriorAcousticDb);
      expect(actual.interiorAcousticDb).toBe(entry.expected.interiorAcousticDb);
      expect(actual.windSpeedMs).toBe(entry.expected.windSpeedMs);
      expect(actual.pm25UgM3).toBe(entry.expected.pm25UgM3);
      expect(actual.temperatureDeltaC).toBe(entry.expected.temperatureDeltaC);
    }

    for (const entry of golden.saigonSolarVectors) {
      const actual = computeSolarExposure({
        localHour: entry.input.localHour,
        season: entry.input.season as SolarSeason,
        facadeAzimuthDeg: entry.input.facadeAzimuthDeg,
      });
      expect(actual.solarAltitudeDeg).toBe(entry.expected.solarAltitudeDeg);
      expect(actual.solarAzimuthDeg).toBe(entry.expected.solarAzimuthDeg);
      expect(actual.directSunHit).toBe(entry.expected.directSunHit);
      expect(actual.solarNoonCardinal).toBe(entry.expected.solarNoonCardinal);
    }
  });
});
