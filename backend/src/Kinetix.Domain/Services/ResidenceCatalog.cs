using Kinetix.Domain.Models;

namespace Kinetix.Domain.Services;

/// <summary>
/// Kinetix PropTech v6.0 — Unified 36-Unit Residence Catalog (Floors F04–F28, 7 Typologies).
/// Matches TypeScript `src/data/residences36.ts` 1:1 including room polygons, elevation, and balcony world coordinates.
/// </summary>
public sealed class ResidenceCatalog
{
    private const double TowerPodiumTopM = 14.4;
    private const double TowerFootprintWidthM = 30.24;
    private const double TowerFootprintDepthM = 23.76;

    private sealed record BaseRoom(string Id, string NameEn, string NameVi, double X0, double Y0, double X1, double Y1, bool IsBalcony);
    private sealed record TypologySpec(double W, double D, int Beds, int Baths, long MaintFee, BaseRoom[] Rooms);

    private static readonly Dictionary<BedroomTier, TypologySpec> Templates = new()
    {
        [BedroomTier.Studio] = new(6.0, 8.0, 0, 1, 36_000L, [
            new("foyer", "Entry Foyer", "Sảnh Đón", 0, 0, 2.4, 2.0, false),
            new("bath", "Limestone Bath", "Phòng Tắm Đá", 2.4, 0, 6.0, 2.0, false),
            new("kitchen", "Galley Kitchen", "Bếp Đá Tự Nhiên", 0, 2.0, 2.4, 6.8, false),
            new("living", "Living & Sleep Suite", "Phòng Khách & Ngủ", 2.4, 2.0, 6.0, 6.8, false),
            new("terrace", "River Loggia", "Logia Hướng Sông", 0, 6.8, 6.0, 8.0, true),
        ]),
        [BedroomTier.OneBr] = new(8.0, 9.0, 1, 1, 38_000L, [
            new("foyer", "Private Foyer", "Sảnh Đón", 0, 0, 2.5, 2.4, false),
            new("kitchen", "Calacatta Kitchen", "Bếp Calacatta", 2.5, 0, 5.5, 2.4, false),
            new("bath", "Travertine Bath", "Phòng Tắm Đá", 5.5, 0, 8.0, 2.4, false),
            new("living", "Living & Dining", "Phòng Khách & Ăn", 0, 2.4, 4.8, 7.6, false),
            new("master", "Master Suite", "Phòng Ngủ Master", 4.8, 2.4, 8.0, 7.6, false),
            new("terrace", "River Sky Loggia", "Logia Hướng Sông", 0, 7.6, 8.0, 9.0, true),
        ]),
        [BedroomTier.TwoBr] = new(11.0, 10.5, 2, 2, 40_000L, [
            new("foyer", "Gallery Foyer", "Sảnh Thang Máy", 0, 0, 3.0, 2.5, false),
            new("kitchen", "Island Kitchen", "Bếp Đảo Đá", 3.0, 0, 7.6, 2.5, false),
            new("bath2", "Guest Bath", "Phòng Tắm Khách", 7.6, 0, 11.0, 2.5, false),
            new("bed2", "Junior Suite 02", "Phòng Ngủ 02", 0, 2.5, 3.4, 9.0, false),
            new("living", "Grand Living Salon", "Đại Sảnh Tiếp Khách", 3.4, 2.5, 7.6, 9.0, false),
            new("master", "Master & Dressing", "Master & Walk-in", 7.6, 2.5, 11.0, 6.8, false),
            new("bath1", "Master Spa Bath", "Tắm Master Spa", 7.6, 6.8, 11.0, 9.0, false),
            new("terrace", "Panoramic Terrace", "Ban Công Toàn Cảnh", 0, 9.0, 11.0, 10.5, true),
        ]),
        [BedroomTier.ThreeBr] = new(14.0, 12.5, 3, 3, 44_000L, [
            new("foyer", "Private Lift Lobby", "Sảnh Thang Riêng", 0, 0, 3.5, 2.8, false),
            new("kitchen", "Dry & Wet Kitchen", "Bếp Khô & Ướt", 3.5, 0, 9.5, 2.8, false),
            new("bath2", "Suites Bath", "Tắm Suite 02-03", 9.5, 0, 14.0, 2.8, false),
            new("bed2", "Bedroom Suite 02", "Phòng Ngủ 02", 0, 2.8, 4.0, 6.8, false),
            new("bed3", "Bedroom Suite 03", "Phòng Ngủ 03", 0, 6.8, 4.0, 10.7, false),
            new("living", "270° Corner Salon", "Phòng Khách Góc 270°", 4.0, 2.8, 9.5, 10.7, false),
            new("master", "Riverfront Master", "Master Hướng Sông", 9.5, 2.8, 14.0, 8.2, false),
            new("bath1", "Master Onsen Bath", "Master Onsen Spa", 9.5, 8.2, 14.0, 10.7, false),
            new("terrace", "Wrap Sky Loggia", "Ban Công Góc Toàn Cảnh", 0, 10.7, 14.0, 12.5, true),
        ]),
        [BedroomTier.RiverfrontDuplex] = new(15.5, 14.0, 3, 4, 46_000L, [
            new("foyer", "Double-Height Atrium", "Sảnh Thông Tầng", 0, 0, 4.0, 3.2, false),
            new("kitchen", "Chef & Wine Kitchen", "Bếp Đầu Bếp & Rượu", 4.0, 0, 10.5, 3.2, false),
            new("bath2", "Guest Wellness Bath", "Phòng Tắm Khách", 10.5, 0, 15.5, 3.2, false),
            new("bed2", "River Suite 02", "Phòng Ngủ Sông 02", 0, 3.2, 4.5, 7.5, false),
            new("study", "Executive Library", "Thư Phòng Đọc Sách", 0, 7.5, 4.5, 11.8, false),
            new("living", "Double-Volume Salon", "Đại Sảnh Thông Tầng", 4.5, 3.2, 10.5, 11.8, false),
            new("master", "Duplex Master Wing", "Phòng Master Duplex", 10.5, 3.2, 15.5, 8.8, false),
            new("bath1", "Travertine Spa", "Spa Đá Travertine", 10.5, 8.8, 15.5, 11.8, false),
            new("terrace", "Cantilevered River Deck", "Hiên Sông Đua Khối", 0, 11.8, 15.5, 14.0, true),
        ]),
        [BedroomTier.SkyVilla] = new(17.5, 15.0, 4, 4, 50_000L, [
            new("foyer", "Private Lift Gallery", "Sảnh Thang Máy Riêng", 0, 0, 4.5, 3.2, false),
            new("kitchen", "Show & Service Kitchen", "Bếp Đảo & Bếp Phụ", 4.5, 0, 12.0, 3.2, false),
            new("bath2", "Wellness & Sauna", "Phòng Xông Hơi & Tắm", 12.0, 0, 17.5, 3.2, false),
            new("bed2", "Garden Suite 02", "Suite Vườn Treo 02", 0, 3.2, 4.8, 7.7, false),
            new("bed3", "Sky Suite 03", "Suite Chân Trời 03", 0, 7.7, 4.8, 12.2, false),
            new("living", "Botanical Grand Salon", "Đại Sảnh Vườn Treo", 4.8, 3.2, 12.0, 12.2, false),
            new("master", "Sovereign Master", "Master Biệt Thự", 12.0, 3.2, 17.5, 9.2, false),
            new("bath1", "Onsen Stone Bath", "Bồn Đá Onsen", 12.0, 9.2, 17.5, 12.2, false),
            new("terrace", "Botanical Sky Terrace", "Sân Vườn Trên Không", 0, 12.2, 17.5, 15.0, true),
        ]),
        [BedroomTier.Penthouse] = new(20.0, 16.5, 4, 5, 55_000L, [
            new("foyer", "Dual-Lift Atrium", "Sảnh Thang Đôi Riêng", 0, 0, 5.0, 3.5, false),
            new("kitchen", "Calacatta & Wine Vault", "Bếp Calacatta & Hầm Rượu", 5.0, 0, 13.8, 3.5, false),
            new("bath2", "Private Spa & Hammam", "Spa & Xông Hơi Riêng", 13.8, 0, 20.0, 3.5, false),
            new("bed2", "Guest Wing 02", "Suite Khách 02", 0, 3.5, 5.4, 8.25, false),
            new("study", "Executive Cigar Study", "Thư Phòng Chủ Tịch", 0, 8.25, 5.4, 13.0, false),
            new("living", "6.8m Double-Height Salon", "Đại Sảnh Thông Tầng 6.8m", 5.4, 3.5, 13.8, 13.0, false),
            new("master", "Crown Master Suite", "Phòng Master Đỉnh Tháp", 13.8, 3.5, 20.0, 9.7, false),
            new("bath1", "Travertine Panoramic Spa", "Spa Toàn Cảnh Đá Ý", 13.8, 9.7, 20.0, 13.0, false),
            new("terrace", "Private Infinity Pool & Deck", "Hồ Bơi Vô Cực & Sân Thượng", 0, 13.0, 20.0, 16.5, true),
        ]),
    };

