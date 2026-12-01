# Bàn giao cho Anti · HitDad mobile T‑20 đến T‑23

## Mốc bàn giao và phạm vi

- **Repo:** `HitDad/HitDad`, workspace `E:\Project\Mobile\HitDad`, nhánh local `feat/t20-t23-layout` dựa trên `a3164ab`.
- **Đầu vào cho Anti:** lấy cả thay đổi tracked lẫn file mới trong working tree. Chỉ checkout SHA `a3164ab` sẽ thiếu layout. Kiểm tra `git status --short`, `git diff` và `git ls-files --others --exclude-standard` trước khi chuyển sang worktree riêng. So sánh lại danh sách file sau khi chuyển.
- **Owner triển khai:** Anti. T‑20 làm trước T‑21 vì cùng đổi màn chi tiết trận. T‑23 có thể tách worktree riêng nếu đã giới hạn file ghi. T‑22 rà soát phần đã merge trước khi sửa.
- **Phạm vi:** tích hợp app mobile qua `src/services/api/client.ts`, dùng route constants trong `src/services/api/endpoints.ts`, types trong `src/types/` và theme hiện có. Gắn request, quyền, loading, lỗi và điều hướng ở màn hình hoặc hook tương ứng. Đọc `AGENTS.md` trước khi dùng API Expo. Backend `CSE_PunchDad`, Swagger production và Vercel nằm ngoài lượt này. Giữ nguyên method và path mà backend hiện hỗ trợ.
- **Bàn giao:** hiển thị kết quả thật từ server. Chặn bấm lặp khi request đang chạy, giữ dữ liệu cũ nếu refresh lỗi và cho thử lại khi có thể. Các thao tác chưa có callback không được báo thành công. Trình diff để review trước khi tích hợp hoặc xuất bản.

## Output layout đã đạt

| Hạng mục | Kết quả kiểm tra ở lượt layout | Bằng chứng |
|---|---|---|
| T‑20 | Đã đặt `MatchTeamsSection` trong màn chi tiết trận. Component nhận dữ liệu đội đã công bố, phân biệt bản nháp admin và có khung điều khiển chia đội. | `src/app/matches/[id].tsx`, `src/components/matches/match-teams-section.tsx` |
| T‑21 | Đã đặt `MatchAttendanceSection`, dùng vote sẵn có để hiện trạng thái cá nhân. Đã có khung thống kê, cảnh báo, danh sách và form khách. | `src/components/matches/match-attendance-section.tsx` |
| T‑22 | Màn thanh toán, các card và luồng hiện có từ PR #30 được giữ lại làm baseline cho Anti. | `src/app/matches/payment.tsx`, `src/components/payments/`, [PR #30](https://github.com/HitDad/HitDad/pull/30) |
| T‑23 | Tab CLB có tìm kiếm, bộ lọc, khung danh sách và quản trị. Tab Tôi có các form hồ sơ, mật khẩu, góp ý và khung ảnh/QR. | `src/components/club/club-directory.tsx`, `src/components/club/profile-actions.tsx`, hai route trong `src/app/(tabs)/` |
| Kiểm tra tự động | **ĐẠT** `pnpm lint`, `pnpm exec tsc --noEmit`, `pnpm exec expo export --platform web --output-dir dist/layout-verification`. | Cả ba lệnh thoát với mã `0` ở lượt layout. Web export tạo bundle cục bộ. |
| Kiểm tra tích hợp | **CHƯA CHẠY** tương tác Android và các thao tác ghi qua API test. | Xem checklist output đạt bên dưới. |

## T‑20 · Chi tiết trận và chia đội

