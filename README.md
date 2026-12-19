# SportEvent083

Ứng dụng quản lý sân thể thao, đặt lịch, giải đấu, cửa hàng tại sân và trang quản trị. Ứng dụng dùng React/Vite, Spring Boot và MySQL (xem, sửa dữ liệu bằng MySQL Workbench); có thể mở toàn bộ ứng dụng tại **http://localhost:8080**.

## Chạy bản demo một cổng

Cần cài Java 21, Node.js 20+, npm và MySQL 8. Trước tiên tạo database bằng MySQL Workbench (mục "Cơ sở dữ liệu MySQL" bên dưới), rồi từ thư mục dự án chạy:

```powershell
.\run-demo.ps1
```

Script cài thư viện frontend khi cần, dựng giao diện, đóng gói backend cùng giao diện và khởi động máy chủ. Mở **http://localhost:8080**. Dừng máy chủ bằng `Ctrl+C`.

Mọi dữ liệu (tài khoản theo vai trò, sân, lịch đặt, giải đấu, đội, đánh giá, hàng mẫu) lấy từ MySQL, đúng như thấy trong Workbench; ứng dụng không tự tạo dữ liệu. Dữ liệu trong script là **dữ liệu minh họa**, không phải giá hay lịch thi đấu thật.

## Vai trò và cách vận hành

