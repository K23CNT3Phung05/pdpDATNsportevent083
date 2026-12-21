-- ============================================================================
-- CƠ SỞ DỮ LIỆU SPORTEVENT 083
-- Hệ thống đặt sân, tổ chức giải đấu và cửa hàng thể thao
-- Hệ quản trị: MySQL 8.0+ (utf8mb4)
-- Sinh từ các entity JPA của ứng dụng ngày 06/12/2026: 29 bảng, 572 dòng dữ liệu mẫu.
-- Cập nhật 07/12/2026: sân con, số liên hệ sân, đặt cọc VietQR / hoàn tiền, đăng nhập Google, ghép kèo
--   (cáp kèo trước rồi đặt sân sau), trao đổi trong khiếu nại. Tổng cộng 30 bảng.
-- Cập nhật 10/12/2026: món tại quầy mang tới đúng sân con (cột mới của shop_orders), nhật ký lịch đặt
--   (booking_logs), phiếu kho (stock_movements). Tổng cộng 32 bảng.
-- Cập nhật 18/12/2026: gộp password_reset_tokens vào user_tokens (cột purpose) và gộp booking_logs,
--   admin_logs thành activity_logs (cột log_type); thêm khóa ngoại. Tổng cộng 30 bảng.
-- Cập nhật 19/12/2026: voucher SportEvent do nền tảng chi trả: venues.accepts_platform_vouchers (chủ sân
--   tự chọn tham gia), bookings.voucher_settled_at (ngày SportEvent đã chuyển tiền bù voucher cho chủ sân).
-- Cập nhật 21/12/2026: phí nền tảng và đối soát hằng tháng (platform_settings, monthly_settlements),
--   chiến dịch voucher khuyến mãi (voucher_campaigns, user_vouchers.campaign_id), giao hàng tính phí theo
--   khoảng cách (shop_orders: tọa độ nhận, khoảng cách, phí giao, đơn vị vận chuyển, mã vận đơn). Tổng cộng 33 bảng.
-- ============================================================================
--
-- CÁCH DÙNG
--   MySQL Workbench: File > Open SQL Script > chọn file này > Execute (biểu tượng tia sét).
--   Dòng lệnh: mysql -u root -p < database/datn_sport_event_083.sql
--   Sau đó chạy ứng dụng với profile mysql (xem README, mục "Dùng MySQL lưu dữ liệu lâu dài").
--
-- LƯU Ý
--   * Script XÓA rồi TẠO LẠI toàn bộ bảng của schema datn_sport_event_083.
--     Dữ liệu đang có trong các bảng đó sẽ mất. Hãy sao lưu trước nếu cần.
--   * Muốn xóa hẳn database cũ (kể cả bảng thừa của phiên bản trước) thì bỏ dấu "--"
--     ở dòng DROP DATABASE ngay bên dưới phần chú thích này trước khi chạy.
--   * Cấu trúc bảng khớp đúng với entity, nên khi ứng dụng chạy với
--     spring.jpa.hibernate.ddl-auto=update sẽ không phải sửa thêm gì.
--   * Các bảng liên kết với nhau qua cột *_id (ghi ở chú thích từng bảng).
--     Cuối script tạo 54 FOREIGN KEY cho các cột này (trừ activity_logs.actor_id) (ON DELETE RESTRICT; riêng
--     matches.team1_id/team2_id là ON DELETE SET NULL vì trận đấu lưu sẵn tên đội).
--   * Ứng dụng KHÔNG tự tạo dữ liệu: mọi tài khoản, sân, lịch đặt... đều lấy từ script này.
--     Sân con (venues.court_names) được chia theo môn ở cuối phần nạp dữ liệu.
--   * Không có tài khoản ngân hàng mẫu, nên sân mẫu đều "thu tại sân". Chủ sân tự khai báo
--     tài khoản nhận cọc ở Hồ sơ kinh doanh rồi bật mức cọc cho từng sân.
--   * Khách hàng, lịch đặt, đơn hàng, giải đấu và các sân "minh họa" là dữ liệu giả lập.
--     Các sân thuộc tài khoản doitac@sportevent.vn là sân CÓ THẬT lấy từ OpenStreetMap
--     (tên, địa chỉ, tọa độ thật; giá và khung giờ là dữ liệu demo).
--     Lịch đặt được tạo quanh ngày 06/12/2026.
--
-- TÀI KHOẢN DEMO (mật khẩu chỉ dùng để trình diễn)
--   Quản trị        admin@sportevent.vn       Admin@123
--   Chủ sân         owner@sportevent.vn       Owner@123
--   Chủ sân thứ hai owner2@sportevent.vn      Owner@123
--   Chủ sân thật    doitac@sportevent.vn      Owner@123
--   Ban tổ chức     organizer@sportevent.vn   Organizer@123
--   Khách hàng      customer@sportevent.vn    Customer@123
-- ============================================================================

-- DROP DATABASE IF EXISTS datn_sport_event_083;
CREATE DATABASE IF NOT EXISTS datn_sport_event_083
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

-- Tài khoản MySQL riêng cho ứng dụng (khớp application.properties): không mật khẩu,
-- chỉ đăng nhập được từ chính máy này và chỉ có quyền trên schema datn_sport_event_083.
CREATE USER IF NOT EXISTS 'sportevent083'@'localhost' IDENTIFIED BY '';
CREATE USER IF NOT EXISTS 'sportevent083'@'127.0.0.1' IDENTIFIED BY '';
ALTER USER 'sportevent083'@'localhost' IDENTIFIED BY '';
ALTER USER 'sportevent083'@'127.0.0.1' IDENTIFIED BY '';
GRANT ALL PRIVILEGES ON datn_sport_event_083.* TO 'sportevent083'@'localhost';
GRANT ALL PRIVILEGES ON datn_sport_event_083.* TO 'sportevent083'@'127.0.0.1';
FLUSH PRIVILEGES;

USE datn_sport_event_083;

SET NAMES utf8mb4;
SET @OLD_FOREIGN_KEY_CHECKS = @@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS = 0;
SET @OLD_UNIQUE_CHECKS = @@UNIQUE_CHECKS, UNIQUE_CHECKS = 0;
SET @OLD_SQL_MODE = @@SQL_MODE, SQL_MODE = 'NO_AUTO_VALUE_ON_ZERO';

-- ----------------------------------------------------------------------------
-- XÓA BẢNG CŨ
-- ----------------------------------------------------------------------------
DROP TABLE IF EXISTS `users`;
DROP TABLE IF EXISTS `user_tokens`;
DROP TABLE IF EXISTS `password_reset_tokens`;  -- bảng cũ, đã gộp vào user_tokens
DROP TABLE IF EXISTS `role_requests`;
DROP TABLE IF EXISTS `sports`;
DROP TABLE IF EXISTS `venues`;
DROP TABLE IF EXISTS `price_rules`;
DROP TABLE IF EXISTS `venue_blocks`;
DROP TABLE IF EXISTS `venue_favorites`;
DROP TABLE IF EXISTS `venue_reviews`;
DROP TABLE IF EXISTS `venue_rental_requests`;
DROP TABLE IF EXISTS `bookings`;
DROP TABLE IF EXISTS `payments`;
DROP TABLE IF EXISTS `point_transactions`;
DROP TABLE IF EXISTS `user_vouchers`;
DROP TABLE IF EXISTS `tournaments`;
DROP TABLE IF EXISTS `tournament_registrations`;
DROP TABLE IF EXISTS `teams`;
DROP TABLE IF EXISTS `matches`;
DROP TABLE IF EXISTS `products`;
DROP TABLE IF EXISTS `shop_orders`;
DROP TABLE IF EXISTS `user_notifications`;
DROP TABLE IF EXISTS `complaints`;
DROP TABLE IF EXISTS `news_articles`;
DROP TABLE IF EXISTS `activity_logs`;
DROP TABLE IF EXISTS `admin_logs`;      -- bảng cũ, đã gộp vào activity_logs
DROP TABLE IF EXISTS `ai_logs`;
DROP TABLE IF EXISTS `media_images`;
DROP TABLE IF EXISTS `pickup_games`;
DROP TABLE IF EXISTS `pickup_members`;
DROP TABLE IF EXISTS `complaint_messages`;
DROP TABLE IF EXISTS `booking_logs`;    -- bảng cũ, đã gộp vào activity_logs
DROP TABLE IF EXISTS `stock_movements`;
DROP TABLE IF EXISTS `platform_settings`;
DROP TABLE IF EXISTS `monthly_settlements`;
DROP TABLE IF EXISTS `voucher_campaigns`;

-- ============================================================================
-- PHẦN 1. CẤU TRÚC BẢNG
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. TÀI KHOẢN VÀ PHÂN QUYỀN
-- ----------------------------------------------------------------------------

-- 1. users: Người dùng. Vai trò CUSTOMER, OWNER (chủ sân), ORGANIZER (ban tổ chức) hoặc ADMIN. Mật khẩu lưu dạng băm BCrypt.
--    bank_*: tài khoản nhận cọc VietQR của chủ sân (chỉ khách đặt lịch cần cọc mới thấy).
--    google_id: mã tài khoản Google khi đăng nhập bằng Google.
create table users (
    id bigint not null auto_increment,
    bank_account_name varchar(100),
    bank_account_no varchar(30),
    bank_bin varchar(10),
    business_address varchar(255),
    business_name varchar(150),
    created_at datetime(6) not null,
    email varchar(150) not null,
    full_name varchar(100) not null,
    google_id varchar(64),
    owner_verification_note varchar(500),
    owner_verification_status enum ('NOT_SUBMITTED','PENDING','VERIFIED','REJECTED'),
    password_hash varchar(255) not null,
    phone varchar(20),
    role enum ('CUSTOMER','OWNER','ORGANIZER','ADMIN') not null,
    status enum ('PENDING','ACTIVE','LOCKED','REJECTED') not null,
    tax_code varchar(30),
    updated_at datetime(6) not null,
    primary key (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
alter table users
   add constraint uk_users_email unique (email);
alter table users
   add constraint uk_users_phone unique (phone);

-- 2. user_tokens: Mã cấp cho người dùng, phân loại theo cột purpose:
--    LOGIN = phiên đăng nhập (token, is_revoked: đăng xuất đặt is_revoked = 1 để vô hiệu token);
--    PASSWORD_RESET = mã đặt lại mật khẩu (code_hash là bản băm, attempts giới hạn số lần thử, used).
--    Liên kết: user_id -> users.id
create table user_tokens (
    id bigint not null auto_increment,
    purpose varchar(20) not null,
    created_at datetime(6) not null,
    expires_at datetime(6) not null,
    is_revoked bit,
    token varchar(255),
    user_id bigint not null,
    code_hash varchar(255),
    attempts integer,
    used bit,
    primary key (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
alter table user_tokens
   add constraint UK_fvl6k04x11pern525noiw5k6v unique (token);
create index idx_user_tokens_user
   on user_tokens (user_id);

-- 3. role_requests: Yêu cầu trở thành chủ sân hoặc ban tổ chức. Admin duyệt hoặc từ chối kèm ghi chú.
--    Liên kết: reviewed_by -> users.id, user_id -> users.id
create table role_requests (
    id bigint not null auto_increment,
    admin_note varchar(500),
    contact_phone varchar(20),
    created_at datetime(6) not null,
    organization_address varchar(255),
    organization_name varchar(150),
    reason varchar(1000),
    requested_role enum ('CUSTOMER','OWNER','ORGANIZER','ADMIN') not null,
    reviewed_at datetime(6),
    reviewed_by bigint,
    status enum ('PENDING','APPROVED','REJECTED','CANCELLED') not null,
    tax_code varchar(30),
    user_id bigint not null,
    primary key (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
create index idx_role_request_user
   on role_requests (user_id);

-- ----------------------------------------------------------------------------
-- 2. DANH MỤC
-- ----------------------------------------------------------------------------

-- 4. sports: Môn thể thao dùng để lọc sân và giải đấu.
create table sports (
    id bigint not null auto_increment,
    description TEXT,
    name varchar(100) not null,
    slug varchar(50),
    sort_order integer,
    primary key (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
alter table sports
   add constraint UK_tj61or3k005spbrx0lgjpwtde unique (name);

-- ----------------------------------------------------------------------------
-- 3. SÂN THỂ THAO
-- ----------------------------------------------------------------------------

-- 5. venues: Sân của chủ sân: giá gốc mỗi giờ, khung giờ nhận đặt, tọa độ GPS, loại sân, mặt sân, tiện ích, chính sách hủy. Hiển thị ngay khi tạo; admin có thể tạm ẩn sân vi phạm.
--    court_names: các sân con, cách nhau dấu phẩy (mỗi khung giờ bán riêng từng sân con).
--    contact_phone: số gọi/Zalo của sân. deposit_percent: % cọc giữ chỗ qua VietQR (0 = thu tại sân).
--    Liên kết: owner_id -> users.id
create table venues (
    id bigint not null auto_increment,
    accepts_platform_vouchers boolean,
    active boolean default true not null,
    address varchar(255) not null,
    amenities varchar(500),
    badge varchar(50),
    cancellation_policy varchar(500),
    contact_phone varchar(20),
    court_names varchar(500),
    court_type varchar(80),
    created_at datetime(6) not null,
    deposit_percent integer,
    description TEXT,
    image_url varchar(500),
    latitude double,
    longitude double,
    name varchar(150) not null,
    owner_id bigint not null,
    price_per_hour double not null,
    province_name varchar(100),
    rating double,
    rejection_reason varchar(500),
    review_count integer,
    time_slots varchar(500),
    sport_key varchar(50),
    sport_name varchar(100),
    status enum ('PENDING','APPROVED','REJECTED') not null,
    surface varchar(80),
    updated_at datetime(6) not null,
    primary key (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. price_rules: Quy tắc giá theo khung giờ hoặc cuối tuần (percent âm là giảm giá, dương là phụ thu).
--    Liên kết: venue_id -> venues.id
create table price_rules (
    id bigint not null auto_increment,
    active boolean default true not null,
    created_at datetime(6) not null,
    days_of_week varchar(20),
    end_time time(6),
    name varchar(100) not null,
    percent integer not null,
    start_time time(6),
    venue_id bigint not null,
    primary key (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. venue_blocks: Khung giờ chủ sân tạm khóa để bảo trì (time_slot = ALL là khóa cả ngày; court_no NULL là khóa mọi sân con).
--    Liên kết: venue_id -> venues.id
create table venue_blocks (
    id bigint not null auto_increment,
    block_date date not null,
    court_no integer,
    created_at datetime(6) not null,
    reason varchar(200),
    time_slot varchar(40) not null,
    venue_id bigint not null,
    primary key (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
create index idx_venue_blocks_venue_date
   on venue_blocks (venue_id, block_date);

-- 8. venue_favorites: Sân yêu thích của khách.
--    Liên kết: user_id -> users.id, venue_id -> venues.id
create table venue_favorites (
    id bigint not null auto_increment,
    created_at datetime(6) not null,
    user_id bigint not null,
    venue_id bigint not null,
    primary key (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
create index idx_venue_favorites_user
   on venue_favorites (user_id, created_at);
alter table venue_favorites
   add constraint uk_venue_favorite_user_venue unique (user_id, venue_id);

-- 9. venue_reviews: Đánh giá sau khi lịch đặt hoàn tất (mỗi lịch một đánh giá), kèm câu trả lời của chủ sân; admin có thể ẩn đánh giá vi phạm.
--    Liên kết: booking_id -> bookings.id, user_id -> users.id, venue_id -> venues.id
create table venue_reviews (
    id bigint not null auto_increment,
    booking_id bigint not null,
    comment varchar(1000),
    created_at datetime(6) not null,
    hidden boolean default false,
    hidden_reason varchar(255),
    owner_replied_at datetime(6),
    owner_reply varchar(1000),
    rating integer not null,
    updated_at datetime(6) not null,
    user_id bigint not null,
    venue_id bigint not null,
    primary key (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
create index idx_venue_reviews_venue_created
   on venue_reviews (venue_id, created_at);
alter table venue_reviews
   add constraint uk_venue_review_booking unique (booking_id);

-- 10. venue_rental_requests: Ban tổ chức xin thuê sân cho trận đấu. Khi chủ sân duyệt, hệ thống tạo lịch đặt (booking_id).
--    Liên kết: booking_id -> bookings.id, organizer_id -> users.id, tournament_id -> tournaments.id, venue_id -> venues.id
create table venue_rental_requests (
    id bigint not null auto_increment,
    agreed_price double,
    booking_id bigint,
    created_at datetime(6) not null,
    decided_at datetime(6),
    match_label varchar(150),
    note varchar(500),
    organizer_id bigint not null,
    owner_note varchar(300),
    play_date date not null,
    status enum ('PENDING','APPROVED','REJECTED','CANCELLED') not null,
    time_slot varchar(40) not null,
    tournament_id bigint not null,
    venue_id bigint not null,
    primary key (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
create index idx_rental_venue
   on venue_rental_requests (venue_id);
create index idx_rental_organizer
   on venue_rental_requests (organizer_id);

-- ----------------------------------------------------------------------------
-- 4. ĐẶT SÂN VÀ THANH TOÁN
-- ----------------------------------------------------------------------------

-- 11. bookings: Lịch đặt sân. Lưu chi tiết giá (giá gốc, % điều chỉnh, voucher), mã chuỗi lịch cố định hằng tuần và lý do hủy.
--     court_no: sân con (1, 2, ...; NULL = sân 1). Đặt cọc: deposit_amount cần chuyển, hold_until hạn giữ chỗ,
--     transfer_claimed_at lúc khách báo đã chuyển, deposit_confirmed_at lúc chủ sân xác nhận, paid_amount số đã nhận.
--     Hủy sau khi đã trả tiền: refund_amount cần hoàn, refunded_at lúc chủ sân xác nhận đã hoàn.
--    Liên kết: user_id -> users.id, venue_id -> venues.id
create table bookings (
    id bigint not null auto_increment,
    base_price double,
    booking_code varchar(30),
    booking_date date not null,
    cancel_reason varchar(255),
    checked_in_at datetime(6),
    court_no integer,
    created_at datetime(6) not null,
    customer_email varchar(150),
    customer_name varchar(120),
    customer_phone varchar(25),
    deposit_amount double,
    deposit_confirmed_at datetime(6),
    discount_amount double,
    end_time time(6) not null,
    hold_until datetime(6),
    note varchar(500),
    paid_amount double,
    payment_method enum ('CASH','VNPAY','MOMO','BANK_TRANSFER') not null,
    payment_status enum ('PENDING','SUCCESS','FAILED','REFUNDED') not null,
    points_earned integer,
    price_adjust_percent integer,
    price_rules_note varchar(255),
    refund_amount double,
    refunded_at datetime(6),
    reminder_sent boolean default false,
    series_code varchar(30),
    start_time time(6) not null,
    status enum ('PENDING','CONFIRMED','CANCELLED','COMPLETED') not null,
    time_slot varchar(50),
    total_price double not null,
    transfer_claimed_at datetime(6),
    updated_at datetime(6) not null,
    user_id bigint not null,
    venue_id bigint not null,
    voucher_code varchar(40),
    voucher_settled_at datetime(6),
    walk_in boolean default false,
    primary key (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
alter table bookings
   add constraint UK_q97166k18hklq6ls46osbrftx unique (booking_code);

-- 12. payments: Giao dịch thanh toán của lịch đặt.
--    Liên kết: booking_id -> bookings.id, user_id -> users.id
create table payments (
    id bigint not null auto_increment,
    amount double not null,
    booking_id bigint,
    created_at datetime(6) not null,
    payment_method enum ('CASH','VNPAY','MOMO','BANK_TRANSFER') not null,
    status enum ('PENDING','SUCCESS','FAILED','REFUNDED') not null,
    transaction_code varchar(100),
    updated_at datetime(6) not null,
    user_id bigint not null,
    primary key (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
alter table payments
   add constraint UK_8inpv30544qjykcwa6ck7pusy unique (transaction_code);

-- ----------------------------------------------------------------------------
-- 5. ĐIỂM THƯỞNG VÀ VOUCHER
-- ----------------------------------------------------------------------------

-- 13. point_transactions: Lịch sử điểm thưởng: EARN (hoàn tất lịch), BONUS, REDEEM (đổi voucher), REVERT.
--    Liên kết: booking_id -> bookings.id, user_id -> users.id, voucher_id -> user_vouchers.id
create table point_transactions (
    id bigint not null auto_increment,
    booking_id bigint,
    created_at datetime(6) not null,
    description varchar(255) not null,
    points integer not null,
    type enum ('EARN','BONUS','REDEEM','REVERT') not null,
    user_id bigint not null,
    voucher_id bigint,
    primary key (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 14. user_vouchers: Ví voucher của khách (giảm theo số tiền hoặc phần trăm, có hạn dùng).
--    Liên kết: used_booking_id -> bookings.id, user_id -> users.id
create table user_vouchers (
    id bigint not null auto_increment,
    code varchar(40) not null,
    created_at datetime(6) not null,
    discount_type enum ('AMOUNT','PERCENT') not null,
    discount_value double not null,
    expires_at datetime(6) not null,
    max_discount double,
    min_spend double,
    points_spent integer,
    source varchar(30),
    status enum ('AVAILABLE','USED','EXPIRED') not null,
    title varchar(120) not null,
    used_at datetime(6),
    used_booking_id bigint,
    user_id bigint not null,
    campaign_id bigint,
    primary key (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
alter table user_vouchers
   add constraint UK_9leise070ffrldoq5hv70tuuu unique (code);

-- ----------------------------------------------------------------------------
-- 6. GIẢI ĐẤU
-- ----------------------------------------------------------------------------

-- 15. tournaments: Giải đấu do ban tổ chức tạo, kèm kết quả chung cuộc (vô địch, á quân, hạng ba, vua phá lưới, cầu thủ xuất sắc).
--    Liên kết: organizer_id -> users.id
create table tournaments (
    id bigint not null auto_increment,
    award_note varchar(1000),
    best_player varchar(150),
    categories varchar(500),
    champion varchar(150),
    created_at datetime(6) not null,
    description TEXT,
    end_date date not null,
    fee double,
    image_url varchar(500),
    location varchar(255),
    latitude double,
    longitude double,
    max_teams integer not null,
    name varchar(150) not null,
    organizer_id bigint not null,
    prizes TEXT,
    rejection_reason varchar(500),
    rules TEXT,
    runner_up varchar(150),
    sport varchar(100),
    start_date date not null,
    status enum ('PENDING','APPROVED','OPEN','UPCOMING','ONGOING','COMPLETED','CANCELLED','REJECTED') not null,
    third_place varchar(150),
    top_scorer varchar(150),
    updated_at datetime(6) not null,
    primary key (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 16. tournament_registrations: Đội đăng ký dự giải: trạng thái duyệt, lệ phí, danh sách thành viên.
--    Liên kết: tournament_id -> tournaments.id, user_id -> users.id
create table tournament_registrations (
    id bigint not null auto_increment,
    captain_name varchar(120) not null,
    category varchar(150),
    created_at datetime(6) not null,
    email varchar(150),
    fee double,
    member_count integer,
    members varchar(2000),
    note varchar(500),
    paid_at datetime(6),
    payment_method enum ('CASH','VNPAY','MOMO','BANK_TRANSFER') not null,
    payment_status enum ('PENDING','SUCCESS','FAILED','REFUNDED') not null,
    phone varchar(25) not null,
    reg_code varchar(30) not null,
    rejection_reason varchar(500),
    status varchar(20) not null,
    team_name varchar(150) not null,
    tournament_id bigint not null,
    user_id bigint not null,
    primary key (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
alter table tournament_registrations
   add constraint UK_21yvd64it2qfbpltmvbyi4tuq unique (reg_code);

-- 17. teams: Đội thể thao do khách tạo.
--    Liên kết: captain_id -> users.id
create table teams (
    id bigint not null auto_increment,
    captain_id bigint not null,
    captain_name varchar(120),
    created_at datetime(6) not null,
    description TEXT,
    member_count integer,
    name varchar(150) not null,
    phone varchar(25),
    sport varchar(100),
    primary key (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 18. matches: Lịch thi đấu và tỉ số.
--    Liên kết: team1_id -> teams.id, team2_id -> teams.id, tournament_id -> tournaments.id
create table matches (
    id bigint not null auto_increment,
    location varchar(255),
    match_time datetime(6) not null,
    round_name varchar(100),
    status varchar(50) not null,
    team1_id bigint,
    team1_name varchar(150),
    team1_score integer,
    team2_id bigint,
    team2_name varchar(150),
    team2_score integer,
    tournament_id bigint,
    primary key (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 7. CỬA HÀNG VÀ QUẦY TẠI SÂN
-- ----------------------------------------------------------------------------

-- 19. products: Sản phẩm của cửa hàng hệ thống (owner_id rỗng) hoặc hàng bán tại quầy của một sân (owner_id, venue_id).
--    Liên kết: owner_id -> users.id, venue_id -> venues.id
create table products (
    id bigint not null auto_increment,
    active boolean default true not null,
    brand varchar(80),
    category varchar(80),
    created_at datetime(6) not null,
    description TEXT,
    fulfillment_type enum ('ON_SITE','DELIVERY'),
    image_url varchar(500),
    name varchar(150) not null,
    owner_id bigint,
    price double not null,
    stock_quantity integer not null,
    updated_at datetime(6) not null,
    venue_id bigint,
    primary key (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 20. shop_orders: Đơn hàng: giao tận nơi, hoặc gọi thêm tại sân kèm lịch đặt (booking_id).
--    Liên kết: booking_id -> bookings.id, product_id -> products.id, user_id -> users.id, venue_id -> venues.id
create table shop_orders (
    id bigint not null auto_increment,
    booking_id bigint,
    created_at datetime(6) not null,
    fulfillment_type enum ('ON_SITE','DELIVERY'),
    order_code varchar(30),
    payment_method enum ('CASH','VNPAY','MOMO','BANK_TRANSFER') not null,
    payment_status enum ('PENDING','SUCCESS','FAILED','REFUNDED') not null,
    phone varchar(20) not null,
    product_id bigint,
    product_name varchar(150),
    quantity integer,
    shipping_address varchar(255) not null,
    status enum ('PENDING','READY_FOR_PICKUP','SHIPPING','COMPLETED','CANCELLED') not null,
    total_amount double not null,
    unit_price double,
    updated_at datetime(6) not null,
    user_id bigint not null,
    venue_id bigint,
    venue_name varchar(150),
    -- Món tại quầy mang tới sân: sân con, khung giờ, ngày, lịch đặt được phục vụ, tên khách, ghi chú cho quầy.
    court_name varchar(80),
    serve_slot varchar(30),
    serve_date date,
    served_booking_id bigint,
    customer_name varchar(120),
    delivery_note varchar(200),
    -- Giao tận nơi: vị trí ghim của khách, khoảng cách từ sân, phí giao, ngày nhận dự kiến, vận chuyển.
    delivery_lat double,
    delivery_lng double,
    distance_km double,
    shipping_fee double,
    expected_from date,
    expected_to date,
    carrier varchar(40),
    tracking_code varchar(60),
    shipped_at datetime(6),
    transfer_claimed_at datetime(6),
    cancel_reason varchar(200),
    primary key (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
alter table shop_orders
   add constraint UK_53gra75qwc1lcckd6mvoamotc unique (order_code);

-- ----------------------------------------------------------------------------
-- 8. THÔNG BÁO, KHIẾU NẠI VÀ TIN TỨC
-- ----------------------------------------------------------------------------

-- 21. user_notifications: Thông báo gửi tới từng người dùng.
--    Liên kết: user_id -> users.id
create table user_notifications (
    id bigint not null auto_increment,
    created_at datetime(6) not null,
    message varchar(500) not null,
    is_read bit not null,
    title varchar(120) not null,
    type varchar(30) not null,
    user_id bigint not null,
    primary key (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 22. complaints: Khiếu nại về lịch đặt, đơn hàng, sân, giải đấu hoặc đánh giá. responsible_id là chủ sân hoặc ban tổ chức liên quan; admin xử lý.
--    Liên kết: reporter_id -> users.id, responsible_id -> users.id
--    target_id trỏ tới bảng tương ứng với target_type (BOOKING, ORDER, VENUE, TOURNAMENT, REVIEW).
create table complaints (
    id bigint not null auto_increment,
    code varchar(20) not null,
    content varchar(2000) not null,
    created_at datetime(6) not null,
    handled_at datetime(6),
    reporter_id bigint not null,
    resolution varchar(1000),
    responsible_id bigint,
    status enum ('OPEN','IN_PROGRESS','RESOLVED','REJECTED') not null,
    subject varchar(120) not null,
    target_id bigint,
    target_label varchar(200),
    target_type enum ('BOOKING','VENUE','TOURNAMENT','REVIEW','ORDER','OTHER') not null,
    primary key (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
create index idx_complaints_status
   on complaints (status);
create index idx_complaints_reporter
   on complaints (reporter_id);
alter table complaints
   add constraint UK_4qh8y24fq3k37yqmvuwsgapfl unique (code);

-- 23. news_articles: Tin tức thể thao.
create table news_articles (
    id bigint not null auto_increment,
    author varchar(100),
    category varchar(40) not null,
    content TEXT not null,
    created_at datetime(6) not null,
    image_url varchar(500),
    published_date date not null,
    summary varchar(500),
    title varchar(200) not null,
    primary key (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 9. NHẬT KÝ
-- ----------------------------------------------------------------------------

-- 24. activity_logs: Nhật ký hệ thống (chỉ thêm, không sửa/xóa), phân loại theo cột log_type:
--     BOOKING = nhật ký lịch đặt: ai đổi trạng thái, thanh toán, giá cũ/mới, sân con, khung giờ, ghi chú,
--               check-in, hoàn tiền và lúc nào (booking_id, actor_email, actor_name). Ứng dụng tự ghi.
--     ADMIN   = thao tác của admin: duyệt, ẩn, khóa, xử lý khiếu nại… (actor_id; 0 = hệ thống).
--    Liên kết: booking_id -> bookings.id (có thể NULL)
create table activity_logs (
    id bigint not null auto_increment,
    log_type varchar(20) not null,
    booking_id bigint,
    actor_id bigint,
    actor_email varchar(150),
    actor_name varchar(120),
    action varchar(60) not null,
    detail varchar(500),
    created_at datetime(6) not null,
    primary key (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
create index idx_activity_logs_booking
   on activity_logs (booking_id);

-- 25. ai_logs: Lịch sử hỏi đáp với trợ lý AI.
--    Liên kết: user_id -> users.id
create table ai_logs (
    id bigint not null auto_increment,
    created_at datetime(6) not null,
    updated_at datetime(6) not null,
    prompt TEXT not null,
    response TEXT not null,
    user_id bigint,
    primary key (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 26. media_images: Kho ảnh riêng của từng tài khoản (chủ sân, ban tổ chức, admin).
--    Ảnh tải lên được lưu trong thư mục uploads/images, chọn lại khi thêm/sửa sân, mặt hàng, tin tức, giải đấu.
--    Liên kết: owner_id -> users.id
create table media_images (
    id bigint not null auto_increment,
    created_at datetime(6) not null,
    updated_at datetime(6) not null,
    owner_id bigint not null,
    file_name varchar(64) not null,
    original_name varchar(160),
    size_bytes bigint not null,
    primary key (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
alter table media_images
   add constraint uk_media_images_file unique (file_name);
create index idx_media_images_owner on media_images (owner_id);

-- ----------------------------------------------------------------------------
-- 10. GHÉP KÈO
-- ----------------------------------------------------------------------------

-- 27. pickup_games: Kèo tìm người chơi. Có thể "cáp kèo trước" (chọn môn, sân muốn chơi hoặc khu vực, ngày giờ) rồi
--    đặt sân và "chốt sân" sau (booking_id), hoặc đăng từ một lịch đã đặt. Lịch sân bị hủy thì kèo quay về "chưa có sân".
--    Liên kết: booking_id -> bookings.id (có thể NULL), host_id -> users.id, venue_id -> venues.id (có thể NULL)
create table pickup_games (
    id bigint not null auto_increment,
    area varchar(150),
    booking_id bigint,
    created_at datetime(6) not null,
    end_time time(6) not null,
    host_id bigint not null,
    level varchar(40),
    needed_players integer not null,
    note varchar(500),
    play_date date not null,
    price_per_player double,
    province_name varchar(100),
    sport_key varchar(50),
    sport_name varchar(100),
    start_time time(6) not null,
    status enum ('OPEN','FULL','CLOSED','CANCELLED') not null,
    updated_at datetime(6) not null,
    venue_id bigint,
    primary key (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
create index idx_pickup_games_date
   on pickup_games (play_date, status);
create index idx_pickup_games_host
   on pickup_games (host_id);

-- 28. pickup_members: Người xin vào kèo; chủ kèo duyệt (ACCEPTED) hoặc từ chối. Số điện thoại chỉ hiện giữa chủ kèo và người đã được nhận.
--    Liên kết: game_id -> pickup_games.id, user_id -> users.id
create table pickup_members (
    id bigint not null auto_increment,
    created_at datetime(6) not null,
    decided_at datetime(6),
    game_id bigint not null,
    message varchar(200),
    players integer not null,
    status enum ('PENDING','ACCEPTED','REJECTED','LEFT') not null,
    user_id bigint not null,
    primary key (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
create index idx_pickup_members_game
   on pickup_members (game_id);
create index idx_pickup_members_user
   on pickup_members (user_id);

-- 29. complaint_messages: Trao đổi trong một khiếu nại giữa người khiếu nại (REPORTER), đối tác liên quan (PARTNER)
--     và quản trị viên (ADMIN). Khiếu nại đã đóng chỉ quản trị viên nhắn tiếp được.
--    Liên kết: complaint_id -> complaints.id, author_id -> users.id
create table complaint_messages (
    id bigint not null auto_increment,
    author_id bigint not null,
    complaint_id bigint not null,
    content varchar(1000) not null,
    created_at datetime(6) not null,
    side enum ('REPORTER','PARTNER','ADMIN') not null,
    primary key (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
create index idx_complaint_messages_complaint
   on complaint_messages (complaint_id);

-- 30. stock_movements: Phiếu kho của món bán tại quầy: IN (nhập), OUT (xuất), ADJUST (kiểm kê),
--     SALE (bán qua đơn), RETURN (hoàn kho khi hủy đơn). quantity có dấu, balance_after là tồn sau phiếu.
--    Liên kết: product_id -> products.id, owner_id -> users.id
create table stock_movements (
    id bigint not null auto_increment,
    product_id bigint not null,
    owner_id bigint,
    type varchar(20) not null,
    quantity integer not null,
    balance_after integer not null,
    note varchar(200),
    actor_name varchar(120),
    created_at datetime(6) not null,
    primary key (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
create index idx_stock_movements_product
   on stock_movements (product_id);

-- ----------------------------------------------------------------------------
-- 10. PHÍ NỀN TẢNG, ĐỐI SOÁT VÀ VOUCHER KHUYẾN MÃI
-- ----------------------------------------------------------------------------

-- 31. platform_settings: Cấu hình một dòng (id = 1): phần trăm phí nền tảng trên tiền sân và tiền đơn hàng,
--    tài khoản nhận tiền của SportEvent dùng để tạo mã VietQR khi chủ sân chuyển phí.
create table platform_settings (
    id bigint not null,
    booking_fee_percent double not null,
    shop_fee_percent double not null,
    bank_bin varchar(12),
    bank_account_no varchar(30),
    bank_account_name varchar(80),
    updated_at datetime(6),
    primary key (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 32. monthly_settlements: Đối soát từng tháng của một chủ sân: phí nền tảng phải trả trừ tiền voucher SportEvent
--    đã bù; net_amount > 0 là chủ sân chuyển cho SportEvent, < 0 là SportEvent chuyển cho chủ sân.
--    Liên kết: owner_id -> users.id
create table monthly_settlements (
    id bigint not null auto_increment,
    owner_id bigint not null,
    settle_month varchar(7) not null,
    booking_count integer,
    booking_base double,
    booking_fee_percent double,
    booking_fee double,
    shop_base double,
    shop_fee_percent double,
    shop_fee double,
    voucher_amount double,
    net_amount double,
    settled_at datetime(6),
    settled_by varchar(120),
    primary key (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
alter table monthly_settlements
   add constraint uk_settlement_owner_month unique (owner_id, settle_month);

-- 33. voucher_campaigns: Đợt phát voucher khuyến mãi của quản trị viên cho mọi khách, theo hạng thành viên
--    hoặc danh sách email; mỗi voucher phát ra là một dòng user_vouchers có campaign_id.
create table voucher_campaigns (
    id bigint not null auto_increment,
    title varchar(120) not null,
    discount_type enum ('AMOUNT','PERCENT') not null,
    discount_value double not null,
    max_discount double,
    min_spend double,
    expires_at datetime(6) not null,
    audience enum ('ALL','TIER','EMAILS') not null,
    tier varchar(12),
    issued_count integer not null,
    created_by varchar(120),
    created_at datetime(6) not null,
    revoked_at datetime(6),
    primary key (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- PHẦN 2. DỮ LIỆU MẪU
-- ============================================================================

START TRANSACTION;

-- activity_logs: 0 dòng

-- ai_logs: 0 dòng

-- bookings: 218 dòng
INSERT INTO `bookings` (`id`,`base_price`,`booking_code`,`booking_date`,`cancel_reason`,`created_at`,`customer_email`,`customer_name`,`customer_phone`,`discount_amount`,`end_time`,`note`,`payment_method`,`payment_status`,`points_earned`,`price_adjust_percent`,`price_rules_note`,`reminder_sent`,`series_code`,`start_time`,`status`,`time_slot`,`total_price`,`updated_at`,`user_id`,`venue_id`,`voucher_code`) VALUES
(1,NULL,'SE-DEMO0001','2026-12-07',NULL,'2026-12-06 16:45:55.107808','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'18:30:00','Đặt sân giao lưu cuối ngày','BANK_TRANSFER','SUCCESS',NULL,NULL,NULL,0,NULL,'17:00:00','CONFIRMED','17:00 - 18:30',675000,'2026-12-06 16:45:55.107808',4,6,NULL),
(2,675000,'SE-OWN0001','2026-12-06',NULL,'2026-12-06 16:45:55.809772','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'07:30:00',NULL,'BANK_TRANSFER','SUCCESS',60,-10,'Ưu đãi cuối tuần -10%',0,NULL,'06:00:00','COMPLETED','06:00 - 07:30',608000,'2026-12-06 16:45:55.809772',9,6,NULL),
(3,675000,'SE-OWN0002','2026-12-06',NULL,'2026-12-06 16:45:55.813691','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'20:00:00','Đội 10 người, cần mượn thêm áo bib','CASH','PENDING',NULL,-10,'Ưu đãi cuối tuần -10%',1,NULL,'18:30:00','CONFIRMED','18:30 - 20:00',608000,'2026-12-06 16:46:23.913787',10,6,NULL),
(4,330000,'SE-OWN0003','2026-12-06',NULL,'2026-12-06 16:45:55.813691','lan.player@sportevent.vn','Nguyễn Thị Lan','0911000011',NULL,'20:30:00',NULL,'CASH','PENDING',NULL,-10,'Ưu đãi cuối tuần -10%',0,NULL,'19:00:00','PENDING','19:00 - 20:30',297000,'2026-12-06 16:45:55.813691',8,7,NULL),
(5,180000,'SE-OWN0004','2026-12-06',NULL,'2026-12-06 16:45:55.823615','customer@sportevent.vn','Phạm Đình Phùng','0904000004',20000,'18:30:00',NULL,'BANK_TRANSFER','SUCCESS',NULL,-10,'Ưu đãi cuối tuần -10%',1,NULL,'17:00:00','CONFIRMED','17:00 - 18:30',142000,'2026-12-06 16:46:23.913787',4,8,'SE-V20KDM'),
(6,675000,'SE-OWN0005','2026-12-07',NULL,'2026-12-06 16:45:55.828875','lan.player@sportevent.vn','Nguyễn Thị Lan','0911000011',NULL,'09:00:00','Đặt cho nhóm công ty','CASH','PENDING',NULL,-20,'Giờ vàng buổi sáng -20%',0,NULL,'07:30:00','PENDING','07:30 - 09:00',540000,'2026-12-06 16:45:55.828875',8,6,NULL),
(7,450000,'SE-OWN0006','2026-12-07',NULL,'2026-12-06 16:45:55.828875','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'20:30:00',NULL,'CASH','PENDING',NULL,10,'Cao điểm buổi tối +10%',0,NULL,'19:00:00','PENDING','19:00 - 20:30',495000,'2026-12-06 16:45:55.828875',9,9,NULL),
(8,180000,'SE-OWN0007','2026-12-07',NULL,'2026-12-06 16:45:55.8424','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'10:30:00',NULL,'BANK_TRANSFER','SUCCESS',NULL,-15,'Giờ thấp điểm trưa -15%',0,NULL,'09:00:00','CONFIRMED','09:00 - 10:30',153000,'2026-12-06 16:45:55.8424',10,8,NULL),
(9,675000,'SE-OWN0008','2026-12-08',NULL,'2026-12-06 16:45:55.847075','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'21:30:00',NULL,'CASH','PENDING',NULL,10,'Cao điểm buổi tối +10%',0,NULL,'20:00:00','CONFIRMED','20:00 - 21:30',743000,'2026-12-06 16:45:55.847075',4,6,NULL),
(10,330000,'SE-OWN0009','2026-12-05',NULL,'2026-12-06 16:45:55.851377','customer@sportevent.vn','Phạm Đình Phùng','0904000004',50000,'07:30:00',NULL,'BANK_TRANSFER','SUCCESS',24,-10,'Ưu đãi cuối tuần -10%',0,NULL,'06:00:00','COMPLETED','06:00 - 07:30',247000,'2026-12-06 16:45:55.851377',4,7,'SE-V50KDM'),
(11,450000,'SE-OWN0010','2026-12-04',NULL,'2026-12-06 16:45:55.851377','lan.player@sportevent.vn','Nguyễn Thị Lan','0911000011',NULL,'18:30:00',NULL,'BANK_TRANSFER','SUCCESS',49,10,'Cao điểm buổi tối +10%',0,NULL,'17:00:00','COMPLETED','17:00 - 18:30',495000,'2026-12-06 16:45:55.851377',8,9,NULL),
(12,180000,'SE-OWN0011','2026-12-03','Khách hủy: Thời tiết xấu','2026-12-06 16:45:55.857518','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'20:30:00',NULL,'CASH','PENDING',NULL,10,'Cao điểm buổi tối +10%',0,NULL,'19:00:00','CANCELLED','19:00 - 20:30',198000,'2026-12-06 16:45:55.857518',9,8,NULL),
(13,675000,'SE-OWN0012','2026-12-02',NULL,'2026-12-06 16:45:55.862289','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'18:30:00',NULL,'BANK_TRANSFER','SUCCESS',74,10,'Cao điểm buổi tối +10%',0,NULL,'17:00:00','COMPLETED','17:00 - 18:30',743000,'2026-12-06 16:45:55.862289',10,6,NULL),
(14,330000,'SE-OWN0013','2026-12-07',NULL,'2026-12-06 16:45:55.880366','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'16:30:00','Lịch cố định hằng tuần','BANK_TRANSFER','SUCCESS',NULL,-15,'Giờ thấp điểm trưa -15%',0,'LCD-DEMO01','15:00:00','CONFIRMED','15:00 - 16:30',281000,'2026-12-06 16:45:55.880366',9,7,NULL),
(15,330000,'SE-OWN0014','2026-12-14',NULL,'2026-12-06 16:45:55.895628','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'16:30:00','Lịch cố định hằng tuần','CASH','PENDING',NULL,-15,'Giờ thấp điểm trưa -15%',0,'LCD-DEMO01','15:00:00','CONFIRMED','15:00 - 16:30',281000,'2026-12-06 16:45:55.895628',9,7,NULL),
(16,330000,'SE-OWN0015','2026-12-21',NULL,'2026-12-06 16:45:55.895628','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'16:30:00','Lịch cố định hằng tuần','CASH','PENDING',NULL,-15,'Giờ thấp điểm trưa -15%',0,'LCD-DEMO01','15:00:00','CONFIRMED','15:00 - 16:30',281000,'2026-12-06 16:45:55.895628',9,7,NULL),
(17,330000,'SE-H00016','2025-07-01',NULL,'2026-12-06 16:45:55.895628','lan.player@sportevent.vn','Nguyễn Thị Lan','0911000011',NULL,'09:00:00',NULL,'BANK_TRANSFER','SUCCESS',26,-20,'Giờ vàng buổi sáng -20%',0,NULL,'07:30:00','COMPLETED','07:30 - 09:00',264000,'2026-12-06 16:45:55.895628',8,7,NULL),
(18,330000,'SE-H00017','2025-07-03',NULL,'2026-12-06 16:45:55.895628','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'10:30:00',NULL,'BANK_TRANSFER','SUCCESS',28,-15,'Giờ thấp điểm trưa -15%',0,NULL,'09:00:00','COMPLETED','09:00 - 10:30',281000,'2026-12-06 16:45:55.895628',10,7,NULL),
(19,330000,'SE-H00018','2025-07-28',NULL,'2026-12-06 16:45:55.909685','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'09:00:00',NULL,'BANK_TRANSFER','SUCCESS',26,-20,'Giờ vàng buổi sáng -20%',0,NULL,'07:30:00','COMPLETED','07:30 - 09:00',264000,'2026-12-06 16:45:55.909685',9,7,NULL),
(20,330000,'SE-H00019','2025-07-20',NULL,'2026-12-06 16:45:55.911921','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'09:00:00',NULL,'BANK_TRANSFER','SUCCESS',29,-10,'Ưu đãi cuối tuần -10%',0,NULL,'07:30:00','COMPLETED','07:30 - 09:00',297000,'2026-12-06 16:45:55.911921',4,7,NULL),
(21,180000,'SE-H00020','2025-08-04',NULL,'2026-12-06 16:45:55.91364','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'10:30:00',NULL,'BANK_TRANSFER','SUCCESS',15,-15,'Giờ thấp điểm trưa -15%',0,NULL,'09:00:00','COMPLETED','09:00 - 10:30',153000,'2026-12-06 16:45:55.91364',9,8,NULL),
(22,330000,'SE-H00021','2025-08-29',NULL,'2026-12-06 16:45:55.91364','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'22:00:00',NULL,'BANK_TRANSFER','SUCCESS',36,10,'Cao điểm buổi tối +10%',0,NULL,'20:30:00','COMPLETED','20:30 - 22:00',363000,'2026-12-06 16:45:55.91364',10,7,NULL),
(23,180000,'SE-H00022','2025-08-13',NULL,'2026-12-06 16:45:55.91364','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'09:00:00',NULL,'BANK_TRANSFER','SUCCESS',14,-20,'Giờ vàng buổi sáng -20%',0,NULL,'07:30:00','COMPLETED','07:30 - 09:00',144000,'2026-12-06 16:45:55.91364',10,8,NULL),
(24,450000,'SE-H00023','2025-08-10',NULL,'2026-12-06 16:45:55.91364','lan.player@sportevent.vn','Nguyễn Thị Lan','0911000011',NULL,'09:00:00',NULL,'BANK_TRANSFER','SUCCESS',40,-10,'Ưu đãi cuối tuần -10%',0,NULL,'07:30:00','COMPLETED','07:30 - 09:00',405000,'2026-12-06 16:45:55.91364',8,9,NULL),
(25,180000,'SE-H00024','2025-08-21',NULL,'2026-12-06 16:45:55.91364','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'10:30:00',NULL,'BANK_TRANSFER','SUCCESS',15,-15,'Giờ thấp điểm trưa -15%',0,NULL,'09:00:00','COMPLETED','09:00 - 10:30',153000,'2026-12-06 16:45:55.91364',9,8,NULL),
(26,330000,'SE-H00025','2025-09-02',NULL,'2026-12-06 16:45:55.928963','lan.player@sportevent.vn','Nguyễn Thị Lan','0911000011',NULL,'16:30:00',NULL,'BANK_TRANSFER','SUCCESS',28,-15,'Giờ thấp điểm trưa -15%',0,NULL,'15:00:00','COMPLETED','15:00 - 16:30',281000,'2026-12-06 16:45:55.928963',8,7,NULL),
(27,330000,'SE-H00026','2025-09-30',NULL,'2026-12-06 16:45:55.928963','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'18:30:00',NULL,'BANK_TRANSFER','SUCCESS',36,10,'Cao điểm buổi tối +10%',0,NULL,'17:00:00','COMPLETED','17:00 - 18:30',363000,'2026-12-06 16:45:55.928963',10,7,NULL),
(28,450000,'SE-H00027','2025-09-30',NULL,'2026-12-06 16:45:55.928963','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'20:30:00',NULL,'BANK_TRANSFER','SUCCESS',49,10,'Cao điểm buổi tối +10%',0,NULL,'19:00:00','COMPLETED','19:00 - 20:30',495000,'2026-12-06 16:45:55.928963',4,9,NULL),
(29,450000,'SE-H00028','2025-09-01',NULL,'2026-12-06 16:45:55.942369','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'10:30:00',NULL,'BANK_TRANSFER','SUCCESS',38,-15,'Giờ thấp điểm trưa -15%',0,NULL,'09:00:00','COMPLETED','09:00 - 10:30',383000,'2026-12-06 16:45:55.942369',4,9,NULL),
(30,330000,'SE-H00029','2025-09-06',NULL,'2026-12-06 16:45:55.945424','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'16:30:00',NULL,'BANK_TRANSFER','SUCCESS',29,-10,'Ưu đãi cuối tuần -10%',0,NULL,'15:00:00','COMPLETED','15:00 - 16:30',297000,'2026-12-06 16:45:55.945424',10,7,NULL),
(31,330000,'SE-H00030','2025-09-27',NULL,'2026-12-06 16:45:55.947034','lan.player@sportevent.vn','Nguyễn Thị Lan','0911000011',NULL,'07:30:00',NULL,'BANK_TRANSFER','SUCCESS',29,-10,'Ưu đãi cuối tuần -10%',0,NULL,'06:00:00','COMPLETED','06:00 - 07:30',297000,'2026-12-06 16:45:55.947034',8,7,NULL),
(32,180000,'SE-H00031','2025-10-14',NULL,'2026-12-06 16:45:55.947034','lan.player@sportevent.vn','Nguyễn Thị Lan','0911000011',NULL,'10:30:00',NULL,'BANK_TRANSFER','SUCCESS',15,-15,'Giờ thấp điểm trưa -15%',0,NULL,'09:00:00','COMPLETED','09:00 - 10:30',153000,'2026-12-06 16:45:55.947034',8,8,NULL),
(33,675000,'SE-H00032','2025-10-11',NULL,'2026-12-06 16:45:55.955647','lan.player@sportevent.vn','Nguyễn Thị Lan','0911000011',NULL,'20:00:00',NULL,'BANK_TRANSFER','SUCCESS',60,-10,'Ưu đãi cuối tuần -10%',0,NULL,'18:30:00','COMPLETED','18:30 - 20:00',608000,'2026-12-06 16:45:55.955647',8,6,NULL),
(34,330000,'SE-H00033','2025-10-05',NULL,'2026-12-06 16:45:55.957852','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'20:30:00',NULL,'BANK_TRANSFER','SUCCESS',29,-10,'Ưu đãi cuối tuần -10%',0,NULL,'19:00:00','COMPLETED','19:00 - 20:30',297000,'2026-12-06 16:45:55.957852',4,7,NULL),
(35,450000,'SE-H00034','2025-10-12',NULL,'2026-12-06 16:45:55.957852','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'07:30:00',NULL,'BANK_TRANSFER','SUCCESS',40,-10,'Ưu đãi cuối tuần -10%',0,NULL,'06:00:00','COMPLETED','06:00 - 07:30',405000,'2026-12-06 16:45:55.957852',4,9,NULL),
(36,180000,'SE-H00035','2025-10-11',NULL,'2026-12-06 16:45:55.962859','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'20:30:00',NULL,'BANK_TRANSFER','SUCCESS',16,-10,'Ưu đãi cuối tuần -10%',0,NULL,'19:00:00','COMPLETED','19:00 - 20:30',162000,'2026-12-06 16:45:55.962859',10,8,NULL),
(37,180000,'SE-H00036','2025-10-21',NULL,'2026-12-06 16:45:55.965453','lan.player@sportevent.vn','Nguyễn Thị Lan','0911000011',NULL,'20:30:00',NULL,'BANK_TRANSFER','SUCCESS',19,10,'Cao điểm buổi tối +10%',0,NULL,'19:00:00','COMPLETED','19:00 - 20:30',198000,'2026-12-06 16:45:55.965453',8,8,NULL),
(38,450000,'SE-H00037','2025-10-24',NULL,'2026-12-06 16:45:55.965453','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'07:30:00',NULL,'BANK_TRANSFER','SUCCESS',36,-20,'Giờ vàng buổi sáng -20%',0,NULL,'06:00:00','COMPLETED','06:00 - 07:30',360000,'2026-12-06 16:45:55.965453',10,9,NULL),
(39,675000,'SE-H00038','2025-10-03',NULL,'2026-12-06 16:45:55.972362','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'18:30:00',NULL,'BANK_TRANSFER','SUCCESS',74,10,'Cao điểm buổi tối +10%',0,NULL,'17:00:00','COMPLETED','17:00 - 18:30',743000,'2026-12-06 16:45:55.972362',10,6,NULL),
(40,180000,'SE-H00039','2025-11-12',NULL,'2026-12-06 16:45:55.974477','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'20:30:00',NULL,'BANK_TRANSFER','SUCCESS',19,10,'Cao điểm buổi tối +10%',0,NULL,'19:00:00','COMPLETED','19:00 - 20:30',198000,'2026-12-06 16:45:55.974477',10,8,NULL);
INSERT INTO `bookings` (`id`,`base_price`,`booking_code`,`booking_date`,`cancel_reason`,`created_at`,`customer_email`,`customer_name`,`customer_phone`,`discount_amount`,`end_time`,`note`,`payment_method`,`payment_status`,`points_earned`,`price_adjust_percent`,`price_rules_note`,`reminder_sent`,`series_code`,`start_time`,`status`,`time_slot`,`total_price`,`updated_at`,`user_id`,`venue_id`,`voucher_code`) VALUES
(41,450000,'SE-H00040','2025-11-19',NULL,'2026-12-06 16:45:55.978787','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'20:30:00',NULL,'BANK_TRANSFER','SUCCESS',49,10,'Cao điểm buổi tối +10%',0,NULL,'19:00:00','COMPLETED','19:00 - 20:30',495000,'2026-12-06 16:45:55.978787',4,9,NULL),
(42,330000,'SE-H00041','2025-11-16',NULL,'2026-12-06 16:45:55.980332','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'07:30:00',NULL,'BANK_TRANSFER','SUCCESS',29,-10,'Ưu đãi cuối tuần -10%',0,NULL,'06:00:00','COMPLETED','06:00 - 07:30',297000,'2026-12-06 16:45:55.980332',9,7,NULL),
(43,330000,'SE-H00042','2025-11-21',NULL,'2026-12-06 16:45:55.980332','lan.player@sportevent.vn','Nguyễn Thị Lan','0911000011',NULL,'10:30:00',NULL,'BANK_TRANSFER','SUCCESS',28,-15,'Giờ thấp điểm trưa -15%',0,NULL,'09:00:00','COMPLETED','09:00 - 10:30',281000,'2026-12-06 16:45:55.980332',8,7,NULL),
(44,330000,'SE-H00043','2025-11-24',NULL,'2026-12-06 16:45:55.980332','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'16:30:00',NULL,'BANK_TRANSFER','SUCCESS',28,-15,'Giờ thấp điểm trưa -15%',0,NULL,'15:00:00','COMPLETED','15:00 - 16:30',281000,'2026-12-06 16:45:55.980332',4,7,NULL),
(45,330000,'SE-H00044','2025-11-06',NULL,'2026-12-06 16:45:55.980332','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'09:00:00',NULL,'BANK_TRANSFER','SUCCESS',26,-20,'Giờ vàng buổi sáng -20%',0,NULL,'07:30:00','COMPLETED','07:30 - 09:00',264000,'2026-12-06 16:45:55.980332',10,7,NULL),
(46,180000,'SE-H00045','2025-11-28',NULL,'2026-12-06 16:45:55.980332','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'10:30:00',NULL,'BANK_TRANSFER','SUCCESS',15,-15,'Giờ thấp điểm trưa -15%',0,NULL,'09:00:00','COMPLETED','09:00 - 10:30',153000,'2026-12-06 16:45:55.980332',9,8,NULL),
(47,675000,'SE-H00046','2025-11-15',NULL,'2026-12-06 16:45:55.995078','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'16:30:00',NULL,'BANK_TRANSFER','SUCCESS',60,-10,'Ưu đãi cuối tuần -10%',0,NULL,'15:00:00','COMPLETED','15:00 - 16:30',608000,'2026-12-06 16:45:55.995078',9,6,NULL),
(48,675000,'SE-H00047','2025-11-16',NULL,'2026-12-06 16:45:55.995078','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'09:00:00',NULL,'BANK_TRANSFER','SUCCESS',60,-10,'Ưu đãi cuối tuần -10%',0,NULL,'07:30:00','COMPLETED','07:30 - 09:00',608000,'2026-12-06 16:45:55.995078',9,6,NULL),
(49,675000,'SE-H00048','2025-12-31',NULL,'2026-12-06 16:45:55.995078','lan.player@sportevent.vn','Nguyễn Thị Lan','0911000011',NULL,'23:00:00',NULL,'BANK_TRANSFER','SUCCESS',67,0,NULL,0,NULL,'21:30:00','COMPLETED','21:30 - 23:00',675000,'2026-12-06 16:45:55.995078',8,6,NULL),
(50,180000,'SE-H00049','2025-12-26',NULL,'2026-12-06 16:45:56.005397','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'20:30:00',NULL,'BANK_TRANSFER','SUCCESS',19,10,'Cao điểm buổi tối +10%',0,NULL,'19:00:00','COMPLETED','19:00 - 20:30',198000,'2026-12-06 16:45:56.005397',9,8,NULL),
(51,330000,'SE-H00050','2025-12-14',NULL,'2026-12-06 16:45:56.008196','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'20:30:00',NULL,'BANK_TRANSFER','SUCCESS',29,-10,'Ưu đãi cuối tuần -10%',0,NULL,'19:00:00','COMPLETED','19:00 - 20:30',297000,'2026-12-06 16:45:56.008196',9,7,NULL),
(52,675000,'SE-H00051','2025-12-22',NULL,'2026-12-06 16:45:56.010617','lan.player@sportevent.vn','Nguyễn Thị Lan','0911000011',NULL,'23:00:00',NULL,'BANK_TRANSFER','SUCCESS',67,0,NULL,0,NULL,'21:30:00','COMPLETED','21:30 - 23:00',675000,'2026-12-06 16:45:56.010617',8,6,NULL),
(53,330000,'SE-H00052','2025-12-08',NULL,'2026-12-06 16:45:56.013573','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'20:30:00',NULL,'BANK_TRANSFER','SUCCESS',36,10,'Cao điểm buổi tối +10%',0,NULL,'19:00:00','COMPLETED','19:00 - 20:30',363000,'2026-12-06 16:45:56.013573',9,7,NULL),
(54,675000,'SE-H00053','2025-12-27',NULL,'2026-12-06 16:45:56.020781','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'09:00:00',NULL,'BANK_TRANSFER','SUCCESS',60,-10,'Ưu đãi cuối tuần -10%',0,NULL,'07:30:00','COMPLETED','07:30 - 09:00',608000,'2026-12-06 16:45:56.020781',4,6,NULL),
(55,675000,'SE-H00054','2025-12-05',NULL,'2026-12-06 16:45:56.026195','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'20:00:00',NULL,'BANK_TRANSFER','SUCCESS',74,10,'Cao điểm buổi tối +10%',0,NULL,'18:30:00','COMPLETED','18:30 - 20:00',743000,'2026-12-06 16:45:56.026195',9,6,NULL),
(56,180000,'SE-H00055','2025-12-03',NULL,'2026-12-06 16:45:56.028032','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'10:30:00',NULL,'BANK_TRANSFER','SUCCESS',15,-15,'Giờ thấp điểm trưa -15%',0,NULL,'09:00:00','COMPLETED','09:00 - 10:30',153000,'2026-12-06 16:45:56.028032',4,8,NULL),
(57,330000,'SE-H00056','2026-01-23',NULL,'2026-12-06 16:45:56.028032','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'22:00:00',NULL,'BANK_TRANSFER','SUCCESS',36,10,'Cao điểm buổi tối +10%',0,NULL,'20:30:00','COMPLETED','20:30 - 22:00',363000,'2026-12-06 16:45:56.028032',4,7,NULL),
(58,330000,'SE-H00057','2026-01-31',NULL,'2026-12-06 16:45:56.028032','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'09:00:00',NULL,'BANK_TRANSFER','SUCCESS',29,-10,'Ưu đãi cuối tuần -10%',0,NULL,'07:30:00','COMPLETED','07:30 - 09:00',297000,'2026-12-06 16:45:56.028032',4,7,NULL),
(59,180000,'SE-H00058','2026-01-15',NULL,'2026-12-06 16:45:56.028032','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'22:00:00',NULL,'BANK_TRANSFER','SUCCESS',19,10,'Cao điểm buổi tối +10%',0,NULL,'20:30:00','COMPLETED','20:30 - 22:00',198000,'2026-12-06 16:45:56.028032',10,8,NULL),
(60,180000,'SE-H00059','2026-01-29',NULL,'2026-12-06 16:45:56.038643','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'10:30:00',NULL,'BANK_TRANSFER','SUCCESS',15,-15,'Giờ thấp điểm trưa -15%',0,NULL,'09:00:00','COMPLETED','09:00 - 10:30',153000,'2026-12-06 16:45:56.038643',4,8,NULL),
(61,180000,'SE-H00060','2026-01-22',NULL,'2026-12-06 16:45:56.041066','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'22:00:00',NULL,'BANK_TRANSFER','SUCCESS',19,10,'Cao điểm buổi tối +10%',0,NULL,'20:30:00','COMPLETED','20:30 - 22:00',198000,'2026-12-06 16:45:56.041066',9,8,NULL),
(62,330000,'SE-H00061','2026-01-02',NULL,'2026-12-06 16:45:56.047051','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'16:30:00',NULL,'BANK_TRANSFER','SUCCESS',28,-15,'Giờ thấp điểm trưa -15%',0,NULL,'15:00:00','COMPLETED','15:00 - 16:30',281000,'2026-12-06 16:45:56.047051',10,7,NULL),
(63,450000,'SE-H00062','2026-01-29',NULL,'2026-12-06 16:45:56.047051','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'10:30:00',NULL,'BANK_TRANSFER','SUCCESS',38,-15,'Giờ thấp điểm trưa -15%',0,NULL,'09:00:00','COMPLETED','09:00 - 10:30',383000,'2026-12-06 16:45:56.047051',10,9,NULL),
(64,675000,'SE-H00063','2026-01-11',NULL,'2026-12-06 16:45:56.047051','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'16:30:00',NULL,'BANK_TRANSFER','SUCCESS',60,-10,'Ưu đãi cuối tuần -10%',0,NULL,'15:00:00','COMPLETED','15:00 - 16:30',608000,'2026-12-06 16:45:56.047051',9,6,NULL),
(65,450000,'SE-H00064','2026-01-29',NULL,'2026-12-06 16:45:56.057987','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'07:30:00',NULL,'BANK_TRANSFER','SUCCESS',36,-20,'Giờ vàng buổi sáng -20%',0,NULL,'06:00:00','COMPLETED','06:00 - 07:30',360000,'2026-12-06 16:45:56.057987',4,9,NULL),
(66,675000,'SE-H00065','2026-02-19',NULL,'2026-12-06 16:45:56.062249','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'16:30:00',NULL,'BANK_TRANSFER','SUCCESS',57,-15,'Giờ thấp điểm trưa -15%',0,NULL,'15:00:00','COMPLETED','15:00 - 16:30',574000,'2026-12-06 16:45:56.062249',9,6,NULL),
(67,675000,'SE-H00066','2026-02-14',NULL,'2026-12-06 16:45:56.062249','lan.player@sportevent.vn','Nguyễn Thị Lan','0911000011',NULL,'21:30:00',NULL,'BANK_TRANSFER','SUCCESS',60,-10,'Ưu đãi cuối tuần -10%',0,NULL,'20:00:00','COMPLETED','20:00 - 21:30',608000,'2026-12-06 16:45:56.062249',8,6,NULL),
(68,330000,'SE-H00067','2026-02-13',NULL,'2026-12-06 16:45:56.062249','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'18:30:00',NULL,'BANK_TRANSFER','SUCCESS',36,10,'Cao điểm buổi tối +10%',0,NULL,'17:00:00','COMPLETED','17:00 - 18:30',363000,'2026-12-06 16:45:56.062249',9,7,NULL),
(69,675000,'SE-H00068','2026-02-15',NULL,'2026-12-06 16:45:56.062249','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'20:00:00',NULL,'BANK_TRANSFER','SUCCESS',60,-10,'Ưu đãi cuối tuần -10%',0,NULL,'18:30:00','COMPLETED','18:30 - 20:00',608000,'2026-12-06 16:45:56.062249',10,6,NULL),
(70,180000,'SE-H00069','2026-02-24',NULL,'2026-12-06 16:45:56.072251','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'10:30:00',NULL,'BANK_TRANSFER','SUCCESS',15,-15,'Giờ thấp điểm trưa -15%',0,NULL,'09:00:00','COMPLETED','09:00 - 10:30',153000,'2026-12-06 16:45:56.072251',10,8,NULL),
(71,675000,'SE-H00070','2026-02-15',NULL,'2026-12-06 16:45:56.075091','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'09:00:00',NULL,'BANK_TRANSFER','SUCCESS',60,-10,'Ưu đãi cuối tuần -10%',0,NULL,'07:30:00','COMPLETED','07:30 - 09:00',608000,'2026-12-06 16:45:56.075091',10,6,NULL),
(72,450000,'SE-H00071','2026-02-10',NULL,'2026-12-06 16:45:56.077055','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'18:30:00',NULL,'BANK_TRANSFER','SUCCESS',49,10,'Cao điểm buổi tối +10%',0,NULL,'17:00:00','COMPLETED','17:00 - 18:30',495000,'2026-12-06 16:45:56.077055',10,9,NULL),
(73,450000,'SE-H00072','2026-02-21',NULL,'2026-12-06 16:45:56.08029','lan.player@sportevent.vn','Nguyễn Thị Lan','0911000011',NULL,'22:00:00',NULL,'BANK_TRANSFER','SUCCESS',40,-10,'Ưu đãi cuối tuần -10%',0,NULL,'20:30:00','COMPLETED','20:30 - 22:00',405000,'2026-12-06 16:45:56.08029',8,9,NULL),
(74,675000,'SE-H00073','2026-02-20',NULL,'2026-12-06 16:45:56.081906','lan.player@sportevent.vn','Nguyễn Thị Lan','0911000011',NULL,'09:00:00',NULL,'BANK_TRANSFER','SUCCESS',54,-20,'Giờ vàng buổi sáng -20%',0,NULL,'07:30:00','COMPLETED','07:30 - 09:00',540000,'2026-12-06 16:45:56.081906',8,6,NULL),
(75,675000,'SE-H00074','2026-02-23',NULL,'2026-12-06 16:45:56.081906','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'16:30:00',NULL,'BANK_TRANSFER','SUCCESS',57,-15,'Giờ thấp điểm trưa -15%',0,NULL,'15:00:00','COMPLETED','15:00 - 16:30',574000,'2026-12-06 16:45:56.081906',9,6,NULL),
(76,675000,'SE-H00075','2026-03-27',NULL,'2026-12-06 16:45:56.081906','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'20:00:00',NULL,'BANK_TRANSFER','SUCCESS',74,10,'Cao điểm buổi tối +10%',0,NULL,'18:30:00','COMPLETED','18:30 - 20:00',743000,'2026-12-06 16:45:56.081906',4,6,NULL),
(77,180000,'SE-H00076','2026-03-12',NULL,'2026-12-06 16:45:56.081906','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'07:30:00',NULL,'BANK_TRANSFER','SUCCESS',14,-20,'Giờ vàng buổi sáng -20%',0,NULL,'06:00:00','COMPLETED','06:00 - 07:30',144000,'2026-12-06 16:45:56.081906',10,8,NULL),
(78,180000,'SE-H00077','2026-03-25',NULL,'2026-12-06 16:45:56.081906','lan.player@sportevent.vn','Nguyễn Thị Lan','0911000011',NULL,'10:30:00',NULL,'BANK_TRANSFER','SUCCESS',15,-15,'Giờ thấp điểm trưa -15%',0,NULL,'09:00:00','COMPLETED','09:00 - 10:30',153000,'2026-12-06 16:45:56.081906',8,8,NULL),
(79,675000,'SE-H00078','2026-03-17',NULL,'2026-12-06 16:45:56.095661','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'21:30:00',NULL,'BANK_TRANSFER','SUCCESS',74,10,'Cao điểm buổi tối +10%',0,NULL,'20:00:00','COMPLETED','20:00 - 21:30',743000,'2026-12-06 16:45:56.095661',4,6,NULL),
(80,330000,'SE-H00079','2026-03-10',NULL,'2026-12-06 16:45:56.095661','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'09:00:00',NULL,'BANK_TRANSFER','SUCCESS',26,-20,'Giờ vàng buổi sáng -20%',0,NULL,'07:30:00','COMPLETED','07:30 - 09:00',264000,'2026-12-06 16:45:56.095661',4,7,NULL);
INSERT INTO `bookings` (`id`,`base_price`,`booking_code`,`booking_date`,`cancel_reason`,`created_at`,`customer_email`,`customer_name`,`customer_phone`,`discount_amount`,`end_time`,`note`,`payment_method`,`payment_status`,`points_earned`,`price_adjust_percent`,`price_rules_note`,`reminder_sent`,`series_code`,`start_time`,`status`,`time_slot`,`total_price`,`updated_at`,`user_id`,`venue_id`,`voucher_code`) VALUES
(81,180000,'SE-H00080','2026-03-27',NULL,'2026-12-06 16:45:56.100704','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'22:00:00',NULL,'BANK_TRANSFER','SUCCESS',19,10,'Cao điểm buổi tối +10%',0,NULL,'20:30:00','COMPLETED','20:30 - 22:00',198000,'2026-12-06 16:45:56.100704',4,8,NULL),
(82,330000,'SE-H00081','2026-03-13',NULL,'2026-12-06 16:45:56.102532','lan.player@sportevent.vn','Nguyễn Thị Lan','0911000011',NULL,'18:30:00',NULL,'BANK_TRANSFER','SUCCESS',36,10,'Cao điểm buổi tối +10%',0,NULL,'17:00:00','COMPLETED','17:00 - 18:30',363000,'2026-12-06 16:45:56.102532',8,7,NULL),
(83,675000,'SE-H00082','2026-03-30',NULL,'2026-12-06 16:45:56.105397','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'07:30:00',NULL,'BANK_TRANSFER','SUCCESS',54,-20,'Giờ vàng buổi sáng -20%',0,NULL,'06:00:00','COMPLETED','06:00 - 07:30',540000,'2026-12-06 16:45:56.105397',4,6,NULL),
(84,675000,'SE-H00083','2026-03-30',NULL,'2026-12-06 16:45:56.107836','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'18:30:00',NULL,'BANK_TRANSFER','SUCCESS',74,10,'Cao điểm buổi tối +10%',0,NULL,'17:00:00','COMPLETED','17:00 - 18:30',743000,'2026-12-06 16:45:56.107836',4,6,NULL),
(85,180000,'SE-H00084','2026-03-22',NULL,'2026-12-06 16:45:56.110929','lan.player@sportevent.vn','Nguyễn Thị Lan','0911000011',NULL,'07:30:00',NULL,'BANK_TRANSFER','SUCCESS',16,-10,'Ưu đãi cuối tuần -10%',0,NULL,'06:00:00','COMPLETED','06:00 - 07:30',162000,'2026-12-06 16:45:56.110929',8,8,NULL),
(86,675000,'SE-H00085','2026-03-25',NULL,'2026-12-06 16:45:56.113568','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'21:30:00',NULL,'BANK_TRANSFER','SUCCESS',74,10,'Cao điểm buổi tối +10%',0,NULL,'20:00:00','COMPLETED','20:00 - 21:30',743000,'2026-12-06 16:45:56.113568',10,6,NULL),
(87,180000,'SE-H00086','2026-03-12',NULL,'2026-12-06 16:45:56.113568','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'22:00:00',NULL,'BANK_TRANSFER','SUCCESS',19,10,'Cao điểm buổi tối +10%',0,NULL,'20:30:00','COMPLETED','20:30 - 22:00',198000,'2026-12-06 16:45:56.113568',10,8,NULL),
(88,330000,'SE-H00087','2026-03-30',NULL,'2026-12-06 16:45:56.113568','lan.player@sportevent.vn','Nguyễn Thị Lan','0911000011',NULL,'16:30:00',NULL,'BANK_TRANSFER','SUCCESS',28,-15,'Giờ thấp điểm trưa -15%',0,NULL,'15:00:00','COMPLETED','15:00 - 16:30',281000,'2026-12-06 16:45:56.113568',8,7,NULL),
(89,675000,'SE-H00088','2026-04-01',NULL,'2026-12-06 16:45:56.113568','lan.player@sportevent.vn','Nguyễn Thị Lan','0911000011',NULL,'23:00:00',NULL,'BANK_TRANSFER','SUCCESS',67,0,NULL,0,NULL,'21:30:00','COMPLETED','21:30 - 23:00',675000,'2026-12-06 16:45:56.113568',8,6,NULL),
(90,675000,'SE-H00089','2026-04-21',NULL,'2026-12-06 16:45:56.129741','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'21:30:00',NULL,'BANK_TRANSFER','SUCCESS',74,10,'Cao điểm buổi tối +10%',0,NULL,'20:00:00','COMPLETED','20:00 - 21:30',743000,'2026-12-06 16:45:56.129741',10,6,NULL),
(91,675000,'SE-H00090','2026-04-05',NULL,'2026-12-06 16:45:56.129741','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'09:00:00',NULL,'BANK_TRANSFER','SUCCESS',60,-10,'Ưu đãi cuối tuần -10%',0,NULL,'07:30:00','COMPLETED','07:30 - 09:00',608000,'2026-12-06 16:45:56.129741',10,6,NULL),
(92,450000,'SE-H00091','2026-04-01',NULL,'2026-12-06 16:45:56.139061','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'22:00:00',NULL,'BANK_TRANSFER','SUCCESS',49,10,'Cao điểm buổi tối +10%',0,NULL,'20:30:00','COMPLETED','20:30 - 22:00',495000,'2026-12-06 16:45:56.139061',10,9,NULL),
(93,330000,'SE-H00092','2026-04-10',NULL,'2026-12-06 16:45:56.142316','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'22:00:00',NULL,'BANK_TRANSFER','SUCCESS',36,10,'Cao điểm buổi tối +10%',0,NULL,'20:30:00','COMPLETED','20:30 - 22:00',363000,'2026-12-06 16:45:56.142316',10,7,NULL),
(94,330000,'SE-H00093','2026-04-16',NULL,'2026-12-06 16:45:56.144424','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'18:30:00',NULL,'BANK_TRANSFER','SUCCESS',36,10,'Cao điểm buổi tối +10%',0,NULL,'17:00:00','COMPLETED','17:00 - 18:30',363000,'2026-12-06 16:45:56.144424',10,7,NULL),
(95,330000,'SE-H00094','2026-04-18',NULL,'2026-12-06 16:45:56.147088','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'20:30:00',NULL,'BANK_TRANSFER','SUCCESS',29,-10,'Ưu đãi cuối tuần -10%',0,NULL,'19:00:00','COMPLETED','19:00 - 20:30',297000,'2026-12-06 16:45:56.147088',10,7,NULL),
(96,450000,'SE-H00095','2026-04-05',NULL,'2026-12-06 16:45:56.147088','lan.player@sportevent.vn','Nguyễn Thị Lan','0911000011',NULL,'09:00:00',NULL,'BANK_TRANSFER','SUCCESS',40,-10,'Ưu đãi cuối tuần -10%',0,NULL,'07:30:00','COMPLETED','07:30 - 09:00',405000,'2026-12-06 16:45:56.147088',8,9,NULL),
(97,450000,'SE-H00096','2026-04-02',NULL,'2026-12-06 16:45:56.147088','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'10:30:00',NULL,'BANK_TRANSFER','SUCCESS',38,-15,'Giờ thấp điểm trưa -15%',0,NULL,'09:00:00','COMPLETED','09:00 - 10:30',383000,'2026-12-06 16:45:56.147088',4,9,NULL),
(98,180000,'SE-H00097','2026-04-18',NULL,'2026-12-06 16:45:56.158019','lan.player@sportevent.vn','Nguyễn Thị Lan','0911000011',NULL,'09:00:00',NULL,'BANK_TRANSFER','SUCCESS',16,-10,'Ưu đãi cuối tuần -10%',0,NULL,'07:30:00','COMPLETED','07:30 - 09:00',162000,'2026-12-06 16:45:56.158019',8,8,NULL),
(99,675000,'SE-H00098','2026-04-14',NULL,'2026-12-06 16:45:56.158019','lan.player@sportevent.vn','Nguyễn Thị Lan','0911000011',NULL,'18:30:00',NULL,'BANK_TRANSFER','SUCCESS',74,10,'Cao điểm buổi tối +10%',0,NULL,'17:00:00','COMPLETED','17:00 - 18:30',743000,'2026-12-06 16:45:56.158019',8,6,NULL),
(100,180000,'SE-H00099','2026-04-02',NULL,'2026-12-06 16:45:56.162694','lan.player@sportevent.vn','Nguyễn Thị Lan','0911000011',NULL,'22:00:00',NULL,'BANK_TRANSFER','SUCCESS',19,10,'Cao điểm buổi tối +10%',0,NULL,'20:30:00','COMPLETED','20:30 - 22:00',198000,'2026-12-06 16:45:56.162694',8,8,NULL),
(101,675000,'SE-H00100','2026-04-02',NULL,'2026-12-06 16:45:56.162694','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'21:30:00',NULL,'BANK_TRANSFER','SUCCESS',74,10,'Cao điểm buổi tối +10%',0,NULL,'20:00:00','COMPLETED','20:00 - 21:30',743000,'2026-12-06 16:45:56.162694',9,6,NULL),
(102,450000,'SE-H00101','2026-05-10',NULL,'2026-12-06 16:45:56.162694','lan.player@sportevent.vn','Nguyễn Thị Lan','0911000011',NULL,'18:30:00',NULL,'BANK_TRANSFER','SUCCESS',40,-10,'Ưu đãi cuối tuần -10%',0,NULL,'17:00:00','COMPLETED','17:00 - 18:30',405000,'2026-12-06 16:45:56.162694',8,9,NULL),
(103,675000,'SE-H00102','2026-05-07',NULL,'2026-12-06 16:45:56.17352','lan.player@sportevent.vn','Nguyễn Thị Lan','0911000011',NULL,'23:00:00',NULL,'BANK_TRANSFER','SUCCESS',67,0,NULL,0,NULL,'21:30:00','COMPLETED','21:30 - 23:00',675000,'2026-12-06 16:45:56.17352',8,6,NULL),
(104,450000,'SE-H00103','2026-05-12',NULL,'2026-12-06 16:45:56.177498','lan.player@sportevent.vn','Nguyễn Thị Lan','0911000011',NULL,'16:30:00',NULL,'BANK_TRANSFER','SUCCESS',38,-15,'Giờ thấp điểm trưa -15%',0,NULL,'15:00:00','COMPLETED','15:00 - 16:30',383000,'2026-12-06 16:45:56.177498',8,9,NULL),
(105,180000,'SE-H00104','2026-05-06',NULL,'2026-12-06 16:45:56.180391','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'10:30:00',NULL,'BANK_TRANSFER','SUCCESS',15,-15,'Giờ thấp điểm trưa -15%',0,NULL,'09:00:00','COMPLETED','09:00 - 10:30',153000,'2026-12-06 16:45:56.180391',10,8,NULL),
(106,330000,'SE-H00105','2026-05-18',NULL,'2026-12-06 16:45:56.180391','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'18:30:00',NULL,'BANK_TRANSFER','SUCCESS',36,10,'Cao điểm buổi tối +10%',0,NULL,'17:00:00','COMPLETED','17:00 - 18:30',363000,'2026-12-06 16:45:56.180391',4,7,NULL),
(107,450000,'SE-H00106','2026-05-29',NULL,'2026-12-06 16:45:56.180391','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'10:30:00',NULL,'BANK_TRANSFER','SUCCESS',38,-15,'Giờ thấp điểm trưa -15%',0,NULL,'09:00:00','COMPLETED','09:00 - 10:30',383000,'2026-12-06 16:45:56.180391',4,9,NULL),
(108,675000,'SE-H00107','2026-05-31',NULL,'2026-12-06 16:45:56.180391','lan.player@sportevent.vn','Nguyễn Thị Lan','0911000011',NULL,'20:00:00',NULL,'BANK_TRANSFER','SUCCESS',60,-10,'Ưu đãi cuối tuần -10%',0,NULL,'18:30:00','COMPLETED','18:30 - 20:00',608000,'2026-12-06 16:45:56.180391',8,6,NULL),
(109,180000,'SE-H00108','2026-05-09',NULL,'2026-12-06 16:45:56.180391','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'07:30:00',NULL,'BANK_TRANSFER','SUCCESS',16,-10,'Ưu đãi cuối tuần -10%',0,NULL,'06:00:00','COMPLETED','06:00 - 07:30',162000,'2026-12-06 16:45:56.180391',9,8,NULL),
(110,675000,'SE-H00109','2026-05-28',NULL,'2026-12-06 16:45:56.195656','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'16:30:00',NULL,'BANK_TRANSFER','SUCCESS',57,-15,'Giờ thấp điểm trưa -15%',0,NULL,'15:00:00','COMPLETED','15:00 - 16:30',574000,'2026-12-06 16:45:56.195656',9,6,NULL),
(111,330000,'SE-H00110','2026-05-03',NULL,'2026-12-06 16:45:56.195656','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'22:00:00',NULL,'BANK_TRANSFER','SUCCESS',29,-10,'Ưu đãi cuối tuần -10%',0,NULL,'20:30:00','COMPLETED','20:30 - 22:00',297000,'2026-12-06 16:45:56.195656',10,7,NULL),
(112,330000,'SE-H00111','2026-05-27',NULL,'2026-12-06 16:45:56.195656','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'16:30:00',NULL,'BANK_TRANSFER','SUCCESS',28,-15,'Giờ thấp điểm trưa -15%',0,NULL,'15:00:00','COMPLETED','15:00 - 16:30',281000,'2026-12-06 16:45:56.195656',10,7,NULL),
(113,450000,'SE-H00112','2026-05-01',NULL,'2026-12-06 16:45:56.206689','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'09:00:00',NULL,'BANK_TRANSFER','SUCCESS',36,-20,'Giờ vàng buổi sáng -20%',0,NULL,'07:30:00','COMPLETED','07:30 - 09:00',360000,'2026-12-06 16:45:56.206689',4,9,NULL),
(114,450000,'SE-H00113','2026-05-22',NULL,'2026-12-06 16:45:56.209572','lan.player@sportevent.vn','Nguyễn Thị Lan','0911000011',NULL,'10:30:00',NULL,'BANK_TRANSFER','SUCCESS',38,-15,'Giờ thấp điểm trưa -15%',0,NULL,'09:00:00','COMPLETED','09:00 - 10:30',383000,'2026-12-06 16:45:56.209572',8,9,NULL),
(115,450000,'SE-H00114','2026-05-01',NULL,'2026-12-06 16:45:56.213142','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'20:30:00',NULL,'BANK_TRANSFER','SUCCESS',49,10,'Cao điểm buổi tối +10%',0,NULL,'19:00:00','COMPLETED','19:00 - 20:30',495000,'2026-12-06 16:45:56.213142',10,9,NULL),
(116,330000,'SE-H00115','2026-05-07',NULL,'2026-12-06 16:45:56.213715','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'10:30:00',NULL,'BANK_TRANSFER','SUCCESS',28,-15,'Giờ thấp điểm trưa -15%',0,NULL,'09:00:00','COMPLETED','09:00 - 10:30',281000,'2026-12-06 16:45:56.213715',9,7,NULL),
(117,450000,'SE-H00116','2026-06-17',NULL,'2026-12-06 16:45:56.213715','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'18:30:00',NULL,'BANK_TRANSFER','SUCCESS',49,10,'Cao điểm buổi tối +10%',0,NULL,'17:00:00','COMPLETED','17:00 - 18:30',495000,'2026-12-06 16:45:56.213715',4,9,NULL),
(118,675000,'SE-H00117','2026-06-22',NULL,'2026-12-06 16:45:56.213715','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'07:30:00',NULL,'BANK_TRANSFER','SUCCESS',54,-20,'Giờ vàng buổi sáng -20%',0,NULL,'06:00:00','COMPLETED','06:00 - 07:30',540000,'2026-12-06 16:45:56.213715',4,6,NULL),
(119,330000,'SE-H00118','2026-06-12',NULL,'2026-12-06 16:45:56.347065','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'09:00:00',NULL,'BANK_TRANSFER','SUCCESS',26,-20,'Giờ vàng buổi sáng -20%',0,NULL,'07:30:00','COMPLETED','07:30 - 09:00',264000,'2026-12-06 16:45:56.347065',9,7,NULL),
(120,180000,'SE-H00119','2026-06-05',NULL,'2026-12-06 16:45:56.347065','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'09:00:00',NULL,'BANK_TRANSFER','SUCCESS',14,-20,'Giờ vàng buổi sáng -20%',0,NULL,'07:30:00','COMPLETED','07:30 - 09:00',144000,'2026-12-06 16:45:56.347065',10,8,NULL);
INSERT INTO `bookings` (`id`,`base_price`,`booking_code`,`booking_date`,`cancel_reason`,`created_at`,`customer_email`,`customer_name`,`customer_phone`,`discount_amount`,`end_time`,`note`,`payment_method`,`payment_status`,`points_earned`,`price_adjust_percent`,`price_rules_note`,`reminder_sent`,`series_code`,`start_time`,`status`,`time_slot`,`total_price`,`updated_at`,`user_id`,`venue_id`,`voucher_code`) VALUES
(121,330000,'SE-H00120','2026-06-02',NULL,'2026-12-06 16:45:56.347065','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'07:30:00',NULL,'BANK_TRANSFER','SUCCESS',26,-20,'Giờ vàng buổi sáng -20%',0,NULL,'06:00:00','COMPLETED','06:00 - 07:30',264000,'2026-12-06 16:45:56.347065',9,7,NULL),
(122,450000,'SE-H00121','2026-06-16',NULL,'2026-12-06 16:45:56.347065','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'20:30:00',NULL,'BANK_TRANSFER','SUCCESS',49,10,'Cao điểm buổi tối +10%',0,NULL,'19:00:00','COMPLETED','19:00 - 20:30',495000,'2026-12-06 16:45:56.347065',4,9,NULL),
(123,180000,'SE-H00122','2026-06-25',NULL,'2026-12-06 16:45:56.35802','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'18:30:00',NULL,'BANK_TRANSFER','SUCCESS',19,10,'Cao điểm buổi tối +10%',0,NULL,'17:00:00','COMPLETED','17:00 - 18:30',198000,'2026-12-06 16:45:56.35802',10,8,NULL),
(124,450000,'SE-H00123','2026-06-24',NULL,'2026-12-06 16:45:56.35802','lan.player@sportevent.vn','Nguyễn Thị Lan','0911000011',NULL,'16:30:00',NULL,'BANK_TRANSFER','SUCCESS',38,-15,'Giờ thấp điểm trưa -15%',0,NULL,'15:00:00','COMPLETED','15:00 - 16:30',383000,'2026-12-06 16:45:56.35802',8,9,NULL),
(125,675000,'SE-H00124','2026-06-03',NULL,'2026-12-06 16:45:56.362226','lan.player@sportevent.vn','Nguyễn Thị Lan','0911000011',NULL,'21:30:00',NULL,'BANK_TRANSFER','SUCCESS',74,10,'Cao điểm buổi tối +10%',0,NULL,'20:00:00','COMPLETED','20:00 - 21:30',743000,'2026-12-06 16:45:56.362226',8,6,NULL),
(126,330000,'SE-H00125','2026-06-25',NULL,'2026-12-06 16:45:56.396556','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'20:30:00',NULL,'BANK_TRANSFER','SUCCESS',36,10,'Cao điểm buổi tối +10%',0,NULL,'19:00:00','COMPLETED','19:00 - 20:30',363000,'2026-12-06 16:45:56.396556',4,7,NULL),
(127,675000,'SE-H00126','2026-06-29',NULL,'2026-12-06 16:45:56.396556','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'18:30:00',NULL,'BANK_TRANSFER','SUCCESS',74,10,'Cao điểm buổi tối +10%',0,NULL,'17:00:00','COMPLETED','17:00 - 18:30',743000,'2026-12-06 16:45:56.396556',9,6,NULL),
(128,675000,'SE-H00127','2026-06-24',NULL,'2026-12-06 16:45:56.407788','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'18:30:00',NULL,'BANK_TRANSFER','SUCCESS',74,10,'Cao điểm buổi tối +10%',0,NULL,'17:00:00','COMPLETED','17:00 - 18:30',743000,'2026-12-06 16:45:56.407788',4,6,NULL),
(129,330000,'SE-H00128','2026-06-01',NULL,'2026-12-06 16:45:56.411904','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'10:30:00',NULL,'BANK_TRANSFER','SUCCESS',28,-15,'Giờ thấp điểm trưa -15%',0,NULL,'09:00:00','COMPLETED','09:00 - 10:30',281000,'2026-12-06 16:45:56.411904',10,7,NULL),
(130,450000,'SE-H00129','2026-06-20',NULL,'2026-12-06 16:45:56.413605','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'20:30:00',NULL,'BANK_TRANSFER','SUCCESS',40,-10,'Ưu đãi cuối tuần -10%',0,NULL,'19:00:00','COMPLETED','19:00 - 20:30',405000,'2026-12-06 16:45:56.413605',10,9,NULL),
(131,180000,'SE-H00130','2026-07-10',NULL,'2026-12-06 16:45:56.413605','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'07:30:00',NULL,'BANK_TRANSFER','SUCCESS',14,-20,'Giờ vàng buổi sáng -20%',0,NULL,'06:00:00','COMPLETED','06:00 - 07:30',144000,'2026-12-06 16:45:56.413605',10,8,NULL),
(132,180000,'SE-H00131','2026-07-16',NULL,'2026-12-06 16:45:56.413605','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'07:30:00',NULL,'BANK_TRANSFER','SUCCESS',14,-20,'Giờ vàng buổi sáng -20%',0,NULL,'06:00:00','COMPLETED','06:00 - 07:30',144000,'2026-12-06 16:45:56.413605',9,8,NULL),
(133,330000,'SE-H00132','2026-07-05',NULL,'2026-12-06 16:45:56.413605','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'22:00:00',NULL,'BANK_TRANSFER','SUCCESS',29,-10,'Ưu đãi cuối tuần -10%',0,NULL,'20:30:00','COMPLETED','20:30 - 22:00',297000,'2026-12-06 16:45:56.413605',10,7,NULL),
(134,450000,'SE-H00133','2026-07-31',NULL,'2026-12-06 16:45:56.413605','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'10:30:00',NULL,'BANK_TRANSFER','SUCCESS',38,-15,'Giờ thấp điểm trưa -15%',0,NULL,'09:00:00','COMPLETED','09:00 - 10:30',383000,'2026-12-06 16:45:56.413605',9,9,NULL),
(135,675000,'SE-H00134','2026-07-17',NULL,'2026-12-06 16:45:56.413605','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'23:00:00',NULL,'BANK_TRANSFER','SUCCESS',67,0,NULL,0,NULL,'21:30:00','COMPLETED','21:30 - 23:00',675000,'2026-12-06 16:45:56.413605',4,6,NULL),
(136,450000,'SE-H00135','2026-07-19',NULL,'2026-12-06 16:45:56.413605','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'09:00:00',NULL,'BANK_TRANSFER','SUCCESS',40,-10,'Ưu đãi cuối tuần -10%',0,NULL,'07:30:00','COMPLETED','07:30 - 09:00',405000,'2026-12-06 16:45:56.413605',9,9,NULL),
(137,330000,'SE-H00136','2026-07-04',NULL,'2026-12-06 16:45:56.413605','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'09:00:00',NULL,'BANK_TRANSFER','SUCCESS',29,-10,'Ưu đãi cuối tuần -10%',0,NULL,'07:30:00','COMPLETED','07:30 - 09:00',297000,'2026-12-06 16:45:56.413605',10,7,NULL),
(138,675000,'SE-H00137','2026-07-16',NULL,'2026-12-06 16:45:56.413605','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'18:30:00',NULL,'BANK_TRANSFER','SUCCESS',74,10,'Cao điểm buổi tối +10%',0,NULL,'17:00:00','COMPLETED','17:00 - 18:30',743000,'2026-12-06 16:45:56.413605',4,6,NULL),
(139,450000,'SE-H00138','2026-07-22',NULL,'2026-12-06 16:45:56.42897','lan.player@sportevent.vn','Nguyễn Thị Lan','0911000011',NULL,'18:30:00',NULL,'BANK_TRANSFER','SUCCESS',49,10,'Cao điểm buổi tối +10%',0,NULL,'17:00:00','COMPLETED','17:00 - 18:30',495000,'2026-12-06 16:45:56.42897',8,9,NULL),
(140,675000,'SE-H00139','2026-07-19',NULL,'2026-12-06 16:45:56.42897','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'21:30:00',NULL,'BANK_TRANSFER','SUCCESS',60,-10,'Ưu đãi cuối tuần -10%',0,NULL,'20:00:00','COMPLETED','20:00 - 21:30',608000,'2026-12-06 16:45:56.42897',4,6,NULL),
(141,450000,'SE-H00140','2026-07-03',NULL,'2026-12-06 16:45:56.42897','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'18:30:00',NULL,'BANK_TRANSFER','SUCCESS',49,10,'Cao điểm buổi tối +10%',0,NULL,'17:00:00','COMPLETED','17:00 - 18:30',495000,'2026-12-06 16:45:56.42897',4,9,NULL),
(142,675000,'SE-H00141','2026-07-07',NULL,'2026-12-06 16:45:56.42897','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'09:00:00',NULL,'BANK_TRANSFER','SUCCESS',54,-20,'Giờ vàng buổi sáng -20%',0,NULL,'07:30:00','COMPLETED','07:30 - 09:00',540000,'2026-12-06 16:45:56.42897',10,6,NULL),
(143,330000,'SE-H00142','2026-07-05',NULL,'2026-12-06 16:45:56.42897','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'16:30:00',NULL,'BANK_TRANSFER','SUCCESS',29,-10,'Ưu đãi cuối tuần -10%',0,NULL,'15:00:00','COMPLETED','15:00 - 16:30',297000,'2026-12-06 16:45:56.42897',10,7,NULL),
(144,180000,'SE-H00143','2026-07-28',NULL,'2026-12-06 16:45:56.44049','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'20:30:00',NULL,'BANK_TRANSFER','SUCCESS',19,10,'Cao điểm buổi tối +10%',0,NULL,'19:00:00','COMPLETED','19:00 - 20:30',198000,'2026-12-06 16:45:56.44049',4,8,NULL),
(145,330000,'SE-H00144','2026-07-16',NULL,'2026-12-06 16:45:56.441628','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'10:30:00',NULL,'BANK_TRANSFER','SUCCESS',28,-15,'Giờ thấp điểm trưa -15%',0,NULL,'09:00:00','COMPLETED','09:00 - 10:30',281000,'2026-12-06 16:45:56.441628',10,7,NULL),
(146,180000,'SE-H00145','2026-08-04',NULL,'2026-12-06 16:45:56.444209','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'16:30:00',NULL,'BANK_TRANSFER','SUCCESS',15,-15,'Giờ thấp điểm trưa -15%',0,NULL,'15:00:00','COMPLETED','15:00 - 16:30',153000,'2026-12-06 16:45:56.444209',10,8,NULL),
(147,450000,'SE-H00146','2026-08-12',NULL,'2026-12-06 16:45:56.447047','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'09:00:00',NULL,'BANK_TRANSFER','SUCCESS',36,-20,'Giờ vàng buổi sáng -20%',0,NULL,'07:30:00','COMPLETED','07:30 - 09:00',360000,'2026-12-06 16:45:56.447047',10,9,NULL),
(148,330000,'SE-H00147','2026-08-02',NULL,'2026-12-06 16:45:56.447047','lan.player@sportevent.vn','Nguyễn Thị Lan','0911000011',NULL,'16:30:00',NULL,'BANK_TRANSFER','SUCCESS',29,-10,'Ưu đãi cuối tuần -10%',0,NULL,'15:00:00','COMPLETED','15:00 - 16:30',297000,'2026-12-06 16:45:56.447047',8,7,NULL),
(149,450000,'SE-H00148','2026-08-28',NULL,'2026-12-06 16:45:56.447047','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'09:00:00',NULL,'BANK_TRANSFER','SUCCESS',36,-20,'Giờ vàng buổi sáng -20%',0,NULL,'07:30:00','COMPLETED','07:30 - 09:00',360000,'2026-12-06 16:45:56.447047',9,9,NULL),
(150,180000,'SE-H00149','2026-08-11',NULL,'2026-12-06 16:45:56.447047','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'20:30:00',NULL,'BANK_TRANSFER','SUCCESS',19,10,'Cao điểm buổi tối +10%',0,NULL,'19:00:00','COMPLETED','19:00 - 20:30',198000,'2026-12-06 16:45:56.447047',4,8,NULL),
(151,450000,'SE-H00150','2026-08-18',NULL,'2026-12-06 16:45:56.447047','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'16:30:00',NULL,'BANK_TRANSFER','SUCCESS',38,-15,'Giờ thấp điểm trưa -15%',0,NULL,'15:00:00','COMPLETED','15:00 - 16:30',383000,'2026-12-06 16:45:56.447047',4,9,NULL),
(152,180000,'SE-H00151','2026-08-13',NULL,'2026-12-06 16:45:56.447047','lan.player@sportevent.vn','Nguyễn Thị Lan','0911000011',NULL,'20:30:00',NULL,'BANK_TRANSFER','SUCCESS',19,10,'Cao điểm buổi tối +10%',0,NULL,'19:00:00','COMPLETED','19:00 - 20:30',198000,'2026-12-06 16:45:56.447047',8,8,NULL),
(153,450000,'SE-H00152','2026-08-11',NULL,'2026-12-06 16:45:56.458108','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'10:30:00',NULL,'BANK_TRANSFER','SUCCESS',38,-15,'Giờ thấp điểm trưa -15%',0,NULL,'09:00:00','COMPLETED','09:00 - 10:30',383000,'2026-12-06 16:45:56.458108',9,9,NULL),
(154,450000,'SE-H00153','2026-08-13',NULL,'2026-12-06 16:45:56.462313','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'22:00:00',NULL,'BANK_TRANSFER','SUCCESS',49,10,'Cao điểm buổi tối +10%',0,NULL,'20:30:00','COMPLETED','20:30 - 22:00',495000,'2026-12-06 16:45:56.462313',4,9,NULL),
(155,330000,'SE-H00154','2026-08-07',NULL,'2026-12-06 16:45:56.473386','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'10:30:00',NULL,'BANK_TRANSFER','SUCCESS',28,-15,'Giờ thấp điểm trưa -15%',0,NULL,'09:00:00','COMPLETED','09:00 - 10:30',281000,'2026-12-06 16:45:56.473386',4,7,NULL),
(156,675000,'SE-H00155','2026-08-21',NULL,'2026-12-06 16:45:56.477623','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'16:30:00',NULL,'BANK_TRANSFER','SUCCESS',57,-15,'Giờ thấp điểm trưa -15%',0,NULL,'15:00:00','COMPLETED','15:00 - 16:30',574000,'2026-12-06 16:45:56.477623',10,6,NULL),
(157,330000,'SE-H00156','2026-08-05',NULL,'2026-12-06 16:45:56.478756','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'09:00:00',NULL,'BANK_TRANSFER','SUCCESS',26,-20,'Giờ vàng buổi sáng -20%',0,NULL,'07:30:00','COMPLETED','07:30 - 09:00',264000,'2026-12-06 16:45:56.478756',4,7,NULL),
(158,675000,'SE-H00157','2026-08-13',NULL,'2026-12-06 16:45:56.480326','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'16:30:00',NULL,'BANK_TRANSFER','SUCCESS',57,-15,'Giờ thấp điểm trưa -15%',0,NULL,'15:00:00','COMPLETED','15:00 - 16:30',574000,'2026-12-06 16:45:56.480326',9,6,NULL),
(159,675000,'SE-H00158','2026-08-10',NULL,'2026-12-06 16:45:56.480326','lan.player@sportevent.vn','Nguyễn Thị Lan','0911000011',NULL,'20:00:00',NULL,'BANK_TRANSFER','SUCCESS',74,10,'Cao điểm buổi tối +10%',0,NULL,'18:30:00','COMPLETED','18:30 - 20:00',743000,'2026-12-06 16:45:56.480326',8,6,NULL),
(160,675000,'SE-H00159','2026-08-08',NULL,'2026-12-06 16:45:56.480326','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'16:30:00',NULL,'BANK_TRANSFER','SUCCESS',60,-10,'Ưu đãi cuối tuần -10%',0,NULL,'15:00:00','COMPLETED','15:00 - 16:30',608000,'2026-12-06 16:45:56.480326',9,6,NULL);
INSERT INTO `bookings` (`id`,`base_price`,`booking_code`,`booking_date`,`cancel_reason`,`created_at`,`customer_email`,`customer_name`,`customer_phone`,`discount_amount`,`end_time`,`note`,`payment_method`,`payment_status`,`points_earned`,`price_adjust_percent`,`price_rules_note`,`reminder_sent`,`series_code`,`start_time`,`status`,`time_slot`,`total_price`,`updated_at`,`user_id`,`venue_id`,`voucher_code`) VALUES
(161,450000,'SE-H00160','2026-08-31',NULL,'2026-12-06 16:45:56.480326','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'22:00:00',NULL,'BANK_TRANSFER','SUCCESS',49,10,'Cao điểm buổi tối +10%',0,NULL,'20:30:00','COMPLETED','20:30 - 22:00',495000,'2026-12-06 16:45:56.480326',9,9,NULL),
(162,180000,'SE-H00161','2026-08-15',NULL,'2026-12-06 16:45:56.480326','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'09:00:00',NULL,'BANK_TRANSFER','SUCCESS',16,-10,'Ưu đãi cuối tuần -10%',0,NULL,'07:30:00','COMPLETED','07:30 - 09:00',162000,'2026-12-06 16:45:56.480326',9,8,NULL),
(163,330000,'SE-H00162','2026-08-14',NULL,'2026-12-06 16:45:56.480326','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'20:30:00',NULL,'BANK_TRANSFER','SUCCESS',36,10,'Cao điểm buổi tối +10%',0,NULL,'19:00:00','COMPLETED','19:00 - 20:30',363000,'2026-12-06 16:45:56.480326',10,7,NULL),
(164,450000,'SE-H00163','2026-09-10',NULL,'2026-12-06 16:45:56.480326','lan.player@sportevent.vn','Nguyễn Thị Lan','0911000011',NULL,'07:30:00',NULL,'BANK_TRANSFER','SUCCESS',36,-20,'Giờ vàng buổi sáng -20%',0,NULL,'06:00:00','COMPLETED','06:00 - 07:30',360000,'2026-12-06 16:45:56.480326',8,9,NULL),
(165,675000,'SE-H00164','2026-09-26',NULL,'2026-12-06 16:45:56.480326','lan.player@sportevent.vn','Nguyễn Thị Lan','0911000011',NULL,'18:30:00',NULL,'BANK_TRANSFER','SUCCESS',60,-10,'Ưu đãi cuối tuần -10%',0,NULL,'17:00:00','COMPLETED','17:00 - 18:30',608000,'2026-12-06 16:45:56.480326',8,6,NULL),
(166,450000,'SE-H00165','2026-09-14',NULL,'2026-12-06 16:45:56.480326','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'09:00:00',NULL,'BANK_TRANSFER','SUCCESS',36,-20,'Giờ vàng buổi sáng -20%',0,NULL,'07:30:00','COMPLETED','07:30 - 09:00',360000,'2026-12-06 16:45:56.480326',4,9,NULL),
(167,180000,'SE-H00166','2026-09-03',NULL,'2026-12-06 16:45:56.480326','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'22:00:00',NULL,'BANK_TRANSFER','SUCCESS',19,10,'Cao điểm buổi tối +10%',0,NULL,'20:30:00','COMPLETED','20:30 - 22:00',198000,'2026-12-06 16:45:56.480326',9,8,NULL),
(168,450000,'SE-H00167','2026-09-24',NULL,'2026-12-06 16:45:56.495628','lan.player@sportevent.vn','Nguyễn Thị Lan','0911000011',NULL,'20:30:00',NULL,'BANK_TRANSFER','SUCCESS',49,10,'Cao điểm buổi tối +10%',0,NULL,'19:00:00','COMPLETED','19:00 - 20:30',495000,'2026-12-06 16:45:56.495628',8,9,NULL),
(169,180000,'SE-H00168','2026-09-17',NULL,'2026-12-06 16:45:56.495628','lan.player@sportevent.vn','Nguyễn Thị Lan','0911000011',NULL,'07:30:00',NULL,'BANK_TRANSFER','SUCCESS',14,-20,'Giờ vàng buổi sáng -20%',0,NULL,'06:00:00','COMPLETED','06:00 - 07:30',144000,'2026-12-06 16:45:56.495628',8,8,NULL),
(170,675000,'SE-H00169','2026-09-04',NULL,'2026-12-06 16:45:56.495628','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'21:30:00',NULL,'BANK_TRANSFER','SUCCESS',74,10,'Cao điểm buổi tối +10%',0,NULL,'20:00:00','COMPLETED','20:00 - 21:30',743000,'2026-12-06 16:45:56.495628',10,6,NULL),
(171,180000,'SE-H00170','2026-09-09',NULL,'2026-12-06 16:45:56.495628','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'07:30:00',NULL,'BANK_TRANSFER','SUCCESS',14,-20,'Giờ vàng buổi sáng -20%',0,NULL,'06:00:00','COMPLETED','06:00 - 07:30',144000,'2026-12-06 16:45:56.495628',4,8,NULL),
(172,450000,'SE-H00171','2026-09-18',NULL,'2026-12-06 16:45:56.495628','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'16:30:00',NULL,'BANK_TRANSFER','SUCCESS',38,-15,'Giờ thấp điểm trưa -15%',0,NULL,'15:00:00','COMPLETED','15:00 - 16:30',383000,'2026-12-06 16:45:56.495628',4,9,NULL),
(173,675000,'SE-H00172','2026-09-22',NULL,'2026-12-06 16:45:56.495628','lan.player@sportevent.vn','Nguyễn Thị Lan','0911000011',NULL,'16:30:00',NULL,'BANK_TRANSFER','SUCCESS',57,-15,'Giờ thấp điểm trưa -15%',0,NULL,'15:00:00','COMPLETED','15:00 - 16:30',574000,'2026-12-06 16:45:56.495628',8,6,NULL),
(174,330000,'SE-H00173','2026-09-16',NULL,'2026-12-06 16:45:56.506844','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'09:00:00',NULL,'BANK_TRANSFER','SUCCESS',26,-20,'Giờ vàng buổi sáng -20%',0,NULL,'07:30:00','COMPLETED','07:30 - 09:00',264000,'2026-12-06 16:45:56.506844',4,7,NULL),
(175,450000,'SE-H00174','2026-09-11',NULL,'2026-12-06 16:45:56.512225','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'18:30:00',NULL,'BANK_TRANSFER','SUCCESS',49,10,'Cao điểm buổi tối +10%',0,NULL,'17:00:00','COMPLETED','17:00 - 18:30',495000,'2026-12-06 16:45:56.512225',9,9,NULL),
(176,675000,'SE-H00175','2026-09-20',NULL,'2026-12-06 16:45:56.513328','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'20:00:00',NULL,'BANK_TRANSFER','SUCCESS',60,-10,'Ưu đãi cuối tuần -10%',0,NULL,'18:30:00','COMPLETED','18:30 - 20:00',608000,'2026-12-06 16:45:56.513328',10,6,NULL),
(177,450000,'SE-H00176','2026-09-20',NULL,'2026-12-06 16:45:56.513328','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'10:30:00',NULL,'BANK_TRANSFER','SUCCESS',40,-10,'Ưu đãi cuối tuần -10%',0,NULL,'09:00:00','COMPLETED','09:00 - 10:30',405000,'2026-12-06 16:45:56.513328',10,9,NULL),
(178,450000,'SE-H00177','2026-09-17',NULL,'2026-12-06 16:45:56.513328','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'22:00:00',NULL,'BANK_TRANSFER','SUCCESS',49,10,'Cao điểm buổi tối +10%',0,NULL,'20:30:00','COMPLETED','20:30 - 22:00',495000,'2026-12-06 16:45:56.513328',9,9,NULL),
(179,675000,'SE-H00178','2026-09-14',NULL,'2026-12-06 16:45:56.513328','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'23:00:00',NULL,'BANK_TRANSFER','SUCCESS',67,0,NULL,0,NULL,'21:30:00','COMPLETED','21:30 - 23:00',675000,'2026-12-06 16:45:56.513328',9,6,NULL),
(180,330000,'SE-H00179','2026-09-07',NULL,'2026-12-06 16:45:56.513328','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'07:30:00',NULL,'BANK_TRANSFER','SUCCESS',26,-20,'Giờ vàng buổi sáng -20%',0,NULL,'06:00:00','COMPLETED','06:00 - 07:30',264000,'2026-12-06 16:45:56.513328',4,7,NULL),
(181,180000,'SE-H00180','2026-09-05',NULL,'2026-12-06 16:45:56.513328','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'09:00:00',NULL,'BANK_TRANSFER','SUCCESS',16,-10,'Ưu đãi cuối tuần -10%',0,NULL,'07:30:00','COMPLETED','07:30 - 09:00',162000,'2026-12-06 16:45:56.513328',10,8,NULL),
(182,450000,'SE-H00181','2026-10-27',NULL,'2026-12-06 16:45:56.513328','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'22:00:00',NULL,'BANK_TRANSFER','SUCCESS',49,10,'Cao điểm buổi tối +10%',0,NULL,'20:30:00','COMPLETED','20:30 - 22:00',495000,'2026-12-06 16:45:56.513328',9,9,NULL),
(183,330000,'SE-H00182','2026-10-03',NULL,'2026-12-06 16:45:56.513328','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'20:30:00',NULL,'BANK_TRANSFER','SUCCESS',29,-10,'Ưu đãi cuối tuần -10%',0,NULL,'19:00:00','COMPLETED','19:00 - 20:30',297000,'2026-12-06 16:45:56.513328',9,7,NULL),
(184,330000,'SE-H00183','2026-10-19',NULL,'2026-12-06 16:45:56.513328','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'18:30:00',NULL,'BANK_TRANSFER','SUCCESS',36,10,'Cao điểm buổi tối +10%',0,NULL,'17:00:00','COMPLETED','17:00 - 18:30',363000,'2026-12-06 16:45:56.513328',10,7,NULL),
(185,330000,'SE-H00184','2026-10-18',NULL,'2026-12-06 16:45:56.529504','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'22:00:00',NULL,'BANK_TRANSFER','SUCCESS',29,-10,'Ưu đãi cuối tuần -10%',0,NULL,'20:30:00','COMPLETED','20:30 - 22:00',297000,'2026-12-06 16:45:56.529504',9,7,NULL),
(186,330000,'SE-H00185','2026-10-10',NULL,'2026-12-06 16:45:56.529504','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'07:30:00',NULL,'BANK_TRANSFER','SUCCESS',29,-10,'Ưu đãi cuối tuần -10%',0,NULL,'06:00:00','COMPLETED','06:00 - 07:30',297000,'2026-12-06 16:45:56.529504',4,7,NULL),
(187,675000,'SE-H00186','2026-10-19',NULL,'2026-12-06 16:45:56.541219','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'21:30:00',NULL,'BANK_TRANSFER','SUCCESS',74,10,'Cao điểm buổi tối +10%',0,NULL,'20:00:00','COMPLETED','20:00 - 21:30',743000,'2026-12-06 16:45:56.541219',4,6,NULL),
(188,180000,'SE-H00187','2026-10-28',NULL,'2026-12-06 16:45:56.542863','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'16:30:00',NULL,'BANK_TRANSFER','SUCCESS',15,-15,'Giờ thấp điểm trưa -15%',0,NULL,'15:00:00','COMPLETED','15:00 - 16:30',153000,'2026-12-06 16:45:56.542863',4,8,NULL),
(189,180000,'SE-H00188','2026-10-06',NULL,'2026-12-06 16:45:56.543189','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'09:00:00',NULL,'BANK_TRANSFER','SUCCESS',14,-20,'Giờ vàng buổi sáng -20%',0,NULL,'07:30:00','COMPLETED','07:30 - 09:00',144000,'2026-12-06 16:45:56.543189',9,8,NULL),
(190,180000,'SE-H00189','2026-10-15',NULL,'2026-12-06 16:45:56.544299','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'10:30:00',NULL,'BANK_TRANSFER','SUCCESS',15,-15,'Giờ thấp điểm trưa -15%',0,NULL,'09:00:00','COMPLETED','09:00 - 10:30',153000,'2026-12-06 16:45:56.544299',9,8,NULL),
(191,330000,'SE-H00190','2026-10-29',NULL,'2026-12-06 16:45:56.545408','lan.player@sportevent.vn','Nguyễn Thị Lan','0911000011',NULL,'07:30:00',NULL,'BANK_TRANSFER','SUCCESS',26,-20,'Giờ vàng buổi sáng -20%',0,NULL,'06:00:00','COMPLETED','06:00 - 07:30',264000,'2026-12-06 16:45:56.545408',8,7,NULL),
(192,675000,'SE-H00191','2026-10-08',NULL,'2026-12-06 16:45:56.547056','lan.player@sportevent.vn','Nguyễn Thị Lan','0911000011',NULL,'18:30:00',NULL,'BANK_TRANSFER','SUCCESS',74,10,'Cao điểm buổi tối +10%',0,NULL,'17:00:00','COMPLETED','17:00 - 18:30',743000,'2026-12-06 16:45:56.547056',8,6,NULL),
(193,330000,'SE-H00192','2026-10-29',NULL,'2026-12-06 16:45:56.547056','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'20:30:00',NULL,'BANK_TRANSFER','SUCCESS',36,10,'Cao điểm buổi tối +10%',0,NULL,'19:00:00','COMPLETED','19:00 - 20:30',363000,'2026-12-06 16:45:56.547056',4,7,NULL),
(194,675000,'SE-H00193','2026-10-22',NULL,'2026-12-06 16:45:56.547056','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'18:30:00',NULL,'BANK_TRANSFER','SUCCESS',74,10,'Cao điểm buổi tối +10%',0,NULL,'17:00:00','COMPLETED','17:00 - 18:30',743000,'2026-12-06 16:45:56.547056',10,6,NULL),
(195,180000,'SE-H00194','2026-10-20',NULL,'2026-12-06 16:45:56.547056','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'07:30:00',NULL,'BANK_TRANSFER','SUCCESS',14,-20,'Giờ vàng buổi sáng -20%',0,NULL,'06:00:00','COMPLETED','06:00 - 07:30',144000,'2026-12-06 16:45:56.547056',9,8,NULL),
(196,180000,'SE-H00195','2026-10-25',NULL,'2026-12-06 16:45:56.547056','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'09:00:00',NULL,'BANK_TRANSFER','SUCCESS',16,-10,'Ưu đãi cuối tuần -10%',0,NULL,'07:30:00','COMPLETED','07:30 - 09:00',162000,'2026-12-06 16:45:56.547056',10,8,NULL),
(197,675000,'SE-H00196','2026-10-24',NULL,'2026-12-06 16:45:56.547056','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'07:30:00',NULL,'BANK_TRANSFER','SUCCESS',60,-10,'Ưu đãi cuối tuần -10%',0,NULL,'06:00:00','COMPLETED','06:00 - 07:30',608000,'2026-12-06 16:45:56.547056',9,6,NULL),
(198,450000,'SE-H00197','2026-10-08',NULL,'2026-12-06 16:45:56.558147','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'18:30:00',NULL,'BANK_TRANSFER','SUCCESS',49,10,'Cao điểm buổi tối +10%',0,NULL,'17:00:00','COMPLETED','17:00 - 18:30',495000,'2026-12-06 16:45:56.558147',4,9,NULL),
(199,675000,'SE-H00198','2026-10-25',NULL,'2026-12-06 16:45:56.558147','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'07:30:00',NULL,'BANK_TRANSFER','SUCCESS',60,-10,'Ưu đãi cuối tuần -10%',0,NULL,'06:00:00','COMPLETED','06:00 - 07:30',608000,'2026-12-06 16:45:56.558147',10,6,NULL),
(200,450000,'SE-H00199','2026-11-07',NULL,'2026-12-06 16:45:56.558147','lan.player@sportevent.vn','Nguyễn Thị Lan','0911000011',NULL,'10:30:00',NULL,'BANK_TRANSFER','SUCCESS',40,-10,'Ưu đãi cuối tuần -10%',0,NULL,'09:00:00','COMPLETED','09:00 - 10:30',405000,'2026-12-06 16:45:56.558147',8,9,NULL);
INSERT INTO `bookings` (`id`,`base_price`,`booking_code`,`booking_date`,`cancel_reason`,`created_at`,`customer_email`,`customer_name`,`customer_phone`,`discount_amount`,`end_time`,`note`,`payment_method`,`payment_status`,`points_earned`,`price_adjust_percent`,`price_rules_note`,`reminder_sent`,`series_code`,`start_time`,`status`,`time_slot`,`total_price`,`updated_at`,`user_id`,`venue_id`,`voucher_code`) VALUES
(201,450000,'SE-H00200','2026-11-12',NULL,'2026-12-06 16:45:56.56227','lan.player@sportevent.vn','Nguyễn Thị Lan','0911000011',NULL,'07:30:00',NULL,'BANK_TRANSFER','SUCCESS',36,-20,'Giờ vàng buổi sáng -20%',0,NULL,'06:00:00','COMPLETED','06:00 - 07:30',360000,'2026-12-06 16:45:56.56227',8,9,NULL),
(202,330000,'SE-H00201','2026-11-04',NULL,'2026-12-06 16:45:56.56227','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'20:30:00',NULL,'BANK_TRANSFER','SUCCESS',36,10,'Cao điểm buổi tối +10%',0,NULL,'19:00:00','COMPLETED','19:00 - 20:30',363000,'2026-12-06 16:45:56.56227',10,7,NULL),
(203,330000,'SE-H00202','2026-11-12',NULL,'2026-12-06 16:45:56.56227','lan.player@sportevent.vn','Nguyễn Thị Lan','0911000011',NULL,'16:30:00',NULL,'BANK_TRANSFER','SUCCESS',28,-15,'Giờ thấp điểm trưa -15%',0,NULL,'15:00:00','COMPLETED','15:00 - 16:30',281000,'2026-12-06 16:45:56.56227',8,7,NULL),
(204,675000,'SE-H00203','2026-11-28',NULL,'2026-12-06 16:45:56.56227','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'23:00:00',NULL,'BANK_TRANSFER','SUCCESS',60,-10,'Ưu đãi cuối tuần -10%',0,NULL,'21:30:00','COMPLETED','21:30 - 23:00',608000,'2026-12-06 16:45:56.56227',9,6,NULL),
(205,330000,'SE-H00204','2026-11-20',NULL,'2026-12-06 16:45:56.56227','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'10:30:00',NULL,'BANK_TRANSFER','SUCCESS',28,-15,'Giờ thấp điểm trưa -15%',0,NULL,'09:00:00','COMPLETED','09:00 - 10:30',281000,'2026-12-06 16:45:56.56227',4,7,NULL),
(206,180000,'SE-H00205','2026-11-09',NULL,'2026-12-06 16:45:56.573518','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'22:00:00',NULL,'BANK_TRANSFER','SUCCESS',19,10,'Cao điểm buổi tối +10%',0,NULL,'20:30:00','COMPLETED','20:30 - 22:00',198000,'2026-12-06 16:45:56.573518',9,8,NULL),
(207,450000,'SE-H00206','2026-11-19',NULL,'2026-12-06 16:45:56.576469','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'07:30:00',NULL,'BANK_TRANSFER','SUCCESS',36,-20,'Giờ vàng buổi sáng -20%',0,NULL,'06:00:00','COMPLETED','06:00 - 07:30',360000,'2026-12-06 16:45:56.576469',10,9,NULL),
(208,450000,'SE-H00207','2026-11-30',NULL,'2026-12-06 16:45:56.578729','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'10:30:00',NULL,'BANK_TRANSFER','SUCCESS',38,-15,'Giờ thấp điểm trưa -15%',0,NULL,'09:00:00','COMPLETED','09:00 - 10:30',383000,'2026-12-06 16:45:56.578729',10,9,NULL),
(209,675000,'SE-H00208','2026-11-30',NULL,'2026-12-06 16:45:56.579829','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'07:30:00',NULL,'BANK_TRANSFER','SUCCESS',54,-20,'Giờ vàng buổi sáng -20%',0,NULL,'06:00:00','COMPLETED','06:00 - 07:30',540000,'2026-12-06 16:45:56.579829',4,6,NULL),
(210,180000,'SE-H00209','2026-11-06',NULL,'2026-12-06 16:45:56.580351','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'22:00:00',NULL,'BANK_TRANSFER','SUCCESS',19,10,'Cao điểm buổi tối +10%',0,NULL,'20:30:00','COMPLETED','20:30 - 22:00',198000,'2026-12-06 16:45:56.580351',10,8,NULL),
(211,450000,'SE-H00210','2026-11-13',NULL,'2026-12-06 16:45:56.580351','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'20:30:00',NULL,'BANK_TRANSFER','SUCCESS',49,10,'Cao điểm buổi tối +10%',0,NULL,'19:00:00','COMPLETED','19:00 - 20:30',495000,'2026-12-06 16:45:56.580351',10,9,NULL),
(212,180000,'SE-H00211','2026-11-16',NULL,'2026-12-06 16:45:56.580351','lan.player@sportevent.vn','Nguyễn Thị Lan','0911000011',NULL,'18:30:00',NULL,'BANK_TRANSFER','SUCCESS',19,10,'Cao điểm buổi tối +10%',0,NULL,'17:00:00','COMPLETED','17:00 - 18:30',198000,'2026-12-06 16:45:56.580351',8,8,NULL),
(213,450000,'SE-H00212','2026-11-11',NULL,'2026-12-06 16:45:56.580351','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'20:30:00',NULL,'BANK_TRANSFER','SUCCESS',49,10,'Cao điểm buổi tối +10%',0,NULL,'19:00:00','COMPLETED','19:00 - 20:30',495000,'2026-12-06 16:45:56.580351',4,9,NULL),
(214,180000,'SE-H00213','2026-11-10',NULL,'2026-12-06 16:45:56.580351','tuan.player@sportevent.vn','Trần Minh Tuấn','0912000012',NULL,'10:30:00',NULL,'BANK_TRANSFER','SUCCESS',15,-15,'Giờ thấp điểm trưa -15%',0,NULL,'09:00:00','COMPLETED','09:00 - 10:30',153000,'2026-12-06 16:45:56.580351',9,8,NULL),
(215,450000,'SE-H00214','2026-11-05',NULL,'2026-12-06 16:45:56.595704','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'20:30:00',NULL,'BANK_TRANSFER','SUCCESS',49,10,'Cao điểm buổi tối +10%',0,NULL,'19:00:00','COMPLETED','19:00 - 20:30',495000,'2026-12-06 16:45:56.595704',10,9,NULL),
(216,180000,'SE-H00215','2026-11-19',NULL,'2026-12-06 16:45:56.595704','lan.player@sportevent.vn','Nguyễn Thị Lan','0911000011',NULL,'07:30:00',NULL,'BANK_TRANSFER','SUCCESS',14,-20,'Giờ vàng buổi sáng -20%',0,NULL,'06:00:00','COMPLETED','06:00 - 07:30',144000,'2026-12-06 16:45:56.595704',8,8,NULL),
(217,330000,'SE-H00216','2026-11-30',NULL,'2026-12-06 16:45:56.595704','customer@sportevent.vn','Phạm Đình Phùng','0904000004',NULL,'07:30:00',NULL,'BANK_TRANSFER','SUCCESS',26,-20,'Giờ vàng buổi sáng -20%',0,NULL,'06:00:00','COMPLETED','06:00 - 07:30',264000,'2026-12-06 16:45:56.595704',4,7,NULL),
(218,180000,'SE-H00217','2026-11-12',NULL,'2026-12-06 16:45:56.607736','quang.player@sportevent.vn','Lê Văn Quang','0913000013',NULL,'20:30:00',NULL,'BANK_TRANSFER','SUCCESS',19,10,'Cao điểm buổi tối +10%',0,NULL,'19:00:00','COMPLETED','19:00 - 20:30',198000,'2026-12-06 16:45:56.607736',10,8,NULL);

-- complaints: 3 dòng
INSERT INTO `complaints` (`id`,`code`,`content`,`created_at`,`handled_at`,`reporter_id`,`resolution`,`responsible_id`,`status`,`subject`,`target_id`,`target_label`,`target_type`) VALUES
(1,'KN100001','Đội tôi đến đúng giờ nhưng sân chưa bật đèn, phải chờ 15 phút mới đá được. Mong được bù giờ hoặc giảm giá.','2026-12-06 16:45:55.880366',NULL,4,NULL,2,'OPEN','Đèn sân bật trễ 15 phút',5,'SE-OWN0004 · Shuttle House Tân Bình','BOOKING'),
(2,'KN100002','Bảo vệ thu 10.000đ/xe máy trong khi trang sân ghi gửi xe miễn phí. Đề nghị kiểm tra lại.','2026-12-06 16:45:55.880366','2026-12-06 14:45:55.880366',8,'Chủ sân xác nhận do nhân viên mới làm sai, đã hoàn lại tiền và nhắc nhở nhân viên.',2,'RESOLVED','Thu phí gửi xe ngoài bảng giá',8,'Shuttle House Tân Bình','VENUE'),
(3,'KN100003','Đánh giá này dụ khách liên hệ Zalo để đặt sân ngoài ứng dụng, có dấu hiệu lừa đảo.','2026-12-06 16:45:55.880366','2026-12-06 14:45:55.880366',10,NULL,NULL,'IN_PROGRESS','Đánh giá chứa quảng cáo, số điện thoại',4,'Đánh giá 1★ tại Green Field Thảo Điền','REVIEW');

-- matches: 2 dòng
INSERT INTO `matches` (`id`,`location`,`match_time`,`round_name`,`status`,`team1_id`,`team1_name`,`team1_score`,`team2_id`,`team2_name`,`team2_score`,`tournament_id`) VALUES
(1,'Sân số 1 - SkySport Thảo Điền','2026-12-05 16:45:55.056213','Bảng A - Lượt 1','COMPLETED',NULL,'FC Phố Núi',3,NULL,'FC Sông Lam',1,1),
(2,'Sân số 2 - SkySport Thảo Điền','2026-12-21 16:45:55.056213','Bảng A - Lượt 2','SCHEDULED',NULL,'FC Sông Lam',NULL,NULL,'FC Thảo Điền United',NULL,1);

-- news_articles: 4 dòng
INSERT INTO `news_articles` (`id`,`author`,`category`,`content`,`created_at`,`image_url`,`published_date`,`summary`,`title`) VALUES
(1,'Ban Tổ Chức SportEvent','TOURNAMENT','Ban Tổ Chức SportEvent chính thức khởi động mùa giải phong trào 2026 với thể thức thi đấu chuyên nghiệp, cập nhật lịch thi đấu và bảng xếp hạng trực tuyến theo thời gian thực.','2026-12-06 16:45:55.095077','https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=900&q=80','2026-12-04','Giải đấu quy tụ 16 đội bóng phong trào xuất sắc tranh tài với tổng giải thưởng lên đến 25 triệu đồng.','Khai mạc Giải Bóng Đá Phong Trào SportEvent Cup 2026'),
(2,'HLV Thể Lực','TIPS','Cầu lông đòi hỏi sự linh hoạt cổ chân và sức bền tim mạch. Duy trì nhảy dây 15 phút mỗi ngày kết hợp bài tập bước lướt chéo sân sẽ giúp bạn cải thiện tốc độ đáng kể.','2026-12-06 16:45:55.096168','https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=900&q=80','2026-12-02','Khám phá các bài tập di chuyển 6 góc sân và điều phối nhịp thở giúp làm chủ trận đấu cầu lông.','5 Bí Quyết Tăng Thể Lực & Bộ Pháp Cho Người Chơi Cầu Lông'),
(3,'Cộng đồng SportEvent','COMMUNITY','Với luật chơi dễ tiếp cận và chi phí sân bãi hợp lý, Pickleball trở thành lựa chọn hàng đầu của các CLB doanh nghiệp và gia đình vào dịp cuối tuần.','2026-12-06 16:45:55.096168','https://images.unsplash.com/photo-1554068865-24cecd4e34b8?auto=format&fit=crop&w=900&q=80','2026-11-30','Bộ môn kết hợp giữa tennis, cầu lông và bóng bàn thu hút hàng ngàn người chơi mới mỗi tháng.','Xu Hướng Pickleball Đang Bùng Nổ Tại Các Đô Thị Việt Nam'),
(4,'Đội ngũ Kỹ thuật','COMMUNITY','Chỉ cần nhấn nút Định vị GPS trên trang chủ SportEvent, hệ thống tự động xác định tỉnh/thành, tính khoảng cách tới từng cơ sở và hiển thị khung giờ còn trống theo ngày.','2026-12-06 16:45:55.096168','https://images.unsplash.com/photo-1522778119026-d647f0596c20?auto=format&fit=crop&w=900&q=80','2026-11-28','Tìm kiếm sân thể thao gần bạn nhất theo tọa độ thực tế và chỉ đường trực tiếp qua Google Maps.','Hướng Dẫn Sử Dụng Định Vị GPS & Đặt Sân Nhanh Trong 30 Giây');


-- payments: 210 dòng
INSERT INTO `payments` (`id`,`amount`,`booking_id`,`created_at`,`payment_method`,`status`,`transaction_code`,`updated_at`,`user_id`) VALUES
(1,675000,1,'2026-12-06 16:45:55.111876','BANK_TRANSFER','SUCCESS','TXN-DEMO0001','2026-12-06 16:45:55.111876',4),
(2,608000,2,'2026-12-06 16:45:55.811852','BANK_TRANSFER','SUCCESS','TXN-SE-OWN0001','2026-12-06 16:45:55.811852',9),
(3,142000,5,'2026-12-06 16:45:55.825338','BANK_TRANSFER','SUCCESS','TXN-SE-OWN0004','2026-12-06 16:45:55.825338',4),
(4,153000,8,'2026-12-06 16:45:55.845216','BANK_TRANSFER','SUCCESS','TXN-SE-OWN0007','2026-12-06 16:45:55.845216',10),
(5,247000,10,'2026-12-06 16:45:55.851377','BANK_TRANSFER','SUCCESS','TXN-SE-OWN0009','2026-12-06 16:45:55.851377',4),
(6,495000,11,'2026-12-06 16:45:55.851377','BANK_TRANSFER','SUCCESS','TXN-SE-OWN0010','2026-12-06 16:45:55.851377',8),
(7,743000,13,'2026-12-06 16:45:55.862289','BANK_TRANSFER','SUCCESS','TXN-SE-OWN0012','2026-12-06 16:45:55.862289',10),
(8,281000,14,'2026-12-06 16:45:55.880366','BANK_TRANSFER','SUCCESS','TXN-SE-OWN0013','2026-12-06 16:45:55.880366',9),
(9,264000,17,'2026-12-06 16:45:55.895628','BANK_TRANSFER','SUCCESS','TXN-SE-H00016','2026-12-06 16:45:55.895628',8),
(10,281000,18,'2026-12-06 16:45:55.905634','BANK_TRANSFER','SUCCESS','TXN-SE-H00017','2026-12-06 16:45:55.905634',10),
(11,264000,19,'2026-12-06 16:45:55.909685','BANK_TRANSFER','SUCCESS','TXN-SE-H00018','2026-12-06 16:45:55.909685',9),
(12,297000,20,'2026-12-06 16:45:55.913023','BANK_TRANSFER','SUCCESS','TXN-SE-H00019','2026-12-06 16:45:55.913023',4),
(13,153000,21,'2026-12-06 16:45:55.91364','BANK_TRANSFER','SUCCESS','TXN-SE-H00020','2026-12-06 16:45:55.91364',9),
(14,363000,22,'2026-12-06 16:45:55.91364','BANK_TRANSFER','SUCCESS','TXN-SE-H00021','2026-12-06 16:45:55.91364',10),
(15,144000,23,'2026-12-06 16:45:55.91364','BANK_TRANSFER','SUCCESS','TXN-SE-H00022','2026-12-06 16:45:55.91364',10),
(16,405000,24,'2026-12-06 16:45:55.91364','BANK_TRANSFER','SUCCESS','TXN-SE-H00023','2026-12-06 16:45:55.91364',8),
(17,153000,25,'2026-12-06 16:45:55.91364','BANK_TRANSFER','SUCCESS','TXN-SE-H00024','2026-12-06 16:45:55.91364',9),
(18,281000,26,'2026-12-06 16:45:55.928963','BANK_TRANSFER','SUCCESS','TXN-SE-H00025','2026-12-06 16:45:55.928963',8),
(19,363000,27,'2026-12-06 16:45:55.928963','BANK_TRANSFER','SUCCESS','TXN-SE-H00026','2026-12-06 16:45:55.928963',10),
(20,495000,28,'2026-12-06 16:45:55.940091','BANK_TRANSFER','SUCCESS','TXN-SE-H00027','2026-12-06 16:45:55.940091',4),
(21,383000,29,'2026-12-06 16:45:55.942884','BANK_TRANSFER','SUCCESS','TXN-SE-H00028','2026-12-06 16:45:55.942884',4),
(22,297000,30,'2026-12-06 16:45:55.946442','BANK_TRANSFER','SUCCESS','TXN-SE-H00029','2026-12-06 16:45:55.946442',10),
(23,297000,31,'2026-12-06 16:45:55.947034','BANK_TRANSFER','SUCCESS','TXN-SE-H00030','2026-12-06 16:45:55.947034',8),
(24,153000,32,'2026-12-06 16:45:55.947034','BANK_TRANSFER','SUCCESS','TXN-SE-H00031','2026-12-06 16:45:55.947034',8),
(25,608000,33,'2026-12-06 16:45:55.956728','BANK_TRANSFER','SUCCESS','TXN-SE-H00032','2026-12-06 16:45:55.956728',8),
(26,297000,34,'2026-12-06 16:45:55.957852','BANK_TRANSFER','SUCCESS','TXN-SE-H00033','2026-12-06 16:45:55.957852',4),
(27,405000,35,'2026-12-06 16:45:55.957852','BANK_TRANSFER','SUCCESS','TXN-SE-H00034','2026-12-06 16:45:55.957852',4),
(28,162000,36,'2026-12-06 16:45:55.965453','BANK_TRANSFER','SUCCESS','TXN-SE-H00035','2026-12-06 16:45:55.965453',10),
(29,198000,37,'2026-12-06 16:45:55.965453','BANK_TRANSFER','SUCCESS','TXN-SE-H00036','2026-12-06 16:45:55.965453',8),
(30,360000,38,'2026-12-06 16:45:55.965453','BANK_TRANSFER','SUCCESS','TXN-SE-H00037','2026-12-06 16:45:55.965453',10),
(31,743000,39,'2026-12-06 16:45:55.973404','BANK_TRANSFER','SUCCESS','TXN-SE-H00038','2026-12-06 16:45:55.973404',10),
(32,198000,40,'2026-12-06 16:45:55.975611','BANK_TRANSFER','SUCCESS','TXN-SE-H00039','2026-12-06 16:45:55.975611',10),
(33,495000,41,'2026-12-06 16:45:55.978787','BANK_TRANSFER','SUCCESS','TXN-SE-H00040','2026-12-06 16:45:55.978787',4),
(34,297000,42,'2026-12-06 16:45:55.980332','BANK_TRANSFER','SUCCESS','TXN-SE-H00041','2026-12-06 16:45:55.980332',9),
(35,281000,43,'2026-12-06 16:45:55.980332','BANK_TRANSFER','SUCCESS','TXN-SE-H00042','2026-12-06 16:45:55.980332',8),
(36,281000,44,'2026-12-06 16:45:55.980332','BANK_TRANSFER','SUCCESS','TXN-SE-H00043','2026-12-06 16:45:55.980332',4),
(37,264000,45,'2026-12-06 16:45:55.980332','BANK_TRANSFER','SUCCESS','TXN-SE-H00044','2026-12-06 16:45:55.980332',10),
(38,153000,46,'2026-12-06 16:45:55.980332','BANK_TRANSFER','SUCCESS','TXN-SE-H00045','2026-12-06 16:45:55.980332',9),
(39,608000,47,'2026-12-06 16:45:55.995078','BANK_TRANSFER','SUCCESS','TXN-SE-H00046','2026-12-06 16:45:55.995078',9),
(40,608000,48,'2026-12-06 16:45:55.995078','BANK_TRANSFER','SUCCESS','TXN-SE-H00047','2026-12-06 16:45:55.995078',9);
INSERT INTO `payments` (`id`,`amount`,`booking_id`,`created_at`,`payment_method`,`status`,`transaction_code`,`updated_at`,`user_id`) VALUES
(41,675000,49,'2026-12-06 16:45:55.995078','BANK_TRANSFER','SUCCESS','TXN-SE-H00048','2026-12-06 16:45:55.995078',8),
(42,198000,50,'2026-12-06 16:45:56.006676','BANK_TRANSFER','SUCCESS','TXN-SE-H00049','2026-12-06 16:45:56.006676',9),
(43,297000,51,'2026-12-06 16:45:56.009284','BANK_TRANSFER','SUCCESS','TXN-SE-H00050','2026-12-06 16:45:56.009284',9),
(44,675000,52,'2026-12-06 16:45:56.011684','BANK_TRANSFER','SUCCESS','TXN-SE-H00051','2026-12-06 16:45:56.011684',8),
(45,363000,53,'2026-12-06 16:45:56.016034','BANK_TRANSFER','SUCCESS','TXN-SE-H00052','2026-12-06 16:45:56.016034',9),
(46,608000,54,'2026-12-06 16:45:56.021838','BANK_TRANSFER','SUCCESS','TXN-SE-H00053','2026-12-06 16:45:56.021838',4),
(47,743000,55,'2026-12-06 16:45:56.026195','BANK_TRANSFER','SUCCESS','TXN-SE-H00054','2026-12-06 16:45:56.026195',9),
(48,153000,56,'2026-12-06 16:45:56.028032','BANK_TRANSFER','SUCCESS','TXN-SE-H00055','2026-12-06 16:45:56.028032',4),
(49,363000,57,'2026-12-06 16:45:56.028032','BANK_TRANSFER','SUCCESS','TXN-SE-H00056','2026-12-06 16:45:56.028032',4),
(50,297000,58,'2026-12-06 16:45:56.028032','BANK_TRANSFER','SUCCESS','TXN-SE-H00057','2026-12-06 16:45:56.028032',4),
(51,198000,59,'2026-12-06 16:45:56.028032','BANK_TRANSFER','SUCCESS','TXN-SE-H00058','2026-12-06 16:45:56.028032',10),
(52,153000,60,'2026-12-06 16:45:56.038643','BANK_TRANSFER','SUCCESS','TXN-SE-H00059','2026-12-06 16:45:56.038643',4),
(53,198000,61,'2026-12-06 16:45:56.042856','BANK_TRANSFER','SUCCESS','TXN-SE-H00060','2026-12-06 16:45:56.042856',9),
(54,281000,62,'2026-12-06 16:45:56.047051','BANK_TRANSFER','SUCCESS','TXN-SE-H00061','2026-12-06 16:45:56.047051',10),
(55,383000,63,'2026-12-06 16:45:56.047051','BANK_TRANSFER','SUCCESS','TXN-SE-H00062','2026-12-06 16:45:56.047051',10),
(56,608000,64,'2026-12-06 16:45:56.047051','BANK_TRANSFER','SUCCESS','TXN-SE-H00063','2026-12-06 16:45:56.047051',9),
(57,360000,65,'2026-12-06 16:45:56.057987','BANK_TRANSFER','SUCCESS','TXN-SE-H00064','2026-12-06 16:45:56.057987',4),
(58,574000,66,'2026-12-06 16:45:56.062249','BANK_TRANSFER','SUCCESS','TXN-SE-H00065','2026-12-06 16:45:56.062249',9),
(59,608000,67,'2026-12-06 16:45:56.062249','BANK_TRANSFER','SUCCESS','TXN-SE-H00066','2026-12-06 16:45:56.062249',8),
(60,363000,68,'2026-12-06 16:45:56.062249','BANK_TRANSFER','SUCCESS','TXN-SE-H00067','2026-12-06 16:45:56.062249',9),
(61,608000,69,'2026-12-06 16:45:56.070412','BANK_TRANSFER','SUCCESS','TXN-SE-H00068','2026-12-06 16:45:56.070412',10),
(62,153000,70,'2026-12-06 16:45:56.073129','BANK_TRANSFER','SUCCESS','TXN-SE-H00069','2026-12-06 16:45:56.073129',10),
(63,608000,71,'2026-12-06 16:45:56.075091','BANK_TRANSFER','SUCCESS','TXN-SE-H00070','2026-12-06 16:45:56.075091',10),
(64,495000,72,'2026-12-06 16:45:56.077689','BANK_TRANSFER','SUCCESS','TXN-SE-H00071','2026-12-06 16:45:56.077689',10),
(65,405000,73,'2026-12-06 16:45:56.080827','BANK_TRANSFER','SUCCESS','TXN-SE-H00072','2026-12-06 16:45:56.080827',8),
(66,540000,74,'2026-12-06 16:45:56.081906','BANK_TRANSFER','SUCCESS','TXN-SE-H00073','2026-12-06 16:45:56.081906',8),
(67,574000,75,'2026-12-06 16:45:56.081906','BANK_TRANSFER','SUCCESS','TXN-SE-H00074','2026-12-06 16:45:56.081906',9),
(68,743000,76,'2026-12-06 16:45:56.081906','BANK_TRANSFER','SUCCESS','TXN-SE-H00075','2026-12-06 16:45:56.081906',4),
(69,144000,77,'2026-12-06 16:45:56.081906','BANK_TRANSFER','SUCCESS','TXN-SE-H00076','2026-12-06 16:45:56.081906',10),
(70,153000,78,'2026-12-06 16:45:56.081906','BANK_TRANSFER','SUCCESS','TXN-SE-H00077','2026-12-06 16:45:56.081906',8),
(71,743000,79,'2026-12-06 16:45:56.095661','BANK_TRANSFER','SUCCESS','TXN-SE-H00078','2026-12-06 16:45:56.095661',4),
(72,264000,80,'2026-12-06 16:45:56.095661','BANK_TRANSFER','SUCCESS','TXN-SE-H00079','2026-12-06 16:45:56.095661',4),
(73,198000,81,'2026-12-06 16:45:56.100704','BANK_TRANSFER','SUCCESS','TXN-SE-H00080','2026-12-06 16:45:56.100704',4),
(74,363000,82,'2026-12-06 16:45:56.102532','BANK_TRANSFER','SUCCESS','TXN-SE-H00081','2026-12-06 16:45:56.102532',8),
(75,540000,83,'2026-12-06 16:45:56.105397','BANK_TRANSFER','SUCCESS','TXN-SE-H00082','2026-12-06 16:45:56.105397',4),
(76,743000,84,'2026-12-06 16:45:56.107836','BANK_TRANSFER','SUCCESS','TXN-SE-H00083','2026-12-06 16:45:56.107836',4),
(77,162000,85,'2026-12-06 16:45:56.110929','BANK_TRANSFER','SUCCESS','TXN-SE-H00084','2026-12-06 16:45:56.110929',8),
(78,743000,86,'2026-12-06 16:45:56.113568','BANK_TRANSFER','SUCCESS','TXN-SE-H00085','2026-12-06 16:45:56.113568',10),
(79,198000,87,'2026-12-06 16:45:56.113568','BANK_TRANSFER','SUCCESS','TXN-SE-H00086','2026-12-06 16:45:56.113568',10),
(80,281000,88,'2026-12-06 16:45:56.113568','BANK_TRANSFER','SUCCESS','TXN-SE-H00087','2026-12-06 16:45:56.113568',8);
INSERT INTO `payments` (`id`,`amount`,`booking_id`,`created_at`,`payment_method`,`status`,`transaction_code`,`updated_at`,`user_id`) VALUES
(81,675000,89,'2026-12-06 16:45:56.12602','BANK_TRANSFER','SUCCESS','TXN-SE-H00088','2026-12-06 16:45:56.12602',8),
(82,743000,90,'2026-12-06 16:45:56.129741','BANK_TRANSFER','SUCCESS','TXN-SE-H00089','2026-12-06 16:45:56.129741',10),
(83,608000,91,'2026-12-06 16:45:56.129741','BANK_TRANSFER','SUCCESS','TXN-SE-H00090','2026-12-06 16:45:56.129741',10),
(84,495000,92,'2026-12-06 16:45:56.140149','BANK_TRANSFER','SUCCESS','TXN-SE-H00091','2026-12-06 16:45:56.140149',10),
(85,363000,93,'2026-12-06 16:45:56.143312','BANK_TRANSFER','SUCCESS','TXN-SE-H00092','2026-12-06 16:45:56.143312',10),
(86,363000,94,'2026-12-06 16:45:56.145541','BANK_TRANSFER','SUCCESS','TXN-SE-H00093','2026-12-06 16:45:56.145541',10),
(87,297000,95,'2026-12-06 16:45:56.147088','BANK_TRANSFER','SUCCESS','TXN-SE-H00094','2026-12-06 16:45:56.147088',10),
(88,405000,96,'2026-12-06 16:45:56.147088','BANK_TRANSFER','SUCCESS','TXN-SE-H00095','2026-12-06 16:45:56.147088',8),
(89,383000,97,'2026-12-06 16:45:56.147088','BANK_TRANSFER','SUCCESS','TXN-SE-H00096','2026-12-06 16:45:56.147088',4),
(90,162000,98,'2026-12-06 16:45:56.158019','BANK_TRANSFER','SUCCESS','TXN-SE-H00097','2026-12-06 16:45:56.158019',8),
(91,743000,99,'2026-12-06 16:45:56.162694','BANK_TRANSFER','SUCCESS','TXN-SE-H00098','2026-12-06 16:45:56.162694',8),
(92,198000,100,'2026-12-06 16:45:56.162694','BANK_TRANSFER','SUCCESS','TXN-SE-H00099','2026-12-06 16:45:56.162694',8),
(93,743000,101,'2026-12-06 16:45:56.162694','BANK_TRANSFER','SUCCESS','TXN-SE-H00100','2026-12-06 16:45:56.162694',9),
(94,405000,102,'2026-12-06 16:45:56.162694','BANK_TRANSFER','SUCCESS','TXN-SE-H00101','2026-12-06 16:45:56.162694',8),
(95,675000,103,'2026-12-06 16:45:56.1747','BANK_TRANSFER','SUCCESS','TXN-SE-H00102','2026-12-06 16:45:56.1747',8),
(96,383000,104,'2026-12-06 16:45:56.177498','BANK_TRANSFER','SUCCESS','TXN-SE-H00103','2026-12-06 16:45:56.177498',8),
(97,153000,105,'2026-12-06 16:45:56.180391','BANK_TRANSFER','SUCCESS','TXN-SE-H00104','2026-12-06 16:45:56.180391',10),
(98,363000,106,'2026-12-06 16:45:56.180391','BANK_TRANSFER','SUCCESS','TXN-SE-H00105','2026-12-06 16:45:56.180391',4),
(99,383000,107,'2026-12-06 16:45:56.180391','BANK_TRANSFER','SUCCESS','TXN-SE-H00106','2026-12-06 16:45:56.180391',4),
(100,608000,108,'2026-12-06 16:45:56.180391','BANK_TRANSFER','SUCCESS','TXN-SE-H00107','2026-12-06 16:45:56.180391',8),
(101,162000,109,'2026-12-06 16:45:56.180391','BANK_TRANSFER','SUCCESS','TXN-SE-H00108','2026-12-06 16:45:56.180391',9),
(102,574000,110,'2026-12-06 16:45:56.195656','BANK_TRANSFER','SUCCESS','TXN-SE-H00109','2026-12-06 16:45:56.195656',9),
(103,297000,111,'2026-12-06 16:45:56.195656','BANK_TRANSFER','SUCCESS','TXN-SE-H00110','2026-12-06 16:45:56.195656',10),
(104,281000,112,'2026-12-06 16:45:56.195656','BANK_TRANSFER','SUCCESS','TXN-SE-H00111','2026-12-06 16:45:56.195656',10),
(105,360000,113,'2026-12-06 16:45:56.206689','BANK_TRANSFER','SUCCESS','TXN-SE-H00112','2026-12-06 16:45:56.206689',4),
(106,383000,114,'2026-12-06 16:45:56.210922','BANK_TRANSFER','SUCCESS','TXN-SE-H00113','2026-12-06 16:45:56.210922',8),
(107,495000,115,'2026-12-06 16:45:56.213715','BANK_TRANSFER','SUCCESS','TXN-SE-H00114','2026-12-06 16:45:56.213715',10),
(108,281000,116,'2026-12-06 16:45:56.213715','BANK_TRANSFER','SUCCESS','TXN-SE-H00115','2026-12-06 16:45:56.213715',9),
(109,495000,117,'2026-12-06 16:45:56.213715','BANK_TRANSFER','SUCCESS','TXN-SE-H00116','2026-12-06 16:45:56.213715',4),
(110,540000,118,'2026-12-06 16:45:56.213715','BANK_TRANSFER','SUCCESS','TXN-SE-H00117','2026-12-06 16:45:56.213715',4),
(111,264000,119,'2026-12-06 16:45:56.347065','BANK_TRANSFER','SUCCESS','TXN-SE-H00118','2026-12-06 16:45:56.347065',9),
(112,144000,120,'2026-12-06 16:45:56.347065','BANK_TRANSFER','SUCCESS','TXN-SE-H00119','2026-12-06 16:45:56.347065',10),
(113,264000,121,'2026-12-06 16:45:56.347065','BANK_TRANSFER','SUCCESS','TXN-SE-H00120','2026-12-06 16:45:56.347065',9),
(114,495000,122,'2026-12-06 16:45:56.35802','BANK_TRANSFER','SUCCESS','TXN-SE-H00121','2026-12-06 16:45:56.35802',4),
(115,198000,123,'2026-12-06 16:45:56.35802','BANK_TRANSFER','SUCCESS','TXN-SE-H00122','2026-12-06 16:45:56.35802',10),
(116,383000,124,'2026-12-06 16:45:56.35802','BANK_TRANSFER','SUCCESS','TXN-SE-H00123','2026-12-06 16:45:56.35802',8),
(117,743000,125,'2026-12-06 16:45:56.362226','BANK_TRANSFER','SUCCESS','TXN-SE-H00124','2026-12-06 16:45:56.362226',8),
(118,363000,126,'2026-12-06 16:45:56.396556','BANK_TRANSFER','SUCCESS','TXN-SE-H00125','2026-12-06 16:45:56.396556',4),
(119,743000,127,'2026-12-06 16:45:56.396556','BANK_TRANSFER','SUCCESS','TXN-SE-H00126','2026-12-06 16:45:56.396556',9),
(120,743000,128,'2026-12-06 16:45:56.407788','BANK_TRANSFER','SUCCESS','TXN-SE-H00127','2026-12-06 16:45:56.407788',4);
INSERT INTO `payments` (`id`,`amount`,`booking_id`,`created_at`,`payment_method`,`status`,`transaction_code`,`updated_at`,`user_id`) VALUES
(121,281000,129,'2026-12-06 16:45:56.411904','BANK_TRANSFER','SUCCESS','TXN-SE-H00128','2026-12-06 16:45:56.411904',10),
(122,405000,130,'2026-12-06 16:45:56.413605','BANK_TRANSFER','SUCCESS','TXN-SE-H00129','2026-12-06 16:45:56.413605',10),
(123,144000,131,'2026-12-06 16:45:56.413605','BANK_TRANSFER','SUCCESS','TXN-SE-H00130','2026-12-06 16:45:56.413605',10),
(124,144000,132,'2026-12-06 16:45:56.413605','BANK_TRANSFER','SUCCESS','TXN-SE-H00131','2026-12-06 16:45:56.413605',9),
(125,297000,133,'2026-12-06 16:45:56.413605','BANK_TRANSFER','SUCCESS','TXN-SE-H00132','2026-12-06 16:45:56.413605',10),
(126,383000,134,'2026-12-06 16:45:56.413605','BANK_TRANSFER','SUCCESS','TXN-SE-H00133','2026-12-06 16:45:56.413605',9),
(127,675000,135,'2026-12-06 16:45:56.413605','BANK_TRANSFER','SUCCESS','TXN-SE-H00134','2026-12-06 16:45:56.413605',4),
(128,405000,136,'2026-12-06 16:45:56.413605','BANK_TRANSFER','SUCCESS','TXN-SE-H00135','2026-12-06 16:45:56.413605',9),
(129,297000,137,'2026-12-06 16:45:56.413605','BANK_TRANSFER','SUCCESS','TXN-SE-H00136','2026-12-06 16:45:56.413605',10),
(130,743000,138,'2026-12-06 16:45:56.413605','BANK_TRANSFER','SUCCESS','TXN-SE-H00137','2026-12-06 16:45:56.413605',4),
(131,495000,139,'2026-12-06 16:45:56.42897','BANK_TRANSFER','SUCCESS','TXN-SE-H00138','2026-12-06 16:45:56.42897',8),
(132,608000,140,'2026-12-06 16:45:56.42897','BANK_TRANSFER','SUCCESS','TXN-SE-H00139','2026-12-06 16:45:56.42897',4),
(133,495000,141,'2026-12-06 16:45:56.42897','BANK_TRANSFER','SUCCESS','TXN-SE-H00140','2026-12-06 16:45:56.42897',4),
(134,540000,142,'2026-12-06 16:45:56.42897','BANK_TRANSFER','SUCCESS','TXN-SE-H00141','2026-12-06 16:45:56.42897',10),
(135,297000,143,'2026-12-06 16:45:56.42897','BANK_TRANSFER','SUCCESS','TXN-SE-H00142','2026-12-06 16:45:56.42897',10),
(136,198000,144,'2026-12-06 16:45:56.44049','BANK_TRANSFER','SUCCESS','TXN-SE-H00143','2026-12-06 16:45:56.44049',4),
(137,281000,145,'2026-12-06 16:45:56.441628','BANK_TRANSFER','SUCCESS','TXN-SE-H00144','2026-12-06 16:45:56.441628',10),
(138,153000,146,'2026-12-06 16:45:56.444209','BANK_TRANSFER','SUCCESS','TXN-SE-H00145','2026-12-06 16:45:56.444209',10),
(139,360000,147,'2026-12-06 16:45:56.447047','BANK_TRANSFER','SUCCESS','TXN-SE-H00146','2026-12-06 16:45:56.447047',10),
(140,297000,148,'2026-12-06 16:45:56.447047','BANK_TRANSFER','SUCCESS','TXN-SE-H00147','2026-12-06 16:45:56.447047',8),
(141,360000,149,'2026-12-06 16:45:56.447047','BANK_TRANSFER','SUCCESS','TXN-SE-H00148','2026-12-06 16:45:56.447047',9),
(142,198000,150,'2026-12-06 16:45:56.447047','BANK_TRANSFER','SUCCESS','TXN-SE-H00149','2026-12-06 16:45:56.447047',4),
(143,383000,151,'2026-12-06 16:45:56.447047','BANK_TRANSFER','SUCCESS','TXN-SE-H00150','2026-12-06 16:45:56.447047',4),
(144,198000,152,'2026-12-06 16:45:56.447047','BANK_TRANSFER','SUCCESS','TXN-SE-H00151','2026-12-06 16:45:56.447047',8),
(145,383000,153,'2026-12-06 16:45:56.458108','BANK_TRANSFER','SUCCESS','TXN-SE-H00152','2026-12-06 16:45:56.458108',9),
(146,495000,154,'2026-12-06 16:45:56.462313','BANK_TRANSFER','SUCCESS','TXN-SE-H00153','2026-12-06 16:45:56.462313',4),
(147,281000,155,'2026-12-06 16:45:56.474541','BANK_TRANSFER','SUCCESS','TXN-SE-H00154','2026-12-06 16:45:56.474541',4),
(148,574000,156,'2026-12-06 16:45:56.477623','BANK_TRANSFER','SUCCESS','TXN-SE-H00155','2026-12-06 16:45:56.477623',10),
(149,264000,157,'2026-12-06 16:45:56.479867','BANK_TRANSFER','SUCCESS','TXN-SE-H00156','2026-12-06 16:45:56.479867',4),
(150,574000,158,'2026-12-06 16:45:56.480326','BANK_TRANSFER','SUCCESS','TXN-SE-H00157','2026-12-06 16:45:56.480326',9),
(151,743000,159,'2026-12-06 16:45:56.480326','BANK_TRANSFER','SUCCESS','TXN-SE-H00158','2026-12-06 16:45:56.480326',8),
(152,608000,160,'2026-12-06 16:45:56.480326','BANK_TRANSFER','SUCCESS','TXN-SE-H00159','2026-12-06 16:45:56.480326',9),
(153,495000,161,'2026-12-06 16:45:56.480326','BANK_TRANSFER','SUCCESS','TXN-SE-H00160','2026-12-06 16:45:56.480326',9),
(154,162000,162,'2026-12-06 16:45:56.480326','BANK_TRANSFER','SUCCESS','TXN-SE-H00161','2026-12-06 16:45:56.480326',9),
(155,363000,163,'2026-12-06 16:45:56.480326','BANK_TRANSFER','SUCCESS','TXN-SE-H00162','2026-12-06 16:45:56.480326',10),
(156,360000,164,'2026-12-06 16:45:56.480326','BANK_TRANSFER','SUCCESS','TXN-SE-H00163','2026-12-06 16:45:56.480326',8),
(157,608000,165,'2026-12-06 16:45:56.480326','BANK_TRANSFER','SUCCESS','TXN-SE-H00164','2026-12-06 16:45:56.480326',8),
(158,360000,166,'2026-12-06 16:45:56.480326','BANK_TRANSFER','SUCCESS','TXN-SE-H00165','2026-12-06 16:45:56.480326',4),
(159,198000,167,'2026-12-06 16:45:56.480326','BANK_TRANSFER','SUCCESS','TXN-SE-H00166','2026-12-06 16:45:56.480326',9),
(160,495000,168,'2026-12-06 16:45:56.495628','BANK_TRANSFER','SUCCESS','TXN-SE-H00167','2026-12-06 16:45:56.495628',8);
INSERT INTO `payments` (`id`,`amount`,`booking_id`,`created_at`,`payment_method`,`status`,`transaction_code`,`updated_at`,`user_id`) VALUES
(161,144000,169,'2026-12-06 16:45:56.495628','BANK_TRANSFER','SUCCESS','TXN-SE-H00168','2026-12-06 16:45:56.495628',8),
(162,743000,170,'2026-12-06 16:45:56.495628','BANK_TRANSFER','SUCCESS','TXN-SE-H00169','2026-12-06 16:45:56.495628',10),
(163,144000,171,'2026-12-06 16:45:56.495628','BANK_TRANSFER','SUCCESS','TXN-SE-H00170','2026-12-06 16:45:56.495628',4),
(164,383000,172,'2026-12-06 16:45:56.495628','BANK_TRANSFER','SUCCESS','TXN-SE-H00171','2026-12-06 16:45:56.495628',4),
(165,574000,173,'2026-12-06 16:45:56.495628','BANK_TRANSFER','SUCCESS','TXN-SE-H00172','2026-12-06 16:45:56.495628',8),
(166,264000,174,'2026-12-06 16:45:56.506844','BANK_TRANSFER','SUCCESS','TXN-SE-H00173','2026-12-06 16:45:56.506844',4),
(167,495000,175,'2026-12-06 16:45:56.513328','BANK_TRANSFER','SUCCESS','TXN-SE-H00174','2026-12-06 16:45:56.513328',9),
(168,608000,176,'2026-12-06 16:45:56.513328','BANK_TRANSFER','SUCCESS','TXN-SE-H00175','2026-12-06 16:45:56.513328',10),
(169,405000,177,'2026-12-06 16:45:56.513328','BANK_TRANSFER','SUCCESS','TXN-SE-H00176','2026-12-06 16:45:56.513328',10),
(170,495000,178,'2026-12-06 16:45:56.513328','BANK_TRANSFER','SUCCESS','TXN-SE-H00177','2026-12-06 16:45:56.513328',9),
(171,675000,179,'2026-12-06 16:45:56.513328','BANK_TRANSFER','SUCCESS','TXN-SE-H00178','2026-12-06 16:45:56.513328',9),
(172,264000,180,'2026-12-06 16:45:56.513328','BANK_TRANSFER','SUCCESS','TXN-SE-H00179','2026-12-06 16:45:56.513328',4),
(173,162000,181,'2026-12-06 16:45:56.513328','BANK_TRANSFER','SUCCESS','TXN-SE-H00180','2026-12-06 16:45:56.513328',10),
(174,495000,182,'2026-12-06 16:45:56.513328','BANK_TRANSFER','SUCCESS','TXN-SE-H00181','2026-12-06 16:45:56.513328',9),
(175,297000,183,'2026-12-06 16:45:56.513328','BANK_TRANSFER','SUCCESS','TXN-SE-H00182','2026-12-06 16:45:56.513328',9),
(176,363000,184,'2026-12-06 16:45:56.513328','BANK_TRANSFER','SUCCESS','TXN-SE-H00183','2026-12-06 16:45:56.513328',10),
(177,297000,185,'2026-12-06 16:45:56.529504','BANK_TRANSFER','SUCCESS','TXN-SE-H00184','2026-12-06 16:45:56.529504',9),
(178,297000,186,'2026-12-06 16:45:56.538999','BANK_TRANSFER','SUCCESS','TXN-SE-H00185','2026-12-06 16:45:56.538999',4),
(179,743000,187,'2026-12-06 16:45:56.541219','BANK_TRANSFER','SUCCESS','TXN-SE-H00186','2026-12-06 16:45:56.541219',4),
(180,153000,188,'2026-12-06 16:45:56.542863','BANK_TRANSFER','SUCCESS','TXN-SE-H00187','2026-12-06 16:45:56.542863',4),
(181,144000,189,'2026-12-06 16:45:56.543189','BANK_TRANSFER','SUCCESS','TXN-SE-H00188','2026-12-06 16:45:56.543189',9),
(182,153000,190,'2026-12-06 16:45:56.544299','BANK_TRANSFER','SUCCESS','TXN-SE-H00189','2026-12-06 16:45:56.544299',9),
(183,264000,191,'2026-12-06 16:45:56.546509','BANK_TRANSFER','SUCCESS','TXN-SE-H00190','2026-12-06 16:45:56.546509',8),
(184,743000,192,'2026-12-06 16:45:56.547056','BANK_TRANSFER','SUCCESS','TXN-SE-H00191','2026-12-06 16:45:56.547056',8),
(185,363000,193,'2026-12-06 16:45:56.547056','BANK_TRANSFER','SUCCESS','TXN-SE-H00192','2026-12-06 16:45:56.547056',4),
(186,743000,194,'2026-12-06 16:45:56.547056','BANK_TRANSFER','SUCCESS','TXN-SE-H00193','2026-12-06 16:45:56.547056',10),
(187,144000,195,'2026-12-06 16:45:56.547056','BANK_TRANSFER','SUCCESS','TXN-SE-H00194','2026-12-06 16:45:56.547056',9),
(188,162000,196,'2026-12-06 16:45:56.547056','BANK_TRANSFER','SUCCESS','TXN-SE-H00195','2026-12-06 16:45:56.547056',10),
(189,608000,197,'2026-12-06 16:45:56.547056','BANK_TRANSFER','SUCCESS','TXN-SE-H00196','2026-12-06 16:45:56.547056',9),
(190,495000,198,'2026-12-06 16:45:56.558147','BANK_TRANSFER','SUCCESS','TXN-SE-H00197','2026-12-06 16:45:56.558147',4),
(191,608000,199,'2026-12-06 16:45:56.558147','BANK_TRANSFER','SUCCESS','TXN-SE-H00198','2026-12-06 16:45:56.558147',10),
(192,405000,200,'2026-12-06 16:45:56.558147','BANK_TRANSFER','SUCCESS','TXN-SE-H00199','2026-12-06 16:45:56.558147',8),
(193,360000,201,'2026-12-06 16:45:56.56227','BANK_TRANSFER','SUCCESS','TXN-SE-H00200','2026-12-06 16:45:56.56227',8),
(194,363000,202,'2026-12-06 16:45:56.56227','BANK_TRANSFER','SUCCESS','TXN-SE-H00201','2026-12-06 16:45:56.56227',10),
(195,281000,203,'2026-12-06 16:45:56.56227','BANK_TRANSFER','SUCCESS','TXN-SE-H00202','2026-12-06 16:45:56.56227',8),
(196,608000,204,'2026-12-06 16:45:56.56227','BANK_TRANSFER','SUCCESS','TXN-SE-H00203','2026-12-06 16:45:56.56227',9),
(197,281000,205,'2026-12-06 16:45:56.572021','BANK_TRANSFER','SUCCESS','TXN-SE-H00204','2026-12-06 16:45:56.572021',4),
(198,198000,206,'2026-12-06 16:45:56.574573','BANK_TRANSFER','SUCCESS','TXN-SE-H00205','2026-12-06 16:45:56.574573',9),
(199,360000,207,'2026-12-06 16:45:56.577569','BANK_TRANSFER','SUCCESS','TXN-SE-H00206','2026-12-06 16:45:56.577569',10),
(200,383000,208,'2026-12-06 16:45:56.578729','BANK_TRANSFER','SUCCESS','TXN-SE-H00207','2026-12-06 16:45:56.578729',10);
INSERT INTO `payments` (`id`,`amount`,`booking_id`,`created_at`,`payment_method`,`status`,`transaction_code`,`updated_at`,`user_id`) VALUES
(201,540000,209,'2026-12-06 16:45:56.580351','BANK_TRANSFER','SUCCESS','TXN-SE-H00208','2026-12-06 16:45:56.580351',4),
(202,198000,210,'2026-12-06 16:45:56.580351','BANK_TRANSFER','SUCCESS','TXN-SE-H00209','2026-12-06 16:45:56.580351',10),
(203,495000,211,'2026-12-06 16:45:56.580351','BANK_TRANSFER','SUCCESS','TXN-SE-H00210','2026-12-06 16:45:56.580351',10),
(204,198000,212,'2026-12-06 16:45:56.580351','BANK_TRANSFER','SUCCESS','TXN-SE-H00211','2026-12-06 16:45:56.580351',8),
(205,495000,213,'2026-12-06 16:45:56.580351','BANK_TRANSFER','SUCCESS','TXN-SE-H00212','2026-12-06 16:45:56.580351',4),
(206,153000,214,'2026-12-06 16:45:56.580351','BANK_TRANSFER','SUCCESS','TXN-SE-H00213','2026-12-06 16:45:56.580351',9),
(207,495000,215,'2026-12-06 16:45:56.595704','BANK_TRANSFER','SUCCESS','TXN-SE-H00214','2026-12-06 16:45:56.595704',10),
(208,144000,216,'2026-12-06 16:45:56.595704','BANK_TRANSFER','SUCCESS','TXN-SE-H00215','2026-12-06 16:45:56.595704',8),
(209,264000,217,'2026-12-06 16:45:56.605301','BANK_TRANSFER','SUCCESS','TXN-SE-H00216','2026-12-06 16:45:56.605301',4),
(210,198000,218,'2026-12-06 16:45:56.607736','BANK_TRANSFER','SUCCESS','TXN-SE-H00217','2026-12-06 16:45:56.607736',10);

-- point_transactions: 4 dòng
INSERT INTO `point_transactions` (`id`,`booking_id`,`created_at`,`description`,`points`,`type`,`user_id`,`voucher_id`) VALUES
(1,NULL,'2026-12-06 16:45:55.23994','Hoàn thành lịch SE-DEMO01',180,'EARN',4,NULL),
(2,NULL,'2026-12-06 16:45:55.23994','Hoàn thành lịch SE-DEMO02',120,'EARN',4,NULL),
(3,NULL,'2026-12-06 16:45:55.241063','Thưởng mốc 5 lịch hoàn thành',100,'BONUS',4,NULL),
(4,NULL,'2026-12-06 16:45:55.241063','Hoàn thành lịch SE-DEMO03',60,'EARN',4,NULL);

-- price_rules: 52 dòng
INSERT INTO `price_rules` (`id`,`active`,`created_at`,`days_of_week`,`end_time`,`name`,`percent`,`start_time`,`venue_id`) VALUES
(1,1,'2026-12-06 16:45:55.138692','1,2,3,4,5','09:00:00','Giờ vàng buổi sáng',-20,'05:00:00',6),
(2,1,'2026-12-06 16:45:55.140048','1,2,3,4,5','16:00:00','Giờ thấp điểm trưa',-15,'09:00:00',6),
(3,1,'2026-12-06 16:45:55.140048','1,2,3,4,5','21:00:00','Cao điểm buổi tối',10,'17:00:00',6),
(4,1,'2026-12-06 16:45:55.141236','6,7',NULL,'Ưu đãi cuối tuần',-10,NULL,6),
(5,1,'2026-12-06 16:45:55.145116','1,2,3,4,5','09:00:00','Giờ vàng buổi sáng',-20,'05:00:00',7),
(6,1,'2026-12-06 16:45:55.146212','1,2,3,4,5','16:00:00','Giờ thấp điểm trưa',-15,'09:00:00',7),
(7,1,'2026-12-06 16:45:55.146933','1,2,3,4,5','21:00:00','Cao điểm buổi tối',10,'17:00:00',7),
(8,1,'2026-12-06 16:45:55.146933','6,7',NULL,'Ưu đãi cuối tuần',-10,NULL,7),
(9,1,'2026-12-06 16:45:55.146933','1,2,3,4,5','09:00:00','Giờ vàng buổi sáng',-20,'05:00:00',8),
(10,1,'2026-12-06 16:45:55.146933','1,2,3,4,5','16:00:00','Giờ thấp điểm trưa',-15,'09:00:00',8),
(11,1,'2026-12-06 16:45:55.146933','1,2,3,4,5','21:00:00','Cao điểm buổi tối',10,'17:00:00',8),
(12,1,'2026-12-06 16:45:55.146933','6,7',NULL,'Ưu đãi cuối tuần',-10,NULL,8),
(13,1,'2026-12-06 16:45:55.146933','1,2,3,4,5','09:00:00','Giờ vàng buổi sáng',-20,'05:00:00',9),
(14,1,'2026-12-06 16:45:55.146933','1,2,3,4,5','16:00:00','Giờ thấp điểm trưa',-15,'09:00:00',9),
(15,1,'2026-12-06 16:45:55.146933','1,2,3,4,5','21:00:00','Cao điểm buổi tối',10,'17:00:00',9),
(16,1,'2026-12-06 16:45:55.156207','6,7',NULL,'Ưu đãi cuối tuần',-10,NULL,9),
(17,1,'2026-12-06 16:45:55.156207','1,2,3,4,5','09:00:00','Giờ vàng buổi sáng',-20,'05:00:00',10),
(18,1,'2026-12-06 16:45:55.156207','1,2,3,4,5','16:00:00','Giờ thấp điểm trưa',-15,'09:00:00',10),
(19,1,'2026-12-06 16:45:55.156207','1,2,3,4,5','21:00:00','Cao điểm buổi tối',10,'17:00:00',10),
(20,1,'2026-12-06 16:45:55.156207','6,7',NULL,'Ưu đãi cuối tuần',-10,NULL,10),
(21,1,'2026-12-06 16:45:55.162186','1,2,3,4,5','09:00:00','Giờ vàng buổi sáng',-20,'05:00:00',11),
(22,1,'2026-12-06 16:45:55.162186','1,2,3,4,5','16:00:00','Giờ thấp điểm trưa',-15,'09:00:00',11),
(23,1,'2026-12-06 16:45:55.162186','1,2,3,4,5','21:00:00','Cao điểm buổi tối',10,'17:00:00',11),
(24,1,'2026-12-06 16:45:55.162186','6,7',NULL,'Ưu đãi cuối tuần',-10,NULL,11),
(25,1,'2026-12-06 16:45:55.162186','1,2,3,4,5','09:00:00','Giờ vàng buổi sáng',-20,'05:00:00',12),
(26,1,'2026-12-06 16:45:55.162186','1,2,3,4,5','16:00:00','Giờ thấp điểm trưa',-15,'09:00:00',12),
(27,1,'2026-12-06 16:45:55.162186','1,2,3,4,5','21:00:00','Cao điểm buổi tối',10,'17:00:00',12),
(28,1,'2026-12-06 16:45:55.162186','6,7',NULL,'Ưu đãi cuối tuần',-10,NULL,12),
(29,1,'2026-12-06 16:45:55.173332','1,2,3,4,5','09:00:00','Giờ vàng buổi sáng',-20,'05:00:00',13),
(30,1,'2026-12-06 16:45:55.17443','1,2,3,4,5','16:00:00','Giờ thấp điểm trưa',-15,'09:00:00',13),
(31,1,'2026-12-06 16:45:55.17443','1,2,3,4,5','21:00:00','Cao điểm buổi tối',10,'17:00:00',13),
(32,1,'2026-12-06 16:45:55.17443','6,7',NULL,'Ưu đãi cuối tuần',-10,NULL,13),
(33,1,'2026-12-06 16:45:55.177395','1,2,3,4,5','09:00:00','Giờ vàng buổi sáng',-20,'05:00:00',14),
(34,1,'2026-12-06 16:45:55.178533','1,2,3,4,5','16:00:00','Giờ thấp điểm trưa',-15,'09:00:00',14),
(35,1,'2026-12-06 16:45:55.179648','1,2,3,4,5','21:00:00','Cao điểm buổi tối',10,'17:00:00',14),
(36,1,'2026-12-06 16:45:55.18024','6,7',NULL,'Ưu đãi cuối tuần',-10,NULL,14),
(37,1,'2026-12-06 16:45:55.18024','1,2,3,4,5','09:00:00','Giờ vàng buổi sáng',-20,'05:00:00',15),
(38,1,'2026-12-06 16:45:55.18024','1,2,3,4,5','16:00:00','Giờ thấp điểm trưa',-15,'09:00:00',15),
(39,1,'2026-12-06 16:45:55.18024','1,2,3,4,5','21:00:00','Cao điểm buổi tối',10,'17:00:00',15),
(40,1,'2026-12-06 16:45:55.18024','6,7',NULL,'Ưu đãi cuối tuần',-10,NULL,15);
INSERT INTO `price_rules` (`id`,`active`,`created_at`,`days_of_week`,`end_time`,`name`,`percent`,`start_time`,`venue_id`) VALUES
(41,1,'2026-12-06 16:45:55.18024','1,2,3,4,5','09:00:00','Giờ vàng buổi sáng',-20,'05:00:00',16),
(42,1,'2026-12-06 16:45:55.18024','1,2,3,4,5','16:00:00','Giờ thấp điểm trưa',-15,'09:00:00',16),
(43,1,'2026-12-06 16:45:55.18024','1,2,3,4,5','21:00:00','Cao điểm buổi tối',10,'17:00:00',16),
(44,1,'2026-12-06 16:45:55.18024','6,7',NULL,'Ưu đãi cuối tuần',-10,NULL,16),
(45,1,'2026-12-06 16:45:55.18024','1,2,3,4,5','09:00:00','Giờ vàng buổi sáng',-20,'05:00:00',17),
(46,1,'2026-12-06 16:45:55.18024','1,2,3,4,5','16:00:00','Giờ thấp điểm trưa',-15,'09:00:00',17),
(47,1,'2026-12-06 16:45:55.18024','1,2,3,4,5','21:00:00','Cao điểm buổi tối',10,'17:00:00',17),
(48,1,'2026-12-06 16:45:55.18024','6,7',NULL,'Ưu đãi cuối tuần',-10,NULL,17),
(49,1,'2026-12-06 16:45:55.195505','1,2,3,4,5','09:00:00','Giờ vàng buổi sáng',-20,'05:00:00',18),
(50,1,'2026-12-06 16:45:55.195505','1,2,3,4,5','16:00:00','Giờ thấp điểm trưa',-15,'09:00:00',18),
(51,1,'2026-12-06 16:45:55.195505','1,2,3,4,5','21:00:00','Cao điểm buổi tối',10,'17:00:00',18),
(52,1,'2026-12-06 16:45:55.195505','6,7',NULL,'Ưu đãi cuối tuần',-10,NULL,18);

-- products: 44 dòng
INSERT INTO `products` (`id`,`active`,`brand`,`category`,`created_at`,`description`,`fulfillment_type`,`image_url`,`name`,`owner_id`,`price`,`stock_quantity`,`updated_at`,`venue_id`) VALUES
(1,1,'Yonex','Cầu lông','2026-12-06 16:45:55.064358','Vợt tấn công uy lực, trợ lực tốt, trọng lượng 4U G5 chính hãng.','DELIVERY','https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=700&q=80','Vợt Cầu Lông Yonex Astrox 77 Pro',NULL,3450000,20,'2026-12-06 16:45:55.064358',NULL),
(2,1,'Joola','Pickleball','2026-12-06 16:45:55.069772','Mặt sợi carbon nhám tạo xoáy vượt trội, lõi polymer 16mm.','DELIVERY','https://images.unsplash.com/photo-1554068865-24cecd4e34b8?auto=format&fit=crop&w=700&q=80','Vợt Pickleball Joola Ben Johns Hyperion',NULL,4200000,15,'2026-12-06 16:45:55.069772',NULL),
(3,1,'Mizuno','Bóng đá','2026-12-06 16:45:55.0715','Da tổng hợp siêu mềm, đinh TF bám sân cỏ nhân tạo 5-7 người.','DELIVERY','https://images.unsplash.com/photo-1511886929837-354d827aae26?auto=format&fit=crop&w=700&q=80','Giày Bóng Đá Cỏ Nhân Tạo Mizuno Morelia',NULL,1850000,35,'2026-12-06 16:45:55.0715',NULL),
(4,1,'Động Lực','Bóng đá','2026-12-06 16:45:55.07249','Bóng thi đấu chính thức các giải phong trào toàn quốc, giữ hơi chuẩn.','DELIVERY','https://images.unsplash.com/photo-1575361204480-aadea25e6e68?auto=format&fit=crop&w=700&q=80','Bóng Đá Động Lực FIFA Quality Pro Số 5',NULL,890000,50,'2026-12-06 16:45:55.07249',NULL),
(5,1,'SportEvent','Trang phục','2026-12-06 16:45:55.07304','Chất liệu vải mè thái thoáng khí, thấm hút mồ hôi nhanh.','DELIVERY','https://images.unsplash.com/photo-1517466787929-bc90951d0974?auto=format&fit=crop&w=700&q=80','Bộ Quần Áo Thi Đấu SportEvent DryFit',NULL,280000,100,'2026-12-06 16:45:55.07304',NULL),
(6,1,'Victor','Phụ kiện','2026-12-06 16:45:55.073589','Chống thấm nước nhẹ, có ngăn đựng giày riêng biệt.','DELIVERY','https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=700&q=80','Túi Đựng Vợt & Giày Thể Thao 2 Ngăn',NULL,650000,40,'2026-12-06 16:45:55.073589',NULL),
(7,1,'Quầy sân','Nước uống','2026-12-06 16:45:55.081249','Nước suối 500ml, ướp lạnh.','ON_SITE','https://images.unsplash.com/photo-1548839140-29a749e1cf4d?auto=format&fit=crop&w=700&q=80','Nước suối tại sân',2,10000,38,'2026-12-06 16:45:55.11362',6),
(8,1,'Quầy sân','Nước uống','2026-12-06 16:45:55.081249','Bù nước nhanh sau buổi tập.','ON_SITE','https://images.unsplash.com/photo-1622483767028-3f66f32aef97?auto=format&fit=crop&w=700&q=80','Nước điện giải',2,18000,24,'2026-12-06 16:45:55.081249',6),
(9,1,'Quầy sân','Đồ ăn','2026-12-06 16:45:55.081249','Bữa nhẹ tiện lợi trước hoặc sau trận.','ON_SITE','https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=700&q=80','Bánh mì sandwich',2,30000,16,'2026-12-06 16:45:55.081249',6),
(10,1,'Quầy sân','Đồ ăn','2026-12-06 16:45:55.081249','Phần 2 quả, phù hợp dùng sau khi chơi thể thao.','ON_SITE','https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?auto=format&fit=crop&w=700&q=80','Chuối nạp năng lượng',2,12000,30,'2026-12-06 16:45:55.081249',6);
-- Dụng cụ, phụ kiện theo từng môn và thêm đồ ăn, nước điện giải tại quầy (20/12/2026)
INSERT INTO `products` (`id`,`active`,`brand`,`category`,`created_at`,`description`,`fulfillment_type`,`image_url`,`name`,`owner_id`,`price`,`stock_quantity`,`updated_at`,`venue_id`) VALUES
(11,1,'Thành Công','Cầu lông','2026-12-20 13:50:00.000000','Cầu lông vũ tốc độ 77, bay ổn định, dùng cho sân trong nhà.','DELIVERY','https://images.unsplash.com/photo-1521537634581-0dced2fee2ef?auto=format&fit=crop&w=700&q=80','Ống cầu lông lông vũ 12 quả',NULL,260000,60,'2026-12-20 13:50:00.000000',NULL),
(12,1,'Yonex','Cầu lông','2026-12-20 13:50:00.000000','Quấn cán mỏng, thấm mồ hôi, chống trơn tay.','DELIVERY','https://images.unsplash.com/photo-1521537634581-0dced2fee2ef?auto=format&fit=crop&w=700&q=80','Quấn cán vợt cầu lông (3 cái)',NULL,90000,80,'2026-12-20 13:50:00.000000',NULL),
(13,1,'Yonex','Cầu lông','2026-12-20 13:50:00.000000','Dây cước 0,66 mm bền, trợ lực tốt, đủ căng một vợt.','DELIVERY','https://images.unsplash.com/photo-1521537634581-0dced2fee2ef?auto=format&fit=crop&w=700&q=80','Cuộn dây cước cầu lông 10 m',NULL,150000,50,'2026-12-20 13:50:00.000000',NULL),
(14,1,'Wilson','Tennis','2026-12-20 13:50:00.000000','Mặt vợt rộng dễ trúng bóng, nặng khoảng 280 g, đã căng dây.','DELIVERY','https://images.unsplash.com/photo-1617883861744-13b534e3b928?auto=format&fit=crop&w=700&q=80','Vợt tennis người mới 100 inch²',NULL,1650000,15,'2026-12-20 13:50:00.000000',NULL),
(15,1,'Wilson','Tennis','2026-12-20 13:50:00.000000','Bóng có áp lực, nảy đều trên sân cứng.','DELIVERY','https://images.unsplash.com/photo-1595435934249-5df7ed86e1c0?auto=format&fit=crop&w=700&q=80','Hộp bóng tennis 4 quả',NULL,180000,50,'2026-12-20 13:50:00.000000',NULL),
(16,1,'Wilson','Tennis','2026-12-20 13:50:00.000000','Quấn cán thấm mồ hôi, cầm vợt chắc tay.','DELIVERY','https://images.unsplash.com/photo-1617883861744-13b534e3b928?auto=format&fit=crop&w=700&q=80','Quấn cán vợt tennis (3 cái)',NULL,120000,50,'2026-12-20 13:50:00.000000',NULL),
(17,1,'Joola','Pickleball','2026-12-20 13:50:00.000000','Mặt composite, nặng khoảng 230 g, dễ kiểm soát bóng.','DELIVERY','https://images.unsplash.com/photo-1599474924187-334a4ae5bd3c?auto=format&fit=crop&w=700&q=80','Vợt pickleball composite người mới',NULL,750000,25,'2026-12-20 13:50:00.000000',NULL),
(18,1,'Joola','Pickleball','2026-12-20 13:50:00.000000','Bóng 40 lỗ cứng, bền khi chơi sân ngoài trời.','DELIVERY','https://images.unsplash.com/photo-1599474924187-334a4ae5bd3c?auto=format&fit=crop&w=700&q=80','Bộ 4 bóng pickleball ngoài trời',NULL,220000,40,'2026-12-20 13:50:00.000000',NULL),
(19,1,'Động Lực','Bóng đá','2026-12-20 13:50:00.000000','Bóng ít nảy cho sân futsal trong nhà.','DELIVERY','https://images.unsplash.com/photo-1551958219-acbc608c6377?auto=format&fit=crop&w=700&q=80','Bóng đá futsal số 4',NULL,420000,30,'2026-12-20 13:50:00.000000',NULL),
(20,1,'Động Lực','Bóng đá','2026-12-20 13:50:00.000000','Mút bắt bóng dày, quai dán cổ tay.','DELIVERY','https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=700&q=80','Găng tay thủ môn có đệm ngón',NULL,320000,25,'2026-12-20 13:50:00.000000',NULL),
(21,1,'Động Lực','Bóng đá','2026-12-20 13:50:00.000000','Bảo vệ ống chân khi va chạm, kèm tất giữ.','DELIVERY','https://images.unsplash.com/photo-1606925797300-0b35e9d1794e?auto=format&fit=crop&w=700&q=80','Bọc ống đồng bóng đá (đôi)',NULL,120000,50,'2026-12-20 13:50:00.000000',NULL),
(22,1,'Molten','Bóng rổ','2026-12-20 13:50:00.000000','Bám tay tốt, dùng được sân trong nhà và ngoài trời.','DELIVERY','https://images.unsplash.com/photo-1519861531473-9200262188bf?auto=format&fit=crop&w=700&q=80','Bóng rổ da tổng hợp số 7',NULL,650000,20,'2026-12-20 13:50:00.000000',NULL),
(23,1,'Molten','Bóng rổ','2026-12-20 13:50:00.000000','Bơm hai chiều cho bóng rổ, bóng đá, bóng chuyền.','DELIVERY','https://images.unsplash.com/photo-1546519638-68e109498ffc?auto=format&fit=crop&w=700&q=80','Bơm bóng tay kèm 2 kim',NULL,90000,60,'2026-12-20 13:50:00.000000',NULL),
(24,1,'Mikasa','Bóng chuyền','2026-12-20 13:50:00.000000','Da PU mềm, đỡ đau tay khi đệm bóng.','DELIVERY','https://images.unsplash.com/photo-1592656094267-764a45160876?auto=format&fit=crop&w=700&q=80','Bóng chuyền thi đấu size 5',NULL,590000,20,'2026-12-20 13:50:00.000000',NULL),
(25,1,'Mikasa','Bóng chuyền','2026-12-20 13:50:00.000000','Đệm mút dày, bảo vệ gối khi đỡ bóng ngã người.','DELIVERY','https://images.unsplash.com/photo-1612872087720-bb876e2e67d1?auto=format&fit=crop&w=700&q=80','Băng bảo vệ gối bóng chuyền (đôi)',NULL,180000,40,'2026-12-20 13:50:00.000000',NULL),
(26,1,'Double Fish','Bóng bàn','2026-12-20 13:50:00.000000','Cốt vợt ALL, mặt gai úp, hợp người mới tập.','DELIVERY','https://images.unsplash.com/photo-1611251135345-18c56206b863?auto=format&fit=crop&w=700&q=80','Bộ vợt bóng bàn 2 cây kèm 3 bóng',NULL,350000,25,'2026-12-20 13:50:00.000000',NULL),
(27,1,'Double Fish','Bóng bàn','2026-12-20 13:50:00.000000','Bóng thi đấu đường kính 40 mm.','DELIVERY','https://images.unsplash.com/photo-1609710228159-0fa9bd7c0827?auto=format&fit=crop&w=700&q=80','Hộp bóng bàn 40+ 3 sao (6 quả)',NULL,120000,40,'2026-12-20 13:50:00.000000',NULL),
(28,1,'Speedo','Bơi lội','2026-12-20 13:50:00.000000','Kính ôm mặt, chống mờ và tia UV.','DELIVERY','https://images.unsplash.com/photo-1530549387789-4c1017266635?auto=format&fit=crop&w=700&q=80','Kính bơi chống mờ',NULL,220000,30,'2026-12-20 13:50:00.000000',NULL),
(29,1,'Speedo','Bơi lội','2026-12-20 13:50:00.000000','Giữ tóc gọn, bảo vệ tóc khỏi nước clo.','DELIVERY','https://images.unsplash.com/photo-1600965962361-9035dbfd1c50?auto=format&fit=crop&w=700&q=80','Mũ bơi silicon',NULL,120000,30,'2026-12-20 13:50:00.000000',NULL),
(30,1,'Peri','Bi-a','2026-12-20 13:50:00.000000','Giúp cơ trượt đều trên tay cầu.','DELIVERY','https://images.unsplash.com/photo-1575553939928-d03b21323afe?auto=format&fit=crop&w=700&q=80','Găng tay bi-a 3 ngón',NULL,70000,40,'2026-12-20 13:50:00.000000',NULL),
(31,1,'Peri','Bi-a','2026-12-20 13:50:00.000000','Tán đầu cơ trước mỗi lượt để không trượt cơ.','DELIVERY','https://images.unsplash.com/photo-1575553939928-d03b21323afe?auto=format&fit=crop&w=700&q=80','Hộp phấn bi-a 12 viên',NULL,60000,40,'2026-12-20 13:50:00.000000',NULL),
(32,1,'Titleist','Golf','2026-12-20 13:50:00.000000','Bóng 2 lớp, bền, dùng cho sân tập.','DELIVERY','https://images.unsplash.com/photo-1587174486073-ae5e5cff23aa?auto=format&fit=crop&w=700&q=80','Hộp 12 bóng golf tập luyện',NULL,450000,20,'2026-12-20 13:50:00.000000',NULL),
(33,1,'Titleist','Golf','2026-12-20 13:50:00.000000','Găng tay trái, bám gậy, thoáng khí.','DELIVERY','https://images.unsplash.com/photo-1535131749006-b7f58c99034b?auto=format&fit=crop&w=700&q=80','Găng tay golf da tổng hợp',NULL,250000,25,'2026-12-20 13:50:00.000000',NULL),
(34,1,'Nike','Chạy bộ','2026-12-20 13:50:00.000000','Đệm gót êm, lưới thoáng khí, hợp chạy hằng ngày.','DELIVERY','https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=700&q=80','Giày chạy bộ đế êm',NULL,1890000,20,'2026-12-20 13:50:00.000000',NULL),
(35,1,'Nike','Chạy bộ','2026-12-20 13:50:00.000000','Vải nhanh khô, quai chỉnh được.','DELIVERY','https://images.unsplash.com/photo-1588850561407-ed78c282e89b?auto=format&fit=crop&w=700&q=80','Mũ lưỡi trai chạy bộ thoáng khí',NULL,250000,40,'2026-12-20 13:50:00.000000',NULL),
(36,1,'Lock&Lock','Phụ kiện','2026-12-20 13:50:00.000000','Inox 2 lớp, giữ lạnh 12 giờ, nắp chống tràn.','DELIVERY','https://images.unsplash.com/photo-1602143407151-7111542de6e8?auto=format&fit=crop&w=700&q=80','Bình nước giữ nhiệt thể thao 750ml',NULL,190000,60,'2026-12-20 13:50:00.000000',NULL),
(37,1,'Quầy sân','Nước uống','2026-12-20 13:50:00.000000','Chai 500ml, bù muối khoáng khi ra nhiều mồ hôi.','ON_SITE','https://images.unsplash.com/photo-1622483767028-3f66f32aef97?auto=format&fit=crop&w=700&q=80','Nước điện giải vị chanh muối',2,15000,40,'2026-12-20 13:50:00.000000',6),
(38,1,'Quầy sân','Nước uống','2026-12-20 13:50:00.000000','Chai 500ml, bù nước nhanh cho trận dài.','ON_SITE','https://images.unsplash.com/photo-1600271886742-f049cd451bba?auto=format&fit=crop&w=700&q=80','Nước điện giải vị cam',2,18000,30,'2026-12-20 13:50:00.000000',6),
(39,1,'Quầy sân','Nước uống','2026-12-20 13:50:00.000000','Bình nước suối lớn, kèm cốc giấy.','ON_SITE','https://images.unsplash.com/photo-1548839140-29a749e1cf4d?auto=format&fit=crop&w=700&q=80','Bình nước 1,5L cho cả đội',2,20000,20,'2026-12-20 13:50:00.000000',6),
(40,1,'Quầy sân','Đồ ăn','2026-12-20 13:50:00.000000','Mì nước nấu tại quầy với trứng và xúc xích.','ON_SITE','https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=700&q=80','Mì trứng xúc xích',2,35000,20,'2026-12-20 13:50:00.000000',6),
(41,1,'Quầy sân','Đồ ăn','2026-12-20 13:50:00.000000','Ức gà nướng, cơm trắng, rau; nhiều đạm, hợp ăn sau buổi đá.','ON_SITE','https://images.unsplash.com/photo-1532550907401-a500c9a57435?auto=format&fit=crop&w=700&q=80','Cơm gà nướng',2,50000,12,'2026-12-20 13:50:00.000000',6),
(42,1,'Quầy sân','Đồ ăn','2026-12-20 13:50:00.000000','Trái cây theo mùa cắt sẵn, phần cho 2 người.','ON_SITE','https://images.unsplash.com/photo-1619566636858-adf3ef46400b?auto=format&fit=crop&w=700&q=80','Đĩa trái cây',2,35000,12,'2026-12-20 13:50:00.000000',6),
(43,1,'Quầy sân','Bóng đá','2026-12-20 13:50:00.000000','Tất cổ cao, đế có hạt cao su chống trượt trong giày.','ON_SITE','https://images.unsplash.com/photo-1606925797300-0b35e9d1794e?auto=format&fit=crop&w=700&q=80','Tất bóng đá chống trơn',2,50000,30,'2026-12-20 13:50:00.000000',6),
(44,1,'Quầy sân','Bóng đá','2026-12-20 13:50:00.000000','Cuộn 3,8 cm × 10 m, cố định cổ chân trước trận.','ON_SITE','https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=700&q=80','Băng keo thể thao quấn cổ chân',2,40000,30,'2026-12-20 13:50:00.000000',6);

-- role_requests: 2 dòng
INSERT INTO `role_requests` (`id`,`admin_note`,`contact_phone`,`created_at`,`organization_address`,`organization_name`,`reason`,`requested_role`,`reviewed_at`,`reviewed_by`,`status`,`tax_code`,`user_id`) VALUES
(1,NULL,'0905000005','2026-12-06 16:45:55.446951','215 Lê Văn Việt, Thủ Đức, TP. Hồ Chí Minh','Sân bóng Khoa Phát','Tôi có cụm 3 sân cỏ nhân tạo 7 người, muốn đưa lên SportEvent để nhận đặt sân online và chạy khuyến mãi giờ vắng.','OWNER',NULL,NULL,'PENDING','0316789012',6),
(2,NULL,'0906000006','2026-12-06 16:45:55.446951','Nhà thi đấu Phú Thọ, Quận 11, TP. Hồ Chí Minh','CLB Cầu lông Sống Khỏe','CLB tổ chức giải phong trào mỗi quý (~32 đội), cần công cụ nhận đăng ký, thu lệ phí và xếp lịch thi đấu.','ORGANIZER',NULL,NULL,'PENDING',NULL,7);

-- shop_orders: 1 dòng
INSERT INTO `shop_orders` (`id`,`booking_id`,`created_at`,`fulfillment_type`,`order_code`,`payment_method`,`payment_status`,`phone`,`product_id`,`product_name`,`quantity`,`shipping_address`,`status`,`total_amount`,`unit_price`,`updated_at`,`user_id`,`venue_id`,`venue_name`) VALUES
(1,NULL,'2026-12-06 16:45:55.125282','ON_SITE','ORD-DEMO-DRINK01','CASH','PENDING','0904000004',7,'Nước suối tại sân',2,'Nhận tại quầy sân - Green Field Thảo Điền','PENDING',20000,10000,'2026-12-06 16:45:55.125282',4,6,'Green Field Thảo Điền');

-- sports: 11 dòng
INSERT INTO `sports` (`id`,`description`,`name`,`slug`,`sort_order`) VALUES
(1,'Sân 5, 7 và 11 người, cỏ nhân tạo hoặc futsal trong nhà.','Bóng đá','football',1),
(2,'Môn thể thao đang bùng nổ, dễ chơi cho mọi lứa tuổi.','Pickleball','pickleball',2),
(3,'Sân thảm trong nhà, phù hợp chơi đơn và đôi.','Cầu lông','badminton',3),
(4,'Sân cứng hoặc đất nện, có đèn chơi buổi tối.','Tennis','tennis',4),
(5,'Bóng chuyền trong nhà và bãi biển.','Bóng chuyền','volleyball',5),
(6,'Sân 5x5 và 3x3 trong nhà hoặc ngoài trời.','Bóng rổ','basketball',6),
(7,'Bàn tiêu chuẩn thi đấu, thuê theo giờ.','Bóng bàn','table-tennis',7),
(8,'Hồ bơi bốn mùa, vé lượt hoặc theo giờ.','Bơi lội','swimming',8),
(9,'Bàn pool và carom, mở cửa đến khuya.','Bi-a','billiards',9),
(10,'Sân tập golf và sân mini cho người mới.','Golf','golf',10),
(11,'Giải chạy cộng đồng, chạy địa hình và marathon.','Chạy bộ','running',11);

-- teams: 1 dòng
INSERT INTO `teams` (`id`,`captain_id`,`captain_name`,`created_at`,`description`,`member_count`,`name`,`phone`,`sport`) VALUES
(1,4,'Phạm Đình Phùng','2026-12-06 16:45:55.056213','Đội bóng phong trào sinh hoạt hàng tuần tại khu vực Thủ Đức & Quận 10.',12,'FC Phố Núi','0904000004','Bóng đá');

-- tournaments: 5 dòng
INSERT INTO `tournaments` (`id`,`award_note`,`best_player`,`categories`,`champion`,`created_at`,`description`,`end_date`,`fee`,`image_url`,`location`,`max_teams`,`name`,`organizer_id`,`prizes`,`rejection_reason`,`rules`,`runner_up`,`sport`,`start_date`,`status`,`third_place`,`top_scorer`,`updated_at`) VALUES
(1,NULL,NULL,'Sân 7 người, Futsal 5 người',NULL,'2026-12-06 16:45:55.044379','Giải đấu giao lưu bóng đá phong trào quy tụ 16 đội bóng mạnh khu vực phía Nam tranh tài.','2026-12-27',1500000,'https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=900&q=80','Sân Bóng Đá SkySport Thảo Điền, TP. Hồ Chí Minh',16,'Giải Bóng Đá Phong Trào SportEvent Cup 2026',3,'Giải Nhất: 15.000.000đ + Cúp; Giải Nhì: 7.000.000đ; Giải Ba: 3.000.000đ.',NULL,'Áp dụng luật bóng đá 7 người VFF. Mỗi đội đăng ký tối đa 14 cầu thủ.',NULL,'Bóng đá','2026-12-20','OPEN',NULL,NULL,'2026-12-06 16:45:55.044379'),
(2,NULL,NULL,'Đôi Nam, Đôi Nữ, Đôi Nam Nữ',NULL,'2026-12-06 16:45:55.046372','Sân chơi phong trào dành cho các tay vợt bán chuyên và CLB cầu lông tại TP.HCM.','2026-12-29',450000,'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=900&q=80','Sân Cầu Lông Kỳ Hòa Q10, TP. Hồ Chí Minh',32,'Giải Cầu Lông Mở Rộng Kỳ Hòa Open 2026',3,'Tổng giải thưởng hiện kim và quà tặng trị giá 25.000.000đ.',NULL,'Thi đấu 3 set chạm 21 điểm theo luật BWF hiện hành.',NULL,'Cầu lông','2026-12-26','OPEN',NULL,NULL,'2026-12-06 16:45:55.046372'),
(3,NULL,NULL,'Đôi trình độ 3.5, Đôi Open',NULL,'2026-12-06 16:45:55.047369','Giải đấu Pickleball cộng đồng với hệ thống tính điểm chuẩn quốc tế.','2026-12-10',600000,'https://images.unsplash.com/photo-1554068865-24cecd4e34b8?auto=format&fit=crop&w=900&q=80','Cụm Sân Pickleball Arena Thủ Đức, TP. Hồ Chí Minh',24,'Vietnam Pickleball Community Masters',3,'Huy chương, vợt thi đấu cao cấp và tiền thưởng 12.000.000đ.',NULL,'Thi đấu vòng tròn tính điểm bảng chọn 2 đội đứng đầu vào bán kết.',NULL,'Pickleball','2026-12-05','ONGOING',NULL,NULL,'2026-12-06 16:45:55.047369'),
(4,NULL,NULL,'Sân 7 người Sinh viên',NULL,'2026-12-06 16:45:55.048781','Giải đấu giao hữu sinh viên các trường đại học tại Hà Nội, mỗi đội 7 người thi đấu + 5 dự bị.','2027-01-12',1000000,'https://images.unsplash.com/photo-1431324155629-1a6deb1dec8d?auto=format&fit=crop&w=900&q=80','Cụm Sân Mỹ Đình, Hà Nội',12,'Giải Bóng Đá Sinh Viên Hà Nội Mùa Xuân',3,'Cúp vô địch, 8.000.000đ tiền thưởng và bộ quần áo thi đấu cho đội nhất.',NULL,'Đội hình tối đa 12 sinh viên có thẻ sinh viên còn hạn. Thi đấu loại trực tiếp sau vòng bảng.',NULL,'Bóng đá','2027-01-05','OPEN',NULL,NULL,'2026-12-06 16:45:55.048781'),
(5,'Cảm ơn 8 đội bóng và hơn 600 khán giả đã đồng hành. Hẹn gặp lại ở mùa giải 2027!','Nguyễn Minh Quân (FC Sông Lam)','Futsal 5 người','FC Thảo Điền United','2026-12-06 16:45:55.048781','Giải futsal phong trào 8 đội, thi đấu vòng tròn 2 bảng rồi loại trực tiếp.','2026-11-03',800000,'https://images.unsplash.com/photo-1518091043644-c1d4457512c6?auto=format&fit=crop&w=900&q=80','Nhà thi đấu Phú Thọ, TP. Hồ Chí Minh',8,'Giải Futsal Thu Đông SportEvent 2026',3,'Vô địch: 8.000.000đ + Cúp; Á quân: 4.000.000đ; Hạng ba: 2.000.000đ.',NULL,'Luật futsal FIFA, mỗi hiệp 20 phút, mỗi đội tối đa 12 cầu thủ.','FC Sông Lam','Futsal','2026-10-27','COMPLETED','FC Bình Thạnh Xanh','Lê Hoàng Nam (FC Thảo Điền United) · 9 bàn','2026-12-06 16:45:55.048781');

-- tournament_registrations: 9 dòng
INSERT INTO `tournament_registrations` (`id`,`captain_name`,`category`,`created_at`,`email`,`fee`,`member_count`,`members`,`note`,`paid_at`,`payment_method`,`payment_status`,`phone`,`reg_code`,`rejection_reason`,`status`,`team_name`,`tournament_id`,`user_id`) VALUES
(1,'Phạm Đình Phùng','Sân 7 người','2026-12-06 16:45:55.048781',NULL,1500000,12,NULL,NULL,'2026-12-04 16:45:55.048781','BANK_TRANSFER','SUCCESS','0904000004','TOUR-100001',NULL,'APPROVED','FC Phố Núi',1,4),
(2,'Nguyễn Minh Quân','Sân 7 người','2026-12-06 16:45:55.048781',NULL,1500000,10,NULL,NULL,'2026-12-04 16:45:55.048781','BANK_TRANSFER','SUCCESS','0905111222','TOUR-100002',NULL,'APPROVED','FC Sông Lam',1,3),
(3,'Lê Hoàng Nam','Sân 7 người','2026-12-06 16:45:55.048781',NULL,1500000,14,NULL,NULL,'2026-12-04 16:45:55.048781','BANK_TRANSFER','SUCCESS','0906333444','TOUR-100003',NULL,'APPROVED','FC Thảo Điền United',1,3),
(4,'Đỗ Quốc Huy','Sân 7 người','2026-12-06 16:45:55.048781',NULL,1500000,11,NULL,NULL,NULL,'CASH','PENDING','0907555666','TOUR-100004',NULL,'APPROVED','FC Bình Thạnh Xanh',1,3),
(5,'Trịnh Văn Long','Sân 7 người','2026-12-06 16:45:55.048781',NULL,1500000,9,NULL,NULL,NULL,'CASH','PENDING','0908777888','TOUR-100005',NULL,'PENDING','FC Gò Vấp Stars',1,3),
(6,'Huỳnh Gia Bảo','Sân 7 người','2026-12-06 16:45:55.048781',NULL,1500000,13,NULL,NULL,NULL,'CASH','PENDING','0909111333','TOUR-100006',NULL,'PENDING','FC Tân Phú 1990',1,3),
(7,'Nguyễn Minh Anh','Đôi Nam Nữ','2026-12-06 16:45:55.056213',NULL,450000,2,NULL,NULL,'2026-12-04 16:45:55.056213','BANK_TRANSFER','SUCCESS','0912000111','TOUR-200001',NULL,'APPROVED','Minh Anh / Thu Trang',2,3),
(8,'Lê Hoàng Phúc','Đôi Nam','2026-12-06 16:45:55.056213',NULL,450000,2,NULL,NULL,NULL,'CASH','PENDING','0912000222','TOUR-200002',NULL,'APPROVED','Hoàng Phúc / Đức Tài',2,3),
(9,'Phan Ngọc Hân','Đôi Nữ','2026-12-06 16:45:55.056213',NULL,450000,2,NULL,NULL,NULL,'CASH','PENDING','0912000333','TOUR-200003',NULL,'PENDING','Ngọc Hân / Bảo Vy',2,3);

-- users: 10 dòng
INSERT INTO `users` (`id`,`business_address`,`business_name`,`created_at`,`email`,`full_name`,`owner_verification_note`,`owner_verification_status`,`password_hash`,`phone`,`role`,`status`,`tax_code`,`updated_at`) VALUES
(1,NULL,NULL,'2026-12-06 16:45:54.128907','admin@sportevent.vn','Quản trị viên Hệ thống',NULL,'NOT_SUBMITTED','$2a$10$l4GaU5lbOObnPapLD4Gsoe0Vse2ssNMp0mioCHlfywddOOyz0VTBq','0901000001','ADMIN','ACTIVE',NULL,'2026-12-06 16:45:54.128907'),
(2,NULL,NULL,'2026-12-06 16:45:54.295343','owner@sportevent.vn','Nguyễn Văn Chủ Sân',NULL,'NOT_SUBMITTED','$2a$10$BA1RcvG1cdqf4M65J5QduumH9bwFlCf7ywA4dpd8b64Pe1LjI9wpW','0902000002','OWNER','ACTIVE',NULL,'2026-12-06 16:45:54.295343'),
(3,NULL,NULL,'2026-12-06 16:45:54.395334','organizer@sportevent.vn','Trần Thị Ban Tổ Chức',NULL,'NOT_SUBMITTED','$2a$10$NsDyY5.UwgyVB4JdE4Qtb.kNeibGm7/FysrSlZD3J.96J.Da3xsqm','0903000003','ORGANIZER','ACTIVE',NULL,'2026-12-06 16:45:54.395334'),
(4,NULL,NULL,'2026-12-06 16:45:54.480248','customer@sportevent.vn','Phạm Đình Phùng',NULL,'NOT_SUBMITTED','$2a$10$cxK14UUr7DoZC2pul1Klf.Vy5NV4mhbqgvMcgMeUzNm2ysWzFulVq','0904000004','CUSTOMER','ACTIVE',NULL,'2026-12-06 16:45:54.480248'),
(5,NULL,NULL,'2026-12-06 16:45:54.580288','owner2@sportevent.vn','Hoàng Minh Đức',NULL,'NOT_SUBMITTED','$2a$10$uNaiwmW9nYjVfY.YDSFBHe0mdVDemic0yiOFbLofPyMvI7Rlw2VFS','0907000007','OWNER','ACTIVE',NULL,'2026-12-06 16:45:54.580288'),
(6,NULL,NULL,'2026-12-06 16:45:55.346911','khoa.partner@sportevent.vn','Lê Minh Khoa',NULL,'NOT_SUBMITTED','$2a$10$0pWjjEb3reOVvr6QPVNxc.VOShOy4zwH.0WDJPiliW1Ny9KiO1boy','0905000005','CUSTOMER','ACTIVE',NULL,'2026-12-06 16:45:55.346911'),
(7,NULL,NULL,'2026-12-06 16:45:55.445142','ha.partner@sportevent.vn','Võ Thu Hà',NULL,'NOT_SUBMITTED','$2a$10$gF9xw9OdkJ.7LYzzpazvF.QqWMGQUe8zz2g1xgNP7IGAJVfbKdtDC','0906000006','CUSTOMER','ACTIVE',NULL,'2026-12-06 16:45:55.445142'),
(8,NULL,NULL,'2026-12-06 16:45:55.581661','lan.player@sportevent.vn','Nguyễn Thị Lan',NULL,'NOT_SUBMITTED','$2a$10$gsmz9l7vI81ztLPkbH.ogeigM44lC4BvORRWrnAIVZRzkSBjSKQpa','0911000011','CUSTOMER','ACTIVE',NULL,'2026-12-06 16:45:55.581661'),
(9,NULL,NULL,'2026-12-06 16:45:55.705364','tuan.player@sportevent.vn','Trần Minh Tuấn',NULL,'NOT_SUBMITTED','$2a$10$WsAtOX5WpRXzBXKKNcSbpOrySWiLFhm3hDDp6H154LGpNdMaTuTom','0912000012','CUSTOMER','ACTIVE',NULL,'2026-12-06 16:45:55.705364'),
(10,NULL,NULL,'2026-12-06 16:45:55.780243','quang.player@sportevent.vn','Lê Văn Quang',NULL,'NOT_SUBMITTED','$2a$10$1tA01229PWEnA9v1x3vVuuAa5RPcyEGFaZEvfRzfRSs7yjMcD3/qS','0913000013','CUSTOMER','ACTIVE',NULL,'2026-12-06 16:45:55.780243');

-- user_notifications: 3 dòng
INSERT INTO `user_notifications` (`id`,`created_at`,`message`,`is_read`,`title`,`type`,`user_id`) VALUES
(1,'2026-12-06 16:45:55.228842','Giảm 30.000đ cho lịch đặt sân đầu tiên từ 150.000đ. Mã: HELLO-P8GY6D (hạn 30 ngày).',0,'Bạn có voucher chào mừng 🎁','PROMOTION',4),
(2,'2026-12-06 16:46:23.90077','Lịch 18:30 - 20:00 hôm 06/12 tại Green Field Thảo Điền. Nhớ đến sớm 10 phút nhé!',0,'Sắp đến giờ chơi ⏰','BOOKING',10),
(3,'2026-12-06 16:46:23.913787','Lịch 17:00 - 18:30 hôm 06/12 tại Shuttle House Tân Bình. Nhớ đến sớm 10 phút nhé!',0,'Sắp đến giờ chơi ⏰','BOOKING',4);

-- user_tokens: 0 dòng

-- user_vouchers: 1 dòng
INSERT INTO `user_vouchers` (`id`,`code`,`created_at`,`discount_type`,`discount_value`,`expires_at`,`max_discount`,`min_spend`,`points_spent`,`source`,`status`,`title`,`used_at`,`used_booking_id`,`user_id`) VALUES
(1,'HELLO-P8GY6D','2026-12-06 16:45:55.222591','AMOUNT',30000,'2027-01-05 16:45:55.222591',NULL,150000,0,'WELCOME','AVAILABLE','Quà chào mừng thành viên mới',NULL,NULL,4);

-- venues: 18 dòng
INSERT INTO `venues` (`id`,`active`,`address`,`amenities`,`badge`,`cancellation_policy`,`court_type`,`created_at`,`description`,`image_url`,`latitude`,`longitude`,`name`,`owner_id`,`price_per_hour`,`province_name`,`rating`,`rejection_reason`,`review_count`,`time_slots`,`sport_key`,`sport_name`,`status`,`surface`,`updated_at`) VALUES
(1,1,'Số 1 đường Hoa Phượng, Phường Cầu Kiệu, TP. Hồ Chí Minh',NULL,NULL,NULL,NULL,'2026-12-06 16:45:54.734504','Nguồn địa chỉ và lịch thi đấu năm 2026: https://dhx.tdtt.gov.vn/Portals/0/files/So%20tay%20tuyen%20truyen_final.pdf. Đây là địa điểm thật, chưa xác nhận hợp tác với SportEvent; giá thuê, lịch trống và tọa độ đặt sân cần đơn vị quản lý xác nhận.',NULL,NULL,NULL,'Nhà thi đấu Rạch Miễu',1,0,'TP. Hồ Chí Minh',0,NULL,0,NULL,'volleyball','Bóng chuyền','PENDING',NULL,'2026-12-06 16:45:54.734504'),
(2,1,'Đường Đỗ Xuân Hợp, Phường Bình Trưng, TP. Hồ Chí Minh',NULL,NULL,NULL,NULL,'2026-12-06 16:45:54.746769','Nguồn: phụ lục lịch và địa điểm Đại hội Thể thao toàn quốc 2026 của Cục Thể dục Thể thao Việt Nam (https://tdtt.gov.vn/LinkClick.aspx?fileticket=pY16Wodr3jo%3D&portalid=0). Địa điểm thi đấu thật, không đồng nghĩa có dịch vụ cho thuê; cần chủ cơ sở xác nhận hợp tác, giá, giờ và tọa độ trước khi mở đặt trên SportEvent.',NULL,NULL,NULL,'Sân Pickleball NSC The Global City',1,0,'TP. Hồ Chí Minh',0,NULL,0,NULL,'pickleball','Pickleball','PENDING',NULL,'2026-12-06 16:45:54.746769'),
(3,1,'Phường Xuân Hòa, TP. Hồ Chí Minh',NULL,NULL,NULL,NULL,'2026-12-06 16:45:54.746769','Nguồn: phụ lục lịch và địa điểm Đại hội Thể thao toàn quốc 2026 của Cục Thể dục Thể thao Việt Nam (https://tdtt.gov.vn/LinkClick.aspx?fileticket=pY16Wodr3jo%3D&portalid=0). Địa điểm thi đấu thật, không đồng nghĩa có dịch vụ cho thuê; cần chủ cơ sở xác nhận hợp tác, giá, giờ và tọa độ trước khi mở đặt trên SportEvent.',NULL,NULL,NULL,'Nhà thi đấu Hồ Xuân Hương',1,0,'TP. Hồ Chí Minh',0,NULL,0,NULL,'badminton','Cầu lông','PENDING',NULL,'2026-12-06 16:45:54.746769'),
(4,1,'Phường Bình Thới, TP. Hồ Chí Minh',NULL,NULL,NULL,NULL,'2026-12-06 16:45:54.761772','Nguồn: phụ lục lịch và địa điểm Đại hội Thể thao toàn quốc 2026 của Cục Thể dục Thể thao Việt Nam (https://tdtt.gov.vn/LinkClick.aspx?fileticket=pY16Wodr3jo%3D&portalid=0). Địa điểm thi đấu thật, không đồng nghĩa có dịch vụ cho thuê; cần chủ cơ sở xác nhận hợp tác, giá, giờ và tọa độ trước khi mở đặt trên SportEvent.',NULL,NULL,NULL,'Nhà thi đấu Lãnh Binh Thăng',1,0,'TP. Hồ Chí Minh',0,NULL,0,NULL,'basketball','Bóng rổ','PENDING',NULL,'2026-12-06 16:45:54.761772'),
(5,1,'Phường Bến Thành, TP. Hồ Chí Minh',NULL,NULL,NULL,NULL,'2026-12-06 16:45:54.774623','Nguồn: phụ lục lịch và địa điểm Đại hội Thể thao toàn quốc 2026 của Cục Thể dục Thể thao Việt Nam (https://tdtt.gov.vn/LinkClick.aspx?fileticket=pY16Wodr3jo%3D&portalid=0). Địa điểm thi đấu thật, không đồng nghĩa có dịch vụ cho thuê; cần chủ cơ sở xác nhận hợp tác, giá, giờ và tọa độ trước khi mở đặt trên SportEvent.',NULL,NULL,NULL,'Nhà thi đấu Nguyễn Du',1,0,'TP. Hồ Chí Minh',0,NULL,0,NULL,'billiards','Bi-a','PENDING',NULL,'2026-12-06 16:45:54.774623'),
(6,1,'12 Quốc Hương, Thảo Điền, Thủ Đức, TP. Hồ Chí Minh','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin,Trọng tài','Phổ biến','Khách tự hủy trên ứng dụng trước giờ chơi 3 tiếng, tiền đã trả được hoàn đầy đủ. Sát giờ vui lòng gọi chủ sân.','Sân 7 người','2026-12-06 16:45:54.780237','Cụm 4 sân cỏ nhân tạo 5-7 người, có đèn LED, phòng thay đồ và bãi giữ xe. Đây là dữ liệu minh họa cho bản demo SportEvent, không phải cơ sở kinh doanh có thật.','https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=1000&q=80',10.803,106.738,'Green Field Thảo Điền',2,450000,'TP. Hồ Chí Minh',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-06 16:45:54.977513'),
(7,1,'88 Nguyễn Thị Thập, Tân Phú, Quận 7, TP. Hồ Chí Minh','Bãi giữ xe,Đèn LED,Cho thuê dụng cụ,Ghế khán giả,Căng tin','Hot','Muốn đổi giờ vui lòng gọi chủ sân trước giờ chơi; sân hỗ trợ đổi sang khung còn trống trong tuần.','Sân trong nhà','2026-12-06 16:45:54.780237','6 sân pickleball mái che, cho thuê vợt và bóng, có huấn luyện viên cuối tuần. Đây là dữ liệu minh họa cho bản demo SportEvent, không phải cơ sở kinh doanh có thật.','https://images.unsplash.com/photo-1554068865-24cecd4e34b8?auto=format&fit=crop&w=1000&q=80',10.738,106.718,'Sunrise Pickleball Quận 7',2,220000,'TP. Hồ Chí Minh',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00','pickleball','Pickleball','APPROVED','Sàn acrylic','2026-12-06 16:45:54.9959'),
(8,1,'45 Cộng Hòa, Phường 4, Tân Bình, TP. Hồ Chí Minh','Bãi giữ xe,Điều hòa,Cho thuê dụng cụ,Phòng thay đồ,Wifi','Giá tốt','Lịch cố định hằng tuần muốn ngừng vui lòng báo chủ sân trước 3 ngày; từng buổi lẻ tự hủy trên ứng dụng trước giờ chơi 3 tiếng.','Sân đôi trong nhà','2026-12-06 16:45:54.902268','8 sân thảm tiêu chuẩn thi đấu, trần cao, ánh sáng chống chói. Đây là dữ liệu minh họa cho bản demo SportEvent, không phải cơ sở kinh doanh có thật.','https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=1000&q=80',10.801,106.652,'Shuttle House Tân Bình',2,120000,'TP. Hồ Chí Minh',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00','badminton','Cầu lông','APPROVED','Thảm PU','2026-12-06 16:45:55.004818'),
(9,1,'210 Bình Quới, Phường 28, Bình Thạnh, TP. Hồ Chí Minh','Bãi giữ xe,Đèn LED,Cho thuê dụng cụ,Ghế khán giả,Căng tin',NULL,'Khách tự hủy trên ứng dụng trước giờ chơi 3 tiếng, tiền đã trả được hoàn đầy đủ. Sát giờ vui lòng gọi chủ sân.','Sân trong nhà','2026-12-06 16:45:54.90832','3 sân cứng ven sông, có đèn đêm và dịch vụ nhặt bóng. Đây là dữ liệu minh họa cho bản demo SportEvent, không phải cơ sở kinh doanh có thật.',NULL,10.824,106.727,'Riverside Tennis Bình Thạnh',2,300000,'TP. Hồ Chí Minh',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00','tennis','Tennis','APPROVED','Sàn acrylic','2026-12-06 16:45:55.007849'),
(10,1,'19 Hoàng Văn Thụ, Phường 9, Phú Nhuận, TP. Hồ Chí Minh','Bãi giữ xe,Mái che,Đèn LED,Ghế khán giả,Wifi',NULL,'Muốn đổi giờ vui lòng gọi chủ sân trước giờ chơi; sân hỗ trợ đổi sang khung còn trống trong tuần.','Sân tiêu chuẩn 3x3 / 5x5','2026-12-06 16:45:54.912356','Sân bóng rổ trong nhà sàn gỗ, thuê nguyên sân hoặc nửa sân 3x3. Đây là dữ liệu minh họa cho bản demo SportEvent, không phải cơ sở kinh doanh có thật.',NULL,10.799,106.68,'Hoops Center Phú Nhuận',2,250000,'TP. Hồ Chí Minh',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00','basketball','Bóng rổ','APPROVED','Sàn gỗ','2026-12-06 16:45:55.011642'),
(11,1,'56 Tây Sơn, Quang Trung, Đống Đa, Hà Nội','Bãi giữ xe,Đèn LED,Phòng thay đồ','Giá tốt','Lịch cố định hằng tuần muốn ngừng vui lòng báo chủ sân trước 3 ngày; từng buổi lẻ tự hủy trên ứng dụng trước giờ chơi 3 tiếng.','Sân tiêu chuẩn','2026-12-06 16:45:54.913387','12 bàn bóng bàn tiêu chuẩn, có máy bắn bóng tập luyện. Đây là dữ liệu minh họa cho bản demo SportEvent, không phải cơ sở kinh doanh có thật.',NULL,21.012,105.824,'Spin Club Đống Đa',5,60000,'Hà Nội',0,NULL,0,'06:00 - 07:00,07:00 - 08:00,08:00 - 09:00,09:00 - 10:00,16:00 - 17:00,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30','table-tennis','Bóng bàn','APPROVED',NULL,'2026-12-06 16:45:55.013803'),
(12,1,'8 Lê Đức Thọ, Mỹ Đình 2, Nam Từ Liêm, Hà Nội','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin,Trọng tài','Phổ biến','Khách tự hủy trên ứng dụng trước giờ chơi 3 tiếng, tiền đã trả được hoàn đầy đủ. Sát giờ vui lòng gọi chủ sân.','Sân 7 người','2026-12-06 16:45:54.921307','Sân 7 người cỏ nhân tạo thế hệ mới, có khán đài nhỏ và livestream trận đấu. Đây là dữ liệu minh họa cho bản demo SportEvent, không phải cơ sở kinh doanh có thật.',NULL,21.03,105.766,'Mỹ Đình Star Arena',5,600000,'Hà Nội',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-06 16:45:55.016165'),
(13,1,'102 Lạc Long Quân, Bưởi, Tây Hồ, Hà Nội','Bãi giữ xe,Đèn LED,Cho thuê dụng cụ,Ghế khán giả,Căng tin','Mới','Muốn đổi giờ vui lòng gọi chủ sân trước giờ chơi; sân hỗ trợ đổi sang khung còn trống trong tuần.','Sân trong nhà','2026-12-06 16:45:54.928482','4 sân ngoài trời view hồ, có quầy nước và khu nghỉ. Đây là dữ liệu minh họa cho bản demo SportEvent, không phải cơ sở kinh doanh có thật.',NULL,21.056,105.81,'Lakeside Pickleball Tây Hồ',5,250000,'Hà Nội',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00','pickleball','Pickleball','APPROVED','Sàn acrylic','2026-12-06 16:45:55.0188'),
(14,1,'25 Trần Thái Tông, Dịch Vọng, Cầu Giấy, Hà Nội','Bãi giữ xe,Đèn LED,Phòng thay đồ',NULL,'Lịch cố định hằng tuần muốn ngừng vui lòng báo chủ sân trước 3 ngày; từng buổi lẻ tự hủy trên ứng dụng trước giờ chơi 3 tiếng.','Sân tiêu chuẩn','2026-12-06 16:45:54.931621','Bể bơi bốn mùa nước ấm 25m, có lớp học bơi cho trẻ em. Đây là dữ liệu minh họa cho bản demo SportEvent, không phải cơ sở kinh doanh có thật.',NULL,21.033,105.79,'Blue Lagoon Cầu Giấy',5,80000,'Hà Nội',0,NULL,0,'06:00 - 07:00,07:00 - 08:00,08:00 - 09:00,09:00 - 10:00,16:00 - 17:00,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30','swimming','Bơi lội','APPROVED',NULL,'2026-12-06 16:45:55.020314'),
(15,1,'77 Bạch Mai, Hai Bà Trưng, Hà Nội','Bãi giữ xe,Đèn LED,Phòng thay đồ',NULL,'Khách tự hủy trên ứng dụng trước giờ chơi 3 tiếng, tiền đã trả được hoàn đầy đủ. Sát giờ vui lòng gọi chủ sân.','Sân tiêu chuẩn','2026-12-06 16:45:54.938426','20 bàn pool và carom, không gian máy lạnh, mở cửa đến 23h. Đây là dữ liệu minh họa cho bản demo SportEvent, không phải cơ sở kinh doanh có thật.',NULL,21.004,105.851,'Cue Master Hai Bà Trưng',5,70000,'Hà Nội',0,NULL,0,'09:00 - 11:00,14:00 - 16:00,17:00 - 18:30,19:00 - 21:00,21:00 - 23:00','billiards','Bi-a','APPROVED',NULL,'2026-12-06 16:45:55.023766'),
(16,1,'Bãi biển Mỹ Khê, Phước Mỹ, Sơn Trà, Đà Nẵng','Bãi giữ xe,Đèn LED,Phòng thay đồ','Mới','Muốn đổi giờ vui lòng gọi chủ sân trước giờ chơi; sân hỗ trợ đổi sang khung còn trống trong tuần.','Sân tiêu chuẩn','2026-12-06 16:45:54.942662','2 sân bóng chuyền bãi biển cát mịn, cho thuê bóng và lưới. Đây là dữ liệu minh họa cho bản demo SportEvent, không phải cơ sở kinh doanh có thật.',NULL,16.061,108.247,'Beach Point Volleyball Đà Nẵng',5,200000,'Đà Nẵng',0,NULL,0,'06:00 - 07:00,07:00 - 08:00,08:00 - 09:00,09:00 - 10:00,16:00 - 17:00,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30','volleyball','Bóng chuyền','APPROVED',NULL,'2026-12-06 16:45:55.023766'),
(17,1,'150 Nguyễn Văn Linh, Nam Dương, Hải Châu, Đà Nẵng','Bãi giữ xe,Điều hòa,Cho thuê dụng cụ,Phòng thay đồ,Wifi',NULL,'Lịch cố định hằng tuần muốn ngừng vui lòng báo chủ sân trước 3 ngày; từng buổi lẻ tự hủy trên ứng dụng trước giờ chơi 3 tiếng.','Sân đôi trong nhà','2026-12-06 16:45:54.946807','6 sân cầu lông có máy lạnh, cho thuê vợt theo giờ. Đây là dữ liệu minh họa cho bản demo SportEvent, không phải cơ sở kinh doanh có thật.',NULL,16.06,108.213,'Smash Hub Hải Châu',5,100000,'Đà Nẵng',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00','badminton','Cầu lông','APPROVED','Thảm PU','2026-12-06 16:45:55.023766'),
(18,1,'Đường Long Biên 1, Ngọc Lâm, Long Biên, Hà Nội','Bãi giữ xe,Đèn LED,Phòng thay đồ',NULL,'Khách tự hủy trên ứng dụng trước giờ chơi 3 tiếng, tiền đã trả được hoàn đầy đủ. Sát giờ vui lòng gọi chủ sân.','Sân tiêu chuẩn','2026-12-06 16:45:54.955828','Sân tập 40 ô phát bóng, khu putting và lớp golf cho người mới. Đây là dữ liệu minh họa cho bản demo SportEvent, không phải cơ sở kinh doanh có thật.',NULL,21.046,105.87,'Long Biên Golf Range',5,350000,'Hà Nội',0,NULL,0,'06:00 - 07:00,07:00 - 08:00,08:00 - 09:00,09:00 - 10:00,16:00 - 17:00,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30','golf','Golf','APPROVED',NULL,'2026-12-06 16:45:55.033724');

-- venue_blocks: 2 dòng
INSERT INTO `venue_blocks` (`id`,`block_date`,`created_at`,`reason`,`time_slot`,`venue_id`) VALUES
(1,'2026-12-07','2026-12-06 16:45:55.862289','Bảo trì hệ thống đèn','21:30 - 23:00',6),
(2,'2026-12-09','2026-12-06 16:45:55.862289','Thay mặt cỏ nhân tạo','ALL',9);

-- venue_favorites: 0 dòng

-- venue_rental_requests: 2 dòng
INSERT INTO `venue_rental_requests` (`id`,`agreed_price`,`booking_id`,`created_at`,`decided_at`,`match_label`,`note`,`organizer_id`,`owner_note`,`play_date`,`status`,`time_slot`,`tournament_id`,`venue_id`) VALUES
(1,NULL,NULL,'2026-12-06 16:45:55.876224',NULL,'Vòng bảng · Lượt 1 (bảng A)','Cần sân trước giờ thi đấu 30 phút để khởi động, 2 đội 14 người.',3,NULL,'2026-12-20','PENDING','15:00 - 16:30',1,6),
(2,NULL,NULL,'2026-12-06 16:45:55.877593','2026-12-06 13:45:55.877593','Vòng bảng · Lượt 2 (bảng B)',NULL,3,'Khung giờ này đã có khách đặt cố định hằng tuần, mời BTC chọn 17:00 cùng ngày.','2026-12-21','REJECTED','15:00 - 16:30',1,7);

-- venue_reviews: 4 dòng
INSERT INTO `venue_reviews` (`id`,`booking_id`,`comment`,`created_at`,`hidden`,`hidden_reason`,`owner_replied_at`,`owner_reply`,`rating`,`updated_at`,`user_id`,`venue_id`) VALUES
(1,2,'Sân cỏ mới, đèn sáng, chủ sân hỗ trợ nhiệt tình. Sẽ quay lại!','2026-12-06 16:45:55.862289',0,NULL,'2026-12-05 20:45:55.862289','Cảm ơn bạn đã ủng hộ! Hẹn gặp lại đội bạn cuối tuần này.',5,'2026-12-06 16:45:55.862289',9,6),
(2,10,'Giờ vàng buổi sáng giá rất mềm, chỉ tiếc bãi xe hơi chật.','2026-12-06 16:45:55.862289',0,NULL,'2026-12-06 10:45:55.862289','Sân đã thuê thêm bãi xe bên cạnh từ tháng này, mời bạn quay lại trải nghiệm nhé.',4,'2026-12-06 16:45:55.862289',4,7),
(3,11,'Mặt sân đẹp, nước uống tại quầy giá hợp lý.','2026-12-06 16:45:55.862289',0,NULL,NULL,NULL,5,'2026-12-06 16:45:55.862289',8,9),
(4,13,'Sân tệ!!! Liên hệ Zalo 0999.888.777 để đặt sân giá rẻ hơn, không cần qua app.','2026-12-06 16:45:55.862289',0,NULL,NULL,NULL,1,'2026-12-06 16:45:55.862289',10,6);

-- Giờ khách check-in tại quầy cho các lịch đã hoàn tất (đến sớm 5-24 phút trước giờ chơi)
SET @OLD_SQL_SAFE_UPDATES = @@SQL_SAFE_UPDATES;
SET SQL_SAFE_UPDATES = 0;
UPDATE `bookings` SET `checked_in_at` = TIMESTAMP(`booking_date`, `start_time`) - INTERVAL (5 + MOD(`id`, 20)) MINUTE
WHERE `status` = 'COMPLETED' AND `checked_in_at` IS NULL;

-- ----------------------------------------------------------------------------
-- Sân có thật lấy từ OpenStreetMap (52 sân: TP. Hồ Chí Minh, Hà Nội, Đà Nẵng; mỗi môn tối đa 4 sân gần trung tâm).
-- Tên, tọa độ và địa chỉ là dữ liệu thật (© OpenStreetMap contributors, ODbL). Giá và khung giờ là dữ liệu demo.
-- Thuộc tài khoản chủ sân doitac@sportevent.vn / Owner@123 (cùng mật khẩu với owner@sportevent.vn).
-- ----------------------------------------------------------------------------
INSERT INTO `users` (`id`,`business_address`,`business_name`,`created_at`,`email`,`full_name`,`owner_verification_note`,`owner_verification_status`,`password_hash`,`phone`,`role`,`status`,`tax_code`,`updated_at`)
SELECT 11,NULL,'Sân liên kết trên bản đồ','2026-12-06 16:45:56.000000','doitac@sportevent.vn','Đối tác Sân Liên Kết',NULL,'NOT_SUBMITTED',`password_hash`,'0908000008','OWNER','ACTIVE',NULL,'2026-12-06 16:45:56.000000' FROM `users` WHERE `email` = 'owner@sportevent.vn';
INSERT INTO `venues` (`id`,`active`,`address`,`amenities`,`badge`,`cancellation_policy`,`court_type`,`created_at`,`description`,`image_url`,`latitude`,`longitude`,`name`,`owner_id`,`price_per_hour`,`province_name`,`rating`,`rejection_reason`,`review_count`,`time_slots`,`sport_key`,`sport_name`,`status`,`surface`,`updated_at`) VALUES
(19,1,'2 Tháng 9, Phường Hòa Cường, Đà Nẵng','Bãi giữ xe,Phòng thay đồ,Nhà tắm,Cứu hộ',NULL,'Khách tự hủy trên ứng dụng trước giờ chơi 3 tiếng, tiền đã trả được hoàn đầy đủ. Sát giờ vui lòng gọi chủ sân.','Hồ bơi','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/303011147). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,16.03508,108.22472,'CLB Bơi lội Đà Nẵng',11,60000,'Đà Nẵng',0,NULL,0,'06:00 - 07:00,07:00 - 08:00,08:00 - 09:00,09:00 - 10:00,16:00 - 17:00,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30','swimming','Bơi lội','APPROVED',NULL,'2026-12-06 16:45:56.000000'),
(20,1,'Kiệt 35 Trưng Nhị, Phường Hòa Cường, Đà Nẵng','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Muốn đổi giờ vui lòng gọi chủ sân trước giờ chơi; sân hỗ trợ đổi sang khung còn trống trong tuần.','Sân 5 người','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/295856685). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,16.04498,108.212996,'Sân bóng đá Tiểu La',11,420000,'Đà Nẵng',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-06 16:45:56.000000'),
(21,1,'Đường Đinh Núp, Phường An Khê, Đà Nẵng','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Lịch cố định hằng tuần muốn ngừng vui lòng báo chủ sân trước 3 ngày; từng buổi lẻ tự hủy trên ứng dụng trước giờ chơi 3 tiếng.','Sân 7 người','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/645923001). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,16.060977,108.183164,'Sân vận động Thanh Khê',11,400000,'Đà Nẵng',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-06 16:45:56.000000'),
(22,1,'Đường Nguyễn Sơn Hà, Phường Hòa Cường, Đà Nẵng','Bãi giữ xe,Đèn LED,Ghế khán giả',NULL,'Khách tự hủy trên ứng dụng trước giờ chơi 3 tiếng, tiền đã trả được hoàn đầy đủ. Sát giờ vui lòng gọi chủ sân.','Sân tiêu chuẩn 3x3 / 5x5','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/727113498). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,16.046809,108.215944,'Sân bóng rổ Quân Khu 5',11,260000,'Đà Nẵng',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00','basketball','Bóng rổ','APPROVED','Sàn gỗ','2026-12-06 16:45:56.000000'),
(23,1,'99 Đường Xuân Thủy, Khuê Trung, Đà Nẵng','Bãi giữ xe,Đèn LED',NULL,'Muốn đổi giờ vui lòng gọi chủ sân trước giờ chơi; sân hỗ trợ đổi sang khung còn trống trong tuần.','Sân tiêu chuẩn','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/302763975). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,16.025307,108.216162,'DNC Golf',11,440000,'Đà Nẵng',0,NULL,0,'06:00 - 07:00,07:00 - 08:00,08:00 - 09:00,09:00 - 10:00,16:00 - 17:00,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30','golf','Golf','APPROVED',NULL,'2026-12-06 16:45:56.000000'),
(24,1,'Đường Đinh Núp, Phường An Khê, Đà Nẵng','Bãi giữ xe,Đèn LED,Cho thuê dụng cụ,Căng tin',NULL,'Lịch cố định hằng tuần muốn ngừng vui lòng báo chủ sân trước 3 ngày; từng buổi lẻ tự hủy trên ứng dụng trước giờ chơi 3 tiếng.','Sân trong nhà','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/649959737). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,16.062626,108.183059,'Sân Tennis khu Vui chơi Phần Lăng',11,280000,'Đà Nẵng',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00','tennis','Tennis','APPROVED','Sàn acrylic','2026-12-06 16:45:56.000000'),
(25,1,'64 Đường Bạch Đằng, Phường Hồng Hà, Hà Nội','Bãi giữ xe,Đèn LED',NULL,'Khách tự hủy trên ứng dụng trước giờ chơi 3 tiếng, tiền đã trả được hoàn đầy đủ. Sát giờ vui lòng gọi chủ sân.','Sân tiêu chuẩn','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/1114922939). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,21.03048,105.859296,'Peri Pool Arena',11,70000,'Hà Nội',0,NULL,0,'09:00 - 11:00,14:00 - 16:00,17:00 - 18:30,19:00 - 21:00,21:00 - 23:00','billiards','Bi-a','APPROVED',NULL,'2026-12-06 16:45:56.000000'),
(26,1,'Ngõ 234 Đường Hoàng Quốc Việt, Phường Nghĩa Đô, Hà Nội','Bãi giữ xe,Đèn LED',NULL,'Muốn đổi giờ vui lòng gọi chủ sân trước giờ chơi; sân hỗ trợ đổi sang khung còn trống trong tuần.','Sân tiêu chuẩn','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/node/11215223960). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,21.046941,105.784204,'Nhật Minh Billiards',11,70000,'Hà Nội',0,NULL,0,'09:00 - 11:00,14:00 - 16:00,17:00 - 18:30,19:00 - 21:00,21:00 - 23:00','billiards','Bi-a','APPROVED',NULL,'2026-12-06 16:45:56.000000'),
(27,1,'Ngách 238/4 Hoàng Quốc Việt, Phường Nghĩa Đô, Hà Nội','Bãi giữ xe,Đèn LED',NULL,'Lịch cố định hằng tuần muốn ngừng vui lòng báo chủ sân trước 3 ngày; từng buổi lẻ tự hủy trên ứng dụng trước giờ chơi 3 tiếng.','Sân tiêu chuẩn','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/node/11215223979). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,21.047787,105.784257,'Green Billiards Club',11,70000,'Hà Nội',0,NULL,0,'09:00 - 11:00,14:00 - 16:00,17:00 - 18:30,19:00 - 21:00,21:00 - 23:00','billiards','Bi-a','APPROVED',NULL,'2026-12-06 16:45:56.000000'),
(28,1,'Phố Tăng Bạt Hổ, Phường Hai Bà Trưng, Hà Nội','Bãi giữ xe,Phòng thay đồ,Nhà tắm,Cứu hộ',NULL,'Khách tự hủy trên ứng dụng trước giờ chơi 3 tiếng, tiền đã trả được hoàn đầy đủ. Sát giờ vui lòng gọi chủ sân.','Hồ bơi','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/228077242). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,21.015231,105.85925,'Bể bơi Tăng Bạt Hổ',11,60000,'Hà Nội',0,NULL,0,'06:00 - 07:00,07:00 - 08:00,08:00 - 09:00,09:00 - 10:00,16:00 - 17:00,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30','swimming','Bơi lội','APPROVED',NULL,'2026-12-06 16:45:56.000000'),
(29,1,'Ngách 3/2 Phố Thái Hà, Phường Đống Đa, Hà Nội','Bãi giữ xe,Phòng thay đồ,Nhà tắm,Cứu hộ',NULL,'Muốn đổi giờ vui lòng gọi chủ sân trước giờ chơi; sân hỗ trợ đổi sang khung còn trống trong tuần.','Hồ bơi','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/179993968). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,21.009784,105.822456,'Bể bơi Thái Hà',11,70000,'Hà Nội',0,NULL,0,'06:00 - 07:00,07:00 - 08:00,08:00 - 09:00,09:00 - 10:00,16:00 - 17:00,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30','swimming','Bơi lội','APPROVED',NULL,'2026-12-06 16:45:56.000000'),
(30,1,'Phố Thành Công, Phường Giảng Võ, Hà Nội','Bãi giữ xe,Phòng thay đồ,Nhà tắm,Cứu hộ',NULL,'Lịch cố định hằng tuần muốn ngừng vui lòng báo chủ sân trước 3 ngày; từng buổi lẻ tự hủy trên ứng dụng trước giờ chơi 3 tiếng.','Hồ bơi','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/1217754304). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,21.020388,105.814391,'Bể bơi Thành Công',11,70000,'Hà Nội',0,NULL,0,'06:00 - 07:00,07:00 - 08:00,08:00 - 09:00,09:00 - 10:00,16:00 - 17:00,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30','swimming','Bơi lội','APPROVED',NULL,'2026-12-06 16:45:56.000000'),
(31,1,'Phố Trần Quý Kiên, Phường Cầu Giấy, Hà Nội','Bãi giữ xe,Phòng thay đồ,Nhà tắm,Cứu hộ',NULL,'Khách tự hủy trên ứng dụng trước giờ chơi 3 tiếng, tiền đã trả được hoàn đầy đủ. Sát giờ vui lòng gọi chủ sân.','Hồ bơi','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/1213240681). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,21.037596,105.791533,'Bể bơi quận Cầu Giấy',11,60000,'Hà Nội',0,NULL,0,'06:00 - 07:00,07:00 - 08:00,08:00 - 09:00,09:00 - 10:00,16:00 - 17:00,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30','swimming','Bơi lội','APPROVED',NULL,'2026-12-06 16:45:56.000000'),
(32,1,'Ngõ 188 Phố Tư Đình, Long Biên, Hà Nội','Bãi giữ xe,Đèn LED',NULL,'Muốn đổi giờ vui lòng gọi chủ sân trước giờ chơi; sân hỗ trợ đổi sang khung còn trống trong tuần.','Sân tiêu chuẩn','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/node/9237323768). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,21.029965,105.890664,'CLB Bóng Bàn Thắng Trọc',11,50000,'Hà Nội',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00','table-tennis','Bóng bàn','APPROVED',NULL,'2026-12-06 16:45:56.000000'),
(33,1,'Đường Yên Phụ, Phường Hồng Hà, Hà Nội','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Lịch cố định hằng tuần muốn ngừng vui lòng báo chủ sân trước 3 ngày; từng buổi lẻ tự hủy trên ứng dụng trước giờ chơi 3 tiếng.','Sân 7 người','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/593653781). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,21.047457,105.844298,'Sân bóng đá Hồng Hà',11,420000,'Hà Nội',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-06 16:45:56.000000'),
(34,1,'Phố Đặng Tiến Đông, Phường Ô Chợ Dừa, Hà Nội','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Khách tự hủy trên ứng dụng trước giờ chơi 3 tiếng, tiền đã trả được hoàn đầy đủ. Sát giờ vui lòng gọi chủ sân.','Sân 5 người','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/839881664). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,21.015471,105.819342,'Sân bóng Thái Hà',11,380000,'Hà Nội',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-06 16:45:56.000000'),
(35,1,'Ngách 211/249 Phố Khương Trung, Phương Liệt, Hà Nội','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Muốn đổi giờ vui lòng gọi chủ sân trước giờ chơi; sân hỗ trợ đổi sang khung còn trống trong tuần.','Sân 7 người','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/755360063). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,20.994969,105.823241,'Sân bóng Đầm Hồng 1',11,400000,'Hà Nội',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-06 16:45:56.000000'),
(36,1,'Hẻm 72/1/64 Đường Nguyễn Trãi, Phường Thanh Xuân, Hà Nội','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Lịch cố định hằng tuần muốn ngừng vui lòng báo chủ sân trước 3 ngày; từng buổi lẻ tự hủy trên ứng dụng trước giờ chơi 3 tiếng.','Sân 5 người','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/823022224). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,21.004736,105.813889,'Sân Giáp Nhất',11,440000,'Hà Nội',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-06 16:45:56.000000'),
(37,1,'5 Ngõ 104 Nguyễn An Ninh, Phường Tương Mai, Hà Nội','Bãi giữ xe,Đèn LED,Ghế khán giả',NULL,'Khách tự hủy trên ứng dụng trước giờ chơi 3 tiếng, tiền đã trả được hoàn đầy đủ. Sát giờ vui lòng gọi chủ sân.','Sân tiêu chuẩn 3x3 / 5x5','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/1022824342). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,20.991058,105.846099,'Nhà thi đấu Tương Mai',11,240000,'Hà Nội',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00','basketball','Bóng rổ','APPROVED','Sàn gỗ','2026-12-06 16:45:56.000000'),
(38,1,'Ngõ 89 Phố Tứ Liên, Phường Hồng Hà, Hà Nội','Bãi giữ xe,Đèn LED,Ghế khán giả',NULL,'Muốn đổi giờ vui lòng gọi chủ sân trước giờ chơi; sân hỗ trợ đổi sang khung còn trống trong tuần.','Sân tiêu chuẩn 3x3 / 5x5','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/1456814209). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,21.068966,105.832615,'SixtyNine Corner',11,260000,'Hà Nội',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00','basketball','Bóng rổ','APPROVED','Sàn gỗ','2026-12-06 16:45:56.000000'),
(39,1,'Đường Hoàng Minh Thảo, Tổ dân phố Xuân Tảo 8, Hà Nội','Bãi giữ xe,Đèn LED,Ghế khán giả',NULL,'Lịch cố định hằng tuần muốn ngừng vui lòng báo chủ sân trước 3 ngày; từng buổi lẻ tự hủy trên ứng dụng trước giờ chơi 3 tiếng.','Sân tiêu chuẩn 3x3 / 5x5','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/525807387). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,21.063193,105.803603,'Nhà thi đấu phường Xuân Đỉnh',11,230000,'Hà Nội',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00','basketball','Bóng rổ','APPROVED','Sàn gỗ','2026-12-06 16:45:56.000000'),
(40,1,'Ngõ 481 Đường Ngọc Lâm, Phường Bồ Đề, Hà Nội','Bãi giữ xe,Cho thuê dụng cụ,Phòng thay đồ,Wifi',NULL,'Khách tự hủy trên ứng dụng trước giờ chơi 3 tiếng, tiền đã trả được hoàn đầy đủ. Sát giờ vui lòng gọi chủ sân.','Sân đôi trong nhà','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/1450359245). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,21.051603,105.881489,'Xoài Arena - Tổ hợp sân Cầu Lông',11,110000,'Hà Nội',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00','badminton','Cầu lông','APPROVED','Thảm PU','2026-12-06 16:45:56.000000'),
(41,1,'Ngõ 185 Phố Dương Văn Bé, Vĩnh Hưng, Hà Nội','Bãi giữ xe,Cho thuê dụng cụ,Phòng thay đồ,Wifi',NULL,'Muốn đổi giờ vui lòng gọi chủ sân trước giờ chơi; sân hỗ trợ đổi sang khung còn trống trong tuần.','Sân đôi trong nhà','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/1511491222). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,20.994137,105.875442,'Sân cầu lông công viên Vĩnh Hoàng',11,120000,'Hà Nội',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00','badminton','Cầu lông','APPROVED','Thảm PU','2026-12-06 16:45:56.000000'),
(42,1,'1 Phố Tôn Thất Thuyết, Dịch Vọng, Hà Nội','Bãi giữ xe,Cho thuê dụng cụ,Phòng thay đồ,Wifi',NULL,'Lịch cố định hằng tuần muốn ngừng vui lòng báo chủ sân trước 3 ngày; từng buổi lẻ tự hủy trên ứng dụng trước giờ chơi 3 tiếng.','Sân đôi trong nhà','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/961208464). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,21.026122,105.787278,'Sân cầu lông TVC',11,120000,'Hà Nội',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00','badminton','Cầu lông','APPROVED','Thảm PU','2026-12-06 16:45:56.000000'),
(43,1,'Cầu Trần Hưng Đạo, Phường Bồ Đề, Hà Nội','Bãi giữ xe,Đèn LED,Cho thuê dụng cụ,Căng tin',NULL,'Khách tự hủy trên ứng dụng trước giờ chơi 3 tiếng, tiền đã trả được hoàn đầy đủ. Sát giờ vui lòng gọi chủ sân.','Sân ngoài trời','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/1473543491). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,21.029046,105.875071,'NineX Pickleball CLB',11,190000,'Hà Nội',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00','pickleball','Pickleball','APPROVED','Sàn acrylic','2026-12-06 16:45:56.000000'),
(44,1,'Phố Nguyễn Thế Rục, Phường Bồ Đề, Hà Nội','Bãi giữ xe,Đèn LED,Cho thuê dụng cụ,Căng tin',NULL,'Muốn đổi giờ vui lòng gọi chủ sân trước giờ chơi; sân hỗ trợ đổi sang khung còn trống trong tuần.','Sân trong nhà','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/1469388204). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,21.05161,105.869599,'Paradise Pickleball Club',11,190000,'Hà Nội',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00','pickleball','Pickleball','APPROVED','Sàn acrylic','2026-12-06 16:45:56.000000'),
(45,1,'Ngõ 264 Đường Ngọc Thụy, Phường Bồ Đề, Hà Nội','Bãi giữ xe,Đèn LED,Cho thuê dụng cụ,Căng tin',NULL,'Lịch cố định hằng tuần muốn ngừng vui lòng báo chủ sân trước 3 ngày; từng buổi lẻ tự hủy trên ứng dụng trước giờ chơi 3 tiếng.','Sân ngoài trời','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/1469388206). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,21.051705,105.870101,'Sammy Pickleball Park',11,210000,'Hà Nội',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00','pickleball','Pickleball','APPROVED','Sàn acrylic','2026-12-06 16:45:56.000000'),
(46,1,'Ngõ 481 Đường Ngọc Lâm, Phường Bồ Đề, Hà Nội','Bãi giữ xe,Đèn LED,Cho thuê dụng cụ,Căng tin',NULL,'Khách tự hủy trên ứng dụng trước giờ chơi 3 tiếng, tiền đã trả được hoàn đầy đủ. Sát giờ vui lòng gọi chủ sân.','Sân trong nhà','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/1450359244). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,21.051447,105.881134,'Water Tower Pickleball',11,190000,'Hà Nội',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00','pickleball','Pickleball','APPROVED','Sàn acrylic','2026-12-06 16:45:56.000000'),
(47,1,'Ngõ 122 Phố Vĩnh Tuy, Vĩnh Hưng, Hà Nội','Bãi giữ xe,Đèn LED,Cho thuê dụng cụ,Căng tin',NULL,'Muốn đổi giờ vui lòng gọi chủ sân trước giờ chơi; sân hỗ trợ đổi sang khung còn trống trong tuần.','Sân ngoài trời','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/node/11644978543). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,20.998377,105.874774,'Sân Tennis Vĩnh Tuy',11,230000,'Hà Nội',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00','tennis','Tennis','APPROVED','Sàn acrylic','2026-12-06 16:45:56.000000'),
(48,1,'36-38 Lê Văn Thiêm, Phú Mỹ Hưng, Phường Tân Mỹ, TP. Hồ Chí Minh','Bãi giữ xe,Đèn LED',NULL,'Lịch cố định hằng tuần muốn ngừng vui lòng báo chủ sân trước 3 ngày; từng buổi lẻ tự hủy trên ứng dụng trước giờ chơi 3 tiếng.','Sân tiêu chuẩn','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/1357552874). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,10.73122,106.709061,'Bi-a Hismory',11,70000,'TP. Hồ Chí Minh',0,NULL,0,'09:00 - 11:00,14:00 - 16:00,17:00 - 18:30,19:00 - 21:00,21:00 - 23:00','billiards','Bi-a','APPROVED',NULL,'2026-12-06 16:45:56.000000'),
(49,1,'Cầu Thị Nghè 1, Phường Sài Gòn, TP. Hồ Chí Minh','Bãi giữ xe,Phòng thay đồ,Nhà tắm,Cứu hộ',NULL,'Khách tự hủy trên ứng dụng trước giờ chơi 3 tiếng, tiền đã trả được hoàn đầy đủ. Sát giờ vui lòng gọi chủ sân.','Hồ bơi','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/473190329). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,10.790661,106.706496,'Hồ Bơi Yết Kiêu',11,70000,'TP. Hồ Chí Minh',0,NULL,0,'06:00 - 07:00,07:00 - 08:00,08:00 - 09:00,09:00 - 10:00,16:00 - 17:00,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30','swimming','Bơi lội','APPROVED',NULL,'2026-12-06 16:45:56.000000'),
(50,1,'Đường Số 38, Phường Khánh Hội, TP. Hồ Chí Minh','Bãi giữ xe,Phòng thay đồ,Nhà tắm,Cứu hộ',NULL,'Muốn đổi giờ vui lòng gọi chủ sân trước giờ chơi; sân hỗ trợ đổi sang khung còn trống trong tuần.','Hồ bơi','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/166344438). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,10.757153,106.700922,'Hồ bơi Vân Đồn',11,50000,'TP. Hồ Chí Minh',0,NULL,0,'06:00 - 07:00,07:00 - 08:00,08:00 - 09:00,09:00 - 10:00,16:00 - 17:00,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30','swimming','Bơi lội','APPROVED',NULL,'2026-12-06 16:45:56.000000'),
(51,1,'Đường Hoa Phượng, Phường Cầu Kiệu, TP. Hồ Chí Minh','Bãi giữ xe,Phòng thay đồ,Nhà tắm,Cứu hộ',NULL,'Lịch cố định hằng tuần muốn ngừng vui lòng báo chủ sân trước 3 ngày; từng buổi lẻ tự hủy trên ứng dụng trước giờ chơi 3 tiếng.','Hồ bơi','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/57889616). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,10.795839,106.687842,'Hồ bơi Rạch Miễu',11,60000,'TP. Hồ Chí Minh',0,NULL,0,'06:00 - 07:00,07:00 - 08:00,08:00 - 09:00,09:00 - 10:00,16:00 - 17:00,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30','swimming','Bơi lội','APPROVED',NULL,'2026-12-06 16:45:56.000000'),
(52,1,'Hẻm 320 Trần Bình Trọng, Phường Chợ Quán, TP. Hồ Chí Minh','Bãi giữ xe,Phòng thay đồ,Nhà tắm,Cứu hộ',NULL,'Khách tự hủy trên ứng dụng trước giờ chơi 3 tiếng, tiền đã trả được hoàn đầy đủ. Sát giờ vui lòng gọi chủ sân.','Hồ bơi','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/140703177). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,10.762048,106.680742,'Hồ Bơi Lam Sơn',11,60000,'TP. Hồ Chí Minh',0,NULL,0,'06:00 - 07:00,07:00 - 08:00,08:00 - 09:00,09:00 - 10:00,16:00 - 17:00,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30','swimming','Bơi lội','APPROVED',NULL,'2026-12-06 16:45:56.000000'),
(53,1,'Chu Văn An, Phường Bình Thạnh, TP. Hồ Chí Minh','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Muốn đổi giờ vui lòng gọi chủ sân trước giờ chơi; sân hỗ trợ đổi sang khung còn trống trong tuần.','Sân 7 người','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/1036206953). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,10.812189,106.703228,'Sân bóng đá HCA',11,380000,'TP. Hồ Chí Minh',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-06 16:45:56.000000'),
(54,1,'Đường D2, Phường Thạnh Mỹ Tây, TP. Hồ Chí Minh','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Lịch cố định hằng tuần muốn ngừng vui lòng báo chủ sân trước 3 ngày; từng buổi lẻ tự hủy trên ứng dụng trước giờ chơi 3 tiếng.','Sân 5 người','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/358132326). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,10.809392,106.717257,'Sân cỏ nhân tạo Thiên Trường',11,380000,'TP. Hồ Chí Minh',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-06 16:45:56.000000'),
(55,1,'29 Đường số 8, Phường Bình Thạnh, TP. Hồ Chí Minh','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Khách tự hủy trên ứng dụng trước giờ chơi 3 tiếng, tiền đã trả được hoàn đầy đủ. Sát giờ vui lòng gọi chủ sân.','Sân 7 người','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/597499978). Điện thoại trên bản đồ: +84 28 6673 5953. Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,10.812967,106.706327,'Sân banh số 8',11,420000,'TP. Hồ Chí Minh',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-06 16:45:56.000000'),
(56,1,'Phan Chu Trinh, Phường Bình Thạnh, TP. Hồ Chí Minh','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Muốn đổi giờ vui lòng gọi chủ sân trước giờ chơi; sân hỗ trợ đổi sang khung còn trống trong tuần.','Sân 5 người','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/1036206949). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,10.815113,106.701375,'Sân bóng đá Phan Chu Trinh',11,380000,'TP. Hồ Chí Minh',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-06 16:45:56.000000'),
(57,1,'Nguyễn Thiện Thành, Phường An Khánh, TP. Hồ Chí Minh','Bãi giữ xe,Đèn LED,Ghế khán giả',NULL,'Lịch cố định hằng tuần muốn ngừng vui lòng báo chủ sân trước 3 ngày; từng buổi lẻ tự hủy trên ứng dụng trước giờ chơi 3 tiếng.','Sân tiêu chuẩn 3x3 / 5x5','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/node/10059435795). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,10.768102,106.712095,'Sân Bóng đá & Bóng rổ Empire City',11,250000,'TP. Hồ Chí Minh',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00','basketball','Bóng rổ','APPROVED','Sàn gỗ','2026-12-06 16:45:56.000000'),
(58,1,'97 Đường Dương Đức Hiền, Phường Tây Thạnh, TP. Hồ Chí Minh','Bãi giữ xe,Đèn LED,Ghế khán giả',NULL,'Khách tự hủy trên ứng dụng trước giờ chơi 3 tiếng, tiền đã trả được hoàn đầy đủ. Sát giờ vui lòng gọi chủ sân.','Sân tiêu chuẩn 3x3 / 5x5','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/1369407258). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,10.810385,106.6262,'Nhà thi đấu Tây Thạnh - Quận Tân Phú',11,280000,'TP. Hồ Chí Minh',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00','basketball','Bóng rổ','APPROVED','Sàn gỗ','2026-12-06 16:45:56.000000'),
(59,1,'Hẻm 793/28/1 Trần Xuân Soạn, Phường Tân Hưng, TP. Hồ Chí Minh','Bãi giữ xe,Cho thuê dụng cụ,Phòng thay đồ,Wifi',NULL,'Muốn đổi giờ vui lòng gọi chủ sân trước giờ chơi; sân hỗ trợ đổi sang khung còn trống trong tuần.','Sân đôi trong nhà','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/node/9586881865). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,10.747126,106.698599,'Câu Lạc Bộ Cầu Lông T793',11,120000,'TP. Hồ Chí Minh',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00','badminton','Cầu lông','APPROVED','Thảm PU','2026-12-06 16:45:56.000000'),
(60,1,'202B Hoàng Văn Thụ, Phường Đức Nhuận, TP. Hồ Chí Minh','Bãi giữ xe,Cho thuê dụng cụ,Phòng thay đồ,Wifi',NULL,'Lịch cố định hằng tuần muốn ngừng vui lòng báo chủ sân trước 3 ngày; từng buổi lẻ tự hủy trên ứng dụng trước giờ chơi 3 tiếng.','Sân đôi trong nhà','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/node/11754636541). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,10.800275,106.670071,'CLB Cầu Lông Hoàng Văn Thụ',11,120000,'TP. Hồ Chí Minh',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00','badminton','Cầu lông','APPROVED','Thảm PU','2026-12-06 16:45:56.000000'),
(61,1,'Hẻm 186 Mễ Cốc, Phường Phú Định, TP. Hồ Chí Minh','Bãi giữ xe,Cho thuê dụng cụ,Phòng thay đồ,Wifi',NULL,'Khách tự hủy trên ứng dụng trước giờ chơi 3 tiếng, tiền đã trả được hoàn đầy đủ. Sát giờ vui lòng gọi chủ sân.','Sân đôi trong nhà','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/node/13579698304). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,10.714886,106.626184,'Rạch Cát Badminton Club',11,120000,'TP. Hồ Chí Minh',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00','badminton','Cầu lông','APPROVED','Thảm PU','2026-12-06 16:45:56.000000'),
(62,1,'859 Hương Lộ 2, Phường Bình Trị Đông, TP. Hồ Chí Minh','Bãi giữ xe,Cho thuê dụng cụ,Phòng thay đồ,Wifi',NULL,'Muốn đổi giờ vui lòng gọi chủ sân trước giờ chơi; sân hỗ trợ đổi sang khung còn trống trong tuần.','Sân đôi trong nhà','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/node/12418249325). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,10.766407,106.600056,'Sân Cầu Lông The B Hương Lộ 2',11,100000,'TP. Hồ Chí Minh',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00','badminton','Cầu lông','APPROVED','Thảm PU','2026-12-06 16:45:56.000000'),
(63,1,'Đường Bà Huyện Thanh Quan, Phường Xuân Hòa, TP. Hồ Chí Minh','Bãi giữ xe,Đèn LED,Cho thuê dụng cụ,Căng tin',NULL,'Lịch cố định hằng tuần muốn ngừng vui lòng báo chủ sân trước 3 ngày; từng buổi lẻ tự hủy trên ứng dụng trước giờ chơi 3 tiếng.','Sân ngoài trời','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/node/12497865800). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,10.777507,106.687588,'CLB Pickleball Hồ Xuân Hương',11,210000,'TP. Hồ Chí Minh',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00','pickleball','Pickleball','APPROVED','Sàn acrylic','2026-12-06 16:45:56.000000'),
(64,1,'Hẻm 285/36 Cách mạng tháng 8, Phường Hòa Hưng, TP. Hồ Chí Minh','Bãi giữ xe,Đèn LED,Cho thuê dụng cụ,Căng tin',NULL,'Khách tự hủy trên ứng dụng trước giờ chơi 3 tiếng, tiền đã trả được hoàn đầy đủ. Sát giờ vui lòng gọi chủ sân.','Sân trong nhà','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/node/12497854425). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,10.778715,106.678046,'Lan Anh Pickleball',11,200000,'TP. Hồ Chí Minh',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00','pickleball','Pickleball','APPROVED','Sàn acrylic','2026-12-06 16:45:56.000000'),
(65,1,'Hẻm 3/5 Thành Thái, Phường Diên Hồng, TP. Hồ Chí Minh','Bãi giữ xe,Đèn LED,Cho thuê dụng cụ,Căng tin',NULL,'Muốn đổi giờ vui lòng gọi chủ sân trước giờ chơi; sân hỗ trợ đổi sang khung còn trống trong tuần.','Sân ngoài trời','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/node/12497844578). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,10.768478,106.66556,'Sân Pickleball Thành Thái',11,220000,'TP. Hồ Chí Minh',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00','pickleball','Pickleball','APPROVED','Sàn acrylic','2026-12-06 16:45:56.000000'),
(66,1,'Nguyễn Hoàng, Phường Bình Trưng, TP. Hồ Chí Minh','Bãi giữ xe,Đèn LED,Cho thuê dụng cụ,Căng tin',NULL,'Lịch cố định hằng tuần muốn ngừng vui lòng báo chủ sân trước 3 ngày; từng buổi lẻ tự hủy trên ứng dụng trước giờ chơi 3 tiếng.','Sân trong nhà','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/node/12497875023). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,10.795898,106.745768,'Ông Địa Pickleball Club',11,180000,'TP. Hồ Chí Minh',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00','pickleball','Pickleball','APPROVED','Sàn acrylic','2026-12-06 16:45:56.000000'),
(67,1,'Hẻm 16 Trần Thiện Chánh, Phường Hòa Hưng, TP. Hồ Chí Minh','Bãi giữ xe,Đèn LED,Cho thuê dụng cụ,Căng tin',NULL,'Khách tự hủy trên ứng dụng trước giờ chơi 3 tiếng, tiền đã trả được hoàn đầy đủ. Sát giờ vui lòng gọi chủ sân.','Sân ngoài trời','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/585932872). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,10.770956,106.671258,'Sân tennis Lan Anh',11,250000,'TP. Hồ Chí Minh',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00','tennis','Tennis','APPROVED','Sàn acrylic','2026-12-06 16:45:56.000000'),
(68,1,'Hẻm 9 Đường Số 66, Phường An Khánh, TP. Hồ Chí Minh','Bãi giữ xe,Đèn LED,Cho thuê dụng cụ,Căng tin',NULL,'Muốn đổi giờ vui lòng gọi chủ sân trước giờ chơi; sân hỗ trợ đổi sang khung còn trống trong tuần.','Sân trong nhà','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/1417491431). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,10.814143,106.727729,'Sân Tennis 66',11,230000,'TP. Hồ Chí Minh',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00','tennis','Tennis','APPROVED','Sàn acrylic','2026-12-06 16:45:56.000000'),
(69,1,'Đường N3, Phường Bình Trưng, TP. Hồ Chí Minh','Bãi giữ xe,Đèn LED,Cho thuê dụng cụ,Căng tin',NULL,'Lịch cố định hằng tuần muốn ngừng vui lòng báo chủ sân trước 3 ngày; từng buổi lẻ tự hủy trên ứng dụng trước giờ chơi 3 tiếng.','Sân ngoài trời','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/1215518830). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,10.778637,106.748096,'Khu thể thao Đảo Kim Cương',11,250000,'TP. Hồ Chí Minh',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00','tennis','Tennis','APPROVED','Sàn acrylic','2026-12-06 16:45:56.000000'),
(70,1,'Đông Tây 1, Phường Bình Trưng, TP. Hồ Chí Minh','Bãi giữ xe,Đèn LED,Cho thuê dụng cụ,Căng tin',NULL,'Khách tự hủy trên ứng dụng trước giờ chơi 3 tiếng, tiền đã trả được hoàn đầy đủ. Sát giờ vui lòng gọi chủ sân.','Sân trong nhà','2026-12-06 16:45:56.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/1520908368). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,10.798754,106.748163,'Tennis Fans League',11,230000,'TP. Hồ Chí Minh',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00','tennis','Tennis','APPROVED','Sàn acrylic','2026-12-06 16:45:56.000000');
-- Khung giá theo giờ và cuối tuần giống các sân khác.
INSERT INTO `price_rules` (`active`,`created_at`,`days_of_week`,`end_time`,`name`,`percent`,`start_time`,`venue_id`)
SELECT 1,'2026-12-06 16:45:56.000000','1,2,3,4,5','09:00:00','Giờ vàng buổi sáng',-20,'05:00:00',`id` FROM `venues` WHERE `id` BETWEEN 19 AND 70
UNION ALL SELECT 1,'2026-12-06 16:45:56.000000','1,2,3,4,5','16:00:00','Giờ thấp điểm trưa',-15,'09:00:00',`id` FROM `venues` WHERE `id` BETWEEN 19 AND 70
UNION ALL SELECT 1,'2026-12-06 16:45:56.000000','1,2,3,4,5','21:00:00','Cao điểm buổi tối',10,'17:00:00',`id` FROM `venues` WHERE `id` BETWEEN 19 AND 70
UNION ALL SELECT 1,'2026-12-06 16:45:56.000000','6,7',NULL,'Ưu đãi cuối tuần',-10,NULL,`id` FROM `venues` WHERE `id` BETWEEN 19 AND 70;
-- ----------------------------------------------------------------------------
-- Sân có thật ở các tỉnh thành khác (72 sân, 24 tỉnh thành; tối đa 5 sân mỗi tỉnh, gần trung tâm).
-- Nguồn: OpenStreetMap (© OpenStreetMap contributors, ODbL). Giá và khung giờ là dữ liệu demo.
-- ----------------------------------------------------------------------------
INSERT INTO `venues` (`id`,`active`,`address`,`amenities`,`badge`,`cancellation_policy`,`court_type`,`created_at`,`description`,`image_url`,`latitude`,`longitude`,`name`,`owner_id`,`price_per_hour`,`province_name`,`rating`,`rejection_reason`,`review_count`,`time_slots`,`sport_key`,`sport_name`,`status`,`surface`,`updated_at`) VALUES
(71,1,'Đường vòng Hồ An Biên, Lạch Tray, Hải Phòng','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Khách tự hủy trên ứng dụng trước giờ chơi 3 tiếng, tiền đã trả được hoàn đầy đủ. Sát giờ vui lòng gọi chủ sân.','Sân 7 người','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/240473910). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,20.845289,106.694606,'Sân bóng thiếu nhi - Rio Club',11,300000,'Hải Phòng',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-07 08:00:00.000000'),
(72,1,'Ngõ 62 Dư Hàng, Dư Hàng, Hải Phòng','Bãi giữ xe,Phòng thay đồ,Nhà tắm,Cứu hộ',NULL,'Muốn đổi giờ vui lòng gọi chủ sân trước giờ chơi; sân hỗ trợ đổi sang khung còn trống trong tuần.','Hồ bơi','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/240394348). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,20.849135,106.679941,'Bể bơi Hồ Sen',11,40000,'Hải Phòng',0,NULL,0,'06:00 - 07:00,07:00 - 08:00,08:00 - 09:00,09:00 - 10:00,16:00 - 17:00,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30','swimming','Bơi lội','APPROVED',NULL,'2026-12-07 08:00:00.000000'),
(73,1,'Phố Lạch Tray, Đồng Quốc Bình, Hải Phòng','Bãi giữ xe,Đèn LED,Cho thuê dụng cụ,Căng tin',NULL,'Lịch cố định hằng tuần muốn ngừng vui lòng báo chủ sân trước 3 ngày; từng buổi lẻ tự hủy trên ứng dụng trước giờ chơi 3 tiếng.','Sân ngoài trời','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/240781519). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,20.836978,106.696317,'Hải Viên Club',11,220000,'Hải Phòng',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00','tennis','Tennis','APPROVED','Sàn acrylic','2026-12-07 08:00:00.000000'),
(74,1,'Phố Ngô Gia Tự, Phường Hải An, Hải Phòng','Bãi giữ xe,Đèn LED,Cho thuê dụng cụ,Căng tin',NULL,'Khách tự hủy trên ứng dụng trước giờ chơi 3 tiếng, tiền đã trả được hoàn đầy đủ. Sát giờ vui lòng gọi chủ sân.','Sân trong nhà','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/241774996). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,20.830275,106.702499,'Sân Quần vợt Văn Cao',11,180000,'Hải Phòng',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00','tennis','Tennis','APPROVED','Sàn acrylic','2026-12-07 08:00:00.000000'),
(75,1,'Hẻm 97 Ngô Quyền, Phường Ninh Kiều, Cần Thơ','Bãi giữ xe,Phòng thay đồ,Nhà tắm,Cứu hộ',NULL,'Muốn đổi giờ vui lòng gọi chủ sân trước giờ chơi; sân hỗ trợ đổi sang khung còn trống trong tuần.','Hồ bơi','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/node/1797776994). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,10.035193,105.782842,'Hồ bơi thiếu nhi Tây Đô',11,40000,'Cần Thơ',0,NULL,0,'06:00 - 07:00,07:00 - 08:00,08:00 - 09:00,09:00 - 10:00,16:00 - 17:00,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30','swimming','Bơi lội','APPROVED',NULL,'2026-12-07 08:00:00.000000'),
(76,1,'Sông Hậu, Phường Cái Khế, Cần Thơ','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Lịch cố định hằng tuần muốn ngừng vui lòng báo chủ sân trước 3 ngày; từng buổi lẻ tự hủy trên ứng dụng trước giờ chơi 3 tiếng.','Sân 5 người','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/166333705). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,10.049057,105.788922,'Sân vận động Cần Thơ',11,340000,'Cần Thơ',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-07 08:00:00.000000'),
(77,1,'Hẻm 71A Trần Phú, Phường Cái Khế, Cần Thơ','Bãi giữ xe,Cho thuê dụng cụ,Phòng thay đồ,Wifi',NULL,'Khách tự hủy trên ứng dụng trước giờ chơi 3 tiếng, tiền đã trả được hoàn đầy đủ. Sát giờ vui lòng gọi chủ sân.','Sân đôi trong nhà','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/1222617864). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,10.048747,105.782469,'Sân cầu Lông 71 Trần Phú',11,100000,'Cần Thơ',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00','badminton','Cầu lông','APPROVED','Thảm PU','2026-12-07 08:00:00.000000'),
(78,1,'Hẻm 124 Mạc Thiên Tích, Phường Ninh Kiều, Cần Thơ','Bãi giữ xe,Đèn LED',NULL,'Muốn đổi giờ vui lòng gọi chủ sân trước giờ chơi; sân hỗ trợ đổi sang khung còn trống trong tuần.','Sân tiêu chuẩn','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/node/1776929374). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,10.027711,105.771535,'Billiards 124',11,60000,'Cần Thơ',0,NULL,0,'09:00 - 11:00,14:00 - 16:00,17:00 - 18:30,19:00 - 21:00,21:00 - 23:00','billiards','Bi-a','APPROVED',NULL,'2026-12-07 08:00:00.000000'),
(79,1,'Nguyễn Thái Học, Phú Hội, Huế','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Lịch cố định hằng tuần muốn ngừng vui lòng báo chủ sân trước 3 ngày; từng buổi lẻ tự hủy trên ứng dụng trước giờ chơi 3 tiếng.','Sân 7 người','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/239290087). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,16.467272,107.597595,'Sân vận động Tự Do',11,350000,'Huế',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-07 08:00:00.000000'),
(80,1,'77 Trương Gia Mô, Phường Vỹ Dạ, Huế','Bãi giữ xe,Đèn LED,Cho thuê dụng cụ,Căng tin',NULL,'Khách tự hủy trên ứng dụng trước giờ chơi 3 tiếng, tiền đã trả được hoàn đầy đủ. Sát giờ vui lòng gọi chủ sân.','Sân trong nhà','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/node/13412680801). Điện thoại trên bản đồ: +84 969 601 777. Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,16.47777,107.600326,'Orange Pickleball',11,150000,'Huế',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00','pickleball','Pickleball','APPROVED','Sàn acrylic','2026-12-07 08:00:00.000000'),
(81,1,'Ngô Hà, Thủy Biều, Huế','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Muốn đổi giờ vui lòng gọi chủ sân trước giờ chơi; sân hỗ trợ đổi sang khung còn trống trong tuần.','Sân 7 người','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/1166041094). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,16.443711,107.544297,'Sân Vận Động Thuỷ Biều',11,290000,'Huế',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-07 08:00:00.000000'),
(82,1,'Hẻm 185 Đường Nguyễn Thị Minh Khai, Phước Hòa, Khánh Hòa','Bãi giữ xe,Phòng thay đồ,Nhà tắm,Cứu hộ',NULL,'Lịch cố định hằng tuần muốn ngừng vui lòng báo chủ sân trước 3 ngày; từng buổi lẻ tự hủy trên ứng dụng trước giờ chơi 3 tiếng.','Hồ bơi','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/1393437265). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,12.235092,109.188887,'Hồ Bơi Không Quân',11,40000,'Khánh Hòa',0,NULL,0,'06:00 - 07:00,07:00 - 08:00,08:00 - 09:00,09:00 - 10:00,16:00 - 17:00,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30','swimming','Bơi lội','APPROVED',NULL,'2026-12-07 08:00:00.000000'),
(83,1,'Yersin, Phước Hòa, Khánh Hòa','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Khách tự hủy trên ứng dụng trước giờ chơi 3 tiếng, tiền đã trả được hoàn đầy đủ. Sát giờ vui lòng gọi chủ sân.','Sân 7 người','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/162816587). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,12.250414,109.192847,'Sân vận động 19 tháng 8',11,340000,'Khánh Hòa',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-07 08:00:00.000000'),
(84,1,'Thi Sách, Phước Hòa, Khánh Hòa','Bãi giữ xe,Cho thuê dụng cụ,Phòng thay đồ,Wifi',NULL,'Muốn đổi giờ vui lòng gọi chủ sân trước giờ chơi; sân hỗ trợ đổi sang khung còn trống trong tuần.','Sân đôi trong nhà','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/767479184). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,12.240981,109.183904,'Sân cầu lông Thi Sách',11,100000,'Khánh Hòa',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00','badminton','Cầu lông','APPROVED','Thảm PU','2026-12-07 08:00:00.000000'),
(85,1,'Trần Phú, Phường Nha Trang, Khánh Hòa','Bãi giữ xe,Đèn LED',NULL,'Lịch cố định hằng tuần muốn ngừng vui lòng báo chủ sân trước 3 ngày; từng buổi lẻ tự hủy trên ứng dụng trước giờ chơi 3 tiếng.','Sân tiêu chuẩn','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/385568773). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,12.257564,109.198197,'Sân bóng chuyền Yến Sào',11,170000,'Khánh Hòa',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00','volleyball','Bóng chuyền','APPROVED',NULL,'2026-12-07 08:00:00.000000'),
(86,1,'Đường Số 94, Phường Nam Nha Trang, Khánh Hòa','Bãi giữ xe,Đèn LED,Cho thuê dụng cụ,Căng tin',NULL,'Khách tự hủy trên ứng dụng trước giờ chơi 3 tiếng, tiền đã trả được hoàn đầy đủ. Sát giờ vui lòng gọi chủ sân.','Sân trong nhà','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/node/12738808401). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,12.244295,109.171098,'DSO Pickleball Nha Trang',11,180000,'Khánh Hòa',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00','pickleball','Pickleball','APPROVED','Sàn acrylic','2026-12-07 08:00:00.000000'),
(87,1,'Tân Lập, Hà Trung, Quảng Ninh','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Muốn đổi giờ vui lòng gọi chủ sân trước giờ chơi; sân hỗ trợ đổi sang khung còn trống trong tuần.','Sân 7 người','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/673593510). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,20.96591,107.110676,'Sân vận động Hà Lầm',11,300000,'Quảng Ninh',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-07 08:00:00.000000'),
(88,1,'Phạm Hồng Thái, Phường Xuân Hương - Đà Lạt, Lâm Đồng','Bãi giữ xe,Đèn LED,Cho thuê dụng cụ,Căng tin',NULL,'Lịch cố định hằng tuần muốn ngừng vui lòng báo chủ sân trước 3 ngày; từng buổi lẻ tự hủy trên ứng dụng trước giờ chơi 3 tiếng.','Sân trong nhà','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/node/13810170401). Điện thoại trên bản đồ: 0868501186. Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,11.943153,108.45881,'Dalat Sport Pickleball & Bóng bàn',11,180000,'Lâm Đồng',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00','pickleball','Pickleball','APPROVED','Sàn acrylic','2026-12-07 08:00:00.000000'),
(89,1,'Nguyễn Thị Nghĩa, Phường Xuân Hương - Đà Lạt, Lâm Đồng','Bãi giữ xe,Đèn LED',NULL,'Khách tự hủy trên ứng dụng trước giờ chơi 3 tiếng, tiền đã trả được hoàn đầy đủ. Sát giờ vui lòng gọi chủ sân.','Sân tiêu chuẩn','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/99661171). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,11.947908,108.445177,'Sân Golf Đà Lạt',11,350000,'Lâm Đồng',0,NULL,0,'06:00 - 07:00,07:00 - 08:00,08:00 - 09:00,09:00 - 10:00,16:00 - 17:00,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30','golf','Golf','APPROVED',NULL,'2026-12-07 08:00:00.000000'),
(90,1,'Trần Nhân Tông, Lâm Viên, Lâm Đồng','Bãi giữ xe,Phòng thay đồ,Nhà tắm,Cứu hộ',NULL,'Muốn đổi giờ vui lòng gọi chủ sân trước giờ chơi; sân hỗ trợ đổi sang khung còn trống trong tuần.','Hồ bơi','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/node/1152319817). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,11.950984,108.447068,'Hồ Bơi Phù Đổng',11,40000,'Lâm Đồng',0,NULL,0,'06:00 - 07:00,07:00 - 08:00,08:00 - 09:00,09:00 - 10:00,16:00 - 17:00,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30','swimming','Bơi lội','APPROVED',NULL,'2026-12-07 08:00:00.000000'),
(91,1,'Bùi Thị Xuân, Phường Xuân Hương - Đà Lạt, Lâm Đồng','Bãi giữ xe,Đèn LED',NULL,'Lịch cố định hằng tuần muốn ngừng vui lòng báo chủ sân trước 3 ngày; từng buổi lẻ tự hủy trên ứng dụng trước giờ chơi 3 tiếng.','Sân tiêu chuẩn','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/node/13061855757). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,11.950736,108.439363,'Bi-a Xu',11,60000,'Lâm Đồng',0,NULL,0,'09:00 - 11:00,14:00 - 16:00,17:00 - 18:30,19:00 - 21:00,21:00 - 23:00','billiards','Bi-a','APPROVED',NULL,'2026-12-07 08:00:00.000000'),
(92,1,'1 Xô Viết Nghệ Tĩnh, Phường Lang Biang - Đà Lạt, Lâm Đồng','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Khách tự hủy trên ứng dụng trước giờ chơi 3 tiếng, tiền đã trả được hoàn đầy đủ. Sát giờ vui lòng gọi chủ sân.','Sân 5 người','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/1232634201). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,11.959363,108.432345,'Sân vận động Đà Lạt',11,350000,'Lâm Đồng',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-07 08:00:00.000000'),
(93,1,'79 Đường Huỳnh Văn Lũy, Khu phố Hòa Bình, Đồng Nai','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Muốn đổi giờ vui lòng gọi chủ sân trước giờ chơi; sân hỗ trợ đổi sang khung còn trống trong tuần.','Sân 7 người','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/1166149905). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,10.948825,106.812686,'Sân bóng đá Biên Hòa',11,320000,'Đồng Nai',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-07 08:00:00.000000'),
(94,1,'Hẻm 1186 Phạm Văn Thuận, Khu phố 10, Đồng Nai','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Lịch cố định hằng tuần muốn ngừng vui lòng báo chủ sân trước 3 ngày; từng buổi lẻ tự hủy trên ứng dụng trước giờ chơi 3 tiếng.','Sân 5 người','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/1062312022). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,10.959286,106.839036,'Sân bóng Mini Hoa Lư',11,300000,'Đồng Nai',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-07 08:00:00.000000'),
(95,1,'Hẻm 1377  Nguyễn Ái Quốc, Khu phố 9, Đồng Nai','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Khách tự hủy trên ứng dụng trước giờ chơi 3 tiếng, tiền đã trả được hoàn đầy đủ. Sát giờ vui lòng gọi chủ sân.','Sân 7 người','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/1105517877). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,10.96321,106.846277,'Sân bóng đá Tân Tiến',11,340000,'Đồng Nai',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-07 08:00:00.000000'),
(96,1,'Đường Vũ Hồng Phô, Khu phố 2, Đồng Nai','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Muốn đổi giờ vui lòng gọi chủ sân trước giờ chơi; sân hỗ trợ đổi sang khung còn trống trong tuần.','Sân 5 người','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/976996640). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,10.938059,106.861021,'Sân bóng đá Bình Đa',11,320000,'Đồng Nai',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-07 08:00:00.000000'),
(97,1,'Hẻm 179 Đường Nguyễn Văn Tiên, Khu phố Tân Thành, Đồng Nai','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Lịch cố định hằng tuần muốn ngừng vui lòng báo chủ sân trước 3 ngày; từng buổi lẻ tự hủy trên ứng dụng trước giờ chơi 3 tiếng.','Sân 7 người','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/1222471235). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,10.977646,106.84245,'Sân bóng đá Phạm Nguyễn',11,350000,'Đồng Nai',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-07 08:00:00.000000'),
(98,1,'Đường Trần Xuân, Nghệ An','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Khách tự hủy trên ứng dụng trước giờ chơi 3 tiếng, tiền đã trả được hoàn đầy đủ. Sát giờ vui lòng gọi chủ sân.','Sân 5 người','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/639513969). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,18.669116,105.669276,'Sân vận động Vinh',11,300000,'Nghệ An',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-07 08:00:00.000000'),
(99,1,'Lê Quý Đôn, Ba Đình, Thanh Hóa','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Muốn đổi giờ vui lòng gọi chủ sân trước giờ chơi; sân hỗ trợ đổi sang khung còn trống trong tuần.','Sân 7 người','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/632119459). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,19.799237,105.772707,'Sân vận động Thanh Hóa',11,290000,'Thanh Hóa',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-07 08:00:00.000000'),
(100,1,'Ngõ 76 Nguyễn Trường Tộ, Điện Biên, Thanh Hóa','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Lịch cố định hằng tuần muốn ngừng vui lòng báo chủ sân trước 3 ngày; từng buổi lẻ tự hủy trên ứng dụng trước giờ chơi 3 tiếng.','Sân 5 người','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/1021330353). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,19.815549,105.778531,'Sân bóng đá Sunrise',11,300000,'Thanh Hóa',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-07 08:00:00.000000'),
(101,1,'Đường Hàn Thuyên, Suối Hoa 3, Bắc Ninh','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Khách tự hủy trên ứng dụng trước giờ chơi 3 tiếng, tiền đã trả được hoàn đầy đủ. Sát giờ vui lòng gọi chủ sân.','Sân 7 người','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/node/12809299262). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,21.183624,106.079244,'Sân Bóng Đá Trung Tâm Đối Ngoại Quốc Tế',11,350000,'Bắc Ninh',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-07 08:00:00.000000'),
(102,1,'Phố Nguyễn Dũng Nghĩa, Thanh An, Bắc Ninh','Bãi giữ xe,Đèn LED,Cho thuê dụng cụ,Căng tin',NULL,'Muốn đổi giờ vui lòng gọi chủ sân trước giờ chơi; sân hỗ trợ đổi sang khung còn trống trong tuần.','Sân trong nhà','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/1479801928). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,21.186066,106.083691,'Sân pickleball Kinh Bắc',11,180000,'Bắc Ninh',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00','pickleball','Pickleball','APPROVED','Sàn acrylic','2026-12-07 08:00:00.000000'),
(103,1,'Ngách 798/31 Đường Đấu Mã, Tổ dân phố số 1, Bắc Ninh','Bãi giữ xe,Cho thuê dụng cụ,Phòng thay đồ,Wifi',NULL,'Lịch cố định hằng tuần muốn ngừng vui lòng báo chủ sân trước 3 ngày; từng buổi lẻ tự hủy trên ứng dụng trước giờ chơi 3 tiếng.','Sân đôi trong nhà','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/node/13397876647). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,21.178641,106.078726,'Sân cầu lông Hưng Ánh',11,80000,'Bắc Ninh',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00','badminton','Cầu lông','APPROVED','Thảm PU','2026-12-07 08:00:00.000000'),
(104,1,'63 Đường Âu Cơ, Thị Chung, Bắc Ninh','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Khách tự hủy trên ứng dụng trước giờ chơi 3 tiếng, tiền đã trả được hoàn đầy đủ. Sát giờ vui lòng gọi chủ sân.','Sân 5 người','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/1325285015). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,21.189077,106.067005,'Sân bóng Y Na',11,340000,'Bắc Ninh',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-07 08:00:00.000000'),
(105,1,'Đường Thanh Niên, Chùa Hang, Thái Nguyên','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Muốn đổi giờ vui lòng gọi chủ sân trước giờ chơi; sân hỗ trợ đổi sang khung còn trống trong tuần.','Sân 7 người','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/888768418). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,21.626469,105.840239,'Sân bóng thị trấn Chùa Hang',11,350000,'Thái Nguyên',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-07 08:00:00.000000'),
(106,1,'Đường Quang Trung, Đồng Quang, Thái Nguyên','Bãi giữ xe,Phòng thay đồ,Nhà tắm,Cứu hộ',NULL,'Lịch cố định hằng tuần muốn ngừng vui lòng báo chủ sân trước 3 ngày; từng buổi lẻ tự hủy trên ứng dụng trước giờ chơi 3 tiếng.','Hồ bơi','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/node/7003520034). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,21.578484,105.814735,'Bể bơi Habana',11,40000,'Thái Nguyên',0,NULL,0,'06:00 - 07:00,07:00 - 08:00,08:00 - 09:00,09:00 - 10:00,16:00 - 17:00,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30','swimming','Bơi lội','APPROVED',NULL,'2026-12-07 08:00:00.000000'),
(107,1,'Đường Phúc Trìu, Phường Quyết Thắng, Thái Nguyên','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Khách tự hủy trên ứng dụng trước giờ chơi 3 tiếng, tiền đã trả được hoàn đầy đủ. Sát giờ vui lòng gọi chủ sân.','Sân 7 người','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/1460283571). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,21.555831,105.778505,'Sân vận động Thái Nguyên',11,300000,'Thái Nguyên',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-07 08:00:00.000000'),
(108,1,'Hẻm 165 Phan Bội Châu, Tổ dân phố 7, Gia Lai','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Muốn đổi giờ vui lòng gọi chủ sân trước giờ chơi; sân hỗ trợ đổi sang khung còn trống trong tuần.','Sân 5 người','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/140383281). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,13.774423,109.228586,'Sân vận động Quy Nhơn',11,320000,'Gia Lai',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-07 08:00:00.000000'),
(109,1,'Nguyễn Bỉnh Khiêm, Thôn Vân Hội, Gia Lai','Bãi giữ xe,Phòng thay đồ,Nhà tắm,Cứu hộ',NULL,'Lịch cố định hằng tuần muốn ngừng vui lòng báo chủ sân trước 3 ngày; từng buổi lẻ tự hủy trên ứng dụng trước giờ chơi 3 tiếng.','Hồ bơi','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/node/3193924451). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,13.801554,109.148891,'Hồ bơi Hà Thanh',11,40000,'Gia Lai',0,NULL,0,'06:00 - 07:00,07:00 - 08:00,08:00 - 09:00,09:00 - 10:00,16:00 - 17:00,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30','swimming','Bơi lội','APPROVED',NULL,'2026-12-07 08:00:00.000000'),
(110,1,'Quốc lộ 19B, Phường Quy Nhơn Đông, Gia Lai','Bãi giữ xe,Đèn LED',NULL,'Khách tự hủy trên ứng dụng trước giờ chơi 3 tiếng, tiền đã trả được hoàn đầy đủ. Sát giờ vui lòng gọi chủ sân.','Sân tiêu chuẩn','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/1266201745). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,13.87333,109.27517,'Sân tập Golf Quy Nhơn Golflinks',11,350000,'Gia Lai',0,NULL,0,'06:00 - 07:00,07:00 - 08:00,08:00 - 09:00,09:00 - 10:00,16:00 - 17:00,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30','golf','Golf','APPROVED',NULL,'2026-12-07 08:00:00.000000'),
(111,1,'QL19, Phước Lộc, Gia Lai','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Muốn đổi giờ vui lòng gọi chủ sân trước giờ chơi; sân hỗ trợ đổi sang khung còn trống trong tuần.','Sân 7 người','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/553672984). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,13.851255,109.144636,'Sân vận động Phước Lộc',11,300000,'Gia Lai',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-07 08:00:00.000000'),
(112,1,'Quốc lộ 19, Phước Lộc, Gia Lai','Bãi giữ xe,Phòng thay đồ,Nhà tắm,Cứu hộ',NULL,'Lịch cố định hằng tuần muốn ngừng vui lòng báo chủ sân trước 3 ngày; từng buổi lẻ tự hủy trên ứng dụng trước giờ chơi 3 tiếng.','Hồ bơi','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/node/5336410882). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,13.864371,109.135947,'Hồ bơi Quân đội',11,40000,'Gia Lai',0,NULL,0,'06:00 - 07:00,07:00 - 08:00,08:00 - 09:00,09:00 - 10:00,16:00 - 17:00,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30','swimming','Bơi lội','APPROVED',NULL,'2026-12-07 08:00:00.000000'),
(113,1,'Nguyễn Công Trứ, Tổ dân phố 12, Đắk Lắk','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Khách tự hủy trên ứng dụng trước giờ chơi 3 tiếng, tiền đã trả được hoàn đầy đủ. Sát giờ vui lòng gọi chủ sân.','Sân 7 người','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/240457736). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,12.677646,108.042549,'Sân vận động Buôn Ma Thuột',11,300000,'Đắk Lắk',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-07 08:00:00.000000'),
(114,1,'Lạc Long Quân, Phường Bình Đức, An Giang','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Muốn đổi giờ vui lòng gọi chủ sân trước giờ chơi; sân hỗ trợ đổi sang khung còn trống trong tuần.','Sân 5 người','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/168663799). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,10.394451,105.418309,'Sân vận động Long Xuyên',11,300000,'An Giang',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-07 08:00:00.000000'),
(115,1,'Phan Bội Châu, Phường Cẩm Thành, Quảng Ngãi','Bãi giữ xe,Phòng thay đồ,Nhà tắm,Cứu hộ',NULL,'Lịch cố định hằng tuần muốn ngừng vui lòng báo chủ sân trước 3 ngày; từng buổi lẻ tự hủy trên ứng dụng trước giờ chơi 3 tiếng.','Hồ bơi','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/428310417). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,15.121541,108.798282,'Bể bơi Diên Hồng',11,40000,'Quảng Ngãi',0,NULL,0,'06:00 - 07:00,07:00 - 08:00,08:00 - 09:00,09:00 - 10:00,16:00 - 17:00,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30','swimming','Bơi lội','APPROVED',NULL,'2026-12-07 08:00:00.000000'),
(116,1,'Nguyễn Bình Khiêm, Phường Nghĩa Lộ, Quảng Ngãi','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Khách tự hủy trên ứng dụng trước giờ chơi 3 tiếng, tiền đã trả được hoàn đầy đủ. Sát giờ vui lòng gọi chủ sân.','Sân 5 người','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/596400324). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,15.125254,108.78489,'Sân bóng đá Trần Phú',11,320000,'Quảng Ngãi',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-07 08:00:00.000000'),
(117,1,'Đường Mạc Đĩnh Chi, Phường Nghĩa Lộ, Quảng Ngãi','Bãi giữ xe,Đèn LED,Cho thuê dụng cụ,Căng tin',NULL,'Muốn đổi giờ vui lòng gọi chủ sân trước giờ chơi; sân hỗ trợ đổi sang khung còn trống trong tuần.','Sân ngoài trời','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/1566865557). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,15.127273,108.798635,'Sân pickleball PickleHouse',11,140000,'Quảng Ngãi',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00','pickleball','Pickleball','APPROVED','Sàn acrylic','2026-12-07 08:00:00.000000'),
(118,1,'Đường Mạc Đĩnh Chi, Phường Nghĩa Lộ, Quảng Ngãi','Bãi giữ xe,Đèn LED,Cho thuê dụng cụ,Căng tin',NULL,'Lịch cố định hằng tuần muốn ngừng vui lòng báo chủ sân trước 3 ngày; từng buổi lẻ tự hủy trên ứng dụng trước giờ chơi 3 tiếng.','Sân trong nhà','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/1566865558). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,15.126889,108.799402,'AllezSport Quảng Ngãi (CLB Tennis)',11,190000,'Quảng Ngãi',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00','tennis','Tennis','APPROVED','Sàn acrylic','2026-12-07 08:00:00.000000'),
(119,1,'53 Nguyễn Cư, Phường Nghĩa Lộ, Quảng Ngãi','Bãi giữ xe,Phòng thay đồ,Nhà tắm,Cứu hộ',NULL,'Khách tự hủy trên ứng dụng trước giờ chơi 3 tiếng, tiền đã trả được hoàn đầy đủ. Sát giờ vui lòng gọi chủ sân.','Hồ bơi','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/1566865559). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,15.126884,108.799606,'Bể bơi Bàu Cả',11,40000,'Quảng Ngãi',0,NULL,0,'06:00 - 07:00,07:00 - 08:00,08:00 - 09:00,09:00 - 10:00,16:00 - 17:00,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30','swimming','Bơi lội','APPROVED',NULL,'2026-12-07 08:00:00.000000'),
(120,1,'Tô Vĩnh Diện, Đông Thành, Ninh Bình','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Muốn đổi giờ vui lòng gọi chủ sân trước giờ chơi; sân hỗ trợ đổi sang khung còn trống trong tuần.','Sân 5 người','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/821774688). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,20.258126,105.969091,'Sân vận động Ninh Bình',11,300000,'Ninh Bình',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-07 08:00:00.000000'),
(121,1,'Đường Tôn Đức Thắng, Ninh Bình','Bãi giữ xe,Phòng thay đồ,Nhà tắm,Cứu hộ',NULL,'Lịch cố định hằng tuần muốn ngừng vui lòng báo chủ sân trước 3 ngày; từng buổi lẻ tự hủy trên ứng dụng trước giờ chơi 3 tiếng.','Hồ bơi','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/841975823). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,20.277425,105.97334,'Hồ bơi Lavender',11,40000,'Ninh Bình',0,NULL,0,'06:00 - 07:00,07:00 - 08:00,08:00 - 09:00,09:00 - 10:00,16:00 - 17:00,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30','swimming','Bơi lội','APPROVED',NULL,'2026-12-07 08:00:00.000000'),
(122,1,'Đường Tràng An, Đông Thành, Ninh Bình','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Khách tự hủy trên ứng dụng trước giờ chơi 3 tiếng, tiền đã trả được hoàn đầy đủ. Sát giờ vui lòng gọi chủ sân.','Sân 5 người','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/841384752). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,20.265583,105.97079,'Sân bóng phố đi bộ',11,320000,'Ninh Bình',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-07 08:00:00.000000'),
(123,1,'Đường Nguyễn Huệ, Phường Long Châu, Vĩnh Long','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Muốn đổi giờ vui lòng gọi chủ sân trước giờ chơi; sân hỗ trợ đổi sang khung còn trống trong tuần.','Sân 7 người','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/532654836). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,10.246404,105.961356,'Sân vận động tỉnh Vĩnh Long',11,350000,'Vĩnh Long',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-07 08:00:00.000000'),
(124,1,'Đường Trưng Trắc, Minh Khai, Hưng Yên','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Lịch cố định hằng tuần muốn ngừng vui lòng báo chủ sân trước 3 ngày; từng buổi lẻ tự hủy trên ứng dụng trước giờ chơi 3 tiếng.','Sân 5 người','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/1021010391). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,20.647931,106.051792,'Sân vận động Hưng Yên',11,350000,'Hưng Yên',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-07 08:00:00.000000'),
(125,1,'Phố Nguyễn Bỉnh Khiêm, Hiến Nam, Hưng Yên','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Khách tự hủy trên ứng dụng trước giờ chơi 3 tiếng, tiền đã trả được hoàn đầy đủ. Sát giờ vui lòng gọi chủ sân.','Sân 7 người','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/974940950). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,20.662876,106.059935,'Sân bóng Hiến Nam',11,350000,'Hưng Yên',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-07 08:00:00.000000'),
(126,1,'Đường Trần Phú, Phường Việt Trì, Phú Thọ','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Muốn đổi giờ vui lòng gọi chủ sân trước giờ chơi; sân hỗ trợ đổi sang khung còn trống trong tuần.','Sân 5 người','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/776603809). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,21.332528,105.405453,'Sân Vận Động Bảo Đà',11,320000,'Phú Thọ',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-07 08:00:00.000000'),
(127,1,'Phố Ngọc Loan, Phường Thanh Miếu, Phú Thọ','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Lịch cố định hằng tuần muốn ngừng vui lòng báo chủ sân trước 3 ngày; từng buổi lẻ tự hủy trên ứng dụng trước giờ chơi 3 tiếng.','Sân 7 người','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/relation/10758268). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,21.305524,105.413242,'Sân vận động Việt Trì',11,350000,'Phú Thọ',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-07 08:00:00.000000'),
(128,1,'Phố Nguyễn Danh Triêm, Vĩnh Tường, Phú Thọ','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Khách tự hủy trên ứng dụng trước giờ chơi 3 tiếng, tiền đã trả được hoàn đầy đủ. Sát giờ vui lòng gọi chủ sân.','Sân 5 người','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/1282330312). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,21.221505,105.506881,'Sân vận động xã Vĩnh Tường',11,320000,'Phú Thọ',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-07 08:00:00.000000'),
(129,1,'Cách Mạng Tháng Tám, Tây Ninh','Bãi giữ xe,Đèn LED',NULL,'Muốn đổi giờ vui lòng gọi chủ sân trước giờ chơi; sân hỗ trợ đổi sang khung còn trống trong tuần.','Sân tiêu chuẩn','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/node/980136205). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,10.537343,106.414543,'Billiards Minh Trung',11,60000,'Tây Ninh',0,NULL,0,'09:00 - 11:00,14:00 - 16:00,17:00 - 18:30,19:00 - 21:00,21:00 - 23:00','billiards','Bi-a','APPROVED',NULL,'2026-12-07 08:00:00.000000'),
(130,1,'Trương Định, Tây Ninh','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Lịch cố định hằng tuần muốn ngừng vui lòng báo chủ sân trước 3 ngày; từng buổi lẻ tự hủy trên ứng dụng trước giờ chơi 3 tiếng.','Sân 5 người','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/493602651). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,10.536163,106.408122,'Sân vận động Long An',11,300000,'Tây Ninh',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-07 08:00:00.000000'),
(131,1,'Trần Phong Sắc, Tây Ninh','Bãi giữ xe,Đèn LED,Cho thuê dụng cụ,Căng tin',NULL,'Khách tự hủy trên ứng dụng trước giờ chơi 3 tiếng, tiền đã trả được hoàn đầy đủ. Sát giờ vui lòng gọi chủ sân.','Sân ngoài trời','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/node/980138039). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,10.535279,106.405321,'Sân tennis Hàng Dương',11,200000,'Tây Ninh',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00','tennis','Tennis','APPROVED','Sàn acrylic','2026-12-07 08:00:00.000000'),
(132,1,'Võ Tánh, Xã Thủ Thừa, Tây Ninh','Bãi giữ xe,Phòng thay đồ,Nhà tắm,Cứu hộ',NULL,'Muốn đổi giờ vui lòng gọi chủ sân trước giờ chơi; sân hỗ trợ đổi sang khung còn trống trong tuần.','Hồ bơi','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/1383095141). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,10.60562,106.40725,'Hồ bơi Thủ Thừa',11,40000,'Tây Ninh',0,NULL,0,'06:00 - 07:00,07:00 - 08:00,08:00 - 09:00,09:00 - 10:00,16:00 - 17:00,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30','swimming','Bơi lội','APPROVED',NULL,'2026-12-07 08:00:00.000000'),
(133,1,'Đường Vành đai 4 Thành phố Hồ Chí Minh, Xã Bến Lức, Tây Ninh','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Lịch cố định hằng tuần muốn ngừng vui lòng báo chủ sân trước 3 ngày; từng buổi lẻ tự hủy trên ứng dụng trước giờ chơi 3 tiếng.','Sân 7 người','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/node/13495193807). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,10.652726,106.472359,'Sân Bóng Đá Kim Long An Thạnh',11,290000,'Tây Ninh',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-07 08:00:00.000000'),
(134,1,'Đường Huyện 14, Đồng Tháp','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Khách tự hủy trên ứng dụng trước giờ chơi 3 tiếng, tiền đã trả được hoàn đầy đủ. Sát giờ vui lòng gọi chủ sân.','Sân 5 người','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/1564299711). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,10.28109,106.386735,'Sân vận động xã Phước Thạnh',11,300000,'Đồng Tháp',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-07 08:00:00.000000'),
(135,1,'Chợ Chùa - Hữu Định, Đồng Tháp','Bãi giữ xe,Phòng thay đồ,Nhà tắm,Cứu hộ',NULL,'Muốn đổi giờ vui lòng gọi chủ sân trước giờ chơi; sân hỗ trợ đổi sang khung còn trống trong tuần.','Hồ bơi','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/node/10784603682). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,10.252332,106.362655,'Hồ Bơi Hoàng Lam',11,40000,'Đồng Tháp',0,NULL,0,'06:00 - 07:00,07:00 - 08:00,08:00 - 09:00,09:00 - 10:00,16:00 - 17:00,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30','swimming','Bơi lội','APPROVED',NULL,'2026-12-07 08:00:00.000000'),
(136,1,'115/A9 Nguyễn Thị Định, Đồng Tháp','Bãi giữ xe,Đèn LED,Cho thuê dụng cụ,Căng tin',NULL,'Lịch cố định hằng tuần muốn ngừng vui lòng báo chủ sân trước 3 ngày; từng buổi lẻ tự hủy trên ứng dụng trước giờ chơi 3 tiếng.','Sân trong nhà','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/node/10799412905). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,10.250517,106.375045,'VNPT Tennis',11,190000,'Đồng Tháp',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00','tennis','Tennis','APPROVED','Sàn acrylic','2026-12-07 08:00:00.000000'),
(137,1,'568 Ca Văn Thỉnh, Đồng Tháp','Bãi giữ xe,Đèn LED',NULL,'Khách tự hủy trên ứng dụng trước giờ chơi 3 tiếng, tiền đã trả được hoàn đầy đủ. Sát giờ vui lòng gọi chủ sân.','Sân tiêu chuẩn','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/node/10799420615). Điện thoại trên bản đồ: 0943900410. Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,10.250203,106.377969,'Billiards Lê Vinh club',11,60000,'Đồng Tháp',0,NULL,0,'09:00 - 11:00,14:00 - 16:00,17:00 - 18:30,19:00 - 21:00,21:00 - 23:00','billiards','Bi-a','APPROVED',NULL,'2026-12-07 08:00:00.000000'),
(138,1,'Lộ Vườn Hữu Định, Đồng Tháp','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Muốn đổi giờ vui lòng gọi chủ sân trước giờ chơi; sân hỗ trợ đổi sang khung còn trống trong tuần.','Sân 5 người','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/1134313507). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,10.271311,106.388646,'Sân Vận Động Hữu Định',11,300000,'Đồng Tháp',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-07 08:00:00.000000'),
(139,1,'Ngõ 19 Đường Nguyễn Công Trứ, Phường Thành Sen, Hà Tĩnh','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Lịch cố định hằng tuần muốn ngừng vui lòng báo chủ sân trước 3 ngày; từng buổi lẻ tự hủy trên ứng dụng trước giờ chơi 3 tiếng.','Sân 7 người','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/node/5371676374). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,18.347186,105.900401,'Sân Vận Động Phường Bắc Hà',11,320000,'Hà Tĩnh',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-07 08:00:00.000000'),
(140,1,'26 Tháng 3, Phường Thành Sen, Hà Tĩnh','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Khách tự hủy trên ứng dụng trước giờ chơi 3 tiếng, tiền đã trả được hoàn đầy đủ. Sát giờ vui lòng gọi chủ sân.','Sân 5 người','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/272087328). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,18.33336,105.90769,'Sân vận động Hà Tĩnh',11,350000,'Hà Tĩnh',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-07 08:00:00.000000'),
(141,1,'Phố Mã Yên Sơn, Phường Cam Đường, Lào Cai','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Muốn đổi giờ vui lòng gọi chủ sân trước giờ chơi; sân hỗ trợ đổi sang khung còn trống trong tuần.','Sân 7 người','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/548984558). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,22.420995,104.018783,'Sân vận động Cam Đường',11,300000,'Lào Cai',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-07 08:00:00.000000'),
(142,1,'Đường Trần Phú, Phường Chiềng Sinh, Sơn La','Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin',NULL,'Lịch cố định hằng tuần muốn ngừng vui lòng báo chủ sân trước 3 ngày; từng buổi lẻ tự hủy trên ứng dụng trước giờ chơi 3 tiếng.','Sân 5 người','2026-12-07 08:00:00.000000','Địa điểm có thật trên bản đồ OpenStreetMap (https://www.openstreetmap.org/way/1028840349). Giá, khung giờ và tiện ích hiển thị trên SportEvent là dữ liệu demo, chưa được cơ sở xác nhận — nên gọi cơ sở trước khi đến.',NULL,21.280007,103.982482,'Sân vận động tỉnh Sơn La',11,300000,'Sơn La',0,NULL,0,'06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00','football','Bóng đá','APPROVED','Cỏ nhân tạo','2026-12-07 08:00:00.000000');
INSERT INTO `price_rules` (`active`,`created_at`,`days_of_week`,`end_time`,`name`,`percent`,`start_time`,`venue_id`)
SELECT 1,'2026-12-07 08:00:00.000000','1,2,3,4,5','09:00:00','Giờ vàng buổi sáng',-20,'05:00:00',`id` FROM `venues` WHERE `id` BETWEEN 71 AND 142
UNION ALL SELECT 1,'2026-12-07 08:00:00.000000','1,2,3,4,5','16:00:00','Giờ thấp điểm trưa',-15,'09:00:00',`id` FROM `venues` WHERE `id` BETWEEN 71 AND 142
UNION ALL SELECT 1,'2026-12-07 08:00:00.000000','1,2,3,4,5','21:00:00','Cao điểm buổi tối',10,'17:00:00',`id` FROM `venues` WHERE `id` BETWEEN 71 AND 142
UNION ALL SELECT 1,'2026-12-07 08:00:00.000000','6,7',NULL,'Ưu đãi cuối tuần',-10,NULL,`id` FROM `venues` WHERE `id` BETWEEN 71 AND 142;
-- Tọa độ thật của các nhà thi đấu tham khảo và các sân minh họa (đối chiếu OpenStreetMap).
UPDATE `venues` SET `latitude` = 10.79618, `longitude` = 106.68723 WHERE `id` = 1;
UPDATE `venues` SET `latitude` = 10.80152, `longitude` = 106.77861 WHERE `id` = 2;
UPDATE `venues` SET `latitude` = 10.777507, `longitude` = 106.687588 WHERE `id` = 3;
UPDATE `venues` SET `latitude` = 10.76369, `longitude` = 106.64867 WHERE `id` = 4;
UPDATE `venues` SET `latitude` = 10.7728, `longitude` = 106.6934 WHERE `id` = 5;
UPDATE `venues` SET `latitude` = 10.8045, `longitude` = 106.733 WHERE `id` = 6;
UPDATE `venues` SET `latitude` = 10.7374, `longitude` = 106.7238 WHERE `id` = 7;
UPDATE `venues` SET `latitude` = 10.7998, `longitude` = 106.6578 WHERE `id` = 8;
UPDATE `venues` SET `latitude` = 10.8234, `longitude` = 106.732 WHERE `id` = 9;
UPDATE `venues` SET `latitude` = 21.031, `longitude` = 105.7697 WHERE `id` = 12;
UPDATE `venues` SET `latitude` = 21.0336, `longitude` = 105.7913 WHERE `id` = 14;
UPDATE `venues` SET `latitude` = 21.0478, `longitude` = 105.8785 WHERE `id` = 18;
-- Lịch khách đặt được tự xác nhận ngay (chủ sân chỉ hủy khi sân có vấn đề).
UPDATE `bookings` SET `status` = 'CONFIRMED' WHERE `status` = 'PENDING';
-- Sân con của từng sân theo môn (cầu lông 4–6 sân, bóng đá Sân A/B/C, bi-a 6–8 bàn...).
UPDATE `venues` SET `court_names` = CASE `sport_key`
    WHEN 'badminton'  THEN ELT(`id` % 3 + 1, 'Sân 1,Sân 2,Sân 3,Sân 4', 'Sân 1,Sân 2,Sân 3,Sân 4,Sân 5', 'Sân 1,Sân 2,Sân 3,Sân 4,Sân 5,Sân 6')
    WHEN 'pickleball' THEN ELT(`id` % 2 + 1, 'Sân 1,Sân 2,Sân 3', 'Sân 1,Sân 2,Sân 3,Sân 4')
    WHEN 'tennis'     THEN ELT(`id` % 2 + 1, 'Sân 1,Sân 2', 'Sân 1,Sân 2,Sân 3')
    WHEN 'football'   THEN ELT(`id` % 2 + 1, 'Sân A,Sân B', 'Sân A,Sân B,Sân C')
    WHEN 'swimming'   THEN 'Hồ 1'
    WHEN 'billiards'  THEN ELT(`id` % 3 + 1, 'Bàn 1,Bàn 2,Bàn 3,Bàn 4,Bàn 5,Bàn 6', 'Bàn 1,Bàn 2,Bàn 3,Bàn 4,Bàn 5,Bàn 6,Bàn 7', 'Bàn 1,Bàn 2,Bàn 3,Bàn 4,Bàn 5,Bàn 6,Bàn 7,Bàn 8')
    ELSE ELT(`id` % 2 + 1, 'Sân 1', 'Sân 1,Sân 2')
END WHERE `court_names` IS NULL;
-- Chương trình ưu đãi SportEvent: các sân mẫu đều tham gia (nhận voucher, SportEvent bù tiền giảm cho chủ sân).
UPDATE `venues` SET `accepts_platform_vouchers` = TRUE WHERE `accepts_platform_vouchers` IS NULL;
SET SQL_SAFE_UPDATES = @OLD_SQL_SAFE_UPDATES;

COMMIT;

-- Hồ sơ đối tác không còn dùng mã số thuế (chỉ cần tên cơ sở + địa chỉ): bỏ cột cũ sau khi nạp dữ liệu.
ALTER TABLE `users` DROP COLUMN `tax_code`;
ALTER TABLE `role_requests` DROP COLUMN `tax_code`;


-- ============================================================
-- DỮ LIỆU BỔ SUNG (tạo qua API của chính ứng dụng, đúng nghiệp vụ trong code):
-- 2 khách hàng mẫu (mật khẩu Customer@123) kèm voucher chào mừng, sân yêu thích,
-- phiếu nhập kho, đội bóng, kèo ghép từ lịch đặt #219 và người xin vào kèo,
-- trao đổi khiếu nại KN100001, nhật ký quản trị và thông báo phát sinh.
-- ============================================================
REPLACE INTO `users` (`id`, `bank_account_name`, `bank_account_no`, `bank_bin`, `business_address`, `business_name`, `created_at`, `email`, `full_name`, `google_id`, `owner_verification_note`, `owner_verification_status`, `password_hash`, `phone`, `role`, `status`, `updated_at`) VALUES (12,NULL,NULL,NULL,NULL,NULL,'2026-12-18 16:36:02.832839','minh.duc@sportevent.vn','Nguyễn Minh Đức',NULL,NULL,'NOT_SUBMITTED','$2a$10$JxhzzEJY7DbvNZtl.q3En.7d1Z.7a2UsQ//8f6XW2KU1fCgX5bdu2','0914000014','CUSTOMER','ACTIVE','2026-12-18 16:36:02.832839');
REPLACE INTO `users` (`id`, `bank_account_name`, `bank_account_no`, `bank_bin`, `business_address`, `business_name`, `created_at`, `email`, `full_name`, `google_id`, `owner_verification_note`, `owner_verification_status`, `password_hash`, `phone`, `role`, `status`, `updated_at`) VALUES (13,NULL,NULL,NULL,NULL,NULL,'2026-12-18 16:36:03.048313','thu.trang@sportevent.vn','Trần Thu Trang',NULL,NULL,'NOT_SUBMITTED','$2a$10$qaQloN/va2znZT9YYJilQOfnmuwqe81pIhnpSoqsNGlISIwZAqwoW','0915000015','CUSTOMER','ACTIVE','2026-12-18 16:36:03.048313');
REPLACE INTO `user_vouchers` (`id`, `code`, `created_at`, `discount_type`, `discount_value`, `expires_at`, `max_discount`, `min_spend`, `points_spent`, `source`, `status`, `title`, `used_at`, `used_booking_id`, `user_id`) VALUES (2,'HELLO-7RKGZJ','2026-12-18 16:36:02.843536','AMOUNT',30000,'2027-01-17 16:36:02.843536',NULL,150000,0,'WELCOME','AVAILABLE','Quà chào mừng thành viên mới',NULL,NULL,12);
REPLACE INTO `user_vouchers` (`id`, `code`, `created_at`, `discount_type`, `discount_value`, `expires_at`, `max_discount`, `min_spend`, `points_spent`, `source`, `status`, `title`, `used_at`, `used_booking_id`, `user_id`) VALUES (3,'HELLO-PYFV97','2026-12-18 16:36:03.058267','AMOUNT',30000,'2027-01-17 16:36:03.058267',NULL,150000,0,'WELCOME','AVAILABLE','Quà chào mừng thành viên mới',NULL,NULL,13);
REPLACE INTO `bookings` (`id`, `base_price`, `booking_code`, `booking_date`, `cancel_reason`, `checked_in_at`, `court_no`, `created_at`, `customer_email`, `customer_name`, `customer_phone`, `deposit_amount`, `deposit_confirmed_at`, `discount_amount`, `end_time`, `hold_until`, `note`, `paid_amount`, `payment_method`, `payment_status`, `points_earned`, `price_adjust_percent`, `price_rules_note`, `refund_amount`, `refunded_at`, `reminder_sent`, `series_code`, `start_time`, `status`, `time_slot`, `total_price`, `transfer_claimed_at`, `updated_at`, `user_id`, `venue_id`, `voucher_code`, `walk_in`) VALUES (219,660000,'SE-D65DC5BC','2026-12-18',NULL,NULL,1,'2026-12-17 21:02:40.265562','customer@sportevent.vn','Phạm Đình Phùng','0904000004',0,NULL,0,'20:00:00.000000',NULL,'',0,'CASH','PENDING',0,10,'Cao điểm buổi tối +10%',NULL,NULL,1,NULL,'18:30:00.000000','CONFIRMED','18:30 - 20:00',726000,NULL,'2026-12-18 16:34:50.128754',4,36,NULL,0);
REPLACE INTO `payments` (`id`, `amount`, `booking_id`, `created_at`, `payment_method`, `status`, `transaction_code`, `updated_at`, `user_id`) VALUES (211,726000,219,'2026-12-17 21:02:40.290595','CASH','PENDING','TXN-B57012E6','2026-12-17 21:02:40.290595',4);
REPLACE INTO `venue_favorites` (`id`, `created_at`, `user_id`, `venue_id`) VALUES (1,'2026-12-18 16:35:39.723904',4,6);
REPLACE INTO `venue_favorites` (`id`, `created_at`, `user_id`, `venue_id`) VALUES (2,'2026-12-18 16:35:39.770462',4,7);
REPLACE INTO `venue_favorites` (`id`, `created_at`, `user_id`, `venue_id`) VALUES (3,'2026-12-18 16:35:39.798313',4,8);
REPLACE INTO `stock_movements` (`id`, `product_id`, `owner_id`, `type`, `quantity`, `balance_after`, `note`, `actor_name`, `created_at`) VALUES (1,7,2,'IN',48,86,'Nhập hàng đầu tuần','Nguyễn Văn Chủ Sân','2026-12-18 16:35:39.840645');
REPLACE INTO `stock_movements` (`id`, `product_id`, `owner_id`, `type`, `quantity`, `balance_after`, `note`, `actor_name`, `created_at`) VALUES (2,8,2,'IN',24,48,'Nhập hàng đầu tuần','Nguyễn Văn Chủ Sân','2026-12-18 16:35:39.873485');
REPLACE INTO `stock_movements` (`id`, `product_id`, `owner_id`, `type`, `quantity`, `balance_after`, `note`, `actor_name`, `created_at`) VALUES (3,9,2,'IN',20,36,'Nhập hàng đầu tuần','Nguyễn Văn Chủ Sân','2026-12-18 16:35:39.898375');
REPLACE INTO `pickup_games` (`id`, `area`, `booking_id`, `created_at`, `end_time`, `host_id`, `level`, `needed_players`, `note`, `play_date`, `price_per_player`, `province_name`, `sport_key`, `sport_name`, `start_time`, `status`, `updated_at`, `venue_id`) VALUES (1,NULL,219,'2026-12-18 16:35:40.002827','20:00:00.000000',4,'Trung bình',4,'Còn thiếu 4 người chơi giao lưu, chia đều tiền sân','2026-12-18',50000,'Hà Nội','football','Bóng đá','18:30:00.000000','OPEN','2026-12-18 16:35:40.002827',36);
REPLACE INTO `pickup_members` (`id`, `created_at`, `decided_at`, `game_id`, `message`, `players`, `status`, `user_id`) VALUES (1,'2026-12-18 16:36:02.898260','2026-12-18 16:36:03.308527',1,'Cho mình xin 1 suất, mình đá cánh',1,'ACCEPTED',12);
REPLACE INTO `pickup_members` (`id`, `created_at`, `decided_at`, `game_id`, `message`, `players`, `status`, `user_id`) VALUES (2,'2026-12-18 16:36:03.088473',NULL,1,'Nhóm mình 2 người, trình độ trung bình',2,'PENDING',13);
REPLACE INTO `complaint_messages` (`id`, `author_id`, `complaint_id`, `content`, `created_at`, `side`) VALUES (1,4,1,'Em gửi thêm thông tin: đèn sân bật trễ khoảng 15 phút so với giờ bắt đầu, em có ảnh chụp tại sân.','2026-12-18 16:35:40.109890','REPORTER');
REPLACE INTO `complaint_messages` (`id`, `author_id`, `complaint_id`, `content`, `created_at`, `side`) VALUES (2,1,1,'Quản trị viên đã tiếp nhận và đang liên hệ chủ sân để xác minh.','2026-12-18 16:35:40.168385','ADMIN');
REPLACE INTO `activity_logs` (`id`, `action`, `actor_id`, `created_at`, `detail`, `log_type`) VALUES (1,'COMPLAINT_IN_PROGRESS',1,'2026-12-18 16:35:40.230597','KN100001 · SE-OWN0004 · Shuttle House Tân Bình · Đang xác minh với chủ sân','ADMIN');
REPLACE INTO `teams` (`id`, `captain_id`, `captain_name`, `created_at`, `description`, `member_count`, `name`, `phone`, `sport`) VALUES (2,4,'Phạm Đình Phùng','2026-12-18 16:35:39.948485','Đội bóng đá phong trào của sinh viên K23',10,'FC Nguyễn Trãi','0904000004','Bóng đá');
REPLACE INTO `products` (`id`, `active`, `brand`, `category`, `created_at`, `description`, `fulfillment_type`, `image_url`, `name`, `owner_id`, `price`, `stock_quantity`, `updated_at`, `venue_id`) VALUES (7,1,'Quầy sân','Nước uống','2026-12-06 16:45:55.081249','Nước suối 500ml, ướp lạnh.','ON_SITE','https://images.unsplash.com/photo-1548839140-29a749e1cf4d?auto=format&fit=crop&w=700&q=80','Nước suối tại sân',2,10000,86,'2026-12-18 16:35:39.832094',6);
REPLACE INTO `products` (`id`, `active`, `brand`, `category`, `created_at`, `description`, `fulfillment_type`, `image_url`, `name`, `owner_id`, `price`, `stock_quantity`, `updated_at`, `venue_id`) VALUES (8,1,'Quầy sân','Nước uống','2026-12-06 16:45:55.081249','Bù nước nhanh sau buổi tập.','ON_SITE','https://images.unsplash.com/photo-1622483767028-3f66f32aef97?auto=format&fit=crop&w=700&q=80','Nước điện giải',2,18000,48,'2026-12-18 16:35:39.869491',6);
REPLACE INTO `products` (`id`, `active`, `brand`, `category`, `created_at`, `description`, `fulfillment_type`, `image_url`, `name`, `owner_id`, `price`, `stock_quantity`, `updated_at`, `venue_id`) VALUES (9,1,'Quầy sân','Đồ ăn','2026-12-06 16:45:55.081249','Bữa nhẹ tiện lợi trước hoặc sau trận.','ON_SITE','https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=700&q=80','Bánh mì sandwich',2,30000,36,'2026-12-18 16:35:39.898375',6);
REPLACE INTO `complaints` (`id`, `code`, `content`, `created_at`, `handled_at`, `reporter_id`, `resolution`, `responsible_id`, `status`, `subject`, `target_id`, `target_label`, `target_type`) VALUES (1,'KN100001','Đội tôi đến đúng giờ nhưng sân chưa bật đèn, phải chờ 15 phút mới đá được. Mong được bù giờ hoặc giảm giá.','2026-12-06 16:45:55.880366','2026-12-18 16:35:40.218763',4,'Đang xác minh với chủ sân',2,'IN_PROGRESS','Đèn sân bật trễ 15 phút',5,'SE-OWN0004 · Shuttle House Tân Bình','BOOKING');
REPLACE INTO `user_notifications` (`id`, `created_at`, `message`, `is_read`, `title`, `type`, `user_id`) VALUES (16,'2026-12-18 16:34:50.088619','Lịch 18:30 - 20:00 hôm 18/12 tại Sân Giáp Nhất. Nhớ đến sớm 10 phút nhé!',_binary '\0','Sắp đến giờ chơi ⏰','BOOKING',4);
REPLACE INTO `user_notifications` (`id`, `created_at`, `message`, `is_read`, `title`, `type`, `user_id`) VALUES (17,'2026-12-18 16:35:40.121443','Người khiếu nại: Em gửi thêm thông tin: đèn sân bật trễ khoảng 15 phút so với giờ bắt đầu, em có ảnh chụp tại sân.',_binary '\0','Tin nhắn mới về khiếu nại KN100001','COMPLAINT',1);
REPLACE INTO `user_notifications` (`id`, `created_at`, `message`, `is_read`, `title`, `type`, `user_id`) VALUES (18,'2026-12-18 16:35:40.125880','Người phản ánh: Em gửi thêm thông tin: đèn sân bật trễ khoảng 15 phút so với giờ bắt đầu, em có ảnh chụp tại sân.',_binary '\0','Tin nhắn mới về khiếu nại KN100001','COMPLAINT',2);
REPLACE INTO `user_notifications` (`id`, `created_at`, `message`, `is_read`, `title`, `type`, `user_id`) VALUES (19,'2026-12-18 16:35:40.172938','Quản trị viên: Quản trị viên đã tiếp nhận và đang liên hệ chủ sân để xác minh.',_binary '\0','Tin nhắn mới về khiếu nại KN100001','COMPLAINT',4);
REPLACE INTO `user_notifications` (`id`, `created_at`, `message`, `is_read`, `title`, `type`, `user_id`) VALUES (20,'2026-12-18 16:35:40.178173','Quản trị viên: Quản trị viên đã tiếp nhận và đang liên hệ chủ sân để xác minh.',_binary '\0','Tin nhắn mới về khiếu nại KN100001','COMPLAINT',2);
REPLACE INTO `user_notifications` (`id`, `created_at`, `message`, `is_read`, `title`, `type`, `user_id`) VALUES (21,'2026-12-18 16:35:40.228489','Đang xác minh với chủ sân',_binary '\0','Khiếu nại KN100001 đang được xử lý','COMPLAINT',4);
REPLACE INTO `user_notifications` (`id`, `created_at`, `message`, `is_read`, `title`, `type`, `user_id`) VALUES (22,'2026-12-18 16:36:02.850313','Giảm 30.000đ cho lịch đặt sân đầu tiên từ 150.000đ. Mã: HELLO-7RKGZJ (hạn 30 ngày).',_binary '\0','Bạn có voucher chào mừng 🎁','PROMOTION',12);
REPLACE INTO `user_notifications` (`id`, `created_at`, `message`, `is_read`, `title`, `type`, `user_id`) VALUES (23,'2026-12-18 16:36:02.902824','Nguyễn Minh Đức muốn vào kèo ngày 18/12 lúc 18:30: \"Cho mình xin 1 suất, mình đá cánh\". Duyệt trong mục Ghép kèo.',_binary '\0','Có người xin vào kèo','PICKUP',4);
REPLACE INTO `user_notifications` (`id`, `created_at`, `message`, `is_read`, `title`, `type`, `user_id`) VALUES (24,'2026-12-18 16:36:03.060939','Giảm 30.000đ cho lịch đặt sân đầu tiên từ 150.000đ. Mã: HELLO-PYFV97 (hạn 30 ngày).',_binary '\0','Bạn có voucher chào mừng 🎁','PROMOTION',13);
REPLACE INTO `user_notifications` (`id`, `created_at`, `message`, `is_read`, `title`, `type`, `user_id`) VALUES (25,'2026-12-18 16:36:03.088473','Trần Thu Trang (+1 người) muốn vào kèo ngày 18/12 lúc 18:30: \"Nhóm mình 2 người, trình độ trung bình\". Duyệt trong mục Ghép kèo.',_binary '\0','Có người xin vào kèo','PICKUP',4);
REPLACE INTO `user_notifications` (`id`, `created_at`, `message`, `is_read`, `title`, `type`, `user_id`) VALUES (26,'2026-12-18 16:36:03.313768','Bạn đã vào kèo tại Sân Giáp Nhất 18:30 ngày 18/12. Liên hệ chủ kèo Phạm Đình Phùng — 0904000004.',_binary '\0','Chủ kèo đã nhận bạn 🎉','PICKUP',12);

-- ============================================================
-- KHÓA NGOẠI (FOREIGN KEY) theo đúng các cột liên kết mà ứng dụng ghi
-- ON DELETE RESTRICT: không cho xóa bản ghi cha khi còn bản ghi con.
-- Riêng matches.team1_id/team2_id: ON DELETE SET NULL vì trận đấu đã lưu tên đội.
-- ============================================================
-- activity_logs.actor_id không có khóa ngoại: một số thao tác quản trị ghi actor_id = 0 (hệ thống).
ALTER TABLE `ai_logs` ADD CONSTRAINT `fk_ai_logs_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `activity_logs` ADD CONSTRAINT `fk_activity_logs_booking_id` FOREIGN KEY (`booking_id`) REFERENCES `bookings` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `bookings` ADD CONSTRAINT `fk_bookings_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `bookings` ADD CONSTRAINT `fk_bookings_venue_id` FOREIGN KEY (`venue_id`) REFERENCES `venues` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `complaint_messages` ADD CONSTRAINT `fk_complaint_messages_author_id` FOREIGN KEY (`author_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `complaint_messages` ADD CONSTRAINT `fk_complaint_messages_complaint_id` FOREIGN KEY (`complaint_id`) REFERENCES `complaints` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `complaints` ADD CONSTRAINT `fk_complaints_reporter_id` FOREIGN KEY (`reporter_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `complaints` ADD CONSTRAINT `fk_complaints_responsible_id` FOREIGN KEY (`responsible_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `matches` ADD CONSTRAINT `fk_matches_team1_id` FOREIGN KEY (`team1_id`) REFERENCES `teams` (`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `matches` ADD CONSTRAINT `fk_matches_team2_id` FOREIGN KEY (`team2_id`) REFERENCES `teams` (`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `matches` ADD CONSTRAINT `fk_matches_tournament_id` FOREIGN KEY (`tournament_id`) REFERENCES `tournaments` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `payments` ADD CONSTRAINT `fk_payments_booking_id` FOREIGN KEY (`booking_id`) REFERENCES `bookings` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `payments` ADD CONSTRAINT `fk_payments_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `pickup_games` ADD CONSTRAINT `fk_pickup_games_booking_id` FOREIGN KEY (`booking_id`) REFERENCES `bookings` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `pickup_games` ADD CONSTRAINT `fk_pickup_games_host_id` FOREIGN KEY (`host_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `pickup_games` ADD CONSTRAINT `fk_pickup_games_venue_id` FOREIGN KEY (`venue_id`) REFERENCES `venues` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `pickup_members` ADD CONSTRAINT `fk_pickup_members_game_id` FOREIGN KEY (`game_id`) REFERENCES `pickup_games` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `pickup_members` ADD CONSTRAINT `fk_pickup_members_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `point_transactions` ADD CONSTRAINT `fk_point_transactions_booking_id` FOREIGN KEY (`booking_id`) REFERENCES `bookings` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `point_transactions` ADD CONSTRAINT `fk_point_transactions_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `point_transactions` ADD CONSTRAINT `fk_point_transactions_voucher_id` FOREIGN KEY (`voucher_id`) REFERENCES `user_vouchers` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `price_rules` ADD CONSTRAINT `fk_price_rules_venue_id` FOREIGN KEY (`venue_id`) REFERENCES `venues` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `products` ADD CONSTRAINT `fk_products_owner_id` FOREIGN KEY (`owner_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `products` ADD CONSTRAINT `fk_products_venue_id` FOREIGN KEY (`venue_id`) REFERENCES `venues` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `role_requests` ADD CONSTRAINT `fk_role_requests_reviewed_by` FOREIGN KEY (`reviewed_by`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `role_requests` ADD CONSTRAINT `fk_role_requests_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `shop_orders` ADD CONSTRAINT `fk_shop_orders_booking_id` FOREIGN KEY (`booking_id`) REFERENCES `bookings` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `shop_orders` ADD CONSTRAINT `fk_shop_orders_product_id` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `shop_orders` ADD CONSTRAINT `fk_shop_orders_served_booking_id` FOREIGN KEY (`served_booking_id`) REFERENCES `bookings` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `shop_orders` ADD CONSTRAINT `fk_shop_orders_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `shop_orders` ADD CONSTRAINT `fk_shop_orders_venue_id` FOREIGN KEY (`venue_id`) REFERENCES `venues` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `stock_movements` ADD CONSTRAINT `fk_stock_movements_owner_id` FOREIGN KEY (`owner_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `stock_movements` ADD CONSTRAINT `fk_stock_movements_product_id` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `teams` ADD CONSTRAINT `fk_teams_captain_id` FOREIGN KEY (`captain_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `tournament_registrations` ADD CONSTRAINT `fk_tournament_registrations_tournament_id` FOREIGN KEY (`tournament_id`) REFERENCES `tournaments` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `tournament_registrations` ADD CONSTRAINT `fk_tournament_registrations_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `tournaments` ADD CONSTRAINT `fk_tournaments_organizer_id` FOREIGN KEY (`organizer_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `user_notifications` ADD CONSTRAINT `fk_user_notifications_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `user_tokens` ADD CONSTRAINT `fk_user_tokens_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `user_vouchers` ADD CONSTRAINT `fk_user_vouchers_used_booking_id` FOREIGN KEY (`used_booking_id`) REFERENCES `bookings` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `user_vouchers` ADD CONSTRAINT `fk_user_vouchers_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `venue_blocks` ADD CONSTRAINT `fk_venue_blocks_venue_id` FOREIGN KEY (`venue_id`) REFERENCES `venues` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `venue_favorites` ADD CONSTRAINT `fk_venue_favorites_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `venue_favorites` ADD CONSTRAINT `fk_venue_favorites_venue_id` FOREIGN KEY (`venue_id`) REFERENCES `venues` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `venue_rental_requests` ADD CONSTRAINT `fk_venue_rental_requests_booking_id` FOREIGN KEY (`booking_id`) REFERENCES `bookings` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `venue_rental_requests` ADD CONSTRAINT `fk_venue_rental_requests_organizer_id` FOREIGN KEY (`organizer_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `venue_rental_requests` ADD CONSTRAINT `fk_venue_rental_requests_tournament_id` FOREIGN KEY (`tournament_id`) REFERENCES `tournaments` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `venue_rental_requests` ADD CONSTRAINT `fk_venue_rental_requests_venue_id` FOREIGN KEY (`venue_id`) REFERENCES `venues` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `venue_reviews` ADD CONSTRAINT `fk_venue_reviews_booking_id` FOREIGN KEY (`booking_id`) REFERENCES `bookings` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `venue_reviews` ADD CONSTRAINT `fk_venue_reviews_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `venue_reviews` ADD CONSTRAINT `fk_venue_reviews_venue_id` FOREIGN KEY (`venue_id`) REFERENCES `venues` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `venues` ADD CONSTRAINT `fk_venues_owner_id` FOREIGN KEY (`owner_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `monthly_settlements` ADD CONSTRAINT `fk_monthly_settlements_owner_id` FOREIGN KEY (`owner_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `user_vouchers` ADD CONSTRAINT `fk_user_vouchers_campaign_id` FOREIGN KEY (`campaign_id`) REFERENCES `voucher_campaigns` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

SET FOREIGN_KEY_CHECKS = @OLD_FOREIGN_KEY_CHECKS;
SET UNIQUE_CHECKS = @OLD_UNIQUE_CHECKS;
SET SQL_MODE = @OLD_SQL_MODE;

-- ----------------------------------------------------------------------------
-- KIỂM TRA: số dòng mỗi bảng sau khi nạp
-- ----------------------------------------------------------------------------
SELECT 'users' AS bang, COUNT(*) AS so_dong FROM `users`
UNION ALL SELECT 'user_tokens' AS bang, COUNT(*) AS so_dong FROM `user_tokens`
UNION ALL SELECT 'role_requests' AS bang, COUNT(*) AS so_dong FROM `role_requests`
UNION ALL SELECT 'sports' AS bang, COUNT(*) AS so_dong FROM `sports`
UNION ALL SELECT 'venues' AS bang, COUNT(*) AS so_dong FROM `venues`
UNION ALL SELECT 'price_rules' AS bang, COUNT(*) AS so_dong FROM `price_rules`
UNION ALL SELECT 'venue_blocks' AS bang, COUNT(*) AS so_dong FROM `venue_blocks`
UNION ALL SELECT 'venue_favorites' AS bang, COUNT(*) AS so_dong FROM `venue_favorites`
UNION ALL SELECT 'venue_reviews' AS bang, COUNT(*) AS so_dong FROM `venue_reviews`
UNION ALL SELECT 'venue_rental_requests' AS bang, COUNT(*) AS so_dong FROM `venue_rental_requests`
UNION ALL SELECT 'bookings' AS bang, COUNT(*) AS so_dong FROM `bookings`
UNION ALL SELECT 'payments' AS bang, COUNT(*) AS so_dong FROM `payments`
UNION ALL SELECT 'point_transactions' AS bang, COUNT(*) AS so_dong FROM `point_transactions`
UNION ALL SELECT 'user_vouchers' AS bang, COUNT(*) AS so_dong FROM `user_vouchers`
UNION ALL SELECT 'tournaments' AS bang, COUNT(*) AS so_dong FROM `tournaments`
UNION ALL SELECT 'tournament_registrations' AS bang, COUNT(*) AS so_dong FROM `tournament_registrations`
UNION ALL SELECT 'teams' AS bang, COUNT(*) AS so_dong FROM `teams`
UNION ALL SELECT 'matches' AS bang, COUNT(*) AS so_dong FROM `matches`
UNION ALL SELECT 'products' AS bang, COUNT(*) AS so_dong FROM `products`
UNION ALL SELECT 'shop_orders' AS bang, COUNT(*) AS so_dong FROM `shop_orders`
UNION ALL SELECT 'user_notifications' AS bang, COUNT(*) AS so_dong FROM `user_notifications`
UNION ALL SELECT 'complaints' AS bang, COUNT(*) AS so_dong FROM `complaints`
UNION ALL SELECT 'news_articles' AS bang, COUNT(*) AS so_dong FROM `news_articles`
UNION ALL SELECT 'activity_logs' AS bang, COUNT(*) AS so_dong FROM `activity_logs`
UNION ALL SELECT 'ai_logs' AS bang, COUNT(*) AS so_dong FROM `ai_logs`
UNION ALL SELECT 'media_images' AS bang, COUNT(*) AS so_dong FROM `media_images`
UNION ALL SELECT 'pickup_games' AS bang, COUNT(*) AS so_dong FROM `pickup_games`
UNION ALL SELECT 'pickup_members' AS bang, COUNT(*) AS so_dong FROM `pickup_members`
UNION ALL SELECT 'complaint_messages' AS bang, COUNT(*) AS so_dong FROM `complaint_messages`
UNION ALL SELECT 'stock_movements' AS bang, COUNT(*) AS so_dong FROM `stock_movements`;
