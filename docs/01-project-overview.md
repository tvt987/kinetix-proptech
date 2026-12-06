# 01 — Tổng Quan Dự Án / Project Overview

> **The Kinetix Thu Thiem v6.0 (`kinetix-proptech`)** — Cổng Bất Động Sản Hạng Sang & Bản Sao Số 3D Kiến Trúc 60 FPS kết hợp Hệ Thống Thẩm Định Tài Chính 5 Ngân Hàng Việt Nam, Phân Tích Tầm Nhìn Ray-vs-AABB, Vi Khí Hậu Theo Cao Độ, Bản Đồ Đẳng Thời Thủ Thiêm và `.NET 10` Minimal API Khóa Cọc Chống Tranh Chấp (`HTTP 201 / 200 / 409`).
>
> *Flagship 60 FPS 3D Architectural Digital Twin & Institutional PropTech Workbench for The Kinetix Thu Thiem — unifying a 28-story Saigon Riverfront PBR tower, Wave 18 Living World rooftop eVTOL choreography, 36-unit CAD/Staging BOM workbench, slab-method skyline sightline verification, Vietnam 5-bank two-phase mortgage & Newton-Raphson IRR underwriting, and an idempotent `.NET 10` escrow locking engine.*

---

## 1. Bài Toán Thực Tế Trong Ngành Bất Động Sản Hạng Sang / Real-World Domain Problem

### Tiếng Việt
Thị trường căn hộ siêu sang sơ cấp tại Thủ Thiêm và trung tâm TP.HCM (nơi các căn Sky Villa và Penthouse giao dịch ở mức **25 tỷ – 80 tỷ VNĐ / 1M – 3.1M USD**) đang đối mặt với 4 điểm nghẽn nghiêm trọng làm suy giảm niềm tin của nhà đầu tư tổ chức và khách hàng Private Banking:

1. **Bán hàng bằng ảnh phối cảnh tĩnh, thiếu kiểm chứng vật lý**: Khách hàng mua căn hộ trên giấy không thể kiểm tra góc nhìn thực tế từ ban công tầng cụ thể (`F04` so với `F24`) tới Cầu Ba Son, Tháp Bitexco, Landmark 81 hay Marina Central, cũng như không biết tòa nhà lân cận nào chắn tầm nhìn hay mức độ ồn, bụi mịn `PM2.5` và bức xạ nắng nhiệt đới `10.77°N` theo từng khung giờ.
2. **Công cụ tính vay đơn giản sai lệch thực tế ngân hàng Việt Nam**: Hầu hết widget tính lãi suất trực tuyến bỏ qua cấu trúc **2 pha** đặc trưng tại Việt Nam (lãi suất ưu đãi 18–24 tháng + ân hạn gốc, sau đó thả nổi `CoF + biên độ 3.1%–3.4%`), bỏ qua cú sốc lãi suất `+2% / +4%` lên tỷ lệ nợ trên thu nhập (**DTI**), và không tính đầy đủ thuế phí pháp lý (**Thông tư 219/2013/TT-BTC** khấu trừ `12%` giá trị quyền sử dụng đất Thủ Thiêm trước khi tính VAT `10%`, **Quỹ bảo trì 2%** theo Luật Nhà ở 2023, **Lệ phí trước bạ 0.5%** trần `500 triệu VNĐ` theo Nghị định 10/2022/NĐ-CP, phí công chứng và sổ hồng).
3. **Đứt gãy giữa thiết kế nội thất và dòng tiền đầu tư**: Việc chọn gói hoàn thiện nội thất (*Quiet Luxury*, *Japandi*, *Milanese Modernist*, *Bespoke Penthouse*) ảnh hưởng hàng tỷ đồng tổng vốn ban đầu (`Total Cash at Closing`) và **Net IRR 10 năm**, nhưng các cổng BĐS truyền thống tách rời mặt bằng CAD với bảng thẩm định tài chính.
4. **Rủi ro tranh chấp đặt cọc (Double-Hold Race Condition)**: Trong các phiên mở bán giới hạn, nhiều chuyên viên tư vấn và nhà đầu tư cùng lúc bấm khóa cọc 200–500 triệu VNĐ vào cùng một căn hộ góc sông, dễ dẫn tới khóa trùng (Lost Update) hoặc lỗi lặp yêu cầu khi mạng chập chờn.

