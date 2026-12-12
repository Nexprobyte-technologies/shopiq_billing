import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { count, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { hashPassword } from '../lib/auth.ts';
import {
  BUSINESS_DOMAINS,
  SEED_CLIENTS,
  SEED_CUSTOMERS,
  SEED_KPIS,
  SEED_PRODUCTS,
} from '../shared/catalog.ts';
import * as schema from './schema.ts';

const PGDATA_DIR = path.resolve(process.cwd(), process.env.PGLITE_DATA_DIR ?? '.pgdata-super_user');
if (!fs.existsSync(PGDATA_DIR)) {
  fs.mkdirSync(PGDATA_DIR, { recursive: true });
}

export const PG_USERNAME = process.env.PGUSER ?? 'super_user';
export const PG_DATABASE = process.env.PGDATABASE ?? 'postgres';

export const pglite = new PGlite(PGDATA_DIR, {
  username: PG_USERNAME,
  database: PG_DATABASE,
});
export const db = drizzle(pglite, { schema });

let initPromise: Promise<void> | null = null;

function parseSeedDateToIso(dateStr: string): string {
  const parsed = Date.parse(dateStr);
  if (!Number.isNaN(parsed)) {
    return new Date(parsed).toISOString().slice(0, 10);
  }
  return new Date().toISOString().slice(0, 10);
}

async function createTables(): Promise<void> {
  await pglite.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'Store Owner',
      profile TEXT NOT NULL DEFAULT 'supermarket',
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS products (
      id SERIAL PRIMARY KEY,
      sku TEXT NOT NULL UNIQUE,
      domain_key TEXT NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      price DOUBLE PRECISION NOT NULL,
      gst INTEGER NOT NULL DEFAULT 5,
      stock INTEGER NOT NULL DEFAULT 0,
      barcode TEXT NOT NULL,
      sold INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS customers (
      id SERIAL PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      profile_key TEXT NOT NULL,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      area TEXT NOT NULL,
      total DOUBLE PRECISION NOT NULL DEFAULT 0,
      outstanding DOUBLE PRECISION NOT NULL DEFAULT 0,
      credit_limit DOUBLE PRECISION NOT NULL DEFAULT 5000,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS invoices (
      id SERIAL PRIMARY KEY,
      invoice_no TEXT NOT NULL UNIQUE,
      domain_key TEXT NOT NULL,
      profile_key TEXT NOT NULL,
      customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL DEFAULT '',
      subtotal DOUBLE PRECISION NOT NULL,
      discount DOUBLE PRECISION NOT NULL DEFAULT 0,
      tax DOUBLE PRECISION NOT NULL DEFAULT 0,
      total DOUBLE PRECISION NOT NULL,
      payment_method TEXT NOT NULL,
      is_gst BOOLEAN NOT NULL DEFAULT TRUE,
      status TEXT NOT NULL DEFAULT 'Paid',
      items_json JSONB NOT NULL,
      date_label TEXT NOT NULL,
      iso_date TEXT NOT NULL,
      created_by TEXT NOT NULL DEFAULT 'demo@shopiq.com',
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS held_bills (
      id SERIAL PRIMARY KEY,
      domain_key TEXT NOT NULL,
      customer_name TEXT NOT NULL DEFAULT 'Walk-in Customer',
      is_gst BOOLEAN NOT NULL DEFAULT TRUE,
      bill_discount DOUBLE PRECISION NOT NULL DEFAULT 0,
      payment_method TEXT NOT NULL DEFAULT 'Cash',
      items_json JSONB NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS business_kpis (
      profile_key TEXT PRIMARY KEY,
      today_sales DOUBLE PRECISION NOT NULL,
      monthly_sales DOUBLE PRECISION NOT NULL,
      total_revenue DOUBLE PRECISION NOT NULL,
      total_products INTEGER NOT NULL,
      total_customers INTEGER NOT NULL,
      pending_payments DOUBLE PRECISION NOT NULL,
      series_json JSONB NOT NULL
    );

    CREATE TABLE IF NOT EXISTS clients (
      id SERIAL PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      business TEXT NOT NULL,
      owner TEXT NOT NULL,
      business_type TEXT NOT NULL,
      domain TEXT NOT NULL,
      login TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Active',
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id SERIAL PRIMARY KEY,
      domain_key TEXT NOT NULL,
      title TEXT NOT NULL,
      detail TEXT NOT NULL,
      icon TEXT NOT NULL DEFAULT 'bill',
      is_read BOOLEAN NOT NULL DEFAULT FALSE,
      time_label TEXT NOT NULL DEFAULT 'Just now',
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS store_settings (
      domain_key TEXT PRIMARY KEY,
      shop_name TEXT NOT NULL DEFAULT '',
      gst_default BOOLEAN NOT NULL DEFAULT TRUE,
      thermal_default BOOLEAN NOT NULL DEFAULT FALSE,
      low_stock_alert INTEGER NOT NULL DEFAULT 10,
      whatsapp BOOLEAN NOT NULL DEFAULT TRUE,
      auto_backup BOOLEAN NOT NULL DEFAULT TRUE,
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_products_domain ON products(domain_key);
    CREATE INDEX IF NOT EXISTS idx_customers_profile ON customers(profile_key);
    CREATE INDEX IF NOT EXISTS idx_invoices_domain ON invoices(domain_key);
    CREATE INDEX IF NOT EXISTS idx_invoices_profile ON invoices(profile_key);
    CREATE INDEX IF NOT EXISTS idx_notifications_domain ON notifications(domain_key);
  `);
}

async function applyRolePassword(): Promise<void> {
  const password = process.env.PGPASSWORD;
  if (!password) {
    return;
  }
  const role = PG_USERNAME.replace(/"/g, '""');
  const escaped = password.replace(/'/g, "''");
  await pglite.exec(`ALTER ROLE "${role}" WITH PASSWORD '${escaped}';`);
}

async function seedDefaultUsers(): Promise<void> {
  const existingUsers = await db.select({ total: count() }).from(schema.users);
  if ((existingUsers[0]?.total ?? 0) === 0) {
    await db.insert(schema.users).values([
      {
        email: 'demo@shopiq.com',
        passwordHash: hashPassword('demo123'),
        name: 'Anitha Rajendran',
        role: 'Store Owner',
        profile: 'supermarket',
      },
      {
        email: 'admin@shopiq.com',
        passwordHash: hashPassword('admin123'),
        name: 'ShopiQ Super Admin',
        role: 'Super Admin',
        profile: 'supermarket',
      },
    ]);
  }
}

async function seedOperationalData(): Promise<void> {
  const productRows: (typeof schema.products.$inferInsert)[] = [];
  for (const [domainKey, items] of Object.entries(SEED_PRODUCTS)) {
    for (const item of items) {
      productRows.push({
        sku: item.id,
        domainKey,
        name: item.name,
        category: item.category,
        price: item.price,
        gst: item.gst,
        stock: item.stock,
        barcode: item.barcode,
        sold: item.sold,
      });
    }
  }
  if (productRows.length > 0) {
    await db.insert(schema.products).values(productRows);
  }

  const customerCodeToId = new Map<string, number>();
  for (const [profileKey, list] of Object.entries(SEED_CUSTOMERS)) {
    for (const c of list) {
      const [inserted] = await db
        .insert(schema.customers)
        .values({
          code: c.id,
          profileKey,
          name: c.name,
          phone: c.phone,
          area: c.area,
          total: c.total,
          outstanding: c.outstanding,
          creditLimit: c.limit,
        })
        .returning({ id: schema.customers.id });
      if (inserted) {
        customerCodeToId.set(c.id, inserted.id);
      }

      for (const hist of c.history) {
        const sampleProd = SEED_PRODUCTS[profileKey]?.[0];
        const qty = 1;
        const taxRate = sampleProd?.gst ?? 5;
        const subtotal = Number((hist.amount / (1 + taxRate / 100)).toFixed(2));
        const tax = Number((hist.amount - subtotal).toFixed(2));
        await db.insert(schema.invoices).values({
          invoiceNo: hist.inv,
          domainKey: profileKey,
          profileKey,
          customerId: inserted?.id ?? null,
          customerName: c.name,
          customerPhone: c.phone,
          subtotal,
          discount: 0,
          tax,
          total: hist.amount,
          paymentMethod: hist.status === 'Credit' ? 'Credit' : 'UPI',
          isGst: true,
          status: hist.status,
          itemsJson: [
            {
              sku: sampleProd?.id ?? `${profileKey.toUpperCase()}1`,
              name: sampleProd?.name ?? 'Retail Basket',
              category: sampleProd?.category ?? 'General',
              price: subtotal,
              gst: taxRate,
              qty,
              discount: 0,
            },
          ],
          dateLabel: hist.date,
          isoDate: parseSeedDateToIso(hist.date),
          createdBy: 'demo@shopiq.com',
        });
      }
    }
  }

  const kpiRows = Object.entries(SEED_KPIS).map(([profileKey, k]) => ({
    profileKey,
    todaySales: k.today,
    monthlySales: k.monthly,
    totalRevenue: k.revenue,
    totalProducts: k.totalProducts,
    totalCustomers: k.totalCustomers,
    pendingPayments: k.pending,
    seriesJson: k.series,
  }));
  await db.insert(schema.businessKpis).values(kpiRows);

  await db.insert(schema.clients).values(
    SEED_CLIENTS.map((c) => ({
      code: c.id,
      business: c.business,
      owner: c.owner,
      businessType: c.type,
      domain: c.domain,
      login: c.login,
      status: c.status,
    })),
  );

  await db.insert(schema.notifications).values([
    {
      domainKey: 'supermarket',
      title: 'Low Stock Alert',
      detail: 'Toor Dal 1kg & Laundry Detergent 3kg below reorder level (10 units).',
      icon: 'alert',
      isRead: false,
      timeLabel: '12 mins ago',
    },
    {
      domainKey: 'supermarket',
      title: 'Credit Payment Due',
      detail: 'Meenakshi Devi has ₹2,400 pending credit balance.',
      icon: 'credit',
      isRead: false,
      timeLabel: '45 mins ago',
    },
    {
      domainKey: 'supermarket',
      title: 'Daily GST Summary Ready',
      detail: 'GSTR-1 export for FreshMart Supermarket is ready in Reports.',
      icon: 'bill',
      isRead: true,
      timeLabel: '2 hrs ago',
    },
    {
      domainKey: 'pharmacy',
      title: 'Low Stock Alert',
      detail: 'Antacid Tablets (20) down to 9 strips at MediCare Pharmacy.',
      icon: 'alert',
      isRead: false,
      timeLabel: '18 mins ago',
    },
    {
      domainKey: 'textile',
      title: 'Low Stock Alert',
      detail: 'Silk Designer Dupatta down to 8 units at StyleNest Fancy Store.',
      icon: 'alert',
      isRead: false,
      timeLabel: '25 mins ago',
    },
  ]);

  await db.insert(schema.storeSettings).values(
    BUSINESS_DOMAINS.map((d) => ({
      domainKey: d.key,
      shopName: d.name,
      gstDefault: true,
      thermalDefault: false,
      lowStockAlert: 10,
      whatsapp: true,
      autoBackup: true,
    })),
  );
}

export async function ensureSchemaAndSeed(): Promise<void> {
  if (!initPromise) {
    initPromise = (async () => {
      await createTables();
      await applyRolePassword();
      await seedDefaultUsers();
      const existingProducts = await db.select({ total: count() }).from(schema.products);
      if ((existingProducts[0]?.total ?? 0) === 0) {
        await seedOperationalData();
      }
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

export async function resetDatabaseToSeed(): Promise<void> {
  await createTables();
  await pglite.exec(`
    TRUNCATE TABLE invoices, held_bills, customers, products, business_kpis, clients, notifications, store_settings RESTART IDENTITY CASCADE;
  `);
  await seedDefaultUsers();
  await seedOperationalData();
}

export async function getUserByEmail(email: string) {
  const rows = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.email, email.toLowerCase()))
    .limit(1);
  return rows[0] ?? null;
}
