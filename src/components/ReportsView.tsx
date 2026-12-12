import React, { useMemo, useState } from 'react';
import { Calendar, Download } from 'lucide-react';
import { formatINR } from '../shared/catalog.ts';
import type { BusinessKpi, InvoiceRecord, Product } from '../types/shopiq.ts';

type ReportTab =
  | 'daily'
  | 'monthly'
  | 'gst'
  | 'pnl'
  | 'purchase'
  | 'inventory';

interface ReportsViewProps {
  domainLabel: string;
  kpi: BusinessKpi;
  invoices: InvoiceRecord[];
  products: Product[];
}

const REPORT_TABS: { id: ReportTab; label: string }[] = [
  { id: 'daily', label: 'Daily Sales' },
  { id: 'monthly', label: 'Monthly Sales' },
  { id: 'gst', label: 'GST Report' },
  { id: 'pnl', label: 'Profit & Loss' },
  { id: 'purchase', label: 'Purchase Reports' },
  { id: 'inventory', label: 'Inventory Reports' },
];

export const ReportsView: React.FC<ReportsViewProps> = ({
  domainLabel,
  kpi,
  invoices,
  products,
}) => {
  const [tab, setTab] = useState<ReportTab>('daily');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const filteredInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      if (fromDate && inv.isoDate < fromDate) return false;
      if (toDate && inv.isoDate > toDate) return false;
      return true;
    });
  }, [invoices, fromDate, toDate]);

  const gstSummary = useMemo(() => {
    const taxable = filteredInvoices.reduce((s, i) => s + i.subtotal, 0);
    const totalTax = filteredInvoices.reduce((s, i) => s + i.tax, 0);
    const grand = filteredInvoices.reduce((s, i) => s + i.total, 0);
    return { taxable, cgst: totalTax / 2, sgst: totalTax / 2, totalTax, grand };
  }, [filteredInvoices]);

  const inventoryVal = useMemo(
    () => products.reduce((sum, p) => sum + p.price * p.stock, 0),
    [products],
  );

  const exportCsv = () => {
    let rows: string[] = [];
    if (tab === 'inventory') {
      rows = [
        'SKU,Product,Category,Rate,GST,Stock,Sold,StockValue',
        ...products.map(
          (p) =>
            `"${p.sku}","${p.name}","${p.category}",${p.price},${p.gst},${p.stock},${p.sold},${(p.price * p.stock).toFixed(2)}`,
        ),
      ];
    } else {
      rows = [
        'InvoiceNo,Date,Customer,Payment,Status,Subtotal,Discount,GST,Total',
        ...filteredInvoices.map(
          (inv) =>
            `"${inv.invoiceNo}","${inv.isoDate}","${inv.customerName}","${inv.paymentMethod}","${inv.status}",${inv.subtotal},${inv.discount},${inv.tax},${inv.total}`,
        ),
      ];
    }
    const blob = new Blob([rows.join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `shopiq-${tab}-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const cogsEstimate = Math.round(kpi.monthlySales * 0.72);
  const grossMargin = Math.max(0, kpi.monthlySales - cogsEstimate);
  const netProfit = Math.round(grossMargin * 0.78);

  return (
    <div className="space-y-5 pop">
      <div className="glass card p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Business &amp; GST Reports</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            {domainLabel} • Live analytics from PostgreSQL ledger
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-2xl px-3 py-1.5 text-xs">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="bg-transparent focus:outline-none font-semibold"
              aria-label="From date"
            />
            <span className="text-slate-400">to</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="bg-transparent focus:outline-none font-semibold"
              aria-label="To date"
            />
          </div>

          <button
            type="button"
            onClick={exportCsv}
            className="grad2 text-white px-4 py-2.5 rounded-2xl text-xs font-extrabold flex items-center gap-1.5"
          >
            <Download className="w-4 h-4" /> Export CSV
          </button>
        </div>
      </div>

      {/* 6 Report Tabs */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {REPORT_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`chip ${tab === t.id ? 'active' : ''}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {(tab === 'daily' || tab === 'monthly') && (
        <div className="space-y-4">
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="glass card p-5">
              <div className="text-xs font-bold text-slate-400 uppercase">
                {tab === 'daily' ? "Today's Sales" : 'Monthly Turnover'}
              </div>
              <div className="kpi-num font-extrabold text-slate-900 mt-1.5">
                {formatINR(tab === 'daily' ? kpi.todaySales : kpi.monthlySales)}
              </div>
            </div>
            <div className="glass card p-5">
              <div className="text-xs font-bold text-slate-400 uppercase">Filtered Invoices</div>
              <div className="kpi-num font-extrabold text-slate-900 mt-1.5">
                {filteredInvoices.length}
              </div>
            </div>
            <div className="glass card p-5">
              <div className="text-xs font-bold text-slate-400 uppercase">Filtered Volume</div>
              <div className="kpi-num font-extrabold text-indigo-700 mt-1.5">
                {formatINR(gstSummary.grand)}
              </div>
            </div>
          </div>

          <div className="glass card p-5">
            <div className="table-wrap">
              <table className="shopiq-table">
                <thead>
                  <tr>
                    <th>Invoice #</th>
                    <th>Date</th>
                    <th>Customer</th>
                    <th>Payment</th>
                    <th>Status</th>
                    <th>Taxable</th>
                    <th>GST</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredInvoices.map((inv) => (
                    <tr key={inv.id}>
                      <td className="font-mono font-bold text-indigo-700">{inv.invoiceNo}</td>
                      <td>{inv.dateLabel}</td>
                      <td className="font-semibold">{inv.customerName}</td>
                      <td>{inv.paymentMethod}</td>
                      <td>
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                            inv.status === 'Credit'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {inv.status}
                        </span>
                      </td>
                      <td className="tabular-nums">{formatINR(inv.subtotal)}</td>
                      <td className="tabular-nums">{formatINR(inv.tax)}</td>
                      <td className="font-extrabold tabular-nums">{formatINR(inv.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'gst' && (
        <div className="space-y-4">
          <div className="grid sm:grid-cols-4 gap-4">
            <div className="glass card p-5">
              <div className="text-xs font-bold text-slate-400 uppercase">Taxable Value</div>
              <div className="kpi-num font-extrabold text-slate-900 mt-1.5">
                {formatINR(gstSummary.taxable)}
              </div>
            </div>
            <div className="glass card p-5">
              <div className="text-xs font-bold text-slate-400 uppercase">CGST Output</div>
              <div className="kpi-num font-extrabold text-indigo-700 mt-1.5">
                {formatINR(gstSummary.cgst)}
              </div>
            </div>
            <div className="glass card p-5">
              <div className="text-xs font-bold text-slate-400 uppercase">SGST Output</div>
              <div className="kpi-num font-extrabold text-indigo-700 mt-1.5">
                {formatINR(gstSummary.sgst)}
              </div>
            </div>
            <div className="glass card p-5">
              <div className="text-xs font-bold text-slate-400 uppercase">Total GST Collected</div>
              <div className="kpi-num font-extrabold text-emerald-700 mt-1.5">
                {formatINR(gstSummary.totalTax)}
              </div>
            </div>
          </div>
          <div className="glass card p-5">
            <h3 className="font-extrabold text-base mb-3">GST Slab Breakdown (GSTR-1 Ready)</h3>
            <div className="table-wrap">
              <table className="shopiq-table">
                <thead>
                  <tr>
                    <th>Invoice #</th>
                    <th>Type</th>
                    <th>Taxable</th>
                    <th>CGST</th>
                    <th>SGST</th>
                    <th>Invoice Total</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredInvoices.map((inv) => (
                    <tr key={inv.id}>
                      <td className="font-mono font-bold">{inv.invoiceNo}</td>
                      <td>{inv.isGst ? 'GST B2C' : 'Exempt'}</td>
                      <td className="tabular-nums">₹{inv.subtotal.toFixed(2)}</td>
                      <td className="tabular-nums">₹{(inv.tax / 2).toFixed(2)}</td>
                      <td className="tabular-nums">₹{(inv.tax / 2).toFixed(2)}</td>
                      <td className="font-extrabold tabular-nums">{formatINR(inv.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'pnl' && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="glass card p-5">
            <div className="text-xs font-bold text-slate-400 uppercase">Gross Sales</div>
            <div className="kpi-num font-extrabold text-slate-900 mt-1.5">
              {formatINR(kpi.monthlySales)}
            </div>
          </div>
          <div className="glass card p-5">
            <div className="text-xs font-bold text-slate-400 uppercase">Estimated COGS (72%)</div>
            <div className="kpi-num font-extrabold text-rose-700 mt-1.5">
              {formatINR(cogsEstimate)}
            </div>
          </div>
          <div className="glass card p-5">
            <div className="text-xs font-bold text-slate-400 uppercase">Gross Margin (28%)</div>
            <div className="kpi-num font-extrabold text-indigo-700 mt-1.5">
              {formatINR(grossMargin)}
            </div>
          </div>
          <div className="glass card p-5">
            <div className="text-xs font-bold text-slate-400 uppercase">Estimated Net Profit</div>
            <div className="kpi-num font-extrabold text-emerald-700 mt-1.5">
              {formatINR(netProfit)}
            </div>
          </div>
        </div>
      )}

      {tab === 'purchase' && (
        <div className="glass card p-5">
          <h3 className="font-extrabold text-base text-slate-900 mb-3">
            Supplier Purchase &amp; Reorder Summary
          </h3>
          <div className="table-wrap">
            <table className="shopiq-table">
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Product</th>
                  <th>Category</th>
                  <th>Current Stock</th>
                  <th>Est. Purchase Value</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p.id}>
                    <td className="font-mono text-xs">{p.sku}</td>
                    <td className="font-bold">{p.name}</td>
                    <td>{p.category}</td>
                    <td className="tabular-nums">{p.stock}</td>
                    <td className="font-bold tabular-nums">
                      {formatINR(p.price * 0.72 * p.stock)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'inventory' && (
        <div className="space-y-4">
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="glass card p-5">
              <div className="text-xs font-bold text-slate-400 uppercase">Active SKUs</div>
              <div className="kpi-num font-extrabold text-slate-900 mt-1.5">{products.length}</div>
            </div>
            <div className="glass card p-5">
              <div className="text-xs font-bold text-slate-400 uppercase">Total Units on Hand</div>
              <div className="kpi-num font-extrabold text-slate-900 mt-1.5">
                {products.reduce((s, p) => s + p.stock, 0)}
              </div>
            </div>
            <div className="glass card p-5">
              <div className="text-xs font-bold text-slate-400 uppercase">Retail Stock Value</div>
              <div className="kpi-num font-extrabold text-indigo-700 mt-1.5">
                {formatINR(inventoryVal)}
              </div>
            </div>
          </div>
          <div className="glass card p-5">
            <div className="table-wrap">
              <table className="shopiq-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Category</th>
                    <th>Unit Price</th>
                    <th>Stock</th>
                    <th>Units Sold</th>
                    <th>Stock Valuation</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((p) => (
                    <tr key={p.id}>
                      <td className="font-bold">{p.name}</td>
                      <td>{p.category}</td>
                      <td className="tabular-nums">{formatINR(p.price)}</td>
                      <td className="tabular-nums font-bold">{p.stock}</td>
                      <td className="tabular-nums">{p.sold}</td>
                      <td className="font-extrabold tabular-nums">
                        {formatINR(p.price * p.stock)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
