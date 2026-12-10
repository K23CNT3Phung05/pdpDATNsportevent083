import { Link, useOutletContext } from 'react-router-dom';
import { Building2, ChevronRight, MapPin, Plus } from 'lucide-react';
import { Button, EmptyState, formatVnd } from '../../components/ui';
import { venueImage, venueImageFallback } from '../../utils/sportImages';
import { VENUE_STATUS, liveStatus, plusDays, revenueFor, today } from './ownerShared';

/** The owner's courts only — each opens its own page for schedule, prices, counter and revenue. */
export default function OwnerVenuesPage() {
  const { venues, bookings, orders, products, venueActions } = useOutletContext();
  const from = plusDays(-29);
  const sorted = [...venues].sort((a, b) => (a.active === false) - (b.active === false));

  return (
    <div className="stack" style={{ '--stack-gap': '18px' }}>
      <div className="row-between" style={{ flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <div>
          <span className="eyebrow-tag">Sân của tôi</span>
          <h1 className="h2" style={{ marginTop: 6 }}>{venues.filter((v) => v.active !== false).length} sân đang kinh doanh</h1>
          <p className="muted" style={{ fontSize: 14 }}>Mỗi sân có giá, khung giờ và quầy hàng riêng. Bạn chỉ thấy và quản lý sân của mình.</p>
        </div>
        <Button icon={Plus} onClick={venueActions.add}>Thêm sân</Button>
      </div>

      {venues.length === 0 ? (
        <div className="card card-pad"><EmptyState icon={Building2} title="Chưa có sân" action={<Button icon={Plus} onClick={venueActions.add}>Thêm sân</Button>}>Sân bạn thêm hiển thị ngay trên trang đặt sân của khách.</EmptyState></div>
      ) : (
        <div className="card table-wrap">
          <table className="table table-wide">
            <thead><tr><th>Sân</th><th>Trạng thái</th><th>Lúc này</th><th style={{ textAlign: 'right' }}>Giá gốc</th><th style={{ textAlign: 'right' }}>Mặt hàng</th><th style={{ textAlign: 'right' }}>Doanh thu 30 ngày</th><th /></tr></thead>
            <tbody>
              {sorted.map((v) => {
                const [label, tone] = v.active === false ? ['Ngừng kinh doanh', ''] : VENUE_STATUS[v.status] || [v.status, ''];
                const s = liveStatus(v, bookings);
                const rev = revenueFor({ bookings, orders, from, to: today(), venueId: v.id });
                return (
                  <tr key={v.id} style={{ opacity: v.active === false ? 0.6 : 1 }}>
                    <td>
                      <Link to={`/owner/venues/${v.id}`} className="row" style={{ '--row-gap': '12px', color: 'inherit' }}>
                        <img src={venueImage(v, 160)} onError={venueImageFallback(v, 160)} alt="" style={{ width: 56, height: 42, borderRadius: 8, objectFit: 'cover', flexShrink: 0 }} />
                        <span style={{ minWidth: 0 }}><strong>{v.name}</strong><br /><small className="muted"><MapPin size={11} style={{ display: 'inline', verticalAlign: -1 }} /> {v.sportName} · {v.address}</small></span>
                      </Link>
                    </td>
                    <td><span className={`badge ${tone}`}>{label}</span></td>
                    <td>{s.state === 'busy' ? <span style={{ color: '#b45309', fontWeight: 700 }}>Có khách đến {s.until}</span> : s.state === 'free' ? <span style={{ color: 'var(--brand-700)', fontWeight: 700 }}>Trống · {s.freeLater.length} ca chưa bán</span> : <span className="muted">—</span>}</td>
                    <td style={{ textAlign: 'right' }}>{formatVnd(v.pricePerHour)}/giờ</td>
                    <td style={{ textAlign: 'right' }}>{products.filter((p) => p.venueId === v.id).length}</td>
                    <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatVnd(rev.total)}</td>
                    <td><Link to={`/owner/venues/${v.id}`} className="btn btn-sm btn-ghost">Quản lý <ChevronRight size={14} /></Link></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
