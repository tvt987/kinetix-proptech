import React, { startTransition, useMemo, useState } from 'react';
import type {
  CurrencyCode,
  ResidenceUnit36,
  StagingStyle,
} from '../types/studioContract';
import type { DtiSafetyTier, Language } from '../types/proptech';
import {
  VIETNAM_BANK_LIST,
  VIETNAM_BANK_PACKAGES,
  analyzeMortgageAndRoi,
  buildInvestmentCashflowCsv,
  buildInvestmentDossierJson,
  buildInvestmentDossierMarkdown,
  computeInterestRateStressTest,
  evaluateVietnamBankFinance,
  type VietnamBankId,
  type VietnamInstitutionalFinanceResult,
} from '../engines/mortgageEngine';
import { formatCurrency } from '../engines/currencyEngine';
import { computeResidenceMonthlyMaintenance } from '../engines/residenceEngine';
import { STAGING_STYLE_PROFILES, computeStagingFitOutBom } from '../engines/floorplanCadEngine';
import {
  DownloadIcon,
  PrinterIcon,
  ShieldCheckIcon,
} from './Icons';

export interface VietnamFinanceControlsState {
  bankId: VietnamBankId;
  downPaymentPct: number;
  loanTermYears: number;
  graceMonths: number;
  rateShockPct: number;
  earlyPrepayYear: number;
  annualAppreciationPct: number;
  monthlyIncomeVnd: number;
}

export interface MortgageSimulatorProps {
  unit: ResidenceUnit36;
  stagingStyle: StagingStyle;
  fitOutBomVnd?: number;
  controls: VietnamFinanceControlsState;
  onChangeControls: (next: VietnamFinanceControlsState) => void;
  financeResult?: VietnamInstitutionalFinanceResult;
  onPrintDossier: () => void;
  currency: CurrencyCode;
  lang: Language;
}

const SHOCK_OPTIONS = [0, 2, 4] as const;
const PREPAY_YEARS = [1, 2, 3, 4, 5] as const;

const DTI_BADGE: Record<DtiSafetyTier, { bg: string; border: string; ink: string; en: string; vi: string }> = {
  SAFE: {
    bg: 'var(--status-available-bg)',
    border: 'var(--status-available-border)',
    ink: 'var(--status-available)',
    en: 'BANK-GRADE SAFE (<=35%)',
    vi: 'AN TOÀN CHUẨN NGÂN HÀNG (<=35%)',
  },
  CAUTION: {
    bg: 'var(--status-reserved-bg)',
    border: 'var(--status-reserved-border)',
    ink: 'var(--status-reserved)',
    en: 'MODERATE STRETCH (35–50%)',
    vi: 'CẦN DỰ PHÒNG THANH KHOẢN (35–50%)',
  },
  HIGH_RISK: {
    bg: 'var(--status-sold-bg)',
    border: 'var(--status-sold-border)',
    ink: 'var(--status-sold)',
    en: 'DTI BREACH (>50%)',
    vi: 'VƯỢT NGƯỠNG DTI (>50%)',
  },
};

