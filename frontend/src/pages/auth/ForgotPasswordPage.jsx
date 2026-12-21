// Quên mật khẩu: nhập email nhận mã 6 số, rồi đặt mật khẩu mới
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { CheckCircle2, Eye, EyeOff, KeyRound, Lock, Mail } from 'lucide-react';
import AuthLayout, { PasswordStrength } from './AuthLayout';
import { Alert, Button, Field, useToast } from '../../components/ui';
import { http } from '../../services/http';

const RESEND_SECONDS = 60;

function OtpInput({ value, onChange, invalid }) {
  const refs = useRef([]);
  const digits = value.padEnd(6, ' ').slice(0, 6).split('');

  const setAt = (index, digit) => {
    const next = digits.map((d, i) => (i === index ? digit : d)).join('').replace(/\s+$/, '');
    onChange(next.replace(/ /g, ''));
  };

  const handleChange = (index) => (event) => {
    const raw = event.target.value.replace(/\D/g, '');
    if (!raw) { setAt(index, ' '); return; }
    if (raw.length > 1) { // pasted or autofilled code
      onChange(raw.slice(0, 6));
      refs.current[Math.min(raw.length, 6) - 1]?.focus();
      return;
    }
    setAt(index, raw);
    refs.current[index + 1]?.focus();
  };

  const handleKey = (index) => (event) => {
    if (event.key === 'Backspace' && !digits[index].trim() && index > 0) refs.current[index - 1]?.focus();
    if (event.key === 'ArrowLeft' && index > 0) refs.current[index - 1]?.focus();
    if (event.key === 'ArrowRight' && index < 5) refs.current[index + 1]?.focus();
  };

  return (
    <div className="otp" role="group" aria-label="Mã xác nhận 6 chữ số">
      {digits.map((digit, i) => (
        <input
          key={i}
          ref={(el) => { refs.current[i] = el; }}
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          maxLength={6}
          value={digit.trim()}
          onChange={handleChange(i)}
          onKeyDown={handleKey(i)}
          onFocus={(e) => e.target.select()}
          aria-label={`Chữ số thứ ${i + 1}`}
          style={invalid ? { borderColor: 'var(--danger)' } : undefined}
        />
      ))}
    </div>
  );
}

