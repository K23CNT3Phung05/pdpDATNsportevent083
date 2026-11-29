import React from 'react';

export default function AdminStatsCard({ title, value, colorClass = "text-blue-600" }) {
  return (
    <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200">
      <p className="text-sm text-gray-500 font-medium">{title}</p>
      <p className={`text-3xl font-extrabold mt-2 ${colorClass}`}>{value}</p>
    </div>
  );
}
