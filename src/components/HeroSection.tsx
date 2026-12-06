import React, { Suspense, lazy, startTransition, useDeferredValue, useEffect, useMemo, useState } from 'react';
import type {
  CameraMode,
  KinetixStudioState,
  MeasurementPin,
  OverlayMode,
  ResidenceUnit36,
  SeasonId,
  SightlineLandmarkId,
} from '../types/studioContract';
import { formatCurrency, formatPricePerSqm } from '../engines/currencyEngine';
import { computeUnitMicroclimate } from '../engines/microclimateEngine';
import { probeAllLandmarksForUnit } from '../engines/sightlineEngine';
import { getEffectiveStatus36 } from '../engines/residenceFilterCore';
import { formatHourToClock } from '../engines/solarPathEngine';
import {
  BlueprintIcon,
  BookmarkIcon,
  CalculatorIcon,
  CompareIcon,
  CompassIcon,
  ShieldCheckIcon,
} from './Icons';

const SaigonSkyTower3DStage = lazy(() =>
  import('./SaigonSkyTower3DStage').then((m) => ({ default: m.SaigonSkyTower3DStage }))
);

export interface HeroSectionProps {
  state: KinetixStudioState;
  residences: readonly ResidenceUnit36[];
  selectedUnit: ResidenceUnit36;
  shortlistIds: readonly string[];
  onSelectUnit: (unitId: string) => void;
  onHoverUnit: (unitId: string | null) => void;
  onChangeTime: (hours: number) => void;
  onChangeSeason: (season: SeasonId) => void;
  onChangeCameraMode: (mode: CameraMode) => void;
  onChangeCutawayFloor: (floor: number | null) => void;
  onChangeOverlayMode: (mode: OverlayMode) => void;
  onSelectLandmark: (landmarkId: SightlineLandmarkId) => void;
  onToggleSightlines: (show: boolean) => void;
  onAddMeasurementPin: (pin: MeasurementPin) => void;
  onClearMeasurements: () => void;
  onFocusRoom: (roomId: string | null) => void;
  onOpenFloorplan: () => void;
  onOpenFinance: () => void;
  onOpenSightlines: () => void;
  onOpenEscrow: (unitId: string) => void;
  onToggleCompare: (unitId: string) => void;
  onToggleShortlist: (unitId: string) => void;
}

const LIGHTING_PRESETS = [
  { id: 'dawn', hours: 6.0, labelEn: 'Dawn', labelVi: 'Bình Minh' },
  { id: 'azure', hours: 9.5, labelEn: 'Azure', labelVi: 'Sáng Xanh' },
  { id: 'noon', hours: 12.5, labelEn: 'Noon', labelVi: 'Trưa' },
  { id: 'golden', hours: 17.25, labelEn: 'Golden', labelVi: 'Hoàng Hôn' },
  { id: 'night', hours: 20.5, labelEn: 'Night', labelVi: 'Đêm Q.1' },
] as const;

const CAMERA_PRESETS: Array<{ id: CameraMode; labelEn: string; labelVi: string }> = [
  { id: 'aerial', labelEn: 'Aerial', labelVi: 'Toàn Cảnh' },
  { id: 'riverfront', labelEn: 'River', labelVi: 'Mặt Sông' },
  { id: 'balcony-pov', labelEn: 'Balcony POV', labelVi: 'Ban Công' },
  { id: 'cutaway', labelEn: 'Cutaway', labelVi: 'Mặt Cắt 3D' },
  { id: 'metro-corridor', labelEn: 'Metro', labelVi: 'Metro L1' },
  { id: 'night-skyline', labelEn: 'Skyline', labelVi: 'Đường Chân Trời' },
];

const OVERLAY_MODES: Array<{ id: OverlayMode; labelEn: string; labelVi: string }> = [
  { id: 'archviz-pure', labelEn: 'Pure ArchViz', labelVi: 'Kiến Trúc Gốc' },
  { id: 'availability-glow', labelEn: 'Availability', labelVi: 'Trạng Thái' },
  { id: 'yield-heat', labelEn: 'Yield Heat', labelVi: 'Lợi Suất' },
  { id: 'solar-gain', labelEn: 'Solar Gain', labelVi: 'Bức Xạ Nắng' },
];

