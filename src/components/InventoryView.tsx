import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Barcode,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  FileSpreadsheet,
  Minus,
  PackagePlus,
  Plus,
  Printer,
  Receipt,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { formatINR } from '../shared/catalog.ts';
import { generateUniqueEan13 } from '../lib/barcode.ts';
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
  onUpdateProduct: (productId: number, payload: {
    name: string;
    category: string;
    price: number;
    gst: number;
    stock: number;
    barcode: string;
  }) => Promise<void>;
  onAdjustStock: (productId: number, delta: number) => Promise<void>;
  onDeleteProduct: (productId: number) => Promise<void>;
  onBulkDeleteProducts: (ids: number[]) => Promise<void>;
  onImportProducts: (items: ImportedInvoiceRow[]) => Promise<{ createdCount: number; updatedCount: number }>;
  onBillProduct: (product: Product) => void;
}

const EAN_L = ['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'];
const EAN_G = ['0100111','0110011','0011011','0100001','0011101','0111001','0000101','0010001','0001001','0010111'];
const EAN_R = ['1110010','1100110','1101100','1000010','1011100','1001110','1010000','1000100','1001000','1110100'];
const EAN_PARITY: Record<string, string> = {
  '0':'LLLLLL','1':'LLGLGG','2':'LLGGLG','3':'LLGGGL','4':'LGLLGG','5':'LGGLLG','6':'LGGGLL','7':'LGLGLG','8':'LGLGGL','9':'LGGLGL',
};

function encodeEan13(input: string): string | null {
  const digits = input.replace(/\D/g, '');
  if (digits.length !== 13) return null;
  const first = digits[0];
  const left = digits.slice(1, 7).split('');
  const right = digits.slice(7).split('');
  const parity = EAN_PARITY[first];
  if (!parity) return null;
  let bits = '101'; // start
  left.forEach((d, i) => {
    const n = Number(d);
    bits += (parity[i] === 'G' ? EAN_G[n] : EAN_L[n]);
  });
  bits += '01010'; // middle
  right.forEach((d) => { bits += EAN_R[Number(d)]; });
  bits += '101'; // end
  return bits;
}

const CODE128B: string[] = [
  '212222','222122','222221','121223','121322','131222','122213','122312','132212','221213',
  '221312','231212','112232','122132','122231','113222','123122','123221','223211','221132',
  '221231','213212','223112','312131','311222','321122','321221','312212','322112','322211',
  '212123','212321','232121','111323','131123','131321','112313','132113','132311','211313',
  '231113','231311','112133','112331','132131','113123','113321','133121','313121','211331',
  '231131','213113','213311','213131','311123','311321','331121','312113','312311','332111',
  '314111','221411','431111','111224','111422','121124','121421','141122','141221','112214',
  '112412','122114','122411','142112','142211','241211','221114','413111','241112','134111',
  '111242','121142','121241','114212','124112','124211','411212','421112','421211','212141',
  '214121','412121','111143','111341','131141','114113','114311','411113','411311','113141',
  '114131','311141','411131','211412','211214','211232','2331112',
];

function encodeCode128B(text: string): string | null {
  if (!text) return null;
  const codes: number[] = [104]; // Start B
  for (const ch of text) {
    const code = ch.charCodeAt(0) - 32;
    if (code < 0 || code > 95) return null;
    codes.push(code);
  }
  let checksum = codes[0];
  for (let i = 1; i < codes.length; i++) checksum += codes[i] * i;
  codes.push(checksum % 103);
  codes.push(106); // Stop
  let bits = '';
  for (const c of codes) {
    const pattern = CODE128B[c];
    if (!pattern) return null;
    for (let i = 0; i < pattern.length; i++) {
      const w = Number(pattern[i]);
      bits += (i % 2 === 0 ? '1' : '0').repeat(w);
    }
  }
  return bits;
}

const BarcodeSvg: React.FC<{ value: string; height?: number }> = ({ value, height = 64 }) => {
  const normalized = (value || '').trim();
  const ean = encodeEan13(normalized);
  const bits = ean ?? encodeCode128B(normalized);
  if (!bits) {
    return <div className="text-[10px] font-mono text-slate-500 break-all px-2 py-3 border border-slate-200 rounded">{normalized || 'NO BARCODE'}</div>;
  }
  let x = 0;
  const rects: React.ReactNode[] = [];
  for (let i = 0; i < bits.length; i++) {
    if (bits[i] === '1') {
      let j = i;
      while (j < bits.length && bits[j] === '1') j++;
      rects.push(<rect key={i} x={x} y={0} width={j - i} height={height} fill="#111" />);
      x += (j - i);
      i = j - 1;
    } else {
      x += 1;
    }
  }
  return (
    <svg viewBox={`0 0 ${bits.length} ${height}`} width="100%" height={height} preserveAspectRatio="none" aria-label={`Barcode ${normalized}`}>
      <rect x={0} y={0} width={bits.length} height={height} fill="#fff" />
      {rects}
    </svg>
  );
};

