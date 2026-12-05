-- SportEvent083: dữ liệu kiểm thử MySQL Workbench.
-- Chỉ chạy sau database/datn_sport_event_083.sql và sau khi app tạo tài khoản demo.
-- Tất cả sân, giá, mặt hàng, đơn và đánh giá bên dưới đều là dữ liệu giả lập.
-- Có thể chạy lại: các dòng DEMO đã có sẽ không bị nhân đôi hoặc ghi đè.

USE datn_sport_event_083;

SET @demo_owner_id := (SELECT id FROM users WHERE email = 'owner@sportevent.vn' LIMIT 1);
SET @demo_customer_id := (SELECT id FROM users WHERE email = 'customer@sportevent.vn' LIMIT 1);

-- Kiểm tra kết quả này trước khi chạy tiếp: cả hai tài khoản cần hiện OK.
SELECT
    IF(@demo_owner_id IS NULL, 'THIẾU owner@sportevent.vn', 'OK: đã có tài khoản chủ sân') AS owner_check,
    IF(@demo_customer_id IS NULL, 'THIẾU customer@sportevent.vn', 'OK: đã có tài khoản khách hàng') AS customer_check;

START TRANSACTION;

INSERT INTO sports (name, description)
SELECT 'Cầu lông', 'Danh mục demo để thử tìm sân cầu lông.' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sports WHERE name = 'Cầu lông');

INSERT INTO sports (name, description)
SELECT 'Pickleball', 'Danh mục demo để thử tìm sân pickleball.' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sports WHERE name = 'Pickleball');

-- Hai sân mẫu đã duyệt để khách có thể tìm thấy và đặt thử.
INSERT INTO venues (
    name, address, province_name, sport_name, sport_key, description,
    price_per_hour, latitude, longitude, image_url, rating, review_count,
    badge, time_slots, owner_id, status, active
)
SELECT
    'DEMO | Sân cầu lông SportEvent',
    'Địa chỉ giả lập — chỉ dùng kiểm thử, không dùng chỉ đường',
    'TP. Hồ Chí Minh', 'Cầu lông', 'badminton',
    'Sân và giá mẫu để kiểm thử lọc sân, lịch đặt, thanh toán và đánh giá.',
    180000, NULL, NULL,
    'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=900&q=80',
    0, 0, 'DỮ LIỆU DEMO', '06:00-23:00', u.id, 'APPROVED', TRUE
FROM users u
WHERE u.email = 'owner@sportevent.vn'
  AND NOT EXISTS (SELECT 1 FROM venues WHERE name = 'DEMO | Sân cầu lông SportEvent');

INSERT INTO venues (
    name, address, province_name, sport_name, sport_key, description,
    price_per_hour, latitude, longitude, image_url, rating, review_count,
    badge, time_slots, owner_id, status, active
)
SELECT
    'DEMO | Sân pickleball SportEvent',
    'Địa chỉ giả lập — chỉ dùng kiểm thử, không dùng chỉ đường',
    'TP. Hồ Chí Minh', 'Pickleball', 'pickleball',
    'Sân và giá mẫu để kiểm thử đặt sân nhiều môn thể thao.',
    250000, NULL, NULL,
    'https://images.unsplash.com/photo-1622279457486-62dcc4a431d6?auto=format&fit=crop&w=900&q=80',
    0, 0, 'DỮ LIỆU DEMO', '06:00-23:00', u.id, 'APPROVED', TRUE
FROM users u
WHERE u.email = 'owner@sportevent.vn'
  AND NOT EXISTS (SELECT 1 FROM venues WHERE name = 'DEMO | Sân pickleball SportEvent');

SET @demo_badminton_venue_id := (SELECT id FROM venues WHERE name = 'DEMO | Sân cầu lông SportEvent' LIMIT 1);
SET @demo_pickleball_venue_id := (SELECT id FROM venues WHERE name = 'DEMO | Sân pickleball SportEvent' LIMIT 1);

-- Đồ uống nhận tại sân (ON_SITE) và dụng cụ giao về nhà (DELIVERY).
INSERT INTO products (name, category, brand, description, price, stock_quantity, image_url, owner_id, venue_id, fulfillment_type, active)
SELECT 'DEMO | Nước suối 500ml', 'Đồ ăn & nước uống', 'SportEvent DEMO', 'Sản phẩm mẫu, nhận tại quầy sân.', 10000, 80, NULL, u.id, v.id, 'ON_SITE', TRUE
FROM users u JOIN venues v ON v.id = @demo_badminton_venue_id
WHERE u.email = 'owner@sportevent.vn'
  AND NOT EXISTS (SELECT 1 FROM products WHERE name = 'DEMO | Nước suối 500ml' AND venue_id = v.id);

