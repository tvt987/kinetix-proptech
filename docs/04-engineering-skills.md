# 04 — Kỹ Năng Kỹ Thuật Đã Dùng / Engineering Skills Matrix

> Bản đồ năng lực kỹ thuật cấp **Solution Architect & Principal Full-Stack / 3D Graphics Engineer** được chứng minh trực tiếp bằng mã nguồn, thuật toán và bằng chứng kiểm thử thực thi trong dự án `kinetix-proptech` (Trương Văn Tình — TVT Studio).
>
> *Concrete Solution Architect & Principal Engineering Skills Matrix mapped 1:1 to implemented modules, mathematical invariants, performance architectures, and automated verification gates inside `kinetix-proptech`.*

---

## 1. Ma Trận Năng Lực Tổng Quát / Core Competency Matrix

| Trụ Cột Năng Lực / Engineering Pillar | Kỹ Năng Thực Chiến / Demonstrated Skills | Minh Chứng Mã Nguồn / Verified Codebase Artifacts |
| --- | --- | --- |
| **1. Kiến Trúc Hệ Thống & Đồng Thời (Distributed & Concurrency Architecture)** | Clean Architecture `.NET 10` Minimal API, Atomic Mutual Exclusion (`System.Threading.Lock`), RFC Idempotency Semantics (`201 / 200 / 409`), RFC 7807 `ProblemDetails`, lộ trình mở rộng Redis `SET NX EX` + PostgreSQL Partial Unique Index, kiến trúc Dual-Mode (`LIVE API` / `DETERMINISTIC TWIN`). | `backend/src/Kinetix.Api/Program.cs`, `backend/src/Kinetix.Domain/Services/UnitEscrowLocker.cs`, `src/engines/apiClient.ts`, `docs/ADR-001-Idempotent-Unit-Escrow-Locking.md`, `EscrowConcurrencyTests.cs`. |
| **2. Đồ Họa 3D Thời Gian Thực & GLSL (Real-Time 3D Graphics & ArchViz)** | Three.js `0.187` WebGL2 PBR, lập trình 4 Custom GLSL Shaders (sóng Gerstner + GGX + Kelvin wake, khí quyển Rayleigh/Mie, interior parallax, water caustics), tiền nướng PMREM IBL 4 mốc giờ, Procedural PBR Texture Foundry, Solid-Poche Local Clipping Cutaway, dựng nhân vật có khớp gộp đỉnh (`vertex-colored merged geometry`), kiểm soát `0 PointLights`. | `src/components/SaigonSkyTower3DStage.tsx`, `src/graphics/glslShaderLibrary.ts`, `src/graphics/proceduralPmrem.ts`, `src/graphics/proceduralPbrFoundry.ts`, `src/graphics/kinetixTowerBuilder.ts`, `src/graphics/kinetixEnvironmentBuilder.ts`, `src/graphics/livingSkyTowerActors.ts`. |
| **3. Kỹ Nghệ Hiệu Năng 60 FPS (Performance & Anti-Lag Engineering)** | Tự động phân tầng GPU (`high-gpu` / integrated / `balanced-swiftshader`), đổ bóng theo yêu cầu (`shadowMap.autoUpdate = false`), vòng lặp `rAF` không cấp phát bộ nhớ (`StageScratchPool`), WebGL2 `fenceSync` chống nghẽn hàng đợi, nhường GPU `220ms` khi cuộn trang, tạm dừng nền qua `tvt:pause-bg-webgl`, quản trị giải phóng VRAM 100%, `React.lazy` + `IntersectionObserver` + Vite `manualChunks`. | `src/graphics/studioStageRuntime.ts`, `vite.config.ts`, `src/App.tsx`, `src/engines/__tests__/helipadFlightDirector.test.ts`, `src/engines/__tests__/skyTower3dEngine.test.ts`. |
| **4. Toán Tài Chính Định Lượng (Quantitative PropTech Finance)** | Mô hình vay 2 pha chuẩn ngân hàng VN (ân hạn gốc, lãi ưu đãi, thả nổi `CoF + margin`, phạt trả nợ trước hạn), mô hình thuế phí pháp lý (Thông tư 219, Luật Nhà ở 2023, Nghị định 10 trần `500M VNĐ`, PIT 2%), Stress-Test DTI (`+0% / +2% / +4%`), giải **Newton-Raphson IRR + Bisection Fallback** (`|NPV(irr)| < 1e-4`), so sánh đa tài sản 10 năm kèm Sharpe Ratio. | `src/engines/mortgageEngine.ts`, `src/engines/leverageEngine.ts`, `src/engines/assetBenchmarkEngine.ts`, `backend/src/Kinetix.Domain/Services/VietnamFinanceEngine.cs`, `docs/ADR-002-Mortgage-DTI-RateStress-Underwriting.md`. |
| **5. Hình Học Tính Toán & Mô Phỏng Vật Lý (Computational Geometry & Physics)** | Giao cắt tia 3D **Kay-Kajiya Slab Ray-vs-AABB**, bảo toàn diện tích đa giác **Shoelace**, mô hình thiên văn mặt trời nhiệt đới `10.7725°N` (4 mùa, góc tới, độ sâu chiếu nắng & tải lạnh HVAC), mô hình vi khí hậu cao độ (suy giảm âm học `44 dB`, luật lũy thừa gió lớp biên, phân rã hàm mũ `PM2.5`), động học biên đạo eVTOL thuần TypeScript không phụ thuộc DOM/Three.js. | `src/engines/sightlineEngine.ts`, `src/engines/microclimateEngine.ts`, `src/engines/solarPathEngine.ts`, `src/engines/floorplanCadEngine.ts`, `src/engines/helipadFlightDirector.ts`, `src/data/residences36.ts`, `src/data/skylineObstacles.ts`. |
| **6. Kiến Trúc Frontend, UX & Bảo Mật OWASP (Frontend Architecture & Security)** | React 19 concurrent primitives (`useDeferredValue`, `startTransition`), trạng thái hợp nhất `KinetixStudioState` 20 trường, Strict CSP (`default-src 'self'; script-src 'self'; object-src 'none'`), sinh mã EMVCo VietQR cục bộ dạng SVG 21x21 (0 CDN ngoài), bộ phân tích Markdown thuần React JSX không `dangerouslySetInnerHTML`, hỗ trợ song ngữ `VI/EN`, 4 tiền tệ, chế độ in ấn `@media print` A4 & responsive `0px` tràn ngang. | `src/App.tsx`, `src/components/ProjectDocsDrawer.tsx`, `src/components/ReservationDepositModal.tsx`, `src/engines/vietQrEngine.ts`, `index.html`, `nginx.conf`, `src/index.css`. |
| **7. Kiểm Thử Đa Ngôn Ngữ & Containerization (Quality Rigor & DevOps)** | Bộ chuẩn **Golden Vectors Cross-Language Parity** (`tests/golden_vectors.json`) kiểm chứng đồng nhất giữa Vitest và `.NET 10` xUnit, chính sách biên dịch `TreatWarningsAsErrors=true`, E2E Playwright WebGL SwiftShader ở `1440x900` và `390x844`, đóng gói đa tầng Docker + Docker Compose (`web`, `api`, `postgres`, `redis`) kèm healthcheck. | `tests/golden_vectors.json`, `src/engines/__tests__/goldenVectors.test.ts`, `backend/tests/Kinetix.Api.Tests/GoldenVectorsParityTests.cs`, `Dockerfile`, `backend/Dockerfile`, `docker-compose.yml`. |

