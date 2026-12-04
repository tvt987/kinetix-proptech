import React, { useMemo } from 'react';
import type {
  LandmarkId,
  ResidenceUnit36,
  SeasonId,
  SightlineLandmarkId,
  SightlineVerdict,
} from '../types/studioContract';
import type { Language } from '../types/proptech';
import { LANDMARK_ANCHORS } from '../data/skylineObstacles';
import { computeFloorElevationM } from '../data/residences36';
import { probeAllLandmarksForUnit } from '../engines/sightlineEngine';
import {
  computeElevationMicroclimate,
  computeUnitMicroclimate,
} from '../engines/microclimateEngine';
import { CompassIcon } from './Icons';

export interface BalconySightlineLabProps {
  unit: ResidenceUnit36;
  residences: readonly ResidenceUnit36[];
  activeLandmarkId: SightlineLandmarkId;
  showSightlineLasers: boolean;
  timeOfDayHours: number;
  season: SeasonId;
  lang: Language;
  onAimLandmarkPov: (landmarkId: LandmarkId) => void;
  onToggleLasers: (show: boolean) => void;
  onSelectUnit: (unitId: string) => void;
}

const VERDICT_STYLE: Record<SightlineVerdict, { bg: string; border: string; ink: string; en: string; vi: string }> = {
  CLEAR: {
    bg: 'var(--status-available-bg)',
    border: 'var(--status-available-border)',
    ink: 'var(--status-available)',
    en: 'CLEAR',
    vi: 'THÔNG THOÁNG',
  },
  PARTIAL: {
    bg: 'var(--status-reserved-bg)',
    border: 'var(--status-reserved-border)',
    ink: 'var(--status-reserved)',
    en: 'PARTIAL',
    vi: 'BÁN PHẦN',
  },
  OBSTRUCTED: {
    bg: 'var(--status-sold-bg)',
    border: 'var(--status-sold-border)',
    ink: 'var(--status-sold)',
    en: 'OBSTRUCTED',
    vi: 'BỊ CHE CHẮN',
  },
};

const ELEVATION_SAMPLE_FLOORS = [4, 8, 12, 14, 18, 22, 24, 28] as const;

