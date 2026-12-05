-- ============================================================================
-- CƠ SỞ DỮ LIỆU HỆ THỐNG ĐẶT SÂN VÀ QUẢN LÝ GIẢI ĐẤU THỂ THAO SPORTEVENT 083
-- Hệ quản trị CSDL: MySQL 8.0+ (UTF8MB4)
-- ============================================================================

CREATE DATABASE IF NOT EXISTS datn_sport_event_083
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE datn_sport_event_083;

-- 1. Bảng người dùng (users)
CREATE TABLE IF NOT EXISTS users (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL,
    phone VARCHAR(20) NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'CUSTOMER',
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    business_name VARCHAR(150) NULL,
    business_address VARCHAR(255) NULL,
    tax_code VARCHAR(30) NULL,
    owner_verification_status VARCHAR(30) NOT NULL DEFAULT 'NOT_SUBMITTED',
    owner_verification_note VARCHAR(500) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT uk_users_email UNIQUE (email),
    CONSTRAINT uk_users_phone UNIQUE (phone)
);

-- 2. Bảng token đăng nhập (user_tokens)
CREATE TABLE IF NOT EXISTS user_tokens (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    token VARCHAR(255) NOT NULL UNIQUE,
    expiry_date DATETIME NOT NULL,
    is_revoked BOOLEAN NOT NULL DEFAULT FALSE,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_user_tokens_user_id (user_id)
);

-- 3. Bảng môn thể thao (sports)
CREATE TABLE IF NOT EXISTS sports (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    description TEXT NULL
);

