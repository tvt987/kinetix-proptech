using Kinetix.Domain.Models;

namespace Kinetix.Domain.Services;

public sealed record VietnamBankPackage(
    string Id,
    string NameEn,
    string NameVi,
    decimal TeaserRatePct,
    int TeaserMonths,
    decimal BaseCofPct,
    decimal FloatingMarginPct,
    int MaxGraceMonths,
    decimal[] PrepaymentPenaltySchedulePct
);

public sealed record VietnamClosingCostsResult(
    long PropertyPriceVnd,
    int LandUseDeductionPct,
    long VatTaxableBaseVnd,
    long VatVnd,
    long MaintenanceSinkingFundVnd,
    long RegistrationTaxVnd,
    bool RegistrationTaxCapped,
    long NotaryFeeVnd,
    long PinkBookFeeVnd,
    long FitOutBomVnd,
    long TotalStatutoryFeesVnd,
    long TotalClosingCostsVnd,
    long TotalAcquisitionCostVnd
);

public sealed record VietnamFinanceRequest(
    long PropertyPriceVnd,
    decimal DownPaymentPct,
    int LoanTermYears,
    string BankId,
    int GraceMonths,
    decimal RateShockPct,
    int EarlyPrepayYear,
    long EstimatedMonthlyRentVnd,
    long MonthlyMaintenanceFeeVnd,
    decimal AnnualAppreciationPct,
    long MonthlyIncomeVnd,
    long FitOutBomVnd = 0L,
    decimal VacancyMonthsPerYear = 0.8m,
    decimal ManagementAndTaxRatePct = 10.0m
);

public sealed record VietnamFinanceResult(
    string BankId,
    VietnamClosingCostsResult ClosingCosts,
    long DownPaymentVnd,
    long TotalCashAtClosingVnd,
    long LoanPrincipalVnd,
    int GraceMonthsApplied,
    int TeaserMonthsApplied,
    decimal TeaserRatePct,
    decimal FloatingRatePct,
    long GraceMonthlyPaymentVnd,
    long TeaserMonthlyPaymentVnd,
    long FloatingMonthlyPaymentVnd,
    long FinalEndingBalanceVnd,
    int EarlyPrepayYear,
    long EarlyPrepayBalanceVnd,
    decimal EarlyPrepayPenaltyPct,
    long EarlyPrepayPenaltyVnd,
    decimal TenYearNetIrrPct,
    double TenYearIrrDecimal,
    double TenYearNpvAtIrrVnd,
    decimal TenYearMoic,
    decimal PeakMonthlyDtiPct,
    DtiSafetyTier DtiSafetyTier
);

/// <summary>
/// Kinetix PropTech v6.0 — Vietnam 5-Bank Institutional Two-Phase Mortgage,
/// Statutory Closing Costs (Circular 219 VAT, 2% Maintenance Fund, Decree 10 500M Cap)
/// & Newton-Raphson IRR Engine — bit-exact parity with TypeScript mortgageEngine.ts.
/// </summary>
public sealed class VietnamFinanceEngine
{
    public const int Circular219LandDeductionPct = 12;
    public const long Decree10RegTaxCapVnd = 500_000_000L;
    public const double VietnamResalePitRate = 0.02;

    private static readonly IReadOnlyDictionary<string, VietnamBankPackage> Banks =
        new Dictionary<string, VietnamBankPackage>(StringComparer.OrdinalIgnoreCase)
        {
            ["VCB"] = new("VCB", "Vietcombank Priority", "Vietcombank Priority", 6.2m, 24, 6.5m, 3.3m, 24, [3.0m, 2.0m, 1.0m, 0.5m, 0.0m]),
            ["TCB"] = new("TCB", "Techcombank Private", "Techcombank Private", 6.5m, 24, 6.8m, 3.4m, 24, [3.0m, 2.0m, 1.0m, 0.0m, 0.0m]),
            ["BIDV"] = new("BIDV", "BIDV Premier", "BIDV Premier", 6.3m, 18, 6.6m, 3.2m, 18, [2.5m, 2.0m, 1.0m, 0.5m, 0.0m]),
            ["HSBC"] = new("HSBC", "HSBC Premier Vietnam", "HSBC Premier Việt Nam", 6.0m, 24, 6.4m, 3.1m, 12, [3.0m, 2.0m, 1.0m, 0.0m, 0.0m]),
            ["SCB"] = new("SCB", "Standard Chartered Priority", "Standard Chartered Priority", 5.9m, 24, 6.3m, 3.2m, 12, [3.0m, 2.0m, 1.0m, 0.0m, 0.0m]),
        };

