import { useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { BadgeCheck, KeyRound, UserRound } from 'lucide-react';
import { http } from '../../services/http';
import { Alert, Button, Field, useToast } from '../../components/ui';
import { VERIFY } from './ownerShared';
import BankAccountForm from '../../components/BankAccountForm';

const pickBiz = (p = {}) => ({ businessName: p.businessName || '', businessAddress: p.businessAddress || '' });
const pickMe = (p = {}) => ({ fullName: p.fullName || '', email: p.email || '', phone: p.phone || '' });

/** Business identity the admin verifies, plus the owner's own account and password. */
export default function OwnerProfilePage() {
  const { profile = {}, run, busy, load } = useOutletContext();
  const toast = useToast();
  const [biz, setBiz] = useState(() => pickBiz(profile));
  const [me, setMe] = useState(() => pickMe(profile));
  const [pwd, setPwd] = useState({ currentPassword: '', newPassword: '' });
  const [saving, setSaving] = useState('');
  useEffect(() => { setBiz(pickBiz(profile)); setMe(pickMe(profile)); }, [profile]);
  const [vLabel, vTone] = VERIFY[profile.ownerVerificationStatus] || VERIFY.NOT_SUBMITTED;

  const saveBiz = (e) => {
    e.preventDefault();
    run(() => http.put('/user/me', { ...pickMe(profile), ...biz }), 'Đã gửi hồ sơ kinh doanh cho quản trị viên');
  };

  const saveMe = async (e) => {
    e.preventDefault();
    setSaving('me');
    try {
      const res = await http.put('/user/me', me);
      const data = res?.data ?? res;
      const stored = JSON.parse(localStorage.getItem('user') || '{}');
      localStorage.setItem('user', JSON.stringify({ ...stored, fullName: data.fullName, email: data.email }));
      window.dispatchEvent(new Event('auth:changed'));
      toast.success('Đã lưu thông tin tài khoản');
      load();
    } catch (err) { toast.error('Không lưu được', err.message); } finally { setSaving(''); }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    if (pwd.newPassword.length < 6) { toast.error('Mật khẩu mới cần ít nhất 6 ký tự'); return; }
    setSaving('pwd');
    try {
      const res = await http.put('/user/change-password', pwd);
      setPwd({ currentPassword: '', newPassword: '' });
      toast.success(res?.message || 'Đã đổi mật khẩu');
    } catch (err) { toast.error('Không đổi được mật khẩu', err.message); } finally { setSaving(''); }
  };

  return (
    <div className="stack" style={{ '--stack-gap': '18px', maxWidth: 980 }}>
      <div>
        <span className="eyebrow-tag">Hồ sơ</span>
        <h1 className="h2" style={{ marginTop: 6 }}>{profile.businessName || 'Thông tin cơ sở'}</h1>
        <p className="muted" style={{ fontSize: 14 }}>Hồ sơ kinh doanh được quản trị viên xác minh để hiển thị bạn là đối tác chính thức. Mỗi lần đổi thông tin kinh doanh sẽ được xét lại.</p>
      </div>

      <form className="card card-pad stack" style={{ '--stack-gap': '14px' }} onSubmit={saveBiz}>
        <div className="row-between" style={{ flexWrap: 'wrap', gap: 10 }}>
          <h2 className="h3">Hồ sơ kinh doanh</h2>
          <span className={`badge ${vTone}`}>{vLabel}</span>
        </div>
        <Field label="Tên cơ sở / doanh nghiệp"><input className="control" required maxLength={150} value={biz.businessName} onChange={(e) => setBiz({ ...biz, businessName: e.target.value })} /></Field>
        <Field label="Địa chỉ kinh doanh"><input className="control" required maxLength={255} value={biz.businessAddress} onChange={(e) => setBiz({ ...biz, businessAddress: e.target.value })} /></Field>
        {profile.ownerVerificationNote && <Alert tone="danger">Ghi chú quản trị: {profile.ownerVerificationNote}</Alert>}
        <div><Button type="submit" loading={busy} icon={BadgeCheck}>Gửi hồ sơ xác minh</Button></div>
      </form>

      <BankAccountForm profile={profile} onSaved={load} />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 360px), 1fr))', gap: 18, alignItems: 'start' }}>
        <form className="card card-pad stack" onSubmit={saveMe}>
          <h2 className="h3">Người đại diện</h2>
          <Field label="Họ và tên"><input className="control" required maxLength={100} autoComplete="name" value={me.fullName} onChange={(e) => setMe({ ...me, fullName: e.target.value })} /></Field>
          <Field label="Email đăng nhập"><input type="email" className="control" required value={me.email} onChange={(e) => setMe({ ...me, email: e.target.value })} /></Field>
          <Field label="Số điện thoại" hint="Khách thấy số này khi cần liên hệ sân"><input type="tel" maxLength={13} className="control" value={me.phone} onChange={(e) => setMe({ ...me, phone: e.target.value })} /></Field>
          <div><Button type="submit" variant="soft" icon={UserRound} loading={saving === 'me'}>Lưu thông tin</Button></div>
        </form>
        <form className="card card-pad stack" onSubmit={changePassword}>
          <h2 className="h3">Đổi mật khẩu</h2>
          <Field label="Mật khẩu hiện tại"><input type="password" className="control" autoComplete="current-password" required value={pwd.currentPassword} onChange={(e) => setPwd({ ...pwd, currentPassword: e.target.value })} /></Field>
          <Field label="Mật khẩu mới" hint="6–72 ký tự"><input type="password" className="control" autoComplete="new-password" required value={pwd.newPassword} onChange={(e) => setPwd({ ...pwd, newPassword: e.target.value })} /></Field>
          <div className="row-between" style={{ flexWrap: 'wrap', gap: 10 }}>
            <Button type="submit" variant="soft" icon={KeyRound} loading={saving === 'pwd'}>Cập nhật mật khẩu</Button>
            <Link to="/forgot-password" className="muted" style={{ fontSize: 13 }}>Quên mật khẩu?</Link>
          </div>
        </form>
      </div>
    </div>
  );
}
