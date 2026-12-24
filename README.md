![CSE HitDad — Sports Club Management Platform](docs/assets/hitdad-banner-16x9.png)

# CSE HitDad

Bài tập lớn môn **Phát triển ứng dụng cho thiết bị di động (CO3043)** của nhóm **L02_Hiền và nhiều tài** (Khoa Khoa học và Kỹ thuật Máy tính — Trường ĐH Bách Khoa, ĐHQG-HCM).

**CSE HitDad** là ứng dụng di động (Expo / React Native) giúp chủ kèo và thành viên câu lạc bộ bóng đá nội bộ phối hợp trọn vẹn vòng đời một trận đấu: **tạo kèo & bình chọn khung giờ → chia đội cân bằng theo Tier/Thủ môn → điểm danh tại sân & khách mời → quyết toán chi phí VietQR/PayOS → thông báo đẩy Android**.

## Tài liệu và kế hoạch

| Tài nguyên | Nội dung |
|---|---|
| [GitHub Organization](https://github.com/HitDad) | Không gian cộng tác của nhóm |
| [Backend Source Code (`CSE_PunchDad`)](https://github.com/nbThien0101/CSE_PunchDad) | Mã nguồn Backend REST API của hệ thống CSE HitDad |
| [GitHub Project](https://github.com/orgs/HitDad/projects/1) | Bảng Kanban quản lý công việc, người phụ trách và tiến độ |
| [Issues](https://github.com/HitDad/HitDad/issues) & [Milestones](https://github.com/HitDad/HitDad/milestones) | Phân công từng giai đoạn (ASS1 → ASS3) và theo dõi lỗi/cải tiến |
| [GitHub Actions CI](https://github.com/HitDad/HitDad/actions) | Kiểm tra tự động TypeScript (`tsc --noEmit`), ESLint (`expo lint`) và tests |
| [GitHub Releases (Android APK)](https://github.com/HitDad/HitDad/releases) | Các bản phát hành Android APK cài đặt trực tiếp (API 33+) |
| [Product Landing Page](https://cse-hitdad.vercel.app) | Trang giới thiệu sản phẩm, hướng dẫn cài APK và kênh phản hồi |
| [GitHub Wiki](https://github.com/HitDad/HitDad/wiki) | Tài liệu khám phá sản phẩm Assignment 1 & tổng hợp Assignment 2 |
| [`AI_ASSISTANCE.md`](AI_ASSISTANCE.md) | Khai báo minh bạch mức độ sử dụng AI (`L0–L3`) và đóng góp sinh viên |

## Assignment 3 — Mobile Application Development, Release, and Evaluation

- **Android APK mới nhất (`v1.0.1`, tương thích Android 13 / API Level 33+):**
  - Tải trực tiếp: [HitDad-v1.0.1.apk](https://github.com/HitDad/HitDad/releases/download/v1.0.1/HitDad-v1.0.1.apk)
  - Danh sách Releases: [GitHub Releases](https://github.com/HitDad/HitDad/releases) (`v1.0.0`: MVP + Sentry Monitoring + EAS APK; `v1.0.1`: bổ sung Expo Push Notifications FCM V1 & bộ icon HitDad chính thức).
- **Backend REST API (tái sử dụng hệ thống Backend đã triển khai của web CSE HitDad):**
  - Mã nguồn Backend: [nbThien0101/CSE_PunchDad](https://github.com/nbThien0101/CSE_PunchDad)
  - Base URL: `https://cse-punchdad-api.onrender.com`
  - Tài liệu OpenAPI v1.2.4: [API Docs](https://cse-punchdad-api.onrender.com/api-docs/)
- **Product Landing Page (đã cập nhật Ass 3):** [https://cse-hitdad.vercel.app](https://cse-hitdad.vercel.app) (mã nguồn tại [`landing-page/`](landing-page/)).
- **User Evaluation & Kênh phản hồi:** [Thư mục Drive bằng chứng](https://drive.google.com/drive/folders/1vZfDaqV9r2ZRq3cMLzLaYMY3vzHhEjT-) · [Google Form khảo sát & feedback](https://docs.google.com/forms/d/e/1FAIpQLSeCCaosVZFY_lizMRuQ1zkctJn6gMwVbj5V2-dtHNrrNPeiOA/viewform).
- **Khai báo sử dụng AI (Mục 5.3):** [`AI_ASSISTANCE.md`](AI_ASSISTANCE.md).
- **Tài liệu điều phối & Báo cáo Overleaf:** [`docs/ass3/task-allocation.md`](docs/ass3/task-allocation.md) · [`docs/ass3/overleaf-report/`](docs/ass3/overleaf-report/).

## Hướng dẫn cài đặt, chạy và build ứng dụng

### 1. Yêu cầu môi trường
- **Node.js `24`** (xem [`.nvmrc`](.nvmrc))
- **`pnpm` (`v12`)** — dự án chuẩn hóa trên `pnpm` (`pnpm-lock.yaml`; không tạo `package-lock.json`, `yarn.lock`, hay `bun.lock`).

### 2. Cài đặt & Cấu hình biến môi trường
```bash
pnpm install
```

Tạo tệp `.env.local` ở thư mục gốc (đã được loại khỏi Git trong `.gitignore`, **không commit** thông tin nhạy cảm):
```env
# Mặc định trỏ tới Backend đã deploy của CSE HitDad (tuỳ chọn ghi đè)
EXPO_PUBLIC_API_URL=https://cse-punchdad-api.onrender.com

# Tuỳ chọn cho dev local; cần thiết khi build QA/Production có Sentry
EXPO_PUBLIC_SENTRY_DSN=<your-sentry-dsn>
EXPO_PUBLIC_SENTRY_ENVIRONMENT=development
```

### 3. Chạy phát triển & Kiểm tra chất lượng
```bash
pnpm start                 # Khởi chạy Expo Dev Server
pnpm android               # Mở trên máy ảo / thiết bị Android
pnpm ios                   # Mở trên iOS Simulator (macOS)
pnpm web                   # Chạy bản web

pnpm exec tsc --noEmit     # Kiểm tra kiểu TypeScript (strict)
pnpm lint                  # Kiểm tra ESLint (expo lint)
pnpm dlx expo-doctor       # Chẩn đoán tương thích gói Expo SDK 58
```
*(Khi bộ Automated Tests được thêm vào `package.json`, chạy `pnpm test`; workflow [`.github/workflows/ci.yml`](.github/workflows/ci.yml) sẽ tự động chạy cả `tsc --noEmit`, `lint` và `test` trên mọi PR/push).*

### 4. Build file Android APK bằng EAS Build
Cấu hình build nằm trong [`eas.json`](eas.json) (gói `com.tvgb05.HitDad`, `minSdk=24`, `targetSdk=36`, tương thích Android 13 / API Level 33+):
```bash
pnpm dlx eas-cli@latest login
pnpm dlx eas-cli@latest build -p android --profile preview     # Xuất 1 file .apk (Sentry env=qa, 100% traces)
pnpm dlx eas-cli@latest build -p android --profile production  # Xuất 1 file .apk (Sentry env=production, 10% traces)
```

> **Lưu ý cài đặt APK trên Android 13+:** Bật *Cài đặt ứng dụng không xác định (Install unknown apps)* cho trình duyệt/trình quản lý tệp và chọn *Vẫn cài đặt (Install anyway)* nếu Google Play Protect hiển thị cảnh báo nguồn ngoài cửa hàng. Lần mở app đầu tiên có thể mất 15–30 giây nếu máy chủ miễn phí trên Render đang khởi động lại (*cold start*).

## Assignment 2 — Product Design, Prototyping, and Validation

Giai đoạn thiết kế giao diện High-Fidelity, xây dựng Design System, Interactive Prototype và kiểm thử khả năng sử dụng:

- **Figma Design & Design System:** [Figma-HitDad](https://www.figma.com/design/fGXYmJMlxPStGfv1ouUuDe/Figma-HitDad?node-id=1-273) (gồm 2 trang `HitDad · Screens` và `HitDad · Components`).
- **Interactive Figma Prototype:** [Chạy thử Prototype 5 luồng](https://www.figma.com/proto/fGXYmJMlxPStGfv1ouUuDe/Figma-HitDad?node-id=1-274&scaling=scale-down&content-scaling=fixed&starting-point-node-id=1%3A274).
- **Behance Product Design Case Study:** [CSE HitDad — Behance Case Study](https://www.behance.net/gallery/258941175/CSE-HitDad-Mobile-App-for-Football-Club-Coordination).
- **Product Landing Page:** [CSE HitDad — Product Landing Page](https://cse-hitdad.vercel.app) (mã nguồn tại [`landing-page/index.html`](landing-page/index.html)).
- **Báo cáo Usability Testing & Cải tiến (`P01–P03`, tách riêng khỏi Wiki giới thiệu):** [`docs/ass2/usability-testing-report.md`](docs/ass2/usability-testing-report.md).
- **Tài liệu rà soát & khai báo AI (bản làm việc):** [`docs/ass2/usability-testing-and-wiki-update.md`](docs/ass2/usability-testing-and-wiki-update.md).
- **Khung nội dung Behance Case Study:** [`docs/ass2/behance-case-study-guide.md`](docs/ass2/behance-case-study-guide.md).

## Assignment 1 — Product Discovery & Foundation

Tài liệu đang được nhóm xây dựng trên Wiki, gồm:

1. Project Direction.
2. Mobile Product Rationale.
3. Critical Assumptions.
4. Evidence Plan.
5. User / Market Research.
6. Existing Solutions & Alternatives.
7. Evidence Evaluation & Product Decisions.
8. Business Canvas.
9. Impact–Effort Matrix.
10. MVP Scope.
11. User Stories.
12. Critical User Flows.
13. Project Plan.

Các phần được liên kết để thể hiện lập luận:

**Evidence → User Need → Requirement → User Story → MVP Feature → User Flow → Development Task.**

## Nhóm và phân công

Nhóm **L02_Hiền và nhiều tài** gồm 5 thành viên:

| Vai trò / Gói | Thành viên | GitHub | Phụ trách chính (Ass 1 → Ass 3) |
|---|---|---|---|
| Nhóm trưởng | Nguyễn Bảo Thiên | `@nbThien0101` | Điều phối GitHub Project, CI/CD, Guest Mode, Landing Page, `AI_ASSISTANCE.md` & tổng hợp báo cáo |
| A — TV1 | Vũ Đức Thắng | `@vdthang221` | Product Overview/Traceability, Screenshots app thật, Poster A0 PDF & tổng hợp bảng AI |
| B — TV2 | Nguyễn Tăng Vũ | `@TangVu415` | Nghiên cứu người dùng, tổ chức User Testing thực tế (≥ 5 người ngoài nhóm) & Đánh giá sản phẩm |
| C — TV3 | Phạm Xuân Vũ | `@Vupiad` | Foundation, API Client v1.2.4, Auth OTP, Matches/Payments, Automated Testing & Backend QA |
| D — TV4 | Tôn Văn Gia Bảo | `@tvgb05` | Luồng Match/Teams/Attendance/Club, Fix VietQR, Sentry Monitoring, Push Android, EAS APK & Cải tiến |

## Bằng chứng nghiên cứu và tài liệu hỗ trợ

Danh mục evidence và liên kết tới dữ liệu/tài liệu hỗ trợ đang được tổng hợp
trong phần **User / Market Research**, truy cập từ
[mục lục Wiki](https://github.com/HitDad/HitDad/wiki).
Link trực tiếp tới danh mục evidence sẽ được bổ sung khi có bản bàn giao.

Theo thông tin nhóm cung cấp, pilot web đã mở vote cho **5 session** và có
**2 trận đã diễn ra**. Số liệu chi tiết, phương pháp và giới hạn của bằng chứng
cần được đối chiếu trong báo cáo nghiên cứu; đây chưa phải kết luận xác thực
toàn bộ hướng sản phẩm mobile.

Web demo có trước phục vụ tham khảo và nghiên cứu ban đầu:
[CSE_HitDad](https://hitdad.vercel.app).

## Cách cộng tác

- Nhận việc qua Issue và cập nhật trạng thái trên Project:
  **Backlog → To Do → In Progress → Review → Done**.
- Cập nhật nội dung trên Wiki, gắn link đầu ra và bằng chứng vào Issue tương ứng.
- Với thay đổi trong repository, tạo branch và Pull Request để review.
- Chuyển sang Review khi có bản bàn giao; chỉ đánh dấu Done sau khi đã xử lý
  nhận xét và được nhóm trưởng xác nhận.

## Thông báo đẩy trên Android

Khi build từ mã nguồn, tải `google-services.json` cho ứng dụng Android
`com.tvgb05.HitDad` trong Firebase Console của dự án `hitdad-tvgb05-mobile`.
Đặt tệp ở thư mục gốc, cạnh `app.json`, trước khi chạy Expo prebuild.
Expo quản lý khóa gửi FCM V1 của dự án `@tvgb05/HitDad`.

Để kiểm tra trên APK, đăng nhập bằng tài khoản thành viên đã duyệt và cho phép
thông báo. Dùng cùng tài khoản trên [web HitDad](https://hitdad.vercel.app/profile),
mở **Thông báo đẩy**, chọn **Làm mới trạng thái** rồi **Gửi thông báo thử nghiệm**.

## Giám sát trên Sentry

Đặt `EXPO_PUBLIC_SENTRY_DSN` trong `.env.local` để SDK gửi dữ liệu vào project
`ton-van-gia-bao/hitdad-mobile`. Đặt `EXPO_PUBLIC_SENTRY_ENVIRONMENT=qa` cho bản
kiểm thử và `production` cho bản phát hành. Các bản QA ghi toàn bộ trace bình
chọn. Bản production lấy mẫu 10% trace. Để upload source maps khi build Android,
đặt `SENTRY_AUTH_TOKEN` trong môi trường build hoặc kho secrets của EAS.
Repo dùng Sentry SDK 8.39 để tương thích với Expo Router 58.

Trong Sentry Metrics, lọc `hitdad.vote.submission` theo phiên bản app và môi
trường, rồi nhóm theo `outcome`. Chỉ số hoàn tất là `success / tổng số lượt gửi`.
Chỉ số lỗi kỹ thuật là `technical_error / tổng số lượt gửi`. `rejected` ghi các
phản hồi 4xx. Số liệu tính theo lượt gửi đã có kết quả, gồm cả gửi lại và đổi
bình chọn. Người thoát trước khi gửi nằm ngoài phạm vi đo. Metric chỉ gửi loại
bình chọn và kết quả.

## Trạng thái hiện tại

Dự án đã hoàn tất **Assignment 1**, **Assignment 2** và đã phát hành ứng dụng di động **Android APK (`v1.0.0`, `v1.0.1`)** cho **Assignment 3** với đầy đủ luồng MVP, Sentry Monitoring, Expo Push Notifications (FCM V1), GitHub Actions CI và Product Landing Page cập nhật tại `https://cse-hitdad.vercel.app`. Nhóm đang tiến hành đợt kiểm thử người dùng thực ngoài nhóm, hoàn thiện Automated Testing, Poster A0 PDF và báo cáo tổng kết nộp ngày 25/12/2026.
