import React, { useMemo } from 'react';
import type {
  CurrencyCode,
  ResidenceUnit36,
  StagingStyle,
} from '../types/studioContract';
import type { Language } from '../types/proptech';
import {
  evaluateVietnamBankFinance,
  type VietnamInstitutionalFinanceResult,
} from '../engines/mortgageEngine';
import { STAGING_STYLE_PROFILES, computeStagingFitOutBom } from '../engines/floorplanCadEngine';
import { computeResidenceMonthlyMaintenance } from '../engines/residenceEngine';
import { probeAllLandmarksForUnit } from '../engines/sightlineEngine';
import { computeUnitMicroclimate } from '../engines/microclimateEngine';
import { formatCurrency, formatPricePerSqm } from '../engines/currencyEngine';
import type { VietnamFinanceControlsState } from './MortgageSimulator';

export interface PrintableDossierProps {
  unit: ResidenceUnit36;
  stagingStyle: StagingStyle;
  finance?: VietnamInstitutionalFinanceResult;
  financeControls?: VietnamFinanceControlsState;
  currency: CurrencyCode;
  lang: Language;
}

const DEFAULT_PRINT_CONTROLS: VietnamFinanceControlsState = {
  bankId: 'VCB',
  downPaymentPct: 30,
  loanTermYears: 20,
  graceMonths: 12,
  rateShockPct: 2,
  earlyPrepayYear: 2,
  annualAppreciationPct: 7.0,
  monthlyIncomeVnd: 950_000_000,
};

