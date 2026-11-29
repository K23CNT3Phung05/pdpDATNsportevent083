import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Mail, Lock, User, Phone, ArrowLeft, Volleyball } from "lucide-react";

export default function RegisterPage() {
  const navigate = useNavigate();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  const handleRegister = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (password !== confirmPassword) {
      setError("Mật khẩu xác nhận không trùng khớp!");
      return;
    }

    setLoading(true);

    // Chuẩn bị payload khớp với UserCreateRequest DTO ở backend
    const userCreateRequest = {
      fullName: fullName,
      email: email,
      phone: phoneNumber,
      password: password
    };

    try {
      const response = await fetch("http://localhost:8080/api/auth/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(userCreateRequest),
      });

      const data = await response.json();

      if (response.status === 201 || response.ok) {
        // Lưu token nếu AuthResponse tự động đăng nhập
        if (data.accessToken || data.token) {
          localStorage.setItem("token", data.accessToken || data.token);
          if (data.role) localStorage.setItem("role", data.role);
          if (data.user) localStorage.setItem("user", JSON.stringify(data.user));
        }

        setSuccess("Tạo tài khoản thành công! Đang chuyển hướng...");
        setTimeout(() => {
          navigate("/login");
        }, 1200);
      } else {
        setError(data.message || "Đăng ký thất bại. Vui lòng kiểm tra lại dữ liệu!");
      }
    } catch (err) {
      console.error("Lỗi đăng ký:", err);
      setError("Không thể kết nối đến máy chủ Backend (http://localhost:8080). Hãy kiểm tra lại Server Spring Boot!");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ backgroundColor: '#090d16', minHeight: '100vh', display: 'grid', placeItems: 'center', padding: '20px', fontFamily: 'Inter, system-ui, sans-serif', color: '#f8fafc' }}>
      <div style={{ backgroundColor: '#111827', border: '1px solid #1f2937', borderRadius: '24px', maxWidth: '440px', width: '100%', padding: '36px', boxShadow: '0 25px 50px rgba(0,0,0,0.5)', position: 'relative' }}>
        
        <button onClick={() => navigate("/")} style={{ position: 'absolute', top: '24px', left: '24px', background: 'none', border: 'none', color: '#9ca3af', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: '600' }}>
          <ArrowLeft size={16} /> Trang chủ
        </button>

        <div style={{ textAlign: 'center', marginTop: '10px', marginBottom: '20px' }}>
          <div style={{ width: '48px', height: '48px', borderRadius: '12px', backgroundColor: '#10b981', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: '#fff', marginBottom: '10px' }}>
            <Volleyball size={26} />
          </div>
          <span style={{ display: 'block', fontSize: '11px', fontWeight: '800', color: '#10b981', textTransform: 'uppercase', letterSpacing: '1px' }}>Tham gia SportEvent</span>
          <h2 style={{ fontSize: '22px', fontWeight: '900', color: '#fff', margin: '4px 0 0 0' }}>Tạo tài khoản mới</h2>
        </div>

        {error && (
          <div style={{ backgroundColor: 'rgba(239,68,68,0.15)', border: '1px solid #ef4444', color: '#fca5a5', padding: '10px 14px', borderRadius: '10px', fontSize: '13px', marginBottom: '16px', textAlign: 'center' }}>
            {error}
          </div>
        )}

        {success && (
          <div style={{ backgroundColor: 'rgba(16,185,129,0.15)', border: '1px solid #10b981', color: '#34d399', padding: '10px 14px', borderRadius: '10px', fontSize: '13px', marginBottom: '16px', textAlign: 'center' }}>
            {success}
          </div>
        )}

        <form onSubmit={handleRegister} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: '800', color: '#9ca3af', marginBottom: '4px' }}>HỌ VÀ TÊN</label>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <User size={18} color="#6b7280" style={{ position: 'absolute', left: '12px' }} />
              <input 
                type="text" 
                placeholder="Nguyễn Văn A" 
                value={fullName} 
                onChange={(e) => setFullName(e.target.value)}
                style={{ width: '100%', backgroundColor: '#1f2937', border: '1px solid #374151', padding: '11px 11px 11px 40px', borderRadius: '10px', color: '#fff', fontSize: '13px', outline: 'none' }}
                required
              />
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: '800', color: '#9ca3af', marginBottom: '4px' }}>EMAIL</label>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <Mail size={18} color="#6b7280" style={{ position: 'absolute', left: '12px' }} />
              <input 
                type="email" 
                placeholder="user@gmail.com" 
                value={email} 
                onChange={(e) => setEmail(e.target.value)}
                style={{ width: '100%', backgroundColor: '#1f2937', border: '1px solid #374151', padding: '11px 11px 11px 40px', borderRadius: '10px', color: '#fff', fontSize: '13px', outline: 'none' }}
                required
              />
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: '800', color: '#9ca3af', marginBottom: '4px' }}>SỐ ĐIỆN THOẠI</label>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <Phone size={18} color="#6b7280" style={{ position: 'absolute', left: '12px' }} />
              <input 
                type="tel" 
                placeholder="0987654321" 
                value={phoneNumber} 
                onChange={(e) => setPhoneNumber(e.target.value)}
                style={{ width: '100%', backgroundColor: '#1f2937', border: '1px solid #374151', padding: '11px 11px 11px 40px', borderRadius: '10px', color: '#fff', fontSize: '13px', outline: 'none' }}
              />
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: '800', color: '#9ca3af', marginBottom: '4px' }}>MẬT KHẨU</label>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <Lock size={18} color="#6b7280" style={{ position: 'absolute', left: '12px' }} />
              <input 
                type="password" 
                placeholder="••••••••" 
                value={password} 
                onChange={(e) => setPassword(e.target.value)}
                style={{ width: '100%', backgroundColor: '#1f2937', border: '1px solid #374151', padding: '11px 11px 11px 40px', borderRadius: '10px', color: '#fff', fontSize: '13px', outline: 'none' }}
                required
              />
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: '800', color: '#9ca3af', marginBottom: '4px' }}>XÁC NHẬN MẬT KHẨU</label>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <Lock size={18} color="#6b7280" style={{ position: 'absolute', left: '12px' }} />
              <input 
                type="password" 
                placeholder="••••••••" 
                value={confirmPassword} 
                onChange={(e) => setConfirmPassword(e.target.value)}
                style={{ width: '100%', backgroundColor: '#1f2937', border: '1px solid #374151', padding: '11px 11px 11px 40px', borderRadius: '10px', color: '#fff', fontSize: '13px', outline: 'none' }}
                required
              />
            </div>
          </div>

          <button 
            type="submit" 
            disabled={loading}
            style={{ width: '100%', backgroundColor: '#10b981', color: '#fff', border: 'none', padding: '13px', borderRadius: '12px', fontWeight: '800', fontSize: '14px', cursor: 'pointer', marginTop: '6px', boxShadow: '0 4px 15px rgba(16,185,129,0.3)', opacity: loading ? 0.7 : 1 }}
          >
            {loading ? "Đang tạo tài khoản..." : "Tạo tài khoản"}
          </button>
        </form>

        <div style={{ textAlign: 'center', marginTop: '20px', fontSize: '13px', color: '#9ca3af' }}>
          Đã có tài khoản? <Link to="/login" style={{ color: '#10b981', fontWeight: '700', textDecoration: 'none' }}>Đăng nhập</Link>
        </div>

      </div>
    </div>
  );
}
