import React, { useEffect, useState } from 'react';
import adminApi from '../../services/api';

export default function AdminTournamentsPage() {
  const [tournaments, setTournaments] = useState([]);
  const [showAll, setShowAll] = useState(false);

  const loadTournaments = () => {
    const req = showAll ? adminApi.getAllTournaments() : adminApi.getPendingTournaments();
    req.then((res) => setTournaments(res.data))
      .catch((err) => console.error("Lỗi tải giải đấu:", err));
  };

  useEffect(() => { loadTournaments(); }, [showAll]);

  const handleApproval = (id, status) => {
    const reason = status === 'REJECTED' ? prompt("Nhập lý do từ chối giải đấu:") : '';
    if (status === 'REJECTED' && reason === null) return;

    adminApi.approveTournament(id, status, reason || '').then(() => {
      alert("Cập nhật trạng thái giải đấu thành công!");
      loadTournaments();
    }).catch((err) => alert(err?.response?.data?.message || "Lỗi cập nhật giải đấu!"));
  };

  return (
    <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200 space-y-6">
      <div className="flex flex-wrap justify-between items-center gap-4">
        <h1 className="text-xl font-bold text-gray-800">🏆 Phê Duyệt Giải Đấu Thể Thao (Mọi Môn)</h1>
        <div className="flex gap-2">
          <button
            onClick={() => setShowAll(false)}
            className={`px-4 py-2 rounded-xl text-xs font-bold ${!showAll ? 'bg-green-600 text-white' : 'bg-gray-100 text-gray-600'}`}
          >
            Chờ duyệt
          </button>
          <button
            onClick={() => setShowAll(true)}
            className={`px-4 py-2 rounded-xl text-xs font-bold ${showAll ? 'bg-green-600 text-white' : 'bg-gray-100 text-gray-600'}`}
          >
            Tất cả giải đấu
          </button>
        </div>
      </div>

      {tournaments.length === 0 ? (
        <div className="text-center py-12 text-gray-400">
          <p className="text-lg">Không có giải đấu thể thao nào trong danh sách này.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {tournaments.map((t) => (
            <div key={t.id} className="border border-gray-200 p-5 rounded-xl flex justify-between items-center gap-4 shadow-sm">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-lg text-gray-800">{t.name}</h3>
                  <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-gray-100 text-gray-700">{t.status}</span>
                </div>
                <p className="text-sm text-gray-500 mt-1">
                  Môn: {t.sportCategory || t.sport || 'Tổng hợp'} | Người tạo: {t.creatorName || `ID ${t.organizerId}`}
                </p>
                <p className="text-xs text-gray-400 mt-1">Thời gian: {t.startDate} → {t.endDate} | Tối đa {t.maxTeams} đội</p>
              </div>
              <div className="flex gap-2 shrink-0">
                {t.status === 'PENDING' && (
                  <>
                    <button onClick={() => handleApproval(t.id, 'APPROVED')} className="px-4 py-2 bg-green-600 text-white rounded-xl text-sm font-semibold hover:bg-green-700">Duyệt</button>
                    <button onClick={() => handleApproval(t.id, 'REJECTED')} className="px-4 py-2 bg-rose-600 text-white rounded-xl text-sm font-semibold hover:bg-rose-700">Từ chối</button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
