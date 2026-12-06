# 03 — Công Nghệ Bên Trong / Tech Stack & Architecture

> Phân tích chi tiết ngăn xếp công nghệ, kiến trúc phân rã module, pipeline đồ họa Three.js WebGL2/GLSL, chiến lược chống giật lag 60 FPS & SwiftShader, mô hình toán học song ngữ TypeScript <-> `.NET 10`, cơ chế khóa đồng thời và các tiêu chuẩn bảo mật OWASP được triển khai thực tế trong `kinetix-proptech`.
>
> *Ground-truth breakdown of the exact package stack, modular code-split frontend, Three.js PBR/GLSL rendering pipeline, zero-PointLight 60 FPS anti-lag runtime, Clean Architecture `.NET 10` backend, atomic escrow locking, and OWASP security hardening.*

---

## 1. Ngăn Xếp Công Nghệ Thực Tế / Verified Technology Stack

### Frontend SPA (`package.json`)
| Thành Phần / Package | Phiên Bản / Version | Vai Trò Kỹ Thuật / Role |
| --- | --- | --- |
| **React & React DOM** | `^19.0.0` | Giao diện reactive hiện đại dùng `useDeferredValue`, `startTransition`, `React.lazy`, `Suspense` và `React.memo`. |
| **TypeScript** | `~5.8.2` | Kiểm tra kiểu nghiêm ngặt (`strict: true`, `noUnusedLocals`, `noUnusedParameters`, `ES2022`). |
| **Three.js & `@types/three`** | `^0.187.0` | Đồ họa 3D WebGL2 PBR, custom GLSL shaders, `InstancedMesh`, local clipping planes & `PMREMGenerator`. |
| **Vite & `@vitejs/plugin-react`** | `^6.2.2` / `^4.3.4` | Đóng gói ES2022 siêu nhanh với chiến lược phân tách `manualChunks` đa tầng. |
| **Tailwind CSS v4 & `@tailwindcss/vite`** | `^4.0.14` | Hệ thiết kế token biến CSS (`--bg-primary`, `--hud-glass`, `--accent`) hỗ trợ Daylight Ivory & Midnight Salon. |
| **Vitest** | `^3.0.9` | Bộ kiểm thử đơn vị tốc độ cao kiểm chứng toàn bộ engine toán học, 3D disposal, golden vectors và tài liệu. |

### Backend & Hạ Tầng / Backend & Production Infrastructure (`backend/`, `docker-compose.yml`, `nginx.conf`)
| Thành Phần / Service | Công Nghệ / Technology | Vai Trò Kỹ Thuật / Role |
| --- | --- | --- |
| **`Kinetix.Api`** | `.NET 10` (`net10.0`, `TreatWarningsAsErrors=true`) | ASP.NET Core 10 Minimal API phơi bày 11 endpoint RESTful chuẩn RFC 7807 `ProblemDetails` + header bảo mật. |
| **`Kinetix.Domain`** | `.NET 10` Class Library (Zero external deps) | 9 domain services thuần túy (`ResidenceCatalog`, `UnitEscrowLocker`, `MortgageUnderwritingEngine`, `VietnamFinanceEngine`, `SkylineSightlineEngine`, `ElevationMicroclimateEngine`, `SaigonSolarEngine`, `SaigonMarketCatalog`, `AssetBenchmarkEngine`). |
| **`Kinetix.Api.Tests`** | xUnit + `WebApplicationFactory` | Kiểm thử tích hợp đồng thời (10-way escrow race), golden vector parity, underwriting, market & solar. |
| **Reverse Proxy (`web`)** | Nginx (`nginx.conf`) | Phục vụ SPA nén Gzip, cache bất biến 1 năm cho `/assets/`, header OWASP CSP & proxy `/api/` và `/health` sang `:8080`. |
| **Database & Distributed Lock** | `postgres:16-alpine` & `redis:7-alpine` | Hạ tầng lưu trữ bền vững và khóa phân tán `SET NX PX` (AOF bật sẵn) cho triển khai đa replica. |

---

## 2. Kiến Trúc Tổng Thể & Phân Tách Module / Modular System Architecture

