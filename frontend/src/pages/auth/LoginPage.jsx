import React, { useState } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { Mail, Lock, ArrowLeft, Volleyball, Eye, EyeOff } from "lucide-react";
import { API_BASE_URL } from "../../services/api";

const DEMO_ACCOUNTS = [
  { label: "Khách hàng", email: "customer@sportevent.vn", pass: "Customer@123" },
  { label: "Chủ sân", email: "owner@sportevent.vn", pass: "Owner@123" },
  { label: "Ban tổ chức", email: "organizer@sportevent.vn", pass: "Organizer@123" },
  { label: "Admin", email: "admin@sportevent.vn", pass: "Admin@123" },
];

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (response.ok) {
        if (data.token) localStorage.setItem("token", data.token);
        if (data.role) localStorage.setItem("role", data.role);

        localStorage.setItem("user", JSON.stringify({
          id: data.userId,
          userId: data.userId,
          fullName: data.fullName,
          email: data.email,
          role: data.role,
        }));

        const redirectFrom = location.state?.from;
        if (redirectFrom && redirectFrom !== "/login" && redirectFrom !== "/register") {
          navigate(redirectFrom, { replace: true });
        } else if (data.role === "ADMIN" || data.role === "ROLE_ADMIN") {
          navigate("/admin/dashboard");
        } else if (data.role === "OWNER" || data.role === "ROLE_OWNER") {
          navigate("/owner/dashboard");
        } else if (data.role === "ORGANIZER" || data.role === "ROLE_ORGANIZER") {
          navigate("/organizer/dashboard");
        } else {
          navigate("/");
        }
      } else {
        setError(data.message || "Tài khoản hoặc mật khẩu không chính xác!");
      }
    } catch (err) {
      console.error("Lỗi đăng nhập:", err);
      setError("Không thể kết nối tới máy chủ. Vui lòng thử lại sau.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ backgroundColor: '#090d16', minHeight: '100vh', display: 'grid', placeItems: 'center', padding: '20px', fontFamily: 'var(--se-font)', color: '#f8fafc' }}>
      <div style={{ backgroundColor: '#111827', border: '1px solid #1f2937', borderRadius: '24px', maxWidth: '440px', width: '100%', padding: '36px', boxShadow: '0 25px 50px rgba(0,0,0,0.5)', position: 'relative' }}>
        <button onClick={() => navigate("/")} style={{ position: 'absolute', top: '24px', left: '24px', background: 'none', border: 'none', color: '#9ca3af', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: '600' }}>
          <ArrowLeft size={16} /> Trang chủ
        </button>

        <div style={{ textAlign: 'center', marginTop: '10px', marginBottom: '24px' }}>
          <div style={{ width: '48px', height: '48px', borderRadius: '12px', backgroundColor: '#10b981', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: '#fff', marginBottom: '10px' }}>
            <Volleyball size={26} />
          </div>
          <span style={{ display: 'block', fontSize: '11px', fontWeight: '800', color: '#10b981', textTransform: 'uppercase', letterSpacing: '1px' }}>Hệ thống SportEvent</span>
          <h2 style={{ fontSize: '22px', fontWeight: '900', color: '#fff', margin: '4px 0 0 0' }}>Đăng nhập</h2>
        </div>

        {error && (
          <div style={{ backgroundColor: 'rgba(239,68,68,0.15)', border: '1px solid #ef4444', color: '#fca5a5', padding: '10px 14px', borderRadius: '10px', fontSize: '13px', marginBottom: '16px', textAlign: 'center' }}>
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: '800', color: '#9ca3af', marginBottom: '6px' }}>EMAIL</label>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <Mail size={18} color="#6b7280" style={{ position: 'absolute', left: '12px' }} />
              <input
                type="email"
                placeholder="user@gmail.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                style={{ width: '100%', backgroundColor: '#1f2937', border: '1px solid #374151', padding: '12px 12px 12px 40px', borderRadius: '10px', color: '#fff', fontSize: '13px', outline: 'none' }}
                required
              />
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: '800', color: '#9ca3af', marginBottom: '6px' }}>MẬT KHẨU</label>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <Lock size={18} color="#6b7280" style={{ position: 'absolute', left: '12px' }} />
              <input
                type={showPassword ? "text" : "password"}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={{ width: '100%', backgroundColor: '#1f2937', border: '1px solid #374151', padding: '12px 40px 12px 40px', borderRadius: '10px', color: '#fff', fontSize: '13px', outline: 'none' }}
                required
              />
              <button type="button" onClick={() => setShowPassword(!showPassword)} style={{ position: 'absolute', right: '12px', background: 'none', border: 'none', color: '#6b7280', cursor: 'pointer' }}>
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            style={{ width: '100%', backgroundColor: '#10b981', color: '#fff', border: 'none', padding: '13px', borderRadius: '10px', fontWeight: '800', fontSize: '14px', cursor: 'pointer', marginTop: '6px', boxShadow: '0 4px 15px rgba(16,185,129,0.3)', opacity: loading ? 0.7 : 1 }}
          >
            {loading ? "Đang xác thực..." : "Đăng nhập"}
          </button>
        </form>

        <div style={{ marginTop: '20px', paddingTop: '16px', borderTop: '1px solid #1f2937' }}>
          <div style={{ fontSize: '11px', fontWeight: '700', color: '#6b7280', marginBottom: '8px', textAlign: 'center', textTransform: 'uppercase' }}>
            Điền nhanh tài khoản mẫu
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.label}
                type="button"
                onClick={() => { setEmail(acc.email); setPassword(acc.pass); }}
                style={{ backgroundColor: '#1f2937', border: '1px solid #374151', color: '#d1d5db', padding: '7px 10px', borderRadius: '8px', fontSize: '12px', fontWeight: '600', cursor: 'pointer' }}
              >
                {acc.label}
              </button>
            ))}
          </div>
        </div>

        <div style={{ textAlign: 'center', marginTop: '18px', fontSize: '13px', color: '#9ca3af' }}>
          Chưa có tài khoản? <Link to="/register" style={{ color: '#10b981', fontWeight: '700', textDecoration: 'none' }}>Đăng ký ngay</Link>
        </div>
      </div>
    </div>
  );
}
