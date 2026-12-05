import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { API_BASE_URL as API } from "../../services/api";


const TOURNAMENT_STATUS = {
  OPEN: "Đang mở đăng ký",
  UPCOMING: "Sắp diễn ra",
  ONGOING: "Đang diễn ra",
  COMPLETED: "Đã kết thúc",
  CANCELLED: "Đã hủy",
};

const PAYMENT_METHODS = {
  CASH: "Thanh toán trực tiếp tại BTC",
  BANK_TRANSFER: "Chuyển khoản ngân hàng",
};

function formatMoney(value) {
  return Number(value || 0).toLocaleString("vi-VN") + "đ";
}

function getToken() {
  return localStorage.getItem("token");
}

function getUser() {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
}

async function apiRequest(url, options = {}) {
  const token = getToken();

  const response = await fetch(`${API}${url}`, {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  const contentType = response.headers.get("content-type") || "";
  const data = contentType.includes("application/json")
    ? await response.json()
    : null;

  if (!response.ok) {
    throw new Error(
      data?.message || data?.error || `Yêu cầu thất bại (${response.status})`
    );
  }

  return data;
}

export default function TournamentsPage() {
  const navigate = useNavigate();

  const [tournaments, setTournaments] = useState([]);
  const [sports, setSports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Bộ lọc tìm kiếm
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedSport, setSelectedSport] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("");

  // Quản lý quy trình hiển thị (step: 'list' | 'register' | 'success')
  const [step, setStep] = useState("list");
  const [selectedTournament, setSelectedTournament] = useState(null);

  const [regForm, setRegForm] = useState({
    teamName: "",
    captainName: "",
    phone: "",
    email: "",
    category: "",
    paymentMethod: "CASH",
    note: "",
  });

  const [regLoading, setRegLoading] = useState(false);
  const [regError, setRegError] = useState("");
  const [registrationResult, setRegistrationResult] = useState(null);

  const user = getUser();
  const isLoggedIn = Boolean(getToken() && user);

  // =========================================================================
  // 1. TẢI VÀ ĐỒNG BỘ DỮ LIỆU TỪ ADMIN BACKEND (`GET /api/tournaments`)
  // =========================================================================
  const fetchTournaments = async () => {
    try {
      setLoading(true);
      setError("");

      // Gọi API lấy danh sách giải đấu do Admin cấu hình từ Backend Java Spring Boot
      const responseData = await apiRequest("/tournaments");

      // Xử lý chuẩn hóa dữ liệu trả về từ Spring Boot (hỗ trợ cả List trực tiếp, Page hoặc Wrapper object)
      let list = [];
      if (Array.isArray(responseData)) {
        list = responseData;
      } else if (responseData?.content && Array.isArray(responseData.content)) {
        list = responseData.content;
      } else if (responseData?.data && Array.isArray(responseData.data)) {
        list = responseData.data;
      }

      setTournaments(list);
    } catch (err) {
      console.warn("Lỗi đồng bộ dữ liệu từ Backend Admin:", err.message);
      setError("Không thể tải danh sách giải đấu từ máy chủ. Vui lòng kiểm tra lại kết nối API.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTournaments();
    fetch(`${API}/sports`).then((response) => response.ok ? response.json() : [])
      .then((items) => { if (Array.isArray(items)) setSports(items); }).catch(() => {});
  }, []);

  // =========================================================================
  // 2. LỌC VÀ HIỂN THỊ DỮ LIỆU ĐƯỢC ADMIN CẬP NHẬT THEO THỜI GIAN THỰC
  // =========================================================================
  const filteredTournaments = useMemo(() => {
    const keyword = searchTerm.trim().toLowerCase();

    return tournaments.filter((t) => {
      const name = (t.name || t.title || "").toLowerCase();
      const location = (t.location || t.address || "").toLowerCase();
      const sport = (t.sport || "").toLowerCase();

      return (
        (!keyword || name.includes(keyword) || location.includes(keyword)) &&
        (!selectedSport || sport === selectedSport.toLowerCase()) &&
        (!selectedStatus || t.status === selectedStatus)
      );
    });
  }, [tournaments, searchTerm, selectedSport, selectedStatus]);

  // =========================================================================
  // 3. XỬ LÝ KIỂM TRA QUYỀN VÀ MỞ FORM ĐĂNG KÝ
  // =========================================================================
  function handleOpenRegister(tournament) {
    if (!isLoggedIn) {
      alert("Vui lòng đăng nhập tài khoản khách hàng để tham gia đăng ký giải đấu!");
      navigate("/login", {
        state: { from: "/tournaments" },
      });
      return;
    }

    if (tournament.status && tournament.status !== "OPEN") {
      alert(`Giải đấu này hiện đang ở trạng thái "${TOURNAMENT_STATUS[tournament.status] || tournament.status}", không thể tiếp nhận đăng ký.`);
      return;
    }

    setSelectedTournament(tournament);

    // Chuẩn hóa danh mục / hạng mục thi đấu từ Admin cấu hình
    let categoriesList = [];
    if (Array.isArray(tournament.categories)) {
      categoriesList = tournament.categories;
    } else if (typeof tournament.categories === "string") {
      categoriesList = tournament.categories.split(",").map((c) => c.trim());
    } else {
      categoriesList = ["Hạng mục chung"];
    }

    setRegForm({
      teamName: "",
      captainName: user?.fullName || user?.name || "",
      phone: user?.phone || "",
      email: user?.email || "",
      category: categoriesList[0] || "Hạng mục chung",
      paymentMethod: "CASH",
      note: "",
    });
    setRegError("");
    setStep("register");
  }

  // =========================================================================
  // 4. GỬI ĐƠN ĐĂNG KÝ VỀ BACKEND ĐỂ HỆ THỐNG / ADMIN KIỂM DUYỆT (`POST /api/tournaments/register`)
  // =========================================================================
  async function handleConfirmRegistration(e) {
    e.preventDefault();

    if (!isLoggedIn) {
      navigate("/login");
      return;
    }

    if (!regForm.teamName.trim() || !regForm.captainName.trim() || !regForm.phone.trim()) {
      setRegError("Vui lòng điền đầy đủ Tên đội/VĐV, Trưởng đoàn và Số điện thoại liên hệ.");
      return;
    }

    try {
      setRegLoading(true);
      setRegError("");

      const payload = {
        tournamentId: selectedTournament.id,
        teamName: regForm.teamName.trim(),
        captainName: regForm.captainName.trim(),
        phone: regForm.phone.trim(),
        email: regForm.email.trim(),
        category: regForm.category,
        paymentMethod: regForm.paymentMethod,
        note: regForm.note.trim(),
        fee: selectedTournament.fee || selectedTournament.entryFee || 0,
      };

      const result = await apiRequest("/tournaments/register", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      setRegistrationResult(result);
      setStep("success");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setRegError(err.message || "Có lỗi xảy ra trong quá trình gửi đơn đăng ký lên máy chủ.");
    } finally {
      setRegLoading(false);
    }
  }

  return (
    <div className="se-tournaments-page">
      <style>{`
        .se-tournaments-page {
          --primary: #0d9488;
          --primary-dark: #0f766e;
          --primary-light: #f0fdfa;
          --bg: #f8fafc;
          --text: #0f172a;
          --muted: #64748b;
          --border: #e2e8f0;
          min-height: 100vh;
          background: var(--bg);
          color: var(--text);
          font-family: var(--se-font);
        }

        .se-container {
          max-width: 1200px;
          margin: auto;
          padding: 40px 20px;
        }

        .se-header-top {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 24px;
        }

        .se-header h1 {
          font-size: clamp(26px, 4vw, 36px);
          font-weight: 800;
          margin: 8px 0;
          letter-spacing: -0.02em;
        }

        .se-eyebrow {
          color: var(--primary);
          font-weight: 800;
          font-size: 13px;
          letter-spacing: 1px;
          text-transform: uppercase;
        }

        .se-muted { color: var(--muted); }

        .se-reload-btn {
          background: #fff;
          border: 1px solid var(--border);
          padding: 8px 14px;
          border-radius: 8px;
          font-weight: 600;
          cursor: pointer;
          font-size: 13px;
          color: var(--muted);
          transition: 0.2s;
        }
        .se-reload-btn:hover { color: var(--primary); border-color: var(--primary); }

        .se-filters {
          display: grid;
          grid-template-columns: 2fr 1fr 1fr;
          gap: 12px;
          padding: 16px;
          background: white;
          border: 1px solid var(--border);
          border-radius: 16px;
          margin-bottom: 28px;
          box-shadow: 0 2px 4px rgba(0,0,0,0.02);
        }

        .se-input, .se-select {
          width: 100%;
          box-sizing: border-box;
          padding: 12px 16px;
          border: 1px solid var(--border);
          border-radius: 10px;
          font-size: 14px;
          background: white;
          outline: none;
        }

        .se-input:focus, .se-select:focus {
          border-color: var(--primary);
        }

        .se-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
          gap: 24px;
        }

        .se-card {
          background: white;
          border: 1px solid var(--border);
          border-radius: 16px;
          overflow: hidden;
          box-shadow: 0 4px 16px rgba(15, 23, 42, .04);
          display: flex;
          flex-direction: column;
          transition: transform 0.25s, border-color 0.25s;
        }

        .se-card:hover {
          transform: translateY(-4px);
          border-color: #cbd5e1;
        }

        .se-card-img {
          width: 100%;
          height: 190px;
          object-fit: cover;
          background: #e2e8f0;
        }

        .se-card-body {
          padding: 20px;
          display: flex;
          flex-direction: column;
          flex: 1;
        }

        .se-status-badge {
          display: inline-block;
          font-size: 12px;
          font-weight: 700;
          padding: 4px 10px;
          border-radius: 20px;
          margin-bottom: 10px;
          width: fit-content;
        }

        .se-status-OPEN { background: #dcfce7; color: #166534; }
        .se-status-UPCOMING { background: #fef3c7; color: #92400e; }
        .se-status-ONGOING { background: #e0f2fe; color: #075985; }
        .se-status-COMPLETED { background: #f1f5f9; color: #475569; }
        .se-status-CANCELLED { background: #fef2f2; color: #991b1b; }

        .se-card h3 {
          margin: 0 0 8px;
          font-size: 18px;
          font-weight: 700;
          line-height: 1.3;
        }

        .se-card h3 a {
          color: var(--text);
          text-decoration: none;
        }
        .se-card h3 a:hover {
          color: var(--primary);
        }

        .se-card-footer {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-top: auto;
          padding-top: 16px;
          border-top: 1px solid #f1f5f9;
        }

        .se-btn {
          border: none;
          border-radius: 10px;
          padding: 12px 20px;
          font-weight: 700;
          font-size: 14px;
          cursor: pointer;
          transition: .2s;
        }

        .se-btn-primary {
          background: var(--primary);
          color: white;
        }

        .se-btn-primary:hover { background: var(--primary-dark); }
        .se-btn-secondary { background: #e2e8f0; color: var(--text); }
        .se-btn:disabled { opacity: .5; cursor: not-allowed; }

        .se-panel {
          max-width: 760px;
          margin: auto;
          padding: 32px;
          background: white;
          border: 1px solid var(--border);
          border-radius: 18px;
          box-shadow: 0 4px 20px rgba(15, 23, 42, .05);
        }

        .se-form-group { margin: 18px 0; }
        .se-form-group label {
          display: block;
          margin-bottom: 8px;
          font-weight: 700;
          font-size: 14px;
        }

        .se-error {
          padding: 14px;
          background: #fef2f2;
          color: #b91c1c;
          border-radius: 10px;
          margin: 16px 0;
          font-size: 14px;
        }

        .se-ticket {
          margin: 24px 0;
          padding: 20px;
          background: #f8fafc;
          border: 1px dashed var(--border);
          border-radius: 12px;
          text-align: left;
        }

        .se-ticket-row {
          display: flex;
          justify-content: space-between;
          margin-bottom: 10px;
          font-size: 14px;
        }

        @media (max-width: 700px) {
          .se-filters { grid-template-columns: 1fr; }
          .se-panel { padding: 20px; }
        }
      `}</style>

      <div className="se-container">
        {/* ================= 1. DANH SÁCH GIẢI ĐẤU ĐỒNG BỘ TỪ ADMIN ================= */}
        {step === "list" && (
          <>
            <div className="se-header-top">
              <div className="se-header">
                <span className="se-eyebrow">HỆ THỐNG THI ĐẤU CỘNG ĐỒNG DANT SPORT</span>
                <h1>Giải đấu phong trào</h1>
                <p className="se-muted">
                  Danh sách giải đấu được quản lý và cập nhật thời gian thực từ Ban Tổ Chức.
                </p>
              </div>

              <button className="se-reload-btn" onClick={fetchTournaments}>
                🔄 Cập nhật dữ liệu
              </button>
            </div>

            {/* Bộ lọc giải đấu */}
            <div className="se-filters">
              <input
                className="se-input"
                placeholder="Nhập tên giải đấu hoặc địa điểm..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />

              <select
                className="se-select"
                value={selectedSport}
                onChange={(e) => setSelectedSport(e.target.value)}
              >
                <option value="">Tất cả môn</option>
                {sports.map((sport) => <option key={sport.id} value={sport.name}>{sport.name}</option>)}
              </select>

              <select
                className="se-select"
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
              >
                <option value="">Tất cả trạng thái</option>
                <option value="OPEN">Đang mở đăng ký</option>
                <option value="UPCOMING">Sắp diễn ra</option>
                <option value="ONGOING">Đang diễn ra</option>
                <option value="COMPLETED">Đã kết thúc</option>
              </select>
            </div>

            {error && <div className="se-error">{error}</div>}

            {loading ? (
              <p className="se-muted">Đang kết nối và tải dữ liệu từ máy chủ...</p>
            ) : filteredTournaments.length === 0 ? (
              <p className="se-muted">Hiện chưa có giải đấu nào được Admin công bố hoặc khớp với điều kiện tìm kiếm.</p>
            ) : (
              <div className="se-grid">
                {filteredTournaments.map((t) => (
                  <div className="se-card" key={t.id}>
                    <img
                      src={t.image || t.imageUrl || "https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=600&q=80"}
                      alt={t.name || t.title}
                      className="se-card-img"
                      onError={(e) => {
                        e.target.src = "https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=600&q=80";
                      }}
                    />

                    <div className="se-card-body">
                      <span className={`se-status-badge se-status-${t.status || 'OPEN'}`}>
                        {TOURNAMENT_STATUS[t.status] || t.status || "Đang mở đăng ký"}
                      </span>

                      <h3>
                        <Link to={`/tournaments/${t.id}`}>
                          {t.name || t.title}
                        </Link>
                      </h3>

                      <p className="se-muted" style={{ fontSize: 13, margin: "4px 0" }}>
                        📍 {t.location || t.address || "Địa điểm chưa cập nhật"}
                      </p>

                      <p className="se-muted" style={{ fontSize: 13, margin: "4px 0 12px 0" }}>
                        📅 {t.startDate || t.fromDate} {t.endDate ? `đến ${t.endDate}` : ""}
                      </p>

                      <p className="se-muted" style={{ fontSize: 13, lineHeight: 1.4 }}>
                        {t.description || "Giải đấu thể thao phong trào hấp dẫn do Ban quản trị tổ chức."}
                      </p>

                      <div className="se-card-footer">
                        <div>
                          <div className="se-muted" style={{ fontSize: 12 }}>
                            Lệ phí tham gia
                          </div>
                          <strong style={{ color: "var(--primary)", fontSize: 18 }}>
                            {t.fee || t.entryFee ? formatMoney(t.fee || t.entryFee) : "Miễn phí"}
                          </strong>
                        </div>

                        <button
                          className="se-btn se-btn-primary"
                          onClick={() => handleOpenRegister(t)}
                          disabled={t.status && t.status !== "OPEN"}
                        >
                          {t.status === "OPEN" || !t.status ? "Đăng ký ngay" : TOURNAMENT_STATUS[t.status]}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* ================= 2. FORM ĐĂNG KÝ THAM GIA ================= */}
        {step === "register" && selectedTournament && (
          <div className="se-panel">
            <span className="se-eyebrow">XÁC NHẬN ĐĂNG KÝ THAM GIA</span>
            <h2 style={{ margin: "8px 0 4px 0" }}>{selectedTournament.name || selectedTournament.title}</h2>
            <p className="se-muted" style={{ margin: 0 }}>📍 {selectedTournament.location || selectedTournament.address}</p>

            <form onSubmit={handleConfirmRegistration} style={{ marginTop: 24 }}>
              <div className="se-form-group">
                <label>1. Chọn nội dung / Hạng mục thi đấu</label>
                <select
                  className="se-select"
                  value={regForm.category}
                  onChange={(e) => setRegForm({ ...regForm, category: e.target.value })}
                  required
                >
                  {(() => {
                    let cats = [];
                    if (Array.isArray(selectedTournament.categories)) {
                      cats = selectedTournament.categories;
                    } else if (typeof selectedTournament.categories === "string") {
                      cats = selectedTournament.categories.split(",").map((c) => c.trim());
                    } else {
                      cats = ["Hạng mục chung"];
                    }
                    return cats.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ));
                  })()}
                </select>
              </div>

              <div className="se-form-group">
                <label>2. Thông tin Đội / Vận Động Viên</label>
                <input
                  className="se-input"
                  placeholder="Tên Đội bóng / VĐV đại diện *"
                  value={regForm.teamName}
                  onChange={(e) => setRegForm({ ...regForm, teamName: e.target.value })}
                  required
                />

                <input
                  className="se-input"
                  style={{ marginTop: 10 }}
                  placeholder="Họ tên Trưởng đoàn / Người liên hệ *"
                  value={regForm.captainName}
                  onChange={(e) => setRegForm({ ...regForm, captainName: e.target.value })}
                  required
                />

                <input
                  className="se-input"
                  style={{ marginTop: 10 }}
                  placeholder="Số điện thoại liên hệ *"
                  type="tel"
                  value={regForm.phone}
                  onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })}
                  required
                />

                <input
                  className="se-input"
                  style={{ marginTop: 10 }}
                  placeholder="Email nhận thông báo lịch thi đấu"
                  type="email"
                  value={regForm.email}
                  onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                />
              </div>

              <div className="se-form-group">
                <label>
                  3. Nộp lệ phí tham gia ({formatMoney(selectedTournament.fee || selectedTournament.entryFee)})
                </label>
                <select
                  className="se-select"
                  value={regForm.paymentMethod}
                  onChange={(e) => setRegForm({ ...regForm, paymentMethod: e.target.value })}
                >
                  {Object.entries(PAYMENT_METHODS).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="se-form-group">
                <label>Ghi chú gửi Ban Tổ Chức</label>
                <textarea
                  className="se-input"
                  style={{ minHeight: 70 }}
                  placeholder="Yêu cầu xếp lịch, màu áo, danh sách thành viên..."
                  value={regForm.note}
                  onChange={(e) => setRegForm({ ...regForm, note: e.target.value })}
                />
              </div>

              {regError && <div className="se-error">{regError}</div>}

              <div style={{ display: "flex", gap: 12, marginTop: 24 }}>
                <button
                  type="button"
                  className="se-btn se-btn-secondary"
                  style={{ flex: 1 }}
                  onClick={() => setStep("list")}
                >
                  Quay lại
                </button>

                <button
                  type="submit"
                  className="se-btn se-btn-primary"
                  style={{ flex: 2 }}
                  disabled={regLoading}
                >
                  {regLoading ? "Đang gửi đăng ký..." : "Xác nhận đăng ký giải"}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ================= 3. ĐĂNG KÝ THÀNH CÔNG ================= */}
        {step === "success" && registrationResult && (
          <div className="se-panel" style={{ textAlign: "center" }}>
            <div style={{ fontSize: 48, color: "var(--primary)" }}>✓</div>
            <h2>Đã gửi đơn đăng ký thành công!</h2>
            <p className="se-muted">
              Đơn đăng ký của bạn đã được ghi nhận trên hệ thống và chuyển đến Admin để kiểm duyệt.
            </p>

            <div className="se-ticket">
              <div className="se-ticket-row">
                <strong>Mã đơn đăng ký:</strong>
                <span style={{ color: "var(--primary)", fontWeight: 700 }}>
                  {registrationResult.regCode || registrationResult.code || registrationResult.id}
                </span>
              </div>
              <div className="se-ticket-row">
                <strong>Giải đấu:</strong>
                <span>{selectedTournament.name || selectedTournament.title}</span>
              </div>
              <div className="se-ticket-row">
                <strong>Hạng mục:</strong>
                <span>{registrationResult.category}</span>
              </div>
              <div className="se-ticket-row">
                <strong>Tên Đội / VĐV:</strong>
                <span>{registrationResult.teamName}</span>
              </div>
              <div className="se-ticket-row">
                <strong>Trưởng đoàn:</strong>
                <span>{registrationResult.captainName} ({registrationResult.phone})</span>
              </div>
              <div className="se-ticket-row">
                <strong>Hình thức thanh toán:</strong>
                <span>{PAYMENT_METHODS[registrationResult.paymentMethod]}</span>
              </div>
              <div className="se-ticket-row" style={{ borderTop: "1px solid #e2e8f0", paddingTop: 8 }}>
                <strong>Lệ phí:</strong>
                <strong style={{ color: "var(--primary)", fontSize: 16 }}>
                  {formatMoney(selectedTournament.fee || selectedTournament.entryFee)}
                </strong>
              </div>
            </div>

            <button
              className="se-btn se-btn-primary"
              onClick={() => {
                setStep("list");
                setSelectedTournament(null);
                setRegistrationResult(null);
              }}
            >
              Quay về danh sách giải đấu
            </button>
          </div>
        )}

        <div style={{ marginTop: 32 }}>
          <Link to="/" className="se-muted" style={{ textDecoration: "none", fontWeight: 600 }}>
            ← Về trang chủ
          </Link>
        </div>
      </div>
    </div>
  );
}
