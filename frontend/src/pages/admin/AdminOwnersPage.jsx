import { Fragment, useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Download, Search } from 'lucide-react';
import { ColumnChart } from '../../components/charts';
import { Button, EmptyState, Skeleton, formatVnd, useToast } from '../../components/ui';
import { http } from '../../services/http';

// CN: Admin - theo doi tung chu san (so san, van hanh, doanh thu) va tong doanh thu toan he thong
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const PERIODS = [
  ['month', 'Tháng này', () => { const d = new Date(); return [ymd(new Date(d.getFullYear(), d.getMonth(), 1)), ymd(new Date(d.getFullYear(), d.getMonth() + 1, 0))]; }],
  ['last', 'Tháng trước', () => { const d = new Date(); return [ymd(new Date(d.getFullYear(), d.getMonth() - 1, 1)), ymd(new Date(d.getFullYear(), d.getMonth(), 0))]; }],
  ['year', 'Năm nay', () => { const d = new Date(); return [ymd(new Date(d.getFullYear(), 0, 1)), ymd(new Date(d.getFullYear(), 11, 31))]; }],
  ['custom', 'Tùy chọn', null],
];
const SERIES = [{ label: 'Tiền sân', color: 'var(--chart-1)' }, { label: 'Tiền quầy & shop', color: 'var(--chart-2)' }];
const ACCOUNT = { ACTIVE: ['Đang hoạt động', 'badge-ok'], LOCKED: ['Đã khóa', 'badge-danger'], PENDING: ['Chờ duyệt', 'badge-warn'], REJECTED: ['Bị từ chối', 'badge-danger'] };
const VENUE = { APPROVED: ['Đang hoạt động', 'badge-ok'], PENDING: ['Chờ duyệt', 'badge-warn'], REJECTED: ['Bị từ chối', 'badge-danger'] };
const csvCell = (v) => `"${String(v ?? '').replaceAll('"', '""')}"`;
const dmy = (s) => (s ? String(s).slice(0, 10).split('-').reverse().join('/') : '—');

