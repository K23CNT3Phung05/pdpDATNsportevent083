// CN: In hoa don cua mot lich dat: tien san, mon quay (dat kem + goi them luc choi), da tra, con lai.
import { http } from '../services/http';
import { formatVnd } from '../components/ui';

const esc = (v) => String(v ?? '—').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PAY_METHOD = { CASH: 'Tiền mặt tại sân', BANK_TRANSFER: 'Chuyển khoản', VNPAY: 'VNPay', MOMO: 'MoMo' };
const STATUS = { PENDING: 'Chờ xác nhận', CONFIRMED: 'Đã xác nhận', COMPLETED: 'Đã chơi xong', CANCELLED: 'Đã hủy' };
const day = (d) => (d ? new Date(`${String(d).slice(0, 10)}T00:00:00`).toLocaleDateString('vi-VN') : '—');
const stamp = (d) => (d ? new Date(d).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }) : '');

function html(inv) {
  const b = inv.booking;
  const base = Number(b.basePrice || 0);
  const discount = Number(b.discountAmount || 0);
  const adjust = base ? Number(inv.courtAmount) + discount - base : 0;
  const final = b.status === 'COMPLETED' || (inv.due <= 0 && b.status !== 'CANCELLED');
  const courtLines = [
    base > 0 && [`Tiền sân ${b.courtName ? `· ${b.courtName} ` : ''}· ${b.timeSlot}`, formatVnd(base)],
    adjust !== 0 && [b.priceRulesNote || 'Điều chỉnh khung giờ', `${adjust > 0 ? '+' : '−'}${formatVnd(Math.abs(adjust))}`],
    discount > 0 && [`Voucher ${b.voucherCode || ''}`, `−${formatVnd(discount)}`],
    base <= 0 && [`Tiền sân · ${b.timeSlot}`, formatVnd(inv.courtAmount)],
  ].filter(Boolean);
  const items = (inv.items || []).map((o) => [
    `${o.productName} × ${o.quantity}`,
    o.bookingId === b.id ? 'đặt kèm lịch' : `quầy mang ra ${o.courtName || 'sân'}${o.paymentStatus === 'SUCCESS' ? ' · đã trả' : ' · chưa trả'}`,
    formatVnd(o.totalAmount),
  ]);
  const row = (l, v, sub = '') => `<div class="r"><span>${esc(l)}${sub ? `<small>${esc(sub)}</small>` : ''}</span><span>${esc(v)}</span></div>`;
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Hóa đơn ${esc(inv.invoiceNo)}</title><style>
  body{margin:0;padding:32px;background:#f5f4f0;color:#0b1a30;font:14.5px/1.55 "Be Vietnam Pro",Arial,sans-serif}
  .p{max-width:660px;margin:auto;background:#fff;border-radius:14px;padding:34px;border:1px solid #e8e4db;border-top:4px solid #c99a45}
  .b{color:#8a6420;font-weight:700;font-size:12.5px}h1{margin:4px 0 2px;font-size:24px}.m{color:#6b7280;font-size:13px}
  .meta{display:grid;grid-template-columns:1fr 1fr;gap:6px 24px;margin:18px 0;padding:14px 0;border-top:1px solid #e8e4db;border-bottom:1px solid #e8e4db}
  .meta div{display:flex;flex-direction:column}.meta small{color:#6b7280}.meta strong{font-weight:600}
  h2{font-size:13px;color:#6b7280;font-weight:600;margin:18px 0 4px}
  .r{display:flex;justify-content:space-between;gap:20px;padding:9px 0;border-bottom:1px solid #f0ece3}.r span:last-child{font-weight:600;white-space:nowrap;font-variant-numeric:tabular-nums}
  .r small{display:block;color:#6b7280;font-size:12px}
  .t{margin-top:14px}.t .r{border:0;padding:5px 0}.t .g{font-size:19px;font-weight:700;color:#16305a;border-top:1px solid #0b1a30;padding-top:10px;margin-top:4px}
  .due span:last-child{color:#b42318}.f{font-size:12px;color:#6b7280;border-top:1px dashed #d8d2c5;padding-top:12px;margin-top:18px}
  button{margin-top:16px;border:1px solid #0b1a30;border-radius:10px;background:#102549;color:#fff;padding:10px 18px;font-weight:600;cursor:pointer}
  @media print{body{background:#fff;padding:0}.p{border:0}button{display:none}}
  </style></head><body><main class="p">
  <div class="b">SportEvent · ${final ? 'Hóa đơn thanh toán' : 'Hóa đơn tạm tính'}</div>
  <h1>${esc(b.venueName)}</h1><div class="m">${esc(b.venueAddress)}${b.venuePhone ? ` · ĐT ${esc(b.venuePhone)}` : ''}</div>
  <div class="meta">
    <div><small>Số hóa đơn</small><strong>${esc(inv.invoiceNo)}</strong></div>
    <div><small>Lập lúc</small><strong>${esc(stamp(inv.issuedAt))}</strong></div>
    <div><small>Khách hàng</small><strong>${esc(b.customerName)}${b.customerPhone ? ` · ${esc(b.customerPhone)}` : ''}</strong></div>
    <div><small>Ngày chơi</small><strong>${esc(day(b.bookingDate))} · ${esc(b.timeSlot)}</strong></div>
    <div><small>Thanh toán</small><strong>${esc(PAY_METHOD[b.paymentMethod] || b.paymentMethod)}</strong></div>
    <div><small>Trạng thái lịch</small><strong>${esc(STATUS[b.status] || b.status)}</strong></div>
  </div>
  <h2>Tiền sân</h2>${courtLines.map(([l, v]) => row(l, v)).join('')}
  ${items.length ? `<h2>Món tại quầy</h2>${items.map(([l, s, v]) => row(l, v, s)).join('')}` : ''}
  <div class="t">
    ${row('Tiền sân', formatVnd(inv.courtAmount))}
    ${items.length ? row('Món tại quầy', formatVnd(inv.itemsAmount)) : ''}
    <div class="r g"><span>Tổng cộng</span><span>${esc(formatVnd(inv.total))}</span></div>
    ${row('Đã trả', formatVnd(inv.paid))}
    ${inv.due > 0 ? `<div class="r due"><span>Còn phải trả</span><span>${esc(formatVnd(inv.due))}</span></div>` : ''}
  </div>
  <div class="f">Chứng từ thanh toán dịch vụ sân thể thao, không thay thế hóa đơn VAT.${b.cancelReason ? ` Lịch đã hủy: ${esc(b.cancelReason)}.` : ''}</div>
  <button onclick="print()">In / Lưu PDF</button></main></body></html>`;
}

/** Opens the bill of a booking in a new window. Returns false when the browser blocks the window. */
export function openInvoice(bookingId, onError) {
  const w = window.open('', '_blank', 'width=780,height=900');
  if (!w) return false;
  w.document.write('<p style="font:15px Arial;padding:32px">Đang lập hóa đơn…</p>');
  http.get(`/bookings/${bookingId}/invoice`).then((inv) => {
    w.document.open(); w.document.write(html(inv)); w.document.close();
  }).catch((e) => { w.close(); onError?.(e); });
  return true;
}
