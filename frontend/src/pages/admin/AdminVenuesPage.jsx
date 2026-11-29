import React, { useEffect, useState } from 'react';
import adminApi from '../../services/api';

export default function AdminVenuesPage() {
  const [venues, setVenues] = useState([]);

  const loadPendingVenues = () => {
    adminApi.getPendingVenues()
      .then((res) => setVenues(res.data))
      .catch((err) => console.error("Lỗi tải danh sách cơ sở chờ duyệt:", err));
  };

  useEffect(() => { loadPendingVenues(); }, []);

  const handleApproval = (id, status) => {
    const reason = status === 'REJECTED' ? prompt("Nhập lý do từ chối cơ sở thể thao:") : '';
    if (status === 'REJECTED' && !reason) return;

    adminApi.approveVenue(id, status, reason).then(() => {
      alert(`Đã ${status === 'APPROVED' ? 'phê duyệt' : 'từ chối'} cơ sở thể thao thành công!`);
      loadPendingVenues();
    });
  };

  return (
    <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200">
      <h1 className="text-xl font-bold text-gray-800 mb-6">🏟️ Phê Duyệt Cơ Sở & Sân Thể Thao Đa Môn</h1>
      {venues.length === 0 ? (
        <div className="text-center py-12 text-gray-400">
          <p className="text-lg">Tuyệt vời! Không có cơ sở thể thao nào đang chờ duyệt.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {venues.map((venue) => (
            <div key={venue.id} className="border border-gray-200 p-5 rounded-xl flex justify-between items-center shadow-sm">
              <div>
                <h3 className="font-bold text-lg text-gray-800">{venue.name || 'Trung tâm thể thao'}</h3>
                <p className="text-sm text-gray-500 mt-1">Môn/Loại hình: {venue.sportType || 'Thể thao tổng hợp'} | Chủ ID: {venue.ownerId}</p>
              </div>
              <div className="flex gap-2">
                <button 
                  onClick={() => handleApproval(venue.id, 'APPROVED')} 
                  className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-xl text-sm font-semibold shadow transition"
                >
                  Duyệt
                </button>
                <button 
                  onClick={() => handleApproval(venue.id, 'REJECTED')} 
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-sm font-semibold shadow transition"
                >
                  Từ chối
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
