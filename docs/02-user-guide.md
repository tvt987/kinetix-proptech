# 02 — Hướng Dẫn Sử Dụng / User Guide

> Tài liệu hướng dẫn thao tác từng bước toàn bộ 6 phân hệ tương tác của **The Kinetix Thu Thiem v6.0** — từ điều khiển sân khấu 3D, biên đạo trực thăng eVTOL tầng thượng, cắt lớp mặt bằng CAD & nội thất BOM, kiểm định tầm nhìn ban công, thẩm định 5 ngân hàng & IRR 10 năm cho đến quy trình Khóa Cọc Ký Quỹ chống tranh chấp (`HTTP 201 / 200 / 409`).
>
> *Step-by-step interactive operational guide covering the persistent 3D Saigon Sky-Tower stage, Wave 18 eVTOL Helipad Choreography, CAD/Staging BOM workflows, Balcony POV Sightlines, Vietnam 5-Bank IRR Underwriting, and the Idempotent Escrow 409 Lock flow.*

---

## 1. Thanh Điều Hướng Trên Cùng / Masthead & Global Controls

Thanh điều hướng cố định (`56px`) ở đỉnh màn hình cho phép đồng bộ toàn cục mọi studio:

- **Chỉ báo chế độ dữ liệu (`LIVE API` / `DETERMINISTIC TWIN`)**: Mặc định chạy `DETERMINISTIC TWIN` đồng nhất từng bit với `.NET 10` mà không phát sinh lỗi mạng trên máy chủ tĩnh. Khi chạy kèm backend `.NET 10` (Docker Compose hoặc `vite dev` proxy `/api`), bấm vào huy hiệu để kiểm tra `/health` và chuyển sang `LIVE API`.
- **5 Điểm Nhảy Nhanh Studio**: `36-Unit Matrix` (`Ma Trận 36 Căn`), `CAD & Staging` (`CAD & Nội Thất`), `Sightlines` (`Tầm Nhìn & Vi Khí Hậu`), `5-Bank IRR` (`5 Ngân Hàng & IRR`), `Isochrones` (`Isochrone & So Sánh`).
- **Bộ Chuyển Đổi 4 Tiền Tệ (`VND / USD / SGD / EUR`)**: Quy đổi tức thì giá niêm yết, đơn giá `/m²`, gói nội thất BOM, dòng tiền vay ngân hàng và tiền cọc ký quỹ.
- **Song Ngữ (`EN / VI`) & Chủ Đề (`Daylight Ivory` / `Midnight Salon`)**: Đổi ngôn ngữ giao diện toàn ứng dụng và chuyển mượt giữa nền giấy kiến trúc ban ngày và chế độ phòng khách đêm.
- **So Sánh (`3/3`), Kho VIP (`Vault`) & Tài Liệu (`Docs & Tech`)**: Mở ngăn kéo so sánh tối đa 3 căn hộ, quản lý danh sách căn đã lưu/đã khóa cọc, hoặc mở Trình Đọc Tài Liệu Kỹ Thuật này (tự động tạm dừng WebGL nền để tiết kiệm `100%` GPU khi đọc).

---

## 2. Điều Khiển Sân Khấu 3D Saigon Sky-Tower / 3D Stage Controls

### Thao Tác Chuột & Phím Tắt / Pointer & Keyboard Shortcuts

| Thao Tác / Action | Kết Quả / Behavior |
| --- | --- |
| **Kéo chuột trái (Left-Drag)** | Xoay quỹ đạo quanh tòa tháp (ở chế độ `Balcony POV`, xoay góc nhìn đầu người từ ban công). |
| **Bấm trực tiếp vào tầng căn hộ trên tháp 3D** | Raycast chọn chính xác 1 trong `36` căn hộ (`F04–F28`), tự động xoay camera về hướng cánh tháp tương ứng và cập nhật bảng thông số bên phải. |
| **Rê chuột lên tháp (Hover)** | Hiện nhãn vi mô chính xác mã căn, tầng và diện tích (`stage-hover-callout`). |
| **`+` / `-` / `RST` hoặc `Ctrl/Alt + Cuộn chuột`** | Phóng to/thu nhỏ khoảng cách camera (`18`–`52` đơn vị) hoặc đặt lại góc nhìn mặc định (có thể nhấn đúp chuột vào nền 3D để Reset). |
| **Phím số `1` đến `6`** (khi focus vào khung 3D) | Chuyển nhanh 6 chế độ camera: `1` Aerial, `2` Riverfront, `3` Balcony POV, `4` 3D Cutaway, `5` Metro Corridor, `6` Night Skyline (`20:30`). |
| **Phím mũi tên `Trái` / `Phải`** | Tua nhanh thời gian trong ngày theo bước `±0.5` giờ (`05:30` – `22:00`). |
| **Phím `Space` / `R`** | Tạm dừng/tiếp tục vòng mô phỏng động (`PAUSED`) hoặc đặt lại camera. |

