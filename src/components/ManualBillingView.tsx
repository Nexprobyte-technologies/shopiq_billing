import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Eye,
  History,
  Info,
  Pencil,
  Plus,
  Printer,
  ReceiptText,
  RotateCcw,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import {
  buildReceiptHtml,
  formatDisplayDate,
  formatMoney,
  formatQty,
  printReceiptDocument,
  shopInfoFromSettings,
  type ReceiptBill,
} from '../lib/receipt.ts';
import { ThermalReceipt } from './ThermalReceipt.tsx';
import type {
  ManualBillItem,
  ManualBillRecord,
  PaperWidth,
  StoreSettings,
  UserSession,
} from '../types/shopiq.ts';

interface ManualBillingViewProps {
  domainKey: string;
  domainLabel: string;
  token: string;
  user: UserSession;
  settings: StoreSettings;
  showToast: (message: string) => void;
}

interface ItemRow {
  id: string;
  name: string;
  rate: string;
  qty: string;
}

interface PrintStatus {
  type: 'info' | 'error';
  text: string;
}

const HISTORY_PAGE_SIZE = 10;

const round2 = (value: number) => Number(value.toFixed(2));
const round3 = (value: number) => Number(value.toFixed(3));

const pad = (value: number) => String(value).padStart(2, '0');

const toDateInput = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

const toTimeInput = (date: Date) => `${pad(date.getHours())}:${pad(date.getMinutes())}`;

let rowCounter = 0;
const makeRow = (): ItemRow => {
  rowCounter += 1;
  return {
    id: `row-${Date.now()}-${rowCounter}`,
    name: '',
    rate: '',
    qty: '',
  };
};

const rowFromItem = (item: ManualBillItem): ItemRow => ({
  ...makeRow(),
  name: item.name,
  rate: String(item.rate),
  qty: String(item.qty),
});

/** Parses a numeric input string: blank -> null, invalid -> NaN. */
const parseNumeric = (raw: string): number | null => {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : Number.NaN;
};

const isValidNumber = (value: number | null): value is number =>
  value !== null && !Number.isNaN(value);

const clampNonNegative = (value: number | null): number =>
  isValidNumber(value) && value > 0 ? value : 0;

