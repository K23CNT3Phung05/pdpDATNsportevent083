# Rà soát sản phẩm SportEvent083

Ngày rà soát: 04/12/2026

## Đối chiếu sản phẩm

| Nền tảng | Điểm mạnh công khai | Bài học áp dụng cho SportEvent |
| --- | --- | --- |
| [Playtomic Manager](https://helpmanager.playtomic.com/hc/en-gb/articles/20560058451985-Schedule-basics) | Lịch theo sân và ngày, chặn lịch bảo trì, lọc theo môn, thanh toán và trạng thái đặt | Cần lịch dạng ngày/tuần có khóa sân, nhật ký ai sửa/hủy, đối soát tiền theo giao dịch |
| [CourtReserve](https://courtreserve.com/features/) | Đặt sân, hội viên, lớp/giải, POS cửa hàng, gói trả trước, báo cáo và quyền nhân viên | Cửa hàng nên có nhập/xuất kho, biên nhận; sau đó bổ sung hội viên, gói giờ và quyền lễ tân |
| [Spond](https://www.spond.com/sports-management-software/) | Sự kiện, đăng ký, thu phí, điểm danh, liên lạc đội và báo cáo trong cùng nền tảng | Luồng giải đấu cần thông báo vòng đời đăng ký, điểm danh và lịch thi đấu cho đội |
| [ALОBO / VietinBank hướng dẫn](https://www.vietinbank.vn/assets/d54ba142-0090-4ab7-9445-eeeb100d6f08) | Quản lý chi nhánh sân, bán hàng, kho/dịch vụ, khách hàng và doanh thu | Tách dữ liệu theo từng sân, quản lý kho và thu chi theo ca/quầy |

Đây là đối chiếu theo tính năng công khai của một số nền tảng đại diện, không phải danh sách mọi sản phẩm trên thị trường.

## Những luồng đã nối

- Đặt sân kiểm tra trạng thái sân, giờ hoạt động, giờ đã qua và lịch bị trùng; giá được tính từ thời lượng.
- Có thể chọn món tại sân khi đặt. Món tạo đơn gắn với lịch, cộng vào hóa đơn, trừ kho; hủy lịch chờ sẽ hủy đơn món còn chờ và hoàn kho.
- Chủ sân sửa danh sách khung giờ; giờ sai định dạng hoặc chồng lấn bị từ chối.
- Tiền mặt/chuyển khoản được ghi nhận là đang chờ cho tới khi quầy xác nhận. Không giả lập trạng thái đã thu khi khách vừa chọn chuyển khoản.
- Quầy báo món sẵn sàng để thông báo khách; khách xác nhận đã nhận để hoàn tất. Lịch sử hiển thị món, tiền và trạng thái.
- Thông báo trong ứng dụng cho đặt sân, cửa hàng, duyệt sân/giải, đăng ký đội và xác nhận thanh toán.
- Doanh thu trên trang quản trị chỉ cộng giao dịch đã thu; đơn món gắn với đặt sân không bị tính hai lần.

## Khoảng trống còn lại cần cấu hình hoặc phát triển

1. **Thanh toán điện tử thật:** hiện chưa tích hợp VNPAY/MoMo/cổng ngân hàng; chuyển khoản được quầy xác nhận thủ công. Cần tài khoản merchant, khóa bí mật, URL callback và môi trường đối soát trước khi bật.
2. **Lịch nhiều sân vật lý:** hiện một bản ghi sân cung cấp khung giờ, chưa có thực thể từng mặt sân/court, lịch tuần, lịch bảo trì hoặc đặt lặp. Đây là giới hạn dữ liệu lớn nhất nếu một địa điểm có nhiều sân cùng loại.
3. **Nhật ký giao dịch:** chưa có nhật ký bất biến ghi người đổi trạng thái, lý do, giá cũ/mới, hoàn tiền và lịch sử chỉnh sửa đặt sân.
4. **Kho/POS:** tồn kho hiện chỉ là số lượng hiện tại; chưa có phiếu nhập/xuất, kiểm kê, mức tồn tối thiểu, hóa đơn quầy và khóa ca thu ngân.
5. **Chăm sóc khách hàng:** chưa có đánh giá có kiểm duyệt, danh sách yêu thích đồng bộ tài khoản, hạng hội viên/gói giờ, mã giảm giá, chờ sân trống hoặc ghép người chơi.
6. **Thông báo ngoài ứng dụng:** chuông hiện tải thông báo khi mở ứng dụng và làm mới định kỳ; chưa gửi email, SMS hay push notification.
7. **Báo cáo vận hành:** chưa có lọc theo khoảng ngày, xuất CSV, tỷ lệ lấp sân, khoản chưa thu và báo cáo theo sân/quầy.

## Thứ tự nên làm tiếp

- **P0 — trước khi dùng dữ liệu thật:** chạy migration MySQL, bật backup, cấu hình cổng thanh toán hoặc xác nhận quy trình chuyển khoản thủ công, kiểm tra quyền và phục hồi giao dịch.
- **P1 — vận hành sân:** bổ sung court riêng bên trong địa điểm, lịch ngày/tuần, khóa bảo trì, nhật ký sửa/hủy và báo cáo đối soát.
- **P2 — giữ chân khách:** đánh giá sau khi chơi, mã khuyến mãi, hội viên/gói giờ, chờ sân và ghép người chơi.
- **P3 — tiện ích:** POS/phiếu kho, xuất báo cáo, email/push và tích hợp lịch cá nhân.

## Giới hạn kiểm tra

Frontend build, backend package và khởi động thử với H2 đã thành công. Chưa chạy luồng giao dịch end-to-end trên MySQL thật, chưa cấu hình merchant thanh toán, SMS/email/push hay thiết bị quầy.
