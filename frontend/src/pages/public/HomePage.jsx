import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search, MapPin, Calendar, Volleyball, Sparkles, X, Bot, Send,
  Star, Heart, LogOut, Trophy, ChevronRight, Navigation, AlertCircle,
  Lock, LoaderCircle, SlidersHorizontal, User, LogIn, UserPlus, ExternalLink
} from "lucide-react";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "/api";
const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1517466787929-bc90951d0974?auto=format&fit=crop&w=900&q=80";

/* ========================================================================== */
/* 1. DỮ LIỆU: 34 TỈNH / THÀNH SAU SÁP NHẬP (hiệu lực 01/07/2025)              */
/*    Kèm tọa độ trung tâm & `aliases` tên tỉnh cũ để nhận diện GPS chuẩn.    */
/* ========================================================================== */

const VIETNAM_PROVINCES = [
  { id: "hcm", name: "TP. Hồ Chí Minh", lat: 10.7769, lng: 106.7009, aliases: ["Sài Gòn", "Ho Chi Minh", "Bà Rịa - Vũng Tàu", "Vũng Tàu", "Bình Dương", "Thủ Dầu Một", "Thủ Đức"] },
  { id: "hn", name: "Hà Nội", lat: 21.0285, lng: 105.8542, aliases: ["Ha Noi", "Thủ đô", "Hà Đông", "Nam Từ Liêm", "Cầu Giấy", "Thanh Xuân"] },
  { id: "dn", name: "Đà Nẵng", lat: 16.0544, lng: 108.2022, aliases: ["Da Nang", "Quảng Nam", "Hội An", "Tam Kỳ", "Hải Châu"] },
  { id: "hp", name: "Hải Phòng", lat: 20.8449, lng: 106.6881, aliases: ["Hai Phong", "Hải Dương"] },
  { id: "ct", name: "Cần Thơ", lat: 10.0452, lng: 105.7469, aliases: ["Can Tho", "Sóc Trăng", "Hậu Giang", "Ninh Kiều"] },
  { id: "hue", name: "Huế", lat: 16.4637, lng: 107.5909, aliases: ["Thừa Thiên Huế", "Thua Thien Hue"] },
  { id: "an-giang", name: "An Giang", lat: 10.5216, lng: 105.1259, aliases: ["Kiên Giang", "Phú Quốc", "Long Xuyên", "Rạch Giá"] },
  { id: "bac-ninh", name: "Bắc Ninh", lat: 21.1861, lng: 106.0763, aliases: ["Bắc Giang", "Bac Ninh", "Bac Giang"] },
  { id: "ca-mau", name: "Cà Mau", lat: 9.1769, lng: 105.1524, aliases: ["Bạc Liêu", "Ca Mau", "Bac Lieu"] },
  { id: "cao-bang", name: "Cao Bằng", lat: 22.6663, lng: 106.2522, aliases: ["Cao Bang"] },
  { id: "dak-lak", name: "Đắk Lắk", lat: 12.6667, lng: 108.05, aliases: ["Phú Yên", "Buôn Ma Thuột", "Tuy Hòa"] },
  { id: "dien-bien", name: "Điện Biên", lat: 21.386, lng: 103.023, aliases: ["Dien Bien"] },
  { id: "dong-nai", name: "Đồng Nai", lat: 10.9574, lng: 106.8427, aliases: ["Bình Phước", "Biên Hòa", "Đồng Xoài"] },
  { id: "dong-thap", name: "Đồng Tháp", lat: 10.4938, lng: 105.6882, aliases: ["Tiền Giang", "Mỹ Tho", "Cao Lãnh"] },
  { id: "gia-lai", name: "Gia Lai", lat: 13.9833, lng: 108.0, aliases: ["Bình Định", "Quy Nhơn", "Pleiku"] },
  { id: "ha-tinh", name: "Hà Tĩnh", lat: 18.3559, lng: 105.8877, aliases: ["Ha Tinh"] },
  { id: "hung-yen", name: "Hưng Yên", lat: 20.6464, lng: 106.0511, aliases: ["Thái Bình", "Hung Yen", "Thai Binh"] },
  { id: "khanh-hoa", name: "Khánh Hòa", lat: 12.2388, lng: 109.1967, aliases: ["Ninh Thuận", "Nha Trang", "Phan Rang"] },
  { id: "lai-chau", name: "Lai Châu", lat: 22.3864, lng: 103.4703, aliases: ["Lai Chau"] },
  { id: "lam-dong", name: "Lâm Đồng", lat: 11.9404, lng: 108.4583, aliases: ["Đắk Nông", "Bình Thuận", "Đà Lạt", "Phan Thiết", "Gia Nghĩa"] },
  { id: "lang-son", name: "Lạng Sơn", lat: 21.8537, lng: 106.7615, aliases: ["Lang Son"] },
  { id: "lao-cai", name: "Lào Cai", lat: 22.4856, lng: 103.9707, aliases: ["Yên Bái", "Lao Cai", "Yen Bai", "Sa Pa"] },
  { id: "nghe-an", name: "Nghệ An", lat: 18.6796, lng: 105.6813, aliases: ["Nghe An", "Vinh"] },
  { id: "ninh-binh", name: "Ninh Bình", lat: 20.2506, lng: 105.9745, aliases: ["Hà Nam", "Nam Định", "Phủ Lý"] },
  { id: "phu-tho", name: "Phú Thọ", lat: 21.3227, lng: 105.402, aliases: ["Vĩnh Phúc", "Hòa Bình", "Việt Trì", "Vĩnh Yên"] },
  { id: "quang-ngai", name: "Quảng Ngãi", lat: 15.1214, lng: 108.8044, aliases: ["Kon Tum", "Quang Ngai"] },
  { id: "quang-ninh", name: "Quảng Ninh", lat: 20.9599, lng: 107.0425, aliases: ["Hạ Long", "Quang Ninh"] },
  { id: "quang-tri", name: "Quảng Trị", lat: 16.7504, lng: 107.1855, aliases: ["Quảng Bình", "Đồng Hới", "Đông Hà"] },
  { id: "son-la", name: "Sơn La", lat: 21.3256, lng: 103.9188, aliases: ["Son La", "Mộc Châu"] },
  { id: "tay-ninh", name: "Tây Ninh", lat: 11.3101, lng: 106.0983, aliases: ["Long An", "Tân An"] },
  { id: "thai-nguyen", name: "Thái Nguyên", lat: 21.5672, lng: 105.8252, aliases: ["Bắc Kạn", "Thai Nguyen", "Bac Kan"] },
  { id: "thanh-hoa", name: "Thanh Hóa", lat: 19.8067, lng: 105.7852, aliases: ["Thanh Hoa"] },
  { id: "tuyen-quang", name: "Tuyên Quang", lat: 21.8233, lng: 105.2142, aliases: ["Hà Giang", "Tuyen Quang", "Ha Giang"] },
  { id: "vinh-long", name: "Vĩnh Long", lat: 10.2397, lng: 105.9572, aliases: ["Bến Tre", "Trà Vinh", "Vinh Long", "Ben Tre", "Tra Vinh"] }
];

const PINNED_PROVINCES = ["hcm", "hn", "dn", "hp", "ct", "hue"];

