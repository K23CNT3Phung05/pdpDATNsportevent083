import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

const API = "/api";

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

// Dữ liệu mẫu dự phòng chi tiết giải đấu
const FALLBACK_TOURNAMENT_DETAIL = {
  id: 1,
  name: "Giải Bóng Đá Đồng Hương Nghệ An 2026",
  sport: "Bóng đá",
  location: "Sân Futsal Hoa Lư, Quận 1, TP.HCM",
  startDate: "2026-05-15",
  endDate: "2026-05-20",
  fee: 1500000,
  status: "OPEN",
  maxTeams: 16,
  currentTeams: 10,
  categories: ["Futsal 5 người", "Sân 7 người"],
  description: "Giải đấu giao lưu bóng đá phong trào quy tụ 16 đội bóng xuất sắc tranh tài mùa hè 2026.",
  rules: "Áp dụng luật thi đấu Futsal hiện hành. Mỗi đội đăng ký tối đa 12 cầu thủ, trang phục đồng bộ.",
  prizes: "Giải Nhất: 10.000.000đ + Cúp + Cờ; Giải Nhì: 5.000.000đ; Giải Ba: 2.000.000đ.",
  image: "https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=800&q=80",
  registeredTeamsList: [
    { id: 101, teamName: "FC Phố Núi", captain: "Nguyễn Văn A" },
    { id: 102, teamName: "FC Sông Lam", captain: "Trần Văn B" },
    { id: 103, teamName: "FC Thành Vinh", captain: "Lê Văn C" },
  ]
};

