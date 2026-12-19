import type { ManualBillItem, PaperWidth, StoreSettings } from '../types/shopiq.ts';

export interface ReceiptBill {
  billNo: string;
  customerName: string;
  customerPhone: string;
  counterName: string;
  billDate: string;
  billTime: string;
  itemsJson: ManualBillItem[];
  subtotal: number;
  discountAmount: number;
  cgst: number;
  sgst: number;
  total: number;
  amountTendered: number;
  balance: number;
  totalItems: number;
  totalQty: number;
  amountSaved: number;
}

export interface ReceiptShopInfo {
  shopName: string;
  shopAddress?: string;
  shopPhone?: string;
  gstNumber?: string;
  gtin?: string;
  footerMessage?: string;
  taxInfo?: string;
  paperWidth?: PaperWidth;
}

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatMoney(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `₹${safe.toFixed(2)}`;
}

export function formatQty(value: number): string {
  if (!Number.isFinite(value)) return '0';
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(3)));
}

export function formatDisplayDate(billDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(billDate);
  if (!match) return billDate;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function shopInfoFromSettings(
  settings: StoreSettings | null | undefined,
  fallbackName = 'Shop',
): ReceiptShopInfo {
  return {
    shopName: settings?.shopName || fallbackName,
    shopAddress: settings?.shopAddress ?? '',
    shopPhone: settings?.shopPhone ?? '',
    gstNumber: settings?.gstNumber ?? '',
    gtin: settings?.gtin ?? '',
    footerMessage: settings?.footerMessage || 'Thank You! Visit Again!',
    taxInfo: settings?.taxInfo ?? '',
    paperWidth: settings?.paperWidth === '58mm' ? '58mm' : '80mm',
  };
}

export function buildReceiptHtml(
  bill: ReceiptBill,
  shop: ReceiptShopInfo,
  paperWidth: PaperWidth,
): string {
  const is58 = paperWidth === '58mm';
  const widthMm = is58 ? 58 : 80;
  const baseFont = is58 ? 9.5 : 11;
  const itemsHtml = bill.itemsJson
    .map(
      (item) => `
        <div class="item">
          <div class="row">
            <span class="item-name">${escapeHtml(item.name)}</span>
            <span class="nowrap bold">${escapeHtml(formatMoney(item.amount))}</span>
          </div>
          <div class="item-meta">
            <span>Rate ${escapeHtml(formatMoney(item.rate))}</span>
            <span>Qty ${escapeHtml(formatQty(item.qty))}</span>
          </div>
        </div>`,
    )
    .join('');

  const customerLine = bill.customerName
    ? `<div class="row"><span>Customer</span><span class="right">${escapeHtml(bill.customerName)}</span></div>`
    : '';
  const phoneLine = bill.customerPhone
    ? `<div class="row"><span>Phone</span><span class="right">${escapeHtml(bill.customerPhone)}</span></div>`
    : '';

  const balanceLabel = bill.balance < 0 ? 'Balance Due' : 'Balance';

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Receipt ${escapeHtml(bill.billNo)}</title>
<style>
  @page { size: ${widthMm}mm auto; margin: 0; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  html, body { margin: 0; padding: 0; background: #ffffff; color: #000000; }
  body {
    width: ${widthMm}mm;
    max-width: ${widthMm}mm;
    padding: ${is58 ? '2mm 2mm' : '3mm 3mm'};
    font-family: "Courier New", "Liberation Mono", ui-monospace, monospace;
    font-size: ${baseFont}px;
    line-height: 1.35;
    overflow-wrap: anywhere;
  }
  .center { text-align: center; }
  .right { text-align: right; }
  .bold { font-weight: 700; }
  .nowrap { white-space: nowrap; }
  .shop-name { font-size: ${is58 ? 14 : 17}px; font-weight: 800; letter-spacing: 0.02em; }
  .shop-meta { font-size: ${baseFont - 0.5}px; margin-top: 2px; }
  .bill-title { font-size: ${is58 ? 12 : 14}px; font-weight: 800; letter-spacing: 0.14em; margin: 6px 0 4px; }
  .dashed { border-top: 1px dashed #000000; margin: 5px 0; }
  .solid { border-top: 1px solid #000000; margin: 5px 0; }
  .row { display: flex; justify-content: space-between; gap: 6px; align-items: baseline; }
  .row > span:first-child { flex: 0 0 auto; }
  .row > span:last-child { text-align: right; }
  .kv-label { font-weight: 600; }
  .items-head { display: flex; justify-content: space-between; font-weight: 700; font-size: ${baseFont - 0.5}px; }
  .item { padding: 3px 0; border-bottom: 1px dotted #000000; }
  .item:last-child { border-bottom: none; }
  .item-name { font-weight: 700; word-break: break-word; padding-right: 4px; }
  .item-meta { display: flex; justify-content: space-between; gap: 4px; font-size: ${baseFont - 1}px; margin-top: 1px; }
  .total-row { font-size: ${is58 ? 12 : 14}px; font-weight: 800; margin-top: 3px; }
  .section { margin: 3px 0; }
  .small { font-size: ${baseFont - 1}px; }
  .footer { margin-top: 6px; font-weight: 700; font-size: ${is58 ? 11 : 13}px; letter-spacing: 0.02em; }
  .tax-note { font-size: ${baseFont - 1}px; margin-top: 3px; }
</style>
</head>
<body>
  <div class="center">
    <div class="shop-name">${escapeHtml(shop.shopName)}</div>
    ${shop.shopAddress ? `<div class="shop-meta">${escapeHtml(shop.shopAddress)}</div>` : ''}
    ${shop.shopPhone ? `<div class="shop-meta">Phone: ${escapeHtml(shop.shopPhone)}</div>` : ''}
    ${shop.gstNumber ? `<div class="shop-meta">GSTIN: ${escapeHtml(shop.gstNumber)}</div>` : ''}
    ${shop.gtin ? `<div class="shop-meta">GTIN: ${escapeHtml(shop.gtin)}</div>` : ''}
  </div>
  <div class="center bill-title">CASH BILL</div>
  <div class="dashed"></div>
  <div class="section">
    <div class="row"><span class="kv-label">Bill No</span><span>${escapeHtml(bill.billNo)}</span></div>
    <div class="row"><span class="kv-label">Counter</span><span>${escapeHtml(bill.counterName || 'Counter 1')}</span></div>
    <div class="row"><span class="kv-label">Date</span><span>${escapeHtml(formatDisplayDate(bill.billDate))}</span></div>
    <div class="row"><span class="kv-label">Time</span><span>${escapeHtml(bill.billTime)}</span></div>
    ${customerLine}
    ${phoneLine}
  </div>
  <div class="dashed"></div>
  <div class="items-head">
    <span>Item / Rate / Qty</span>
    <span>Amount</span>
  </div>
  <div class="dashed"></div>
  <div class="section">
    ${itemsHtml}
  </div>
  <div class="dashed"></div>
  <div class="section">
    <div class="row"><span>Total Items</span><span>${escapeHtml(String(bill.totalItems))}</span></div>
    <div class="row"><span>Total Quantity</span><span>${escapeHtml(formatQty(bill.totalQty))}</span></div>
  </div>
  <div class="dashed"></div>
  <div class="section">
    <div class="row"><span>Amount</span><span>${escapeHtml(formatMoney(bill.subtotal))}</span></div>
    <div class="row"><span>Discount Amount</span><span>-${escapeHtml(formatMoney(bill.discountAmount))}</span></div>
    ${bill.cgst > 0 ? `<div class="row"><span>CGST</span><span>${escapeHtml(formatMoney(bill.cgst))}</span></div>` : ''}
    ${bill.sgst > 0 ? `<div class="row"><span>SGST</span><span>${escapeHtml(formatMoney(bill.sgst))}</span></div>` : ''}
  </div>
  <div class="solid"></div>
  <div class="row total-row">
    <span>TOTAL AMOUNT</span>
    <span>${escapeHtml(formatMoney(bill.total))}</span>
  </div>
  <div class="solid"></div>
  <div class="section">
    <div class="row"><span>Amount Tendered</span><span>${escapeHtml(formatMoney(bill.amountTendered))}</span></div>
    <div class="row"><span>${balanceLabel}</span><span>${escapeHtml(formatMoney(Math.abs(bill.balance)))}</span></div>
    <div class="row"><span>Amount You Have Saved</span><span>${escapeHtml(formatMoney(bill.amountSaved))}</span></div>
  </div>
  <div class="dashed"></div>
  <div class="center tax-note">
    ${shop.taxInfo ? `<div>${escapeHtml(shop.taxInfo)}</div>` : ''}
    <div>Tax Inclusive Information: CGST &amp; SGST as applicable</div>
  </div>
  <div class="dashed"></div>
  <div class="center footer">${escapeHtml(shop.footerMessage || 'Thank You! Visit Again!')}</div>
</body>
</html>`;
}

/**
 * Opens the browser's native print dialog for a self-contained receipt document.
 * The user selects the installed printer (e.g. SEZNIK Josh) in the OS dialog.
 * Resolves only after window.print() has been invoked; it does not claim the
 * physical print completed.
 */
export function printReceiptDocument(html: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof document === 'undefined' || typeof window === 'undefined') {
      reject(new Error('Printing is only available in the browser.'));
      return;
    }
    try {
      const iframe = document.createElement('iframe');
      iframe.setAttribute('aria-hidden', 'true');
      iframe.setAttribute('tabindex', '-1');
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      iframe.style.visibility = 'hidden';

      let settled = false;
      const cleanup = () => {
        window.setTimeout(() => {
          try {
            iframe.remove();
          } catch {
            /* ignore */
          }
        }, 1000);
      };
      const fail = (message: string) => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new Error(message));
      };
      const succeed = () => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve();
      };

      iframe.onload = () => {
        try {
          const win = iframe.contentWindow;
          if (!win) {
            fail('Printing is not supported in this browser.');
            return;
          }
          win.focus();
          if (typeof win.print !== 'function') {
            fail('This browser does not support printing.');
            return;
          }
          win.print();
          succeed();
        } catch (err) {
          fail(err instanceof Error ? err.message : 'Unable to open the print dialog.');
        }
      };

      iframe.srcdoc = html;
      document.body.appendChild(iframe);
    } catch (err) {
      reject(err instanceof Error ? err : new Error('Unable to open the print dialog.'));
    }
  });
}