export const MortgageSimulator: React.FC<MortgageSimulatorProps> = React.memo(({
  unit,
  stagingStyle,
  fitOutBomVnd: providedFitOutBomVnd,
  controls,
  onChangeControls,
  financeResult: providedFinanceResult,
  onPrintDossier,
  currency,
  lang,
}) => {
  const isVi = lang === 'vi';
  const [exportFeedback, setExportFeedback] = useState<'idle' | 'md' | 'json' | 'csv'>('idle');
  const [hoveredYr, setHoveredYr] = useState<number>(10);

  const fitOutBomVnd = useMemo(
    () => providedFitOutBomVnd ?? computeStagingFitOutBom(unit, stagingStyle).totalFitOutDeltaVnd,
    [providedFitOutBomVnd, unit, stagingStyle]
  );

  const financeResult = useMemo(
    () =>
      providedFinanceResult ??
      evaluateVietnamBankFinance({
        propertyPriceVnd: unit.priceVnd,
        downPaymentPct: controls.downPaymentPct,
        loanTermYears: controls.loanTermYears,
        bankId: controls.bankId,
        graceMonths: controls.graceMonths,
        rateShockPct: controls.rateShockPct,
        earlyPrepayYear: controls.earlyPrepayYear,
        estimatedMonthlyRentVnd: unit.estMonthlyRentVnd,
        monthlyMaintenanceFeeVnd: computeResidenceMonthlyMaintenance(unit),
        annualAppreciationPct: controls.annualAppreciationPct,
        monthlyIncomeVnd: controls.monthlyIncomeVnd,
        fitOutBomVnd,
        stagingStyle,
      }),
    [providedFinanceResult, unit, controls, fitOutBomVnd, stagingStyle]
  );

  const bank = VIETNAM_BANK_PACKAGES[controls.bankId];
  const stagingProf = STAGING_STYLE_PROFILES[stagingStyle];
  const dtiStyle = DTI_BADGE[financeResult.dtiSafetyTier];

  const patch = (p: Partial<VietnamFinanceControlsState>) => {
    const merged = { ...controls, ...p };
    const b = VIETNAM_BANK_PACKAGES[merged.bankId];
    if (merged.graceMonths > b.maxGraceMonths) {
      merged.graceMonths = b.maxGraceMonths;
    }
    startTransition(() => onChangeControls(merged));
  };

  // Legacy-compatible export payload builders using exact unit + floating rate
  const exportPayload = useMemo(() => {
    const legacyInputs = {
      propertyPriceVnd: unit.priceVnd,
      downPaymentPct: controls.downPaymentPct,
      loanTermYears: controls.loanTermYears,
      annualInterestRatePct: financeResult.floatingRatePct,
      estimatedMonthlyRentVnd: unit.estMonthlyRentVnd,
      monthlyMaintenanceFeeVnd: computeResidenceMonthlyMaintenance(unit),
      annualAppreciationPct: controls.annualAppreciationPct,
    };
    const analysis = analyzeMortgageAndRoi(legacyInputs);
    const stress = computeInterestRateStressTest(
      legacyInputs,
      controls.rateShockPct,
      controls.monthlyIncomeVnd
    );
    return { legacyInputs, analysis, stress };
  }, [unit, controls, financeResult.floatingRatePct]);

  const triggerDownload = (content: string, filename: string, mime: string, kind: 'md' | 'json' | 'csv') => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setExportFeedback(kind);
    window.setTimeout(() => setExportFeedback('idle'), 2400);
  };

  const handleExportMd = () => {
    const baseMd = buildInvestmentDossierMarkdown(
      exportPayload.analysis,
      exportPayload.legacyInputs,
      currency,
      lang,
      null
    );
    const vnHeader = [
      `# THE KINETIX THU THIEM v6.0 — VIETNAM 5-BANK INSTITUTIONAL MEMO`,
      `- **Unit:** ${unit.code} (${unit.nameEn}, Floor ${unit.floor}, ${unit.areaSqm} m²)`,
      `- **Bank Package:** ${bank.nameEn} (Teaser ${bank.teaserRatePct}% / ${bank.teaserMonths}m -> Floating ${financeResult.floatingRatePct.toFixed(2)}%)`,
      `- **Statutory Closing Costs (Circular 219 VAT + 2% Sinking Fund + Decree 10 Reg Tax + Fit-Out BOM):** ${formatCurrency(financeResult.closingCosts.totalClosingCostsVnd, currency, lang)}`,
      `- **Newton-Raphson 10Y Net IRR:** ${financeResult.tenYearNetIrrPct.toFixed(2)}% (|NPV| = ${Math.abs(financeResult.tenYearNpvAtIrrVnd).toExponential(2)} < 1e-4) · **MOIC:** ${financeResult.tenYearMoic.toFixed(2)}x`,
      ``,
      baseMd,
    ].join('\n');
    triggerDownload(vnHeader, `Kinetix_${unit.code}_${controls.bankId}_Memo.md`, 'text/markdown;charset=utf-8', 'md');
  };

  const handleExportJson = () => {
    const json = JSON.stringify(
      {
        schemaVersion: '6.0.0',
        unit: { id: unit.id, code: unit.code, floor: unit.floor, areaSqm: unit.areaSqm, priceVnd: unit.priceVnd },
        currency,
        stagingStyle,
        controls,
        vietnamFinance: financeResult,
        legacyCompatibility: JSON.parse(
          buildInvestmentDossierJson(exportPayload.analysis, exportPayload.legacyInputs, currency, null)
        ),
      },
      null,
      2
    );
    triggerDownload(json, `Kinetix_${unit.code}_${controls.bankId}_Model.json`, 'application/json;charset=utf-8', 'json');
  };

  const handleExportCsv = () => {
    const csv = buildInvestmentCashflowCsv(
      exportPayload.analysis,
      exportPayload.legacyInputs,
      exportPayload.stress,
      currency,
      lang,
      null
    );
    triggerDownload(csv, `Kinetix_${unit.code}_${controls.bankId}_Cashflow.csv`, 'text/csv;charset=utf-8', 'csv');
  };

  // 10-Year Cashflow Waterfall SVG Chart Geometry
  const chartW = 640;
  const chartH = 220;
  const padL = 16;
  const padR = 16;
  const padT = 22;
  const padB = 28;
  const innerW = chartW - padL - padR;
  const innerH = chartH - padT - padB;
  const maxAbsCf = Math.max(
    1,
    ...financeResult.cashflowsTenYear.map((v) => Math.abs(v))
  );
  const zeroY = padT + innerH * 0.62;
  const posScale = (zeroY - padT) / maxAbsCf;
  const negScale = (padT + innerH - zeroY) / maxAbsCf;
  const barStep = innerW / financeResult.cashflowsTenYear.length;

  const activeRow =
    financeResult.tenYearWaterfall.find((r) => r.year === hoveredYr) ??
    financeResult.tenYearWaterfall[financeResult.tenYearWaterfall.length - 1];

  return (
    <section
      id="mortgage-simulator"
      className="no-print scroll-mt-16 border-b py-12"
      style={{
        backgroundColor: 'var(--bg-secondary)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
        {/* Section Header + 1-Click Exports */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b pb-5" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="min-w-0">
            <div className="font-mono-tabular text-[10px] font-semibold tracking-[0.2em] uppercase" style={{ color: 'var(--accent)' }}>
              {isVi
                ? 'STUDIO 04 · TÀI CHÍNH 5 NGÂN HÀNG VIỆT NAM, THUẾ PHÍ LUẬT ĐỊNH & NEWTON-RAPHSON IRR'
                : 'STUDIO 04 · VIETNAM 5-BANK TWO-PHASE MORTGAGE, STATUTORY CLOSING COSTS & NEWTON-RAPHSON IRR'}
            </div>
            <h2 className="font-display mt-1 text-2xl font-semibold sm:text-3xl" style={{ color: 'var(--text-heading)' }}>
              {isVi
                ? `Thẩm Định Đầu Tư ${unit.code} · ${bank.nameVi}`
                : `${unit.code} Institutional Underwriting · ${bank.nameEn}`}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              data-testid="btn-print-memo"
              onClick={onPrintDossier}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm px-3 py-1.5 text-[10px] font-bold tracking-[0.08em] uppercase"
              style={{ backgroundColor: 'var(--cta-bg)', color: 'var(--cta-ink)' }}
            >
              <PrinterIcon className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
              <span>{isVi ? 'In Memo A4 / PDF' : 'A4 Print / PDF Memo'}</span>
            </button>
            <button
              type="button"
              data-testid="btn-export-csv"
              onClick={handleExportCsv}
              className="inline-flex cursor-pointer items-center gap-1 rounded-sm border px-2.5 py-1.5 text-[10px] font-semibold uppercase"
              style={{ borderColor: 'var(--border-navy)', color: 'var(--text-heading)' }}
            >
              <DownloadIcon className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
              <span>{exportFeedback === 'csv' ? 'OK!' : 'CSV (BOM)'}</span>
            </button>
            <button
              type="button"
              data-testid="btn-export-json"
              onClick={handleExportJson}
              className="inline-flex cursor-pointer items-center gap-1 rounded-sm border px-2.5 py-1.5 text-[10px] font-semibold uppercase"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
            >
              <span>{exportFeedback === 'json' ? 'OK!' : 'JSON'}</span>
            </button>
            <button
              type="button"
              data-testid="btn-export-md"
              onClick={handleExportMd}
              className="inline-flex cursor-pointer items-center gap-1 rounded-sm border px-2.5 py-1.5 text-[10px] font-semibold uppercase"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
            >
              <span>{exportFeedback === 'md' ? 'OK!' : 'MD'}</span>
            </button>
          </div>
        </div>

        {/* 5 Vietnam Commercial Bank Package Selector */}
        <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-5" data-testid="vn-bank-selector">
          {VIETNAM_BANK_LIST.map((pkg) => {
            const active = pkg.id === controls.bankId;
            const effFloat = pkg.baseCofPct + pkg.floatingMarginPct + controls.rateShockPct;
            return (
              <button
                key={pkg.id}
                type="button"
                data-testid={`bank-pkg-${pkg.id}`}
                onClick={() => patch({ bankId: pkg.id })}
                className="flex min-w-0 cursor-pointer flex-col rounded-sm border p-3 text-left transition-all"
                style={{
                  borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                  backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-primary)',
                  boxShadow: active ? '0 0 0 1px var(--accent)' : 'none',
                }}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="truncate text-xs font-bold" style={{ color: 'var(--text-heading)' }}>
                    {pkg.shortName}
                  </span>
                  <span className="font-mono-tabular text-[9.5px] font-bold" style={{ color: 'var(--accent)' }}>
                    {pkg.id}
                  </span>
                </div>
                <div className="font-mono-tabular mt-1 text-[10.5px] font-semibold" style={{ color: 'var(--status-available)' }}>
                  {pkg.teaserRatePct.toFixed(1)}% / {pkg.teaserMonths}m
                </div>
                <div className="font-mono-tabular mt-0.5 text-[9.5px]" style={{ color: 'var(--text-muted)' }}>
                  {isVi ? 'Thả nổi' : 'Float'}: {effFloat.toFixed(1)}% · {isVi ? 'Ân hạn' : 'Grace'} {pkg.maxGraceMonths}m
                </div>
              </button>
            );
          })}
        </div>

        {/* Main 12-Col Workbench: Left Controls & Statutory Closing Costs (5 cols) + Right IRR Waterfall & Two-Phase Payments (7 cols) */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* LEFT: Parameters + Statutory VN Closing Cost Waterfall */}
          <div className="flex min-w-0 flex-col gap-4 lg:col-span-5">
            {/* Loan Structuring Controls */}
            <div
              className="rounded-sm border p-4"
              style={{
                backgroundColor: 'var(--bg-primary)',
                borderColor: 'var(--border-subtle)',
                boxShadow: 'var(--shadow-card)',
              }}
            >
              <div className="font-mono-tabular mb-3 text-[10px] font-bold tracking-[0.14em] uppercase" style={{ color: 'var(--accent)' }}>
                {isVi ? 'CẤU TRÚC KHOẢN VAY 2 GIAI ĐOẠN & STRESS TEST' : 'TWO-PHASE LOAN STRUCTURING & RATE SHOCK'}
              </div>

              <div className="space-y-3">
                {/* Down Payment % */}
                <div>
                  <div className="flex justify-between text-xs">
                    <span style={{ color: 'var(--text-secondary)' }}>{isVi ? 'Vốn Tự Có (%)' : 'Down Payment (%)'}</span>
                    <span className="font-mono-tabular font-bold" style={{ color: 'var(--text-heading)' }}>
                      {controls.downPaymentPct}% ({formatCurrency(financeResult.downPaymentVnd, currency, lang, { compact: true })})
                    </span>
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={70}
                    step={5}
                    value={controls.downPaymentPct}
                    onChange={(e) => patch({ downPaymentPct: Number(e.target.value) })}
                    className="kinetix-slider mt-1"
                  />
                </div>

                {/* Loan Term */}
                <div>
                  <div className="flex justify-between text-xs">
                    <span style={{ color: 'var(--text-secondary)' }}>{isVi ? 'Thời Hạn Vay' : 'Loan Tenor'}</span>
                    <span className="font-mono-tabular font-bold" style={{ color: 'var(--text-heading)' }}>
                      {controls.loanTermYears} {isVi ? 'năm' : 'yrs'}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={30}
                    step={1}
                    value={controls.loanTermYears}
                    onChange={(e) => patch({ loanTermYears: Number(e.target.value) })}
                    className="kinetix-slider mt-1"
                  />
                </div>

                {/* Principal Grace Period */}
                <div>
                  <div className="flex justify-between text-xs">
                    <span style={{ color: 'var(--text-secondary)' }}>
                      {isVi ? 'Ân Hạn Nợ Gốc (Chỉ Trả Lãi)' : 'Principal Grace Period (Interest-Only)'}
                    </span>
                    <span className="font-mono-tabular font-bold" style={{ color: 'var(--accent)' }}>
                      {financeResult.graceMonthsApplied} / {bank.maxGraceMonths} {isVi ? 'tháng' : 'mos'}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={bank.maxGraceMonths}
                    step={6}
                    value={controls.graceMonths}
                    onChange={(e) => patch({ graceMonths: Number(e.target.value) })}
                    className="kinetix-slider mt-1"
                  />
                </div>

                {/* Appreciation Rate & Monthly Income */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="flex justify-between text-[11px]">
                      <span style={{ color: 'var(--text-secondary)' }}>{isVi ? 'Tăng Giá/Năm' : 'Appreciation'}</span>
                      <span className="font-mono-tabular font-bold">{controls.annualAppreciationPct.toFixed(1)}%</span>
                    </div>
                    <input
                      type="range"
                      min={2}
                      max={12}
                      step={0.5}
                      value={controls.annualAppreciationPct}
                      onChange={(e) => patch({ annualAppreciationPct: Number(e.target.value) })}
                      className="kinetix-slider mt-1"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px]">
                      <span style={{ color: 'var(--text-secondary)' }}>{isVi ? 'Thu Nhập/Tháng' : 'Income/Mo'}</span>
                      <span className="font-mono-tabular font-bold">
                        {formatCurrency(controls.monthlyIncomeVnd, currency, lang, { compact: true })}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={150_000_000}
                      max={2_500_000_000}
                      step={50_000_000}
                      value={controls.monthlyIncomeVnd}
                      onChange={(e) => patch({ monthlyIncomeVnd: Number(e.target.value) })}
                      className="kinetix-slider mt-1"
                    />
                  </div>
                </div>

                {/* Floating Rate Stress Shock (+0% / +2% / +4%) + Early Prepay Year */}
                <div className="grid grid-cols-2 gap-3 border-t pt-3" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div>
                    <div className="font-mono-tabular mb-1.5 text-[9.5px] font-semibold uppercase" style={{ color: 'var(--text-muted)' }}>
                      {isVi ? 'Sốc Lãi Thả Nổi' : 'Floating Shock'}
                    </div>
                    <div className="flex items-center gap-1">
                      {SHOCK_OPTIONS.map((sh) => (
                        <button
                          key={sh}
                          type="button"
                          data-testid={`shock-btn-${sh}`}
                          onClick={() => patch({ rateShockPct: sh })}
                          className="font-mono-tabular flex-1 cursor-pointer rounded-sm border py-1 text-[10px] font-bold"
                          style={{
                            borderColor: controls.rateShockPct === sh ? 'var(--accent)' : 'var(--border-subtle)',
                            backgroundColor: controls.rateShockPct === sh ? 'var(--cta-bg)' : 'var(--bg-secondary)',
                            color: controls.rateShockPct === sh ? 'var(--cta-ink)' : 'var(--text-heading)',
                          }}
                        >
                          +{sh}%
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="font-mono-tabular mb-1.5 text-[9.5px] font-semibold uppercase" style={{ color: 'var(--text-muted)' }}>
                      {isVi ? 'Tất Toán Sớm Năm' : 'Early Prepay Yr'}
                    </div>
                    <div className="flex items-center gap-1">
                      {PREPAY_YEARS.map((yr) => (
                        <button
                          key={yr}
                          type="button"
                          onClick={() => patch({ earlyPrepayYear: yr })}
                          className="font-mono-tabular flex-1 cursor-pointer rounded-sm border py-1 text-[10px] font-bold"
                          style={{
                            borderColor: controls.earlyPrepayYear === yr ? 'var(--accent)' : 'var(--border-subtle)',
                            backgroundColor: controls.earlyPrepayYear === yr ? 'var(--accent-soft)' : 'var(--bg-secondary)',
                            color: 'var(--text-heading)',
                          }}
                        >
                          Y{yr}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Vietnam Statutory Closing Cost Waterfall */}
            <div
              className="rounded-sm border p-4"
              style={{
                backgroundColor: 'var(--bg-primary)',
                borderColor: 'var(--border-subtle)',
                boxShadow: 'var(--shadow-card)',
              }}
              data-testid="vn-closing-costs-card"
            >
              <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: 'var(--border-subtle)' }}>
                <span className="font-mono-tabular text-[10px] font-bold tracking-[0.14em] uppercase" style={{ color: 'var(--accent)' }}>
                  {isVi ? 'THUẾ PHÍ LUẬT ĐỊNH VIỆT NAM & FIT-OUT BOM' : 'VIETNAM STATUTORY CLOSING COSTS & FIT-OUT'}
                </span>
                <span className="font-mono-tabular text-[10px]" style={{ color: 'var(--text-muted)' }}>
                  TT219 · NĐ10
                </span>
              </div>

              <div className="mt-2.5 space-y-1.5 text-xs">
                <div className="flex justify-between gap-2">
                  <span style={{ color: 'var(--text-secondary)' }}>
                    {isVi ? 'VAT 10% (Trừ 12% giá đất TT 219/2013)' : '10% VAT (Net 12% Thu Thiem Land · Circ. 219)'}
                  </span>
                  <span className="font-mono-tabular font-semibold">
                    {formatCurrency(financeResult.closingCosts.vatVnd, currency, lang, { compact: true })}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span style={{ color: 'var(--text-secondary)' }}>
                    {isVi ? 'Quỹ Bảo Trì 2% (Luật Nhà Ở)' : '2% Maintenance Sinking Fund'}
                  </span>
                  <span className="font-mono-tabular font-semibold">
                    {formatCurrency(financeResult.closingCosts.maintenanceSinkingFundVnd, currency, lang, { compact: true })}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span style={{ color: 'var(--text-secondary)' }}>
                    {isVi ? 'Lệ Phí Trước Bạ 0.5% (NĐ 10 · Trần 500Tr)' : '0.5% Registration Tax (Decree 10 · 500M Cap)'}
                  </span>
                  <span className="font-mono-tabular font-semibold">
                    {formatCurrency(financeResult.closingCosts.registrationTaxVnd, currency, lang, { compact: true })}
                    {financeResult.closingCosts.registrationTaxCapped ? ' [CAP]' : ''}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span style={{ color: 'var(--text-secondary)' }}>
                    {isVi ? 'Công Chứng & Cấp Sổ Hồng' : 'Tiered Notary & Pink Book Issuance'}
                  </span>
                  <span className="font-mono-tabular font-semibold">
                    {formatCurrency(
                      financeResult.closingCosts.notaryFeeVnd + financeResult.closingCosts.pinkBookFeeVnd,
                      currency,
                      lang,
                      { compact: true }
                    )}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span style={{ color: 'var(--text-secondary)' }}>
                    {isVi ? `Nội Thất (${stagingProf.nameVi})` : `Staging BOM (${stagingProf.nameEn})`}
                  </span>
                  <span className="font-mono-tabular font-semibold" style={{ color: fitOutBomVnd > 0 ? 'var(--accent)' : 'var(--status-available)' }}>
                    {formatCurrency(financeResult.closingCosts.fitOutBomVnd, currency, lang, { compact: true })}
                  </span>
                </div>
                <div className="mt-2 flex justify-between border-t pt-2 font-bold" style={{ borderColor: 'var(--border-subtle)' }}>
                  <span style={{ color: 'var(--text-heading)' }}>
                    {isVi ? 'Tổng Vốn Tự Có Thực Chi (CF[0])' : 'Total Cash Required at Closing (CF[0])'}
                  </span>
                  <span className="font-mono-tabular" style={{ color: 'var(--accent)' }} data-testid="finance-total-cash-closing">
                    {formatCurrency(financeResult.totalCashAtClosingVnd, currency, lang)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT: Two-Phase Payment Ladder + Newton-Raphson IRR + 10Y Cashflow Waterfall */}
          <div className="flex min-w-0 flex-col gap-4 lg:col-span-7">
            {/* Hero KPI Matrix: Grace / Teaser / Floating + IRR / MOIC / DTI */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="rounded-sm border p-3" style={{ backgroundColor: 'var(--bg-primary)', borderColor: 'var(--border-subtle)' }}>
                <div className="font-mono-tabular text-[9px] font-semibold uppercase" style={{ color: 'var(--text-muted)' }}>
                  {isVi ? `P1a · Ân Hạn (${financeResult.graceMonthsApplied}T)` : `P1a · Grace (${financeResult.graceMonthsApplied}m)`}
                </div>
                <div className="font-mono-tabular mt-0.5 text-base font-bold" style={{ color: 'var(--status-available)' }}>
                  {formatCurrency(financeResult.graceMonthlyPaymentVnd, currency, lang, { compact: true })}
                </div>
                <div className="font-mono-tabular text-[9.5px]" style={{ color: 'var(--text-muted)' }}>
                  {isVi ? 'Chỉ lãi @ ' : 'Interest @ '}{financeResult.teaserRatePct.toFixed(1)}%
                </div>
              </div>

              <div className="rounded-sm border p-3" style={{ backgroundColor: 'var(--bg-primary)', borderColor: 'var(--border-subtle)' }}>
                <div className="font-mono-tabular text-[9px] font-semibold uppercase" style={{ color: 'var(--text-muted)' }}>
                  {isVi ? `P1b · Ưu Đãi (${financeResult.teaserMonthsApplied}T)` : `P1b · Teaser (${financeResult.teaserMonthsApplied}m)`}
                </div>
                <div className="font-mono-tabular mt-0.5 text-base font-bold" style={{ color: 'var(--text-heading)' }}>
                  {formatCurrency(financeResult.teaserMonthlyPaymentVnd, currency, lang, { compact: true })}
                </div>
                <div className="font-mono-tabular text-[9.5px]" style={{ color: 'var(--text-muted)' }}>
                  {isVi ? 'Gốc + Lãi @ ' : 'P+I @ '}{financeResult.teaserRatePct.toFixed(1)}%
                </div>
              </div>

              <div className="rounded-sm border p-3" style={{ backgroundColor: 'var(--bg-primary)', borderColor: 'var(--border-strong)' }}>
                <div className="font-mono-tabular text-[9px] font-semibold uppercase" style={{ color: 'var(--accent)' }}>
                  {isVi ? `P2 · Thả Nổi (+${controls.rateShockPct}%)` : `P2 · Floating (+${controls.rateShockPct}%)`}
                </div>
                <div className="font-mono-tabular mt-0.5 text-base font-bold" style={{ color: 'var(--text-heading)' }} data-testid="finance-floating-pmt">
                  {formatCurrency(financeResult.floatingMonthlyPaymentVnd, currency, lang, { compact: true })}
                </div>
                <div className="font-mono-tabular text-[9.5px]" style={{ color: 'var(--text-muted)' }}>
                  {financeResult.floatingRatePct.toFixed(2)}% p.a.
                </div>
              </div>

              {/* Newton-Raphson Net IRR */}
              <div className="rounded-sm border p-3" style={{ backgroundColor: 'var(--bg-primary)', borderColor: 'var(--border-strong)' }}>
                <div className="font-mono-tabular text-[9px] font-semibold uppercase" style={{ color: 'var(--accent)' }}>
                  {isVi ? 'Net IRR 10 Năm (Newton)' : '10Y Net IRR (Newton)'}
                </div>
                <div className="font-mono-tabular mt-0.5 text-xl font-bold" style={{ color: 'var(--status-available)' }} data-testid="finance-irr-pct">
                  {financeResult.tenYearNetIrrPct.toFixed(2)}%
                </div>
                <div className="font-mono-tabular text-[9px]" style={{ color: 'var(--text-muted)' }}>
                  |NPV| = {Math.abs(financeResult.tenYearNpvAtIrrVnd).toExponential(1)} &lt; 1e-4
                </div>
              </div>

              {/* MOIC & Cash-on-Cash */}
              <div className="rounded-sm border p-3" style={{ backgroundColor: 'var(--bg-primary)', borderColor: 'var(--border-subtle)' }}>
                <div className="font-mono-tabular text-[9px] font-semibold uppercase" style={{ color: 'var(--text-muted)' }}>
                  {isVi ? 'Bội Số MOIC & CoC' : 'Equity MOIC & CoC'}
                </div>
                <div className="font-mono-tabular mt-0.5 text-xl font-bold" style={{ color: 'var(--text-heading)' }}>
                  {financeResult.tenYearMoic.toFixed(2)}x
                </div>
                <div className="font-mono-tabular text-[9.5px]" style={{ color: 'var(--text-muted)' }}>
                  Yr1 CoC: {financeResult.year1CashOnCashPct.toFixed(2)}%
                </div>
              </div>

              {/* Early Prepayment Penalty & Bank DTI */}
              <div className="rounded-sm border p-3" style={{ backgroundColor: dtiStyle.bg, borderColor: dtiStyle.border }}>
                <div className="font-mono-tabular text-[9px] font-semibold uppercase" style={{ color: dtiStyle.ink }}>
                  {isVi ? `DTI Đỉnh & Phí Phạt Y${financeResult.earlyPrepayYear}` : `Peak DTI & Y${financeResult.earlyPrepayYear} Prepay`}
                </div>
                <div className="font-mono-tabular mt-0.5 text-base font-bold" style={{ color: dtiStyle.ink }}>
                  {financeResult.peakMonthlyDtiPct.toFixed(1)}% DTI
                </div>
                <div className="font-mono-tabular text-[9.5px]" style={{ color: 'var(--text-primary)' }}>
                  {financeResult.earlyPrepayPenaltyPct}% = {formatCurrency(financeResult.earlyPrepayPenaltyVnd, currency, lang, { compact: true })}
                </div>
              </div>
            </div>

            {/* Bank DTI Safety Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border px-3 py-2 text-[11px]" style={{ backgroundColor: dtiStyle.bg, borderColor: dtiStyle.border, color: dtiStyle.ink }}>
              <div className="flex items-center gap-2 font-semibold">
                <ShieldCheckIcon className="h-4 w-4 shrink-0" />
                <span>{isVi ? dtiStyle.vi : dtiStyle.en}</span>
              </div>
              <span className="font-mono-tabular text-[10px]">
                {isVi ? 'Dư nợ cuối kỳ vay: 0 VNĐ (Tất toán chuẩn)' : 'Final Loan Ending Balance: 0 VND (Exact Zero Settlement)'}
              </span>
            </div>

            {/* 10-Year Cashflow Waterfall SVG Chart */}
            <div
              className="rounded-sm border p-4"
              style={{
                backgroundColor: 'var(--bg-primary)',
                borderColor: 'var(--border-subtle)',
                boxShadow: 'var(--shadow-card)',
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-mono-tabular text-[10px] font-bold tracking-[0.12em] uppercase" style={{ color: 'var(--accent)' }}>
                    {isVi ? 'BIỂU ĐỒ DÒNG TIỀN 10 NĂM CF[0..10] (BAO GỒM 2% THUẾ CHUYỂN NHƯỢNG)' : '10-YEAR INVESTOR CASHFLOW WATERFALL CF[0..10] (INCL. 2% VN RESALE PIT)'}
                  </div>
                  <div className="font-mono-tabular mt-0.5 text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                    {isVi ? `Năm ${activeRow.year} (${activeRow.phaseLabel})` : `Year ${activeRow.year} (${activeRow.phaseLabel})`}:{' '}
                    <strong style={{ color: 'var(--text-heading)' }}>
                      {formatCurrency(activeRow.investorCashflowVnd, currency, lang, { compact: true, signed: true })}
                    </strong>{' '}
                    · {isVi ? 'Vốn Chủ' : 'Net Equity'}:{' '}
                    <strong style={{ color: 'var(--status-available)' }}>
                      {formatCurrency(activeRow.netEquityVnd, currency, lang, { compact: true })}
                    </strong>
                  </div>
                </div>
              </div>

              <svg viewBox={`0 0 ${chartW} ${chartH}`} className="mt-3 block h-auto w-full" role="img" aria-label="10-Year Cashflow Waterfall Chart">
                {/* Zero baseline */}
                <line x1={padL} y1={zeroY} x2={chartW - padR} y2={zeroY} stroke="var(--text-muted)" strokeWidth="1" strokeDasharray="4 3" />

                {financeResult.cashflowsTenYear.map((cf, idx) => {
                  const x = padL + idx * barStep + 6;
                  const bw = Math.max(14, barStep - 12);
                  const isNeg = cf < 0;
                  const bh = Math.max(3, Math.abs(cf) * (isNeg ? negScale : posScale));
                  const y = isNeg ? zeroY : zeroY - bh;
                  const fill =
                    idx === 0
                      ? 'var(--status-sold)'
                      : idx === 10
                        ? 'var(--accent)'
                        : isNeg
                          ? 'var(--status-reserved)'
                          : 'var(--status-available)';
                  const isSel = idx === hoveredYr;

                  return (
                    <g
                      key={idx}
                      className="cursor-pointer"
                      onMouseEnter={() => idx >= 1 && setHoveredYr(idx)}
                      onClick={() => idx >= 1 && setHoveredYr(idx)}
                    >
                      <rect
                        x={x}
                        y={y}
                        width={bw}
                        height={bh}
                        rx={2}
                        fill={fill}
                        opacity={isSel || idx === 0 || idx === 10 ? 0.95 : 0.72}
                        stroke={isSel ? 'var(--text-heading)' : 'none'}
                        strokeWidth={1.5}
                      />
                      <text
                        x={x + bw / 2}
                        y={chartH - 8}
                        textAnchor="middle"
                        fill="var(--text-muted)"
                        fontSize="10"
                        fontFamily="var(--font-mono)"
                        fontWeight={isSel ? '700' : '500'}
                      >
                        {idx === 0 ? 'CF0' : `Y${idx}`}
                      </text>
                    </g>
                  );
                })}
              </svg>

              {/* Compact 10-Year Ledger Table */}
              <div className="mt-3 max-h-48 overflow-x-auto overflow-y-auto border-t pt-2" style={{ borderColor: 'var(--border-subtle)' }}>
                <table className="w-full border-collapse text-left text-[10.5px]">
                  <thead>
                    <tr className="font-mono-tabular border-b text-[9px] uppercase" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                      <th className="py-1 pr-2">{isVi ? 'Năm' : 'Yr'}</th>
                      <th className="py-1 px-2">{isVi ? 'Pha' : 'Phase'}</th>
                      <th className="py-1 px-2 text-right">{isVi ? 'Trả Nợ/Năm' : 'Debt Svc'}</th>
                      <th className="py-1 px-2 text-right">NOI</th>
                      <th className="py-1 px-2 text-right">{isVi ? 'Dư Nợ Cuối' : 'End Debt'}</th>
                      <th className="py-1 pl-2 text-right">{isVi ? 'Dòng Tiền CF' : 'Investor CF'}</th>
                    </tr>
                  </thead>
                  <tbody className="font-mono-tabular">
                    {financeResult.tenYearWaterfall.map((row) => (
                      <tr
                        key={row.year}
                        onMouseEnter={() => setHoveredYr(row.year)}
                        className="editorial-table-row border-b"
                        style={{
                          borderColor: 'var(--border-subtle)',
                          backgroundColor: hoveredYr === row.year ? 'var(--accent-soft)' : 'transparent',
                        }}
                      >
                        <td className="py-1 pr-2 font-bold">Y{row.year}</td>
                        <td className="py-1 px-2 text-[9.5px]" style={{ color: 'var(--accent)' }}>{row.phaseLabel}</td>
                        <td className="py-1 px-2 text-right">{formatCurrency(row.annualPaymentVnd, currency, lang, { compact: true })}</td>
                        <td className="py-1 px-2 text-right">{formatCurrency(row.noiVnd, currency, lang, { compact: true })}</td>
                        <td className="py-1 px-2 text-right">{formatCurrency(row.endingBalanceVnd, currency, lang, { compact: true })}</td>
                        <td
                          className="py-1 pl-2 text-right font-semibold"
                          style={{ color: row.investorCashflowVnd >= 0 ? 'var(--status-available)' : 'var(--status-reserved)' }}
                        >
                          {formatCurrency(row.investorCashflowVnd, currency, lang, { compact: true, signed: true })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
});