    public static double ComputeFloorElevationM(int floor)
    {
        var f = Math.Clamp(floor, 1, 28);
        if (f <= 3) return Math.Round(f * 4.8, 2);
        if (f <= 13) return Math.Round(TowerPodiumTopM + (f - 4) * 3.6, 2);
        if (f == 14) return 50.4;
        if (f <= 23) return Math.Round(56.4 + (f - 15) * 3.6, 2);
        return Math.Round(88.8 + (f - 24) * 4.4, 2);
    }

    public static double ComputeShoelaceArea(double[][] poly)
    {
        double twice = 0.0;
        for (var i = 0; i < poly.Length; i++)
        {
            var a = poly[i];
            var b = poly[(i + 1) % poly.Length];
            twice += a[0] * b[1] - b[0] * a[1];
        }
        return Math.Abs(twice) / 2.0;
    }

    private static ResidenceUnit BuildUnit(
        string id, string code, string nameEn, string nameVi, BedroomTier tier, int floor,
        string wing, double targetAreaSqm, long priceVnd, long rentVnd, int viewScore,
        UnitAvailabilityStatus status, bool? privateLift = null, int? parking = null, string handover = "Q4 2027")
    {
        var tpl = Templates[tier];
        var scale = Math.Sqrt(targetAreaSqm / (tpl.W * tpl.D));
        double R3(double v) => Math.Round(v * scale, 3, MidpointRounding.AwayFromZero);

        var rooms = tpl.Rooms.Select(r =>
        {
            double x0 = R3(r.X0), y0 = R3(r.Y0), x1 = R3(r.X1), y1 = R3(r.Y1);
            double[][] poly = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
            var area = (decimal)Math.Round(ComputeShoelaceArea(poly), 2, MidpointRounding.AwayFromZero);
            return new RoomPolygonDto(r.Id, r.NameEn, r.NameVi, poly, area, r.IsBalcony);
        }).ToList();

        var interiorArea = Math.Round(rooms.Where(r => !r.IsBalcony).Sum(r => r.AreaSqm), 2);
        var terraceArea = Math.Round(rooms.Where(r => r.IsBalcony).Sum(r => r.AreaSqm), 2);
        var totalArea = Math.Round(interiorArea + terraceArea, 2);

        var elevM = ComputeFloorElevationM(floor);
        var fpScale = floor >= 24 ? 0.84 : floor == 14 ? 0.94 : floor >= 15 ? 0.95 : 1.0;
        var halfW = (TowerFootprintWidthM * fpScale) / 2.0;
        var halfD = (TowerFootprintDepthM * fpScale) / 2.0;

        (double bx, double bz, int az, ResidenceOrientation ori) = wing switch
        {
            "SE_RIVER" => (halfW * 0.62 + 2.4, halfD + 2.4, 138, ResidenceOrientation.RiverPanoramic),
            "SW_SUNSET" => (-(halfW * 0.62 + 2.4), halfD + 2.4, 228, ResidenceOrientation.SunsetCbd),
            "NE_LANDMARK81" => (halfW + 2.4, -(halfD * 0.52 + 2.0), 46, ResidenceOrientation.Botanical),
            "NW_CBD" => (-(halfW + 2.4), -(halfD * 0.52 + 2.0), 314, ResidenceOrientation.SunsetCbd),
            _ => (-(halfW * 0.25), halfD + 2.8, 218, ResidenceOrientation.RiverPanoramic),
        };

        var ceiling = tier == BedroomTier.Penthouse ? 6.8m : (tier == BedroomTier.SkyVilla || tier == BedroomTier.RiverfrontDuplex) ? 4.4m : floor >= 20 ? 3.6m : 3.4m;
        double[] balconyPosM = [Math.Round(bx, 2, MidpointRounding.AwayFromZero), Math.Round(elevM + 1.65, 2, MidpointRounding.AwayFromZero), Math.Round(bz, 2, MidpointRounding.AwayFromZero)];

        return new ResidenceUnit(
            Id: id, Code: code, NameEn: nameEn, NameVi: nameVi, Floor: floor, Wing: wing, Tier: tier,
            Bedrooms: tpl.Beds, Bathrooms: tpl.Baths, AreaSqm: totalArea, InteriorAreaSqm: interiorArea,
            TerraceSqm: terraceArea, CeilingHeightM: ceiling, Orientation: ori, CompassDeg: az,
            RiverViewScore: viewScore, Status: status, PriceVnd: priceVnd, EstMonthlyRentVnd: rentVnd,
            MaintenanceFeePerSqmVnd: tpl.MaintFee, PrivateLift: privateLift ?? floor >= 16,
            ParkingSlots: parking ?? (tpl.Beds >= 2 ? 2 : 1), HandoverQuarter: handover,
            ElevationM: elevM, BalconyPosM: balconyPosM, Rooms: rooms
        );
    }

