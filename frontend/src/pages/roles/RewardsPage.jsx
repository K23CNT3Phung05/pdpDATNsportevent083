// Ưu đãi & điểm thưởng: hạng thành viên, đổi điểm lấy voucher, voucher đang có
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDownRight, ArrowUpRight, CalendarCheck2, Coins, Copy, Crown, Gift, History, MapPin, Sparkles, Ticket, Trophy,
} from 'lucide-react';
import { Alert, Button, EmptyState, Modal, Reveal, Skeleton, formatVnd, timeAgo, useToast } from '../../components/ui';
import { http } from '../../services/http';

const STATUS_LABEL = { AVAILABLE: ['Dùng được', 'badge-ok'], USED: ['Đã dùng', ''], EXPIRED: ['Hết hạn', 'badge-danger'] };
const rewardValue = (r) => (r.discountType === 'PERCENT' ? `-${Math.round(r.discountValue)}%` : `-${formatVnd(r.discountValue)}`);
const ticketValue = (v) => (v.discountType === 'PERCENT' ? `${Math.round(v.discountValue)}%` : `${Math.round(v.discountValue / 1000)}K`);

export default function RewardsPage() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [walletTab, setWalletTab] = useState('AVAILABLE');
  const [confirm, setConfirm] = useState(null);
  const [redeeming, setRedeeming] = useState(false);

  const load = () => http.get('/loyalty/me').then((d) => { setData(d); setError(''); }).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  const wallet = useMemo(() => (data?.vouchers || []).filter((v) => (walletTab === 'AVAILABLE' ? v.status === 'AVAILABLE' : v.status !== 'AVAILABLE')), [data, walletTab]);

  const copy = async (code) => {
    try { await navigator.clipboard.writeText(code); toast.success('Đã sao chép mã', code); } catch { toast.info('Mã voucher', code); }
  };

  // CN: Doi diem lay voucher
  const redeem = async () => {
    setRedeeming(true);
    try {
      const v = await http.post('/loyalty/redeem', { rewardId: confirm.id });
      toast.success('Đổi quà thành công', `Mã ${v.code} đã vào ví voucher của bạn.`);
      setConfirm(null);
      setWalletTab('AVAILABLE');
      await load();
    } catch (e) {
      toast.error('Không đổi được quà', e.message);
    } finally {
      setRedeeming(false);
    }
  };

  if (error && !data) {
    return <section className="container page"><Alert tone="danger">{error}</Alert></section>;
  }

  if (!data) {
    return (
      <section className="container page stack" style={{ '--stack-gap': '20px' }}>
        <Skeleton height={220} radius={28} />
        <div className="reward-grid">{[0, 1, 2, 3].map((i) => <Skeleton key={i} height={170} radius={18} />)}</div>
      </section>
    );
  }

  const milestoneDone = data.milestoneEvery - data.bookingsToNextMilestone;

  return (
    <section className="container page stack" style={{ '--stack-gap': '28px' }}>
      <Reveal className="stack" style={{ '--stack-gap': '6px' }}>
        <span className="eyebrow-tag">SportEvent Rewards</span>
        <h1 className="h1">Ưu đãi & điểm thưởng</h1>
        <p className="lead muted">Đặt sân càng nhiều, ưu đãi càng lớn: tích điểm mỗi lịch hoàn thành, lên hạng để nhân điểm và đổi lấy voucher giảm giá.</p>
      </Reveal>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 380px), 1fr))', gap: 20, alignItems: 'stretch' }}>
        <Reveal className={`loyal-card tier-${data.tier.key}`}>
          <div className="row-between" style={{ position: 'relative' }}>
            <span className="row" style={{ '--row-gap': '8px', fontWeight: 700 }}><Crown size={18} /> Hạng {data.tier.name}</span>
            <span style={{ fontSize: 12.5, opacity: .85 }}>Tích điểm x{data.tier.multiplier}</span>
          </div>
          <div style={{ marginTop: 22, position: 'relative' }}>
            <small style={{ opacity: .85, fontWeight: 600 }}>Điểm hiện có</small>
            <div className="loyal-points">{data.balance.toLocaleString('vi-VN')}</div>
          </div>
          <div style={{ marginTop: 22, position: 'relative' }}>
            <div className="row-between" style={{ fontSize: 13, marginBottom: 8, opacity: .92 }}>
              <span>{data.nextTier ? `Còn ${data.pointsToNextTier.toLocaleString('vi-VN')} điểm để lên hạng ${data.nextTier.name}` : 'Bạn đã đạt hạng cao nhất 🎉'}</span>
              <span>{data.tierProgress}%</span>
            </div>
            <div className="loyal-bar"><i style={{ width: `${data.tierProgress}%` }} /></div>
            <p style={{ fontSize: 12, opacity: .75, marginTop: 8 }}>Tổng điểm tích lũy: {data.lifetime.toLocaleString('vi-VN')} (xét hạng, không trừ khi đổi quà)</p>
          </div>
        </Reveal>

        <Reveal className="card card-pad stack" delay={60} style={{ '--stack-gap': '14px' }}>
          <div className="row" style={{ '--row-gap': '10px' }}><CalendarCheck2 size={20} className="text-brand" /><h2 className="h3">Thưởng đặt sân thường xuyên</h2></div>
          <p className="muted" style={{ fontSize: 14 }}>Cứ mỗi <strong>{data.milestoneEvery} lịch hoàn thành</strong> bạn được thưởng thêm <strong>{data.milestoneBonus} điểm</strong>.</p>
          <div className="milestone" aria-label={`${milestoneDone}/${data.milestoneEvery} lịch`}>
            {Array.from({ length: data.milestoneEvery }, (_, i) => <i key={i} className={i < milestoneDone ? 'on' : ''} />)}
          </div>
          <p style={{ fontSize: 13.5, fontWeight: 600 }}>Còn {data.bookingsToNextMilestone} lịch nữa để nhận +{data.milestoneBonus} điểm</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
            <div className="stat-tile"><small>Lịch hoàn thành</small><strong>{data.completedBookings}</strong></div>
            <div className="stat-tile"><small>Voucher khả dụng</small><strong>{data.vouchers.filter((v) => v.status === 'AVAILABLE').length}</strong></div>
            <div className="stat-tile"><small>Tích điểm</small><strong style={{ fontSize: 15 }}>{formatVnd(data.pointUnit)} = 1 điểm</strong></div>
          </div>
          <Link to="/venues" className="btn btn-primary"><MapPin size={16} /> Đặt sân để tích điểm</Link>
        </Reveal>
      </div>

      <Reveal className="stack" style={{ '--stack-gap': '14px' }}>
        <div className="row-between" style={{ flexWrap: 'wrap' }}>
          <div className="row" style={{ '--row-gap': '10px' }}><Gift size={20} className="text-brand" /><h2 className="h2">Đổi điểm lấy voucher</h2></div>
          <span className="badge badge-warn"><Coins size={13} /> {data.balance.toLocaleString('vi-VN')} điểm</span>
        </div>
        <div className="reward-grid">
          {data.rewards.map((r) => {
            const enough = data.balance >= r.pointsCost;
            return (
              <article key={r.id} className="reward">
                <div className="row-between"><span className="reward-value">{rewardValue(r)}</span><Ticket size={22} className="text-brand" /></div>
                <div>
                  <strong style={{ fontSize: 15 }}>{r.title}</strong>
                  <p className="muted" style={{ fontSize: 13 }}>{r.description} · hạn {r.validDays} ngày</p>
                </div>
                <div className="row-between">
                  <span className="reward-cost"><Coins size={15} /> {r.pointsCost} điểm</span>
                  <Button size="sm" variant={enough ? 'primary' : 'ghost'} disabled={!enough} onClick={() => setConfirm(r)}>{enough ? 'Đổi ngay' : `Thiếu ${r.pointsCost - data.balance}`}</Button>
                </div>
                {!enough && <div className="loyal-bar" style={{ background: 'var(--line)', height: 6 }}><i style={{ width: `${Math.min(100, (data.balance / r.pointsCost) * 100)}%`, background: 'var(--brand-500)' }} /></div>}
              </article>
            );
          })}
        </div>
      </Reveal>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 420px), 1fr))', gap: 20, alignItems: 'start' }}>
        <Reveal className="card card-pad stack" style={{ '--stack-gap': '14px' }}>
          <div className="row-between" style={{ flexWrap: 'wrap' }}>
            <div className="row" style={{ '--row-gap': '10px' }}><Ticket size={20} className="text-brand" /><h2 className="h3">Ví voucher</h2></div>
            <div className="segmented">
              <button type="button" aria-pressed={walletTab === 'AVAILABLE'} onClick={() => setWalletTab('AVAILABLE')}>Dùng được</button>
              <button type="button" aria-pressed={walletTab !== 'AVAILABLE'} onClick={() => setWalletTab('OTHER')}>Đã dùng / hết hạn</button>
            </div>
          </div>
          {wallet.length === 0 ? (
            <EmptyState icon={Ticket} title={walletTab === 'AVAILABLE' ? 'Chưa có voucher khả dụng' : 'Chưa có voucher đã dùng'}>
              {walletTab === 'AVAILABLE' ? 'Đổi điểm ở trên để nhận voucher, rồi chọn voucher khi đặt sân.' : 'Voucher đã dùng hoặc hết hạn sẽ hiển thị ở đây.'}
            </EmptyState>
          ) : wallet.map((v) => {
            const [label, tone] = STATUS_LABEL[v.status] || STATUS_LABEL.USED;
            return (
              <div key={v.id} className={`ticket${v.status !== 'AVAILABLE' ? ' is-off' : ''}`}>
                <span className="ticket-left"><strong>{ticketValue(v)}</strong><small>GIẢM</small></span>
                <span className="ticket-body">
                  <span className="row-between"><strong>{v.title}</strong><span className={`badge ${tone}`}>{label}</span></span>
                  <p>{v.description}</p>
                  <span className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap' }}>
                    <span className="ticket-code">{v.code}</span>
                    {v.status === 'AVAILABLE' && <button type="button" className="btn btn-ghost btn-sm" onClick={() => copy(v.code)}><Copy size={14} /> Sao chép</button>}
                    <small className="muted">HSD {new Date(v.expiresAt).toLocaleDateString('vi-VN')}</small>
                  </span>
                </span>
              </div>
            );
          })}
        </Reveal>

        <Reveal className="card card-pad" delay={60}>
          <div className="row" style={{ '--row-gap': '10px', marginBottom: 6 }}><History size={20} className="text-brand" /><h2 className="h3">Lịch sử điểm</h2></div>
          {data.history.length === 0 ? (
            <EmptyState icon={History} title="Chưa có biến động điểm">Điểm được cộng khi chủ sân xác nhận lịch đặt của bạn đã hoàn thành.</EmptyState>
          ) : data.history.map((h) => {
            const plus = h.points > 0;
            return (
              <div key={h.id} className="hist-row">
                <span className="notif-icon" style={{ background: plus ? 'var(--brand-50)' : 'var(--danger-bg)', color: plus ? 'var(--brand-700)' : 'var(--danger)' }}>
                  {h.type === 'BONUS' ? <Sparkles size={16} /> : plus ? <ArrowUpRight size={16} /> : <ArrowDownRight size={16} />}
                </span>
                <div style={{ minWidth: 0 }}>
                  <p style={{ fontSize: 14, fontWeight: 600 }}>{h.description}</p>
                  <small className="muted">{timeAgo(h.createdAt)}</small>
                </div>
                <span className={`hist-pts ${plus ? 'plus' : 'minus'}`}>{plus ? '+' : ''}{h.points}</span>
              </div>
            );
          })}
        </Reveal>
      </div>

      <Reveal className="stack" style={{ '--stack-gap': '14px' }}>
        <div className="row" style={{ '--row-gap': '10px' }}><Trophy size={20} className="text-brand" /><h2 className="h2">Hạng thành viên</h2></div>
        <div className="tier-steps">
          {data.tiers.map((t) => {
            const current = t.key === data.tier.key;
            const done = data.lifetime >= t.minPoints && !current;
            return (
              <div key={t.key} className={`tier-step${current ? ' is-current' : ''}${done ? ' is-done' : ''}`}>
                <div className="row-between"><strong>{t.name}</strong>{current && <span className="badge badge-ok">Hiện tại</span>}</div>
                <p className="muted" style={{ fontSize: 12.5, margin: '4px 0 8px' }}>Từ {t.minPoints.toLocaleString('vi-VN')} điểm tích lũy</p>
                <ul style={{ margin: 0, paddingLeft: 16, fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.7 }}>{t.perks.map((p) => <li key={p}>{p}</li>)}</ul>
              </div>
            );
          })}
        </div>
        <Alert tone="info">
          <strong>Cách tính điểm:</strong> 1 điểm cho mỗi {formatVnd(data.pointUnit)} của lịch đặt đã hoàn thành và thanh toán, nhân hệ số hạng. Voucher giảm vào tiền sân, mỗi lịch dùng 1 voucher, áp dụng tại các sân tham gia chương trình ưu đãi SportEvent (SportEvent bù phần giảm cho chủ sân); voucher chào mừng chỉ dùng cho lịch đặt đầu tiên; hủy lịch thì voucher được hoàn lại ví nếu còn hạn.
        </Alert>
      </Reveal>

      <Modal open={Boolean(confirm)} onClose={() => setConfirm(null)} title="Xác nhận đổi quà"
        footer={<><Button variant="ghost" onClick={() => setConfirm(null)}>Để sau</Button><Button loading={redeeming} onClick={redeem}>Đổi {confirm?.pointsCost} điểm</Button></>}>
        {confirm && (
          <div className="stack" style={{ '--stack-gap': '10px' }}>
            <p>Bạn dùng <strong>{confirm.pointsCost} điểm</strong> để nhận voucher <strong>{confirm.title}</strong>.</p>
            <p className="muted" style={{ fontSize: 14 }}>{confirm.description}. Hạn sử dụng {confirm.validDays} ngày kể từ hôm nay.</p>
            <Alert tone="warn">Còn lại sau khi đổi: {(data.balance - confirm.pointsCost).toLocaleString('vi-VN')} điểm. Điểm đã đổi không hoàn lại.</Alert>
          </div>
        )}
      </Modal>
    </section>
  );
}
