# Tóm tắt & Bản dịch đề bài Assignment 3 — CO3043

- **Tài liệu gốc:** `docs/ass3/79738_CO3043_003972_CQ_ Assignment 3 Submission _ BK-LMS.pdf`
- **Tên bài tập:** Assignment 3 — Phát triển, Phát hành và Đánh giá Ứng dụng Di động (*Mobile Application Development, Release, and Evaluation*)
- **Mở nộp:** 00:00 Thứ Ba, 06/10/2026
- **Hạn nộp:** **23:59 Thứ Sáu, 25/12/2026** (tối đa 3 lần nộp)
- **Nhóm:** `L02_Hiền và nhiều tài`
- **Hình thức nộp:** **1 file PDF duy nhất** đặt tên `GROUP_NAME_report.pdf` (vd: `L02_Hien_va_nhieu_tai_report.pdf`) chứa báo cáo và toàn bộ link bàn giao.

> **Nguyên tắc chấm điểm cốt lõi:** Giảng viên ưu tiên **độ hoàn chỉnh, chất lượng và giá trị thực tế của MVP** hơn là số lượng tính năng hay công nghệ phức tạp. Không bắt buộc dùng dịch vụ trả phí hay đăng lên Google Play.

---

## 1. Bảng tổng hợp cơ cấu điểm (100 điểm = 100%)

| Phần | Trọng số | Tiêu chí chấm chi tiết | Điểm |
|---|---|---|---:|
| **Phần 2 · Tài liệu dự án** (*Project Documentation*) | **20%** | Định nghĩa sản phẩm & tính nhất quán với Ass 1, Ass 2 | 5 |
| | | Kiến trúc hệ thống & các quyết định kỹ thuật | 8 |
| | | Chất lượng tài liệu, quy trình phát triển, đóng góp nhóm & bằng chứng hỗ trợ | 7 |
| **Phần 3 · Triển khai ứng dụng di động** (*Mobile App Implementation*) | **40%** | Mức độ đầy đủ & chính xác của các chức năng MVP | 15 |
| | | Kiến trúc ứng dụng & tích hợp Backend | 8 |
| | | Triển khai UI/UX & xử lý đặc thù di động | 7 |
| | | Kiểm thử, độ tin cậy, bảo mật & mức độ sẵn sàng triển khai | 10 |
| **Phần 4 · Phát hành, Đánh giá & Cải tiến** (*Release, Evaluation & Improvement*) | **40%** | Phát hành sản phẩm, Landing Page & Poster giới thiệu A0 | 8 |
| | | Kiểm thử người dùng thực (≥ 5 người), phản hồi & bằng chứng hỗ trợ | 12 |
| | | Giám sát ứng dụng (Monitoring) & phân tích chỉ số sử dụng | 10 |
| | | Đánh giá sản phẩm, cải tiến sau đánh giá & kế hoạch bảo trì | 10 |
| **Tổng cộng** | **100%** | | **100** |

---

## 2. Chi tiết yêu cầu từng phần

### Phần 2 · Tài liệu dự án — Báo cáo cuối kỳ (20%)
Không bắt buộc số trang tối thiểu; yêu cầu súc tích, cấu trúc rõ ràng, chính xác về mặt kỹ thuật và có bằng chứng kèm theo. Được tái sử dụng/tham chiếu tài liệu Ass 1–2 khi phù hợp.

- **2.1. Tổng quan sản phẩm (*Product Overview*):**
  - Giới thiệu ứng dụng, bài toán giải quyết, người dùng mục tiêu, giá trị cốt lõi (UVP).
  - Trình bày các tính năng MVP cuối cùng và giải thích mọi thay đổi quan trọng so với Ass 1.
  - Phân biệt rõ 3 nhóm: **tính năng đã triển khai hoàn chỉnh**, **triển khai một phần**, và **dự kiến phát triển tương lai**.