### Thanh Lệnh Dưới Đáy Sân Khấu (`Hero Command Dock`)

1. **Thanh trượt thời gian & 5 Mốc Ánh Sáng (`Dawn 06:00`, `Azure 09:30`, `Noon 12:30`, `Golden 17:15`, `Night 20:30`)**: Thay đổi góc chiếu mặt trời thực tại `10.7725° N`, cập nhật bóng đổ `PCFSoftShadowMap`, bản đồ môi trường PMREM, màu nước sông Sài Gòn và đèn căn hộ về đêm.
2. **6 Chế Độ Camera**:
   - `Aerial` (*Toàn Cảnh*): Quan sát tổng thể 5 tầng kiến trúc và bán đảo Thủ Thiêm.
   - `River` (*Mặt Sông*): Góc thấp dọc bờ sông Sài Gòn và bến du thuyền.
   - `Balcony POV` (*Ban Công*): Đặt camera ngay tại tầm mắt ban công của căn đang chọn để kiểm tra góc nhìn thật.
   - `Cutaway` (*Mặt Cắt 3D*): Kích hoạt mặt phẳng cắt cục bộ (Solid-Poche) lộ toàn bộ phòng ốc và đồ nội thất 3D của tầng đang chọn.
   - `Metro` (*Metro L1*): Bám sát tuyến cầu cạn Metro số 1 và đoàn tàu 3 toa Hitachi.
   - `Skyline` (*Đường Chân Trời*): Tự động chuyển khung giờ đêm `20:30` tôn vinh đường chân trời Quận 1 và hiệu ứng ánh sáng tòa nhà.
3. **Tia Tầm Nhìn (`Lasers`) & 4 Lớp Phủ Phân Tích (`Overlay`)**: Bật tia laser dò 4 địa danh (*Cầu Ba Son*, *Bitexco*, *Landmark 81*, *Marina Central*) kèm nhãn khoảng cách mét (`CLEAR / PARTIAL / OBSTRUCTED`), và chuyển chế độ tô màu căn hộ trên tháp giữa `Pure ArchViz`, `Availability` (Xanh còn trống / Vàng giữ chỗ / Đỏ đã bán), `Yield Heat` (lợi suất cho thuê) và `Solar Gain` (bức xạ nhiệt mặt đứng).

---

## 3. Biên Đạo Trực Thăng eVTOL & Tháp Sống Động / Living World Helipad Choreography

Ngay phía trên thanh lệnh đáy (góc dưới bên trái sân khấu 3D) là **Thanh Điều Khiển Sân Đỗ Trực Thăng (`helipad-flight-director-bar`)** hiển thị trạng thái độ cao (`ALT xm` / `PAD H`) và 4 pha biên đạo tương tác trực tiếp:

1. **Pha 1 — `Sky Approach` (`Máy Bay Tiếp Cận`, 10.5 giây)**:
   - Bấm nút `Sky Approach` để quan sát tàu bay Executive eVTOL lượn vòng cung từ bầu trời Sài Gòn xuống vị trí treo lơ lửng ngay phía Đông sân đỗ tầng thượng (`ALT ~12m`, tốc độ giảm từ `68 kts` xuống `12 kts`).
   - Đèn viền sân đỗ và 12 bóng LED chu vi nhấp nháy **Vàng Hổ Phách (`amber-pulse`)**; đèn rọi hạ cánh mở sáng; **Sky-Concierge** vung hai tay điều hướng trên cầu kính; cặp khách **VIP** đứng chờ tại sảnh Sky-Lounge.
2. **Pha 2 — `Helipad Touchdown` (`Hạ Cánh Sân Thượng`, 7.5 giây)**:
   - Bấm `Helipad Touchdown` — camera tự động zoom cận cảnh vào đỉnh tháp (`distance = 23.0`).
   - Tàu bay hạ thẳng đứng và áp càng phẳng tuyệt đối lên tâm chữ `H` (`ALT 0m`, `PAD H`), vòng tua cánh quạt giảm từ `95%` về `22%`, sân đỗ đổi sang ánh sáng **Xanh Ngọc Lục Bảo (`emerald-solid`)**, đèn khoang hành khách bật sáng ấm.
   - Thang máy lồng kính phía Nam lao nhanh lên tầng Penthouse `F28`, đồng thời Quý Ông & Quý Bà VIP bước ra cầu kính tiến về sân đỗ.