### English
Primary luxury residential launches on Ho Chi Minh City's Thu Thiem Peninsula face four structural blind spots that erode high-net-worth and institutional buyer confidence:

1. **Unverified Marketing Renders vs. Physical Reality**: Off-plan brochures hide real elevation-dependent skyline obstructions, tropical solar heat gain (`10.7725° N`), street/Metro Line-1 acoustic attenuation, wind shear, and `PM2.5` particulate drop-off across Floors `F04` to `F28`.
2. **Oversimplified Mortgage Calculators**: Generic PMT widgets omit Vietnam's two-phase teaser-to-floating mortgage cliff, principal grace periods, early prepayment penalties, bank-specific DTI stress limits, and statutory acquisition costs (Circular 219 VAT land deduction, 2% Housing Law sinking fund, Decree 10 registration tax cap at `500M VND`, and 2% resale PIT).
3. **Disconnected Interior Fit-Out & Investment Yield**: Interior staging selections materially shift upfront acquisition capital and 10-year leveraged IRR, yet floorplan tools rarely pipe live Bill-of-Materials (BOM) deltas directly into financial underwriting.
4. **Concurrent Deposit Contention (Double-Hold Races)**: During flagship unit releases, simultaneous deposit locks without atomic mutual exclusion and RFC-grade `Idempotency-Key` enforcement risk double-booking multi-million-USD penthouses or failing safe client retries.

---

## 2. Mục Tiêu Hệ Thống & Năng Lực Cốt Lõi v6.0 / System Goals & Flagship Capabilities

`The Kinetix Thu Thiem v6.0` giải quyết đồng bộ cả 4 bài toán thông qua một kiến trúc **Unified 20-Field Studio State (`KinetixStudioState`)** kết nối liền mạch sân khấu 3D bám sát thời gian thực với 6 studio chuyên sâu và backend `.NET 10`:

