import React, { useMemo } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import { Employee } from '../types';

interface DashboardProps {
  data: Employee[];
  currency: string;
}

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

const Dashboard: React.FC<DashboardProps> = ({ data, currency }) => {
  
  const deptData = useMemo(() => {
    const agg: Record<string, number> = {};
    data.forEach(e => {
      agg[e.department] = (agg[e.department] || 0) + e.baseSalary;
    });
    return Object.keys(agg).map(dept => ({ name: dept, value: agg[dept] }));
  }, [data]);

  const roleData = useMemo(() => {
    const agg: Record<string, number> = {};
    data.forEach(e => {
      agg[e.role] = (agg[e.role] || 0) + 1;
    });
    return Object.keys(agg).map(role => ({ name: role, count: agg[role] }));
  }, [data]);

  const totalPayroll = data.reduce((acc, curr) => acc + curr.baseSalary + curr.bonus, 0);
  const avgSalary = data.length ? (totalPayroll / data.length) : 0;

  const formatMoney = (val: number) => {
    // Map currency to a likely locale for formatting
    const locales: Record<string, string> = {
      'USD': 'en-US',
      'EUR': 'de-DE',
      'GBP': 'en-GB',
      'JPY': 'ja-JP',
      'CAD': 'en-CA',
      'AUD': 'en-AU',
      'INR': 'en-IN',
      'NGN': 'en-NG'
    };
    return new Intl.NumberFormat(locales[currency] || 'en-US', { 
      style: 'currency', 
      currency: currency, 
      minimumFractionDigits: 0,
      maximumFractionDigits: 0 
    }).format(val);
  };

  const formatShortMoney = (val: number) => {
     if (val >= 1000000) return `${currency} ${(val/1000000).toFixed(1)}M`;
     if (val >= 1000) return `${currency} ${(val/1000).toFixed(0)}k`;
     return `${val}`;
  };

  return (
    <div className="p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 animate-fade-in">
      {/* KPI Cards */}
      <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
        <p className="text-sm text-gray-500 font-medium">Total Employees</p>
        <h3 className="text-2xl font-bold text-gray-800">{data.length}</h3>
      </div>
      <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
        <p className="text-sm text-gray-500 font-medium">Total Payroll</p>
        <h3 className="text-2xl font-bold text-gray-800">{formatMoney(totalPayroll)}</h3>
      </div>
      <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
        <p className="text-sm text-gray-500 font-medium">Avg Compensation</p>
        <h3 className="text-2xl font-bold text-gray-800">{formatMoney(avgSalary)}</h3>
      </div>
      <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
        <p className="text-sm text-gray-500 font-medium">Departments</p>
        <h3 className="text-2xl font-bold text-gray-800">{deptData.length}</h3>
      </div>

      {/* Charts */}
      <div className="col-span-1 lg:col-span-2 bg-white p-6 rounded-xl border border-gray-200 shadow-sm min-h-[350px]">
        <h4 className="text-lg font-semibold text-gray-800 mb-4">Payroll by Department</h4>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={deptData}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="name" axisLine={false} tickLine={false} />
            <YAxis axisLine={false} tickLine={false} tickFormatter={formatShortMoney} />
            <Tooltip formatter={(value) => formatMoney(Number(value))} />
            <Bar dataKey="value" fill="#3b82f6" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="col-span-1 lg:col-span-2 bg-white p-6 rounded-xl border border-gray-200 shadow-sm min-h-[350px]">
        <h4 className="text-lg font-semibold text-gray-800 mb-4">Role Distribution</h4>
        <ResponsiveContainer width="100%" height={300}>
          <PieChart>
            <Pie
              data={roleData}
              cx="50%"
              cy="50%"
              innerRadius={60}
              outerRadius={100}
              paddingAngle={5}
              dataKey="count"
            >
              {roleData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip />
            <Legend />
          </PieChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export default Dashboard;