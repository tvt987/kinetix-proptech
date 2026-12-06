import React, { useDeferredValue, useMemo, useRef, useState } from 'react';
import type {
  CurrencyCode,
  MeasurementPin,
  ResidenceUnit36,
  RoomPolygonSpec,
  SeasonId,
  StagingStyle,
} from '../types/studioContract';
import type { Language } from '../types/proptech';
import {
  STAGING_STYLE_PROFILES,
  computeFloorplanSunSimulation,
  computeStagingFitOutBom,
  createMeasurementPin,
  formatMeasurementLength,
} from '../engines/floorplanCadEngine';
import { formatCurrency } from '../engines/currencyEngine';
import { formatHourToClock } from '../engines/solarPathEngine';

export interface FloorplanStudioProps {
  unit: ResidenceUnit36;
  activeStagingStyle: StagingStyle;
  activeFloorplanRoomId: string | null;
  measurementPins: readonly MeasurementPin[];
  timeOfDayHours: number;
  season: SeasonId;
  currency: CurrencyCode;
  lang: Language;
  onChangeStagingStyle: (style: StagingStyle) => void;
  onFocusRoom: (roomId: string | null) => void;
  onAddMeasurementPin: (pin: MeasurementPin) => void;
  onClearMeasurements: () => void;
  onChangeTime: (hours: number) => void;
  onChangeSeason: (season: SeasonId) => void;
  onLaunch3DCutaway: (floor: number) => void;
}

const STAGING_ORDER: readonly StagingStyle[] = [
  'quiet-luxury',
  'japandi',
  'modernist',
  'bespoke-penthouse',
];

const SEASONS: Array<{ id: SeasonId; en: string; vi: string }> = [
  { id: 'vernal', en: 'Mar 20 Equinox', vi: '20/03 Xuân Phân' },
  { id: 'summer', en: 'Jun 21 Summer', vi: '21/06 Hạ Chí' },
  { id: 'autumnal', en: 'Sep 22 Autumn', vi: '22/09 Thu Phân' },
  { id: 'winter', en: 'Dec 21 Winter', vi: '21/12 Đông Chí' },
];

function roomCentroid(poly: readonly [number, number][]): [number, number] {
  let sx = 0;
  let sy = 0;
  for (const [x, y] of poly) {
    sx += x;
    sy += y;
  }
  return [sx / poly.length, sy / poly.length];
}