3. **Pha 3 — `VIP Boarding` (`Đón Khách VIP`, 8.0 giây)**:
   - Bấm `VIP Boarding` — camera tiến sát ở cự ly `19.5` đơn vị để quan sát cận cảnh lễ đón khách.
   - Tàu bay đỗ vững trên sân `H` xanh lục bảo (cánh quạt quay cầm chừng `14%`), cả **2 thang máy lồng kính** đồng bộ hội tụ tại tầng `F28`, Sky-Concierge cầm gậy xanh hướng dẫn Quý Ông và Quý Bà VIP bước thẳng tới cửa khoang hành khách.
4. **Pha 4 — `Departure Climb` (`Cất Cánh Bay Lên`, 8.0 giây)**:
   - Bấm `Departure Climb` — đèn sân đỗ chuyển chế độ cảnh báo **nháy nhanh vàng (`amber-strobe`)**, Sky-Concierge lùi về khu vực an toàn cạnh lan can kính và vẫy tay tiễn biệt.
   - Cánh quạt tăng tốc lên `100%` RPM, tàu bay nâng thẳng đứng rồi nghiêng cánh tăng tốc lên `84 kts` bay vút về phía sông Sài Gòn.
5. **Nút `Auto` (`Tự Động`)**: Khi bấm chọn thủ công một pha, chế độ tự chuyển pha sẽ tạm khóa để người dùng quan sát kỹ không bị gián đoạn; bấm `Auto` để kích hoạt lại chu trình bay liên hoàn 4 pha không ngừng nghỉ.

---

## 4. Quy Trình Nghiệp Vụ Từ Khảo Sát Đến Khóa Cọc / End-to-End Studio Workflows

### Bước 1 — Chọn & So Sánh Căn Hộ (Studio 1 & Studio 6)
- Trong **Bảng Thông Số Bên Phải (`Hero Inspector Rail`)** hoặc **Studio 1 (`36-Unit Matrix`)**, lọc căn theo tầng `F04–F28`, loại hình (`STUDIO`, `1BR`, `2BR`, `3BR`, `DUPLEX`, `SKY_VILLA`, `PENTHOUSE`), hướng gió/phong thủy hoặc tình trạng mở bán.
- Bấm **`+ Compare 3D`** để đưa tối đa `3` căn vào **Ngăn Kéo So Sánh**, sau đó bật công tắc hiển thị ghim `#1 / #2 / #3` ngay trên mô hình 3D để đối chiếu cao độ và vị trí cánh tháp.

### Bước 2 — Thiết Kế Mặt Bằng CAD, Đo Kích Thước & Chọn Gói Nội Thất BOM (Studio 2)
- Kéo xuống **Studio 2 (`CAD & Staging`)**: bấm vào từng phòng để kiểm tra diện tích thực (bảo toàn diện tích đa giác Shoelace), bấm hai điểm trên bản vẽ để tạo thước đo khoảng cách (`m` hoặc `ft`), và kéo thanh giờ/mùa để xem vệt nắng chiếu xuyên phòng cùng tải lạnh điều hòa (`HVAC kW`).
- Chọn 1 trong **4 phong cách nội thất**:
  - `Quiet Luxury` (`0 VNĐ/m²` — tiêu chuẩn bàn giao chủ đầu tư)
  - `Japandi Sanctuary` (`+11.5 triệu VNĐ/m²`, `8` tuần)
  - `Milanese Modernist` (`+16.8 triệu VNĐ/m²`, `10` tuần)
  - `Bespoke Penthouse` (`+26.5 triệu VNĐ/m²`, `14` tuần)
- Bấm **Mở Mặt Cắt 3D (`3D Cutaway`)** để xem ngay phong cách vừa chọn trong mô hình 3D. Tổng chi phí BOM tự động cộng trực tiếp vào **Tổng Tiền Cần Chuẩn Bị (`Total Cash at Closing`)** ở Studio 4.

### Bước 3 — Kiểm Chứng Tầm Nhìn & Vi Khí Hậu Cao Độ (Studio 3)
- Tại **Studio 3 (`Sightlines`)**, xem kết quả dò tia 3D tới 4 biểu tượng Sài Gòn (ví dụ tầng thấp `F04–F09` có thể bị tòa lân cận chắn góc nhìn sang Bitexco, trong khi tầng cao `F16–F28` đạt `CLEAR` thoáng hoàn toàn).
- Bấm trực tiếp vào biểu tượng bất kỳ để nhảy camera lên chế độ `Balcony POV` và ngắm thẳng mục tiêu đó; đồng thời đối chiếu chỉ số cách âm nội thất (`24–29 dB` qua kính Low-E 3 lớp giảm `44 dB`), vận tốc gió sông (`m/s`) và nồng độ bụi mịn `PM2.5`.

