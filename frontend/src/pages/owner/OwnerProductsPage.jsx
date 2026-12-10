import { useCallback, useEffect, useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { ClipboardList, Plus, Search, Store } from 'lucide-react';
import { Alert, Button, EmptyState, Field, Modal, useToast } from '../../components/ui';
import { http } from '../../services/http';
import { ProductTable } from './ownerShared';

const STOCK_TYPE = {
  IN: ['Nhập hàng', 'badge-ok'], OUT: ['Xuất kho', 'badge-warn'], ADJUST: ['Kiểm kê', 'badge-info'],
  SALE: ['Bán', ''], RETURN: ['Hoàn kho', 'badge-info'],
};

/** Everything the owner sells at the counters of all their venues: add, edit, delete in one place. */
export default function OwnerProductsPage() {
  const { products = [], orders = [], activeVenues = [], venueActions, load } = useOutletContext();
  const toast = useToast();
  const [slip, setSlip] = useState(null); // { product, type, quantity, note }
  const [slipError, setSlipError] = useState('');
  const [saving, setSaving] = useState(false);
  const [lines, setLines] = useState(null);
  const loadLines = useCallback(() => http.get('/shop/owner/stock-movements').then((l) => setLines(Array.isArray(l) ? l : [])).catch(() => setLines([])), []);
  useEffect(() => { loadLines(); }, [loadLines]);
  const openSlip = (p) => { setSlipError(''); setSlip({ product: p, type: 'IN', quantity: '', note: '' }); };
  const saveSlip = async (e) => {
    e.preventDefault();
    setSaving(true); setSlipError('');
    try {
      await http.post(`/shop/owner/products/${slip.product.id}/stock`, { type: slip.type, quantity: Number(slip.quantity), note: slip.note });
      toast.success('Đã lưu phiếu kho', slip.product.name);
      setSlip(null);
      await Promise.all([load?.(), loadLines()]);
    } catch (err) { setSlipError(err.message); } finally { setSaving(false); }
  };
  const [venue, setVenue] = useState('');
  const [query, setQuery] = useState('');
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products
      .filter((p) => !venue || String(p.venueId) === venue)
      .filter((p) => !q || [p.name, p.category, p.brand].some((x) => String(x || '').toLowerCase().includes(q)))
      .sort((a, b) => String(a.venueName).localeCompare(String(b.venueName)) || String(a.name).localeCompare(String(b.name)));
  }, [products, venue, query]);
  const lowStock = products.filter((p) => Number(p.stockQuantity) <= 5).length;
  const addTo = venue || (activeVenues[0] ? String(activeVenues[0].id) : '');

  return (
    <div className="stack" style={{ '--stack-gap': '16px' }}>
      <div className="row-between" style={{ flexWrap: 'wrap', alignItems: 'flex-end', gap: 12 }}>
        <div>
          <span className="eyebrow-tag">Quầy hàng</span>
          <h1 className="h2" style={{ marginTop: 6 }}>Món bán tại quầy</h1>
          <p className="muted" style={{ fontSize: 14 }}>Nước uống, đồ ăn, thuê vợt, bóng... Khách gọi kèm khi đặt sân. Sửa giá, tồn kho hoặc xóa món không bán nữa.</p>
        </div>
        <Button icon={Plus} disabled={!addTo} onClick={() => venueActions.addProduct(addTo)}>Thêm món</Button>
      </div>

      <div className="stat-grid">
        <div className="stat-tile"><small>Đang bán</small><strong>{products.length} món</strong></div>
        <div className={`stat-tile${lowStock ? ' tone-warn' : ''}`}><small>Sắp hết / hết hàng</small><strong>{lowStock}</strong></div>
        <div className="stat-tile"><small>Sân có quầy</small><strong>{new Set(products.map((p) => p.venueId)).size}/{activeVenues.length}</strong></div>
      </div>

      <div className="card card-pad stack" style={{ '--stack-gap': '14px' }}>
        <div className="row" style={{ '--row-gap': '10px', flexWrap: 'wrap' }}>
          <div className="control-wrap" style={{ flex: '1 1 240px' }}>
            <Search size={17} /><input className="control" placeholder="Tên món, danh mục..." value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Tìm món" />
          </div>
          {activeVenues.length > 1 && (
            <select className="control" style={{ width: 230 }} value={venue} onChange={(e) => setVenue(e.target.value)} aria-label="Lọc theo sân">
              <option value="">Tất cả sân</option>
              {activeVenues.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </select>
          )}
        </div>
        {shown.length === 0 ? (
          <EmptyState icon={Store} title={products.length ? 'Không có món phù hợp' : 'Quầy chưa có món nào'}
            action={!products.length && addTo ? <Button icon={Plus} onClick={() => venueActions.addProduct(addTo)}>Thêm món đầu tiên</Button> : null}>
            {products.length ? 'Thử đổi từ khóa hoặc sân.' : 'Thêm nước uống, đồ ăn nhẹ, thuê vợt... để khách gọi kèm khi đặt sân.'}
          </EmptyState>
        ) : <ProductTable products={shown} orders={orders} venueActions={venueActions} showVenue={!venue && activeVenues.length > 1} onStock={openSlip} />}
      </div>

      <div className="card card-pad stack" style={{ '--stack-gap': '12px' }}>
        <div>
          <h2 className="h3"><ClipboardList size={17} style={{ verticalAlign: -3 }} /> Lịch sử kho</h2>
          <p className="muted" style={{ fontSize: 13 }}>Mọi lần nhập, xuất, kiểm kê và bán hàng đều được ghi lại kèm người thực hiện.</p>
        </div>
        {lines === null ? <span className="spinner" /> : lines.filter((l) => !venue || products.some((p) => p.id === l.productId && String(p.venueId) === venue)).length === 0
          ? <p className="muted" style={{ fontSize: 13 }}>Chưa có phiếu kho nào.</p> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Thời gian</th><th>Mặt hàng</th><th>Loại</th><th style={{ textAlign: 'right' }}>Số lượng</th><th style={{ textAlign: 'right' }}>Tồn sau</th><th>Ghi chú</th><th>Người thực hiện</th></tr></thead>
              <tbody>
                {lines.filter((l) => !venue || products.some((p) => p.id === l.productId && String(p.venueId) === venue)).slice(0, 60).map((l) => (
                  <tr key={l.id}>
                    <td style={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}><small>{String(l.createdAt || '').slice(11, 16)} {String(l.createdAt || '').slice(8, 10)}/{String(l.createdAt || '').slice(5, 7)}</small></td>
                    <td>{l.productName || '—'}</td>
                    <td><span className={`badge ${STOCK_TYPE[l.type]?.[1] || ''}`}>{STOCK_TYPE[l.type]?.[0] || l.type}</span></td>
                    <td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{l.quantity > 0 ? `+${l.quantity}` : l.quantity}</td>
                    <td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{l.balanceAfter}</td>
                    <td><small>{l.note || ''}</small></td>
                    <td><small className="muted">{l.actorName}</small></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={Boolean(slip)} onClose={() => setSlip(null)} title={slip ? `Phiếu kho · ${slip.product.name}` : ''}
        footer={<><Button variant="ghost" onClick={() => setSlip(null)}>Hủy</Button><Button type="submit" form="stock-slip" loading={saving}>Lưu phiếu</Button></>}>
        {slip && (
          <form id="stock-slip" className="stack" style={{ '--stack-gap': '12px' }} onSubmit={saveSlip}>
            <p className="muted" style={{ fontSize: 13 }}>Tồn hiện tại: <b style={{ fontVariantNumeric: 'tabular-nums' }}>{slip.product.stockQuantity}</b></p>
            <Field label="Loại phiếu">
              <select className="control" value={slip.type} onChange={(e) => setSlip({ ...slip, type: e.target.value })}>
                <option value="IN">Nhập hàng (cộng thêm)</option>
                <option value="OUT">Xuất kho: hỏng, dùng nội bộ (trừ đi)</option>
                <option value="ADJUST">Kiểm kê: nhập số đếm thực tế</option>
              </select>
            </Field>
            <Field label={slip.type === 'ADJUST' ? 'Số tồn đếm được' : 'Số lượng'}>
              <input className="control" type="number" min={slip.type === 'ADJUST' ? 0 : 1} required value={slip.quantity} onChange={(e) => setSlip({ ...slip, quantity: e.target.value })} />
            </Field>
            <Field label="Ghi chú (không bắt buộc)">
              <input className="control" maxLength={200} placeholder="Ví dụ: nhập từ đại lý, 2 chai bị vỡ" value={slip.note} onChange={(e) => setSlip({ ...slip, note: e.target.value })} />
            </Field>
            {slipError && <Alert tone="danger">{slipError}</Alert>}
          </form>
        )}
      </Modal>
    </div>
  );
}
