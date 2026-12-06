/**
 * Kinetix PropTech v6.0 — Saigon Diurnal Atmosphere & Astronomical Solver
 * Anchored at The Kinetix Thu Thiem (10.7725°N, 106.7219°E, UTC+7).
 * Continuous 05:30–22:00 diurnal cycle (Dawn -> Noon -> 17:15 Golden Hour -> Blue Hour -> 20:30 Night Skyline)
 * with luminance-matched hermite envelopes matching SkyDiurnalPMREM keyframes (0ms scrub rebuilds, zero exposure pop).
 */

export const SAIGON_LAT_DEG = 10.7725;
export const SAIGON_LON_DEG = 106.7219;
export const SAIGON_DEFAULT_DAYLIGHT_HOUR = 9.5; // 09:30 Saigon Azure Daylight hero arrival
export const SAIGON_DEFAULT_GOLDEN_HOUR = 17.25; // 17:15 Saigon Golden Hour preset

export type SaigonSeason = 'vernal' | 'summer' | 'autumnal' | 'winter';

export type SaigonDiurnalPhase =
  | 'DAWN'
  | 'MORNING'
  | 'SOLAR_NOON'
  | 'AFTERNOON'
  | 'GOLDEN_HOUR'
  | 'BLUE_HOUR'
  | 'NIGHT_SKYLINE';

export type PmremKeyframeId = 'dawn' | 'noon' | 'golden' | 'night';

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export interface SaigonAtmosphereState {
  hours: number;
  season: SaigonSeason;
  clockLabel: string;
  phase: SaigonDiurnalPhase;
  latitudeDeg: number;
  longitudeDeg: number;
  declinationDeg: number;
  elevationDeg: number;
  rawElevationDeg: number;
  azimuthDeg: number;
  sunVector: Vec3Tuple;
  sunPosition: Vec3Tuple;
  moonVector: Vec3Tuple;
  moonPosition: Vec3Tuple;
  shadowAngleDeg: number;
  shadowLengthFactor: number;
  colorTemperatureK: number;
  sunColorHex: string;
  moonColorHex: string;
  skyZenithHex: string;
  skyMidHex: string;
  skyHorizonHex: string;
  groundBounceHex: string;
  fogColorHex: string;
  fogDensity: number;
  riverDeepHex: string;
  riverShallowHex: string;
  cloudTintHex: string;
  sunIntensity: number;
  moonIntensity: number;
  hemiIntensity: number;
  bounceIntensity: number;
  environmentIntensity: number;
  exposure: number;
  interiorGlowFactor: number;
  nightFactor: number;
  goldenHourFactor: number;
  starVisibility: number;
  citySkyglowIntensity: number;
  pmremKeyframe: PmremKeyframeId;
}

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

const SEASON_DECLINATION_DEG: Record<SaigonSeason, number> = {
  vernal: 2.5,
  summer: 23.44,
  autumnal: -2.0,
  winter: -23.44,
};

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / Math.max(1e-6, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const toByte = (v: number) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0');
  return `#${toByte(r)}${toByte(g)}${toByte(b)}`.toUpperCase();
}

export function lerpAtmosphereHex(hexA: string, hexB: string, t: number): string {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  const s = clamp(t, 0, 1);
  return rgbToHex(lerp(r1, r2, s), lerp(g1, g2, s), lerp(b1, b2, s));
}

