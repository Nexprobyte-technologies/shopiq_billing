import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Download,
  FileSpreadsheet,
  Minus,
  PackagePlus,
  Plus,
  Receipt,
  Search,
  Upload,
  X,
} from 'lucide-react';
import { formatINR } from '../shared/catalog.ts';
import type { Product, StoreSettings } from '../types/shopiq.ts';

interface ImportedInvoiceRow {
  name: string;
  category: string;
  price: number;
  gst: number;
  stock: number;
  barcode: string;
}

interface InventoryViewProps {
  domainLabel: string;
  settings: StoreSettings;
  products: Product[];
  globalSearch: string;
  uploadModalOpen: boolean;
  onSetUploadModalOpen: (open: boolean) => void;
  onCreateProduct: (payload: {
    name: string;
    category: string;
    price: number;
    gst: number;
    stock: number;
    barcode: string;
  }) => Promise<void>;
  onAdjustStock: (productId: number, delta: number) => Promise<void>;
  onImportProducts: (items: ImportedInvoiceRow[]) => Promise<{ createdCount: number; updatedCount: number }>;
  onBillProduct: (product: Product) => void;
}

export const InventoryView: React.FC<InventoryViewProps> = ({
  domainLabel,
  settings,
  products,
  globalSearch,
  uploadModalOpen,
  onSetUploadModalOpen,
  onCreateProduct,
  onAdjustStock,
  onImportProducts,
  onBillProduct,
}) => {
  const [filterCat, setFilterCat] = useState('All');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [addOpen, setAddOpen] = useState(false);

  // Add Product state
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('General');
  const [newPrice, setNewPrice] = useState('');
  const [newGst, setNewGst] = useState('5');
  const [newStock, setNewStock] = useState('25');
  const [newBarcode, setNewBarcode] = useState('');
  const [saving, setSaving] = useState(false);

  // Upload Invoice state
  const [parsedRows, setParsedRows] = useState<ImportedInvoiceRow[]>([
    { name: 'Organic Basmati 5kg', category: 'Grocery', price: 520, gst: 5, stock: 20, barcode: '8901030991101' },
    { name: 'Cold Pressed Mustard Oil 1L', category: 'Grocery', price: 215, gst: 5, stock: 30, barcode: '8901030991102' },
  ]);
  const [importStatus, setImportStatus] = useState<string | null>(null);

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(products.map((p) => p.category)))],
    [products],
  );

  const query = (search || globalSearch).trim().toLowerCase();
  const filtered = useMemo(() => {
    return products.filter((p) => {
      if (filterCat !== 'All' && p.category !== filterCat) return false;
      if (lowStockOnly && p.stock > settings.lowStockAlert) return false;
      if (!query) return true;
      return (
        p.name.toLowerCase().includes(query) ||
        p.category.toLowerCase().includes(query) ||
        p.barcode.toLowerCase().includes(query) ||
        p.sku.toLowerCase().includes(query)
      );
    });
  }, [products, filterCat, lowStockOnly, query, settings.lowStockAlert]);

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || Number(newPrice) <= 0) return;
    setSaving(true);
    try {
      await onCreateProduct({
        name: newName.trim(),
        category: newCategory.trim() || 'General',
        price: Number(newPrice),
        gst: Number(newGst) || 5,
        stock: Math.max(0, Number(newStock) || 0),
        barcode: newBarcode.trim(),
      });
      setAddOpen(false);
      setNewName('');
      setNewPrice('');
      setNewBarcode('');
    } finally {
      setSaving(false);
    }
  };

  const handleFileParse = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const items: ImportedInvoiceRow[] = [];
    for (let i = 0; i < lines.length; i += 1) {
      const cols = lines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
      if (i === 0 && cols[0]?.toLowerCase().includes('name')) continue;
      const name = cols[0];
      if (!name) continue;
      items.push({
        name,
        category: cols[1] || 'Imported',
        price: Math.max(1, Number(cols[2]) || 100),
        gst: Number.isFinite(Number(cols[3])) ? Number(cols[3]) : 5,
        stock: Math.max(1, Math.floor(Number(cols[4]) || 10)),
        barcode: cols[5] || '',
      });
    }
    if (items.length > 0) {
      setParsedRows(items);
      setImportStatus(`Parsed ${items.length} rows from ${file.name}`);
    } else {
      setImportStatus('No valid CSV rows detected. Expected: Name,Category,Price,GST,Stock,Barcode');
    }
  };

  const downloadSampleCsv = () => {
    const csv = [
      'Name,Category,Price,GST,Stock,Barcode',
      'Premium Basmati Rice 5kg,Grocery,510,5,25,8901030992001',
      'Pure Cow Ghee 500ml,Dairy,365,12,18,8901030992002',
      'Filter Coffee Powder 250g,Beverages,195,5,30,8901030992003',
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'shopiq-purchase-sample.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleConfirmImport = async () => {
    if (parsedRows.length === 0) return;
    setSaving(true);
    try {
      const res = await onImportProducts(parsedRows);
      setImportStatus(
        `Imported into PostgreSQL: ${res.createdCount} added, ${res.updatedCount} restocked.`,
      );
      setTimeout(() => {
        onSetUploadModalOpen(false);
        setImportStatus(null);
      }, 900);
    } finally {
      setSaving(false);
    }
  };

  const totalValue = products.reduce((sum, p) => sum + p.price * p.stock, 0);
  const lowCount = products.filter((p) => p.stock <= settings.lowStockAlert).length;

  return (
    <div className="space-y-5 pop">
      <div className="glass card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Inventory Management</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            {domainLabel} • {products.length} SKUs • Valuation {formatINR(totalValue)} •{' '}
            <span className="text-rose-600 font-bold">{lowCount} low stock</span>
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => onSetUploadModalOpen(true)}
            className="px-4 py-2.5 rounded-2xl border border-slate-200 bg-white text-xs font-extrabold text-slate-800 hover:bg-slate-50 flex items-center gap-2"
          >
            <Upload className="w-4 h-4 text-purple-600" />
            Upload Invoice
          </button>
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="grad2 text-white px-4 py-2.5 rounded-2xl text-xs font-extrabold shadow-md shadow-indigo-500/20 flex items-center gap-2"
          >
            <PackagePlus className="w-4 h-4" />
            Add Product
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="glass card p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilterCat(cat)}
              className={`chip ${filterCat === cat ? 'active' : ''}`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setLowStockOnly((v) => !v)}
            className={`chip flex items-center gap-1.5 ${lowStockOnly ? 'active' : ''}`}
          >
            <AlertCircle className="w-3.5 h-3.5" /> Low Stock
          </button>
          <div className="relative flex-1 sm:w-56">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search SKU, barcode..."
              className="w-full pl-9 pr-3 py-2 rounded-2xl border border-slate-200 bg-white text-xs font-medium"
            />
          </div>
        </div>
      </div>

      {/* Product Table */}
      <div className="glass card p-4 sm:p-5">
        <div className="table-wrap">
          <table className="shopiq-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Category</th>
                <th>Barcode</th>
                <th>Rate</th>
                <th>GST</th>
                <th>Stock</th>
                <th>Sold</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => {
                const isLow = p.stock <= settings.lowStockAlert;
                return (
                  <tr key={p.id}>
                    <td>
                      <div className="font-bold text-slate-900">{p.name}</div>
                      <div className="text-[11px] font-mono text-slate-400">{p.sku}</div>
                    </td>
                    <td>
                      <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold">
                        {p.category}
                      </span>
                    </td>
                    <td className="font-mono text-xs text-slate-500">{p.barcode}</td>
                    <td className="font-extrabold tabular-nums">{formatINR(p.price)}</td>
                    <td className="tabular-nums text-xs font-bold">{p.gst}%</td>
                    <td>
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-extrabold tabular-nums ${
                          isLow ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        {p.stock}
                      </span>
                    </td>
                    <td className="tabular-nums text-slate-600">{p.sold}</td>
                    <td>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onAdjustStock(p.id, 10)}
                          className="px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-bold hover:bg-emerald-100 flex items-center gap-0.5"
                          title="Stock In +10"
                        >
                          <Plus className="w-3 h-3" /> 10
                        </button>
                        <button
                          type="button"
                          onClick={() => onAdjustStock(p.id, -1)}
                          className="px-2 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold hover:bg-slate-200 flex items-center"
                          title="Stock Out -1"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={p.stock <= 0}
                          onClick={() => onBillProduct(p)}
                          className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-bold hover:bg-indigo-100 disabled:opacity-40 flex items-center gap-1"
                        >
                          <Receipt className="w-3 h-3" /> Bill
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Product Modal */}
      {addOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl pop">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-extrabold text-lg text-slate-900">Add New Product</h3>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="p-2 rounded-xl bg-slate-100 text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">Product Name</label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g., Filter Coffee 500g"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">Category</label>
                  <input
                    type="text"
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">Price (₹)</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">GST (%)</label>
                  <select
                    value={newGst}
                    onChange={(e) => setNewGst(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  >
                    <option value="0">0%</option>
                    <option value="5">5%</option>
                    <option value="12">12%</option>
                    <option value="18">18%</option>
                    <option value="28">28%</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">Initial Stock</label>
                  <input
                    type="number"
                    min={0}
                    value={newStock}
                    onChange={(e) => setNewStock(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">
                  Barcode (optional auto-generated)
                </label>
                <input
                  type="text"
                  value={newBarcode}
                  onChange={(e) => setNewBarcode(e.target.value)}
                  placeholder="8901030..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full grad2 text-white font-extrabold py-3 rounded-2xl text-sm"
              >
                {saving ? 'Saving to PostgreSQL...' : 'Save Product'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Upload Purchase Invoice Modal */}
      {uploadModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl pop space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-purple-700" />
                <h3 className="font-extrabold text-lg text-slate-900">
                  Import Supplier Purchase Invoice
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onSetUploadModalOpen(false)}
                className="p-2 rounded-xl bg-slate-100 text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-dashed border-slate-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-sm font-bold text-slate-800">
                  Upload CSV / TXT supplier bill
                </div>
                <div className="text-xs text-slate-500">
                  Columns: Name, Category, Price, GST %, Stock, Barcode
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={downloadSampleCsv}
                  className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" /> Sample CSV
                </button>
                <label className="grad2 text-white px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer">
                  Choose File
                  <input
                    type="file"
                    accept=".csv,.txt"
                    onChange={handleFileParse}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {importStatus && (
              <div className="px-4 py-2.5 rounded-xl bg-indigo-50 border border-indigo-200 text-xs font-bold text-indigo-800">
                {importStatus}
              </div>
            )}

            <div className="table-wrap border border-slate-200 rounded-2xl">
              <table className="shopiq-table">
                <thead>
                  <tr>
                    <th>Item Name</th>
                    <th>Category</th>
                    <th>Price (₹)</th>
                    <th>GST %</th>
                    <th>Qty</th>
                  </tr>
                </thead>
                <tbody>
                  {parsedRows.map((row, idx) => (
                    <tr key={idx}>
                      <td>
                        <input
                          type="text"
                          value={row.name}
                          onChange={(e) => {
                            const next = [...parsedRows];
                            next[idx] = { ...row, name: e.target.value };
                            setParsedRows(next);
                          }}
                          className="w-full px-2 py-1 rounded-lg border border-slate-200 text-xs font-bold"
                        />
                      </td>
                      <td>
                        <input
                          type="text"
                          value={row.category}
                          onChange={(e) => {
                            const next = [...parsedRows];
                            next[idx] = { ...row, category: e.target.value };
                            setParsedRows(next);
                          }}
                          className="w-28 px-2 py-1 rounded-lg border border-slate-200 text-xs"
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          value={row.price}
                          onChange={(e) => {
                            const next = [...parsedRows];
                            next[idx] = { ...row, price: Number(e.target.value) || 0 };
                            setParsedRows(next);
                          }}
                          className="w-20 px-2 py-1 rounded-lg border border-slate-200 text-xs tabular-nums"
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          value={row.gst}
                          onChange={(e) => {
                            const next = [...parsedRows];
                            next[idx] = { ...row, gst: Number(e.target.value) || 0 };
                            setParsedRows(next);
                          }}
                          className="w-16 px-2 py-1 rounded-lg border border-slate-200 text-xs tabular-nums"
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          value={row.stock}
                          onChange={(e) => {
                            const next = [...parsedRows];
                            next[idx] = { ...row, stock: Number(e.target.value) || 0 };
                            setParsedRows(next);
                          }}
                          className="w-16 px-2 py-1 rounded-lg border border-slate-200 text-xs tabular-nums"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() =>
                  setParsedRows((r) => [
                    ...r,
                    { name: '', category: 'General', price: 100, gst: 5, stock: 10, barcode: '' },
                  ])
                }
                className="px-4 py-2.5 rounded-2xl border border-slate-200 text-xs font-bold text-slate-700"
              >
                + Add Row
              </button>
              <button
                type="button"
                disabled={saving || parsedRows.length === 0}
                onClick={handleConfirmImport}
                className="grad2 text-white px-5 py-2.5 rounded-2xl text-xs font-extrabold"
              >
                {saving ? 'Importing...' : `Import ${parsedRows.length} Items to Inventory`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
