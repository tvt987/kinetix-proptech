/**
 * Kinetix PropTech v6.0 — Elevation-Calibrated Saigon Riverfront Microclimate Simulator
 * Strictly monotonic physical formulas shared identically with `.NET 10 Kinetix.Domain`:
 *  1. Urban Street + Metro Line-1 Acoustic Decay: L_ext(F28) < L_ext(F04)
 *     + Triple Low-E 44 dB acoustic glazing -> L_int = max(24.0, L_ext - 44.0)
 *  2. Urban Boundary-Layer Power-Law Wind Shear: v(z) = v10 * (z / 10)^0.28 -> v(F28) > v(F04)
 *  3. Vertical PM2.5 Particulate Decay: pm25(z) = 14.0 + 24.0 * exp(-z / 55.0) -> pm25(F28) < pm25(F04)
 *  4. Solar Irradiance Gain (kW/m^2) coupled to Saigon Solar Position Engine
 */

import { computeSolarExposure } from './solarPathEngine';
import type { ResidenceUnit36, SeasonId } from '../types/studioContract';
import type { SolarSeason } from '../types/proptech';

export const SAIGON_REF_WIND_10M_MS = 3.2;
export const URBAN_WIND_SHEAR_ALPHA = 0.28;
export const LOW_E_ACOUSTIC_ATTENUATION_DB = 44.0;
export const INTERIOR_ACOUSTIC_FLOOR_DB = 24.0;

export type AcousticComfortTier = 'LIBRARY_QUIET' | 'SANCTUARY' | 'RESIDENTIAL_CALM';
export type AirQualityTier = 'PRISTINE_SKY' | 'GOOD' | 'MODERATE';
export type WindComfortTier = 'CALM_TERRACE' | 'RIVER_BREEZE' | 'BRISK_SKYLINE';

export interface MicroclimateTelemetry {
  elevationM: number;
  floor: number;
  exteriorAcousticDb: number;
  interiorAcousticDb: number;
  acousticAttenuationDb: number;
  acousticTier: AcousticComfortTier;
  windSpeedMs: number;
  windTier: WindComfortTier;
  pm25UgM3: number;
  airQualityTier: AirQualityTier;
  temperatureDeltaC: number;
  exteriorSolarKwM2: number;
  interiorSolarKwM2: number;
  daylightLux: number;
}

export function mapSeasonIdToSolarSeason(season: SeasonId): SolarSeason {
  switch (season) {
    case 'vernal':
      return 'VERNAL_EQUINOX';
    case 'summer':
      return 'SUMMER_SOLSTICE';
    case 'autumnal':
      return 'AUTUMN_EQUINOX';
    case 'winter':
      return 'WINTER_SOLSTICE';
  }
}

export function computeElevationMicroclimate(params: {
  elevationM: number;
  floor: number;
  azimuthDeg: number;
  overhangDepthM?: number;
  ceilingHeightM?: number;
  isRiverFacing?: boolean;
  timeOfDayHours?: number;
  season?: SeasonId;
}): MicroclimateTelemetry {
  const z = Math.max(4.0, params.elevationM);
  const riverBonusDb = params.isRiverFacing ? 1.8 : 0.0;

  // 1. Inverse-square + atmospheric attenuation from street & Metro Line-1 viaduct
  const exteriorAcousticDb = Number(
    (74.5 - 10.0 * Math.log10(1.0 + Math.pow(z / 12.0, 1.65)) - riverBonusDb).toFixed(1)
  );
  const interiorAcousticDb = Number(
    Math.max(INTERIOR_ACOUSTIC_FLOOR_DB, exteriorAcousticDb - LOW_E_ACOUSTIC_ATTENUATION_DB).toFixed(1)
  );
  const acousticTier: AcousticComfortTier =
    interiorAcousticDb <= 25.5
      ? 'LIBRARY_QUIET'
      : interiorAcousticDb <= 28.5
        ? 'SANCTUARY'
        : 'RESIDENTIAL_CALM';

  // 2. Urban terrain power-law wind shear: v(z) = v10 * (z / 10)^0.28
  const windSpeedMs = Number(
    (SAIGON_REF_WIND_10M_MS * Math.pow(z / 10.0, URBAN_WIND_SHEAR_ALPHA)).toFixed(2)
  );
  const windTier: WindComfortTier =
    windSpeedMs < 4.0
      ? 'CALM_TERRACE'
      : windSpeedMs < 5.4
        ? 'RIVER_BREEZE'
        : 'BRISK_SKYLINE';

  // 3. Exponential particulate dispersion above Saigon street canyon
  const pm25UgM3 = Number((14.0 + 24.0 * Math.exp(-z / 55.0)).toFixed(1));
  const airQualityTier: AirQualityTier =
    pm25UgM3 <= 20.0 ? 'PRISTINE_SKY' : pm25UgM3 <= 28.0 ? 'GOOD' : 'MODERATE';

  // 4. Dry-adiabatic + river evaporative cooling delta vs street level
  const temperatureDeltaC = Number(
    (-0.012 * z - (params.isRiverFacing ? 0.4 : 0.0)).toFixed(2)
  );

  // 5. Coupled Saigon solar irradiance (kW/m^2)
  const localHour = params.timeOfDayHours ?? 17.25;
  const isDaylight = localHour >= 6.0 && localHour <= 18.0;
  let exteriorSolarKwM2 = 0;
  let interiorSolarKwM2 = 0;
  let daylightLux = 45;

  if (isDaylight) {
    const solar = computeSolarExposure({
      localHour,
      season: mapSeasonIdToSolarSeason(params.season ?? 'vernal'),
      facadeAzimuthDeg: params.azimuthDeg,
      overhangDepthM: params.overhangDepthM ?? 2.2,
      ceilingHeightM: params.ceilingHeightM ?? 3.5,
    });
    exteriorSolarKwM2 = Number((solar.exteriorFacadeIrradianceWm2 / 1000).toFixed(3));
    interiorSolarKwM2 = Number((solar.interiorSolarGainWm2 / 1000).toFixed(3));
    daylightLux = solar.naturalDaylightLux;
  }

  return {
    elevationM: z,
    floor: params.floor,
    exteriorAcousticDb,
    interiorAcousticDb,
    acousticAttenuationDb: LOW_E_ACOUSTIC_ATTENUATION_DB,
    acousticTier,
    windSpeedMs,
    windTier,
    pm25UgM3,
    airQualityTier,
    temperatureDeltaC,
    exteriorSolarKwM2,
    interiorSolarKwM2,
    daylightLux,
  };
}

export function computeUnitMicroclimate(
  unit: ResidenceUnit36,
  timeOfDayHours = 17.25,
  season: SeasonId = 'vernal'
): MicroclimateTelemetry {
  const isRiverFacing =
    unit.wing === 'SE_RIVER' ||
    unit.wing === 'SW_SUNSET' ||
    unit.wing === 'CROWN_360';
  return computeElevationMicroclimate({
    elevationM: unit.elevationM,
    floor: unit.floor,
    azimuthDeg: unit.azimuthDeg,
    overhangDepthM: unit.overhangDepthM,
    ceilingHeightM: unit.ceilingHeightM,
    isRiverFacing,
    timeOfDayHours,
    season,
  });
}
