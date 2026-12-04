namespace Kinetix.Domain.Services;

public sealed record MicroclimateTelemetryDto(
    double ElevationM,
    int Floor,
    double ExteriorAcousticDb,
    double InteriorAcousticDb,
    double WindSpeedMs,
    double Pm25UgM3,
    double TemperatureDeltaC
);

/// <summary>
/// Kinetix PropTech v6.0 — Elevation-Calibrated Microclimate Engine.
/// Identical physical equations to TypeScript `src/engines/microclimateEngine.ts`.
/// </summary>
public sealed class ElevationMicroclimateEngine
{
    public const double SaigonRefWind10mMs = 3.2;
    public const double UrbanWindShearAlpha = 0.28;
    public const double LowEAcousticAttenuationDb = 44.0;
    public const double InteriorAcousticFloorDb = 24.0;

    public MicroclimateTelemetryDto Compute(double elevationM, int floor, bool isRiverFacing)
    {
        var z = Math.Max(4.0, elevationM);
        var riverBonus = isRiverFacing ? 1.8 : 0.0;

        var extDb = Math.Round(74.5 - 10.0 * Math.Log10(1.0 + Math.Pow(z / 12.0, 1.65)) - riverBonus, 1, MidpointRounding.AwayFromZero);
        var intDb = Math.Round(Math.Max(InteriorAcousticFloorDb, extDb - LowEAcousticAttenuationDb), 1, MidpointRounding.AwayFromZero);
        var wind = Math.Round(SaigonRefWind10mMs * Math.Pow(z / 10.0, UrbanWindShearAlpha), 2, MidpointRounding.AwayFromZero);
        var pm25 = Math.Round(14.0 + 24.0 * Math.Exp(-z / 55.0), 1, MidpointRounding.AwayFromZero);
        var tempDelta = Math.Round(-0.012 * z - (isRiverFacing ? 0.4 : 0.0), 2, MidpointRounding.AwayFromZero);

        return new MicroclimateTelemetryDto(z, floor, extDb, intDb, wind, pm25, tempDelta);
    }
}
