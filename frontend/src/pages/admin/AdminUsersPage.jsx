import React, { useEffect, useState } from 'react';
import adminApi from '../../services/api';

export default function AdminUsersPage() {
  const [users, setUsers] = useState([]);

  const loadUsers = () => {
    adminApi.getAllUsers()
      .then((res) => setUsers(res.data))
      .catch((err) => console.error("Lỗi tải danh sách user:", err));
  };

  useEffect(() => { loadUsers(); }, []);

  const handleToggleLock = (id) => {
    adminApi.toggleUserLock(id).then(() => {
      alert("Đã cập nhật trạng thái tài khoản thành công!");
      loadUsers();
    }).catch(() => alert("Lỗi khi khóa/mở khóa người dùng!"));
  };

  return (
    <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200">
      <h1 className="text-xl font-bold text-gray-800 mb-6">👥 Quản Lý Người Dùng Hệ Thống</h1>
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b bg-gray-50 text-gray-600 text-sm">
              <th className="p-3">ID</th>
              <th className="p-3">Họ và Tên</th>
              <th className="p-3">Email</th>
              <th className="p-3">Vai trò</th>
              <th className="p-3">Trạng thái</th>
              <th className="p-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id} className="border-b hover:bg-gray-50 transition">
                <td className="p-3 text-gray-600">{user.id}</td>
                <td className="p-3 font-semibold text-gray-800">{user.fullName || 'Chưa cập nhật'}</td>
                <td className="p-3 text-gray-600">{user.email}</td>
                <td className="p-3">
                  <span className="px-2.5 py-1 bg-blue-100 text-blue-800 text-xs rounded-full font-bold">
                    {user.role}
                  </span>
                </td>
                <td className="p-3">
                  <span className={`px-2.5 py-1 text-xs rounded-full font-bold ${user.status === 'LOCKED' ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'}`}>
                    {user.status || 'ACTIVE'}
                  </span>
                </td>
                <td className="p-3 text-right">
                  <button
                    onClick={() => handleToggleLock(user.id)}
                    className="px-3.5 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-xs font-semibold shadow transition"
                  >
                    Khóa / Mở khóa
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