---

## 2. Chiều Sâu Giải Pháp Kiến Trúc / Solution Architect Depth

### A. Tách Biệt Thuần Túy Giữa Động Cơ Toán Học Và Tầng Hiển Thị (Headless Pure-TS Core)
Toàn bộ các động cơ phức tạp — `helipadFlightDirector.ts`, `skyTower3dEngine.ts`, `sightlineEngine.ts`, `microclimateEngine.ts`, `mortgageEngine.ts`, `floorplanCadEngine.ts` — đều được thiết kế **không phụ thuộc DOM hay Three.js** (hoặc cô lập hoàn toàn phần builder trong `src/graphics/`). Điều này mang lại 3 lợi ích lớn ở cấp doanh nghiệp:
1. Kiểm thử hàng trăm bất biến toán học trong vài mili-giây trên Node (`Vitest`) mà không cần giả lập trình duyệt nặng nề.
2. Đảm bảo tính xác định (determinism): cùng một bộ tham số đầu vào luôn tạo ra kết quả giống hệt nhau trên cả React Client và `.NET 10` Server.
3. Dễ dàng tái sử dụng cho ứng dụng di động, dịch vụ định giá API hoặc pipeline tạo báo cáo PDF phía máy chủ.

### B. Kiểm Định Chéo Song Ngữ Bằng Golden Vectors (`Vitest` <-> `.NET 10 xUnit`)
Một lỗi phổ biến của hệ thống Full-Stack là logic tính tiền ở Frontend dần bị lệch (drift) so với Backend sau vài lần nâng cấp. Dự án giải quyết triệt để vấn đề này bằng tệp đặc tả nguồn chân lý duy nhất `tests/golden_vectors.json`:
- Cả `src/engines/__tests__/goldenVectors.test.ts` (TypeScript) và `backend/tests/Kinetix.Api.Tests/GoldenVectorsParityTests.cs` (C# `.NET 10`) cùng đọc một tệp JSON kiểm chứng:
  - Bảo toàn diện tích đa giác cho cả `36` căn hộ (`F04–F28`).
  - Mọi dòng chi phí pháp lý Việt Nam (bao gồm giới hạn trần `500 triệu VNĐ` lệ phí trước bạ Nghị định 10).
  - Toàn bộ `5` gói vay ngân hàng Việt Nam, lịch trả nợ 2 pha, phạt trả nợ sớm, DTI và sai số `|NPV(irr)| < 1e-4`.
  - Mọi tia dò tầm nhìn Ray-vs-AABB và chỉ số vi khí hậu theo cao độ.

### C. Tư Duy Phòng Thủ Hiệu Năng Cho Ứng Dụng 3D Trong Doanh Nghiệp
Thay vì chỉ tối ưu trên máy trạm có GPU cao cấp, `StudioStageRuntime` được thiết kế với tư duy sản phẩm thực chiến cho máy tính xách tay của chuyên viên tư vấn và môi trường CI không GPU:
- Không dùng `PointLight` để tránh bùng nổ chi phí tính toán fragment shader.
- Gộp hình học nhân vật 3D có khớp cử động thành `6` mesh dùng chung `1` material thay vì hàng chục mesh rời rạc.
- Chặn tràn hàng đợi GPU bằng `WebGL2 fenceSync`, nhường băng thông cuộn trang `220ms`, tự động tạm dừng WebGL khi mở modal/drawer và giải phóng toàn bộ bộ nhớ đệm qua `DisposableRegistry`.

### D. Tài Liệu Kiến Trúc Chuẩn Doanh Nghiệp (ADRs & OpenAPI 3.1)
Dự án duy trì kỷ luật ghi nhận quyết định kiến trúc tương đương môi trường tổ chức lớn:
- `docs/ADR-001-Idempotent-Unit-Escrow-Locking.md`: Phân tích ngữ cảnh, đánh đổi thiết kế, cấu trúc khóa 2 chỉ mục và lộ trình chuyển sang cụm Redis + PostgreSQL.
- `docs/ADR-002-Mortgage-DTI-RateStress-Underwriting.md`: Chuẩn hóa mô hình thẩm định tín dụng kép, cú sốc lãi suất thả nổi và thuật toán giải IRR hội tụ an toàn.
- `docs/openapi.yaml`: Đặc tả hợp đồng API OpenAPI 3.1 đầy đủ cho hệ thống `.NET 10`.
- Bộ 4 hồ sơ kỹ thuật song ngữ tích hợp trực tiếp vào ứng dụng sống (`01-project-overview.md` đến `04-engineering-skills.md`).
