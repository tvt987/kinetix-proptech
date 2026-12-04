namespace Kinetix.Domain.Services;

public sealed record SkylineObstacleSpec(
    string Id,
    string NameEn,
    double[] MinM,
    double[] MaxM
);

public sealed record LandmarkAnchorSpec(
    string Id,
    string NameEn,
    double[] TargetPosM,
    string ObstacleId
);

public sealed record SightlineProbeDto(
    string LandmarkId,
    string Verdict, // CLEAR | PARTIAL | OBSTRUCTED
    double DistanceM,
    double BearingDeg,
    double ElevationAngleDeg,
    double ClearanceMarginM,
    string? BlockingObstacleId
);

/// <summary>
/// Kinetix PropTech v6.0 — 3D Kay-Kajiya Slab-Method Ray-vs-AABB Sightline Engine.
/// Shares exact obstacle & landmark coordinates with TypeScript `src/data/skylineObstacles.ts`.
/// </summary>
public sealed class SkylineSightlineEngine
{
    private const double RadToDeg = 180.0 / Math.PI;
    private const double PartialClearanceThresholdM = 8.0;
    private const double LateralGrazeBufferM = 4.0;

    private static SkylineObstacleSpec Make(string id, string name, double cx, double cz, double wx, double dz, double h) =>
        new(
            id,
            name,
            [Math.Round(cx - wx / 2.0, 2), 0.0, Math.Round(cz - dz / 2.0, 2)],
            [Math.Round(cx + wx / 2.0, 2), Math.Round(h, 2), Math.Round(cz + dz / 2.0, 2)]
        );

    public static readonly IReadOnlyList<LandmarkAnchorSpec> Landmarks =
    [
        new("BASON", "Ba Son Bridge", [-118.8, 56.0, 99.9], "lm-bason-bridge"),
        new("BITEXCO", "Bitexco Financial Tower", [-145.8, 76.0, -140.4], "lm-bitexco-tower"),
        new("LANDMARK81", "Landmark 81", [151.2, 108.0, -156.6], "lm-landmark-81"),
        new("MARINA", "Marina Central & Yacht Basin", [97.2, 46.0, 124.2], "lm-marina-central"),
    ];

    public static readonly IReadOnlyList<SkylineObstacleSpec> Obstacles =
    [
        Make("lm-bason-bridge", "Ba Son Cable-Stayed Bridge", -118.8, 99.9, 24.0, 64.0, 113.0),
        Make("lm-bitexco-tower", "Bitexco Financial Tower", -145.8, -140.4, 22.0, 22.0, 108.0),
        Make("lm-landmark-81", "Landmark 81", 151.2, -156.6, 28.0, 28.0, 156.6),
        Make("lm-marina-central", "Marina Central Tower", 97.2, 124.2, 24.0, 22.0, 86.4),
        Make("obs-tt-riverfront-nw", "Metropole Crest Mid-Rise", -72.0, -68.0, 26.0, 24.0, 56.0),
        Make("obs-tt-north-midrise", "Thu Thiem North Pavilion Tower", 74.0, -76.0, 24.0, 22.0, 54.0),
        Make("obs-tt-quay-sw", "Ba Son Quay Cultural Hall", -62.0, 54.0, 22.0, 20.0, 32.0),
        Make("obs-tt-quay-se", "Saigon Marina Yacht Pavilion", 48.0, 62.0, 20.0, 18.0, 28.0),
        Make("obs-d1-vietcombank", "Vietcombank Tower D1", -97.2, -172.8, 19.0, 17.0, 76.0),
        Make("obs-d1-saigon-centre", "Saigon Centre Phase 2", -64.8, -189.0, 22.0, 19.0, 78.0),
        Make("obs-d1-times-square", "Times Square Nguyen Hue", -27.0, -205.2, 24.0, 20.0, 64.0),
        Make("obs-d1-hilton", "Hilton Saigon Tower", 48.6, -194.4, 20.0, 18.0, 72.0),
        Make("obs-d1-nexus", "The Nexus Ton Duc Thang", 86.4, -178.2, 19.0, 17.0, 84.0),
        Make("obs-d1-grand-marina-a", "Grand Marina Sea Tower", 113.4, -194.4, 18.0, 18.0, 74.0),
        Make("obs-d1-ifc-one", "IFC One Saigon", -178.2, -145.8, 20.0, 18.0, 72.0),
        Make("obs-d1-sunwah", "Sunwah Pearl West", -156.6, -183.6, 18.0, 16.0, 58.0),
        Make("obs-bt-pearl-1", "Vinhomes Central Park Tower 1", 183.6, -145.8, 20.0, 18.0, 76.0),
        Make("obs-bt-pearl-2", "Sunwah Pearl Golden House", 135.0, -118.8, 18.0, 16.0, 62.0),
        Make("obs-tt-empire-linden", "Empire City Linden Residences", 151.2, 205.2, 21.0, 18.0, 68.0),
        Make("obs-tt-empire-cove", "Empire City Cove Tower", 189.0, 226.8, 19.0, 18.0, 82.0),
        Make("obs-tt-zeit-t1", "Thu Thiem Zeit River T1", 226.8, 183.6, 20.0, 17.0, 58.0),
        Make("obs-tt-lotte-eco", "Lotte Eco Smart IFC", -140.4, 216.0, 22.0, 19.0, 76.0),
        Make("obs-tt-metropole-opera", "The Opera Residence Metropole", -183.6, 183.6, 21.0, 19.0, 84.0),
    ];

