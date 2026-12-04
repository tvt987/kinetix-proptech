import type {
  AmortizationYearRow,
  Currency,
  DtiSafetyTier,
  EquityProjectionPoint,
  InterestStressScenario,
  InterestStressTestSummary,
  Language,
  MortgageAnalysisResult,
  MortgageInputs,
  Residence,
} from '../types/proptech';
import type { CurrencyCode, StagingStyle } from '../types/studioContract';
import { convertVndToCurrency, formatCurrency } from './currencyEngine';

/**
 * Standard fixed-rate annuity PMT formula:
 * PMT = P * r * (1 + r)^n / ((1 + r)^n - 1)
 */
export function calculateMonthlyPMT(
  principal: number,
  annualInterestRatePct: number,
  loanTermYears: number
): number {
  if (principal <= 0 || loanTermYears <= 0) return 0;
  const totalMonths = Math.round(loanTermYears * 12);
  if (annualInterestRatePct <= 0) {
    return principal / totalMonths;
  }
  const monthlyRate = annualInterestRatePct / 100 / 12;
  const growthFactor = Math.pow(1 + monthlyRate, totalMonths);
  return (principal * monthlyRate * growthFactor) / (growthFactor - 1);
}

/**
 * Generates an exact month-by-month amortized loan schedule aggregated by year.
 * Guarantees exact 0 ending balance in the final year without floating-point drift.
 */
export function generateAmortizationSchedule(
  principal: number,
  annualInterestRatePct: number,
  loanTermYears: number
): AmortizationYearRow[] {
  if (principal <= 0 || loanTermYears <= 0) return [];

  const totalMonths = Math.round(loanTermYears * 12);
  const monthlyRate = annualInterestRatePct > 0 ? annualInterestRatePct / 100 / 12 : 0;
  const scheduledPmt = calculateMonthlyPMT(principal, annualInterestRatePct, loanTermYears);

  let balance = principal;
  let cumulativeInterest = 0;
  let cumulativePrincipal = 0;
  const rows: AmortizationYearRow[] = [];

  for (let year = 1; year <= loanTermYears; year++) {
    const openingBalance = balance;
    let yearPrincipal = 0;
    let yearInterest = 0;
    let yearPayment = 0;

    for (let m = 1; m <= 12; m++) {
      const monthIndex = (year - 1) * 12 + m;
      if (monthIndex > totalMonths || balance <= 0) break;

      const interestForMonth = balance * monthlyRate;
      let principalForMonth = scheduledPmt - interestForMonth;
      let actualPayment = scheduledPmt;

      // Exact final-month settlement to guarantee 0 ending balance
      if (monthIndex === totalMonths || principalForMonth >= balance) {
        principalForMonth = balance;
        actualPayment = principalForMonth + interestForMonth;
      }

      balance = Math.max(0, balance - principalForMonth);
      if (monthIndex === totalMonths) {
        balance = 0;
      }

      yearPrincipal += principalForMonth;
      yearInterest += interestForMonth;
      yearPayment += actualPayment;
    }

    cumulativeInterest += yearInterest;
    cumulativePrincipal += yearPrincipal;

    rows.push({
      year,
      openingBalanceVnd: Math.round(openingBalance),
      annualPaymentVnd: Math.round(yearPayment),
      principalPaidVnd: Math.round(yearPrincipal),
      interestPaidVnd: Math.round(yearInterest),
      endingBalanceVnd: year === loanTermYears ? 0 : Math.round(balance),
      cumulativeInterestVnd: Math.round(cumulativeInterest),
      cumulativePrincipalVnd: Math.round(cumulativePrincipal),
    });
  }

  return rows;
}

/**
 * Computes complete institutional mortgage + rental yield + 10-year equity analysis.
 */
export function analyzeMortgageAndRoi(inputs: MortgageInputs): MortgageAnalysisResult {
  const propertyPrice = Math.max(0, inputs.propertyPriceVnd);
  const downPct = Math.min(95, Math.max(5, inputs.downPaymentPct));
  const loanTermYears = Math.min(35, Math.max(1, Math.round(inputs.loanTermYears)));
  const annualRate = Math.max(0, inputs.annualInterestRatePct);
  const monthlyRent = Math.max(0, inputs.estimatedMonthlyRentVnd);
  const monthlyMaintenance = Math.max(0, inputs.monthlyMaintenanceFeeVnd);
  const appreciationRate = inputs.annualAppreciationPct / 100;
  const vacancyMonths = inputs.vacancyMonthsPerYear ?? 0.8;
  const taxAndMgmtRate = (inputs.managementAndTaxRatePct ?? 10) / 100;

  const downPaymentVnd = Math.round(propertyPrice * (downPct / 100));
  const loanPrincipalVnd = Math.max(0, propertyPrice - downPaymentVnd);

  const monthlyPaymentExact = calculateMonthlyPMT(loanPrincipalVnd, annualRate, loanTermYears);
  const amortizationSchedule = generateAmortizationSchedule(loanPrincipalVnd, annualRate, loanTermYears);

  const totalPaymentsVnd = Math.round(monthlyPaymentExact * loanTermYears * 12);
  const totalInterestVnd = Math.max(0, totalPaymentsVnd - loanPrincipalVnd);
  const interestToPrincipalRatio = loanPrincipalVnd > 0 ? totalInterestVnd / loanPrincipalVnd : 0;

  // Rental Yield Math
  const grossAnnualRentVnd = Math.round(monthlyRent * 12);
  const effectiveAnnualRentVnd = monthlyRent * Math.max(0, 12 - vacancyMonths);
  const annualMaintenanceVnd = monthlyMaintenance * 12;
  const annualTaxAndMgmtVnd = effectiveAnnualRentVnd * taxAndMgmtRate;
  const annualOperatingCostsVnd = Math.round(
    annualMaintenanceVnd + annualTaxAndMgmtVnd + monthlyRent * vacancyMonths
  );
  const netAnnualRentVnd = Math.max(
    0,
    Math.round(effectiveAnnualRentVnd - annualMaintenanceVnd - annualTaxAndMgmtVnd)
  );

  const grossRentalYieldPct = propertyPrice > 0 ? (grossAnnualRentVnd / propertyPrice) * 100 : 0;
  const netRentalYieldPct = propertyPrice > 0 ? (netAnnualRentVnd / propertyPrice) * 100 : 0;

  const monthlyNetRentVnd = netAnnualRentVnd / 12;
  const monthlyNetCashFlowVnd = Math.round(monthlyNetRentVnd - monthlyPaymentExact);
  const annualNetCashFlowVnd = netAnnualRentVnd - monthlyPaymentExact * 12;
  const cashOnCashReturnPct = downPaymentVnd > 0 ? (annualNetCashFlowVnd / downPaymentVnd) * 100 : 0;

  // 10-Year Equity & Wealth Projection (Years 0 to 10)
  const tenYearProjection: EquityProjectionPoint[] = [];
  let cumulativeNetRent = 0;

  for (let yr = 1; yr <= 10; yr++) {
    const propertyValue = Math.round(propertyPrice * Math.pow(1 + appreciationRate, yr));
    const debtRow = amortizationSchedule.find((r) => r.year === yr);
    const remainingDebt = yr > loanTermYears ? 0 : (debtRow?.endingBalanceVnd ?? 0);
    const netEquity = Math.max(0, propertyValue - remainingDebt);
    // Conservative 3% annual rental escalation
    const yearNetRent = Math.round(netAnnualRentVnd * Math.pow(1.03, yr - 1));
    cumulativeNetRent += yearNetRent;

    const totalWealth = netEquity + cumulativeNetRent;
    const roiPct = downPaymentVnd > 0 ? ((totalWealth - downPaymentVnd) / downPaymentVnd) * 100 : 0;

    tenYearProjection.push({
      year: yr,
      propertyValueVnd: propertyValue,
      remainingDebtVnd: remainingDebt,
      netEquityVnd: netEquity,
      cumulativeNetRentVnd: cumulativeNetRent,
      totalWealthVnd: totalWealth,
      roiPct,
    });
  }

  const yr10 = tenYearProjection[tenYearProjection.length - 1];
  const tenYearEquityGainVnd = yr10 ? yr10.netEquityVnd - downPaymentVnd : 0;
  const tenYearTotalRoiPct = yr10 ? yr10.roiPct : 0;

  return {
    propertyPriceVnd: propertyPrice,
    downPaymentVnd,
    loanPrincipalVnd,
    monthlyPaymentVnd: Math.round(monthlyPaymentExact),
    totalPaymentsVnd,
    totalInterestVnd,
    interestToPrincipalRatio,
    grossAnnualRentVnd,
    annualOperatingCostsVnd,
    netAnnualRentVnd,
    grossRentalYieldPct,
    netRentalYieldPct,
    monthlyNetCashFlowVnd,
    cashOnCashReturnPct,
    tenYearEquityGainVnd,
    tenYearTotalRoiPct,
    amortizationSchedule,
    tenYearProjection,
  };
}

