import React, { useMemo, useState } from 'react';
import type { ServiceRequest, ServiceStatus } from '@califnco/shared';
import { useAdminDashboardData } from '../hooks/useAdminRealtime';
import { adminApiRequest } from '../services/api';
import { StatusBadge } from '../components/StatusBadge';

const SERVICE_STATUSES: ServiceStatus[] = [
  'requested',
  'confirmed',
  'rejected',
  'technician_assigned',
  'scheduled',
  'in_progress',
  'completed',
  'cancelled',
];

export function ServicesPage() {
  const { services } = useAdminDashboardData();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selected, setSelected] = useState<ServiceRequest | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [form, setForm] = useState({
    status: 'confirmed' as ServiceStatus,
    assignedTechnicianId: '',
    assignedTechnicianName: '',
    scheduledDate: '',
    adminNotes: '',
    rejectionReason: '',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return services.data.filter((s) => {
      const matchType = typeFilter === 'all' || s.serviceType === typeFilter;
      const matchStatus = statusFilter === 'all' || s.status === statusFilter;
      const matchQuery =
        !q ||
        s.id.toLowerCase().includes(q) ||
        s.userName.toLowerCase().includes(q) ||
        s.productName.toLowerCase().includes(q);
      return matchType && matchStatus && matchQuery;
    });
  }, [services.data, search, typeFilter, statusFilter]);

  function openManage(srv: ServiceRequest) {
    setSelected(srv);
    setErrorMsg('');
    setForm({
      status: srv.status,
      assignedTechnicianId: srv.assignedTechnicianId || '',
      assignedTechnicianName: srv.assignedTechnicianName || '',
      scheduledDate: srv.scheduledDate || srv.preferredDate || '',
      adminNotes: srv.adminNotes || srv.technicianNote || '',
      rejectionReason: srv.rejectionReason || '',
    });
  }

  async function handleSaveUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (!selected || saving) return;
    setSaving(true);
    setErrorMsg('');
    try {
      await adminApiRequest(`/api/admin/services/${selected.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify(form),
      });
      setSelected(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update service request');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-navy">Service & AMC Desk</h1>
        <p className="text-sm text-slate-500">
          Real-time customer installation, maintenance, and repair bookings.
        </p>
      </div>

      {errorMsg ? (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">{errorMsg}</div>
      ) : null}

      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap gap-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by Service ID, customer, or product..."
          className="flex-1 min-w-[220px] h-10 px-3 rounded-lg border border-slate-200 text-sm"
        />
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="h-10 px-3 rounded-lg border border-slate-200 text-sm bg-white"
        >
          <option value="all">All Types</option>
          <option value="installation">Installation</option>
          <option value="maintenance">Maintenance</option>
          <option value="repair">Repair</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-10 px-3 rounded-lg border border-slate-200 text-sm bg-white"
        >
          <option value="all">All Statuses</option>
          {SERVICE_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.replace(/_/g, ' ').toUpperCase()}
            </option>
          ))}
        </select>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Request ID & Customer</th>
              <th className="px-4 py-3">Type & Product</th>
              <th className="px-4 py-3">Date & Address</th>
              <th className="px-4 py-3">Technician & Notes</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((srv) => (
              <tr key={srv.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3">
                  <div className="text-[11px] font-mono text-slate-400">{srv.id}</div>
                  <div className="font-bold text-navy">{srv.customerName || srv.userName}</div>
                  <div className="text-xs text-slate-500">{srv.userPhone}</div>
                </td>
                <td className="px-4 py-3">
                  <StatusBadge label={srv.serviceType} tone="info" />
                  <div className="font-medium mt-1">{srv.productName}</div>
                </td>
                <td className="px-4 py-3 text-xs text-slate-600">
                  <div className="font-semibold text-slate-800">Pref: {srv.preferredDate}</div>
                  {srv.scheduledDate ? (
                    <div className="text-teal-mineral font-semibold">Sched: {srv.scheduledDate}</div>
                  ) : null}
                  <div>{srv.addressSnapshot}</div>
                </td>
                <td className="px-4 py-3 text-xs text-slate-600 max-w-xs">
                  <div>{srv.issueDescription}</div>
                  {srv.assignedTechnicianName ? (
                    <div className="text-navy font-semibold mt-1">Tech: {srv.assignedTechnicianName}</div>
                  ) : null}
                  {srv.adminNotes || srv.technicianNote ? (
                    <div className="text-teal-mineral font-semibold mt-1">
                      Note: {srv.adminNotes || srv.technicianNote}
                    </div>
                  ) : null}
                </td>
                <td className="px-4 py-3">
                  <StatusBadge
                    label={srv.status.replace(/_/g, ' ')}
                    tone={
                      srv.status === 'completed'
                        ? 'success'
                        : srv.status === 'rejected' || srv.status === 'cancelled'
                          ? 'error'
                          : srv.status === 'requested'
                            ? 'warning'
                            : 'info'
                    }
                  />
                </td>
                <td className="px-4 py-3">
                  <button
                    onClick={() => openManage(srv)}
                    className="px-3 py-1.5 rounded bg-navy text-white text-xs font-semibold hover:bg-navy-light"
                  >
                    Manage
                  </button>
                </td>
              </tr>
            ))}
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                  No service requests found.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      {selected ? (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveUpdate}
            className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-3 max-h-[90vh] overflow-y-auto"
          >
            <h3 className="font-heading text-lg font-bold text-navy">Manage Service Request</h3>
            <div className="text-xs font-mono text-slate-500">ID: {selected.id}</div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as ServiceStatus })}
                className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm bg-white"
              >
                {SERVICE_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s.replace(/_/g, ' ').toUpperCase()}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Technician ID</label>
                <input
                  value={form.assignedTechnicianId}
                  onChange={(e) => setForm({ ...form, assignedTechnicianId: e.target.value })}
                  placeholder="TECH-01"
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Technician Name</label>
                <input
                  value={form.assignedTechnicianName}
                  onChange={(e) => setForm({ ...form, assignedTechnicianName: e.target.value })}
                  placeholder="Ramesh Kumar"
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Scheduled Visit Date</label>
              <input
                value={form.scheduledDate}
                onChange={(e) => setForm({ ...form, scheduledDate: e.target.value })}
                placeholder="YYYY-MM-DD"
                className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Admin / Technician Notes</label>
              <textarea
                value={form.adminNotes}
                onChange={(e) => setForm({ ...form, adminNotes: e.target.value })}
                rows={2}
                className="w-full p-3 rounded-lg border border-slate-200 text-sm"
              />
            </div>

            {form.status === 'rejected' ? (
              <div>
                <label className="block text-xs font-semibold text-red-700 mb-1">Rejection Reason</label>
                <input
                  value={form.rejectionReason}
                  onChange={(e) => setForm({ ...form, rejectionReason: e.target.value })}
                  placeholder="Explain why the request was rejected"
                  className="w-full h-10 px-3 rounded-lg border border-red-200 text-sm"
                />
              </div>
            ) : null}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-navy text-white text-sm font-semibold disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save & Notify Customer'}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
