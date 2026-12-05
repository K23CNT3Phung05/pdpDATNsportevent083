import React, { useEffect, useState } from 'react';
import adminApi from '../../services/api';
import AdminStatsCard from '../../features/admin/AdminStatsCard';

const money = (v) => `${Number(v || 0).toLocaleString('vi-VN')}đ`;

export default function AdminDashboardPage() {
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalVenues: 0,
    pendingVenues: 0,
    totalTournaments: 0,
    pendingTournaments: 0,
    totalBookings: 0,
    totalOrders: 0,
    totalRevenue: 0,
    totalProducts: 0,
    totalNews: 0,
  });
  const [logs, setLogs] = useState([]);

  useEffect(() => {
    adminApi.getStats()
      .then((res) => setStats((prev) => ({ ...prev, ...res.data })))
      .catch((err) => console.error("Lỗi tải thống kê từ Backend:", err));

    adminApi.getLogs()
      .then((res) => setLogs(Array.isArray(res.data) ? res.data.slice(0, 8) : []))
      .catch(() => {});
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

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <AdminStatsCard title="Giải đấu Chờ duyệt" value={stats.pendingTournaments} colorClass="text-rose-500" />
        <AdminStatsCard title="Tổng Lượt Đặt Sân" value={stats.totalBookings} colorClass="text-teal-600" />
        <AdminStatsCard title="Tổng Đơn Hàng Shop" value={stats.totalOrders} colorClass="text-indigo-600" />
        <AdminStatsCard title="Tổng Doanh Thu Hệ Thống" value={money(stats.totalRevenue)} colorClass="text-emerald-600" />
      </div>

      <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200">
        <h2 className="text-lg font-bold text-gray-800 mb-4">📝 Nhật ký hoạt động Quản trị gần đây</h2>
        {logs.length === 0 ? (
          <p className="text-sm text-gray-400">Chưa có nhật ký thao tác nào.</p>
        ) : (
          <div className="space-y-2">
            {logs.map((log) => (
              <div key={log.id} className="p-3 bg-gray-50 rounded-xl flex justify-between items-center text-sm">
                <div>
                  <span className="px-2 py-0.5 bg-slate-200 text-slate-800 rounded font-bold text-xs mr-2">{log.action}</span>
                  <span className="text-gray-700">{log.description}</span>
                </div>
                <span className="text-xs text-gray-400">
                  {log.createdAt ? new Date(log.createdAt).toLocaleString('vi-VN') : ''}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
