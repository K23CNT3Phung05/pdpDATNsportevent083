// Đăng ký tài khoản khách hàng (vai trò đối tác do admin cấp sau)
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail, Phone, UserRound } from 'lucide-react';
import AuthLayout, { PasswordStrength } from './AuthLayout';
import GoogleSignIn from '../../components/GoogleSignIn';
import { Alert, Button, Field, useToast } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { http } from '../../services/http';
import { isName, isPhone } from '../../utils/inputGuard';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate(form) {
  const errors = {};
  if (!form.fullName.trim()) errors.fullName = 'Vui lòng nhập họ tên.';
  else if (!isName(form.fullName)) errors.fullName = 'Họ tên chỉ gồm chữ cái và khoảng trắng.';
  if (!EMAIL_RE.test(form.email.trim())) errors.email = 'Email không hợp lệ.';
  if (form.phone && !isPhone(form.phone)) errors.phone = 'Số điện thoại gồm 10–11 chữ số, bắt đầu bằng 0.';
  if (form.password.length < 6 || form.password.length > 72) errors.password = 'Mật khẩu cần từ 6 đến 72 ký tự.';
  if (form.confirm !== form.password) errors.confirm = 'Mật khẩu xác nhận chưa khớp.';
  if (!form.agree) errors.agree = 'Bạn cần đồng ý với điều khoản sử dụng.';
  return errors;
}

export default function RegisterPage() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ fullName: '', email: '', phone: '', password: '', confirm: '', agree: false });
  const [touched, setTouched] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(false);

  const errors = useMemo(() => validate(form), [form]);
  const show = (key) => (touched[key] || touched.submit) && errors[key];
  const update = (key) => (event) => {
    const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value;
    setForm((f) => ({ ...f, [key]: value }));
    setServerError('');
  };
  const blur = (key) => () => setTouched((t) => ({ ...t, [key]: true }));

  // CN: Dang ky: kiem tra form roi gui len /api/auth/register
  const submit = async (event) => {
    event.preventDefault();
    setTouched((t) => ({ ...t, submit: true }));
    if (Object.keys(errors).length || loading) return;
    setLoading(true);
    try {
      const data = await http.post('/auth/register', {
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        password: form.password,
      }, { auth: false });
      login(data);
      toast.success('Tạo tài khoản thành công!', 'Chào mừng bạn đến với SportEvent.');
      navigate('/', { replace: true });
    } catch (err) {
      setServerError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Tạo tài khoản"
      subtitle="Miễn phí, chỉ mất một phút."
      aside={{ title: 'Cộng đồng thể thao phong trào trong tầm tay.', text: 'Chủ sân nhận lịch tự động, ban tổ chức quản lý giải đấu, người chơi tìm sân và đồng đội nhanh hơn.' }}
    >
      <form onSubmit={submit} className="stack" style={{ '--stack-gap': '15px' }} noValidate>
        <Alert tone="danger">{serverError}</Alert>

        <Field label="Họ và tên" htmlFor="fullName" error={show('fullName')}>
          <div className="control-wrap">
            <UserRound size={18} />
            <input id="fullName" className="control" autoComplete="name" placeholder="Nguyễn Văn A" value={form.fullName} onChange={update('fullName')} onBlur={blur('fullName')} aria-invalid={Boolean(show('fullName')) || undefined} />
          </div>
        </Field>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
          <Field label="Email" htmlFor="email" error={show('email')}>
            <div className="control-wrap">
              <Mail size={18} />
              <input id="email" className="control" type="email" autoComplete="email" placeholder="ban@email.com" value={form.email} onChange={update('email')} onBlur={blur('email')} aria-invalid={Boolean(show('email')) || undefined} />
            </div>
          </Field>
          <Field label="Số điện thoại" htmlFor="phone" error={show('phone')} hint="Không bắt buộc">
            <div className="control-wrap">
              <Phone size={18} />
              <input id="phone" className="control" type="tel" maxLength={13} autoComplete="tel" placeholder="0987 654 321" value={form.phone} onChange={update('phone')} onBlur={blur('phone')} aria-invalid={Boolean(show('phone')) || undefined} />
            </div>
          </Field>
        </div>

        <Field label="Mật khẩu" htmlFor="password" error={show('password')}>
          <div className="control-wrap">
            <Lock size={18} />
            <input id="password" className="control" type={showPassword ? 'text' : 'password'} autoComplete="new-password" placeholder="Tối thiểu 6 ký tự" value={form.password} onChange={update('password')} onBlur={blur('password')} style={{ paddingRight: 46 }} aria-invalid={Boolean(show('password')) || undefined} />
            <button type="button" className="control-action" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}>
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
          <PasswordStrength value={form.password} />
        </Field>

        <Field label="Nhập lại mật khẩu" htmlFor="confirm" error={show('confirm')}>
          <div className="control-wrap">
            <Lock size={18} />
            <input id="confirm" className="control" type={showPassword ? 'text' : 'password'} autoComplete="new-password" placeholder="Nhập lại mật khẩu" value={form.confirm} onChange={update('confirm')} onBlur={blur('confirm')} aria-invalid={Boolean(show('confirm')) || undefined} />
          </div>
        </Field>

        <label className="row" style={{ alignItems: 'flex-start', fontSize: 13.5, color: 'var(--ink-2)', cursor: 'pointer' }}>
          <input type="checkbox" checked={form.agree} onChange={update('agree')} style={{ marginTop: 3, accentColor: 'var(--brand-600)', width: 16, height: 16 }} />
          <span>Tôi đồng ý với điều khoản sử dụng và chính sách bảo mật của SportEvent.</span>
        </label>
        {show('agree') && <span className="field-error" style={{ marginTop: -8 }}>{errors.agree}</span>}

        <Button type="submit" size="lg" block loading={loading}>{loading ? 'Đang tạo tài khoản...' : 'Tạo tài khoản'}</Button>
        <GoogleSignIn text="signup_with" onError={setServerError} onSuccess={(data) => {
          login(data);
          toast.success('Đăng nhập bằng Google thành công!', 'Chào mừng bạn đến với SportEvent.');
          navigate('/', { replace: true });
        }} />
      </form>

      <div className="alert alert-info" style={{ marginTop: 18 }}>
        <span>Bạn là <strong>chủ sân</strong> hoặc <strong>ban tổ chức giải</strong>? Hãy tạo tài khoản trước, sau đó gửi yêu cầu tại mục <strong>Trở thành đối tác</strong>. Quản trị viên sẽ xét duyệt và cấp quyền.</span>
      </div>

      <p className="muted" style={{ marginTop: 18, textAlign: 'center', fontSize: 14 }}>
        Đã có tài khoản? <Link to="/login" className="text-brand" style={{ fontWeight: 700 }}>Đăng nhập</Link>
      </p>
    </AuthLayout>
  );
}
