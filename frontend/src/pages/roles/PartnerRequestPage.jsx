// Gửi yêu cầu trở thành chủ sân hoặc ban tổ chức để admin duyệt
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Building2, CheckCircle2, Clock3, FileText, Phone, ShieldCheck, Trophy, XCircle } from 'lucide-react';
import { Alert, Button, EmptyState, Field, Reveal, Skeleton, timeAgo, useToast } from '../../components/ui';
import { ROLE_HOME, ROLE_LABELS, useAuth } from '../../context/AuthContext';
import { http } from '../../services/http';

const OPTIONS = [
  {
    value: 'OWNER',
    title: 'Chủ sân',
    icon: Building2,
    perks: ['Đăng sân, khung giờ và bảng giá', 'Nhận và xác nhận lịch đặt', 'Bán đồ uống, dụng cụ tại sân', 'Phí nền tảng tính theo % lịch khách đặt qua app và đơn shop, khách vãng lai bạn tự nhập không tính phí'],
    orgLabel: 'Tên cơ sở sân',
    orgPlaceholder: 'VD: Cụm sân Pickleball Ánh Dương',
  },
  {
    value: 'ORGANIZER',
    title: 'Ban tổ chức',
    icon: Trophy,
    perks: ['Tạo giải đấu và nhận đăng ký đội', 'Xếp lịch, nhập kết quả trận', 'Bảng xếp hạng tự động'],
    orgLabel: 'Tên đơn vị / câu lạc bộ',
    orgPlaceholder: 'VD: CLB Cầu lông Quận 7',
  },
];

const STATUS = {
  PENDING: { label: 'Đang chờ duyệt', tone: 'badge-warn', icon: Clock3 },
  APPROVED: { label: 'Đã duyệt', tone: 'badge-ok', icon: CheckCircle2 },
  REJECTED: { label: 'Bị từ chối', tone: 'badge-danger', icon: XCircle },
  CANCELLED: { label: 'Đã hủy', tone: '', icon: XCircle },
};

const EMPTY = { organizationName: '', organizationAddress: '', contactPhone: '', reason: '' };

