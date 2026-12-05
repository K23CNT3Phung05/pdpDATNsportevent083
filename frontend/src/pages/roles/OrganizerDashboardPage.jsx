import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { signOut as signOutSession } from "../../services/api";

const API = import.meta.env.VITE_API_BASE_URL || "/api";

export default function OrganizerDashboardPage() {
  const navigate = useNavigate();
  const token = localStorage.getItem("token");
  const headers = { "Content-Type": "application/json", Authorization: `Bearer ${token}` };

  const [tournaments, setTournaments] = useState([]);
  const [selectedTournament, setSelectedTournament] = useState(null);
  const [registrations, setRegistrations] = useState([]);
  const [matches, setMatches] = useState([]);
  const [standings, setStandings] = useState([]);
  const [sports, setSports] = useState([{ id: "football", name: "Bóng đá" }]);

  const [form, setForm] = useState({
    name: "",
    sport: "Bóng đá",
    location: "",
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date(Date.now() + 86400000 * 7).toISOString().slice(0, 10),
    maxTeams: 16,
    fee: 1000000,
    categories: "Sân 7 người",
    description: "",
  });

  const [matchForm, setMatchForm] = useState({
    roundName: "Vòng bảng",
    team1Name: "",
    team2Name: "",
    matchTime: new Date(Date.now() + 86400000 * 2).toISOString().slice(0, 16),
    location: "Sân số 1",
  });

  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const loadMyTournaments = async () => {
    const res = await fetch(`${API}/tournaments/my-tournaments`, { headers });
    if (res.ok) {
      const list = await res.json();
      setTournaments(list);
      if (list.length > 0 && !selectedTournament) {
        selectTournament(list[0]);
      }
    }
  };

  const selectTournament = async (t) => {
    setSelectedTournament(t);
    const [rRes, mRes, sRes] = await Promise.all([
      fetch(`${API}/tournaments/${t.id}/registrations`, { headers }),
      fetch(`${API}/matches/tournament/${t.id}`, { headers }),
      fetch(`${API}/tournaments/${t.id}/standings`, { headers }),
    ]);
    if (rRes.ok) setRegistrations(await rRes.json());
    if (mRes.ok) setMatches(await mRes.json());
    if (sRes.ok) setStandings(await sRes.json());
  };

  useEffect(() => {
    loadMyTournaments();
    fetch(`${API}/sports`).then((response) => response.ok ? response.json() : [])
      .then((items) => { if (Array.isArray(items) && items.length) setSports(items); }).catch(() => {});
  }, []);

  const handleCreateTournament = async (e) => {
    e.preventDefault();
    setNotice(""); setError("");
    const res = await fetch(`${API}/tournaments`, {
      method: "POST",
      headers,
      body: JSON.stringify({ ...form, maxTeams: Number(form.maxTeams), fee: Number(form.fee) }),
    });
    const data = await res.json();
    if (res.ok) {
      setNotice("Đã tạo giải đấu mới (chờ Admin phê duyệt).");
      setForm({ ...form, name: "", location: "", description: "" });
      loadMyTournaments();
    } else {
      setError(data?.message || "Tạo giải đấu thất bại.");
    }
  };

  const handleRegistrationDecision = async (regId, status) => {
    const res = await fetch(`${API}/tournaments/registrations/${regId}/status`, {
      method: "PUT",
      headers,
      body: JSON.stringify({ status, reason: status === "REJECTED" ? "Không đủ điều kiện" : "" }),
    });
    if (res.ok && selectedTournament) {
      setNotice("Đã cập nhật trạng thái đội đăng ký.");
      selectTournament(selectedTournament);
    }
  };

  const handleRegistrationPayment = async (regId, paymentStatus) => {
    setNotice(""); setError("");
    const res = await fetch(`${API}/tournaments/registrations/${regId}/payment-status`, {
      method: "PATCH",
      headers,
      body: JSON.stringify({ paymentStatus }),
    });
    if (res.ok && selectedTournament) {
      setNotice("Đã cập nhật tình trạng lệ phí.");
      selectTournament(selectedTournament);
    } else {
      const data = await res.json();
      setError(data?.message || "Không thể cập nhật lệ phí.");
    }
  };

  const handleCreateMatch = async (e) => {
    e.preventDefault();
    if (!selectedTournament) return;
    setNotice(""); setError("");
    const res = await fetch(`${API}/matches`, {
      method: "POST",
      headers,
      body: JSON.stringify({ ...matchForm, tournamentId: selectedTournament.id }),
    });
    const data = await res.json();
    if (res.ok) {
      setNotice("Đã tạo lịch trận đấu!");
      setMatchForm({ ...matchForm, team1Name: "", team2Name: "" });
      selectTournament(selectedTournament);
    } else {
      setError(data?.message || "Không thể tạo trận đấu.");
    }
  };

  const handleSaveScore = async (matchId) => {
    const s1 = prompt("Nhập tỷ số Đội 1:");
    const s2 = prompt("Nhập tỷ số Đội 2:");
    if (s1 === null || s2 === null) return;
    const res = await fetch(`${API}/matches/${matchId}/result`, {
      method: "PUT",
      headers,
      body: JSON.stringify({ team1Score: Number(s1), team2Score: Number(s2), status: "COMPLETED" }),
    });
    if (res.ok && selectedTournament) {
      setNotice("Đã cập nhật kết quả và bảng xếp hạng!");
      selectTournament(selectedTournament);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="bg-white p-6 rounded-2xl border border-slate-200 flex flex-wrap justify-between items-center gap-4">
          <div>
            <span className="text-xs font-extrabold uppercase tracking-wider text-teal-600">KÊNH BAN TỔ CHỨC (ORGANIZER)</span>
            <h1 className="text-2xl font-black text-slate-900 mt-1">Điều hành Giải đấu, Duyệt đội & Bảng xếp hạng</h1>
          </div>
          <div className="flex gap-2">
            <Link to="/" className="px-4 py-2 bg-slate-100 rounded-xl text-sm font-semibold text-slate-700">Trang chủ</Link>
            <Link to="/tournaments" className="px-4 py-2 bg-teal-600 text-white rounded-xl text-sm font-semibold">Xem giải công khai</Link>
            <button onClick={async () => { await signOutSession(); navigate("/"); }} className="px-4 py-2 bg-rose-50 text-rose-700 rounded-xl text-sm font-semibold">Đăng xuất</button>
          </div>
        </div>

        {notice && <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-sm font-semibold">✓ {notice}</div>}
        {error && <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-sm font-semibold">{error}</div>}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form onSubmit={handleCreateTournament} className="bg-white p-6 rounded-2xl border border-slate-200 space-y-3 h-fit">
            <h2 className="text-lg font-bold text-slate-800">Tạo giải đấu mới</h2>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Tên giải đấu *" className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm" required />
            <div className="grid grid-cols-2 gap-2">
              <select value={form.sport} onChange={(e) => setForm({ ...form, sport: e.target.value })} className="px-3 py-2 border border-slate-300 rounded-xl text-sm">
                {sports.map((sport) => <option key={sport.id} value={sport.name}>{sport.name}</option>)}
              </select>
              <input type="number" min={2} value={form.maxTeams} onChange={(e) => setForm({ ...form, maxTeams: e.target.value })} placeholder="Số đội tối đa" className="px-3 py-2 border border-slate-300 rounded-xl text-sm" required />
            </div>
            <input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="Địa điểm thi đấu" className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm" />
            <div className="grid grid-cols-2 gap-2">
              <input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} className="px-3 py-2 border border-slate-300 rounded-xl text-sm" required />
              <input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} className="px-3 py-2 border border-slate-300 rounded-xl text-sm" required />
            </div>
            <input type="number" min={0} value={form.fee} onChange={(e) => setForm({ ...form, fee: e.target.value })} placeholder="Lệ phí (VNĐ)" className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm" />
            <input value={form.categories} onChange={(e) => setForm({ ...form, categories: e.target.value })} placeholder="Hạng mục (cách nhau dấu phẩy)" className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm" />
            <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Mô tả điều lệ & giải thưởng..." rows={3} className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm" />
            <button type="submit" className="w-full py-2.5 bg-teal-600 text-white rounded-xl font-bold text-sm">Gửi tạo giải đấu</button>
          </form>

          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-3">
              <h2 className="text-lg font-bold text-slate-800">Giải đấu của tôi ({tournaments.length})</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {tournaments.map((t) => (
                  <div
                    key={t.id}
                    onClick={() => selectTournament(t)}
                    className={`p-4 border rounded-xl cursor-pointer transition ${
                      selectedTournament?.id === t.id ? "border-teal-600 bg-teal-50/40" : "border-slate-200 hover:border-teal-400"
                    }`}
                  >
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-bold text-teal-700">{t.sport}</span>
                      <span className="px-2 py-0.5 bg-slate-100 rounded-full text-xs font-bold">{t.status}</span>
                    </div>
                    <h3 className="font-bold text-slate-900 mt-1">{t.name}</h3>
                    <p className="text-xs text-slate-500 mt-1">{t.currentTeams}/{t.maxTeams} đội · {t.startDate}</p>
                  </div>
                ))}
              </div>
            </div>

            {selectedTournament && (
              <>
                <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-3">
                  <h2 className="text-lg font-bold text-slate-800">Đội đăng ký — {selectedTournament.name}</h2>
                  {registrations.length === 0 ? (
                    <p className="text-sm text-slate-500">Chưa có đội nào đăng ký.</p>
                  ) : (
                    registrations.map((r) => (
                      <div key={r.id} className="p-3 border border-slate-200 rounded-xl flex flex-wrap justify-between items-center gap-2">
                        <div>
                          <p className="font-bold text-sm">{r.teamName} ({r.regCode})</p>
                          <p className="text-xs text-slate-500">Trưởng đoàn: {r.captainName} · {r.phone} · {r.category}</p>
                          <p className="text-xs text-slate-500">Lệ phí: {Number(r.fee || 0).toLocaleString("vi-VN")}đ · {r.paymentMethod === "CASH" ? "Tiền mặt" : "Chuyển khoản"} · {r.paymentStatus === "SUCCESS" ? "Đã thu" : "Chưa thu"}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-0.5 bg-slate-100 rounded-full text-xs font-bold">{r.status}</span>
                          {r.status === "PENDING" && (
                            <>
                              <button onClick={() => handleRegistrationDecision(r.id, "APPROVED")} className="px-3 py-1 bg-emerald-600 text-white rounded-lg text-xs font-bold">Duyệt</button>
                              <button onClick={() => handleRegistrationDecision(r.id, "REJECTED")} className="px-3 py-1 bg-rose-600 text-white rounded-lg text-xs font-bold">Từ chối</button>
                            </>
                          )}
                          {r.status === "APPROVED" && r.paymentStatus !== "SUCCESS" && (
                            <button onClick={() => handleRegistrationPayment(r.id, "SUCCESS")} className="px-3 py-1 bg-teal-700 text-white rounded-lg text-xs font-bold">Xác nhận đã thu</button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
                  <h2 className="text-lg font-bold text-slate-800">Lịch thi đấu & Nhập kết quả</h2>
                  <form onSubmit={handleCreateMatch} className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                    <input value={matchForm.roundName} onChange={(e) => setMatchForm({ ...matchForm, roundName: e.target.value })} placeholder="Vòng" className="px-3 py-2 border border-slate-300 rounded-xl text-xs" />
                    <input value={matchForm.team1Name} onChange={(e) => setMatchForm({ ...matchForm, team1Name: e.target.value })} placeholder="Tên đội 1 *" className="px-3 py-2 border border-slate-300 rounded-xl text-xs" required />
                    <input value={matchForm.team2Name} onChange={(e) => setMatchForm({ ...matchForm, team2Name: e.target.value })} placeholder="Tên đội 2 *" className="px-3 py-2 border border-slate-300 rounded-xl text-xs" required />
                    <input type="datetime-local" value={matchForm.matchTime} onChange={(e) => setMatchForm({ ...matchForm, matchTime: e.target.value })} className="px-3 py-2 border border-slate-300 rounded-xl text-xs" required />
                    <button type="submit" className="py-2 bg-teal-600 text-white rounded-xl text-xs font-bold">+ Thêm trận</button>
                  </form>

                  <div className="space-y-2">
                    {matches.map((m) => (
                      <div key={m.id} className="p-3 border border-slate-200 rounded-xl flex flex-wrap justify-between items-center gap-2 text-sm">
                        <div>
                          <span className="text-xs font-bold text-teal-700 mr-2">{m.roundName}</span>
                          <strong>{m.team1Name}</strong> {m.status === "COMPLETED" ? `${m.team1Score} - ${m.team2Score}` : "vs"} <strong>{m.team2Name}</strong>
                        </div>
                        <button onClick={() => handleSaveScore(m.id)} className="px-3 py-1 bg-blue-600 text-white rounded-lg text-xs font-bold">
                          Nhập tỷ số
                        </button>
                      </div>
                    ))}
                  </div>

                  {standings.length > 0 && (
                    <div className="pt-3 border-t border-slate-100">
                      <h3 className="font-bold text-sm mb-2">Bảng xếp hạng</h3>
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b bg-slate-50">
                            <th className="p-2">#</th>
                            <th className="p-2">Đội</th>
                            <th className="p-2">Trận</th>
                            <th className="p-2">T/H/B</th>
                            <th className="p-2">HS</th>
                            <th className="p-2">Điểm</th>
                          </tr>
                        </thead>
                        <tbody>
                          {standings.map((s, idx) => (
                            <tr key={s.teamName} className="border-b">
                              <td className="p-2 font-bold">{idx + 1}</td>
                              <td className="p-2 font-semibold">{s.teamName}</td>
                              <td className="p-2">{s.played}</td>
                              <td className="p-2">{s.won}/{s.drawn}/{s.lost}</td>
                              <td className="p-2">{s.goalDifference}</td>
                              <td className="p-2 font-bold text-teal-700">{s.points}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