function formatCountdownMs(remainingMs: number): string {
  const sec = Math.max(0, Math.floor(remainingMs / 1000));
  const hh = Math.floor(sec / 3600);
  const mm = Math.floor((sec % 3600) / 60);
  const ss = sec % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export const HeroSection: React.FC<HeroSectionProps> = React.memo(({
  state,
  residences,
  selectedUnit,
  shortlistIds,
  onSelectUnit,
  onHoverUnit,
  onChangeTime,
  onChangeSeason,
  onChangeCameraMode,
  onChangeCutawayFloor,
  onChangeOverlayMode,
  onSelectLandmark,
  onToggleSightlines,
  onAddMeasurementPin,
  onClearMeasurements,
  onFocusRoom,
  onOpenFloorplan,
  onOpenFinance,
  onOpenSightlines,
  onOpenEscrow,
  onToggleCompare,
  onToggleShortlist,
}) => {
  const [railCollapsed, setRailCollapsed] = useState(false);
  const [localTime, setLocalTime] = useState(state.timeOfDayHours);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const isVi = state.lang === 'vi';
  const deferredTime = useDeferredValue(state.timeOfDayHours);

  useEffect(() => {
    setLocalTime(state.timeOfDayHours);
  }, [state.timeOfDayHours]);

  const activeHold = state.reservedUnitIds[selectedUnit.id];
  const hasAnyActiveHold = Object.keys(state.reservedUnitIds).length > 0;

  useEffect(() => {
    if (!hasAnyActiveHold) return undefined;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [hasAnyActiveHold]);

  const effectiveStatus = getEffectiveStatus36(selectedUnit, state.reservedUnitIds, nowMs);
  const micro = useMemo(
    () => computeUnitMicroclimate(selectedUnit, deferredTime, state.season),
    [selectedUnit, deferredTime, state.season]
  );
  const sightlineSummary = useMemo(
    () => probeAllLandmarksForUnit(selectedUnit),
    [selectedUnit]
  );

  const isCompared = state.comparisonUnitIds.includes(selectedUnit.id);
  const isShortlisted = shortlistIds.includes(selectedUnit.id);
  const matchingCount = state.filteredUnitIds.size;

  const statusStyle =
    effectiveStatus === 'AVAILABLE'
      ? { bg: 'rgba(16, 185, 129, 0.2)', border: 'rgba(52, 211, 153, 0.55)', ink: '#6EE7B7', label: isVi ? 'CÒN TRỐNG' : 'AVAILABLE' }
      : effectiveStatus === 'RESERVED'
        ? { bg: 'rgba(245, 158, 11, 0.22)', border: 'rgba(251, 191, 36, 0.6)', ink: '#FCD34D', label: isVi ? 'KHÓA CỌC 72H' : 'ESCROW 72H' }
        : { bg: 'rgba(239, 68, 68, 0.22)', border: 'rgba(248, 113, 113, 0.55)', ink: '#FCA5A5', label: isVi ? 'ĐÃ BÁN' : 'SOLD' };

  const stepUnit = (delta: number) => {
    const idx = residences.findIndex((u) => u.id === selectedUnit.id);
    if (idx < 0) return;
    const nextIdx = (idx + delta + residences.length) % residences.length;
    startTransition(() => onSelectUnit(residences[nextIdx].id));
  };

  return (
    <section
      id="top"
      className="no-print relative w-full overflow-hidden border-b"
      style={{
        backgroundColor: '#091220',
        borderColor: 'var(--border-subtle)',
      }}
    >
      {/* FULL-BLEED PERSISTENT 3D ARCHVIZ HERO STAGE (>= 68% x >= 660px at 1440x900) */}
      <div
        className="relative h-[460px] w-full sm:h-[580px] lg:h-[calc(100vh-56px)] lg:min-h-[680px] lg:max-h-[844px]"
        data-testid="hero-3d-stage-shell"
      >
        <Suspense
          fallback={
            <div className="flex h-full w-full flex-col items-center justify-center bg-[#091220] text-[#E4BD6F]">
              <div className="font-mono-tabular text-xs font-semibold tracking-[0.22em] uppercase">
                {isVi
                  ? 'KHỞI TẠO SAIGON SKY-TOWER 3D v6.0 (IBL · GLSL WATER · 36 CĂN)...'
                  : 'INITIALIZING THE KINETIX THU THIEM 3D v6.0 (IBL · GLSL WATER · 36 UNITS)...'}
              </div>
            </div>
          }
        >
          <SaigonSkyTower3DStage
            state={state}
            residences={residences}
            onSelectUnit={onSelectUnit}
            onHoverUnit={onHoverUnit}
            onChangeTime={onChangeTime}
            onChangeSeason={onChangeSeason}
            onChangeCameraMode={onChangeCameraMode}
            onChangeCutawayFloor={onChangeCutawayFloor}
            onChangeOverlayMode={onChangeOverlayMode}
            onSelectLandmark={onSelectLandmark}
            onToggleSightlines={onToggleSightlines}
            onAddMeasurementPin={onAddMeasurementPin}
            onClearMeasurements={onClearMeasurements}
            onFocusRoom={onFocusRoom}
            onOpenFloorplan={onOpenFloorplan}
            onOpenEscrow={onOpenEscrow}
            onToggleCompare={onToggleCompare}
            onToggleShortlist={onToggleShortlist}
          />
        </Suspense>

        {/* Minimal Top-Left Architectural Watermark Pill (never blocks tower center) */}
        <div className="pointer-events-none absolute top-3 left-3 z-20 hidden max-w-[340px] flex-col gap-1 sm:flex">
          <div className="hud-glass pointer-events-auto inline-flex items-center gap-2 rounded-sm border px-2.5 py-1">
            <span className="h-1.5 w-1.5 rounded-full bg-[#34D399]" />
            <span className="font-mono-tabular text-[9.5px] font-semibold tracking-[0.14em] text-[#F8F5EE] uppercase">
              {isVi
                ? `THỦ THIÊM · ${matchingCount}/36 CĂN ĐANG LỌC · F04–F28`
                : `THU THIEM · ${matchingCount}/36 MATCHING · F04–F28`}
            </span>
          </div>
          {state.cutawayFloor !== null && (
            <div className="hud-glass pointer-events-auto inline-flex items-center gap-2 rounded-sm border px-2.5 py-1">
              <span className="font-mono-tabular text-[9.5px] font-semibold tracking-[0.12em] text-[#E4BD6F] uppercase">
                {isVi
                  ? `MẶT CẮT 3D TẦNG F${String(state.cutawayFloor).padStart(2, '0')} · ${state.activeStagingStyle.toUpperCase()}`
                  : `3D CUTAWAY F${String(state.cutawayFloor).padStart(2, '0')} · ${state.activeStagingStyle.toUpperCase()}`}
              </span>
              <button
                type="button"
                onClick={() => {
                  onChangeCutawayFloor(null);
                  onChangeCameraMode('aerial');
                }}
                className="font-mono-tabular cursor-pointer text-[9.5px] font-bold text-[#FCA5A5] underline"
              >
                {isVi ? 'ĐÓNG' : 'EXIT'}
              </button>
            </div>
          )}
        </div>

        {/* DESKTOP FLOATING COLLAPSIBLE RIGHT FROSTED-GLASS INSPECTOR RAIL (<= 320px) */}
        <aside
          aria-label={isVi ? 'Bảng thông số căn hộ đang chọn' : 'Selected Residence Inspector'}
          className={`hud-glass absolute top-3 right-3 z-20 hidden flex-col overflow-hidden rounded-sm border shadow-2xl transition-all duration-200 lg:flex ${
            railCollapsed ? 'w-11' : 'w-[312px]'
          }`}
          style={{ maxHeight: 'calc(100% - 76px)' }}
          data-testid="hero-inspector-rail"
        >
          {railCollapsed ? (
            <div className="flex flex-col items-center gap-2 py-2.5">
              <button
                type="button"
                onClick={() => setRailCollapsed(false)}
                aria-label="Expand Inspector Rail"
                className="font-mono-tabular flex h-8 w-8 cursor-pointer items-center justify-center rounded-sm border border-[#E4BD6F]/50 text-xs font-bold text-[#E4BD6F]"
              >
                &lt;
              </button>
              <span
                className="font-mono-tabular text-[10px] font-bold tracking-[0.18em] text-[#F8F5EE]"
                style={{ writingMode: 'vertical-rl' }}
              >
                {selectedUnit.code}
              </span>
            </div>
          ) : (
            <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-3">
              {/* Inspector Header */}
              <div className="flex items-start justify-between gap-2 border-b border-white/12 pb-2.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="font-mono-tabular text-xs font-bold tracking-[0.12em] text-[#E4BD6F]"
                      data-testid="inspector-unit-code"
                    >
                      {selectedUnit.code}
                    </span>
                    <span
                      className="font-mono-tabular rounded-sm border px-1.5 py-0.5 text-[8.5px] font-bold tracking-[0.1em] uppercase"
                      style={{
                        backgroundColor: statusStyle.bg,
                        borderColor: statusStyle.border,
                        color: statusStyle.ink,
                      }}
                      data-testid="inspector-unit-status"
                    >
                      {statusStyle.label}
                    </span>
                  </div>
                  <h1 className="font-display mt-0.5 text-[15.5px] leading-snug font-semibold text-[#FAF8F4]">
                    {isVi ? selectedUnit.nameVi : selectedUnit.nameEn}
                  </h1>
                  <p className="font-mono-tabular mt-0.5 text-[9.5px] leading-tight text-[#CBD5E1]">
                    {isVi
                      ? `Tầng ${selectedUnit.floor} · ${selectedUnit.elevationM}m · ${selectedUnit.tierLabelVi}`
                      : `Floor ${selectedUnit.floor} · ${selectedUnit.elevationM}m · ${selectedUnit.tierLabelEn}`}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => stepUnit(-1)}
                    aria-label="Previous residence"
                    className="font-mono-tabular flex h-6 w-6 cursor-pointer items-center justify-center rounded-sm border border-white/20 text-[11px] text-[#F8F5EE] hover:border-[#E4BD6F]"
                  >
                    &lt;
                  </button>
                  <button
                    type="button"
                    onClick={() => stepUnit(1)}
                    aria-label="Next residence"
                    className="font-mono-tabular flex h-6 w-6 cursor-pointer items-center justify-center rounded-sm border border-white/20 text-[11px] text-[#F8F5EE] hover:border-[#E4BD6F]"
                  >
                    &gt;
                  </button>
                  <button
                    type="button"
                    onClick={() => setRailCollapsed(true)}
                    aria-label="Collapse Inspector Rail"
                    className="font-mono-tabular flex h-6 w-6 cursor-pointer items-center justify-center rounded-sm border border-white/20 text-[10px] text-[#CBD5E1] hover:border-[#E4BD6F]"
                  >
                    -
                  </button>
                </div>
              </div>

              {/* Active 72h Escrow Countdown Banner */}
              {activeHold && activeHold.expiresAtMs > nowMs && (
                <div
                  className="mt-2 rounded-sm border px-2.5 py-1.5"
                  style={{
                    borderColor: 'rgba(251, 191, 36, 0.55)',
                    backgroundColor: 'rgba(245, 158, 11, 0.16)',
                  }}
                  data-testid="inspector-escrow-countdown"
                >
                  <div className="flex items-center justify-between text-[9.5px] font-semibold text-[#FDE68A]">
                    <span className="font-mono-tabular">{activeHold.holdId}</span>
                    <span className="font-mono-tabular">
                      {formatCountdownMs(activeHold.expiresAtMs - nowMs)}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[9.5px] text-[#FEF3C7]">
                    {isVi
                      ? `Đang giữ chỗ độc quyền (${activeHold.clientMask})`
                      : `Exclusive 72h Hold (${activeHold.clientMask})`}
                  </div>
                </div>
              )}

              {/* Price, Area, Yield Core Ledger */}
              <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                <div className="rounded-sm border border-white/12 bg-white/5 p-2">
                  <div className="font-mono-tabular text-[9px] tracking-[0.12em] text-[#CBD5E1] uppercase">
                    {isVi ? 'Giá Niêm Yết' : 'List Price'}
                  </div>
                  <div
                    className="font-mono-tabular mt-0.5 text-sm font-bold text-[#FAF8F4]"
                    data-testid="inspector-price"
                  >
                    {formatCurrency(selectedUnit.priceVnd, state.currency, state.lang, { compact: true })}
                  </div>
                  <div className="font-mono-tabular text-[9.5px] text-[#E4BD6F]">
                    {formatPricePerSqm(selectedUnit.priceVnd, selectedUnit.areaSqm, state.currency, state.lang)}
                  </div>
                </div>

                <div className="rounded-sm border border-white/12 bg-white/5 p-2">
                  <div className="font-mono-tabular text-[9px] tracking-[0.12em] text-[#CBD5E1] uppercase">
                    {isVi ? 'Diện Tích & Lợi Suất' : 'NSA & Net Yield'}
                  </div>
                  <div className="font-mono-tabular mt-0.5 text-sm font-bold text-[#FAF8F4]">
                    {selectedUnit.areaSqm.toFixed(1)} m²
                  </div>
                  <div className="font-mono-tabular text-[9.5px] text-[#6EE7B7]">
                    {selectedUnit.netYieldPct.toFixed(2)}% {isVi ? 'ròng/năm' : 'net p.a.'}
                  </div>
                </div>
              </div>

              {/* 3 Live Physical Microclimate & Sightline Telemetry Pills */}
              <div className="mt-2 grid grid-cols-3 gap-1.5" data-testid="inspector-microclimate">
                <div className="rounded-sm border border-white/12 bg-white/5 px-2 py-1.5">
                  <div className="font-mono-tabular text-[8.5px] text-[#CBD5E1] uppercase">
                    {isVi ? 'Cách Âm' : 'Acoustic'}
                  </div>
                  <div className="font-mono-tabular mt-0.5 text-xs font-bold text-[#FAF8F4]">
                    {micro.interiorAcousticDb} dB
                  </div>
                  <div className="font-mono-tabular text-[8.5px] text-[#94A3B8]">
                    {micro.exteriorAcousticDb} ext
                  </div>
                </div>

                <div className="rounded-sm border border-white/12 bg-white/5 px-2 py-1.5">
                  <div className="font-mono-tabular text-[8.5px] text-[#CBD5E1] uppercase">
                    {isVi ? 'Gió Sông' : 'Wind'}
                  </div>
                  <div className="font-mono-tabular mt-0.5 text-xs font-bold text-[#FAF8F4]">
                    {micro.windSpeedMs} m/s
                  </div>
                  <div className="font-mono-tabular text-[8.5px] text-[#94A3B8]">
                    PM {micro.pm25UgM3}
                  </div>
                </div>

                <div className="rounded-sm border border-white/12 bg-white/5 px-2 py-1.5">
                  <div className="font-mono-tabular text-[8.5px] text-[#CBD5E1] uppercase">
                    {isVi ? 'Tầm Nhìn' : 'Sightline'}
                  </div>
                  <div className="font-mono-tabular mt-0.5 text-xs font-bold text-[#6EE7B7]">
                    {sightlineSummary.overallClearancePct}%
                  </div>
                  <div className="font-mono-tabular text-[8.5px] text-[#94A3B8]">
                    {sightlineSummary.clearCount}/4 CLEAR
                  </div>
                </div>
              </div>

              {/* Orientation & Feng Shui Summary */}
              <div className="mt-2 rounded-sm border border-white/10 bg-white/4 px-2.5 py-1.5 text-[10px] text-[#E2E8F0]">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-medium">
                    {isVi ? selectedUnit.facingLabelVi : selectedUnit.facingLabelEn}
                  </span>
                  <span className="font-mono-tabular shrink-0 text-[#E4BD6F]">
                    {selectedUnit.azimuthDeg}°
                  </span>
                </div>
                <div className="mt-0.5 flex items-center justify-between text-[9.5px] text-[#CBD5E1]">
                  <span>{isVi ? selectedUnit.fengShuiLabelVi : selectedUnit.fengShuiLabelEn}</span>
                  <span>
                    {selectedUnit.interiorAreaSqm.toFixed(0)} + {selectedUnit.terraceSqm.toFixed(0)} m²
                  </span>
                </div>
              </div>

              {/* Direct Studio Action Buttons */}
              <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={onOpenFloorplan}
                  data-testid="inspector-btn-floorplan"
                  className="flex cursor-pointer items-center justify-center gap-1.5 rounded-sm border border-[#E4BD6F]/45 bg-[#E4BD6F]/14 px-2 py-1.5 text-[10px] font-semibold tracking-[0.06em] text-[#FAF8F4] uppercase transition-colors hover:bg-[#E4BD6F]/25"
                >
                  <BlueprintIcon className="h-3.5 w-3.5 text-[#E4BD6F]" />
                  <span>{isVi ? 'CAD & Nội Thất' : 'CAD & Staging'}</span>
                </button>

                <button
                  type="button"
                  onClick={onOpenSightlines}
                  data-testid="inspector-btn-sightlines"
                  className="flex cursor-pointer items-center justify-center gap-1.5 rounded-sm border border-white/20 bg-white/6 px-2 py-1.5 text-[10px] font-semibold tracking-[0.06em] text-[#FAF8F4] uppercase transition-colors hover:border-[#E4BD6F]"
                >
                  <CompassIcon className="h-3.5 w-3.5 text-[#E4BD6F]" />
                  <span>{isVi ? 'Ban Công POV' : 'Balcony POV'}</span>
                </button>

                <button
                  type="button"
                  onClick={onOpenFinance}
                  data-testid="inspector-btn-finance"
                  className="flex cursor-pointer items-center justify-center gap-1.5 rounded-sm border border-white/20 bg-white/6 px-2 py-1.5 text-[10px] font-semibold tracking-[0.06em] text-[#FAF8F4] uppercase transition-colors hover:border-[#E4BD6F]"
                >
                  <CalculatorIcon className="h-3.5 w-3.5 text-[#E4BD6F]" />
                  <span>{isVi ? '5 NH & IRR' : '5-Bank IRR'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenEscrow(selectedUnit.id)}
                  data-testid="inspector-btn-escrow"
                  className="flex cursor-pointer items-center justify-center gap-1.5 rounded-sm border border-[#E4BD6F] bg-[#E4BD6F] px-2 py-1.5 text-[10px] font-bold tracking-[0.06em] text-[#0B1628] uppercase transition-colors hover:bg-[#EED08B]"
                >
                  <ShieldCheckIcon className="h-3.5 w-3.5" />
                  <span>{isVi ? 'Khóa Cọc 409' : 'Escrow 409'}</span>
                </button>
              </div>

              {/* Secondary Compare & Shortlist Strip */}
              <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => onToggleCompare(selectedUnit.id)}
                  className="flex cursor-pointer items-center justify-center gap-1 rounded-sm border border-white/15 py-1 text-[9.5px] font-semibold text-[#E2E8F0] uppercase hover:border-[#E4BD6F]"
                >
                  <CompareIcon className="h-3 w-3 text-[#E4BD6F]" />
                  <span>
                    {isCompared
                      ? isVi
                        ? 'Đang So Sánh'
                        : 'Comparing'
                      : isVi
                        ? '+ So Sánh 3D'
                        : '+ Compare 3D'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onToggleShortlist(selectedUnit.id)}
                  className="flex cursor-pointer items-center justify-center gap-1 rounded-sm border border-white/15 py-1 text-[9.5px] font-semibold text-[#E2E8F0] uppercase hover:border-[#E4BD6F]"
                >
                  <BookmarkIcon className="h-3 w-3 text-[#E4BD6F]" filled={isShortlisted} />
                  <span>
                    {isShortlisted
                      ? isVi
                        ? 'Đã Lưu Kho'
                        : 'In Vault'
                      : isVi
                        ? 'Lưu Kho VIP'
                        : 'Save Vault'}
                  </span>
                </button>
              </div>
            </div>
          )}
        </aside>

        {/* SLIM FLOATING BOTTOM DIURNAL / CAMERA / CUTAWAY / OVERLAY COMMAND DOCK (<= 54px on desktop) */}
        <div
          className="hud-glass absolute right-3 bottom-2.5 left-3 z-20 hidden h-[52px] items-center justify-between gap-2 rounded-sm border px-3 shadow-xl lg:flex"
          data-testid="hero-command-dock"
        >
          {/* Diurnal Time Scrubber + 4 Lighting Presets */}
          <div className="flex min-w-0 items-center gap-2">
            <span
              className="font-mono-tabular w-11 shrink-0 text-[11px] font-bold text-[#E4BD6F]"
              data-testid="dock-clock-label"
            >
              {formatHourToClock(localTime)}
            </span>
            <input
              type="range"
              min={5.5}
              max={22.0}
              step={0.25}
              value={localTime}
              onChange={(e) => {
                const next = Number(e.target.value);
                setLocalTime(next);
                startTransition(() => onChangeTime(next));
              }}
              aria-label={isVi ? 'Thanh thời gian trong ngày' : 'Diurnal Time of Day'}
              data-testid="dock-time-slider"
              className="kinetix-slider w-24 xl:w-32"
            />
            <div className="flex items-center gap-1">
              {LIGHTING_PRESETS.map((p) => {
                const active = Math.abs(state.timeOfDayHours - p.hours) < 0.35;
                return (
                  <button
                    key={p.id}
                    type="button"
                    data-testid={`lighting-preset-${p.id}`}
                    onClick={() => {
                      startTransition(() => {
                        onChangeTime(p.hours);
                        if (p.id === 'night') {
                          onChangeCameraMode('night-skyline');
                        }
                      });
                    }}
                    className="font-mono-tabular cursor-pointer whitespace-nowrap rounded-sm border px-2 py-0.5 text-[9.5px] font-semibold transition-colors"
                    style={{
                      borderColor: active ? '#E4BD6F' : 'rgba(255,255,255,0.16)',
                      backgroundColor: active ? '#E4BD6F' : 'transparent',
                      color: active ? '#0B1628' : '#E2E8F0',
                    }}
                  >
                    {isVi ? p.labelVi : p.labelEn}
                  </button>
                );
              })}
            </div>
          </div>

          <span className="h-5 w-px bg-white/15" aria-hidden="true" />

          {/* Camera Modes */}
          <div className="flex items-center gap-1" role="group" aria-label="Camera modes">
            {CAMERA_PRESETS.map((cam) => {
              const active = state.cameraMode === cam.id;
              return (
                <button
                  key={cam.id}
                  type="button"
                  data-testid={`camera-mode-${cam.id}`}
                  onClick={() => {
                    startTransition(() => {
                      onChangeCameraMode(cam.id);
                      if (cam.id === 'cutaway') {
                        onChangeCutawayFloor(selectedUnit.floor);
                      } else if (state.cutawayFloor !== null) {
                        onChangeCutawayFloor(null);
                      }
                      if (cam.id === 'night-skyline' && state.timeOfDayHours < 19.0) {
                        onChangeTime(20.5);
                      }
                    });
                  }}
                  className="font-mono-tabular cursor-pointer whitespace-nowrap rounded-sm border px-1.5 py-0.5 text-[9.5px] font-semibold transition-colors"
                  style={{
                    borderColor: active ? '#E4BD6F' : 'rgba(255,255,255,0.16)',
                    backgroundColor: active ? 'rgba(228,189,111,0.22)' : 'transparent',
                    color: active ? '#FDE68A' : '#CBD5E1',
                  }}
                >
                  {isVi ? cam.labelVi : cam.labelEn}
                </button>
              );
            })}
          </div>

          <span className="h-5 w-px bg-white/15" aria-hidden="true" />

          {/* Sightline Laser Toggle & Overlay Selector */}
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              data-testid="dock-sightlines-toggle"
              onClick={() => {
                const next = !state.showSightlineLasers;
                onToggleSightlines(next);
                if (next && !state.activeSightlineLandmarkId) {
                  onSelectLandmark('ALL');
                }
              }}
              className="font-mono-tabular cursor-pointer rounded-sm border px-2 py-0.5 text-[9.5px] font-semibold uppercase"
              style={{
                borderColor: state.showSightlineLasers ? '#34D399' : 'rgba(255,255,255,0.18)',
                backgroundColor: state.showSightlineLasers ? 'rgba(16,185,129,0.2)' : 'transparent',
                color: state.showSightlineLasers ? '#6EE7B7' : '#CBD5E1',
              }}
            >
              {isVi ? 'Tia Tầm Nhìn' : 'Lasers'}
            </button>

            <select
              aria-label={isVi ? 'Lớp phân tích 3D' : '3D Analytical Overlay'}
              data-testid="dock-overlay-select"
              value={state.overlayMode}
              onChange={(e) => {
                const nextMode = e.target.value as OverlayMode;
                startTransition(() => onChangeOverlayMode(nextMode));
              }}
              className="font-mono-tabular cursor-pointer rounded-sm border border-white/20 bg-[#0B1628] px-2 py-0.5 text-[9.5px] font-semibold text-[#F8F5EE] focus:border-[#E4BD6F] focus:outline-none"
            >
              {OVERLAY_MODES.map((ov) => (
                <option key={ov.id} value={ov.id}>
                  {isVi ? ov.labelVi : ov.labelEn}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* MOBILE / TABLET COMPACT INSPECTOR & CONTROLS STRIP (<lg, 0px overflow at 390x844) */}
      <div className="border-t border-white/12 bg-[#0B1628] px-3 py-3 text-[#F8F5EE] lg:hidden">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-mono-tabular text-xs font-bold text-[#E4BD6F]">
                {selectedUnit.code}
              </span>
              <span
                className="font-mono-tabular rounded-sm border px-1.5 py-0.5 text-[8.5px] font-bold uppercase"
                style={{
                  backgroundColor: statusStyle.bg,
                  borderColor: statusStyle.border,
                  color: statusStyle.ink,
                }}
              >
                {statusStyle.label}
              </span>
            </div>
            <div className="font-display truncate text-base font-semibold text-[#FAF8F4]">
              {isVi ? selectedUnit.nameVi : selectedUnit.nameEn}
            </div>
          </div>
          <div className="shrink-0 text-right">
            <div className="font-mono-tabular text-sm font-bold text-[#FAF8F4]">
              {formatCurrency(selectedUnit.priceVnd, state.currency, state.lang, { compact: true })}
            </div>
            <div className="font-mono-tabular text-[10px] text-[#6EE7B7]">
              F{selectedUnit.floor} · {selectedUnit.areaSqm.toFixed(0)} m² · {selectedUnit.netYieldPct}%
            </div>
          </div>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          {LIGHTING_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onChangeTime(p.hours)}
              className="font-mono-tabular cursor-pointer rounded-sm border px-2 py-1 text-[9.5px] font-semibold"
              style={{
                borderColor:
                  Math.abs(state.timeOfDayHours - p.hours) < 0.35
                    ? '#E4BD6F'
                    : 'rgba(255,255,255,0.18)',
                backgroundColor:
                  Math.abs(state.timeOfDayHours - p.hours) < 0.35 ? '#E4BD6F' : 'transparent',
                color:
                  Math.abs(state.timeOfDayHours - p.hours) < 0.35 ? '#0B1628' : '#E2E8F0',
              }}
            >
              {isVi ? p.labelVi : p.labelEn}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              onChangeCameraMode('cutaway');
              onChangeCutawayFloor(selectedUnit.floor);
            }}
            className="font-mono-tabular cursor-pointer rounded-sm border border-[#E4BD6F]/50 px-2 py-1 text-[9.5px] font-semibold text-[#E4BD6F]"
          >
            {isVi ? 'Mặt Cắt 3D' : '3D Cutaway'}
          </button>
          <button
            type="button"
            onClick={() => onOpenEscrow(selectedUnit.id)}
            className="font-mono-tabular cursor-pointer rounded-sm bg-[#E4BD6F] px-2.5 py-1 text-[9.5px] font-bold text-[#0B1628] uppercase"
          >
            {isVi ? 'Khóa Cọc 409' : 'Escrow 409'}
          </button>
        </div>
      </div>
    </section>
  );
});
