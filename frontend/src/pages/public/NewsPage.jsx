import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { API_BASE_URL as API } from "../../services/api";


const CATEGORIES = [
  { key: "ALL", label: "Tất cả" },
  { key: "TOURNAMENT", label: "Giải đấu" },
  { key: "TIPS", label: "Mẹo luyện tập" },
  { key: "COMMUNITY", label: "Sự kiện cộng đồng" },
];

// Dữ liệu mẫu dự phòng khi chưa gọi API Backend
const FALLBACK_NEWS = [
  {
    id: 1,
    title: "Khai mạc Giải Bóng Đá Phong Trào Mùa Hè 2026",
    category: "TOURNAMENT",
    summary: "Giải đấu quy tụ hơn 16 đội bóng xuất sắc tranh tài tại Sân Futsal Hoa Lư với tổng giải thưởng lên tới 20 triệu đồng.",
    content: "Sáng nay, Ban Tổ Chức DANT Sport đã chính thức làm lễ khai mạc Giải Bóng Đá Phong Trào Mùa Hè 2026. Giải đấu diễn ra liên tục trong 5 ngày với sự góp mặt của hàng trăm vận động viên bán chuyên và nghiệp dư. Các trận đấu hứa hẹn sẽ đem lại những pha bóng vô cùng đẹp mắt và hấp dẫn.",
    date: "2026-05-10",
    author: "Ban Tổ Chức",
    image: "https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: 2,
    title: "5 Bí Quyết Tăng Thể Lực Cho Vận Động Viên Cầu Lông",
    category: "TIPS",
    summary: "Khám phá các bài tập bổ trợ chân và thể lực giúp bạn làm chủ sân cầu trong suốt 3 set đấu căng thẳng.",
    content: "Cầu lông đòi hỏi sự dẻo dai và phản xạ cực nhanh. Bài viết này hướng dẫn bạn cách phân bổ sức khỏe trong từng set đấu, duy trì chế độ dinh dưỡng giàu protein và 3 bài tập nhảy dây, chạy bứt tốc giúp đôi chân di chuyển linh hoạt trên sân.",
    date: "2026-05-08",
    author: "HLV Thể Lực",
    image: "https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: 3,
    title: "Xu Hướng Chơi Pickleball Đang Bùng Nổ Tại Việt Nam",
    category: "COMMUNITY",
    summary: "Bộ môn thể thao kết hợp giữa tennis, cầu lông và bóng bàn đang thu hút hàng ngàn người trẻ tham gia trải nghiệm.",
    content: "Pickleball là môn thể thao dễ chơi nhưng lại mang tính giải trí rất cao. Không đòi hỏi quá nhiều về sức mạnh thể lực như tennis, môn chơi này phù hợp với mọi lứa tuổi và đang ghi nhận số lượng người đăng ký đặt sân tăng kỷ lục trên hệ thống DANT Sport.",
    date: "2026-05-05",
    author: "Tin Tức Cộng Đồng",
    image: "https://images.unsplash.com/photo-1554068865-24cecd4e34b8?auto=format&fit=crop&w=800&q=80",
  },
];

async function apiRequest(url, options = {}) {
  const token = localStorage.getItem("token");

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
    throw new Error(data?.message || data?.error || `Yêu cầu thất bại (${response.status})`);
  }

  return data;
}