export default function AdminOwnersPage() {
  const toast = useToast();
  const [period, setPeriod] = useState('month');
  const [range, setRange] = useState(PERIODS[0][2]());
  const [data, setData] = useState(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(null);

  useEffect(() => {
    if (!range[0] || !range[1] || range[0] > range[1]) return;
    setData(null);
    http.get(`/admin/owners/report?from=${range[0]}&to=${range[1]}`)
      .then(setData).catch((e) => { setData({ ownerRows: [], months: [], sports: [], totals: {} }); toast.error('Không tải được báo cáo', e.message); });
  }, [range]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (id) => { setPeriod(id); const p = PERIODS.find((x) => x[0] === id); if (p[2]) setRange(p[2]()); };
  const t = data?.totals || {};
  const owners = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data?.ownerRows || []).filter((o) => !q || [o.fullName, o.email, o.phone, o.businessName, ...o.venues.map((v) => v.name)]
      .some((s) => String(s || '').toLowerCase().includes(q)));
  }, [data, query]);
  const months = (data?.months || []).map((m) => {
    const [y, mo] = m.month.split('-');
    return { key: m.month, label: `T${Number(mo)}`, long: `Tháng ${Number(mo)}/${y}`, values: [m.court, m.shop], count: m.bookings };
  });

  const exportCsv = () => {
    const head = ['Chủ sân', 'Email', 'Điện thoại', 'Tình trạng', 'Sân', 'Đang hoạt động', 'Sân con', 'Lịch đặt', 'Đã chơi xong', 'Đã hủy',
      'Tỷ lệ hủy %', 'Tiền sân', 'Tiền quầy & shop', 'Tổng đã thu', 'Còn phải thu', 'Voucher SportEvent bù'];
    const body = [];
    owners.forEach((o) => {
      const f = o.figures;
      body.push([o.fullName, o.email, o.phone, ACCOUNT[o.status]?.[0] || o.status, o.venueCount, o.approvedVenues, o.courts, f.bookings, f.completed, f.cancelled,
        f.cancelRate, f.court, f.shop, f.total, f.unpaid, f.voucher]);
      o.venues.forEach((v) => body.push([`  · ${v.name}`, v.sportName, v.provinceName, VENUE[v.status]?.[0] || v.status, 1, v.active && v.status === 'APPROVED' ? 1 : 0,
        v.courts, v.figures.bookings, v.figures.completed, v.figures.cancelled, v.figures.cancelRate, v.figures.court, v.figures.shop, v.figures.total, v.figures.unpaid, v.figures.voucher]));
    });
    body.push(['Toàn hệ thống', '', '', '', data.venues, data.approvedVenues, data.courts, t.bookings, t.completed, t.cancelled, t.cancelRate, t.court, t.shop, t.total, t.unpaid, t.voucher]);
    const csv = '﻿' + [head, ...body].map((x) => x.map(csvCell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = `chu-san-doanh-thu-${range[0]}-${range[1]}.csv`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="stack" style={{ '--stack-gap': '20px', fontFamily: 'var(--font)' }}>
      <div className="row-between" style={{ flexWrap: 'wrap', alignItems: 'flex-end', gap: 12 }}>
        <div>
          <span className="eyebrow-tag">Trung tâm quản trị</span>
          <h1 className="h2" style={{ marginTop: 6 }}>Chủ sân & doanh thu</h1>
          <p className="muted" style={{ fontSize: 14 }}>Mỗi tài khoản chủ sân có bao nhiêu sân, vận hành ra sao và thu được bao nhiêu. Bấm vào một chủ sân để xem từng sân.</p>
        </div>
        <Button variant="soft" icon={Download} onClick={exportCsv} disabled={!data || !owners.length}>Xuất Excel</Button>
      </div>

      <div className="row" style={{ '--row-gap': '10px', flexWrap: 'wrap' }}>
        <div className="segmented" role="group" aria-label="Kỳ báo cáo">
          {PERIODS.map(([id, label]) => <button key={id} type="button" aria-pressed={period === id} onClick={() => pick(id)}>{label}</button>)}
        </div>
        {period === 'custom' && (
          <>
            <input className="control" type="date" aria-label="Từ ngày" value={range[0]} max={range[1]} onChange={(e) => setRange([e.target.value, range[1]])} style={{ width: 170 }} />
            <span className="muted">đến</span>
            <input className="control" type="date" aria-label="Đến ngày" value={range[1]} min={range[0]} onChange={(e) => setRange([range[0], e.target.value])} style={{ width: 170 }} />
          </>
        )}
        <small className="muted">{dmy(range[0])} – {dmy(range[1])} · tính theo ngày chơi; đơn quầy và shop tính theo ngày mua</small>
      </div>

      {data === null ? <div className="stat-grid">{[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} height={92} radius={16} />)}</div> : (
        <>
          <div className="stat-grid">
            <div className="stat-tile"><small>Tổng đã thu toàn hệ thống</small><strong>{formatVnd(t.total)}</strong><small className="muted">Sân {formatVnd(t.court)} · quầy & shop {formatVnd(t.shop)}</small></div>
            <div className="stat-tile"><small>Còn phải thu</small><strong style={{ color: t.unpaid > 0 ? 'var(--danger)' : undefined }}>{formatVnd(t.unpaid)}</strong><small className="muted">Lịch đã xác nhận, đơn chưa trả</small></div>
            <div className="stat-tile"><small>Voucher SportEvent bù cho chủ sân</small><strong>{formatVnd(t.voucher)}</strong><small className="muted">Khoản admin chi khi đối soát</small></div>
            <div className="stat-tile"><small>Lịch đặt</small><strong>{t.bookings ?? 0}</strong><small className="muted">{t.completed ?? 0} đã chơi xong · hủy {t.cancelRate ?? 0}%</small></div>
            <div className="stat-tile"><small>Chủ sân</small><strong>{data.owners}</strong><small className="muted">{data.venues} sân · {data.approvedVenues} đang hoạt động · {data.courts} sân con</small></div>
          </div>

          <div className="card card-pad stack">
            <div><h2 className="h3">Doanh thu 12 tháng của toàn hệ thống</h2><p className="muted" style={{ fontSize: 13 }}>Tiền đã thu của mọi sân, tới hết tháng {dmy(range[1]).slice(3)}. Rê chuột lên cột để xem chi tiết.</p></div>
            <ColumnChart rows={months} series={SERIES} height={240} averageLabel="TB/tháng" note="Doanh thu toàn hệ thống theo tháng" />
          </div>

          {data.sports?.length > 0 && (
            <div className="card card-pad stack">
              <h2 className="h3">Theo môn thể thao</h2>
              <div className="table-wrap"><table className="table">
                <thead><tr><th>Môn</th><th style={{ textAlign: 'right' }}>Sân</th><th style={{ textAlign: 'right' }}>Lịch</th><th style={{ textAlign: 'right' }}>Tiền sân</th><th style={{ textAlign: 'right' }}>Quầy & shop</th><th style={{ textAlign: 'right' }}>Tổng</th></tr></thead>
                <tbody>{data.sports.map((s) => (
                  <tr key={s.sportName}><td>{s.sportName}</td><td style={{ textAlign: 'right' }}>{s.venues}</td><td style={{ textAlign: 'right' }}>{s.bookings}</td>
                    <td style={{ textAlign: 'right' }}>{formatVnd(s.court)}</td><td style={{ textAlign: 'right' }}>{formatVnd(s.shop)}</td><td style={{ textAlign: 'right', fontWeight: 600 }}>{formatVnd(s.court + s.shop)}</td></tr>
                ))}</tbody>
              </table></div>
            </div>
          )}

          <div className="card card-pad stack">
            <div className="row-between" style={{ flexWrap: 'wrap', gap: 10 }}>
              <h2 className="h3">Từng chủ sân ({owners.length})</h2>
              <div className="control-wrap" style={{ flex: '0 1 320px' }}>
                <Search size={17} /><input className="control" type="search" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Tìm chủ sân" placeholder="Tên, email, SĐT, tên sân…" />
              </div>
            </div>
            {owners.length === 0 ? <EmptyState title="Không có chủ sân phù hợp">{query ? 'Thử từ khóa khác.' : 'Chưa có tài khoản chủ sân nào.'}</EmptyState> : (
              <div className="table-wrap"><table className="table table-wide">
                <thead><tr>
                  <th>Chủ sân</th><th>Sân</th><th style={{ textAlign: 'right' }}>Lịch</th><th style={{ textAlign: 'right' }}>Hủy</th>
                  <th style={{ textAlign: 'right' }}>Tiền sân</th><th style={{ textAlign: 'right' }}>Quầy & shop</th><th style={{ textAlign: 'right' }}>Tổng đã thu</th>
                  <th style={{ textAlign: 'right' }}>Còn phải thu</th><th>Có khách gần nhất</th>
                </tr></thead>
                <tbody>{owners.map((o) => {
                  const f = o.figures; const isOpen = open === o.id;
                  return (
                    <Fragment key={o.id}>
                      <tr style={{ cursor: 'pointer' }} onClick={() => setOpen(isOpen ? null : o.id)} aria-expanded={isOpen}>
                        <td>
                          <div className="row" style={{ '--row-gap': '6px', alignItems: 'flex-start' }}>
                            {isOpen ? <ChevronDown size={16} style={{ marginTop: 2 }} /> : <ChevronRight size={16} style={{ marginTop: 2 }} />}
                            <div>
                              <strong>{o.fullName}</strong>
                              <div className="muted" style={{ fontSize: 12.5 }}>{o.email}{o.phone ? ` · ${o.phone}` : ''}</div>
                              <div className="row" style={{ '--row-gap': '4px', flexWrap: 'wrap', marginTop: 4 }}>
                                <span className={`badge ${ACCOUNT[o.status]?.[1] || ''}`}>{ACCOUNT[o.status]?.[0] || o.status}</span>
                                {!o.bankAccount && <span className="badge badge-warn">Chưa có tài khoản nhận tiền</span>}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td><strong>{o.venueCount}</strong> sân<div className="muted" style={{ fontSize: 12.5 }}>{o.approvedVenues} hoạt động{o.pendingVenues ? ` · ${o.pendingVenues} chờ duyệt` : ''}{o.hiddenVenues ? ` · ${o.hiddenVenues} tạm ẩn` : ''} · {o.courts} sân con</div></td>
                        <td style={{ textAlign: 'right' }}>{f.bookings}<div className="muted" style={{ fontSize: 12.5 }}>{f.completed} xong</div></td>
                        <td style={{ textAlign: 'right', color: f.cancelRate >= 30 ? 'var(--danger)' : undefined }}>{f.cancelRate}%</td>
                        <td style={{ textAlign: 'right' }}>{formatVnd(f.court)}</td>
                        <td style={{ textAlign: 'right' }}>{formatVnd(f.shop)}</td>
                        <td style={{ textAlign: 'right', fontWeight: 600 }}>{formatVnd(f.total)}</td>
                        <td style={{ textAlign: 'right', color: f.unpaid > 0 ? 'var(--danger)' : undefined }}>{formatVnd(f.unpaid)}</td>
                        <td>{dmy(o.lastPlayDate)}</td>
                      </tr>
                      {isOpen && (
                        <tr><td colSpan={9} style={{ background: 'var(--surface-2)' }}>
                          {o.venues.length === 0 ? <p className="muted">Chủ sân chưa đăng sân nào.</p> : (
                            <table className="table" style={{ background: 'var(--surface)' }}>
                              <thead><tr><th>Sân</th><th>Tình trạng</th><th style={{ textAlign: 'right' }}>Sân con</th><th style={{ textAlign: 'right' }}>Lịch</th><th style={{ textAlign: 'right' }}>Giờ bán</th>
                                <th style={{ textAlign: 'right' }}>Hủy</th><th style={{ textAlign: 'right' }}>Đánh giá</th><th style={{ textAlign: 'right' }}>Tiền sân</th><th style={{ textAlign: 'right' }}>Quầy & shop</th><th style={{ textAlign: 'right' }}>Còn phải thu</th></tr></thead>
                              <tbody>{o.venues.map((v) => (
                                <tr key={v.id}>
                                  <td><strong>{v.name}</strong><div className="muted" style={{ fontSize: 12.5 }}>{v.sportName}{v.provinceName ? ` · ${v.provinceName}` : ''}</div></td>
                                  <td><span className={`badge ${v.active ? VENUE[v.status]?.[1] || '' : ''}`}>{v.active ? VENUE[v.status]?.[0] || v.status : 'Tạm ẩn'}</span></td>
                                  <td style={{ textAlign: 'right' }}>{v.courts}</td>
                                  <td style={{ textAlign: 'right' }}>{v.figures.bookings}{v.figures.walkIns ? <div className="muted" style={{ fontSize: 12 }}>{v.figures.walkIns} khách tại quầy</div> : null}</td>
                                  <td style={{ textAlign: 'right' }}>{Math.round(v.figures.hours)}h</td>
                                  <td style={{ textAlign: 'right' }}>{v.figures.cancelRate}%</td>
                                  <td style={{ textAlign: 'right' }}>{v.reviewCount ? `${Number(v.rating).toFixed(1)} (${v.reviewCount})` : '—'}</td>
                                  <td style={{ textAlign: 'right' }}>{formatVnd(v.figures.court)}</td>
                                  <td style={{ textAlign: 'right' }}>{formatVnd(v.figures.shop)}</td>
                                  <td style={{ textAlign: 'right' }}>{formatVnd(v.figures.unpaid)}</td>
                                </tr>
                              ))}</tbody>
                            </table>
                          )}
                        </td></tr>
                      )}
                    </Fragment>
                  );
                })}</tbody>
              </table></div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
