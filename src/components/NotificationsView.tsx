import React from 'react';
import { AlertTriangle, Bell, CheckCheck, CreditCard, Package, Receipt } from 'lucide-react';
import type { NotificationItem } from '../types/shopiq.ts';

interface NotificationsViewProps {
  notifications: NotificationItem[];
  onMarkRead: (id: number) => Promise<void>;
  onMarkAllRead: () => Promise<void>;
}

export const NotificationsView: React.FC<NotificationsViewProps> = ({
  notifications,
  onMarkRead,
  onMarkAllRead,
}) => {
  const unread = notifications.filter((n) => !n.isRead).length;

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

      <div className="space-y-2.5">
        {notifications.length === 0 ? (
          <div className="glass card p-8 text-center text-sm text-slate-500">
            No notifications yet for this business domain.
          </div>
        ) : (
          notifications.map((n) => (
            <div
              key={n.id}
              onClick={() => {
                if (!n.isRead) void onMarkRead(n.id);
              }}
              className={`glass card p-4 flex items-start justify-between gap-4 transition cursor-pointer ${
                n.isRead ? 'opacity-75' : 'border border-indigo-200 bg-white'
              }`}
            >
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-slate-100 flex items-center justify-center shrink-0 mt-0.5">
                  {getIcon(n.icon)}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-sm text-slate-900">{n.title}</span>
                    {!n.isRead && (
                      <span className="w-2 h-2 rounded-full bg-indigo-600" />
                    )}
                  </div>
                  <div className="text-xs text-slate-600 mt-0.5">{n.detail}</div>
                </div>
              </div>
              <span className="text-[11px] font-semibold text-slate-400 shrink-0">
                {n.timeLabel}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
