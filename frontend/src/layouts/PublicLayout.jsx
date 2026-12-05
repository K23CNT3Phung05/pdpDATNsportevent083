import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { ArrowUpRight, Menu, Trophy, X } from 'lucide-react';
import { signOut as signOutSession } from '../services/api';
import NotificationBell from '../components/NotificationBell';

const links = [
  { to: '/venues', label: 'Tìm sân' },
  { to: '/tournaments', label: 'Giải đấu' },
  { to: '/shop', label: 'Cửa hàng' },
  { to: '/news', label: 'Tin thể thao' },
];

export default function PublicLayout() {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const user = (() => {
    try { return JSON.parse(localStorage.getItem('user') || 'null'); }
    catch { return null; }
  })();
  const isLoggedIn = Boolean(localStorage.getItem('token'));

  const signOut = async () => {
    await signOutSession();
    setMenuOpen(false);
    navigate('/');
  };

  return (
    <div className="public-app-shell">
      <header className="public-header">
        <Link to="/" className="public-brand" aria-label="SportEvent, trang chủ">
          <span className="public-brand-mark"><Trophy size={20} strokeWidth={2.4} /></span>
          <span>Sport<span>Event</span><small>PLAY MORE. LIVE BETTER.</small></span>
        </Link>

        <nav className={`public-nav ${menuOpen ? 'is-open' : ''}`} aria-label="Điều hướng chính">
          {links.map((link) => (
            <NavLink key={link.to} to={link.to} onClick={() => setMenuOpen(false)} className={({ isActive }) => isActive ? 'is-active' : ''}>
              {link.label}
            </NavLink>
          ))}
          <div className="public-mobile-account">
            {isLoggedIn ? <Link to="/profile" onClick={() => setMenuOpen(false)}>Tài khoản của tôi</Link> : <Link to="/login" onClick={() => setMenuOpen(false)}>Đăng nhập</Link>}
          </div>
        </nav>

        <div className="public-header-actions">
          {isLoggedIn ? (
            <>
              <NotificationBell />
              <Link className="public-profile-link" to="/profile">{user?.fullName || 'Tài khoản'} <ArrowUpRight size={15} /></Link>
              <button className="public-signout" type="button" onClick={signOut}>Đăng xuất</button>
            </>
          ) : (
            <><Link className="public-login" to="/login">Đăng nhập</Link><Link className="public-join" to="/register">Tạo tài khoản <ArrowUpRight size={15} /></Link></>
          )}
        </div>

        <button className="public-menu-toggle" type="button" aria-label={menuOpen ? 'Đóng menu' : 'Mở menu'} aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>
          {menuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </header>

      <main className="public-route-content"><Outlet /></main>

      <footer className="public-footer">
        <Link to="/" className="public-footer-brand"><Trophy size={17} /> SportEvent</Link>
        <span>Kết nối cộng đồng thể thao Việt Nam</span>
        <nav aria-label="Liên kết cuối trang">{links.map((link) => <Link key={link.to} to={link.to}>{link.label}</Link>)}</nav>
      </footer>
    </div>
  );
}
