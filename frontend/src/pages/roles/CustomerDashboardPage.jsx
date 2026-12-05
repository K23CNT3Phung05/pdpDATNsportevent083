import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

const API = import.meta.env.VITE_API_BASE_URL || "/api";
const money = (v) => `${Number(v || 0).toLocaleString("vi-VN")}đ`;
const escapeHtml = (value) => String(value ?? "—").replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[char]));

export default function CustomerDashboardPage() {
  const navigate = useNavigate();
  const token = localStorage.getItem("token");

  const [tab, setTab] = useState("bookings");
  const [profile, setProfile] = useState({ fullName: "", email: "", phone: "", role: "" });
  const [pwdForm, setPwdForm] = useState({ currentPassword: "", newPassword: "" });
  const [bookings, setBookings] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [teams, setTeams] = useState([]);
  const [orders, setOrders] = useState([]);
  const [favoriteIds, setFavoriteIds] = useState([]);
  const [favoriteVenues, setFavoriteVenues] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [sports, setSports] = useState([{ id: "football", name: "Bóng đá" }, { id: "badminton", name: "Cầu lông" }, { id: "pickleball", name: "Pickleball" }, { id: "basketball", name: "Bóng rổ" }]);
  const [reviewBooking, setReviewBooking] = useState(null);
  const [reviewForm, setReviewForm] = useState({ rating: 5, comment: "" });
  const [reviewBusy, setReviewBusy] = useState(false);
  const [teamForm, setTeamForm] = useState({ name: "", sport: "Bóng đá", memberCount: 7, description: "" });
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };

  const loadAll = async () => {
    try {
      const [meRes, bRes, rRes, tRes, oRes, fRes, vRes, rvRes, sRes] = await Promise.all([
        fetch(`${API}/user/me`, { headers }),
        fetch(`${API}/bookings/my-bookings`, { headers }),
        fetch(`${API}/tournaments/my-registrations`, { headers }),
        fetch(`${API}/teams/my-teams`, { headers }),
        fetch(`${API}/shop/my-orders`, { headers }),
        fetch(`${API}/favorites`, { headers }),
        fetch(`${API}/venues`),
        fetch(`${API}/reviews/mine`, { headers }),
        fetch(`${API}/sports`),
      ]);
      if (meRes.ok) setProfile(await meRes.json());
      if (bRes.ok) setBookings(await bRes.json());
      if (rRes.ok) setRegistrations(await rRes.json());
      if (tRes.ok) setTeams(await tRes.json());
      if (oRes.ok) setOrders(await oRes.json());
      if (fRes.ok) setFavoriteIds((await fRes.json()).map(Number));
      if (vRes.ok) setFavoriteVenues(await vRes.json());
      if (rvRes.ok) setReviews(await rvRes.json());
      if (sRes.ok) { const list = await sRes.json(); if (Array.isArray(list) && list.length) setSports(list); }
    } catch (err) {
      setError("Không thể tải dữ liệu tài khoản.");
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setNotice(""); setError("");
    const res = await fetch(`${API}/user/me`, {
      method: "PUT",
      headers,
      body: JSON.stringify({ fullName: profile.fullName, email: profile.email, phone: profile.phone }),
    });
    const data = await res.json();
    if (res.ok) {
      localStorage.setItem("user", JSON.stringify({ ...data, userId: data.id }));
      setNotice("Cập nhật hồ sơ thành công!");
    } else {
      setError(data?.message || "Cập nhật thất bại.");
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setNotice(""); setError("");
    const res = await fetch(`${API}/user/change-password`, {
      method: "PUT",
      headers,
      body: JSON.stringify(pwdForm),
    });
    const data = await res.json();
    if (res.ok) {
      setPwdForm({ currentPassword: "", newPassword: "" });
      setNotice(data.message || "Đổi mật khẩu thành công!");
    } else {
      setError(data?.message || "Đổi mật khẩu thất bại.");
    }
  };

  const handleCancelBooking = async (bookingId) => {
    if (!window.confirm("Bạn chắc chắn muốn hủy đơn đặt sân này?")) return;
    const res = await fetch(`${API}/bookings/${bookingId}/cancel`, { method: "PUT", headers });
    const data = await res.json();
    if (res.ok) {
      setNotice("Đã hủy đơn đặt sân.");
      loadAll();
    } else {
      setError(data?.message || "Không thể hủy đơn.");
    }
  };

  const printBookingReceipt = (booking) => {
    const receipt = window.open("", "_blank", "width=760,height=820");
    if (!receipt) {
      setError("Trình duyệt đang chặn cửa sổ hóa đơn. Hãy cho phép mở cửa sổ bật lên rồi thử lại.");
      return;
    }
    const rows = [
      ["Mã đặt sân", booking.bookingCode || `#${booking.id}`],
      ["Khách hàng", booking.customerName || profile.fullName],
      ["Sân thể thao", booking.venueName],
      ["Địa chỉ", booking.venueAddress],
      ["Ngày chơi", booking.bookingDate],
      ["Khung giờ", booking.timeSlot],
      ["Tiền sân", money(booking.courtPrice ?? booking.totalPrice)],
      ["Đồ ăn và nước", money(booking.shopTotal || 0)],
      ...(booking.shopOrders || []).map((item) => [`${item.productName} × ${item.quantity}`, money(item.totalAmount)]),
      ["Hình thức thanh toán", booking.paymentMethod],
      ["Trạng thái thanh toán", booking.paymentStatus],
      ["Trạng thái đặt sân", booking.status],
    ];
    receipt.document.write(`<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Biên nhận ${escapeHtml(booking.bookingCode || booking.id)}</title><style>
      *{box-sizing:border-box}body{margin:0;padding:40px;background:#f1f5f9;color:#0f172a;font:15px/1.5 Arial,sans-serif}.paper{max-width:680px;margin:auto;padding:42px;background:#fff;border:1px solid #e2e8f0;border-radius:18px}.brand{color:#0f766e;font-weight:800;letter-spacing:.12em;text-transform:uppercase;font-size:12px}.title{margin:8px 0 4px;font-size:30px}.muted{color:#64748b}.rows{margin:28px 0;border-top:1px solid #e2e8f0}.row{display:flex;justify-content:space-between;gap:24px;padding:12px 0;border-bottom:1px solid #e2e8f0}.row span:first-child{color:#64748b}.row span:last-child{text-align:right;font-weight:600}.total{display:flex;justify-content:space-between;align-items:center;padding:20px 0;font-size:18px;font-weight:800;color:#0f766e}.foot{padding-top:18px;border-top:1px dashed #cbd5e1;color:#64748b;font-size:12px}.actions{max-width:680px;margin:16px auto;text-align:right}.actions button{border:0;border-radius:10px;background:#0f766e;color:white;padding:11px 18px;font-weight:700;cursor:pointer}@media print{body{padding:0;background:white}.paper{max-width:none;border:0;border-radius:0}.actions{display:none}}
      </style></head><body><main class="paper"><div class="brand">SportEvent · Biên nhận đặt sân</div><h1 class="title">Thông tin đặt sân</h1><div class="muted">Vui lòng lưu biên nhận này để đối chiếu khi đến sân.</div><section class="rows">${rows.map(([label, value]) => `<div class="row"><span>${escapeHtml(label)}</span><span>${escapeHtml(value)}</span></div>`).join("")}</section><div class="total"><span>Tổng thanh toán</span><span>${escapeHtml(money(booking.totalPrice))}</span></div><div class="foot">Biên nhận được tạo từ tài khoản SportEvent. Đây là chứng từ đặt sân, không thay thế hóa đơn VAT.</div></main><div class="actions"><button onclick="window.print()">In / Lưu PDF</button></div><script>window.onload=()=>setTimeout(()=>window.print(),250)</script></body></html>`);
    receipt.document.close();
    setError("");
  };

  const handleCreateTeam = async (e) => {
    e.preventDefault();
    setNotice(""); setError("");
    const res = await fetch(`${API}/teams`, {
      method: "POST",
      headers,
      body: JSON.stringify({ ...teamForm, memberCount: Number(teamForm.memberCount) }),
    });
    const data = await res.json();
    if (res.ok) {
      setTeamForm({ name: "", sport: "Bóng đá", memberCount: 7, description: "" });
      setNotice("Tạo đội thể thao thành công!");
      loadAll();
    } else {
      setError(data?.message || "Không thể tạo đội.");
    }
  };

  const handleDeleteTeam = async (teamId) => {
    if (!window.confirm("Xóa đội thể thao này?")) return;
    const res = await fetch(`${API}/teams/${teamId}`, { method: "DELETE", headers });
    if (res.ok) {
      setNotice("Đã xóa đội.");
      loadAll();
    }
  };

  const handleRemoveFavorite = async (venueId) => {
    setError("");
    const res = await fetch(`${API}/favorites/${venueId}`, { method: "DELETE", headers });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.message || "Không thể bỏ sân khỏi danh sách yêu thích.");
      return;
    }
    setFavoriteIds((current) => current.filter((id) => id !== Number(venueId)));
    setNotice("Đã bỏ sân khỏi danh sách yêu thích.");
  };

  const openReview = (booking) => {
    const existing = reviews.find((review) => Number(review.bookingId) === Number(booking.id));
    setReviewBooking(booking);
    setReviewForm({ rating: existing?.rating || 5, comment: existing?.comment || "" });
  };

  const submitReview = async (event) => {
    event.preventDefault();
    if (!reviewBooking) return;
    setReviewBusy(true); setError(""); setNotice("");
    try {
      const res = await fetch(`${API}/reviews/venues/${reviewBooking.venueId}`, {
        method: "POST", headers,
        body: JSON.stringify({ bookingId: reviewBooking.id, rating: Number(reviewForm.rating), comment: reviewForm.comment }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Không gửi được đánh giá.");
      setReviews((current) => [data, ...current.filter((review) => Number(review.bookingId) !== Number(data.bookingId))]);
      setReviewBooking(null);
      setNotice("Đã lưu đánh giá sân. Bạn có thể cập nhật đánh giá từ lịch này.");
    } catch (err) { setError(err.message || "Không gửi được đánh giá."); }
    finally { setReviewBusy(false); }
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("role");
    localStorage.removeItem("user");
    navigate("/");
  };

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="bg-white p-6 rounded-2xl border border-slate-200 flex flex-wrap justify-between items-center gap-4">
          <div>
            <span className="text-xs font-extrabold uppercase tracking-wider text-teal-600">TÀI KHOẢN CỦA TÔI</span>
            <h1 className="text-2xl font-black text-slate-900 mt-1">{profile.fullName || "Thành viên SportEvent"}</h1>
            <p className="text-sm text-slate-500">{profile.email} · Vai trò: <strong>{profile.role}</strong></p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/" className="px-4 py-2 bg-slate-100 rounded-xl text-sm font-semibold text-slate-700">Trang chủ</Link>
            <Link to="/venues" className="px-4 py-2 bg-teal-600 text-white rounded-xl text-sm font-semibold">Đặt sân mới</Link>
            <button onClick={handleLogout} className="px-4 py-2 bg-rose-50 text-rose-700 rounded-xl text-sm font-semibold">Đăng xuất</button>
          </div>
        </div>

        {notice && <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-sm font-semibold">✓ {notice}</div>}
        {error && <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-sm font-semibold">{error}</div>}

        <div className="flex flex-wrap gap-2">
          {[
            { id: "bookings", label: `Đơn đặt sân (${bookings.length})` },
            { id: "tournaments", label: `Giải đấu đã đăng ký (${registrations.length})` },
            { id: "teams", label: `Đội của tôi (${teams.length})` },
            { id: "orders", label: `Đơn mua hàng (${orders.length})` },
            { id: "favorites", label: `Sân yêu thích (${favoriteIds.length})` },
            { id: "profile", label: "Hồ sơ & Mật khẩu" },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`px-4 py-2.5 rounded-xl text-sm font-bold transition ${
                tab === item.id ? "bg-teal-600 text-white shadow" : "bg-white border border-slate-200 text-slate-600 hover:border-teal-500"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {tab === "bookings" && (
          <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
            <h2 className="text-lg font-bold text-slate-800">Lịch sử đặt sân & Thanh toán</h2>
            {bookings.length === 0 ? (
              <p className="text-slate-500 text-sm">Bạn chưa có đơn đặt sân nào.</p>
            ) : (
              <div className="space-y-3">
                {bookings.map((b) => (
                  <div key={b.id} className="p-4 border border-slate-200 rounded-xl flex flex-wrap justify-between items-center gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-teal-700">{b.bookingCode || `#${b.id}`}</span>
                        <span className="px-2.5 py-0.5 text-xs font-bold rounded-full bg-slate-100 text-slate-700">{b.status}</span>
                        <span className="px-2.5 py-0.5 text-xs font-bold rounded-full bg-amber-50 text-amber-700">TT: {b.paymentStatus}</span>
                      </div>
                      <h3 className="font-bold text-slate-900">{b.venueName}</h3>
                      <p className="text-xs text-slate-500">Ngày: {b.bookingDate} | Khung giờ: {b.timeSlot} | Hình thức: {b.paymentMethod}</p>
                      {b.shopOrders?.length > 0 && <p className="text-xs text-teal-700">Đã gồm quầy: {b.shopOrders.map((item) => `${item.productName} × ${item.quantity}`).join(', ')} ({money(b.shopTotal)})</p>}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-extrabold text-teal-600 mr-2">{money(b.totalPrice)}</span>
                      <button onClick={() => printBookingReceipt(b)} className="px-3 py-1.5 bg-teal-50 text-teal-700 rounded-lg text-xs font-bold hover:bg-teal-100">Hóa đơn / In</button>
                      {b.paymentStatus !== "SUCCESS" && b.status !== "CANCELLED" && (
                        <span className="text-xs text-slate-500">Chờ chủ sân xác nhận thanh toán</span>
                      )}
                      {b.status === "PENDING" && (
                        <button onClick={() => handleCancelBooking(b.id)} className="px-3 py-1.5 bg-rose-100 text-rose-700 rounded-lg text-xs font-bold">Hủy đơn</button>
                      )}
                      {b.status === "COMPLETED" && b.paymentStatus === "SUCCESS" && (
                        <button onClick={() => openReview(b)} className="px-3 py-1.5 bg-amber-50 text-amber-800 rounded-lg text-xs font-bold">{reviews.some((review) => Number(review.bookingId) === Number(b.id)) ? "Sửa đánh giá" : "Đánh giá sân"}</button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === "favorites" && (
          <section className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
            <div><h2 className="text-lg font-bold text-slate-800">Sân bạn đã lưu</h2><p className="mt-1 text-sm text-slate-500">Danh sách được lưu trong tài khoản, đồng bộ khi bạn đăng nhập trên thiết bị khác.</p></div>
            {favoriteIds.length === 0 ? <p className="py-8 text-center text-sm text-slate-500">Chưa có sân yêu thích. Chạm biểu tượng trái tim ở thẻ sân để lưu.</p> : (
              <div className="grid gap-3 md:grid-cols-2">{favoriteIds.map((id) => {
                const venue = favoriteVenues.find((item) => Number(item.id) === Number(id));
                return <article key={id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-4">
                  <div className="min-w-0"><p className="font-bold text-slate-900">{venue?.name || "Sân tạm ngừng hoặc không còn hiển thị"}</p><p className="mt-1 text-xs text-slate-500">{venue?.address || "Mục yêu thích được giữ trong tài khoản."}</p>{venue?.rating > 0 && <p className="mt-1 text-xs font-semibold text-amber-700">★ {venue.rating.toFixed(1)} · {venue.reviews} đánh giá</p>}</div>
                  <div className="flex shrink-0 gap-2">{venue && <Link to={`/venues/${venue.id}`} className="rounded-lg bg-teal-50 px-3 py-2 text-xs font-bold text-teal-800">Xem sân</Link>}<button onClick={() => handleRemoveFavorite(id)} className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">Bỏ lưu</button></div>
                </article>;
              })}</div>
            )}
          </section>
        )}

        {tab === "tournaments" && (
          <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
            <h2 className="text-lg font-bold text-slate-800">Giải đấu đã đăng ký</h2>
            {registrations.length === 0 ? (
              <p className="text-slate-500 text-sm">Bạn chưa đăng ký giải đấu nào.</p>
            ) : (
              <div className="space-y-3">
                {registrations.map((r) => (
                  <div key={r.id} className="p-4 border border-slate-200 rounded-xl flex flex-wrap justify-between items-center gap-4">
                    <div>
                      <span className="text-xs font-bold text-teal-700">{r.regCode}</span>
                      <h3 className="font-bold text-slate-900">{r.tournamentName}</h3>
                      <p className="text-xs text-slate-500">Đội: {r.teamName} | Hạng mục: {r.category} | Lệ phí: {money(r.fee)}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                        r.status === "APPROVED" ? "bg-emerald-100 text-emerald-700" : r.status === "REJECTED" ? "bg-rose-100 text-rose-700" : "bg-amber-100 text-amber-700"
                      }`}>
                        {r.status}
                      </span>
                      <Link to={`/tournaments/${r.tournamentId}`} className="px-3 py-1.5 bg-slate-100 rounded-lg text-xs font-semibold">Xem giải</Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === "teams" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form onSubmit={handleCreateTeam} className="bg-white p-6 rounded-2xl border border-slate-200 space-y-3 h-fit">
              <h2 className="text-lg font-bold text-slate-800">Tạo đội thể thao mới</h2>
              <input value={teamForm.name} onChange={(e) => setTeamForm({ ...teamForm, name: e.target.value })} placeholder="Tên đội (VD: FC Thủ Đức)" className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm" required />
              <select value={teamForm.sport} onChange={(e) => setTeamForm({ ...teamForm, sport: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm">
                {sports.map((sport) => <option key={sport.id} value={sport.name}>{sport.name}</option>)}
              </select>
              <input type="number" min={1} value={teamForm.memberCount} onChange={(e) => setTeamForm({ ...teamForm, memberCount: e.target.value })} placeholder="Số thành viên" className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm" />
              <textarea value={teamForm.description} onChange={(e) => setTeamForm({ ...teamForm, description: e.target.value })} placeholder="Giới thiệu đội..." className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm" rows={3} />
              <button type="submit" className="w-full py-2.5 bg-teal-600 text-white rounded-xl font-bold text-sm">Lưu đội mới</button>
            </form>

            <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200 space-y-3">
              <h2 className="text-lg font-bold text-slate-800">Danh sách đội của tôi</h2>
              {teams.length === 0 ? (
                <p className="text-slate-500 text-sm">Bạn chưa tạo đội nào.</p>
              ) : (
                teams.map((t) => (
                  <div key={t.id} className="p-4 border border-slate-200 rounded-xl flex justify-between items-center">
                    <div>
                      <h3 className="font-bold text-slate-900">{t.name}</h3>
                      <p className="text-xs text-slate-500">{t.sport} · {t.memberCount} thành viên · {t.description || "Không có mô tả"}</p>
                    </div>
                    <button onClick={() => handleDeleteTeam(t.id)} className="px-3 py-1.5 bg-rose-50 text-rose-700 rounded-lg text-xs font-bold">Xóa</button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {tab === "orders" && (
          <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-lg font-bold text-slate-800">Đơn hàng cửa hàng</h2>
              <Link to="/shop" className="text-sm font-bold text-teal-600 hover:underline">Mua sắm thêm →</Link>
            </div>
            {orders.length === 0 ? (
              <p className="text-slate-500 text-sm">Bạn chưa có đơn hàng nào.</p>
            ) : (
              <div className="space-y-3">
                {orders.map((o) => (
                  <div key={o.id} className="p-4 border border-slate-200 rounded-xl flex justify-between items-center">
                    <div>
                      <span className="text-xs font-bold text-teal-700">{o.orderCode || `#${o.id}`}</span>
                      <h3 className="font-bold">{o.productName || "Sản phẩm thể thao"} (x{o.quantity || 1})</h3>
                      <p className="text-xs text-slate-500">{o.fulfillmentType === "ON_SITE" ? `Nhận tại ${o.venueName || o.shippingAddress}` : `Giao tới ${o.shippingAddress} · SĐT: ${o.phone}`}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-extrabold text-teal-600">{money(o.totalAmount)}</p>
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${o.status === "COMPLETED" ? "bg-emerald-50 text-emerald-700" : o.status === "CANCELLED" ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-700"}`}>{({ PENDING: "Chờ xử lý", READY_FOR_PICKUP: "Sẵn sàng nhận tại sân", SHIPPING: "Đang giao", COMPLETED: "Hoàn tất", CANCELLED: "Đã hủy" })[o.status] || o.status}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === "profile" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <form onSubmit={handleUpdateProfile} className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
              <h2 className="text-lg font-bold text-slate-800">Thông tin cá nhân</h2>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Họ và tên</label>
                <input value={profile.fullName || ""} onChange={(e) => setProfile({ ...profile, fullName: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm" required />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Email</label>
                <input type="email" value={profile.email || ""} onChange={(e) => setProfile({ ...profile, email: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm" required />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Số điện thoại</label>
                <input value={profile.phone || ""} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm" />
              </div>
              <button type="submit" className="px-5 py-2.5 bg-teal-600 text-white rounded-xl font-bold text-sm">Lưu thay đổi</button>
            </form>

            <form onSubmit={handleChangePassword} className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
              <h2 className="text-lg font-bold text-slate-800">Đổi mật khẩu</h2>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Mật khẩu hiện tại</label>
                <input type="password" value={pwdForm.currentPassword} onChange={(e) => setPwdForm({ ...pwdForm, currentPassword: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm" required />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Mật khẩu mới</label>
                <input type="password" value={pwdForm.newPassword} onChange={(e) => setPwdForm({ ...pwdForm, newPassword: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm" required />
              </div>
              <button type="submit" className="px-5 py-2.5 bg-slate-900 text-white rounded-xl font-bold text-sm">Cập nhật mật khẩu</button>
            </form>
          </div>
        )}
        {reviewBooking && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4" onMouseDown={(event) => event.target === event.currentTarget && setReviewBooking(null)}><form onSubmit={submitReview} role="dialog" aria-modal="true" aria-label="Đánh giá sân" className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-6 shadow-2xl"><div><p className="text-xs font-bold uppercase tracking-wide text-amber-700">Trải nghiệm sau khi chơi</p><h2 className="mt-1 text-xl font-black text-slate-900">Đánh giá {reviewBooking.venueName}</h2><p className="mt-1 text-sm text-slate-500">Chỉ lịch đã hoàn tất mới được đánh giá. Mỗi lịch chỉ tạo một đánh giá, có thể sửa lại.</p></div><label className="block text-sm font-bold text-slate-700">Số sao<select className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5" value={reviewForm.rating} onChange={(event) => setReviewForm({ ...reviewForm, rating: Number(event.target.value) })}>{[5,4,3,2,1].map((star) => <option key={star} value={star}>{"★".repeat(star)}{` ${star} sao`}</option>)}</select></label><label className="block text-sm font-bold text-slate-700">Nhận xét<textarea className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 font-normal" rows={4} maxLength={1000} placeholder="Chia sẻ về chất lượng sân, vệ sinh, dịch vụ…" value={reviewForm.comment} onChange={(event) => setReviewForm({ ...reviewForm, comment: event.target.value })}/></label><div className="flex justify-end gap-2"><button type="button" onClick={() => setReviewBooking(null)} className="rounded-xl bg-slate-100 px-4 py-2.5 text-sm font-bold text-slate-700">Đóng</button><button disabled={reviewBusy} className="rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">{reviewBusy ? "Đang lưu…" : "Gửi đánh giá"}</button></div></form></div>}
      </div>
    </div>
  );
}
