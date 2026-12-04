import React, { useMemo, useState } from 'react';
import type { CurrencyCode } from '../types/studioContract';
import type { Language } from '../types/proptech';
import {
  ISOCHRONE_RINGS_MIN,
  THU_THIEM_LUXURY_COMPS,
  evaluateCommuteIsochrones,
  type CommuteTransportMode,
  type TrafficRegime,
} from '../engines/saigonDistrictEngine';
import { computeAssetBenchmark } from '../engines/assetBenchmarkEngine';
import { formatCurrency, formatPricePerSqm } from '../engines/currencyEngine';

export interface SaigonYieldMapLabProps {
  currency: CurrencyCode;
  lang: Language;
  simulatorDownPaymentVnd: number;
  simulatorInterestRatePct: number;
  simulatorLoanTermYears: number;
}

const MODES: Array<{ id: CommuteTransportMode; en: string; vi: string }> = [
  { id: 'CAR', en: 'Private Car', vi: 'Ô Tô Riêng' },
  { id: 'METRO', en: 'Metro Line-1', vi: 'Metro Số 1' },
  { id: 'WATERBUS', en: 'Saigon Waterbus', vi: 'Buýt Sông' },
  { id: 'WALK', en: 'Walk', vi: 'Đi Bộ' },
];

const KINETIX_ORIGIN = { x: 430, y: 240 };

const POI_MAP_LABELS: Record<
  string,
  { shortEn: string; shortVi: string; dx: number; dy: number; anchor: 'start' | 'middle' | 'end' }
> = {
  'poi-tan-son-nhat': { shortEn: 'Tan Son Nhat SGN', shortVi: 'Sân Bay SGN', dx: 8, dy: 3, anchor: 'start' },
  'poi-landmark81': { shortEn: 'Landmark 81', shortVi: 'Landmark 81', dx: -8, dy: 3, anchor: 'end' },
  'poi-ishcmc': { shortEn: 'ISHCMC', shortVi: 'ISHCMC', dx: 8, dy: 4, anchor: 'start' },
  'poi-bis-thaodien': { shortEn: 'BIS Thao Dien', shortVi: 'BIS Thảo Điền', dx: -8, dy: -7, anchor: 'end' },
  'poi-bason-metro': { shortEn: 'Ba Son Metro L1', shortVi: 'Ga Ba Son L1', dx: -9, dy: -3, anchor: 'end' },
  'poi-bason-bridge': { shortEn: 'Ba Son Bridge', shortVi: 'Cầu Ba Son', dx: 4, dy: -11, anchor: 'start' },
  'poi-saigon-waterbus': { shortEn: 'Waterbus Pier', shortVi: 'Bến Tàu Thủy', dx: -8, dy: 4, anchor: 'end' },
  'poi-ifc-plaza': { shortEn: 'Thu Thiem IFC', shortVi: 'TT Tài Chính IFC', dx: 8, dy: -4, anchor: 'start' },
  'poi-thiso-mall': { shortEn: 'Thiso Mall', shortVi: 'Thiso Mall', dx: 8, dy: 4, anchor: 'start' },
  'poi-opera-house': { shortEn: 'Opera House', shortVi: 'Nhà Hát TP', dx: 9, dy: -5, anchor: 'start' },
  'poi-nguyen-hue': { shortEn: 'Nguyen Hue', shortVi: 'Nguyễn Huệ', dx: -9, dy: -3, anchor: 'end' },
  'poi-bitexco': { shortEn: 'Bitexco Tower', shortVi: 'Tháp Bitexco', dx: 9, dy: 11, anchor: 'start' },
  'poi-benthanh-hub': { shortEn: 'Ben Thanh Hub', shortVi: 'Ga Bến Thành', dx: -9, dy: 4, anchor: 'end' },
  'poi-pmh-bridge4': { shortEn: 'Phu My Hung (Br-4)', shortVi: 'Phú Mỹ Hưng (TT4)', dx: 8, dy: 4, anchor: 'start' },
};