- **2.2. Kiến trúc hệ thống & Triển khai (*System Architecture & Implementation*):**
  - Trình bày bằng sơ đồ + giải thích **phản ánh đúng mã nguồn thực tế**: kiến trúc mobile & thành phần chính; luồng dữ liệu, state management, lưu trữ cục bộ; backend, CSDL, tích hợp bên ngoài; công nghệ/framework/thư viện sử dụng; và **lý do lựa chọn kỹ thuật** (không chỉ liệt kê tên công nghệ).
- **2.3. Trải nghiệm người dùng (*User Experience*):**
  - Trình bày các luồng người dùng chính + ảnh chụp màn hình **ứng dụng thật**.
  - Giải thích các khác biệt đáng kể so với thiết kế Figma ở Ass 2 (không cần chép lại toàn bộ case study Ass 2).
- **2.4. Quy trình phát triển & Đóng góp nhóm (*Development Process & Team Contributions*):**
  - Cách tổ chức dự án, trách nhiệm và đóng góp thực tế của từng thành viên, cách dùng GitHub quản lý/cộng tác, khó khăn gặp phải.
  - Khai báo sử dụng AI trong cả phát triển sản phẩm lẫn viết báo cáo (theo Phần 5).
- **2.5. Kiểm thử & Triển khai (*Testing & Deployment*):**
  - Chiến lược kiểm thử, kết quả + bằng chứng kiểm thử, thông tin triển khai backend, build automation, cấu hình CI/CD, và các giới hạn hiện tại của bản phát hành.
- **2.6. Đánh giá sản phẩm & Hướng phát triển (*Product Evaluation & Future Development*):**
  - Tổng hợp phát hiện từ phản hồi người dùng & dữ liệu monitoring (Phần 4).
  - Đánh giá hiệu quả sản phẩm, vấn đề phát hiện, cải tiến đã thực hiện trong quá trình phát triển và ưu tiên cho các phiên bản sau.

---

### Phần 3 · Triển khai ứng dụng di động (40%)
Ứng dụng phải đủ hoàn chỉnh để người dùng mục tiêu tự thực hiện trọn vẹn các tác vụ chính mà không cần nhóm dev hỗ trợ.

- **3.1. Chức năng ứng dụng:** Toàn bộ tính năng MVP cốt lõi phải hoạt động với business logic thật, quản lý dữ liệu thật và trọn luồng người dùng (không chấp nhận chỉ có UI tĩnh hoặc kết quả hard-code).
- **3.2. Triển khai UI/UX:** Nhất quán với thiết kế Figma Ass 2 về nhận diện, điều hướng, tương tác. Xử lý đầy đủ các trạng thái UI: `loading`, `empty`, `success`, `error`. Mọi thay đổi so với thiết kế phải có lý do hợp lý.
- **3.3. Kiến trúc & Tích hợp Backend:** Tổ chức mã nguồn dễ bảo trì, phân tách trách nhiệm rõ ràng. Tích hợp ít nhất **1 web service có ý nghĩa** (backend tự xây, managed backend hoặc serverless đều được, miễn chứng minh được đóng góp thiết kế/triển khai của nhóm).
- **3.4. Đặc thù di động (*Mobile-Specific Considerations*):** Xử lý tốt các yếu tố liên quan trực tiếp đến ứng dụng: vòng đời ứng dụng & state, mất mạng/lỗi kết nối, lưu trữ cục bộ & đồng bộ, quyền thiết bị (permissions), đa kích thước màn hình, tác vụ nền/tài nguyên, cảm biến (nếu có).
- **3.5. Kiểm thử & Đảm bảo chất lượng (*Testing & QA*):**
  - Kiểm thử luồng MVP chính, business logic quan trọng, đầu vào không hợp lệ, kịch bản lỗi và giao tiếp backend.
  - **Cần có kiểm thử tự động (*automated testing*)** cho các module quan trọng; kết hợp kiểm thử thủ công cho các kịch bản khó tự động hóa.
  - Ghi nhận kịch bản test, kết quả mong đợi, kết quả thực tế và lỗi tìm thấy (khuyến khích code coverage, không ép mức % tối thiểu).
