import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { leaveFirstScreen, onFirstScreen } from '../utils/appStart';
import { useToast } from './ui';

const TITLES = [
  [/^\/$/, 'Đặt sân & giải đấu thể thao'],
  [/^\/venues\/\d+/, 'Chi tiết sân'],
  [/^\/venues/, 'Tìm sân'],
  [/^\/tournaments\/\d+/, 'Chi tiết giải đấu'],
  [/^\/tournaments/, 'Giải đấu'],
  [/^\/shop/, 'Cửa hàng'],
  [/^\/news/, 'Tin tức'],
  [/^\/login/, 'Đăng nhập'],
  [/^\/register/, 'Đăng ký'],
  [/^\/forgot-password/, 'Quên mật khẩu'],
  [/^\/(profile|my-bookings)/, 'Tài khoản'],
  [/^\/partner/, 'Trở thành đối tác'],
  [/^\/rewards/, 'Ưu đãi & điểm thưởng'],
  [/^\/owner/, 'Quản lý sân'],
  [/^\/organizer/, 'Ban tổ chức'],
  [/^\/admin/, 'Quản trị'],
];

// Work areas and sign-in pages: a fresh start of the app opens the home page instead. Public links (a venue,
// a tournament, a payment return) still open where they point.
const START_AT_HOME = /^\/(login|register|forgot-password|owner|admin|organizer|profile|my-bookings|account|partner|rewards)(\/|$)/;

/** Router-level side effects: scroll to top, document title, expired-session redirect. */
export default function AppEffects() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const { expired, acknowledgeExpired } = useAuth();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' in document.documentElement.style ? 'instant' : 'auto' });
    const title = (TITLES.find(([re]) => re.test(pathname)) || [null, 'SportEvent'])[1];
    document.title = `${title} | SportEvent`;
  }, [pathname]);

  // CN: Chay du an / mo lai trinh duyet: luon vao trang chu truoc (khong mo thang trang quan ly hay trang dang nhap)
  useEffect(() => {
    if (onFirstScreen(pathname) && START_AT_HOME.test(pathname)) { leaveFirstScreen(); navigate('/', { replace: true }); return; }
    if (!onFirstScreen(pathname)) leaveFirstScreen();
  }, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  // Session ran out: sign out quietly and go to the home page; the user logs in again only when they choose to.
  useEffect(() => {
    if (!expired) return;
    acknowledgeExpired();
    toast.info('Bạn đã được đăng xuất', 'Phiên đăng nhập cũ đã hết hạn. Đăng nhập lại khi cần đặt sân hoặc quản lý.');
    navigate('/', { replace: true });
  }, [expired, acknowledgeExpired, toast, navigate]);

  return null;
}