export const ManualBillingView: React.FC<ManualBillingViewProps> = ({
  domainKey,
  domainLabel,
  token,
  user,
  settings,
  showToast,
}) => {
  const initialNow = useMemo(() => new Date(), []);
  const [activeTab, setActiveTab] = useState<'new' | 'history'>('new');
  const [paperWidth, setPaperWidth] = useState<PaperWidth>(
    settings.paperWidth === '58mm' ? '58mm' : '80mm',
  );

  const [billNo, setBillNo] = useState('');
  const [billDate, setBillDate] = useState(toDateInput(initialNow));
  const [billTime, setBillTime] = useState(toTimeInput(initialNow));
  const [counterName, setCounterName] = useState(user.name || 'Counter 1');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [items, setItems] = useState<ItemRow[]>([makeRow()]);
  const [discountAmount, setDiscountAmount] = useState('');
  const [cgst, setCgst] = useState('');
  const [sgst, setSgst] = useState('');
  const [amountTendered, setAmountTendered] = useState('');

  const [savedBill, setSavedBill] = useState<ManualBillRecord | null>(null);
  const [editingBillId, setEditingBillId] = useState<number | null>(null);
  const [formDirty, setFormDirty] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [printStatus, setPrintStatus] = useState<PrintStatus | null>(null);
  const saveLockRef = useRef(false);

  const [history, setHistory] = useState<ManualBillRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [searchBill, setSearchBill] = useState('');
  const [searchCustomer, setSearchCustomer] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [historyPage, setHistoryPage] = useState(1);
  const [selectedHistoryIds, setSelectedHistoryIds] = useState<number[]>([]);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [selectedBill, setSelectedBill] = useState<ManualBillRecord | null>(null);
  const [modalPaperWidth, setModalPaperWidth] = useState<PaperWidth>(
    settings.paperWidth === '58mm' ? '58mm' : '80mm',
  );

  useEffect(() => {
    setPaperWidth(settings.paperWidth === '58mm' ? '58mm' : '80mm');
  }, [settings.paperWidth]);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    setHistoryError(null);
    try {
      const rows = await apiRequest<ManualBillRecord[]>(
        `/api/manual-bills?domain=${encodeURIComponent(domainKey)}`,
        {},
        token,
      );
      setHistory(rows);
    } catch (err) {
      setHistoryError(err instanceof Error ? err.message : 'Failed to load bill history.');
    } finally {
      setHistoryLoading(false);
    }
  }, [domainKey, token]);

  const refreshBillNo = useCallback(
    async (date: string) => {
      try {
        const res = await apiRequest<{ billNo: string }>(
          `/api/manual-bills/next-number?date=${encodeURIComponent(date)}`,
          {},
          token,
        );
        if (res.billNo) setBillNo(res.billNo);
      } catch {
        // Keep the previous number; saving will still generate a unique number server-side.
      }
    },
    [token],
  );

  useEffect(() => {
    void refreshBillNo(toDateInput(new Date()));
    void loadHistory();
  }, [refreshBillNo, loadHistory]);

  useEffect(() => {
    if (!formDirty) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [formDirty]);

  const calc = useMemo(() => {
    const rowAmounts = new Map<string, number>();
    let subtotal = 0;
    let totalQty = 0;
    let totalItems = 0;
    const previewItems: ManualBillItem[] = [];

    for (const row of items) {
      const rate = parseNumeric(row.rate);
      const qty = parseNumeric(row.qty);
      const hasContent =
        row.name.trim() !== '' || row.rate.trim() !== '' || row.qty.trim() !== '';

      if (
        hasContent &&
        isValidNumber(rate) &&
        rate >= 0 &&
        isValidNumber(qty) &&
        qty > 0
      ) {
        const amount = round2(rate * qty);
        rowAmounts.set(row.id, amount);
        if (row.name.trim() !== '') {
          totalItems += 1;
          subtotal += amount;
          totalQty += qty;
          previewItems.push({
            name: row.name.trim(),
            mrp: round2(rate),
            rate: round2(rate),
            qty: round3(qty),
            amount,
          });
        }
      }
    }

    subtotal = round2(subtotal);
    totalQty = round3(totalQty);

    const discountNum = parseNumeric(discountAmount);
    const discount = round2(clampNonNegative(discountNum));
    const cgstNum = parseNumeric(cgst);
    const cgstValue = round2(clampNonNegative(cgstNum));
    const sgstNum = parseNumeric(sgst);
    const sgstValue = round2(clampNonNegative(sgstNum));

    const total = round2(Math.max(0, subtotal - discount + cgstValue + sgstValue));

    const tenderedNum = parseNumeric(amountTendered);
    const effectiveTendered =
      tenderedNum === null
        ? total
        : isValidNumber(tenderedNum) && tenderedNum >= 0
          ? round2(tenderedNum)
          : 0;
    const balance = round2(effectiveTendered - total);
    const amountSaved = round2(discount);

    return {
      rowAmounts,
      items: previewItems,
      subtotal,
      discount,
      cgst: cgstValue,
      sgst: sgstValue,
      total,
      effectiveTendered,
      balance,
      totalItems,
      totalQty,
      amountSaved,
    };
  }, [items, discountAmount, cgst, sgst, amountTendered]);

  const shopInfo = useMemo(
    () => shopInfoFromSettings(settings, domainLabel || 'Shop'),
    [settings, domainLabel],
  );

  const draftBill: ReceiptBill = useMemo(
    () => ({
      billNo: billNo || 'MB-PENDING',
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      counterName: counterName.trim() || 'Counter 1',
      billDate,
      billTime,
      itemsJson: calc.items,
      subtotal: calc.subtotal,
      discountAmount: calc.discount,
      cgst: calc.cgst,
      sgst: calc.sgst,
      total: calc.total,
      amountTendered: calc.effectiveTendered,
      balance: calc.balance,
      totalItems: calc.totalItems,
      totalQty: calc.totalQty,
      amountSaved: calc.amountSaved,
    }),
    [
      billNo,
      customerName,
      customerPhone,
      counterName,
      billDate,
      billTime,
      calc,
    ],
  );

  const showingSaved = Boolean(savedBill && !formDirty);
  const previewBill: ReceiptBill = showingSaved && savedBill ? savedBill : draftBill;

  const markDirty = (nextBillDate?: string) => {
    setFormDirty(true);
    setError(null);
    setPrintStatus(null);
    if (savedBill) {
      setSavedBill(null);
      if (editingBillId === null) void refreshBillNo(nextBillDate ?? billDate);
    }
  };

  const updateItem = (id: string, field: 'name' | 'rate' | 'qty', value: string) => {
    markDirty();
    setItems((prev) => prev.map((row) => (row.id === id ? { ...row, [field]: value } : row)));
  };

  const addItem = () => {
    markDirty();
    setItems((prev) => [...prev, makeRow()]);
  };

  const removeItem = (id: string) => {
    markDirty();
    setItems((prev) => {
      const next = prev.filter((row) => row.id !== id);
      return next.length > 0 ? next : [makeRow()];
    });
  };

  const buildPayload = () => {
    const validItems: ManualBillItem[] = [];

    for (const row of items) {
      const isBlank =
        row.name.trim() === '' && row.rate.trim() === '' && row.qty.trim() === '';
      if (isBlank) continue;

      const label = `Item ${validItems.length + 1}`;
      const name = row.name.trim();
      if (!name) throw new Error(`${label}: Enter the item name.`);

      const rate = parseNumeric(row.rate);
      if (!isValidNumber(rate) || rate < 0) {
        throw new Error(`${label}: Enter a valid non-negative rate.`);
      }
      const qty = parseNumeric(row.qty);
      if (!isValidNumber(qty) || qty <= 0) {
        throw new Error(`${label}: Enter a valid quantity greater than 0.`);
      }

      validItems.push({
        name,
        mrp: round2(rate),
        rate: round2(rate),
        qty: round3(qty),
        amount: round2(round2(rate) * round3(qty)),
      });
    }

    if (validItems.length === 0) {
      throw new Error('Add at least one product item before saving the bill.');
    }

    const subtotal = round2(validItems.reduce((sum, item) => sum + item.amount, 0));

    const discount = parseNumeric(discountAmount);
    if (discount !== null && (!isValidNumber(discount) || discount < 0)) {
      throw new Error('Discount must be a valid non-negative amount.');
    }
    const discountValue = round2(discount ?? 0);
    if (discountValue > subtotal) {
      throw new Error('Discount cannot exceed the subtotal amount.');
    }

    const cgstValue = parseNumeric(cgst);
    if (cgstValue !== null && (!isValidNumber(cgstValue) || cgstValue < 0)) {
      throw new Error('CGST must be a valid non-negative amount.');
    }
    const sgstValue = parseNumeric(sgst);
    if (sgstValue !== null && (!isValidNumber(sgstValue) || sgstValue < 0)) {
      throw new Error('SGST must be a valid non-negative amount.');
    }

    const total = round2(
      subtotal - discountValue + round2(cgstValue ?? 0) + round2(sgstValue ?? 0),
    );

    const tendered = parseNumeric(amountTendered);
    if (tendered !== null && (!isValidNumber(tendered) || tendered < 0)) {
      throw new Error('Amount tendered must be a valid non-negative amount.');
    }
    const tenderedValue = tendered === null ? total : round2(tendered);

    return {
      billNo: billNo || undefined,
      billDate,
      billTime,
      counterName: counterName.trim() || 'Counter 1',
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      items: validItems,
      discountAmount: discountValue,
      cgst: round2(cgstValue ?? 0),
      sgst: round2(sgstValue ?? 0),
      amountTendered: tenderedValue,
    };
  };

  const printBill = async (bill: ReceiptBill, width: PaperWidth) => {
    setPrinting(true);
    setPrintStatus(null);
    try {
      const html = buildReceiptHtml(bill, shopInfo, width);
      await printReceiptDocument(html);
      setPrintStatus({
        type: 'info',
        text: `System print dialog opened for ${width} receipt. Select your SEZNIK Josh printer and confirm. The browser cannot verify that paper was physically printed.`,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to open the print dialog.';
      setPrintStatus({ type: 'error', text: message });
      showToast(message);
    } finally {
      setPrinting(false);
    }
  };

  const handleSave = async (): Promise<ManualBillRecord | null> => {
    if (saveLockRef.current) return null;
    setError(null);
    setPrintStatus(null);

    let payload: ReturnType<typeof buildPayload>;
    try {
      payload = buildPayload();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Please check the bill details.';
      setError(message);
      showToast(message);
      return null;
    }

    saveLockRef.current = true;
    setSaving(true);
    const isEditing = editingBillId !== null;
    try {
      const bill = await apiRequest<ManualBillRecord>(
        isEditing ? `/api/manual-bills/${editingBillId}` : '/api/manual-bills',
        {
          method: isEditing ? 'PUT' : 'POST',
          body: JSON.stringify({ domainKey, ...payload }),
        },
        token,
      );
      setSavedBill(bill);
      setBillNo(bill.billNo);
      setFormDirty(false);
      setError(null);
      showToast(isEditing ? `Bill ${bill.billNo} updated` : `Bill ${bill.billNo} saved`);
      setSelectedBill((prev) => (prev && prev.id === bill.id ? bill : prev));
      void loadHistory();
      return bill;
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : isEditing
            ? 'Failed to update the bill.'
            : 'Failed to save the bill.';
      setError(message);
      showToast(message);
      return null;
    } finally {
      saveLockRef.current = false;
      setSaving(false);
    }
  };

  const handlePrintCurrent = async () => {
    if (printing || saving) return;
    let bill: ReceiptBill | null = savedBill && !formDirty ? savedBill : null;
    if (!bill) {
      bill = await handleSave();
      if (!bill) return;
    }
    await printBill(bill, paperWidth);
  };

  const resetFormToNew = () => {
    const now = new Date();
    const nextDate = toDateInput(now);
    setEditingBillId(null);
    setItems([makeRow()]);
    setCustomerName('');
    setCustomerPhone('');
    setCounterName(user.name || 'Counter 1');
    setDiscountAmount('');
    setCgst('');
    setSgst('');
    setAmountTendered('');
    setBillDate(nextDate);
    setBillTime(toTimeInput(now));
    setSavedBill(null);
    setFormDirty(false);
    setError(null);
    setPrintStatus(null);
    setBillNo('');
    void refreshBillNo(nextDate);
  };

  const handleReset = () => {
    if (
      formDirty &&
      !window.confirm(
        editingBillId
          ? 'Cancel editing this bill? Unsaved changes will be cleared.'
          : 'Reset the current bill? Unsaved entries will be cleared.',
      )
    ) {
      return;
    }
    resetFormToNew();
  };

  const startEditBill = (bill: ManualBillRecord) => {
    if (
      formDirty &&
      !window.confirm('Open this bill for editing? Unsaved changes in the New Bill form will be lost.')
    ) {
      return;
    }
    setEditingBillId(bill.id);
    setSavedBill(bill);
    setFormDirty(false);
    setBillNo(bill.billNo);
    setBillDate(bill.billDate);
    setBillTime(bill.billTime);
    setCounterName(bill.counterName || 'Counter 1');
    setCustomerName(bill.customerName || '');
    setCustomerPhone(bill.customerPhone || '');
    setItems(
      bill.itemsJson.length > 0 ? bill.itemsJson.map((item) => rowFromItem(item)) : [makeRow()],
    );
    setDiscountAmount(bill.discountAmount > 0 ? String(bill.discountAmount) : '');
    setCgst(bill.cgst > 0 ? String(bill.cgst) : '');
    setSgst(bill.sgst > 0 ? String(bill.sgst) : '');
    setAmountTendered(bill.amountTendered > 0 ? String(bill.amountTendered) : '');
    setError(null);
    setPrintStatus(null);
    setSelectedBill(null);
    setActiveTab('new');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteBill = async (bill: ManualBillRecord) => {
    if (deletingId !== null || bulkDeleting) return;
    if (!window.confirm(`Delete bill ${bill.billNo}? This cannot be undone.`)) return;
    setDeletingId(bill.id);
    setHistoryError(null);
    try {
      await apiRequest<{ ok: boolean }>(
        `/api/manual-bills/${bill.id}?domain=${encodeURIComponent(domainKey)}`,
        { method: 'DELETE' },
        token,
      );
      setHistory((prev) => prev.filter((row) => row.id !== bill.id));
      setSelectedHistoryIds((prev) => prev.filter((id) => id !== bill.id));
      setSelectedBill((prev) => (prev && prev.id === bill.id ? null : prev));
      if (editingBillId === bill.id) resetFormToNew();
      showToast(`Bill ${bill.billNo} deleted`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to delete the bill.';
      setHistoryError(message);
      showToast(message);
    } finally {
      setDeletingId(null);
    }
  };

  const handleBulkDelete = async () => {
    if (bulkDeleting || deletingId !== null) return;
    const existingIds = new Set(history.map((bill) => bill.id));
    const ids = selectedHistoryIds.filter((id) => existingIds.has(id));
    if (ids.length === 0) return;
    if (
      !window.confirm(
        `Delete ${ids.length} selected bill${ids.length === 1 ? '' : 's'}? This cannot be undone.`,
      )
    ) {
      return;
    }
    setBulkDeleting(true);
    setHistoryError(null);
    try {
      const res = await apiRequest<{ ok: boolean; deletedCount: number; deletedIds: number[] }>(
        '/api/manual-bills/bulk-delete',
        {
          method: 'POST',
          body: JSON.stringify({ domainKey, ids }),
        },
        token,
      );
      const idSet = new Set(ids);
      setHistory((prev) => prev.filter((bill) => !idSet.has(bill.id)));
      setSelectedHistoryIds([]);
      setSelectedBill((prev) => (prev && idSet.has(prev.id) ? null : prev));
      if (editingBillId !== null && idSet.has(editingBillId)) resetFormToNew();
      showToast(
        `${res.deletedCount || ids.length} bill${(res.deletedCount || ids.length) === 1 ? '' : 's'} deleted`,
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to delete selected bills.';
      setHistoryError(message);
      showToast(message);
    } finally {
      setBulkDeleting(false);
    }
  };

  const openBillModal = (bill: ManualBillRecord) => {
    setSelectedBill(bill);
    setModalPaperWidth(paperWidth);
  };

  const filteredHistory = useMemo(() => {
    const billQuery = searchBill.trim().toLowerCase();
    const customerQuery = searchCustomer.trim().toLowerCase();
    return history.filter((bill) => {
      if (billQuery && !bill.billNo.toLowerCase().includes(billQuery)) return false;
      if (customerQuery && !bill.customerName.toLowerCase().includes(customerQuery)) {
        return false;
      }
      if (filterDate && bill.billDate !== filterDate) return false;
      return true;
    });
  }, [history, searchBill, searchCustomer, filterDate]);

  useEffect(() => {
    setHistoryPage(1);
  }, [searchBill, searchCustomer, filterDate]);

  const historyTotalPages = Math.max(1, Math.ceil(filteredHistory.length / HISTORY_PAGE_SIZE));
  const safeHistoryPage = Math.min(historyPage, historyTotalPages);
  const paginatedHistory = useMemo(() => {
    const start = (safeHistoryPage - 1) * HISTORY_PAGE_SIZE;
    return filteredHistory.slice(start, start + HISTORY_PAGE_SIZE);
  }, [filteredHistory, safeHistoryPage]);

  const historyRangeStart =
    filteredHistory.length === 0 ? 0 : (safeHistoryPage - 1) * HISTORY_PAGE_SIZE + 1;
  const historyRangeEnd = Math.min(
    safeHistoryPage * HISTORY_PAGE_SIZE,
    filteredHistory.length,
  );

  useEffect(() => {
    const validIds = new Set(history.map((bill) => bill.id));
    setSelectedHistoryIds((prev) => {
      const next = prev.filter((id) => validIds.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [history]);

  const pageBillIds = useMemo(() => paginatedHistory.map((bill) => bill.id), [paginatedHistory]);
  const allPageSelected =
    pageBillIds.length > 0 && pageBillIds.every((id) => selectedHistoryIds.includes(id));
  const selectedHistoryCount = selectedHistoryIds.filter((id) =>
    history.some((bill) => bill.id === id),
  ).length;

  const toggleHistorySelect = (id: number) => {
    setSelectedHistoryIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const toggleSelectPage = () => {
    setSelectedHistoryIds((prev) => {
      if (allPageSelected) return prev.filter((id) => !pageBillIds.includes(id));
      return Array.from(new Set([...prev, ...pageBillIds]));
    });
  };

  const hasFilters = Boolean(searchBill.trim() || searchCustomer.trim() || filterDate);

  const savedBadge = showingSaved ? (
    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
      SAVED
    </span>
  ) : (
    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">
      DRAFT
    </span>
  );

  return (
    <div className="space-y-5 pop">
      {/* Header */}
      <div className="glass card p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl grad2 text-white flex items-center justify-center shrink-0">
            <ReceiptText className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">Manual Billing</h1>
            <p className="text-xs sm:text-sm text-slate-500">
              Create manual cash bills without inventory items, save them &amp; print thermal receipts.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-2xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setActiveTab('new')}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition ${
                activeTab === 'new'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <ReceiptText className="w-3.5 h-3.5" /> New Bill
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('history');
                void loadHistory();
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition ${
                activeTab === 'history'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <History className="w-3.5 h-3.5" /> Bill History
              {history.length > 0 && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700">
                  {history.length}
                </span>
              )}
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-1">
              Paper
            </span>
            {(['58mm', '80mm'] as PaperWidth[]).map((width) => (
              <button
                key={width}
                type="button"
                onClick={() => setPaperWidth(width)}
                className={`chip ${paperWidth === width ? 'active' : ''}`}
              >
                {width}
              </button>
            ))}
          </div>
        </div>
      </div>

      {activeTab === 'new' && (
        <div className="space-y-5">
          <div className="space-y-5 min-w-0">
            {editingBillId !== null && (
              <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-800">
                <span className="flex items-center gap-2">
                  <Pencil className="w-4 h-4 shrink-0" />
                  Editing saved bill {billNo}. Save changes to update this bill.
                </span>
                <button
                  type="button"
                  onClick={handleReset}
                  disabled={saving}
                  className="px-3 py-1.5 rounded-xl bg-white border border-amber-200 text-amber-800 hover:bg-amber-100 disabled:opacity-60"
                >
                  Cancel Edit
                </button>
              </div>
            )}

            {/* Billing information */}
            <section className="glass card p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold text-slate-900">Billing Information</h2>
                <span className="text-[11px] text-slate-400 font-semibold">
                  {domainLabel}
                </span>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Bill Number
                  </label>
                  <input
                    type="text"
                    value={billNo}
                    readOnly
                    placeholder="Generating..."
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-slate-50 text-sm font-bold font-mono text-slate-700 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Date
                  </label>
                  <input
                    type="date"
                    value={billDate}
                    onChange={(e) => {
                      const nextDate = e.target.value || toDateInput(new Date());
                      markDirty(nextDate);
                      setBillDate(nextDate);
                      if (!savedBill) void refreshBillNo(nextDate);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-white text-sm font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Time
                  </label>
                  <input
                    type="time"
                    value={billTime}
                    onChange={(e) => {
                      markDirty();
                      setBillTime(e.target.value || toTimeInput(new Date()));
                    }}
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-white text-sm font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Counter Name
                  </label>
                  <input
                    type="text"
                    value={counterName}
                    onChange={(e) => {
                      markDirty();
                      setCounterName(e.target.value);
                    }}
                    maxLength={60}
                    placeholder="Counter 1"
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-white text-sm font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Customer Name <span className="normal-case text-slate-400">(optional)</span>
                  </label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => {
                      markDirty();
                      setCustomerName(e.target.value);
                    }}
                    maxLength={120}
                    placeholder="Walk-in Customer"
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-white text-sm font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Customer Phone <span className="normal-case text-slate-400">(optional)</span>
                  </label>
                  <input
                    type="tel"
                    value={customerPhone}
                    onChange={(e) => {
                      markDirty();
                      setCustomerPhone(e.target.value);
                    }}
                    maxLength={30}
                    placeholder="Phone number"
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-white text-sm font-semibold"
                  />
                </div>
              </div>
            </section>

            {/* Product entry */}
            <section className="glass card p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold text-slate-900">Product Items</h2>
                <span className="text-[11px] text-slate-500 font-semibold">
                  {calc.totalItems} item{calc.totalItems === 1 ? '' : 's'} • Qty {formatQty(calc.totalQty)}
                </span>
              </div>

              <div className="space-y-2.5">
                {items.map((row, index) => {
                  const amount = calc.rowAmounts.get(row.id);
                  return (
                    <div
                      key={row.id}
                      className="p-3 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-12 gap-2.5 items-end"
                    >
                      <div className="col-span-12 sm:col-span-5">
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                          Item Name #{index + 1}
                        </label>
                        <input
                          type="text"
                          value={row.name}
                          onChange={(e) => updateItem(row.id, 'name', e.target.value)}
                          maxLength={150}
                          placeholder="e.g. Basmati Rice 5kg"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold"
                        />
                      </div>
                      <div className="col-span-6 sm:col-span-2">
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                          Rate (₹)
                        </label>
                        <input
                          type="number"
                          inputMode="decimal"
                          min="0"
                          step="0.01"
                          value={row.rate}
                          onChange={(e) => updateItem(row.id, 'rate', e.target.value)}
                          placeholder="0.00"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold tabular-nums"
                        />
                      </div>
                      <div className="col-span-6 sm:col-span-2">
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                          Qty
                        </label>
                        <input
                          type="number"
                          inputMode="decimal"
                          min="0"
                          step="0.001"
                          value={row.qty}
                          onChange={(e) => updateItem(row.id, 'qty', e.target.value)}
                          placeholder="1"
                          className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold tabular-nums"
                        />
                      </div>
                      <div className="col-span-8 sm:col-span-2">
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                          Amount
                        </label>
                        <div className="h-[38px] px-3 rounded-xl border border-slate-200 bg-white flex items-center justify-end text-sm font-extrabold text-slate-800 tabular-nums truncate">
                          {amount !== undefined ? formatMoney(amount) : '—'}
                        </div>
                      </div>
                      <div className="col-span-4 sm:col-span-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => removeItem(row.id)}
                          title="Remove item"
                          aria-label={`Remove item ${index + 1}`}
                          className="h-[38px] w-full sm:w-[38px] rounded-xl border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 flex items-center justify-center gap-1 text-xs font-bold"
                        >
                          <Trash2 className="w-4 h-4" />
                          <span className="sm:hidden">Remove</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={addItem}
                className="w-full sm:w-auto px-4 py-2.5 rounded-2xl border border-indigo-200 bg-indigo-50 text-indigo-700 text-xs font-extrabold hover:bg-indigo-100 flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> Add Item
              </button>
            </section>

            {/* Calculation */}
            <section className="glass card p-5 space-y-4">
              <h2 className="text-sm font-extrabold text-slate-900">Bill Calculation</h2>

              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Discount Amount (₹)
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    value={discountAmount}
                    onChange={(e) => {
                      markDirty();
                      setDiscountAmount(e.target.value);
                    }}
                    placeholder="0.00"
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-white text-sm font-semibold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    CGST (₹) <span className="normal-case text-slate-400">(optional)</span>
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    value={cgst}
                    onChange={(e) => {
                      markDirty();
                      setCgst(e.target.value);
                    }}
                    placeholder="0.00"
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-white text-sm font-semibold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    SGST (₹) <span className="normal-case text-slate-400">(optional)</span>
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    value={sgst}
                    onChange={(e) => {
                      markDirty();
                      setSgst(e.target.value);
                    }}
                    placeholder="0.00"
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-white text-sm font-semibold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Amount Tendered (₹)
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    value={amountTendered}
                    onChange={(e) => {
                      markDirty();
                      setAmountTendered(e.target.value);
                    }}
                    placeholder={`Auto: ${calc.total.toFixed(2)}`}
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-white text-sm font-semibold tabular-nums"
                  />
                </div>
              </div>

              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4">
                <div className="grid sm:grid-cols-2 gap-x-8 gap-y-2 text-sm">
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-600">Subtotal / Amount</span>
                    <span className="font-bold tabular-nums text-slate-900">
                      {formatMoney(calc.subtotal)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-600">Discount Amount</span>
                    <span className="font-bold tabular-nums text-slate-900">
                      -{formatMoney(calc.discount)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-600">CGST</span>
                    <span className="font-bold tabular-nums text-slate-900">
                      {formatMoney(calc.cgst)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-600">SGST</span>
                    <span className="font-bold tabular-nums text-slate-900">
                      {formatMoney(calc.sgst)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-600">Amount Tendered</span>
                    <span className="font-bold tabular-nums text-slate-900">
                      {formatMoney(calc.effectiveTendered)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-600">
                      {calc.balance < 0 ? 'Balance Due' : 'Balance / Change'}
                    </span>
                    <span
                      className={`font-bold tabular-nums ${
                        calc.balance < 0 ? 'text-rose-600' : 'text-emerald-700'
                      }`}
                    >
                      {formatMoney(Math.abs(calc.balance))}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-600">Total Items</span>
                    <span className="font-bold tabular-nums text-slate-900">{calc.totalItems}</span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-600">Total Quantity</span>
                    <span className="font-bold tabular-nums text-slate-900">
                      {formatQty(calc.totalQty)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3 sm:col-span-2 pt-2 border-t border-slate-200">
                    <span className="text-slate-600">Amount Saved</span>
                    <span className="font-bold tabular-nums text-emerald-700">
                      {formatMoney(calc.amountSaved)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 mt-4 pt-3 border-t border-slate-200">
                  <span className="text-base font-extrabold text-slate-900">Total Amount</span>
                  <span className="text-2xl font-extrabold text-indigo-700 tabular-nums">
                    {formatMoney(calc.total)}
                  </span>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700 flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleReset}
                  disabled={saving}
                  className="px-4 py-2.5 rounded-2xl border border-slate-200 bg-white text-xs font-extrabold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 disabled:opacity-60"
                >
                  <RotateCcw className="w-4 h-4" /> Reset
                </button>
                <button
                  type="button"
                  onClick={() => void handleSave()}
                  disabled={saving || (showingSaved && !formDirty)}
                  className="px-4 py-2.5 rounded-2xl bg-slate-900 text-white text-xs font-extrabold hover:bg-slate-800 flex items-center gap-1.5 disabled:opacity-60"
                >
                  <Save className="w-4 h-4" />
                  {saving
                    ? 'Saving...'
                    : showingSaved
                      ? 'Saved'
                      : editingBillId !== null
                        ? 'Update Bill'
                        : 'Save Bill'}
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewOpen(true)}
                  className="px-4 py-2.5 rounded-2xl border border-indigo-200 bg-indigo-50 text-indigo-700 text-xs font-extrabold hover:bg-indigo-100 flex items-center gap-1.5"
                >
                  <Eye className="w-4 h-4" /> Receipt Preview
                </button>
                <button
                  type="button"
                  onClick={() => void handlePrintCurrent()}
                  disabled={printing || saving}
                  className="grad2 text-white px-5 py-2.5 rounded-2xl text-xs font-extrabold flex items-center gap-1.5 disabled:opacity-60"
                >
                  <Printer className="w-4 h-4" />
                  {printing ? 'Opening Print...' : 'Print Bill'}
                </button>
                <span className="text-[11px] text-slate-500 font-semibold">
                  Receipt Preview shows the thermal receipt. Print Bill saves unsaved bills first,
                  then opens the system print dialog.
                </span>
              </div>

              {printStatus && (
                <div
                  role="status"
                  className={`p-3 rounded-2xl border text-xs font-semibold flex items-start gap-2 ${
                    printStatus.type === 'error'
                      ? 'bg-rose-50 border-rose-200 text-rose-700'
                      : 'bg-indigo-50 border-indigo-200 text-indigo-800'
                  }`}
                >
                  {printStatus.type === 'error' ? (
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <Info className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <span>{printStatus.text}</span>
                </div>
              )}
            </section>
          </div>

        </div>
      )}

      {/* Receipt preview modal */}
      {previewOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl pop">
            <div className="flex flex-wrap items-center justify-between gap-3 p-5 sm:px-6 pb-4 border-b border-slate-200 shrink-0 bg-white">
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-extrabold text-slate-900">Receipt Preview</h3>
                {savedBadge}
              </div>
              <div className="flex items-center gap-2">
                <div className="flex rounded-2xl bg-slate-100 p-1">
                  {(['58mm', '80mm'] as PaperWidth[]).map((width) => (
                    <button
                      key={width}
                      type="button"
                      onClick={() => setPaperWidth(width)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-extrabold ${
                        paperWidth === width
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-500'
                      }`}
                    >
                      {width}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewOpen(false)}
                  className="px-3 py-2 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 flex items-center gap-1.5 text-xs font-extrabold"
                  aria-label="Close receipt preview"
                >
                  <X className="w-4 h-4" /> Close
                </button>
              </div>
            </div>

            <div className="p-5 sm:p-6 pt-4 space-y-4 overflow-y-auto">
              <div className="overflow-x-auto bg-slate-100 rounded-2xl p-4">
                <div className="w-fit mx-auto">
                  <ThermalReceipt bill={previewBill} shop={shopInfo} paperWidth={paperWidth} />
                </div>
              </div>

              {!settings.shopAddress && !settings.shopPhone && !settings.gstNumber && (
                <p className="text-[11px] text-slate-500 font-medium">
                  Add shop address, phone and GST number in Store Settings to include them on
                  receipts.
                </p>
              )}

              <div className="flex items-start gap-2 p-3 rounded-2xl bg-amber-50 border border-amber-200 text-[11px] text-amber-800 font-medium">
                <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>
                  Printing uses the browser / OS print dialog. To use SEZNIK Josh on Windows,
                  install its Windows driver from seznik.in/pages/drivers, connect/pair it, select
                  58mm here and choose the printer in the dialog. SEZNIK Josh is a 2-inch label
                  printer (WE PRINT app); for reliable full bill receipts use a receipt-capable
                  printer such as SEZNIK DEV. Browsers cannot print directly over Bluetooth without
                  a driver, vendor app or local bridge.
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setPreviewOpen(false)}
                  className="px-4 py-2.5 rounded-2xl border border-slate-200 bg-white text-xs font-extrabold text-slate-700 hover:bg-slate-50"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => void handlePrintCurrent()}
                  disabled={printing || saving}
                  className="grad2 text-white px-5 py-2.5 rounded-2xl text-xs font-extrabold flex items-center gap-1.5 disabled:opacity-60"
                >
                  <Printer className="w-4 h-4" />
                  {printing ? 'Opening Print...' : `Print ${paperWidth} Receipt`}
                </button>
              </div>

              {printStatus && (
                <div
                  role="status"
                  className={`p-3 rounded-2xl border text-xs font-semibold ${
                    printStatus.type === 'error'
                      ? 'bg-rose-50 border-rose-200 text-rose-700'
                      : 'bg-indigo-50 border-indigo-200 text-indigo-800'
                  }`}
                >
                  {printStatus.text}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'history' && (
        <div className="space-y-5">
          <section className="glass card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">Manual Bill History</h2>
                <p className="text-xs text-slate-500">
                  {filteredHistory.length} of {history.length} saved bill{history.length === 1 ? '' : 's'}
                  {filteredHistory.length > 0 && (
                    <> • Page {safeHistoryPage} of {historyTotalPages}</>
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadHistory()}
                disabled={historyLoading}
                className="px-4 py-2.5 rounded-2xl border border-slate-200 bg-white text-xs font-extrabold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                {historyLoading ? 'Refreshing...' : 'Refresh'}
              </button>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div className="relative">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Search Bill Number
                </label>
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-[34px]" />
                <input
                  type="text"
                  value={searchBill}
                  onChange={(e) => setSearchBill(e.target.value)}
                  placeholder="e.g. MB-20261219-0001"
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-2xl border border-slate-200 bg-white text-sm font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Search Customer Name
                </label>
                <input
                  type="text"
                  value={searchCustomer}
                  onChange={(e) => setSearchCustomer(e.target.value)}
                  placeholder="Customer name"
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-white text-sm font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Filter by Date
                </label>
                <div className="flex gap-2">
                  <input
                    type="date"
                    value={filterDate}
                    onChange={(e) => setFilterDate(e.target.value)}
                    className="flex-1 px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-white text-sm font-semibold"
                  />
                  {hasFilters && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchBill('');
                        setSearchCustomer('');
                        setFilterDate('');
                      }}
                      className="px-3 py-2.5 rounded-2xl bg-slate-100 text-slate-600 text-xs font-bold hover:bg-slate-200"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
            </div>

            {historyError && (
              <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
                {historyError}
              </div>
            )}

            {history.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-slate-50 border border-slate-200">
                <span className="text-xs font-bold text-slate-600">
                  {selectedHistoryCount > 0
                    ? `${selectedHistoryCount} bill${selectedHistoryCount === 1 ? '' : 's'} selected`
                    : 'Select bills to delete in bulk'}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {selectedHistoryCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedHistoryIds([])}
                      disabled={bulkDeleting}
                      className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-bold hover:bg-slate-50 disabled:opacity-60"
                    >
                      Clear Selection
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleBulkDelete()}
                    disabled={selectedHistoryCount === 0 || bulkDeleting || deletingId !== null}
                    className="px-3.5 py-2 rounded-xl bg-rose-600 text-white text-xs font-extrabold hover:bg-rose-700 flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {bulkDeleting
                      ? 'Deleting...'
                      : `Delete Selected${selectedHistoryCount > 0 ? ` (${selectedHistoryCount})` : ''}`}
                  </button>
                </div>
              </div>
            )}

            {historyLoading && history.length === 0 ? (
              <div className="p-8 text-center text-sm font-bold text-slate-500">
                Loading saved bills...
              </div>
            ) : filteredHistory.length === 0 ? (
              <div className="p-8 text-center text-sm font-bold text-slate-500">
                {history.length === 0
                  ? 'No manual bills saved yet. Create one from the New Bill tab.'
                  : 'No bills match the current search / date filters.'}
              </div>
            ) : (
              <div className="table-wrap rounded-2xl border border-slate-200">
                <table className="shopiq-table">
                  <thead>
                    <tr>
                      <th className="w-10">
                        <input
                          type="checkbox"
                          checked={allPageSelected}
                          onChange={toggleSelectPage}
                          aria-label="Select all bills on this page"
                          className="w-4 h-4 accent-indigo-600 cursor-pointer align-middle"
                        />
                      </th>
                      <th>Bill No</th>
                      <th>Date / Time</th>
                      <th>Customer</th>
                      <th>Counter</th>
                      <th>Items</th>
                      <th>Total</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedHistory.map((bill) => (
                      <tr key={bill.id}>
                        <td className="w-10">
                          <input
                            type="checkbox"
                            checked={selectedHistoryIds.includes(bill.id)}
                            onChange={() => toggleHistorySelect(bill.id)}
                            aria-label={`Select bill ${bill.billNo}`}
                            className="w-4 h-4 accent-indigo-600 cursor-pointer align-middle"
                          />
                        </td>
                        <td className="font-mono font-bold text-xs whitespace-nowrap">
                          {bill.billNo}
                        </td>
                        <td className="text-xs whitespace-nowrap">
                          <div className="font-semibold">{formatDisplayDate(bill.billDate)}</div>
                          <div className="text-slate-500">{bill.billTime}</div>
                        </td>
                        <td className="text-xs">
                          <div className="font-semibold">{bill.customerName || 'Walk-in Customer'}</div>
                          {bill.customerPhone && (
                            <div className="text-slate-500">{bill.customerPhone}</div>
                          )}
                        </td>
                        <td className="text-xs">{bill.counterName}</td>
                        <td className="text-xs tabular-nums whitespace-nowrap">
                          {bill.totalItems} / {formatQty(bill.totalQty)}
                        </td>
                        <td className="font-extrabold tabular-nums whitespace-nowrap">
                          {formatMoney(bill.total)}
                        </td>
                        <td>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openBillModal(bill)}
                              className="px-2.5 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-bold hover:bg-indigo-100 flex items-center gap-1"
                            >
                              <Eye className="w-3.5 h-3.5" /> View
                            </button>
                            <button
                              type="button"
                              onClick={() => startEditBill(bill)}
                              disabled={deletingId === bill.id || bulkDeleting}
                              className="px-2.5 py-1.5 rounded-xl bg-amber-50 text-amber-700 text-xs font-bold hover:bg-amber-100 flex items-center gap-1 disabled:opacity-60"
                            >
                              <Pencil className="w-3.5 h-3.5" /> Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => void printBill(bill, paperWidth)}
                              disabled={printing || deletingId === bill.id || bulkDeleting}
                              className="px-2.5 py-1.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold hover:bg-slate-200 flex items-center gap-1 disabled:opacity-60"
                            >
                              <Printer className="w-3.5 h-3.5" /> Reprint
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteBill(bill)}
                              disabled={deletingId === bill.id || bulkDeleting}
                              className="px-2.5 py-1.5 rounded-xl bg-rose-50 text-rose-700 text-xs font-bold hover:bg-rose-100 flex items-center gap-1 disabled:opacity-60"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              {deletingId === bill.id ? 'Deleting...' : 'Delete'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {filteredHistory.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="text-xs text-slate-500 font-semibold">
                  Showing {historyRangeStart}–{historyRangeEnd} of {filteredHistory.length} bill
                  {filteredHistory.length === 1 ? '' : 's'}
                </p>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setHistoryPage(1)}
                    disabled={safeHistoryPage <= 1}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    First
                  </button>
                  <button
                    type="button"
                    onClick={() => setHistoryPage(Math.max(1, safeHistoryPage - 1))}
                    disabled={safeHistoryPage <= 1}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    Previous
                  </button>
                  <span className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-extrabold tabular-nums">
                    {safeHistoryPage} / {historyTotalPages}
                  </span>
                  <button
                    type="button"
                    onClick={() => setHistoryPage(Math.min(historyTotalPages, safeHistoryPage + 1))}
                    disabled={safeHistoryPage >= historyTotalPages}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    Next
                  </button>
                  <button
                    type="button"
                    onClick={() => setHistoryPage(historyTotalPages)}
                    disabled={safeHistoryPage >= historyTotalPages}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    Last
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Receipt detail modal */}
      {selectedBill && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl pop">
            <div className="flex flex-wrap items-center justify-between gap-3 p-5 sm:px-6 pb-4 border-b border-slate-200 shrink-0 bg-white">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  {selectedBill.billNo}
                </h3>
                <p className="text-xs text-slate-500">
                  {formatDisplayDate(selectedBill.billDate)} • {selectedBill.billTime} •{' '}
                  {selectedBill.counterName}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex rounded-2xl bg-slate-100 p-1">
                  {(['58mm', '80mm'] as PaperWidth[]).map((width) => (
                    <button
                      key={width}
                      type="button"
                      onClick={() => setModalPaperWidth(width)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-extrabold ${
                        modalPaperWidth === width
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-500'
                      }`}
                    >
                      {width}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedBill(null)}
                  className="px-3 py-2 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 flex items-center gap-1.5 text-xs font-extrabold"
                  aria-label="Close receipt"
                >
                  <X className="w-4 h-4" /> Close
                </button>
              </div>
            </div>

            <div className="overflow-y-auto p-5 sm:p-6 pt-4">
              <div className="grid lg:grid-cols-[auto_minmax(0,1fr)] gap-5 items-start">
                <div className="overflow-x-auto bg-slate-100 rounded-2xl p-3">
                  <div className="w-fit mx-auto">
                    <ThermalReceipt
                      bill={selectedBill}
                      shop={shopInfo}
                      paperWidth={modalPaperWidth}
                    />
                  </div>
                </div>
              <div className="space-y-4 text-sm">
                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-1.5">
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500">Customer</span>
                    <span className="font-semibold text-right">
                      {selectedBill.customerName || 'Walk-in Customer'}
                    </span>
                  </div>
                  {selectedBill.customerPhone && (
                    <div className="flex justify-between gap-3">
                      <span className="text-slate-500">Phone</span>
                      <span className="font-semibold">{selectedBill.customerPhone}</span>
                    </div>
                  )}
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500">Created By</span>
                    <span className="font-semibold break-all text-right">
                      {selectedBill.createdBy || '—'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500">Total Items / Qty</span>
                    <span className="font-semibold tabular-nums">
                      {selectedBill.totalItems} / {formatQty(selectedBill.totalQty)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500">Subtotal</span>
                    <span className="font-semibold tabular-nums">
                      {formatMoney(selectedBill.subtotal)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500">Discount</span>
                    <span className="font-semibold tabular-nums">
                      -{formatMoney(selectedBill.discountAmount)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500">CGST / SGST</span>
                    <span className="font-semibold tabular-nums">
                      {formatMoney(selectedBill.cgst)} / {formatMoney(selectedBill.sgst)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500">Amount Tendered</span>
                    <span className="font-semibold tabular-nums">
                      {formatMoney(selectedBill.amountTendered)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500">
                      {selectedBill.balance < 0 ? 'Balance Due' : 'Balance'}
                    </span>
                    <span className="font-semibold tabular-nums">
                      {formatMoney(Math.abs(selectedBill.balance))}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500">Amount Saved</span>
                    <span className="font-semibold tabular-nums text-emerald-700">
                      {formatMoney(selectedBill.amountSaved)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3 pt-2 border-t border-slate-200">
                    <span className="font-extrabold text-slate-900">Total Amount</span>
                    <span className="font-extrabold text-indigo-700 tabular-nums">
                      {formatMoney(selectedBill.total)}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void printBill(selectedBill, modalPaperWidth)}
                  disabled={printing}
                  className="w-full grad2 text-white px-5 py-3 rounded-2xl text-sm font-extrabold flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  <Printer className="w-4 h-4" />
                  {printing ? 'Opening Print...' : `Print ${modalPaperWidth} Receipt`}
                </button>

                {printStatus && (
                  <div
                    role="status"
                    className={`p-3 rounded-2xl border text-xs font-semibold ${
                      printStatus.type === 'error'
                        ? 'bg-rose-50 border-rose-200 text-rose-700'
                        : 'bg-indigo-50 border-indigo-200 text-indigo-800'
                    }`}
                  >
                    {printStatus.text}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setSelectedBill(null)}
                  className="w-full px-5 py-3 rounded-2xl border border-slate-200 bg-white text-sm font-extrabold text-slate-700 hover:bg-slate-50 flex items-center justify-center gap-2"
                >
                  <X className="w-4 h-4" /> Close
                </button>
              </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
