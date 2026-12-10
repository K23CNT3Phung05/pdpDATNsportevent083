import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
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

  useEffect(() => {
    if (!expired) return;
    acknowledgeExpired();
    toast.error('Phiên đăng nhập đã hết hạn', 'Vui lòng đăng nhập lại để tiếp tục.');
    navigate('/login', { state: { from: pathname } });
  }, [expired, acknowledgeExpired, toast, navigate, pathname]);

  return null;
}
