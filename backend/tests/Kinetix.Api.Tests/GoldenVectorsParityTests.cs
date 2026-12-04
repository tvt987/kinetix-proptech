using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Kinetix.Domain.Models;
using Kinetix.Domain.Services;
using Microsoft.AspNetCore.Mvc.Testing;
using Xunit;

namespace Kinetix.Api.Tests;

/// <summary>
/// Cross-language mathematical parity suite verifying `.NET 10 Kinetix.Domain` & `Kinetix.Api`
/// against the exact frozen `tests/golden_vectors.json` shared with frontend `Vitest`.
/// </summary>
public sealed class GoldenVectorsParityTests : IClassFixture<WebApplicationFactory<Program>>
{
    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        Converters = { new JsonStringEnumConverter(JsonNamingPolicy.CamelCase) }
    };

    private readonly HttpClient _client;
    private readonly ResidenceCatalog _catalog = new();
    private readonly VietnamFinanceEngine _vnFinance = new();
    private readonly SkylineSightlineEngine _sightlines = new();
    private readonly ElevationMicroclimateEngine _microclimate = new();
    private readonly SaigonSolarEngine _solar = new();

    public GoldenVectorsParityTests(WebApplicationFactory<Program> factory)
    {
        _client = factory.CreateClient();
    }

    private static JsonDocument LoadGoldenVectors()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null)
        {
            var candidate = Path.Combine(dir.FullName, "tests", "golden_vectors.json");
            if (File.Exists(candidate))
            {
                return JsonDocument.Parse(File.ReadAllText(candidate));
            }
            dir = dir.Parent;
        }
        throw new FileNotFoundException("Could not locate shared tests/golden_vectors.json.");
    }

    [Fact]
    public void Golden_36Units_F04ToF28_AreaConservationAndSpotlightParity()
    {
        using var doc = LoadGoldenVectors();
        var ac = doc.RootElement.GetProperty("areaConservation");

        var units = _catalog.GetAll();
        Assert.Equal(ac.GetProperty("totalUnits").GetInt32(), units.Count);
        Assert.Equal(ac.GetProperty("minFloor").GetInt32(), units.Min(u => u.Floor));
        Assert.Equal(ac.GetProperty("maxFloor").GetInt32(), units.Max(u => u.Floor));
        Assert.Equal(ac.GetProperty("typologyCount").GetInt32(), units.Select(u => u.Tier).Distinct().Count());

        var maxTol = ac.GetProperty("maxAreaDeltaSqm").GetDecimal();
        foreach (var u in units)
        {
            var sumRooms = u.Rooms.Sum(r => r.AreaSqm);
            Assert.True(Math.Abs(sumRooms - u.AreaSqm) < maxTol, $"Unit {u.Id} room area drift");
            var sumInt = u.Rooms.Where(r => !r.IsBalcony).Sum(r => r.AreaSqm);
            var sumBal = u.Rooms.Where(r => r.IsBalcony).Sum(r => r.AreaSqm);
            Assert.True(Math.Abs(sumInt - u.InteriorAreaSqm) < maxTol);
            Assert.True(Math.Abs(sumBal - u.TerraceSqm) < maxTol);
        }

        foreach (var spot in ac.GetProperty("spotlightUnits").EnumerateArray())
        {
            var id = spot.GetProperty("id").GetString()!;
            var u = _catalog.GetById(id);
            Assert.NotNull(u);
            Assert.Equal(spot.GetProperty("code").GetString(), u.Code);
            Assert.Equal(spot.GetProperty("floor").GetInt32(), u.Floor);
            Assert.Equal(spot.GetProperty("priceVnd").GetInt64(), u.PriceVnd);
            Assert.Equal(spot.GetProperty("roomCount").GetInt32(), u.Rooms.Count);
            Assert.True(Math.Abs((double)u.AreaSqm - spot.GetProperty("areaSqm").GetDouble()) < 0.05);
        }
    }

    [Fact]
    public void Golden_VietnamStatutoryClosingCosts_MatchesCircular219AndDecree10Cap()
    {
        using var doc = LoadGoldenVectors();
        foreach (var item in doc.RootElement.GetProperty("vietnamClosingCosts").EnumerateArray())
        {
            var price = item.GetProperty("propertyPriceVnd").GetInt64();
            var bom = item.GetProperty("fitOutBomVnd").GetInt64();
            var exp = item.GetProperty("expected");

            var actual = _vnFinance.ComputeStatutoryClosingCosts(price, bom);

            Assert.Equal(exp.GetProperty("vatTaxableBaseVnd").GetInt64(), actual.VatTaxableBaseVnd);
            Assert.Equal(exp.GetProperty("vatVnd").GetInt64(), actual.VatVnd);
            Assert.Equal(exp.GetProperty("maintenanceSinkingFundVnd").GetInt64(), actual.MaintenanceSinkingFundVnd);
            Assert.Equal(exp.GetProperty("registrationTaxVnd").GetInt64(), actual.RegistrationTaxVnd);
            Assert.Equal(exp.GetProperty("registrationTaxCapped").GetBoolean(), actual.RegistrationTaxCapped);
            Assert.Equal(exp.GetProperty("notaryFeeVnd").GetInt64(), actual.NotaryFeeVnd);
            Assert.Equal(exp.GetProperty("pinkBookFeeVnd").GetInt64(), actual.PinkBookFeeVnd);
            Assert.Equal(exp.GetProperty("totalClosingCostsVnd").GetInt64(), actual.TotalClosingCostsVnd);
            Assert.Equal(exp.GetProperty("totalAcquisitionCostVnd").GetInt64(), actual.TotalAcquisitionCostVnd);
        }
    }

    [Fact]
    public void Golden_VietnamFiveBankFinance_TwoPhaseAndNewtonRaphsonIrrParity()
    {
        using var doc = LoadGoldenVectors();
        foreach (var item in doc.RootElement.GetProperty("vietnamFiveBankFinance").EnumerateArray())
        {
            var inp = item.GetProperty("input");
            var exp = item.GetProperty("expected");

            var req = new VietnamFinanceRequest(
                PropertyPriceVnd: inp.GetProperty("propertyPriceVnd").GetInt64(),
                DownPaymentPct: inp.GetProperty("downPaymentPct").GetDecimal(),
                LoanTermYears: inp.GetProperty("loanTermYears").GetInt32(),
                BankId: inp.GetProperty("bankId").GetString()!,
                GraceMonths: inp.GetProperty("graceMonths").GetInt32(),
                RateShockPct: inp.GetProperty("rateShockPct").GetDecimal(),
                EarlyPrepayYear: inp.GetProperty("earlyPrepayYear").GetInt32(),
                EstimatedMonthlyRentVnd: inp.GetProperty("estimatedMonthlyRentVnd").GetInt64(),
                MonthlyMaintenanceFeeVnd: inp.GetProperty("monthlyMaintenanceFeeVnd").GetInt64(),
                AnnualAppreciationPct: inp.GetProperty("annualAppreciationPct").GetDecimal(),
                MonthlyIncomeVnd: inp.GetProperty("monthlyIncomeVnd").GetInt64(),
                FitOutBomVnd: inp.GetProperty("fitOutBomVnd").GetInt64()
            );

            var actual = _vnFinance.Evaluate(req);

            Assert.Equal(exp.GetProperty("loanPrincipalVnd").GetInt64(), actual.LoanPrincipalVnd);
            Assert.Equal(exp.GetProperty("totalCashAtClosingVnd").GetInt64(), actual.TotalCashAtClosingVnd);
            Assert.InRange(Math.Abs(actual.GraceMonthlyPaymentVnd - exp.GetProperty("graceMonthlyPaymentVnd").GetInt64()), 0, 2);
            Assert.InRange(Math.Abs(actual.TeaserMonthlyPaymentVnd - exp.GetProperty("teaserMonthlyPaymentVnd").GetInt64()), 0, 2);
            Assert.InRange(Math.Abs(actual.FloatingMonthlyPaymentVnd - exp.GetProperty("floatingMonthlyPaymentVnd").GetInt64()), 0, 2);
            Assert.Equal(0L, actual.FinalEndingBalanceVnd);
            Assert.Equal(exp.GetProperty("earlyPrepayPenaltyPct").GetDecimal(), actual.EarlyPrepayPenaltyPct);
            Assert.InRange(Math.Abs(actual.EarlyPrepayPenaltyVnd - exp.GetProperty("earlyPrepayPenaltyVnd").GetInt64()), 0, 5);
            Assert.True(Math.Abs(actual.TenYearNpvAtIrrVnd) < 1e-4, $"|NPV(irr)| must be < 1e-4, got {actual.TenYearNpvAtIrrVnd}");
            Assert.InRange(Math.Abs(actual.TenYearNetIrrPct - exp.GetProperty("tenYearNetIrrPct").GetDecimal()), 0m, 0.02m);
            Assert.InRange(Math.Abs(actual.TenYearMoic - exp.GetProperty("tenYearMoic").GetDecimal()), 0m, 0.005m);
            Assert.InRange(Math.Abs(actual.PeakMonthlyDtiPct - exp.GetProperty("peakMonthlyDtiPct").GetDecimal()), 0m, 0.02m);
        }
    }

    [Fact]
    public void Golden_RayVsAabbSightlines_ExactParityAcrossAllFloors()
    {
        using var doc = LoadGoldenVectors();
        foreach (var entry in doc.RootElement.GetProperty("sightlineProbes").EnumerateArray())
        {
            var unitId = entry.GetProperty("unitId").GetString()!;
            var unit = _catalog.GetById(unitId);
            Assert.NotNull(unit);

            var actualProbes = _sightlines.ProbeAllLandmarks(unit.BalconyPosM);
            var expectedProbes = entry.GetProperty("probes").EnumerateArray().ToList();
            Assert.Equal(expectedProbes.Count, actualProbes.Count);

            for (var i = 0; i < expectedProbes.Count; i++)
            {
                var exp = expectedProbes[i];
                var act = actualProbes[i];
                Assert.Equal(exp.GetProperty("landmarkId").GetString(), act.LandmarkId);
                Assert.Equal(exp.GetProperty("verdict").GetString(), act.Verdict);
                Assert.InRange(Math.Abs(act.DistanceM - exp.GetProperty("distanceM").GetDouble()), 0, 0.2);
                Assert.InRange(Math.Abs(act.BearingDeg - exp.GetProperty("bearingDeg").GetDouble()), 0, 0.2);
                Assert.InRange(Math.Abs(act.ClearanceMarginM - exp.GetProperty("clearanceMarginM").GetDouble()), 0, 0.1);
                Assert.Equal(exp.GetProperty("blockingObstacleId").GetString(), act.BlockingObstacleId);
            }
        }
    }

    [Fact]
    public void Golden_ElevationMicroclimate_MonotonicAndExactParity()
    {
        using var doc = LoadGoldenVectors();
        var rows = doc.RootElement.GetProperty("elevationMicroclimate").EnumerateArray().ToList();
        var results = new List<MicroclimateTelemetryDto>();

        foreach (var row in rows)
        {
            var elevM = row.GetProperty("elevationM").GetDouble();
            var floor = row.GetProperty("floor").GetInt32();
            var river = row.GetProperty("isRiverFacing").GetBoolean();
            var exp = row.GetProperty("expected");

            var actual = _microclimate.Compute(elevM, floor, river);
            results.Add(actual);

            Assert.Equal(exp.GetProperty("exteriorAcousticDb").GetDouble(), actual.ExteriorAcousticDb);
            Assert.Equal(exp.GetProperty("interiorAcousticDb").GetDouble(), actual.InteriorAcousticDb);
            Assert.Equal(exp.GetProperty("windSpeedMs").GetDouble(), actual.WindSpeedMs);
            Assert.Equal(exp.GetProperty("pm25UgM3").GetDouble(), actual.Pm25UgM3);
            Assert.Equal(exp.GetProperty("temperatureDeltaC").GetDouble(), actual.TemperatureDeltaC);
        }

        // Strict elevation monotonicity: F28 vs F04
        Assert.True(results[^1].ExteriorAcousticDb < results[0].ExteriorAcousticDb);
        Assert.True(results[^1].WindSpeedMs > results[0].WindSpeedMs);
        Assert.True(results[^1].Pm25UgM3 < results[0].Pm25UgM3);
    }

    [Fact]
    public void Golden_SaigonSolarVectors_ExactParity()
    {
        using var doc = LoadGoldenVectors();
        foreach (var entry in doc.RootElement.GetProperty("saigonSolarVectors").EnumerateArray())
        {
            var inp = entry.GetProperty("input");
            var exp = entry.GetProperty("expected");

            var seasonStr = inp.GetProperty("season").GetString()!;
            var season = seasonStr switch
            {
                "VERNAL_EQUINOX" => SolarSeason.VernalEquinox,
                "SUMMER_SOLSTICE" => SolarSeason.SummerSolstice,
                "AUTUMN_EQUINOX" => SolarSeason.AutumnEquinox,
                "WINTER_SOLSTICE" => SolarSeason.WinterSolstice,
                _ => SolarSeason.VernalEquinox
            };

            var actual = _solar.ComputeExposure(new SolarExposureRequest(
                inp.GetProperty("localHour").GetDouble(),
                season,
                inp.GetProperty("facadeAzimuthDeg").GetDouble()
            ));

            Assert.InRange(Math.Abs(actual.SolarAltitudeDeg - exp.GetProperty("solarAltitudeDeg").GetDouble()), 0, 0.15);
            Assert.InRange(Math.Abs(actual.SolarAzimuthDeg - exp.GetProperty("solarAzimuthDeg").GetDouble()), 0, 0.2);
            Assert.Equal(exp.GetProperty("directSunHit").GetBoolean(), actual.DirectSunHit);
            Assert.Equal(exp.GetProperty("solarNoonCardinal").GetString(), actual.SolarNoonCardinal);
        }
    }

    [Fact]
    public async Task V6ApiEndpoints_ReturnLiveParityResponses()
    {
        var vnReq = new VietnamFinanceRequest(
            24_100_000_000L, 30m, 20, "VCB", 12, 2m, 2, 148_000_000L, 4_879_600L, 7m, 500_000_000L
        );
        var finResp = await _client.PostAsJsonAsync("/api/v1/finance/vietnam-underwriting", vnReq, JsonOpts);
        Assert.Equal(HttpStatusCode.OK, finResp.StatusCode);
        var finBody = await finResp.Content.ReadFromJsonAsync<VietnamFinanceResult>(JsonOpts);
        Assert.NotNull(finBody);
        Assert.Equal("VCB", finBody.BankId);
        Assert.True(Math.Abs(finBody.TenYearNpvAtIrrVnd) < 1e-4);

        var sightResp = await _client.GetAsync("/api/v1/architecture/sightlines/knx-28p");
        Assert.Equal(HttpStatusCode.OK, sightResp.StatusCode);

        var microResp = await _client.GetAsync("/api/v1/architecture/microclimate/knx-28p");
        Assert.Equal(HttpStatusCode.OK, microResp.StatusCode);
    }
}