- **3.6. Build & Triển khai (Deliverables bắt buộc):**
  - **1 file Android APK duy nhất** cài được, tương thích **Android 13 (API Level 33)**.
  - Link tải trực tiếp ứng dụng.
  - Dịch vụ Backend đang chạy độc lập (không phụ thuộc máy local của nhóm).
  - Mã nguồn + hướng dẫn build và chạy dự án.
  - Phiên bản release rõ ràng khớp với mã nguồn nộp.
  - Nếu có đăng nhập: bắt buộc cung cấp hướng dẫn đăng ký hoặc **tài khoản test** để giảng viên đánh giá.
  - Tự kiểm tra tải, cài và chạy APK trên máy Android tương thích trước khi nộp.

---

### Phần 4 · Phát hành, Đánh giá và Cải tiến sản phẩm (40%)

- **4.1. Phát hành & Quảng bá:**
  - **Cập nhật Product Landing Page** (từ Ass 2): mô tả sản phẩm, giá trị cốt lõi, tính năng chính, **ảnh chụp màn hình app thật**, **link tải APK**, **hướng dẫn cài đặt**, và **kênh gửi phản hồi**.
  - **Poster giới thiệu sản phẩm khổ A0 định dạng PDF:** tập trung truyền thông sản phẩm & lợi ích (không nhồi tài liệu kỹ thuật; không cần in giấy trừ khi có thông báo riêng).
  - Phiên bản APK có thể tải về cho người dùng (Google Play chỉ khuyến khích, không bắt buộc).
- **4.2. Kiểm thử người dùng thực (*User Testing & Feedback*):**
  - Tối thiểu **5 người tham gia bên ngoài nhóm phát triển**, sát với người dùng mục tiêu.
  - Người tham gia phải **trực tiếp thao tác trên ứng dụng thật** để làm các tác vụ chính (chỉ phát form khảo sát cho người chưa dùng app sẽ **không đạt**).
  - Thu thập phản hồi về khả năng sử dụng, mức hài lòng, tính hữu ích, khó khăn gặp phải và góp ý cải tiến (qua bảng hỏi, phỏng vấn, quan sát trực tiếp, usability testing).
- **4.3. Giám sát ứng dụng & Chỉ số sử dụng (*Application Monitoring & Usage Metrics*):**
  - Tích hợp ít nhất **1 công cụ monitoring/analytics** (vd: **Firebase Analytics**, **Firebase Crashlytics**, **Sentry**).
  - Bắt buộc đo được tối thiểu **1 khía cạnh tương tác người dùng có ý nghĩa** (mức độ dùng tính năng, tỷ lệ hoàn thành tác vụ, điểm bỏ dở, tần suất quay lại...) **VÀ** **1 khía cạnh độ ổn định kỹ thuật** (crash, lỗi, request thất bại, thời gian tải/API...).
  - Phải giải thích lý do chọn metric, diễn giải kết quả thu được và nêu rõ hạn chế (chỉ gắn SDK hoặc chụp screenshot dashboard là **không đạt**).
- **4.4. Đánh giá & Cải tiến:**
  - Phân tích tính hữu ích, khả năng sử dụng, độ tin cậy + bằng chứng; nêu các vấn đề phát hiện, cải tiến đã làm và ưu tiên tương lai.
  - **Thực hiện và kiểm chứng ít nhất 1 cải tiến có ý nghĩa** dựa trên dữ liệu feedback/monitoring.
  - Các vấn đề chưa giải quyết phải được tạo trên **issue tracker (GitHub Issues)** kèm hướng giải quyết / bước tiếp theo.
- **4.5. Bằng chứng đánh giá (*Evaluation Evidence*):**
  - Cung cấp bằng chứng thật: biên bản test ẩn danh, phản hồi khảo sát, ảnh chụp màn hình, bản ghi (có xin phép), báo cáo monitoring, bằng chứng cải tiến. Tôn trọng quyền riêng tư, không thu thập dữ liệu cá nhân thừa.