| Vai trò | Làm gì |
| --- | --- |
| Khách hàng | Mọi tài khoản đăng ký mới đều là khách hàng. Khách tìm sân theo môn, khu vực, tiện ích (Wifi, bãi giữ xe…) và GPS. Trang sân ghi rõ loại sân, mặt sân, tiện ích và chính sách hủy. Khách đặt lẻ hoặc đặt cố định hằng tuần (4 hoặc 8 tuần), "Đặt lại" một lịch cũ, thanh toán chuyển khoản hoặc tại sân. Khung giờ còn trống được **xác nhận ngay khi đặt**; trang sân tự cập nhật lịch trống mỗi 15 giây và máy chủ khóa theo từng sân nên hai khách không thể đặt trùng một ca. Khách tự hủy được trước giờ chơi 3 tiếng, hoặc trong 15 phút sau khi đặt nếu đặt nhầm. Nút mũi tên cạnh nút "Đặt sân" mở bản đồ Google Maps tới sân và chỉ đường. Khi tới sân, khách mở **mã QR check-in** của lịch đặt để chủ sân quét. Sau khi lịch hoàn tất, khách đánh giá sân. Khách đăng ký đội dự giải, tích điểm và đổi voucher. Khách gửi khiếu nại về lịch đặt, đơn hàng, sân, giải đấu hay đánh giá, và theo dõi kết quả xử lý ở tab "Khiếu nại". |
| Chủ sân | Được admin cấp quyền qua yêu cầu "Trở thành đối tác". Chủ sân làm việc trong **Kênh chủ sân** (`/owner/*`), tách hẳn khỏi trang của khách, và chỉ thấy sân của mình. Ở đó chủ sân: xem sân nào đang có khách, sân nào trống theo thời gian thực; xem **lịch đặt dạng tháng** (ngày nào kín sân, khung giờ nào đã có khách, giờ nào còn trống) và bấm vào từng ca để thu tiền, hoàn tất hoặc hủy lịch. Chủ sân không phải duyệt từng lịch: lịch mới hiện ở mục "Lịch mới đặt" (kênh chủ sân tự làm mới mỗi 30 giây), nếu sân có sự cố thì hủy kèm lý do và khách nhận thông báo ngay. Khi thêm sân, chủ sân **ghim vị trí trên bản đồ** (tìm theo địa chỉ, dùng GPS tại sân hoặc kéo ghim), không cần nhập kinh độ/vĩ độ; sân không có vị trí sẽ không lưu được. Ảnh sân, món ăn, đồ dùng chọn từ **kho ảnh**: mỗi tài khoản có kho riêng để tải ảnh từ máy lên (JPG/PNG/WEBP/GIF, tối đa 5 MB, chọn nhiều ảnh một lúc), xóa khi không cần và chọn lại ở bất kỳ form nào; kèm bộ ảnh mẫu theo môn, đồ uống, đồ ăn, dụng cụ. Hồ sơ kinh doanh chỉ cần tên cơ sở và địa chỉ (không cần mã số thuế). Mục **Quầy hàng** liệt kê món của mọi sân để thêm, sửa giá/tồn kho hoặc xóa. Ở quầy, chủ sân **check-in khách thủ công một chạm**: tìm tên, số điện thoại hoặc mã lịch trong danh sách khách hôm nay rồi bấm "Khách đã đến" (hoặc "Đã đến · thu tiền"); quét mã QR qua camera là cách phụ. Check-in mở từ 60 phút trước giờ chơi đến hết giờ; bấm nhầm thì "Hủy check-in" trong ngày. Danh sách lọc theo cần check-in, đã đến, vắng mặt. Mỗi sân có trang riêng để chỉnh giá gốc, khung giờ, giá theo giờ/cuối tuần và quầy hàng bán tại sân. Trang doanh thu xem theo ngày, tháng, năm (cột tiền sân + tiền quầy, chế độ lũy kế, so với cùng kỳ), kèm giờ đông khách, khách quen, mặt hàng bán chạy và xuất Excel. Chủ sân **tạm khóa** một khung giờ hoặc cả ngày để bảo trì (khách không đặt được). Chủ sân khai báo loại sân, mặt sân, tiện ích và chính sách hủy. Chủ sân duyệt hoặc từ chối yêu cầu **thuê sân tổ chức giải** của ban tổ chức với giá thỏa thuận; khi duyệt, hệ thống tự tạo lịch đặt. Chủ sân **trả lời đánh giá** và xem các phản ánh liên quan đến sân của mình. Sân mới hiển thị ngay. Chủ sân không đặt sân hay mua hàng; trang sân chỉ mở ở chế độ xem trước. |
| Ban tổ chức | Được admin cấp quyền như chủ sân. Ban tổ chức tạo giải và giải mở đăng ký ngay. Ban tổ chức duyệt đội, theo dõi đội đã hoặc chưa đóng lệ phí và số thành viên mỗi đội, rồi xếp lịch và nhập kết quả. Ban tổ chức gửi yêu cầu thuê sân cho từng trận tới chủ sân. Ban tổ chức công bố **tổng kết giải**: vô địch, á quân, hạng ba, vua phá lưới và cầu thủ xuất sắc. Bục vinh quang hiện trên trang giải và đội tham gia được thông báo. Ban tổ chức không có cửa hàng. |
| Quản trị | Admin duyệt yêu cầu đối tác, quản lý tài khoản (đổi vai trò, khóa, xác minh) và theo dõi thống kê và nhật ký. Ở **bàn khiếu nại**, admin tiếp nhận, giải quyết hoặc từ chối khiếu nại, kèm nội dung phản hồi. Ở tab **Thanh toán**, admin đối soát tiền sân và đơn hàng theo tháng và phương thức, rồi xuất CSV. Admin **kiểm duyệt sau**: tạm ẩn sân vi phạm (chủ sân sửa xong thì sân chờ duyệt lại), hủy giải vi phạm, ẩn đánh giá spam hoặc quảng cáo. Mọi thao tác đều có lý do, được gửi thông báo cho người liên quan và được ghi nhật ký. |

## Giá, điểm thưởng và voucher

- Giá được tính ở máy chủ khi đặt sân: giá gốc, cộng hoặc trừ theo quy tắc khung giờ hay cuối tuần của chủ sân, rồi trừ voucher. Bảng giá chi tiết hiện trước khi xác nhận.
- Mỗi lịch hoàn tất được cộng điểm. Khách dùng điểm đổi voucher và lên hạng thành viên theo điểm tích lũy.
- Lịch đặt được xác nhận ngay, trừ sân yêu cầu đặt cọc (xem mục bên dưới). Lịch "chờ xác nhận" quá hạn giữ chỗ hoặc đã quá giờ chơi sẽ tự hủy (máy chủ kiểm tra mỗi phút).
- Cổng thanh toán trực tuyến (VNPAY/MoMo) **chưa được cấu hình**. Ứng dụng nhận chuyển khoản VietQR và thanh toán tại sân.