export default function NewsPage() {
  const [newsList, setNewsList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [selectedNews, setSelectedNews] = useState(null); // Chi tiết tin tức được chọn xem

  // Tải danh sách tin tức từ Backend
  useEffect(() => {
    let active = true;

    async function fetchNews() {
      try {
        setLoading(true);
        setError("");

        const responseData = await apiRequest("/news");
        const list = Array.isArray(responseData)
          ? responseData
          : responseData?.content || [];

        if (active) {
          setNewsList(list.length > 0 ? list : FALLBACK_NEWS);
        }
      } catch (err) {
        if (active) {
          console.warn("Lỗi kết nối API tin tức, sử dụng dữ liệu mẫu:", err.message);
          setNewsList(FALLBACK_NEWS);
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchNews();

    return () => {
      active = false;
    };
  }, []);

  // Lọc bài viết
  const filteredNews = useMemo(() => {
    const keyword = searchTerm.trim().toLowerCase();

    return newsList.filter((item) => {
      const title = (item.title || "").toLowerCase();
      const summary = (item.summary || "").toLowerCase();

      const matchCategory =
        selectedCategory === "ALL" || item.category === selectedCategory;

      const matchSearch =
        !keyword || title.includes(keyword) || summary.includes(keyword);

      return matchCategory && matchSearch;
    });
  }, [newsList, searchTerm, selectedCategory]);

  return (
    <div className="se-news-page">
      <style>{`
        .se-news-page {
          --primary: #0d9488;
          --primary-dark: #0f766e;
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

        .se-header {
          margin-bottom: 28px;
        }

        .se-eyebrow {
          color: var(--primary);
          font-weight: 800;
          font-size: 13px;
          letter-spacing: 1px;
          text-transform: uppercase;
        }

        .se-header h1 {
          font-size: clamp(26px, 4vw, 36px);
          font-weight: 800;
          margin: 8px 0;
        }

        .se-muted { color: var(--muted); }

        .se-filter-bar {
          display: flex;
          flex-wrap: wrap;
          justify-content: space-between;
          align-items: center;
          gap: 16px;
          margin-bottom: 32px;
          background: white;
          padding: 16px 20px;
          border-radius: 16px;
          border: 1px solid var(--border);
        }

        .se-tabs {
          display: flex;
          gap: 8px;
          overflow-x: auto;
        }

        .se-tab-btn {
          border: 1px solid var(--border);
          background: white;
          padding: 8px 16px;
          border-radius: 20px;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
          color: var(--muted);
          transition: all 0.2s;
          white-space: nowrap;
        }

        .se-tab-btn.active, .se-tab-btn:hover {
          background: var(--primary);
          color: white;
          border-color: var(--primary);
        }

        .se-search-input {
          padding: 10px 16px;
          border: 1px solid var(--border);
          border-radius: 10px;
          font-size: 14px;
          min-width: 260px;
          outline: none;
        }

        .se-search-input:focus {
          border-color: var(--primary);
        }

        .se-news-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
          gap: 24px;
        }

        .se-news-card {
          background: white;
          border: 1px solid var(--border);
          border-radius: 16px;
          overflow: hidden;
          box-shadow: 0 4px 16px rgba(15, 23, 42, 0.04);
          display: flex;
          flex-direction: column;
          cursor: pointer;
          transition: transform 0.25s, border-color 0.25s;
        }

        .se-news-card:hover {
          transform: translateY(-4px);
          border-color: #cbd5e1;
        }

        .se-news-img {
          width: 100%;
          height: 200px;
          object-fit: cover;
          background: #e2e8f0;
        }

        .se-news-body {
          padding: 20px;
          display: flex;
          flex-direction: column;
          flex: 1;
        }

        .se-news-meta {
          font-size: 12px;
          color: var(--muted);
          margin-bottom: 8px;
          display: flex;
          justify-content: space-between;
        }

        .se-news-title {
          font-size: 18px;
          font-weight: 700;
          margin: 0 0 10px 0;
          line-height: 1.4;
          color: var(--text);
        }

        .se-news-summary {
          font-size: 14px;
          color: var(--muted);
          line-height: 1.5;
          margin-bottom: 16px;
          flex: 1;
        }

        .se-read-more {
          color: var(--primary);
          font-weight: 700;
          font-size: 14px;
          display: inline-flex;
          align-items: center;
          gap: 4px;
        }

        /* Modal xem chi tiết */
        .se-modal-overlay {
          position: fixed;
          top: 0; left: 0; right: 0; bottom: 0;
          background: rgba(15, 23, 42, 0.6);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px;
          z-index: 999;
        }

        .se-modal-content {
          background: white;
          border-radius: 20px;
          max-width: 700px;
          width: 100%;
          max-height: 90vh;
          overflow-y: auto;
          padding: 32px;
          position: relative;
        }

        .se-close-btn {
          position: absolute;
          top: 16px; right: 20px;
          border: none;
          background: none;
          font-size: 24px;
          cursor: pointer;
          color: var(--muted);
        }
      `}</style>

      <div className="se-container">
        <div className="se-header">
          <span className="se-eyebrow">TIN TỨC & BẢN TIN THỂ THAO</span>
          <h1>Tin tức cộng đồng DANT Sport</h1>
          <p className="se-muted">
            Cập nhật tin tức mới nhất về các giải đấu, kinh nghiệm tập luyện và sự kiện nổi bật.
          </p>
        </div>

        {/* Thanh lọc & Tìm kiếm */}
        <div className="se-filter-bar">
          <div className="se-tabs">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.key}
                className={`se-tab-btn ${selectedCategory === cat.key ? "active" : ""}`}
                onClick={() => setSelectedCategory(cat.key)}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <input
            className="se-search-input"
            placeholder="Tìm kiếm bài viết..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        {/* Danh sách bài viết */}
        {loading ? (
          <p className="se-muted">Đang tải tin tức...</p>
        ) : filteredNews.length === 0 ? (
          <p className="se-muted">Không tìm thấy bài viết nào phù hợp.</p>
        ) : (
          <div className="se-news-grid">
            {filteredNews.map((item) => (
              <div
                key={item.id}
                className="se-news-card"
                onClick={() => setSelectedNews(item)}
              >
                <img
                  src={item.image}
                  alt={item.title}
                  className="se-news-img"
                  onError={(e) => {
                    e.target.src = "https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=800&q=80";
                  }}
                />

                <div className="se-news-body">
                  <div className="se-news-meta">
                    <span>📅 {item.date}</span>
                    <span>✍️ {item.author || "Admin"}</span>
                  </div>

                  <h3 className="se-news-title">{item.title}</h3>
                  <p className="se-news-summary">{item.summary}</p>

                  <span className="se-read-more">Đọc chi tiết →</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Modal đọc chi tiết bài viết */}
        {selectedNews && (
          <div className="se-modal-overlay" onClick={() => setSelectedNews(null)}>
            <div className="se-modal-content" onClick={(e) => e.stopPropagation()}>
              <button className="se-close-btn" onClick={() => setSelectedNews(null)}>
                ✕
              </button>

              <span className="se-eyebrow">
                {CATEGORIES.find((c) => c.key === selectedNews.category)?.label || "Tin tức"}
              </span>

              <h2 style={{ margin: "10px 0 16px 0", fontSize: 24 }}>{selectedNews.title}</h2>

              <div className="se-news-meta" style={{ marginBottom: 20 }}>
                <span>📅 Ngày đăng: {selectedNews.date}</span>
                <span>✍️ Tác giả: {selectedNews.author || "Admin"}</span>
              </div>

              <img
                src={selectedNews.image}
                alt={selectedNews.title}
                style={{ width: "100%", height: 280, objectFit: "cover", borderRadius: 12, marginBottom: 20 }}
              />

              <p style={{ lineHeight: 1.7, fontSize: 15, color: "#334155", whiteSpace: "pre-line" }}>
                {selectedNews.content || selectedNews.summary}
              </p>
            </div>
          </div>
        )}

        <div style={{ marginTop: 40 }}>
          <Link to="/" className="se-muted" style={{ textDecoration: "none", fontWeight: 600 }}>
            ← Về trang chủ
          </Link>
        </div>
      </div>
    </div>
  );
}
