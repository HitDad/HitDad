# Phân công công việc Assignment 3 — CSE HitDad

- **Môn học:** Phát triển ứng dụng cho thiết bị di động (CO3043)
- **Nhóm:** `L02_Hiền và nhiều tài`
- **Hạn nộp BK-LMS:** 23:59 Thứ Sáu, 25/12/2026 (khuyến nghị nộp trước **21:00 ngày 25/12**)
- **Sản phẩm nộp:** 1 file PDF duy nhất `L02_Hien_va_nhieu_tai_report.pdf` chứa báo cáo + đầy đủ **10 nhóm link** công khai.

---

## 1. Bảng phân công chi tiết (5 thành viên)

| Thành viên | Vai trò Ass 3 | Đầu việc cụ thể | Sản phẩm bàn giao (Deliverables) | Mốc hoàn thành chính |
|---|---|---|---|---|
| **Nguyễn Bảo Thiên** *(Nhóm trưởng)* | Điều phối, CI/CD, Landing Page & Chốt bài | - Thiết lập GitHub Actions CI (`lint`, `tsc`, `test`)<br>- Quản lý GitHub Project & Issues<br>- Cập nhật Landing Page (`landing-page/index.html` → Vercel): ảnh app thật, link tải APK, hướng dẫn cài, form feedback<br>- Rà soát bảo mật (không lộ secrets), cập nhật `README.md`, tổng hợp `AI_ASSISTANCE.md`, merge `develop` → `main`<br>- Ghép, kiểm tra 10/10 link ẩn danh và nộp `L02_Hien_va_nhieu_tai_report.pdf` | - `.github/workflows/ci.yml`<br>- Landing Page live (`cse-hitdad.vercel.app`)<br>- `README.md` + `AI_ASSISTANCE.md`<br>- `L02_Hien_va_nhieu_tai_report.pdf` | CI: **15/12**<br>Landing Page: **19/12**<br>Chốt & nộp: **24–25/12** |
| **Tôn Văn Gia Bảo** *(`tvgb05` — TV4)* | Monitoring, Build APK & Cải tiến sau Test | - Tích hợp Monitoring & Analytics (Sentry hoặc Firebase Analytics/Crashlytics) đo crash/API error + user interaction events<br>- Cấu hình `eas.json` & build **Android APK `v1.0.0`** (tương thích Android 13 / API 33) + tạo GitHub Release<br>- Code & kiểm chứng **≥ 1 cải tiến thật** dựa trên feedback/monitoring → build **APK `v1.0.1` final**<br>- Viết mục **2.2 (Kiến trúc Mobile)**, **2.5 (Build & Deployment)** và **4.3 (Phân tích số liệu Monitoring)** | - SDK Monitoring + báo cáo số liệu<br>- `eas.json` + APK `v1.0.0` & `v1.0.1` (GitHub Releases)<br>- PR cải tiến sau User Testing<br>- Nội dung báo cáo mục 2.2, 2.5, 4.3 | APK `v1.0.0` + Monitoring: **15/12**<br>Cải tiến + APK `v1.0.1`: **21/12**<br>Báo cáo: **23/12** |
| **Phạm Xuân Vũ** *(`vupham` — TV3)* | Automated Testing, QA & Backend Readiness | - Cài `jest` / `jest-expo`, viết **Automated Tests** cho các module lõi (`api/client.ts`, `utils/payments.ts`, `utils/sessions.ts`, auth/vote/session)<br>- Chạy manual QA full luồng MVP + đặc thù mobile (offline/mất mạng, quyền ảnh, màn hình nhỏ, trạng thái `loading/empty/error`)<br>- Kiểm tra Backend (`cse-punchdad-api.onrender.com`) ổn định, bổ sung `README.md` & `AI_ASSISTANCE.md` bên repo backend, tạo **tài khoản test (Admin + Member)**<br>- Viết mục **2.2 (Backend/API/State)** & **2.5 (Testing & QA)** | - Bộ test tự động chạy xanh trên CI<br>- Tài liệu **Test Plan & Test Results** (Testing Evidence)<br>- Tài khoản test cho giảng viên<br>- Nội dung báo cáo mục 2.2, 2.5 | Automated Tests + Backend check: **15/12**<br>Re-test & Evidence: **21/12**<br>Báo cáo: **23/12** |
| **Nguyễn Tăng Vũ** *(TV2)* | User Testing (≥ 5 người) & Đánh giá sản phẩm | - Soạn kịch bản User Testing (5–6 tác vụ chính trên APK thật) + Google Form khảo sát + xác nhận ẩn danh<br>- Tổ chức **User Testing với ≥ 5 người ngoài nhóm** trực tiếp cài & dùng APK `v1.0.0` (quan sát, phỏng vấn, ghi nhận lỗi/khó khăn)<br>- Phân tích feedback + ghép với số liệu Monitoring của Gia Bảo để đề xuất cải tiến (`v1.0.1`)<br>- Log các vấn đề chưa xử lý lên **GitHub Issues** kèm hướng giải quyết<br>- Viết mục **2.6 (Đánh giá sản phẩm, cải tiến & hướng phát triển)** | - Bộ **User Evaluation Evidence** (biên bản test ẩn danh, kết quả khảo sát, ảnh chụp/bằng chứng)<br>- GitHub Issues cho lỗi/cải tiến tồn đọng<br>- Nội dung báo cáo mục 2.6 | Kịch bản + 5 tester: **15/12**<br>Xong User Testing: **19/12**<br>Verify + Issues: **21/12**<br>Báo cáo: **23/12** |
| **Vũ Đức Thắng** *(TV1)* | Poster A0 PDF, UX Screenshots & Tài liệu Tổng quan/AI | - Chụp bộ **ảnh màn hình app thật** chuẩn đẹp cho mọi luồng chính (gửi Thiên lên Landing Page & chèn vào Báo cáo/Poster)<br>- Thiết kế **Poster giới thiệu sản phẩm khổ A0 (file PDF)** gồm bài toán, tính năng nổi bật, ảnh app thật, QR tải APK/Landing Page<br>- Viết mục **2.1 (Tổng quan, MVP cuối & thay đổi so với Ass 1)**, **2.3 (UX & so sánh khác biệt với Figma Ass 2)**, **2.4 (Quy trình & đóng góp nhóm)**<br>- Thu thập & chuẩn hóa bảng **Khai báo AI (L0–L3)** của cả 5 thành viên cho Mục 5.2 | - File **Poster A0 PDF** công khai<br>- Bộ screenshot app thật<br>- Nội dung báo cáo mục 2.1, 2.3, 2.4 & bảng AI Mục 5.2 | Khung Poster & Báo cáo: **15/12**<br>Screenshots + Nháp Poster: **19/12**<br>Poster A0 PDF final: **21/12**<br>Báo cáo + Bảng AI: **23/12** |

