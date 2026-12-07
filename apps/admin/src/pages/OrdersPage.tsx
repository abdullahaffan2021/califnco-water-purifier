import React, { useMemo, useState } from 'react';
import { formatINR, type Order, type OrderStatus } from '@califnco/shared';
import { useAdminDashboardData } from '../hooks/useAdminRealtime';
import { adminApiRequest } from '../services/api';
import { StatusBadge } from '../components/StatusBadge';

const ORDER_STATUSES: OrderStatus[] = [
  'placed',
  'confirmed',
  'packed',
  'shipped',
  'delivered',
  'cancelled',
];

function getPaymentBadge(o: Order): { label: string; tone: 'success' | 'warning' | 'error' | 'info' | 'neutral' } {
  const isDemo = o.paymentMode === 'DEMO' || o.paymentMode === 'demo' || o.paymentProvider === 'demo';
  if (o.paymentStatus === 'DEMO_SUCCESS' || o.paymentStatus === 'demo_paid') {
    return { label: 'Paid (Demo) — DEMO_SUCCESS', tone: 'info' };
  }
  if (o.paymentStatus === 'DEMO_FAILED' || (isDemo && o.paymentStatus === 'failed')) {
    return { label: 'DEMO_FAILED — Demo Payment Failed', tone: 'error' };
  }
  if (o.paymentStatus === 'PENDING' || o.paymentStatus === 'pending') {
    return { label: 'PENDING — Payment Pending', tone: 'warning' };
  }
  if (o.paymentStatus === 'paid') {
    return { label: 'PAID — Verified Payment', tone: 'success' };
  }
  return { label: o.paymentStatus, tone: 'neutral' };
}

function formatTimestamp(ts: unknown): string {
  if (!ts) return '—';
  if (typeof ts === 'number') return new Date(ts).toLocaleString();
  if (typeof ts === 'string') return new Date(ts).toLocaleString();
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
    return (ts as { toDate: () => Date }).toDate().toLocaleString();
  }
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    return new Date(Number((ts as { seconds: number }).seconds) * 1000).toLocaleString();
  }
  return '—';
}

