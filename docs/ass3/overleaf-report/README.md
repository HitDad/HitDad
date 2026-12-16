# Hướng dẫn hoàn thiện Báo cáo Assignment 3 trên Overleaf

Thư mục này chứa khung mã nguồn LaTeX chuẩn báo cáo Assignment 3 (`CO3043`) cho nhóm **`L02_Hiền và nhiều tài`**, tương thích trực tiếp với trình biên dịch mặc định **`pdfLaTeX`** trên Overleaf.

## 1. Cách đưa lên Overleaf trong 1 phút
1. Vào **Overleaf** → chọn **New Project** → **Upload Project** (hoặc **Blank Project** rồi dán toàn bộ nội dung file `main.tex`).
2. Trong dự án Overleaf, tạo một thư mục con tên **`figures/`** để chứa các ảnh cần chèn:
   - `figures/system-architecture.png` *(Sơ đồ kiến trúc hệ thống — Chương 2)*
   - `figures/screens-auth-schedule.png` *(Ảnh chụp app thật Auth, Lịch đá & Vote — Chương 3)*
   - `figures/screens-checkin-payment-club.png` *(Ảnh chụp app thật Chia đội, Check-in, VietQR & CLB — Chương 3)*
   - `figures/poster-a0-preview.png` *(Ảnh xem trước Poster A0 — Chương 6)*
   - `figures/user-testing-evidence.png` *(Ảnh bằng chứng User Testing đã ẩn danh — Chương 6)*
   - `figures/monitoring-dashboard.png` *(Ảnh dashboard Sentry Monitoring — Chương 6)*
3. Vào **Menu** (góc trên bên trái Overleaf) kiểm tra mục **Compiler** là **`pdfLaTeX`** → nhấn **Recompile**.
4. Khi đã chèn ảnh vào `figures/`, mở comment dòng `% \includegraphics[...]{...}` (và xóa dòng `\begin{tcolorbox}...\end{tcolorbox}` ngay phía trên nó trong `\placeholderfigure`) hoặc thay trực tiếp bằng `\includegraphics`.

## 2. Danh sách các điểm `[...]` (lệnh `\todo{...}`) cần điền trước ngày 24/12
Trong `main.tex`, mọi chỗ còn thiếu đều được tô **màu đỏ** qua lệnh `\todo{...}`. Trước khi xuất PDF nộp bài, hãy nhấn `Ctrl+F` / `Cmd+F` tìm `\todo{` để xử lý sạch 100%:

- **Trang bìa:** MSSV của 5 thành viên (và tên GVHD nếu muốn ghi).
- **Bảng 10 Deliverables (đầu báo cáo):**
  - Link repo Backend (nếu có — Xuân Vũ)
  - Link tải trực tiếp file Android APK `v1.0.1` (Gia Bảo)
  - Link file Poster A0 PDF công khai (Đức Thắng)
  - Link tài liệu Testing Evidence / PR Automated Tests (Xuân Vũ)
  - Link báo cáo / ảnh Monitoring Sentry (Gia Bảo)
- **Chương 1–4:** Phần giải thích thay đổi Ass 1 → Ass 3 (Đức Thắng), chi tiết SecureStore/Refresh/Sentry (Gia Bảo & Xuân Vũ), khó khăn phát triển (Đức Thắng).
- **Chương 5:** Bảng kết quả Automated Tests + Manual QA (Xuân Vũ), giới hạn release (Gia Bảo & Xuân Vũ), và **Tài khoản Test (Admin + Member)** cho giảng viên chấm.
- **Chương 6:** Số liệu & bằng chứng User Testing 7 người (Tăng Vũ), số liệu & phân tích Sentry (Gia Bảo), mô tả cải tiến `v1.0.0 → v1.0.1` (Gia Bảo & Tăng Vũ).
- **Chương 7:** Xác nhận tên công cụ AI thực tế của từng thành viên (`L0–L2`), khớp 100% với `AI_ASSISTANCE.md`.

## 3. Xuất file nộp BK-LMS
- Sau khi xóa hết `\todo{...}`, nhấn **Download PDF** trên Overleaf và đặt đúng tên tệp theo đề bài:
  **`L02_Hien_va_nhieu_tai_report.pdf`**
- Mở kiểm tra tất cả 10 link trong file PDF ở trình duyệt ẩn danh trước khi nộp lên BK-LMS (hạn **23:59 ngày 25/12/2026**).