---

## 2. Mốc bàn giao chéo (13/12 → 25/12/2026)

- [ ] **Mốc 1 — Tối 15/12:** Có **APK `v1.0.0`** gắn Monitoring + Automated Tests + CI + Tài khoản test + Kịch bản & danh sách ≥ 5 người test.
- [ ] **Mốc 2 — Tối 19/12:** Hoàn tất **User Testing ≥ 5 người ngoài nhóm** dùng APK thật + cập nhật **Landing Page** (ảnh thật + link APK + hướng dẫn cài + feedback) + nháp **Poster A0**.
- [ ] **Mốc 3 — Tối 21/12:** Hoàn tất **≥ 1 cải tiến thật** → ra **APK `v1.0.1` final** + re-test + xuất báo cáo Monitoring + log GitHub Issues tồn đọng + chốt **Poster A0 PDF**.
- [ ] **Mốc 4 — Tối 23/12:** Cả 5 thành viên hoàn tất phần báo cáo & khai báo AI (`L0–L3`) → hoàn thiện `AI_ASSISTANCE.md` (mobile + backend), `README.md`, merge `develop` → `main`.
- [ ] **Mốc 5 — 24/12:** Xuất `L02_Hien_va_nhieu_tai_report.pdf`, kiểm tra 10/10 link ở chế độ ẩn danh, cài thử APK `v1.0.1` trên máy Android lạ bằng tài khoản test.
- [ ] **Mốc 6 — 25/12 (trước 21:00):** Nộp bài trên BK-LMS.

---

## 3. Checklist 10 nhóm link bắt buộc trong Báo cáo PDF (Mục 7)

- [ ] 1. GitHub Organization & các repositories (mobile + backend)
- [ ] 2. GitHub Project (cập nhật trạng thái cuối cùng)
- [ ] 3. Android APK (link tải trực tiếp, cài được trên Android 13 / API 33)
- [ ] 4. Product Landing Page (`https://cse-hitdad.vercel.app`, đã cập nhật bản Ass 3)
- [ ] 5. Product Showcase Poster (PDF khổ A0, truy cập công khai)
- [ ] 6. Figma & Behance (từ Assignment 2)
- [ ] 7. Testing Evidence (Test Plan, Automated + Manual Test Results)
- [ ] 8. User Evaluation Evidence (≥ 5 người dùng thật ngoài nhóm, ẩn danh)
- [ ] 9. Application Monitoring (metrics tương tác người dùng + độ ổn định kỹ thuật & phân tích)
- [ ] 10. AI Contribution Documentation (bảng Mục 5.2 trong báo cáo + `AI_ASSISTANCE.md` ở mỗi repo)

---

## 4. Quy tắc phối hợp & Liêm chính

1. **Theo dõi trên GitHub Project:** Mọi đầu việc đều có Issue và cập nhật trạng thái `To Do → In Progress → Review → Done`. Mỗi thành viên cần có commit/PR/comment bằng chứng trên GitHub.
2. **Khai báo AI bắt buộc (`L0–L3`):** Ghi rõ công cụ, mức độ đóng góp, phần sinh viên tự làm/kiểm chứng và người phụ trách trong cả báo cáo lẫn `AI_ASSISTANCE.md`. Không nộp code/bài viết mà thành viên phụ trách không giải thích được.
3. **Bảo mật:** Tuyệt đối không commit mật khẩu, private API keys, hay signing keystore vào GitHub.