    public IReadOnlyList<VietnamBankPackage> GetBanks() => Banks.Values.ToList();

    public VietnamClosingCostsResult ComputeStatutoryClosingCosts(long propertyPriceVnd, long fitOutBomVnd = 0L)
    {
        var safePrice = Math.Max(0L, propertyPriceVnd);
        var safeFitOut = Math.Max(0L, fitOutBomVnd);
        var vatTaxableBase = (long)Math.Round(safePrice * (1.0 - Circular219LandDeductionPct / 100.0), MidpointRounding.AwayFromZero);
        var vat = (long)Math.Round(vatTaxableBase * 0.1, MidpointRounding.AwayFromZero);
        var maintenanceFund = (long)Math.Round(safePrice * 0.02, MidpointRounding.AwayFromZero);
        var uncappedRegTax = (long)Math.Round(safePrice * 0.005, MidpointRounding.AwayFromZero);
        var regTax = Math.Min(Decree10RegTaxCapVnd, uncappedRegTax);
        var regCapped = uncappedRegTax > Decree10RegTaxCapVnd;
        var notary = Math.Min(70_000_000L, 10_000_000L + (long)Math.Round(safePrice * 0.0005, MidpointRounding.AwayFromZero));
        const long pinkBook = 2_500_000L;

        var totalStatutory = vat + maintenanceFund + regTax + notary + pinkBook;
        var totalClosing = totalStatutory + safeFitOut;
        return new VietnamClosingCostsResult(
            PropertyPriceVnd: safePrice,
            LandUseDeductionPct: Circular219LandDeductionPct,
            VatTaxableBaseVnd: vatTaxableBase,
            VatVnd: vat,
            MaintenanceSinkingFundVnd: maintenanceFund,
            RegistrationTaxVnd: regTax,
            RegistrationTaxCapped: regCapped,
            NotaryFeeVnd: notary,
            PinkBookFeeVnd: pinkBook,
            FitOutBomVnd: safeFitOut,
            TotalStatutoryFeesVnd: totalStatutory,
            TotalClosingCostsVnd: totalClosing,
            TotalAcquisitionCostVnd: safePrice + totalClosing
        );
    }

    private static double MonthlyPmtExact(double principal, double monthlyRate, int months)
    {
        if (principal <= 0.0 || months <= 0) return 0.0;
        if (monthlyRate <= 0.0) return principal / months;
        var g = Math.Pow(1.0 + monthlyRate, months);
        return (principal * monthlyRate * g) / (g - 1.0);
    }

    public static double EvaluateNpv(double rate, IReadOnlyList<double> cashflows)
    {
        double npv = 0.0;
        for (var t = 0; t < cashflows.Count; t++)
            npv += cashflows[t] / Math.Pow(1.0 + rate, t);
        return npv;
    }

    public static (double IrrDecimal, double NpvAtIrrVnd) SolveIrrNewtonRaphson(IReadOnlyList<double> cashflows)
    {
        if (cashflows.Count < 2 || cashflows[0] >= 0.0)
            return (0.0, 0.0);

        var scale = Math.Max(1.0, Math.Abs(cashflows[0]));
        var norm = cashflows.Select(c => c / scale).ToArray();

        double F(double r)
        {
            double s = 0.0;
            for (var t = 0; t < norm.Length; t++) s += norm[t] / Math.Pow(1.0 + r, t);
            return s;
        }

        double Df(double r)
        {
            double s = 0.0;
            for (var t = 1; t < norm.Length; t++) s -= (t * norm[t]) / Math.Pow(1.0 + r, t + 1);
            return s;
        }

        double low = -0.85, high = 3.0;
        double fLow = F(low), fHigh = F(high);
        while (fHigh > 0.0 && high < 20.0)
        {
            high *= 2.0;
            fHigh = F(high);
        }

        double r = 0.12;
        bool converged = false;
        for (var i = 0; i < 60; i++)
        {
            var val = F(r);
            if (Math.Abs(val * scale) < 1e-6)
            {
                converged = true;
                break;
            }
            var deriv = Df(r);
            if (Math.Abs(deriv) < 1e-14) break;
            var nextR = r - val / deriv;
            if (!double.IsFinite(nextR) || nextR <= -0.95 || nextR > 25.0) break;
            if (Math.Abs(nextR - r) < 1e-14)
            {
                r = nextR;
                converged = Math.Abs(F(r) * scale) < 1e-4;
                break;
            }
            r = nextR;
        }

        if (!converged && fLow * fHigh <= 0.0)
        {
            double lo = low, hi = high, fLo = fLow, mid = 0.0;
            for (var i = 0; i < 100; i++)
            {
                mid = (lo + hi) / 2.0;
                var fMid = F(mid);
                if (Math.Abs(fMid * scale) < 1e-6 || hi - lo < 1e-14) break;
                if ((fLo > 0.0 && fMid > 0.0) || (fLo < 0.0 && fMid < 0.0))
                {
                    lo = mid;
                    fLo = fMid;
                }
                else
                {
                    hi = mid;
                }
            }
            r = mid;
            for (var p = 0; p < 8; p++)
            {
                var d = Df(r);
                if (Math.Abs(d) < 1e-14) break;
                r -= F(r) / d;
            }
        }

        return (r, EvaluateNpv(r, cashflows));
    }

