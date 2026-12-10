import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Brand } from '../../layouts/PublicLayout';
import { http } from '../../services/http';

const count = (v) => (Array.isArray(v) ? v.length : Array.isArray(v?.data) ? v.data.length : null);

/** Split screen used by login, register and password reset. */
export default function AuthLayout({ title, subtitle, children, aside }) {
  // Real figures from the platform instead of made-up marketing numbers.
  const [stats, setStats] = useState({ sports: null, venues: null });
  useEffect(() => {
    http.get('/sports', { auth: false }).then((d) => setStats((s) => ({ ...s, sports: count(d) }))).catch(() => {});
    http.get('/venues', { auth: false }).then((d) => setStats((s) => ({ ...s, venues: count(d) }))).catch(() => {});
  }, []);
  return (
    <div className="acc">
      <aside className="acc-aside" aria-hidden="true">
        <Brand />
        <span className="acc-court" />
        <span className="acc-ball" />
        <div className="acc-quote">
          <h2>{aside?.title || 'Đặt sân trong 30 giây. Ra sân ngay hôm nay.'}</h2>
          <p>{aside?.text || 'Tìm sân trống gần bạn, đăng ký giải đấu phong trào và theo dõi mọi lịch chơi trong một ứng dụng.'}</p>
        </div>
        <div className="acc-stats">
          <div><strong>{stats.venues ?? '—'}</strong><span>sân đang nhận đặt</span></div>
          <div><strong>{stats.sports ?? '—'}</strong><span>môn thể thao</span></div>
          <div><strong>24/7</strong><span>đặt sân trực tuyến</span></div>
        </div>
      </aside>

      <main className="acc-main">
        <div className="acc-card">
          <Link to="/" className="acc-back"><ArrowLeft size={16} /> Về trang chủ</Link>
          <header>
            <h1 className="h1">{title}</h1>
            {subtitle && <p>{subtitle}</p>}
          </header>
          {children}
        </div>
      </main>
    </div>
  );
}

export function PasswordStrength({ value }) {
  const score = [/.{8,}/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].reduce((sum, re) => sum + (re.test(value) ? 1 : 0), 0);
  const colors = ['#ef4444', '#f59e0b', '#84cc16', '#10b981'];
  const labels = ['Yếu', 'Trung bình', 'Khá', 'Mạnh'];
  if (!value) return null;
  const level = Math.max(score, 1);
  return (
    <div>
      <div className="strength" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => <span key={i} style={{ background: i < level ? colors[level - 1] : undefined }} />)}
      </div>
      <span className="field-hint">Độ mạnh mật khẩu: <strong style={{ color: colors[level - 1] }}>{labels[level - 1]}</strong></span>
    </div>
  );
}
