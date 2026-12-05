import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

const API = import.meta.env.VITE_API_BASE_URL || "/api";

const money = (value) => `${Number(value || 0).toLocaleString("vi-VN")}đ`;

const getToday = () => {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
};

export default function VenueDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [venue, setVenue] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [bookingDate, setBookingDate] = useState(getToday());
  const [bookedSlots, setBookedSlots] = useState([]);
  const [selectedSlot, setSelectedSlot] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("CASH");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [bookingResult, setBookingResult] = useState(null);
  const [bookingMenu, setBookingMenu] = useState([]);
  const [shopQuantities, setShopQuantities] = useState({});
  const [reviews, setReviews] = useState([]);

  const token = localStorage.getItem("token");
  const user = (() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "null");
    } catch {
      return null;
    }
  })();
  const isLoggedIn = Boolean(token && user);

  useEffect(() => {
    if (user) {
      setCustomerName((prev) => prev || user.fullName || user.name || "");
      setCustomerPhone((prev) => prev || user.phone || "");
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function loadVenue() {
      try {
        setLoading(true);
        const res = await fetch(`${API}/venues/${id}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data?.message || "Không tìm thấy sân thể thao.");
        if (active) setVenue(data);
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }
    loadVenue();
    return () => { active = false; };
  }, [id]);

  useEffect(() => {
    let active = true;
    fetch(`${API}/reviews/venues/${id}`)
      .then((response) => response.ok ? response.json() : [])
      .then((items) => { if (active) setReviews(Array.isArray(items) ? items : []); })
      .catch(() => { if (active) setReviews([]); });
    return () => { active = false; };
  }, [id]);

  useEffect(() => {
    if (!venue) return;
    fetch(`${API}/shop/products`).then((res) => res.ok ? res.json() : []).then((items) => {
      setBookingMenu((Array.isArray(items) ? items : []).filter((item) => item.fulfillmentType === "ON_SITE" && String(item.venueId) === String(venue.id)));
    }).catch(() => setBookingMenu([]));
  }, [venue]);

  useEffect(() => {
    let active = true;
    async function loadBookedSlots() {
      if (!id || !bookingDate) return;
      try {
        const res = await fetch(`${API}/bookings/venue/${id}/booked-slots?date=${bookingDate}`);
        if (res.ok) {
          const slots = await res.json();
          if (active && Array.isArray(slots)) setBookedSlots(slots);
        }
      } catch {
        // ignore network hiccup
      }
    }
    loadBookedSlots();
    return () => { active = false; };
  }, [id, bookingDate]);

  const handleBook = async (e) => {
    e.preventDefault();
    if (!isLoggedIn) {
      navigate("/login", { state: { from: `/venues/${id}` } });
      return;
    }
    if (!selectedSlot) {
      setError("Vui lòng chọn khung giờ trống.");
      return;
    }

    try {
      setSubmitting(true);
      setError("");
      const res = await fetch(`${API}/bookings`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          venueId: Number(id),
          bookingDate,
          timeSlot: selectedSlot,
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          customerEmail: user?.email || "",
          note: note.trim(),
          paymentMethod,
          shopItems: bookingMenu.filter((item) => Number(shopQuantities[item.id] || 0) > 0).map((item) => ({ productId: item.id, quantity: Number(shopQuantities[item.id]) })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message || "Đặt sân thất bại.");

      setBookingResult(data);
      setShopQuantities({});
      setBookedSlots((prev) => [...prev, selectedSlot]);
      setSelectedSlot("");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 p-8 flex justify-center items-center text-slate-600">
        Đang tải thông tin sân thể thao...
      </div>
    );
  }

  if (!venue) {
    return (
      <div className="min-h-screen bg-slate-50 p-8 max-w-3xl mx-auto">
        <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center">
          <h2 className="text-xl font-bold text-rose-600 mb-2">Không tìm thấy sân</h2>
          <p className="text-slate-600 mb-4">{error}</p>
          <Link to="/venues" className="inline-block px-5 py-2.5 bg-teal-600 text-white rounded-xl font-semibold">
            Quay lại danh sách sân
          </Link>
        </div>
      </div>
    );
  }

  const mapsUrl =
    venue.lat && venue.lng
      ? `https://www.google.com/maps/search/?api=1&query=${venue.lat},${venue.lng}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(venue.address)}`;
  const shopTotal = bookingMenu.reduce((sum, item) => sum + Number(item.price || 0) * Number(shopQuantities[item.id] || 0), 0);
  const courtTotal = (() => { const [from, to] = (selectedSlot || '').split('-').map((s) => s.trim()); if (!from || !to) return Number(venue.pricePerHour || venue.price || 0); const minute = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; }; return Math.round(Math.max(1, (minute(to) - minute(from)) / 60) * Number(venue.pricePerHour || venue.price || 0)); })();

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <Link to="/venues" className="text-sm font-semibold text-teal-700 hover:underline">
            ← Quay lại danh sách sân
          </Link>
          <Link to="/" className="text-sm font-semibold text-slate-600 hover:text-teal-700">
            Trang chủ SportEvent
          </Link>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
          <img
            src={venue.imageUrl || "https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=1000&q=80"}
            alt={venue.name}
            className="w-full h-72 object-cover"
          />

          <div className="p-6 md:p-8 grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-3 py-1 bg-teal-50 text-teal-700 text-xs font-bold rounded-full">
                  {venue.sportName || "Thể thao"}
                </span>
                {venue.provinceName && (
                  <span className="px-3 py-1 bg-slate-100 text-slate-700 text-xs font-semibold rounded-full">
                    {venue.provinceName}
                  </span>
                )}
                <span className="px-3 py-1 bg-amber-50 text-amber-700 text-xs font-bold rounded-full">
                  {Number(venue.reviews) > 0 ? `★ ${Number(venue.rating).toFixed(1)} (${venue.reviews} đánh giá)` : "Chưa có đánh giá"}
                </span>
              </div>

              <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900">{venue.name}</h1>
              <p className="text-slate-600">📍 {venue.address}</p>

              <div className="flex flex-wrap gap-3">
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 bg-blue-50 text-blue-700 border border-blue-200 rounded-xl text-sm font-semibold hover:bg-blue-100"
                >
                  🗺️ Mở chỉ đường Google Maps
                </a>
                {venue.ownerName && (
                  <span className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-sm font-medium">
                    👤 Chủ cơ sở: {venue.ownerName}
                  </span>
                )}
              </div>

              <div className="p-5 bg-slate-50 rounded-xl border border-slate-200">
                <h2 className="text-base font-bold text-slate-800 mb-2">Mô tả & Tiện ích sân</h2>
                <p className="text-slate-600 text-sm leading-relaxed">
                  {venue.description || "Cơ sở thể thao tiêu chuẩn phục vụ đặt sân trực tuyến trên SportEvent."}
                </p>
              </div>
            </div>

            <div className="bg-slate-50 p-6 rounded-2xl border border-slate-200 space-y-4 h-fit">
              <div>
                <p className="text-xs uppercase font-bold text-slate-400">Giá thuê tham khảo</p>
                <p className="text-2xl font-extrabold text-teal-600">
                  {money(venue.pricePerHour)}<span className="text-sm font-medium text-slate-500">/giờ</span>
                </p>
              </div>

              {bookingResult ? (
                <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl space-y-2 text-sm">
                  <p className="font-bold text-emerald-800">✓ Đặt sân thành công!</p>
                  <p>Mã đơn: <strong>{bookingResult.bookingCode}</strong></p>
                  <p>Khung giờ: <strong>{bookingResult.timeSlot}</strong></p>
                  <p>Tổng tiền sân và món: <strong>{money(bookingResult.totalPrice)}</strong></p>
                  {bookingResult.shopOrders?.length > 0 && <p className="text-xs text-teal-700">Đã gửi quầy: {bookingResult.shopOrders.map((item) => `${item.productName} × ${item.quantity}`).join(', ')}</p>}
                  <p>Thanh toán: <strong>{bookingResult.paymentMethod === "CASH" ? "Tiền mặt tại sân" : "Chuyển khoản, chờ quầy xác nhận"}</strong></p>
                  <p>Trạng thái: <strong>{bookingResult.status}</strong></p>
                  <button
                    type="button"
                    onClick={() => navigate("/profile")}
                    className="w-full mt-2 py-2.5 bg-teal-600 text-white rounded-xl font-bold"
                  >
                    Xem đơn đặt sân của tôi
                  </button>
                </div>
              ) : (
                <form onSubmit={handleBook} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Ngày đặt sân</label>
                    <input
                      type="date"
                      min={getToday()}
                      value={bookingDate}
                      onChange={(e) => { setBookingDate(e.target.value); setSelectedSlot(""); }}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-sm"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Chọn khung giờ</label>
                    <div className="grid grid-cols-2 gap-2">
                      {(venue.slots || []).map((slot) => {
                        const occupied = bookedSlots.includes(slot);
                        const selected = selectedSlot === slot;
                        return (
                          <button
                            key={slot}
                            type="button"
                            disabled={occupied}
                            onClick={() => setSelectedSlot(slot)}
                            className={`py-2 px-2 rounded-lg text-xs font-bold border transition ${
                              occupied
                                ? "bg-slate-200 text-slate-400 border-slate-200 line-through cursor-not-allowed"
                                : selected
                                ? "bg-teal-600 text-white border-teal-600"
                                : "bg-white text-slate-700 border-slate-300 hover:border-teal-500"
                            }`}
                          >
                            {occupied ? "Đã đặt" : slot}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {bookingMenu.length > 0 && <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Đặt thêm nước uống, đồ ăn tại sân</label>
                    <p className="mb-2 text-xs text-slate-500">Món được cộng vào hóa đơn sân và gửi đến quầy.</p>
                    <div className="space-y-2">{bookingMenu.map((item) => <div key={item.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 text-sm"><span>{item.name} · {money(item.price)} <small className="text-slate-400">(còn {item.stockQuantity})</small></span><input aria-label={`Số lượng ${item.name}`} type="number" min="0" max={item.stockQuantity} value={shopQuantities[item.id] || 0} onChange={(e) => setShopQuantities({ ...shopQuantities, [item.id]: Math.min(Number(item.stockQuantity), Math.max(0, Number(e.target.value))) })} className="w-20 rounded-lg border border-slate-300 px-2 py-1.5" /></div>)}</div>
                    {selectedSlot && <p className="mt-2 text-right text-sm font-bold text-teal-700">Tạm tính sân và món: {money(courtTotal + shopTotal)}</p>}
                  </div>}

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Họ tên liên hệ</label>
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-sm"
                      placeholder="Nhập họ tên"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Số điện thoại</label>
                    <input
                      type="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-sm"
                      placeholder="090xxxxxxx"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Phương thức thanh toán</label>
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-sm"
                    >
                      <option value="CASH">Tiền mặt tại sân</option>
                      <option value="BANK_TRANSFER">Chuyển khoản ngân hàng</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Ghi chú</label>
                    <input
                      type="text"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Thuê thêm bóng/vợt..."
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-sm"
                    />
                  </div>

                  {error && (
                    <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3 bg-teal-600 hover:bg-teal-700 text-white rounded-xl font-bold text-sm transition"
                  >
                    {isLoggedIn ? (submitting ? "Đang xử lý..." : "Xác nhận đặt sân") : "Đăng nhập để đặt sân"}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wide text-amber-700">Đánh giá từ khách đã đặt sân</p><h2 className="mt-1 text-xl font-black text-slate-900">Trải nghiệm thực tế</h2></div><p className="text-sm font-bold text-amber-700">{reviews.length ? `★ ${Number(venue.rating || 0).toFixed(1)} · ${reviews.length} đánh giá` : "Chưa có đánh giá đã xác thực"}</p></div>
          {reviews.length === 0 ? <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">Sau khi hoàn tất lịch và thanh toán, khách có thể để lại đánh giá tại trang tài khoản.</p> : <div className="mt-4 grid gap-3 md:grid-cols-2">{reviews.map((review) => <article key={review.id} className="rounded-xl border border-slate-100 bg-slate-50 p-4"><div className="flex items-center justify-between gap-3"><p className="font-bold text-slate-800">{review.reviewerName}</p><p className="text-amber-600" aria-label={`${review.rating} trên 5 sao`}>{"★".repeat(review.rating)}<span className="text-slate-300">{"★".repeat(5 - review.rating)}</span></p></div><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">{review.comment || "Khách đã đánh giá trải nghiệm sân."}</p><p className="mt-2 text-xs text-slate-400">{review.createdAt ? new Date(review.createdAt).toLocaleDateString("vi-VN") : ""}</p></article>)}</div>}
        </section>
      </div>
    </div>
  );
}