Nguồn yêu cầu [issue #25](https://github.com/HitDad/HitDad/issues/25).

1. Mở `src/app/matches/[id].tsx` và `src/services/sessions/session-service.ts`. Dùng `loadMatch`, `sessionService.lockVote` và danh sách vote đã có. Chỉ bổ sung các method teams còn thiếu qua `API_ENDPOINTS.teams`.
2. Cho admin tải gợi ý `GET /api/sessions/{id}/teams/suggestions`. Truyền `suggestions.available` và lựa chọn hiện tại vào `controls.counts` và `controls.selectedCount`. Đưa tùy chọn người đã điểm danh và thủ môn vào `controls.useAttendedOnly` và `controls.goalkeepers`.
3. `onGenerate` gọi `POST /api/sessions/{id}/teams/generate` với `teamCount`, `goalkeeperOverrides` và `useAttendedOnly` khi áp dụng. Lấy `result` đưa vào `draft` cục bộ theo `sessionId`. `published` tiếp tục lấy từ `session.teams`. Đối chiếu payload `goalkeeper`, `totalTierScore`, `averageTierScore`, `reserves` và `reserveOrder` trước khi sửa type.
4. `onPublish` gọi `PUT /api/sessions/{id}/teams` với `{ teams: draft }`. `onClear` gọi `DELETE` cùng path sau xác nhận. Chỉ xóa draft hoặc cập nhật trạng thái sau khi server xác nhận. Reload bằng luồng `loadMatch` hiện có và bỏ qua response của trận cũ khi đã điều hướng sang trận khác.

**Output đạt khi bàn giao**

- Admin đi hết chuỗi chọn → tạo → xem bản nháp → công bố → tải lại. Member chưa thấy bản nháp và chỉ thấy bản đã công bố.
- Fixture 2, 3 và 4 đội hiển thị đúng thủ môn, điểm, đội của người dùng và dự bị theo thứ tự. Ca chưa chia đội hiển thị trạng thái chờ.
- Tạo hoặc công bố thất bại hiển thị lỗi, giữ trạng thái đã lưu và cho phép thử lại. Hủy đội hình thành công phản ánh đúng sau reload.

## T‑21 · Điểm danh và khách mời

Nguồn yêu cầu [issue #26](https://github.com/HitDad/HitDad/issues/26).

1. Tại `src/app/matches/[id].tsx`, tải `GET /api/sessions/{id}/attendance` qua `API_ENDPOINTS.attendance.dashboard`. Truyền response vào `data`, cùng `myVote`, `busy`, `error` và `actions.onRetry`. Tận dụng `myVote.isCheckedIn` và `checkedInAt` cho người xem. Dùng dữ liệu server nếu bổ sung nhãn giờ mở.
2. Cho admin, nối `onMark(vote, checkedIn)` vào `POST /api/sessions/{id}/attendance` với `{ userId: vote.userId, isCheckedIn: checkedIn }`. Nối `onBulk` vào `POST /api/sessions/{id}/attendance/bulk` với `{ isCheckedIn }`. Bulk của backend áp dụng cho vote `JOIN`, nên nhãn và kỳ vọng kiểm thử phải phản ánh phạm vi đó. Sau thành công, đồng bộ dashboard và vote hiển thị trên màn.
3. `onEditGuest` mở state editor và truyền `guestEditor`. `onSave` dùng `POST /api/sessions/{id}/guests` khi thêm hoặc `PUT /api/sessions/{id}/guests/{guestId}` khi sửa. `onRemoveGuest` xác nhận trước khi `DELETE` cùng path. Đóng form sau thành công, giữ dữ liệu đang nhập nếu lỗi.
4. Hỗ trợ member xem trạng thái do admin ghi. Giữ `onSelfToggle` chưa nối vì backend hiện giới hạn thao tác ghi cho admin. Nếu team yêu cầu member tự check-in, ghi rõ phần đó cần thay đổi quyền backend và review riêng.

**Output đạt khi bàn giao**

- Admin tick và hoàn tác một thành viên, thực hiện bulk với nhóm `JOIN`, thêm/sửa/xóa khách trên API test. Tải lại vẫn thấy kết quả đúng.
- Số thành viên/khách có mặt, tổng có mặt và cảnh báo khớp response dashboard. Member xem trạng thái cá nhân và không thấy điều khiển dành cho admin.
- Lỗi mạng lúc đọc có nút thử lại. Lỗi khi ghi giữ dữ liệu cuối cùng đã xác nhận và không ghi nhận thao tác thành công.

## T‑22 · Quyết toán và VietQR

Nguồn yêu cầu [issue #27](https://github.com/HitDad/HitDad/issues/27) và [PR #30](https://github.com/HitDad/HitDad/pull/30).

1. Bắt đầu từ `src/app/matches/payment.tsx` và `src/services/payments/payment-service.ts`. Dùng các method hiện có cho danh sách theo trận, tạo link, kiểm tra PayOS, báo đã chuyển, xác nhận và tính lại tiền. Giữ `PUT` cho `mark-paid` và `confirm`.
2. Kiểm tra `effectiveAccountNumber`. Giá trị dự phòng `payer.phone` hiện có thể bị hiển thị và sao chép như số tài khoản. Chỉ hiển thị nút sao chép số tài khoản khi có trường ngân hàng hợp lệ. Khi PayOS lỗi, dùng ảnh QR tĩnh của người ứng tiền nếu có, kèm thông báo trạng thái phù hợp. Khi dữ liệu chỉ có `totalCost`, hiển thị tổng thực tế theo API.
3. Kiểm tra luồng `PENDING` → `PAID` → `CONFIRMED` và trường hợp xác nhận trực tiếp từ PayOS. `PAID` là đã báo chuyển, giao diện vẫn chờ xác nhận. Giữ quy tắc chỉ payer/admin xác nhận và chỉ admin tính lại tiền. Poll theo vòng đời màn hình, tránh request chồng nhau, cho refresh/thử lại khi lỗi và dừng khi rời màn hoặc đã xác nhận.

**Output đạt khi bàn giao**

- Kết quả thử minh họa đủ ba trạng thái. Admin/payer thấy hành động đúng quyền. Member thường chỉ thao tác được với khoản của mình theo API.
- PayOS test trả QR hợp lệ, sao chép đúng thông tin và polling phản ánh `CONFIRMED`. Khi có lỗi PayOS, QR tĩnh hiển thị nếu tồn tại. Khi thiếu số tài khoản thật, app không dùng số điện thoại làm dữ liệu chuyển tiền.
- Có bằng chứng timer được dọn khi rời màn và sau xác nhận. Nếu chưa có môi trường PayOS test, ghi ca này **BỊ CHẶN** và gửi kèm kết quả fixture nếu đã chạy.

## T‑23 · Tab CLB và Tôi

Nguồn yêu cầu [issue #28](https://github.com/HitDad/HitDad/issues/28).

1. **CLB.** Tại `src/app/(tabs)/club.tsx`, truyền `members` từ `GET /api/users/members` cho `ClubDirectory`. Component đã có tìm tên hoặc `@username` và các bộ lọc. Nối `requestCount`, `onLoadRequests` và `onReview` với hai GET và PUT thuộc `API_ENDPOINTS.users.membershipRequests*` / `reviewMembershipRequest`. Sau duyệt/từ chối, tải lại danh sách đơn và bộ đếm. Sau duyệt, tải lại danh sách thành viên.
2. **Quản lý thành viên.** Nối `onTierChange`, `onGoalkeeperChange` và `onRemoveMember` vào `PUT /api/users/{userId}/tier`, `PUT /api/users/{userId}/goalkeeper` và `DELETE /api/users/{userId}`. Xác nhận xóa trước khi ghi. Chỉ admin thấy các thao tác. Khi 403/409, hiển thị lỗi phù hợp và đồng bộ lại nếu cần.
3. **Tôi.** Tại `src/app/(tabs)/profile.tsx`, tiếp tục lấy người dùng từ auth context. Nối `onSaveProfile` vào `PUT /api/users/profile`, sau thành công gọi `refreshUser()`. Nối `onChangePassword` vào `PUT /api/users/change-password`. Sau khi server xác nhận đổi mật khẩu, dùng luồng đăng xuất hiện có để người dùng đăng nhập với mật khẩu mới.
4. **Avatar, QR và góp ý.** Nối `avatar.onChoose/onRemove` và `qr.onChoose/onRemove` vào `PUT/DELETE` tương ứng. Lấy `qrImage` qua `GET /api/users/{id}/qr-code`. Kiểm tra PNG/JPEG/WebP và tối đa `2 * 1024 * 1024` byte dữ liệu ảnh trước khi gửi data URI Base64. `onFeedback` gọi `POST /api/feedback` với dữ liệu form, và hiển thị thành công chỉ khi server xác nhận. Kiểm tra giới hạn nội dung feedback 10–2000 ký tự theo backend.

**Output đạt khi bàn giao**

- Danh sách tải, tìm theo tên/username và lọc đúng. Có trạng thái rỗng, tải và lỗi. Member không thấy điều khiển admin. Admin duyệt/từ chối, đổi tier, chỉnh thủ môn và xóa thành viên test có xác nhận.
- Hồ sơ hiện dữ liệu mới sau khi lưu hoặc tải lại. Chọn ảnh hợp lệ, tải/xóa avatar và QR thành công. Ảnh quá giới hạn bị chặn trước request. Đổi mật khẩu dẫn về đăng nhập đúng lúc. Góp ý hợp lệ nhận phản hồi thành công.

## Output Anti gửi lại để Codex nghiệm thu

Gửi một bảng kết quả cho cả bốn issue. Mỗi ca có trạng thái **ĐẠT**, **KHÔNG ĐẠT**, **CHƯA CHẠY** hoặc **BỊ CHẶN**, đi kèm thao tác, kết quả quan sát và bằng chứng. Fixture có thể xác nhận UI hoặc xử lý trạng thái. Ca yêu cầu API thật cần bằng chứng trên môi trường test. Ghi rõ môi trường và vai trò đã dùng. Che token, mật khẩu, thông tin ngân hàng và dữ liệu cá nhân trong log hoặc ảnh bàn giao.

```text
Issue / ca kiểm tra:
Revision hoặc diff và danh sách file:
Môi trường / vai trò / dữ liệu test:
Thao tác đã chạy:
Kết quả quan sát so với output đạt:
Trạng thái: ĐẠT | KHÔNG ĐẠT | CHƯA CHẠY | BỊ CHẶN
Bằng chứng: lệnh + exit code, test, ảnh hoặc clip đã che dữ liệu nhạy cảm
Điểm còn thiếu hoặc quyết định cần team chốt:
```

Tối thiểu gửi log `pnpm lint` và `pnpm exec tsc --noEmit`, diff theo issue và kết quả chạy các luồng member/admin trên Android. Đánh dấu một issue **ĐẠT** khi các tiêu chí bắt buộc của issue có bằng chứng tương ứng. Với thay đổi đụng quyền, tài khoản hoặc thanh toán, nêu rõ phạm vi và case từ chối để Codex review trước khi tích hợp.
