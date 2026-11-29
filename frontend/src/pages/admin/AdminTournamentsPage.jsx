import React, { useEffect, useState } from 'react';
import adminApi from '../../services/api';

export default function AdminTournamentsPage() {
  const [tournaments, setTournaments] = useState([]);

  const loadTournaments = () => {
    adminApi.getPendingTournaments()
      .then((res) => setTournaments(res.data))
      .catch((err) => console.error("Lỗi tải giải đấu:", err));
  };

  useEffect(() => { loadTournaments(); }, []);

  const handleApproval = (id, status) => {
    adminApi.approveTournament(id, status).then(() => {
      alert("Cập nhật trạng thái giải đấu thành công!");
      loadTournaments();
    });
  };

  return (
    <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200">
      <h1 className="text-xl font-bold text-gray-800 mb-6">🏆 Phê Duyệt Giải Đấu Thể Thao (Mọi Môn)</h1>
      {tournaments.length === 0 ? (
        <div className="text-center py-12 text-gray-400">
          <p className="text-lg">Không có giải đấu thể thao nào đang chờ kiểm duyệt.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {tournaments.map((t) => (
            <div key={t.id} className="border border-gray-200 p-5 rounded-xl flex justify-between items-center shadow-sm">
              <div>
                <h3 className="font-bold text-lg text-gray-800">{t.name}</h3>
                <p className="text-sm text-gray-500 mt-1">Môn: {t.sportCategory || 'Tổng hợp'} | Người tạo: {t.creatorName || 'N/A'}</p>
              </div>
              <div className="flex gap-2">
                <button onClick={() => handleApproval(t.id, 'APPROVED')} className="px-4 py-2 bg-green-600 text-white rounded-xl text-sm font-semibold hover:bg-green-700">Duyệt</button>
                <button onClick={() => handleApproval(t.id, 'REJECTED')} className="px-4 py-2 bg-rose-600 text-white rounded-xl text-sm font-semibold hover:bg-rose-700">Từ chối</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