/**
 * Generates an executive Markdown investment dossier for 1-click export.
 */
export function buildInvestmentDossierMarkdown(
  analysis: MortgageAnalysisResult,
  inputs: MortgageInputs,
  currency: Currency | CurrencyCode,
  lang: Language,
  residence: Residence | null
): string {
  const fmt = (v: number) => formatCurrency(v, currency, lang);
  const title = residence
    ? `${residence.code} — ${lang === 'vi' ? residence.nameVi : residence.nameEn} (Floor ${residence.floor})`
    : lang === 'vi'
      ? 'Tài Sản BĐS Tùy Chỉnh'
      : 'Custom Property Underwriting';

  const lines = [
    `# KINETIX PROPTECH — INVESTMENT UNDERWRITING DOSSIER`,
    ``,
    `- **Asset:** ${title}`,
    `- **Valuation:** ${fmt(analysis.propertyPriceVnd)}`,
    `- **Down Payment (${inputs.downPaymentPct}%):** ${fmt(analysis.downPaymentVnd)}`,
    `- **Loan Principal:** ${fmt(analysis.loanPrincipalVnd)}`,
    `- **Terms:** ${inputs.loanTermYears} years @ ${inputs.annualInterestRatePct.toFixed(2)}% p.a.`,
    `- **Appreciation Forecast:** ${inputs.annualAppreciationPct.toFixed(1)}% / year`,
    ``,
    `## Key Financial Metrics`,
    ``,
    `| Metric | Value |`,
    `| --- | --- |`,
    `| Monthly Mortgage Payment (PMT) | ${fmt(analysis.monthlyPaymentVnd)} |`,
    `| Total Interest Paid | ${fmt(analysis.totalInterestVnd)} |`,
    `| Gross Rental Yield | ${analysis.grossRentalYieldPct.toFixed(2)}% |`,
    `| Net Rental Yield (Post-Fee & Tax) | ${analysis.netRentalYieldPct.toFixed(2)}% |`,
    `| Monthly Net Cash Flow | ${fmt(analysis.monthlyNetCashFlowVnd)} |`,
    `| Cash-on-Cash Return | ${analysis.cashOnCashReturnPct.toFixed(2)}% |`,
    `| Year 10 Net Equity Gain | ${fmt(analysis.tenYearEquityGainVnd)} |`,
    `| 10-Year Total Wealth ROI | ${analysis.tenYearTotalRoiPct.toFixed(1)}% |`,
    ``,
    `## 10-Year Equity Projection`,
    ``,
    `| Year | Projected Value | Remaining Debt | Net Equity | Cumulative Net Rent | Total ROI |`,
    `| ---: | ---: | ---: | ---: | ---: | ---: |`,
    ...analysis.tenYearProjection.map(
      (pt) =>
        `| Yr ${pt.year} | ${fmt(pt.propertyValueVnd)} | ${fmt(pt.remainingDebtVnd)} | ${fmt(pt.netEquityVnd)} | ${fmt(pt.cumulativeNetRentVnd)} | ${pt.roiPct.toFixed(1)}% |`
    ),
    ``,
    `## Amortization Schedule (Summary)`,
    ``,
    `| Year | Opening Balance | Annual Payment | Principal Paid | Interest Paid | Ending Balance |`,
    `| ---: | ---: | ---: | ---: | ---: | ---: |`,
    ...analysis.amortizationSchedule.map(
      (r) =>
        `| Yr ${r.year} | ${fmt(r.openingBalanceVnd)} | ${fmt(r.annualPaymentVnd)} | ${fmt(r.principalPaidVnd)} | ${fmt(r.interestPaidVnd)} | ${fmt(r.endingBalanceVnd)} |`
    ),
    ``,
    `---`,
    `*Generated by Kinetix PropTech FinTech Engine · Powered by TVT Studio*`,
  ];

  return lines.join('\n');
}

