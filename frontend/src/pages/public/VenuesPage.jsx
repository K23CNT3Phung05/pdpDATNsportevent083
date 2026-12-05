
import React, { useState, useEffect, useMemo } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { API_BASE_URL as API_URL } from "../../services/api";

const money = (value) =>
  Number(value || 0).toLocaleString("vi-VN") + "đ";

const getToday = () => {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
};

const readStorage = (key, fallback = null) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
};

const getVenueId = (venue) => String(venue?.id ?? venue?._id ?? "");

const getBookingVenueId = (booking) =>
  String(booking?.venueId ?? booking?.venue?.id ?? "");

const getBookingDate = (booking) =>
  booking?.bookingDate ?? booking?.date ?? "";

const getBookingSlot = (booking) =>
  booking?.timeSlot ?? booking?.slot ?? "";

const getBookingStatus = (booking) =>
  booking?.status ?? "PENDING";

const getStatusLabel = (status) => {
  const statuses = {
    PENDING: "Chờ xác nhận",
    PENDING_CONFIRMATION: "Chờ xác nhận",
    CONFIRMED: "Đã xác nhận",
    APPROVED: "Đã duyệt",
    REJECTED: "Bị từ chối",
    CANCELLED: "Đã hủy",
    COMPLETED: "Hoàn thành",
    PAID: "Đã thanh toán",
    UNPAID: "Chưa thanh toán",
  };

  return statuses[status] || status || "Chưa xác định";
};

