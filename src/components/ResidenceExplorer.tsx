import React, { startTransition, useMemo } from 'react';
import type {
  ActiveEscrowHold,
  CurrencyCode,
  FacadeWing,
  FengShuiTrach,
  ResidenceUnit36,
  SunPreference,
  UnitStatus36,
  UnitTypology,
} from '../types/studioContract';
import type { Language } from '../types/proptech';
import {
  DEFAULT_FILTER_36,
  getEffectiveStatus36,
  type Residence36FilterState,
  type SortOption36,
} from '../engines/residenceFilterCore';
import { formatCurrency, formatPricePerSqm } from '../engines/currencyEngine';
import { RESIDENCE_36_FLOORS } from '../data/residences36';
import {
  BlueprintIcon,
  BookmarkIcon,
  CompareIcon,
  ShieldCheckIcon,
} from './Icons';

export interface ResidenceExplorerProps {
  residences: readonly ResidenceUnit36[];
  filteredUnits: readonly ResidenceUnit36[];
  selectedUnit: ResidenceUnit36;
  filters: Residence36FilterState;
  onChangeFilters: (next: Residence36FilterState) => void;
  reservedUnitIds: Record<string, ActiveEscrowHold>;
  compareIds: readonly string[];
  shortlistIds: readonly string[];
  onSelectUnit: (unitId: string) => void;
  onToggleCompare: (unitId: string) => void;
  onToggleShortlist: (unitId: string) => void;
  onOpenFloorplan: (unitId: string) => void;
  onOpenCutaway: (unit: ResidenceUnit36) => void;
  onOpenEscrow: (unitId: string) => void;
  currency: CurrencyCode;
  lang: Language;
}

const TYPOLOGY_OPTIONS: Array<{ id: UnitTypology | 'ALL'; en: string; vi: string }> = [
  { id: 'ALL', en: 'All 7 Typologies', vi: 'Tất Cả 7 Loại' },
  { id: 'STUDIO', en: 'Studio', vi: 'Studio' },
  { id: '1BR', en: '1BR', vi: '1PN' },
  { id: '2BR', en: '2BR', vi: '2PN' },
  { id: '3BR_CORNER', en: '3BR Corner', vi: '3PN Góc' },
  { id: 'RIVERFRONT_DUPLEX', en: 'River Duplex', vi: 'Duplex Sông' },
  { id: 'SKY_VILLA', en: 'Sky Villa', vi: 'Sky Villa' },
  { id: 'OBSIDIAN_PENTHOUSE', en: 'Penthouse', vi: 'Penthouse' },
];

const WING_OPTIONS: Array<{ id: FacadeWing | 'ALL'; en: string; vi: string }> = [
  { id: 'ALL', en: 'All Facades', vi: 'Mọi Hướng' },
  { id: 'SE_RIVER', en: 'SE River', vi: 'Đông Nam Sông' },
  { id: 'SW_SUNSET', en: 'SW Ba Son', vi: 'Tây Nam Ba Son' },
  { id: 'NE_LANDMARK81', en: 'NE Landmark 81', vi: 'Đông Bắc LM81' },
  { id: 'NW_CBD', en: 'NW Bitexco Q1', vi: 'Tây Bắc Q.1' },
  { id: 'CROWN_360', en: '360° Crown', vi: '360° Đỉnh Tháp' },
];

const TIER_BANDS = [
  { id: 'T4', minF: 24, maxF: 28, en: 'T4 · Sky Villa Setback & Obsidian Crown (F24–F28)', vi: 'T4 · Biệt Thự Giật Cấp & Penthouse Đỉnh Tháp (F24–F28)' },
  { id: 'T3', minF: 16, maxF: 23, en: 'T3 · Tapered Mid-Tower Brise-Soleil (F16–F23)', vi: 'T3 · Tháp Giữa Lam Chắn Nắng Tây (F16–F23)' },
  { id: 'T2', minF: 14, maxF: 14, en: 'T2 · Level-14 Botanical Sky-Garden Notch (F14)', vi: 'T2 · Vườn Treo Thực Vật Tầng 14 (F14)' },
  { id: 'T1', minF: 4, maxF: 13, en: 'T1 · Lower Riverfront Shaft (F04–F13)', vi: 'T1 · Khối Tháp Ven Sông Tầng Thấp (F04–F13)' },
] as const;

