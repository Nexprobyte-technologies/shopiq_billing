import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, Download, Edit3, Trash2, X } from 'lucide-react';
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
  onUpdateInvoice: (id: number, payload: { customerName: string; paymentMethod: string; status: 'Paid' | 'Credit' }) => Promise<void>;
  onDeleteInvoice: (id: number) => Promise<void>;
  onBulkDeleteInvoices: (ids: number[]) => Promise<void>;
  onUpdateProduct: (productId: number, payload: { name: string; category: string; price: number; gst: number; stock: number; barcode: string }) => Promise<void>;
  onDeleteProduct: (productId: number) => Promise<void>;
  onBulkDeleteProducts: (ids: number[]) => Promise<void>;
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
  onUpdateInvoice,
  onDeleteInvoice,
  onBulkDeleteInvoices,
  onUpdateProduct,
  onDeleteProduct,
  onBulkDeleteProducts,
}) => {
  const [tab, setTab] = useState<ReportTab>('daily');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [editingInvoice, setEditingInvoice] = useState<InvoiceRecord | null>(null);
  const [editCustomer, setEditCustomer] = useState('');
  const [editPayment, setEditPayment] = useState('Cash');
  const [editStatus, setEditStatus] = useState<'Paid' | 'Credit'>('Paid');
  const [saving, setSaving] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [pName, setPName] = useState(''); const [pCat, setPCat] = useState(''); const [pPrice, setPPrice] = useState(''); const [pGst, setPGst] = useState('5'); const [pStock, setPStock] = useState('0'); const [pBarcode, setPBarcode] = useState('');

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

  useEffect(() => { setPage(1); }, [tab, fromDate, toDate, pageSize, invoices.length, products.length]);
  const list = (tab === 'purchase' || tab === 'inventory') ? products : filteredInvoices;
  const totalPages = Math.max(1, Math.ceil(list.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageSlice = <T,>(arr: T[]) => arr.slice((safePage - 1) * pageSize, (safePage - 1) * pageSize + pageSize);
  const pagedInvoices = useMemo(() => pageSlice(filteredInvoices), [filteredInvoices, safePage, pageSize]);
  const pagedProducts = useMemo(() => pageSlice(products), [products, safePage, pageSize]);
  const startItem = list.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endItem = Math.min(list.length, safePage * pageSize);

  const selectionKind: 'invoice' | 'product' | 'none' =
    tab === 'purchase' || tab === 'inventory'
      ? 'product'
      : tab === 'daily' || tab === 'monthly' || tab === 'gst'
        ? 'invoice'
        : 'none';
  const currentPageIds = useMemo(
    () =>
      selectionKind === 'product'
        ? pagedProducts.map((p) => p.id)
        : selectionKind === 'invoice'
          ? pagedInvoices.map((inv) => inv.id)
          : [],
    [selectionKind, pagedProducts, pagedInvoices],
  );

  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  useEffect(() => { setSelectedIds(new Set()); }, [tab, safePage, pageSize, invoices.length, products.length]);

  const allSelected = currentPageIds.length > 0 && currentPageIds.every((id) => selectedIds.has(id));
  const toggleAll = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (currentPageIds.every((id) => next.has(id))) currentPageIds.forEach((id) => next.delete(id));
      else currentPageIds.forEach((id) => next.add(id));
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
    if (selectionKind === 'none' || selectedIds.size === 0) return;
    const label = selectionKind === 'invoice' ? 'invoice(s)' : 'product(s)';
    if (!window.confirm(`Delete ${selectedIds.size} selected ${label}?`)) return;
    const ids = Array.from(selectedIds);
    if (selectionKind === 'invoice') await onBulkDeleteInvoices(ids);
    else await onBulkDeleteProducts(ids);
    setSelectedIds(new Set());
  };

  const openEdit = (inv: InvoiceRecord) => {
    setEditingInvoice(inv);
    setEditCustomer(inv.customerName);
    setEditPayment(inv.paymentMethod);
    setEditStatus(inv.status);
  };
  const submitEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingInvoice) return;
    setSaving(true);
    try {
      await onUpdateInvoice(editingInvoice.id, { customerName: editCustomer.trim() || 'Walk-in Customer', paymentMethod: editPayment, status: editStatus });
      setEditingInvoice(null);
    } finally { setSaving(false); }
  };
  const openEditProduct = (p: Product) => { setEditingProduct(p); setPName(p.name); setPCat(p.category); setPPrice(String(p.price)); setPGst(String(p.gst)); setPStock(String(p.stock)); setPBarcode(p.barcode); };
  const submitProductEdit = async (e: React.FormEvent) => {
    e.preventDefault(); if (!editingProduct) return; setSaving(true);
    try { await onUpdateProduct(editingProduct.id, { name: pName.trim(), category: pCat.trim() || 'General', price: Number(pPrice) || 0, gst: Number(pGst) || 0, stock: Math.max(0, Number(pStock) || 0), barcode: pBarcode.trim() }); setEditingProduct(null); }
    finally { setSaving(false); }
  };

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

      {/* Bulk selection toolbar */}
      {selectionKind !== 'none' && (
        <div className="glass card p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <label className="flex items-center gap-2 text-xs font-bold text-slate-600">
            <input type="checkbox" checked={allSelected} onChange={toggleAll} disabled={currentPageIds.length === 0} className="w-4 h-4 rounded border-slate-300 accent-indigo-600" />
            Select all on this page ({currentPageIds.length})
          </label>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500">{selectedIds.size} selected</span>
            <button
              type="button"
              onClick={handleBulkDelete}
              disabled={selectedIds.size === 0}
              className="px-3 py-1.5 rounded-xl bg-rose-50 text-rose-700 text-xs font-extrabold hover:bg-rose-100 disabled:opacity-40 flex items-center gap-1"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete Selected
            </button>
          </div>
        </div>
      )}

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
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
              <div className="text-xs font-bold text-slate-500">Showing {startItem}-{endItem} of {filteredInvoices.length} invoices</div>
              <div className="flex items-center gap-2"><span className="text-xs font-semibold text-slate-500">Rows</span><select value={pageSize} onChange={(e)=>setPageSize(Number(e.target.value))} className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold"><option value={10}>10</option><option value={20}>20</option><option value={50}>50</option></select></div>
            </div>
            <div className="table-wrap">
              <table className="shopiq-table">
                <thead>
                  <tr>
                    <th className="w-10">
                      <input type="checkbox" checked={allSelected} onChange={toggleAll} disabled={currentPageIds.length === 0} className="w-4 h-4 rounded border-slate-300 accent-indigo-600" aria-label="Select all invoices" />
                    </th>
                    <th>Invoice #</th>
                    <th>Date</th>
                    <th>Customer</th>
                    <th>Payment</th>
                    <th>Status</th>
                    <th>Taxable</th>
                    <th>GST</th>
                    <th>Total</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedInvoices.length === 0 && <tr><td colSpan={10} className="text-center py-10 text-sm text-slate-500">No invoices found.</td></tr>}
                  {pagedInvoices.map((inv) => (
                    <tr key={inv.id}>
                      <td>
                        <input type="checkbox" checked={selectedIds.has(inv.id)} onChange={() => toggleOne(inv.id)} className="w-4 h-4 rounded border-slate-300 accent-indigo-600" aria-label={`Select ${inv.invoiceNo}`} />
                      </td>
                      <td className="font-mono font-bold text-indigo-700">{inv.invoiceNo}</td>
                      <td>{inv.dateLabel}</td>
                      <td className="font-semibold">{inv.customerName}</td>
                      <td>{inv.paymentMethod}</td>
                      <td>
                        <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${inv.status === 'Credit' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}`}>{inv.status}</span>
                      </td>
                      <td className="tabular-nums">{formatINR(inv.subtotal)}</td>
                      <td className="tabular-nums">{formatINR(inv.tax)}</td>
                      <td className="font-extrabold tabular-nums">{formatINR(inv.total)}</td>
                      <td>
                        <div className="flex items-center gap-1.5 min-w-[150px]">
                          <button type="button" onClick={() => openEdit(inv)} className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-bold hover:bg-indigo-100 flex items-center gap-1"><Edit3 className="w-3 h-3" /> Edit</button>
                          <button type="button" onClick={() => { if (window.confirm(`Delete invoice ${inv.invoiceNo}?`)) void onDeleteInvoice(inv.id); }} className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 text-xs font-bold hover:bg-rose-100 flex items-center gap-1"><Trash2 className="w-3 h-3" /> Delete</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-4 pt-3 border-t border-slate-100">
              <div className="text-xs text-slate-500">Page <span className="font-bold text-slate-800">{safePage}</span> of <span className="font-bold text-slate-800">{totalPages}</span></div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={()=>setPage(p=>Math.max(1,p-1))} disabled={safePage<=1} className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 disabled:opacity-40 flex items-center gap-1"><ChevronLeft className="w-3.5 h-3.5"/>Prev</button>
                <button type="button" onClick={()=>setPage(p=>Math.min(totalPages,p+1))} disabled={safePage>=totalPages} className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 disabled:opacity-40 flex items-center gap-1">Next<ChevronRight className="w-3.5 h-3.5"/></button>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'gst' && (
        <div className="space-y-4">
          <div className="grid sm:grid-cols-4 gap-4">
            <div className="glass card p-5"><div className="text-xs font-bold text-slate-400 uppercase">Taxable Value</div><div className="kpi-num font-extrabold text-slate-900 mt-1.5">{formatINR(gstSummary.taxable)}</div></div>
            <div className="glass card p-5"><div className="text-xs font-bold text-slate-400 uppercase">CGST Output</div><div className="kpi-num font-extrabold text-indigo-700 mt-1.5">{formatINR(gstSummary.cgst)}</div></div>
            <div className="glass card p-5"><div className="text-xs font-bold text-slate-400 uppercase">SGST Output</div><div className="kpi-num font-extrabold text-indigo-700 mt-1.5">{formatINR(gstSummary.sgst)}</div></div>
            <div className="glass card p-5"><div className="text-xs font-bold text-slate-400 uppercase">Total GST Collected</div><div className="kpi-num font-extrabold text-emerald-700 mt-1.5">{formatINR(gstSummary.totalTax)}</div></div>
          </div>
          <div className="glass card p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
              <h3 className="font-extrabold text-base">GST Slab Breakdown (GSTR-1 Ready)</h3>
              <div className="flex items-center gap-2"><span className="text-xs font-semibold text-slate-500">Rows</span><select value={pageSize} onChange={(e)=>setPageSize(Number(e.target.value))} className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold"><option value={10}>10</option><option value={20}>20</option><option value={50}>50</option></select></div>
            </div>
            <div className="text-xs font-bold text-slate-500 mb-3">Showing {startItem}-{endItem} of {filteredInvoices.length} invoices</div>
            <div className="table-wrap">
              <table className="shopiq-table">
                <thead>
                  <tr>
                    <th className="w-10">
                      <input type="checkbox" checked={allSelected} onChange={toggleAll} disabled={currentPageIds.length === 0} className="w-4 h-4 rounded border-slate-300 accent-indigo-600" aria-label="Select all invoices" />
                    </th>
                    <th>Invoice #</th><th>Type</th><th>Taxable</th><th>CGST</th><th>SGST</th><th>Invoice Total</th><th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedInvoices.length === 0 && <tr><td colSpan={8} className="text-center py-10 text-sm text-slate-500">No invoices found.</td></tr>}
                  {pagedInvoices.map((inv) => (
                    <tr key={inv.id}>
                      <td>
                        <input type="checkbox" checked={selectedIds.has(inv.id)} onChange={() => toggleOne(inv.id)} className="w-4 h-4 rounded border-slate-300 accent-indigo-600" aria-label={`Select ${inv.invoiceNo}`} />
                      </td>
                      <td className="font-mono font-bold">{inv.invoiceNo}</td>
                      <td>{inv.isGst ? 'GST B2C' : 'Exempt'}</td>
                      <td className="tabular-nums">₹{inv.subtotal.toFixed(2)}</td>
                      <td className="tabular-nums">₹{(inv.tax / 2).toFixed(2)}</td>
                      <td className="tabular-nums">₹{(inv.tax / 2).toFixed(2)}</td>
                      <td className="font-extrabold tabular-nums">{formatINR(inv.total)}</td>
                      <td>
                        <div className="flex items-center gap-1.5 min-w-[150px]">
                          <button type="button" onClick={() => openEdit(inv)} className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-bold hover:bg-indigo-100 flex items-center gap-1"><Edit3 className="w-3 h-3" /> Edit</button>
                          <button type="button" onClick={() => { if (window.confirm(`Delete invoice ${inv.invoiceNo}?`)) void onDeleteInvoice(inv.id); }} className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 text-xs font-bold hover:bg-rose-100 flex items-center gap-1"><Trash2 className="w-3 h-3" /> Delete</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-4 pt-3 border-t border-slate-100">
              <div className="text-xs text-slate-500">Page <span className="font-bold text-slate-800">{safePage}</span> of <span className="font-bold text-slate-800">{totalPages}</span></div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={()=>setPage(p=>Math.max(1,p-1))} disabled={safePage<=1} className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 disabled:opacity-40 flex items-center gap-1"><ChevronLeft className="w-3.5 h-3.5"/>Prev</button>
                <button type="button" onClick={()=>setPage(p=>Math.min(totalPages,p+1))} disabled={safePage>=totalPages} className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 disabled:opacity-40 flex items-center gap-1">Next<ChevronRight className="w-3.5 h-3.5"/></button>
              </div>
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
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
            <h3 className="font-extrabold text-base text-slate-900">Supplier Purchase &amp; Reorder Summary</h3>
            <div className="flex items-center gap-2"><span className="text-xs font-semibold text-slate-500">Rows</span><select value={pageSize} onChange={(e)=>setPageSize(Number(e.target.value))} className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold"><option value={10}>10</option><option value={20}>20</option><option value={50}>50</option></select></div>
          </div>
          <div className="text-xs font-bold text-slate-500 mb-3">Showing {startItem}-{endItem} of {products.length} products</div>
          <div className="table-wrap">
            <table className="shopiq-table">
              <thead>
                <tr>
                  <th className="w-10">
                    <input type="checkbox" checked={allSelected} onChange={toggleAll} disabled={currentPageIds.length === 0} className="w-4 h-4 rounded border-slate-300 accent-indigo-600" aria-label="Select all products" />
                  </th>
                  <th>SKU</th><th>Product</th><th>Category</th><th>Current Stock</th><th>Est. Purchase Value</th><th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {pagedProducts.length === 0 && <tr><td colSpan={7} className="text-center py-10 text-sm text-slate-500">No products found.</td></tr>}
                {pagedProducts.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <input type="checkbox" checked={selectedIds.has(p.id)} onChange={() => toggleOne(p.id)} className="w-4 h-4 rounded border-slate-300 accent-indigo-600" aria-label={`Select ${p.name}`} />
                    </td>
                    <td className="font-mono text-xs">{p.sku}</td>
                    <td className="font-bold">{p.name}</td>
                    <td>{p.category}</td>
                    <td className="tabular-nums">{p.stock}</td>
                    <td className="font-bold tabular-nums">{formatINR(p.price * 0.72 * p.stock)}</td>
                    <td>
                      <div className="flex items-center gap-1.5 min-w-[150px]">
                        <button type="button" onClick={()=>openEditProduct(p)} className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-bold hover:bg-indigo-100 flex items-center gap-1"><Edit3 className="w-3 h-3"/>Edit</button>
                        <button type="button" onClick={()=>{ if(window.confirm(`Delete "${p.name}"?`)) void onDeleteProduct(p.id); }} className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 text-xs font-bold hover:bg-rose-100 flex items-center gap-1"><Trash2 className="w-3 h-3"/>Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-4 pt-3 border-t border-slate-100">
            <div className="text-xs text-slate-500">Page <span className="font-bold text-slate-800">{safePage}</span> of <span className="font-bold text-slate-800">{totalPages}</span></div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={()=>setPage(p=>Math.max(1,p-1))} disabled={safePage<=1} className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 disabled:opacity-40 flex items-center gap-1"><ChevronLeft className="w-3.5 h-3.5"/>Prev</button>
              <button type="button" onClick={()=>setPage(p=>Math.min(totalPages,p+1))} disabled={safePage>=totalPages} className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 disabled:opacity-40 flex items-center gap-1">Next<ChevronRight className="w-3.5 h-3.5"/></button>
            </div>
          </div>
        </div>
      )}

      {tab === 'inventory' && (
        <div className="space-y-4">
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="glass card p-5"><div className="text-xs font-bold text-slate-400 uppercase">Active SKUs</div><div className="kpi-num font-extrabold text-slate-900 mt-1.5">{products.length}</div></div>
            <div className="glass card p-5"><div className="text-xs font-bold text-slate-400 uppercase">Total Units on Hand</div><div className="kpi-num font-extrabold text-slate-900 mt-1.5">{products.reduce((s, p) => s + p.stock, 0)}</div></div>
            <div className="glass card p-5"><div className="text-xs font-bold text-slate-400 uppercase">Retail Stock Value</div><div className="kpi-num font-extrabold text-indigo-700 mt-1.5">{formatINR(inventoryVal)}</div></div>
          </div>
          <div className="glass card p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
              <h3 className="font-extrabold text-base text-slate-900">Inventory Report</h3>
              <div className="flex items-center gap-2"><span className="text-xs font-semibold text-slate-500">Rows</span><select value={pageSize} onChange={(e)=>setPageSize(Number(e.target.value))} className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold"><option value={10}>10</option><option value={20}>20</option><option value={50}>50</option></select></div>
            </div>
            <div className="text-xs font-bold text-slate-500 mb-3">Showing {startItem}-{endItem} of {products.length} products</div>
            <div className="table-wrap">
              <table className="shopiq-table">
                <thead>
                  <tr>
                    <th className="w-10">
                      <input type="checkbox" checked={allSelected} onChange={toggleAll} disabled={currentPageIds.length === 0} className="w-4 h-4 rounded border-slate-300 accent-indigo-600" aria-label="Select all products" />
                    </th>
                    <th>Product</th><th>Category</th><th>Unit Price</th><th>Stock</th><th>Units Sold</th><th>Stock Valuation</th><th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedProducts.length === 0 && <tr><td colSpan={8} className="text-center py-10 text-sm text-slate-500">No products found.</td></tr>}
                  {pagedProducts.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <input type="checkbox" checked={selectedIds.has(p.id)} onChange={() => toggleOne(p.id)} className="w-4 h-4 rounded border-slate-300 accent-indigo-600" aria-label={`Select ${p.name}`} />
                      </td>
                      <td className="font-bold">{p.name}</td>
                      <td>{p.category}</td>
                      <td className="tabular-nums">{formatINR(p.price)}</td>
                      <td className="tabular-nums font-bold">{p.stock}</td>
                      <td className="tabular-nums">{p.sold}</td>
                      <td className="font-extrabold tabular-nums">{formatINR(p.price * p.stock)}</td>
                      <td>
                        <div className="flex items-center gap-1.5 min-w-[150px]">
                          <button type="button" onClick={()=>openEditProduct(p)} className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-bold hover:bg-indigo-100 flex items-center gap-1"><Edit3 className="w-3 h-3"/>Edit</button>
                          <button type="button" onClick={()=>{ if(window.confirm(`Delete "${p.name}"?`)) void onDeleteProduct(p.id); }} className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 text-xs font-bold hover:bg-rose-100 flex items-center gap-1"><Trash2 className="w-3 h-3"/>Delete</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-4 pt-3 border-t border-slate-100">
              <div className="text-xs text-slate-500">Page <span className="font-bold text-slate-800">{safePage}</span> of <span className="font-bold text-slate-800">{totalPages}</span></div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={()=>setPage(p=>Math.max(1,p-1))} disabled={safePage<=1} className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 disabled:opacity-40 flex items-center gap-1"><ChevronLeft className="w-3.5 h-3.5"/>Prev</button>
                <button type="button" onClick={()=>setPage(p=>Math.min(totalPages,p+1))} disabled={safePage>=totalPages} className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 disabled:opacity-40 flex items-center gap-1">Next<ChevronRight className="w-3.5 h-3.5"/></button>
              </div>
            </div>
          </div>
        </div>
      )}
      {editingInvoice && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl pop">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-extrabold text-lg text-slate-900">Edit Invoice</h3>
                <p className="text-xs text-slate-500 mt-0.5">{editingInvoice.invoiceNo}</p>
              </div>
              <button type="button" onClick={()=>setEditingInvoice(null)} className="p-2 rounded-xl bg-slate-100 text-slate-600"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={submitEdit} className="space-y-3.5">
              <div><label className="block text-xs font-bold text-slate-500 mb-1">Customer Name</label><input value={editCustomer} onChange={(e)=>setEditCustomer(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="block text-xs font-bold text-slate-500 mb-1">Payment</label><select value={editPayment} onChange={(e)=>setEditPayment(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold"><option>Cash</option><option>UPI</option><option>Card</option><option>Credit</option></select></div>
                <div><label className="block text-xs font-bold text-slate-500 mb-1">Status</label><select value={editStatus} onChange={(e)=>setEditStatus(e.target.value as 'Paid'|'Credit')} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold"><option value="Paid">Paid</option><option value="Credit">Credit</option></select></div>
              </div>
              <button type="submit" disabled={saving} className="w-full grad2 text-white font-extrabold py-3 rounded-2xl text-sm">{saving ? 'Saving...' : 'Update Invoice'}</button>
            </form>
          </div>
        </div>
      )}

      {editingProduct && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl pop">
            <div className="flex items-center justify-between mb-4">
              <div><h3 className="font-extrabold text-lg text-slate-900">Edit Product</h3><p className="text-xs text-slate-500 mt-0.5">{editingProduct.sku}</p></div>
              <button type="button" onClick={()=>setEditingProduct(null)} className="p-2 rounded-xl bg-slate-100 text-slate-600"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={submitProductEdit} className="space-y-3.5">
              <div><label className="block text-xs font-bold text-slate-500 mb-1">Product Name</label><input value={pName} onChange={(e)=>setPName(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="block text-xs font-bold text-slate-500 mb-1">Category</label><input value={pCat} onChange={(e)=>setPCat(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" /></div>
                <div><label className="block text-xs font-bold text-slate-500 mb-1">Price (₹)</label><input type="number" min={1} value={pPrice} onChange={(e)=>setPPrice(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" /></div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="block text-xs font-bold text-slate-500 mb-1">GST (%)</label><select value={pGst} onChange={(e)=>setPGst(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"><option value="0">0%</option><option value="5">5%</option><option value="12">12%</option><option value="18">18%</option><option value="28">28%</option></select></div>
                <div><label className="block text-xs font-bold text-slate-500 mb-1">Stock</label><input type="number" min={0} value={pStock} onChange={(e)=>setPStock(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" /></div>
              </div>
              <div><label className="block text-xs font-bold text-slate-500 mb-1">Barcode</label><input value={pBarcode} onChange={(e)=>setPBarcode(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono" /></div>
              <button type="submit" disabled={saving} className="w-full grad2 text-white font-extrabold py-3 rounded-2xl text-sm">{saving ? 'Saving...' : 'Update Product'}</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