export const SaigonYieldMapLab: React.FC<SaigonYieldMapLabProps> = ({
  currency,
  lang,
  simulatorDownPaymentVnd,
  simulatorInterestRatePct,
  simulatorLoanTermYears,
}) => {
  const isVi = lang === 'vi';
  const [mode, setMode] = useState<CommuteTransportMode>('CAR');
  const [regime, setRegime] = useState<TrafficRegime>('OFF_PEAK');
  const [maxRing, setMaxRing] = useState<5 | 10 | 15 | 20>(15);
  const [selectedPoiId, setSelectedPoiId] = useState<string>('poi-bitexco');

  const evaluations = useMemo(
    () => evaluateCommuteIsochrones(mode, regime, maxRing),
    [mode, regime, maxRing]
  );

  const reachableCount = useMemo(
    () => evaluations.filter((e) => e.withinMaxRing).length,
    [evaluations]
  );

  const activePoi = useMemo(
    () => evaluations.find((e) => e.poi.id === selectedPoiId) ?? evaluations[0],
    [evaluations, selectedPoiId]
  );

  const benchmark = useMemo(
    () =>
      computeAssetBenchmark({
        initialCapitalVnd: Math.max(5_000_000_000, Math.min(30_000_000_000, simulatorDownPaymentVnd)),
        horizonYears: 10,
        ltvPct: 70,
        mortgageInterestRatePct: simulatorInterestRatePct,
        loanTermYears: simulatorLoanTermYears,
        propertyAppreciationPct: 8.4,
        propertyGrossYieldPct: 6.8,
        includeFxHedge: true,
      }),
    [simulatorDownPaymentVnd, simulatorInterestRatePct, simulatorLoanTermYears]
  );

  const ringRadiusPx = (mins: number) => {
    const modeFactor =
      mode === 'CAR'
        ? regime === 'OFF_PEAK' ? 14 : 9.8
        : mode === 'METRO'
          ? 13.5
          : mode === 'WATERBUS'
            ? 11.2
            : 6.4;
    return Math.round(mins * modeFactor);
  };

  return (
    <section
      id="saigon-market"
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
                ? 'STUDIO 05 · BẢN ĐỒ ĐẲNG THỜI THỦ THIÊM (14 ĐỊA ĐIỂM) & SO SÁNH 5 DỰ ÁN HẠNG SANG'
                : 'STUDIO 05 · THU THIEM COMMUTE ISOCHRONE EXPLORER (14 POIs) & 5-PROJECT LUXURY COMP MATRIX'}
            </div>
            <h2 className="font-display mt-1 text-2xl font-semibold sm:text-3xl" style={{ color: 'var(--text-heading)' }}>
              {isVi
                ? 'Kết Nối 5/10/15/20 Phút Đa Phương Thức & Định Vị Thị Trường Thủ Thiêm'
                : 'Multi-Modal 5/10/15/20-Min Isochrones & Peninsula Comparable Benchmark'}
            </h2>
          </div>

          <span className="font-mono-tabular rounded-sm border px-3 py-1 text-xs font-bold" style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--accent-soft)', color: 'var(--text-heading)' }} data-testid="isochrone-reachable-count">
            {reachableCount}/14 POIs &lt;= {maxRing} {isVi ? 'phút' : 'min'}
          </span>
        </div>

        {/* 12-Col Grid: Interactive Isochrone Map (7 cols) + 14-POI Commute Roster (5 cols) */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* LEFT: Interactive Commute Isochrone SVG Cartography */}
          <div
            className="min-w-0 rounded-sm border p-4 lg:col-span-7"
            style={{
              backgroundColor: 'var(--bg-secondary)',
              borderColor: 'var(--border-subtle)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            {/* Mode / Traffic / Ring Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="flex flex-wrap items-center gap-1">
                {MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    data-testid={`iso-mode-${m.id}`}
                    onClick={() => setMode(m.id)}
                    className="font-mono-tabular cursor-pointer rounded-sm border px-2 py-1 text-[10px] font-bold uppercase"
                    style={{
                      borderColor: mode === m.id ? 'var(--cta-bg)' : 'var(--border-subtle)',
                      backgroundColor: mode === m.id ? 'var(--cta-bg)' : 'var(--bg-primary)',
                      color: mode === m.id ? 'var(--cta-ink)' : 'var(--text-secondary)',
                    }}
                  >
                    {isVi ? m.vi : m.en}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <div className="inline-flex rounded-sm border p-0.5" style={{ borderColor: 'var(--border-subtle)' }}>
                  {(['OFF_PEAK', 'RUSH_HOUR'] as const).map((reg) => (
                    <button
                      key={reg}
                      type="button"
                      data-testid={`iso-regime-${reg}`}
                      onClick={() => setRegime(reg)}
                      className="font-mono-tabular cursor-pointer rounded-sm px-2 py-0.5 text-[9.5px] font-semibold uppercase"
                      style={{
                        backgroundColor: regime === reg ? 'var(--accent)' : 'transparent',
                        color: regime === reg ? 'var(--accent-ink)' : 'var(--text-muted)',
                      }}
                    >
                      {reg === 'OFF_PEAK'
                        ? isVi ? 'Thông Thoáng' : 'Off-Peak'
                        : isVi ? 'Cao Điểm' : 'Rush Hour'}
                    </button>
                  ))}
                </div>

                <div className="inline-flex items-center gap-1">
                  {ISOCHRONE_RINGS_MIN.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setMaxRing(r)}
                      className="font-mono-tabular cursor-pointer rounded-sm border px-1.5 py-0.5 text-[9.5px] font-bold"
                      style={{
                        borderColor: maxRing === r ? 'var(--accent)' : 'var(--border-subtle)',
                        backgroundColor: maxRing === r ? 'var(--accent-soft)' : 'transparent',
                        color: 'var(--text-heading)',
                      }}
                    >
                      {r}m
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Saigon River & Isochrone Rings SVG */}
            <div className="mt-3 overflow-hidden rounded-sm border" style={{ borderColor: 'var(--border-subtle)', backgroundColor: '#0B1628' }}>
              <svg viewBox="0 0 660 430" className="block h-auto w-full" role="img" aria-label="Thu Thiem Commute Isochrone Cartography">
                {/* Saigon River Channel Silhouette */}
                <path
                  d="M 290,0 C 315,75 375,115 352,188 C 325,260 326,320 390,372 C 428,402 460,418 492,430 L 422,430 C 384,392 310,336 296,265 C 282,195 322,126 266,55 L 244,0 Z"
                  fill="rgba(36, 94, 138, 0.45)"
                  stroke="rgba(96, 165, 250, 0.35)"
                  strokeWidth="1.2"
                />

                {/* Metro Line-1 Corridor Spine */}
                <path
                  d="M 174,298 L 256,282 L 312,204 L 344,144 L 492,120 L 608,108"
                  fill="none"
                  stroke="#38BDF8"
                  strokeWidth="2.2"
                  strokeDasharray="6 4"
                  opacity="0.72"
                />

                {/* Concentric 5 / 10 / 15 / 20-Min Isochrone Rings */}
                {[...ISOCHRONE_RINGS_MIN].reverse().map((mins) => {
                  const rad = ringRadiusPx(mins);
                  const isActiveRing = mins <= maxRing;
                  // Place ring labels cleanly in the open SE quadrant (+55 deg), clamping outer rings along the visible arc
                  let labelX = Math.round(KINETIX_ORIGIN.x + rad * 0.574);
                  let labelY = Math.round(KINETIX_ORIGIN.y + rad * 0.819);
                  let labelAnchor: 'middle' | 'end' = 'middle';
                  if (labelY > 416) {
                    const dy = 414 - KINETIX_ORIGIN.y;
                    const dx = Math.sqrt(Math.max(0, rad * rad - dy * dy));
                    labelX = Math.min(644, Math.round(KINETIX_ORIGIN.x + dx));
                    labelY = 414;
                    labelAnchor = 'end';
                  }
                  return (
                    <g key={mins}>
                      <circle
                        cx={KINETIX_ORIGIN.x}
                        cy={KINETIX_ORIGIN.y}
                        r={rad}
                        fill={isActiveRing ? 'rgba(228, 189, 111, 0.08)' : 'none'}
                        stroke={mins === maxRing ? '#E4BD6F' : 'rgba(228, 189, 111, 0.36)'}
                        strokeWidth={mins === maxRing ? 1.8 : 1}
                        strokeDasharray={mins === maxRing ? undefined : '4 4'}
                      />
                      <rect
                        x={labelAnchor === 'end' ? labelX - 28 : labelX - 14}
                        y={labelY - 9}
                        width="28"
                        height="13"
                        rx="2"
                        fill="rgba(11, 22, 40, 0.88)"
                      />
                      <text
                        x={labelAnchor === 'end' ? labelX - 3 : labelX}
                        y={labelY + 1}
                        textAnchor={labelAnchor}
                        fill="#E4BD6F"
                        fontSize="9"
                        fontFamily="var(--font-mono)"
                        fontWeight="700"
                      >
                        {mins}m
                      </text>
                    </g>
                  );
                })}

                {/* Kinetix Origin Marker */}
                <circle cx={KINETIX_ORIGIN.x} cy={KINETIX_ORIGIN.y} r="7" fill="#E4BD6F" stroke="#0B1628" strokeWidth="2" />
                <text
                  x={KINETIX_ORIGIN.x}
                  y={KINETIX_ORIGIN.y - 12}
                  textAnchor="middle"
                  fill="#FAF8F4"
                  fontSize="10"
                  fontFamily="var(--font-mono)"
                  fontWeight="700"
                >
                  THE KINETIX
                </text>

                {/* 14 Real POIs */}
                {evaluations.map((ev) => {
                  const sel = ev.poi.id === activePoi.poi.id;
                  const fill = ev.withinMaxRing
                    ? '#34D399'
                    : ev.minutes !== null
                      ? '#FBBF24'
                      : '#64748B';
                  return (
                    <g
                      key={ev.poi.id}
                      className="cursor-pointer"
                      onClick={() => setSelectedPoiId(ev.poi.id)}
                    >
                      {sel && (
                        <line
                          x1={KINETIX_ORIGIN.x}
                          y1={KINETIX_ORIGIN.y}
                          x2={ev.poi.x}
                          y2={ev.poi.y}
                          stroke="#E4BD6F"
                          strokeWidth="1.6"
                          strokeDasharray="3 3"
                        />
                      )}
                      <circle
                        cx={ev.poi.x}
                        cy={ev.poi.y}
                        r={sel ? 6.5 : 4.5}
                        fill={fill}
                        stroke="#0B1628"
                        strokeWidth="1.5"
                      />
                      {(() => {
                        const cfg = POI_MAP_LABELS[ev.poi.id] ?? {
                          shortEn: ev.poi.nameEn.split(' (')[0],
                          shortVi: ev.poi.nameVi.split(' (')[0],
                          dx: 8,
                          dy: 3,
                          anchor: 'start' as const,
                        };
                        const labelText = `${isVi ? cfg.shortVi : cfg.shortEn}${ev.minutes !== null ? ` (${ev.minutes}m)` : ''}`;
                        return (
                          <text
                            x={ev.poi.x + cfg.dx}
                            y={ev.poi.y + cfg.dy}
                            textAnchor={cfg.anchor}
                            fill={sel ? '#FAF8F4' : '#CBD5E1'}
                            fontSize={sel ? '9.8' : '8.8'}
                            fontFamily="var(--font-sans)"
                            fontWeight={sel ? '700' : '500'}
                          >
                            {labelText}
                          </text>
                        );
                      })()}
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {/* RIGHT: 14-POI Commute Roster & Selected POI Telemetry */}
          <div
            className="flex min-w-0 flex-col rounded-sm border p-4 lg:col-span-5"
            style={{
              backgroundColor: 'var(--bg-secondary)',
              borderColor: 'var(--border-subtle)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            <div className="border-b pb-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="font-mono-tabular text-[10px] font-bold tracking-[0.12em] uppercase" style={{ color: 'var(--accent)' }}>
                {isVi ? '14 ĐIỂM ĐẾN CHIẾN LƯỢC THỦ THIÊM & QUẬN 1' : '14 STRATEGIC THU THIEM & D1 DESTINATIONS'}
              </div>
              <div className="mt-1 flex items-center justify-between text-xs">
                <span className="font-bold" style={{ color: 'var(--text-heading)' }}>
                  {isVi ? activePoi.poi.nameVi : activePoi.poi.nameEn}
                </span>
                <span className="font-mono-tabular font-bold" style={{ color: activePoi.withinMaxRing ? 'var(--status-available)' : 'var(--status-reserved)' }}>
                  {activePoi.minutes !== null
                    ? `${activePoi.minutes} ${isVi ? 'phút' : 'min'} · ${activePoi.poi.distanceKm} km`
                    : isVi ? 'Không tuyến' : 'N/A'}
                </span>
              </div>
            </div>

            <div className="mt-2.5 max-h-[340px] space-y-1 overflow-y-auto">
              {evaluations.map((ev) => {
                const isSel = ev.poi.id === activePoi.poi.id;
                return (
                  <button
                    key={ev.poi.id}
                    type="button"
                    onClick={() => setSelectedPoiId(ev.poi.id)}
                    className="grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_52px_62px] items-center gap-2 rounded-sm border px-2.5 py-1.5 text-left text-[11px] transition-colors"
                    style={{
                      borderColor: isSel ? 'var(--accent)' : 'transparent',
                      backgroundColor: isSel ? 'var(--accent-soft)' : 'transparent',
                    }}
                  >
                    <span className="truncate font-semibold" style={{ color: 'var(--text-heading)' }}>
                      {isVi ? ev.poi.nameVi : ev.poi.nameEn}
                    </span>
                    <span className="font-mono-tabular text-right text-[10px]" style={{ color: 'var(--text-muted)' }}>
                      {ev.poi.distanceKm}km
                    </span>
                    <span
                      className="font-mono-tabular text-right font-bold"
                      style={{
                        color: ev.withinMaxRing
                          ? 'var(--status-available)'
                          : ev.minutes !== null
                            ? 'var(--status-reserved)'
                            : 'var(--text-muted)',
                      }}
                    >
                      {ev.minutes !== null ? `${ev.minutes} min` : '--'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* 5-Project Thu Thiem Luxury Comparable Matrix */}
        <div
          className="mt-6 rounded-sm border p-4"
          style={{
            backgroundColor: 'var(--bg-secondary)',
            borderColor: 'var(--border-subtle)',
            boxShadow: 'var(--shadow-card)',
          }}
          data-testid="luxury-comp-matrix"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3" style={{ borderColor: 'var(--border-subtle)' }}>
            <div>
              <div className="font-mono-tabular text-[10px] font-bold tracking-[0.14em] uppercase" style={{ color: 'var(--accent)' }}>
                {isVi ? 'BẢNG ĐỐI CHIẾU 5 SIÊU DỰ ÁN BÁN ĐẢO THỦ THIÊM' : '5-PROJECT THU THIEM LUXURY COMPARABLE BENCHMARK'}
              </div>
              <h3 className="font-display mt-0.5 text-xl font-semibold" style={{ color: 'var(--text-heading)' }}>
                {isVi
                  ? 'The Kinetix vs Empire City · The Metropole · Zeit River · Lotte Eco Smart'
                  : 'The Kinetix vs Empire City · The Metropole · Zeit River · Lotte Eco Smart'}
              </h3>
            </div>

            <div className="font-mono-tabular text-xs font-semibold" style={{ color: 'var(--status-available)' }}>
              {isVi ? 'Alpha 10N vs Tiền Gửi NH:' : '10Y Property Alpha vs Bank:'}{' '}
              +{formatCurrency(benchmark.propertyAlphaVsBankVnd, currency, lang, { compact: true })}
            </div>
          </div>

          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left text-xs">
              <thead>
                <tr className="font-mono-tabular border-b text-[9.5px] uppercase" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                  <th className="py-2 pr-3">{isVi ? 'Dự Án' : 'Development'}</th>
                  <th className="py-2 px-2 text-right">{isVi ? 'Đơn Giá / m²' : 'Price / m²'}</th>
                  <th className="py-2 px-2 text-right">{isVi ? 'Lợi Suất Ròng' : 'Net Yield'}</th>
                  <th className="py-2 px-2 text-right">5Y CAGR</th>
                  <th className="py-2 px-2 text-right">{isVi ? 'Mặt Sông' : 'Riverfront'}</th>
                  <th className="py-2 px-2 text-right">{isVi ? 'Cách Âm' : 'Glazing'}</th>
                  <th className="py-2 pl-3">{isVi ? 'Lợi Thế Cốt Lõi' : 'Core Architectural Edge'}</th>
                </tr>
              </thead>
              <tbody>
                {THU_THIEM_LUXURY_COMPS.map((proj) => (
                  <tr
                    key={proj.id}
                    className="editorial-table-row border-b"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      backgroundColor: proj.isKinetix ? 'var(--accent-soft)' : 'transparent',
                    }}
                  >
                    <td className="py-2.5 pr-3">
                      <div className="flex items-center gap-2 font-bold" style={{ color: 'var(--text-heading)' }}>
                        <span>{proj.name}</span>
                        {proj.isKinetix && (
                          <span className="font-mono-tabular rounded-sm px-1.5 py-0.5 text-[8.5px] font-bold uppercase" style={{ backgroundColor: 'var(--cta-bg)', color: 'var(--cta-ink)' }}>
                            FLAGSHIP
                          </span>
                        )}
                      </div>
                      <div className="text-[10.5px]" style={{ color: 'var(--text-muted)' }}>
                        {proj.developer}
                      </div>
                    </td>
                    <td className="font-mono-tabular py-2.5 px-2 text-right font-bold" style={{ color: 'var(--text-heading)' }}>
                      {formatPricePerSqm(proj.pricePerSqmVnd, 1, currency, lang)}
                    </td>
                    <td className="font-mono-tabular py-2.5 px-2 text-right font-bold" style={{ color: 'var(--status-available)' }}>
                      {proj.netRentalYieldPct.toFixed(1)}%
                    </td>
                    <td className="font-mono-tabular py-2.5 px-2 text-right font-semibold" style={{ color: 'var(--accent)' }}>
                      +{proj.fiveYearCagrPct.toFixed(1)}%
                    </td>
                    <td className="font-mono-tabular py-2.5 px-2 text-right">{proj.riverFrontageM}m</td>
                    <td className="font-mono-tabular py-2.5 px-2 text-right font-bold">{proj.glazingAcousticDb} dB</td>
                    <td className="py-2.5 pl-3 text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                      {isVi ? proj.keyEdgeVi : proj.keyEdgeEn}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
};