| Phân Hệ / Module | Chức Năng Chính (VI) | Core Engineering Capability (EN) |
| --- | --- | --- |
| **Hero Stage 3D PBR 60 FPS** | Tòa tháp 28 tầng (5 phân tầng kiến trúc `T0–T4`), 36 căn hộ định địa chỉ `F04–F28`, raycast chọn căn trực tiếp trên 3D, 6 góc máy, mặt cắt 3D Solid-Poche & 4 lớp phủ phân tích. | Persistent Three.js WebGL2 stage with 5-tier sculpted Foster-style tower, single-draw-call `InstancedMesh` raycasting across 36 units, 6 camera presets, local-clipping cutaway, and 4 analytical overlays. |
| **Wave 18 Living World** | Sân đỗ trực thăng tầng thượng có đèn dẫn đường 12 bóng, tàu bay eVTOL hạng sang 4 pha bay, 3 nhân vật 3D có khớp cử động (Concierge + cặp VIP), 3 cư dân dạo bộ bờ sông, 2 thang máy lồng kính toàn cảnh, 14 xe điện đại lộ, tàu Metro Line-1 3 toa & 3 du thuyền sông Sài Gòn. | Deterministic `helipadFlightDirector.ts` + zero-PointLight `livingSkyTowerActors.ts` orchestrating executive eVTOL flight kinematics, articulated vertex-colored VIP/Concierge actors, twin glass panoramic lifts, 14 boulevard EVs, Metro Line-1 viaduct train, and Kelvin-wake river yachts. |
| **Studio 1 — Ma Trận 36 Căn** | Lọc đa trục (loại hình, hướng ban công, phong thủy, nắng, giá, trạng thái) đồng bộ tức thì với bóng sáng trên tháp 3D (`filteredUnitIds`). | Multi-axis filtering across `RESIDENCES_36` (`F04–F28`, 7 typologies) with strict Shoelace polygon area conservation (`< 0.05 m²` tolerance). |
| **Studio 2 — CAD & Nội Thất** | Mặt bằng CAD 2D/3D tương tác, thước đo 2 điểm (`m`/`ft`), mô phỏng vệt nắng cắt tường theo giờ & mùa, cùng 4 gói nội thất BOM bơm trực tiếp vào chi phí đóng giao dịch. | Interactive SVG CAD blueprint, 2-point `MeasurementPin` ruler, wall-clipped room-by-room solar penetration & HVAC cooling load (`kW`), and 4 staging BOM tiers synced to 3D cutaway & Studio 4. |
| **Studio 3 — Tầm Nhìn & Vi Khí Hậu** | Dò tia 3D Ray-vs-AABB từ tọa độ ban công tới 4 biểu tượng Sài Gòn (`CLEAR / PARTIAL / OBSTRUCTED`) & mô phỏng độ ồn dB, gió m/s, bụi `PM2.5`, nhiệt độ theo cao độ. | Kay-Kajiya 3D slab ray-vs-AABB obstruction probes against shared `SKYLINE_OBSTACLES` + elevation-calibrated acoustic (`44 dB` Low-E glazing), power-law wind shear, and exponential `PM2.5` decay. |
| **Studio 4 — 5 Ngân Hàng & IRR** | So sánh 5 gói vay thực tế (`VCB`, `TCB`, `BIDV`, `HSBC`, `SCB`), chi phí pháp lý chuẩn luật VN, kiểm tra áp lực lãi suất `+0% / +2% / +4%`, giải **Newton-Raphson IRR 10 năm** (`|NPV(irr)| < 1e-4`), xuất PDF A4, Excel CSV (UTF-8 BOM), Markdown & JSON. | Two-phase Vietnam mortgage schedule (grace + teaser + floating reset to exact `0 VND`), Circular 219 & Decree 10 statutory waterfall, early prepayment penalty, DTI rating, and bracketed Newton-Raphson IRR solver. |
| **Studio 5 — Đẳng Thời & So Sánh Tài Sản** | Bản đồ đẳng thời 14 điểm đến trọng yếu tại Thủ Thiêm/Q.1 (`Ô tô`, `Metro L1`, `Buýt sông`, `Đi bộ`), bảng so sánh 5 dự án hạng sang Thủ Thiêm & biểu đồ tài sản 10 năm so với Tiết kiệm, Vàng SJC và S&P 500. | 14-POI commute isochrone engine (`OFF_PEAK` / `PEAK` regimes), 5-project Thu Thiem luxury comp matrix, and 10-year multi-asset wealth trajectory (Leveraged Residence vs Bank Deposit vs SJC Gold vs S&P 500 + FX hedge). |
| **Studio 6 & Khóa Cọc 409** | So sánh đồng thời 3 căn trên cùng khung hình 3D (`#1/#2/#3` pins), Kho VIP (`localStorage`), khóa cọc độc quyền `72:00:00` chuẩn `Idempotency-Key` (`201 / 200 / 409`) kèm mã QR Techcombank EMVCo VietQR nội bộ (0 CDN ngoài). | 3-unit comparator with projected 3D pins, persistent Private Client Vault, atomic `.NET 10` + deterministic-twin escrow state machine, and 100% local 21x21 inline SVG EMVCo VietQR payload generator. |

---

## 3. Thế Giới Sống Động 3D (Wave 18 Living World Actors)

Tòa tháp Thủ Thiêm không phải mô hình tĩnh mà vận hành như một hệ sinh thái đô thị sống động có biên đạo đồng bộ (`src/engines/helipadFlightDirector.ts` + `src/graphics/livingSkyTowerActors.ts`):