INSERT INTO products (name, category, brand, description, price, stock_quantity, image_url, owner_id, venue_id, fulfillment_type, active)
SELECT 'DEMO | Trà chanh', 'Đồ ăn & nước uống', 'SportEvent DEMO', 'Sản phẩm mẫu, nhận tại quầy sân.', 18000, 40, NULL, u.id, v.id, 'ON_SITE', TRUE
FROM users u JOIN venues v ON v.id = @demo_badminton_venue_id
WHERE u.email = 'owner@sportevent.vn'
  AND NOT EXISTS (SELECT 1 FROM products WHERE name = 'DEMO | Trà chanh' AND venue_id = v.id);

INSERT INTO products (name, category, brand, description, price, stock_quantity, image_url, owner_id, venue_id, fulfillment_type, active)
SELECT 'DEMO | Ống cầu lông 12 quả', 'Dụng cụ thể thao', 'SportEvent DEMO', 'Sản phẩm mẫu, thử quy trình giao hàng.', 180000, 20, NULL, u.id, v.id, 'DELIVERY', TRUE
FROM users u JOIN venues v ON v.id = @demo_badminton_venue_id
WHERE u.email = 'owner@sportevent.vn'
  AND NOT EXISTS (SELECT 1 FROM products WHERE name = 'DEMO | Ống cầu lông 12 quả' AND venue_id = v.id);

INSERT INTO products (name, category, brand, description, price, stock_quantity, image_url, owner_id, venue_id, fulfillment_type, active)
SELECT 'DEMO | Bóng pickleball bộ 3 quả', 'Dụng cụ thể thao', 'SportEvent DEMO', 'Sản phẩm mẫu, thử quy trình giao hàng.', 95000, 25, NULL, u.id, v.id, 'DELIVERY', TRUE
FROM users u JOIN venues v ON v.id = @demo_pickleball_venue_id
WHERE u.email = 'owner@sportevent.vn'
  AND NOT EXISTS (SELECT 1 FROM products WHERE name = 'DEMO | Bóng pickleball bộ 3 quả' AND venue_id = v.id);

-- Một lịch sắp tới đang chờ thanh toán và một lịch đã hoàn tất/đã thanh toán.
INSERT INTO bookings (
    booking_code, user_id, venue_id, booking_date, start_time, end_time, time_slot,
    customer_name, customer_phone, customer_email, note, total_price,
    payment_method, payment_status, status
)
SELECT
    'DEMO-BK-UPCOMING-01', c.id, v.id, DATE_ADD(CURDATE(), INTERVAL 3 DAY),
    '18:00:00', '19:30:00', '18:00-19:30', c.full_name, c.phone, c.email,
    'Lịch demo để thử xác nhận đặt sân và thông báo.', 270000, 'CASH', 'PENDING', 'PENDING'
FROM users c JOIN venues v ON v.id = @demo_badminton_venue_id
WHERE c.email = 'customer@sportevent.vn'
  AND NOT EXISTS (SELECT 1 FROM bookings WHERE booking_code = 'DEMO-BK-UPCOMING-01');

INSERT INTO bookings (
    booking_code, user_id, venue_id, booking_date, start_time, end_time, time_slot,
    customer_name, customer_phone, customer_email, note, total_price,
    payment_method, payment_status, status
)
SELECT
    'DEMO-BK-COMPLETED-01', c.id, v.id, DATE_SUB(CURDATE(), INTERVAL 7 DAY),
    '19:00:00', '20:30:00', '19:00-20:30', c.full_name, c.phone, c.email,
    'Lịch demo đã hoàn thành để thử viết đánh giá sân.', 270000, 'VNPAY', 'SUCCESS', 'COMPLETED'
FROM users c JOIN venues v ON v.id = @demo_badminton_venue_id
WHERE c.email = 'customer@sportevent.vn'
  AND NOT EXISTS (SELECT 1 FROM bookings WHERE booking_code = 'DEMO-BK-COMPLETED-01');

INSERT INTO payments (user_id, booking_id, amount, payment_method, status, transaction_code)
SELECT b.user_id, b.id, b.total_price, b.payment_method, b.payment_status, 'DEMO-PAY-UPCOMING-01'
FROM bookings b
WHERE b.booking_code = 'DEMO-BK-UPCOMING-01'
  AND NOT EXISTS (SELECT 1 FROM payments WHERE transaction_code = 'DEMO-PAY-UPCOMING-01');

INSERT INTO payments (user_id, booking_id, amount, payment_method, status, transaction_code)
SELECT b.user_id, b.id, b.total_price, b.payment_method, b.payment_status, 'DEMO-PAY-COMPLETED-01'
FROM bookings b
WHERE b.booking_code = 'DEMO-BK-COMPLETED-01'
  AND NOT EXISTS (SELECT 1 FROM payments WHERE transaction_code = 'DEMO-PAY-COMPLETED-01');

