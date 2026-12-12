import React, { useState } from 'react';
import {
  BarChart3,
  Bell,
  Boxes,
  Building2,
  LayoutDashboard,
  LogOut,
  Menu,
  Receipt,
  Search,
  Settings,
  ShieldCheck,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { SHOPIQ_LOGO_DATA_URL } from '../constants/branding.ts';
import { BUSINESS_DOMAINS } from '../shared/catalog.ts';
import type { NavSection, UserSession } from '../types/shopiq.ts';

interface NavigationShellProps {
  activeNav: NavSection;
  onSelectNav: (nav: NavSection) => void;
  domainKey: string;
  onSelectDomain: (key: string) => void;
  globalSearch: string;
  onGlobalSearchChange: (value: string) => void;
  unreadNotifications: number;
  user: UserSession;
  wsConnected: boolean;
  activeConnections: number;
  onLogout: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: NavSection; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'billing', label: 'Billing / POS', icon: Receipt },
  { id: 'inventory', label: 'Inventory', icon: Boxes },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'admin', label: 'Client Admin', icon: ShieldCheck },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'settings', label: 'Store Settings', icon: Settings },
];

export const NavigationShell: React.FC<NavigationShellProps> = ({
  activeNav,
  onSelectNav,
  domainKey,
  onSelectDomain,
  globalSearch,
  onGlobalSearchChange,
  unreadNotifications,
  user,
  wsConnected,
  activeConnections,
  onLogout,
  children,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const currentDomain = BUSINESS_DOMAINS.find((d) => d.key === domainKey) ?? BUSINESS_DOMAINS[0];

  const renderNavButtons = (closeDrawer?: () => void) =>
    NAV_ITEMS.map((item) => {
      const Icon = item.icon;
      const isActive = activeNav === item.id;
      return (
        <button
          key={item.id}
          type="button"
          onClick={() => {
            onSelectNav(item.id);
            closeDrawer?.();
          }}
          className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-sm font-semibold transition ${
            isActive
              ? 'grad2 text-white shadow-md shadow-indigo-500/20'
              : 'text-slate-600 hover:bg-indigo-50/70 hover:text-slate-900'
          }`}
        >
          <span className="flex items-center gap-3">
            <Icon className="w-4 h-4 shrink-0" />
            <span>{item.label}</span>
          </span>
          {item.id === 'notifications' && unreadNotifications > 0 && (
            <span
              className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                isActive ? 'bg-white/25 text-white' : 'bg-rose-500 text-white'
              }`}
            >
              {unreadNotifications}
            </span>
          )}
        </button>
      );
    });

  return (
    <div className="min-h-screen flex flex-col">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:flex fixed inset-y-0 left-0 w-[268px] flex-col justify-between bg-white/90 backdrop-blur-md border-r border-slate-200/80 p-4 z-30 no-print">
        <div>
          <div className="flex items-center gap-3 px-2 py-2 mb-4">
            <img
              src={SHOPIQ_LOGO_DATA_URL}
              alt="ShopiQ"
              className="w-10 h-10 rounded-2xl object-cover border border-slate-200"
            />
            <div className="min-w-0">
              <div className="font-extrabold text-base tracking-tight text-slate-900">
                ShopiQ Billing
              </div>
              <div className="text-[11px] text-slate-500 font-medium truncate">
                {currentDomain.name}
              </div>
            </div>
          </div>

          <div className="mb-4 px-1">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
              Business Domain (25)
            </label>
            <div className="relative">
              <Building2 className="w-4 h-4 text-indigo-600 absolute left-3 top-2.5 pointer-events-none" />
              <select
                value={domainKey}
                onChange={(e) => onSelectDomain(e.target.value)}
                aria-label="Select business domain"
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {BUSINESS_DOMAINS.map((d) => (
                  <option key={d.key} value={d.key}>
                    {d.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <nav className="space-y-1">{renderNavButtons()}</nav>
        </div>

        <div className="pt-4 border-t border-slate-200/80 space-y-2.5">
          <div className="px-3 py-2.5 rounded-2xl bg-slate-50 border border-slate-200/70">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-extrabold text-slate-900 truncate">{user.name}</div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 shrink-0">
                {user.role}
              </span>
            </div>
            <div className="text-[11px] text-slate-500 truncate mt-0.5">{user.email}</div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-2xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Wrapper */}
      <div className="lg:pl-[268px] flex-1 flex flex-col pb-20 lg:pb-6">
        {/* Top Sticky Header */}
        <header className="sticky top-0 z-20 bg-[#eef1fb]/90 backdrop-blur-md border-b border-slate-200/70 px-4 sm:px-6 py-3 no-print">
          <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 rounded-xl bg-white border border-slate-200 text-slate-700"
                aria-label="Open menu"
              >
                <Menu className="w-5 h-5" />
              </button>

              <div className="lg:hidden flex items-center gap-2 min-w-0">
                <img
                  src={SHOPIQ_LOGO_DATA_URL}
                  alt="ShopiQ"
                  className="w-8 h-8 rounded-xl object-cover"
                />
                <span className="font-extrabold text-sm truncate">{currentDomain.name}</span>
              </div>

              <div className="hidden md:flex items-center relative w-72 lg:w-80">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5" />
                <input
                  type="text"
                  value={globalSearch}
                  onChange={(e) => onGlobalSearchChange(e.target.value)}
                  placeholder="Search products, customers, invoices..."
                  className="w-full pl-9 pr-4 py-2 rounded-2xl bg-white border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              {/* Real-Time WebSocket Connection Indicator */}
              <div
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border ${
                  wsConnected
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-amber-50 text-amber-700 border-amber-200'
                }`}
                title="Real-time PostgreSQL + WebSocket synchronization status"
              >
                {wsConnected ? (
                  <>
                    <Wifi className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Live Sync</span>
                    {activeConnections > 0 && (
                      <span className="px-1.5 py-0.2 bg-emerald-600 text-white rounded-full text-[10px]">
                        {activeConnections}
                      </span>
                    )}
                  </>
                ) : (
                  <>
                    <WifiOff className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Connecting...</span>
                  </>
                )}
              </div>

              <div className="lg:hidden">
                <select
                  value={domainKey}
                  onChange={(e) => onSelectDomain(e.target.value)}
                  aria-label="Select business domain"
                  className="max-w-[140px] px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold"
                >
                  {BUSINESS_DOMAINS.map((d) => (
                    <option key={d.key} value={d.key}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={() => onSelectNav('notifications')}
                className="relative p-2.5 rounded-2xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadNotifications > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadNotifications}
                  </span>
                )}
              </button>
            </div>
          </div>
        </header>

        {/* Active View Content */}
        <main className="flex-1 px-4 sm:px-6 py-5 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 px-2 py-1.5 flex items-center justify-around no-print">
        {NAV_ITEMS.slice(0, 5).map((item) => {
          const Icon = item.icon;
          const isActive = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectNav(item.id)}
              className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-xl text-[11px] font-bold ${
                isActive ? 'text-indigo-700' : 'text-slate-500'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label.split(' ')[0]}</span>
            </button>
          );
        })}
      </nav>

      {/* Mobile Slide-Out Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex no-print">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-white h-full p-4 flex flex-col justify-between shadow-2xl z-10">
            <div>
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-2.5">
                  <img
                    src={SHOPIQ_LOGO_DATA_URL}
                    alt="ShopiQ"
                    className="w-9 h-9 rounded-xl object-cover"
                  />
                  <span className="font-extrabold text-base">ShopiQ Billing</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-2 rounded-xl bg-slate-100 text-slate-600"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <nav className="space-y-1">{renderNavButtons(() => setMobileMenuOpen(false))}</nav>
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-2xl border border-slate-200 text-xs font-bold text-slate-700"
            >
              <LogOut className="w-4 h-4" />
              Sign Out ({user.email})
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
