import React, { useMemo } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { formatINR } from '@califnco/shared';
import { useAdminDashboardData } from '../hooks/useAdminRealtime';

export function OverviewPage() {
  const { orders, dealers, products, services, users } = useAdminDashboardData();

  const stats = useMemo(() => {
    const totalOrders = orders.data.length;
    const pendingOrders = orders.data.filter(
      (o) => !['delivered', 'cancelled'].includes(o.orderStatus)
    ).length;
    const completedOrders = orders.data.filter((o) => o.orderStatus === 'delivered').length;
    const totalCustomers = users.data.filter((u) => u.role === 'customer').length;
    const totalDealers = dealers.data.filter((d) => d.status === 'approved').length;
    const pendingDealers = dealers.data.filter((d) => d.status === 'pending').length;
    const activeServices = services.data.filter((s) => s.status !== 'completed').length;
    const revenue = orders.data
      .filter((o) => o.paymentStatus === 'paid')
      .reduce((sum, o) => sum + o.totalAmount, 0);
    const demoOrderValue = orders.data
      .filter((o) => o.paymentStatus === 'DEMO_SUCCESS' || o.paymentStatus === 'demo_paid')
      .reduce((sum, o) => sum + o.totalAmount, 0);

    return {
      totalOrders,
      pendingOrders,
      completedOrders,
      totalCustomers,
      totalDealers,
      pendingDealers,
      activeServices,
      revenue,
      demoOrderValue,
    };
  }, [orders.data, dealers.data, services.data, users.data]);

  const orderStatusChart = useMemo(() => {
    const counts: Record<string, number> = {
      placed: 0,
      confirmed: 0,
      packed: 0,
      shipped: 0,
      delivered: 0,
      cancelled: 0,
    };
    orders.data.forEach((o) => {
      counts[o.orderStatus] = (counts[o.orderStatus] || 0) + 1;
    });
    return Object.entries(counts).map(([status, count]) => ({ status, count }));
  }, [orders.data]);

  const kpis = [
    { label: 'Verified Revenue (Real)', value: formatINR(stats.revenue), accent: 'text-teal-mineral' },
    { label: 'Demo Simulated Value (Excl. Revenue)', value: formatINR(stats.demoOrderValue), accent: 'text-sky-700' },
    { label: 'Total Orders', value: String(stats.totalOrders), accent: 'text-navy' },
    { label: 'Pending Orders', value: String(stats.pendingOrders), accent: 'text-amber-600' },
    { label: 'Completed Orders', value: String(stats.completedOrders), accent: 'text-emerald-700' },
    { label: 'Customers', value: String(stats.totalCustomers), accent: 'text-navy' },
    { label: 'Approved Dealers', value: String(stats.totalDealers), accent: 'text-teal-mineral' },
    { label: 'Pending Dealers', value: String(stats.pendingDealers), accent: 'text-amber-600' },
    { label: 'Open Service Requests', value: String(stats.activeServices), accent: 'text-sky-700' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-navy">Operations Overview</h1>
          <p className="text-sm text-slate-500">
            Live metrics across {products.data.length} catalog products & real-time Firestore collections.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpis.map((k) => (
          <div key={k.label} className="bg-white rounded-xl border border-slate-200 p-5">
            <div className="text-xs font-semibold text-slate-500 uppercase tracking-wide">{k.label}</div>
            <div className={`text-2xl font-extrabold mt-2 font-heading ${k.accent}`}>{k.value}</div>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <h2 className="font-heading text-base font-bold text-navy mb-4">Orders by Status</h2>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={orderStatusChart}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="status" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="count" fill="#0D9488" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
