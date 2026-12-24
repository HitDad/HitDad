# AI Assistance & Student Contribution Disclosure (`AI_ASSISTANCE.md`)

> Tài liệu khai báo minh bạch việc sử dụng công cụ AI trong quá trình phát triển ứng dụng **CSE HitDad** (môn **CO3043 — Phát triển ứng dụng cho thiết bị di động**, nhóm **L02_Hiền và nhiều tài**), tuân thủ **Mục 5 — AI Usage, Authorship, and Student Contributions** của Assignment 3.

---

## 1. Thang phân loại mức độ hỗ trợ AI

| Mức | Phân loại | Mô tả |
|---|---|---|
| **L0** | Independent Work | Sinh viên tự thực hiện hoàn toàn, không có sự hỗ trợ của AI. |
| **L1** | AI-Assisted Work | AI gợi ý, giải thích, rà soát hoặc hỗ trợ debug; sinh viên thực hiện phần chính. |
| **L2** | AI-Generated with Substantial Student Contributions | AI sinh một phần mã nguồn/khung ban đầu; sinh viên đóng góp đáng kể qua phát triển tiếp, chỉnh sửa nghiệp vụ, tích hợp hệ thống và kiểm chứng. |
| **L3** | Predominantly AI-Generated Work | AI tạo ra phần lớn công việc với ít chỉnh sửa *(quy định môn học **cấm** nộp sản phẩm ở mức L3)*. |

---

## 2. Thành viên nhóm phụ trách

| Thành viên | GitHub | Vai trò trong Assignment 3 |
|---|---|---|
| **Nguyễn Bảo Thiên** | `@nbThien0101` | Nhóm trưởng — Điều phối, CI/CD, Guest mode, Landing Page, tổng hợp tài liệu & nộp bài |
| **Tôn Văn Gia Bảo** | `@tvgb05` | Luồng Match/Teams/Attendance/Club, fix QR Payment, Monitoring/Analytics, EAS Build APK & cải tiến |
| **Phạm Xuân Vũ** | `@Vupiad` | Foundation, API client v1.2.4, Auth OTP, Matches/Payments cơ bản, Automated Testing & QA |
| **Nguyễn Tăng Vũ** | `@TangVu415` | Kịch bản & tổ chức User Testing (≥ 5 người ngoài nhóm), thu thập & phân tích phản hồi |
| **Vũ Đức Thắng** | `@vdthang221` | Product Overview/Traceability, Poster A0 PDF, UX Screenshots & tổng hợp bảng AI Mục 5.2 |

---

## 3. Nhật ký đóng góp AI theo module & hoạt động

> **Trạng thái rà soát (25/12/2026):** Toàn bộ 5/5 thành viên đã xác nhận công cụ AI và mức độ đóng góp (`L0`–`L2`), đồng bộ 100% với **Mục 7** trong báo cáo cuối kỳ (`L02_Hien_va_nhieu_tai_report.pdf`).

### 3.1. Mã nguồn ứng dụng di động (`src/`)