export default function PartnerRequestPage() {
  const { role, refreshProfile } = useAuth();
  const toast = useToast();
  const [requestedRole, setRequestedRole] = useState('OWNER');
  const [form, setForm] = useState(EMPTY);
  const [requests, setRequests] = useState(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    try {
      const list = await http.get('/user/role-requests');
      setRequests(list);
      if (list.some((r) => r.status === 'APPROVED')) refreshProfile();
    } catch (err) {
      setRequests([]);
      toast.error('Không tải được yêu cầu', err.message);
    }
  };

  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const pending = requests?.find((r) => r.status === 'PENDING');
  const option = OPTIONS.find((o) => o.value === requestedRole);
  const update = (key) => (event) => { setForm((f) => ({ ...f, [key]: event.target.value })); setError(''); };

  // CN: Gui yeu cau lam doi tac (chu san / ban to chuc)
  const submit = async (event) => {
    event.preventDefault();
    if (!form.organizationName.trim() || !form.reason.trim()) { setError('Vui lòng nhập tên đơn vị và lý do đăng ký.'); return; }
    if (requestedRole === 'OWNER' && !form.organizationAddress.trim()) { setError('Chủ sân cần nhập địa chỉ cơ sở.'); return; }
    setSubmitting(true);
    try {
      await http.post('/user/role-requests', { requestedRole, ...form });
      toast.success('Đã gửi yêu cầu', 'Quản trị viên sẽ xét duyệt và thông báo cho bạn.');
      setForm(EMPTY);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const cancel = async (id) => {
    try {
      await http.put(`/user/role-requests/${id}/cancel`);
      toast.info('Đã hủy yêu cầu');
      load();
    } catch (err) {
      toast.error('Không hủy được yêu cầu', err.message);
    }
  };

  if (role === 'OWNER' || role === 'ORGANIZER' || role === 'ADMIN') {
    return (
      <section className="container page">
        <div className="card card-pad">
          <EmptyState icon={ShieldCheck} title={`Bạn đã là ${ROLE_LABELS[role]}`} action={<Link to={ROLE_HOME[role]} className="btn btn-primary">Đến bảng điều khiển <ArrowRight size={16} /></Link>}>
            Tài khoản của bạn đã có quyền đối tác trên SportEvent.
          </EmptyState>
        </div>
      </section>
    );
  }

  return (
    <section className="container page">
      <Reveal className="stack" style={{ '--stack-gap': '8px', marginBottom: 28 }}>
        <span className="eyebrow-tag">Hợp tác cùng SportEvent</span>
        <h1 className="h1">Trở thành đối tác</h1>
        <p className="lead muted" style={{ maxWidth: 640 }}>Gửi hồ sơ để được cấp quyền quản lý sân hoặc tổ chức giải đấu. Quản trị viên sẽ xét duyệt và phản hồi qua thông báo.</p>
      </Reveal>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 420px), 1fr))', gap: 24, alignItems: 'start' }}>
        <Reveal className="card card-pad" delay={60}>
          {pending ? (
            <EmptyState icon={Clock3} title="Yêu cầu đang được xét duyệt" action={<Button variant="ghost" onClick={() => cancel(pending.id)}>Hủy yêu cầu</Button>}>
              Bạn đã gửi yêu cầu trở thành <strong>{ROLE_LABELS[pending.requestedRole]}</strong> cho “{pending.organizationName}” {timeAgo(pending.createdAt)}. Chúng tôi sẽ thông báo khi có kết quả.
            </EmptyState>
          ) : (
            <form onSubmit={submit} className="stack" noValidate>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                {OPTIONS.map(({ value, title, icon: Icon, perks }) => (
                  <button key={value} type="button" className="role-card-opt" aria-pressed={requestedRole === value} onClick={() => setRequestedRole(value)} style={{ padding: 16 }}>
                    <Icon size={22} />
                    <strong style={{ fontSize: 15 }}>{title}</strong>
                    <ul style={{ margin: 0, paddingLeft: 16, color: 'var(--muted)', fontSize: 12, lineHeight: 1.6 }}>
                      {perks.map((p) => <li key={p}>{p}</li>)}
                    </ul>
                  </button>
                ))}
              </div>

              <Alert tone="danger">{error}</Alert>

              <Field label={option.orgLabel} htmlFor="org">
                <input id="org" className="control" placeholder={option.orgPlaceholder} value={form.organizationName} onChange={update('organizationName')} />
              </Field>
              <Field label={requestedRole === 'OWNER' ? 'Địa chỉ cơ sở' : 'Địa chỉ hoạt động'} htmlFor="addr" hint={requestedRole === 'OWNER' ? 'Bắt buộc với chủ sân' : 'Không bắt buộc'}>
                <input id="addr" className="control" placeholder="Số nhà, đường, phường, tỉnh/thành" value={form.organizationAddress} onChange={update('organizationAddress')} />
              </Field>
              <Field label="Số điện thoại liên hệ" htmlFor="phone" hint="Mặc định dùng số trong hồ sơ">
                <div className="control-wrap"><Phone size={17} /><input id="phone" className="control" type="tel" maxLength={13} value={form.contactPhone} onChange={update('contactPhone')} /></div>
              </Field>
              <Field label="Giới thiệu ngắn" htmlFor="reason" hint="Quy mô, số sân hoặc kinh nghiệm tổ chức giải...">
                <textarea id="reason" className="control" rows={4} value={form.reason} onChange={update('reason')} />
              </Field>
              <Button type="submit" size="lg" loading={submitting}>Gửi yêu cầu xét duyệt</Button>
            </form>
          )}
        </Reveal>

        <Reveal className="card card-pad" delay={120}>
          <h2 className="h3" style={{ marginBottom: 14 }}>Lịch sử yêu cầu</h2>
          {requests === null ? (
            <div className="stack">{[0, 1].map((i) => <Skeleton key={i} height={64} radius={14} />)}</div>
          ) : requests.length === 0 ? (
            <EmptyState icon={FileText} title="Chưa có yêu cầu nào">Yêu cầu bạn gửi sẽ hiển thị tại đây cùng kết quả xét duyệt.</EmptyState>
          ) : (
            <div className="stack" style={{ '--stack-gap': '10px' }}>
              {requests.map((r) => {
                const s = STATUS[r.status] || STATUS.PENDING;
                return (
                  <article key={r.id} className="card" style={{ padding: 14, boxShadow: 'none' }}>
                    <div className="row-between">
                      <strong style={{ fontSize: 14 }}>{ROLE_LABELS[r.requestedRole]} · {r.organizationName}</strong>
                      <span className={`badge ${s.tone}`}><s.icon size={13} /> {s.label}</span>
                    </div>
                    <p className="muted" style={{ fontSize: 12.5, marginTop: 4 }}>Gửi {timeAgo(r.createdAt)}{r.reviewedAt ? ` · Xử lý ${timeAgo(r.reviewedAt)}` : ''}</p>
                    {r.adminNote && <p style={{ fontSize: 13, marginTop: 8, color: r.status === 'REJECTED' ? 'var(--danger)' : 'var(--ink-2)' }}>Phản hồi: {r.adminNote}</p>}
                  </article>
                );
              })}
            </div>
          )}
        </Reveal>
      </div>
    </section>
  );
}
