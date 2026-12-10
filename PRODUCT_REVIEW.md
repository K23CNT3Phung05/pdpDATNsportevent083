# Rà soát sản phẩm SportEvent083

Ngày rà soát: 10/12/2026 (cập nhật từ bản 04/12/2026)

## Đối chiếu sản phẩm

| Nền tảng | Điểm mạnh công khai | Bài học áp dụng cho SportEvent |
| --- | --- | --- |
| [Playtomic Manager](https://helpmanager.playtomic.com/hc/en-gb/articles/20560058451985-Schedule-basics) | Lịch theo sân và ngày, chặn lịch bảo trì, lọc theo môn, thanh toán và trạng thái đặt | Cần lịch dạng ngày/tuần có khóa sân, nhật ký ai sửa/hủy, đối soát tiền theo giao dịch |
| [CourtReserve](https://courtreserve.com/features/) | Đặt sân, hội viên, lớp/giải, POS cửa hàng, gói trả trước, báo cáo và quyền nhân viên | Cửa hàng nên có nhập/xuất kho, biên nhận; sau đó bổ sung hội viên, gói giờ và quyền lễ tân |
| [Spond](https://www.spond.com/sports-management-software/) | Sự kiện, đăng ký, thu phí, điểm danh, liên lạc đội và báo cáo trong cùng nền tảng | Luồng giải đấu cần thông báo vòng đời đăng ký, điểm danh và lịch thi đấu cho đội |
| [ALОBO / VietinBank hướng dẫn](https://www.vietinbank.vn/assets/d54ba142-0090-4ab7-9445-eeeb100d6f08) | Quản lý chi nhánh sân, bán hàng, kho/dịch vụ, khách hàng và doanh thu | Tách dữ liệu theo từng sân, quản lý kho và thu chi theo ca/quầy |

Đây là đối chiếu theo tính năng công khai của một số nền tảng đại diện, không phải danh sách mọi sản phẩm trên thị trường.

## Những luồng đã nối

- Đặt sân kiểm tra trạng thái sân, giờ hoạt động, giờ đã qua và lịch trùng theo từng sân con; giá tính theo khung giờ/cuối tuần ở máy chủ. Có đặt lặp hằng tuần.
- Một địa điểm có nhiều sân con (Sân 1, Sân 2...). Chủ sân khóa từng sân con hoặc cả địa điểm để bảo trì.
- **Bảng sân trực tiếp (trang Tổng quan chủ sân):** mỗi sân con hiện đang có khách, sắp vào (≤30 phút), trống, đang khóa hoặc đã hết ca; kèm tên khách, giờ còn lại, check-in, số tiền chưa thu và món cần mang tới.
- **Món tại quầy mang tới sân:** khi khách gọi nước, đơn gắn với lịch đặt của khách (tự chọn lịch đang chơi/sắp chơi hôm nay hoặc khách chọn lịch khác, hay tự lấy tại quầy). Trang đơn hàng của chủ sân ghi rõ "Mang tới Sân X · khung giờ · tên khách" và ghi chú của khách.
- Món chọn khi đặt sân được cộng vào hóa đơn, trừ kho, mang tới đúng sân con; hủy lịch chờ thì hủy món còn chờ và hoàn kho.
- Tiền mặt/chuyển khoản (VietQR) ở trạng thái chờ cho tới khi quầy xác nhận; không giả lập đã thu.
- Khách xem **lịch sử thanh toán** (đã thanh toán, chưa thanh toán, đã hoàn tiền) ở trang cá nhân.
- Điểm thưởng đổi voucher, đánh giá sau khi chơi, sân yêu thích, khiếu nại, ghép trận/tìm người chơi.
- Danh sách sân hiển thị dần 24 sân mỗi lần với nút "Xem thêm".
- Thông báo trong ứng dụng; email xác nhận/đặt lại mật khẩu chạy khi cấu hình `MAIL_HOST`.
- **Nhật ký lịch đặt:** mọi thay đổi (tạo, đổi trạng thái, thanh toán, tiền đã thu, giá cũ/mới, sân con, đổi lịch, ghi chú, check-in, báo chuyển khoản, hoàn tiền) được ghi tự động kèm người thực hiện; chủ sân xem trong chi tiết lịch. Bảng nhật ký chỉ thêm, không sửa/xóa qua ứng dụng.
- **Phiếu kho:** chủ sân lập phiếu nhập, xuất, kiểm kê; bán hàng và hoàn kho do hủy đơn được ghi tự động. Trang Quầy hàng có lịch sử kho (thời gian, loại, số lượng, tồn sau, người thực hiện).
- **VNPay:** đã viết đủ luồng (link thanh toán ký HMAC-SHA512, trang quay về, IPN, chống ghi nhận hai lần, kiểm tra số tiền). Chỉ bật khi cấu hình `VNPAY_TMN_CODE` và `VNPAY_HASH_SECRET`; khi bật, khách thấy nút "Thanh toán VNPay" ở lịch của mình.
- **Thông báo trên thiết bị:** khách và chủ sân bấm "Bật thông báo trên thiết bị" ở chuông; thông báo mới hiện popup của hệ điều hành cả khi đang ở tab khác.
- **Phân trang API:** `GET /api/venues?page=&size=` trả từng trang, tổng số trong header `X-Total-Count`.
- Doanh thu chỉ cộng giao dịch đã thu; xuất CSV ở trang doanh thu chủ sân, quản trị và ban tổ chức.

## Khoảng trống còn lại cần cấu hình hoặc phát triển

1. **Khóa thật cho dịch vụ bên ngoài:** VNPay cần tài khoản merchant (`VNPAY_TMN_CODE`, `VNPAY_HASH_SECRET`, đăng ký URL IPN `<backend>/api/payments/vnpay/ipn`); email cần SMTP (`MAIL_HOST`, `MAIL_USERNAME`, `MAIL_PASSWORD`).
2. **MoMo:** chưa tích hợp (cần tài khoản đối tác MoMo).
3. **SMS:** chưa có, cần nhà cung cấp SMS brandname và chi phí gửi tin.
4. **Push khi đã đóng trình duyệt:** thông báo thiết bị hiện chạy khi trang còn mở (kể cả tab nền). Muốn nhận khi đã đóng hẳn cần service worker + Web Push (khóa VAPID).
5. **Khóa ca thu ngân:** chưa có chốt ca, bàn giao tiền giữa các nhân viên quầy.
6. **Trang danh sách sân:** API đã phân trang nhưng trang vẫn tải hết rồi hiển thị dần 24 sân, vì lọc theo ưu đãi, tiện ích và khoảng cách đang chạy trên trình duyệt.

## Thứ tự nên làm tiếp

- **P0 — trước khi dùng dữ liệu thật:** chạy trên MySQL thật, bật backup, điền SMTP, đăng ký VNPay sandbox rồi production.
- **P1 — vận hành:** khóa ca thu ngân, Web Push.
- **P2 — mở rộng:** MoMo, SMS.

## Giới hạn kiểm tra

Frontend build; 11/11 kiểm thử backend (H2) đạt, trong đó có kiểm thử VNPay với khóa thử (ký URL, chặn chữ ký giả, ghi nhận đúng một lần), nhật ký lịch đặt, phiếu kho và phân trang. Chưa chạy với cổng VNPay thật, MySQL thật, SMTP hay SMS.