export default function VenuesPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialVenueId = searchParams.get("venueId");

  // =========================
  // 1. TÀI KHOẢN ĐĂNG NHẬP
  // =========================

  const [user, setUser] = useState(() => readStorage("user"));
  const [token, setToken] = useState(() => localStorage.getItem("token"));

  const isLoggedIn = Boolean(token && user);

  useEffect(() => {
    const syncAccount = () => {
      setUser(readStorage("user"));
      setToken(localStorage.getItem("token"));
    };

    window.addEventListener("storage", syncAccount);

    return () => window.removeEventListener("storage", syncAccount);
  }, []);

  // =========================
  // 2. QUẢN LÝ SÂN
  // =========================

  const [venues, setVenues] = useState([]);
  const [sports, setSports] = useState([{ id: "football", name: "Bóng đá" }, { id: "badminton", name: "Cầu lông" }, { id: "pickleball", name: "Pickleball" }, { id: "basketball", name: "Bóng rổ" }]);
  const [loading, setLoading] = useState(true);
  const [backendStatus, setBackendStatus] = useState("checking");
  const [error, setError] = useState("");

  const [searchTerm, setSearchTerm] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSport, setSelectedSport] = useState("");
  const [activeTag, setActiveTag] = useState("Tất cả");

  // =========================
  // 3. QUẢN LÝ LUỒNG ĐẶT SÂN
  // =========================

  const [step, setStep] = useState("list");
  const [activeVenue, setActiveVenue] = useState(null);

  const [bookingForm, setBookingForm] = useState({
    date: getToday(),
    slot: "",
    customerName: "",
    customerPhone: "",
    customerEmail: "",
    note: "",
    paymentMethod: "CASH",
  });

  const [bookingResult, setBookingResult] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // =========================
  // 4. LỊCH SỬ ĐẶT SÂN
  // =========================

  const [bookings, setBookings] = useState([]);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [venueBookedSlots, setVenueBookedSlots] = useState([]);
  const [bookingMenu, setBookingMenu] = useState([]);
  const [shopQuantities, setShopQuantities] = useState({});

  // =========================
  // 5. API HELPER
  // =========================

  const apiRequest = async (url, options = {}) => {
    const currentToken = localStorage.getItem("token");

    const response = await fetch(`${API_URL}${url}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(currentToken
          ? { Authorization: `Bearer ${currentToken}` }
          : {}),
        ...options.headers,
      },
    });

    if (response.status === 401) {
      throw new Error("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
    }

    const contentType = response.headers.get("content-type") || "";
    const data = contentType.includes("application/json")
      ? await response.json()
      : null;

    if (!response.ok) {
      throw new Error(
        data?.message || data?.error || `Lỗi hệ thống: ${response.status}`
      );
    }

    return data;
  };

  // =========================
  // 6. TẢI DANH SÁCH SÂN
  // =========================

  useEffect(() => {
    let mounted = true;

    const fetchVenues = async () => {
      try {
        setLoading(true);
        setError("");

        const data = await apiRequest("/venues");

        const list = Array.isArray(data)
          ? data
          : data?.content || data?.data || [];

        if (!mounted) return;

        const finalVenues = list;
        setVenues(finalVenues);
        setBackendStatus("connected");
        setError(list.length === 0 ? "Chưa có sân đã xác nhận giá, khung giờ và tọa độ để mở đặt trên SportEvent." : "");

        if (initialVenueId) {
          const matched = finalVenues.find((v) => String(v.id ?? v._id) === String(initialVenueId));
          if (matched) {
            setActiveVenue(matched);
            setStep("detail");
          }
        }
      } catch (err) {
        if (!mounted) return;

        setVenues([]);
        setBackendStatus("offline");
        setError("Chưa kết nối được máy chủ. Danh sách sân thật sẽ xuất hiện sau khi kết nối lại.");
      } finally {
        if (mounted) setLoading(false);
      }
    };

    fetchVenues();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    fetch(`${API_URL}/sports`).then((response) => response.ok ? response.json() : [])
      .then((items) => { if (mounted && Array.isArray(items) && items.length) setSports(items); })
      .catch(() => {});
    return () => { mounted = false; };
  }, []);

  // =========================
  // 7. TẢI ĐƠN ĐẶT SÂN
  // =========================

  const fetchMyBookings = async () => {
    if (!isLoggedIn || backendStatus !== "connected") return;

    try {
      setBookingLoading(true);

      // Backend cần cung cấp API lấy đơn của tài khoản đang đăng nhập.
      const data = await apiRequest("/bookings/my-bookings");

      setBookings(
        Array.isArray(data) ? data : data?.content || data?.data || []
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBookingLoading(false);
    }
  };

  useEffect(() => {
    if (isLoggedIn && backendStatus !== "checking") {
      fetchMyBookings();
    }
  }, [isLoggedIn, backendStatus]);

  // =========================
  // 8. TÌM KIẾM VÀ LỌC SÂN
  // =========================

  const handleTagClick = (tag) => {
    setActiveTag(tag);

    if (sports.some((sport) => sport.name === tag)) {
      setSelectedSport(tag);
    } else if (tag === "Tất cả") {
      setSelectedSport("");
    }
  };

  const filteredVenues = useMemo(() => {
    return venues.filter((venue) => {
      const keyword = searchQuery.toLowerCase().trim();

      const matchesSearch =
        !keyword ||
        venue.name?.toLowerCase().includes(keyword) ||
        venue.location?.toLowerCase().includes(keyword);

      const sportFragments = selectedSport ? selectedSport.split(/\s*(?:&|\/|,|\s-\s|\(|\))\s*/).filter((part) => part.length > 1) : [];
      const normalizedVenueSport = String(venue.sport || venue.sportName || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
      const matchesSport = !selectedSport || normalizedVenueSport === selectedSport.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase() || sportFragments.some((part) => normalizedVenueSport.includes(part.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()));

      const matchesTag =
        activeTag === "Tất cả" ||
        venue.sport === activeTag ||
        venue.location?.toLowerCase().includes(activeTag.toLowerCase());

      return matchesSearch && matchesSport && matchesTag;
    });
  }, [venues, searchQuery, selectedSport, activeTag]);

  // =========================
  // 9. MỞ CHI TIẾT SÂN
  // =========================

  const handleOpenDetail = (venue) => {
    setActiveVenue(venue);
    setError("");
    setStep("detail");

    setBookingForm({
      date: getToday(),
      slot: "",
      customerName: user?.fullName || user?.name || "",
      customerPhone: user?.phone || "",
      customerEmail: user?.email || "",
      note: "",
      paymentMethod: "CASH",
    });

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // =========================
  // 10. BẮT BUỘC ĐĂNG NHẬP
  // =========================

  const handleStartBooking = async () => {
    if (!isLoggedIn) {
      navigate("/login", {
        state: { from: "/venues" },
      });
      return;
    }

    setError("");

    setBookingForm((prev) => ({
      ...prev,
      customerName: user?.fullName || user?.name || prev.customerName,
      customerPhone: user?.phone || prev.customerPhone,
      customerEmail: user?.email || prev.customerEmail,
    }));
    setShopQuantities({});
    try {
      const menu = await apiRequest("/shop/products");
      setBookingMenu((Array.isArray(menu) ? menu : []).filter((product) => product.fulfillmentType === "ON_SITE" && String(product.venueId) === getVenueId(activeVenue)));
    } catch { setBookingMenu([]); }

    setStep("booking");
  };

  // =========================
  // 11. KIỂM TRA LỊCH ĐÃ ĐẶT
  // =========================

  useEffect(() => {
    if (!activeVenue || !bookingForm.date || backendStatus !== "connected") {
      setVenueBookedSlots([]);
      return;
    }
    const vid = getVenueId(activeVenue);
    fetch(`${API_URL}/bookings/venue/${vid}/booked-slots?date=${bookingForm.date}`)
      .then((res) => (res.ok ? res.json() : []))
      .then((list) => setVenueBookedSlots(Array.isArray(list) ? list : []))
      .catch(() => setVenueBookedSlots([]));
  }, [activeVenue, bookingForm.date, backendStatus]);

  const bookedSlots = useMemo(() => {
    if (!activeVenue) return [];

    const myOccupied = bookings
      .filter((booking) => {
        const status = getBookingStatus(booking);

        return (
          getBookingVenueId(booking) === getVenueId(activeVenue) &&
          getBookingDate(booking) === bookingForm.date &&
          !["CANCELLED", "REJECTED"].includes(status)
        );
      })
      .map(getBookingSlot);

    return Array.from(new Set([...myOccupied, ...venueBookedSlots]));
  }, [bookings, activeVenue, bookingForm.date, venueBookedSlots]);

  // =========================
  // 12. XÁC NHẬN ĐẶT SÂN
  // =========================

  const handleProcessBooking = async (e) => {
    e.preventDefault();

    if (!isLoggedIn) {
      navigate("/login", {
        state: { from: "/venues" },
      });
      return;
    }

    if (!activeVenue) {
      setError("Không tìm thấy thông tin sân.");
      return;
    }

    if (!bookingForm.slot) {
      setError("Vui lòng chọn khung giờ.");
      return;
    }

    if (bookedSlots.includes(bookingForm.slot)) {
      setError("Khung giờ này đã được đặt. Vui lòng chọn giờ khác.");
      return;
    }

    if (!bookingForm.date || bookingForm.date < getToday()) {
      setError("Ngày đặt sân không hợp lệ.");
      return;
    }

    if (
      !bookingForm.customerName.trim() ||
      !bookingForm.customerPhone.trim()
    ) {
      setError("Vui lòng nhập đầy đủ họ tên và số điện thoại.");
      return;
    }

    if (!/^[0-9+().\s-]{9,15}$/.test(bookingForm.customerPhone.trim())) {
      setError("Số điện thoại không hợp lệ.");
      return;
    }

    if (isSubmitting) return;

    setIsSubmitting(true);
    setError("");

    const payload = {
      venueId: activeVenue.id || activeVenue._id,
      bookingDate: bookingForm.date,
      timeSlot: bookingForm.slot,
      customerName: bookingForm.customerName.trim(),
      customerPhone: bookingForm.customerPhone.trim(),
      customerEmail: bookingForm.customerEmail.trim(),
      note: bookingForm.note.trim(),
      paymentMethod: bookingForm.paymentMethod,
      shopItems: bookingMenu.filter((p) => Number(shopQuantities[p.id] || 0) > 0).map((p) => ({ productId: p.id, quantity: Number(shopQuantities[p.id]) })),
    };

    try {
      // Backend tự xác định khách, giá và trạng thái từ phiên đăng nhập và dữ liệu sân.
      const result = await apiRequest("/bookings", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      if (!result) {
        throw new Error("Backend không trả về thông tin đơn đặt sân.");
      }

      await fetchMyBookings();

      setBookingResult(result);
      setStep("success");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(err.message || "Không thể tạo đơn đặt sân.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedShopTotal = bookingMenu.reduce((sum, p) => sum + Number(p.price || 0) * Number(shopQuantities[p.id] || 0), 0);
  const selectedCourtTotal = (() => {
    const parts = (bookingForm.slot || "").split("-").map((part) => part.trim());
    if (parts.length !== 2) return Number(activeVenue?.price || 0);
    const toMinutes = (time) => { const [h, m] = time.split(":").map(Number); return h * 60 + m; };
    const minutes = toMinutes(parts[1]) - toMinutes(parts[0]);
    return Math.round(Math.max(1, minutes / 60) * Number(activeVenue?.price || 0));
  })();

  // =========================
  // 13. HỦY ĐƠN
  // =========================

  const handleCancelBooking = async (booking) => {
    const status = getBookingStatus(booking);

    if (!["PENDING", "PENDING_CONFIRMATION"].includes(status)) {
      setError("Chỉ được hủy đơn đang chờ xác nhận.");
      return;
    }

    if (!window.confirm("Bạn có chắc chắn muốn hủy đơn đặt sân này?")) {
      return;
    }

    try {
      await apiRequest(`/bookings/${booking.id}/cancel`, {
        method: "PATCH",
      });

      await fetchMyBookings();

      setError("");
    } catch (err) {
      setError(err.message);
    }
  };

  // =========================
  // 14. GIAO DIỆN
  // =========================

  return (
    <>
      <style>{`
        :root {
          --primary: #0d9488;
          --primary-hover: #0f766e;
          --primary-light: #f0fdfa;
          --bg-page: #f8fafc;
          --text-main: #0f172a;
          --text-muted: #64748b;
          --border: #e2e8f0;
          --shadow: 0 4px 12px rgba(15,23,42,.05);
          --radius: 16px;
        }

        .se-page {
          min-height: 100vh;
          background: var(--bg-page);
          color: var(--text-main);
          font-family: var(--se-font);
        }

        .se-container {
          max-width: 1200px;
          margin: auto;
          padding: 38px 20px;
        }

        .se-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 20px;
          margin-bottom: 28px;
        }

        .se-eyebrow {
          color: var(--primary);
          font-size: 12px;
          font-weight: 800;
          letter-spacing: 1.5px;
        }

        .se-header h1 {
          font-size: clamp(27px, 4vw, 38px);
          font-weight: 850;
          margin: 10px 0;
        }

        .se-muted { color: var(--text-muted); }

        .se-status {
          padding: 8px 13px;
          background: #e2e8f0;
          color: #475569;
          border-radius: 30px;
          font-size: 12px;
          font-weight: 700;
          white-space: nowrap;
        }

        .se-status.online {
          background: #dcfce7;
          color: #166534;
        }

        .se-status.demo {
          background: #fef3c7;
          color: #92400e;
        }

        .se-filter {
          display: flex;
          gap: 12px;
          background: white;
          border: 1px solid var(--border);
          box-shadow: var(--shadow);
          border-radius: 14px;
          padding: 12px;
          margin-bottom: 18px;
        }

        .se-input, .se-select, .se-textarea {
          width: 100%;
          box-sizing: border-box;
          padding: 12px 14px;
          border: 1px solid var(--border);
          border-radius: 9px;
          outline: none;
          font: inherit;
          background: white;
          color: var(--text-main);
        }

        .se-input:focus, .se-select:focus, .se-textarea:focus {
          border-color: var(--primary);
          box-shadow: 0 0 0 3px rgba(13,148,136,.1);
        }

        .se-btn {
          border: none;
          border-radius: 9px;
          padding: 11px 17px;
          font-weight: 700;
          font-size: 14px;
          cursor: pointer;
          transition: .2s;
        }

        .se-btn-primary {
          background: var(--primary);
          color: white;
        }

        .se-btn-primary:hover { background: var(--primary-hover); }

        .se-btn:disabled {
          opacity: .55;
          cursor: not-allowed;
        }

        .se-tags {
          display: flex;
          gap: 9px;
          flex-wrap: wrap;
          margin-bottom: 28px;
        }

        .se-chip {
          border: none;
          border-radius: 30px;
          padding: 9px 18px;
          background: #e2e8f0;
          color: #475569;
          font-weight: 650;
          cursor: pointer;
        }

        .se-chip.active {
          background: var(--primary);
          color: white;
        }

        .se-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 22px;
        }

        .se-card {
          background: white;
          border: 1px solid var(--border);
          border-radius: var(--radius);
          overflow: hidden;
          box-shadow: var(--shadow);
          transition: transform .25s, box-shadow .25s;
        }

        .se-card:hover {
          transform: translateY(-4px);
          box-shadow: 0 14px 30px rgba(15,23,42,.09);
        }

        .se-image-wrap {
          height: 195px;
          position: relative;
          overflow: hidden;
        }

        .se-image {
          width: 100%;
          height: 100%;
          object-fit: cover;
          transition: transform .4s;
        }

        .se-card:hover .se-image { transform: scale(1.05); }

        .se-sport-tag {
          position: absolute;
          left: 13px;
          top: 13px;
          padding: 6px 11px;
          color: white;
          background: rgba(15,23,42,.75);
          border-radius: 7px;
          font-size: 12px;
          font-weight: 700;
        }

        .se-card-body { padding: 19px; }

        .se-card-title {
          font-size: 18px;
          margin: 0 0 10px;
          font-weight: 800;
        }

        .se-location {
          font-size: 13px;
          color: var(--text-muted);
          margin-bottom: 12px;
        }

        .se-description {
          font-size: 13px;
          color: var(--text-muted);
          line-height: 1.6;
          min-height: 42px;
        }

        .se-card-footer {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          border-top: 1px solid #f1f5f9;
          padding-top: 15px;
          margin-top: 15px;
        }

        .se-price {
          color: var(--primary);
          font-size: 18px;
          font-weight: 850;
        }

        .se-rating { color: #d97706; font-size: 13px; }

        .se-panel {
          max-width: 820px;
          margin: auto;
          background: white;
          border: 1px solid var(--border);
          border-radius: 18px;
          padding: 30px;
          box-shadow: var(--shadow);
        }

        .se-banner {
          width: 100%;
          height: 270px;
          object-fit: cover;
          border-radius: 12px;
          margin: 15px 0;
        }

        .se-form-group { margin: 20px 0; }

        .se-form-group label {
          display: block;
          font-size: 14px;
          font-weight: 750;
          margin-bottom: 9px;
        }

        .se-form-row {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 16px;
        }

        .se-slots {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 10px;
        }

        .se-slot {
          padding: 12px 7px;
          background: #f8fafc;
          border: 1px solid var(--border);
          border-radius: 9px;
          font-weight: 650;
          cursor: pointer;
        }

        .se-slot.selected {
          color: var(--primary);
          background: var(--primary-light);
          border-color: var(--primary);
        }

        .se-slot:disabled {
          background: #f1f5f9;
          color: #94a3b8;
          cursor: not-allowed;
          text-decoration: line-through;
        }

        .se-payment {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 12px;
        }

        .se-pay-card {
          border: 2px solid var(--border);
          padding: 17px;
          border-radius: 12px;
          cursor: pointer;
          background: white;
          text-align: left;
          font-weight: 700;
        }

        .se-pay-card.selected {
          border-color: var(--primary);
          background: var(--primary-light);
          color: var(--primary);
        }

        .se-summary {
          background: #f8fafc;
          padding: 18px;
          border-radius: 12px;
          margin: 22px 0;
        }

        .se-row {
          display: flex;
          justify-content: space-between;
          gap: 12px;
          margin: 11px 0;
          font-size: 14px;
        }

        .se-error {
          background: #fef2f2;
          color: #b91c1c;
          padding: 13px;
          border-radius: 9px;
          margin: 15px 0;
          font-size: 14px;
        }

        .se-success {
          max-width: 650px;
          margin: auto;
          padding: 35px;
          background: white;
          border: 1px solid var(--border);
          border-radius: 18px;
          text-align: center;
        }

        .se-ticket {
          background: #f8fafc;
          border: 1px dashed #cbd5e1;
          border-radius: 12px;
          padding: 20px;
          text-align: left;
          margin: 22px 0;
        }

        .se-history-card {
          background: white;
          border: 1px solid var(--border);
          border-radius: 12px;
          padding: 20px;
          margin: 14px 0;
        }

        .se-status-text {
          color: #b45309;
          font-weight: 750;
        }

        .se-actions {
          display: flex;
          gap: 10px;
          flex-wrap: wrap;
          margin-top: 20px;
        }

        @media(max-width: 900px) {
          .se-grid { grid-template-columns: repeat(2, minmax(0,1fr)); }
        }

        @media(max-width: 600px) {
          .se-container { padding: 25px 14px; }
          .se-header { flex-direction: column; }
          .se-filter { flex-direction: column; }
          .se-grid { grid-template-columns: 1fr; }
          .se-form-row, .se-payment { grid-template-columns: 1fr; }
          .se-slots { grid-template-columns: repeat(2,1fr); }
          .se-panel { padding: 18px; }
          .se-banner { height: 190px; }
          .se-success { padding: 20px; }
        }
      `}</style>

      <main className="se-page">
        <div className="se-container">

          {/* DANH SÁCH SÂN */}

          {step === "list" && (
            <>
              <header className="se-header">
                <div>
                  <span className="se-eyebrow">
                    DATNSPORTEVENT083
                  </span>

                  <h1>Khám phá sân thể thao</h1>

                  <p className="se-muted">
                    Tìm kiếm, lựa chọn và đặt sân thể thao nhanh chóng.
                  </p>
                </div>

                <div>
                  <div
                    className={`se-status ${
                      backendStatus === "connected"
                        ? "online"
                        : backendStatus === "demo"
                        ? "demo"
                        : ""
                    }`}
                  >
                    {backendStatus === "connected"
                      ? "● Backend Connected"
                      : backendStatus === "demo"
                      ? "● Chế độ DEMO"
                      : backendStatus === "checking"
                      ? "● Đang kết nối"
                      : "● Dữ liệu mẫu Offline"}
                  </div>
                </div>
              </header>

              {backendStatus === "offline" && (
                <div className="se-error">
                  Backend chưa kết nối. Bạn đang xem sân mẫu, các đơn đặt sân
                  thử nghiệm sẽ chỉ được lưu trên trình duyệt.
                </div>
              )}

              {backendStatus === "demo" && (
                <div className="se-status demo" style={{ display: "inline-block", marginBottom: 18 }}>
                  Chế độ DEMO đang bật.
                </div>
              )}

              <div className="se-filter">
                <input
                  className="se-input"
                  placeholder="Tìm tên sân, khu vực..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />

                <select
                  className="se-select"
                  value={selectedSport}
                  onChange={(e) => {
                    setSelectedSport(e.target.value);
                    setActiveTag("Tất cả");
                  }}
                >
                  <option value="">Tất cả môn thể thao</option>
                  {sports.map((sport) => <option key={sport.id} value={sport.name}>{sport.name}</option>)}
                </select>

                <button
                  className="se-btn se-btn-primary"
                  onClick={() => setSearchQuery(searchTerm)}
                >
                  Tìm kiếm
                </button>
              </div>

              <div className="se-tags">
                {["Tất cả", "Quận 1", ...sports.slice(0, 8).map((sport) => sport.name)].map((tag) => (
                  <button
                    key={tag}
                    className={`se-chip ${
                      activeTag === tag ? "active" : ""
                    }`}
                    onClick={() => handleTagClick(tag)}
                  >
                    {tag}
                  </button>
                ))}
              </div>

              {error && <div className="se-error">{error}</div>}

              {loading ? (
                <p className="se-muted">Đang tải dữ liệu sân...</p>
              ) : filteredVenues.length > 0 ? (
                <div className="se-grid">
                  {filteredVenues.map((venue) => (
                    <article
                      className="se-card"
                      key={getVenueId(venue)}
                    >
                      <div className="se-image-wrap">
                        <img
                          className="se-image"
                          src={
                            venue.image ||
                            "https://images.unsplash.com/photo-1522778119026-d647f0596c20?w=900"
                          }
                          alt={venue.name}
                        />

                        <span className="se-sport-tag">
                          {venue.sport || "Thể thao"}
                        </span>
                      </div>

                      <div className="se-card-body">
                        <h3 className="se-card-title">
                          {venue.name}
                        </h3>

                        <div className="se-location">
                          📍 {venue.location}
                        </div>

                        <div className="se-rating">
                          {Number(venue.reviews) > 0
                            ? `★ ${Number(venue.rating).toFixed(1)} · ${Number(venue.reviews)} đánh giá`
                            : "Chưa có đánh giá"}
                        </div>

                        <p className="se-description">
                          {venue.description}
                        </p>

                        <div className="se-card-footer">
                          <div>
                            <div className="se-muted" style={{ fontSize: 12 }}>
                              Giá thuê từ
                            </div>
                            <div className="se-price">
                              {money(venue.price)}
                              <span style={{ fontSize: 11, fontWeight: 500 }}>
                                /giờ
                              </span>
                            </div>
                          </div>

                          <button
                            className="se-btn se-btn-primary"
                            onClick={() => handleOpenDetail(venue)}
                          >
                            Xem chi tiết
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="se-panel" style={{ textAlign: "center" }}>
                  Không tìm thấy sân phù hợp.
                  <button
                    className="se-btn se-btn-primary"
                    style={{ display: "block", margin: "15px auto" }}
                    onClick={() => {
                      setSearchTerm("");
                      setSearchQuery("");
                      setSelectedSport("");
                      setActiveTag("Tất cả");
                    }}
                  >
                    Xóa bộ lọc
                  </button>
                </div>
              )}

              <div style={{ marginTop: 35, display: "flex", gap: 15, flexWrap: "wrap" }}>
                <Link to="/" className="se-muted">
                  ← Về trang chủ
                </Link>

                {isLoggedIn && (
                  <button
                    className="se-btn se-btn-primary"
                    onClick={() => {
                      fetchMyBookings();
                      setStep("history");
                    }}
                  >
                    Đơn đặt sân của tôi
                  </button>
                )}
              </div>
            </>
          )}

          {/* CHI TIẾT SÂN */}

          {step === "detail" && activeVenue && (
            <section className="se-panel">
              <span className="se-eyebrow">
                THÔNG TIN ĐỊA ĐIỂM
              </span>

              <h2>{activeVenue.name}</h2>

              <p className="se-muted">
                📍 {activeVenue.location} · {activeVenue.sport}
              </p>

              <img
                className="se-banner"
                src={activeVenue.image}
                alt={activeVenue.name}
              />

              <h3>Thông tin sân thể thao</h3>

              <p className="se-muted" style={{ lineHeight: 1.7 }}>
                {activeVenue.description}
              </p>

              <div className="se-summary">
                <div className="se-row">
                  <span>Môn thể thao</span>
                  <strong>{activeVenue.sport}</strong>
                </div>

                <div className="se-row">
                  <span>Địa điểm</span>
                  <strong>{activeVenue.location}</strong>
                </div>

                <div className="se-row">
                  <span>Đánh giá</span>
                  <strong>{Number(activeVenue.reviews) > 0
                    ? `★ ${Number(activeVenue.rating).toFixed(1)} · ${Number(activeVenue.reviews)} đánh giá`
                    : "Chưa có đánh giá"}</strong>
                </div>

                <div className="se-row">
                  <strong>Giá thuê</strong>
                  <strong className="se-price">
                    {money(activeVenue.price)}/giờ
                  </strong>
                </div>
              </div>

              {!isLoggedIn && (
                <div className="se-error">
                  Bạn cần đăng nhập tài khoản CUSTOMER trước khi đặt sân.
                </div>
              )}

              <div className="se-actions">
                <button
                  className="se-btn"
                  onClick={() => setStep("list")}
                >
                  Quay lại
                </button>

                <button
                  className="se-btn se-btn-primary"
                  onClick={handleStartBooking}
                >
                  {isLoggedIn ? "Tiến hành đặt sân" : "Đăng nhập để đặt sân"}
                </button>
              </div>
            </section>
          )}

          {/* FORM ĐẶT SÂN */}

          {step === "booking" && activeVenue && (
            <section className="se-panel">
              <span className="se-eyebrow">
                MODULE BOOKING & PAYMENT
              </span>

              <h2>Đặt sân thể thao</h2>

              <p className="se-muted">
                {activeVenue.name} · {activeVenue.location}
              </p>

              <form onSubmit={handleProcessBooking}>
                <div className="se-form-row">
                  <div className="se-form-group">
                    <label>1. Ngày đặt sân</label>
                    <input
                      className="se-input"
                      type="date"
                      value={bookingForm.date}
                      min={getToday()}
                      onChange={(e) =>
                        setBookingForm({
                          ...bookingForm,
                          date: e.target.value,
                          slot: "",
                        })
                      }
                      required
                    />
                  </div>

                  <div className="se-form-group">
                    <label>Giá thuê sân</label>
                    <input
                      className="se-input"
                      value={`${money(activeVenue.price)}/giờ`}
                      disabled
                    />
                  </div>
                </div>

                <div className="se-form-group">
                  <label>2. Chọn khung giờ</label>

                  <div className="se-slots">
                    {(activeVenue.slots || []).map((slot) => {
                      const occupied = bookedSlots.includes(slot);

                      return (
                        <button
                          key={slot}
                          type="button"
                          disabled={occupied}
                          className={`se-slot ${
                            bookingForm.slot === slot ? "selected" : ""
                          }`}
                          onClick={() =>
                            setBookingForm({
                              ...bookingForm,
                              slot,
                            })
                          }
                        >
                          {occupied ? "Đã đặt" : "🕒 " + slot}
                        </button>
                      );
                    })}
                  </div>

                  <p className="se-muted" style={{ fontSize: 12 }}>
                    Khung giờ bị khóa là khung giờ đã có đơn đặt chưa được hủy
                    hoặc từ chối trong dữ liệu hiện có.
                  </p>
                </div>

                {bookingMenu.length > 0 && <div className="se-form-group">
                  <label>Thêm nước uống, đồ ăn tại sân</label>
                  <p className="se-muted" style={{ fontSize: 12 }}>Món sẽ được tính chung vào hóa đơn đặt sân và gửi đến quầy của {activeVenue.name}.</p>
                  <div style={{ display: "grid", gap: 8, marginTop: 8 }}>
                    {bookingMenu.map((product) => <div key={product.id} className="se-row" style={{ gap: 12 }}>
                      <span>{product.name} · {money(product.price)} <small>(còn {product.stockQuantity})</small></span>
                      <input className="se-input" aria-label={`Số lượng ${product.name}`} type="number" min="0" max={product.stockQuantity} value={shopQuantities[product.id] || 0} onChange={(e) => setShopQuantities({ ...shopQuantities, [product.id]: Math.min(Number(product.stockQuantity), Math.max(0, Number(e.target.value))) })} style={{ width: 90 }} />
                    </div>)}
                  </div>
                </div>}

                <div className="se-form-row">
                  <div className="se-form-group">
                    <label>3. Họ tên người đặt</label>
                    <input
                      className="se-input"
                      value={bookingForm.customerName}
                      onChange={(e) =>
                        setBookingForm({
                          ...bookingForm,
                          customerName: e.target.value,
                        })
                      }
                      placeholder="Nhập họ tên"
                      required
                    />
                  </div>

                  <div className="se-form-group">
                    <label>Số điện thoại</label>
                    <input
                      className="se-input"
                      type="tel"
                      value={bookingForm.customerPhone}
                      onChange={(e) =>
                        setBookingForm({
                          ...bookingForm,
                          customerPhone: e.target.value,
                        })
                      }
                      placeholder="Nhập số điện thoại"
                      required
                    />
                  </div>
                </div>

                <div className="se-form-group">
                  <label>Email liên hệ</label>
                  <input
                    className="se-input"
                    type="email"
                    value={bookingForm.customerEmail}
                    onChange={(e) =>
                      setBookingForm({
                        ...bookingForm,
                        customerEmail: e.target.value,
                      })
                    }
                    placeholder="Email của bạn"
                  />
                </div>

                <div className="se-form-group">
                  <label>4. Hình thức thanh toán</label>

                  <div className="se-payment">
                    <button
                      type="button"
                      className={`se-pay-card ${
                        bookingForm.paymentMethod === "CASH"
                          ? "selected"
                          : ""
                      }`}
                      onClick={() =>
                        setBookingForm({
                          ...bookingForm,
                          paymentMethod: "CASH",
                        })
                      }
                    >
                      💵 Thanh toán tại sân
                      <p className="se-muted" style={{ fontSize: 12 }}>
                        Thanh toán trực tiếp khi đến sân.
                      </p>
                    </button>

                    <button
                      type="button"
                      className={`se-pay-card ${
                        bookingForm.paymentMethod === "BANK_TRANSFER"
                          ? "selected"
                          : ""
                      }`}
                      onClick={() =>
                        setBookingForm({
                          ...bookingForm,
                          paymentMethod: "BANK_TRANSFER",
                        })
                      }
                    >
                      🏦 Chuyển khoản ngân hàng
                      <p className="se-muted" style={{ fontSize: 12 }}>
                        Đơn chờ chủ sân đối soát và xác nhận khoản chuyển.
                      </p>
                    </button>

                  </div>
                </div>

                <div className="se-form-group">
                  <label>5. Ghi chú cho chủ sân</label>
                  <textarea
                    className="se-textarea"
                    rows="3"
                    value={bookingForm.note}
                    onChange={(e) =>
                      setBookingForm({
                        ...bookingForm,
                        note: e.target.value,
                      })
                    }
                    placeholder="Yêu cầu thêm dụng cụ, trọng tài..."
                  />
                </div>

                <div className="se-summary">
                  <h3>Thông tin thanh toán</h3>

                  <div className="se-row">
                    <span>Sân</span>
                    <strong>{activeVenue.name}</strong>
                  </div>

                  <div className="se-row">
                    <span>Ngày</span>
                    <strong>{bookingForm.date}</strong>
                  </div>

                  <div className="se-row">
                    <span>Khung giờ</span>
                    <strong>{bookingForm.slot || "Chưa chọn"}</strong>
                  </div>

                  {selectedShopTotal > 0 && <>
                    <div className="se-row"><span>Tiền sân</span><strong>{money(selectedCourtTotal)}</strong></div>
                    <div className="se-row"><span>Đồ ăn & nước tại quầy</span><strong>{money(selectedShopTotal)}</strong></div>
                  </>}

                  <div className="se-row">
                    <span>Hình thức</span>
                    <strong>
                      {bookingForm.paymentMethod === "CASH"
                        ? "Thanh toán tại sân"
                        : "Chuyển khoản ngân hàng"}
                    </strong>
                  </div>

                  <div
                    className="se-row"
                    style={{
                      borderTop: "1px solid #e2e8f0",
                      paddingTop: 14,
                    }}
                  >
                    <strong>Tổng tiền dự kiến</strong>
                    <strong className="se-price">
                      {money(selectedCourtTotal + selectedShopTotal)}
                    </strong>
                  </div>
                </div>

                {error && <div className="se-error">{error}</div>}

                <div className="se-actions">
                  <button
                    type="button"
                    className="se-btn"
                    onClick={() => setStep("detail")}
                    disabled={isSubmitting}
                  >
                    Quay lại
                  </button>

                  <button
                    type="submit"
                    className="se-btn se-btn-primary"
                    disabled={isSubmitting || !bookingForm.slot}
                  >
                    {isSubmitting
                      ? "Đang xử lý..."
                      : "Xác nhận đặt sân"}
                  </button>
                </div>
              </form>
            </section>
          )}

          {/* KẾT QUẢ ĐẶT SÂN */}

          {step === "success" && bookingResult && (
            <section className="se-success">
              <div style={{ fontSize: 55 }}>🎉</div>

              <h2 style={{ color: "var(--primary)" }}>
                Đã tạo yêu cầu đặt sân!
              </h2>

              <p className="se-muted">
                {bookingResult.demo
                  ? "Đây là đơn DEMO, chỉ được lưu trên trình duyệt."
                  : "Backend đã tiếp nhận đơn đặt sân. Vui lòng theo dõi trạng thái xác nhận."}
              </p>

              <div className="se-ticket">
                <div className="se-row">
                  <strong>Mã đơn</strong>
                  <strong style={{ color: "var(--primary)" }}>
                    {bookingResult.bookingCode ||
                      bookingResult.code ||
                      bookingResult.id}
                  </strong>
                </div>

                <div className="se-row">
                  <span>Sân</span>
                  <strong>
                    {bookingResult.venueName || activeVenue?.name}
                  </strong>
                </div>

                <div className="se-row">
                  <span>Ngày đặt</span>
                  <strong>
                    {bookingResult.bookingDate || bookingResult.date}
                  </strong>
                </div>

                <div className="se-row">
                  <span>Khung giờ</span>
                  <strong>
                    {bookingResult.timeSlot || bookingResult.slot}
                  </strong>
                </div>

                <div className="se-row">
                  <span>Khách hàng</span>
                  <strong>{bookingResult.customerName}</strong>
                </div>

                <div className="se-row">
                  <span>Thanh toán</span>
                  <strong>
                    {bookingResult.paymentMethod === "CASH"
                      ? "Tại sân"
                      : "Chuyển khoản"}
                  </strong>
                </div>

                <div className="se-row">
                  <span>Trạng thái đơn</span>
                  <strong className="se-status-text">
                    {getStatusLabel(getBookingStatus(bookingResult))}
                  </strong>
                </div>

                <div className="se-row">
                  <span>Trạng thái thanh toán</span>
                  <strong>
                    {getStatusLabel(
                      bookingResult.paymentStatus || "UNPAID"
                    )}
                  </strong>
                </div>

                <div className="se-row">
                  <strong>Tổng tiền</strong>
                  <strong className="se-price">
                    {money(
                      bookingResult.totalPrice ||
                        bookingResult.totalAmount ||
                        bookingResult.price ||
                        activeVenue?.price
                    )}
                  </strong>
                </div>
              </div>

              {bookingResult.paymentMethod === "BANK_TRANSFER" && (
                <div className="se-error">
                  Yêu cầu đang chờ chủ sân xác nhận khoản chuyển. Trạng thái
                  thanh toán sẽ được cập nhật sau khi chủ sân đối soát giao dịch.
                </div>
              )}

              <div className="se-actions" style={{ justifyContent: "center" }}>
                <button
                  className="se-btn se-btn-primary"
                  onClick={() => {
                    setStep("history");
                    fetchMyBookings();
                  }}
                >
                  Xem đơn đặt sân
                </button>

                <button
                  className="se-btn"
                  onClick={() => {
                    setStep("list");
                    setBookingResult(null);
                    setActiveVenue(null);
                    setError("");
                  }}
                >
                  Tiếp tục tìm sân
                </button>
              </div>
            </section>
          )}

          {/* LỊCH SỬ ĐẶT SÂN */}

          {step === "history" && (
            <section>
              <span className="se-eyebrow">
                CUSTOMER BOOKING MANAGEMENT
              </span>

              <h2>Đơn đặt sân của tôi</h2>

              <p className="se-muted">
                Theo dõi trạng thái đặt sân và thanh toán.
              </p>

              {error && <div className="se-error">{error}</div>}

              {bookingLoading ? (
                <p>Đang tải lịch sử đặt sân...</p>
              ) : bookings.length === 0 ? (
                <div className="se-panel" style={{ textAlign: "center" }}>
                  Bạn chưa có đơn đặt sân nào.
                </div>
              ) : (
                bookings.map((booking) => {
                  const status = getBookingStatus(booking);

                  return (
                    <article
                      className="se-history-card"
                      key={booking.id || booking.bookingCode}
                    >
                      <div className="se-row">
                        <h3 style={{ margin: 0 }}>
                          {booking.venueName ||
                            booking.venue?.name ||
                            "Sân thể thao"}
                        </h3>

                        <span className="se-status-text">
                          {getStatusLabel(status)}
                        </span>
                      </div>

                      <div className="se-row">
                        <span>Mã đơn</span>
                        <strong>
                          {booking.bookingCode || booking.code || booking.id}
                        </strong>
                      </div>

                      <div className="se-row">
                        <span>Ngày đặt</span>
                        <strong>{getBookingDate(booking)}</strong>
                      </div>

                      <div className="se-row">
                        <span>Khung giờ</span>
                        <strong>{getBookingSlot(booking)}</strong>
                      </div>

                      <div className="se-row">
                        <span>Thanh toán</span>
                        <strong>
                          {getStatusLabel(
                            booking.paymentStatus || "UNPAID"
                          )}
                        </strong>
                      </div>

                      <div className="se-row">
                        <strong>Tổng tiền</strong>
                        <strong className="se-price">
                          {money(
                            booking.totalAmount ??
                              booking.price ??
                              booking.venue?.price
                          )}
                        </strong>
                      </div>

                      {["PENDING", "PENDING_CONFIRMATION"].includes(status) && (
                        <button
                          className="se-btn"
                          style={{
                            color: "#b91c1c",
                            background: "#fee2e2",
                          }}
                          onClick={() => handleCancelBooking(booking)}
                        >
                          Hủy đơn đặt sân
                        </button>
                      )}
                    </article>
                  );
                })
              )}

              <button
                className="se-btn se-btn-primary"
                style={{ marginTop: 15 }}
                onClick={() => {
                  setStep("list");
                  setError("");
                }}
              >
                ← Quay lại danh sách sân
              </button>
            </section>
          )}

        </div>
      </main>
    </>
  );
}