---

### Phần 5 · Khai báo sử dụng AI & Đóng góp sinh viên (Bắt buộc)

#### 5.1. Thang phân loại mức độ AI
| Mức | Tên tiếng Anh | Mô tả |
|---|---|---|
| **L0** | *Independent Work* | Sinh viên tự làm hoàn toàn, không dùng AI. |
| **L1** | *AI-Assisted Work* | AI gợi ý, giải thích, review hoặc hỗ trợ debug; sinh viên làm phần chính. |
| **L2** | *AI-Generated with Substantial Student Contributions* | AI sinh phần ban đầu; sinh viên đóng góp đáng kể qua phát triển thêm, chỉnh sửa, tích hợp và kiểm chứng. |
| **L3** | *Predominantly AI-Generated Work* | AI làm phần lớn, sinh viên sửa ít *(**Lưu ý:** quy định học phần **cấm** nộp sản phẩm chủ yếu hoặc toàn bộ do AI tạo ra)*. |

#### 5.2 & 5.3. Yêu cầu khai báo bắt buộc
- **Trong Báo cáo cuối kỳ:** Có bảng **AI Usage and Contribution Statement** gồm các cột: *Thành phần (Component)* · *Công cụ AI & Mức (L0–L3)* · *Đóng góp của AI* · *Đóng góp & cách kiểm chứng của SV* · *Thành viên phụ trách*.
- **Trong MỖI repository mã nguồn:** Bắt buộc tạo file **`AI_ASSISTANCE.md`** liệt kê module/file liên quan, mức AI, đóng góp SV, người phụ trách và hoạt động kiểm chứng (kèm commit/PR/test). Code có AI sinh nhiều cần có comment hoặc tham chiếu tương ứng.
- **Đánh giá đóng góp (5.4):** Dùng AI đúng mực không bị trừ điểm, nhưng phần nào thành viên không giải thích/kiểm chứng được sẽ không được trọn điểm; khai báo gian dối hoặc che giấu sẽ xử lý theo quy định liêm chính học thuật.

---

### Phần 6 · Mã nguồn & Quản lý dự án
- Tiếp tục dùng **GitHub Organization** từ Ass 1 (`HitDad`).
- Nội dung bắt buộc trong repo: mã nguồn mobile & backend, `README.md` hướng dẫn cài đặt & chạy, mã test & bằng chứng, cấu hình build/deploy/CI, thông tin release, tài liệu khai báo AI (`AI_ASSISTANCE.md`).
- **Không commit dữ liệu nhạy cảm** (mật khẩu, private API keys, signing credentials).

---

### Phần 7 · Danh sách 10 nhóm link bắt buộc trong `GROUP_NAME_report.pdf`

| # | Sản phẩm bàn giao (*Deliverable*) | Yêu cầu |
|---|---|---|
| 1 | **GitHub Organization & repositories** | Mã nguồn và tài liệu dự án |
| 2 | **GitHub Project** | Hoạt động dự án và trạng thái cuối |
| 3 | **Android APK** | Link tải và cài đặt được trên Android 13 (API 33) |
| 4 | **Product landing page** | Đã cập nhật bản Ass 3 và truy cập công khai |
| 5 | **Product showcase poster** | File PDF khổ A0 |
| 6 | **Figma & Behance** | Tham chiếu sản phẩm Assignment 2 |
| 7 | **Testing evidence** | Kịch bản kiểm thử và kết quả kiểm thử |
| 8 | **User evaluation evidence** | Phản hồi người dùng, biên bản test và kết quả đánh giá |
| 9 | **Application monitoring** | Các chỉ số metrics và bằng chứng giám sát |
| 10 | **AI contribution documentation** | Bảng khai báo trong báo cáo và `AI_ASSISTANCE.md` trong repo |

> Trước khi nộp, nhóm phải tự kiểm tra đảm bảo **mọi link đều mở được công khai**, **APK tải/cài/chạy độc lập được**, và **backend vẫn đang hoạt động**.