    public VietnamFinanceResult Evaluate(VietnamFinanceRequest req)
    {
        if (!Banks.TryGetValue(req.BankId, out var bank))
            throw new ArgumentException($"Unsupported Vietnam bankId '{req.BankId}'.");

        var propertyPrice = Math.Max(0L, req.PropertyPriceVnd);
        var downPct = Math.Clamp(req.DownPaymentPct, 5m, 95m);
        var termYears = Math.Clamp(req.LoanTermYears, 1, 35);
        var totalMonths = termYears * 12;
        var shockPct = Math.Clamp(req.RateShockPct, 0m, 8m);
        var safeIncome = Math.Max(1L, req.MonthlyIncomeVnd);

        var closing = ComputeStatutoryClosingCosts(propertyPrice, req.FitOutBomVnd);
        var downPayment = (long)Math.Round(propertyPrice * ((double)downPct / 100.0), MidpointRounding.AwayFromZero);
        var loanPrincipal = Math.Max(0L, propertyPrice - downPayment);
        var totalCashClosing = downPayment + closing.TotalClosingCostsVnd;

        var teaserMonthsApplied = Math.Min(bank.TeaserMonths, totalMonths);
        var graceMonthsApplied = Math.Min(Math.Max(0, req.GraceMonths), Math.Min(bank.MaxGraceMonths, Math.Min(teaserMonthsApplied, Math.Max(0, totalMonths - 1))));

        var teaserRatePct = bank.TeaserRatePct;
        var floatingRatePct = Math.Round(bank.BaseCofPct + bank.FloatingMarginPct + shockPct, 4, MidpointRounding.AwayFromZero);
        var teaserRateM = (double)teaserRatePct / 100.0 / 12.0;
        var floatingRateM = (double)floatingRatePct / 100.0 / 12.0;

        double balance = loanPrincipal;
        double gracePmtExact = balance * teaserRateM;
        double teaserPmtExact = totalMonths > graceMonthsApplied
            ? MonthlyPmtExact(balance, teaserRateM, totalMonths - graceMonthsApplied)
            : 0.0;
        double floatingPmtExact = 0.0;

        var yearlyPayments = new double[termYears + 1];
        var yearlyEndings = new double[termYears + 1];

        for (var yr = 1; yr <= termYears; yr++)
        {
            double yPay = 0.0;
            for (var m = 1; m <= 12; m++)
            {
                var monthIdx = (yr - 1) * 12 + m;
                if (monthIdx > totalMonths || balance <= 0.0) break;

                double interest, principal, payment;
                if (monthIdx <= graceMonthsApplied)
                {
                    interest = balance * teaserRateM;
                    principal = 0.0;
                    payment = interest;
                }
                else if (monthIdx <= teaserMonthsApplied)
                {
                    interest = balance * teaserRateM;
                    principal = teaserPmtExact - interest;
                    payment = teaserPmtExact;
                }
                else
                {
                    if (monthIdx == teaserMonthsApplied + 1)
                        floatingPmtExact = MonthlyPmtExact(balance, floatingRateM, totalMonths - teaserMonthsApplied);
                    interest = balance * floatingRateM;
                    principal = floatingPmtExact - interest;
                    payment = floatingPmtExact;
                }

                if (monthIdx == totalMonths || principal >= balance)
                {
                    principal = balance;
                    payment = principal + interest;
                }

                balance = monthIdx == totalMonths ? 0.0 : Math.Max(0.0, balance - principal);
                yPay += payment;
            }
            yearlyPayments[yr] = yPay;
            yearlyEndings[yr] = yr == termYears ? 0.0 : balance;
        }

        var prepayYear = Math.Clamp(req.EarlyPrepayYear, 1, 5);
        var prepayBalance = prepayYear <= termYears
            ? (long)Math.Round(yearlyEndings[prepayYear], MidpointRounding.AwayFromZero)
            : 0L;
        var prepayPenaltyPct = bank.PrepaymentPenaltySchedulePct[prepayYear - 1];
        var prepayPenaltyVnd = (long)Math.Round(prepayBalance * ((double)prepayPenaltyPct / 100.0), MidpointRounding.AwayFromZero);

        var cashflows = new List<double>(11) { -totalCashClosing };
        double appRate = (double)req.AnnualAppreciationPct / 100.0;
        double vacMonths = (double)req.VacancyMonthsPerYear;
        double taxRate = (double)req.ManagementAndTaxRatePct / 100.0;
        long cumulativeOpCf = 0;
        long netExitProceeds = 0;

        for (var yr = 1; yr <= 10; yr++)
        {
            var esc = Math.Pow(1.03, yr - 1);
            var effRent = req.EstimatedMonthlyRentVnd * Math.Max(0.0, 12.0 - vacMonths) * esc;
            var annualMaint = req.MonthlyMaintenanceFeeVnd * 12L;
            var taxAndMgmt = effRent * taxRate;
            var noi = Math.Max(0L, (long)Math.Round(effRent - annualMaint - taxAndMgmt, MidpointRounding.AwayFromZero));

            var debtSvc = yr <= termYears ? (long)Math.Round(yearlyPayments[yr], MidpointRounding.AwayFromZero) : 0L;
            var remDebt = yr <= termYears ? (long)Math.Round(yearlyEndings[yr], MidpointRounding.AwayFromZero) : 0L;
            var propVal = (long)Math.Round(propertyPrice * Math.Pow(1.0 + appRate, yr), MidpointRounding.AwayFromZero);
            var netOpCf = noi - debtSvc;
            cumulativeOpCf += netOpCf;

            if (yr < 10)
            {
                cashflows.Add(netOpCf);
            }
            else
            {
                var resalePit = (long)Math.Round(propVal * VietnamResalePitRate, MidpointRounding.AwayFromZero);
                netExitProceeds = propVal - resalePit - remDebt;
                cashflows.Add(netOpCf + netExitProceeds);
            }
        }

        var (irrDec, npvErr) = SolveIrrNewtonRaphson(cashflows);
        var totalDist = cumulativeOpCf + netExitProceeds;
        var moic = totalCashClosing > 0
            ? Math.Round((decimal)totalDist / totalCashClosing, 3, MidpointRounding.AwayFromZero)
            : 0m;
        var peakPmt = Math.Max(gracePmtExact, Math.Max(teaserPmtExact, floatingPmtExact));
        var peakDti = Math.Round((decimal)(peakPmt / safeIncome * 100.0), 2, MidpointRounding.AwayFromZero);
        var dtiTier = peakDti <= 35m ? DtiSafetyTier.Safe : peakDti <= 50m ? DtiSafetyTier.Caution : DtiSafetyTier.HighRisk;

        return new VietnamFinanceResult(
            BankId: bank.Id,
            ClosingCosts: closing,
            DownPaymentVnd: downPayment,
            TotalCashAtClosingVnd: totalCashClosing,
            LoanPrincipalVnd: loanPrincipal,
            GraceMonthsApplied: graceMonthsApplied,
            TeaserMonthsApplied: teaserMonthsApplied,
            TeaserRatePct: teaserRatePct,
            FloatingRatePct: floatingRatePct,
            GraceMonthlyPaymentVnd: (long)Math.Round(gracePmtExact, MidpointRounding.AwayFromZero),
            TeaserMonthlyPaymentVnd: (long)Math.Round(teaserPmtExact, MidpointRounding.AwayFromZero),
            FloatingMonthlyPaymentVnd: (long)Math.Round(floatingPmtExact, MidpointRounding.AwayFromZero),
            FinalEndingBalanceVnd: 0L,
            EarlyPrepayYear: prepayYear,
            EarlyPrepayBalanceVnd: prepayBalance,
            EarlyPrepayPenaltyPct: prepayPenaltyPct,
            EarlyPrepayPenaltyVnd: prepayPenaltyVnd,
            TenYearNetIrrPct: Math.Round((decimal)(irrDec * 100.0), 2, MidpointRounding.AwayFromZero),
            TenYearIrrDecimal: irrDec,
            TenYearNpvAtIrrVnd: npvErr,
            TenYearMoic: moic,
            PeakMonthlyDtiPct: peakDti,
            DtiSafetyTier: dtiTier
        );
    }
}