export function OrdersPage() {
  const { orders } = useAdminDashboardData();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [paymentModeFilter, setPaymentModeFilter] = useState<string>('all');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.data.filter((o) => {
      const matchStatus = statusFilter === 'all' || o.orderStatus === statusFilter;
      const matchRole = roleFilter === 'all' || o.userRole === roleFilter;
      const isDemo = o.paymentMode === 'DEMO' || o.paymentMode === 'demo' || o.paymentProvider === 'demo';
      const matchMode =
        paymentModeFilter === 'all' ||
        (paymentModeFilter === 'demo' && isDemo) ||
        (paymentModeFilter === 'razorpay' && !isDemo);
      const matchQuery =
        !q ||
        o.orderNumber.toLowerCase().includes(q) ||
        o.id.toLowerCase().includes(q) ||
        o.userName.toLowerCase().includes(q) ||
        o.userEmail.toLowerCase().includes(q) ||
        (o.transactionReference || '').toLowerCase().includes(q);
      return matchStatus && matchRole && matchMode && matchQuery;
    });
  }, [orders.data, search, statusFilter, roleFilter, paymentModeFilter]);

  async function handleStatusChange(orderId: string, orderStatus: OrderStatus) {
    setUpdatingId(orderId);
    setErrorMsg('');
    try {
      await adminApiRequest(`/api/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ orderStatus }),
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update order status');
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-navy">Orders Management</h1>
        <p className="text-sm text-slate-500">
          New customer and dealer orders appear automatically via Firestore real-time sync.
        </p>
      </div>

      {errorMsg ? (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">{errorMsg}</div>
      ) : null}

      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap gap-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search order #, ID, customer or email..."
          className="flex-1 min-w-[220px] h-10 px-3 rounded-lg border border-slate-200 text-sm"
        />
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="h-10 px-3 rounded-lg border border-slate-200 text-sm bg-white"
        >
          <option value="all">All Roles</option>
          <option value="customer">Customer Orders</option>
          <option value="dealer">Dealer Wholesale</option>
        </select>
        <select
          value={paymentModeFilter}
          onChange={(e) => setPaymentModeFilter(e.target.value)}
          className="h-10 px-3 rounded-lg border border-slate-200 text-sm bg-white"
        >
          <option value="all">All Payment Modes</option>
          <option value="demo">DEMO (Simulated)</option>
          <option value="razorpay">Razorpay (Real)</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-10 px-3 rounded-lg border border-slate-200 text-sm bg-white"
        >
          <option value="all">All Statuses</option>
          {ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.toUpperCase()}
            </option>
          ))}
        </select>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Order # / ID</th>
              <th className="px-4 py-3">Customer / Dealer</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Total</th>
              <th className="px-4 py-3">Payment</th>
              <th className="px-4 py-3">Order Status</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((o) => (
              <tr key={o.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3">
                  <div className="font-bold text-navy">{o.orderNumber}</div>
                  <div className="text-[11px] text-slate-400 font-mono">{o.id}</div>
                </td>
                <td className="px-4 py-3">
                  <div className="font-medium text-slate-800">{o.userName}</div>
                  <div className="text-xs text-slate-500">{o.userEmail}</div>
                </td>
                <td className="px-4 py-3">
                  <StatusBadge label={o.userRole} tone={o.userRole === 'dealer' ? 'info' : 'neutral'} />
                </td>
                <td className="px-4 py-3 font-bold text-navy">{formatINR(o.totalAmount)}</td>
                <td className="px-4 py-3">
                  {(() => {
                    const badge = getPaymentBadge(o);
                    const isDemo = o.paymentMode === 'DEMO' || o.paymentMode === 'demo' || o.paymentProvider === 'demo';
                    return (
                      <div>
                        <StatusBadge label={badge.label} tone={badge.tone} />
                        <div className="text-[11px] text-slate-500 mt-1">
                          Mode: {isDemo ? 'DEMO (Simulated)' : 'RAZORPAY'}
                          {o.paymentMethod ? ` • ${o.paymentMethod}` : ''}
                        </div>
                        {o.transactionReference ? (
                          <div className="text-[11px] text-slate-400 font-mono">{o.transactionReference}</div>
                        ) : null}
                      </div>
                    );
                  })()}
                </td>
                <td className="px-4 py-3">
                  <select
                    value={o.orderStatus}
                    disabled={updatingId === o.id}
                    onChange={(e) => handleStatusChange(o.id, e.target.value as OrderStatus)}
                    className="h-8 px-2 rounded border border-slate-200 text-xs font-semibold bg-white"
                  >
                    {ORDER_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s.toUpperCase()}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-4 py-3">
                  <button
                    onClick={() => setSelectedOrder(o)}
                    className="text-xs font-semibold text-teal-mineral hover:underline"
                  >
                    View Details
                  </button>
                </td>
              </tr>
            ))}
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                  No orders found.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      {selectedOrder ? (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex justify-between items-center">
              <h3 className="font-heading text-lg font-bold text-navy">
                Order {selectedOrder.orderNumber}
              </h3>
              <button
                onClick={() => setSelectedOrder(null)}
                className="text-sm font-semibold text-slate-500 hover:text-slate-800"
              >
                Close
              </button>
            </div>
            <div className="text-xs text-slate-500 font-mono">Firestore ID: {selectedOrder.id}</div>
            <div className="grid grid-cols-2 gap-3 bg-slate-50 rounded-xl p-3 text-xs border border-slate-100">
              <div>
                <div className="text-slate-400">Customer</div>
                <div className="font-semibold text-slate-800">{selectedOrder.userName}</div>
                <div className="text-slate-500">{selectedOrder.userEmail}</div>
              </div>
              <div>
                <div className="text-slate-400">Order & Total</div>
                <div className="font-semibold text-navy">{formatINR(selectedOrder.totalAmount)}</div>
                <div className="uppercase text-slate-600">Status: {selectedOrder.orderStatus}</div>
              </div>
              <div className="col-span-2">
                <div className="text-slate-400 mb-1">Payment Status</div>
                <StatusBadge
                  label={getPaymentBadge(selectedOrder).label}
                  tone={getPaymentBadge(selectedOrder).tone}
                />
              </div>
              <div>
                <div className="text-slate-400">Payment Mode / Method</div>
                <div className="font-semibold text-slate-800">
                  {selectedOrder.paymentMode || selectedOrder.paymentProvider || 'razorpay'}
                  {selectedOrder.paymentMethod ? ` • ${selectedOrder.paymentMethod}` : ''}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Payment Timestamp</div>
                <div className="text-slate-700">
                  {formatTimestamp(selectedOrder.paymentTimestamp || selectedOrder.createdAt)}
                </div>
              </div>
              {selectedOrder.transactionReference ? (
                <div className="col-span-2">
                  <div className="text-slate-400">Demo Transaction Reference</div>
                  <div className="font-mono font-semibold text-navy">{selectedOrder.transactionReference}</div>
                </div>
              ) : null}
              {selectedOrder.failureReason ? (
                <div className="col-span-2 text-red-700">
                  <div className="text-slate-400">Failure Reason</div>
                  <div>{selectedOrder.failureReason}</div>
                </div>
              ) : null}
            </div>
            <div className="border-t border-slate-100 pt-3 space-y-2">
              {selectedOrder.items.map((item) => (
                <div key={item.productId} className="flex justify-between text-sm">
                  <span>
                    {item.quantity} × {item.name}
                  </span>
                  <span className="font-semibold">{formatINR(item.lineTotal)}</span>
                </div>
              ))}
            </div>
            <div className="border-t border-slate-100 pt-3 text-sm">
              <div className="font-semibold text-navy mb-1">Shipping Address</div>
              <div className="text-slate-600">
                {selectedOrder.shippingAddress.recipientName} ({selectedOrder.shippingAddress.phone})
                <br />
                {selectedOrder.shippingAddress.line1}, {selectedOrder.shippingAddress.city},{' '}
                {selectedOrder.shippingAddress.state} - {selectedOrder.shippingAddress.pincode}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
