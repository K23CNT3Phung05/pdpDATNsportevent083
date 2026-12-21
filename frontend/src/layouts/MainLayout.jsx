// Khung trang quản trị (admin): thanh menu bên trái, đầu trang, nội dung
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Building2, ChartColumn, Flag, Handshake, Home, LayoutDashboard, LogOut, Menu, MessageSquareWarning, Settings2, ShieldCheck, Ticket, Trophy, UserRound, UsersRound, X } from 'lucide-react';
import { signOut as signOutSession } from '../services/http';
import { http } from '../services/http';
import NotificationBell from '../components/NotificationBell';
import ChatWidget from '../components/ChatWidget';
import '../styles/admin.css';

const navItems = [
  { label: 'Tổng quan', path: '/admin/dashboard', icon: LayoutDashboard },
  { label: 'Duyệt đối tác', path: '/admin/role-requests', icon: Handshake, badge: 'roleRequests' },
  { label: 'Tài khoản', path: '/admin/users', icon: UsersRound },
  { label: 'Chủ sân & doanh thu', path: '/admin/owners', icon: ChartColumn },
  { label: 'Voucher khuyến mãi', path: '/admin/vouchers', icon: Ticket },
  { label: 'Sân thể thao', path: '/admin/venues', icon: Building2 },
  { label: 'Giải đấu', path: '/admin/tournaments', icon: Trophy },
  { label: 'Kiểm duyệt đánh giá', path: '/admin/reviews', icon: MessageSquareWarning },
  { label: 'Khiếu nại & báo cáo', path: '/admin/complaints', icon: Flag, badge: 'complaints' },
  { label: 'Vận hành', path: '/admin/management', icon: Settings2 },
];

export default function MainLayout() {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [badges, setBadges] = useState({});

  useEffect(() => {
    const refresh = () => {
      http.get('/admin/role-requests/pending-count')
        .then((d) => setBadges((b) => ({ ...b, roleRequests: d?.count || 0 })))
        .catch(() => {});
      http.get('/admin/complaints')
        .then((d) => setBadges((b) => ({ ...b, complaints: (Array.isArray(d) ? d : d?.data || []).filter((c) => c.status === 'OPEN').length })))
        .catch(() => {});
    };
    refresh();
    const timer = setInterval(refresh, 60000);
    window.addEventListener('admin:role-requests', refresh);
    window.addEventListener('admin:complaints', refresh);
    return () => { clearInterval(timer); window.removeEventListener('admin:role-requests', refresh); window.removeEventListener('admin:complaints', refresh); };
  }, []);
  const user = (() => {
    try { return JSON.parse(localStorage.getItem('user') || 'null'); }
    catch { return null; }
  })();

  const signOut = async () => {
    await signOutSession();
    navigate('/login', { replace: true });
  };

  return (
    <div className="admin-shell">
      <button className="admin-mobile-toggle" type="button" aria-label={menuOpen ? 'Đóng menu quản trị' : 'Mở menu quản trị'} aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>
        {menuOpen ? <X size={20} /> : <Menu size={20} />}<span>SportEvent Admin</span>
      </button>

      <aside className={`admin-sidebar ${menuOpen ? 'is-open' : ''}`}>
        <Link className="admin-brand" to="/admin/dashboard" onClick={() => setMenuOpen(false)}>
          <span className="admin-brand-mark"><ShieldCheck size={20} /></span>
          <span>SportEvent<small>TRUNG TÂM QUẢN TRỊ</small></span>
        </Link>

        <div className="admin-nav-label">KHÔNG GIAN LÀM VIỆC</div>
        <nav className="admin-nav" aria-label="Điều hướng quản trị">
          {navItems.map(({ label, path, icon: Icon, badge }) => (
            <NavLink key={path} to={path} className={({ isActive }) => `admin-nav-link${isActive ? ' is-active' : ''}`} onClick={() => setMenuOpen(false)}>
              <Icon size={18} strokeWidth={1.9} /><span>{label}</span>
              {badge && badges[badge] > 0 && <span className="badge badge-danger" style={{ marginLeft: 'auto', height: 20, padding: '0 7px' }}>{badges[badge]}</span>}
            </NavLink>
          ))}
        </nav>

        <div className="admin-sidebar-bottom">
          <Link className="admin-back-link" to="/admin/account" onClick={() => setMenuOpen(false)}><UserRound size={17} /> Tài khoản của tôi</Link>
          <Link className="admin-back-link" to="/" onClick={() => setMenuOpen(false)}><Home size={17} /> Về trang thể thao</Link>
          <button className="admin-logout" type="button" onClick={signOut}><LogOut size={17} /> Đăng xuất</button>
          <div className="admin-sidebar-caption">Quản lý hoạt động trên SportEvent</div>
        </div>
      </aside>

      {menuOpen && <button className="admin-scrim" aria-label="Đóng menu" onClick={() => setMenuOpen(false)} />}

      <div className="admin-workspace">
        <header className="admin-topbar">
          <div className="admin-breadcrumb"><span>SportEvent</span><span>/</span><strong>Quản trị hệ thống</strong></div>
          <div className="admin-user-chip">
            <NotificationBell />
            <Link to="/admin/account" className="admin-user-avatar" aria-label="Tài khoản của tôi" title="Tài khoản của tôi"><UserRound size={18} /></Link>
            <span><strong>{user?.fullName || 'Quản trị viên'}</strong><small>Quản trị viên</small></span>
          </div>
        </header>
        <main className="admin-main"><Outlet /></main>
        <ChatWidget />
      </div>
    </div>
  );
}
