import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Barcode,
  CheckCircle2,
  Download,
  FileText,
  MessageCircle,
  Minus,
  PauseCircle,
  PlayCircle,
  Plus,
  Printer,
  Receipt,
  Search,
  ShoppingCart,
  Trash2,
  X,
} from 'lucide-react';
import {
  COMPANY_ADDRESS,
  COMPANY_GSTIN,
  formatINR,
  numberToWordsINR,
} from '../shared/catalog.ts';
import type {
  CartItem,
  Customer,
  HeldBill,
  InvoiceRecord,
  Product,
  StoreSettings,
} from '../types/shopiq.ts';

interface BillingViewProps {
  domainKey: string;
  domainLabel: string;
  settings: StoreSettings;
  products: Product[];
  customers: Customer[];
  heldBills: HeldBill[];
  cart: CartItem[];
  onAddToCart: (product: Product) => void;
  onUpdateCartQty: (productId: number, qty: number) => void;
  onUpdateCartDiscount: (productId: number, discount: number) => void;
  onRemoveFromCart: (productId: number) => void;
  onClearCart: () => void;
  onCheckout: (payload: {
    customerId: number | null;
    isGst: boolean;
    billDiscount: number;
    paymentMethod: string;
    heldBillId: number | null;
  }) => Promise<InvoiceRecord>;
  onHoldBill: (payload: {
    customerName: string;
    isGst: boolean;
    billDiscount: number;
    paymentMethod: string;
  }) => Promise<void>;
  onRecallHeldBill: (held: HeldBill) => void;
  onDeleteHeldBill: (heldId: number) => Promise<void>;
  onLookupBarcode: (barcode: string) => Promise<Product | null>;
  globalSearch: string;
}