export const ResidenceExplorer: React.FC<ResidenceExplorerProps> = React.memo(({
  residences,
  filteredUnits,
  selectedUnit,
  filters,
  onChangeFilters,
  reservedUnitIds,
  compareIds,
  shortlistIds,
  onSelectUnit,
  onToggleCompare,
  onToggleShortlist,
  onOpenFloorplan,
  onOpenCutaway,
  onOpenEscrow,
  currency,
  lang,
}) => {
  const isVi = lang === 'vi';
  const filteredSet = useMemo(() => new Set(filteredUnits.map((u) => u.id)), [filteredUnits]);
  const unitsByFloor = useMemo(() => {
    const map = new Map<number, ResidenceUnit36[]>();
    for (const f of RESIDENCE_36_FLOORS) {
      map.set(f, []);
    }
    for (const u of residences) {
      map.get(u.floor)?.push(u);
    }
    return map;
  }, [residences]);

  const counts = useMemo(() => {
    let available = 0;
    let reserved = 0;
    let sold = 0;
    for (const u of residences) {
      const s = getEffectiveStatus36(u, reservedUnitIds);
      if (s === 'AVAILABLE') available += 1;
      else if (s === 'RESERVED') reserved += 1;
      else sold += 1;
    }
    return { available, reserved, sold };
  }, [residences, reservedUnitIds]);

  const patch = (partial: Partial<Residence36FilterState>) =>
    startTransition(() => onChangeFilters({ ...filters, ...partial }));

  return (
    <section
      id="tower-explorer"
      className="no-print scroll-mt-16 border-b py-12"
      style={{
        backgroundColor: 'var(--bg-primary)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
        {/* Section Masthead */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b pb-5" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="min-w-0">
            <div className="font-mono-tabular text-[10px] font-semibold tracking-[0.2em] uppercase" style={{ color: 'var(--accent)' }}>
              {isVi
                ? 'STUDIO 01 · MA TRẬN 36 CĂN HỘ F04–F28 ĐỒNG BỘ 2 CHIỀU VỚI THÁP 3D'
                : 'STUDIO 01 · UNIFIED 36-UNIT F04–F28 FLOOR-STACK MATRIX (2-WAY 3D SYNC)'}
            </div>
            <h2 className="font-display mt-1 text-2xl font-semibold sm:text-3xl" style={{ color: 'var(--text-heading)' }}>
              {isVi
                ? 'Khám Phá Quỹ Căn 5 Phân Tầng Kiến Trúc & Bộ Lọc Đa Chiều'
                : '5-Tier Architectural Stack Matrix & Multi-Facet Inventory Filter'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono-tabular rounded-sm border px-2.5 py-1 text-[10.5px] font-semibold" style={{ borderColor: 'var(--status-available-border)', backgroundColor: 'var(--status-available-bg)', color: 'var(--status-available)' }}>
              {counts.available} {isVi ? 'Còn Trống' : 'Available'}
            </span>
            <span className="font-mono-tabular rounded-sm border px-2.5 py-1 text-[10.5px] font-semibold" style={{ borderColor: 'var(--status-reserved-border)', backgroundColor: 'var(--status-reserved-bg)', color: 'var(--status-reserved)' }}>
              {counts.reserved} {isVi ? 'Giữ Chỗ / 72h' : 'Reserved / 72h'}
            </span>
            <span className="font-mono-tabular rounded-sm border px-2.5 py-1 text-[10.5px] font-semibold" style={{ borderColor: 'var(--status-sold-border)', backgroundColor: 'var(--status-sold-bg)', color: 'var(--status-sold)' }}>
              {counts.sold} {isVi ? 'Đã Bán' : 'Sold'}
            </span>
            <span className="font-mono-tabular rounded-sm border px-2.5 py-1 text-[10.5px] font-bold" style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--accent-soft)', color: 'var(--text-heading)' }} data-testid="explorer-match-count">
              {filteredUnits.length}/36 {isVi ? 'Khớp Lọc' : 'Matching'}
            </span>
          </div>
        </div>

        {/* Multi-Facet Filter Bar (Bidirectionally dims non-matching bays in 3D!) */}
        <div
          className="mt-5 rounded-sm border p-4"
          style={{
            backgroundColor: 'var(--bg-secondary)',
            borderColor: 'var(--border-subtle)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          {/* Row 1: Typology Chips */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {TYPOLOGY_OPTIONS.map((opt) => {
                const active = filters.typology === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`filter-typology-${opt.id}`}
                    onClick={() => patch({ typology: opt.id })}
                    className="font-mono-tabular cursor-pointer rounded-sm border px-2.5 py-1 text-[10px] font-semibold uppercase transition-colors"
                    style={{
                      borderColor: active ? 'var(--cta-bg)' : 'var(--border-subtle)',
                      backgroundColor: active ? 'var(--cta-bg)' : 'var(--bg-elevated)',
                      color: active ? 'var(--cta-ink)' : 'var(--text-secondary)',
                    }}
                  >
                    {isVi ? opt.vi : opt.en}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => onChangeFilters(DEFAULT_FILTER_36)}
              className="font-mono-tabular cursor-pointer rounded-sm border px-2.5 py-1 text-[10px] font-semibold uppercase"
              style={{ borderColor: 'var(--border-navy)', color: 'var(--text-heading)' }}
            >
              {isVi ? 'Đặt Lại Bộ Lọc' : 'Reset All Filters'}
            </button>
          </div>

          {/* Row 2: Wing, Status, Feng Shui, Sun, Floor, Price, Sort */}
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <label className="flex min-w-0 flex-col gap-1">
              <span className="font-mono-tabular text-[9.5px] font-semibold uppercase" style={{ color: 'var(--text-muted)' }}>
                {isVi ? 'Hướng Mặt Đứng' : 'Facade Wing'}
              </span>
              <select
                value={filters.wing}
                onChange={(e) => patch({ wing: e.target.value as FacadeWing | 'ALL' })}
                className="rounded-sm border px-2 py-1.5 text-xs font-medium"
                style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-primary)', color: 'var(--text-primary)' }}
              >
                {WING_OPTIONS.map((w) => (
                  <option key={w.id} value={w.id}>{isVi ? w.vi : w.en}</option>
                ))}
              </select>
            </label>

            <label className="flex min-w-0 flex-col gap-1">
              <span className="font-mono-tabular text-[9.5px] font-semibold uppercase" style={{ color: 'var(--text-muted)' }}>
                {isVi ? 'Trạng Thái Quỹ Căn' : 'Status'}
              </span>
              <select
                value={filters.status}
                onChange={(e) => patch({ status: e.target.value as UnitStatus36 | 'ALL' })}
                className="rounded-sm border px-2 py-1.5 text-xs font-medium"
                style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-primary)', color: 'var(--text-primary)' }}
              >
                <option value="ALL">{isVi ? 'Tất Cả' : 'All Statuses'}</option>
                <option value="AVAILABLE">{isVi ? 'Còn Trống' : 'Available'}</option>
                <option value="RESERVED">{isVi ? 'Giữ Chỗ / 72h' : 'Reserved / 72h'}</option>
                <option value="SOLD">{isVi ? 'Đã Bán' : 'Sold'}</option>
              </select>
            </label>

            <label className="flex min-w-0 flex-col gap-1">
              <span className="font-mono-tabular text-[9.5px] font-semibold uppercase" style={{ color: 'var(--text-muted)' }}>
                {isVi ? 'Phong Thủy Trạch' : 'Feng Shui Trach'}
              </span>
              <select
                value={filters.fengShuiTrach}
                onChange={(e) => patch({ fengShuiTrach: e.target.value as FengShuiTrach | 'ALL' })}
                className="rounded-sm border px-2 py-1.5 text-xs font-medium"
                style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-primary)', color: 'var(--text-primary)' }}
              >
                <option value="ALL">{isVi ? 'Tất Cả Trạch' : 'All Groups'}</option>
                <option value="DONG_TU_TRACH">{isVi ? 'Đông Tứ Trạch' : 'East Life Group'}</option>
                <option value="TAY_TU_TRACH">{isVi ? 'Tây Tứ Trạch' : 'West Life Group'}</option>
              </select>
            </label>

            <label className="flex min-w-0 flex-col gap-1">
              <span className="font-mono-tabular text-[9.5px] font-semibold uppercase" style={{ color: 'var(--text-muted)' }}>
                {isVi ? 'Ưu Tiên Nắng' : 'Sun Preference'}
              </span>
              <select
                value={filters.sunPreference}
                onChange={(e) => patch({ sunPreference: e.target.value as SunPreference | 'ALL' })}
                className="rounded-sm border px-2 py-1.5 text-xs font-medium"
                style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-primary)', color: 'var(--text-primary)' }}
              >
                <option value="ALL">{isVi ? 'Mọi Khung Nắng' : 'Any Exposure'}</option>
                <option value="MORNING">{isVi ? 'Nắng Sáng Dịu' : 'Morning Cool'}</option>
                <option value="BALANCED">{isVi ? 'Cân Bằng 360°' : 'Balanced 360°'}</option>
                <option value="SUNSET">{isVi ? 'Hoàng Hôn Q.1' : 'Sunset Glow'}</option>
              </select>
            </label>

            <label className="flex min-w-0 flex-col gap-1">
              <span className="font-mono-tabular text-[9.5px] font-semibold uppercase" style={{ color: 'var(--text-muted)' }}>
                {isVi ? 'Sắp Xếp' : 'Sort By'}
              </span>
              <select
                value={filters.sortBy}
                onChange={(e) => patch({ sortBy: e.target.value as SortOption36 })}
                className="rounded-sm border px-2 py-1.5 text-xs font-medium"
                style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-primary)', color: 'var(--text-primary)' }}
              >
                <option value="FLOOR_DESC">{isVi ? 'Tầng Cao Nhất' : 'Highest Floor'}</option>
                <option value="PRICE_ASC">{isVi ? 'Giá Tăng Dần' : 'Price: Low to High'}</option>
                <option value="PRICE_DESC">{isVi ? 'Giá Giảm Dần' : 'Price: High to Low'}</option>
                <option value="AREA_DESC">{isVi ? 'Diện Tích Lớn Nhất' : 'Largest Area'}</option>
                <option value="YIELD_DESC">{isVi ? 'Lợi Suất Ròng Cao Nhất' : 'Highest Net Yield'}</option>
                <option value="VIEW_DESC">{isVi ? 'Điểm Tầm Nhìn Cao Nhất' : 'Best View Score'}</option>
              </select>
            </label>

            <div className="flex min-w-0 flex-col justify-between gap-1">
              <div className="flex items-center justify-between text-[9.5px] font-semibold uppercase" style={{ color: 'var(--text-muted)' }}>
                <span className="font-mono-tabular">{isVi ? 'Ngân Sách Tối Đa' : 'Max Budget'}</span>
                <span className="font-mono-tabular font-bold" style={{ color: 'var(--accent)' }}>
                  {formatCurrency(filters.maxPriceVnd, currency, lang, { compact: true })}
                </span>
              </div>
              <input
                type="range"
                min={8_000_000_000}
                max={100_000_000_000}
                step={2_000_000_000}
                value={filters.maxPriceVnd}
                onChange={(e) => patch({ maxPriceVnd: Number(e.target.value) })}
                className="kinetix-slider"
              />
              <div className="flex items-center justify-between text-[9.5px]" style={{ color: 'var(--text-muted)' }}>
                <span className="font-mono-tabular">F{filters.minFloor}–F{filters.maxFloor}</span>
                <button
                  type="button"
                  onClick={() => patch({ shortlistOnly: !filters.shortlistOnly })}
                  className="font-mono-tabular cursor-pointer font-semibold underline"
                  style={{ color: filters.shortlistOnly ? 'var(--accent)' : 'var(--text-secondary)' }}
                >
                  {isVi ? `Kho VIP (${shortlistIds.length})` : `Shortlist (${shortlistIds.length})`}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Main 12-Col Layout: Left Architectural Floor-Stack Matrix (5 cols) + Right Interactive Unit Roster (7 cols) */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Architectural Floor-Stack Matrix F28 -> F04 */}
          <div
            className="min-w-0 rounded-sm border p-4 lg:col-span-5"
            style={{
              backgroundColor: 'var(--bg-secondary)',
              borderColor: 'var(--border-subtle)',
              boxShadow: 'var(--shadow-card)',
            }}
            data-testid="floor-stack-matrix"
          >
            <div className="flex items-center justify-between border-b pb-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
              <div>
                <div className="font-mono-tabular text-[10px] font-semibold tracking-[0.14em] uppercase" style={{ color: 'var(--accent)' }}>
                  {isVi ? 'MẶT ĐỨNG PHÂN TẦNG F04 – F28' : 'VERTICAL STACK ELEVATION F04 – F28'}
                </div>
                <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  {isVi
                    ? 'Chạm trực tiếp ô căn hộ để bay camera 3D & khóa thông số'
                    : 'Click any bay cell to fly 3D camera & inspect live telemetry'}
                </div>
              </div>
              <span className="font-mono-tabular text-[10px]" style={{ color: 'var(--text-muted)' }}>
                114m
              </span>
            </div>

            <div className="mt-3 space-y-3">
              {TIER_BANDS.map((band) => {
                const floorsInBand = RESIDENCE_36_FLOORS.filter(
                  (f) => f >= band.minF && f <= band.maxF
                );
                return (
                  <div key={band.id}>
                    <div
                      className="font-mono-tabular mb-1.5 text-[9.5px] font-semibold tracking-[0.1em] uppercase"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {isVi ? band.vi : band.en}
                    </div>
                    <div className="space-y-1">
                      {floorsInBand.map((floor) => {
                        const rowUnits = unitsByFloor.get(floor) ?? [];
                        return (
                          <div key={floor} className="grid grid-cols-[44px_minmax(0,1fr)] items-center gap-2">
                            <span
                              className="font-mono-tabular text-[10.5px] font-bold"
                              style={{
                                color: selectedUnit.floor === floor ? 'var(--accent)' : 'var(--text-muted)',
                              }}
                            >
                              F{String(floor).padStart(2, '0')}
                            </span>
                            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                              {rowUnits.map((u) => {
                                const eff = getEffectiveStatus36(u, reservedUnitIds);
                                const isSel = u.id === selectedUnit.id;
                                const isMatch = filteredSet.has(u.id);
                                const cmpIdx = compareIds.indexOf(u.id);
                                const bg =
                                  eff === 'AVAILABLE'
                                    ? 'var(--status-available-bg)'
                                    : eff === 'RESERVED'
                                      ? 'var(--status-reserved-bg)'
                                      : 'var(--status-sold-bg)';
                                const border = isSel
                                  ? 'var(--accent)'
                                  : eff === 'AVAILABLE'
                                    ? 'var(--status-available-border)'
                                    : eff === 'RESERVED'
                                      ? 'var(--status-reserved-border)'
                                      : 'var(--status-sold-border)';
                                const dotColor =
                                  eff === 'AVAILABLE'
                                    ? 'var(--status-available)'
                                    : eff === 'RESERVED'
                                      ? 'var(--status-reserved)'
                                      : 'var(--status-sold)';

                                return (
                                  <button
                                    key={u.id}
                                    type="button"
                                    data-testid={`stack-unit-${u.id}`}
                                    onClick={() => onSelectUnit(u.id)}
                                    className="flex min-w-0 cursor-pointer items-center justify-between gap-1 rounded-sm border px-2 py-1 text-left transition-all"
                                    style={{
                                      backgroundColor: bg,
                                      borderColor: border,
                                      boxShadow: isSel ? '0 0 0 1px var(--accent)' : 'none',
                                      opacity: isMatch ? 1 : 0.34,
                                    }}
                                  >
                                    <div className="flex min-w-0 items-center gap-1.5">
                                      <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: dotColor }} />
                                      <span className="font-mono-tabular truncate text-[10px] font-bold" style={{ color: 'var(--text-heading)' }}>
                                        {u.code}
                                      </span>
                                    </div>
                                    <div className="flex shrink-0 items-center gap-1">
                                      {cmpIdx >= 0 && (
                                        <span className="font-mono-tabular rounded-sm bg-[#0B1628] px-1 text-[8.5px] font-bold text-[#E4BD6F]">
                                          #{cmpIdx + 1}
                                        </span>
                                      )}
                                      <span className="font-mono-tabular text-[9px]" style={{ color: 'var(--text-secondary)' }}>
                                        {u.areaSqm.toFixed(0)}m²
                                      </span>
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Filtered Residences Roster Grid */}
          <div className="min-w-0 lg:col-span-7">
            {filteredUnits.length === 0 ? (
              <div
                className="flex h-64 flex-col items-center justify-center rounded-sm border p-6 text-center"
                style={{ backgroundColor: 'var(--bg-secondary)', borderColor: 'var(--border-subtle)' }}
              >
                <p className="text-sm font-semibold" style={{ color: 'var(--text-heading)' }}>
                  {isVi ? 'Không có căn hộ nào khớp bộ lọc hiện tại.' : 'No residences match the current filter criteria.'}
                </p>
                <button
                  type="button"
                  onClick={() => onChangeFilters(DEFAULT_FILTER_36)}
                  className="mt-3 cursor-pointer rounded-sm px-4 py-2 text-xs font-semibold uppercase"
                  style={{ backgroundColor: 'var(--cta-bg)', color: 'var(--cta-ink)' }}
                >
                  {isVi ? 'Hiển Thị Toàn Bộ 36 Căn' : 'Show All 36 Residences'}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {filteredUnits.slice(0, 12).map((u) => {
                  const eff = getEffectiveStatus36(u, reservedUnitIds);
                  const isSel = u.id === selectedUnit.id;
                  const isCmp = compareIds.includes(u.id);
                  const isSaved = shortlistIds.includes(u.id);
                  const statusColor =
                    eff === 'AVAILABLE'
                      ? 'var(--status-available)'
                      : eff === 'RESERVED'
                        ? 'var(--status-reserved)'
                        : 'var(--status-sold)';

                  return (
                    <article
                      key={u.id}
                      className="flex min-w-0 flex-col justify-between rounded-sm border p-3.5 transition-all"
                      style={{
                        backgroundColor: 'var(--bg-secondary)',
                        borderColor: isSel ? 'var(--accent)' : 'var(--border-subtle)',
                        boxShadow: isSel ? '0 0 0 1px var(--accent), var(--shadow-card)' : 'var(--shadow-card)',
                      }}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => onSelectUnit(u.id)}
                            className="min-w-0 cursor-pointer text-left"
                          >
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono-tabular text-xs font-bold" style={{ color: 'var(--accent)' }}>
                                {u.code}
                              </span>
                              <span className="font-mono-tabular text-[10px]" style={{ color: 'var(--text-muted)' }}>
                                F{String(u.floor).padStart(2, '0')} · {u.elevationM}m
                              </span>
                            </div>
                            <h3 className="font-display mt-0.5 truncate text-lg font-semibold" style={{ color: 'var(--text-heading)' }}>
                              {isVi ? u.nameVi : u.nameEn}
                            </h3>
                          </button>

                          <span
                            className="font-mono-tabular shrink-0 rounded-sm border px-1.5 py-0.5 text-[9px] font-bold uppercase"
                            style={{ borderColor: statusColor, color: statusColor }}
                          >
                            {eff === 'AVAILABLE'
                              ? isVi ? 'Trống' : 'Avail'
                              : eff === 'RESERVED'
                                ? isVi ? 'Giữ 72h' : '72h Lock'
                                : isVi ? 'Đã Bán' : 'Sold'}
                          </span>
                        </div>

                        <div className="mt-2.5 grid grid-cols-3 gap-2 border-y py-2" style={{ borderColor: 'var(--border-subtle)' }}>
                          <div>
                            <div className="font-mono-tabular text-[9px] uppercase" style={{ color: 'var(--text-muted)' }}>
                              {isVi ? 'Giá Bán' : 'Price'}
                            </div>
                            <div className="font-mono-tabular text-xs font-bold" style={{ color: 'var(--text-heading)' }}>
                              {formatCurrency(u.priceVnd, currency, lang, { compact: true })}
                            </div>
                          </div>
                          <div>
                            <div className="font-mono-tabular text-[9px] uppercase" style={{ color: 'var(--text-muted)' }}>
                              {isVi ? 'Diện Tích' : 'Area'}
                            </div>
                            <div className="font-mono-tabular text-xs font-bold" style={{ color: 'var(--text-heading)' }}>
                              {u.areaSqm.toFixed(1)} m²
                            </div>
                          </div>
                          <div>
                            <div className="font-mono-tabular text-[9px] uppercase" style={{ color: 'var(--text-muted)' }}>
                              {isVi ? 'Lợi Suất' : 'Net Yield'}
                            </div>
                            <div className="font-mono-tabular text-xs font-bold" style={{ color: 'var(--status-available)' }}>
                              {u.netYieldPct.toFixed(2)}%
                            </div>
                          </div>
                        </div>

                        <div className="mt-2 flex items-center justify-between text-[10.5px]" style={{ color: 'var(--text-secondary)' }}>
                          <span className="truncate">{isVi ? u.facingLabelVi : u.facingLabelEn}</span>
                          <span className="font-mono-tabular shrink-0">
                            {formatPricePerSqm(u.priceVnd, u.areaSqm, currency, lang)}
                          </span>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenFloorplan(u.id)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-sm border px-2 py-1 text-[10px] font-semibold uppercase"
                          style={{ borderColor: 'var(--border-navy)', color: 'var(--text-heading)' }}
                        >
                          <BlueprintIcon className="h-3 w-3" style={{ color: 'var(--accent)' }} />
                          <span>CAD</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenCutaway(u)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-sm border px-2 py-1 text-[10px] font-semibold uppercase"
                          style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
                        >
                          <span>3D F{u.floor}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleCompare(u.id)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-sm border px-2 py-1 text-[10px] font-semibold uppercase"
                          style={{
                            borderColor: isCmp ? 'var(--accent)' : 'var(--border-subtle)',
                            backgroundColor: isCmp ? 'var(--accent-soft)' : 'transparent',
                            color: isCmp ? 'var(--text-heading)' : 'var(--text-secondary)',
                          }}
                        >
                          <CompareIcon className="h-3 w-3" />
                          <span>{isCmp ? (isVi ? 'Đã Chọn' : 'Added') : (isVi ? 'So Sánh' : 'Cmp')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleShortlist(u.id)}
                          aria-label={isVi ? 'Lưu kho VIP' : 'Save to vault'}
                          className="inline-flex cursor-pointer items-center justify-center rounded-sm border px-2 py-1"
                          style={{
                            borderColor: isSaved ? 'var(--accent)' : 'var(--border-subtle)',
                            color: isSaved ? 'var(--accent)' : 'var(--text-muted)',
                          }}
                        >
                          <BookmarkIcon className="h-3 w-3" filled={isSaved} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenEscrow(u.id)}
                          className="ml-auto inline-flex cursor-pointer items-center gap-1 rounded-sm px-2.5 py-1 text-[10px] font-bold uppercase"
                          style={{ backgroundColor: 'var(--cta-bg)', color: 'var(--cta-ink)' }}
                        >
                          <ShieldCheckIcon className="h-3 w-3" style={{ color: 'var(--accent)' }} />
                          <span>{isVi ? 'Khóa 72h' : 'Lock 72h'}</span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {filteredUnits.length > 12 && (
              <p className="font-mono-tabular mt-3 text-right text-[10.5px]" style={{ color: 'var(--text-muted)' }}>
                {isVi
                  ? `Đang hiển thị 12/${filteredUnits.length} căn nổi bật — dùng Ma Trận Tầng bên trái để chọn toàn bộ 36 căn.`
                  : `Showing top 12 of ${filteredUnits.length} matches — use the Vertical Stack Matrix on the left to pick any of the 36 units.`}
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
});
