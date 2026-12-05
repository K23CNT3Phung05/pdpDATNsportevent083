import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Building2, Home, LayoutDashboard, LogOut, Menu, Settings2, ShieldCheck, Trophy, UserRound, UsersRound, X } from 'lucide-react';
import { signOut as signOutSession } from '../services/api';
import NotificationBell from '../components/NotificationBell';

const navItems = [
  { label: 'Tổng quan', path: '/admin/dashboard', icon: LayoutDashboard },
  { label: 'Tài khoản', path: '/admin/users', icon: UsersRound },
  { label: 'Sân thể thao', path: '/admin/venues', icon: Building2 },
  { label: 'Giải đấu', path: '/admin/tournaments', icon: Trophy },
  { label: 'Vận hành', path: '/admin/management', icon: Settings2 },
];

export default function MainLayout() {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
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
          {navItems.map(({ label, path, icon: Icon }) => (
            <NavLink key={path} to={path} className={({ isActive }) => `admin-nav-link${isActive ? ' is-active' : ''}`} onClick={() => setMenuOpen(false)}>
              <Icon size={18} strokeWidth={1.9} /><span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="admin-sidebar-bottom">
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
            <span className="admin-user-avatar"><UserRound size={18} /></span>
            <span><strong>{user?.fullName || 'Quản trị viên'}</strong><small>Quản trị viên</small></span>
          </div>
        </header>
        <main className="admin-main"><Outlet /></main>
      </div>
    </div>
  );
}
