import React from 'react';
import type { PaperWidth } from '../types/shopiq.ts';
import {
  formatDisplayDate,
  formatMoney,
  formatQty,
  type ReceiptBill,
  type ReceiptShopInfo,
} from '../lib/receipt.ts';

interface ThermalReceiptProps {
  bill: ReceiptBill;
  shop: ReceiptShopInfo;
  paperWidth: PaperWidth;
}

export const ThermalReceipt: React.FC<ThermalReceiptProps> = ({ bill, shop, paperWidth }) => {
  const is58 = paperWidth === '58mm';
  const BalanceLabel = bill.balance < 0 ? 'Balance Due' : 'Balance';

  return (
    <div
      className="thermal-receipt shrink-0 font-mono text-black bg-white border border-slate-300 rounded-sm shadow-sm leading-snug"
      style={{
        width: is58 ? '219px' : '302px',
        padding: is58 ? '8px 8px' : '12px 12px',
        fontSize: is58 ? '9.5px' : '11px',
      }}
    >
      <div className="text-center">
        <div className="font-extrabold tracking-tight" style={{ fontSize: is58 ? '14px' : '17px' }}>
          {shop.shopName}
        </div>
        {shop.shopAddress && <div className="mt-0.5">{shop.shopAddress}</div>}
        {shop.shopPhone && <div>Phone: {shop.shopPhone}</div>}
        {shop.gstNumber && <div>GSTIN: {shop.gstNumber}</div>}
        {shop.gtin && <div>GTIN: {shop.gtin}</div>}
      </div>

      <div
        className="text-center font-extrabold tracking-[0.14em] mt-1.5 mb-1"
        style={{ fontSize: is58 ? '12px' : '14px' }}
      >
        CASH BILL
      </div>

      <div className="border-t border-dashed border-black my-1.5" />

      <div className="space-y-0.5">
        <div className="flex justify-between gap-2">
          <span className="font-semibold">Bill No</span>
          <span>{bill.billNo}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="font-semibold">Counter</span>
          <span>{bill.counterName || 'Counter 1'}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="font-semibold">Date</span>
          <span>{formatDisplayDate(bill.billDate)}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="font-semibold">Time</span>
          <span>{bill.billTime}</span>
        </div>
        {bill.customerName && (
          <div className="flex justify-between gap-2">
            <span className="font-semibold">Customer</span>
            <span className="text-right break-words">{bill.customerName}</span>
          </div>
        )}
        {bill.customerPhone && (
          <div className="flex justify-between gap-2">
            <span className="font-semibold">Phone</span>
            <span>{bill.customerPhone}</span>
          </div>
        )}
      </div>

      <div className="border-t border-dashed border-black my-1.5" />

      <div className="flex justify-between gap-2 font-bold">
        <span>Item / Rate / Qty</span>
        <span>Amount</span>
      </div>

      <div className="border-t border-dashed border-black my-1.5" />

      <div>
        {bill.itemsJson.map((item, idx) => (
          <div key={`${item.name}-${idx}`} className="py-1 border-b border-dotted border-black last:border-b-0">
            <div className="flex justify-between gap-1.5 items-baseline">
              <span className="font-bold break-words pr-1">{item.name}</span>
              <span className="font-bold whitespace-nowrap">{formatMoney(item.amount)}</span>
            </div>
            <div className="flex justify-between gap-1 mt-0.5" style={{ fontSize: is58 ? '8.5px' : '10px' }}>
              <span>Rate {formatMoney(item.rate)}</span>
              <span>Qty {formatQty(item.qty)}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="border-t border-dashed border-black my-1.5" />

      <div className="space-y-0.5">
        <div className="flex justify-between">
          <span>Total Items</span>
          <span>{bill.totalItems}</span>
        </div>
        <div className="flex justify-between">
          <span>Total Quantity</span>
          <span>{formatQty(bill.totalQty)}</span>
        </div>
      </div>

      <div className="border-t border-dashed border-black my-1.5" />

      <div className="space-y-0.5">
        <div className="flex justify-between">
          <span>Amount</span>
          <span>{formatMoney(bill.subtotal)}</span>
        </div>
        <div className="flex justify-between">
          <span>Discount Amount</span>
          <span>-{formatMoney(bill.discountAmount)}</span>
        </div>
        {bill.cgst > 0 && (
          <div className="flex justify-between">
            <span>CGST</span>
            <span>{formatMoney(bill.cgst)}</span>
          </div>
        )}
        {bill.sgst > 0 && (
          <div className="flex justify-between">
            <span>SGST</span>
            <span>{formatMoney(bill.sgst)}</span>
          </div>
        )}
      </div>

      <div className="border-t border-solid border-black my-1.5" />

      <div
        className="flex justify-between font-extrabold"
        style={{ fontSize: is58 ? '12px' : '14px' }}
      >
        <span>TOTAL AMOUNT</span>
        <span>{formatMoney(bill.total)}</span>
      </div>

      <div className="border-t border-solid border-black my-1.5" />

      <div className="space-y-0.5">
        <div className="flex justify-between">
          <span>Amount Tendered</span>
          <span>{formatMoney(bill.amountTendered)}</span>
        </div>
        <div className="flex justify-between">
          <span>{BalanceLabel}</span>
          <span>{formatMoney(Math.abs(bill.balance))}</span>
        </div>
        <div className="flex justify-between">
          <span>Amount You Have Saved</span>
          <span>{formatMoney(bill.amountSaved)}</span>
        </div>
      </div>

      <div className="border-t border-dashed border-black my-1.5" />

      <div className="text-center" style={{ fontSize: is58 ? '8.5px' : '10px' }}>
        {shop.taxInfo && <div>{shop.taxInfo}</div>}
        <div>Tax Inclusive Information: CGST &amp; SGST as applicable</div>
      </div>

      <div className="border-t border-dashed border-black my-1.5" />

      <div
        className="text-center font-bold"
        style={{ fontSize: is58 ? '11px' : '13px' }}
      >
        {shop.footerMessage || 'Thank You! Visit Again!'}
      </div>
    </div>
  );
};