```text
+-------------------------------------------------------------------------+
| React 19 SPA (src/App.tsx -> Unified 20-Field KinetixStudioState)       |
|  |- Header (56px Sticky Masthead) + HeroSection (Persistent 3D Stage)   |
|  |- DeferredStudioBand (IntersectionObserver 600px + React.lazy):       |
|  |    Studio 1: ResidenceExplorer    Studio 4: MortgageSimulator        |
|  |    Studio 2: FloorplanStudio      Studio 5: SaigonYieldMapLab        |
|  |    Studio 3: BalconySightlineLab  Studio 6: Comparison / Vault / Doc |
+------------------------------------+------------------------------------+
                                     |
        [DETERMINISTIC TWIN]         |        [LIVE API via /api/v1/*]
        (0ms local mirror)           |        (Nginx Reverse Proxy :8080)
                                     v
+-------------------------------------------------------------------------+
| Kinetix.Api (.NET 10 Minimal API :5080) -> Kinetix.Domain (9 Services)  |
|  |- GET  /health                                                        |
|  |- GET  /api/v1/residences & /api/v1/residences/{id}                   |
|  |- POST /api/v1/underwriting/stress-test                               |
|  |- POST /api/v1/finance/vietnam-underwriting                           |
|  |- GET  /api/v1/architecture/sightlines/{unitId}                       |
|  |- GET  /api/v1/architecture/microclimate/{unitId}                     |
|  |- POST /api/v1/architecture/solar-exposure                            |
|  |- POST /api/v1/escrow/hold (Idempotency-Key: 201 / 200 / 409)         |
|  |- GET  /api/v1/escrow/holds/{holdId}                                  |
|  |- GET  /api/v1/market/saigon-districts                                |
|  |- POST /api/v1/investment/asset-benchmark                             |
+------------------------------------+------------------------------------+
                                     |
                 Redis 7 (SET NX EX) + PostgreSQL 16 (Partial Unique Idx)
```

### Chiến Lược Chia Gói Bundle (`vite.config.ts`)
Thay vì đóng gói một file JavaScript khổng lồ chặn hiển thị ban đầu, `vite.config.ts` tách rõ `6` nhóm chunk độc lập kết hợp `React.lazy`:
- `react`: `react` & `react-dom`
- `three`: lõi thư viện `three`
- `graphics-aaa`: `src/graphics/*`, `skyTower3dEngine`, `saigonAtmosphereEngine`, `SaigonSkyTower3DStage`
- `workbench-deep`: 11 component studio/drawer/modal chuyên sâu (chỉ tải khi cuộn tới trong `600px` hoặc bấm mở)
- `engines` & `catalog`: các bộ giải toán học và danh mục 36 căn hộ
- `ProjectDocsDrawer`: chunk độc lập tải lười chứa 4 tài liệu `.md?raw` và bộ phân tích Markdown thuần React.

---

## 3. Động Cơ Đồ Họa 3D, GLSL Shaders & Thế Giới Sống Động / 3D Graphics & Living World Pipeline

### 3.1 Hệ Vật Liệu PBR Tự Sinh & 4 Custom GLSL Shaders (`src/graphics/`)
- **Procedural PBR Foundry (`proceduralPbrFoundry.ts`)**: Tự tổng hợp bằng thuật toán xác định `5` bộ vật liệu đa kênh (`map`, `normalMap`, `roughnessMap`, `metalnessMap`, `emissiveMap`) gồm Đá Travertine Ý, Đồng Champagne rãnh dọc (`flutedRibs: 16`), Bê tông kiến trúc, Gỗ Hinoki/Sồi hun khói và Vách kính Curtain Wall — không phụ thuộc texture tải ngoài dễ gây lỗi CORS hay phình dung lượng.
- **4 Custom GLSL Shaders (`glslShaderLibrary.ts`)**:
  1. `WaterFresnelGLSL`: Mặt sông Sài Gòn dùng sóng Gerstner 4 quãng tám + FBM capillary ripple, phản xạ GGX lấp lánh mặt trời/mặt trăng, `12` vùng phản chiếu tòa nhà giải tích (`uReflectors[12]`), bọt sóng kè sông và `3` vệt sóng chữ V Kelvin (`uBoatPos[3]`) theo đúng hướng di chuyển của 3 du thuyền.
  2. `AtmosphericSkyGLSL`: Vòm trời tán xạ Rayleigh + quầng Mie, mây 2 tầng và sao đêm đồng bộ theo góc thiên văn Sài Gòn.
  3. `InteriorParallaxGLSL`: Tạo chiều sâu nội thất phòng thực đằng sau mặt kính mặt đứng tòa tháp mà không cần dựng hàng trăm căn phòng ẩn.
  4. `CausticWaterGLSL`: Hiệu ứng khúc xạ ánh sáng dưới nước cho hồ phản chiếu khối đế và hồ bơi vô cực tầng thượng.
