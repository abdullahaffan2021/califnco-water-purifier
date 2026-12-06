import React, { useState } from 'react';
import { formatINR } from '@califnco/shared';
import { useAdminDashboardData } from '../hooks/useAdminRealtime';
import { adminApiRequest } from '../services/api';
import { StatusBadge } from '../components/StatusBadge';

export function DealersPage() {
  const { dealers, orders } = useAdminDashboardData();
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const filtered = dealers.data.filter((d) => filter === 'all' || d.status === filter);

  async function handleReview(uid: string, status: 'approved' | 'rejected') {
    let rejectionReason: string | undefined;
    if (status === 'rejected') {
      const reason = window.prompt('Enter rejection reason:');
      if (!reason) return;
      rejectionReason = reason;
    }

    setBusyUid(uid);
    setErrorMsg('');
    try {
      await adminApiRequest(`/api/admin/dealers/${uid}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, rejectionReason }),
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update dealer');
    } finally {
      setBusyUid(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-navy">Dealer Management</h1>
        <p className="text-sm text-slate-500">
          Review dealer applications, approve wholesale access, and monitor B2B order volume.
        </p>
      </div>

      {errorMsg ? (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">{errorMsg}</div>
      ) : null}

      <div className="flex gap-2">
        {(['all', 'pending', 'approved', 'rejected'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-4 py-2 rounded-lg text-xs font-semibold uppercase ${
              filter === f
                ? 'bg-navy text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Business & GSTIN</th>
              <th className="px-4 py-3">Contact</th>
              <th className="px-4 py-3">Location</th>
              <th className="px-4 py-3">Orders / Spend</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((d) => {
              const dealerOrders = orders.data.filter((o) => o.userId === d.uid);
              const spend = dealerOrders.reduce((sum, o) => sum + o.totalAmount, 0);

              return (
                <tr key={d.uid} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="font-bold text-navy">{d.businessName}</div>
                    <div className="text-xs font-mono text-slate-500">{d.gstNumber}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium">{d.contactName}</div>
                    <div className="text-xs text-slate-500">{d.email}</div>
                    <div className="text-xs text-slate-500">{d.phone}</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {d.city}, {d.state} - {d.pincode}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold">{dealerOrders.length} orders</div>
                    <div className="text-xs text-slate-500">{formatINR(spend)}</div>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge
                      label={d.status}
                      tone={
                        d.status === 'approved'
                          ? 'success'
                          : d.status === 'rejected'
                            ? 'error'
                            : 'warning'
                      }
                    />
                  </td>
                  <td className="px-4 py-3 space-x-2">
                    {d.status !== 'approved' ? (
                      <button
                        disabled={busyUid === d.uid}
                        onClick={() => handleReview(d.uid, 'approved')}
                        className="px-3 py-1.5 rounded bg-teal-mineral text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
                      >
                        Approve
                      </button>
                    ) : null}
                    {d.status !== 'rejected' ? (
                      <button
                        disabled={busyUid === d.uid}
                        onClick={() => handleReview(d.uid, 'rejected')}
                        className="px-3 py-1.5 rounded bg-red-600 text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
                      >
                        Reject
                      </button>
                    ) : null}
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                  No dealer applications found.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
