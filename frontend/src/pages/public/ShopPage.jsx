import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Bike, MapPin, PackageCheck, Store } from "lucide-react";

const API = import.meta.env.VITE_API_BASE_URL || "/api";

const money = (v) => `${Number(v || 0).toLocaleString("vi-VN")}đ`;

const ORDER_STATUS_LABEL = {
  PENDING: "Chờ xử lý",
  READY_FOR_PICKUP: "Sẵn sàng nhận tại sân",
  SHIPPING: "Đang giao hàng",
  COMPLETED: "Hoàn thành",
  CANCELLED: "Đã hủy",
};

export default function ShopPage() {
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [myOrders, setMyOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("ALL");
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [fulfillmentTab, setFulfillmentTab] = useState("ON_SITE");
  const [orderForm, setOrderForm] = useState({ quantity: 1, shippingAddress: "", phone: "", paymentMethod: "CASH" });
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const token = localStorage.getItem("token");
  const user = (() => {
    try { return JSON.parse(localStorage.getItem("user") || "null"); } catch { return null; }
  })();
  const isLoggedIn = Boolean(token && user);

  const loadProducts = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API}/shop/products`);
      if (res.ok) {
        const data = await res.json();
        setProducts(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error("Lỗi tải sản phẩm:", err);
    } finally {
      setLoading(false);
    }
  };

  const loadMyOrders = async () => {
    if (!isLoggedIn) return;
    try {
      const res = await fetch(`${API}/shop/my-orders`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setMyOrders(Array.isArray(data) ? data : []);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadProducts();
    loadMyOrders();
  }, []);

  const isOnSiteProduct = (product) => product.fulfillmentType === "ON_SITE"
    || (!product.fulfillmentType && /đồ ăn|nước|quầy/i.test(product.category || ""));
  const visibleProducts = products.filter((product) => (fulfillmentTab === "ON_SITE") === isOnSiteProduct(product));
  const categories = ["ALL", ...Array.from(new Set(visibleProducts.map((p) => p.category).filter(Boolean)))];

  const filtered = visibleProducts.filter((p) => {
    const matchCat = category === "ALL" || p.category === category;
    const kw = search.trim().toLowerCase();
    const matchSearch = !kw || p.name?.toLowerCase().includes(kw) || p.brand?.toLowerCase().includes(kw);
    return matchCat && matchSearch;
  });

  const handleOpenBuy = (product) => {
    if (!isLoggedIn) {
      navigate("/login", { state: { from: "/shop" } });
      return;
    }
    setSelectedProduct(product);
    setOrderForm({
      quantity: 1,
      shippingAddress: "",
      phone: user?.phone || "",
      paymentMethod: "CASH",
    });
    setError("");
    setMessage("");
  };

  const handleOrder = async (e) => {
    e.preventDefault();
    if (!selectedProduct) return;
    try {
      setSubmitting(true);
      setError("");
      const res = await fetch(`${API}/shop/orders`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          productId: selectedProduct.id,
          quantity: Number(orderForm.quantity),
          shippingAddress: isOnSiteProduct(selectedProduct) ? "" : orderForm.shippingAddress.trim(),
          phone: isOnSiteProduct(selectedProduct) ? "" : orderForm.phone.trim(),
          paymentMethod: orderForm.paymentMethod,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message || "Đặt mua thất bại.");
      setMessage(`Đặt hàng thành công! Mã đơn: ${data.orderCode || data.id}`);
      setSelectedProduct(null);
      await loadProducts();
      await loadMyOrders();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const confirmReceived = async (order) => {
    try {
      const response = await fetch(`${API}/shop/orders/${order.id}/received`, { method: "PUT", headers: { Authorization: `Bearer ${token}` } });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.message || "Không xác nhận được đã nhận hàng.");
      setMessage(`Đã hoàn tất đơn ${order.orderCode || order.id}. Cảm ơn bạn!`);
      await loadMyOrders();
    } catch (err) { setError(err.message); }
  };

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4">
      <div className="max-w-6xl mx-auto space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-xs font-extrabold tracking-widest uppercase text-teal-600">
              CỬA HÀNG SPORTEVENT
            </span>
            <h1 className="text-3xl font-black text-slate-900 mt-1">Đặt tại sân hoặc giao tận nhà</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Chọn đúng cách nhận hàng: đồ ăn, nước uống lấy tại quầy sân; dụng cụ thể thao được giao đến địa chỉ của bạn.</p>
          </div>
          <div className="flex gap-3">
            <Link to="/" className="px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm font-semibold text-slate-700 hover:border-teal-500">
              ← Trang chủ
            </Link>
            {isLoggedIn && (
              <Link to="/profile" className="px-4 py-2 bg-teal-600 text-white rounded-xl text-sm font-semibold hover:bg-teal-700">
                Hồ sơ & Đơn hàng
              </Link>
            )}
          </div>
        </div>

        {message && (
          <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl font-semibold text-sm">
            ✓ {message}
          </div>
        )}
        {error && (
          <div className="p-4 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl font-semibold text-sm">
            {error}
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2" role="tablist" aria-label="Cách nhận sản phẩm">
          <button type="button" role="tab" aria-selected={fulfillmentTab === "ON_SITE"} onClick={() => { setFulfillmentTab("ON_SITE"); setCategory("ALL"); }} className={`rounded-2xl border p-5 text-left transition ${fulfillmentTab === "ON_SITE" ? "border-teal-600 bg-teal-50 ring-2 ring-teal-100" : "border-slate-200 bg-white hover:border-teal-300"}`}>
            <span className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl bg-white text-teal-700 shadow-sm"><Store size={20}/></span><span><strong className="block text-base text-slate-900">Dùng tại sân</strong><span className="text-xs text-slate-500">Đặt nước và đồ ăn, nhận tại quầy</span></span></span>
          </button>
          <button type="button" role="tab" aria-selected={fulfillmentTab === "DELIVERY"} onClick={() => { setFulfillmentTab("DELIVERY"); setCategory("ALL"); }} className={`rounded-2xl border p-5 text-left transition ${fulfillmentTab === "DELIVERY" ? "border-teal-600 bg-teal-50 ring-2 ring-teal-100" : "border-slate-200 bg-white hover:border-teal-300"}`}>
            <span className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl bg-white text-teal-700 shadow-sm"><Bike size={20}/></span><span><strong className="block text-base text-slate-900">Giao tận nhà</strong><span className="text-xs text-slate-500">Vợt, bóng, giày và phụ kiện</span></span></span>
          </button>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-wrap gap-3 items-center justify-between">
          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                className={`px-4 py-1.5 rounded-full text-xs font-bold transition ${
                  category === cat ? "bg-teal-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {cat === "ALL" ? "Tất cả" : cat}
              </button>
            ))}
          </div>
          <input
            type="search"
            placeholder="Tìm vợt, giày, bóng..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="px-4 py-2 border border-slate-200 rounded-xl text-sm min-w-[240px] outline-none focus:border-teal-600"
          />
        </div>

        {loading ? (
          <p className="text-slate-500">Đang tải danh sách sản phẩm...</p>
        ) : filtered.length === 0 ? (
          <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center text-slate-500">
            {fulfillmentTab === "ON_SITE" ? "Quầy sân chưa có món nào trong danh mục này." : "Chưa có dụng cụ nào phù hợp với tìm kiếm của bạn."}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((product) => (
              <div key={product.id} className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm flex flex-col">
                <img
                  src={product.imageUrl || "https://images.unsplash.com/photo-1517466787929-bc90951d0974?auto=format&fit=crop&w=700&q=80"}
                  alt={product.name}
                  className="w-full h-48 object-cover bg-slate-100"
                />
                <div className="p-5 flex flex-col flex-1 justify-between gap-4">
                  <div>
                    <div className="flex items-center justify-between text-xs mb-2">
                      <span className="px-2.5 py-0.5 bg-teal-50 text-teal-700 rounded-full font-bold">
                        {product.category || "Thể thao"}
                      </span>
                      <span className="text-slate-500 font-medium">{product.brand}</span>
                    </div>
                    <h3 className="font-bold text-lg text-slate-900">{product.name}</h3>
                    <p className="text-sm text-slate-500 mt-1 line-clamp-2">{product.description}</p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                    <div>
                      <p className="text-lg font-extrabold text-teal-600">{money(product.price)}</p>
                      <p className="text-xs text-slate-400">Còn lại: {product.stockQuantity}</p>
                    </div>
                    <button
                      disabled={product.stockQuantity <= 0}
                      onClick={() => handleOpenBuy(product)}
                      className="px-4 py-2 bg-teal-600 hover:bg-teal-700 disabled:bg-slate-300 text-white rounded-xl text-sm font-bold transition"
                    >
                      {product.stockQuantity > 0 ? "Đặt mua" : "Hết hàng"}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {isLoggedIn && myOrders.length > 0 && (
          <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
            <h2 className="text-xl font-bold text-slate-800">Đơn hàng của tôi</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b bg-slate-50 text-slate-600">
                    <th className="p-3">Mã đơn</th>
                    <th className="p-3">Sản phẩm</th>
                    <th className="p-3">Cách nhận</th>
                    <th className="p-3">SL</th>
                    <th className="p-3">Tổng tiền</th>
                    <th className="p-3">Điểm nhận / địa chỉ</th>
                    <th className="p-3">Trạng thái</th>
                    <th className="p-3">Xác nhận</th>
                  </tr>
                </thead>
                <tbody>
                  {myOrders.map((ord) => (
                    <tr key={ord.id} className="border-b">
                      <td className="p-3 font-bold text-teal-700">{ord.orderCode || ord.id}</td>
                      <td className="p-3 font-semibold">{ord.productName || "Sản phẩm"}</td>
                      <td className="p-3">{ord.fulfillmentType === "ON_SITE" ? "Tại sân" : "Giao hàng"}</td>
                      <td className="p-3">{ord.quantity || 1}</td>
                      <td className="p-3 font-bold">{money(ord.totalAmount)}</td>
                      <td className="p-3 text-slate-600">{ord.fulfillmentType === "ON_SITE" ? (ord.venueName || ord.shippingAddress) : ord.shippingAddress}<br/><span className="text-xs">{ord.paymentMethod === "BANK_TRANSFER" ? "Chuyển khoản" : "Tiền mặt"} · {ord.paymentStatus === "SUCCESS" ? "Đã thanh toán" : "Chờ quầy xác nhận"}</span></td>
                      <td className="p-3">
                        <span className="px-2.5 py-1 bg-amber-50 text-amber-700 rounded-full text-xs font-bold">
                          {ORDER_STATUS_LABEL[ord.status] || ord.status}
                        </span>
                      </td>
                      <td className="p-3">{["READY_FOR_PICKUP", "SHIPPING"].includes(ord.status) && <button onClick={() => confirmReceived(ord)} className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800">Tôi đã nhận</button>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {selectedProduct && (
          <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto">
              <div className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-teal-50 text-teal-700">{isOnSiteProduct(selectedProduct) ? <Store size={19}/> : <PackageCheck size={19}/>}</span><div><h3 className="text-lg font-extrabold text-slate-900">{isOnSiteProduct(selectedProduct) ? "Đặt dùng tại sân" : "Đặt giao tận nhà"}</h3><p className="text-sm text-slate-500">{selectedProduct.name}</p></div></div>
              <p className="text-sm text-teal-700 font-bold">Đơn giá: {money(selectedProduct.price)} (Tồn kho: {selectedProduct.stockQuantity})</p>
              <form onSubmit={handleOrder} className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Số lượng</label>
                  <input
                    type="number"
                    min={1}
                    max={selectedProduct.stockQuantity}
                    value={orderForm.quantity}
                    onChange={(e) => setOrderForm({ ...orderForm, quantity: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                    required
                  />
                </div>
                {isOnSiteProduct(selectedProduct) ? (
                  <div className="rounded-xl border border-teal-100 bg-teal-50 p-4 text-sm text-teal-900">
                    <p className="flex items-center gap-2 font-bold"><MapPin size={16}/>{selectedProduct.venueName || "Quầy tại sân"}</p>
                    <p className="mt-1 text-xs leading-5 text-teal-800">Đơn sẽ được báo cho quầy của sân này. Bạn nhận món tại quầy; không cần nhập địa chỉ hay số điện thoại.</p>
                  </div>
                ) : (
                  <>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">Số điện thoại nhận hàng</label>
                      <input type="tel" autoComplete="tel" value={orderForm.phone} onChange={(e) => setOrderForm({ ...orderForm, phone: e.target.value })} placeholder="090xxxxxxx" className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm" required />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">Địa chỉ giao hàng</label>
                      <input type="text" autoComplete="street-address" value={orderForm.shippingAddress} onChange={(e) => setOrderForm({ ...orderForm, shippingAddress: e.target.value })} placeholder="Số nhà, đường, quận/huyện, tỉnh/thành..." className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm" required />
                    </div>
                  </>
                )}
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Thanh toán</label>
                  <select value={orderForm.paymentMethod} onChange={(e) => setOrderForm({ ...orderForm, paymentMethod: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm">
                    <option value="CASH">Tiền mặt khi nhận hàng</option>
                    <option value="BANK_TRANSFER">Chuyển khoản ngân hàng, chờ quầy xác nhận</option>
                  </select>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl flex justify-between text-sm font-bold">
                  <span>Thành tiền:</span>
                  <span className="text-teal-700">{money(selectedProduct.price * Number(orderForm.quantity || 1))}</span>
                </div>
                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setSelectedProduct(null)}
                    className="flex-1 py-2.5 bg-slate-100 text-slate-700 rounded-xl font-bold text-sm"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex-1 py-2.5 bg-teal-600 text-white rounded-xl font-bold text-sm"
                  >
                    {submitting ? "Đang đặt..." : "Xác nhận đặt"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