- **Sân Đỗ Trực Thăng Tầng Thượng (`Cantilevered Sky-Helipad`)**: Vươn console tại cánh Đông-Đông Nam đỉnh tháp (`x = 4.35`, `r = 1.88`), trang bị biểu tượng chữ `H` phát sáng đổi màu linh hoạt từ **Vàng Hổ Phách (`#F59E0B`)** khi tiếp cận/cất cánh sang **Xanh Ngọc Lục Bảo (`#10B981`)** khi khóa hạ cánh/đón khách, cùng `12` bóng đèn LED dẫn đường chạy đuổi dạng `InstancedMesh` và cầu kính VIP Sky-Bridge nối tới Sky-Lounge.
- **Tàu Bay Executive eVTOL / Trực Thăng Hạng Sang**: Thân vỏ khí động học `LatheGeometry` sơn trắng ngọc trai, bụng xanh cobalt, viền vàng champagne, buồng lái kính râm, cánh quạt chính 4 lá có đĩa mờ RPM, đuôi cánh quạt có vỏ bọc Fenestron, đèn dẫn đường đỏ/xanh/trắng, đèn rọi hạ cánh kẹp chiều cao chống xuyên sàn và đôi càng đáp tiếp xúc phẳng tuyệt đối tại `localY = 0`.
- **6 Nhân Vật 3D Có Khớp Cử Động (`Sculpted Articulated Human Rigs`)**: Gồm Chuyên viên điều phối **Sky-Concierge** cầm gậy ánh sáng phát tín hiệu, **Quý Ông VIP** và **Quý Bà VIP** bước từ Sky-Lounge qua cầu kính lên khoang máy bay, cùng **3 cư dân dạo bộ** dọc đại lộ ven sông. Mỗi nhân vật được gộp hình học tô màu đỉnh (`vertex-colored merged geometry`) dùng chung đúng 1 vật liệu PBR, giảm `3.5x` số lượng draw call nhưng vẫn đầy đủ khuôn mặt sáng, mắt 3D có ánh sáng bắt mắt, dáng đi nhịp nhàng và chuyển động thở.
- **Thang Máy Lồng Kính Toàn Cảnh & Giao Thông Đô Thị**: Hai cabin thang máy tốc hành phát sáng ở mạn Tây (`F04–F28`) tự động hội tụ lên tầng Penthouse `F28` trong pha `Touchdown` và `VIP Boarding`; kết hợp `14` xe điện hạng sang (`InstancedMesh`) chạy hai chiều trên Đại lộ Thủ Thiêm và Đường Tôn Đức Thắng Quận 1, tàu **Metro Line-1** 3 toa Hitachi lướt trên cầu cạn hình chữ U, cùng `3` du thuyền tạo sóng rẽ nước hình chữ V (Kelvin wake) trên sông Sài Gòn.

---

## 4. Giá Trị Kinh Doanh & Hiệu Quả Kỹ Thuật / Business & Engineering ROI

- **Tăng tốc độ chốt giao dịch hạng sang (Consultative Velocity)**: Chuyên viên kinh doanh có thể hoàn tất toàn bộ buổi tư vấn — từ trải nghiệm 3D ánh sáng theo giờ, kiểm chứng tầm nhìn Bitexco/Landmark 81, phối gói nội thất BOM, chạy stress-test DTI 5 ngân hàng, đến in Hồ Sơ Đầu Tư A4 (`@media print`) và khóa cọc 72 giờ — chỉ trong một phiên duy nhất không cần chuyển đổi 4–5 công cụ rời rạc.
- **Độ tin cậy cấp ngân hàng (Institutional Auditability)**: Toàn bộ công thức bảo toàn diện tích Shoelace, chi phí pháp lý Việt Nam, lịch trả nợ 2 pha, Newton-Raphson IRR, tia dò tầm nhìn Ray-vs-AABB và vi khí hậu cao độ đều được kiểm chứng đối chiếu chéo từng bit (**Golden Vectors Cross-Language Parity**) giữa Frontend TypeScript (`Vitest`) và Backend `.NET 10` (`xUnit`).
- **Chi phí vận hành linh hoạt (Zero-Error Dual Mode)**: Triển khai tức thì dạng static SPA siêu nhẹ (`deterministic-twin`, 0 lỗi mạng, 0 gọi API mù) trên CDN/GitHub Pages hoặc bật chế độ Full-Stack doanh nghiệp (`LIVE API`) qua `docker compose up --build -d` gồm Nginx reverse proxy, `.NET 10` API, PostgreSQL 16 và Redis 7.
