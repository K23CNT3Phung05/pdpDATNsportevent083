import { useEffect, useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { CalendarRange, ChevronLeft, ChevronRight, Clock3, Download, ShoppingBag, Ticket, TrendingDown, TrendingUp, Users } from 'lucide-react';
import { http, unwrap } from '../../services/http';
import { ColumnChart, WeekHourHeatmap } from '../../components/charts';
import { Button, Modal, formatVnd } from '../../components/ui';
import { TransferQr } from '../admin/PlatformSettlements';
import { revenueFor, slotRange, today, ymd } from './ownerShared';

const GRAINS = [['day', 'Theo ngày'], ['month', 'Theo tháng'], ['year', 'Theo năm']];
const dateOf = (y, m, d) => ymd(new Date(y, m, d));
const nf = (v, digits = 1) => v.toLocaleString('vi-VN', { maximumFractionDigits: digits });
const csvCell = (v) => `"${String(v ?? '').replaceAll('"', '""')}"`;

/** Columns of the chart for the chosen grain: days of a month, months of a year, or the last five years. */
function buildBuckets(grain, y, m) {
  const now = today();
  if (grain === 'day') {
    const n = new Date(y, m + 1, 0).getDate();
    return Array.from({ length: n }, (_, i) => {
      const d = dateOf(y, m, i + 1);
      const dow = new Date(y, m, i + 1).getDay();
      return { key: d, from: d, to: d, label: String(i + 1), weekend: dow === 0 || dow === 6, long: new Date(y, m, i + 1).toLocaleDateString('vi-VN', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' }), current: d === now, future: d > now };
    });
  }
  if (grain === 'month') {
    return Array.from({ length: 12 }, (_, i) => {
      const from = dateOf(y, i, 1); const to = dateOf(y, i + 1, 0);
      return { key: from, from, to, label: `T${i + 1}`, long: `Tháng ${i + 1}/${y}`, current: now >= from && now <= to, future: from > now };
    });
  }
  return Array.from({ length: 5 }, (_, i) => {
    const yy = y - 4 + i; const from = `${yy}-01-01`;
    return { key: from, from, to: `${yy}-12-31`, label: String(yy), long: `Năm ${yy}`, current: now.startsWith(String(yy)), future: from > now };
  });
}

const SERIES = [{ label: 'Tiền sân', color: 'var(--chart-1)' }, { label: 'Tiền quầy', color: 'var(--chart-2)' }];
const AVG_LABEL = { day: 'TB/ngày', month: 'TB/tháng', year: 'TB/năm' };

/** Court revenue at the base, counter sales on top; optional running total. */
function RevenueColumns({ data, cumulative, grain }) {
  const rows = useMemo(() => {
    // The running total stops at the last period that has happened or already has money in.
    const last = data.reduce((idx, d, i) => (!d.future || d.court + d.counter > 0 ? i : idx), -1);
    let c = 0; let k = 0;
    return data.map((d, i) => {
      if (cumulative) { if (i <= last) { c += d.court; k += d.counter; } }
      const values = cumulative ? (i > last ? [0, 0] : [c, k]) : [d.court, d.counter];
      return { ...d, values, long: cumulative ? `${d.long} · lũy kế` : d.long, count: cumulative ? 0 : d.count };
    });
  }, [data, cumulative]);
  return <ColumnChart rows={rows} series={SERIES} height={260} average={!cumulative} averageLabel={AVG_LABEL[grain]} note="Doanh thu theo kỳ" />;
}

function Delta({ now, before, label }) {
  if (!before) return <small className="muted">{now ? `Chưa có số liệu ${label}` : '—'}</small>;
  const pct = Math.round(((now - before) / before) * 100);
  const up = pct >= 0;
  return (
    <small style={{ color: up ? 'var(--brand-700)' : 'var(--danger)', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
      {up ? <TrendingUp size={14} /> : <TrendingDown size={14} />}{up ? '+' : ''}{pct}% so với {label}
    </small>
  );
}

/** Owner revenue by day / month / year, with comparisons and the numbers that drive pricing decisions. */
export default function OwnerRevenuePage() {
  const { venues, bookings, orders } = useOutletContext();
  const now = new Date();
  const [grain, setGrain] = useState('day');
  const [cursor, setCursor] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const [venue, setVenue] = useState('');
  const [cumulative, setCumulative] = useState(false);
  const [view, setView] = useState('chart');
  const venueId = venue ? Number(venue) : undefined;
  const { y, m } = cursor;
  const [voucherMonths, setVoucherMonths] = useState([]);
  const [fees, setFees] = useState(null);
  useEffect(() => {
    http.get('/owner/platform-fees').then((r) => setFees(unwrap(r))).catch(() => setFees(null));
    http.get('/owner/settlements').then((r) => setVoucherMonths(unwrap(r) || [])).catch(() => setVoucherMonths([]));
  }, []);
  // Monthly settlement with SportEvent: platform fee owed minus voucher discounts SportEvent paid for.
  const openMonths = voucherMonths.filter((x) => x.status === 'OPEN' && x.direction !== 'NONE');
  const youOwe = openMonths.filter((x) => x.direction === 'OWNER_PAYS').reduce((s, x) => s + (x.net - x.settledNet), 0);
  const owedToYou = openMonths.filter((x) => x.direction === 'PLATFORM_PAYS').reduce((s, x) => s + (x.settledNet - x.net), 0);
  const [payMonth, setPayMonth] = useState(null);

  const step = (dir) => setCursor(({ y: cy, m: cm }) => {
    if (grain !== 'day') return { y: cy + dir, m: cm };
    const d = new Date(cy, cm + dir, 1);
    return { y: d.getFullYear(), m: d.getMonth() };
  });
  const canNext = grain === 'day' ? y * 12 + m < now.getFullYear() * 12 + now.getMonth() : y < now.getFullYear();
  const periodLabel = grain === 'day' ? `Tháng ${m + 1}/${y}` : grain === 'month' ? `Năm ${y}` : `${y - 4} – ${y}`;

  const period = grain === 'day' ? { from: dateOf(y, m, 1), to: dateOf(y, m + 1, 0), name: `tháng ${m + 1}/${y}` } : { from: `${y}-01-01`, to: `${y}-12-31`, name: `năm ${y}` };
  const prev = grain === 'day' ? { from: dateOf(y, m - 1, 1), to: dateOf(y, m, 0), name: 'tháng trước' } : { from: `${y - 1}-01-01`, to: `${y - 1}-12-31`, name: 'năm trước' };
  // A period still in progress is compared with the same stretch of the previous one ("cùng kỳ").
  const todayStr = today();
  if (todayStr >= period.from && todayStr <= period.to) {
    const elapsed = Math.round((new Date(todayStr) - new Date(period.from)) / 86400000);
    const sameSpan = ymd(new Date(new Date(`${prev.from}T12:00:00`).getTime() + elapsed * 86400000));
    if (sameSpan < prev.to) prev.to = sameSpan;
    prev.name = `cùng kỳ ${prev.name}`;
  }

  const data = useMemo(() => buildBuckets(grain, y, m).map((b) => {
    const r = revenueFor({ bookings, orders, from: b.from, to: b.to, venueId });
    return { ...b, court: r.court, counter: r.counter, count: r.count, unpaid: r.unpaid };
  }), [grain, y, m, bookings, orders, venueId]);

  const total = useMemo(() => revenueFor({ bookings, orders, ...period, venueId }), [bookings, orders, period.from, period.to, venueId]); // eslint-disable-line react-hooks/exhaustive-deps
  const before = useMemo(() => revenueFor({ bookings, orders, ...prev, venueId }), [bookings, orders, prev.from, prev.to, venueId]); // eslint-disable-line react-hooks/exhaustive-deps

  const insights = useMemo(() => {
    const inPeriod = bookings.filter((b) => (!venueId || b.venueId === venueId) && b.bookingDate >= period.from && b.bookingDate <= period.to);
    const live = inPeriod.filter((b) => b.status !== 'CANCELLED');
    const cancelled = inPeriod.length - live.length;
    const byHour = new Map(); const slots = []; const byCustomer = new Map();
    live.forEach((b) => {
      const start = slotRange(b)[0];
      if (start != null) {
        const h = Math.floor(start / 60);
        byHour.set(h, (byHour.get(h) || 0) + 1);
        slots.push({ day: new Date(`${b.bookingDate}T12:00:00`).getDay(), hour: h });
      }
      const key = b.customerPhone || b.customerName || 'Khách lẻ';
      const c = byCustomer.get(key) || { key, name: b.customerName || 'Khách lẻ', phone: b.customerPhone, count: 0, spend: 0 };
      c.count += 1; c.spend += Number(b.totalPrice || 0); byCustomer.set(key, c);
    });
    const byProduct = new Map();
    orders.filter((o) => o.status !== 'CANCELLED' && (!venueId || o.venueId === venueId))
      .filter((o) => { const d = String(o.createdAt || '').slice(0, 10); return d >= period.from && d <= period.to; })
      .forEach((o) => {
        const p = byProduct.get(o.productName) || { key: o.productName, qty: 0, revenue: 0 };
        p.qty += Number(o.quantity || 0); p.revenue += Number(o.totalAmount || 0); byProduct.set(o.productName, p);
      });
    return {
      cancelled, cancelRate: inPeriod.length ? Math.round((cancelled / inPeriod.length) * 100) : 0,
      hours: [...byHour.entries()].map(([h, n]) => ({ label: `${String(h).padStart(2, '0')}:00`, value: n })),
      slots,
      customers: [...byCustomer.values()].sort((a, b) => b.count - a.count || b.spend - a.spend).slice(0, 5),
      products: [...byProduct.values()].sort((a, b) => b.qty - a.qty).slice(0, 5),
    };
  }, [bookings, orders, period.from, period.to, venueId]); // eslint-disable-line react-hooks/exhaustive-deps

  const best = data.reduce((a, b) => ((b.court + b.counter) > (a ? a.court + a.counter : 0) ? b : a), null);
  const peakHour = insights.hours.reduce((a, b) => (b.value > (a?.value || 0) ? b : a), null);
  const avgTicket = total.paidCount ? total.total / total.paidCount : 0;

  const venueRows = useMemo(() => venues.filter((v) => v.active !== false || bookings.some((b) => b.venueId === v.id)).map((v) => {
    const r = revenueFor({ bookings, orders, ...period, venueId: v.id });
    const nDays = Math.max(1, Math.round((new Date(period.to) - new Date(period.from)) / 86400000) + 1);
    const capacity = (v.slots || []).length * nDays;
    return { v, r, fill: capacity ? Math.round((r.count / capacity) * 100) : 0 };
  }).sort((a, b) => b.r.total - a.r.total), [venues, bookings, orders, period.from, period.to]); // eslint-disable-line react-hooks/exhaustive-deps
  const allVenuesTotal = venueRows.reduce((s, x) => s + x.r.total, 0);

  const exportCsv = () => {
    const head = ['Kỳ', 'Số lịch', 'Tiền sân', 'Tiền quầy', 'Tổng đã thu', 'Chưa thu'];
    const body = data.map((d) => [d.long, d.count, d.court, d.counter, d.court + d.counter, d.unpaid]);
    const csv = '﻿' + [head, ...body].map((x) => x.map(csvCell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = `doanh-thu-${grain}-${periodLabel.replace(/[^0-9]+/g, '-')}.csv`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="stack" style={{ '--stack-gap': '18px' }}>
      <div className="row-between" style={{ flexWrap: 'wrap', alignItems: 'flex-end', gap: 12 }}>
        <div>
          <span className="eyebrow-tag">Doanh thu</span>
          <h1 className="h2" style={{ marginTop: 6 }}>{formatVnd(total.total)}</h1>
          <div className="row" style={{ '--row-gap': '10px', flexWrap: 'wrap' }}>
            <span className="muted" style={{ fontSize: 14 }}>Đã thu {period.name}{venueId ? ` · ${venues.find((v) => v.id === venueId)?.name}` : ' · tất cả sân'}</span>
            <Delta now={total.total} before={before.total} label={prev.name} />
          </div>
        </div>
        <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap' }}>
          {venues.length > 1 && (
            <select className="control" style={{ width: 210 }} value={venue} onChange={(e) => setVenue(e.target.value)} aria-label="Lọc theo sân">
              <option value="">Tất cả sân</option>
              {venues.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </select>
          )}
          <Button variant="soft" icon={Download} onClick={exportCsv}>Xuất Excel</Button>
        </div>
      </div>

      <div className="stat-grid">
        <div className="stat-tile tone-ok"><small>Tiền sân đã thu</small><strong>{formatVnd(total.court)}</strong>{total.discount > 0 && <small className="muted">+{formatVnd(total.discount)} voucher SportEvent bù</small>}</div>
        <div className="stat-tile"><small>Tiền quầy đã thu</small><strong>{formatVnd(total.counter)}</strong></div>
        <div className={`stat-tile${total.unpaid ? ' tone-danger' : ''}`}><small>Còn phải thu</small><strong>{formatVnd(total.unpaid)}</strong></div>
        <div className="stat-tile"><small>Lịch · giờ đã bán</small><strong>{total.count} · {nf(total.hours)}h</strong></div>
        <div className="stat-tile"><small>Trung bình mỗi lịch</small><strong>{formatVnd(Math.round(avgTicket))}</strong></div>
        <div className={`stat-tile${insights.cancelRate >= 20 ? ' tone-danger' : ''}`}><small>Tỷ lệ hủy</small><strong>{insights.cancelRate}%</strong><small className="muted">{insights.cancelled} lịch bị hủy</small></div>      </div>

      <section className="card card-pad stack" style={{ '--stack-gap': '16px' }}>
        <div className="row-between" style={{ flexWrap: 'wrap', gap: 10 }}>
          <div className="segmented">{GRAINS.map(([k, l]) => <button key={k} type="button" aria-pressed={grain === k} onClick={() => setGrain(k)}>{l}</button>)}</div>
          <div className="row" style={{ '--row-gap': '6px' }}>
            <button type="button" className="icon-btn" onClick={() => step(-1)} aria-label="Kỳ trước"><ChevronLeft size={18} /></button>
            <strong style={{ minWidth: 120, textAlign: 'center' }}><CalendarRange size={15} style={{ display: 'inline', verticalAlign: -2, marginRight: 6 }} />{periodLabel}</strong>
            <button type="button" className="icon-btn" onClick={() => step(1)} disabled={!canNext} aria-label="Kỳ sau"><ChevronRight size={18} /></button>
          </div>
          <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap' }}>
            <div className="segmented">
              <button type="button" aria-pressed={!cumulative} onClick={() => setCumulative(false)}>Từng kỳ</button>
              <button type="button" aria-pressed={cumulative} onClick={() => setCumulative(true)}>Lũy kế</button>
            </div>
            <div className="segmented">
              <button type="button" aria-pressed={view === 'chart'} onClick={() => setView('chart')}>Biểu đồ</button>
              <button type="button" aria-pressed={view === 'table'} onClick={() => setView('table')}>Bảng</button>
            </div>
          </div>
        </div>
        {view === 'chart' ? <RevenueColumns data={data} cumulative={cumulative} grain={grain} /> : (
          <div className="table-wrap" style={{ maxHeight: 360, overflowY: 'auto' }}>
            <table className="table">
              <thead><tr><th>Kỳ</th><th style={{ textAlign: 'right' }}>Lịch</th><th style={{ textAlign: 'right' }}>Tiền sân</th><th style={{ textAlign: 'right' }}>Tiền quầy</th><th style={{ textAlign: 'right' }}>Tổng đã thu</th><th style={{ textAlign: 'right' }}>Còn phải thu</th></tr></thead>
              <tbody>
                {data.map((d) => (
                  <tr key={d.key} style={{ fontWeight: d.current ? 700 : undefined, opacity: d.future ? 0.55 : 1 }}>
                    <td>{d.long}</td><td style={{ textAlign: 'right' }}>{d.count}</td><td style={{ textAlign: 'right' }}>{formatVnd(d.court)}</td>
                    <td style={{ textAlign: 'right' }}>{formatVnd(d.counter)}</td><td style={{ textAlign: 'right', fontWeight: 800 }}>{formatVnd(d.court + d.counter)}</td>
                    <td style={{ textAlign: 'right' }}>{formatVnd(d.unpaid)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="muted" style={{ fontSize: 13 }}>
          {best && best.court + best.counter > 0 ? <>Cao nhất: <b>{best.long}</b> với {formatVnd(best.court + best.counter)}. </> : null}
          {peakHour ? <>Khung giờ đông khách nhất {period.name}: <b>{peakHour.label}</b>.</> : null}
        </p>
      </section>

      <section className="card card-pad stack" style={{ '--stack-gap': '12px' }}>
        <div>
          <h2 className="h3"><Clock3 size={17} style={{ display: 'inline', verticalAlign: -3, marginRight: 6 }} />Giờ và ngày khách hay đặt</h2>
          <p className="muted" style={{ fontSize: 13 }}>Mỗi ô là số lịch bắt đầu vào giờ đó trong {period.name}. Ô đậm là giờ đông: tăng giá; ô nhạt là giờ vắng: giảm giá ở tab “Giá & khung giờ” của từng sân.</p>
        </div>
        <WeekHourHeatmap items={insights.slots} />
      </section>

      <div className="admin-dash-grid" style={{ alignItems: 'start' }}>
        <section className="card card-pad stack" style={{ '--stack-gap': '10px' }}>
          <h2 className="h3"><Users size={17} style={{ display: 'inline', verticalAlign: -3, marginRight: 6 }} />Khách quen</h2>
          {insights.customers.length === 0 ? <p className="muted" style={{ fontSize: 13.5 }}>Chưa có khách trong kỳ.</p> : insights.customers.map((c, i) => (
            <div key={c.key} className="todo-row">
              <span className="todo-icon">{i + 1}</span>
              <span style={{ flex: 1, minWidth: 0 }}><b>{c.name}</b><br /><small className="muted">{c.phone || 'Chưa có SĐT'} · {c.count} lần đặt</small></span>
              <strong>{formatVnd(c.spend)}</strong>
            </div>
          ))}
        </section>
        <div className="stack" style={{ '--stack-gap': '18px' }}>
          <section className="card card-pad stack" style={{ '--stack-gap': '10px' }}>
            <div className="row-between"><h2 className="h3"><ShoppingBag size={17} style={{ display: 'inline', verticalAlign: -3, marginRight: 6 }} />Mặt hàng bán chạy</h2><Link to="/owner/orders" className="btn btn-sm btn-ghost">Đơn quầy</Link></div>
            {insights.products.length === 0 ? <p className="muted" style={{ fontSize: 13.5 }}>Chưa bán được mặt hàng nào trong kỳ.</p> : insights.products.map((p, i) => (
              <div key={p.key} className="todo-row">
                <span className="todo-icon">{i + 1}</span>
                <span style={{ flex: 1, minWidth: 0 }}><b>{p.key}</b><br /><small className="muted">Đã bán {p.qty}</small></span>
                <strong>{formatVnd(p.revenue)}</strong>
              </div>
            ))}
          </section>
          <section className="card card-pad stack" style={{ '--stack-gap': '10px' }}>
            <div>
              <h2 className="h3"><Ticket size={17} style={{ display: 'inline', verticalAlign: -3, marginRight: 6 }} />Đối soát với SportEvent</h2>
              <p className="muted" style={{ fontSize: 13 }}>
                SportEvent thu {fees ? `${fees.bookingFeePercent}%` : 'một phần'} tiền sân của lịch khách đặt qua app (lịch bạn tự nhập cho khách vãng lai không tính) và {fees ? `${fees.shopFeePercent}%` : 'một phần'} đơn hàng shop (không tính phí ship).
                Tiền voucher SportEvent giảm cho khách của bạn được trừ vào đó; cuối tháng chỉ chuyển phần chênh lệch.
              </p>
            </div>
            <div className="row" style={{ '--row-gap': '10px' }}>
              <div className={`stat-tile${youOwe ? ' tone-warn' : ''}`} style={{ flex: 1 }}><small>Bạn cần chuyển SportEvent</small><strong>{formatVnd(youOwe)}</strong></div>
              <div className={`stat-tile${owedToYou ? ' tone-ok' : ''}`} style={{ flex: 1 }}><small>SportEvent sẽ chuyển bạn</small><strong>{formatVnd(owedToYou)}</strong></div>
            </div>
            {voucherMonths.length === 0 ? <p className="muted" style={{ fontSize: 13.5 }}>Chưa có lịch qua app hay đơn hàng hoàn tất nào.</p> : voucherMonths.slice(0, 4).map((x) => {
              const [yy, mm] = String(x.month).split('-');
              const rest = x.net - x.settledNet;
              const open = x.status === 'OPEN' && x.direction !== 'NONE';
              return (
                <div key={x.month} className="todo-row" style={{ flexWrap: 'wrap' }}>
                  <span style={{ flex: 1, minWidth: 0 }}><b>Tháng {Number(mm)}/{yy}</b><br />
                    <small className="muted">Phí {formatVnd(x.bookingFee + x.shopFee)} · voucher −{formatVnd(x.voucherAmount)}{x.status === 'SETTLED' && x.settledAt ? ` · đối soát ${new Date(x.settledAt).toLocaleDateString('vi-VN')}` : ''}</small></span>
                  <span className={`badge ${!open ? 'badge-ok' : x.direction === 'OWNER_PAYS' ? 'badge-warn' : 'badge-info'}`}>{!open ? 'Đã đối soát' : x.direction === 'OWNER_PAYS' ? 'Bạn cần chuyển' : 'Chờ SportEvent chuyển'}</span>
                  <strong>{formatVnd(Math.abs(rest))}</strong>
                  {open && x.direction === 'OWNER_PAYS' && <Button size="sm" variant="soft" onClick={() => setPayMonth(x)}>Mã QR chuyển phí</Button>}
                </div>
              );
            })}
          </section>
          <Modal open={!!payMonth} onClose={() => setPayMonth(null)} title={payMonth ? `Chuyển phí nền tảng tháng ${payMonth.month.slice(5)}/${payMonth.month.slice(0, 4)}` : ''}>
            {payMonth && (
              <div className="row" style={{ '--row-gap': '18px', flexWrap: 'wrap', alignItems: 'flex-start' }}>
                {payMonth.qrPayload ? <TransferQr payload={payMonth.qrPayload} name={`VietQR-phi-${payMonth.month}`} /> : null}
                <div className="stack" style={{ '--stack-gap': '6px', flex: 1, minWidth: 200 }}>
                  <span>Số tiền: <b>{formatVnd(payMonth.net - payMonth.settledNet)}</b></span>
                  <span>Ngân hàng: <b>{payMonth.payToBank || '—'}</b></span>
                  <span>Số tài khoản: <b>{payMonth.payToAccountNo || '—'}</b></span>
                  <span>Chủ tài khoản: <b>{payMonth.payToAccountName || '—'}</b></span>
                  <span>Nội dung: <b>{payMonth.transferContent}</b></span>
                  {!payMonth.qrPayload && <small className="muted">SportEvent chưa khai báo tài khoản nhận phí. Vui lòng liên hệ hỗ trợ.</small>}
                  <small className="muted">Admin xác nhận khi tiền về, tháng này sẽ chuyển sang “Đã đối soát”.</small>
                </div>
              </div>
            )}
          </Modal>
        </div>
      </div>

      <section className="card table-wrap">
        <table className="table">
          <thead><tr><th>Sân ({period.name})</th><th style={{ textAlign: 'right' }}>Lịch</th><th style={{ textAlign: 'right' }}>Lấp đầy</th><th style={{ textAlign: 'right' }}>Tiền sân</th><th style={{ textAlign: 'right' }}>Tiền quầy</th><th style={{ textAlign: 'right' }}>Tổng đã thu</th><th style={{ width: 140 }}>Tỷ trọng</th><th style={{ textAlign: 'right' }}>Còn phải thu</th></tr></thead>
          <tbody>
            {venueRows.map(({ v, r, fill }) => {
              const share = allVenuesTotal ? Math.round((r.total / allVenuesTotal) * 100) : 0;
              return (
                <tr key={v.id} style={{ background: venueId === v.id ? 'var(--brand-50)' : undefined }}>
                  <td><Link to={`/owner/venues/${v.id}`} style={{ fontWeight: 700 }}>{v.name}</Link>{v.active === false && <small className="muted"> · ngừng KD</small>}</td>
                  <td style={{ textAlign: 'right' }}>{r.count}</td>
                  <td style={{ textAlign: 'right' }}>{fill}%</td>
                  <td style={{ textAlign: 'right' }}>{formatVnd(r.court)}</td>
                  <td style={{ textAlign: 'right' }}>{formatVnd(r.counter)}</td>
                  <td style={{ textAlign: 'right', fontWeight: 800 }}>{formatVnd(r.total)}</td>
                  <td><div className="row" style={{ '--row-gap': '8px' }}><span className="meter" style={{ flex: 1 }}><i style={{ width: `${share}%` }} /></span><small>{share}%</small></div></td>
                  <td style={{ textAlign: 'right', color: r.unpaid ? 'var(--danger)' : undefined }}>{formatVnd(r.unpaid)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
      <p className="muted" style={{ fontSize: 12.5 }}>Doanh thu tính theo ngày chơi (đơn quầy tính theo ngày mua) và chỉ gồm khoản đã ghi nhận thu tiền. Lịch đã hủy không được tính.</p>
    </div>
  );
}
