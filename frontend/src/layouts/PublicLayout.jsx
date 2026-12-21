import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  CalendarDays, ChevronDown, Gift, Handshake, Home, LayoutDashboard, LogIn, LogOut, Mail, MapPin, MessageCircle, Newspaper,
  Phone, ShieldCheck, ShoppingBag, Trophy, UserRound, Users, Volleyball,
} from 'lucide-react';
import { telLink, useSite, zaloLink } from '../utils/site';
import NotificationBell from '../components/NotificationBell';
import ChatWidget from '../components/ChatWidget';
import { initials, useAuth } from '../context/AuthContext';
import { useDismiss, useToast } from '../components/ui';

const NAV = [
  { to: '/', label: 'Trang chủ', icon: Home, end: true },
  { to: '/venues', label: 'Tìm sân', icon: MapPin },
  { to: '/ghep-keo', label: 'Ghép kèo', icon: Users },
  { to: '/tournaments', label: 'Giải đấu', icon: Trophy },
  { to: '/shop', label: 'Cửa hàng', icon: ShoppingBag },
  { to: '/news', label: 'Tin tức', icon: Newspaper },
];

/** Organizers only run tournaments, so the shop and pickup games are hidden for them. */
function useNav() {
  const { role } = useAuth();
  return role === 'ORGANIZER' ? NAV.filter((item) => item.to !== '/shop' && item.to !== '/ghep-keo') : NAV;
}

export function Brand({ to = '/' }) {
  return (
    <Link to={to} className="brand" aria-label="SportEvent - Trang chủ">
      <span className="brand-mark"><Volleyball size={21} strokeWidth={2.4} /></span>
      <span>Sport<b>Event</b></span>
    </Link>
  );
}

/** Desktop nav with a pill that slides under the active link. */
function SlidingNav() {
  const location = useLocation();
  const nav = useNav();
  const navRef = useRef(null);
  const [pill, setPill] = useState({ left: 0, width: 0, opacity: 0 });

  useLayoutEffect(() => {
    const measure = () => {
      const active = navRef.current?.querySelector('a.active');
      if (!active) { setPill((p) => ({ ...p, opacity: 0 })); return; }
      setPill({ left: active.offsetLeft, width: active.offsetWidth, opacity: 1 });
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [location.pathname, nav.length]);

  return (
    <nav ref={navRef} className="shell-nav" aria-label="Điều hướng chính">
      <span className="shell-nav-pill" style={pill} aria-hidden="true" />
      {nav.map(({ to, label, end }) => (
        <NavLink key={to} to={to} end={end}>{label}</NavLink>
      ))}
    </nav>
  );
}

function AccountMenu() {
  const { user, role, roleLabel, homePath, accountPath, logout } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, setOpen);
  const name = user?.fullName || 'Tài khoản';

  const go = (path) => { setOpen(false); navigate(path); };
  const signOut = async () => {
    setOpen(false);
    await logout();
    toast.success('Đã đăng xuất', 'Hẹn gặp lại bạn trên sân!');
    navigate('/');
  };

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button type="button" className="account-trigger" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-haspopup="menu">
        <span className="avatar">{initials(name)}</span>
        <span className="account-name">{name}<small>{roleLabel}</small></span>
        <ChevronDown size={16} className="muted hide-mobile" style={{ transition: 'transform 200ms', transform: open ? 'rotate(180deg)' : 'none' }} />
      </button>
      {open && (
        <div className="menu" role="menu">
          <div className="menu-head row">
            <span className="avatar" style={{ width: 44, height: 44, borderRadius: 14 }}>{initials(name)}</span>
            <div style={{ minWidth: 0 }}>
              <strong style={{ display: 'block', fontSize: 15 }}>{name}</strong>
              <span className="muted" style={{ display: 'block', fontSize: 12.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 190 }} title={user?.email}>{user?.email}</span>
              <div style={{ marginTop: 6 }}><span className="badge badge-ok">{roleLabel}</span></div>
            </div>
          </div>
          {role !== 'CUSTOMER' && (
            <button type="button" className="menu-item" role="menuitem" onClick={() => go(homePath)}>
              {role === 'ADMIN' ? <ShieldCheck size={17} /> : <LayoutDashboard size={17} />}
              {role === 'ADMIN' ? 'Trang quản trị' : 'Bảng điều khiển'}
            </button>
          )}
          <button type="button" className="menu-item" role="menuitem" onClick={() => go(accountPath)}><UserRound size={17} /> {role === 'CUSTOMER' ? 'Hồ sơ của tôi' : 'Tài khoản của tôi'}</button>
          {role === 'CUSTOMER' && <>
            <button type="button" className="menu-item" role="menuitem" onClick={() => go('/my-bookings')}><CalendarDays size={17} /> Lịch đặt sân</button>
            <button type="button" className="menu-item" role="menuitem" onClick={() => go('/rewards')}><Gift size={17} /> Ưu đãi & điểm thưởng</button>
            <button type="button" className="menu-item" role="menuitem" onClick={() => go('/partner')}><Handshake size={17} /> Trở thành đối tác</button>
          </>}
          <div className="menu-sep" />
          <button type="button" className="menu-item is-danger" role="menuitem" onClick={signOut}><LogOut size={17} /> Đăng xuất</button>
        </div>
      )}
    </div>
  );
}

