namespace Kinetix.Domain.Models;

public enum BedroomTier
{
    Studio,
    OneBr,
    TwoBr,
    ThreeBr,
    RiverfrontDuplex,
    SkyVilla,
    Penthouse
}

public enum ResidenceOrientation
{
    RiverPanoramic,
    SunsetCbd,
    Botanical
}

public enum UnitAvailabilityStatus
{
    Available,
    Reserved,
    Sold
}

public sealed record RoomPolygonDto(
    string Id,
    string NameEn,
    string NameVi,
    double[][] PolygonM,
    decimal AreaSqm,
    bool IsBalcony
);

public sealed record ResidenceUnit(
    string Id,
    string Code,
    string NameEn,
    string NameVi,
    int Floor,
    string Wing,
    BedroomTier Tier,
    int Bedrooms,
    int Bathrooms,
    decimal AreaSqm,
    decimal InteriorAreaSqm,
    decimal TerraceSqm,
    decimal CeilingHeightM,
    ResidenceOrientation Orientation,
    int CompassDeg,
    int RiverViewScore,
    UnitAvailabilityStatus Status,
    long PriceVnd,
    long EstMonthlyRentVnd,
    long MaintenanceFeePerSqmVnd,
    bool PrivateLift,
    int ParkingSlots,
    string HandoverQuarter,
    double ElevationM,
    double[] BalconyPosM,
    IReadOnlyList<RoomPolygonDto> Rooms
)
{
    public long MonthlyMaintenanceFeeVnd => (long)Math.Round(AreaSqm * MaintenanceFeePerSqmVnd, MidpointRounding.AwayFromZero);

    public decimal GrossRentalYieldPct =>
        PriceVnd > 0
            ? Math.Round(((decimal)EstMonthlyRentVnd * 12m / PriceVnd) * 100m, 2, MidpointRounding.AwayFromZero)
            : 0m;
}