export const PrintableDossier: React.FC<PrintableDossierProps> = ({
  unit,
  stagingStyle,
  finance: providedFinance,
  financeControls,
  currency,
  lang,
}) => {
  const isVi = lang === 'vi';
  const staging = STAGING_STYLE_PROFILES[stagingStyle];
  const sightlines = useMemo(() => probeAllLandmarksForUnit(unit), [unit]);
  const micro = useMemo(() => computeUnitMicroclimate(unit), [unit]);

  const finance = useMemo(() => {
    if (providedFinance) return providedFinance;
    const ctrl = financeControls ?? DEFAULT_PRINT_CONTROLS;
    const bom = computeStagingFitOutBom(unit, stagingStyle);
    return evaluateVietnamBankFinance({
      propertyPriceVnd: unit.priceVnd,
      downPaymentPct: ctrl.downPaymentPct,
      loanTermYears: ctrl.loanTermYears,
      bankId: ctrl.bankId,
      graceMonths: ctrl.graceMonths,
      rateShockPct: ctrl.rateShockPct,
      earlyPrepayYear: ctrl.earlyPrepayYear,
      estimatedMonthlyRentVnd: unit.estMonthlyRentVnd,
      monthlyMaintenanceFeeVnd: computeResidenceMonthlyMaintenance(unit),
      annualAppreciationPct: ctrl.annualAppreciationPct,
      monthlyIncomeVnd: ctrl.monthlyIncomeVnd,
      fitOutBomVnd: bom.totalFitOutDeltaVnd,
      stagingStyle,
    });
  }, [providedFinance, financeControls, unit, stagingStyle]);

  return (
    <article className="print-only-dossier p-6 text-[#141E30]">
      {/* Masthead */}
      <header className="flex items-end justify-between border-b-2 border-[#0B1628] pb-4">
        <div>
          <div className="font-mono-tabular text-[10px] font-bold tracking-[0.22em] text-[#9E762E] uppercase">
            THE KINETIX THU THIEM v6.0 · INSTITUTIONAL INVESTMENT MEMORANDUM
          </div>
          <h1 className="font-display mt-1 text-3xl font-bold text-[#0B1628]">
            {unit.code} — {isVi ? unit.nameVi : unit.nameEn}
          </h1>
          <p className="mt-0.5 text-xs text-[#475569]">
            Floor {unit.floor} ({unit.elevationM}m) · {unit.areaSqm.toFixed(2)} m² NSA ({unit.interiorAreaSqm.toFixed(1)} interior + {unit.terraceSqm.toFixed(1)} loggia) · {isVi ? unit.facingLabelVi : unit.facingLabelEn}
          </p>
        </div>
        <div className="text-right font-mono-tabular text-xs">
          <div className="font-bold text-[#0B1628]">{formatCurrency(unit.priceVnd, currency, lang)}</div>
          <div className="text-[#9E762E]">{formatPricePerSqm(unit.priceVnd, unit.areaSqm, currency, lang)}</div>
          <div className="text-[10px] text-[#64748B]">TVT Studio · Private Client Advisory</div>
        </div>
      </header>

      {/* Executive Summary Grid */}
      <section className="print-break-avoid mt-5 grid grid-cols-4 gap-3">
        <div className="border border-[#CBD5E1] p-2.5">
          <div className="font-mono-tabular text-[9px] text-[#64748B] uppercase">Bank Package</div>
          <div className="font-mono-tabular mt-1 text-xs font-bold">{finance.bank.nameEn}</div>
          <div className="font-mono-tabular text-[10px] text-[#0F6A4F]">
            {finance.teaserRatePct}% ({finance.teaserMonthsApplied}m) -&gt; {finance.floatingRatePct.toFixed(2)}%
          </div>
        </div>
        <div className="border border-[#CBD5E1] p-2.5">
          <div className="font-mono-tabular text-[9px] text-[#64748B] uppercase">10Y Net IRR (Newton)</div>
          <div className="font-mono-tabular mt-1 text-base font-bold text-[#0F6A4F]">
            {finance.tenYearNetIrrPct.toFixed(2)}%
          </div>
          <div className="font-mono-tabular text-[10px] text-[#475569]">
            MOIC {finance.tenYearMoic.toFixed(2)}x · |NPV| &lt; 1e-4
          </div>
        </div>
        <div className="border border-[#CBD5E1] p-2.5">
          <div className="font-mono-tabular text-[9px] text-[#64748B] uppercase">Total Cash at Closing</div>
          <div className="font-mono-tabular mt-1 text-sm font-bold text-[#0B1628]">
            {formatCurrency(finance.totalCashAtClosingVnd, currency, lang)}
          </div>
          <div className="font-mono-tabular text-[10px] text-[#475569]">
            Incl. VN Statutory + {staging.nameEn}
          </div>
        </div>
        <div className="border border-[#CBD5E1] p-2.5">
          <div className="font-mono-tabular text-[9px] text-[#64748B] uppercase">Sightlines & Microclimate</div>
          <div className="font-mono-tabular mt-1 text-sm font-bold text-[#0F6A4F]">
            {sightlines.clearCount}/4 CLEAR ({sightlines.overallClearancePct}%)
          </div>
          <div className="font-mono-tabular text-[10px] text-[#475569]">
            {micro.interiorAcousticDb} dB · {micro.windSpeedMs} m/s · PM {micro.pm25UgM3}
          </div>
        </div>
      </section>

      {/* Statutory Vietnam Closing Cost Breakdown */}
      <section className="print-break-avoid mt-5">
        <h2 className="font-mono-tabular border-b border-[#0B1628] pb-1 text-xs font-bold uppercase">
          1. Vietnam Statutory Closing-Cost Waterfall & Staging BOM
        </h2>
        <table className="mt-2 w-full border-collapse text-xs">
          <tbody>
            <tr className="border-b border-[#E2E8F0]">
              <td className="py-1">Developer List Contract Price</td>
              <td className="py-1 text-right font-mono-tabular font-semibold">{formatCurrency(finance.closingCosts.propertyPriceVnd, currency, lang)}</td>
            </tr>
            <tr className="border-b border-[#E2E8F0]">
              <td className="py-1">Circular 219/2013 VAT (10% net of 12% Thu Thiem land deduction)</td>
              <td className="py-1 text-right font-mono-tabular">{formatCurrency(finance.closingCosts.vatVnd, currency, lang)}</td>
            </tr>
            <tr className="border-b border-[#E2E8F0]">
              <td className="py-1">2% Maintenance Sinking Fund (Housing Law)</td>
              <td className="py-1 text-right font-mono-tabular">{formatCurrency(finance.closingCosts.maintenanceSinkingFundVnd, currency, lang)}</td>
            </tr>
            <tr className="border-b border-[#E2E8F0]">
              <td className="py-1">Decree 10/2022 Registration Tax (0.5%, 500M VND statutory cap)</td>
              <td className="py-1 text-right font-mono-tabular">{formatCurrency(finance.closingCosts.registrationTaxVnd, currency, lang)}</td>
            </tr>
            <tr className="border-b border-[#E2E8F0]">
              <td className="py-1">Notary, Pink Book & Interior Staging ({staging.nameEn})</td>
              <td className="py-1 text-right font-mono-tabular">
                {formatCurrency(
                  finance.closingCosts.notaryFeeVnd + finance.closingCosts.pinkBookFeeVnd + finance.closingCosts.fitOutBomVnd,
                  currency,
                  lang
                )}
              </td>
            </tr>
            <tr className="font-bold">
              <td className="py-1.5">Total Acquisition Capital (Property + All Closing Costs)</td>
              <td className="py-1.5 text-right font-mono-tabular">{formatCurrency(finance.closingCosts.totalAcquisitionCostVnd, currency, lang)}</td>
            </tr>
          </tbody>
        </table>
      </section>

      {/* 10-Year Cashflow Schedule */}
      <section className="print-break-avoid mt-5">
        <h2 className="font-mono-tabular border-b border-[#0B1628] pb-1 text-xs font-bold uppercase">
          2. 10-Year Two-Phase Amortization & Investor Cashflow Schedule
        </h2>
        <table className="mt-2 w-full border-collapse text-left font-mono-tabular text-[10.5px]">
          <thead>
            <tr className="border-b border-[#0B1628]">
              <th className="py-1">Yr</th>
              <th className="py-1">Phase</th>
              <th className="py-1 text-right">Debt Service</th>
              <th className="py-1 text-right">Net Operating Inc</th>
              <th className="py-1 text-right">Ending Debt</th>
              <th className="py-1 text-right">Investor CF[t]</th>
            </tr>
          </thead>
          <tbody>
            {finance.tenYearWaterfall.map((r) => (
              <tr key={r.year} className="border-b border-[#E2E8F0]">
                <td className="py-1 font-bold">Y{r.year}</td>
                <td className="py-1">{r.phaseLabel}</td>
                <td className="py-1 text-right">{formatCurrency(r.annualPaymentVnd, currency, lang, { compact: true })}</td>
                <td className="py-1 text-right">{formatCurrency(r.noiVnd, currency, lang, { compact: true })}</td>
                <td className="py-1 text-right">{formatCurrency(r.endingBalanceVnd, currency, lang, { compact: true })}</td>
                <td className="py-1 text-right font-semibold">{formatCurrency(r.investorCashflowVnd, currency, lang, { compact: true, signed: true })}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <footer className="mt-6 border-t border-[#CBD5E1] pt-2 text-[9.5px] text-[#64748B]">
        Generated deterministically by The Kinetix Thu Thiem v6.0 Institutional Underwriting Engine · Shared Golden-Vector Parity across TypeScript & .NET 10.
      </footer>
    </article>
  );
};