export function formatDiurnalClock(hours: number): string {
  const clamped = clamp(hours, 0, 24);
  const totalMin = Math.round(clamped * 60);
  const hh = Math.floor(totalMin / 60) % 24;
  const mm = totalMin % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

interface AtmosphereKeyframe {
  h: number;
  kelvin: number;
  sun: string;
  zenith: string;
  mid: string;
  horizon: string;
  ground: string;
  riverDeep: string;
  riverShallow: string;
  cloudTint: string;
  sunInt: number;
  moonInt: number;
  hemiInt: number;
  bounceInt: number;
  envInt: number;
  exposure: number;
  interiorGlow: number;
  fogDensity: number;
  stars: number;
  skyglow: number;
}

/**
 * Calibrated Foster+Partners / Mir.no ArchViz lighting keyframes for Ho Chi Minh City (10.77°N).
 * Note: fogColorHex ALWAYS matches skyHorizonHex 1:1 to guarantee zero horizon fog seam.
 */
const DIURNAL_KEYFRAMES: readonly AtmosphereKeyframe[] = [
  {
    h: 5.5,
    kelvin: 2450,
    sun: '#FF9852',
    zenith: '#182A4F',
    mid: '#6E668A',
    horizon: '#EEAE7E',
    ground: '#524A56',
    riverDeep: '#182C46',
    riverShallow: '#2D4D66',
    cloudTint: '#F9C69D',
    sunInt: 1.05,
    moonInt: 0.14,
    hemiInt: 0.56,
    bounceInt: 0.28,
    envInt: 0.78,
    exposure: 1.02,
    interiorGlow: 0.72,
    fogDensity: 0.0024,
    stars: 0.28,
    skyglow: 0.35,
  },
  {
    h: 6.25,
    kelvin: 2900,
    sun: '#FFB978',
    zenith: '#2E5B94',
    mid: '#879DB8',
    horizon: '#F7D2AE',
    ground: '#8C7A68',
    riverDeep: '#1D4666',
    riverShallow: '#386C88',
    cloudTint: '#FFE3C6',
    sunInt: 1.85,
    moonInt: 0.0,
    hemiInt: 0.76,
    bounceInt: 0.42,
    envInt: 0.92,
    exposure: 1.06,
    interiorGlow: 0.36,
    fogDensity: 0.0021,
    stars: 0.0,
    skyglow: 0.12,
  },
  {
    // HERO ARRIVAL — 09:30 SAIGON AZURE DAYLIGHT (Crisp Zaha Hadid / Foster+Partners Morning Sun)
    h: 9.5,
    kelvin: 5450,
    sun: '#FFF8EA',
    zenith: '#1158BA',
    mid: '#4B9CE8',
    horizon: '#D8EEFC',
    ground: '#C4BBA8',
    riverDeep: '#084E70',
    riverShallow: '#1696A8',
    cloudTint: '#FFFFFF',
    sunInt: 3.15,
    moonInt: 0.0,
    hemiInt: 1.04,
    bounceInt: 0.62,
    envInt: 1.12,
    exposure: 1.06,
    interiorGlow: 0.08,
    fogDensity: 0.0012,
    stars: 0.0,
    skyglow: 0.0,
  },
  {
    h: 12.5,
    kelvin: 5850,
    sun: '#FFFDF8',
    zenith: '#0E52B5',
    mid: '#4494E3',
    horizon: '#D2EBFA',
    ground: '#C9C0AD',
    riverDeep: '#074B6E',
    riverShallow: '#1493A8',
    cloudTint: '#FFFFFF',
    sunInt: 3.35,
    moonInt: 0.0,
    hemiInt: 1.08,
    bounceInt: 0.64,
    envInt: 1.15,
    exposure: 1.06,
    interiorGlow: 0.05,
    fogDensity: 0.0011,
    stars: 0.0,
    skyglow: 0.0,
  },
  {
    h: 15.5,
    kelvin: 4450,
    sun: '#FFE0B0',
    zenith: '#285C9B',
    mid: '#87A5C2',
    horizon: '#EBD7BC',
    ground: '#B29B80',
    riverDeep: '#184A69',
    riverShallow: '#2D6D86',
    cloudTint: '#FFF0D8',
    sunInt: 2.55,
    moonInt: 0.0,
    hemiInt: 0.88,
    bounceInt: 0.48,
    envInt: 1.02,
    exposure: 1.07,
    interiorGlow: 0.18,
    fogDensity: 0.0018,
    stars: 0.0,
    skyglow: 0.05,
  },
  {
    // HERO ARRIVAL — 17:15 SAIGON GOLDEN HOUR (Foster+Partners / Mir.no Signature)
    h: 17.25,
    kelvin: 2650,
    sun: '#FF9E4A',
    zenith: '#1E3C6B',
    mid: '#8D6E7B',
    horizon: '#F3A766',
    ground: '#7A5B47',
    riverDeep: '#142C47',
    riverShallow: '#394D63',
    cloudTint: '#FFC48A',
    sunInt: 2.85,
    moonInt: 0.0,
    hemiInt: 0.72,
    bounceInt: 0.56,
    envInt: 0.96,
    exposure: 1.12,
    interiorGlow: 0.74,
    fogDensity: 0.0021,
    stars: 0.02,
    skyglow: 0.24,
  },
  {
    h: 18.25,
    kelvin: 2350,
    sun: '#F26F3B',
    zenith: '#122244',
    mid: '#4C4368',
    horizon: '#C6705A',
    ground: '#3A3244',
    riverDeep: '#0D1C34',
    riverShallow: '#22334F',
    cloudTint: '#E89578',
    sunInt: 0.95,
    moonInt: 0.28,
    hemiInt: 0.54,
    bounceInt: 0.34,
    envInt: 0.78,
    exposure: 1.08,
    interiorGlow: 0.94,
    fogDensity: 0.0024,
    stars: 0.38,
    skyglow: 0.65,
  },
  {
    h: 19.25,
    kelvin: 3200,
    sun: '#9AB8E8',
    zenith: '#071126',
    mid: '#142240',
    horizon: '#28395C',
    ground: '#161D2E',
    riverDeep: '#061022',
    riverShallow: '#10213B',
    cloudTint: '#364A72',
    sunInt: 0.0,
    moonInt: 0.72,
    hemiInt: 0.44,
    bounceInt: 0.28,
    envInt: 0.70,
    exposure: 1.12,
    interiorGlow: 1.0,
    fogDensity: 0.0022,
    stars: 0.88,
    skyglow: 0.92,
  },
  {
    // 20:30 SPARKLING SAIGON NIGHT SKYLINE
    h: 20.5,
    kelvin: 3400,
    sun: '#A8C6F2',
    zenith: '#050B1A',
    mid: '#0E1A33',
    horizon: '#1D2D4D',
    ground: '#111726',
    riverDeep: '#050C1B',
    riverShallow: '#0D1C34',
    cloudTint: '#26385C',
    sunInt: 0.0,
    moonInt: 0.85,
    hemiInt: 0.42,
    bounceInt: 0.30,
    envInt: 0.68,
    exposure: 1.15,
    interiorGlow: 1.0,
    fogDensity: 0.0020,
    stars: 1.0,
    skyglow: 1.0,
  },
  {
    h: 22.0,
    kelvin: 3500,
    sun: '#9BBBF0',
    zenith: '#040916',
    mid: '#0B152B',
    horizon: '#182644',
    ground: '#0E1422',
    riverDeep: '#040A17',
    riverShallow: '#0A172D',
    cloudTint: '#20304F',
    sunInt: 0.0,
    moonInt: 0.88,
    hemiInt: 0.38,
    bounceInt: 0.28,
    envInt: 0.66,
    exposure: 1.14,
    interiorGlow: 0.96,
    fogDensity: 0.0020,
    stars: 1.0,
    skyglow: 0.95,
  },
];

/**
 * Resolves the nearest cached PMREM cubemap keyframe using luminance-matched midpoints
 * (08:30, 15:15, 18:45) so environment transitions never pop while scrubbing.
 */
export function selectPmremKeyframe(hours: number): PmremKeyframeId {
  if (hours < 8.5) return 'dawn';
  if (hours < 15.25) return 'noon';
  if (hours < 18.75) return 'golden';
  return 'night';
}

export function classifyDiurnalPhase(hours: number): SaigonDiurnalPhase {
  if (hours < 7.25) return 'DAWN';
  if (hours < 11.25) return 'MORNING';
  if (hours < 13.75) return 'SOLAR_NOON';
  if (hours < 16.35) return 'AFTERNOON';
  if (hours < 18.0) return 'GOLDEN_HOUR';
  if (hours < 19.25) return 'BLUE_HOUR';
  return 'NIGHT_SKYLINE';
}

/**
 * Evaluates full continuous Saigon astronomical & atmospheric state across 05:30..22:00.
 * Coordinate convention: +X = East, +Y = Up, -Z = North, +Z = South.
 */
export function evaluateSaigonAtmosphere(
  rawHours: number,
  season: SaigonSeason = 'vernal'
): SaigonAtmosphereState {
  const hours = Number(
    clamp(Number.isFinite(rawHours) ? rawHours : SAIGON_DEFAULT_GOLDEN_HOUR, 5.5, 22.0).toFixed(2)
  );
  const declinationDeg = SEASON_DECLINATION_DEG[season] ?? SEASON_DECLINATION_DEG.vernal;

  const latRad = SAIGON_LAT_DEG * DEG2RAD;
  const decRad = declinationDeg * DEG2RAD;
  // Saigon solar noon near 12:12 UTC+7 (106.7219°E vs 105°E meridian => +0.115h longitude offset)
  const trueSolarHour = hours - 0.14;
  const hourAngleRad = 15.0 * (trueSolarHour - 12.0) * DEG2RAD;

  const sinEl = clamp(
    Math.sin(latRad) * Math.sin(decRad) +
      Math.cos(latRad) * Math.cos(decRad) * Math.cos(hourAngleRad),
    -1,
    1
  );
  const rawElevationDeg = Number((Math.asin(sinEl) * RAD2DEG).toFixed(2));
  const elevationDeg = Number(Math.max(1.0, rawElevationDeg).toFixed(2));

  const sinAzComp = -Math.cos(decRad) * Math.sin(hourAngleRad);
  const cosAzComp =
    Math.sin(decRad) * Math.cos(latRad) -
    Math.cos(decRad) * Math.sin(latRad) * Math.cos(hourAngleRad);
  const azimuthDeg = Number((((Math.atan2(sinAzComp, cosAzComp) * RAD2DEG) % 360) + 360) % 360);

  const elRad = elevationDeg * DEG2RAD;
  const azRad = azimuthDeg * DEG2RAD;

  // Normalized sun vector in world space (+X=East, +Y=Up, -Z=North, +Z=South)
  const rawSunVec: Vec3Tuple = {
    x: Number((Math.cos(elRad) * Math.sin(azRad)).toFixed(4)),
    y: Number(Math.sin(elRad).toFixed(4)),
    z: Number((-Math.cos(elRad) * Math.cos(azRad)).toFixed(4)),
  };

  // Night crescent/high moon positioned across the SE river to cast cool silver-blue glints on Saigon River
  const moonAzRad = 148 * DEG2RAD;
  const moonElRad = (28 + Math.sin((hours - 18.5) * 0.45) * 10) * DEG2RAD;
  const moonVector: Vec3Tuple = {
    x: Number((Math.cos(moonElRad) * Math.sin(moonAzRad)).toFixed(4)),
    y: Number(Math.sin(moonElRad).toFixed(4)),
    z: Number((-Math.cos(moonElRad) * Math.cos(moonAzRad)).toFixed(4)),
  };

  const orbitR = 78;
  const sunPosition: Vec3Tuple = {
    x: Number((rawSunVec.x * orbitR).toFixed(2)),
    y: Number((Math.max(2.2, rawSunVec.y * orbitR)).toFixed(2)),
    z: Number((rawSunVec.z * orbitR).toFixed(2)),
  };
  const moonPosition: Vec3Tuple = {
    x: Number((moonVector.x * orbitR).toFixed(2)),
    y: Number((moonVector.y * orbitR).toFixed(2)),
    z: Number((moonVector.z * orbitR).toFixed(2)),
  };

  const shadowAngleDeg = Number(((azimuthDeg + 180) % 360).toFixed(1));
  const shadowLengthFactor = Number(
    clamp(1 / Math.tan(Math.max(elevationDeg, 7.5) * DEG2RAD), 0.14, 7.6).toFixed(2)
  );

  // Interpolate smooth hermite atmospheric envelope across diurnal keyframes
  let k0 = DIURNAL_KEYFRAMES[0];
  let k1 = DIURNAL_KEYFRAMES[DIURNAL_KEYFRAMES.length - 1];
  for (let i = 0; i < DIURNAL_KEYFRAMES.length - 1; i += 1) {
    if (hours >= DIURNAL_KEYFRAMES[i].h && hours <= DIURNAL_KEYFRAMES[i + 1].h) {
      k0 = DIURNAL_KEYFRAMES[i];
      k1 = DIURNAL_KEYFRAMES[i + 1];
      break;
    }
  }
  const linearT = clamp((hours - k0.h) / Math.max(1e-5, k1.h - k0.h), 0, 1);
  // Subtle hermite easing for velvet scrubbing with zero discontinuities
  const alpha = linearT * linearT * (3 - 2 * linearT);

  const skyHorizonHex = lerpAtmosphereHex(k0.horizon, k1.horizon, alpha);
  const nightFactor = Number(smoothstep(17.9, 19.4, hours).toFixed(3));
  const goldenDawn = (1 - smoothstep(6.2, 7.6, hours)) * smoothstep(5.3, 6.0, hours);
  const goldenEvening = smoothstep(15.8, 17.2, hours) * (1 - smoothstep(17.9, 18.8, hours));
  const goldenHourFactor = Number(clamp(Math.max(goldenDawn, goldenEvening), 0, 1).toFixed(3));

  return {
    hours,
    season,
    clockLabel: formatDiurnalClock(hours),
    phase: classifyDiurnalPhase(hours),
    latitudeDeg: SAIGON_LAT_DEG,
    longitudeDeg: SAIGON_LON_DEG,
    declinationDeg,
    elevationDeg,
    rawElevationDeg,
    azimuthDeg: Number(azimuthDeg.toFixed(1)),
    sunVector: rawSunVec,
    sunPosition,
    moonVector,
    moonPosition,
    shadowAngleDeg,
    shadowLengthFactor,
    colorTemperatureK: Math.round(lerp(k0.kelvin, k1.kelvin, alpha)),
    sunColorHex: lerpAtmosphereHex(k0.sun, k1.sun, alpha),
    moonColorHex: '#A6C4F0',
    skyZenithHex: lerpAtmosphereHex(k0.zenith, k1.zenith, alpha),
    skyMidHex: lerpAtmosphereHex(k0.mid, k1.mid, alpha),
    skyHorizonHex,
    groundBounceHex: lerpAtmosphereHex(k0.ground, k1.ground, alpha),
    fogColorHex: skyHorizonHex, // 1:1 horizon match => zero fog seam!
    fogDensity: Number(lerp(k0.fogDensity, k1.fogDensity, alpha).toFixed(5)),
    riverDeepHex: lerpAtmosphereHex(k0.riverDeep, k1.riverDeep, alpha),
    riverShallowHex: lerpAtmosphereHex(k0.riverShallow, k1.riverShallow, alpha),
    cloudTintHex: lerpAtmosphereHex(k0.cloudTint, k1.cloudTint, alpha),
    sunIntensity: Number(lerp(k0.sunInt, k1.sunInt, alpha).toFixed(3)),
    moonIntensity: Number(lerp(k0.moonInt, k1.moonInt, alpha).toFixed(3)),
    hemiIntensity: Number(lerp(k0.hemiInt, k1.hemiInt, alpha).toFixed(3)),
    bounceIntensity: Number(lerp(k0.bounceInt, k1.bounceInt, alpha).toFixed(3)),
    environmentIntensity: Number(lerp(k0.envInt, k1.envInt, alpha).toFixed(3)),
    exposure: Number(lerp(k0.exposure, k1.exposure, alpha).toFixed(3)),
    interiorGlowFactor: Number(lerp(k0.interiorGlow, k1.interiorGlow, alpha).toFixed(3)),
    nightFactor,
    goldenHourFactor,
    starVisibility: Number(lerp(k0.stars, k1.stars, alpha).toFixed(3)),
    citySkyglowIntensity: Number(lerp(k0.skyglow, k1.skyglow, alpha).toFixed(3)),
    pmremKeyframe: selectPmremKeyframe(hours),
  };
}