### Bước 4 — Thẩm Định 5 Ngân Hàng Việt Nam, Thuế Phí & Newton-Raphson IRR (Studio 4)
1. Chọn ngân hàng cấp tín dụng: **Vietcombank Priority (`VCB`, 6.2% / 24T)**, **Techcombank Private (`TCB`, 6.5% / 24T, LTV tới 75%)**, **BIDV Premier (`BIDV`, 6.3% / 18T)**, **HSBC Premier (`HSBC`, 6.0% / 24T)** hoặc **Standard Chartered Priority (`SCB`, 5.9% / 24T)**.
2. Điều chỉnh tỷ lệ vốn tự có (`Down Payment %`), kỳ hạn vay (`Loan Term`), số tháng ân hạn gốc (`Grace Months`), mức sốc lãi suất thả nổi (`Rate Shock: +0%, +2%, +4%`), năm tất toán sớm (`Early Prepay Year`), tỷ lệ tăng giá kỳ vọng và thu nhập hàng tháng.
3. Kiểm tra bảng **Chi Phí Đóng Giao Dịch Pháp Lý Việt Nam** (VAT `10%` sau khấu trừ `12%` đất Thủ Thiêm, Quỹ bảo trì `2%`, Trước bạ `0.5%` trần `500M VNĐ`, công chứng, sổ hồng + gói BOM nội thất).
4. Đọc chỉ số **10-Year Net IRR** (giải bằng Newton-Raphson với sai số `|NPV(irr)| < 1e-4`), hệ số nhân vốn **MOIC**, đánh giá an toàn **DTI (`SAFE <= 35%`, `CAUTION <= 50%`, `HIGH_RISK > 50%`)**, và bấm xuất **Hồ Sơ Đầu Tư A4 PDF**, **Excel CSV**, **Markdown** hoặc **JSON**.

### Bước 5 — Bản Đồ Đẳng Thời Thủ Thiêm & So Sánh Đa Tài Sản 10 Năm (Studio 5)
- Chuyển phương tiện (`Private Car`, `Metro Line-1`, `Saigon Waterbus`, `Walk`), khung giờ (`OFF_PEAK` / `PEAK`) và vòng bán kính thời gian (`5 / 10 / 15 / 20 phút`) để kiểm tra khả năng tiếp cận 14 địa điểm trọng yếu.
- So sánh đơn giá `/m²` và lợi suất với 5 dự án đối thủ tại Thủ Thiêm, đồng thời kiểm tra biểu đồ tăng trưởng tài sản 10 năm giữa **BĐS Đòn Bẩy 70% LTV**, **Gửi Tiết Kiệm (5.8%)**, **Vàng SJC (8.5%)** và **S&P 500 + Phòng Hộ Tỷ Giá USD/VND**.

### Bước 6 — Quy Trình Khóa Cọc Ký Quỹ Độc Quyền 72 Giờ & Kiểm Định `HTTP 409` (`Escrow 409`)
1. Bấm nút vàng **`Escrow 409`** (`Khóa Cọc 409`) trên Bảng Thông Số hoặc trong Ma Trận 36 Căn để mở **Hộp Thoại Khóa Cọc 72:00:00**.
2. Nhập tên nhà đầu tư, email xác nhận, chọn mức cọc hoàn lại (`100M`, `200M`, hoặc `500M VNĐ`) và quan sát mã **EMVCo VietQR Techcombank (NAPAS 247)** sinh cục bộ tức thì dạng SVG 21x21 cùng nội dung chuyển khoản định danh căn hộ.
3. **Bước kiểm chứng 1 — Khóa cọc lần đầu (`HTTP 201 Created`)**: Bấm **`Acquire Exclusive 72:00:00 Lock (HTTP 201)`**. Hệ thống cấp mã giữ chỗ định danh (`HOLD-2026-XXXXXX`), trả về cờ `X-Idempotency-Status: CREATED`, bật đồng hồ đếm ngược `72:00:00` và đổi trạng thái căn trên tháp 3D sang `ESCROW 72H` (màu hổ phách).
4. **Bước kiểm chứng 2 — Thử lại an toàn khi rớt mạng (`HTTP 200 OK`)**: Giữ nguyên `Idempotency-Key` và bấm **`Replay Same Idempotency-Key (HTTP 200)`**. Hệ thống trả về `HTTP 200 · REPLAYED` cùng đúng biên lai giữ chỗ gốc — tuyệt đối không tạo giao dịch cọc trùng.
5. **Bước kiểm chứng 3 — Mô phỏng tranh chấp người mua thứ 2 (`HTTP 409 Conflict`)**: Bấm nút đỏ **`Simulate Contending Buyer Race (Verify HTTP 409 Conflict)`** để mô phỏng một nhà đầu tư khác (`Rival Buyer B`) dùng khóa khác cố chiếm cùng căn hộ. Hệ thống chặn cứng ở tầng nguyên tử và trả về **`HTTP 409 · CONFLICT`**, bảo vệ tuyệt đối quyền ưu tiên của người mua đầu tiên.