export const InventoryView: React.FC<InventoryViewProps> = ({
  domainLabel,
  settings,
  products,
  globalSearch,
  uploadModalOpen,
  onSetUploadModalOpen,
  onCreateProduct,
  onUpdateProduct,
  onAdjustStock,
  onDeleteProduct,
  onBulkDeleteProducts,
  onImportProducts,
  onBillProduct,
}) => {
  const [filterCat, setFilterCat] = useState('All');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());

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

  useEffect(() => { setPage(1); }, [filterCat, lowStockOnly, query, pageSize]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedProducts = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, safePage, pageSize]);
  const startItem = filtered.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endItem = Math.min(filtered.length, safePage * pageSize);

  useEffect(() => { setSelectedIds(new Set()); }, [filterCat, lowStockOnly, query, pageSize, safePage, filtered.length]);

  const allSelected = pagedProducts.length > 0 && pagedProducts.every((p) => selectedIds.has(p.id));
  const toggleAll = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (pagedProducts.every((p) => next.has(p.id))) pagedProducts.forEach((p) => next.delete(p.id));
      else pagedProducts.forEach((p) => next.add(p.id));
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
    if (!window.confirm(`Delete ${selectedIds.size} selected product(s) from inventory? This cannot be undone.`)) return;
    await onBulkDeleteProducts(Array.from(selectedIds));
    setSelectedIds(new Set());
  };

  const [labelProduct, setLabelProduct] = useState<Product | null>(null);
  const [labelQty, setLabelQty] = useState(1);
  const labelPrintRef = useRef<HTMLDivElement | null>(null);

  const resetProductForm = () => {
    setNewName('');
    setNewPrice('');
    setNewBarcode('');
    setNewStock('25');
    setNewCategory('General');
    setNewGst('5');
    setEditingProduct(null);
  };

  const openAddModal = () => {
    resetProductForm();
    setAddOpen(true);
  };

  const openEditModal = (p: Product) => {
    setEditingProduct(p);
    setNewName(p.name);
    setNewCategory(p.category);
    setNewPrice(String(p.price));
    setNewGst(String(p.gst));
    setNewStock(String(p.stock));
    setNewBarcode(p.barcode);
    setAddOpen(true);
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || Number(newPrice) <= 0) return;
    setSaving(true);
    try {
      const payload = {
        name: newName.trim(),
        category: newCategory.trim() || 'General',
        price: Number(newPrice),
        gst: Number(newGst) || 0,
        stock: Math.max(0, Number(newStock) || 0),
        barcode: newBarcode.trim() || (editingProduct?.barcode ?? generateUniqueEan13(products.map((p) => p.barcode))),
      };
      if (editingProduct) {
        await onUpdateProduct(editingProduct.id, payload);
      } else {
        await onCreateProduct(payload);
      }
      setAddOpen(false);
      resetProductForm();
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

  const handleDeleteProduct = (product: Product) => {
    if (!window.confirm(`Delete "${product.name}" from inventory? This cannot be undone.`)) return;
    void onDeleteProduct(product.id);
  };

  const openBarcodeLabel = (product: Product) => {
    setLabelProduct(product);
    setLabelQty(1);
  };

  const printBarcodeLabels = () => {
    if (!labelProduct || !labelPrintRef.current) return;
    const html = labelPrintRef.current.innerHTML;
    const win = window.open('', '_blank', 'width=900,height=700');
    if (!win) return;
    win.document.write(`<!doctype html><html><head><title>Barcode Labels - ${labelProduct.name}</title>
      <style>
        body{font-family:Arial,sans-serif;padding:16px;color:#111}
        .sheet{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px}
        .label{border:1px dashed #999;border-radius:8px;padding:10px;text-align:center;min-height:150px;display:flex;flex-direction:column;justify-content:space-between}
        .name{font-size:12px;font-weight:700;line-height:1.3;margin-bottom:6px}
        .price{font-size:14px;font-weight:800;margin-top:6px}
        .code{font-size:11px;font-family:monospace;margin-top:4px;letter-spacing:1px}
        .meta{font-size:10px;color:#555}
        svg{max-width:100%;height:64px}
        @media print { body{padding:0} .label{break-inside:avoid} }
      </style>
    </head><body>${html}<script>window.onload=()=>{window.print();setTimeout(()=>window.close(),300);}</script></body></html>`);
    win.document.close();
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
            onClick={openAddModal}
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
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
          <div className="text-xs font-bold text-slate-500">
            Showing <span className="text-slate-900">{startItem}-{endItem}</span> of <span className="text-slate-900">{filtered.length}</span> products
          </div>
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
              <input type="checkbox" checked={allSelected} onChange={toggleAll} disabled={pagedProducts.length === 0} className="w-4 h-4 rounded border-slate-300 accent-indigo-600" />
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
            <select
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
              className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold"
            >
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
            </select>
          </div>
        </div>
        <div className="table-wrap">
          <table className="shopiq-table">
            <thead>
              <tr>
                <th className="w-10">
                  <input type="checkbox" checked={allSelected} onChange={toggleAll} disabled={pagedProducts.length === 0} className="w-4 h-4 rounded border-slate-300 accent-indigo-600" aria-label="Select all products" />
                </th>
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
              {pagedProducts.length === 0 && (
                <tr>
                  <td colSpan={9} className="text-center py-10 text-sm text-slate-500">No products found.</td>
                </tr>
              )}
              {pagedProducts.map((p) => {
                const isLow = p.stock <= settings.lowStockAlert;
                return (
                  <tr key={p.id}>
                    <td>
                      <input type="checkbox" checked={selectedIds.has(p.id)} onChange={() => toggleOne(p.id)} className="w-4 h-4 rounded border-slate-300 accent-indigo-600" aria-label={`Select ${p.name}`} />
                    </td>
                    <td>
                      <div className="font-bold text-slate-900">{p.name}</div>
                      <div className="text-[11px] font-mono text-slate-400">{p.sku}</div>
                    </td>
                    <td>
                      <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold">
                        {p.category}
                      </span>
                    </td>
                    <td>
                      <div className="w-[132px]">
                        <BarcodeSvg value={p.barcode} height={36} />
                        <div className="mt-1 font-mono text-[10px] tracking-wide text-slate-500 text-center">
                          {p.barcode}
                        </div>
                      </div>
                    </td>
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
                      <div className="flex items-center gap-1.5 flex-wrap min-w-[220px]">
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
                          onClick={() => openEditModal(p)}
                          className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-bold hover:bg-indigo-100 flex items-center gap-1"
                          title="Edit product"
                        >
                          <Edit3 className="w-3 h-3" /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => openBarcodeLabel(p)}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold hover:bg-slate-200 flex items-center gap-1"
                          title="Print barcode label"
                        >
                          <Barcode className="w-3 h-3" /> Barcode
                        </button>
                        <button
                          type="button"
                          disabled={p.stock <= 0}
                          onClick={() => onBillProduct(p)}
                          className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 text-xs font-bold hover:bg-amber-100 disabled:opacity-40 flex items-center gap-1"
                        >
                          <Receipt className="w-3 h-3" /> Bill
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(p)}
                          className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 text-xs font-bold hover:bg-rose-100 flex items-center gap-1"
                          title="Delete product"
                        >
                          <Trash2 className="w-3 h-3" /> Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-4 pt-3 border-t border-slate-100">
          <div className="text-xs text-slate-500">Page <span className="font-bold text-slate-800">{safePage}</span> of <span className="font-bold text-slate-800">{totalPages}</span></div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={safePage <= 1}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 disabled:opacity-40 flex items-center gap-1"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Prev
            </button>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={safePage >= totalPages}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 disabled:opacity-40 flex items-center gap-1"
            >
              Next <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Add/Edit Product Modal */}
      {addOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl pop">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-extrabold text-lg text-slate-900">{editingProduct ? 'Edit Product' : 'Add New Product'}</h3>
              <button
                type="button"
                onClick={() => { setAddOpen(false); resetProductForm(); }}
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
                  placeholder="Leave blank to auto-generate EAN-13"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono"
                />
                <p className="mt-1 text-[11px] text-slate-400">
                  Unique barcode is generated/stored automatically. You can print labels after saving.
                </p>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full grad2 text-white font-extrabold py-3 rounded-2xl text-sm"
              >
                {saving ? 'Saving to PostgreSQL...' : editingProduct ? 'Update Product' : 'Save Product'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Barcode Label Print Modal */}
      {labelProduct && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl pop space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="font-extrabold text-lg text-slate-900">Barcode Label Print</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {labelProduct.name} • {labelProduct.barcode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLabelProduct(null)}
                className="p-2 rounded-xl bg-slate-100 text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">Labels to print</label>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={labelQty}
                  onChange={(e) => setLabelQty(Math.min(60, Math.max(1, Number(e.target.value) || 1)))}
                  className="w-28 px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold"
                />
              </div>
              <button
                type="button"
                onClick={printBarcodeLabels}
                className="grad2 text-white px-4 py-2.5 rounded-2xl text-xs font-extrabold flex items-center gap-2"
              >
                <Printer className="w-4 h-4" />
                Print Labels
              </button>
            </div>

            <div ref={labelPrintRef}>
              <div className="sheet grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {Array.from({ length: labelQty }).map((_, i) => (
                  <div key={i} className="label border border-dashed border-slate-300 rounded-xl p-3 text-center bg-white">
                    <div className="name text-xs font-extrabold text-slate-900 leading-snug min-h-[2rem]">
                      {labelProduct.name}
                    </div>
                    <div className="flex justify-center my-2">
                      <BarcodeSvg value={labelProduct.barcode} />
                    </div>
                    <div className="price text-sm font-extrabold text-slate-900">{formatINR(labelProduct.price)}</div>
                    <div className="code text-[11px] font-mono tracking-wider text-slate-700 mt-1">{labelProduct.barcode}</div>
                    <div className="meta text-[10px] text-slate-500 mt-1">{labelProduct.category} • GST {labelProduct.gst}%</div>
                  </div>
                ))}
              </div>
            </div>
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
