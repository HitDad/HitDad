# Testing Evidence — CSE HitDad (Assignment 3)

Tài liệu bằng chứng kiểm thử phục vụ **Mục 3.5 (Testing & QA)** và **Deliverable #7 (Testing Evidence)** của môn **CO3043 — Phát triển ứng dụng cho thiết bị di động**.

## Thông tin chung

| Mục | Chi tiết |
|---|---|
| **Ứng dụng & Phiên bản** | CSE HitDad Mobile `v1.0.1` (`com.tvgb05.HitDad`, `minSdk=24`, `targetSdk=36`, tương thích Android 13 / API Level 33+) |
| **Repo Mobile** | <https://github.com/HitDad/HitDad> |
| **Repo Backend** | <https://github.com/nbThien0101/CSE_PunchDad> (`server/` — Node.js + Express `4.21` + Prisma `6.9` + PostgreSQL) |
| **Backend Production URL** | `https://cse-punchdad-api.onrender.com` (OpenAPI 3.0.3 `v1.4.0` tại `/api-docs/`) |
| **Phụ trách QA & Automated Testing** | Phạm Xuân Vũ (`@Vupiad`) — [Issue #40](https://github.com/HitDad/HitDad/issues/40) |
| **Công cụ kiểm thử tự động** | `jest ~30.5.2`, `jest-expo ~58.0.18`, `test-renderer 1.3.0`, `@types/jest 30.0.0` (`pnpm 12`, Expo SDK 58) |
| **CI Gate** | [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml) (`ubuntu-latest`, Node 24 theo `.nvmrc`, `pnpm install --frozen-lockfile`) |
| **Ngày cập nhật** | 24/12/2026 |

---

## 1. Chiến lược kiểm thử (Test Strategy & Test Plan)

Nhóm áp dụng quy trình kiểm thử **3 lớp**:

1. **Lớp 1 — Static Analysis & CI Gate:** Chạy tự động trên mọi `push`/`pull_request` vào `develop` và `main` gồm: `pnpm install --frozen-lockfile`, `pnpm exec tsc --noEmit` (TypeScript `strict`), `pnpm lint` (`expo lint`) và `CI=true pnpm test`.
2. **Lớp 2 — Automated Unit & Integration Tests (`__tests__/`):** Phủ các module lõi không phụ thuộc thiết bị thật: API Client (JWT Bearer, single-flight 401 refresh, error mapping, AbortSignal), phân quyền `AuthContext` (`GUEST` / `PENDING` / `MEMBER` / `ADMIN`), dịch vụ Auth/Vote/Session/Payment/Attendance (bao gồm Sentry metrics & logger khi lỗi mạng/server), chia tiền sân & VietQR EMVCo, logic lịch đá/merge vote khung giờ, định dạng ngày giờ/tiền tệ và kiểm tra an toàn tải ảnh (`magic bytes`, `MIME`, giới hạn 2 MiB).
3. **Lớp 3 — Live Backend Smoke Check & Manual QA trên Android APK (`v1.0.1`):** Xác minh dịch vụ Backend hoạt động độc lập trên Render và kiểm tra các kịch bản đặc thù di động (khởi chạy APK, mất mạng/offline, quyền thư viện ảnh & thông báo Android 13+, màn hình nhỏ, bàn phím ảo, 4 trạng thái `loading/empty/success/error`, Cold Start).

---

## 2. Kết quả Automated Testing & Code Coverage (Đã xác minh)

### 2.1. Tổng hợp lệnh kiểm chứng (chạy cục bộ khớp CI, 24/12/2026)

| Lệnh kiểm chứng | Kết quả | Thời gian |
|---|---|---|
| `pnpm install --frozen-lockfile` | **PASS** (lockfile hợp lệ, không phát sinh lockfile khác) | `76ms` |
| `pnpm exec tsc --noEmit` | **PASS** (0 errors, chế độ `strict`) | — |
| `pnpm lint` | **PASS** (0 errors, 0 warnings) | — |
| `CI=true pnpm test` | **PASS** — **6/6 suites, 87/87 tests** | `2.58s` |

### 2.2. Chi tiết 6 bộ test tự động (`__tests__/`)

| Suite | Module được kiểm thử | Kịch bản chính đã phủ | Trạng thái |
|---|---|---|---|
| [`__tests__/services/api-client.test.ts`](../../__tests__/services/api-client.test.ts) | `src/services/api/client.ts`, `endpoints.ts` | Vòng đời token trong bộ nhớ; chuẩn hóa URL/query (bỏ `null`/`undefined`, không thừa `?`); `encodeURIComponent`; gắn/ẩn Bearer header; JSON/raw/204/text response; `ApiClientError` mapping (`MEMBERSHIP_PENDING`, validation `errors[]`, `message`, fallback status); xoay vòng 401 refresh; **single-flight deduplication** khi nhiều 401 đồng thời; lỗi refresh (401/thiếu token/mạng); bỏ qua refresh (`skipRefresh`, `auth: false`, login/refresh/register, thiếu token, retry vẫn 401); `AbortSignal`. | **PASS** |
| [`__tests__/services/auth-vote-session.test.ts`](../../__tests__/services/auth-vote-session.test.ts) | `auth-service.ts`, `token-storage.ts`, `vote-service.ts`, `session-service.ts`, `payment-service.ts`, `attendance-service.ts` | Khẳng định đường dẫn literal HTTP thực tế của toàn bộ method; `SecureStore` native + `window.localStorage` web (kể cả lỗi quota/không khả dụng); `voteService` phát Sentry metric `hitdad.vote.submission` cho `success` / `rejected` (4xx) / `technical_error` (500 server & network transport) và chỉ gọi `Sentry.logger.warn` với lỗi kỹ thuật; giá trị mặc định của tham số tùy chọn ở `sessionService`. | **PASS** |
| [`__tests__/contexts/auth-context.test.tsx`](../../__tests__/contexts/auth-context.test.tsx) | `src/contexts/auth-context.tsx` | Guard khi gọi `useAuth()` ngoài `AuthProvider`; hydrate ở trạng thái không token (`GUEST`), `ADMIN` đã duyệt, `MEMBER` đã duyệt, `PENDING`/`GUEST` chờ duyệt; xóa token khi `getMe()` lỗi; `signIn`; `signOut` gọi `disconnectAndroidPush()` **trước khi** xóa token khỏi bộ nhớ và reset bản nháp; `refreshUser()` trả `null` khi không có token và dọn phiên khi gặp `MEMBERSHIP_REJECTED`. | **PASS** |
| [`__tests__/utils/payments.test.ts`](../../__tests__/utils/payments.test.ts) | `src/utils/payments.ts`, `format.ts` (tiền tệ), `qr-code.ts` | `parseVndAmount`/`formatVnd` (số âm, `NaN`/`Infinity`, dấu chấm/phẩy, Prisma Decimal string, hậu tố `đ`); `resolvePaymentTotals` (thứ tự ưu tiên `totalCost`, suy luận `splitCount` khi có khách mời, miễn phí `0đ`, guard `inferredAttendeeCount < payments.length`, danh sách rỗng); `getVietBankName`, `formatBankAccountNumber`; `parseVietQrAmount` (EMVCo tag `54`, số thập phân, giá trị `0`, dư byte cuối, chuỗi sai định dạng); `toQrImageUri` (passthrough URI & sinh PNG hợp lệ có signature + chunk `IHDR`/`IDAT`/`IEND`). | **PASS** |
| [`__tests__/utils/sessions.test.ts`](../../__tests__/utils/sessions.test.ts) | `src/utils/sessions.ts`, `date-time-picker.ts`, `format.ts` (ngày giờ) | Phân loại trạng thái active/past; `getSessionTimeWindow` (khung giờ đã chọn, nhiều slot, qua đêm, thiếu giờ, ngày lỗi); sắp xếp & phân hoạch `upcoming`/`done` không trùng lặp/sót; `extractTimeSlotIdsFromVote`; `mergeSessionVotes` (giữ `timeSlotVotes` & fallback `isCheckedIn ??`); `resolveTimeSlotVoteCounts` & `getTimeSlotFallbackCount` (loại `DECLINE`/`MAYBE`, dedupe, cap theo `maxJoiners`, lọc theo `joinIds`); lịch bắt đầu từ Thứ Hai, năm nhuận, gợi ý giờ kết thúc (cap `23:45`); `parseDateSafely` tránh lệch ngày UTC nửa đêm; `formatRelativeTime` & `getNotificationDateGroup` (fake timers). | **PASS** |
| [`__tests__/utils/image-upload.test.ts`](../../__tests__/utils/image-upload.test.ts) | `src/utils/image-upload.ts` | Nhận diện magic bytes PNG/JPEG/WebP, loại bỏ GIF/text; tính chính xác độ dài byte Base64; chuẩn hóa alias `image/jpg` → `image/jpeg`; chặn giả mạo MIME/đuôi file; chấp nhận đúng biên `2 MiB` và chặn vượt `2 MiB` (cả `fileSize` lẫn dữ liệu giải mã); hỗ trợ `data:` URI trong trường `base64`, bỏ qua khoảng trắng/xuống dòng, chặn bit đệm Base64 sai (`'AR=='`); kiểm tra đúng thông điệp lỗi tiếng Việt. | **PASS** |

### 2.3. Code Coverage

Lệnh đo:

```bash
CI=true pnpm exec jest --coverage --coverageReporters=text \
  --collectCoverageFrom='src/services/**/*.ts' \
  --collectCoverageFrom='src/utils/**/*.ts' \
  --collectCoverageFrom='src/contexts/**/*.tsx' \
  --collectCoverageFrom='!src/**/index.ts'
```

| Nhóm / Tệp | Statements | Branches | Functions | Lines | Ghi chú |
|---|---:|---:|---:|---:|---|
| **Tổng hợp (`services` + `utils` + `contexts`)** | **91.81%** | **86.30%** | **81.60%** | **92.85%** | Đạt mức phủ cao trên toàn bộ logic lõi |
| `src/contexts/auth-context.tsx` | 91.54% | 80.64% | 83.33% | 91.42% | Còn nhánh callback xoay token nội bộ effect (77, 80–82) |
| `src/services/api/client.ts` | 100% | 94.11% | 100% | 100% | — |
| `src/services/api/endpoints.ts` | 75.67% | 100% | 73.52% | 75.00% | Các helper thuộc `users`/`notifications`/`feedback` |
| `src/services/attendance/attendance-service.ts` | 100% | 100% | 100% | 100% | — |
| `src/services/auth/auth-service.ts` | 100% | 100% | 100% | 100% | — |
| `src/services/auth/token-storage.ts` | 100% | 100% | 100% | 100% | Gồm cả nhánh Android/iOS `SecureStore` và Web `localStorage` |
| `src/services/payments/payment-service.ts` | 100% | 100% | 100% | 100% | — |
| `src/services/sessions/session-service.ts` | 100% | 100% | 100% | 100% | — |
| `src/services/votes/vote-service.ts` | 100% | 100% | 100% | 100% | — |
| `src/utils/payments.ts` | 100% | 100% | 100% | 100% | — |
| `src/utils/qr-code.ts` | 98.80% | 93.44% | 100% | 99.33% | Còn nhánh `catch` fallback QRCode nội bộ (289) |
| `src/utils/sessions.ts` | 93.81% | 84.83% | 93.10% | 97.14% | — |
| `src/utils/format.ts` | 97.32% | 87.23% | 100% | 96.87% | — |
| `src/utils/image-upload.ts` | 91.41% | 84.37% | 100% | 95.07% | — |
| `src/utils/date-time-picker.ts` | 82.35% | 61.90% | 76.92% | 84.00% | — |
| `feedback-service.ts`, `notification-service.ts`, `user-service.ts` | 0% | 100% | 0% | 0% | Thin wrapper gọi `apiClient`, chưa nằm trong phạm vi ưu tiên Mốc 1 |

---

## 3. Kiểm chứng Backend hoạt động độc lập (24/12/2026)

| Endpoint | Kết quả HTTP | Thời gian phản hồi | Phản hồi / Ghi chú | Trạng thái |
|---|---:|---:|---|---|
| `GET /api/health` | `200 OK` | `3.679s` | `{"status":"ok","timestamp":"2026-12-24T15:01:29.584Z"}` | **PASS** |
| `GET /api-docs/` | `200 OK` | `7.084s` | Swagger UI OpenAPI 3.0.3 (`v1.4.0`) truy cập công khai | **PASS** |
| `GET /api/sessions` | `200 OK` | `4.680s` | Trả về danh sách trận đấu thật trên PostgreSQL | **PASS** |
| `POST /api/auth/login` (tài khoản thử sai) | `401 Unauthorized` | `3.016s` | `{"error":"Tên đăng nhập / email hoặc mật khẩu không đúng"}` | **PASS** |

> **Lưu ý hạ tầng:** Backend chạy trên Render gói miễn phí (`render.yaml`, `plan: free`), do đó yêu cầu đầu tiên sau thời gian nghỉ có thể mất **15–30 giây cold start** trước khi phản hồi bình thường.

---

## 4. Kế hoạch & Kết quả Manual QA (Full MVP & Đặc thù di động trên APK `v1.0.1`)

| Mã TC | Nhóm / Màn hình | Kịch bản & Cách kiểm tra | Kết quả mong đợi | Kết quả thực tế / Bằng chứng | Trạng thái |
|---|---|---|---|---|---|
| `MQA-01` | Khởi chạy & Guest Mode | Cài APK `v1.0.1` trên Android 13+, mở app và chọn chế độ Khách không đăng nhập. | App mở không crash, tải lịch đá công khai từ Render, khóa các thao tác ghi/dữ liệu nội bộ. | Đã kiểm chứng trên Xiaomi `2306EPN60G` (`v1.0.0` PR `#44`, `v1.0.1`). | **PASS** |
| `MQA-02` | Luồng Member (End-to-end) | Đăng nhập Member, xem lịch & vote khung giờ (`UT-M1/M2`), báo vắng/xin nghỉ (`UT-M3`), kiểm tra bill & VietQR (`UT-M4`), danh bạ CLB & đăng xuất (`UT-M5`). | Hoàn tất trọn luồng trên dữ liệu thật, không crash, thông tin đồng bộ sau reload. | Đã thực hiện bởi 4 thành viên thật ngoài nhóm (`U01–U04`) trên APK `v1.0.1` (xem User Evaluation Drive). | **PASS** |
| `MQA-03` | Luồng Admin & Đăng ký OTP | Đăng ký tài khoản kèm OTP (`UT-REG`), tạo trận mới (`UT-A1`), chốt vote & xác nhận thanh toán (`UT-A2`). | OTP hoạt động đúng, Admin tạo/chốt kèo và xác nhận thanh toán thành công. | Đã thực hiện bởi `U05` (Chủ kèo/Admin, Xiaomi 13T Android 16, 19/12/2026 — ghi nhận góp ý thành Issues `#46`–`#49`). | **PASS** |
| `MQA-04` | Mất mạng / Offline recovery | Bật chế độ máy bay, kéo tải lại ở `(tabs)/index.tsx`, `matches/[id].tsx`, `matches/payment.tsx`, `(tabs)/club.tsx`, `notifications.tsx`; sau đó bật lại mạng và bấm **Thử lại**. | Không crash/màn trắng; hiện thông báo lỗi mạng tiếng Việt (vd: *"Mất kết nối mạng tại sân bóng"*) kèm nút thử lại và phục hồi khi có mạng. | Đã rà soát mã nguồn (`matches/[id].tsx:1841`, `(tabs)/index.tsx:235–246`, `notifications.tsx:110–116`). Cần bấm lại trên máy thật để chốt biên bản. | **Code-Verified · Pending Device Sign-off** |
| `MQA-05` | Trạng thái UI (`loading/empty/success/error`) | Kiểm tra trạng thái tải lần đầu, pull-to-refresh (`RefreshControl`), trận chưa có vote/thông báo rỗng và phản hồi lỗi API. | Mọi màn hình hiển thị rõ đủ 4 trạng thái, không kẹt spinner vô hạn. | Đã rà soát mã nguồn trên `index.tsx`, `club.tsx`, `profile.tsx`, `notifications.tsx`, `matches/[id].tsx`, `matches/payment.tsx`. | **Code-Verified · Pending Device Sign-off** |
| `MQA-06` | Quyền thư viện ảnh (từ chối) | Vào **Hồ sơ** → đổi Avatar hoặc mã QR → bấm **Từ chối (Don't allow)** quyền ảnh Android. | Không crash; hiển thị hướng dẫn *"Vui lòng cấp quyền truy cập thư viện ảnh để chọn ảnh."* và cho phép chọn lại sau khi cấp quyền. | Đã rà soát `src/app/(tabs)/profile.tsx:438–449` và `app.json:46–50` (`microphonePermission: false`). | **Code-Verified · Pending Device Sign-off** |
| `MQA-07` | Kiểm tra tải ảnh không hợp lệ | Chọn ảnh > 2 MB hoặc tệp đổi đuôi giả mạo (vd PNG đổi thành `.jpg`) để tải Avatar/QR. | Bị chặn ngay phía client với thông báo lỗi rõ ràng, không gửi payload lỗi lên backend. | Đã phủ 100% logic bằng `image-upload.test.ts`; chờ xác nhận lại trên trình chọn ảnh thật của Android. | **Code-Verified · Pending Device Sign-off** |
| `MQA-08` | Quyền thông báo Android 13+ & Đăng xuất | Từ chối `POST_NOTIFICATIONS`; sau đó bật lại, nhận push thử nghiệm từ web → đăng xuất → đăng nhập tài khoản khác trên cùng máy. | Từ chối quyền không crash và tự dọn subscription (`revokeDevice()`); sau khi đăng xuất, tài khoản mới không nhận push của tài khoản cũ. | Đã rà soát `src/hooks/use-android-push.ts` & kiểm thử thứ tự gọi trong `auth-context.test.tsx`; chờ ghi nhận lại bằng chứng test trên APK `v1.0.1`. | **Code-Verified · Pending Device Sign-off** |
| `MQA-09` | Màn hình nhỏ, bàn phím & Giảm chuyển động | Mở app ở độ phân giải nhỏ / bật font lớn / bật *Remove animations* (Android Accessibility); nhập liệu ở màn Auth, Tạo trận, Modal xin nghỉ. | Không cắt chữ/tràn nút hành động khỏi safe area; bàn phím không che nút gửi; tôn trọng `useReducedMotion`. | Đã rà soát `useSafeAreaInsets`, `ScrollView`, `useReducedMotion` tại `src/app/_layout.tsx`. | **Code-Verified · Pending Device Sign-off** |
| `MQA-10` | Đầu vào không hợp lệ trên Form | Gửi form đăng nhập sai mật khẩu, đăng ký sai email/OTP, tạo trận có `endTime <= startTime`, phản hồi < 10 ký tự. | Chặn/hiển thị lỗi validation tiếng Việt dễ hiểu, không gửi request hỏng hoặc crash. | Đã xác minh phía API cho login sai (`HTTP 401`) và parser `date-time-picker.ts`/`image-upload.ts` bằng unit test. | **Code-Verified · Pending Device Sign-off** |
| `MQA-11` | Backend Cold Start (Render) | Mở app lần đầu khi backend Render đang ngủ (chờ 15–30s). | Hiển thị spinner/trạng thái tải liên tục, không hiểu nhầm là treo hoặc crash; tải thành công sau khi backend thức dậy. | Đã ghi nhận thời gian phản hồi thực đo `3.0–7.1s` khi warm và hướng dẫn cold start trên Landing Page & README. | **Code-Verified · Pending Device Sign-off** |
| `MQA-12` | Đối chiếu `isCheckedIn` giữa 2 endpoint | Admin điểm danh 1 thành viên trên trận `[TEST]`, kéo làm mới màn Chi tiết trận (`matches/[id].tsx`). | Trạng thái điểm danh giữ chính xác `true` (không bị ghi đè về `false` do `mergeSessionVotes` ưu tiên `??` từ `/api/votes/session/:id`). | Ghi nhận từ review unit test `sessions.ts:297`; cần xác nhận trực tiếp trên dữ liệu backend thật. | **Code-Verified · Pending Device Sign-off** |

### Biên bản xác nhận kiểm thử thiết bị thật (Sign-off cho `@Vupiad`)

| Thông tin | Giá trị (điền sau khi bấm lại `MQA-04` → `MQA-12`) |
|---|---|
| Thiết bị & Android OS / API | `[Điền model máy & phiên bản Android, vd: Android 13 / API 33+]` |
| Phiên bản APK | `v1.0.1` (`HitDad-v1.0.1.apk`) |
| Ngày kiểm thử & Người xác nhận | `[DD/12/2026]` — Phạm Xuân Vũ (`@Vupiad`) |
| Ghi chú lỗi phát sinh (nếu có) | `[Ghi rõ hoặc "Không phát sinh lỗi chặn phát hành"]` |

---

## 5. Lỗi đã phát hiện & khắc phục (Bugs Found & Fixed) và Vấn đề tồn đọng

### 5.1. Lỗi đã phát hiện & khắc phục

| # | Lỗi / Vấn đề | Nguyên nhân & Cách khắc phục | Bằng chứng |
|---|---|---|---|
| 1 | Race condition & hiển thị mã VietQR cũ lệch số tiền khi chi phí trận thay đổi | Bổ sung parser EMVCo TLV tag `54` (`parseVietQrAmount`) làm *stale QR guard*, cô lập dữ liệu người nhận theo từng lần tải. | PR `#37` (`d7e881c`); phủ bởi `payments.test.ts` |
| 2 | Nguy cơ lộ dữ liệu nội bộ CLB cho khách vãng lai / tài khoản `PENDING` | Triển khai Read-Only Guest Mode, phân quyền `isClubMember`/`isAdmin`/`isPendingApproval` và `<Stack.Protected>` tại `_layout.tsx`. | Commit `d3e8de2`; phủ bởi `auth-context.test.tsx` |
| 3 | Nguy cơ tài khoản mới trên cùng máy nhận nhầm Push Notification của tài khoản cũ | Lưu trước Expo Push Token vào `SecureStore` và gọi `disconnectAndroidPush()` (giới hạn timeout 4s bằng `Promise.race` + `AbortController`) trước khi xóa JWT token. | Commit `89e37a3` (`v1.0.1`); phủ thứ tự gọi bởi `auth-context.test.tsx` |
| 4 | `ERR_PNPM_IGNORED_BUILDS` (`@parcel/watcher`) khi chạy `pnpm install --frozen-lockfile` & lỗi TS 6.0 thiếu global `@types/jest` | Khai báo `'@parcel/watcher': false` trong `pnpm-workspace.yaml` và thêm `"types": ["jest"]` trong `tsconfig.json`. | Issue `#40`; `pnpm install --frozen-lockfile` & `tsc --noEmit` PASS |
| 5 | Sai lệch giả định kiểm thử (`mergeSessionVotes` `??` vs `\|\|`, thiếu `verificationToken`/`emailOrUsername` ở `authService.test`, `fail()` legacy trên Jest 30) | Chuẩn hóa lại kỳ vọng test khớp hợp đồng TypeScript/runtime thực tế, thay `fail()` và loại bỏ microtask counting mong manh. | Issue `#40`; **87/87 tests PASS** |

### 5.2. Vấn đề tồn đọng sau đánh giá (GitHub Issues)

| Issue | Mô tả & Nguồn phát hiện | Hướng xử lý tiếp theo |
|---|---|---|
| [#46](https://github.com/HitDad/HitDad/issues/46) | Thiếu màn tổng quan các khoản chưa thanh toán / chờ xác nhận cho Member & Admin (`U05`). | Đang triển khai ở [PR #50](https://github.com/HitDad/HitDad/pull/50) (`v1.1.0`). |
| [#47](https://github.com/HitDad/HitDad/issues/47) | Admin chưa hoàn tác được thao tác xác nhận thanh toán khi bấm nhầm (`U05`). | Bổ sung API `PUT /api/payments/:id/unconfirm` & modal xác nhận 2 bước (`v1.1.0`). |
| [#48](https://github.com/HitDad/HitDad/issues/48) | Điểm danh thủ công từng người tốn thời gian khi đầu giờ đông (`U05`). | Đề xuất GPS/Geofencing (`expo-location`) giữ điểm danh tay làm dự phòng (`v1.2.0`). |
| [#49](https://github.com/HitDad/HitDad/issues/49) | Nhu cầu chỉnh sửa trận linh hoạt hơn, độ trễ Cold Start Render và chưa có offline write queue. | Màn edit đầy đủ cho Admin, health warm-up/nâng hosting và cân nhắc mutation queue sau MVP. |
