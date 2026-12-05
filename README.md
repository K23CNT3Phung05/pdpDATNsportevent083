# SportEvent083

Ứng dụng quản lý sân thể thao, đặt lịch, giải đấu, cửa hàng tại sân và trang quản trị. Bản demo dùng React/Vite, Spring Boot và H2; có thể mở toàn bộ ứng dụng tại **http://localhost:8080**.

## Chạy bản demo một cổng

Cần cài Java 21, Node.js 20+ và npm. Từ thư mục dự án, chạy:

```powershell
.\run-demo.ps1
```

Script sẽ cài thư viện frontend khi cần, dựng giao diện, đóng gói backend cùng giao diện và khởi động máy chủ demo. Mở **http://localhost:8080**. Dừng máy chủ bằng `Ctrl+C`.

Demo dùng H2 trong bộ nhớ và tự tạo tài khoản theo vai trò, giải đấu, đội, lịch trận, tin tức và danh mục hàng mẫu để trình diễn. Những giải, lịch trận, tin và sản phẩm này là **dữ liệu minh họa**, không phải lịch thi đấu, giá bán hay hàng tồn kho đang được đơn vị kinh doanh xác nhận. Danh mục thể thao được cập nhật đủ 48 môn trong chương trình Đại hội Thể thao toàn quốc lần thứ X năm 2026 theo [Cục Thể dục Thể thao Việt Nam](https://tdtt.gov.vn/van-ban-%C4%91htttq-x/id/94327/quyet-dinh-ban-hanh-dieu-le-dai-hoi-the-thao-toan-quoc-lan-thu-x-nam-2026). Danh mục cơ sở tham khảo gồm địa điểm thật được công bố trong [phụ lục lịch thi đấu và địa điểm 2026](https://tdtt.gov.vn/van-ban-%C4%91htttq-x/id/96932/thong-bao-thoi-gian-thi-dau-va-dia-diem-to-chuc-cac-mon-trong-chuong-trinh-dai-hoi-the-thao-toan-quoc-lan-thu-x-nam-2026) và hai địa chỉ được ghi trong [Sổ tay Đại hội](https://dhx.tdtt.gov.vn/Portals/0/files/So%20tay%20tuyen%20truyen_final.pdf#page=63), nhưng các địa điểm đều để **chờ xác minh**: văn bản thi đấu không xác nhận SportEvent được quyền cho thuê sân, giá hiện tại, giờ trống hay tọa độ cổng vào. Chỉ sân được chủ cơ sở xác nhận các thông tin đó mới được quản trị viên duyệt và mở đặt. Chủ sân có thể khai báo sân, giờ, giá, tọa độ và mặt hàng; khách đặt sân, lưu yêu thích, xem lịch sử và chỉ đánh giá sau khi lịch hoàn tất. Dữ liệu H2 được làm mới khi tắt máy chủ.

### Tài khoản demo

| Vai trò | Email | Mật khẩu |
| --- | --- | --- |
| Quản trị | `admin@sportevent.vn` | `Admin@123` |
| Chủ sân | `owner@sportevent.vn` | `Owner@123` |
| Ban tổ chức | `organizer@sportevent.vn` | `Organizer@123` |
| Khách hàng | `customer@sportevent.vn` | `Customer@123` |

Các mật khẩu này chỉ dùng để trình diễn.

## Chế độ phát triển giao diện

Khi cần Vite hot reload, chạy backend và giao diện riêng. Người dùng vẫn mở giao diện ở cổng `8080`; backend dev dùng cổng `8081` để tránh hai máy chủ cùng chiếm một cổng:

Terminal 1, tại thư mục dự án:

```powershell
.\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=h2,dev"
```

Terminal 2:

```powershell
cd frontend
npm install
npm run dev
```

Mở **http://localhost:8080**. Vite chuyển tiếp `/api` tới Spring Boot ở cổng `8081`.

## Dùng MySQL lưu dữ liệu lâu dài

1. Mở MySQL Workbench, kết nối tới MySQL 8, mở file [database/datn_sport_event_083.sql](database/datn_sport_event_083.sql) và chạy script để tạo schema/bảng `datn_sport_event_083`.
2. Chạy `.\run-mysql.ps1` từ thư mục dự án. Script sẽ hỏi tài khoản MySQL và có tùy chọn nạp tài khoản/dữ liệu mẫu; ứng dụng mở tại **http://localhost:8080** và dùng đúng schema vừa tạo. Làm mới Schemas trong Workbench để xem dữ liệu.
3. Nếu muốn tự chạy lệnh, đặt thông tin kết nối rồi bật profile `mysql`:

```powershell
$env:DB_URL = "jdbc:mysql://127.0.0.1:3306/datn_sport_event_083?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=Asia/Ho_Chi_Minh&characterEncoding=UTF-8"
$env:DB_USERNAME = "root"
$env:DB_PASSWORD = "mat-khau-mysql"
.\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=mysql"
```

Không đưa khóa AI vào mã nguồn hoặc giao diện. Lấy khóa trong [Google AI Studio](https://aistudio.google.com/apikey), rồi đặt trong PowerShell trước khi chạy demo:

```powershell
$env:GEMINI_API_KEY = "khóa-của-bạn"
.\run-demo.ps1
```

Chatbot gọi Gemini 3.8 Flash qua backend; khóa không bắt buộc vì trợ lý nội bộ vẫn trả lời khi Gemini chưa cấu hình hoặc không phản hồi. Giao diện phân biệt Gemini đã cấu hình với lần trả lời thực sự đến từ Gemini, và hiển thị khi dùng trợ lý dự phòng. Khi khách đăng nhập, trang chủ có thể xin quyền GPS; nếu được cho phép, ứng dụng dùng vị trí phiên đó để sắp xếp sân đã duyệt có tọa độ theo khoảng cách và tạo chỉ đường Google Maps.

Trong IDE, backend mặc định dùng cổng **8081** để không tranh cổng **8080** với Vite. Bản đóng gói chạy qua `run-demo.ps1` hoặc `run-mysql.ps1` vẫn mở toàn bộ ứng dụng tại cổng **8080**.

## Dựng thủ công

```powershell
cd frontend
npm install
npm run build
cd ..
.\mvnw.cmd -DskipTests package
java -jar target/DANTsportevent083-0.0.1-SNAPSHOT.jar --server.port=8080
```
