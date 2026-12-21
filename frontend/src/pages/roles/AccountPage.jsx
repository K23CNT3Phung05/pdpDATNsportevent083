import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { KeyRound, UserRound } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { http } from '../../services/http';
import { Button, Field, useToast } from '../../components/ui';

const pickMe = (p = {}) => ({ fullName: p.fullName || '', email: p.email || '', phone: p.phone || '' });

/** Own account (name, contact, password) for admins and organizers, who have no customer profile. */
export default function AccountPage() {
  const toast = useToast();
  const { role, roleLabel } = useAuth();
  const isAdmin = role === 'ADMIN';
  const [me, setMe] = useState(pickMe());
  const [pwd, setPwd] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [saving, setSaving] = useState('');

  const loadMe = () => http.get('/user/me').then((res) => setMe(pickMe(res?.data ?? res))).catch((err) => toast.error('Không tải được tài khoản', err.message));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { loadMe(); }, []);

  const saveMe = async (e) => {
    e.preventDefault();
    setSaving('me');
    try {
      const res = await http.put('/user/me', me);
      const data = res?.data ?? res;
      const stored = JSON.parse(localStorage.getItem('user') || '{}');
      localStorage.setItem('user', JSON.stringify({ ...stored, fullName: data.fullName, email: data.email }));
      window.dispatchEvent(new Event('auth:changed'));
      setMe(pickMe(data));
      toast.success('Đã lưu thông tin tài khoản');
    } catch (err) { toast.error('Không lưu được', err.message); } finally { setSaving(''); }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    if (pwd.newPassword.length < 6) { toast.error('Mật khẩu mới cần ít nhất 6 ký tự'); return; }
    if (pwd.newPassword !== pwd.confirm) { toast.error('Mật khẩu nhập lại không khớp'); return; }
    setSaving('pwd');
    try {
      const res = await http.put('/user/change-password', { currentPassword: pwd.currentPassword, newPassword: pwd.newPassword });
      setPwd({ currentPassword: '', newPassword: '', confirm: '' });
      toast.success(res?.message || 'Đã đổi mật khẩu');
    } catch (err) { toast.error('Không đổi được mật khẩu', err.message); } finally { setSaving(''); }
  };

  return (
    <div className={`stack${isAdmin ? '' : ' container page'}`} style={{ '--stack-gap': '18px', maxWidth: 980 }}>
      <div>
        <span className="eyebrow-tag">Tài khoản của tôi</span>
        <h1 className="h2" style={{ marginTop: 6 }}>{me.fullName || roleLabel}</h1>
        <p className="muted" style={{ fontSize: 14 }}>Thông tin đăng nhập của tài khoản {roleLabel.toLowerCase()}.{isAdmin && ' Nên đổi mật khẩu mặc định ngay sau khi triển khai.'}</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 360px), 1fr))', gap: 18, alignItems: 'start' }}>
        <form className="card card-pad stack" onSubmit={saveMe}>
          <h2 className="h3">Thông tin cá nhân</h2>
          <Field label="Họ và tên"><input className="control" required maxLength={100} autoComplete="name" value={me.fullName} onChange={(e) => setMe({ ...me, fullName: e.target.value })} /></Field>
          <Field label="Email đăng nhập"><input type="email" className="control" required value={me.email} onChange={(e) => setMe({ ...me, email: e.target.value })} /></Field>
          <Field label="Số điện thoại"><input type="tel" maxLength={13} className="control" value={me.phone} onChange={(e) => setMe({ ...me, phone: e.target.value })} /></Field>
          <div><Button type="submit" variant="soft" icon={UserRound} loading={saving === 'me'}>Lưu thông tin</Button></div>
        </form>
        <form className="card card-pad stack" onSubmit={changePassword}>
          <h2 className="h3">Đổi mật khẩu</h2>
          <Field label="Mật khẩu hiện tại"><input type="password" className="control" autoComplete="current-password" required value={pwd.currentPassword} onChange={(e) => setPwd({ ...pwd, currentPassword: e.target.value })} /></Field>
          <Field label="Mật khẩu mới" hint="6–72 ký tự"><input type="password" className="control" autoComplete="new-password" required value={pwd.newPassword} onChange={(e) => setPwd({ ...pwd, newPassword: e.target.value })} /></Field>
          <Field label="Nhập lại mật khẩu mới"><input type="password" className="control" autoComplete="new-password" required value={pwd.confirm} onChange={(e) => setPwd({ ...pwd, confirm: e.target.value })} /></Field>
          <div className="row-between" style={{ flexWrap: 'wrap', gap: 10 }}>
            <Button type="submit" variant="soft" icon={KeyRound} loading={saving === 'pwd'}>Cập nhật mật khẩu</Button>
            <Link to="/forgot-password" className="muted" style={{ fontSize: 13 }}>Quên mật khẩu?</Link>
          </div>
        </form>
      </div>
    </div>
  );
}