function Footer() {
  const { role, accountPath } = useAuth();
  const site = useSite();
  const hasContact = Boolean(site.hotline || site.email || site.zalo);
  return (
    <footer className="shell-footer">
      <div className={`container footer-grid${hasContact ? ' has-contact' : ''}`}>
        <div>
          <Brand />
          <p className="muted" style={{ marginTop: 14, maxWidth: 320, fontSize: 14, lineHeight: 1.7 }}>
            Đặt sân theo giờ, ghép kèo tìm đồng đội, tham gia giải đấu và gọi nước ngay tại sân, tất cả trong một nơi cho người chơi thể thao phong trào.
          </p>
          {!hasContact && (
            <p className="muted" style={{ marginTop: 10, fontSize: 13.5 }}>Cần hỗ trợ? Nhắn trợ lý ở góc phải màn hình, hoặc gọi chủ sân ngay trên trang sân và lịch đặt của bạn.</p>
          )}
        </div>
        <div>
          <h4>Khám phá</h4>
          <ul>
            <li><Link to="/venues">Tìm sân gần bạn</Link></li>
            {role !== 'ORGANIZER' && <li><Link to="/ghep-keo">Ghép kèo tìm đồng đội</Link></li>}
            <li><Link to="/tournaments">Giải đấu đang mở</Link></li>
            {role !== 'ORGANIZER' && <li><Link to="/shop">Mua đồ tại sân & giao tận nhà</Link></li>}
            <li><Link to="/news">Tin thể thao</Link></li>
          </ul>
        </div>
        <div>
          <h4>Đối tác</h4>
          <ul>
            {role === 'ORGANIZER' && <li><Link to="/organizer/dashboard">Quản lý giải của tôi</Link></li>}
            {role === 'OWNER' && <li><Link to="/owner/dashboard">Kênh chủ sân</Link></li>}
            {role === 'ADMIN' && <li><Link to="/admin/dashboard">Trang quản trị</Link></li>}
            {!['OWNER', 'ORGANIZER', 'ADMIN'].includes(role) && <>
              <li><Link to="/partner">Đăng ký làm chủ sân</Link></li>
              <li><Link to="/partner">Đăng ký ban tổ chức giải</Link></li>
            </>}
          </ul>
        </div>
        <div>
          <h4>Tài khoản</h4>
          <ul>
            {!role ? <>
              <li><Link to="/login">Đăng nhập</Link></li>
              <li><Link to="/register">Tạo tài khoản</Link></li>
              <li><Link to="/forgot-password">Quên mật khẩu</Link></li>
            </> : role !== 'CUSTOMER' ? <li><Link to={accountPath}>Tài khoản của tôi</Link></li> : <>
              <li><Link to="/profile">Hồ sơ</Link></li>
              <li><Link to="/my-bookings">Lịch đặt sân & hóa đơn</Link></li>
              <li><Link to="/rewards">Ưu đãi & điểm thưởng</Link></li>
            </>}
          </ul>
        </div>
        {hasContact && (
          <div>
            <h4>Hỗ trợ</h4>
            <ul className="footer-contact">
              {site.hotline && <li><a href={telLink(site.hotline)}><Phone size={14} /> {site.hotline}</a></li>}
              {site.zalo && <li><a href={zaloLink(site.zalo)} target="_blank" rel="noopener noreferrer"><MessageCircle size={14} /> Zalo {site.zalo}</a></li>}
              {site.email && <li><a href={`mailto:${site.email}`}><Mail size={14} /> {site.email}</a></li>}
            </ul>
          </div>
        )}
      </div>
      <div className="container footer-bottom">
        <span>© {new Date().getFullYear()} SportEvent. Bảo lưu mọi quyền.</span>
        <span>Chơi nhiều hơn. Sống khỏe hơn.</span>
      </div>
    </footer>
  );
}

function TabBar() {
  const { isAuthenticated, accountPath } = useAuth();
  const nav = useNav();
  const tabs = [
    ...nav.slice(0, 4),
    isAuthenticated ? { to: accountPath, label: 'Tài khoản', icon: UserRound } : { to: '/login', label: 'Đăng nhập', icon: LogIn },
  ];
  return (
    <nav className="tabbar" aria-label="Điều hướng nhanh">
      {tabs.map(({ to, label, icon: Icon, end }) => (
        <NavLink key={to} to={to} end={end}><Icon size={20} /><span>{label}</span></NavLink>
      ))}
    </nav>
  );
}

export default function PublicLayout() {
  const { isAuthenticated, role } = useAuth();
  const location = useLocation();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className="shell">
      <a href="#main" className="sr-only">Bỏ qua điều hướng</a>
      {/* Court owners browse the site the way customers see it, one click away from their own channel. */}
      {role === 'OWNER' && (
        <div className="owner-preview-bar">
          <span>Bạn đang xem website như khách hàng nhìn thấy.</span>
          <Link to="/owner/dashboard">Về kênh chủ sân</Link>
        </div>
      )}
      <header className={`shell-header${scrolled ? ' is-scrolled' : ''}`}>
        <div className="container shell-header-inner">
          <Brand />
          <SlidingNav />
          <div className="shell-actions">
            {isAuthenticated ? (
              <>
                <NotificationBell />
                <AccountMenu />
              </>
            ) : (
              <>
                <Link to="/login" state={{ from: location.pathname }} className="btn btn-ghost hide-mobile">Đăng nhập</Link>
                <Link to="/register" className="btn btn-lime">Đăng ký</Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main id="main" className="shell-main">
        <div key={location.pathname} className="route-fade"><Outlet /></div>
      </main>

      <Footer />
      <TabBar />
      <ChatWidget />
    </div>
  );
}
