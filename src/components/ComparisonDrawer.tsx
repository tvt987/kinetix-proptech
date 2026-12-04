import React, { useEffect, useMemo } from 'react';
import type {
  ActiveEscrowHold,
  CurrencyCode,
  ResidenceUnit36,
} from '../types/studioContract';
import type { Language } from '../types/proptech';
import { buildComparisonMetrics36 } from '../engines/residenceEngine';
import { formatCurrency, formatPricePerSqm } from '../engines/currencyEngine';
import { CloseIcon, CompareIcon, ShieldCheckIcon, TrashIcon } from './Icons';

export interface ComparisonDrawerProps {
  units: readonly ResidenceUnit36[];
  isOpen: boolean;
  highlightCompareIn3D: boolean;
  reservedUnitIds: Record<string, ActiveEscrowHold>;
  assumptions: {
    downPaymentPct: number;
    loanTermYears: number;
    annualInterestRatePct: number;
  };
  currency: CurrencyCode;
  lang: Language;
  onClose: () => void;
  onToggleHighlightCompareIn3D: () => void;
  onRemove: (unitId: string) => void;
  onClearAll: () => void;
  onInspect: (unitId: string) => void;
  onOpenEscrow: (unitId: string) => void;
}

export const ComparisonDrawer: React.FC<ComparisonDrawerProps> = ({
  units,
  isOpen,
  highlightCompareIn3D,
  reservedUnitIds,
  assumptions,
  currency,
  lang,
  onClose,
  onToggleHighlightCompareIn3D,
  onRemove,
  onClearAll,
  onInspect,
  onOpenEscrow,
}) => {
  const isVi = lang === 'vi';
  const rows = useMemo(
    () => buildComparisonMetrics36(units, reservedUnitIds, assumptions),
    [units, reservedUnitIds, assumptions]
  );

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex justify-end"
      style={{ backgroundColor: 'var(--backdrop-veil)' }}
      role="dialog"
      aria-modal="true"
      aria-label={isVi ? 'So sánh 3 căn hộ song song' : '3-Unit Side-by-Side Comparator'}
      data-testid="comparison-drawer"
    >
      <div
        className="flex h-full w-full max-w-4xl flex-col overflow-hidden border-l shadow-2xl"
        style={{
          backgroundColor: 'var(--bg-primary)',
          borderColor: 'var(--border-strong)',
        }}
      >
        {/* Header */}
        <div
          className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3.5"
          style={{
            backgroundColor: 'var(--masthead-bg)',
            borderColor: 'var(--masthead-border)',
            color: 'var(--masthead-ink)',
          }}
        >
          <div className="flex items-center gap-2.5">
            <CompareIcon className="h-4 w-4 text-[#E4BD6F]" />
            <div>
              <div className="font-mono-tabular text-[10px] font-bold tracking-[0.16em] text-[#E4BD6F] uppercase">
                {isVi ? 'SO SÁNH ĐA CHIỀU TỐI ĐA 3 CĂN HỘ' : '3-UNIT SIDE-BY-SIDE 3D COMPARATOR'}
              </div>
              <div className="text-xs text-[#CBD5E1]">
                {isVi
                  ? `Đang đối chiếu ${rows.length}/3 căn hộ · Đính ghim #1/#2/#3 trực tiếp lên Tháp 3D`
                  : `Comparing ${rows.length}/3 residences · Live #1/#2/#3 pins on the 3D Tower`}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="toggle-compare-3d-pins"
              onClick={onToggleHighlightCompareIn3D}
              className="font-mono-tabular cursor-pointer rounded-sm border px-2.5 py-1 text-[10px] font-bold uppercase"
              style={{
                borderColor: highlightCompareIn3D ? '#34D399' : 'rgba(255,255,255,0.22)',
                backgroundColor: highlightCompareIn3D ? 'rgba(16,185,129,0.2)' : 'transparent',
                color: highlightCompareIn3D ? '#6EE7B7' : '#E2E8F0',
              }}
            >
              {highlightCompareIn3D
                ? isVi ? 'Ghim 3D #1/#2/#3: BẬT' : '3D Pins #1/#2/#3: ON'
                : isVi ? 'Ghim #1/#2/#3 Lên 3D' : 'Pin #1/#2/#3 in 3D'}
            </button>
            {rows.length > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                className="font-mono-tabular cursor-pointer rounded-sm border border-white/20 px-2 py-1 text-[10px] text-[#FCA5A5] uppercase"
              >
                {isVi ? 'Xóa Hết' : 'Clear'}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close comparator"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-sm border border-white/20 text-[#FAF8F4]"
            >
              <CloseIcon className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {rows.length === 0 ? (
            <div className="flex h-48 flex-col items-center justify-center rounded-sm border p-6 text-center" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-secondary)' }}>
              <p className="text-sm font-semibold" style={{ color: 'var(--text-heading)' }}>
                {isVi
                  ? 'Chưa có căn hộ nào trong danh sách so sánh.'
                  : 'No residences added to the 3-unit comparator yet.'}
              </p>
              <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
                {isVi
                  ? 'Chọn "+ So Sánh 3D" từ thanh Inspector hoặc Ma Trận 36 Căn.'
                  : 'Click "+ Compare 3D" from the Inspector rail or 36-Unit Matrix.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {rows.map((row, idx) => (
                <div
                  key={row.unit.id}
                  className="flex flex-col justify-between rounded-sm border p-4"
                  style={{
                    backgroundColor: 'var(--bg-secondary)',
                    borderColor: 'var(--border-subtle)',
                    boxShadow: 'var(--shadow-card)',
                  }}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 border-b pb-3" style={{ borderColor: 'var(--border-subtle)' }}>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono-tabular rounded-sm bg-[#0B1628] px-1.5 py-0.5 text-[10px] font-bold text-[#E4BD6F]">
                            #{idx + 1}
                          </span>
                          <span className="font-mono-tabular text-xs font-bold" style={{ color: 'var(--accent)' }}>
                            {row.unit.code}
                          </span>
                        </div>
                        <h3 className="font-display mt-1 truncate text-lg font-semibold" style={{ color: 'var(--text-heading)' }}>
                          {isVi ? row.unit.nameVi : row.unit.nameEn}
                        </h3>
                        <p className="font-mono-tabular text-[10px]" style={{ color: 'var(--text-muted)' }}>
                          F{row.unit.floor} · {row.unit.elevationM}m · {isVi ? row.unit.tierLabelVi : row.unit.tierLabelEn}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemove(row.unit.id)}
                        aria-label={`Remove ${row.unit.code}`}
                        className="cursor-pointer p-1 text-xs"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        <TrashIcon className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <dl className="mt-3 space-y-2 text-xs">
                      <div className="flex justify-between gap-2">
                        <dt style={{ color: 'var(--text-muted)' }}>{isVi ? 'Giá Bán' : 'Price'}</dt>
                        <dd className="font-mono-tabular font-bold" style={{ color: 'var(--text-heading)' }}>
                          {formatCurrency(row.unit.priceVnd, currency, lang, { compact: true })}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt style={{ color: 'var(--text-muted)' }}>{isVi ? 'Đơn Giá / m²' : 'Price / m²'}</dt>
                        <dd className="font-mono-tabular font-bold" style={{ color: row.isBestPricePerSqm ? 'var(--status-available)' : 'var(--text-heading)' }}>
                          {formatPricePerSqm(row.unit.priceVnd, row.unit.areaSqm, currency, lang)}
                          {row.isBestPricePerSqm ? ' [BEST]' : ''}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt style={{ color: 'var(--text-muted)' }}>{isVi ? 'Diện Tích' : 'Floorplate'}</dt>
                        <dd className="font-mono-tabular font-semibold">
                          {row.unit.areaSqm.toFixed(1)} m² ({row.unit.terraceSqm.toFixed(0)} loggia)
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt style={{ color: 'var(--text-muted)' }}>{isVi ? 'Lợi Suất Ròng' : 'Net Yield'}</dt>
                        <dd className="font-mono-tabular font-bold" style={{ color: row.isHighestNetYield ? 'var(--status-available)' : 'var(--text-heading)' }}>
                          {row.netYieldPct.toFixed(2)}%
                          {row.isHighestNetYield ? ' [TOP]' : ''}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt style={{ color: 'var(--text-muted)' }}>{isVi ? 'Tầm Nhìn 3D' : 'Sightlines'}</dt>
                        <dd className="font-mono-tabular font-bold" style={{ color: 'var(--status-available)' }}>
                          {row.sightlineClearancePct}% ({row.clearLandmarkCount}/4)
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt style={{ color: 'var(--text-muted)' }}>{isVi ? 'Cách Âm Nội Thất' : 'Interior dB'}</dt>
                        <dd className="font-mono-tabular font-semibold" style={{ color: row.isQuietest ? 'var(--status-available)' : 'var(--text-heading)' }}>
                          {row.interiorAcousticDb} dB {row.isQuietest ? '[QUIETEST]' : ''}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt style={{ color: 'var(--text-muted)' }}>{isVi ? 'Gió & PM2.5' : 'Wind & PM2.5'}</dt>
                        <dd className="font-mono-tabular">
                          {row.windSpeedMs} m/s · {row.pm25UgM3} µg/m³
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2 border-t pt-2" style={{ borderColor: 'var(--border-subtle)' }}>
                        <dt style={{ color: 'var(--text-muted)' }}>{isVi ? 'Trả Góp Dự Kiến' : 'Est. PMT/Mo'}</dt>
                        <dd className="font-mono-tabular font-bold" style={{ color: 'var(--accent)' }}>
                          {formatCurrency(row.monthlyMortgageVnd, currency, lang, { compact: true })}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className="mt-4 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onInspect(row.unit.id);
                        onClose();
                      }}
                      className="flex-1 cursor-pointer rounded-sm border py-1.5 text-[10px] font-bold uppercase"
                      style={{ borderColor: 'var(--border-navy)', color: 'var(--text-heading)' }}
                    >
                      {isVi ? 'Xem 3D' : 'Focus 3D'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenEscrow(row.unit.id);
                      }}
                      className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-sm py-1.5 text-[10px] font-bold uppercase"
                      style={{ backgroundColor: 'var(--cta-bg)', color: 'var(--cta-ink)' }}
                    >
                      <ShieldCheckIcon className="h-3 w-3" style={{ color: 'var(--accent)' }} />
                      <span>{isVi ? 'Khóa 72h' : 'Escrow'}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
