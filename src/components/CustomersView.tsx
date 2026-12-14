import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Edit3,
  MapPin,
  Phone,
  Plus,
  Receipt,
  Search,
  Trash2,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import { formatINR } from '../shared/catalog.ts';
import type { Customer } from '../types/shopiq.ts';

interface CustomersViewProps {
  customers: Customer[];
  globalSearch: string;
  onCreateCustomer: (payload: {
    name: string;
    phone: string;
    area: string;
    creditLimit: number;
  }) => Promise<void>;
  onUpdateCustomer: (customerId: number, payload: {
    name: string;
    phone: string;
    area: string;
    creditLimit: number;
  }) => Promise<void>;
  onDeleteCustomer: (customerId: number) => Promise<void>;
  onBulkDeleteCustomers: (ids: number[]) => Promise<void>;
  onRecordPayment: (customerId: number, amount: number) => Promise<void>;
  onUpdateCreditLimit: (customerId: number, creditLimit: number) => Promise<void>;
  onNavigateToBilling: () => void;
}

export const CustomersView: React.FC<CustomersViewProps> = ({
  customers,
  globalSearch,
  onCreateCustomer,
  onUpdateCustomer,
  onDeleteCustomer,
  onBulkDeleteCustomers,
  onRecordPayment,
  onUpdateCreditLimit,
  onNavigateToBilling,
}) => {
  const [search, setSearch] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(9);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [area, setArea] = useState('Coimbatore');
  const [limit, setLimit] = useState('10000');

  const [payAmount, setPayAmount] = useState('');
  const [newLimit, setNewLimit] = useState('');
  const [busy, setBusy] = useState(false);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedId) ?? null,
    [customers, selectedId],
  );

  const query = (search || globalSearch).trim().toLowerCase();
  const filtered = useMemo(() => {
    if (!query) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(query) ||
        c.phone.toLowerCase().includes(query) ||
        c.area.toLowerCase().includes(query),
    );
  }, [customers, query]);

  useEffect(() => { setPage(1); }, [query, pageSize]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedCustomers = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, safePage, pageSize]);
  const startItem = filtered.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endItem = Math.min(filtered.length, safePage * pageSize);

  useEffect(() => { setSelectedIds(new Set()); }, [query, pageSize, safePage, filtered.length]);

  const allSelected = pagedCustomers.length > 0 && pagedCustomers.every((c) => selectedIds.has(c.id));
  const toggleAll = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (pagedCustomers.every((c) => next.has(c.id))) pagedCustomers.forEach((c) => next.delete(c.id));
      else pagedCustomers.forEach((c) => next.add(c.id));
      return next;
    });
  };
  const toggleOne = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    if (!window.confirm(`Delete ${selectedIds.size} selected customer(s)?`)) return;
    await onBulkDeleteCustomers(Array.from(selectedIds));
    if (selectedId !== null && selectedIds.has(selectedId)) setSelectedId(null);
    setSelectedIds(new Set());
  };

  const resetForm = () => {
    setName('');
    setPhone('');
    setArea('Coimbatore');
    setLimit('10000');
    setEditingCustomer(null);
  };

  const openAdd = () => { resetForm(); setAddOpen(true); };
  const openEdit = (c: Customer) => {
    setEditingCustomer(c);
    setName(c.name);
    setPhone(c.phone);
    setArea(c.area);
    setLimit(String(c.creditLimit));
    setAddOpen(true);
  };

  const handleAddCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) return;
    setBusy(true);
    try {
      const payload = {
        name: name.trim(),
        phone: phone.trim(),
        area: area.trim() || 'Coimbatore',
        creditLimit: Math.max(0, Number(limit) || 0),
      };
      if (editingCustomer) await onUpdateCustomer(editingCustomer.id, payload);
      else await onCreateCustomer(payload);
      setAddOpen(false);
      resetForm();
    } finally {
      setBusy(false);
    }
  };

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer || Number(payAmount) <= 0) return;
    setBusy(true);
    try {
      await onRecordPayment(selectedCustomer.id, Number(payAmount));
      setPayAmount('');
    } finally {
      setBusy(false);
    }
  };

  const handleLimitSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer || Number(newLimit) < 0) return;
    setBusy(true);
    try {
      await onUpdateCreditLimit(selectedCustomer.id, Number(newLimit));
      setNewLimit('');
    } finally {
      setBusy(false);
    }
  };

  const totalOutstanding = customers.reduce((sum, c) => sum + c.outstanding, 0);

  return (
    <div className="space-y-5 pop">
      <div className="glass card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Customers &amp; Khata Ledger</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            {customers.length} customers • Total credit outstanding{' '}
            <span className="font-bold text-rose-600">{formatINR(totalOutstanding)}</span>
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search customer..."
              className="pl-9 pr-3 py-2 rounded-2xl border border-slate-200 bg-white text-xs font-medium"
            />
          </div>
          <button
            type="button"
            onClick={openAdd}
            className="grad2 text-white px-4 py-2.5 rounded-2xl text-xs font-extrabold flex items-center gap-1.5"
          >
            <UserPlus className="w-4 h-4" /> Add Customer
          </button>
        </div>
      </div>

      <div className="glass card p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="text-xs font-bold text-slate-500">
            Showing <span className="text-slate-900">{startItem}-{endItem}</span> of <span className="text-slate-900">{filtered.length}</span> customers
          </div>
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
              <input type="checkbox" checked={allSelected} onChange={toggleAll} disabled={pagedCustomers.length === 0} className="w-4 h-4 rounded border-slate-300 accent-indigo-600" />
              Select all
            </label>
            {selectedIds.size > 0 && (
              <button
                type="button"
                onClick={handleBulkDelete}
                className="px-3 py-1.5 rounded-xl bg-rose-50 text-rose-700 text-xs font-extrabold hover:bg-rose-100 flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete ({selectedIds.size})
              </button>
            )}
            <label className="text-xs font-semibold text-slate-500">Rows</label>
            <select value={pageSize} onChange={(e) => setPageSize(Number(e.target.value))} className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold">
              <option value={9}>9</option>
              <option value={12}>12</option>
              <option value={24}>24</option>
            </select>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {pagedCustomers.length === 0 && (
            <div className="col-span-full py-10 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-2xl">No customers found.</div>
          )}
          {pagedCustomers.map((c) => (
            <div
              key={c.id}
              onClick={() => {
                setSelectedId(c.id);
                setNewLimit(String(c.creditLimit));
                setPayAmount(c.outstanding > 0 ? String(c.outstanding) : '');
              }}
              className="bg-white rounded-2xl p-5 cursor-pointer hover:border-indigo-400 border border-slate-200 transition space-y-3 shadow-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <input
                  type="checkbox"
                  checked={selectedIds.has(c.id)}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => { e.stopPropagation(); toggleOne(c.id); }}
                  className="mt-1 w-4 h-4 rounded border-slate-300 accent-indigo-600 shrink-0"
                  aria-label={`Select ${c.name}`}
                />
                <div className="min-w-0 flex-1">
                  <h3 className="font-extrabold text-base text-slate-900">{c.name}</h3>
                  <div className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                    <Phone className="w-3 h-3" /> {c.phone}
                  </div>
                  <div className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                    <MapPin className="w-3 h-3" /> {c.area}
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold ${
                    c.outstanding > 0 ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'
                  }`}
                >
                  {c.outstanding > 0 ? `Due ${formatINR(c.outstanding)}` : 'Settled'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-3 border-t border-slate-100 text-xs">
                <div>
                  <div className="text-slate-400 font-semibold">Lifetime Spend</div>
                  <div className="font-extrabold text-slate-900 tabular-nums mt-0.5">{formatINR(c.total)}</div>
                </div>
                <div>
                  <div className="text-slate-400 font-semibold">Credit Limit</div>
                  <div className="font-extrabold text-slate-900 tabular-nums mt-0.5">{formatINR(c.creditLimit)}</div>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); openEdit(c); }}
                  className="px-2.5 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-bold hover:bg-indigo-100 flex items-center gap-1"
                >
                  <Edit3 className="w-3 h-3" /> Edit
                </button>
                <button
                  type="button"
                  onClick={async (e) => {
                    e.stopPropagation();
                    if (!window.confirm(`Delete customer "${c.name}"?`)) return;
                    await onDeleteCustomer(c.id);
                    if (selectedId === c.id) setSelectedId(null);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-700 text-xs font-bold hover:bg-rose-100 flex items-center gap-1"
                >
                  <Trash2 className="w-3 h-3" /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-4 pt-3 border-t border-slate-100">
          <div className="text-xs text-slate-500">Page <span className="font-bold text-slate-800">{safePage}</span> of <span className="font-bold text-slate-800">{totalPages}</span></div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={safePage <= 1} className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 disabled:opacity-40 flex items-center gap-1">
              <ChevronLeft className="w-3.5 h-3.5" /> Prev
            </button>
            <button type="button" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={safePage >= totalPages} className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 disabled:opacity-40 flex items-center gap-1">
              Next <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Add/Edit Customer Modal */}
      {addOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl pop">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-extrabold text-lg text-slate-900">{editingCustomer ? 'Edit Customer' : 'Add Customer'}</h3>
              <button
                type="button"
                onClick={() => { setAddOpen(false); resetForm(); }}
                className="p-2 rounded-xl bg-slate-100 text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddCustomer} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">Phone Number</label>
                <input
                  type="text"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">Area / City</label>
                  <input
                    type="text"
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">Credit Limit (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={limit}
                    onChange={(e) => setLimit(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full grad2 text-white font-extrabold py-3 rounded-2xl text-sm flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> {busy ? 'Saving...' : editingCustomer ? 'Update Customer' : 'Create Customer'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Customer Detail Slide-over Drawer */}
      {selectedCustomer && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex justify-end">
          <div className="bg-white w-full max-w-md h-full overflow-y-auto p-6 shadow-2xl slide flex flex-col justify-between">
            <div className="space-y-5">
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-[11px] font-mono font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md">
                    {selectedCustomer.code}
                  </span>
                  <h3 className="text-xl font-extrabold text-slate-900 mt-1">
                    {selectedCustomer.name}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {selectedCustomer.phone} • {selectedCustomer.area}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  className="p-2 rounded-xl bg-slate-100 text-slate-600"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="p-3 rounded-2xl bg-slate-50">
                  <div className="text-[11px] font-bold text-slate-400">TOTAL</div>
                  <div className="font-extrabold text-sm tabular-nums mt-0.5">
                    {formatINR(selectedCustomer.total)}
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-rose-50">
                  <div className="text-[11px] font-bold text-rose-500">OUTSTANDING</div>
                  <div className="font-extrabold text-sm tabular-nums text-rose-700 mt-0.5">
                    {formatINR(selectedCustomer.outstanding)}
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-indigo-50">
                  <div className="text-[11px] font-bold text-indigo-500">LIMIT</div>
                  <div className="font-extrabold text-sm tabular-nums text-indigo-800 mt-0.5">
                    {formatINR(selectedCustomer.creditLimit)}
                  </div>
                </div>
              </div>

              {selectedCustomer.outstanding > 0 && (
                <form
                  onSubmit={handlePaymentSubmit}
                  className="p-4 rounded-2xl border border-emerald-200 bg-emerald-50/50 space-y-2.5"
                >
                  <div className="text-xs font-extrabold text-emerald-900 flex items-center gap-1.5">
                    <Wallet className="w-4 h-4" /> Record Credit Payment
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={1}
                      max={selectedCustomer.outstanding}
                      value={payAmount}
                      onChange={(e) => setPayAmount(e.target.value)}
                      placeholder="Amount ₹"
                      className="flex-1 px-3 py-2 rounded-xl border border-emerald-200 bg-white text-sm font-bold tabular-nums"
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className="bg-emerald-600 text-white px-4 py-2 rounded-xl text-xs font-extrabold hover:bg-emerald-700"
                    >
                      Receive
                    </button>
                  </div>
                </form>
              )}

              <form
                onSubmit={handleLimitSubmit}
                className="p-4 rounded-2xl border border-slate-200 bg-slate-50 space-y-2.5"
              >
                <div className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                  <CreditCard className="w-4 h-4" /> Update Credit Limit
                </div>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min={0}
                    value={newLimit}
                    onChange={(e) => setNewLimit(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm font-bold tabular-nums"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="bg-slate-900 text-white px-4 py-2 rounded-xl text-xs font-extrabold"
                  >
                    Update
                  </button>
                </div>
              </form>

              <div>
                <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2">
                  Purchase History ({selectedCustomer.history.length})
                </div>
                {selectedCustomer.history.length === 0 ? (
                  <div className="p-4 rounded-2xl bg-slate-50 text-xs text-slate-500 text-center">
                    No invoices recorded yet.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {selectedCustomer.history.map((h, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between p-3 rounded-2xl border border-slate-100 bg-white"
                      >
                        <div>
                          <div className="font-bold text-xs text-slate-900">{h.inv}</div>
                          <div className="text-[11px] text-slate-500">{h.date}</div>
                        </div>
                        <div className="text-right">
                          <div className="font-extrabold text-xs tabular-nums">
                            {formatINR(h.amount)}
                          </div>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              h.status === 'Credit'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {h.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setSelectedId(null);
                onNavigateToBilling();
              }}
              className="mt-6 w-full grad2 text-white font-extrabold py-3 rounded-2xl text-sm flex items-center justify-center gap-2"
            >
              <Receipt className="w-4 h-4" /> Create Bill for Customer
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