-- 4. Bảng cơ sở sân thể thao (venues)
CREATE TABLE IF NOT EXISTS venues (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    address VARCHAR(255) NOT NULL,
    province_name VARCHAR(100) NULL,
    sport_name VARCHAR(100) NULL DEFAULT 'Bóng đá',
    sport_key VARCHAR(50) NULL DEFAULT 'football',
    description TEXT NULL,
    price_per_hour DOUBLE NOT NULL,
    latitude DOUBLE NULL,
    longitude DOUBLE NULL,
    image_url VARCHAR(500) NULL,
    rating DOUBLE NULL DEFAULT 0,
    review_count INT NULL DEFAULT 0,
    badge VARCHAR(50) NULL,
    time_slots VARCHAR(500) NULL,
    owner_id BIGINT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    active BOOLEAN NOT NULL DEFAULT TRUE,
    rejection_reason VARCHAR(500) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 4a. Sân người dùng yêu thích và đánh giá đã xác thực theo lịch hoàn tất.
CREATE TABLE IF NOT EXISTS venue_favorites (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    venue_id BIGINT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_venue_favorite_user_venue UNIQUE (user_id, venue_id),
    INDEX idx_venue_favorites_user (user_id, created_at)
);

CREATE TABLE IF NOT EXISTS venue_reviews (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    venue_id BIGINT NOT NULL,
    booking_id BIGINT NOT NULL UNIQUE,
    rating INT NOT NULL,
    comment VARCHAR(1000) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_venue_reviews_venue_created (venue_id, created_at)
);

-- Các điểm 4.8 được gán mặc định ở bản cũ là dữ liệu mẫu, không phải đánh giá khách.
UPDATE venues SET rating = 0 WHERE review_count = 0;

-- 5. Bảng đặt sân (bookings)
CREATE TABLE IF NOT EXISTS bookings (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    booking_code VARCHAR(30) UNIQUE,
    user_id BIGINT NOT NULL,
    venue_id BIGINT NOT NULL,
    booking_date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    time_slot VARCHAR(50) NULL,
    customer_name VARCHAR(120) NULL,
    customer_phone VARCHAR(25) NULL,
    customer_email VARCHAR(150) NULL,
    note VARCHAR(500) NULL,
    total_price DOUBLE NOT NULL,
    payment_method VARCHAR(30) NOT NULL DEFAULT 'CASH',
    payment_status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 6. Bảng thanh toán (payments)
CREATE TABLE IF NOT EXISTS payments (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    booking_id BIGINT NULL,
    amount DOUBLE NOT NULL,
    payment_method VARCHAR(30) NOT NULL DEFAULT 'CASH',
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    transaction_code VARCHAR(100) UNIQUE,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 7. Bảng giải đấu (tournaments)
CREATE TABLE IF NOT EXISTS tournaments (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    sport VARCHAR(100) NULL DEFAULT 'Bóng đá',
    location VARCHAR(255) NULL,
    fee DOUBLE NULL DEFAULT 0,
    categories VARCHAR(500) NULL,
    description TEXT NULL,
    rules TEXT NULL,
    prizes TEXT NULL,
    image_url VARCHAR(500) NULL,
    organizer_id BIGINT NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    max_teams INT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    rejection_reason VARCHAR(500) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 8. Bảng đăng ký giải đấu (tournament_registrations)
CREATE TABLE IF NOT EXISTS tournament_registrations (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    reg_code VARCHAR(30) NOT NULL UNIQUE,
    tournament_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    team_name VARCHAR(150) NOT NULL,
    captain_name VARCHAR(120) NOT NULL,
    phone VARCHAR(25) NOT NULL,
    email VARCHAR(150) NULL,
    category VARCHAR(150) NULL,
    payment_method VARCHAR(30) NOT NULL DEFAULT 'CASH',
    payment_status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    fee DOUBLE NULL DEFAULT 0,
    note VARCHAR(500) NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    rejection_reason VARCHAR(500) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 9. Bảng đội thể thao (teams)
CREATE TABLE IF NOT EXISTS teams (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    sport VARCHAR(100) NULL DEFAULT 'Bóng đá',
    captain_name VARCHAR(120) NULL,
    phone VARCHAR(25) NULL,
    member_count INT NULL DEFAULT 1,
    description TEXT NULL,
    captain_id BIGINT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 10. Bảng trận đấu (matches)
CREATE TABLE IF NOT EXISTS matches (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tournament_id BIGINT NULL,
    round_name VARCHAR(100) NULL,
    team1_id BIGINT NULL,
    team2_id BIGINT NULL,
    team1_name VARCHAR(150) NULL,
    team2_name VARCHAR(150) NULL,
    team1_score INT NULL,
    team2_score INT NULL,
    match_time DATETIME NOT NULL,
    location VARCHAR(255) NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'SCHEDULED'
);

-- 11. Bảng sản phẩm cửa hàng (products)
CREATE TABLE IF NOT EXISTS products (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    category VARCHAR(80) NULL,
    brand VARCHAR(80) NULL,
    description TEXT NULL,
    price DOUBLE NOT NULL,
    stock_quantity INT NOT NULL,
    image_url VARCHAR(500) NULL,
    owner_id BIGINT NULL,
    venue_id BIGINT NULL,
    fulfillment_type VARCHAR(20) NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 12. Bảng đơn hàng cửa hàng (shop_orders)
CREATE TABLE IF NOT EXISTS shop_orders (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    order_code VARCHAR(30) UNIQUE,
    user_id BIGINT NOT NULL,
    product_id BIGINT NULL,
    booking_id BIGINT NULL,
    fulfillment_type VARCHAR(20) NOT NULL DEFAULT 'DELIVERY',
    venue_id BIGINT NULL,
    venue_name VARCHAR(150) NULL,
    product_name VARCHAR(150) NULL,
    quantity INT NULL DEFAULT 1,
    unit_price DOUBLE NULL DEFAULT 0,
    total_amount DOUBLE NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    shipping_address VARCHAR(255) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    payment_method VARCHAR(30) NOT NULL DEFAULT 'CASH',
    payment_status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS user_notifications (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    title VARCHAR(120) NOT NULL,
    message VARCHAR(500) NOT NULL,
    type VARCHAR(30) NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_notifications_user_created (user_id, created_at)
);

-- 13. Bảng tin tức thể thao (news_articles)
CREATE TABLE IF NOT EXISTS news_articles (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    category VARCHAR(40) NOT NULL DEFAULT 'COMMUNITY',
    summary VARCHAR(500) NULL,
    content TEXT NOT NULL,
    author VARCHAR(100) NULL,
    image_url VARCHAR(500) NULL,
    published_date DATE NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 14. Bảng nhật ký AI & nhật ký Admin (ai_logs, admin_logs)
CREATE TABLE IF NOT EXISTS ai_logs (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NULL,
    prompt TEXT NOT NULL,
    response TEXT NOT NULL,
    created_at DATETIME NOT NULL,
    updated_at DATETIME NOT NULL
);

CREATE TABLE IF NOT EXISTS admin_logs (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    admin_id BIGINT NOT NULL,
    action VARCHAR(255) NOT NULL,
    description VARCHAR(500) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
