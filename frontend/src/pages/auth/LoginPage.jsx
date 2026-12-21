import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Building2, ChevronDown, Eye, EyeOff, Lock, Mail, ShieldCheck, Trophy, UserRound } from 'lucide-react';
import AuthLayout from './AuthLayout';
import GoogleSignIn from '../../components/GoogleSignIn';
import { Alert, Button, Field, useToast } from '../../components/ui';
import { ROLE_HOME, useAuth } from '../../context/AuthContext';
import { http, normalizeRole } from '../../services/http';

// Accounts ready to use from the email box: the demo accounts of the sample data (see README), then other emails
// that signed in on this device (email only, the browser's password manager fills their password).
const DEMO_ACCOUNTS = [
  { label: 'Quản trị viên', email: 'admin@sportevent.vn', password: 'Admin@123', icon: ShieldCheck },
  { label: 'Chủ sân', email: 'owner@sportevent.vn', password: 'Owner@123', icon: Building2 },
  { label: 'Chủ sân thứ hai', email: 'owner2@sportevent.vn', password: 'Owner@123', icon: Building2 },
  { label: 'Ban tổ chức', email: 'organizer@sportevent.vn', password: 'Organizer@123', icon: Trophy },
  { label: 'Khách hàng', email: 'customer@sportevent.vn', password: 'Customer@123', icon: UserRound },
];
const SAVED_KEY = 'savedAccounts';
const readSaved = () => {
  try {
    const v = JSON.parse(localStorage.getItem(SAVED_KEY) || '[]');
    return Array.isArray(v) ? v.filter((x) => x && typeof x.email === 'string' && x.email) : [];
  } catch { return []; }
};
const writeSaved = (list) => { try { localStorage.setItem(SAVED_KEY, JSON.stringify(list.slice(0, 5))); } catch { /* storage blocked */ } };

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ email: location.state?.email || '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [shake, setShake] = useState(false);
  const [saved] = useState(readSaved);
  const [listOpen, setListOpen] = useState(false);
  const accounts = [
    ...DEMO_ACCOUNTS,
    ...saved.filter((x) => !DEMO_ACCOUNTS.some((d) => d.email === x.email)).map((x) => ({ label: 'Đã đăng nhập trên máy này', email: x.email, password: '', icon: UserRound })),
  ];
  const typed = form.email.trim().toLowerCase();
  const shown = accounts.filter((a) => !typed || a.email.includes(typed) || a.email === typed);
  const pick = (a) => { setForm({ email: a.email, password: a.password }); setError(''); setListOpen(false); if (!a.password) window.setTimeout(() => document.getElementById('password')?.focus(), 0); };

  const update = (key) => (event) => { setForm((f) => ({ ...f, [key]: event.target.value })); setError(''); };

  // CN: Dang nhap xong: luu tai khoan vao danh sach luu san va chuyen trang theo vai tro
  const signedIn = (data, typedEmail) => {
    const email = String(data?.email || typedEmail || '').trim().toLowerCase();
    if (email) writeSaved([{ email }, ...readSaved().filter((x) => x.email.toLowerCase() !== email)]);
    login(data);
    toast.success(`Chào mừng trở lại, ${data.fullName?.split(' ').pop() || 'bạn'}!`, 'Đăng nhập thành công.');
    const from = location.state?.from;
    const role = normalizeRole(data.role);
    const target = from && !['/login', '/register', '/forgot-password'].includes(from)
      ? from
      : (role === 'CUSTOMER' ? '/' : ROLE_HOME[role] || '/');
    navigate(target, { replace: true });
  };

  // CN: Dang nhap: gui email + mat khau len /api/auth/login
  const submit = async (event) => {
    event.preventDefault();
    if (loading) return;
    setLoading(true);
    setError('');
    try {
      const data = await http.post('/auth/login', { email: form.email.trim(), password: form.password }, { auth: false });
      signedIn(data, form.email);
    } catch (err) {
      setError(err.message || 'Email hoặc mật khẩu không chính xác.');
      setShake(true);
      window.setTimeout(() => setShake(false), 450);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout title="Đăng nhập" subtitle="Chào mừng bạn quay lại SportEvent.">
      <form onSubmit={submit} className={`stack${shake ? ' shake' : ''}`} style={{ '--stack-gap': '16px' }} noValidate>
        <Alert tone="danger">{error}</Alert>
        <Field label="Email" htmlFor="email">
          <div className="control-wrap acc-pick">
            <Mail size={18} />
            <input id="email" name="email" className="control" type="email" autoComplete="username" placeholder="ban@email.com" value={form.email}
              onChange={(e) => { update('email')(e); setListOpen(true); }} onClick={() => setListOpen(true)} onBlur={() => setListOpen(false)}
              onKeyDown={(e) => { if (e.key === 'ArrowDown') setListOpen(true); if (e.key === 'Escape') setListOpen(false); }}
              required autoFocus aria-invalid={Boolean(error) || undefined} aria-expanded={listOpen} aria-controls="acc-list" style={{ paddingRight: 46 }} />
            <button type="button" className="control-action" onMouseDown={(e) => e.preventDefault()} onClick={() => setListOpen((v) => !v)} aria-label="Tài khoản đã lưu"><ChevronDown size={17} /></button>
            {listOpen && shown.length > 0 && (
              <ul id="acc-list" className="acc-list" role="listbox" aria-label="Tài khoản đã lưu">
                {shown.map((a) => (
                  <li key={a.email}>
                    <button type="button" role="option" aria-selected={form.email === a.email} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(a)}>
                      <span className="acc-list-ico"><a.icon size={15} /></span>
                      <span><strong>{a.email}</strong><small>{a.label}</small></span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Field>
        <Field label={<span className="row-between" style={{ width: '100%' }}><span>Mật khẩu</span><Link to="/forgot-password" state={{ email: form.email }} className="text-brand" style={{ fontSize: 13, fontWeight: 600 }}>Quên mật khẩu?</Link></span>} htmlFor="password">
          <div className="control-wrap">
            <Lock size={18} />
            <input id="password" name="password" className="control" type={showPassword ? 'text' : 'password'} autoComplete="current-password" placeholder="Nhập mật khẩu" value={form.password} onChange={update('password')} required style={{ paddingRight: 46 }} aria-invalid={Boolean(error) || undefined} />
            <button type="button" className="control-action" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}>
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
        </Field>
        <Button type="submit" size="lg" block loading={loading} disabled={!form.email || !form.password}>
          {loading ? 'Đang đăng nhập...' : 'Đăng nhập'}
        </Button>
        <GoogleSignIn onSuccess={(data) => signedIn(data)} onError={setError} />
      </form>

      <p className="muted" style={{ marginTop: 24, textAlign: 'center', fontSize: 14 }}>
        Chưa có tài khoản? <Link to="/register" className="text-brand" style={{ fontWeight: 700 }}>Đăng ký miễn phí</Link>
      </p>
    </AuthLayout>
  );
}