- **Cached 4-Keyframe Sky Diurnal PMREM (`proceduralPmrem.ts`)**: Tiền kết xuất 4 bản đồ môi trường IBL (`dawn 06:00`, `noon 12:30`, `golden 17:15`, `night 20:30`) đã cân bằng độ chói (`<5%` bước nhảy luminance), giúp kéo thanh thời gian mượt `0ms` không cần tái tạo cubemap trong vòng lặp khung hình.

### 3.2 Nguyên Tắc 0 PointLights & Tối Ưu Draw Call (`livingSkyTowerActors.ts`, `kinetixTowerBuilder.ts`)
- **Tuyệt đối `0` `THREE.PointLight` trong toàn bộ cảnh 3D**: Hệ ánh sáng Sài Gòn chỉ sử dụng `3` `DirectionalLight` (Mặt trời có bóng đổ `sunLight`, Ánh trăng `moonLight`, Phản xạ mặt sông `riverBounceLight`) và `1` `HemisphereLight`. Toàn bộ ánh sáng cửa sổ, đèn sân đỗ trực thăng, gậy Concierge, thang máy kính và đèn ô tô đều dùng vật liệu tự phát sáng (`emissive` / `MeshBasicMaterial` với `toneMapped: false`) kết hợp Selective Half-Res Bloom trên GPU rời.
- **Giảm Draw Call tối đa bằng Batching & Instancing**:
  - 36 hộp bắt tia chọn căn hộ dùng chung **1 `InstancedMesh`** (`hitInstancedMesh`).
  - 6 nhân vật 3D có khớp cử động (`Sky-Concierge`, `VIP Gentleman`, `VIP Lady`, `3` cư dân ven sông) gộp toàn bộ đầu/mắt/mày/mũi/miệng/tóc/thân/tay/chân qua `bakeColoredPart` + `safeMergeGeometries` dùng chung 1 `MeshStandardMaterial` có `vertexColors`, giảm `3.5x` draw call.
  - 12 bóng LED sân đỗ, 14 xe điện đại lộ, 52 cây xanh (28 cây cọ hoàng gia + 24 cây muồng), lan can và 47+ cao ốc Quận 1 đều dùng `InstancedMesh`.

---

## 4. Chiến Lược Chống Giật Lag 60 FPS & SwiftShader (`StudioStageRuntime`)

`src/graphics/studioStageRuntime.ts` là hạt nhân điều vận vòng đời WebGL2 chống nghẽn hàng đợi GPU trên mọi phần cứng:

1. **Tự động nhận diện 3 tầng phần cứng (`detectRenderTier`)**:
   - **Discrete High-GPU**: `maxDpr: 1.5`, `shadowMapSize: 1024`, `PCFSoftShadowMap`, bật Half-Res (`0.5x`) `UnrealBloomPass` + ACES Filmic Tone Mapping.
   - **Integrated Laptop GPU**: `maxDpr: 1.25`, `shadowMapSize: 1024`, tắt Bloom hậu kỳ để giữ vững `60 FPS` ổn định.
   - **Software / SwiftShader (`balanced-swiftshader`)**: `maxDpr: 0.85`, `shadowMapSize: 512`, `PCFShadowMap`, nhịp khung hình tiết chế (`swiftshaderMinFrameIntervalMs: 240ms`), giúp headless QA và máy không GPU rời không bao giờ bị treo tab.
2. **Đổ bóng theo yêu cầu (On-Demand Shadow Baking)**: `renderer.shadowMap.autoUpdate = false` trên mọi tầng phần cứng — không bao giờ vẽ lại shadow map 60 lần/giây khi người dùng chỉ xoay camera! Bóng chỉ được bake lại 1 lần khi mặt cắt 3D thay đổi hoặc sau debounce `180ms` khi dừng kéo thanh thời gian.
3. **Zero-Allocation rAF Loop (`StageScratchPool`)**: Khởi tạo sẵn `vec3A..D`, `vec2A..B`, `mat4A..B`, `quatA`, `colorA..B`, `raycaster` bên ngoài `requestAnimationFrame` để tránh hoàn toàn Garbage Collection pause.
4. **Nhường GPU khi cuộn trang & Đồng bộ Hàng đợi WebGL2**:
   - Tạm nhường `100%` băng thông compositor trong `220ms` khi có sự kiện `wheel`/`scroll` (`handleScrollBurst`).
   - Dùng `gl.clientWaitSync(activeFence, 0, 0)` không chặn luồng chính để ngăn hiện tượng xếp chồng frame trong trình điều khiển GPU.