export default function ForgotPasswordPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState(location.state?.email || '');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [info, setInfo] = useState('');
  const [demoCode, setDemoCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = window.setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  // CN: Quen mat khau: xin ma dat lai mat khau
  const requestCode = async (event) => {
    event?.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setError('Vui lòng nhập email hợp lệ.'); return; }
    setLoading(true);
    setError('');
    try {
      const data = await http.post('/auth/forgot-password', { email: email.trim() }, { auth: false });
      setInfo(data.message);
      setDemoCode(data.demoCode || '');
      setCooldown(RESEND_SECONDS);
      setStep(2);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const resetPassword = async (event) => {
    event.preventDefault();
    if (code.length !== 6) { setError('Vui lòng nhập đủ 6 chữ số.'); return; }
    if (password.length < 6 || password.length > 72) { setError('Mật khẩu mới cần từ 6 đến 72 ký tự.'); return; }
    if (password !== confirm) { setError('Mật khẩu xác nhận chưa khớp.'); return; }
    setLoading(true);
    setError('');
    try {
      await http.post('/auth/reset-password', { email: email.trim(), code, newPassword: password }, { auth: false });
      setStep(3);
      toast.success('Đặt lại mật khẩu thành công', 'Hãy đăng nhập bằng mật khẩu mới.');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const titles = {
    1: ['Quên mật khẩu?', 'Nhập email đã đăng ký, chúng tôi sẽ gửi mã xác nhận 6 chữ số.'],
    2: ['Nhập mã xác nhận', `Mã đã được gửi tới ${email.trim()}.`],
    3: ['Hoàn tất!', 'Mật khẩu của bạn đã được cập nhật.'],
  };

  return (
    <AuthLayout title={titles[step][0]} subtitle={titles[step][1]} aside={{ title: 'Lấy lại quyền truy cập trong vài bước.', text: 'Vì an toàn, mã xác nhận chỉ dùng một lần, hết hạn sau 15 phút và mọi phiên đăng nhập cũ sẽ bị đăng xuất.' }}>
      <div className="auth-steps" aria-hidden="true">
        {[1, 2, 3].map((n) => <span key={n} className={step >= n ? 'done' : ''} />)}
      </div>

      {step === 1 && (
        <form onSubmit={requestCode} className="stack" noValidate>
          <Alert tone="danger">{error}</Alert>
          <Field label="Email" htmlFor="email">
            <div className="control-wrap">
              <Mail size={18} />
              <input id="email" className="control" type="email" autoComplete="email" placeholder="ban@email.com" value={email} onChange={(e) => { setEmail(e.target.value); setError(''); }} autoFocus />
            </div>
          </Field>
          <Button type="submit" size="lg" block loading={loading}>Gửi mã xác nhận</Button>
        </form>
      )}

      {step === 2 && (
        <form onSubmit={resetPassword} className="stack" noValidate>
          <Alert tone="info">{info}</Alert>
          {demoCode && (
            <Alert tone="warn">
              <strong>Chế độ demo:</strong> chưa cấu hình máy chủ email nên mã được hiển thị tại đây: <strong style={{ letterSpacing: 2 }}>{demoCode}</strong>
              <button type="button" className="btn btn-sm btn-soft" style={{ marginLeft: 8, minHeight: 28 }} onClick={() => setCode(demoCode)}>Điền mã</button>
            </Alert>
          )}
          <Alert tone="danger">{error}</Alert>
          <Field label="Mã xác nhận">
            <OtpInput value={code} onChange={(v) => { setCode(v); setError(''); }} invalid={Boolean(error)} />
          </Field>
          <Field label="Mật khẩu mới" htmlFor="password">
            <div className="control-wrap">
              <Lock size={18} />
              <input id="password" className="control" type={showPassword ? 'text' : 'password'} autoComplete="new-password" placeholder="Tối thiểu 6 ký tự" value={password} onChange={(e) => setPassword(e.target.value)} style={{ paddingRight: 46 }} />
              <button type="button" className="control-action" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}>
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
            <PasswordStrength value={password} />
          </Field>
          <Field label="Nhập lại mật khẩu mới" htmlFor="confirm">
            <div className="control-wrap">
              <KeyRound size={18} />
              <input id="confirm" className="control" type={showPassword ? 'text' : 'password'} autoComplete="new-password" placeholder="Nhập lại mật khẩu" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            </div>
          </Field>
          <Button type="submit" size="lg" block loading={loading}>Đặt lại mật khẩu</Button>
          <div className="row-between" style={{ fontSize: 13.5 }}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setStep(1); setCode(''); setError(''); }}>Đổi email</button>
            <button type="button" className="btn btn-ghost btn-sm" disabled={cooldown > 0 || loading} onClick={requestCode}>
              {cooldown > 0 ? `Gửi lại sau ${cooldown}s` : 'Gửi lại mã'}
            </button>
          </div>
        </form>
      )}

      {step === 3 && (
        <div className="stack" style={{ justifyItems: 'center', textAlign: 'center' }}>
          <span className="empty-icon" style={{ width: 76, height: 76, borderRadius: 24, animation: 'pop-in 500ms var(--ease-spring)' }}><CheckCircle2 size={38} /></span>
          <p className="muted">Các phiên đăng nhập cũ đã được đăng xuất để bảo vệ tài khoản.</p>
          <Button size="lg" block onClick={() => navigate('/login', { state: { email: email.trim() } })}>Đăng nhập ngay</Button>
        </div>
      )}

      {step !== 3 && (
        <p className="muted" style={{ marginTop: 22, textAlign: 'center', fontSize: 14 }}>
          Nhớ ra mật khẩu? <Link to="/login" className="text-brand" style={{ fontWeight: 700 }}>Quay lại đăng nhập</Link>
        </p>
      )}
    </AuthLayout>
  );
}
