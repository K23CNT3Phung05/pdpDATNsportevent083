import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail } from 'lucide-react';
import AuthLayout from './AuthLayout';
import GoogleSignIn from '../../components/GoogleSignIn';
import { Alert, Button, Field, useToast } from '../../components/ui';
import { ROLE_HOME, useAuth } from '../../context/AuthContext';
import { http, normalizeRole } from '../../services/http';

// Emails that signed in on this device: clicking the email box lists them. Only the email is kept, never the password;
// the browser's own password manager fills that in (autocomplete="current-password").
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

  const update = (key) => (event) => { setForm((f) => ({ ...f, [key]: event.target.value })); setError(''); };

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
          <div className="control-wrap">
            <Mail size={18} />
            <input id="email" name="email" className="control" type="email" autoComplete="username" list="saved-emails" placeholder="ban@email.com" value={form.email} onChange={update('email')} required autoFocus aria-invalid={Boolean(error) || undefined} />
          </div>
          <datalist id="saved-emails">{saved.map(({ email }) => <option key={email} value={email} />)}</datalist>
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