export function buildInvestmentDossierJson(
  analysis: MortgageAnalysisResult,
  inputs: MortgageInputs,
  currency: Currency | CurrencyCode,
  residence: Residence | null
): string {
  return JSON.stringify(
    {
      platform: 'Kinetix PropTech',
      generatedBy: 'TVT Studio',
      displayCurrency: currency,
      residence: residence
        ? {
            id: residence.id,
            code: residence.code,
            name: residence.nameEn,
            floor: residence.floor,
            areaSqm: residence.areaSqm,
            orientation: residence.orientation,
          }
        : null,
      inputs,
      summary: {
        downPaymentVnd: analysis.downPaymentVnd,
        loanPrincipalVnd: analysis.loanPrincipalVnd,
        monthlyPaymentVnd: analysis.monthlyPaymentVnd,
        totalInterestVnd: analysis.totalInterestVnd,
        grossRentalYieldPct: Number(analysis.grossRentalYieldPct.toFixed(2)),
        netRentalYieldPct: Number(analysis.netRentalYieldPct.toFixed(2)),
        monthlyNetCashFlowVnd: analysis.monthlyNetCashFlowVnd,
        cashOnCashReturnPct: Number(analysis.cashOnCashReturnPct.toFixed(2)),
        tenYearEquityGainVnd: analysis.tenYearEquityGainVnd,
        tenYearTotalRoiPct: Number(analysis.tenYearTotalRoiPct.toFixed(2)),
      },
      tenYearProjection: analysis.tenYearProjection,
      amortizationSchedule: analysis.amortizationSchedule,
    },
    null,
    2
  );
}

/**
 * Standard private-banking Debt-to-Income (DTI) safety classification:
 * <= 35%: Bank-grade safe
 * <= 50%: Moderate stretch / liquidity buffer advised
 * > 50%: Elevated risk exceeding conservative underwriting threshold
 */
export function classifyDtiSafety(dtiRatioPct: number): DtiSafetyTier {
  if (!Number.isFinite(dtiRatioPct) || dtiRatioPct <= 35) return 'SAFE';
  if (dtiRatioPct <= 50) return 'CAUTION';
  return 'HIGH_RISK';
}

/**
 * Computes floating-rate interest shock scenarios (+0%, +2%, +4% plus custom active shock)
 * showing monthly payment delta, total interest shock, net cash flow impact, and DTI safety tier.
 */
export function computeInterestRateStressTest(
  inputs: MortgageInputs,
  activeShockPct: number,
  monthlyIncomeVnd: number
): InterestStressTestSummary {
  const safeShock = Math.max(0, Math.min(8, Number.isFinite(activeShockPct) ? activeShockPct : 0));
  const safeIncome = Math.max(1, Number.isFinite(monthlyIncomeVnd) ? monthlyIncomeVnd : 1);

  const baseAnalysis = analyzeMortgageAndRoi(inputs);
  const monthlyNetRentVnd = baseAnalysis.netAnnualRentVnd / 12;

  const evaluateScenario = (shockPct: number): InterestStressScenario => {
    const effectiveRatePct = Math.max(0, inputs.annualInterestRatePct + shockPct);
    const stressed =
      shockPct === 0
        ? baseAnalysis
        : analyzeMortgageAndRoi({
            ...inputs,
            annualInterestRatePct: effectiveRatePct,
          });

    const deltaMonthlyPaymentVnd = Math.max(0, stressed.monthlyPaymentVnd - baseAnalysis.monthlyPaymentVnd);
    const deltaTotalInterestVnd = Math.max(0, stressed.totalInterestVnd - baseAnalysis.totalInterestVnd);
    const monthlyNetCashFlowVnd = Math.round(monthlyNetRentVnd - stressed.monthlyPaymentVnd);
    const dtiRatioPct = (stressed.monthlyPaymentVnd / safeIncome) * 100;

    return {
      shockPct,
      effectiveRatePct,
      monthlyPaymentVnd: stressed.monthlyPaymentVnd,
      deltaMonthlyPaymentVnd,
      totalInterestVnd: stressed.totalInterestVnd,
      deltaTotalInterestVnd,
      monthlyNetCashFlowVnd,
      dtiRatioPct,
      dtiSafetyTier: classifyDtiSafety(dtiRatioPct),
    };
  };

  const benchmarkScenarios = [0, 2, 4].map((shock) => evaluateScenario(shock));
  const matchingBenchmark = benchmarkScenarios.find((s) => Math.abs(s.shockPct - safeShock) < 0.001);
  const activeScenario = matchingBenchmark ?? evaluateScenario(safeShock);

  return {
    monthlyIncomeVnd: Math.round(safeIncome),
    activeShockPct: safeShock,
    activeScenario,
    benchmarkScenarios,
  };
}

/**
 * Escapes a single CSV field cleanly and mitigates spreadsheet formula injection (OWASP CWE-1236)
 * for text cells starting with =, +, -, @, tab, or carriage return.
 */
