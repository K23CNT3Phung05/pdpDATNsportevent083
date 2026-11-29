import React from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';

export default function MainLayout() {
  const location = useLocation();

  const navItems = [
    { label: 'Dashboard', path: '/admin/dashboard', icon: '📊' },
    { label: 'Quản lý User', path: '/admin/users', icon: '👥' },
    { label: 'Duyệt Sân & Cơ Sở', path: '/admin/venues', icon: '🏟️' },
    { label: 'Duyệt Giải Đấu', path: '/admin/tournaments', icon: '🏆' },
  ];

  return (
    <div className="flex h-screen bg-gray-100 font-sans">
      <aside className="w-64 bg-slate-900 text-white flex flex-col justify-between p-4 shadow-xl">
        <div>
          <div className="text-xl font-bold p-4 border-b border-gray-800 text-green-400 text-center tracking-wide">
            🏆 SportEvent Admin
          </div>
          <nav className="mt-6 space-y-2">
            {navItems.map((item) => {
              const isActive = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition-all ${
                    isActive
                      ? 'bg-green-600 text-white shadow-md shadow-green-900/50'
                      : 'text-gray-400 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <span className="text-lg">{item.icon}</span>
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
        <div className="text-xs text-center text-gray-500 py-3 border-t border-gray-800">
          DATN SportEvent System © 2026
        </div>
      </aside>

      <div className="flex-1 flex flex-col overflow-y-auto">
        <header className="bg-white shadow-sm p-4 flex justify-between items-center px-8 border-b border-gray-200">
          <h2 className="text-lg font-bold text-gray-800">Hệ Thống Quản Trị Thể Thao Tổng Hợp (Đa Môn)</h2>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-sm font-semibold text-gray-700">Quản trị viên</p>
              <p className="text-xs text-green-600 font-medium">Đang hoạt động</p>
            </div>
            <div className="w-10 h-10 bg-green-600 text-white rounded-full flex items-center justify-center font-bold shadow">
              AD
            </div>
          </div>
        </header>

        <main className="p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