| Module / Đường dẫn | Công cụ AI & Mức | Đóng góp của AI | Đóng góp & kiểm chứng của sinh viên | Thành viên phụ trách | Bằng chứng (Commit / PR) |
|---|---|---|---|---|---|
| **Khởi tạo dự án Expo SDK 58 & Frontend Guide** (`app.json`, `package.json`, `docs/frontend-guide.md`) | Gemini / Antigravity — **L1** | Gợi ý cấu trúc thư mục Expo Router, kiểm tra tương thích gói Expo SDK 58 và rà soát tài liệu hướng dẫn FE. | Quyết định tech stack, khởi tạo dự án bằng `pnpm`, cấu hình TypeScript/ESLint và xác minh chạy trên thiết bị. | Nguyễn Bảo Thiên (`@nbThien0101`) | `2f49660` |
| **Design Tokens, API Client v1.2.4 & Auth OTP Flow** (`src/constants/theme.ts`, `src/services/api/`, `src/services/auth/`, `src/app/(auth)/`) | Gemini / Antigravity — **L2** | Hỗ trợ sinh khung TypeScript models, boilerplate API client và màn hình Auth/OTP ban đầu theo Figma. | Tích hợp thực tế với CSE HitDad API v1.2.4, xử lý refresh token/401, kiểm thử đăng ký/đăng nhập/OTP trên app thật và hoàn thiện PR. | Phạm Xuân Vũ (`@Vupiad`) | PR `#29` (`43772da`) |
| **Lịch đá, Vote khung giờ, Tạo trận, Thông báo & Thanh toán VietQR** (`src/app/(tabs)/index.tsx`, `src/app/matches/`, `src/app/notifications.tsx`) | Gemini / Antigravity — **L2** | Hỗ trợ sinh cấu trúc màn hình và component UI ban đầu từ design system. | Chỉnh sửa nghiệp vụ trận đấu/vote/thanh toán khớp API thật, xử lý trạng thái loading/empty/error và kiểm thử end-to-end. | Phạm Xuân Vũ (`@Vupiad`) | PR `#30` (`700727a`) |
| **Chia đội, Điểm danh, Thành viên CLB, Hồ sơ & Upload ảnh/QR** (`src/components/matches/`, `src/components/club/`, `src/services/attendance/`, `src/utils/image-upload.ts`) | Codex, Gemini / Antigravity — **L2** | Hỗ trợ dựng khung giao diện cho các tab/section T-20 → T-23 và các modal tương tác. | Thiết kế layout baseline, tích hợp toàn bộ luồng điểm danh/chia đội/duyệt thành viên/upload ảnh & mã QR, tinh chỉnh UX trên máy Android và kiểm thử với backend. | Tôn Văn Gia Bảo (`@tvgb05`) | PR `#37` (`d6a5f9e`, `560a312`) |
| **Sửa lỗi nghiệp vụ VietQR Race Condition & Lệch số tiền** (`src/app/matches/payment.tsx`, `src/utils/qr-code.ts`) | Codex, Gemini / Antigravity — **L1** | Hỗ trợ phân tích nguyên nhân race condition khi tải QR và đề xuất cách chặn dữ liệu cũ (stale QR). | Phát hiện lỗi trong quá trình test thực tế, viết logic cô lập thông tin người nhận & chống lệch tiền, kiểm chứng lại toàn bộ luồng thanh toán. | Tôn Văn Gia Bảo (`@tvgb05`) | PR `#37` (`d7e881c`) |
| **Chế độ Khách (Read-Only Guest Mode) & Trạng thái Chờ duyệt thành viên** (`src/contexts/auth-context.tsx`, `src/app/(tabs)/`, `src/app/matches/[id].tsx`) | Gemini / Antigravity — **L2** | Hỗ trợ sinh phần mã kiểm tra quyền xem cho khách vãng lai và giao diện hiển thị trạng thái chờ duyệt. | Xác định yêu cầu nghiệp vụ bảo vệ dữ liệu CLB, tinh chỉnh phân quyền đọc/ghi trên từng màn hình và kiểm thử thực tế với tài khoản chưa duyệt & chế độ khách. | Nguyễn Bảo Thiên (`@nbThien0101`) | `d3e8de2` |
| **Giám sát ứng dụng & Analytics** (`src/app/_layout.tsx`, `src/services/votes/vote-service.ts`, `metro.config.js`) | Codex & Gemini / Antigravity — **L2** | Hỗ trợ tích hợp Sentry SDK 8.39, cấu hình lọc PII (`beforeSend`, `sendDefaultPii: false`) và đo chỉ số gửi bình chọn (`hitdad.vote.submission`). | Thiết lập project Sentry (`ton-van-gia-bao/hitdad-mobile`), rà soát tích hợp, build & cài APK v1.0.0 kiểm thử khởi chạy + kết nối backend thật trên Xiaomi; đối chiếu số liệu vote 18–22/12 trong đợt User Testing. | Tôn Văn Gia Bảo (`@tvgb05`) | PR `#44` (`5ce00df`, `9c1d111`), [Issue #39](https://github.com/HitDad/HitDad/issues/39) |
| **Thông báo đẩy Android (Expo Push + FCM V1) & Bộ Icon HitDad (`v1.0.1`)** (`src/hooks/use-android-push.ts`, `app.json`, `assets/images/`) | Codex & Gemini / Antigravity — **L2** | Hỗ trợ dựng khung đăng ký/hủy đăng ký Expo Push Token gắn với vòng đời `AppState` và đăng xuất. | Cấu hình dự án Firebase `hitdad-tvgb05-mobile` (FCM V1), kiểm soát thu hồi token an toàn khi đăng xuất/từ chối quyền, tích hợp icon HitDad chính thức và kiểm thử thực tế trên Xiaomi (`TC-05`, `TC-05b`, `TC-05c`). | Tôn Văn Gia Bảo (`@tvgb05`) | `89e37a3`, `28288e5`, Release `v1.0.1` |
| **Cải tiến sau User Testing — Thẻ Tiền sân trên Hồ sơ (`v1.0.2` thử nghiệm)** (`src/components/club/payment-overview.tsx`, `src/utils/payment-overview.ts`, `scripts/test-payment-overview.cjs`) | Codex & Gemini / Antigravity — **L2** | Hỗ trợ dựng khung thẻ tổng hợp tiền sân, bộ lọc trạng thái và kịch bản test logic. | Thiết kế luồng theo phản hồi `U05` (Issue `#46`), kiểm thử `6/6` unit test logic và đối chiếu thực tế bản `v1.0.2` trên Xiaomi 13T (24/12/2026). | Tôn Văn Gia Bảo (`@tvgb05`) | [PR #50](https://github.com/HitDad/HitDad/pull/50) (`06ad8e6`), [Issue #46](https://github.com/HitDad/HitDad/issues/46), Release `v1.0.2` |

### 3.2. Kiểm thử, CI/CD, Phát hành & Tài liệu

| Hạng mục / Đường dẫn | Công cụ AI & Mức | Đóng góp của AI | Đóng góp & kiểm chứng của sinh viên | Thành viên phụ trách | Bằng chứng (Commit / PR) |
|---|---|---|---|---|---|
| **GitHub Actions CI Workflow** (`.github/workflows/ci.yml`) | Gemini / Antigravity — **L1** | Hỗ trợ viết cấu hình YAML chạy tự động `tsc`, `lint` và `test` với `pnpm` + Node 24. | Xác định tiêu chuẩn kiểm tra chất lượng, xác minh tương thích `.nvmrc`/`expo-env.d.ts` và theo dõi kết quả CI chạy xanh trên PR/push. | Nguyễn Bảo Thiên (`@nbThien0101`) | `cdf448e`, [Issue #38](https://github.com/HitDad/HitDad/issues/38) |
| **Automated Testing & QA** (`__tests__/`, `jest.config.js`, `docs/ass3/testing-evidence.md`) | Gemini / Antigravity — **L2** | Hỗ trợ cấu hình `jest-expo`, sinh khung 6 test suites (`api-client`, `auth-vote-session`, `auth-context`, `payments`, `sessions`, `image-upload`) và tổng hợp bản nháp tài liệu `testing-evidence.md`. | Xác định phạm vi test, review & siết assertions (bỏ `fail()` legacy, sửa race trong test single-flight, kiểm tra literal API paths & thông điệp lỗi), xử lý `pnpm --frozen-lockfile`/TS6, chạy CI xanh (**87/87 tests, 92.85% lines**) và kiểm chứng Backend sống (`https://cse-punchdad-api.onrender.com`). | Phạm Xuân Vũ (`@Vupiad`) | [Issue #40](https://github.com/HitDad/HitDad/issues/40), [`__tests__/`](__tests__/), [`docs/ass3/testing-evidence.md`](docs/ass3/testing-evidence.md) |
| **EAS Build & Phát hành Android APK** (`eas.json`, GitHub Releases `v1.0.0`–`v1.0.1`) | Gemini / Antigravity & Codex — **L1** | Hỗ trợ tạo cấu hình `eas.json` xuất 1 file Android APK và xử lý giới hạn đường dẫn build Android cục bộ trên Windows. | Cấu hình build APK `v1.0.0` và `v1.0.1` (`com.tvgb05.HitDad`, `minSdk=24`, `targetSdk=36`, tương thích Android 13 / API 33), cài đặt và kiểm thử khởi chạy + tải API backend thật trên thiết bị Xiaomi. | Tôn Văn Gia Bảo (`@tvgb05`) | `eas.json`, Releases `v1.0.0`, `v1.0.1`, [Issue #39](https://github.com/HitDad/HitDad/issues/39) |
| **Product Landing Page** (`landing-page/index.html`, `landing-page/styles.css`) | Gemini / Antigravity — **L2** | Hỗ trợ dựng khung HTML/CSS responsive đồng bộ bộ màu/font của Figma và cập nhật khu vực tải APK/hướng dẫn cài/kênh feedback cho Ass 3. | Cung cấp nội dung sản phẩm, thay ảnh chụp màn hình thật, gắn link APK/Form feedback thật, deploy lên Vercel và tự kiểm tra truy cập công khai. | Nguyễn Bảo Thiên (`@nbThien0101`) | `b0b9d45`, `88f4fc9`, `9aaf23f` |
| **User Testing (5 người ngoài nhóm) & Phân tích phản hồi** (`docs/ass3/user-testing-evaluation.md`) | None — **L0** | Không sử dụng AI trong việc thu thập và trực tiếp phỏng vấn/quan sát người dùng. | Tự soạn kịch bản, tổ chức 5 người ngoài nhóm (`U01`–`U05`) cài & quay video thao tác trên APK thật, tổng hợp kết quả ẩn danh và lập Issues `#46`–`#49`. | Nguyễn Tăng Vũ (`@TangVu415`) | [Issue #41](https://github.com/HitDad/HitDad/issues/41), [`docs/ass3/user-testing-evaluation.md`](docs/ass3/user-testing-evaluation.md), Issues `#46`–`#49` |
| **Khung báo cáo LaTeX (Overleaf)** (`docs/ass3/overleaf-report/main.tex`) | Gemini / Antigravity — **L1** | Hỗ trợ dựng khung LaTeX chuẩn mẫu HCMUT và soát lỗi chính tả/Rubric. | Tổng hợp nội dung các thành viên vào báo cáo, gắn link 10/10 Deliverables và kiểm chứng biên dịch PDF. | Nguyễn Bảo Thiên (`@nbThien0101`) | `9aaf23f`, `8c76d9b`, [Issue #43](https://github.com/HitDad/HitDad/issues/43) |
| **Poster A0 PDF, ảnh màn hình thật & Mục 3.2, 6.1, đối chiếu bảng AI** (`landing-page/assets/`, `docs/ass3/overleaf-report/Images/`) | Claude (Anthropic) — **L1** | Sinh mã HTML/CSS bố cục poster, bản nháp câu chữ, script ghép ảnh và hỗ trợ đối chiếu Figma với mã nguồn. | Chụp 12 ảnh màn hình app thật trên Android, chọn thông điệp & số liệu, xuất Poster A0 PDF kiểm tra quét QR, tự viết lý do UX Mục 3.2 và rà soát đối chiếu bảng AI cả 5 thành viên. | Vũ Đức Thắng (`@vdthang221`) | [Issue #42](https://github.com/HitDad/HitDad/issues/42), Poster A0 PDF |

---

## 4. Quy trình rà soát & xác minh đóng góp của sinh viên

1. **Rà soát mã nguồn & kiểm tra tự động:** Mọi mã nguồn có AI hỗ trợ đều được thành viên phụ trách đọc hiểu, chỉnh sửa theo đúng nghiệp vụ và vượt qua `pnpm exec tsc --noEmit`, `pnpm lint` (cùng bộ test tự động trên GitHub Actions CI) trước khi merge vào `develop` / `main`.
2. **Kiểm chứng thực tế với Backend & thiết bị:** Toàn bộ luồng nghiệp vụ được chạy thử trực tiếp với Backend đang triển khai (`https://cse-punchdad-api.onrender.com`) và trên thiết bị Android thật (không dùng dữ liệu giả lập tĩnh).
3. **Trách nhiệm giải trình:** Mỗi thành viên chịu trách nhiệm nắm vững thiết kế, logic và các quyết định kỹ thuật trong các module đứng tên mình ở bảng trên để giải trình trực tiếp khi đánh giá.
4. **Quy ước ghi chú trong mã nguồn:** Các tệp mới có phần khung lớn sinh bởi AI ở mức `L2` cần kèm ghi chú ngắn ở đầu tệp hoặc trong mô tả Pull Request tham chiếu tới `AI_ASSISTANCE.md`. Hoàn thiện cú pháp thông thường (*routine autocomplete*) và định dạng nhỏ không cần liệt kê riêng.