-- Chỉ lịch demo hoàn tất và thanh toán thành công mới nhận đánh giá.
INSERT INTO venue_reviews (user_id, venue_id, booking_id, rating, comment)
SELECT b.user_id, b.venue_id, b.id, 5, 'Đánh giá mẫu để thử tính điểm sân. Đây không phải nhận xét của khách thật.'
FROM bookings b
WHERE b.booking_code = 'DEMO-BK-COMPLETED-01'
  AND b.status = 'COMPLETED'
  AND b.payment_status = 'SUCCESS'
  AND NOT EXISTS (SELECT 1 FROM venue_reviews WHERE booking_id = b.id);

UPDATE venues v
SET v.review_count = (SELECT COUNT(*) FROM venue_reviews r WHERE r.venue_id = v.id),
    v.rating = COALESCE((SELECT AVG(r.rating) FROM venue_reviews r WHERE r.venue_id = v.id), 0)
WHERE v.id IN (@demo_badminton_venue_id, @demo_pickleball_venue_id);

-- Danh sách yêu thích được gắn với tài khoản khách hàng demo.
INSERT INTO venue_favorites (user_id, venue_id)
SELECT c.id, v.id
FROM users c JOIN venues v ON v.id IN (@demo_badminton_venue_id, @demo_pickleball_venue_id)
WHERE c.email = 'customer@sportevent.vn'
  AND NOT EXISTS (
      SELECT 1 FROM venue_favorites f WHERE f.user_id = c.id AND f.venue_id = v.id
  );

-- Đơn nhận đồ uống tại sân, gắn với lịch sắp tới.
INSERT INTO shop_orders (
    order_code, user_id, product_id, booking_id, fulfillment_type, venue_id, venue_name,
    product_name, quantity, unit_price, total_amount, status, shipping_address, phone,
    payment_method, payment_status
)
SELECT
    'DEMO-ORDER-ONSITE-01', c.id, p.id, b.id, 'ON_SITE', v.id, v.name,
    p.name, 2, p.price, p.price * 2, 'PENDING', 'Nhận tại quầy sân (đơn demo)', c.phone,
    'CASH', 'PENDING'
FROM users c
JOIN bookings b ON b.booking_code = 'DEMO-BK-UPCOMING-01'
JOIN venues v ON v.id = b.venue_id
JOIN products p ON p.name = 'DEMO | Nước suối 500ml' AND p.venue_id = v.id
WHERE c.email = 'customer@sportevent.vn'
  AND NOT EXISTS (SELECT 1 FROM shop_orders WHERE order_code = 'DEMO-ORDER-ONSITE-01');

-- Đơn dụng cụ giao về địa chỉ giả lập.
INSERT INTO shop_orders (
    order_code, user_id, product_id, fulfillment_type, venue_id, venue_name,
    product_name, quantity, unit_price, total_amount, status, shipping_address, phone,
    payment_method, payment_status
)
SELECT
    'DEMO-ORDER-DELIVERY-01', c.id, p.id, 'DELIVERY', v.id, v.name,
    p.name, 1, p.price, p.price, 'PENDING',
    'Địa chỉ giao hàng giả lập — thay bằng địa chỉ của bạn khi kiểm thử', c.phone,
    'VNPAY', 'SUCCESS'
FROM users c
JOIN venues v ON v.id = @demo_badminton_venue_id
JOIN products p ON p.name = 'DEMO | Ống cầu lông 12 quả' AND p.venue_id = v.id
WHERE c.email = 'customer@sportevent.vn'
  AND NOT EXISTS (SELECT 1 FROM shop_orders WHERE order_code = 'DEMO-ORDER-DELIVERY-01');

INSERT INTO user_notifications (user_id, title, message, type, is_read)
SELECT c.id, 'Đơn demo đang chờ xác nhận', 'Thông báo mẫu để kiểm tra hộp thư SportEvent.', 'BOOKING', FALSE
FROM users c
WHERE c.email = 'customer@sportevent.vn'
  AND NOT EXISTS (
      SELECT 1 FROM user_notifications n
      WHERE n.user_id = c.id AND n.title = 'Đơn demo đang chờ xác nhận'
  );

COMMIT;

-- Kết quả hiện ngay trong tab Result Grid của MySQL Workbench.
SELECT name, sport_name, price_per_hour, rating, review_count, status
FROM venues WHERE name LIKE 'DEMO | %' ORDER BY name;

SELECT booking_code, booking_date, time_slot, total_price, payment_method, payment_status, status
FROM bookings WHERE booking_code LIKE 'DEMO-BK-%' ORDER BY booking_date;

SELECT order_code, fulfillment_type, product_name, quantity, total_amount, payment_status, status
FROM shop_orders WHERE order_code LIKE 'DEMO-ORDER-%' ORDER BY order_code;
