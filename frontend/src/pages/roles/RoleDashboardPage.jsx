const roleModules = {
  'Khách hàng': ['Hồ sơ cá nhân', 'Đặt sân của tôi', 'Lịch sử đặt sân', 'Đội của tôi', 'Giải đấu đã đăng ký', 'Lịch thi đấu và kết quả'],
  'Chủ sân': ['Hồ sơ chủ sân', 'Quản lý địa điểm', 'Quản lý sân và giá', 'Lịch đóng sân', 'Yêu cầu đặt sân', 'Xác nhận thanh toán', 'Thống kê hoạt động'],
  'Ban tổ chức': ['Giải đấu của tôi', 'Tạo và cập nhật giải', 'Đội đăng ký', 'Duyệt đội', 'Lịch thi đấu', 'Nhập kết quả', 'Bảng xếp hạng'],
  'Quản trị viên': ['Tài khoản và vai trò', 'Duyệt chủ sân', 'Quản lý môn thể thao', 'Quản lý địa điểm và sân', 'Giám sát đặt sân', 'Quản lý giải đấu', 'Báo cáo hệ thống']
}
export default function RoleDashboardPage({ role }) {
  return <section className="simple-page"><span className="eyebrow">KHU VỰC QUẢN LÝ</span><h1>{role}</h1><p>Đây là khung điều hướng chức năng; cần bổ sung đăng nhập và kiểm tra quyền trước khi dùng thực tế.</p><div className="role-grid">{(roleModules[role] || []).map((item, i) => <article className="role-card" key={item}><span className="role-number">{String(i + 1).padStart(2, '0')}</span><h3>{item}</h3><p>Khung chức năng đang chờ triển khai.</p></article>)}</div></section>
}