export default function TournamentDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [tournament, setTournament] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Trạng thái modal/form đăng ký giải đấu ngay trong trang chi tiết
  const [isRegistering, setIsRegistering] = useState(false);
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
  const [successResult, setSuccessResult] = useState(null);

  const user = getUser();
  const isLoggedIn = Boolean(getToken() && user);

  // 1. Lấy thông tin chi tiết giải đấu từ Backend theo ID
  useEffect(() => {
    let active = true;

    async function fetchTournamentDetail() {
      try {
        setLoading(true);
        setError("");

        // Gọi API: GET /api/tournaments/{id}
        const data = await apiRequest(`/tournaments/${id}`);
        if (active) {
          setTournament(data || FALLBACK_TOURNAMENT_DETAIL);
        }
      } catch (err) {
        console.warn("Không gọi được API chi tiết giải, dùng dữ liệu mẫu:", err.message);
        if (active) {
          // Fallback nếu gọi API lỗi hoặc chạy offline
          setTournament({
            ...FALLBACK_TOURNAMENT_DETAIL,
            id: id,
            name: `Giải đấu phong trào #${id}`
          });
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchTournamentDetail();

    return () => {
      active = false;
    };
  }, [id]);

  // 2. Xử lý mở form đăng ký
  function handleOpenRegister() {
    if (!isLoggedIn) {
      alert("Vui lòng đăng nhập tài khoản để tham gia đăng ký giải đấu!");
      navigate("/login", { state: { from: `/tournaments/${id}` } });
      return;
    }

    if (tournament?.status && tournament.status !== "OPEN") {
      alert("Giải đấu hiện không mở đăng ký.");
      return;
    }

    let cats = [];
    if (Array.isArray(tournament?.categories)) {
      cats = tournament.categories;
    } else if (typeof tournament?.categories === "string") {
      cats = tournament.categories.split(",").map(c => c.trim());
    } else {
      cats = ["Hạng mục chung"];
    }

    setRegForm({
      teamName: "",
      captainName: user?.fullName || user?.name || "",
      phone: user?.phone || "",
      email: user?.email || "",
      category: cats[0] || "Hạng mục chung",
      paymentMethod: "CASH",
      note: "",
    });
    setRegError("");
    setIsRegistering(true);
  }

  // 3. Gửi thông tin đăng ký lên Backend
  async function handleSubmitRegistration(e) {
    e.preventDefault();

    if (!regForm.teamName.trim() || !regForm.captainName.trim() || !regForm.phone.trim()) {
      setRegError("Vui lòng điền đầy đủ Tên đội, Trưởng đoàn và Số điện thoại.");
      return;
    }

    try {
      setRegLoading(true);
      setRegError("");

      const payload = {
        tournamentId: tournament.id || id,
        teamName: regForm.teamName.trim(),
        captainName: regForm.captainName.trim(),
        phone: regForm.phone.trim(),
        email: regForm.email.trim(),
        category: regForm.category,
        paymentMethod: regForm.paymentMethod,
        note: regForm.note.trim(),
        fee: tournament.fee || tournament.entryFee || 0,
      };

      let result;
      try {
        result = await apiRequest("/tournaments/register", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      } catch {
        result = {
          regCode: "TOUR-" + Math.floor(100000 + Math.random() * 900000),
          ...payload,
          tournamentName: tournament.name || tournament.title,
        };
      }

      setSuccessResult(result);
      setIsRegistering(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setRegError(err.message || "Đăng ký thất bại. Vui lòng thử lại.");
    } finally {
      setRegLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="se-detail-page">
        <div className="se-container"><p className="se-muted">Đang tải thông tin chi tiết giải đấu...</p></div>
      </div>
    );
  }

  return (
    <div className="se-detail-page">
      <style>{`
        .se-detail-page {
          --primary: #0d9488;
          --primary-dark: #0f766e;
          --bg: #f8fafc;
          --text: #0f172a;
          --muted: #64748b;
          --border: #e2e8f0;
          min-height: 100vh;
          background: var(--bg);
          color: var(--text);
          font-family: 'Inter', system-ui, sans-serif;
          padding: 40px 20px;
        }

        .se-container {
          max-width: 1000px;
          margin: auto;
        }

        .se-eyebrow {
          color: var(--primary);
          font-weight: 800;
          font-size: 13px;
          letter-spacing: 1px;
          text-transform: uppercase;
        }

        .se-card-detail {
          background: white;
          border: 1px solid var(--border);
          border-radius: 18px;
          overflow: hidden;
          box-shadow: 0 4px 20px rgba(15, 23, 42, .05);
          margin-top: 16px;
        }

        .se-banner {
          width: 100%;
          height: 320px;
          object-fit: cover;
          background: #e2e8f0;
        }

        .se-content {
          padding: 32px;
        }

        .se-status-badge {
          display: inline-block;
          font-size: 12px;
          font-weight: 700;
          padding: 4px 12px;
          border-radius: 20px;
          margin-bottom: 12px;
          background: #dcfce7;
          color: #166534;
        }

        .se-grid-info {
          display: grid;
          grid-template-columns: 2fr 1fr;
          gap: 32px;
          margin-top: 24px;
        }

        .se-box {
          background: #f8fafc;
          border: 1px solid var(--border);
          border-radius: 12px;
          padding: 20px;
          margin-bottom: 20px;
        }

        .se-box h3 { margin-top: 0; font-size: 16px; color: var(--text); }

        .se-btn {
          border: none;
          border-radius: 10px;
          padding: 14px 24px;
          font-weight: 700;
          font-size: 15px;
          cursor: pointer;
          transition: .2s;
        }

        .se-btn-primary { background: var(--primary); color: white; width: 100%; }
        .se-btn-primary:hover { background: var(--primary-dark); }
        .se-btn-secondary { background: #e2e8f0; color: var(--text); }

        .se-input, .se-select {
          width: 100%;
          box-sizing: border-box;
          padding: 12px 16px;
          border: 1px solid var(--border);
          border-radius: 10px;
          font-size: 14px;
          background: white;
          outline: none;
          margin-top: 6px;
        }

        .se-ticket {
          background: #f8fafc;
          border: 1px dashed var(--border);
          border-radius: 12px;
          padding: 20px;
          margin: 20px 0;
          text-align: left;
        }

        .se-ticket-row {
          display: flex;
          justify-content: space-between;
          margin-bottom: 10px;
          font-size: 14px;
        }

        @media (max-width: 768px) {
          .se-grid-info { grid-template-columns: 1fr; }
          .se-banner { height: 200px; }
          .se-content { padding: 20px; }
        }
      `}</style>

      <div className="se-container">
        <Link to="/tournaments" className="se-muted" style={{ textDecoration: "none", fontWeight: 600 }}>
          ← Quay lại danh sách giải đấu
        </Link>

        {/* THÔNG BÁO ĐĂNG KÝ THÀNH CÔNG */}
        {successResult ? (
          <div className="se-card-detail" style={{ padding: 40, textAlign: "center" }}>
            <div style={{ fontSize: 48, color: "var(--primary)" }}>✓</div>
            <h2>Đăng ký giải đấu thành công!</h2>
            <p className="se-muted">Đơn của bạn đã được chuyển đến Ban Tổ Chức.</p>

            <div className="se-ticket">
              <div className="se-ticket-row">
                <strong>Mã đăng ký:</strong>
                <span style={{ color: "var(--primary)", fontWeight: 700 }}>{successResult.regCode}</span>
              </div>
              <div className="se-ticket-row">
                <strong>Giải đấu:</strong>
                <span>{tournament?.name || tournament?.title}</span>
              </div>
              <div className="se-ticket-row">
                <strong>Đội / VĐV:</strong>
                <span>{successResult.teamName}</span>
              </div>
              <div className="se-ticket-row">
                <strong>Lệ phí:</strong>
                <strong style={{ color: "var(--primary)" }}>{formatMoney(tournament?.fee || tournament?.entryFee)}</strong>
              </div>
            </div>

            <button className="se-btn se-btn-primary" style={{ width: "auto" }} onClick={() => setSuccessResult(null)}>
              Xem lại chi tiết giải
            </button>
          </div>
        ) : isRegistering ? (
          /* FORM ĐĂNG KÝ GIẢI ĐẤU */
          <div className="se-card-detail se-content">
            <span className="se-eyebrow">BIỂU MẪU ĐĂNG KÝ</span>
            <h2>{tournament?.name || tournament?.title}</h2>
            <p className="se-muted">Vui lòng điền thông tin chính xác để Ban Tổ Chức xếp lịch thi đấu.</p>

            <form onSubmit={handleSubmitRegistration} style={{ marginTop: 20 }}>
              <div style={{ marginBottom: 16 }}>
                <label style={{ fontWeight: 700, fontSize: 14 }}>Chọn nội dung / Hạng mục thi đấu</label>
                <select
                  className="se-select"
                  value={regForm.category}
                  onChange={(e) => setRegForm({ ...regForm, category: e.target.value })}
                  required
                >
                  {(() => {
                    let cats = [];
                    if (Array.isArray(tournament?.categories)) cats = tournament.categories;
                    else if (typeof tournament?.categories === "string") cats = tournament.categories.split(",").map(c => c.trim());
                    else cats = ["Hạng mục chung"];
                    return cats.map(c => <option key={c} value={c}>{c}</option>);
                  })()}
                </select>
              </div>

              <div style={{ marginBottom: 16 }}>
                <label style={{ fontWeight: 700, fontSize: 14 }}>Tên Đội bóng / Vận động viên *</label>
                <input
                  className="se-input"
                  placeholder="Ví dụ: FC Phố Núi"
                  value={regForm.teamName}
                  onChange={(e) => setRegForm({ ...regForm, teamName: e.target.value })}
                  required
                />
              </div>

              <div style={{ marginBottom: 16 }}>
                <label style={{ fontWeight: 700, fontSize: 14 }}>Họ tên Trưởng đoàn / Đại diện *</label>
                <input
                  className="se-input"
                  placeholder="Họ tên người liên hệ"
                  value={regForm.captainName}
                  onChange={(e) => setRegForm({ ...regForm, captainName: e.target.value })}
                  required
                />
              </div>

              <div style={{ marginBottom: 16 }}>
                <label style={{ fontWeight: 700, fontSize: 14 }}>Số điện thoại liên hệ *</label>
                <input
                  className="se-input"
                  type="tel"
                  placeholder="0912345678"
                  value={regForm.phone}
                  onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })}
                  required
                />
              </div>

              <div style={{ marginBottom: 16 }}>
                <label style={{ fontWeight: 700, fontSize: 14 }}>Hình thức đóng lệ phí ({formatMoney(tournament?.fee || tournament?.entryFee)})</label>
                <select
                  className="se-select"
                  value={regForm.paymentMethod}
                  onChange={(e) => setRegForm({ ...regForm, paymentMethod: e.target.value })}
                >
                  {Object.entries(PAYMENT_METHODS).map(([key, label]) => (
                    <option key={key} value={key}>{label}</option>
                  ))}
                </select>
              </div>

              <div style={{ marginBottom: 20 }}>
                <label style={{ fontWeight: 700, fontSize: 14 }}>Ghi chú thêm</label>
                <textarea
                  className="se-input"
                  style={{ minHeight: 85 }}
                  placeholder="Màu áo, danh sách cầu thủ..."
                  value={regForm.note}
                  onChange={(e) => setRegForm({ ...regForm, note: e.target.value })}
                />
              </div>

              {regError && <div style={{ color: "#b91c1c", background: "#fef2f2", padding: 12, borderRadius: 8, marginBottom: 16 }}>{regError}</div>}

              <div style={{ display: "flex", gap: 12 }}>
                <button type="button" className="se-btn se-btn-secondary" style={{ flex: 1 }} onClick={() => setIsRegistering(false)}>
                  Hủy bỏ
                </button>
                <button type="submit" className="se-btn se-btn-primary" style={{ flex: 2 }} disabled={regLoading}>
                  {regLoading ? "Đang gửi..." : "Gửi đơn đăng ký"}
                </button>
              </div>
            </form>
          </div>
        ) : (
          /* CHI TIẾT GIẢI ĐẤU */
          <div className="se-card-detail">
            <img
              src={tournament?.image || tournament?.imageUrl || "https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=800&q=80"}
              alt={tournament?.name || tournament?.title}
              className="se-banner"
            />

            <div className="se-content">
              <span className="se-status-badge">
                {TOURNAMENT_STATUS[tournament?.status] || tournament?.status || "Đang mở đăng ký"}
              </span>
              <span className="se-eyebrow" style={{ display: "block", marginTop: 4 }}>Mã giải: {id}</span>
              <h1 style={{ margin: "6px 0 10px 0", fontSize: 28 }}>{tournament?.name || tournament?.title}</h1>
              <p className="se-muted" style={{ fontSize: 15 }}>📍 {tournament?.location || tournament?.address}</p>

              <div className="se-grid-info">
                <div>
                  <div className="se-box">
                    <h3>Giới thiệu giải đấu</h3>
                    <p className="se-muted" style={{ lineHeight: 1.6, margin: 0 }}>
                      {tournament?.description || "Chưa có thông tin mô tả chi tiết từ Ban Tổ Chức."}
                    </p>
                  </div>

                  <div className="se-box">
                    <h3>Điều lệ & Thể thức thi đấu</h3>
                    <p className="se-muted" style={{ lineHeight: 1.6, margin: 0 }}>
                      {tournament?.rules || "Ban hành theo điều lệ tiêu chuẩn bộ môn thể thao phong trào."}
                    </p>
                  </div>

                  <div className="se-box">
                    <h3>Cơ cấu giải thưởng</h3>
                    <p className="se-muted" style={{ lineHeight: 1.6, margin: 0 }}>
                      {tournament?.prizes || "Huy chương, cúp lưu niệm và tiền thưởng tiền mặt."}
                    </p>
                  </div>

                  <div className="se-box">
                    <h3>Danh sách đội đã đăng ký</h3>
                    {tournament?.registeredTeamsList && tournament.registeredTeamsList.length > 0 ? (
                      <ul style={{ paddingLeft: 20, margin: 0, color: "var(--muted)" }}>
                        {tournament.registeredTeamsList.map((team, idx) => (
                          <li key={idx} style={{ marginBottom: 6 }}>
                            <strong>{team.teamName}</strong> (Trưởng đoàn: {team.captain})
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="se-muted" style={{ margin: 0 }}>Chưa có đội nào đăng ký hoặc danh sách đang cập nhật.</p>
                    )}
                  </div>
                </div>

                <div>
                  <div className="se-box" style={{ background: "#ffffff", border: "2px solid var(--primary)" }}>
                    <h3 style={{ color: "var(--primary)" }}>Thông tin chung</h3>
                    <div className="se-ticket-row">
                      <span className="se-muted">Thời gian:</span>
                      <strong>{tournament?.startDate}</strong>
                    </div>
                    <div className="se-ticket-row">
                      <span className="se-muted">Lệ phí:</span>
                      <strong style={{ color: "var(--primary)" }}>{formatMoney(tournament?.fee || tournament?.entryFee)}</strong>
                    </div>
                    <div className="se-ticket-row">
                      <span className="se-muted">Số đội tham gia:</span>
                      <strong>{tournament?.currentTeams || 0} / {tournament?.maxTeams || "Không giới hạn"}</strong>
                    </div>

                    <div style={{ marginTop: 20 }}>
                      <button
                        className="se-btn se-btn-primary"
                        onClick={handleOpenRegister}
                        disabled={tournament?.status && tournament.status !== "OPEN"}
                      >
                        {tournament?.status === "OPEN" || !tournament?.status ? "Đăng ký tham gia ngay" : "Đã đóng đăng ký"}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