    private static readonly IReadOnlyList<ResidenceUnit> Units =
    [
        BuildUnit("knx-04a", "K-04A", "Quay Studio Atelier", "Studio Bến Sông", BedroomTier.Studio, 4, "SE_RIVER", 48, 7_800_000_000L, 52_000_000L, 76, UnitAvailabilityStatus.Available),
        BuildUnit("knx-04b", "K-04B", "Botanical 1BR Terrace", "1PN Vườn Dạo Sông", BedroomTier.OneBr, 4, "SW_SUNSET", 68, 11_200_000_000L, 72_000_000L, 74, UnitAvailabilityStatus.Available),
        BuildUnit("knx-04c", "K-04C", "Landmark Studio East", "Studio Đông Bắc", BedroomTier.Studio, 4, "NE_LANDMARK81", 48, 7_950_000_000L, 53_000_000L, 75, UnitAvailabilityStatus.Sold),
        BuildUnit("knx-05a", "K-05A", "Marina Promenade 1BR", "1PN Đại Lộ Marina", BedroomTier.OneBr, 5, "SE_RIVER", 70, 11_650_000_000L, 75_000_000L, 79, UnitAvailabilityStatus.Available),
        BuildUnit("knx-05b", "K-05B", "CBD Gateway Studio", "Studio Cửa Ngõ Q.1", BedroomTier.Studio, 5, "NW_CBD", 50, 8_250_000_000L, 55_000_000L, 73, UnitAvailabilityStatus.Reserved),
        BuildUnit("knx-06a", "K-06A", "Riverbend 2BR Suite", "2PN Khúc Cua Sông", BedroomTier.TwoBr, 6, "SE_RIVER", 108, 18_400_000_000L, 115_000_000L, 83, UnitAvailabilityStatus.Available),
        BuildUnit("knx-06b", "K-06B", "Ba Son Arch 1BR", "1PN Vòm Cầu Ba Son", BedroomTier.OneBr, 6, "SW_SUNSET", 72, 12_100_000_000L, 77_000_000L, 81, UnitAvailabilityStatus.Available),
        BuildUnit("knx-07a", "K-07A", "Emerald Studio Residence", "Studio Ngọc Lục Bảo", BedroomTier.Studio, 7, "NE_LANDMARK81", 50, 8_550_000_000L, 56_000_000L, 80, UnitAvailabilityStatus.Available),
        BuildUnit("knx-07b", "K-07B", "Saigon Horizon 2BR", "2PN Chân Trời Sài Gòn", BedroomTier.TwoBr, 7, "NW_CBD", 112, 19_200_000_000L, 118_000_000L, 78, UnitAvailabilityStatus.Sold),
        BuildUnit("knx-08a", "K-08A", "Waterfront Gallery 2BR", "2PN Phòng Tranh Ven Sông", BedroomTier.TwoBr, 8, "SE_RIVER", 115, 20_200_000_000L, 125_000_000L, 86, UnitAvailabilityStatus.Available),
        BuildUnit("knx-08b", "K-08B", "Sunset Atelier 1BR+", "1PN+ Hoàng Hôn Ba Son", BedroomTier.OneBr, 8, "SW_SUNSET", 74, 12_650_000_000L, 80_000_000L, 84, UnitAvailabilityStatus.Available),
        BuildUnit("knx-09a", "K-09A", "Peninsula Corner 3BR", "3PN Góc Bán Đảo", BedroomTier.ThreeBr, 9, "SE_RIVER", 164, 31_800_000_000L, 192_000_000L, 89, UnitAvailabilityStatus.Available, true, 2),
        BuildUnit("knx-10a", "K-10A", "Landmark Bend 1BR+", "1PN+ Khúc Cua Landmark", BedroomTier.OneBr, 10, "NE_LANDMARK81", 74, 12_900_000_000L, 82_000_000L, 86, UnitAvailabilityStatus.Available),
        BuildUnit("knx-10b", "K-10B", "Bitexco Vista 2BR", "2PN Trực Diện Bitexco", BedroomTier.TwoBr, 10, "NW_CBD", 116, 20_800_000_000L, 128_000_000L, 85, UnitAvailabilityStatus.Reserved),
        BuildUnit("knx-11a", "K-11A", "Metro Corridor 1BR+", "1PN+ Tuyến Metro Số 1", BedroomTier.OneBr, 11, "SE_RIVER", 74, 13_100_000_000L, 84_000_000L, 88, UnitAvailabilityStatus.Available),
        BuildUnit("knx-11b", "K-11B", "Golden River 2BR", "2PN Sông Vàng Hoàng Hôn", BedroomTier.TwoBr, 11, "SW_SUNSET", 118, 21_500_000_000L, 132_000_000L, 89, UnitAvailabilityStatus.Available),
        BuildUnit("knx-12a", "K-12A", "Saigon Symphony 3BR Corner", "3PN Góc Giao Hưởng Sông", BedroomTier.ThreeBr, 12, "SW_SUNSET", 170, 34_200_000_000L, 205_000_000L, 91, UnitAvailabilityStatus.Available, true, 2),
        BuildUnit("knx-13a", "K-13A", "Emerald Canopy 2BR", "2PN Tán Xanh Vườn Treo", BedroomTier.TwoBr, 13, "NE_LANDMARK81", 120, 22_400_000_000L, 136_000_000L, 90, UnitAvailabilityStatus.Sold),
        BuildUnit("knx-14sv", "K-14SV", "Botanical Sky Villa F14", "Biệt Thự Vườn Treo Tầng 14", BedroomTier.SkyVilla, 14, "CROWN_360", 254, 58_500_000_000L, 345_000_000L, 96, UnitAvailabilityStatus.Available, true, 3, "Q1 2028"),
        BuildUnit("knx-16a", "K-16A", "Travertine Crest 2BR", "2PN Đá Travertine Tầng 16", BedroomTier.TwoBr, 16, "SE_RIVER", 120, 23_200_000_000L, 142_000_000L, 93, UnitAvailabilityStatus.Available, true, 2),
        BuildUnit("knx-16b", "K-16B", "Saigon Riverfront Duplex 16", "Duplex Mặt Sông Tầng 16", BedroomTier.RiverfrontDuplex, 16, "SW_SUNSET", 214, 46_800_000_000L, 278_000_000L, 95, UnitAvailabilityStatus.Available, true, 2, "Q1 2028"),
        BuildUnit("knx-17a", "K-17A", "District 1 Skyline 3BR Corner", "3PN Góc Đường Chân Trời Q.1", BedroomTier.ThreeBr, 17, "NW_CBD", 174, 36_400_000_000L, 218_000_000L, 94, UnitAvailabilityStatus.Available, true, 2),
        BuildUnit("knx-18a", "K-18A", "Bronze Loggia 2BR Signature", "2PN Logia Đồng Champagne", BedroomTier.TwoBr, 18, "SE_RIVER", 122, 24_100_000_000L, 148_000_000L, 95, UnitAvailabilityStatus.Available, true, 2),
        BuildUnit("knx-18b", "K-18B", "Landmark Spire 3BR Corner", "3PN Góc Tháp Landmark 81", BedroomTier.ThreeBr, 18, "NE_LANDMARK81", 176, 37_200_000_000L, 224_000_000L, 95, UnitAvailabilityStatus.Reserved, true, 2),
        BuildUnit("knx-19a", "K-19A", "Ba Son Sunset Duplex 19", "Duplex Hoàng Hôn Ba Son T19", BedroomTier.RiverfrontDuplex, 19, "SW_SUNSET", 220, 49_200_000_000L, 292_000_000L, 96, UnitAvailabilityStatus.Available, true, 2, "Q1 2028"),
        BuildUnit("knx-20a", "K-20A", "Marina Horizon 2BR", "2PN Chân Trời Marina T20", BedroomTier.TwoBr, 20, "SE_RIVER", 124, 24_800_000_000L, 152_000_000L, 96, UnitAvailabilityStatus.Available, true, 2),
        BuildUnit("knx-20b", "K-20B", "Sovereign CBD 3BR Corner", "3PN Góc Trung Tâm Q.1 T20", BedroomTier.ThreeBr, 20, "NW_CBD", 180, 38_900_000_000L, 234_000_000L, 96, UnitAvailabilityStatus.Available, true, 2),
        BuildUnit("knx-21a", "K-21A", "Atelier Sky 2BR", "2PN Atelier Tầng Cao T21", BedroomTier.TwoBr, 21, "SW_SUNSET", 124, 25_400_000_000L, 156_000_000L, 97, UnitAvailabilityStatus.Sold, true, 2),
        BuildUnit("knx-21b", "K-21B", "River Panorama Duplex 21", "Duplex Toàn Cảnh Sông T21", BedroomTier.RiverfrontDuplex, 21, "SE_RIVER", 224, 51_400_000_000L, 304_000_000L, 98, UnitAvailabilityStatus.Available, true, 3, "Q2 2028"),
        BuildUnit("knx-22a", "K-22A", "Grand Riverfront 3BR Corner", "3PN Góc Đại Sông Sài Gòn T22", BedroomTier.ThreeBr, 22, "SE_RIVER", 184, 40_200_000_000L, 242_000_000L, 98, UnitAvailabilityStatus.Available, true, 2, "Q2 2028"),
        BuildUnit("knx-22b", "K-22B", "Celestial Twilight Duplex 22", "Duplex Chạng Vạng Quận 1 T22", BedroomTier.RiverfrontDuplex, 22, "NW_CBD", 228, 52_800_000_000L, 312_000_000L, 98, UnitAvailabilityStatus.Reserved, true, 3, "Q2 2028"),
        BuildUnit("knx-23a", "K-23A", "Sunset Sanctuary 3BR Corner", "3PN Góc Thánh Đường Hoàng Hôn", BedroomTier.ThreeBr, 23, "SW_SUNSET", 186, 41_500_000_000L, 248_000_000L, 98, UnitAvailabilityStatus.Available, true, 2, "Q2 2028"),
        BuildUnit("knx-23b", "K-23B", "Landmark Horizon 3BR Corner", "3PN Góc Chân Trời Landmark", BedroomTier.ThreeBr, 23, "NE_LANDMARK81", 184, 40_900_000_000L, 245_000_000L, 98, UnitAvailabilityStatus.Available, true, 2, "Q2 2028"),
        BuildUnit("knx-24sv", "K-24SV", "Sovereign Setback Sky Villa F24", "Biệt Thự Giật Cấp Tầng 24", BedroomTier.SkyVilla, 24, "CROWN_360", 268, 64_000_000_000L, 378_000_000L, 99, UnitAvailabilityStatus.Available, true, 3, "Q2 2028"),
        BuildUnit("knx-27p", "K-27P", "Obsidian Sunset Penthouse F27", "Penthouse Hoàng Hôn Obsidian T27", BedroomTier.Penthouse, 27, "CROWN_360", 312, 78_500_000_000L, 465_000_000L, 99, UnitAvailabilityStatus.Available, true, 3, "Q2 2028"),
        BuildUnit("knx-28p", "K-28P", "The Kinetix Crown Infinity Penthouse", "Penthouse Vô Cực Đỉnh Tháp T28", BedroomTier.Penthouse, 28, "CROWN_360", 348, 92_000_000_000L, 540_000_000L, 100, UnitAvailabilityStatus.Available, true, 4, "Q2 2028"),
    ];