function roomBox(poly: readonly [number, number][]): { x: number; y: number; w: number; h: number } {
  const xs = poly.map((p) => p[0]);
  const ys = poly.map((p) => p[1]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

export const FloorplanStudio: React.FC<FloorplanStudioProps> = React.memo(({
  unit,
  activeStagingStyle,
  activeFloorplanRoomId,
  measurementPins,
  timeOfDayHours,
  season,
  currency,
  lang,
  onChangeStagingStyle,
  onFocusRoom,
  onAddMeasurementPin,
  onClearMeasurements,
  onChangeTime,
  onChangeSeason,
  onLaunch3DCutaway,
}) => {
  const isVi = lang === 'vi';
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [rulerActive, setRulerActive] = useState(false);
  const [lengthUnit, setLengthUnit] = useState<'m' | 'ft'>('m');
  const [draftStartM, setDraftStartM] = useState<[number, number] | null>(null);
  const [draftHoverM, setDraftHoverM] = useState<[number, number] | null>(null);
  const deferredHours = useDeferredValue(timeOfDayHours);

  const styleProfile = STAGING_STYLE_PROFILES[activeStagingStyle];
  const bom = useMemo(
    () => computeStagingFitOutBom(unit, activeStagingStyle),
    [unit, activeStagingStyle]
  );
  const sunSim = useMemo(
    () => computeFloorplanSunSimulation(unit, deferredHours, season),
    [unit, deferredHours, season]
  );

  const [fpW, fpD] = unit.footprintM;
  const padX = 48;
  const padY = 44;
  const svgW = 640;
  const svgH = 480;
  const scale = Math.min((svgW - padX * 2) / fpW, (svgH - padY * 2) / fpD);
  const originX = (svgW - fpW * scale) / 2;
  const originY = (svgH - fpD * scale) / 2;

  const toSvg = (pt: readonly [number, number]): [number, number] => [
    originX + pt[0] * scale,
    originY + pt[1] * scale,
  ];

  const clientToMeters = (clientX: number, clientY: number): [number, number] | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const vx = ((clientX - rect.left) / rect.width) * svgW;
    const vy = ((clientY - rect.top) / rect.height) * svgH;
    const mx = Math.min(fpW, Math.max(0, (vx - originX) / scale));
    const my = Math.min(fpD, Math.max(0, (vy - originY) / scale));
    return [Number(mx.toFixed(2)), Number(my.toFixed(2))];
  };

  const handleSvgPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!rulerActive) return;
    const pt = clientToMeters(e.clientX, e.clientY);
    if (!pt) return;
    if (!draftStartM) {
      setDraftStartM(pt);
      setDraftHoverM(pt);
    } else {
      const pin = createMeasurementPin(draftStartM, pt);
      if (pin.lengthM >= 0.2) {
        onAddMeasurementPin(pin);
      }
      setDraftStartM(null);
      setDraftHoverM(null);
    }
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!rulerActive || !draftStartM) return;
    const pt = clientToMeters(e.clientX, e.clientY);
    if (pt) setDraftHoverM(pt);
  };

  const handleAddSalonSpanPreset = () => {
    const living = unit.rooms.find((r) => r.zone === 'living') ?? unit.rooms[0];
    const b = roomBox(living.polygonM);
    onAddMeasurementPin(
      createMeasurementPin(
        [b.x + 0.15, b.y + b.h * 0.5],
        [b.x + b.w - 0.15, b.y + b.h * 0.5],
        `pin-salon-${unit.id}-${measurementPins.length + 1}`
      )
    );
  };

  const totalRoomsArea = useMemo(
    () => Number(unit.rooms.reduce((s, r) => s + r.areaSqm, 0).toFixed(2)),
    [unit.rooms]
  );

  const renderFurniture = (room: RoomPolygonSpec) => {
    const b = roomBox(room.polygonM);
    const [sx, sy] = toSvg([b.x, b.y]);
    const sw = b.w * scale;
    const sh = b.h * scale;
    const fill = styleProfile.furnitureHex;

    if (room.zone === 'living') {
      return (
        <g opacity={0.55} pointerEvents="none">
          <rect x={sx + sw * 0.16} y={sy + sh * 0.28} width={sw * 0.62} height={sh * 0.16} rx={2} fill={fill} />
          <rect x={sx + sw * 0.28} y={sy + sh * 0.52} width={sw * 0.36} height={sh * 0.14} rx={1} fill={styleProfile.accentHex} fillOpacity={0.5} />
          <circle cx={sx + sw * 0.78} cy={sy + sh * 0.74} r={Math.min(sw, sh) * 0.1} fill={fill} />
        </g>
      );
    }
    if (room.zone === 'bedroom') {
      return (
        <g opacity={0.52} pointerEvents="none">
          <rect x={sx + sw * 0.22} y={sy + sh * 0.2} width={sw * 0.56} height={sh * 0.46} rx={2} fill={fill} />
          <rect x={sx + sw * 0.26} y={sy + sh * 0.22} width={sw * 0.22} height={sh * 0.1} rx={1} fill="#FFFFFF" fillOpacity={0.65} />
          <rect x={sx + sw * 0.52} y={sy + sh * 0.22} width={sw * 0.22} height={sh * 0.1} rx={1} fill="#FFFFFF" fillOpacity={0.65} />
        </g>
      );
    }
    if (room.zone === 'kitchen') {
      return (
        <g opacity={0.58} pointerEvents="none">
          <rect x={sx + sw * 0.1} y={sy + sh * 0.14} width={sw * 0.8} height={sh * 0.22} fill={fill} />
          <rect x={sx + sw * 0.22} y={sy + sh * 0.54} width={sw * 0.56} height={sh * 0.24} rx={1} fill={styleProfile.accentHex} fillOpacity={0.48} />
        </g>
      );
    }
    if (room.zone === 'bath') {
      return (
        <g opacity={0.5} pointerEvents="none">
          <rect x={sx + sw * 0.16} y={sy + sh * 0.2} width={sw * 0.68} height={sh * 0.36} rx={6} fill={fill} />
        </g>
      );
    }
    return null;
  };

  return (
    <section
      id="floorplan-studio"
      className="no-print scroll-mt-16 border-b py-12"
      style={{
        backgroundColor: 'var(--bg-secondary)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b pb-5" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="min-w-0">
            <div className="font-mono-tabular text-[10px] font-semibold tracking-[0.2em] uppercase" style={{ color: 'var(--accent)' }}>
              {isVi
                ? 'STUDIO 02 · MẶT BẰNG CAD 2D/3D, THƯỚC ĐO LASER, 4 PHONG CÁCH NỘI THẤT & BÓNG NẮNG'
                : 'STUDIO 02 · INTERACTIVE 2D/3D CAD FLOORPLAN, RULER, 4 STAGING STYLES & SUN SHADOWS'}
            </div>
            <h2 className="font-display mt-1 text-2xl font-semibold sm:text-3xl" style={{ color: 'var(--text-heading)' }}>
              {unit.code} — {isVi ? unit.nameVi : unit.nameEn}{' '}
              <span className="font-mono-tabular text-base font-medium" style={{ color: 'var(--accent)' }}>
                ({unit.areaSqm.toFixed(2)} m²)
              </span>
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="btn-launch-3d-cutaway"
              onClick={() => onLaunch3DCutaway(unit.floor)}
              className="font-mono-tabular cursor-pointer rounded-sm px-3.5 py-2 text-[10.5px] font-bold tracking-[0.08em] uppercase"
              style={{ backgroundColor: 'var(--cta-bg)', color: 'var(--cta-ink)' }}
            >
              {isVi
                ? `Mở Mặt Cắt 3D Tầng F${unit.floor}`
                : `Open 3D Cutaway Floor F${unit.floor}`}
            </button>
          </div>
        </div>

        {/* Main 12-Col Grid: CAD Canvas (7 cols) + Staging BOM & Sun Telemetry (5 cols) */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* LEFT: Interactive Vector CAD Canvas + Toolbar */}
          <div
            className="min-w-0 rounded-sm border p-4 lg:col-span-7"
            style={{
              backgroundColor: 'var(--bg-primary)',
              borderColor: 'var(--border-subtle)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            {/* CAD Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  data-testid="cad-ruler-toggle"
                  onClick={() => {
                    setRulerActive((p) => !p);
                    setDraftStartM(null);
                    setDraftHoverM(null);
                  }}
                  className="font-mono-tabular cursor-pointer rounded-sm border px-2.5 py-1 text-[10px] font-bold uppercase"
                  style={{
                    borderColor: rulerActive ? 'var(--accent)' : 'var(--border-navy)',
                    backgroundColor: rulerActive ? 'var(--accent)' : 'transparent',
                    color: rulerActive ? 'var(--accent-ink)' : 'var(--text-heading)',
                  }}
                >
                  {rulerActive
                    ? isVi ? 'Thước Đo ĐANG BẬT (Nhấp 2 Điểm)' : 'Ruler ACTIVE (Click 2 Pts)'
                    : isVi ? 'Thước Đo 2 Điểm' : '2-Point Ruler'}
                </button>

                <button
                  type="button"
                  data-testid="cad-preset-span-btn"
                  onClick={handleAddSalonSpanPreset}
                  className="font-mono-tabular cursor-pointer rounded-sm border px-2.5 py-1 text-[10px] font-semibold uppercase"
                  style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
                >
                  {isVi ? '+ Đo Nhịp Phòng Khách' : '+ Measure Salon Span'}
                </button>

                <div className="inline-flex rounded-sm border p-0.5" style={{ borderColor: 'var(--border-subtle)' }}>
                  {(['m', 'ft'] as const).map((u) => (
                    <button
                      key={u}
                      type="button"
                      onClick={() => setLengthUnit(u)}
                      className="font-mono-tabular cursor-pointer rounded-sm px-2 py-0.5 text-[10px] font-semibold uppercase"
                      style={{
                        backgroundColor: lengthUnit === u ? 'var(--cta-bg)' : 'transparent',
                        color: lengthUnit === u ? 'var(--cta-ink)' : 'var(--text-muted)',
                      }}
                    >
                      {u}
                    </button>
                  ))}
                </div>

                {measurementPins.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearMeasurements}
                    className="font-mono-tabular cursor-pointer rounded-sm border px-2 py-1 text-[10px] font-semibold uppercase"
                    style={{ borderColor: 'var(--status-sold-border)', color: 'var(--status-sold)' }}
                  >
                    {isVi ? `Xóa (${measurementPins.length})` : `Clear (${measurementPins.length})`}
                  </button>
                )}
              </div>

              <span className="font-mono-tabular text-[10px]" style={{ color: 'var(--text-muted)' }}>
                {fpW.toFixed(2)}m × {fpD.toFixed(2)}m · {isVi ? 'Tổng phòng' : 'Sum'}: {totalRoomsArea.toFixed(2)} m²
              </span>
            </div>

            {/* Interactive SVG CAD Floorplan with Wall-Clipped Sun Projection */}
            <div className="architectural-grid relative mt-3 overflow-hidden rounded-sm border" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--blueprint-bg)' }}>
              <svg
                ref={svgRef}
                viewBox={`0 0 ${svgW} ${svgH}`}
                className={`block h-auto w-full select-none ${rulerActive ? 'cursor-crosshair' : 'cursor-pointer'}`}
                onPointerDown={handleSvgPointerDown}
                onPointerMove={handleSvgPointerMove}
                data-testid="cad-floorplan-svg"
                role="img"
                aria-label={`${unit.code} CAD architectural floorplan`}
              >
                {/* Exterior Dimension Lines */}
                <g stroke="var(--text-muted)" strokeWidth="0.9" opacity="0.75">
                  <line x1={originX} y1={originY - 18} x2={originX + fpW * scale} y2={originY - 18} />
                  <line x1={originX} y1={originY - 23} x2={originX} y2={originY - 13} />
                  <line x1={originX + fpW * scale} y1={originY - 23} x2={originX + fpW * scale} y2={originY - 13} />
                  <line x1={originX - 20} y1={originY} x2={originX - 20} y2={originY + fpD * scale} />
                  <line x1={originX - 25} y1={originY} x2={originX - 15} y2={originY} />
                  <line x1={originX - 25} y1={originY + fpD * scale} x2={originX - 15} y2={originY + fpD * scale} />
                </g>
                <text
                  x={originX + (fpW * scale) / 2}
                  y={originY - 24}
                  textAnchor="middle"
                  fill="var(--text-heading)"
                  fontSize="11"
                  fontFamily="var(--font-mono)"
                  fontWeight="600"
                >
                  {formatMeasurementLength(fpW, lengthUnit)}
                </text>
                <text
                  x={originX - 26}
                  y={originY + (fpD * scale) / 2}
                  textAnchor="middle"
                  fill="var(--text-heading)"
                  fontSize="11"
                  fontFamily="var(--font-mono)"
                  fontWeight="600"
                  transform={`rotate(-90 ${originX - 26} ${originY + (fpD * scale) / 2})`}
                >
                  {formatMeasurementLength(fpD, lengthUnit)}
                </text>

                {/* Room Polygons + Style Finishes + Furniture + Wall-Clipped Sun Projection */}
                {unit.rooms.map((room) => {
                  const ptsStr = room.polygonM.map((p) => toSvg(p).join(',')).join(' ');
                  const [cx, cy] = toSvg(roomCentroid(room.polygonM));
                  const isFocused = activeFloorplanRoomId === room.id;
                  const roomSun = sunSim.rooms.find((r) => r.roomId === room.id);
                  const fillBase = room.isBalcony
                    ? 'rgba(180, 138, 62, 0.16)'
                    : styleProfile.floorHex;

                  return (
                    <g
                      key={room.id}
                      onClick={() => {
                        if (!rulerActive) {
                          onFocusRoom(isFocused ? null : room.id);
                        }
                      }}
                    >
                      <polygon
                        points={ptsStr}
                        fill={fillBase}
                        stroke={isFocused ? 'var(--accent)' : styleProfile.wallHex}
                        strokeWidth={isFocused ? 3 : 1.8}
                      />

                      {/* Furniture Schematic Layer */}
                      {renderFurniture(room)}

                      {/* Live Wall-Clipped Sunlight Patch */}
                      {roomSun?.sunlitPolygonM && (
                        <polygon
                          points={roomSun.sunlitPolygonM.map((p) => toSvg(p).join(',')).join(' ')}
                          fill="rgba(245, 179, 53, 0.36)"
                          stroke="rgba(217, 119, 6, 0.65)"
                          strokeWidth="1"
                          pointerEvents="none"
                        />
                      )}

                      {/* Room Label & Exact Shoelace Area */}
                      <text
                        x={cx}
                        y={cy - 4}
                        textAnchor="middle"
                        fill={activeStagingStyle === 'bespoke-penthouse' && !room.isBalcony ? '#FAF8F4' : '#0F1D36'}
                        fontSize="10.5"
                        fontWeight="700"
                        fontFamily="var(--font-sans)"
                        pointerEvents="none"
                      >
                        {isVi ? room.nameVi : room.nameEn}
                      </text>
                      <text
                        x={cx}
                        y={cy + 10}
                        textAnchor="middle"
                        fill={activeStagingStyle === 'bespoke-penthouse' && !room.isBalcony ? '#E4BD6F' : '#475569'}
                        fontSize="9.5"
                        fontFamily="var(--font-mono)"
                        fontWeight="600"
                        pointerEvents="none"
                      >
                        {room.areaSqm.toFixed(1)} m² · {roomSun?.estimatedLux ?? 0} lux
                      </text>
                    </g>
                  );
                })}

                {/* Heavy Outer Structural Shell & Triple Low-E South Glazing Edge */}
                <rect
                  x={originX}
                  y={originY}
                  width={fpW * scale}
                  height={fpD * scale}
                  fill="none"
                  stroke={styleProfile.wallHex}
                  strokeWidth="3.2"
                  pointerEvents="none"
                />
                <line
                  x1={originX + 4}
                  y1={originY + fpD * scale}
                  x2={originX + fpW * scale - 4}
                  y2={originY + fpD * scale}
                  stroke="#0284C7"
                  strokeWidth="4.5"
                  strokeDasharray="10 3"
                  pointerEvents="none"
                />
                <text
                  x={originX + (fpW * scale) / 2}
                  y={originY + fpD * scale + 20}
                  textAnchor="middle"
                  fill="var(--accent)"
                  fontSize="10"
                  fontFamily="var(--font-mono)"
                  fontWeight="700"
                >
                  {isVi
                    ? `MẶT KÍNH LOW-E 44dB · HƯỚNG ${unit.azimuthDeg}° (${unit.facingLabelVi})`
                    : `44dB TRIPLE LOW-E GLAZING · AZIMUTH ${unit.azimuthDeg}° (${unit.facingLabelEn})`}
                </text>

                {/* Active Measurement Ruler Pins (Mirrored 1:1 into 3D Cutaway!) */}
                {measurementPins.map((pin) => {
                  const [x1, y1] = toSvg(pin.startM);
                  const [x2, y2] = toSvg(pin.endM);
                  const mx = (x1 + x2) / 2;
                  const my = (y1 + y2) / 2;
                  return (
                    <g key={pin.id} pointerEvents="none">
                      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#DC2626" strokeWidth="2.2" strokeDasharray="5 3" />
                      <circle cx={x1} cy={y1} r="4" fill="#DC2626" stroke="#FFFFFF" strokeWidth="1.5" />
                      <circle cx={x2} cy={y2} r="4" fill="#DC2626" stroke="#FFFFFF" strokeWidth="1.5" />
                      <rect x={mx - 34} y={my - 11} width="68" height="20" rx="2" fill="#0B1628" stroke="#E4BD6F" strokeWidth="1" />
                      <text x={mx} y={my + 3} textAnchor="middle" fill="#FAF8F4" fontSize="10" fontFamily="var(--font-mono)" fontWeight="700">
                        {formatMeasurementLength(pin.lengthM, lengthUnit)}
                      </text>
                    </g>
                  );
                })}

                {/* Live Draft Ruler Preview */}
                {draftStartM && draftHoverM && (() => {
                  const [x1, y1] = toSvg(draftStartM);
                  const [x2, y2] = toSvg(draftHoverM);
                  const len = Math.hypot(draftHoverM[0] - draftStartM[0], draftHoverM[1] - draftStartM[1]);
                  return (
                    <g pointerEvents="none">
                      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#F59E0B" strokeWidth="2" />
                      <circle cx={x1} cy={y1} r="4" fill="#F59E0B" />
                      <text x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 6} textAnchor="middle" fill="#B45309" fontSize="10.5" fontFamily="var(--font-mono)" fontWeight="700">
                        {formatMeasurementLength(len, lengthUnit)}
                      </text>
                    </g>
                  );
                })()}
              </svg>
            </div>

            {/* Synchronized Hourly & Seasonal Sun-Shadow Controls */}
            <div className="mt-4 rounded-sm border p-3" style={{ backgroundColor: 'var(--bg-secondary)', borderColor: 'var(--border-subtle)' }}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-mono-tabular text-[10px] font-bold tracking-[0.12em] uppercase" style={{ color: 'var(--accent)' }}>
                  {isVi
                    ? `ĐỒNG BỘ BÓNG NẮNG SÀI GÒN (10.77°N) · ${formatHourToClock(timeOfDayHours)}`
                    : `1:1 SAIGON SUN-SHADOW PROJECTION (10.77°N) · ${formatHourToClock(timeOfDayHours)}`}
                </div>
                <div className="font-mono-tabular text-[10.5px] font-semibold" style={{ color: 'var(--text-heading)' }}>
                  {isVi ? 'Độ Sâu Nắng' : 'Penetration'}: {sunSim.penetrationDepthM}m · HVAC: {sunSim.totalHvacCoolingKw} kW
                </div>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center gap-3">
                <input
                  type="range"
                  min={6.0}
                  max={21.0}
                  step={0.25}
                  value={timeOfDayHours}
                  onChange={(e) => onChangeTime(Number(e.target.value))}
                  aria-label="Sun shadow clock hour"
                  className="kinetix-slider max-w-xs flex-1"
                />
                <div className="flex flex-wrap items-center gap-1">
                  {SEASONS.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => onChangeSeason(s.id)}
                      className="font-mono-tabular cursor-pointer rounded-sm border px-2 py-0.5 text-[9.5px] font-semibold"
                      style={{
                        borderColor: season === s.id ? 'var(--accent)' : 'var(--border-subtle)',
                        backgroundColor: season === s.id ? 'var(--accent-soft)' : 'transparent',
                        color: season === s.id ? 'var(--text-heading)' : 'var(--text-muted)',
                      }}
                    >
                      {isVi ? s.vi : s.en}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT: 4 Staging Style Switcher + Itemized Fit-Out BOM + Per-Room Lux/HVAC Ledger */}
          <div className="flex min-w-0 flex-col gap-4 lg:col-span-5">
            {/* 4 Staging Style Selector */}
            <div
              className="rounded-sm border p-4"
              style={{
                backgroundColor: 'var(--bg-primary)',
                borderColor: 'var(--border-subtle)',
                boxShadow: 'var(--shadow-card)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="font-mono-tabular text-[10px] font-bold tracking-[0.14em] uppercase" style={{ color: 'var(--accent)' }}>
                  {isVi ? '4 GÓI NỘI THẤT ĐỒNG BỘ 3D & BẢNG TÀI CHÍNH' : '4 INTERIOR STAGING PACKAGES (3D + FINANCE SYNC)'}
                </div>
                <span className="font-mono-tabular text-[10px]" style={{ color: 'var(--text-muted)' }}>
                  {bom.leadTimeWeeks > 0 ? `${bom.leadTimeWeeks}w` : isVi ? 'Chuẩn Bàn Giao' : 'Base Spec'}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2">
                {STAGING_ORDER.map((sid) => {
                  const prof = STAGING_STYLE_PROFILES[sid];
                  const active = activeStagingStyle === sid;
                  const delta = Math.round(prof.costPerSqmVnd * unit.interiorAreaSqm);
                  return (
                    <button
                      key={sid}
                      type="button"
                      data-testid={`staging-style-${sid}`}
                      onClick={() => onChangeStagingStyle(sid)}
                      className="flex min-w-0 cursor-pointer flex-col rounded-sm border p-2.5 text-left transition-all"
                      style={{
                        borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                        backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-secondary)',
                        boxShadow: active ? '0 0 0 1px var(--accent)' : 'none',
                      }}
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="h-3 w-3 shrink-0 rounded-full border border-black/20" style={{ backgroundColor: prof.floorHex }} />
                        <span className="h-3 w-3 shrink-0 rounded-full border border-black/20" style={{ backgroundColor: prof.wallHex }} />
                        <span className="truncate text-xs font-bold" style={{ color: 'var(--text-heading)' }}>
                          {isVi ? prof.nameVi : prof.nameEn}
                        </span>
                      </div>
                      <div className="font-mono-tabular mt-1.5 text-[10.5px] font-semibold" style={{ color: delta === 0 ? 'var(--status-available)' : 'var(--accent)' }}>
                        {delta === 0
                          ? isVi ? 'Bao Gồm (+0 VNĐ)' : 'Included (+0)'
                          : `+${formatCurrency(delta, currency, lang, { compact: true })}`}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Itemized Fit-Out BOM Table */}
              <div className="mt-3 border-t pt-3" style={{ borderColor: 'var(--border-subtle)' }}>
                <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                  {isVi ? styleProfile.taglineVi : styleProfile.taglineEn}
                </div>
                <div className="mt-2 space-y-1.5">
                  {bom.items.map((item) => (
                    <div key={item.code} className="flex items-start justify-between gap-2 text-[11px]">
                      <div className="min-w-0">
                        <span className="font-mono-tabular font-bold" style={{ color: 'var(--accent)' }}>
                          {item.code}
                        </span>{' '}
                        <span className="font-semibold" style={{ color: 'var(--text-heading)' }}>
                          {isVi ? item.categoryVi : item.categoryEn}:
                        </span>{' '}
                        <span style={{ color: 'var(--text-secondary)' }}>
                          {isVi ? item.specVi : item.specEn}
                        </span>
                      </div>
                      <span className="font-mono-tabular shrink-0 font-semibold" style={{ color: 'var(--text-heading)' }}>
                        {item.amountVnd === 0
                          ? isVi ? 'Gồm' : 'Incl.'
                          : formatCurrency(item.amountVnd, currency, lang, { compact: true })}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="mt-2.5 flex items-center justify-between border-t pt-2 text-xs font-bold" style={{ borderColor: 'var(--border-subtle)' }}>
                  <span style={{ color: 'var(--text-heading)' }}>
                    {isVi ? 'Chênh Lệch Fit-Out (Cộng Vào Tài Chính)' : 'Fit-Out BOM Delta (Feeds Finance)'}
                  </span>
                  <span className="font-mono-tabular" style={{ color: 'var(--accent)' }} data-testid="staging-bom-total">
                    {formatCurrency(bom.totalFitOutDeltaVnd, currency, lang)}
                  </span>
                </div>
              </div>
            </div>

            {/* Per-Room Daylight Lux & HVAC Cooling Load Ledger */}
            <div
              className="rounded-sm border p-4"
              style={{
                backgroundColor: 'var(--bg-primary)',
                borderColor: 'var(--border-subtle)',
                boxShadow: 'var(--shadow-card)',
              }}
            >
              <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: 'var(--border-subtle)' }}>
                <span className="font-mono-tabular text-[10px] font-bold tracking-[0.12em] uppercase" style={{ color: 'var(--accent)' }}>
                  {isVi ? 'CHIẾU SÁNG TỰ NHIÊN & TẢI LẠNH TỪNG PHÒNG' : 'PER-ROOM LUX & SENSIBLE HVAC LOAD'}
                </span>
                <span className="font-mono-tabular text-[10px] font-bold" style={{ color: 'var(--text-heading)' }}>
                  Σ {sunSim.totalHvacCoolingKw} kW
                </span>
              </div>

              <div className="mt-2 max-h-56 space-y-1 overflow-y-auto">
                {sunSim.rooms.map((r) => {
                  const focused = activeFloorplanRoomId === r.roomId;
                  return (
                    <button
                      key={r.roomId}
                      type="button"
                      onClick={() => onFocusRoom(focused ? null : r.roomId)}
                      className="grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_64px_56px_54px] items-center gap-2 rounded-sm px-2 py-1 text-left text-[11px] transition-colors"
                      style={{
                        backgroundColor: focused ? 'var(--accent-soft)' : 'transparent',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <span className="truncate font-semibold">{isVi ? r.nameVi : r.nameEn}</span>
                      <span className="font-mono-tabular text-right" style={{ color: 'var(--accent)' }}>
                        {r.estimatedLux} lux
                      </span>
                      <span className="font-mono-tabular text-right" style={{ color: 'var(--text-secondary)' }}>
                        {r.sunlitFractionPct}% sun
                      </span>
                      <span className="font-mono-tabular text-right font-semibold" style={{ color: 'var(--text-heading)' }}>
                        {r.hvacCoolingLoadKw.toFixed(2)} kW
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
});