export const BalconySightlineLab: React.FC<BalconySightlineLabProps> = ({
  unit,
  residences,
  activeLandmarkId,
  showSightlineLasers,
  timeOfDayHours,
  season,
  lang,
  onAimLandmarkPov,
  onToggleLasers,
  onSelectUnit,
}) => {
  const isVi = lang === 'vi';
  const sightlineSummary = useMemo(() => probeAllLandmarksForUnit(unit), [unit]);
  const unitMicro = useMemo(
    () => computeUnitMicroclimate(unit, timeOfDayHours, season),
    [unit, timeOfDayHours, season]
  );

  const verticalProfile = useMemo(
    () =>
      ELEVATION_SAMPLE_FLOORS.map((floor) => {
        const elevationM = computeFloorElevationM(floor);
        const micro = computeElevationMicroclimate({
          elevationM,
          floor,
          azimuthDeg: unit.azimuthDeg,
          isRiverFacing: true,
          timeOfDayHours,
          season,
        });
        const sampleUnit = residences.find((r) => r.floor === floor);
        return { floor, elevationM, micro, sampleUnitId: sampleUnit?.id };
      }),
    [unit.azimuthDeg, timeOfDayHours, season, residences]
  );

  const f04Micro = verticalProfile[0].micro;
  const f28Micro = verticalProfile[verticalProfile.length - 1].micro;

  return (
    <section
      id="sightline-lab"
      className="no-print scroll-mt-16 border-b py-12"
      style={{
        backgroundColor: 'var(--bg-primary)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b pb-5" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="min-w-0">
            <div className="font-mono-tabular text-[10px] font-semibold tracking-[0.2em] uppercase" style={{ color: 'var(--accent)' }}>
              {isVi
                ? 'STUDIO 03 · DÒ TIA TẦM NHÌN RAY-VS-AABB & MÔ PHỎNG VI KHÍ HẬU THEO CAO ĐỘ'
                : 'STUDIO 03 · 3D RAY-VS-AABB SIGHTLINE PROBE & ELEVATION MICROCLIMATE SIMULATOR'}
            </div>
            <h2 className="font-display mt-1 text-2xl font-semibold sm:text-3xl" style={{ color: 'var(--text-heading)' }}>
              {isVi
                ? `Góc Nhìn Ban Công ${unit.code} (Tầng ${unit.floor} · ${unit.elevationM}m)`
                : `${unit.code} Balcony Sightlines & Vertical Microclimate (Floor ${unit.floor} · ${unit.elevationM}m)`}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleLasers(!showSightlineLasers)}
              className="font-mono-tabular cursor-pointer rounded-sm border px-3 py-1.5 text-[10.5px] font-bold uppercase"
              style={{
                borderColor: showSightlineLasers ? 'var(--status-available)' : 'var(--border-navy)',
                backgroundColor: showSightlineLasers ? 'var(--status-available-bg)' : 'transparent',
                color: showSightlineLasers ? 'var(--status-available)' : 'var(--text-heading)',
              }}
            >
              {showSightlineLasers
                ? isVi ? 'Tia Laser 3D: ĐANG BẬT' : '3D Sightline Lasers: ON'
                : isVi ? 'Bật Tia Laser 3D' : 'Enable 3D Sightline Lasers'}
            </button>
          </div>
        </div>

        {/* 12-Col Layout: 4 Landmark Sightline Probes (6 cols) + Elevation Microclimate Profile (6 cols) */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* LEFT: 4 Ray-vs-AABB Landmark Probes */}
          <div className="min-w-0 lg:col-span-6">
            <div className="mb-3 flex items-center justify-between">
              <span className="font-mono-tabular text-[10.5px] font-bold tracking-[0.12em] uppercase" style={{ color: 'var(--text-heading)' }}>
                {isVi
                  ? 'KIỂM ĐỊNH TIA TẦM NHÌN 3D (CHẠM ĐỂ XOAY BAN CÔNG POV)'
                  : 'SLAB-METHOD 3D RAY-VS-AABB PROBES (CLICK TO AIM BALCONY POV)'}
              </span>
              <span className="font-mono-tabular text-xs font-bold" style={{ color: 'var(--status-available)' }} data-testid="sightline-overall-pct">
                {sightlineSummary.overallClearancePct}% ({sightlineSummary.clearCount}/4 CLEAR)
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {sightlineSummary.probes.map((probe) => {
                const anchor = LANDMARK_ANCHORS[probe.landmarkId];
                const st = VERDICT_STYLE[probe.verdict];
                const isAimed = activeLandmarkId === probe.landmarkId;

                return (
                  <button
                    key={probe.landmarkId}
                    type="button"
                    data-testid={`sightline-card-${probe.landmarkId}`}
                    onClick={() => onAimLandmarkPov(probe.landmarkId)}
                    className="flex min-w-0 cursor-pointer flex-col justify-between rounded-sm border p-3.5 text-left transition-all"
                    style={{
                      backgroundColor: 'var(--bg-secondary)',
                      borderColor: isAimed ? 'var(--accent)' : 'var(--border-subtle)',
                      boxShadow: isAimed ? '0 0 0 1px var(--accent), var(--shadow-card)' : 'var(--shadow-card)',
                    }}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <CompassIcon className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                            <span className="truncate text-sm font-bold" style={{ color: 'var(--text-heading)' }}>
                              {isVi ? probe.landmarkNameVi : probe.landmarkNameEn}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-[10.5px]" style={{ color: 'var(--text-muted)' }}>
                            {isVi ? anchor.subtitleVi : anchor.subtitleEn}
                          </p>
                        </div>

                        <span
                          className="font-mono-tabular shrink-0 rounded-sm border px-1.5 py-0.5 text-[9px] font-bold uppercase"
                          style={{
                            backgroundColor: st.bg,
                            borderColor: st.border,
                            color: st.ink,
                          }}
                        >
                          {isVi ? st.vi : st.en}
                        </span>
                      </div>

                      <div className="mt-3 grid grid-cols-3 gap-2 border-y py-2" style={{ borderColor: 'var(--border-subtle)' }}>
                        <div>
                          <div className="font-mono-tabular text-[8.5px] uppercase" style={{ color: 'var(--text-muted)' }}>
                            {isVi ? 'Khoảng Cách' : 'Distance'}
                          </div>
                          <div className="font-mono-tabular text-xs font-bold" style={{ color: 'var(--text-heading)' }}>
                            {probe.distanceM}m
                          </div>
                        </div>
                        <div>
                          <div className="font-mono-tabular text-[8.5px] uppercase" style={{ color: 'var(--text-muted)' }}>
                            {isVi ? 'Góc Phương Vị' : 'Bearing'}
                          </div>
                          <div className="font-mono-tabular text-xs font-bold" style={{ color: 'var(--text-heading)' }}>
                            {probe.bearingDeg}°
                          </div>
                        </div>
                        <div>
                          <div className="font-mono-tabular text-[8.5px] uppercase" style={{ color: 'var(--text-muted)' }}>
                            {isVi ? 'Biên Thoáng' : 'Margin'}
                          </div>
                          <div className="font-mono-tabular text-xs font-bold" style={{ color: st.ink }}>
                            {probe.clearanceMarginM >= 0 ? `+${probe.clearanceMarginM}m` : `${probe.clearanceMarginM}m`}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="mt-2 flex items-center justify-between text-[10px]">
                      <span className="truncate" style={{ color: 'var(--text-secondary)' }}>
                        {probe.blockingObstacleNameEn
                          ? isVi
                            ? `Cản: ${probe.blockingObstacleNameVi}`
                            : `By: ${probe.blockingObstacleNameEn}`
                          : isVi
                            ? `Góc ngẩng ${probe.elevationAngleDeg}° · Không vật cản`
                            : `Pitch ${probe.elevationAngleDeg}° · Unobstructed`}
                      </span>
                      <span className="font-mono-tabular shrink-0 font-bold" style={{ color: 'var(--accent)' }}>
                        {isVi ? 'Xoay POV' : 'Aim POV'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Quick Elevation Jump Bar to Compare Low vs High Floor Occlusion Live */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-sm border p-3" style={{ backgroundColor: 'var(--bg-secondary)', borderColor: 'var(--border-subtle)' }}>
              <span className="font-mono-tabular text-[10px] font-semibold uppercase" style={{ color: 'var(--text-muted)' }}>
                {isVi ? 'Thử So Sánh Cao Độ Tầng:' : 'Compare Elevation Live:'}
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {(['knx-04a', 'knx-14sv', 'knx-24sv', 'knx-28p'] as const).map((uid) => {
                  const u = residences.find((r) => r.id === uid);
                  if (!u) return null;
                  const active = unit.id === uid;
                  return (
                    <button
                      key={uid}
                      type="button"
                      onClick={() => onSelectUnit(uid)}
                      className="font-mono-tabular cursor-pointer rounded-sm border px-2 py-0.5 text-[10px] font-bold"
                      style={{
                        borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                        backgroundColor: active ? 'var(--cta-bg)' : 'transparent',
                        color: active ? 'var(--cta-ink)' : 'var(--text-heading)',
                      }}
                    >
                      {u.code} (F{u.floor})
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* RIGHT: Elevation Microclimate Physics & Vertical Profile Chart */}
          <div
            className="min-w-0 rounded-sm border p-4 lg:col-span-6"
            style={{
              backgroundColor: 'var(--bg-secondary)',
              borderColor: 'var(--border-subtle)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            <div className="flex items-center justify-between border-b pb-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
              <div>
                <div className="font-mono-tabular text-[10px] font-bold tracking-[0.14em] uppercase" style={{ color: 'var(--accent)' }}>
                  {isVi ? 'MÔ PHỎNG VẬT LÝ VI KHÍ HẬU THEO CAO ĐỘ' : 'ELEVATION MICROCLIMATE PHYSICS TELEMETRY'}
                </div>
                <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  {isVi
                    ? 'Cách âm 44dB Low-E, gió cắt v(z)=v10*(z/10)^0.28 & suy giảm bụi PM2.5'
                    : '44dB Low-E glazing acoustics, power-law wind shear v(z) & exponential PM2.5 decay'}
                </div>
              </div>
              <span className="font-mono-tabular text-xs font-bold" style={{ color: 'var(--accent)' }}>
                z = {unit.elevationM}m
              </span>
            </div>

            {/* 4 Live Microclimate KPI Cards */}
            <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-sm border p-2.5" style={{ backgroundColor: 'var(--bg-primary)', borderColor: 'var(--border-subtle)' }}>
                <div className="font-mono-tabular text-[9px] uppercase" style={{ color: 'var(--text-muted)' }}>
                  {isVi ? 'Độ Ồn Nội Thất' : 'Interior dB'}
                </div>
                <div className="font-mono-tabular mt-0.5 text-lg font-bold" style={{ color: 'var(--status-available)' }}>
                  {unitMicro.interiorAcousticDb} dB
                </div>
                <div className="font-mono-tabular text-[9.5px]" style={{ color: 'var(--text-muted)' }}>
                  Ext {unitMicro.exteriorAcousticDb} - 44dB
                </div>
              </div>

              <div className="rounded-sm border p-2.5" style={{ backgroundColor: 'var(--bg-primary)', borderColor: 'var(--border-subtle)' }}>
                <div className="font-mono-tabular text-[9px] uppercase" style={{ color: 'var(--text-muted)' }}>
                  {isVi ? 'Gió Sông v(z)' : 'Wind Shear'}
                </div>
                <div className="font-mono-tabular mt-0.5 text-lg font-bold" style={{ color: 'var(--text-heading)' }}>
                  {unitMicro.windSpeedMs} m/s
                </div>
                <div className="font-mono-tabular text-[9.5px]" style={{ color: 'var(--text-muted)' }}>
                  {unitMicro.temperatureDeltaC}°C vs Quay
                </div>
              </div>

              <div className="rounded-sm border p-2.5" style={{ backgroundColor: 'var(--bg-primary)', borderColor: 'var(--border-subtle)' }}>
                <div className="font-mono-tabular text-[9px] uppercase" style={{ color: 'var(--text-muted)' }}>
                  PM2.5
                </div>
                <div className="font-mono-tabular mt-0.5 text-lg font-bold" style={{ color: 'var(--status-available)' }}>
                  {unitMicro.pm25UgM3}
                </div>
                <div className="font-mono-tabular text-[9.5px]" style={{ color: 'var(--text-muted)' }}>
                  µg/m³ ({unitMicro.airQualityTier.replace('_', ' ')})
                </div>
              </div>

              <div className="rounded-sm border p-2.5" style={{ backgroundColor: 'var(--bg-primary)', borderColor: 'var(--border-subtle)' }}>
                <div className="font-mono-tabular text-[9px] uppercase" style={{ color: 'var(--text-muted)' }}>
                  {isVi ? 'Bức Xạ Nắng' : 'Solar Gain'}
                </div>
                <div className="font-mono-tabular mt-0.5 text-lg font-bold" style={{ color: 'var(--accent)' }}>
                  {unitMicro.interiorSolarKwM2}
                </div>
                <div className="font-mono-tabular text-[9.5px]" style={{ color: 'var(--text-muted)' }}>
                  kW/m² ({unitMicro.exteriorSolarKwM2} ext)
                </div>
              </div>
            </div>

            {/* Vertical Monotonicity Profile Table F04 -> F28 */}
            <div className="mt-4 overflow-x-auto">
              <table className="w-full border-collapse text-left text-[11px]">
                <thead>
                  <tr className="font-mono-tabular border-b text-[9.5px] uppercase" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                    <th className="py-1.5 pr-2">{isVi ? 'Tầng' : 'Floor'}</th>
                    <th className="py-1.5 px-2 text-right">{isVi ? 'Cao Độ' : 'Elev'}</th>
                    <th className="py-1.5 px-2 text-right">{isVi ? 'Ồn Ngoài' : 'Ext dB'}</th>
                    <th className="py-1.5 px-2 text-right">{isVi ? 'Ồn Trong' : 'Int dB'}</th>
                    <th className="py-1.5 px-2 text-right">{isVi ? 'Gió m/s' : 'Wind'}</th>
                    <th className="py-1.5 pl-2 text-right">PM2.5</th>
                  </tr>
                </thead>
                <tbody className="font-mono-tabular">
                  {verticalProfile.map((row) => {
                    const isCurrent = row.floor === unit.floor;
                    return (
                      <tr
                        key={row.floor}
                        onClick={() => row.sampleUnitId && onSelectUnit(row.sampleUnitId)}
                        className="editorial-table-row cursor-pointer border-b"
                        style={{
                          borderColor: 'var(--border-subtle)',
                          backgroundColor: isCurrent ? 'var(--accent-soft)' : 'transparent',
                          fontWeight: isCurrent ? 700 : 500,
                        }}
                      >
                        <td className="py-1.5 pr-2" style={{ color: isCurrent ? 'var(--accent)' : 'var(--text-heading)' }}>
                          F{String(row.floor).padStart(2, '0')}
                        </td>
                        <td className="py-1.5 px-2 text-right">{row.elevationM.toFixed(1)}m</td>
                        <td className="py-1.5 px-2 text-right">{row.micro.exteriorAcousticDb} dB</td>
                        <td className="py-1.5 px-2 text-right" style={{ color: 'var(--status-available)' }}>
                          {row.micro.interiorAcousticDb} dB
                        </td>
                        <td className="py-1.5 px-2 text-right">{row.micro.windSpeedMs} m/s</td>
                        <td className="py-1.5 pl-2 text-right">{row.micro.pm25UgM3} µg/m³</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="font-mono-tabular mt-3 flex flex-wrap items-center justify-between gap-2 text-[10px]" style={{ color: 'var(--text-muted)' }}>
              <span>
                F28 vs F04: ΔNoise {(f28Micro.exteriorAcousticDb - f04Micro.exteriorAcousticDb).toFixed(1)} dB
              </span>
              <span>
                ΔWind +{(f28Micro.windSpeedMs - f04Micro.windSpeedMs).toFixed(2)} m/s
              </span>
              <span>
                ΔPM2.5 {(f28Micro.pm25UgM3 - f04Micro.pm25UgM3).toFixed(1)} µg/m³
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
