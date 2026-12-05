import React, { useEffect, useMemo, useState } from 'react';
import { Search, ShieldCheck, UserRound, LockKeyhole, UnlockKeyhole } from 'lucide-react';
import adminApi from '../../services/api';

const verificationLabel = { NOT_SUBMITTED: 'Chưa nộp hồ sơ', PENDING: 'Chờ xác minh', VERIFIED: 'Đã xác minh', REJECTED: 'Cần bổ sung' };

export default function AdminUsersPage() {
  const [users, setUsers] = useState([]);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busyUser, setBusyUser] = useState(null);

  const loadUsers = async () => {
    try { const { data } = await adminApi.getAllUsers(); setUsers(data); setError(''); }
    catch (err) { setError(err?.response?.data?.message || 'Không tải được danh sách tài khoản.'); }
  };
  useEffect(() => { loadUsers(); }, []);

  const filteredUsers = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase('vi');
    return users.filter((user) => [user.fullName, user.email, user.phone, user.businessName, user.businessAddress]
      .filter(Boolean).join(' ').toLocaleLowerCase('vi').includes(needle));
  }, [users, query]);

  const handleToggleLock = async (user) => {
    setBusyUser(user.id); setError(''); setNotice('');
    try { await adminApi.toggleUserLock(user.id); setNotice('Đã cập nhật trạng thái tài khoản.'); await loadUsers(); }
    catch (err) { setError(err?.response?.data?.message || 'Không cập nhật được tài khoản.'); }
    finally { setBusyUser(null); }
  };

  const handleRoleChange = async (userId, role) => {
    setBusyUser(userId); setError(''); setNotice('');
    try { await adminApi.updateUserRole(userId, role); setNotice('Đã cập nhật vai trò.'); await loadUsers(); }
    catch (err) { setError(err?.response?.data?.message || 'Không cập nhật được vai trò.'); }
    finally { setBusyUser(null); }
  };

  const updateVerification = async (user, status) => {
    const note = status === 'REJECTED' ? window.prompt('Ghi rõ thông tin chủ sân cần bổ sung:') : '';
    if (status === 'REJECTED' && !note?.trim()) return;
    setBusyUser(user.id); setError(''); setNotice('');
    try {
      await adminApi.updateOwnerVerification(user.id, status, note || '');
      setNotice(status === 'VERIFIED' ? `Đã xác minh hồ sơ ${user.businessName}.` : 'Đã gửi yêu cầu bổ sung hồ sơ cho chủ sân.');
      await loadUsers();
    } catch (err) { setError(err?.response?.data?.message || 'Không cập nhật được hồ sơ chủ sân.'); }
    finally { setBusyUser(null); }
  };

  return <div className="space-y-5">
    <header className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-sm font-semibold text-indigo-700">Tài khoản & đối tác</p><h1 className="mt-1 text-2xl font-black text-slate-900">Quản lý người dùng</h1><p className="mt-1 text-sm text-slate-500">Xem thông tin chủ sân và duyệt hồ sơ kinh doanh trước khi hợp tác.</p></div><div className="rounded-2xl bg-white px-4 py-3 text-sm font-bold text-slate-700 shadow-sm">{users.length} tài khoản · {users.filter((user) => user.role === 'OWNER' && user.ownerVerificationStatus === 'PENDING').length} hồ sơ chờ duyệt</div></header>
    {notice && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">{notice}</div>}
    {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">{error}</div>}
    <label className="relative block max-w-xl"><Search size={17} className="absolute left-3 top-3 text-slate-400"/><input className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3 text-sm outline-none focus:border-indigo-500" placeholder="Tìm tên, email, số điện thoại, cơ sở" value={query} onChange={(e) => setQuery(e.target.value)}/></label>
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"><div className="overflow-x-auto"><table className="w-full min-w-[1050px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Người dùng</th><th className="px-4 py-3">Vai trò</th><th className="px-4 py-3">Tài khoản</th><th className="px-4 py-3">Hồ sơ chủ sân</th><th className="px-4 py-3">Thao tác</th></tr></thead><tbody>{filteredUsers.map((user) => <tr key={user.id} className="border-t border-slate-100 align-top hover:bg-slate-50/70"><td className="px-4 py-4"><div className="flex items-start gap-3"><span className="rounded-xl bg-indigo-50 p-2 text-indigo-700"><UserRound size={17}/></span><div><p className="font-bold text-slate-900">{user.fullName || 'Chưa cập nhật'}</p><p className="text-xs text-slate-500">{user.email}</p><p className="text-xs text-slate-500">{user.phone || 'Chưa có số điện thoại'}</p></div></div></td><td className="px-4 py-4"><select value={user.role} disabled={busyUser === user.id} onChange={(e) => handleRoleChange(user.id, e.target.value)} className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold"><option value="CUSTOMER">Khách hàng</option><option value="OWNER">Chủ sân</option><option value="ORGANIZER">Ban tổ chức</option><option value="ADMIN">Quản trị</option></select></td><td className="px-4 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${user.status === 'LOCKED' ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}`}>{user.status === 'LOCKED' ? 'Đã khóa' : 'Đang hoạt động'}</span></td><td className="px-4 py-4">{user.role === 'OWNER' ? <div className="max-w-xs"><p className="font-bold text-slate-800">{user.businessName || 'Chưa có tên cơ sở'}</p><p className="mt-1 text-xs text-slate-500">{user.businessAddress || 'Chưa có địa chỉ'}</p><p className="mt-1 text-xs text-slate-500">MST: {user.taxCode || 'Chưa cập nhật'}</p><span className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${user.ownerVerificationStatus === 'VERIFIED' ? 'bg-emerald-100 text-emerald-800' : user.ownerVerificationStatus === 'REJECTED' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800'}`}>{verificationLabel[user.ownerVerificationStatus] || verificationLabel.NOT_SUBMITTED}</span>{user.ownerVerificationNote && <p className="mt-1 text-xs text-rose-700">{user.ownerVerificationNote}</p>}</div> : <span className="text-xs text-slate-400">Không áp dụng</span>}</td><td className="px-4 py-4"><div className="flex flex-col items-start gap-2">{user.role === 'OWNER' && user.ownerVerificationStatus !== 'VERIFIED' && user.ownerVerificationStatus !== 'NOT_SUBMITTED' && <><button disabled={busyUser === user.id} onClick={() => updateVerification(user, 'VERIFIED')} className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50"><ShieldCheck size={14}/> Xác minh hồ sơ</button><button disabled={busyUser === user.id} onClick={() => updateVerification(user, 'REJECTED')} className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800 disabled:opacity-50">Yêu cầu bổ sung</button></>}{user.role === 'OWNER' && user.ownerVerificationStatus === 'VERIFIED' && <span className="text-xs font-semibold text-emerald-700">Đã xác nhận</span>}<button disabled={busyUser === user.id} onClick={() => handleToggleLock(user)} className={`inline-flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-bold disabled:opacity-50 ${user.status === 'LOCKED' ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-700'}`}>{user.status === 'LOCKED' ? <UnlockKeyhole size={14}/> : <LockKeyhole size={14}/>} {user.status === 'LOCKED' ? 'Mở khóa' : 'Khóa tài khoản'}</button></div></td></tr>)}</tbody></table></div>{filteredUsers.length === 0 && <div className="py-14 text-center text-sm text-slate-500">Không tìm thấy tài khoản phù hợp.</div>}</div>
  </div>;
}
