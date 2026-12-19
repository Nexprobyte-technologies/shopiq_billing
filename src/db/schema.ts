import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export interface InvoiceItemPayload {
  sku: string;
  name: string;
  category: string;
  price: number;
  gst: number;
  qty: number;
  discount: number;
}

export interface HeldCartItemPayload {
  productSku: string;
  qty: number;
  discount: number;
}

export interface ManualBillItemPayload {
  name: string;
  mrp: number;
  rate: number;
  qty: number;
  amount: number;
}

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  name: text('name').notNull(),
  role: text('role').notNull().default('Store Owner'),
  profile: text('profile').notNull().default('supermarket'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const products = pgTable('products', {
  id: serial('id').primaryKey(),
  sku: text('sku').notNull().unique(),
  domainKey: text('domain_key').notNull(),
  name: text('name').notNull(),
  category: text('category').notNull(),
  price: doublePrecision('price').notNull(),
  gst: integer('gst').notNull().default(5),
  stock: integer('stock').notNull().default(0),
  barcode: text('barcode').notNull(),
  sold: integer('sold').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const customers = pgTable('customers', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  profileKey: text('profile_key').notNull(),
  name: text('name').notNull(),
  phone: text('phone').notNull(),
  area: text('area').notNull(),
  total: doublePrecision('total').notNull().default(0),
  outstanding: doublePrecision('outstanding').notNull().default(0),
  creditLimit: doublePrecision('credit_limit').notNull().default(5000),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const invoices = pgTable('invoices', {
  id: serial('id').primaryKey(),
  invoiceNo: text('invoice_no').notNull().unique(),
  domainKey: text('domain_key').notNull(),
  profileKey: text('profile_key').notNull(),
  customerId: integer('customer_id').references(() => customers.id, { onDelete: 'set null' }),
  customerName: text('customer_name').notNull(),
  customerPhone: text('customer_phone').notNull().default(''),
  subtotal: doublePrecision('subtotal').notNull(),
  discount: doublePrecision('discount').notNull().default(0),
  tax: doublePrecision('tax').notNull().default(0),
  total: doublePrecision('total').notNull(),
  paymentMethod: text('payment_method').notNull(),
  isGst: boolean('is_gst').notNull().default(true),
  status: text('status').notNull().default('Paid'),
  itemsJson: jsonb('items_json').$type<InvoiceItemPayload[]>().notNull(),
  dateLabel: text('date_label').notNull(),
  isoDate: text('iso_date').notNull(),
  createdBy: text('created_by').notNull().default('demo@shopiq.com'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const heldBills = pgTable('held_bills', {
  id: serial('id').primaryKey(),
  domainKey: text('domain_key').notNull(),
  customerName: text('customer_name').notNull().default('Walk-in Customer'),
  isGst: boolean('is_gst').notNull().default(true),
  billDiscount: doublePrecision('bill_discount').notNull().default(0),
  paymentMethod: text('payment_method').notNull().default('Cash'),
  itemsJson: jsonb('items_json').$type<HeldCartItemPayload[]>().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const businessKpis = pgTable('business_kpis', {
  profileKey: text('profile_key').primaryKey(),
  todaySales: doublePrecision('today_sales').notNull(),
  monthlySales: doublePrecision('monthly_sales').notNull(),
  totalRevenue: doublePrecision('total_revenue').notNull(),
  totalProducts: integer('total_products').notNull(),
  totalCustomers: integer('total_customers').notNull(),
  pendingPayments: doublePrecision('pending_payments').notNull(),
  seriesJson: jsonb('series_json').$type<number[]>().notNull(),
});

export const clients = pgTable('clients', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  business: text('business').notNull(),
  owner: text('owner').notNull(),
  businessType: text('business_type').notNull(),
  domain: text('domain').notNull(),
  login: text('login').notNull(),
  status: text('status').notNull().default('Active'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  domainKey: text('domain_key').notNull(),
  title: text('title').notNull(),
  detail: text('detail').notNull(),
  icon: text('icon').notNull().default('bill'),
  isRead: boolean('is_read').notNull().default(false),
  timeLabel: text('time_label').notNull().default('Just now'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const storeSettings = pgTable('store_settings', {
  domainKey: text('domain_key').primaryKey(),
  shopName: text('shop_name').notNull().default(''),
  shopAddress: text('shop_address').notNull().default(''),
  shopPhone: text('shop_phone').notNull().default(''),
  gstNumber: text('gst_number').notNull().default(''),
  gtin: text('gtin').notNull().default(''),
  footerMessage: text('footer_message').notNull().default('Thank You! Visit Again!'),
  taxInfo: text('tax_info').notNull().default('Prices are tax inclusive'),
  paperWidth: text('paper_width').notNull().default('80mm'),
  gstDefault: boolean('gst_default').notNull().default(true),
  thermalDefault: boolean('thermal_default').notNull().default(false),
  lowStockAlert: integer('low_stock_alert').notNull().default(10),
  whatsapp: boolean('whatsapp').notNull().default(true),
  autoBackup: boolean('auto_backup').notNull().default(true),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const manualBills = pgTable('manual_bills', {
  id: serial('id').primaryKey(),
  billNo: text('bill_no').notNull().unique(),
  domainKey: text('domain_key').notNull(),
  profileKey: text('profile_key').notNull(),
  customerName: text('customer_name').notNull().default(''),
  customerPhone: text('customer_phone').notNull().default(''),
  counterName: text('counter_name').notNull().default('Counter 1'),
  billDate: text('bill_date').notNull(),
  billTime: text('bill_time').notNull(),
  itemsJson: jsonb('items_json').$type<ManualBillItemPayload[]>().notNull(),
  subtotal: doublePrecision('subtotal').notNull(),
  discountAmount: doublePrecision('discount_amount').notNull().default(0),
  cgst: doublePrecision('cgst').notNull().default(0),
  sgst: doublePrecision('sgst').notNull().default(0),
  total: doublePrecision('total').notNull(),
  amountTendered: doublePrecision('amount_tendered').notNull().default(0),
  balance: doublePrecision('balance').notNull().default(0),
  totalItems: integer('total_items').notNull().default(0),
  totalQty: doublePrecision('total_qty').notNull().default(0),
  amountSaved: doublePrecision('amount_saved').notNull().default(0),
  createdBy: text('created_by').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
