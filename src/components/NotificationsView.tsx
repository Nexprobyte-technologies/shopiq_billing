import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Bell, CheckCheck, ChevronLeft, ChevronRight, CreditCard, Package, Receipt, Trash2 } from 'lucide-react';
import type { NotificationItem } from '../types/shopiq.ts';

interface NotificationsViewProps {
  notifications: NotificationItem[];
  onMarkRead: (id: number) => Promise<void>;
  onMarkAllRead: () => Promise<void>;
  onDelete: (id: number) => Promise<void>;
  onBulkDelete: (ids: number[]) => Promise<void>;
}

export const NotificationsView: React.FC<NotificationsViewProps> = ({
  notifications,
  onMarkRead,
  onMarkAllRead,
  onDelete,
  onBulkDelete,
}) => {
  const unread = notifications.filter((n) => !n.isRead).length;
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const totalPages = Math.max(1, Math.ceil(notifications.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = useMemo(() => notifications.slice((safePage - 1) * pageSize, (safePage - 1) * pageSize + pageSize), [notifications, safePage, pageSize]);
  useEffect(() => { setPage(1); }, [notifications.length, pageSize]);
  useEffect(() => { setSelectedIds(new Set()); }, [safePage, pageSize, notifications.length]);

  const allSelected = paged.length > 0 && paged.every((n) => selectedIds.has(n.id));
  const toggleAll = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (paged.every((n) => next.has(n.id))) paged.forEach((n) => next.delete(n.id));
      else paged.forEach((n) => next.add(n.id));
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
    if (!window.confirm(`Delete ${selectedIds.size} selected notification(s)?`)) return;
    await onBulkDelete(Array.from(selectedIds));
    setSelectedIds(new Set());
  };

  const getIcon = (kind: string) => {
    switch (kind) {
      case 'alert':
        return <AlertTriangle className="w-4 h-4 text-amber-600" />;
      case 'credit':
        return <CreditCard className="w-4 h-4 text-rose-600" />;
      case 'stock':
        return <Package className="w-4 h-4 text-purple-600" />;
      default:
        return <Receipt className="w-4 h-4 text-indigo-600" />;
    }
  };

  return (
    <div className="space-y-5 max-w-3xl pop">
      <div className="glass card p-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl grad2 text-white flex items-center justify-center">
            <Bell className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">Notifications</h1>
            <p className="text-xs sm:text-sm text-slate-500">
              {unread} unread alerts across billing, stock &amp; customer credit
            </p>
          </div>
        </div>

        {unread > 0 && (
          <button
            type="button"
            onClick={onMarkAllRead}
            className="px-4 py-2 rounded-2xl bg-indigo-50 text-indigo-700 text-xs font-extrabold hover:bg-indigo-100 flex items-center gap-1.5"
          >
            <CheckCheck className="w-4 h-4" /> Mark All Read
          </button>
        )}
      </div>

      <div className="glass card p-4 sm:p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs font-bold text-slate-500">Showing {notifications.length === 0 ? 0 : (safePage - 1) * pageSize + 1}-{Math.min(notifications.length, safePage * pageSize)} of {notifications.length}</div>
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
              <input type="checkbox" checked={allSelected} onChange={toggleAll} disabled={paged.length === 0} className="w-4 h-4 rounded border-slate-300 accent-indigo-600" />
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
              <option value={10}>10</option><option value={20}>20</option><option value={50}>50</option>
            </select>
          </div>
        </div>

        <div className="space-y-2.5">
          {paged.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-2xl">
              No notifications yet for this business domain.
            </div>
          ) : (
            paged.map((n) => (
              <div
                key={n.id}
                onClick={() => { if (!n.isRead) void onMarkRead(n.id); }}
                className={`p-4 flex items-start justify-between gap-4 transition cursor-pointer rounded-2xl border ${
                  n.isRead ? 'opacity-75 bg-slate-50 border-slate-200' : 'border-indigo-200 bg-white'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <input
                    type="checkbox"
                    checked={selectedIds.has(n.id)}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => { e.stopPropagation(); toggleOne(n.id); }}
                    className="mt-2 w-4 h-4 rounded border-slate-300 accent-indigo-600 shrink-0"
                  />
                  <div className="w-9 h-9 rounded-xl bg-slate-100 flex items-center justify-center shrink-0 mt-0.5">
                    {getIcon(n.icon)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-sm text-slate-900">{n.title}</span>
                      {!n.isRead && <span className="w-2 h-2 rounded-full bg-indigo-600" />}
                    </div>
                    <div className="text-xs text-slate-600 mt-0.5">{n.detail}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[11px] font-semibold text-slate-400">{n.timeLabel}</span>
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); void onDelete(n.id); }}
                    className="p-2 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100"
                    title="Delete notification"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="text-xs text-slate-500">Page <span className="font-bold text-slate-800">{safePage}</span> of <span className="font-bold text-slate-800">{totalPages}</span></div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={safePage <= 1} className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 disabled:opacity-40 flex items-center gap-1"><ChevronLeft className="w-3.5 h-3.5" /> Prev</button>
            <button type="button" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={safePage >= totalPages} className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 disabled:opacity-40 flex items-center gap-1">Next <ChevronRight className="w-3.5 h-3.5" /></button>
          </div>
        </div>
      </div>
    </div>
  );
};