## Sân con, đặt cọc VietQR và ghép kèo

- **Sân con:** mỗi cơ sở khai báo danh sách sân con (Sân 1, Sân 2… tối đa 20). Mỗi khung giờ bán riêng từng sân con; trang sân hiện "Còn x/y sân", khách chọn sân con hoặc để hệ thống tự xếp sân trống. Lịch chủ sân vẽ từng sân con theo hàng và cho khóa bảo trì riêng một sân con. Không bỏ được sân con đang có lịch sắp tới.
- **Liên hệ:** mỗi sân có số điện thoại riêng (mặc định lấy số của chủ sân), hiện nút Gọi và Zalo ở trang sân và trong lịch đặt của khách. Hotline, email, Zalo, địa chỉ của nền tảng đặt bằng biến môi trường `CONTACT_HOTLINE`, `CONTACT_EMAIL`, `CONTACT_ZALO`, `CONTACT_ADDRESS` và hiện ở chân trang.
- **Đặt cọc VietQR:** chủ sân khai báo tài khoản ngân hàng ở *Hồ sơ kinh doanh* rồi chọn mức cọc cho từng sân (20/30/50/100%). Khi khách đặt sân có cọc, lịch được **giữ chỗ 10 phút** (`BOOKING_HOLD_MINUTES`). Máy chủ tạo mã VietQR theo chuẩn EMVCo với số tiền và nội dung `SE083 <mã lịch>`; tiền vào **thẳng tài khoản chủ sân**, nền tảng không giữ tiền. Khách bấm "Tôi đã chuyển khoản", chủ sân kiểm tra tài khoản rồi bấm "Đã nhận cọc" (hoặc "Chưa nhận tiền" để hủy). Báo đã chuyển không tự xác nhận lịch. Hết hạn giữ chỗ mà chưa báo chuyển thì lịch tự hủy (máy chủ kiểm tra mỗi phút). Lịch cố định hằng tuần chuyển cọc một lần cho cả chuỗi. Hủy lịch đã trả tiền thì lịch chuyển sang "Chờ hoàn tiền" cho tới khi chủ sân bấm "Đã hoàn". Số tài khoản chỉ hiện với khách của lịch đó, chủ sân và admin. Khi check-in, quầy chỉ thu phần còn lại.
- **Ghép kèo** (`/ghep-keo`): có hai cách mở kèo.
  - **Cáp kèo trước, đặt sân sau:** chọn môn, sân muốn chơi (hoặc chỉ khu vực), ngày và khung giờ. Đủ người thì bấm "Đặt sân cho kèo"; trang sân mở sẵn ngày giờ của kèo, đặt xong lịch tự "chốt" vào kèo và mọi người được báo. Cũng có thể chốt một lịch đã đặt sẵn.
  - **Đăng kèo từ lịch đã đặt:** dùng khi đã có lịch.
  - Người khác lọc theo môn, khu vực hoặc "gần tôi" rồi xin vào kèo; chủ kèo duyệt và có thể sửa kèo. Ngày, giờ và sân chỉ sửa được khi chưa chốt sân. Số điện thoại chỉ hiện giữa chủ kèo và người đã được nhận.
  - Lịch sân bị hủy thì kèo vẫn giữ, quay về "chưa chốt sân", và mọi người được báo. Trang sân có mục "Kèo đang tìm người tại sân này".
- **Ghi chú & lý do:** khách xem và sửa ghi chú cho sân khi lịch còn hiệu lực; chủ sân thấy ghi chú ở danh sách lịch, lưới lịch và trang check-in, và nhận thông báo khi khách đổi. Mọi ô lý do (hủy lịch, từ chối, ẩn đánh giá, kết quả khiếu nại...) đều nhập tự do; các nút gợi ý chỉ điền nhanh.
- **Trao đổi trong khiếu nại:** người khiếu nại, đối tác liên quan (chủ sân/BTC) và quản trị viên nhắn qua lại ngay trong khiếu nại (bảng `complaint_messages`). Khiếu nại đã đóng thì chỉ quản trị viên nhắn tiếp được.
- **Email và đăng nhập Google** (không bắt buộc): đặt `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD` (Gmail dùng mật khẩu ứng dụng) để gửi mã quên mật khẩu và email xác nhận lịch. Đặt `GOOGLE_CLIENT_ID` (OAuth Client ID loại *Web*, thêm `http://localhost:8080` vào Authorized JavaScript origins) để hiện nút "Tiếp tục với Google". Máy chủ kiểm tra ID token với Google. Tài khoản Google mới là khách hàng và nhận voucher chào mừng. Thiếu các biến này thì ứng dụng vẫn chạy và ẩn tính năng tương ứng.

