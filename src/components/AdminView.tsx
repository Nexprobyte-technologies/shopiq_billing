import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import type { ClientRecord, UserRole } from '../types/shopiq.ts';

interface AdminViewProps {
  userRole: UserRole;
  clients: ClientRecord[];
  onCreateClient: (payload: {
    business: string;
    owner: string;
    businessType: string;
    domain: string;
    login: string;
    status: 'Active' | 'Trial' | 'Inactive';
  }) => Promise<void>;
  onUpdateClient: (
    id: number,
    payload: Partial<Omit<ClientRecord, 'id' | 'code'>>,
  ) => Promise<void>;
  onDeleteClient: (id: number) => Promise<void>;
  onBulkDeleteClients: (ids: number[]) => Promise<void>;
}

export const AdminView: React.FC<AdminViewProps> = ({
  userRole,
  clients,
  onCreateClient,
  onUpdateClient,
  onDeleteClient,
  onBulkDeleteClients,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<ClientRecord | null>(null);
  const [business, setBusiness] = useState('');
  const [owner, setOwner] = useState('');
  const [businessType, setBusinessType] = useState('Supermarket');
  const [domain, setDomain] = useState('');
  const [login, setLogin] = useState('');
  const [status, setStatus] = useState<'Active' | 'Trial' | 'Inactive'>('Active');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());

  const isSuperAdmin = userRole === 'Super Admin';

  const openAdd = () => {
    setEditingClient(null);
    setBusiness('');
    setOwner('');
    setBusinessType('Supermarket');
    setDomain('');
    setLogin('');
    setStatus('Active');
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (c: ClientRecord) => {
    setEditingClient(c);
    setBusiness(c.business);
    setOwner(c.owner);
    setBusinessType(c.businessType);
    setDomain(c.domain);
    setLogin(c.login);
    setStatus(c.status);
    setError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (editingClient) {
        await onUpdateClient(editingClient.id, {
          business,
          owner,
          businessType,
          domain,
          login,
          status,
        });
      } else {
        await onCreateClient({
          business,
          owner,
          businessType,
          domain,
          login,
          status,
        });
      }
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setSaving(false);
    }
  };

  const activeCount = clients.filter((c) => c.status === 'Active').length;
  const trialCount = clients.filter((c) => c.status === 'Trial').length;
  const inactiveCount = clients.filter((c) => c.status === 'Inactive').length;
  const totalPages = Math.max(1, Math.ceil(clients.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedClients = useMemo(() => clients.slice((safePage - 1) * pageSize, (safePage - 1) * pageSize + pageSize), [clients, safePage, pageSize]);
  useEffect(() => { setPage(1); }, [pageSize, clients.length]);
  useEffect(() => { setSelectedIds(new Set()); }, [safePage, pageSize, clients.length]);

  const allSelected = pagedClients.length > 0 && pagedClients.every((c) => selectedIds.has(c.id));
  const toggleAll = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (pagedClients.every((c) => next.has(c.id))) pagedClients.forEach((c) => next.delete(c.id));
      else pagedClients.forEach((c) => next.add(c.id));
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
    if (!window.confirm(`Delete ${selectedIds.size} selected client(s)?`)) return;
    await onBulkDeleteClients(Array.from(selectedIds));
    setSelectedIds(new Set());
  };

  return (
    <div className="space-y-5 pop">
      <div className="glass card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl grad2 text-white flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">
              Super Admin • Client Management
            </h1>
            <p className="text-xs sm:text-sm text-slate-500">
              Manage ShopiQ multi-tenant retail stores &amp; subscription status
            </p>
          </div>
        </div>

        {isSuperAdmin && (
          <button
            type="button"
            onClick={openAdd}
            className="grad2 text-white px-4 py-2.5 rounded-2xl text-xs font-extrabold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Add Client Store
          </button>
        )}
      </div>

      {!isSuperAdmin && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-center gap-3 text-amber-900 text-sm font-semibold">
          <ShieldAlert className="w-5 h-5 shrink-0 text-amber-600" />
          <span>
            Signed in as <strong>{userRole}</strong>. Sign in as{' '}
            <code className="font-mono font-bold">admin@shopiq.com</code> to create, edit, or
            deactivate client stores.
          </span>
        </div>
      )}

      <div className="grid sm:grid-cols-3 gap-4">
        <div className="glass card p-5">
          <div className="text-xs font-bold text-slate-400 uppercase">Active Clients</div>
          <div className="kpi-num font-extrabold text-emerald-700 mt-1.5">{activeCount}</div>
        </div>
        <div className="glass card p-5">
          <div className="text-xs font-bold text-slate-400 uppercase">Trial Accounts</div>
          <div className="kpi-num font-extrabold text-amber-600 mt-1.5">{trialCount}</div>
        </div>
        <div className="glass card p-5">
          <div className="text-xs font-bold text-slate-400 uppercase">Inactive</div>
          <div className="kpi-num font-extrabold text-slate-500 mt-1.5">{inactiveCount}</div>
        </div>
      </div>

      <div className="glass card p-5">
        <div className="flex items-center justify-between gap-3 mb-3">
          <div className="text-xs font-bold text-slate-500">Showing {clients.length === 0 ? 0 : (safePage - 1) * pageSize + 1}-{Math.min(clients.length, safePage * pageSize)} of {clients.length} clients</div>
          <div className="flex items-center gap-2">
            {isSuperAdmin && (
              <>
                <label className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
                  <input type="checkbox" checked={allSelected} onChange={toggleAll} disabled={pagedClients.length === 0} className="w-4 h-4 rounded border-slate-300 accent-indigo-600" />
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
              </>
            )}
            <label className="text-xs font-semibold text-slate-500">Rows</label>
            <select value={pageSize} onChange={(e) => setPageSize(Number(e.target.value))} className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold">
              <option value={10}>10</option><option value={20}>20</option><option value={50}>50</option>
            </select>
          </div>
        </div>
        <div className="table-wrap">
          <table className="shopiq-table">
            <thead>
              <tr>
                {isSuperAdmin && (
                  <th className="w-10">
                    <input type="checkbox" checked={allSelected} onChange={toggleAll} disabled={pagedClients.length === 0} className="w-4 h-4 rounded border-slate-300 accent-indigo-600" aria-label="Select all clients" />
                  </th>
                )}
                <th>Code</th>
                <th>Business</th>
                <th>Owner</th>
                <th>Type</th>
                <th>Domain</th>
                <th>Login ID</th>
                <th>Status</th>
                {isSuperAdmin && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {pagedClients.length === 0 && (
                <tr><td colSpan={isSuperAdmin ? 9 : 7} className="text-center py-10 text-sm text-slate-500">No clients found.</td></tr>
              )}
              {pagedClients.map((c) => (
                <tr key={c.id}>
                  {isSuperAdmin && (
                    <td>
                      <input type="checkbox" checked={selectedIds.has(c.id)} onChange={() => toggleOne(c.id)} className="w-4 h-4 rounded border-slate-300 accent-indigo-600" aria-label={`Select ${c.business}`} />
                    </td>
                  )}
                  <td className="font-mono text-xs font-bold">{c.code}</td>
                  <td className="font-bold text-slate-900 flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-indigo-600" />
                    {c.business}
                  </td>
                  <td>{c.owner}</td>
                  <td>{c.businessType}</td>
                  <td className="font-mono text-xs text-indigo-700">{c.domain}</td>
                  <td className="font-mono text-xs">{c.login}</td>
                  <td>
                    <button
                      type="button"
                      disabled={!isSuperAdmin}
                      onClick={() =>
                        onUpdateClient(c.id, {
                          status:
                            c.status === 'Active'
                              ? 'Trial'
                              : c.status === 'Trial'
                                ? 'Inactive'
                                : 'Active',
                        })
                      }
                      className={`px-2.5 py-1 rounded-full text-xs font-extrabold ${
                        c.status === 'Active'
                          ? 'bg-emerald-100 text-emerald-800'
                          : c.status === 'Trial'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {c.status}
                    </button>
                  </td>
                  {isSuperAdmin && (
                    <td>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(c)}
                          className="px-2.5 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-xs font-bold flex items-center gap-1"
                          title="Edit Client"
                        >
                          <Edit3 className="w-3.5 h-3.5" /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => { if (window.confirm(`Delete client "${c.business}"?`)) void onDeleteClient(c.id); }}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 text-xs font-bold flex items-center gap-1"
                          title="Remove Client"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Delete
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-4 pt-3 border-t border-slate-100">
          <div className="text-xs text-slate-500">Page <span className="font-bold text-slate-800">{safePage}</span> of <span className="font-bold text-slate-800">{totalPages}</span></div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={safePage <= 1} className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 disabled:opacity-40 flex items-center gap-1"><ChevronLeft className="w-3.5 h-3.5" /> Prev</button>
            <button type="button" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={safePage >= totalPages} className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 disabled:opacity-40 flex items-center gap-1">Next <ChevronRight className="w-3.5 h-3.5" /></button>
          </div>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl pop">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-extrabold text-lg text-slate-900">
                {editingClient ? 'Edit Client Store' : 'Add New Client Store'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-2 rounded-xl bg-slate-100 text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {error && (
              <div className="mb-3 p-3 rounded-xl bg-rose-50 text-rose-700 text-xs font-bold">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">
                  Business Name
                </label>
                <input
                  type="text"
                  required
                  value={business}
                  onChange={(e) => setBusiness(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">Owner Name</label>
                  <input
                    type="text"
                    required
                    value={owner}
                    onChange={(e) => setOwner(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">
                    Business Type
                  </label>
                  <input
                    type="text"
                    required
                    value={businessType}
                    onChange={(e) => setBusinessType(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">Domain</label>
                  <input
                    type="text"
                    required
                    value={domain}
                    onChange={(e) => setDomain(e.target.value)}
                    placeholder="store.shopiq.in"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">Login ID</label>
                  <input
                    type="text"
                    required
                    value={login}
                    onChange={(e) => setLogin(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as 'Active' | 'Trial' | 'Inactive')}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold"
                >
                  <option value="Active">Active</option>
                  <option value="Trial">Trial</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full grad2 text-white font-extrabold py-3 rounded-2xl text-sm"
              >
                {saving ? 'Saving...' : editingClient ? 'Update Client' : 'Provision Client'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
