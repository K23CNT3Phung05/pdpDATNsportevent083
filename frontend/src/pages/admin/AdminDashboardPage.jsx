import React, { useEffect, useState } from 'react';
import adminApi from '../../services/api';
import AdminStatsCard from '../../features/admin/AdminStatsCard';

export default function AdminDashboardPage() {
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalVenues: 0,
    pendingVenues: 0,
    totalTournaments: 0
  });

  useEffect(() => {
    adminApi.getStats()
      .then((res) => setStats(res.data))
      .catch((err) => console.error("Lỗi tải thống kê từ Backend:", err));
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-800">📊 Tổng Quan Hệ Thống Thể Thao</h1>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <AdminStatsCard title="Tổng số Người dùng" value={stats.totalUsers} colorClass="text-blue-600" />
        <AdminStatsCard title="Cơ sở Thể thao Hoạt động" value={stats.totalVenues} colorClass="text-green-600" />
        <AdminStatsCard title="Cơ sở Chờ duyệt" value={stats.pendingVenues} colorClass="text-amber-500" />
        <AdminStatsCard title="Tổng Giải đấu Đa môn" value={stats.totalTournaments} colorClass="text-purple-600" />
      </div>
    </div>
  );
}