```powershell
$env:CONTACT_HOTLINE = "1900xxxx"; $env:CONTACT_EMAIL = "hotro@ten-mien.vn"
$env:MAIL_HOST = "smtp.gmail.com"; $env:MAIL_PORT = "587"; $env:MAIL_USERNAME = "ban@gmail.com"; $env:MAIL_PASSWORD = "mat-khau-ung-dung"
$env:GOOGLE_CLIENT_ID = "xxxx.apps.googleusercontent.com"
.\run-demo.ps1
```

## Ngoài phạm vi bản này

- **Một tài khoản nhiều vai trò:** mỗi tài khoản có một vai trò. Chủ sân và ban tổ chức dùng kênh riêng để giao diện gọn và dữ liệu tách bạch.
- **Chat trực tiếp:** liên lạc qua thông báo, ghi chú lịch đặt và khiếu nại; chưa có nhắn tin thời gian thực.
- **Tài khoản nhân viên của chủ sân, cổng thanh toán trực tuyến:** cần thêm hạ tầng như phân quyền con và hợp đồng với cổng thanh toán.
- **Tự đối soát chuyển khoản:** cần API biến động số dư của ngân hàng (hoặc dịch vụ như Casso/SePay). Hiện chủ sân xác nhận tiền cọc bằng tay.

## Kiểm thử

```powershell
.\mvnw.cmd test
```

Bài kiểm thử tích hợp chạy qua đăng ký, cấp quyền đối tác, thêm và ẩn rồi duyệt lại sân, tạo giải, đặt sân và thanh toán. Kiểm thử tự động chạy trên database H2 tạm trong bộ nhớ (chỉ dùng khi test, không đụng tới MySQL). JVM chạy test được giới hạn 448 MB heap (cấu hình trong `pom.xml`) để chạy được cả trên máy ít RAM.

### Tài khoản demo

| Vai trò | Email | Mật khẩu |
| --- | --- | --- |
| Quản trị | `admin@sportevent.vn` | `Admin@123` |
| Chủ sân (5 sân TP. HCM) | `owner@sportevent.vn` | `Owner@123` |
| Chủ sân thứ hai (8 sân Hà Nội, Đà Nẵng) | `owner2@sportevent.vn` | `Owner@123` |
| Ban tổ chức | `organizer@sportevent.vn` | `Organizer@123` |
| Khách hàng | `customer@sportevent.vn` | `Customer@123` |

Các mật khẩu này chỉ dùng để trình diễn.

## Chế độ phát triển giao diện

Khi cần Vite hot reload, chạy backend và giao diện riêng. Người dùng vẫn mở giao diện ở cổng `8080`; backend dev dùng cổng `8081` để tránh hai máy chủ cùng chiếm một cổng:

Terminal 1, tại thư mục dự án:

```powershell
.\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=dev"
```

Terminal 2:

```powershell
cd frontend
npm install
npm run dev
```

Mở **http://localhost:8080**. Vite chuyển tiếp `/api` tới Spring Boot ở cổng `8081`.

## Cơ sở dữ liệu MySQL

