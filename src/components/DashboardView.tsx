import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Boxes,
  IndianRupee,
  PackagePlus,
  Receipt,
  TrendingUp,
  Upload,
  Users,
  Wallet,
} from 'lucide-react';
import { COMPANY_GSTIN, formatINR } from '../shared/catalog.ts';
import type { BusinessKpi, NavSection, Product, StoreSettings } from '../types/shopiq.ts';

interface DashboardViewProps {
  domainLabel: string;
  settings: StoreSettings;
  kpi: BusinessKpi;
  products: Product[];
  onNavigate: (nav: NavSection) => void;
  onQuickAddProduct: (product: Product) => void;
  onRestockProduct: (productId: number, delta: number) => Promise<void>;
  onOpenUploadModal: () => void;
}

const WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Today'];

export const DashboardView: React.FC<DashboardViewProps> = ({
  domainLabel,
  settings,
  kpi,
  products,
  onNavigate,
  onQuickAddProduct,
  onRestockProduct,
  onOpenUploadModal,
}) => {
  const series = kpi.seriesJson?.length ? kpi.seriesJson : [0, 0, 0, 0, 0, 0, 0];
  const maxVal = Math.max(...series, 1);

  const topSelling = [...products].sort((a, b) => b.sold - a.sold).slice(0, 5);
  const lowStock = products.filter((p) => p.stock <= (settings.lowStockAlert || 10)).slice(0, 6);

  const cards = [
    {
      label: "Today's Sales",
      value: formatINR(kpi.todaySales),
      sub: 'Live POS counter',
      icon: IndianRupee,
      tone: 'bg-indigo-50 text-indigo-700',
    },
    {
      label: 'Monthly Sales',
      value: formatINR(kpi.monthlySales),
      sub: 'Current billing cycle',
      icon: TrendingUp,
      tone: 'bg-emerald-50 text-emerald-700',
    },
    {
      label: 'Total Revenue',
      value: formatINR(kpi.totalRevenue),
      sub: 'Cumulative turnover',
      icon: Wallet,
      tone: 'bg-purple-50 text-purple-700',
    },
    {
      label: 'Products in Stock',
      value: kpi.totalProducts.toLocaleString('en-IN'),
      sub: `${products.length} active SKUs here`,
      icon: Boxes,
      tone: 'bg-sky-50 text-sky-700',
    },
    {
      label: 'Total Customers',
      value: kpi.totalCustomers.toLocaleString('en-IN'),
      sub: 'Registered ledger accounts',
      icon: Users,
      tone: 'bg-amber-50 text-amber-700',
    },
    {
      label: 'Pending Payments',
      value: formatINR(kpi.pendingPayments),
      sub: 'Customer credit receivables',
      icon: AlertTriangle,
      tone: 'bg-rose-50 text-rose-700',
    },
  ];

  return (
    <div className="space-y-5 pop">
      {/* Store Banner */}
      <div className="grad rounded-3xl p-5 sm:p-6 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xl">
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-indigo-200 mb-1">
            {domainLabel} • GSTIN {COMPANY_GSTIN}
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            {settings.shopName || domainLabel}
          </h1>
          <p className="text-xs sm:text-sm text-indigo-100/85 mt-1">
            Real-time PostgreSQL inventory, GST billing, and customer credit tracking.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('billing')}
            className="bg-white text-slate-900 font-extrabold text-sm px-4 py-2.5 rounded-2xl shadow-md hover:bg-indigo-50 transition flex items-center gap-2"
          >
            <Receipt className="w-4 h-4 text-indigo-700" />
            New POS Bill
          </button>
          <button
            type="button"
            onClick={onOpenUploadModal}
            className="bg-white/15 border border-white/25 text-white font-bold text-sm px-4 py-2.5 rounded-2xl hover:bg-white/20 transition flex items-center gap-2"
          >
            <Upload className="w-4 h-4" />
            Upload Invoice
          </button>
        </div>
      </div>

      {/* 6 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className="glass card p-5 flex items-start justify-between gap-4">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {c.label}
                </div>
                <div className="kpi-num font-extrabold text-slate-900 mt-2">{c.value}</div>
                <div className="text-xs text-slate-500 mt-1">{c.sub}</div>
              </div>
              <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${c.tone}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* 7-Day Sales Chart + Top Selling */}
      <div className="grid lg:grid-cols-[1.45fr_1fr] gap-5">
        <div className="glass card p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="font-extrabold text-lg text-slate-900">7-Day Sales Trend</h2>
              <p className="text-xs text-slate-500">
                Daily retail billing volume updated immediately on checkout
              </p>
            </div>
            <span className="text-xs font-bold px-3 py-1 rounded-full bg-indigo-50 text-indigo-700">
              INR (₹)
            </span>
          </div>

          <div className="h-56 flex items-end justify-between gap-2 sm:gap-4 pt-6 border-b border-slate-200/80 pb-3">
            {series.map((val, idx) => {
              const heightPct = Math.max(10, Math.round((val / maxVal) * 100));
              const isToday = idx === series.length - 1;
              return (
                <div key={idx} className="flex-1 flex flex-col items-center gap-2 h-full justify-end group">
                  <div className="text-[11px] font-bold text-slate-500 tabular-nums opacity-85 group-hover:opacity-100 truncate max-w-full">
                    {formatINR(val)}
                  </div>
                  <div
                    className={`w-full max-w-[44px] rounded-t-xl transition-all duration-300 ${
                      isToday ? 'grad2 shadow-md shadow-indigo-500/25' : 'bg-indigo-200 group-hover:bg-indigo-400'
                    }`}
                    style={{ height: `${heightPct}%` }}
                    title={`${WEEK_DAYS[idx] ?? `Day ${idx + 1}`}: ${formatINR(val)}`}
                  />
                </div>
              );
            })}
          </div>
          <div className="flex justify-between gap-2 sm:gap-4 pt-2.5 text-xs font-bold text-slate-500">
            {series.map((_, idx) => (
              <div key={idx} className="flex-1 text-center">
                {WEEK_DAYS[idx] ?? `D${idx + 1}`}
              </div>
            ))}
          </div>
        </div>

        {/* Top Selling Products */}
        <div className="glass card p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-extrabold text-lg text-slate-900">Top Selling Items</h2>
              <button
                type="button"
                onClick={() => onNavigate('inventory')}
                className="text-xs font-bold text-indigo-700 hover:underline flex items-center gap-1"
              >
                All Items <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="space-y-2.5">
              {topSelling.map((prod) => (
                <div
                  key={prod.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-white border border-slate-100"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-slate-900 truncate">{prod.name}</div>
                    <div className="text-xs text-slate-500">
                      {prod.category} • {prod.sold} sold
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="font-extrabold text-sm tabular-nums text-slate-900">
                      {formatINR(prod.price)}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onQuickAddProduct(prod);
                        onNavigate('billing');
                      }}
                      className="text-xs font-bold px-2.5 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                    >
                      Bill
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Low Stock Alerts & Quick Actions */}
      <div className="grid lg:grid-cols-[1.25fr_1fr] gap-5">
        <div className="glass card p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-500" />
              <h2 className="font-extrabold text-lg text-slate-900">Low Stock Alerts</h2>
            </div>
            <span className="text-xs font-bold text-slate-500">
              Threshold: ≤ {settings.lowStockAlert} units
            </span>
          </div>

          {lowStock.length === 0 ? (
            <div className="p-6 text-center rounded-2xl bg-emerald-50/70 border border-emerald-200 text-emerald-800 text-sm font-semibold">
              All products in {domainLabel} are healthy above reorder threshold.
            </div>
          ) : (
            <div className="space-y-2.5">
              {lowStock.map((prod) => (
                <div
                  key={prod.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-amber-50/70 border border-amber-200/80"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-slate-900 truncate">{prod.name}</div>
                    <div className="text-xs text-amber-800 font-semibold">
                      Only {prod.stock} left • SKU {prod.sku}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRestockProduct(prod.id, 25)}
                    className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-amber-300 text-xs font-extrabold text-amber-900 hover:bg-amber-100 transition"
                  >
                    <PackagePlus className="w-3.5 h-3.5" />
                    Reorder +25
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="glass card p-5 sm:p-6 space-y-3">
          <h2 className="font-extrabold text-lg text-slate-900 mb-2">Quick Actions</h2>

          <button
            type="button"
            onClick={() => onNavigate('billing')}
            className="w-full text-left p-4 rounded-2xl bg-white border border-slate-200 hover:border-indigo-400 transition flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center">
                <Receipt className="w-5 h-5" />
              </div>
              <div>
                <div className="font-bold text-sm text-slate-900">Create GST Bill / POS</div>
                <div className="text-xs text-slate-500">Barcode scan, hold bills &amp; 80mm receipt</div>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400" />
          </button>

          <button
            type="button"
            onClick={onOpenUploadModal}
            className="w-full text-left p-4 rounded-2xl bg-white border border-slate-200 hover:border-indigo-400 transition flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center">
                <Upload className="w-5 h-5" />
              </div>
              <div>
                <div className="font-bold text-sm text-slate-900">Import Supplier Invoice</div>
                <div className="text-xs text-slate-500">Parse CSV / text purchase bill to stock</div>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('reports')}
            className="w-full text-left p-4 rounded-2xl bg-white border border-slate-200 hover:border-indigo-400 transition flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <BarChart3 className="w-5 h-5" />
              </div>
              <div>
                <div className="font-bold text-sm text-slate-900">GST, P&amp;L &amp; Sales Reports</div>
                <div className="text-xs text-slate-500">6 analytics views with CSV download</div>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400" />
          </button>
        </div>
      </div>
    </div>
  );
};
