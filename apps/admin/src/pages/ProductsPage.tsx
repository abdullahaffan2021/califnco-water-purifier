import React, { useState } from 'react';
import { addDoc, collection, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { formatINR, productFormSchema, type Product } from '@califnco/shared';
import { db } from '../services/firebase';
import { useAdminDashboardData } from '../hooks/useAdminRealtime';
import { StatusBadge } from '../components/StatusBadge';

export function ProductsPage() {
  const { products, categories } = useAdminDashboardData();
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    sku: '',
    name: '',
    categoryId: 'water-purifiers',
    description: '',
    customerPrice: '',
    dealerPrice: '',
    minDealerQty: '3',
    stockQuantity: '25',
    imageUrl: '',
  });

  const filtered = products.data.filter((p) => {
    const q = search.trim().toLowerCase();
    return (
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q) ||
      p.categoryName.toLowerCase().includes(q)
    );
  });

  function openCreate() {
    setEditing(null);
    setError('');
    setForm({
      sku: '',
      name: '',
      categoryId: categories.data[0]?.id || 'water-purifiers',
      description: '',
      customerPrice: '',
      dealerPrice: '',
      minDealerQty: '3',
      stockQuantity: '25',
      imageUrl: 'https://images.unsplash.com/photo-1585834766402-6c7a0b6f3777?auto=format&fit=crop&w=800&q=80',
    });
    setModalOpen(true);
  }

  function openEdit(p: Product) {
    setEditing(p);
    setError('');
    setForm({
      sku: p.sku,
      name: p.name,
      categoryId: p.categoryId,
      description: p.description,
      customerPrice: String(p.customerPrice),
      dealerPrice: String(p.dealerPrice),
      minDealerQty: String(p.minDealerQty),
      stockQuantity: String(p.stockQuantity),
      imageUrl: p.imageUrl,
    });
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const cat = categories.data.find((c) => c.id === form.categoryId);
    const parsed = productFormSchema.safeParse({
      sku: form.sku,
      name: form.name,
      categoryId: form.categoryId,
      categoryName: cat?.name || 'Water Purifiers',
      description: form.description,
      customerPrice: Number(form.customerPrice),
      dealerPrice: Number(form.dealerPrice),
      minDealerQty: Number(form.minDealerQty),
      stockQuantity: Number(form.stockQuantity),
      imageUrl: form.imageUrl,
      galleryUrls: [form.imageUrl],
      isActive: editing ? editing.isActive : true,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid product details');
      return;
    }

    if (editing) {
      await updateDoc(doc(db, 'products', editing.id), {
        ...parsed.data,
        updatedAt: serverTimestamp(),
      });
    } else {
      const ref = await addDoc(collection(db, 'products'), {
        ...parsed.data,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await updateDoc(ref, { id: ref.id });
    }
    setModalOpen(false);
  }

  async function toggleActive(p: Product) {
    await updateDoc(doc(db, 'products', p.id), {
      isActive: !p.isActive,
      updatedAt: serverTimestamp(),
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-navy">Products & Inventory</h1>
          <p className="text-sm text-slate-500">
            Manage retail & wholesale pricing on unified Firestore product records ({products.data.length} SKUs).
          </p>
        </div>
        <button
          onClick={openCreate}
          className="px-4 py-2.5 rounded-lg bg-navy text-white text-sm font-semibold hover:bg-navy-light"
        >
          + Add Product
        </button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-4">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search products by name, SKU, or category..."
          className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm"
        />
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Product / SKU</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Customer Price</th>
              <th className="px-4 py-3">Dealer Price</th>
              <th className="px-4 py-3">Stock</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((p) => (
              <tr key={p.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3">
                  <div className="font-bold text-navy">{p.name}</div>
                  <div className="text-xs font-mono text-slate-400">{p.sku}</div>
                </td>
                <td className="px-4 py-3 text-slate-600">{p.categoryName}</td>
                <td className="px-4 py-3 font-semibold">{formatINR(p.customerPrice)}</td>
                <td className="px-4 py-3 font-semibold text-teal-mineral">
                  {formatINR(p.dealerPrice)} <span className="text-xs text-slate-400">(MOQ {p.minDealerQty})</span>
                </td>
                <td className="px-4 py-3 font-semibold">{p.stockQuantity}</td>
                <td className="px-4 py-3">
                  <StatusBadge label={p.isActive ? 'Active' : 'Inactive'} tone={p.isActive ? 'success' : 'neutral'} />
                </td>
                <td className="px-4 py-3 space-x-3">
                  <button onClick={() => openEdit(p)} className="text-xs font-semibold text-sky-700 hover:underline">
                    Edit
                  </button>
                  <button
                    onClick={() => toggleActive(p)}
                    className="text-xs font-semibold text-slate-600 hover:underline"
                  >
                    {p.isActive ? 'Deactivate' : 'Activate'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalOpen ? (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form
            onSubmit={handleSave}
            className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-3 max-h-[90vh] overflow-y-auto"
          >
            <h3 className="font-heading text-lg font-bold text-navy">
              {editing ? 'Edit Product' : 'Create Product'}
            </h3>
            <input
              value={form.sku}
              onChange={(e) => setForm({ ...form, sku: e.target.value })}
              placeholder="SKU (e.g. CF-WP-099)"
              className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm"
            />
            <input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Product Name"
              className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm"
            />
            <select
              value={form.categoryId}
              onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm bg-white"
            >
              {categories.data.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Description"
              rows={3}
              className="w-full p-3 rounded-lg border border-slate-200 text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                value={form.customerPrice}
                onChange={(e) => setForm({ ...form, customerPrice: e.target.value })}
                placeholder="Customer Price (₹)"
                className="h-10 px-3 rounded-lg border border-slate-200 text-sm"
              />
              <input
                type="number"
                value={form.dealerPrice}
                onChange={(e) => setForm({ ...form, dealerPrice: e.target.value })}
                placeholder="Dealer Price (₹)"
                className="h-10 px-3 rounded-lg border border-slate-200 text-sm"
              />
              <input
                type="number"
                value={form.minDealerQty}
                onChange={(e) => setForm({ ...form, minDealerQty: e.target.value })}
                placeholder="Min Dealer Qty"
                className="h-10 px-3 rounded-lg border border-slate-200 text-sm"
              />
              <input
                type="number"
                value={form.stockQuantity}
                onChange={(e) => setForm({ ...form, stockQuantity: e.target.value })}
                placeholder="Stock Quantity"
                className="h-10 px-3 rounded-lg border border-slate-200 text-sm"
              />
            </div>
            <input
              value={form.imageUrl}
              onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
              placeholder="Product Image URL"
              className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm"
            />
            {error ? <div className="text-xs font-semibold text-red-600">{error}</div> : null}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-sm"
              >
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-navy text-white text-sm font-semibold">
                Save Product
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
