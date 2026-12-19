import 'dotenv/config';
import { and, count, eq } from 'drizzle-orm';
import { drizzle as drizzleNodePg, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { hashPassword } from '../lib/auth.ts';
import {
  buildBarcodeCandidate,
  computeEan13CheckDigit,
  normalizeBarcode,
} from '../lib/barcode.ts';
import {
  BUSINESS_DOMAINS,
  SEED_CLIENTS,
  SEED_CUSTOMERS,
  SEED_KPIS,
  SEED_PRODUCTS,
} from '../shared/catalog.ts';
import * as schema from './schema.ts';

export const PG_HOST = process.env.PGHOST ?? 'localhost';
export const PG_PORT = Number(process.env.PGPORT) || 5432;
export const PG_DATABASE = process.env.PGDATABASE ?? 'billing_2_postgres';
export const PG_USERNAME = process.env.PGUSER ?? 'billing_2_super_user';

type DbClient = NodePgDatabase<typeof schema>;

function createPgPool(): Pool {
  return new Pool(
    process.env.DATABASE_URL
      ? { connectionString: process.env.DATABASE_URL }
      : {
          host: PG_HOST,
          port: PG_PORT,
          database: PG_DATABASE,
          user: PG_USERNAME,
          password: process.env.PGPASSWORD,
        },
  );
}

const preferMemory =
  process.env.USE_INMEMORY_DB === 'true' || process.env.USE_INMEMORY_DB === '1';

let pgPool: Pool | null = preferMemory ? null : createPgPool();
let pgliteClient: any = null;

export let usingInMemoryDb = preferMemory;
// Default to Postgres client; may be swapped to PGlite on fallback.
export let db: DbClient = (preferMemory ? (null as any) : drizzleNodePg(pgPool!, { schema }));

async function ensureMemoryDb(): Promise<void> {
  if (pgliteClient) return;
  const { PGlite } = await import('@electric-sql/pglite');
  const { drizzle } = await import('drizzle-orm/pglite');
  pgliteClient = new PGlite();
  db = drizzle(pgliteClient as any, { schema }) as unknown as DbClient;
  usingInMemoryDb = true;
}

async function execRaw(sqlText: string): Promise<void> {
  if (usingInMemoryDb && pgliteClient) {
    await pgliteClient.exec(sqlText);
    return;
  }
  if (!pgPool) throw new Error('PostgreSQL pool not initialized');
  await pgPool.query(sqlText);
}

let initPromise: Promise<void> | null = null;

function parseSeedDateToIso(dateStr: string): string {
  const parsed = Date.parse(dateStr);
  if (!Number.isNaN(parsed)) {
    return new Date(parsed).toISOString().slice(0, 10);
  }
  return new Date().toISOString().slice(0, 10);
}

async function createTables(): Promise<void> {
  const statements = [
    `CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'Store Owner',
      profile TEXT NOT NULL DEFAULT 'supermarket',
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    )`,
    `CREATE TABLE IF NOT EXISTS products (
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
    )`,
    `CREATE TABLE IF NOT EXISTS customers (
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
    )`,
    `CREATE TABLE IF NOT EXISTS invoices (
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
    )`,
    `CREATE TABLE IF NOT EXISTS held_bills (
      id SERIAL PRIMARY KEY,
      domain_key TEXT NOT NULL,
      customer_name TEXT NOT NULL DEFAULT 'Walk-in Customer',
      is_gst BOOLEAN NOT NULL DEFAULT TRUE,
      bill_discount DOUBLE PRECISION NOT NULL DEFAULT 0,
      payment_method TEXT NOT NULL DEFAULT 'Cash',
      items_json JSONB NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    )`,
    `CREATE TABLE IF NOT EXISTS business_kpis (
      profile_key TEXT PRIMARY KEY,
      today_sales DOUBLE PRECISION NOT NULL,
      monthly_sales DOUBLE PRECISION NOT NULL,
      total_revenue DOUBLE PRECISION NOT NULL,
      total_products INTEGER NOT NULL,
      total_customers INTEGER NOT NULL,
      pending_payments DOUBLE PRECISION NOT NULL,
      series_json JSONB NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS clients (
      id SERIAL PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      business TEXT NOT NULL,
      owner TEXT NOT NULL,
      business_type TEXT NOT NULL,
      domain TEXT NOT NULL,
      login TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Active',
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    )`,
    `CREATE TABLE IF NOT EXISTS notifications (
      id SERIAL PRIMARY KEY,
      domain_key TEXT NOT NULL,
      title TEXT NOT NULL,
      detail TEXT NOT NULL,
      icon TEXT NOT NULL DEFAULT 'bill',
      is_read BOOLEAN NOT NULL DEFAULT FALSE,
      time_label TEXT NOT NULL DEFAULT 'Just now',
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    )`,
    `CREATE TABLE IF NOT EXISTS store_settings (
      domain_key TEXT PRIMARY KEY,
      shop_name TEXT NOT NULL DEFAULT '',
      shop_address TEXT NOT NULL DEFAULT '',
      shop_phone TEXT NOT NULL DEFAULT '',
      gst_number TEXT NOT NULL DEFAULT '',
      gtin TEXT NOT NULL DEFAULT '',
      footer_message TEXT NOT NULL DEFAULT 'Thank You! Visit Again!',
      tax_info TEXT NOT NULL DEFAULT 'Prices are tax inclusive',
      paper_width TEXT NOT NULL DEFAULT '80mm',
      gst_default BOOLEAN NOT NULL DEFAULT TRUE,
      thermal_default BOOLEAN NOT NULL DEFAULT FALSE,
      low_stock_alert INTEGER NOT NULL DEFAULT 10,
      whatsapp BOOLEAN NOT NULL DEFAULT TRUE,
      auto_backup BOOLEAN NOT NULL DEFAULT TRUE,
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    )`,
    `ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS shop_address TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS shop_phone TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS gst_number TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS gtin TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS footer_message TEXT NOT NULL DEFAULT 'Thank You! Visit Again!'`,
    `ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS tax_info TEXT NOT NULL DEFAULT 'Prices are tax inclusive'`,
    `ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS paper_width TEXT NOT NULL DEFAULT '80mm'`,
    `CREATE TABLE IF NOT EXISTS manual_bills (
      id SERIAL PRIMARY KEY,
      bill_no TEXT NOT NULL UNIQUE,
      domain_key TEXT NOT NULL,
      profile_key TEXT NOT NULL,
      customer_name TEXT NOT NULL DEFAULT '',
      customer_phone TEXT NOT NULL DEFAULT '',
      counter_name TEXT NOT NULL DEFAULT 'Counter 1',
      bill_date TEXT NOT NULL,
      bill_time TEXT NOT NULL,
      items_json JSONB NOT NULL,
      subtotal DOUBLE PRECISION NOT NULL,
      discount_amount DOUBLE PRECISION NOT NULL DEFAULT 0,
      cgst DOUBLE PRECISION NOT NULL DEFAULT 0,
      sgst DOUBLE PRECISION NOT NULL DEFAULT 0,
      total DOUBLE PRECISION NOT NULL,
      amount_tendered DOUBLE PRECISION NOT NULL DEFAULT 0,
      balance DOUBLE PRECISION NOT NULL DEFAULT 0,
      total_items INTEGER NOT NULL DEFAULT 0,
      total_qty DOUBLE PRECISION NOT NULL DEFAULT 0,
      amount_saved DOUBLE PRECISION NOT NULL DEFAULT 0,
      created_by TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    )`,
    `CREATE INDEX IF NOT EXISTS idx_manual_bills_domain ON manual_bills(domain_key)`,
    `CREATE INDEX IF NOT EXISTS idx_manual_bills_profile ON manual_bills(profile_key)`,
    // Legacy databases created before barcodes existed need the column added
    // before any statement below can reference it. Safe no-op on new installs.
    `ALTER TABLE products ADD COLUMN IF NOT EXISTS barcode TEXT NOT NULL DEFAULT ''`,
    `UPDATE products SET barcode = '' WHERE barcode IS NULL`,
    `CREATE INDEX IF NOT EXISTS idx_products_domain ON products(domain_key)`,
    `CREATE INDEX IF NOT EXISTS idx_customers_profile ON customers(profile_key)`,
    `CREATE INDEX IF NOT EXISTS idx_invoices_domain ON invoices(domain_key)`,
    `CREATE INDEX IF NOT EXISTS idx_invoices_profile ON invoices(profile_key)`,
    `CREATE INDEX IF NOT EXISTS idx_notifications_domain ON notifications(domain_key)`,
    `CREATE UNIQUE INDEX IF NOT EXISTS idx_products_barcode_unique ON products(barcode)`,
  ];

  for (const sql of statements) {
    try {
      await execRaw(sql);
    } catch (err) {
      // Ignore duplicate-index race/legacy-data conflicts for barcode unique index
      const msg = String((err as any)?.message ?? '').toLowerCase();
      if (sql.includes('idx_products_barcode_unique') && (msg.includes('duplicate') || msg.includes('unique'))) {
        console.warn('[db] Could not create unique barcode index due to existing duplicate barcodes. Resolve duplicates to enforce uniqueness.');
        continue;
      }
      throw err;
    }
  }
}

async function seedDefaultUsers(): Promise<void> {
  const existingUsers = await db.select({ total: count() }).from(schema.users);
  if (Number(existingUsers[0]?.total ?? 0) === 0) {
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
      detail: 'GSTR-1 export for Chennai bazaar is ready in Reports.',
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

async function backfillStoreName(): Promise<void> {
  await db
    .update(schema.storeSettings)
    .set({ shopName: 'Chennai bazaar' })
    .where(
      and(
        eq(schema.storeSettings.domainKey, 'supermarket'),
        eq(schema.storeSettings.shopName, 'FreshMart Supermarket'),
      ),
    );
  await db
    .update(schema.clients)
    .set({ business: 'Chennai bazaar' })
    .where(
      and(
        eq(schema.clients.code, 'CL1'),
        eq(schema.clients.business, 'FreshMart Supermarket'),
      ),
    );
  await db
    .update(schema.notifications)
    .set({ detail: 'GSTR-1 export for Chennai bazaar is ready in Reports.' })
    .where(eq(schema.notifications.detail, 'GSTR-1 export for FreshMart Supermarket is ready in Reports.'));
}

async function backfillMissingBarcodes(): Promise<void> {
  const rows = await db
    .select({ id: schema.products.id, barcode: schema.products.barcode })
    .from(schema.products);

  const missing = rows.filter((r) => normalizeBarcode(r.barcode).length === 0);
  if (missing.length === 0) return;

  const used = new Set(
    rows.map((r) => normalizeBarcode(r.barcode)).filter((code) => code.length > 0),
  );

  for (const row of missing) {
    let candidate = '';
    for (let attempt = 0; attempt < 20; attempt += 1) {
      candidate = buildBarcodeCandidate();
      if (!used.has(candidate)) break;
    }
    if (!candidate || used.has(candidate)) {
      const body = `99${Date.now().toString().slice(-10)}`
        .padStart(12, '0')
        .slice(0, 12);
      candidate = `${body}${computeEan13CheckDigit(body)}`;
    }
    used.add(candidate);
    await db
      .update(schema.products)
      .set({ barcode: candidate })
      .where(eq(schema.products.id, row.id));
  }

  console.log(`[db] Backfilled ${missing.length} missing barcode(s).`);

  // Now that duplicate/blank values are resolved, try to enforce uniqueness again.
  try {
    await execRaw(
      `CREATE UNIQUE INDEX IF NOT EXISTS idx_products_barcode_unique ON products(barcode)`,
    );
  } catch (err) {
    console.warn(
      '[db] Could not create unique barcode index; resolve remaining duplicate barcodes to enforce uniqueness.',
      err,
    );
  }
}

async function initDb(): Promise<void> {
  if (preferMemory) {
    await ensureMemoryDb();
  }
  await createTables();
  await seedDefaultUsers();
  const existingProducts = await db.select({ total: count() }).from(schema.products);
  if (Number(existingProducts[0]?.total ?? 0) === 0) {
    await seedOperationalData();
  }
  await backfillStoreName();
  await backfillMissingBarcodes();
}

export async function ensureSchemaAndSeed(): Promise<void> {
  if (!initPromise) {
    initPromise = (async () => {
      try {
        await initDb();
      } catch (err) {
        const code = (err as any)?.code;
        const missingPassword =
          err instanceof Error &&
          err.message.includes('client password must be a string');
        const fallbackDisabled =
          process.env.DISABLE_INMEMORY_FALLBACK === 'true' ||
          process.env.DISABLE_INMEMORY_FALLBACK === '1';
        // Allow the PGlite fallback in production too, so a live deployment
        // without PostgreSQL credentials still boots and serves seeded data
        // instead of crashing (which makes the whole UI blank).
        const canFallback =
          !preferMemory &&
          !fallbackDisabled &&
          (missingPassword ||
            code === 'ECONNREFUSED' ||
            code === 'ENOTFOUND' ||
            code === '28P01' ||
            code === '3D000' ||
            code === 'ECONNRESET' ||
            code === 'ETIMEDOUT' ||
            code === 'EHOSTUNREACH');

        if (canFallback) {
          console.warn(
            `[db] PostgreSQL unavailable (${missingPassword ? 'password is not configured' : code ?? 'error'}). Falling back to in-memory DB (data resets on restart).`,
          );
          try {
            await pgPool?.end();
          } catch {}
          pgPool = null;
          await ensureMemoryDb();
          await initDb();
          return;
        }

        initPromise = null;
        throw err;
      }
    })();
  }
  return initPromise;
}

export async function resetDatabaseToSeed(): Promise<void> {
  await createTables();
  await execRaw(
    `TRUNCATE TABLE invoices, held_bills, manual_bills, customers, products, business_kpis, clients, notifications, store_settings RESTART IDENTITY CASCADE`,
  );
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
