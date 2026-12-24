# Báo cáo Kiểm thử Người dùng Thực & Đánh giá Sản phẩm (Assignment 3 — Mục 4.2, 4.4, 4.5)

- **Sản phẩm:** CSE HitDad — Ứng dụng di động quản lý câu lạc bộ bóng đá nội bộ (`Android APK v1.0.1`, gói `com.tvgb05.HitDad`)
- **Nhóm thực hiện:** `L02_Hiền và nhiều tài` (Phụ trách chính đợt kiểm thử: Nguyễn Tăng Vũ — `@TangVu415`)
- **Thời gian thu thập dữ liệu:** 19/12/2026 – 21/12/2026
- **Thư mục bằng chứng Drive (công khai):** [Drive Evidence Folder](https://drive.google.com/drive/folders/1vZfDaqV9r2ZRq3cMLzLaYMY3vzHhEjT-)
  - Kịch bản kiểm thử: `00_Test_Scripts_And_Setup/` (`tv2-script-1-member-u01-u05.md`, `tv2-script-2-admin-otp-u06.md`, `tv2-script-3-admin-u07.md`)
  - 5 video quay màn hình thực tế: `01_Anonymized_Screenshots_Recordings/` (`U01`–`U05`)
  - Bảng tổng hợp phản hồi khảo sát: `02_Survey_Responses/HitDad_Ass3_User_Testing_Responses` ([Google Form](https://docs.google.com/forms/d/e/1FAIpQLSeCCaosVZFY_lizMRuQ1zkctJn6gMwVbj5V2-dtHNrrNPeiOA/viewform))

---

## 1. Phương pháp & Đối tượng tham gia (Mục 4.2)

- **Số lượng:** **5 người tham gia bên ngoài nhóm phát triển** (`U01`–`U05`), đáp ứng yêu cầu tối thiểu 5 người của đề bài Assignment 3.
- **Mức độ sát người dùng mục tiêu:** Toàn bộ 5/5 người là thành viên thực tế thường xuyên đá bóng phong trào / CLB, trong đó 4 người thuộc nhóm Thành viên (`U01`–`U04`) và 1 người có kinh nghiệm tổ chức kèo / làm thủ quỹ / quản lý đội bóng (`U05`).
- **Tính xác thực thao tác:** 5/5 người đều tự tải và cài đặt trực tiếp tệp Android APK lên điện thoại cá nhân, tự quay màn hình quá trình thao tác toàn bộ các tác vụ (không có thành viên nhóm phát triển thao tác hộ), sau đó điền phiếu khảo sát 17 trường (gồm xác nhận đồng ý ẩn danh, thiết bị, 8 tiêu chí định lượng thang Likert 1–5 và 3 câu hỏi mở).
- **Nhóm tác vụ thực hiện:**
  - **Nhóm Thành viên (`UT-M1` → `UT-M5`):** Đăng nhập & kiểm tra thông báo (`UT-M1`), Xem lịch trận & bình chọn khung giờ (`UT-M2`), Báo vắng / Xin nghỉ (`UT-M3`), Xem hóa đơn & lấy mã VietQR / báo chuyển khoản không chuyển tiền thật (`UT-M4`), Xem danh bạ CLB & đăng xuất (`UT-M5`).
  - **Luồng bổ sung:** Đăng ký tài khoản mới kèm OTP & Góp ý từ Landing Page (`UT-REG`, thực hiện bởi `U03`); Tạo trận mới & quản lý/xác nhận thanh toán (`UT-A1`, `UT-A2`, thực hiện bởi `U05`).

---

## 2. Bảng tổng hợp 5 người tham gia (`U01`–`U05`)

| Mã ẩn danh | Thời gian nộp | Thiết bị & Hệ điều hành | Hồ sơ người dùng | Tác vụ đã thực hiện | Bằng chứng video | Điểm TB (8 tiêu chí) | Lỗi kỹ thuật gặp phải |
|---|---|---|---|---|---|---:|---|
| **`U01`** | 20/12/2026 00:12 | Oppo F11 Pro · Android 9.0 (Pie) | Thành viên CLB | `UT-M1` → `UT-M5` | Video `U01` (5.9 MB) | 5.0 / 5.0 | Không gặp |
| **`U02`** | 21/12/2026 19:44 | Redmi Note 13T Pro · Android 16 | Thành viên CLB | `UT-M1` → `UT-M5` | Video `U02` (20.3 MB) | 5.0 / 5.0 | Không gặp |
| **`U03`** | 19/12/2026 21:02 | Redmi Note 13 · Android 15 | Thành viên CLB | `UT-M1` → `UT-M5`, `UT-REG` (OTP), Feedback | Video `U03` (51.8 MB) | 5.0 / 5.0 | Không gặp |
| **`U04`** | 19/12/2026 15:42 | iQOO Neo 8 · Android | Thành viên CLB | `UT-M1` → `UT-M5` | Video `U04` (9.2 MB) | 5.0 / 5.0 | Không gặp |
| **`U05`** | 19/12/2026 17:38 | Xiaomi 13T · Android 16 | Từng tổ chức kèo / thủ quỹ | `UT-M1` → `UT-M5`, `UT-A1`, `UT-A2` | Video `U05` (78.8 MB) | 5.0 / 5.0 | Không gặp |

> **Lưu ý khả năng tương thích thiết bị:** Bảng trên ghi nhận ứng dụng cài đặt và vận hành ổn định trên dải thiết bị Android rất rộng — từ máy cũ **Android 9.0 (API 28)** đến các thiết bị đời mới **Android 15 / Android 16**, vượt yêu cầu tối thiểu Android 13 (API Level 33) của đề bài (`minSdk=24`, `targetSdk=36`).

---

## 3. Kết quả định lượng (8 tiêu chí, thang 1–5)

| # | Tiêu chí đánh giá | `U01` | `U02` | `U03` | `U04` | `U05` | Trung bình |
|---|---|---:|---:|---:|---:|---:|---:|
| 1 | Mức độ dễ sử dụng khi Đăng nhập & Điều hướng các tab | 5 | 5 | 5 | 5 | 5 | **5.0 / 5.0** |
| 2 | Mức độ rõ ràng khi Xem lịch trận, Khung giờ & Bình chọn (`UT-M2`) | 5 | 5 | 5 | 5 | 5 | **5.0 / 5.0** |
| 3 | Mức độ dễ hiểu & thuận tiện khi Báo vắng / Xin nghỉ (`UT-M3`) | 5 | 5 | 5 | 5 | 5 | **5.0 / 5.0** |
| 4 | Mức độ minh bạch & tiện lợi của màn Thanh toán & VietQR (`UT-M4`) | 5 | 5 | 5 | 5 | 5 | **5.0 / 5.0** |
| 5 | (Admin) Mức độ thuận tiện khi Tạo trận & Xác nhận thanh toán (`UT-A1`, `UT-A2`) | 5* | 5* | 5* | 5* | 5 | **5.0 / 5.0** |
| 6 | Tính hữu ích thực tế so với quản lý qua Zalo / Messenger | 5 | 5 | 5 | 5 | 5 | **5.0 / 5.0** |
| 7 | Độ tin cậy & tốc độ phản hồi (mượt, không văng app/treo bất thường) | 5 | 5 | 5 | 5 | 5 | **5.0 / 5.0** |
| 8 | Mức độ hài lòng chung & Sẵn sàng dùng nếu CLB áp dụng chính thức | 5 | 5 | 5 | 5 | 5 | **5.0 / 5.0** |

*\*Ghi chú phân tích dữ liệu:* Câu hỏi số 5 dành riêng cho vai trò Admin nhưng được để dạng bắt buộc trên Google Form nên 4 thành viên `U01`–`U04` cũng chọn mức 5; khi đánh giá riêng trải nghiệm Admin, nhóm chỉ coi kết quả từ **`U05`** (người trực tiếp thực hiện `UT-A1`, `UT-A2`) là bằng chứng hợp lệ.

---

## 4. Phân tích định tính & Các phát hiện quan trọng

Dù điểm khảo sát đạt 5.0/5.0 và **0/5 người gặp lỗi văng app hay lỗi kỹ thuật**, các câu trả lời mở đã mang lại những phát hiện thực tế rất có giá trị để định hướng sản phẩm:

1. **Điểm khựng nghiệp vụ (Friction Point) trong luồng khóa vote khi chưa xác nhận thanh toán (`U05`):**
   - *Trích dẫn nguyên văn (`U05`):* *"Điểm khựng hiện tại là luồng test, vì trước khi thanh toán trận trước thì không được phép vote nên đã có gặp tình trạng các thành viên khác trong nhóm test đã phải tốn thời gian để raise cho admin và chờ, vì admin cũng không thể luôn sẵn sàng để accept cho mọi người."*
   - *Phân tích:* Quy tắc chặn vote khi còn nợ tiền trận cũ giúp CLB thu quỹ nghiêm túc, nhưng tạo điểm nghẽn vận hành khi (a) thành viên không thấy ngay tổng quan khoản còn nợ/chờ duyệt và (b) Admin phải duyệt thủ công từng trận rời rạc mà chưa có bảng tổng hợp nhanh.
2. **Nhu cầu công cụ vận hành nâng cao cho Chủ kèo/Admin (`U05`):**
   - Đề xuất **Dashboard theo dõi thanh toán** cho cả Member (biết trận nào chưa thanh toán) và Admin (xem nhanh danh sách ai chưa thanh toán/đang chờ duyệt).
   - Đề xuất **cho phép Admin hủy xác nhận thanh toán** nếu lỡ bấm nhầm.
   - Đề xuất **cho phép Admin tùy chỉnh trận đấu linh hoạt hơn** và nghiên cứu **điểm danh tự động bằng GPS tại sân** thay cho tick thủ công.
3. **Cảnh báo giữ sự tối giản của MVP (`U04`):**
   - *Trích dẫn nguyên văn (`U04`):* *"Tôi thấy ứng dụng đã đầy đủ tính năng, đủ đơn giản để nhanh làm quen - việc thêm tính năng có thể sẽ gây bất tiện hơn và quá phức tạp cho 1 ứng dụng với nhu cầu như thế này."*
   - *Phân tích:* Phản hồi đối lập có tính cân bằng này cho thấy định vị MVP tinh gọn hiện tại phù hợp với đa số cầu thủ phổ thông; mọi nâng cấp sau này cần tách gọn theo vai trò (ví dụ chỉ hiện công cụ nâng cao cho Admin hoặc chỉ hiện thẻ nhắc thanh toán khi thực sự có khoản nợ) để không làm phức tạp giao diện Member.
4. **Nhận định về hạn chế của đợt đánh giá:**
   - **Hiệu ứng điểm trần (Ceiling Effect) & thiên lệch quen biết:** Cỡ mẫu `n = 5` đều là người quen/thành viên CLB nên có xu hướng chấm điểm định lượng cao tuyệt đối (`5.0/5.0`); do đó nhóm không dựa đơn thuần vào điểm số cao mà tập trung phân tích các điểm khựng thực tế từ phản hồi mở của `U05` và đối chiếu với số liệu giám sát Sentry.
   - **Thiết kế bảng hỏi:** Câu hỏi dành cho Admin chưa đặt tùy chọn *Không áp dụng (N/A)*, dẫn tới `U01`–`U04` vẫn phải chấm điểm mục này.

---

## 5. Cải tiến đã thực hiện & Danh mục vấn đề tồn đọng trên GitHub Issues (Mục 4.4)

### 5.1. Các cải tiến đã hoàn thiện & kiểm chứng trong chu kỳ phát triển Ass 3
1. **Chống hiển thị sai mã VietQR & Race Condition (`PR #37`, commit `d7e881c`):** Kiểm tra khớp số tiền giữa hóa đơn mới nhất và payload EMVCo tag `54` (`parseVietQrAmount`), cô lập thông tin người nhận tiền theo từng lần tải để tránh chuyển khoản nhầm số tiền cũ.
2. **Chế độ Khách chỉ xem & Trạng thái Chờ duyệt thành viên (commit `d3e8de2`):** Bảo vệ dữ liệu nội bộ CLB nhưng vẫn cho phép người mới hoặc giảng viên trải nghiệm ứng dụng ngay không cần chờ duyệt.
3. **Thông báo đẩy Android (Expo Push + FCM V1) & Bộ nhận diện HitDad (`v1.0.0` → `v1.0.1`, commits `89e37a3`, `28288e5`):** Đồng bộ đăng ký/thu hồi push token an toàn khi đăng xuất (tránh nhận nhầm thông báo khi đổi tài khoản trên cùng thiết bị) và chuẩn hóa biểu trưng HitDad toàn ứng dụng + Landing Page.

### 5.2. Các vấn đề tồn đọng & đề xuất nâng cấp đã ghi nhận trên GitHub Issues
Toàn bộ các góp ý chưa triển khai trong phạm vi MVP `v1.0.1` đã được tạo thành Issue công khai (kèm bằng chứng từ `U05` và phương án kỹ thuật) tại Milestone **ASS3**:

| Issue | Hạng mục | Nguồn bằng chứng | Ưu tiên | Hướng giải quyết đề xuất |
|---|---|---|---|---|
| **[#46](https://github.com/HitDad/HitDad/issues/46)** | Dashboard theo dõi thanh toán tập trung cho Member & Admin | Phản hồi `U05` (điểm khựng chờ duyệt để vote) + cân bằng góp ý `U04` | Cao (`v1.1.0`) | Bổ sung API `GET /api/payments/pending-summary` trên `CSE_PunchDad` và thẻ tổng quan chỉ hiển thị khi có khoản `PENDING`/`PAID`. |
| **[#47](https://github.com/HitDad/HitDad/issues/47)** | Cho phép Admin hủy xác nhận thanh toán khi bấm nhầm (Undo Confirm) | Phản hồi `U05` | Cao (`v1.1.0`) | Bổ sung endpoint `PUT /api/payments/:id/unconfirm` kèm audit log và hộp thoại xác nhận 2 bước trên mobile. |
| **[#48](https://github.com/HitDad/HitDad/issues/48)** | Điểm danh tự động theo vị trí GPS / Geofencing tại sân bóng | Phản hồi `U05` | Trung bình (`v1.2.0`) | Tích hợp `expo-location` kiểm tra bán kính sân (100–150m), giữ điểm danh thủ công làm fallback khi từ chối quyền vị trí. |
| **[#49](https://github.com/HitDad/HitDad/issues/49)** | Mở rộng tùy chỉnh trận đấu cho Admin & tối ưu Cold Start / Offline Queue | Phản hồi `U05` & giới hạn bản phát hành `v1.0.1` | Trung bình (Bảo trì) | Màn chỉnh sửa đầy đủ thông tin trận sau tạo, cơ chế warm-up/nâng cấp hosting Render và hàng đợi đồng bộ khi mất mạng. |

---

## 6. Bảo mật & Quyền riêng tư người tham gia (Mục 4.5)
- 5/5 người tham gia đã tick xác nhận *"Tôi đồng ý tham gia ẩn danh"* trước khi gửi khảo sát.
- Toàn bộ bảng biểu và phân tích trong báo cáo chỉ sử dụng mã ẩn danh `U01`–`U05`, không thu thập số tài khoản ngân hàng, số điện thoại hay thông tin nhạy cảm thừa.
- **Lưu ý kiểm tra cuối cùng trước khi nộp bài:** Rà soát tên 5 tệp video trong thư mục Drive `01_Anonymized_Screenshots_Recordings/` để đổi về định dạng hoàn toàn ẩn danh (`U01.mp4` – `U05.mp4`, bỏ tên riêng trong tên tệp).