export function escapeCsvCell(value: string | number, protectFormula = true): string {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : '0';
  }
  let text = String(value ?? '');
  if (protectFormula && /^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

/**
 * Generates an Excel-ready UTF-8 BOM (\uFEFF) CSV export containing:
 * 1) Underwriting summary metadata
 * 2) Interest-rate stress test (+0%, +2%, +4%) & DTI safety ratings
 * 3) 10-Year Cashflow & Net Equity Projection
 * 4) Complete Year-by-Year Amortization Schedule
 */
export function buildInvestmentCashflowCsv(
  analysis: MortgageAnalysisResult,
  inputs: MortgageInputs,
  stressSummary: InterestStressTestSummary,
  currency: Currency | CurrencyCode,
  lang: Language,
  residence: Residence | null
): string {
  const unitLabel = residence
    ? `${residence.code} - ${lang === 'vi' ? residence.nameVi : residence.nameEn} (F${residence.floor})`
    : lang === 'vi'
      ? 'Tài Sản BĐS Tùy Chỉnh'
      : 'Custom Property Asset';

  const toAmount = (vnd: number): number =>
    currency === 'VND' ? Math.round(vnd) : Math.round(convertVndToCurrency(vnd, currency));
  const unitSuffix = currency;

  const row = (cells: Array<string | number>) => cells.map((c) => escapeCsvCell(c)).join(',');

  const lines: string[] = [
    row(['KINETIX PROPTECH v2.0 VIP PRO — INVESTMENT CASHFLOW & AMORTIZATION LEDGER']),
    row([lang === 'vi' ? 'Tài Sản' : 'Asset', unitLabel]),
    row([lang === 'vi' ? 'Đơn Vị Tiền Tệ' : 'Display Currency', unitSuffix]),
    row([lang === 'vi' ? 'Giá Trị BĐS' : 'Property Valuation', toAmount(analysis.propertyPriceVnd), formatCurrency(analysis.propertyPriceVnd, currency, lang)]),
    row([lang === 'vi' ? 'Vốn Tự Có (%)' : 'Down Payment (%)', inputs.downPaymentPct, toAmount(analysis.downPaymentVnd)]),
    row([lang === 'vi' ? 'Dư Nợ Vay' : 'Loan Principal', toAmount(analysis.loanPrincipalVnd)]),
    row([lang === 'vi' ? 'Thời Hạn Vay (Năm)' : 'Loan Tenure (Years)', inputs.loanTermYears]),
    row([lang === 'vi' ? 'Lãi Suất Cơ Sở (%/năm)' : 'Base Interest Rate (% p.a.)', Number(inputs.annualInterestRatePct.toFixed(2))]),
    row([lang === 'vi' ? 'Trả Góp Hàng Tháng (PMT)' : 'Base Monthly PMT', toAmount(analysis.monthlyPaymentVnd)]),
    row([lang === 'vi' ? 'Lợi Suất Thuê Gộp (%)' : 'Gross Rental Yield (%)', Number(analysis.grossRentalYieldPct.toFixed(2))]),
    row([lang === 'vi' ? 'Lợi Suất Thuê Ròng (%)' : 'Net Rental Yield (%)', Number(analysis.netRentalYieldPct.toFixed(2))]),
    row([lang === 'vi' ? 'Tổng ROI 10 Năm (%)' : '10-Year Total Wealth ROI (%)', Number(analysis.tenYearTotalRoiPct.toFixed(2))]),
    '',
    row([lang === 'vi' ? 'PHÂN TÍCH STRESS TEST LÃI SUẤT THẢ NỔI & DTI' : 'FLOATING-RATE STRESS TEST & DTI SAFETY MATRIX']),
    row([
      lang === 'vi' ? 'Kịch Bản Sốc Lãi' : 'Rate Shock',
      lang === 'vi' ? 'Lãi Suất Hiệu Lực (%)' : 'Effective Rate (%)',
      lang === 'vi' ? `Trả Góp/Tháng (${unitSuffix})` : `Monthly PMT (${unitSuffix})`,
      lang === 'vi' ? `Chênh Lệch/Tháng (${unitSuffix})` : `Monthly Delta (${unitSuffix})`,
      lang === 'vi' ? `Dòng Tiền Ròng/Tháng (${unitSuffix})` : `Monthly Net Cash Flow (${unitSuffix})`,
      lang === 'vi' ? 'Tỷ Lệ DTI (%)' : 'DTI Ratio (%)',
      lang === 'vi' ? 'Xếp Hạng An Toàn' : 'Safety Rating',
    ]),
    ...stressSummary.benchmarkScenarios.map((sc) =>
      row([
        sc.shockPct === 0 ? 'Base (+0.0%)' : `Shock +${sc.shockPct.toFixed(1)}%`,
        Number(sc.effectiveRatePct.toFixed(2)),
        toAmount(sc.monthlyPaymentVnd),
        toAmount(sc.deltaMonthlyPaymentVnd),
        toAmount(sc.monthlyNetCashFlowVnd),
        Number(sc.dtiRatioPct.toFixed(1)),
        sc.dtiSafetyTier,
      ])
    ),
    '',
    row([lang === 'vi' ? 'DỰ PHÓNG DÒNG TIỀN & VỐN CHỦ SỞ HỮU 10 NĂM' : '10-YEAR EQUITY & RENTAL CASHFLOW PROJECTION']),
    row([
      lang === 'vi' ? 'Năm' : 'Year',
      lang === 'vi' ? `Giá Trị Tài Sản (${unitSuffix})` : `Projected Value (${unitSuffix})`,
      lang === 'vi' ? `Dư Nợ Còn Lại (${unitSuffix})` : `Remaining Debt (${unitSuffix})`,
      lang === 'vi' ? `Vốn Chủ Sở Hữu (${unitSuffix})` : `Net Equity (${unitSuffix})`,
      lang === 'vi' ? `Tiền Thuê Tích Lũy (${unitSuffix})` : `Cumulative Net Rent (${unitSuffix})`,
      lang === 'vi' ? `Tổng Tài Sản (${unitSuffix})` : `Total Wealth (${unitSuffix})`,
      lang === 'vi' ? 'Tổng ROI (%)' : 'Total ROI (%)',
    ]),
    ...analysis.tenYearProjection.map((pt) =>
      row([
        pt.year,
        toAmount(pt.propertyValueVnd),
        toAmount(pt.remainingDebtVnd),
        toAmount(pt.netEquityVnd),
        toAmount(pt.cumulativeNetRentVnd),
        toAmount(pt.totalWealthVnd),
        Number(pt.roiPct.toFixed(2)),
      ])
    ),
    '',
    row([lang === 'vi' ? 'BẢNG KHẤU HAO DƯ NỢ CHI TIẾT THEO NĂM' : 'YEAR-BY-YEAR AMORTIZATION SCHEDULE']),
    row([
      lang === 'vi' ? 'Năm' : 'Year',
      lang === 'vi' ? `Dư Nợ Đầu Kỳ (${unitSuffix})` : `Opening Balance (${unitSuffix})`,
      lang === 'vi' ? `Tổng Trả Năm (${unitSuffix})` : `Annual Payment (${unitSuffix})`,
      lang === 'vi' ? `Trả Gốc (${unitSuffix})` : `Principal Paid (${unitSuffix})`,
      lang === 'vi' ? `Trả Lãi (${unitSuffix})` : `Interest Paid (${unitSuffix})`,
      lang === 'vi' ? `Dư Nợ Cuối Kỳ (${unitSuffix})` : `Ending Balance (${unitSuffix})`,
    ]),
    ...analysis.amortizationSchedule.map((r) =>
      row([
        r.year,
        toAmount(r.openingBalanceVnd),
        toAmount(r.annualPaymentVnd),
        toAmount(r.principalPaidVnd),
        toAmount(r.interestPaidVnd),
        toAmount(r.endingBalanceVnd),
      ])
    ),
  ];

  // Explicit UTF-8 BOM so Vietnamese characters render flawlessly in Microsoft Excel
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

// =============================================================================
// KINETIX PROPTECH v6.0 — VIETNAM INSTITUTIONAL 5-BANK TWO-PHASE MORTGAGE,
// STATUTORY CLOSING COSTS & NEWTON-RAPHSON IRR WORKBENCH ENGINE
// Shared bit-for-bit with `.NET 10 Kinetix.Domain` via `tests/golden_vectors.json`.
// =============================================================================

export type VietnamBankId = 'VCB' | 'TCB' | 'BIDV' | 'HSBC' | 'SCB';

export interface VietnamBankPackage {
  id: VietnamBankId;
  nameEn: string;
  nameVi: string;
  shortName: string;
  teaserRatePct: number; // Phase 1 promotional fixed rate (% p.a.)
  teaserMonths: number; // Phase 1 duration (months)
  baseCofPct: number; // Base 12M savings cost-of-funds benchmark (% p.a.)
  floatingMarginPct: number; // Bank spread over CoF (% p.a.)
  maxGraceMonths: number; // Max principal grace period (interest-only months)
  maxLtvPct: number;
  /** Prepayment penalty (% of prepaid balance) for Years 1, 2, 3, 4, 5+ */
  prepaymentPenaltySchedulePct: readonly [number, number, number, number, number];
}

export const VIETNAM_BANK_PACKAGES: Record<VietnamBankId, VietnamBankPackage> = {
  VCB: {
    id: 'VCB',
    nameEn: 'Vietcombank Priority',
    nameVi: 'Vietcombank Priority',
    shortName: 'Vietcombank',
    teaserRatePct: 6.2,
    teaserMonths: 24,
    baseCofPct: 6.5,
    floatingMarginPct: 3.3, // 9.8% floating
    maxGraceMonths: 24,
    maxLtvPct: 70,
    prepaymentPenaltySchedulePct: [3.0, 2.0, 1.0, 0.5, 0.0],
  },
  TCB: {
    id: 'TCB',
    nameEn: 'Techcombank Private',
    nameVi: 'Techcombank Private',
    shortName: 'Techcombank',
    teaserRatePct: 6.5,
    teaserMonths: 24,
    baseCofPct: 6.8,
    floatingMarginPct: 3.4, // 10.2% floating
    maxGraceMonths: 24,
    maxLtvPct: 75,
    prepaymentPenaltySchedulePct: [3.0, 2.0, 1.0, 0.0, 0.0],
  },
  BIDV: {
    id: 'BIDV',
    nameEn: 'BIDV Premier',
    nameVi: 'BIDV Premier',
    shortName: 'BIDV',
    teaserRatePct: 6.3,
    teaserMonths: 18,
    baseCofPct: 6.6,
    floatingMarginPct: 3.2, // 9.8% floating
    maxGraceMonths: 18,
    maxLtvPct: 70,
    prepaymentPenaltySchedulePct: [2.5, 2.0, 1.0, 0.5, 0.0],
  },
  HSBC: {
    id: 'HSBC',
    nameEn: 'HSBC Premier Vietnam',
    nameVi: 'HSBC Premier Việt Nam',
    shortName: 'HSBC',
    teaserRatePct: 6.0,
    teaserMonths: 24,
    baseCofPct: 6.4,
    floatingMarginPct: 3.1, // 9.5% floating
    maxGraceMonths: 12,
    maxLtvPct: 70,
    prepaymentPenaltySchedulePct: [3.0, 2.0, 1.0, 0.0, 0.0],
  },
  SCB: {
    id: 'SCB',
    nameEn: 'Standard Chartered Priority',
    nameVi: 'Standard Chartered Priority',
    shortName: 'Std Chartered',
    teaserRatePct: 5.9,
    teaserMonths: 24,
    baseCofPct: 6.3,
    floatingMarginPct: 3.2, // 9.5% floating
    maxGraceMonths: 12,
    maxLtvPct: 70,
    prepaymentPenaltySchedulePct: [3.0, 2.0, 1.0, 0.0, 0.0],
  },
};

export const VIETNAM_BANK_LIST: readonly VietnamBankPackage[] = [
  VIETNAM_BANK_PACKAGES.VCB,
  VIETNAM_BANK_PACKAGES.TCB,
  VIETNAM_BANK_PACKAGES.BIDV,
  VIETNAM_BANK_PACKAGES.HSBC,
  VIETNAM_BANK_PACKAGES.SCB,
];

export interface VietnamStatutoryClosingCosts {
  propertyPriceVnd: number;
  landUseDeductionPct: number; // 12% Thu Thiem land deduction per Circular 219/2013/TT-BTC
  vatTaxableBaseVnd: number;
  vatVnd: number; // 10% of net non-land base (= 8.8% effective)
  maintenanceSinkingFundVnd: number; // 2% Housing Law sinking fund (Quỹ bảo trì)
  registrationTaxVnd: number; // 0.5% capped at 500,000,000 VND per Decree 10/2022/ND-CP
  registrationTaxCapped: boolean;
  notaryFeeVnd: number; // Tiered statutory notary schedule
  pinkBookFeeVnd: number; // Certificate of Ownership (Sổ hồng) issuance
  fitOutBomVnd: number; // Optional interior staging fit-out BOM delta
  totalStatutoryFeesVnd: number;
  totalClosingCostsVnd: number;
  totalAcquisitionCostVnd: number;
}

export const CIRCULAR_219_LAND_DEDUCTION_PCT = 12;
export const DECREE_10_REG_TAX_CAP_VND = 500_000_000;
export const VIETNAM_RESALE_PIT_RATE = 0.02;

/**
 * Exact Vietnam statutory closing-cost waterfall:
 *  - Circular 219/2013/TT-BTC: 10% VAT net of 12% Thu Thiem land-use-rights deduction
 *  - Housing Law 2023: 2% Maintenance Sinking Fund (Quỹ bảo trì)
 *  - Decree 10/2022/ND-CP: 0.5% Registration Tax (Lệ phí trước bạ), hard-capped at 500M VND
 *  - Tiered Notary & Pink Book (Sổ hồng) administrative issuance + Staging Fit-Out BOM delta
 */
export function computeVietnamStatutoryClosingCosts(
  propertyPriceVnd: number,
  fitOutBomVnd = 0
): VietnamStatutoryClosingCosts {
  const safePrice = Math.max(0, Math.round(propertyPriceVnd));
  const safeFitOut = Math.max(0, Math.round(fitOutBomVnd));
  const vatTaxableBaseVnd = Math.round(safePrice * (1 - CIRCULAR_219_LAND_DEDUCTION_PCT / 100));
  const vatVnd = Math.round(vatTaxableBaseVnd * 0.1);
  const maintenanceSinkingFundVnd = Math.round(safePrice * 0.02);
  const uncappedRegTax = Math.round(safePrice * 0.005);
  const registrationTaxVnd = Math.min(DECREE_10_REG_TAX_CAP_VND, uncappedRegTax);
  const registrationTaxCapped = uncappedRegTax > DECREE_10_REG_TAX_CAP_VND;
  const notaryFeeVnd = Math.min(70_000_000, 10_000_000 + Math.round(safePrice * 0.0005));
  const pinkBookFeeVnd = 2_500_000;

  const totalStatutoryFeesVnd =
    vatVnd + maintenanceSinkingFundVnd + registrationTaxVnd + notaryFeeVnd + pinkBookFeeVnd;
  const totalClosingCostsVnd = totalStatutoryFeesVnd + safeFitOut;
  const totalAcquisitionCostVnd = safePrice + totalClosingCostsVnd;

  return {
    propertyPriceVnd: safePrice,
    landUseDeductionPct: CIRCULAR_219_LAND_DEDUCTION_PCT,
    vatTaxableBaseVnd,
    vatVnd,
    maintenanceSinkingFundVnd,
    registrationTaxVnd,
    registrationTaxCapped,
    notaryFeeVnd,
    pinkBookFeeVnd,
    fitOutBomVnd: safeFitOut,
    totalStatutoryFeesVnd,
    totalClosingCostsVnd,
    totalAcquisitionCostVnd,
  };
}

export interface TwoPhaseAmortizationInput {
  propertyPriceVnd: number;
  downPaymentPct: number; // 20..70
  loanTermYears: number; // 5..30
  bankId: VietnamBankId;
  graceMonths: number; // 0..bank.maxGraceMonths
  rateShockPct: number; // 0, 2, 4 (applied to Phase 2 floating rate)
  earlyPrepayYear: number; // 1..5 (for prepayment penalty inspection)
  estimatedMonthlyRentVnd: number;
  monthlyMaintenanceFeeVnd: number;
  annualAppreciationPct: number; // default 6.5
  monthlyIncomeVnd: number;
  fitOutBomVnd?: number;
  stagingStyle?: StagingStyle;
  vacancyMonthsPerYear?: number; // default 0.8
  managementAndTaxRatePct?: number; // default 10
}

export interface TwoPhaseYearlyRow {
  year: number;
  phaseLabel: 'GRACE' | 'TEASER' | 'MIXED' | 'FLOATING';
  openingBalanceVnd: number;
  annualPaymentVnd: number;
  principalPaidVnd: number;
  interestPaidVnd: number;
  endingBalanceVnd: number;
  grossRentVnd: number;
  noiVnd: number;
  netOperatingCashflowVnd: number;
  propertyValueVnd: number;
  netEquityVnd: number;
  investorCashflowVnd: number; // CF[t] used directly in IRR solver
}

export interface IrrSolution {
  irrDecimal: number;
  irrPct: number;
  npvAtIrrVnd: number;
  iterations: number;
}

export function evaluateNpv(rate: number, cashflows: readonly number[]): number {
  let npv = 0;
  for (let t = 0; t < cashflows.length; t += 1) {
    npv += cashflows[t] / Math.pow(1 + rate, t);
  }
  return npv;
}

/**
 * High-precision Newton-Raphson IRR solver with analytic derivative & bisection fallback.
 * Guarantees |NPV(irr)| < 1e-4 on realistic multi-billion VND 10-year cashflows.
 */
export function solveIrrNewtonRaphson(cashflows: readonly number[]): IrrSolution {
  if (cashflows.length < 2 || cashflows[0] >= 0) {
    return { irrDecimal: 0, irrPct: 0, npvAtIrrVnd: 0, iterations: 0 };
  }

  // Scale cashflows by |CF[0]| internally to preserve full IEEE-754 mantissa precision
  const scale = Math.max(1, Math.abs(cashflows[0]));
  const normCf = cashflows.map((cf) => cf / scale);

  const f = (r: number) => {
    let s = 0;
    for (let t = 0; t < normCf.length; t += 1) {
      s += normCf[t] / Math.pow(1 + r, t);
    }
    return s;
  };

  const df = (r: number) => {
    let s = 0;
    for (let t = 1; t < normCf.length; t += 1) {
      s -= (t * normCf[t]) / Math.pow(1 + r, t + 1);
    }
    return s;
  };

  // Bracket first so we are guaranteed convergence even for volatile cashflows
  let low = -0.85;
  let high = 3.0;
  let fLow = f(low);
  let fHigh = f(high);
  while (fHigh > 0 && high < 20) {
    high *= 2;
    fHigh = f(high);
  }

  let r = 0.12;
  let iters = 0;
  let converged = false;

  for (let i = 0; i < 60; i += 1) {
    iters += 1;
    const val = f(r);
    if (Math.abs(val * scale) < 1e-6) {
      converged = true;
      break;
    }
    const deriv = df(r);
    if (Math.abs(deriv) < 1e-14) break;
    const nextR = r - val / deriv;
    if (!Number.isFinite(nextR) || nextR <= -0.95 || nextR > 25) break;
    if (Math.abs(nextR - r) < 1e-14) {
      r = nextR;
      converged = Math.abs(f(r) * scale) < 1e-4;
      break;
    }
    r = nextR;
  }

  // Bisection fallback + Newton polish if direct Newton stepped out of basin
  if (!converged && fLow * fHigh <= 0) {
    let lo = low;
    let hi = high;
    let fLo = fLow;
    let mid = 0;
    for (let i = 0; i < 100; i += 1) {
      iters += 1;
      mid = (lo + hi) / 2;
      const fMid = f(mid);
      if (Math.abs(fMid * scale) < 1e-6 || hi - lo < 1e-14) break;
      if ((fLo > 0 && fMid > 0) || (fLo < 0 && fMid < 0)) {
        lo = mid;
        fLo = fMid;
      } else {
        hi = mid;
      }
    }
    r = mid;
    // Final Newton polish steps
    for (let p = 0; p < 8; p += 1) {
      const d = df(r);
      if (Math.abs(d) < 1e-14) break;
      r -= f(r) / d;
    }
  }

  const npvAtIrrVnd = evaluateNpv(r, cashflows);
  return {
    irrDecimal: r,
    irrPct: Number((r * 100).toFixed(4)),
    npvAtIrrVnd,
    iterations: iters,
  };
}

export interface VietnamInstitutionalFinanceResult {
  bank: VietnamBankPackage;
  closingCosts: VietnamStatutoryClosingCosts;
  downPaymentVnd: number;
  totalCashAtClosingVnd: number; // downPaymentVnd + totalClosingCostsVnd
  loanPrincipalVnd: number;
  graceMonthsApplied: number;
  teaserMonthsApplied: number;
  teaserRatePct: number;
  floatingRatePct: number; // baseCof + floatingMargin + rateShockPct
  graceMonthlyPaymentVnd: number; // Interest-only monthly payment during grace
  teaserMonthlyPaymentVnd: number; // Phase 1b monthly payment
  floatingMonthlyPaymentVnd: number; // Phase 2 re-amortized monthly payment
  totalLoanPaymentsVnd: number;
  totalLoanInterestVnd: number;
  finalEndingBalanceVnd: number; // Must be strictly 0
  earlyPrepayYear: number;
  earlyPrepayBalanceVnd: number;
  earlyPrepayPenaltyPct: number;
  earlyPrepayPenaltyVnd: number;
  grossRentalYieldPct: number;
  netRentalYieldPct: number;
  year1CashOnCashPct: number;
  tenYearNetIrrPct: number;
  tenYearIrrDecimal: number;
  tenYearNpvAtIrrVnd: number; // Strictly |npv| < 1e-4
  tenYearMoic: number; // Equity multiple on totalCashAtClosingVnd
  tenYearNetExitProceedsVnd: number;
  tenYearTotalNetProfitVnd: number;
  peakMonthlyDtiPct: number;
  dtiSafetyTier: DtiSafetyTier;
  cashflowsTenYear: number[]; // CF[0..10]
  tenYearWaterfall: TwoPhaseYearlyRow[];
}

function monthlyPmtExact(principal: number, monthlyRate: number, months: number): number {
  if (principal <= 0 || months <= 0) return 0;
  if (monthlyRate <= 0) return principal / months;
  const g = Math.pow(1 + monthlyRate, months);
  return (principal * monthlyRate * g) / (g - 1);
}

/**
 * Evaluates a full Vietnam Institutional 5-Bank Two-Phase Mortgage, Statutory Closing Costs,
 * Early Prepayment Penalty, and 10-Year Cashflow Waterfall with exact Newton-Raphson IRR.
 */
export function evaluateVietnamBankFinance(
  input: TwoPhaseAmortizationInput
): VietnamInstitutionalFinanceResult {
  const bank = VIETNAM_BANK_PACKAGES[input.bankId];
  const propertyPriceVnd = Math.max(0, Math.round(input.propertyPriceVnd));
  const downPct = Math.min(95, Math.max(5, input.downPaymentPct));
  const termYears = Math.min(35, Math.max(1, Math.round(input.loanTermYears)));
  const totalMonths = termYears * 12;
  const rateShockPct = Math.max(0, Math.min(8, input.rateShockPct));
  const vacancyMonths = input.vacancyMonthsPerYear ?? 0.8;
  const taxAndMgmtRate = (input.managementAndTaxRatePct ?? 10) / 100;
  const safeIncome = Math.max(1, input.monthlyIncomeVnd);

  const closingCosts = computeVietnamStatutoryClosingCosts(
    propertyPriceVnd,
    input.fitOutBomVnd ?? 0
  );
  const downPaymentVnd = Math.round(propertyPriceVnd * (downPct / 100));
  const loanPrincipalVnd = Math.max(0, propertyPriceVnd - downPaymentVnd);
  const totalCashAtClosingVnd = downPaymentVnd + closingCosts.totalClosingCostsVnd;

  const teaserMonthsApplied = Math.min(bank.teaserMonths, totalMonths);
  const graceMonthsApplied = Math.min(
    Math.max(0, Math.round(input.graceMonths)),
    bank.maxGraceMonths,
    teaserMonthsApplied,
    Math.max(0, totalMonths - 1)
  );

  const teaserRatePct = bank.teaserRatePct;
  const floatingRatePct = Number(
    (bank.baseCofPct + bank.floatingMarginPct + rateShockPct).toFixed(4)
  );
  const teaserRateM = teaserRatePct / 100 / 12;
  const floatingRateM = floatingRatePct / 100 / 12;

  let balance = loanPrincipalVnd;
  let totalPayments = 0;
  let totalInterest = 0;

  const graceMonthlyPaymentExact = balance * teaserRateM;
  const teaserMonthlyPaymentExact =
    totalMonths > graceMonthsApplied
      ? monthlyPmtExact(balance, teaserRateM, totalMonths - graceMonthsApplied)
      : 0;
  let floatingMonthlyPaymentExact = 0;

  const yearlyLoanStats: Array<{
    year: number;
    phaseLabel: TwoPhaseYearlyRow['phaseLabel'];
    opening: number;
    payment: number;
    principal: number;
    interest: number;
    ending: number;
  }> = [];

  for (let yr = 1; yr <= termYears; yr += 1) {
    const opening = balance;
    let yPay = 0;
    let yPrin = 0;
    let yInt = 0;
    let hasGrace = false;
    let hasTeaser = false;
    let hasFloat = false;

    for (let m = 1; m <= 12; m += 1) {
      const monthIdx = (yr - 1) * 12 + m;
      if (monthIdx > totalMonths || balance <= 0) break;

      let interest = 0;
      let principal = 0;
      let payment = 0;

      if (monthIdx <= graceMonthsApplied) {
        hasGrace = true;
        interest = balance * teaserRateM;
        principal = 0;
        payment = interest;
      } else if (monthIdx <= teaserMonthsApplied) {
        hasTeaser = true;
        interest = balance * teaserRateM;
        principal = teaserMonthlyPaymentExact - interest;
        payment = teaserMonthlyPaymentExact;
      } else {
        hasFloat = true;
        if (monthIdx === teaserMonthsApplied + 1) {
          floatingMonthlyPaymentExact = monthlyPmtExact(
            balance,
            floatingRateM,
            totalMonths - teaserMonthsApplied
          );
        }
        interest = balance * floatingRateM;
        principal = floatingMonthlyPaymentExact - interest;
        payment = floatingMonthlyPaymentExact;
      }

      if (monthIdx === totalMonths || principal >= balance) {
        principal = balance;
        payment = principal + interest;
      }

      balance = monthIdx === totalMonths ? 0 : Math.max(0, balance - principal);
      yPay += payment;
      yPrin += principal;
      yInt += interest;
      totalPayments += payment;
      totalInterest += interest;
    }

    const phaseLabel: TwoPhaseYearlyRow['phaseLabel'] =
      hasFloat && (hasTeaser || hasGrace)
        ? 'MIXED'
        : hasFloat
          ? 'FLOATING'
          : hasGrace && !hasTeaser
            ? 'GRACE'
            : hasGrace && hasTeaser
              ? 'MIXED'
              : 'TEASER';

    yearlyLoanStats.push({
      year: yr,
      phaseLabel,
      opening,
      payment: yPay,
      principal: yPrin,
      interest: yInt,
      ending: yr === termYears ? 0 : balance,
    });
  }

  // Early prepayment penalty calculation at Year k (1..5)
  const prepayYear = Math.min(5, Math.max(1, Math.round(input.earlyPrepayYear)));
  const prepayRow = yearlyLoanStats.find((r) => r.year === prepayYear);
  const earlyPrepayBalanceVnd = Math.round(prepayRow?.ending ?? 0);
  const earlyPrepayPenaltyPct = bank.prepaymentPenaltySchedulePct[prepayYear - 1] ?? 0;
  const earlyPrepayPenaltyVnd = Math.round(
    earlyPrepayBalanceVnd * (earlyPrepayPenaltyPct / 100)
  );

  // 10-Year Cashflow Waterfall + Newton-Raphson IRR
  const horizonYears = 10;
  const appRate = input.annualAppreciationPct / 100;
  const cashflowsTenYear: number[] = [-totalCashAtClosingVnd];
  const tenYearWaterfall: TwoPhaseYearlyRow[] = [];

  let cumulativeOperatingCf = 0;
  let tenYearNetExitProceedsVnd = 0;
  let year1GrossRent = 0;
  let year1Noi = 0;
  let year1NetOperatingCf = 0;

  for (let yr = 1; yr <= horizonYears; yr += 1) {
    const esc = Math.pow(1.03, yr - 1);
    const grossRent = Math.round(input.estimatedMonthlyRentVnd * 12 * esc);
    const effRent = input.estimatedMonthlyRentVnd * Math.max(0, 12 - vacancyMonths) * esc;
    const annualMaint = input.monthlyMaintenanceFeeVnd * 12;
    const taxAndMgmt = effRent * taxAndMgmtRate;
    const noi = Math.max(0, Math.round(effRent - annualMaint - taxAndMgmt));

    const loanRow = yearlyLoanStats.find((r) => r.year === yr);
    const annualDebtService = Math.round(loanRow?.payment ?? 0);
    const remainingDebt = yr > termYears ? 0 : Math.round(loanRow?.ending ?? 0);
    const propVal = Math.round(propertyPriceVnd * Math.pow(1 + appRate, yr));
    const netEquity = Math.max(0, propVal - remainingDebt);
    const netOpCf = noi - annualDebtService;
    cumulativeOperatingCf += netOpCf;

    if (yr === 1) {
      year1GrossRent = grossRent;
      year1Noi = noi;
      year1NetOperatingCf = netOpCf;
    }

    let investorCf = netOpCf;
    if (yr === horizonYears) {
      const resalePit = Math.round(propVal * VIETNAM_RESALE_PIT_RATE);
      tenYearNetExitProceedsVnd = propVal - resalePit - remainingDebt;
      investorCf = netOpCf + tenYearNetExitProceedsVnd;
    }

    cashflowsTenYear.push(investorCf);
    tenYearWaterfall.push({
      year: yr,
      phaseLabel: loanRow?.phaseLabel ?? 'FLOATING',
      openingBalanceVnd: Math.round(loanRow?.opening ?? 0),
      annualPaymentVnd: annualDebtService,
      principalPaidVnd: Math.round(loanRow?.principal ?? 0),
      interestPaidVnd: Math.round(loanRow?.interest ?? 0),
      endingBalanceVnd: remainingDebt,
      grossRentVnd: grossRent,
      noiVnd: noi,
      netOperatingCashflowVnd: netOpCf,
      propertyValueVnd: propVal,
      netEquityVnd: netEquity,
      investorCashflowVnd: investorCf,
    });
  }

  const irr = solveIrrNewtonRaphson(cashflowsTenYear);
  const totalDistributions = cumulativeOperatingCf + tenYearNetExitProceedsVnd;
  const tenYearTotalNetProfitVnd = Math.round(totalDistributions - totalCashAtClosingVnd);
  const tenYearMoic =
    totalCashAtClosingVnd > 0
      ? Number((totalDistributions / totalCashAtClosingVnd).toFixed(3))
      : 0;
  const grossRentalYieldPct =
    propertyPriceVnd > 0 ? Number(((year1GrossRent / propertyPriceVnd) * 100).toFixed(2)) : 0;
  const netRentalYieldPct =
    propertyPriceVnd > 0 ? Number(((year1Noi / propertyPriceVnd) * 100).toFixed(2)) : 0;
  const year1CashOnCashPct =
    totalCashAtClosingVnd > 0
      ? Number(((year1NetOperatingCf / totalCashAtClosingVnd) * 100).toFixed(2))
      : 0;

  const peakMonthlyPayment = Math.max(
    graceMonthlyPaymentExact,
    teaserMonthlyPaymentExact,
    floatingMonthlyPaymentExact
  );
  const peakMonthlyDtiPct = Number(((peakMonthlyPayment / safeIncome) * 100).toFixed(2));

  return {
    bank,
    closingCosts,
    downPaymentVnd,
    totalCashAtClosingVnd,
    loanPrincipalVnd,
    graceMonthsApplied,
    teaserMonthsApplied,
    teaserRatePct,
    floatingRatePct,
    graceMonthlyPaymentVnd: Math.round(graceMonthlyPaymentExact),
    teaserMonthlyPaymentVnd: Math.round(teaserMonthlyPaymentExact),
    floatingMonthlyPaymentVnd: Math.round(floatingMonthlyPaymentExact),
    totalLoanPaymentsVnd: Math.round(totalPayments),
    totalLoanInterestVnd: Math.round(totalInterest),
    finalEndingBalanceVnd: 0,
    earlyPrepayYear: prepayYear,
    earlyPrepayBalanceVnd,
    earlyPrepayPenaltyPct,
    earlyPrepayPenaltyVnd,
    grossRentalYieldPct,
    netRentalYieldPct,
    year1CashOnCashPct,
    tenYearNetIrrPct: Number(irr.irrPct.toFixed(2)),
    tenYearIrrDecimal: irr.irrDecimal,
    tenYearNpvAtIrrVnd: irr.npvAtIrrVnd,
    tenYearMoic,
    tenYearNetExitProceedsVnd,
    tenYearTotalNetProfitVnd,
    peakMonthlyDtiPct,
    dtiSafetyTier: classifyDtiSafety(peakMonthlyDtiPct),
    cashflowsTenYear,
    tenYearWaterfall,
  };
}