const normalizeText = (value = "") =>
  String(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\b(thanh pho|tinh|tp)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const PROVINCE_KEYS = VIETNAM_PROVINCES.map((province) => ({
  id: province.id,
  keys: [province.name, ...province.aliases].map(normalizeText)
}));

const findProvince = (text) => {
  const haystack = ` ${normalizeText(text)} `;
  if (haystack.trim() === "") return null;
  const hit = PROVINCE_KEYS.find(({ keys }) =>
    keys.some((key) => key && haystack.includes(` ${key} `))
  );
  return hit ? VIETNAM_PROVINCES.find((p) => p.id === hit.id) : null;
};

// Tính khoảng cách Haversine (km) giữa 2 điểm GPS thực tế
const calcDistanceKm = (lat1, lng1, lat2, lng2) => {
  if ([lat1, lng1, lat2, lng2].some((v) => typeof v !== "number" || Number.isNaN(v))) {
    return null;
  }
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return +(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(1);
};

// Tạo link mở trực tiếp vị trí/chỉ đường trên Google Maps thực tế
const buildGoogleMapsUrl = ({ lat, lng, address, name, userCoords }) => {
  const destination =
    typeof lat === "number" && typeof lng === "number"
      ? `${lat},${lng}`
      : encodeURIComponent([name, address].filter(Boolean).join(", "));

  if (userCoords && typeof userCoords.lat === "number" && typeof userCoords.lng === "number") {
    return `https://www.google.com/maps/dir/?api=1&origin=${userCoords.lat},${userCoords.lng}&destination=${destination}&travelmode=driving`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${destination}`;
};

// Trích xuất câu trả lời từ ApiResponse<AiConsultationResponse> ({ data: { answer } })
const extractGeminiAnswer = (payload) => {
  if (!payload) return "";
  if (typeof payload === "string") return payload.trim();

  const direct =
    payload?.data?.answer ??
    payload?.answer ??
    payload?.data?.reply ??
    payload?.reply ??
    payload?.data?.response ??
    payload?.response;

  if (typeof direct === "string" && direct.trim()) {
    return direct.trim();
  }

  const candidateText =
    payload?.data?.candidates?.[0]?.content?.parts?.[0]?.text ??
    payload?.candidates?.[0]?.content?.parts?.[0]?.text;

  return typeof candidateText === "string" ? candidateText.trim() : "";
};

const SPORTS_DATA = [
  { id: "football", name: "Bóng đá", subtitle: "Sân cỏ nhân tạo 5-7-11 người", image: "https://images.unsplash.com/photo-1522778119026-d647f0596c20?auto=format&fit=crop&w=600&q=80" },
  { id: "badminton", name: "Cầu lông", subtitle: "Sân thảm tiêu chuẩn", image: "https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=600&q=80" },
  { id: "pickleball", name: "Pickleball", subtitle: "Xu hướng thể thao đang hot", image: "https://images.unsplash.com/photo-1554068865-24cecd4e34b8?auto=format&fit=crop&w=600&q=80" },
  { id: "tennis", name: "Tennis", subtitle: "Sân cứng & đất nện", image: "https://images.unsplash.com/photo-1595435934249-5df7ed86e1c0?auto=format&fit=crop&w=600&q=80" },
  { id: "basketball", name: "Bóng rổ", subtitle: "Sân trong nhà & ngoài trời", image: "https://images.unsplash.com/photo-1546519638-68e109498ffc?auto=format&fit=crop&w=600&q=80" },
  { id: "volleyball", name: "Bóng chuyền", subtitle: "Sân thi đấu trong nhà", image: "https://images.unsplash.com/photo-1612872087720-bb876e2e67d1?auto=format&fit=crop&w=600&q=80" },
  { id: "swimming", name: "Bơi lội", subtitle: "Hồ bơi tiêu chuẩn", image: "https://images.unsplash.com/photo-1530549387789-4c1017266635?auto=format&fit=crop&w=600&q=80" },
  { id: "billiards", name: "Bi-a / Billiards", subtitle: "Bàn thi đấu lỗ & 3 băng", image: "https://images.unsplash.com/photo-1579403124614-197f69d8187b?auto=format&fit=crop&w=600&q=80" }
];

const QUICK_QUESTIONS = ["Làm sao để đặt sân?", "Cách đăng ký giải đấu", "Tìm sân gần vị trí của tôi"];

const formatVND = (value) => Number(value) > 0 ? `${Number(value).toLocaleString("vi-VN")}đ/giờ` : "Chưa xác minh giá";
const todayISO = () => new Date().toLocaleDateString("en-CA");

const normalizeVenue = (item) => {
  const provinceName = item.provinceName ?? item.province ?? item.city ?? "";
  const address = item.address ?? item.fullAddress ?? "Chưa cập nhật địa chỉ";
  const province = findProvince(provinceName) || findProvince(address);

  const rawLat = item.lat ?? item.latitude;
  const rawLng = item.lng ?? item.longitude;

  return {
    ...item,
    id: item.id ?? item.venueId,
    name: item.name ?? item.venueName ?? "Sân thể thao",
    sport: item.sport?.name ?? item.sportName ?? (typeof item.sport === "string" ? item.sport : "Khác"),
    sportKey: String(item.sportKey ?? item.sport?.code ?? "").toLowerCase(),
    provinceName,
    address,
    lat: rawLat !== undefined && rawLat !== null ? Number(rawLat) : null,
    lng: rawLng !== undefined && rawLng !== null ? Number(rawLng) : null,
    rating: Number(item.rating ?? 0),
    reviews: Number(item.reviews ?? item.reviewCount ?? 0),
    price: Number(item.price ?? item.pricePerHour ?? 0),
    image: item.image ?? item.thumbnail ?? item.imageUrl ?? FALLBACK_IMAGE,
    provinceId: province?.id ?? ""
  };
};

const readStoredUser = () => {
  try {
    const savedUser = localStorage.getItem("user");
    const token = localStorage.getItem("token");
    if (!savedUser || !token) return null;
    const parsed = JSON.parse(savedUser);
    return { ...parsed, name: parsed.fullName || parsed.name || "Thành viên" };
  } catch (error) {
    console.error("Không thể đọc thông tin tài khoản:", error);
    localStorage.removeItem("user");
    return null;
  }
};

const readStoredLocation = (user) => {
  if (!user || typeof window === "undefined") return null;
  try {
    const key = `se_location_${user.id ?? user.email ?? user.name}`;
    const saved = JSON.parse(sessionStorage.getItem(key) || "null");
    if (Number.isFinite(saved?.lat) && Number.isFinite(saved?.lng)) return saved;
  } catch {
    // An invalid or unavailable browser storage value should never block the home page.
  }
  return null;
};

const scrollToVenueList = () =>
  document.getElementById("venue-list")?.scrollIntoView({ behavior: "smooth", block: "start" });

/* Ảnh có hiệu ứng mờ dần khi tải xong và tự thay ảnh dự phòng khi lỗi. */
function SmartImage({ src, alt, className = "" }) {
  const [currentSrc, setCurrentSrc] = useState(src);
  const [loaded, setLoaded] = useState(false);
  const imgRef = useRef(null);

  useEffect(() => {
    setCurrentSrc(src);
    setLoaded(false);
  }, [src]);

  useEffect(() => {
    if (imgRef.current?.complete && imgRef.current.naturalWidth > 0) setLoaded(true);
  }, [currentSrc]);

  return (
    <img
      ref={imgRef}
      src={currentSrc}
      alt={alt}
      loading="lazy"
      className={`se-img ${loaded ? "loaded" : ""} ${className}`}
      onLoad={() => setLoaded(true)}
      onError={() => {
        if (currentSrc !== FALLBACK_IMAGE) setCurrentSrc(FALLBACK_IMAGE);
        else setLoaded(true);
      }}
    />
  );
}

export default function HomePage() {
  const navigate = useNavigate();
  const toastTimer = useRef(null);
  const chatEndRef = useRef(null);
  const chatInputRef = useRef(null);

  const [user, setUser] = useState(readStoredUser);
  const userLocationKey = user ? `se_location_${user.id ?? user.email ?? user.name}` : null;
  const [venues, setVenues] = useState([]);
  const [loadingVenues, setLoadingVenues] = useState(true);
  const [venueError, setVenueError] = useState("");
  const [sportsCatalog, setSportsCatalog] = useState(SPORTS_DATA);
  const [recentBookings, setRecentBookings] = useState([]);

  const [sportFilter, setSportFilter] = useState("all");
  const [selectedProvince, setSelectedProvince] = useState("");
  const [keyword, setKeyword] = useState("");
  const [sortBy, setSortBy] = useState("default");
  const [searchDate, setSearchDate] = useState(todayISO);

  const [locating, setLocating] = useState(false);
  const [locationLabel, setLocationLabel] = useState(() => readStoredLocation(user)?.label || "");
  const [userCoords, setUserCoords] = useState(() => readStoredLocation(user));

  const [toast, setToast] = useState(null);
  const [favorites, setFavorites] = useState(() => new Set());
  const [scrolled, setScrolled] = useState(false);

  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatStatus, setChatStatus] = useState("checking");
  const [chatInput, setChatInput] = useState("");
  const [sendingChat, setSendingChat] = useState(false);
  const [messages, setMessages] = useState([
    { sender: "bot", text: "Xin chào! Mình là Bé 2 🤖. Bạn cần tìm sân, xem địa chỉ Google Maps hay hỏi về giải đấu cứ nhắn mình nhé!" }
  ]);

  const isLoggedIn = Boolean(user);
  const favoritesKey = user ? `se_favorites_${user.id ?? user.email ?? user.name}` : null;

  const showNotify = useCallback((text) => {
    setToast({ text, id: Date.now() });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3500);
  }, []);

  const requireLogin = useCallback(
    (message = "Vui lòng đăng nhập để sử dụng chức năng này.", redirectTo = window.location.pathname) => {
      if (isLoggedIn) return true;
      showNotify(message);
      navigate("/login", { state: { from: redirectTo } });
      return false;
    },
    [isLoggedIn, navigate, showNotify]
  );

  /* ----- Đồng bộ phiên đăng nhập (kể cả khi đăng xuất ở tab khác) ----- */
  useEffect(() => {
    const syncUser = () => setUser(readStoredUser());
    window.addEventListener("storage", syncUser);
    return () => {
      window.removeEventListener("storage", syncUser);
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  /* ----- Yêu thích đồng bộ từ cơ sở dữ liệu theo tài khoản ----- */
  useEffect(() => {
    if (!favoritesKey) {
      setFavorites(new Set());
      return;
    }
    const token = localStorage.getItem("token");
    if (!token) { setFavorites(new Set()); return; }
    let active = true;
    const syncFavorites = async () => {
      try {
        const response = await fetch(`${API_BASE}/favorites`, { headers: { Authorization: `Bearer ${token}` } });
        if (!response.ok) throw new Error("Không tải được sân yêu thích.");
        const current = await response.json();
        const ids = new Set((Array.isArray(current) ? current : []).map(Number));
        const legacy = JSON.parse(localStorage.getItem(favoritesKey) || "[]");
        for (const id of (Array.isArray(legacy) ? legacy : []).map(Number).filter((value) => Number.isFinite(value) && !ids.has(value))) {
          const saveResponse = await fetch(`${API_BASE}/favorites/${id}`, { method: "POST", headers: { Authorization: `Bearer ${token}` } });
          if (saveResponse.ok) ids.add(id);
        }
        localStorage.removeItem(favoritesKey);
        if (active) setFavorites(ids);
      } catch (error) {
        if (active) setFavorites(new Set());
      }
    };
    syncFavorites();
    return () => { active = false; };
  }, [favoritesKey]);

  /* ----- Danh mục môn được nạp từ dữ liệu hệ thống ----- */
  useEffect(() => {
    const controller = new AbortController();
    fetch(`${API_BASE}/sports`, { headers: { Accept: "application/json" }, signal: controller.signal })
      .then((response) => response.ok ? response.json() : [])
      .then((items) => {
        if (!Array.isArray(items) || !items.length) return;
        setSportsCatalog(items.map((item) => ({
          id: String(item.id),
          name: item.name,
          subtitle: item.description || "Môn thể thao trong danh mục SportEvent",
          image: SPORTS_DATA.find((sport) => normalizeText(sport.name) === normalizeText(item.name))?.image || FALLBACK_IMAGE,
        })));
      })
      .catch((error) => { if (error.name !== "AbortError") console.error("Không tải được danh mục môn:", error); });
    return () => controller.abort();
  }, []);

  /* ----- Lịch đặt mới nhất hiển thị ngay khi khách đăng nhập ----- */
  useEffect(() => {
    const role = String(user?.role || localStorage.getItem("role") || "").replace(/^ROLE_/, "").toUpperCase();
    const token = localStorage.getItem("token");
    if (!user || !token || role !== "CUSTOMER") { setRecentBookings([]); return; }
    let active = true;
    fetch(`${API_BASE}/bookings/my-bookings`, { headers: { Authorization: `Bearer ${token}` } })
      .then((response) => response.ok ? response.json() : [])
      .then((items) => { if (active) setRecentBookings(Array.isArray(items) ? items.slice(0, 3) : []); })
      .catch(() => { if (active) setRecentBookings([]); });
    return () => { active = false; };
  }, [userLocationKey, user?.role]);

  /* ----- Hiệu ứng đổ bóng header khi cuộn ----- */
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  /* ----- Tải sân từ backend, lỗi/rỗng thì dùng dữ liệu minh họa ----- */
  useEffect(() => {
    const controller = new AbortController();

    const loadVenues = async () => {
      setLoadingVenues(true);
      setVenueError("");

      try {
        const response = await fetch(`${API_BASE}/venues`, {
          headers: { Accept: "application/json" },
          signal: controller.signal
        });
        if (!response.ok) throw new Error(`Không thể tải danh sách sân (${response.status})`);

        const result = await response.json();
        const list = Array.isArray(result)
          ? result
          : result.content ?? result.data ?? result.venues ?? [];

        if (list.length === 0) {
          setVenueError("Chưa có cơ sở nào được chủ sân xác nhận giá, giờ hoạt động và mở đặt trên SportEvent.");
          setVenues([]);
        } else {
          setVenues(list.map(normalizeVenue));
        }
      } catch (error) {
        if (error.name === "AbortError") return;
        console.error("Lỗi tải sân:", error);
        setVenueError("Chưa kết nối được dữ liệu sân từ máy chủ.");
        setVenues([]);
      } finally {
        if (!controller.signal.aborted) setLoadingVenues(false);
      }
    };

    loadVenues();
    return () => controller.abort();
  }, []);

  /* ----- Chat: tự cuộn, tự focus, đóng bằng Esc (không cần đăng nhập) ----- */
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, sendingChat, isChatOpen]);

  useEffect(() => {
    if (isChatOpen) chatInputRef.current?.focus();
  }, [isChatOpen]);

  useEffect(() => {
    if (!isChatOpen) return undefined;
    const onKeyDown = (event) => event.key === "Escape" && setIsChatOpen(false);
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isChatOpen]);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${API_BASE}/ai/status`, { headers: { Accept: "application/json" }, signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const status = await response.json();
        setChatStatus(status?.available ? (status.geminiConfigured ? "gemini-configured" : "local") : "offline");
      })
      .catch((error) => {
        if (error.name !== "AbortError") setChatStatus("offline");
      });
    return () => controller.abort();
  }, []);

  /* ----- Số sân theo từng tỉnh để hiển thị trong danh sách chọn ----- */
  const provinceCounts = useMemo(() => {
    const counts = {};
    venues.forEach((venue) => {
      if (venue.provinceId) counts[venue.provinceId] = (counts[venue.provinceId] || 0) + 1;
    });
    return counts;
  }, [venues]);

  const provinceOptions = useMemo(() => {
    const pinned = PINNED_PROVINCES.map((id) => VIETNAM_PROVINCES.find((p) => p.id === id)).filter(Boolean);
    const others = VIETNAM_PROVINCES.filter((p) => !PINNED_PROVINCES.includes(p.id)).sort((a, b) =>
      a.name.localeCompare(b.name, "vi")
    );
    return [...pinned, ...others];
  }, []);

  const selectedProvinceName =
    VIETNAM_PROVINCES.find((p) => p.id === selectedProvince)?.name || "";

  /* ----- Định vị GPS thực tế, đối chiếu tỉnh/thành & khoảng cách tới sân ----- */
  const handleDetectGPS = (automatic = false) => {
    if (!navigator.geolocation) {
      showNotify("Trình duyệt của bạn không hỗ trợ định vị GPS.");
      return;
    }

    setLocating(true);
    showNotify("Đang lấy tọa độ GPS thực tế của bạn...");

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        const coords = { lat: latitude, lng: longitude };
        setUserCoords(coords);

        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 8000);

        let matched = null;
        let areaText = "";

        try {
          const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=12&accept-language=vi&lat=${latitude}&lon=${longitude}`,
            { signal: controller.signal, headers: { Accept: "application/json" } }
          );
          if (response.ok) {
            const data = await response.json();
            const address = data.address || {};
            areaText = [
              address.city,
              address.state,
              address.province,
              address.county,
              address.city_district,
              address.town,
              address.suburb
            ]
              .filter(Boolean)
              .join(" | ");
            matched = findProvince(areaText);
          }
        } catch (error) {
          console.warn("Reverse geocoding fallback:", error);
        } finally {
          clearTimeout(timer);
        }

        // Nếu Nominatim không trả tên chuẩn, tự tìm tỉnh gần tọa độ GPS nhất
        if (!matched) {
          let nearest = null;
          let minKm = Infinity;
          for (const province of VIETNAM_PROVINCES) {
            const km = calcDistanceKm(latitude, longitude, province.lat, province.lng);
            if (km !== null && km < minKm) {
              minKm = km;
              nearest = province;
            }
          }
          if (nearest && minKm <= 120) {
            matched = nearest;
          }
        }

        setLocating(false);

        if (matched) {
          setSelectedProvince(matched.id);
          setLocationLabel(matched.name);
          if (userLocationKey) {
            try { sessionStorage.setItem(userLocationKey, JSON.stringify({ ...coords, label: matched.name, provinceId: matched.id })); } catch { /* GPS can still be used for this visit. */ }
          }
          setSortBy("nearest");
          const count = provinceCounts[matched.id] || 0;
          showNotify(
            count > 0
              ? `📍 Vị trí hiện tại: ${matched.name} (${latitude.toFixed(4)}, ${longitude.toFixed(4)}) — có ${count} sân gần bạn.`
              : `📍 Vị trí hiện tại: ${matched.name} — chưa có sân liên kết tại đây.`
          );
          if (!automatic) scrollToVenueList();
        } else {
          const label = areaText || `${latitude.toFixed(3)}, ${longitude.toFixed(3)}`;
          setLocationLabel(label);
          if (userLocationKey) {
            try { sessionStorage.setItem(userLocationKey, JSON.stringify({ ...coords, label })); } catch { /* GPS can still be used for this visit. */ }
          }
          setSortBy("nearest");
          showNotify(
            `📍 Đã lấy GPS (${latitude.toFixed(4)}, ${longitude.toFixed(4)})${areaText ? ` - ${areaText}` : ""}. Đã sắp xếp sân gần bạn nhất.`
          );
          if (!automatic) scrollToVenueList();
        }
      },
      (error) => {
        setLocating(false);
        const messagesByCode = {
          1: "Bạn chưa cấp quyền vị trí. Hãy cho phép GPS trên trình duyệt.",
          2: "Không xác định được vị trí hiện tại. Hãy thử lại.",
          3: "Lấy vị trí quá lâu. Vui lòng thử lại."
        };
        showNotify(messagesByCode[error.code] || "Không thể lấy vị trí GPS.");
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }
    );
  };

  // After sign-in, ask the browser for location once. The browser still controls consent;
  // saved coordinates are scoped to this tab and account and are never sent to the server.
  const autoLocateAttempted = useRef(false);
  const autoLocateAccount = useRef(null);
  useEffect(() => {
    if (autoLocateAccount.current !== userLocationKey) {
      autoLocateAccount.current = userLocationKey;
      autoLocateAttempted.current = false;
    }
    if (!isLoggedIn) {
      autoLocateAttempted.current = false;
      setUserCoords(null);
      setLocationLabel("");
      setSelectedProvince("");
      setSortBy("default");
      return;
    }
    const saved = readStoredLocation(user);
    if (saved) {
      setUserCoords(saved);
      setLocationLabel(saved.label || "");
      if (saved.provinceId) setSelectedProvince(saved.provinceId);
      setSortBy("nearest");
      autoLocateAttempted.current = true;
      return;
    }
    setUserCoords(null);
    setLocationLabel("");
    setSelectedProvince("");
    if (!autoLocateAttempted.current) {
      autoLocateAttempted.current = true;
      handleDetectGPS(true);
    }
  }, [isLoggedIn, userLocationKey]);

  const handleProvinceChange = (event) => {
    const value = event.target.value;
    setSelectedProvince(value);
    if (!userCoords) setLocationLabel("");
  };

  /* ----- Lọc & sắp xếp (kèm khoảng cách km thực tế nếu có GPS) ----- */
  const filteredVenues = useMemo(() => {
    const selectedSport = sportsCatalog.find((sport) => String(sport.id) === String(sportFilter))
      || SPORTS_DATA.find((sport) => sport.id === sportFilter);
    const sportName = normalizeText(selectedSport?.name || "");
    const sportFragments = sportName.split(/\s*(?:&|\/|,|\s-\s|\(|\))\s*/).filter((value) => value.length > 1);
    const searchText = normalizeText(keyword);

    const result = venues
      .filter((venue) => {
        const matchSport =
          sportFilter === "all" ||
          venue.sportKey === selectedSport?.id ||
          normalizeText(venue.sport) === sportName ||
          sportFragments.some((fragment) => normalizeText(venue.sport).includes(fragment));
        const matchProvince = !selectedProvince || venue.provinceId === selectedProvince;
        const matchKeyword =
          !searchText ||
          normalizeText(venue.name).includes(searchText) ||
          normalizeText(venue.address).includes(searchText);
        return matchSport && matchProvince && matchKeyword;
      })
      .map((venue) => ({
        ...venue,
        distanceKm: userCoords ? calcDistanceKm(userCoords.lat, userCoords.lng, venue.lat, venue.lng) : null
      }));

    if (sortBy === "nearest" && userCoords) {
      result.sort((a, b) => {
        if (a.distanceKm === null) return 1;
        if (b.distanceKm === null) return -1;
        return a.distanceKm - b.distanceKm;
      });
    } else if (sortBy === "priceAsc") {
      result.sort((a, b) => a.price - b.price);
    } else if (sortBy === "priceDesc") {
      result.sort((a, b) => b.price - a.price);
    } else if (sortBy === "rating") {
      result.sort((a, b) => Number(b.reviews > 0) - Number(a.reviews > 0) || b.rating - a.rating || b.reviews - a.reviews);
    }

    return result;
  }, [venues, sportsCatalog, sportFilter, selectedProvince, keyword, sortBy, userCoords]);

  const resetFilters = () => {
    setSportFilter("all");
    setSelectedProvince("");
    if (!userCoords) setLocationLabel("");
    setKeyword("");
    setSortBy(userCoords ? "nearest" : "default");
  };

  const handleSearchClick = () => {
    scrollToVenueList();
    if (!loadingVenues) {
      showNotify(
        filteredVenues.length > 0
          ? `Tìm thấy ${filteredVenues.length} sân phù hợp.`
          : "Chưa tìm thấy sân ở khu vực này."
      );
    }
  };

  /* ----- Tài khoản ----- */
  const clearSession = () => {
    if (userLocationKey) {
      try { sessionStorage.removeItem(userLocationKey); } catch { /* storage can be disabled by the browser. */ }
    }
    localStorage.removeItem("token");
    localStorage.removeItem("role");
    localStorage.removeItem("user");
    setUser(null);
    setFavorites(new Set());
  };

  const handleLogout = async () => {
    const token = localStorage.getItem("token");
    if (token) {
      try {
        await fetch(`${API_BASE}/auth/logout`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
        });
      } catch {
        // ignore logout network failure
      }
    }
    clearSession();
    showNotify("Đã đăng xuất tài khoản.");
  };

  const getDashboardPath = () => {
    const r = String(localStorage.getItem("role") || user?.role || "").replace(/^ROLE_/, "").toUpperCase();
    if (r === "ADMIN") return "/admin/dashboard";
    if (r === "OWNER") return "/owner/dashboard";
    if (r === "ORGANIZER") return "/organizer/dashboard";
    return "/profile";
  };

  const getDashboardLabel = () => {
    const r = String(localStorage.getItem("role") || user?.role || "").replace(/^ROLE_/, "").toUpperCase();
    if (r === "ADMIN") return "Quản trị";
    if (r === "OWNER") return "Chủ sân";
    if (r === "ORGANIZER") return "Ban tổ chức";
    return "Tài khoản";
  };

  const toggleFavorite = async (venue, event) => {
    event.stopPropagation();
    if (!requireLogin("Đăng nhập để lưu sân yêu thích.")) return;

    const next = new Set(favorites);
    const venueId = Number(venue.id);
    const removing = next.has(venueId);
    if (removing) next.delete(venueId);
    else next.add(venueId);

    setFavorites(next);
    try {
      const token = localStorage.getItem("token");
      const response = await fetch(`${API_BASE}/favorites/${venueId}`, {
        method: removing ? "DELETE" : "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.message || "Không thể cập nhật sân yêu thích.");
    } catch (error) {
      setFavorites(favorites);
      showNotify(error.message || "Không thể cập nhật sân yêu thích.");
      return;
    }
    showNotify(removing ? "Đã bỏ khỏi danh sách yêu thích." : "Đã thêm vào danh sách yêu thích ❤️");
  };

  /* ----- Đặt sân & giải đấu: bắt buộc đăng nhập ----- */
  const handleBooking = (venue) => {
    const targetUrl = `/venues?venueId=${encodeURIComponent(venue.id)}`;
    if (!requireLogin("Vui lòng đăng nhập trước khi đặt sân.", targetUrl)) return;
    navigate(targetUrl);
  };

  const handleGoToVenues = () => {
    if (!requireLogin("Vui lòng đăng nhập trước khi đặt sân.", "/venues")) return;
    navigate("/venues");
  };

  const handleGoToTournaments = () => {
    if (!requireLogin("Vui lòng đăng nhập để xem và đăng ký giải đấu.", "/tournaments")) return;
    navigate("/tournaments");
  };

  /* ----- Chatbot Bé 2: sử dụng tự do không cần đăng nhập ----- */
  const openChat = () => {
    setIsChatOpen(true);
  };

  const sendChat = async (rawQuestion) => {
    const question = rawQuestion.trim();
    if (!question || sendingChat) return;

    const history = messages
      .slice(1)
      .filter((m) => !m.isError)
      .slice(-10)
      .map((m) => ({
        role: m.sender === "user" ? "user" : "model",
        text: m.text
      }));

    setMessages((previous) => [...previous, { sender: "user", text: question }]);
    setChatInput("");
    setSendingChat(true);

    const pushBot = (text, isError = false) =>
      setMessages((previous) => [...previous, { sender: "bot", text, isError }]);

    try {
      const token = localStorage.getItem("token");
      const headers = {
        "Content-Type": "application/json",
        Accept: "application/json"
      };
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const response = await fetch(`${API_BASE}/ai/chat`, {
        method: "POST",
        headers,
        body: JSON.stringify({ message: question, history })
      });

      if (response.status === 429) {
        pushBot("Bé 2 đang nhận quá nhiều câu hỏi. Bạn thử lại sau ít phút nhé.", true);
        return;
      }
      if (!response.ok) {
        throw new Error(`AI API trả về lỗi ${response.status}`);
      }

      const data = await response.json();
      const answer = extractGeminiAnswer(data);
      const provider = data?.data?.provider ?? data?.provider;
      if (provider === "GEMINI") setChatStatus("gemini");
      else setChatStatus(chatStatus === "gemini-configured" || chatStatus === "fallback" ? "fallback" : "local");
      pushBot(
        answer || "Mình chưa nhận được nội dung trả lời từ AI. Bạn thử hỏi lại nhé.",
        !answer
      );
    } catch (error) {
      console.error("Lỗi chatbot Bé 2:", error);
      pushBot("Hiện tại mình chưa kết nối được máy chủ AI. Bạn vui lòng thử lại sau nhé.", true);
    } finally {
      setSendingChat(false);
      setTimeout(() => chatInputRef.current?.focus(), 0);
    }
  };

  const handleSendMessage = (event) => {
    event.preventDefault();
    sendChat(chatInput);
  };

  const goTo = (path) => {
    navigate(path);
  };

  return (
    <div className="se-home">
      <style>{`
        @import url("https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap&subset=vietnamese");

        .se-home *, .se-home *::before, .se-home *::after { box-sizing: border-box; }
        html { scroll-behavior: smooth; }
        .se-home {
          min-height: 100vh; background: #f8fafc; color: #111827;
          font-family: var(--se-font);
          font-size: 14px; line-height: 1.5; -webkit-font-smoothing: antialiased;
        }
        .se-home button, .se-home input, .se-home select { font-family: inherit; font-size: inherit; line-height: inherit; color: inherit; }
        .se-home h1, .se-home h2, .se-home h3, .se-home h4, .se-home p { margin: 0; }
        .se-home button:disabled { cursor: not-allowed; opacity: .6; }
        .se-home :focus-visible { outline: 3px solid #fde68a; outline-offset: 2px; }
        .se-inline { display: inline-flex; align-items: center; gap: 6px; }
        .se-spin { animation: se-spin 1s linear infinite; }
        @keyframes se-spin { to { transform: rotate(360deg); } }
        @keyframes se-rise { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes se-fade { from { opacity: 0; } to { opacity: 1; } }
        @keyframes se-pop { from { opacity: 0; transform: translateY(14px) scale(.96); } to { opacity: 1; transform: translateY(0) scale(1); } }
        @keyframes se-msg { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes se-toast {
          0% { opacity: 0; transform: translateY(14px) scale(.97); }
          7%, 90% { opacity: 1; transform: translateY(0) scale(1); }
          100% { opacity: 0; transform: translateY(8px) scale(.98); }
        }
        @keyframes se-dot { 0%, 80%, 100% { transform: translateY(0); opacity: .4; } 40% { transform: translateY(-4px); opacity: 1; } }
        @keyframes se-pulse {
          0% { box-shadow: 0 0 0 0 rgba(5,150,105,.55); }
          70% { box-shadow: 0 0 0 14px rgba(5,150,105,0); }
          100% { box-shadow: 0 0 0 0 rgba(5,150,105,0); }
        }

        .se-container { width: min(1280px, calc(100% - 48px)); margin: 0 auto; }
        .se-img { width: 100%; height: 100%; object-fit: cover; display: block; opacity: 0; transition: opacity .5s ease, transform .6s cubic-bezier(.4,0,.2,1); }
        .se-img.loaded { opacity: 1; }

        /* HEADER */
        .se-header { position: sticky; top: 0; z-index: 1100; background: #047857; color: white; transition: box-shadow .3s ease; }
        .se-header.scrolled { box-shadow: 0 6px 24px rgba(0,0,0,.18); }
        .se-header-inner { min-height: 74px; display: flex; align-items: center; justify-content: space-between; gap: 20px; }
        .se-brand { display: flex; align-items: center; gap: 11px; cursor: pointer; flex-shrink: 0; }
        .se-brand-icon { width: 40px; height: 40px; display: grid; place-items: center; background: #10b981; border-radius: 12px; transition: transform .3s ease; }
        .se-brand:hover .se-brand-icon { transform: rotate(-12deg) scale(1.06); }
        .se-brand-name { font-size: 19px; font-weight: 900; line-height: 1.1; }
        .se-brand-slogan { font-size: 10px; color: #d1fae5; }
        .se-nav { display: flex; align-items: center; gap: 6px; }
        .se-nav button {
          border: 0; background: transparent; color: #ecfdf5; font-weight: 700; cursor: pointer;
          font-size: 13.5px; height: 38px; display: inline-flex; align-items: center; justify-content: center;
          gap: 6px; padding: 0 13px; border-radius: 10px; white-space: nowrap;
          transition: color .2s, background .2s;
        }
        .se-nav button:hover { color: #facc15; background: rgba(255,255,255,.12); }
        .se-header-actions { display: flex; align-items: center; gap: 10px; flex-shrink: 0; }
        .se-gps-group { display: inline-flex; align-items: center; gap: 6px; }
        .se-user-chip { display: inline-flex; align-items: center; gap: 8px; height: 38px; background: #065f46; padding: 0 8px 0 6px; border-radius: 999px; border: 1px solid #10b981; }
        .se-avatar { width: 26px; height: 26px; border-radius: 50%; background: white; color: #047857; display: grid; place-items: center; font-weight: 900; font-size: 12px; flex-shrink: 0; }
        .se-user-chip .se-user-name { font-size: 13px; font-weight: 700; max-width: 140px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .se-logout { border: 0; background: rgba(255,255,255,.14); color: #fecaca; width: 26px; height: 26px; border-radius: 50%; display: grid; place-items: center; cursor: pointer; flex-shrink: 0; transition: background .2s; }
        .se-logout:hover { background: rgba(255,255,255,.26); }

        /* BUTTONS */
        .se-btn {
          border: 1px solid transparent; cursor: pointer; border-radius: 10px;
          height: 38px; padding: 0 16px; font-weight: 700; font-size: 13px; line-height: 1;
          display: inline-flex; align-items: center; justify-content: center; gap: 7px;
          white-space: nowrap; flex-shrink: 0; text-decoration: none;
          transition: transform .2s, box-shadow .2s, background .2s, color .2s, border-color .2s;
        }
        .se-btn:not(:disabled):hover { transform: translateY(-2px); box-shadow: 0 8px 18px rgba(0,0,0,.14); }
        .se-btn:not(:disabled):active { transform: translateY(0) scale(.98); }
        .se-btn-primary { background: #059669; color: white; }
        .se-btn-primary:not(:disabled):hover { background: #047857; }
        .se-btn-gold { background: #facc15; color: #111827; }
        .se-btn-gold:not(:disabled):hover { background: #fbbf24; }
        .se-btn-outline { color: white; background: transparent; border-color: rgba(167,243,208,.75); }
        .se-btn-outline:not(:disabled):hover { background: rgba(255,255,255,.15); border-color: #ffffff; }
        .se-btn-gray { background: #f3f4f6; color: #374151; }
        .se-btn-gray:not(:disabled):hover { background: #e5e7eb; }
        .se-btn-map { background: #eff6ff; color: #1d4ed8; border-color: #bfdbfe; }
        .se-btn-map:not(:disabled):hover { background: #dbeafe; }
        .se-btn-ghost { background: transparent; border: 0; color: #059669; font-weight: 700; cursor: pointer; display: inline-flex; align-items: center; gap: 4px; padding: 6px 8px; border-radius: 8px; height: auto; }
        .se-btn-ghost:hover { color: #047857; background: #ecfdf5; }
        .se-icon-btn { width: 34px; height: 34px; padding: 0; border-radius: 50%; display: grid; place-items: center; border: 0; cursor: pointer; background: rgba(255,255,255,.94); color: #64748b; box-shadow: 0 2px 8px rgba(0,0,0,.15); transition: transform .2s, color .2s; }
        .se-icon-btn:hover { transform: scale(1.12); }
        .se-icon-btn.active { color: #e11d48; }
        .se-icon-btn.active svg { animation: se-pop .3s ease; }

        /* HERO */
        .se-hero { color: white; padding: 76px 0 68px; background: linear-gradient(90deg, rgba(4,65,53,.92), rgba(5,120,87,.78), rgba(6,78,59,.84)), url("https://images.unsplash.com/photo-1517466787929-bc90951d0974?auto=format&fit=crop&w=1920&q=80") center/cover; }
        .se-hero > .se-container { animation: se-rise .7s ease both; }
        .se-hero h1 { font-size: clamp(32px, 4.5vw, 52px); font-weight: 900; line-height: 1.18; letter-spacing: -.02em; }
        .se-hero-highlight { color: #facc15; font-style: italic; text-shadow: 0 2px 10px rgba(0,0,0,.35); }
        .se-hero p { margin: 14px auto 0; max-width: 650px; font-size: 15px; line-height: 1.7; color: #ecfdf5; }

        /* SEARCH BAR */
        .se-search {
          margin: 34px auto 0; max-width: 1050px; background: rgba(255,255,255,.98); color: #111827;
          border: 1px solid rgba(255,255,255,.68); border-radius: 24px; padding: 12px 14px 12px 24px;
          box-shadow: 0 24px 58px rgba(2,35,29,.3); backdrop-filter: blur(12px);
          display: grid; grid-template-columns: 1fr 1.15fr 1fr auto; align-items: center;
        }
        .se-search-field { display: flex; align-items: center; gap: 12px; padding: 8px 18px; border-right: 1px solid #e5e7eb; min-width: 0; transition: background .2s; }
        .se-search-field:focus-within { background: #f0fdf9; border-radius: 12px; }
        .se-search-field:first-child { padding-left: 0; }
        .se-search-field:nth-child(3) { border-right: 0; padding-right: 12px; }
        .se-search-field > div { min-width: 0; flex: 1; }
        .se-search-field label { display: block; margin-bottom: 3px; font-size: 10px; font-weight: 800; letter-spacing: .055em; text-transform: uppercase; color: #82918d; }
        .se-search-field select, .se-search-field input { width: 100%; min-height: 24px; border: 0; background: transparent; color: #17332c; font-weight: 750; outline: 0; cursor: pointer; }
        .se-search-submit { height: 48px; padding: 0 24px; border-radius: 15px; box-shadow: 0 8px 18px rgba(5,150,105,.2); }

        /* SECTIONS & GRIDS */
        .se-section { padding: 44px 0; }
        .se-section-compact { padding: 28px 0 48px; }
        .se-section-head { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 18px; }
        .se-section-head h2 { font-size: 20px; font-weight: 900; display: inline-flex; align-items: center; gap: 8px; }
        .se-section-sub { font-size: 13px; color: #6b7280; margin-top: 4px; }
        .se-section-sub strong { color: #059669; }
        .se-sports-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 18px; }
        .se-venues-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 22px; }

        /* FILTER BAR */
        .se-filter-bar {
          display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;
          background: white; border: 1px solid #e5e7eb; border-radius: 14px; padding: 10px 14px; margin-bottom: 20px;
        }
        .se-filter-group { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; flex: 1; }
        .se-filter-input {
          display: inline-flex; align-items: center; gap: 7px; background: #f8fafc;
          border: 1px solid #e5e7eb; border-radius: 9px; padding: 0 11px; height: 36px; min-width: 220px;
        }
        .se-filter-input input { border: 0; background: transparent; outline: 0; width: 100%; font-size: 13px; }
        .se-filter-select {
          height: 36px; border: 1px solid #e5e7eb; border-radius: 9px;
          background: #f8fafc; padding: 0 10px; font-size: 13px; font-weight: 600; cursor: pointer; outline: 0;
        }
        .se-filter-bar .se-btn { height: 34px; padding: 0 12px; font-size: 12px; }

        /* CARDS */
        .se-card {
          background: white; border: 1px solid #e5e7eb; border-radius: 18px; overflow: hidden;
          box-shadow: 0 2px 10px rgba(0,0,0,.04);
          transition: transform .3s cubic-bezier(.4,0,.2,1), box-shadow .3s cubic-bezier(.4,0,.2,1), border-color .3s;
        }
        .se-card:hover { transform: translateY(-5px); box-shadow: 0 14px 30px rgba(0,0,0,.1); border-color: #d1fae5; }
        .se-card:hover .se-card-media img { transform: scale(1.06); }
        .se-card-media { position: relative; overflow: hidden; background: #e5e7eb; }
        .se-card-media::after { content: ""; position: absolute; inset: 0; pointer-events: none; background: linear-gradient(to top, rgba(0,0,0,.62), transparent 55%); }
        .se-sport-card { cursor: pointer; display: flex; flex-direction: column; }
        .se-sport-card.selected { border: 2px solid #059669; box-shadow: 0 8px 22px rgba(5,150,105,.18); }
        .se-sport-card .se-card-media { height: 118px; }
        .se-sport-title { position: relative; z-index: 1; margin-top: -28px; padding: 0 14px 8px; color: white; font-weight: 800; font-size: 15px; text-shadow: 0 1px 4px rgba(0,0,0,.45); }
        .se-sport-sub { padding: 8px 14px 14px; font-size: 12px; color: #6b7280; }
        .se-venue-card { display: flex; flex-direction: column; }
        .se-venue-card .se-card-media { height: 182px; }
        .se-badge { position: absolute; z-index: 1; top: 12px; left: 12px; background: #059669; color: white; font-size: 11px; font-weight: 800; padding: 4px 10px; border-radius: 999px; box-shadow: 0 2px 8px rgba(0,0,0,.15); }
        .se-distance-pill {
          position: absolute; z-index: 1; bottom: 10px; right: 12px;
          background: rgba(17, 24, 39, 0.8); color: #fde68a;
          font-size: 11px; font-weight: 800; padding: 3px 9px; border-radius: 999px;
          backdrop-filter: blur(4px);
        }
        .se-fav-btn { position: absolute; z-index: 1; top: 12px; right: 12px; }
        .se-rating { position: relative; z-index: 1; margin-top: -26px; padding: 0 14px 8px; color: white; font-size: 12px; font-weight: 700; display: flex; align-items: center; gap: 4px; text-shadow: 0 1px 3px rgba(0,0,0,.5); }
        .se-rating span { color: #e5e7eb; font-weight: 400; }
        .se-venue-body { padding: 14px 16px 16px; display: flex; flex-direction: column; flex: 1; justify-content: space-between; gap: 14px; }
        .se-venue-body h3 { font-size: 16px; font-weight: 800; line-height: 1.35; }
        .se-venue-address { margin-top: 6px; font-size: 12px; color: #6b7280; display: flex; align-items: flex-start; gap: 5px; }
        .se-venue-address svg { flex-shrink: 0; margin-top: 2px; color: #059669; }
        .se-coords-tag { display: inline-flex; align-items: center; gap: 5px; margin-top: 6px; font-size: 11px; color: #047857; background: #ecfdf5; border: 1px solid #a7f3d0; padding: 2px 8px; border-radius: 6px; font-weight: 600; }
        .se-venue-foot { border-top: 1px solid #f3f4f6; padding-top: 12px; display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
        .se-venue-actions { display: inline-flex; align-items: center; gap: 6px; }
        .se-price-label { display: block; font-size: 10px; font-weight: 700; text-transform: uppercase; color: #9ca3af; }
        .se-price { font-size: 15px; font-weight: 900; color: #059669; }
        .se-venue-foot .se-btn { height: 34px; padding: 0 11px; font-size: 12px; border-radius: 9px; }

        /* NOTICE & EMPTY */
        .se-notice { display: flex; align-items: center; justify-content: space-between; gap: 12px; background: #fffbeb; border: 1px solid #fde68a; color: #92400e; border-radius: 12px; padding: 10px 14px; margin-bottom: 18px; font-size: 12.5px; }
        .se-notice .se-btn { height: 30px; padding: 0 12px; font-size: 12px; border-radius: 8px; }
        .se-empty { background: white; border: 2px dashed #cbd5e1; border-radius: 20px; padding: 36px 24px; text-align: center; }
        .se-empty svg { color: #ef4444; margin: 0 auto 10px; display: block; }
        .se-empty h3 { font-size: 16px; font-weight: 800; }
        .se-empty p { margin-top: 6px; font-size: 13px; color: #6b7280; }
        .se-empty-actions { margin-top: 16px; display: flex; justify-content: center; gap: 10px; flex-wrap: wrap; }

        /* TOURNAMENT BANNER */
        .se-banner {
          min-height: 230px; border-radius: 24px; overflow: hidden; padding: 28px 40px;
          color: white; display: flex; align-items: center; box-shadow: 0 12px 30px rgba(0,0,0,.12);
          transition: transform .35s ease, box-shadow .35s ease;
          background: linear-gradient(90deg, rgba(4,120,87,.95), rgba(5,150,105,.84) 60%, rgba(0,0,0,.45)), url("https://images.unsplash.com/photo-1517466787929-bc90951d0974?auto=format&fit=crop&w=1200&q=80") center/cover;
        }
        .se-banner:hover { transform: translateY(-3px); box-shadow: 0 18px 36px rgba(0,0,0,.16); }
        .se-banner-tag { background: #fbbf24; color: #111827; font-size: 11px; font-weight: 900; padding: 4px 12px; border-radius: 999px; display: inline-flex; align-items: center; gap: 6px; }
        .se-banner h2 { margin-top: 10px; font-size: clamp(20px, 2.5vw, 26px); font-weight: 900; text-shadow: 0 2px 6px rgba(0,0,0,.35); }
        .se-banner p { margin-top: 6px; font-size: 13px; color: #f3f4f6; }
        .se-banner .se-btn { margin-top: 16px; height: 40px; padding: 0 20px; }

        /* FOOTER */
        .se-footer { background: #047857; color: white; padding: 42px 0 24px; }
        .se-footer-grid { display: grid; grid-template-columns: 2fr repeat(3, 1fr); gap: 32px; padding-bottom: 28px; border-bottom: 1px solid rgba(255,255,255,.16); }
        .se-footer-brand { display: flex; align-items: center; gap: 10px; font-size: 17px; font-weight: 900; }
        .se-footer-brand > span:first-child { width: 32px; height: 32px; border-radius: 8px; background: #10b981; display: grid; place-items: center; }
        .se-footer-desc { margin-top: 10px; font-size: 12px; color: #d1fae5; max-width: 300px; }
        .se-footer h4 { font-size: 14px; font-weight: 800; color: #facc15; margin-bottom: 10px; }
        .se-footer-links { display: flex; flex-direction: column; gap: 8px; font-size: 13px; color: #ecfdf5; }
        .se-footer-links button { border: 0; background: transparent; padding: 0; text-align: left; cursor: pointer; color: inherit; display: inline-flex; align-items: center; gap: 5px; }
        .se-footer-links button:hover { color: #facc15; text-decoration: underline; }
        .se-footer-bottom { padding-top: 18px; text-align: center; font-size: 12px; color: #d1fae5; }

        /* CHAT WIDGET & TOAST */
        .se-chat { position: fixed; right: 24px; bottom: 24px; z-index: 1200; }
        .se-chat-fab { width: 56px; height: 56px; border-radius: 50%; border: 0; cursor: pointer; background: #059669; color: white; display: grid; place-items: center; box-shadow: 0 8px 24px rgba(5,150,105,.45); animation: se-pulse 2.2s infinite; transition: transform .25s, background .2s; }
        .se-chat-fab:hover { transform: scale(1.08); background: #047857; animation: none; }
        .se-chat-box { width: 360px; max-width: calc(100vw - 32px); height: 470px; max-height: calc(100vh - 96px); background: white; border: 1px solid #e5e7eb; border-radius: 18px; overflow: hidden; display: flex; flex-direction: column; box-shadow: 0 20px 44px rgba(0,0,0,.22); animation: se-pop .25s cubic-bezier(.16,1,.3,1); }
        .se-chat-head { background: #047857; color: white; padding: 14px 16px; display: flex; align-items: center; justify-content: space-between; }
        .se-chat-head-info { display: flex; align-items: center; gap: 10px; }
        .se-chat-head-icon { width: 32px; height: 32px; border-radius: 50%; background: #10b981; display: grid; place-items: center; }
        .se-chat-head h4 { font-size: 13.5px; font-weight: 800; }
        .se-chat-head span { font-size: 10.5px; color: #6ee7b7; font-weight: 700; }
        .se-chat-close { border: 0; background: transparent; color: white; cursor: pointer; padding: 4px; border-radius: 6px; display: grid; place-items: center; }
        .se-chat-close:hover { background: rgba(255,255,255,.15); }
        .se-chat-messages { flex: 1; overflow-y: auto; padding: 14px; background: #f9fafb; display: flex; flex-direction: column; gap: 10px; }
        .se-msg-row { display: flex; animation: se-msg .25s ease both; }
        .se-msg-row.user { justify-content: flex-end; }
        .se-msg-row.bot { justify-content: flex-start; }
        .se-msg { max-width: 84%; padding: 9px 13px; border-radius: 13px; font-size: 12.5px; white-space: pre-line; word-break: break-word; }
        .se-msg-row.user .se-msg { background: #059669; color: white; border-bottom-right-radius: 4px; }
        .se-msg-row.bot .se-msg { background: white; color: #111827; border: 1px solid #e5e7eb; border-bottom-left-radius: 4px; }
        .se-msg.error { background: #fef2f2; color: #b91c1c; border-color: #fecaca; }
        .se-typing { display: inline-flex; align-items: center; gap: 4px; background: white; border: 1px solid #e5e7eb; border-radius: 13px; border-bottom-left-radius: 4px; padding: 10px 14px; align-self: flex-start; }
        .se-typing span { width: 6px; height: 6px; border-radius: 50%; background: #059669; animation: se-dot 1.2s infinite ease-in-out; }
        .se-typing span:nth-child(2) { animation-delay: .15s; }
        .se-typing span:nth-child(3) { animation-delay: .3s; }
        .se-quick { display: flex; flex-wrap: wrap; gap: 6px; padding: 8px 12px 0; background: #fff; }
        .se-quick button { border: 1px solid #d1fae5; background: #ecfdf5; color: #047857; font-size: 11px; font-weight: 700; padding: 5px 10px; border-radius: 999px; cursor: pointer; transition: background .2s; }
        .se-quick button:hover:not(:disabled) { background: #d1fae5; }
        .se-chat-form { padding: 10px 12px; background: white; border-top: 1px solid #e5e7eb; display: flex; align-items: center; gap: 8px; }
        .se-chat-form input { flex: 1; height: 36px; background: #f3f4f6; border: 1px solid #d1d5db; border-radius: 9px; padding: 0 11px; font-size: 12.5px; outline: 0; }
        .se-chat-form input:focus { border-color: #059669; background: white; }
        .se-chat-form button { width: 36px; height: 36px; padding: 0; border-radius: 9px; flex-shrink: 0; }
        .se-toast { position: fixed; left: 24px; bottom: 24px; z-index: 1500; max-width: min(440px, calc(100vw - 48px)); background: #064e3b; color: white; border: 1px solid #10b981; border-radius: 14px; padding: 13px 18px; font-size: 13px; font-weight: 700; box-shadow: 0 14px 32px rgba(6,78,59,.35); display: flex; align-items: center; gap: 10px; animation: se-toast 3.5s ease forwards; }
        .se-toast svg { flex-shrink: 0; color: #34d399; }

        /* RESPONSIVE */
        @media (max-width: 1024px) {
          .se-sports-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .se-venues-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .se-footer-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        }
        @media (max-width: 860px) {
          .se-nav { display: none; }
          .se-user-chip .se-user-name { max-width: 96px; }
          .se-search { border-radius: 22px; padding: 14px; grid-template-columns: 1fr; gap: 12px; }
          .se-search-field { border-right: 0; border-bottom: 1px solid #e5e7eb; padding: 0 0 10px; }
          .se-search-field:nth-child(3) { border-bottom: 0; padding-bottom: 0; }
          .se-search-submit { width: 100%; border-radius: 12px; }
        }
        @media (max-width: 600px) {
          .se-container { width: calc(100% - 32px); }
          .se-brand-slogan { display: none; }
          .se-sports-grid, .se-venues-grid, .se-footer-grid { grid-template-columns: 1fr; }
          .se-banner { padding: 24px; }
          .se-chat { right: 16px; bottom: 16px; }
          .se-toast { left: 16px; bottom: 16px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .se-home *, .se-home *::before, .se-home *::after { animation-duration: .01ms !important; transition-duration: .01ms !important; }
          html { scroll-behavior: auto; }
        }
      `}</style>

      {/* HEADER */}
      <header className={`se-header ${scrolled ? "scrolled" : ""}`}>
        <div className="se-container se-header-inner">
          <div className="se-brand" onClick={() => goTo("/")}>
            <div className="se-brand-icon"><Volleyball size={22} /></div>
            <div>
              <div className="se-brand-name">Sport<span style={{ color: "#facc15" }}>Event</span></div>
              <div className="se-brand-slogan">Kết nối đam mê - Lan tỏa thể thao</div>
            </div>
          </div>

          <nav className="se-nav" aria-label="Điều hướng chính">
            <button type="button" onClick={() => goTo("/")}><Volleyball size={15} /> Trang chủ</button>
            <button type="button" onClick={handleGoToVenues}>
              {!isLoggedIn && <Lock size={13} />}
              <Calendar size={15} /> Đặt sân
            </button>
            <button type="button" onClick={handleGoToTournaments}>
              {!isLoggedIn && <Lock size={13} />}
              <Trophy size={15} /> Giải đấu
            </button>
            <button type="button" onClick={() => goTo("/shop")}>🛒 Cửa hàng</button>
            <button type="button" onClick={() => goTo("/news")}><Search size={15} /> Tin tức</button>
          </nav>

          <div className="se-header-actions">
            <div className="se-gps-group">
              <button type="button" className="se-btn se-btn-outline" onClick={() => handleDetectGPS()} disabled={locating}>
                {locating ? <LoaderCircle size={15} className="se-spin" /> : <Navigation size={15} />}
                <span>{locating ? "Đang định vị..." : (locationLabel || "Định vị GPS")}</span>
              </button>
              {userCoords && (
                <a
                  href={`https://www.google.com/maps?q=${userCoords.lat},${userCoords.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="se-btn se-btn-outline"
                  title="Xem vị trí hiện tại trên Google Maps"
                  style={{ padding: "0 11px" }}
                >
                  <MapPin size={15} />
                </a>
              )}
            </div>

            {user ? (
              <div className="se-user-chip">
                <button
                  type="button"
                  onClick={() => goTo(getDashboardPath())}
                  style={{ display: "inline-flex", alignItems: "center", gap: 7, background: "transparent", border: 0, color: "inherit", cursor: "pointer", padding: 0 }}
                  title="Mở bảng điều khiển tài khoản"
                >
                  <div className="se-avatar">{user.name.charAt(0).toUpperCase()}</div>
                  <span className="se-user-name" title={user.name}>{user.name}</span>
                  <span style={{ fontSize: 10.5, fontWeight: 800, background: "rgba(16,185,129,0.28)", color: "#a7f3d0", padding: "2px 7px", borderRadius: 999 }}>
                    {getDashboardLabel()}
                  </span>
                </button>
                <button type="button" className="se-logout" onClick={handleLogout} title="Đăng xuất" aria-label="Đăng xuất">
                  <LogOut size={14} />
                </button>
              </div>
            ) : (
              <>
                <button type="button" className="se-btn se-btn-outline" onClick={() => goTo("/login")}>
                  <LogIn size={15} /> Đăng nhập
                </button>
                <button type="button" className="se-btn se-btn-primary" onClick={() => goTo("/register")}>
                  <UserPlus size={15} /> Đăng ký
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* HERO + TÌM KIẾM */}
      <section className="se-hero">
        <div className="se-container" style={{ textAlign: "center" }}>
          <h1>
            Đặt sân thể thao <br />
            <span className="se-hero-highlight">Nhanh chóng - Tiện lợi</span>
          </h1>
          <p>Tìm sân còn trống gần bạn, xem giá rõ ràng và mở chỉ đường trực tiếp trên Google Maps.</p>

          <div className="se-search" style={{ textAlign: "left" }}>
            <div className="se-search-field">
              <Volleyball color="#059669" size={18} />
              <div>
                <label htmlFor="se-sport-select">Môn thể thao</label>
                <select id="se-sport-select" value={sportFilter} onChange={(e) => setSportFilter(e.target.value)}>
                  <option value="all">Tất cả môn thể thao</option>
                  {sportsCatalog.map((s) => <option key={s.id} value={String(s.id)}>{s.name}</option>)}
                </select>
              </div>
            </div>

            <div className="se-search-field">
              <MapPin color="#059669" size={18} />
              <div>
                <label htmlFor="se-province-select">{locationLabel ? `Khu vực · ${locationLabel}` : "Khu vực / Tỉnh thành"}</label>
                <select id="se-province-select" value={selectedProvince} onChange={handleProvinceChange}>
                  <option value="">Toàn quốc ({venues.length} sân)</option>
                  {provinceOptions.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}{provinceCounts[p.id] ? ` (${provinceCounts[p.id]})` : ""}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="se-search-field">
              <Calendar color="#059669" size={18} />
              <div>
                <label htmlFor="se-date-input">Chọn ngày</label>
                <input id="se-date-input" type="date" value={searchDate} onChange={(e) => setSearchDate(e.target.value)} />
              </div>
            </div>

            <button type="button" className="se-btn se-btn-primary se-search-submit" onClick={handleSearchClick}>
              <Search size={16} /> Tìm kiếm
            </button>
          </div>
        </div>
      </section>

      {recentBookings.length > 0 && <section className="se-section" style={{ paddingBottom: 8 }}>
        <div className="se-container">
          <div className="se-section-head"><div><h2><Calendar size={18} color="#059669"/> Lịch đặt gần đây của bạn</h2><p className="se-section-sub">Đơn mới nhất được đồng bộ từ tài khoản của bạn.</p></div><button type="button" className="se-btn-ghost" onClick={() => goTo("/my-bookings")}>Xem toàn bộ lịch sử <ChevronRight size={15}/></button></div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(240px,1fr))", gap: 12 }}>{recentBookings.map((booking) => <article key={booking.id} className="se-card" style={{ padding: 16 }}><div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><strong>{booking.venueName || "Sân thể thao"}</strong><span style={{ fontSize: 11, fontWeight: 800, color: booking.status === "CONFIRMED" ? "#047857" : booking.status === "CANCELLED" ? "#be123c" : "#a16207" }}>{({ PENDING: "Chờ xác nhận", CONFIRMED: "Đã xác nhận", COMPLETED: "Hoàn tất", CANCELLED: "Đã hủy" })[booking.status] || booking.status}</span></div><p style={{ marginTop: 6, color: "#64748b", fontSize: 12 }}>{booking.bookingDate} · {booking.timeSlot} · {formatVND(booking.totalPrice)}</p><button type="button" className="se-btn se-btn-gray" style={{ marginTop: 10, height: 32 }} onClick={() => goTo("/my-bookings")}>Mã {booking.bookingCode || `#${booking.id}`} · Chi tiết</button></article>)}</div>
        </div>
      </section>}

      {/* MÔN THỂ THAO PHỔ BIẾN */}
      <section className="se-section">
        <div className="se-container">
          <div className="se-section-head">
            <h2><Trophy size={18} color="#d97706" /> Môn thể thao phổ biến</h2>
            {sportFilter !== "all" && (
              <button type="button" className="se-btn-ghost" onClick={() => setSportFilter("all")}>
                Xem tất cả <ChevronRight size={15} />
              </button>
            )}
          </div>

          <div className="se-sports-grid">
            {SPORTS_DATA.map((sport) => {
              const option = sportsCatalog.find((item) => normalizeText(item.name) === normalizeText(sport.name));
              const optionId = option ? String(option.id) : sport.id;
              const selected = sportFilter === optionId;
              return (
                <div
                  key={sport.id}
                  role="button"
                  tabIndex={0}
                  aria-pressed={selected}
                  className={`se-card se-sport-card ${selected ? "selected" : ""}`}
                  onClick={() => {
                    setSportFilter(selected ? "all" : optionId);
                    scrollToVenueList();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSportFilter(selected ? "all" : optionId);
                      scrollToVenueList();
                    }
                  }}
                >
                  <div className="se-card-media"><SmartImage src={sport.image} alt={sport.name} /></div>
                  <div className="se-sport-title">{sport.name}</div>
                  <div className="se-sport-sub">{sport.subtitle}</div>
                </div>
              );
            })}
          </div>
          <div style={{ marginTop: 18, borderTop: "1px solid #e5e7eb", paddingTop: 16 }}>
            <div className="se-section-head" style={{ marginBottom: 10 }}><div><h3 style={{ fontSize: 15, fontWeight: 850 }}>Đầy đủ môn thi đấu 2026</h3><p className="se-section-sub">48 môn theo chương trình Đại hội Thể thao toàn quốc lần thứ X, cập nhật từ danh mục máy chủ.</p></div><a href="https://tdtt.gov.vn/van-ban-%C4%91htttq-x/id/94327/quyet-dinh-ban-hanh-dieu-le-dai-hoi-the-thao-toan-quoc-lan-thu-x-nam-2026" target="_blank" rel="noopener noreferrer" className="se-btn-ghost">Nguồn Cục TDTT <ExternalLink size={13}/></a></div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>{sportsCatalog.map((sport) => { const selected = String(sport.id) === String(sportFilter); return <button key={sport.id} type="button" className={`se-btn ${selected ? "se-btn-primary" : "se-btn-gray"}`} style={{ height: 32, padding: "0 11px", fontSize: 12 }} onClick={() => { setSportFilter(selected ? "all" : String(sport.id)); scrollToVenueList(); }}>{sport.name}</button>; })}</div>
          </div>
        </div>
      </section>

      {/* DANH SÁCH SÂN NỔI BẬT */}
      <section id="venue-list" className="se-section-compact">
        <div className="se-container">
          <div className="se-section-head">
            <div>
              <h2><Volleyball color="#059669" size={22} /> Danh sách sân thể thao nổi bật</h2>
              <p className="se-section-sub">
                {loadingVenues
                  ? "Đang tải danh sách sân..."
                  : <>Hiển thị <strong>{filteredVenues.length}</strong> sân tại <strong>{selectedProvinceName || "Toàn quốc"}</strong> ngày <strong>{searchDate}</strong></>}
              </p>
            </div>
            <button type="button" className="se-btn-ghost" onClick={handleGoToVenues}>
              Xem tất cả sân <ChevronRight size={15} />
            </button>
          </div>

          <div className="se-filter-bar">
            <div className="se-filter-group">
              <div className="se-filter-input">
                <Search size={15} color="#6b7280" />
                <input
                  type="search"
                  placeholder="Tìm theo tên sân hoặc địa chỉ..."
                  aria-label="Tìm theo tên sân hoặc địa chỉ"
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                />
              </div>
              <span className="se-inline" style={{ color: "#6b7280", fontSize: 12.5 }}>
                <SlidersHorizontal size={14} /> Sắp xếp:
              </span>
              <select className="se-filter-select" aria-label="Sắp xếp sân" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                <option value="default">Mặc định</option>
                {userCoords && <option value="nearest">Gần vị trí của bạn nhất</option>}
                <option value="priceAsc">Giá thấp đến cao</option>
                <option value="priceDesc">Giá cao đến thấp</option>
                <option value="rating">Đánh giá cao nhất</option>
              </select>
            </div>
            {(sportFilter !== "all" || selectedProvince || keyword || sortBy !== "default") && (
              <button type="button" className="se-btn se-btn-gray" onClick={resetFilters}>Xóa bộ lọc</button>
            )}
          </div>

          {venueError && !loadingVenues && (
            <div className="se-notice" role="status">
              <span>{venueError}</span>
              <button type="button" className="se-btn se-btn-gray" onClick={() => window.location.reload()}>Tải lại</button>
            </div>
          )}

          {loadingVenues ? (
            <div className="se-empty">
              <LoaderCircle size={28} className="se-spin" style={{ color: "#059669" }} />
              <p>Đang tải danh sách sân...</p>
            </div>
          ) : filteredVenues.length > 0 ? (
            <div className="se-venues-grid">
              {filteredVenues.map((venue) => {
                const isFav = favorites.has(venue.id);
                const mapsUrl = buildGoogleMapsUrl({
                  lat: venue.lat,
                  lng: venue.lng,
                  address: venue.address,
                  name: venue.name,
                  userCoords
                });

                return (
                  <div key={venue.id} className="se-card se-venue-card">
                    <div className="se-card-media">
                      <SmartImage src={venue.image} alt={venue.name} />
                      {venue.badge && <span className="se-badge">{venue.badge}</span>}
                      {typeof venue.distanceKm === "number" && (
                        <span className="se-distance-pill">Cách bạn ~{venue.distanceKm} km</span>
                      )}
                      <button
                        type="button"
                        className={`se-icon-btn se-fav-btn ${isFav ? "active" : ""}`}
                        aria-label={isFav ? "Bỏ yêu thích" : "Yêu thích"}
                        aria-pressed={isFav}
                        onClick={(e) => toggleFavorite(venue, e)}
                      >
                        <Heart size={16} fill={isFav ? "currentColor" : "none"} />
                      </button>
                    </div>
                    {venue.reviews > 0 && venue.rating > 0 && (
                      <div className="se-rating">
                        <Star size={14} fill="#facc15" color="#facc15" />
                        {venue.rating.toFixed(1)}
                        {venue.reviews > 0 && <span>({venue.reviews} đánh giá)</span>}
                      </div>
                    )}
                    <div className="se-venue-body">
                      <div>
                        <h3>{venue.name}</h3>
                        <p className="se-venue-address">
                          <MapPin size={14} />
                          <span>{venue.address}</span>
                        </p>
                        {typeof venue.lat === "number" && typeof venue.lng === "number" && (
                          <span className="se-coords-tag">
                            GPS: {venue.lat.toFixed(4)}, {venue.lng.toFixed(4)}
                          </span>
                        )}
                      </div>
                      <div className="se-venue-foot">
                        <div>
                          <span className="se-price-label">Giá tham khảo</span>
                          <span className="se-price">{formatVND(venue.price)}</span>
                        </div>
                        <div className="se-venue-actions">
                          <a
                            href={mapsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="se-btn se-btn-map"
                            title="Mở địa chỉ & chỉ đường trên Google Maps"
                          >
                            <ExternalLink size={13} /> Google Maps
                          </a>
                          <button type="button" className="se-btn se-btn-primary" onClick={() => handleBooking(venue)}>
                            {!isLoggedIn && <Lock size={12} />} Đặt sân <ChevronRight size={14} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="se-empty">
              <AlertCircle size={30} />
              <h3>{venues.length === 0 ? "Chưa có sân đã xác minh" : "Chưa có sân phù hợp"}</h3>
              <p>{venues.length === 0 ? "Danh sách chỉ hiển thị cơ sở đã xác nhận giá, khung giờ và tọa độ. Chủ sân có thể đăng nhập để cập nhật thông tin thật." : "Chưa tìm thấy sân theo điều kiện bạn chọn. Bạn có thể đổi bộ lọc hoặc xem sân tại TP. Hồ Chí Minh."}</p>
              <div className="se-empty-actions">
                {selectedProvince !== "hcm" && (
                  <button type="button" className="se-btn se-btn-primary" onClick={() => { setSelectedProvince("hcm"); }}>
                    Xem sân TP. Hồ Chí Minh
                  </button>
                )}
                <button type="button" className="se-btn se-btn-gray" onClick={resetFilters}>Đặt lại bộ lọc</button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* BANNER GIẢI ĐẤU (BẮT BUỘC ĐĂNG NHẬP) */}
      <section className="se-section-compact">
        <div className="se-container">
          <div className="se-banner">
            <div>
              <span className="se-banner-tag"><Trophy size={14} /> GIẢI ĐẤU THỂ THAO</span>
              <h2>SPORT EVENT CUP - TOÀN QUỐC</h2>
              <p>
                {isLoggedIn
                  ? "Xem lịch thi đấu, bảng xếp hạng và đăng ký đội tham gia giải đấu."
                  : "Vui lòng đăng nhập tài khoản để xem giải đấu và đăng ký đội tham gia."}
              </p>
              <button type="button" className="se-btn se-btn-gold" onClick={handleGoToTournaments}>
                {!isLoggedIn && <Lock size={14} />}
                <span>{isLoggedIn ? "Vào trang giải đấu" : "Đăng nhập để vào giải đấu"}</span>
                <ChevronRight size={15} />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="se-footer">
        <div className="se-container">
          <div className="se-footer-grid">
            <div>
              <div className="se-footer-brand">
                <span><Volleyball size={17} /></span>
                <span>Sport<span style={{ color: "#facc15" }}>Event</span></span>
              </div>
              <p className="se-footer-desc">
                Nền tảng đặt sân thể thao và tổ chức giải đấu. Kết nối đam mê, lan tỏa thể thao.
              </p>
            </div>
            <div>
              <h4>Khám phá</h4>
              <div className="se-footer-links">
                <button type="button" onClick={handleGoToVenues}>
                  {!isLoggedIn && <Lock size={12} />} Đặt sân thể thao
                </button>
                <button type="button" onClick={handleGoToTournaments}>
                  {!isLoggedIn && <Lock size={12} />} Giải đấu
                </button>
                <button type="button" onClick={() => goTo("/news")}>Tin tức</button>
              </div>
            </div>
            <div>
              <h4>Tài khoản</h4>
              <div className="se-footer-links">
                {user ? (
                  <>
                    <span className="se-inline"><User size={14} /> {user.name}</span>
                    <button type="button" onClick={handleLogout}>Đăng xuất</button>
                  </>
                ) : (
                  <>
                    <button type="button" onClick={() => goTo("/login")}>Đăng nhập</button>
                    <button type="button" onClick={() => goTo("/register")}>Đăng ký</button>
                  </>
                )}
              </div>
            </div>
            <div>
              <h4>Hỗ trợ</h4>
              <div className="se-footer-links">
                <button type="button" onClick={openChat}>Chat với Bé 2</button>
                <span>Hotline: 1900 1234</span>
                <span>Email: support@sportevent.vn</span>
              </div>
            </div>
          </div>
          <div className="se-footer-bottom">© 2026 SportEvent. Tất cả các quyền được bảo lưu.</div>
        </div>
      </footer>

      {/* CHATBOT BÉ 2 (SỬ DỤNG KHÔNG CẦN ĐĂNG NHẬP) */}
      <div className="se-chat">
        {!isChatOpen ? (
          <button
            type="button"
            className="se-chat-fab"
            onClick={openChat}
            aria-label="Mở chat với Bé 2"
          >
            <Bot size={25} />
          </button>
        ) : (
          <div
            className="se-chat-box"
            role="dialog"
            aria-modal="false"
            aria-label="Chat với trợ lý Bé 2"
          >
            <div className="se-chat-head">
              <div className="se-chat-head-info">
                <div className="se-chat-head-icon">
                  <Bot size={17} />
                </div>
                <div>
                  <h4>Bé 2 (AI Assistant)</h4>
                  <span style={{ color: chatStatus === "offline" ? "#fecaca" : undefined }}>
                    {chatStatus === "checking" ? "● Đang kết nối..." : chatStatus === "offline" ? "● Chưa kết nối máy chủ" : chatStatus === "gemini" ? "● Gemini đang trả lời" : chatStatus === "fallback" ? "● Gemini tạm lỗi · đang dùng trợ lý dự phòng" : chatStatus === "gemini-configured" ? "● Gemini đã cấu hình · kiểm tra khi gửi" : "● Trợ lý nội bộ · chưa cấu hình Gemini"}
                  </span>
                </div>
              </div>
              <button
                type="button"
                className="se-chat-close"
                onClick={() => setIsChatOpen(false)}
                aria-label="Đóng chat"
              >
                <X size={17} />
              </button>
            </div>

            <div className="se-chat-messages" aria-live="polite">
              {messages.map((message, index) => (
                <div key={index} className={`se-msg-row ${message.sender}`}>
                  <div className={`se-msg ${message.isError ? "error" : ""}`}>
                    {message.text}
                  </div>
                </div>
              ))}

              {sendingChat && (
                <div className="se-typing" aria-label="Bé 2 đang trả lời">
                  <span />
                  <span />
                  <span />
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {messages.length === 1 && !sendingChat && (
              <div className="se-quick">
                {QUICK_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => sendChat(q)}
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}

            <form className="se-chat-form" onSubmit={handleSendMessage}>
              <input
                ref={chatInputRef}
                type="text"
                placeholder="Nhập câu hỏi cho Bé 2..."
                aria-label="Nhập câu hỏi cho Bé 2"
                value={chatInput}
                disabled={sendingChat}
                onChange={(e) => setChatInput(e.target.value)}
              />
              <button
                type="submit"
                className="se-btn se-btn-primary"
                disabled={sendingChat || !chatInput.trim()}
                aria-label="Gửi tin nhắn"
              >
                <Send size={15} />
              </button>
            </form>
          </div>
        )}
      </div>

      {/* TOAST */}
      {toast && (
        <div key={toast.id} className="se-toast" role="status" aria-live="polite">
          <Sparkles size={18} />
          <span>{toast.text}</span>
        </div>
      )}
    </div>
  );
}