    public IReadOnlyList<ResidenceUnit> GetAll() => Units;

    public ResidenceUnit? GetById(string id) =>
        Units.FirstOrDefault(u => string.Equals(u.Id, id, StringComparison.OrdinalIgnoreCase));

    public IReadOnlyList<ResidenceUnit> Query(
        BedroomTier? tier = null,
        UnitAvailabilityStatus? status = null,
        ResidenceOrientation? orientation = null,
        int? minFloor = null,
        long? maxPriceVnd = null,
        IReadOnlySet<string>? activelyHeldUnitIds = null)
    {
        var projected = Units.Select(u =>
            activelyHeldUnitIds is not null &&
            activelyHeldUnitIds.Contains(u.Id) &&
            u.Status == UnitAvailabilityStatus.Available
                ? u with { Status = UnitAvailabilityStatus.Reserved }
                : u);

        if (tier.HasValue)
            projected = projected.Where(u => u.Tier == tier.Value);

        if (status.HasValue)
            projected = projected.Where(u => u.Status == status.Value);

        if (orientation.HasValue)
            projected = projected.Where(u => u.Orientation == orientation.Value);

        if (minFloor.HasValue)
            projected = projected.Where(u => u.Floor >= minFloor.Value);

        if (maxPriceVnd.HasValue)
            projected = projected.Where(u => u.PriceVnd <= maxPriceVnd.Value);

        return projected.ToList();
    }
}