1. Mở MySQL Workbench, kết nối tới MySQL 8, mở file [database/datn_sport_event_083.sql](database/datn_sport_event_083.sql) và chạy script. Script tạo schema `datn_sport_event_083`, xóa rồi tạo lại đủ 30 bảng theo đúng entity của ứng dụng (kèm 52 khóa ngoại), sau đó nạp dữ liệu minh họa (tài khoản demo ở trên, sân, lịch đặt, giải đấu, đơn hàng, khiếu nại…). Dữ liệu cũ trong các bảng này sẽ mất, nên hãy sao lưu trước nếu cần. Cuối script có câu truy vấn đếm số dòng từng bảng để kiểm tra. Muốn xóa hẳn database cũ (kể cả bảng thừa của phiên bản trước) rồi tạo lại từ đầu thì bỏ dấu `--` ở dòng `DROP DATABASE` gần đầu file trước khi chạy.
2. Script cũng tạo tài khoản MySQL riêng cho ứng dụng: `sportevent083`, **không mật khẩu**, chỉ đăng nhập được từ chính máy này và chỉ có quyền trên schema `datn_sport_event_083`. Ứng dụng kết nối bằng tài khoản này (`127.0.0.1:3306`, cấu hình trong `backend/src/main/resources/application.properties`), nên không cần mật khẩu root.
3. Chạy ứng dụng trong IntelliJ, hoặc chạy `.\run-mysql.ps1` (hoặc `.\run-demo.ps1`) từ thư mục dự án. Ứng dụng mở tại **http://localhost:8080** và đọc, ghi đúng schema vừa tạo. Làm mới Schemas trong Workbench để thấy dữ liệu mới.

Không đưa khóa AI vào mã nguồn hoặc giao diện. Lấy khóa trong [Google AI Studio](https://aistudio.google.com/apikey), rồi đặt trong PowerShell trước khi chạy demo:

```powershell
$env:GEMINI_API_KEY = "khóa-của-bạn"
.\run-demo.ps1
```

Chatbot gọi Gemini 3.8 Flash qua backend; khóa không bắt buộc vì trợ lý nội bộ vẫn trả lời khi Gemini chưa cấu hình hoặc không phản hồi. Giao diện phân biệt Gemini đã cấu hình với lần trả lời thực sự đến từ Gemini, và hiển thị khi dùng trợ lý dự phòng. Trợ lý Bé 2 chỉ trả lời về thể thao và dịch vụ SportEvent (tìm/đặt sân, giá theo khung giờ, hủy lịch, check-in, điểm thưởng, giải đấu, cửa hàng, trở thành đối tác) và từ chối lịch sự câu hỏi ngoài chủ đề. Gợi ý sân lấy từ dữ liệu thật theo môn, tỉnh thành, mức giá (ví dụ "sân bóng đá ở Đà Nẵng dưới 300k") và theo khoảng cách nếu khách đã chia sẻ vị trí, kèm đường dẫn bấm thẳng tới trang sân.

Trang tìm sân và trang chủ **tự lấy vị trí** khi mở (trình duyệt hỏi một lần mỗi phiên): có vị trí thì sân tự xếp gần nhất kèm khoảng cách và trang chủ hiện "Sân gần vị trí của bạn", không cần bấm "Gần tôi". Khách chặn quyền vị trí thì trang vẫn dùng bình thường.

Ảnh tải lên lưu trong thư mục `uploads/images` (đổi bằng biến môi trường `UPLOAD_DIR`), thư mục này không đưa lên git.

Ngoài các sân minh họa, dữ liệu mẫu có 124 sân có thật lấy từ OpenStreetMap ở 27 tỉnh thành: TP. Hồ Chí Minh, Hà Nội và Đà Nẵng mỗi môn tối đa 4 sân gần trung tâm; các tỉnh thành khác tối đa 5 sân gần trung tâm (file `backend/src/main/resources/seed/real-venues.json`, đã có sẵn trong file SQL). Bộ lọc "Tỉnh thành" ở trang tìm sân liệt kê đủ 34 tỉnh thành (theo sắp xếp từ 07/2025), tỉnh chưa có sân hiện mờ; form thêm sân của chủ sân và quản trị chọn tỉnh từ cùng danh sách này. Tên, địa chỉ và tọa độ là dữ liệu thật (© OpenStreetMap contributors). Giá và khung giờ là dữ liệu demo, chưa được cơ sở xác nhận. Các sân này thuộc tài khoản chủ sân `doitac@sportevent.vn` / `Owner@123`. Bản đồ dùng Google Maps nhúng và OpenStreetMap/Leaflet cho phần ghim vị trí, nên không cần khóa API bản đồ.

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