5. **Tạm dừng 0% GPU khi ẩn hoặc mở Modal**: Tích hợp đồng thời `document.visibilitychange`, `IntersectionObserver (threshold: 0.05)` và sự kiện tùy chỉnh `window.dispatchEvent(new CustomEvent('tvt:pause-bg-webgl', { detail: { paused } }))` (kích hoạt khi mở Compare, Vault, Escrow Modal hoặc Trình Đọc Tài Liệu).
6. **Giải phóng bộ nhớ GPU 100% (`DisposableRegistry`)**: Mọi `BufferGeometry`, `Material`, `Texture` và `PMREM` đều được đăng ký và hủy sạch trong cleanup của `useEffect`, được chứng minh tự động bởi unit test.

---

## 5. Động Cơ Toán Học, Khóa Đồng Thời & Bảo Mật OWASP

### 5.1 Động Cơ Vật Lý & Tài Chính Định Lượng
- **Bảo toàn diện tích đa giác CAD**: Mọi phòng trong 36 căn đều kiểm định theo công thức **Shoelace** (`|sum(rooms.areaSqm) - unit.areaSqm| < 0.05 m²`).
- **Dò tia tầm nhìn 3D (`sightlineEngine.ts`)**: Thuật toán **Kay-Kajiya 3D Slab Ray-vs-AABB** kiểm tra đoạn tia từ tọa độ ban công tới 4 địa danh chống lại tập chướng ngại vật `SKYLINE_OBSTACLES` chia sẻ 1:1 với cảnh 3D và `.NET 10 SkylineSightlineEngine`.
- **Vi khí hậu theo cao độ (`microclimateEngine.ts`)**: Suy giảm âm học nguồn đường/Metro trừ `44 dB` kính triple Low-E (sàn nội thất `24.0 dB`), gió lớp biên đô thị `v(z) = 3.2 * (z / 10)^0.28`, và phân rã hàm mũ bụi mịn `PM2.5(z) = 14 + 24 * exp(-z / 55)`.
- **Bộ giải IRR Newton-Raphson có chốt an toàn (`mortgageEngine.ts`)**: Chuẩn hóa dòng tiền theo `|CF[0]|` để giữ trọn độ chính xác định trị IEEE-754, chạy tối đa 60 vòng Newton-Raphson với đạo hàm giải tích và tự động chuyển dự phòng sang phương pháp chia đôi (bisection) + tinh chỉnh Newton nếu vượt vùng hội tụ, bảo đảm `|NPV(irr)| < 1e-4` và dư nợ cuối kỳ bằng đúng `0 VNĐ`.

### 5.2 Khóa Ký Quỹ Nguyên Tử & Chống Lỗi Tranh Chấp (`UnitEscrowLocker.cs` & `apiClient.ts`)
- Áp dụng **Two-Index Atomic Escrow Locker** bên trong vùng khóa nguyên tử `.NET 10 System.Threading.Lock` (và sẵn sàng nâng cấp lên **Redis `SET NX EX 259200` + PostgreSQL Partial Unique Index** cho cụm nhiều node):
  1. Bắt buộc header `Idempotency-Key` (thiếu trả `400 Bad Request`).
  2. Trùng `Idempotency-Key` + cùng `(unitId, depositAmountVnd)` -> **`200 OK`** (`X-Idempotency-Status: REPLAYED`).
  3. Trùng `Idempotency-Key` nhưng khác căn/số tiền -> **`409 Conflict`** (`ConflictIdempotencyKeyMismatch`).
  4. Căn đã bán (`SOLD`) hoặc đang có khóa hiệu lực `72:00:00` của khách khác -> **`409 Conflict`** (`ConflictUnitSold` / `ConflictAlreadyHeld`).
  5. Hợp lệ -> sinh mã giữ chỗ xác định + mã chuyển khoản Techcombank BIN `970407` -> **`201 Created`** (`X-Idempotency-Status: CREATED`).

### 5.3 Kỷ Luật Bảo Mật OWASP (Zero-XSS & Strict CSP)
- **Strict Content Security Policy** thiết lập ở cả `index.html` và `nginx.conf`:
  `default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'self';` kèm `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: geolocation=(), microphone=(), camera=()`.
- **Zero-XSS Frontend Guarantee**: Toàn bộ ứng dụng — bao gồm cả bộ dựng mã QR EMVCo 21x21 và Trình Đọc Tài Liệu Markdown — chỉ dùng React JSX thuần; tuyệt đối **không** sử dụng `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, hay `eval`.
