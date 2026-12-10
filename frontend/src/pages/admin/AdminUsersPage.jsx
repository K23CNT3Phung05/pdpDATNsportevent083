import { useEffect, useMemo, useState } from 'react';
import { LockKeyhole, Search, ShieldCheck, UnlockKeyhole, UsersRound } from 'lucide-react';
import { Alert, Button, EmptyState, Field, Modal, Skeleton, useToast } from '../../components/ui';
import { initials } from '../../context/AuthContext';
import { http } from '../../services/http';

const asList = (v) => (Array.isArray(v) ? v : Array.isArray(v?.data) ? v.data : []);
const ROLES = [['CUSTOMER', 'Khách hàng'], ['OWNER', 'Chủ sân'], ['ORGANIZER', 'Ban tổ chức'], ['ADMIN', 'Quản trị']];
const ROLE_LABEL = Object.fromEntries(ROLES);
const VERIFY = { NOT_SUBMITTED: ['Chưa nộp hồ sơ', ''], PENDING: ['Chờ xác minh', 'badge-warn'], VERIFIED: ['Đã xác minh', 'badge-ok'], REJECTED: ['Cần bổ sung', 'badge-danger'] };

/** Admin: accounts. Roles normally come from approved partner requests; locking stops sign-in. */
export default function AdminUsersPage() {
  const toast = useToast();
  const [users, setUsers] = useState(null);
  const [role, setRole] = useState('');
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [asking, setAsking] = useState(null); // { user, note }

  const load = () => http.get('/admin/users').then((d) => setUsers(asList(d))).catch((e) => { setUsers([]); toast.error('Không tải được tài khoản', e.message); });
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const shown = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('vi');
    return (users || [])
      .filter((u) => !role || (role === 'LOCKED' ? u.status === 'LOCKED' : role === 'VERIFY' ? u.role === 'OWNER' && u.ownerVerificationStatus === 'PENDING' : u.role === role))
      .filter((u) => !q || [u.fullName, u.email, u.phone, u.businessName].filter(Boolean).join(' ').toLocaleLowerCase('vi').includes(q));
  }, [users, role, query]);
  const count = (fn) => (users || []).filter(fn).length;

  const act = async (u, fn, ok) => {
    setBusyId(u.id);
    try { await fn(); toast.success(ok, u.fullName || u.email); await load(); return true; }
    catch (e) { toast.error('Không thực hiện được', e.message); return false; }
    finally { setBusyId(null); }
  };
  const toggleLock = (u) => {
    const locking = u.status !== 'LOCKED';
    if (!window.confirm(locking ? `Khóa tài khoản ${u.email}? Người dùng sẽ không đăng nhập được.` : `Mở khóa tài khoản ${u.email}?`)) return;
    act(u, () => http.put(`/admin/users/${u.id}/toggle-lock`), locking ? 'Đã khóa tài khoản' : 'Đã mở khóa tài khoản');
  };
  const changeRole = (u, next) => {
    if (next === u.role) return;
    if (!window.confirm(`Đổi vai trò ${u.email} từ ${ROLE_LABEL[u.role]} sang ${ROLE_LABEL[next]}?\nThông thường nên cấp quyền qua mục "Duyệt đối tác".`)) { setUsers([...users]); return; }
    act(u, () => http.put(`/admin/users/${u.id}/role`, { role: next }), `Đã đổi vai trò sang ${ROLE_LABEL[next]}`);
  };
  const verify = (u) => act(u, () => http.put(`/admin/users/${u.id}/owner-verification`, { status: 'VERIFIED', note: '' }), 'Đã xác minh hồ sơ chủ sân');
  const askMore = async () => {
    if (!asking.note.trim()) return;
    const ok = await act(asking.user, () => http.put(`/admin/users/${asking.user.id}/owner-verification`, { status: 'REJECTED', note: asking.note.trim() }), 'Đã yêu cầu bổ sung hồ sơ');
    if (ok) setAsking(null);
  };

  const FILTERS = [
    ['', `Tất cả (${count(() => true)})`],
    ...ROLES.map(([v, l]) => [v, `${l} (${count((u) => u.role === v)})`]),
    ['VERIFY', `Hồ sơ chờ xác minh (${count((u) => u.role === 'OWNER' && u.ownerVerificationStatus === 'PENDING')})`],
    ['LOCKED', `Đã khóa (${count((u) => u.status === 'LOCKED')})`],
  ];

  return (
    <div className="stack" style={{ '--stack-gap': '20px', fontFamily: 'var(--font)' }}>
      <div>
        <span className="eyebrow-tag">Tài khoản & đối tác</span>
        <h1 className="h2" style={{ marginTop: 6 }}>Người dùng</h1>
        <p className="muted" style={{ fontSize: 14 }}>Mọi người đăng ký là khách hàng; quyền Chủ sân / Ban tổ chức được cấp khi duyệt yêu cầu đối tác. Khóa tài khoản vi phạm để chặn đăng nhập.</p>
      </div>

      <div className="stack" style={{ '--stack-gap': '10px' }}>
        <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap' }}>
          {FILTERS.map(([v, l]) => <button key={v || 'all'} type="button" className="chip" aria-pressed={role === v} onClick={() => setRole(v)}>{l}</button>)}
        </div>
        <div className="control-wrap" style={{ position: 'relative', display: 'flex', alignItems: 'center', maxWidth: 520 }}>
          <Search size={17} /><input className="control" style={{ paddingLeft: 42 }} placeholder="Tên, email, số điện thoại, tên cơ sở..." value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Tìm tài khoản" />
        </div>
      </div>

      {users === null ? <Skeleton height={320} radius={18} /> : shown.length === 0 ? (
        <div className="card card-pad"><EmptyState icon={UsersRound} title="Không tìm thấy tài khoản">Thử bộ lọc hoặc từ khóa khác.</EmptyState></div>
      ) : (
        <div className="card table-wrap">
          <table className="table">
            <thead><tr><th>Người dùng</th><th>Vai trò</th><th>Trạng thái</th><th>Hồ sơ kinh doanh</th><th style={{ textAlign: 'right' }}>Thao tác</th></tr></thead>
            <tbody>
              {shown.map((u) => {
                const [vl, vt] = VERIFY[u.ownerVerificationStatus] || VERIFY.NOT_SUBMITTED;
                return (
                  <tr key={u.id}>
                    <td>
                      <div className="row" style={{ '--row-gap': '10px' }}>
                        <span className="avatar" style={{ flexShrink: 0 }}>{initials(u.fullName || u.email)}</span>
                        <div style={{ minWidth: 0 }}>
                          <strong>{u.fullName || 'Chưa cập nhật'}</strong><br />
                          <small className="muted">{u.email}{u.phone ? ` · ${u.phone}` : ''}</small>
                        </div>
                      </div>
                    </td>
                    <td>
                      <select className="control" style={{ height: 36, padding: '0 10px', fontSize: 13, width: 140 }} value={u.role} disabled={busyId === u.id} onChange={(e) => changeRole(u, e.target.value)} aria-label={`Vai trò của ${u.email}`}>
                        {ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                      </select>
                    </td>
                    <td><span className={`badge ${u.status === 'LOCKED' ? 'badge-danger' : 'badge-ok'}`}>{u.status === 'LOCKED' ? 'Đã khóa' : 'Hoạt động'}</span></td>
                    <td>
                      {u.role === 'OWNER' ? (
                        <div style={{ maxWidth: 260 }}>
                          <strong style={{ fontSize: 13.5 }}>{u.businessName || 'Chưa có tên cơ sở'}</strong> <span className={`badge ${vt}`}>{vl}</span><br />
                          <small className="muted">{u.businessAddress || 'Chưa có địa chỉ'}</small>
                          {u.ownerVerificationNote && <><br /><small style={{ color: 'var(--danger)' }}>{u.ownerVerificationNote}</small></>}
                        </div>
                      ) : <small className="muted">—</small>}
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      {u.role === 'OWNER' && ['PENDING', 'REJECTED'].includes(u.ownerVerificationStatus) && <>
                        <Button size="sm" variant="soft" icon={ShieldCheck} disabled={busyId === u.id} onClick={() => verify(u)}>Xác minh</Button>{' '}
                        {u.ownerVerificationStatus === 'PENDING' && <><Button size="sm" variant="ghost" disabled={busyId === u.id} onClick={() => setAsking({ user: u, note: '' })}>Yêu cầu bổ sung</Button>{' '}</>}
                      </>}
                      {u.role !== 'ADMIN' && (
                        <Button size="sm" variant="ghost" icon={u.status === 'LOCKED' ? UnlockKeyhole : LockKeyhole} disabled={busyId === u.id} onClick={() => toggleLock(u)}>{u.status === 'LOCKED' ? 'Mở khóa' : 'Khóa'}</Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={!!asking} onClose={() => setAsking(null)} title="Yêu cầu bổ sung hồ sơ"
        footer={<><Button variant="ghost" onClick={() => setAsking(null)}>Hủy</Button><Button disabled={!asking?.note.trim()} loading={busyId === asking?.user.id} onClick={askMore}>Gửi yêu cầu</Button></>}>
        {asking && (
          <div className="stack" style={{ '--stack-gap': '12px' }}>
            <Alert tone="info">{asking.user.businessName || asking.user.fullName} sẽ nhận thông báo kèm nội dung cần bổ sung.</Alert>
            <Field label="Nội dung cần bổ sung"><textarea className="control" rows={3} value={asking.note} onChange={(e) => setAsking({ ...asking, note: e.target.value })} placeholder="Ví dụ: Địa chỉ cơ sở chưa rõ, vui lòng ghi đầy đủ số nhà, đường, phường." /></Field>
          </div>
        )}
      </Modal>
    </div>
  );
}