    private static double? IntersectSegmentAabb(double[] origin, double[] dir, double[] minB, double[] maxB)
    {
        double tMin = 0.02, tMax = 0.98;
        for (var axis = 0; axis < 3; axis++)
        {
            var o = origin[axis];
            var d = dir[axis];
            if (Math.Abs(d) < 1e-9)
            {
                if (o < minB[axis] || o > maxB[axis]) return null;
            }
            else
            {
                var invD = 1.0 / d;
                var t1 = (minB[axis] - o) * invD;
                var t2 = (maxB[axis] - o) * invD;
                if (t1 > t2) (t1, t2) = (t2, t1);
                tMin = Math.Max(tMin, t1);
                tMax = Math.Min(tMax, t2);
                if (tMin > tMax) return null;
            }
        }
        return tMin;
    }

    private static double? IntersectFootprintXZ(double[] origin, double[] dir, double[] minB, double[] maxB)
    {
        double tMin = 0.02, tMax = 0.98;
        int[] axes = [0, 2];
        foreach (var axis in axes)
        {
            var o = origin[axis];
            var d = dir[axis];
            var bMin = minB[axis] - LateralGrazeBufferM;
            var bMax = maxB[axis] + LateralGrazeBufferM;
            if (Math.Abs(d) < 1e-9)
            {
                if (o < bMin || o > bMax) return null;
            }
            else
            {
                var invD = 1.0 / d;
                var t1 = (bMin - o) * invD;
                var t2 = (bMax - o) * invD;
                if (t1 > t2) (t1, t2) = (t2, t1);
                tMin = Math.Max(tMin, t1);
                tMax = Math.Min(tMax, t2);
                if (tMin > tMax) return null;
            }
        }
        return (tMin + tMax) / 2.0;
    }

    public IReadOnlyList<SightlineProbeDto> ProbeAllLandmarks(double[] balconyPosM)
    {
        return Landmarks.Select(lm => ProbeLandmark(balconyPosM, lm)).ToList();
    }

    public SightlineProbeDto ProbeLandmark(double[] origin, LandmarkAnchorSpec lm)
    {
        var dx = lm.TargetPosM[0] - origin[0];
        var dy = lm.TargetPosM[1] - origin[1];
        var dz = lm.TargetPosM[2] - origin[2];
        double[] dir = [dx, dy, dz];

        var horiz = Math.Sqrt(dx * dx + dz * dz);
        var dist = Math.Sqrt(dx * dx + dy * dy + dz * dz);
        var bearing = (((Math.Atan2(dx, -dz) * RadToDeg) % 360.0) + 360.0) % 360.0;
        var elevAngle = Math.Atan2(dy, Math.Max(0.01, horiz)) * RadToDeg;

        SkylineObstacleSpec? worstBlocker = null;
        double worstT = double.PositiveInfinity;
        double worstMargin = double.PositiveInfinity;

        SkylineObstacleSpec? tightest = null;
        double minClearance = 99.0;

        foreach (var obs in Obstacles)
        {
            if (obs.Id == lm.ObstacleId) continue;

            var hitT = IntersectSegmentAabb(origin, dir, obs.MinM, obs.MaxM);
            if (hitT.HasValue)
            {
                var rayY = origin[1] + dy * hitT.Value;
                var deficit = rayY - obs.MaxM[1];
                if (hitT.Value < worstT)
                {
                    worstT = hitT.Value;
                    worstBlocker = obs;
                    worstMargin = deficit;
                }
                continue;
            }

            var tOver = IntersectFootprintXZ(origin, dir, obs.MinM, obs.MaxM);
            if (tOver.HasValue)
            {
                var clearance = (origin[1] + dy * tOver.Value) - obs.MaxM[1];
                if (clearance < minClearance)
                {
                    minClearance = clearance;
                    tightest = obs;
                }
            }
        }

        if (worstBlocker is not null)
        {
            return new SightlineProbeDto(
                LandmarkId: lm.Id,
                Verdict: "OBSTRUCTED",
                DistanceM: Math.Round(dist, 1, MidpointRounding.AwayFromZero),
                BearingDeg: Math.Round(bearing, 1, MidpointRounding.AwayFromZero),
                ElevationAngleDeg: Math.Round(elevAngle, 2, MidpointRounding.AwayFromZero),
                ClearanceMarginM: Math.Round(worstMargin, 2, MidpointRounding.AwayFromZero),
                BlockingObstacleId: worstBlocker.Id
            );
        }

        var verdict = minClearance < PartialClearanceThresholdM ? "PARTIAL" : "CLEAR";
        return new SightlineProbeDto(
            LandmarkId: lm.Id,
            Verdict: verdict,
            DistanceM: Math.Round(dist, 1, MidpointRounding.AwayFromZero),
            BearingDeg: Math.Round(bearing, 1, MidpointRounding.AwayFromZero),
            ElevationAngleDeg: Math.Round(elevAngle, 2, MidpointRounding.AwayFromZero),
            ClearanceMarginM: Math.Round(minClearance, 2, MidpointRounding.AwayFromZero),
            BlockingObstacleId: verdict == "PARTIAL" ? tightest?.Id : null
        );
    }
}