export const BillingView: React.FC<BillingViewProps> = ({
  domainLabel,
  settings,
  products,
  customers,
  heldBills,
  cart,
  onAddToCart,
  onUpdateCartQty,
  onUpdateCartDiscount,
  onRemoveFromCart,
  onClearCart,
  onCheckout,
  onHoldBill,
  onRecallHeldBill,
  onDeleteHeldBill,
  onLookupBarcode,
  globalSearch,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [localSearch, setLocalSearch] = useState('');
  const [barcodeInput, setBarcodeInput] = useState('');
  const [customerId, setCustomerId] = useState<number | ''>('');
  const [isGst, setIsGst] = useState<boolean>(settings.gstDefault);
  const [billDiscount, setBillDiscount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<string>('UPI');
  const [activeHeldId, setActiveHeldId] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [scanMsg, setScanMsg] = useState<string | null>(null);
  const barcodeRef = useRef<HTMLInputElement | null>(null);
  const lastScanRef = useRef<{ code: string; at: number } | null>(null);

  const [lastInvoice, setLastInvoice] = useState<InvoiceRecord | null>(null);
  const [modalMode, setModalMode] = useState<'none' | 'tax' | 'thermal' | 'whatsapp'>('none');

  const categories = useMemo(() => {
    const unique = Array.from(new Set(products.map((p) => p.category)));
    return ['All', ...unique];
  }, [products]);

  const query = (localSearch || globalSearch).trim().toLowerCase();

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;
      if (!query) return true;
      return (
        p.name.toLowerCase().includes(query) ||
        p.category.toLowerCase().includes(query) ||
        p.barcode.toLowerCase().includes(query) ||
        p.sku.toLowerCase().includes(query)
      );
    });
  }, [products, selectedCategory, query]);

  const totals = useMemo(() => {
    let gross = 0;
    let itemDisc = 0;
    let gstAmount = 0;
    for (const item of cart) {
      const lineGross = item.product.price * item.qty;
      const lineDisc = lineGross * (item.discount / 100);
      const afterItem = lineGross - lineDisc;
      const afterBill = afterItem * (1 - billDiscount / 100);
      gross += lineGross;
      itemDisc += lineDisc;
      if (isGst) {
        gstAmount += afterBill * (item.product.gst / 100);
      }
    }
    const afterItemTotal = gross - itemDisc;
    const billDiscAmt = afterItemTotal * (billDiscount / 100);
    const totalDiscount = itemDisc + billDiscAmt;
    const taxable = Math.max(0, gross - totalDiscount);
    const grandTotal = taxable + gstAmount;
    return { gross, totalDiscount, taxable, gstAmount, grandTotal };
  }, [cart, billDiscount, isGst]);

  useEffect(() => {
    // Keep barcode input focused for USB scanner (keyboard wedge) usage.
    const timer = window.setTimeout(() => barcodeRef.current?.focus(), 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    // Refocus after cart updates so repeated scans work continuously.
    barcodeRef.current?.focus();
  }, [cart.length]);

  const handleBarcodeScan = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const raw = barcodeInput;
    const code = raw.trim();
    if (!code) return;

    // Guard against accidental double-submit from scanner Enter + key events.
    const now = Date.now();
    const last = lastScanRef.current;
    if (last && last.code === code && now - last.at < 700) {
      setBarcodeInput('');
      return;
    }
    lastScanRef.current = { code, at: now };

    const localExact = products.find(
      (p) => p.barcode.trim() === code || p.sku.trim().toLowerCase() === code.toLowerCase(),
    );

    let match: Product | null = localExact ?? null;
    if (!match) {
      match = await onLookupBarcode(code);
    }

    if (!match) {
      setScanMsg(`Product Not Found for barcode "${code}"`);
      setBarcodeInput('');
      barcodeRef.current?.focus();
      return;
    }

    if (match.stock <= 0) {
      setScanMsg(`${match.name} is out of stock.`);
      setBarcodeInput('');
      barcodeRef.current?.focus();
      return;
    }

    const inCartQty = cart.find((c) => c.product.id === match!.id)?.qty ?? 0;
    if (inCartQty >= match.stock) {
      setScanMsg(`Stock limit reached for ${match.name} (Available: ${match.stock}).`);
      setBarcodeInput('');
      barcodeRef.current?.focus();
      return;
    }

    onAddToCart(match);
    setScanMsg(`Scanned: ${match.name} (${match.barcode}) added to bill.`);
    setBarcodeInput('');
    barcodeRef.current?.focus();
  };

  const handleGenerateInvoice = async () => {
    if (cart.length === 0 || submitting) return;
    setSubmitting(true);
    setScanMsg(null);
    try {
      const created = await onCheckout({
        customerId: customerId === '' ? null : Number(customerId),
        isGst,
        billDiscount,
        paymentMethod,
        heldBillId: activeHeldId,
      });
      setLastInvoice(created);
      setActiveHeldId(null);
      setBillDiscount(0);
      setModalMode(settings.thermalDefault ? 'thermal' : 'tax');
    } catch (err) {
      setScanMsg(err instanceof Error ? err.message : 'Checkout failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleHoldCurrentBill = async () => {
    if (cart.length === 0) return;
    const custName =
      customers.find((c) => c.id === customerId)?.name ?? 'Walk-in Customer';
    await onHoldBill({
      customerName: custName,
      isGst,
      billDiscount,
      paymentMethod,
    });
    setBillDiscount(0);
    setScanMsg(`Bill held for ${custName}`);
  };

  const downloadHtmlInvoice = (inv: InvoiceRecord) => {
    const rowsHtml = inv.itemsJson
      .map(
        (it, idx) =>
          `<tr><td>${idx + 1}</td><td>${it.name}</td><td>${it.qty}</td><td>₹${it.price.toFixed(2)}</td><td>${inv.isGst ? it.gst + '%' : '0%'}</td><td>₹${(it.price * it.qty * (1 - it.discount / 100)).toFixed(2)}</td></tr>`,
      )
      .join('');
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>${inv.invoiceNo}</title><style>body{font-family:Arial,sans-serif;max-width:760px;margin:24px auto;padding:24px;color:#111}table{width:100%;border-collapse:collapse;margin:16px 0}th,td{border:1px solid #ddd;padding:8px;text-align:left;font-size:13px}.tot{max-width:300px;margin-left:auto}</style></head><body><h2>${settings.shopName || domainLabel}</h2><p>GSTIN: ${COMPANY_GSTIN} | ${COMPANY_ADDRESS}</p><hr/><p><strong>Invoice:</strong> ${inv.invoiceNo} | <strong>Date:</strong> ${inv.dateLabel} | <strong>Customer:</strong> ${inv.customerName} | <strong>Payment:</strong> ${inv.paymentMethod}</p><table><thead><tr><th>#</th><th>Item</th><th>Qty</th><th>Rate</th><th>GST</th><th>Amount</th></tr></thead><tbody>${rowsHtml}</tbody></table><div class="tot"><p>Taxable: ₹${inv.subtotal.toFixed(2)}</p><p>Discount: -₹${inv.discount.toFixed(2)}</p><p>GST Tax: ₹${inv.tax.toFixed(2)}</p><h3>Grand Total: ₹${inv.total.toFixed(2)}</h3></div></body></html>`;
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${inv.invoiceNo}.html`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const buildWhatsappText = (inv: InvoiceRecord) => {
    const lines = [
      `*${settings.shopName || domainLabel}*`,
      `GSTIN: ${COMPANY_GSTIN}`,
      `Invoice: *${inv.invoiceNo}* (${inv.dateLabel})`,
      `Customer: ${inv.customerName}`,
      `----------------`,
      ...inv.itemsJson.map(
        (i) => `${i.name} x${i.qty} = ₹${Math.round(i.price * i.qty)}`,
      ),
      `----------------`,
      `Taxable: ₹${inv.subtotal.toFixed(2)}`,
      ...(inv.isGst ? [`GST: ₹${inv.tax.toFixed(2)}`] : []),
      `*Grand Total: ₹${inv.total.toFixed(2)}* (${inv.status})`,
      `Thank you for shopping with us!`,
    ];
    return lines.join('\n');
  };

  return (
    <div className="space-y-5 pop">
      <div className="grid xl:grid-cols-[1.45fr_1fr] gap-5 items-start">
        {/* Left: POS Product Catalog & Barcode Scanner */}
        <div className="space-y-4">
          <div className="glass card p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <form onSubmit={handleBarcodeScan} className="flex-1 flex gap-2">
                <div className="relative flex-1">
                  <Barcode className="w-4 h-4 text-indigo-600 absolute left-3.5 top-3" />
                  <input
                    ref={barcodeRef}
                    type="text"
                    value={barcodeInput}
                    onChange={(e) => setBarcodeInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === 'Tab') {
                        if (barcodeInput.trim()) {
                          e.preventDefault();
                          void handleBarcodeScan();
                        }
                      }
                    }}
                    autoFocus
                    placeholder="Scan barcode (USB scanner) / enter barcode or SKU"
                    className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-slate-200 bg-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <button
                  type="submit"
                  className="grad2 text-white font-bold text-xs px-4 py-2.5 rounded-2xl shrink-0"
                >
                  Scan
                </button>
              </form>

              <div className="relative sm:w-56">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={localSearch}
                  onChange={(e) => setLocalSearch(e.target.value)}
                  placeholder="Filter catalog..."
                  className="w-full pl-9 pr-3 py-2.5 rounded-2xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            {scanMsg && (
              <div className="px-3.5 py-2 rounded-xl bg-indigo-50 border border-indigo-200 text-xs font-bold text-indigo-800 flex items-center justify-between">
                <span>{scanMsg}</span>
                <button type="button" onClick={() => setScanMsg(null)}>
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`chip ${selectedCategory === cat ? 'active' : ''}`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-3">
            {filteredProducts.map((p) => {
              const out = p.stock <= 0;
              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={out}
                  onClick={() => onAddToCart(p)}
                  className={`glass card p-4 text-left transition flex flex-col justify-between gap-3 border ${
                    out
                      ? 'opacity-55 cursor-not-allowed border-slate-200'
                      : 'hover:border-indigo-400 hover:-translate-y-0.5 border-white'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                        {p.category}
                      </span>
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                          p.stock <= settings.lowStockAlert
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        Stock: {p.stock}
                      </span>
                    </div>
                    <div className="font-extrabold text-sm text-slate-900 leading-snug">
                      {p.name}
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono mt-1">{p.barcode}</div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                    <span className="font-extrabold text-base text-indigo-700 tabular-nums">
                      {formatINR(p.price)}
                    </span>
                    <span className="text-[11px] font-bold text-slate-500">GST {p.gst}%</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: POS Cart & Held Bills */}
        <div className="space-y-4 sticky top-20">
          <div className="glass card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShoppingCart className="w-5 h-5 text-indigo-700" />
                <h2 className="font-extrabold text-lg text-slate-900">Current Bill</h2>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsGst((v) => !v)}
                  className={`text-xs font-extrabold px-3 py-1.5 rounded-xl border transition ${
                    isGst
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                      : 'bg-slate-100 border-slate-200 text-slate-600'
                  }`}
                >
                  {isGst ? 'GST Tax ON' : 'Non-GST'}
                </button>
                {cart.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearCart}
                    className="p-1.5 rounded-xl text-rose-600 hover:bg-rose-50"
                    title="Clear Cart"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                Customer
              </label>
              <select
                value={customerId}
                onChange={(e) =>
                  setCustomerId(e.target.value ? Number(e.target.value) : '')
                }
                className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">Walk-in Customer</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.phone}) {c.outstanding > 0 ? `• Due ${formatINR(c.outstanding)}` : ''}
                  </option>
                ))}
              </select>
            </div>

            {/* Cart Items */}
            <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
              {cart.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-400 border border-dashed border-slate-200 rounded-2xl">
                  Click any product or scan a barcode to start billing.
                </div>
              ) : (
                cart.map((item) => {
                  const lineTotal =
                    item.product.price * item.qty * (1 - item.discount / 100);
                  return (
                    <div
                      key={item.product.id}
                      className="p-3 rounded-2xl bg-white border border-slate-100 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-bold text-sm text-slate-900 truncate">
                            {item.product.name}
                          </div>
                          <div className="text-xs text-slate-500 tabular-nums">
                            {formatINR(item.product.price)} × {item.qty}
                            {isGst ? ` • GST ${item.product.gst}%` : ''}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-extrabold text-sm tabular-nums text-slate-900">
                            {formatINR(lineTotal)}
                          </div>
                          <button
                            type="button"
                            onClick={() => onRemoveFromCart(item.product.id)}
                            className="text-[11px] font-bold text-rose-600 hover:underline"
                          >
                            Remove
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-50">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onUpdateCartQty(item.product.id, item.qty - 1)}
                            className="w-7 h-7 rounded-lg bg-slate-100 flex items-center justify-center hover:bg-slate-200"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-7 text-center text-xs font-extrabold tabular-nums">
                            {item.qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateCartQty(item.product.id, item.qty + 1)}
                            className="w-7 h-7 rounded-lg bg-slate-100 flex items-center justify-center hover:bg-slate-200"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center gap-1.5 text-xs">
                          <span className="text-slate-400 font-semibold">Disc %</span>
                          <input
                            type="number"
                            min={0}
                            max={90}
                            value={item.discount}
                            onChange={(e) =>
                              onUpdateCartDiscount(
                                item.product.id,
                                Math.min(90, Math.max(0, Number(e.target.value) || 0)),
                              )
                            }
                            className="w-14 px-2 py-1 rounded-lg border border-slate-200 text-xs font-bold text-right tabular-nums"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Bill Discount & Payment Mode */}
            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200/80">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Bill Discount (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={90}
                  value={billDiscount}
                  onChange={(e) =>
                    setBillDiscount(Math.min(90, Math.max(0, Number(e.target.value) || 0)))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Payment Mode
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm font-bold"
                >
                  <option value="UPI">UPI</option>
                  <option value="Cash">Cash</option>
                  <option value="Card">Card</option>
                  <option value="Credit">Credit (Khata)</option>
                </select>
              </div>
            </div>

            {/* Totals Breakdown */}
            <div className="bg-slate-50 rounded-2xl p-3.5 space-y-1.5 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="font-bold tabular-nums">{formatINR(totals.gross)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Discount</span>
                <span className="font-bold tabular-nums text-emerald-700">
                  -{formatINR(totals.totalDiscount)}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>{isGst ? 'GST (CGST + SGST)' : 'GST (Exempt)'}</span>
                <span className="font-bold tabular-nums">{formatINR(totals.gstAmount)}</span>
              </div>
              <div className="flex justify-between text-base font-extrabold text-slate-900 pt-2 border-t border-slate-200">
                <span>Grand Total</span>
                <span className="tabular-nums text-indigo-700">
                  {formatINR(totals.grandTotal)}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-[auto_1fr] gap-2.5">
              <button
                type="button"
                disabled={cart.length === 0}
                onClick={handleHoldCurrentBill}
                className="px-3.5 py-3 rounded-2xl border border-slate-200 bg-white text-xs font-extrabold text-slate-700 hover:bg-slate-50 disabled:opacity-50 flex items-center gap-1.5"
              >
                <PauseCircle className="w-4 h-4 text-amber-600" />
                Hold Bill
              </button>
              <button
                type="button"
                disabled={cart.length === 0 || submitting}
                onClick={handleGenerateInvoice}
                className="grad2 text-white font-extrabold text-sm py-3 px-4 rounded-2xl shadow-lg shadow-indigo-500/25 hover:opacity-95 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <Receipt className="w-4 h-4" />
                {submitting ? 'Generating...' : 'Generate Invoice'}
              </button>
            </div>
          </div>

          {/* Held Bills List */}
          {heldBills.length > 0 && (
            <div className="glass card p-4 space-y-2.5">
              <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Held Bills ({heldBills.length})
              </div>
              {heldBills.map((hb) => (
                <div
                  key={hb.id}
                  className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-white border border-slate-200"
                >
                  <div>
                    <div className="font-bold text-sm text-slate-900">{hb.customerName}</div>
                    <div className="text-xs text-slate-500">
                      {hb.itemsJson.length} items • {hb.paymentMethod}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onRecallHeldBill(hb);
                        setBillDiscount(hb.billDiscount);
                        setIsGst(hb.isGst);
                        setPaymentMethod(hb.paymentMethod);
                        setActiveHeldId(hb.id);
                      }}
                      className="px-2.5 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-bold flex items-center gap-1"
                    >
                      <PlayCircle className="w-3.5 h-3.5" /> Recall
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteHeldBill(hb.id)}
                      className="p-1.5 rounded-xl text-rose-600 hover:bg-rose-50"
                      aria-label="Discard held bill"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Quick Reopen Last Invoice */}
          {lastInvoice && modalMode === 'none' && (
            <div className="glass card p-4 flex items-center justify-between gap-3 border border-emerald-200">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                <div>
                  <div className="font-extrabold text-sm text-slate-900">
                    Last Bill: {lastInvoice.invoiceNo}
                  </div>
                  <div className="text-xs text-slate-500">
                    {formatINR(lastInvoice.total)} • {lastInvoice.customerName}
                  </div>
                </div>
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setModalMode('tax')}
                  className="px-2.5 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-bold"
                >
                  A4
                </button>
                <button
                  type="button"
                  onClick={() => setModalMode('thermal')}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold"
                >
                  80mm
                </button>
                <button
                  type="button"
                  onClick={() => setModalMode('whatsapp')}
                  className="px-2.5 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-bold"
                >
                  WA
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Invoice & Receipt Modals */}
      {lastInvoice && modalMode !== 'none' && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[92vh] overflow-y-auto shadow-2xl p-6 pop">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200 no-print">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setModalMode('tax')}
                  className={`chip flex items-center gap-1.5 ${modalMode === 'tax' ? 'active' : ''}`}
                >
                  <FileText className="w-3.5 h-3.5" /> Tax Invoice
                </button>
                <button
                  type="button"
                  onClick={() => setModalMode('thermal')}
                  className={`chip flex items-center gap-1.5 ${modalMode === 'thermal' ? 'active' : ''}`}
                >
                  <Receipt className="w-3.5 h-3.5" /> 80mm Thermal
                </button>
                <button
                  type="button"
                  onClick={() => setModalMode('whatsapp')}
                  className={`chip flex items-center gap-1.5 ${modalMode === 'whatsapp' ? 'active' : ''}`}
                >
                  <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                </button>
              </div>

              <button
                type="button"
                onClick={() => setModalMode('none')}
                className="p-2 rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {modalMode === 'tax' && (
              <div className="pt-5 space-y-5">
                <div className="flex flex-col sm:flex-row justify-between gap-4 border-b border-slate-200 pb-4">
                  <div>
                    <div className="text-xs font-extrabold uppercase tracking-wider text-indigo-700">
                      TAX INVOICE
                    </div>
                    <h3 className="text-xl font-extrabold text-slate-900 mt-1">
                      {settings.shopName || domainLabel}
                    </h3>
                    <div className="text-xs text-slate-500 mt-0.5">{COMPANY_ADDRESS}</div>
                    <div className="text-xs font-mono font-bold text-slate-700 mt-1">
                      GSTIN: {COMPANY_GSTIN}
                    </div>
                  </div>
                  <div className="sm:text-right text-sm">
                    <div className="font-extrabold text-slate-900">{lastInvoice.invoiceNo}</div>
                    <div className="text-xs text-slate-500">Date: {lastInvoice.dateLabel}</div>
                    <div className="text-xs text-slate-700 font-semibold mt-1">
                      Billed to: {lastInvoice.customerName}
                    </div>
                    <div className="text-xs font-bold text-emerald-700">
                      {lastInvoice.paymentMethod} • {lastInvoice.status}
                    </div>
                  </div>
                </div>

              <div className="table-wrap">
                <table className="shopiq-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Description</th>
                      <th>Barcode/SKU</th>
                      <th>Qty</th>
                      <th>Rate</th>
                      <th>GST</th>
                      <th>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lastInvoice.itemsJson.map((item, idx) => (
                      <tr key={idx}>
                        <td>{idx + 1}</td>
                        <td className="font-semibold">{item.name}</td>
                        <td className="font-mono text-[11px] text-slate-500">{item.sku}</td>
                        <td className="tabular-nums">{item.qty}</td>
                        <td className="tabular-nums">{formatINR(item.price)}</td>
                        <td className="tabular-nums">{lastInvoice.isGst ? `${item.gst}%` : '0%'}</td>
                        <td className="font-bold tabular-nums">
                          {formatINR(item.price * item.qty * (1 - item.discount / 100))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

                <div className="flex flex-col sm:flex-row justify-between gap-4 pt-3 border-t border-slate-200">
                  <div className="text-xs text-slate-600 max-w-sm">
                    <div className="font-bold uppercase tracking-wider text-slate-400">
                      Amount in Words
                    </div>
                    <div className="font-bold text-slate-800 mt-1">
                      Rupees {numberToWordsINR(Math.round(lastInvoice.total))} Only
                    </div>
                  </div>

                  <div className="w-full sm:w-64 space-y-1.5 text-sm">
                    <div className="flex justify-between text-slate-600">
                      <span>Taxable Value</span>
                      <span className="tabular-nums font-semibold">
                        ₹{lastInvoice.subtotal.toFixed(2)}
                      </span>
                    </div>
                    {lastInvoice.isGst && (
                      <>
                        <div className="flex justify-between text-slate-600">
                          <span>CGST</span>
                          <span className="tabular-nums font-semibold">
                            ₹{(lastInvoice.tax / 2).toFixed(2)}
                          </span>
                        </div>
                        <div className="flex justify-between text-slate-600">
                          <span>SGST</span>
                          <span className="tabular-nums font-semibold">
                            ₹{(lastInvoice.tax / 2).toFixed(2)}
                          </span>
                        </div>
                      </>
                    )}
                    <div className="flex justify-between text-base font-extrabold text-slate-900 pt-2 border-t border-slate-200">
                      <span>Grand Total</span>
                      <span className="tabular-nums text-indigo-700">
                        {formatINR(lastInvoice.total)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap justify-end gap-2.5 pt-3 border-t border-slate-200 no-print">
                  <button
                    type="button"
                    onClick={() => downloadHtmlInvoice(lastInvoice)}
                    className="px-4 py-2.5 rounded-2xl border border-slate-200 text-xs font-extrabold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5"
                  >
                    <Download className="w-4 h-4" /> Download HTML
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="grad2 text-white px-4 py-2.5 rounded-2xl text-xs font-extrabold flex items-center gap-1.5"
                  >
                    <Printer className="w-4 h-4" /> Print Invoice
                  </button>
                </div>
              </div>
            )}

            {modalMode === 'thermal' && (
              <div className="pt-5 flex flex-col items-center">
                <div className="w-[300px] border border-dashed border-slate-300 rounded-xl p-4 font-mono text-xs text-slate-900 bg-slate-50">
                  <div className="text-center border-b border-dashed border-slate-300 pb-2 mb-2">
                    <div className="font-bold text-sm">{settings.shopName || domainLabel}</div>
                    <div className="text-[11px] text-slate-600">{COMPANY_ADDRESS}</div>
                    <div className="text-[11px] font-bold">GSTIN: {COMPANY_GSTIN}</div>
                  </div>
                  <div className="flex justify-between text-[11px] mb-2">
                    <span>{lastInvoice.invoiceNo}</span>
                    <span>{lastInvoice.dateLabel}</span>
                  </div>
                  <div className="text-[11px] mb-2">Cust: {lastInvoice.customerName}</div>
                  <div className="border-y border-dashed border-slate-300 py-2 space-y-1.5">
                    {lastInvoice.itemsJson.map((it, idx) => (
                      <div key={idx} className="flex justify-between gap-2">
                        <span className="truncate">
                          {it.name} x{it.qty}
                        </span>
                        <span className="shrink-0">
                          ₹{(it.price * it.qty * (1 - it.discount / 100)).toFixed(2)}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="pt-2 space-y-1">
                    <div className="flex justify-between">
                      <span>Subtotal</span>
                      <span>₹{lastInvoice.subtotal.toFixed(2)}</span>
                    </div>
                    {lastInvoice.isGst && (
                      <div className="flex justify-between">
                        <span>CGST + SGST</span>
                        <span>₹{lastInvoice.tax.toFixed(2)}</span>
                      </div>
                    )}
                    <div className="flex justify-between font-bold text-sm border-t border-dashed border-slate-300 pt-1">
                      <span>TOTAL</span>
                      <span>₹{lastInvoice.total.toFixed(2)}</span>
                    </div>
                  </div>
                  <div className="text-center text-[11px] mt-3 pt-2 border-t border-dashed border-slate-300">
                    Paid via {lastInvoice.paymentMethod} • Thank You!
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="mt-4 grad2 text-white px-5 py-2.5 rounded-2xl text-xs font-extrabold flex items-center gap-1.5 no-print"
                >
                  <Printer className="w-4 h-4" /> Print 80mm Receipt
                </button>
              </div>
            )}

            {modalMode === 'whatsapp' && (
              <div className="pt-5 space-y-4">
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-emerald-800 mb-2">
                    WhatsApp Digital Bill Preview
                  </div>
                  <pre className="whitespace-pre-wrap font-mono text-xs text-slate-800 leading-relaxed">
                    {buildWhatsappText(lastInvoice)}
                  </pre>
                </div>
                <div className="flex justify-end gap-2.5">
                  <a
                    href={`https://wa.me/${lastInvoice.customerPhone.replace(/\D/g, '')}?text=${encodeURIComponent(buildWhatsappText(lastInvoice))}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="bg-emerald-600 text-white px-5 py-2.5 rounded-2xl text-xs font-extrabold hover:bg-emerald-700 flex items-center gap-2"
                  >
                    <MessageCircle className="w-4 h-4" /> Open in WhatsApp
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
