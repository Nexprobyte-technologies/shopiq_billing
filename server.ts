import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import dotenv from 'dotenv';
import { and, desc, eq, inArray, like, sql } from 'drizzle-orm';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { WebSocket, WebSocketServer } from 'ws';
import { db, ensureSchemaAndSeed, getUserByEmail, resetDatabaseToSeed, usingInMemoryDb } from './src/db/index.ts';
import * as schema from './src/db/schema.ts';
import {
  hashPassword,
  requireAuth,
  requireSuperAdmin,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
  type SessionUser,
  type UserRole,
} from './src/lib/auth.ts';
import {
  BUSINESS_DOMAINS,
  formatIsoDate,
  formatShortDate,
} from './src/shared/catalog.ts';
import {
  buildBarcodeCandidate,
  computeEan13CheckDigit,
  normalizeBarcode,
} from './src/lib/barcode.ts';

async function generateUniqueBarcode(domainKey?: string): Promise<string> {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const candidate = buildBarcodeCandidate();
    const existing = await db
      .select({ id: schema.products.id })
      .from(schema.products)
      .where(eq(schema.products.barcode, candidate))
      .limit(1);
    if (existing.length === 0) return candidate;
  }
  // Fallback: timestamp-based unique value
  const fallbackBody = `99${Date.now().toString().slice(-10)}`.slice(0, 12).padEnd(12, '0');
  return `${fallbackBody}${computeEan13CheckDigit(fallbackBody)}`;
}

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

function getDomainDef(domainKey: string) {
  return BUSINESS_DOMAINS.find((d) => d.key === domainKey) ?? BUSINESS_DOMAINS[0];
}

function round2(value: number): number {
  return Number(value.toFixed(2));
}

function round3(value: number): number {
  return Number(value.toFixed(3));
}

function localDateString(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function localTimeString(date = new Date()): string {
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

function normalizeBillDate(raw: unknown): string {
  const value = String(raw ?? '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  return localDateString();
}

function normalizeBillTime(raw: unknown): string {
  const value = String(raw ?? '').trim();
  if (/^\d{2}:\d{2}(:\d{2})?$/.test(value)) return value.slice(0, 5);
  return localTimeString();
}

function billDatePrefix(billDate: string): string {
  return `MB-${billDate.replace(/[^0-9]/g, '').slice(0, 8)}-`;
}

async function computeNextManualBillNo(billDate: string): Promise<string> {
  const prefix = billDatePrefix(billDate);
  const rows = await db
    .select({ billNo: schema.manualBills.billNo })
    .from(schema.manualBills)
    .where(like(schema.manualBills.billNo, `${prefix}%`));
  let maxSeq = 0;
  for (const row of rows) {
    const seq = Number(row.billNo.slice(prefix.length));
    if (Number.isInteger(seq) && seq > maxSeq) maxSeq = seq;
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
}

function normalizePaperWidth(raw: unknown): '58mm' | '80mm' {
  return String(raw ?? '').trim() === '58mm' ? '58mm' : '80mm';
}

interface ParsedManualBillPayload {
  items: schema.ManualBillItemPayload[];
  discountAmount: number;
  cgst: number;
  sgst: number;
  subtotal: number;
  total: number;
  amountTendered: number;
  balance: number;
  totalItems: number;
  totalQty: number;
  amountSaved: number;
  customerName: string;
  customerPhone: string;
  counterName: string;
  billDate: string;
  billTime: string;
}

function parseManualBillPayload(
  body: Record<string, unknown>,
): { error: string } | { data: ParsedManualBillPayload } {
  const rawItems = Array.isArray(body.items) ? body.items : [];
  if (rawItems.length === 0) {
    return { error: 'Add at least one product item to save the bill.' };
  }
  if (rawItems.length > 200) {
    return { error: 'A single bill cannot contain more than 200 items.' };
  }

  const items: schema.ManualBillItemPayload[] = [];
  for (let i = 0; i < rawItems.length; i += 1) {
    const raw = (rawItems[i] ?? {}) as Record<string, unknown>;
    const name = String(raw.name ?? '').trim();
    const mrp = Number(raw.mrp);
    const rate = Number(raw.rate);
    const qty = Number(raw.qty);
    if (!name) {
      return { error: `Item ${i + 1}: item name is required.` };
    }
    if (name.length > 150) {
      return { error: `Item ${i + 1}: item name is too long (max 150 characters).` };
    }
    if (!Number.isFinite(mrp) || mrp < 0 || mrp > 1e7) {
      return { error: `Item ${i + 1}: enter a valid non-negative MRP.` };
    }
    if (!Number.isFinite(rate) || rate < 0 || rate > 1e7) {
      return { error: `Item ${i + 1}: enter a valid non-negative rate.` };
    }
    if (!Number.isFinite(qty) || qty <= 0 || qty > 1e5) {
      return { error: `Item ${i + 1}: enter a valid quantity greater than 0.` };
    }
    const cleanQty = round3(qty);
    items.push({
      name,
      mrp: round2(mrp),
      rate: round2(rate),
      qty: cleanQty,
      amount: round2(round2(rate) * cleanQty),
    });
  }

  const discountRaw = Number(body.discountAmount ?? 0);
  const cgst = Number(body.cgst ?? 0);
  const sgst = Number(body.sgst ?? 0);
  if (!Number.isFinite(discountRaw) || discountRaw < 0) {
    return { error: 'Discount must be a valid non-negative amount.' };
  }
  if (!Number.isFinite(cgst) || cgst < 0 || !Number.isFinite(sgst) || sgst < 0) {
    return { error: 'CGST and SGST must be valid non-negative amounts.' };
  }

  const discountAmount = round2(discountRaw);
  const subtotal = round2(items.reduce((sum, it) => sum + it.amount, 0));
  if (discountAmount > subtotal) {
    return { error: 'Discount cannot exceed the subtotal amount.' };
  }
  const total = round2(subtotal - discountAmount + round2(cgst) + round2(sgst));
  if (total < 0) {
    return { error: 'Bill total cannot be negative.' };
  }

  const tenderedRaw = body.amountTendered;
  const amountTendered =
    tenderedRaw === undefined || tenderedRaw === null || tenderedRaw === ''
      ? total
      : Number(tenderedRaw);
  if (!Number.isFinite(amountTendered) || amountTendered < 0) {
    return { error: 'Amount tendered must be a valid non-negative amount.' };
  }

  const balance = round2(round2(amountTendered) - total);
  const totalItems = items.length;
  const totalQty = round3(items.reduce((sum, it) => sum + it.qty, 0));
  const mrpSavings = items.reduce(
    (sum, it) => sum + Math.max(0, it.mrp - it.rate) * it.qty,
    0,
  );
  const amountSaved = round2(Math.max(0, mrpSavings) + discountAmount);

  const customerName = String(body.customerName ?? '').trim().slice(0, 120);
  const customerPhone = String(body.customerPhone ?? '').trim().slice(0, 30);
  const counterName = String(body.counterName ?? '').trim().slice(0, 60) || 'Counter 1';
  const billDate = normalizeBillDate(body.billDate);
  const billTime = normalizeBillTime(body.billTime);

  return {
    data: {
      items,
      discountAmount,
      cgst: round2(cgst),
      sgst: round2(sgst),
      subtotal,
      total,
      amountTendered: round2(amountTendered),
      balance,
      totalItems,
      totalQty,
      amountSaved,
      customerName,
      customerPhone,
      counterName,
      billDate,
      billTime,
    },
  };
}

function parseIdList(raw: unknown): number[] | null {
  if (!Array.isArray(raw)) return null;
  const ids = Array.from(
    new Set(
      raw
        .map((value) => Number(value))
        .filter((value) => Number.isInteger(value) && value > 0),
    ),
  );
  return ids.length > 0 ? ids : null;
}

interface AuthedSocket extends WebSocket {
  user?: SessionUser;
  isAlive?: boolean;
}

const activeSockets = new Set<AuthedSocket>();

function broadcastRealtime(event: string, payload: Record<string, unknown> = {}) {
  const message = JSON.stringify({
    event,
    payload,
    timestamp: Date.now(),
    activeConnections: activeSockets.size,
  });
  for (const ws of activeSockets) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(message);
    }
  }
}

async function fetchBootstrapData(domainKey: string) {
  const domainDef = getDomainDef(domainKey);
  const profileKey = domainDef.profile;

  const [
    productRows,
    customerRows,
    invoiceRows,
    heldBillRows,
    kpiRows,
    notificationRows,
    settingRows,
    clientRows,
  ] = await Promise.all([
    db
      .select()
      .from(schema.products)
      .where(eq(schema.products.domainKey, domainDef.key))
      .orderBy(schema.products.id),
    db
      .select()
      .from(schema.customers)
      .where(eq(schema.customers.profileKey, profileKey))
      .orderBy(schema.customers.id),
    db
      .select()
      .from(schema.invoices)
      .where(eq(schema.invoices.profileKey, profileKey))
      .orderBy(desc(schema.invoices.id))
      .limit(200),
    db
      .select()
      .from(schema.heldBills)
      .where(eq(schema.heldBills.domainKey, domainDef.key))
      .orderBy(desc(schema.heldBills.id)),
    db
      .select()
      .from(schema.businessKpis)
      .where(eq(schema.businessKpis.profileKey, profileKey))
      .limit(1),
    db
      .select()
      .from(schema.notifications)
      .where(eq(schema.notifications.domainKey, domainDef.key))
      .orderBy(desc(schema.notifications.id))
      .limit(40),
    db
      .select()
      .from(schema.storeSettings)
      .where(eq(schema.storeSettings.domainKey, domainDef.key))
      .limit(1),
    db.select().from(schema.clients).orderBy(schema.clients.id),
  ]);

  const customersWithHistory = customerRows.map((c) => {
    const history = invoiceRows
      .filter((inv) => inv.customerId === c.id)
      .map((inv) => ({
        date: inv.dateLabel,
        inv: inv.invoiceNo,
        amount: inv.total,
        status: inv.status as 'Paid' | 'Credit',
      }));
    return {
      ...c,
      history,
    };
  });

  const kpi = kpiRows[0] ?? {
    profileKey,
    todaySales: 0,
    monthlySales: 0,
    totalRevenue: 0,
    totalProducts: productRows.length,
    totalCustomers: customerRows.length,
    pendingPayments: 0,
    seriesJson: [0, 0, 0, 0, 0, 0, 0],
  };

  const settings = settingRows[0] ?? {
    domainKey: domainDef.key,
    shopName: domainDef.name,
    shopAddress: '',
    shopPhone: '',
    gstNumber: '',
    gtin: '',
    footerMessage: 'Thank You! Visit Again!',
    taxInfo: 'Prices are tax inclusive',
    paperWidth: '80mm',
    gstDefault: true,
    thermalDefault: false,
    lowStockAlert: 10,
    whatsapp: true,
    autoBackup: true,
  };

  return {
    domainKey: domainDef.key,
    profileKey,
    products: productRows,
    customers: customersWithHistory,
    invoices: invoiceRows,
    heldBills: heldBillRows,
    kpi,
    notifications: notificationRows,
    settings,
    clients: clientRows,
    activeConnections: activeSockets.size,
  };
}

async function startServer() {
  await ensureSchemaAndSeed();

  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      database: usingInMemoryDb ? 'in-memory (pg-mem)' : 'postgresql',
      activeConnections: activeSockets.size,
    });
  });

  // --- Authentication ---
  app.post('/api/auth/login', async (req, res) => {
    try {
      const email = String(req.body?.email ?? '').trim().toLowerCase();
      const password = String(req.body?.password ?? '');
      if (!email || !password) {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }

      const user = await getUserByEmail(email);
      if (!user || !verifyPassword(password, user.passwordHash)) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const sessionUser = {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role as UserRole,
        profile: user.profile,
      };
      const token = signSessionToken(sessionUser);
      res.json({ token, user: sessionUser });
    } catch (err) {
      console.error('Login error:', err);
      const message = err instanceof Error ? err.message : 'Authentication service error.';
      res.status(500).json({ error: 'Authentication service error.', detail: message });
    }
  });

  app.post('/api/auth/register', async (req, res) => {
    try {
      const name = String(req.body?.name ?? '').trim();
      const email = String(req.body?.email ?? '').trim().toLowerCase();
      const password = String(req.body?.password ?? '');
      const requestedRole = String(req.body?.role ?? 'Store Owner');
      const profileRaw = String(req.body?.profile ?? 'supermarket');

      if (!name || !email || password.length < 6) {
        res
          .status(400)
          .json({ error: 'Name, valid email, and password (min 6 chars) are required.' });
        return;
      }

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }

      const existing = await getUserByEmail(email);
      if (existing) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }

      // Prevent privilege escalation during self-registration
      const safeRole: UserRole = requestedRole === 'Cashier' ? 'Cashier' : 'Store Owner';
      const safeProfile =
        profileRaw === 'pharmacy' || profileRaw === 'textile' ? profileRaw : 'supermarket';

      const [created] = await db
        .insert(schema.users)
        .values({
          email,
          passwordHash: hashPassword(password),
          name,
          role: safeRole,
          profile: safeProfile,
        })
        .returning();

      const sessionUser = {
        id: created.id,
        email: created.email,
        name: created.name,
        role: created.role as UserRole,
        profile: created.profile,
      };
      const token = signSessionToken(sessionUser);
      res.status(201).json({ token, user: sessionUser });
    } catch (err) {
      console.error('Register error:', err);
      const message = err instanceof Error ? err.message : 'Could not create account.';
      res.status(500).json({ error: 'Could not create account.', detail: message });
    }
  });

  app.get('/api/auth/me', requireAuth, (req, res) => {
    res.json({ user: req.user });
  });

  // --- Bootstrap ---
  app.get('/api/bootstrap', requireAuth, async (req, res) => {
    try {
      const domain = String(req.query.domain ?? 'supermarket');
      const data = await fetchBootstrapData(domain);
      res.json(data);
    } catch (err) {
      console.error('Bootstrap error:', err);
      res.status(500).json({ error: 'Failed to load workspace data from PostgreSQL.' });
    }
  });

  // --- Products & Inventory ---
  app.get('/api/products/barcode/:code', requireAuth, async (req, res) => {
    try {
      const code = normalizeBarcode(req.params.code);
      if (!code) {
        res.status(400).json({ error: 'Barcode is required.' });
        return;
      }
      const domainKey = req.query.domain ? getDomainDef(String(req.query.domain)).key : undefined;

      const conditions = [eq(schema.products.barcode, code)];
      if (domainKey) conditions.push(eq(schema.products.domainKey, domainKey));

      const rows = await db
        .select()
        .from(schema.products)
        .where(and(...conditions))
        .limit(1);

      const product = rows[0];
      if (!product) {
        res.status(404).json({ error: 'Product not found for this barcode.' });
        return;
      }
      res.json(product);
    } catch (err) {
      console.error('Barcode lookup error:', err);
      res.status(500).json({ error: 'Failed to lookup barcode.' });
    }
  });

  app.post('/api/products', requireAuth, async (req, res) => {
    try {
      const domainKey = getDomainDef(String(req.body?.domainKey ?? 'supermarket')).key;
      const profileKey = getDomainDef(domainKey).profile;
      const name = String(req.body?.name ?? '').trim();
      const category = String(req.body?.category ?? 'General').trim() || 'General';
      const price = Number(req.body?.price);
      const gst = Number(req.body?.gst ?? 5);
      const stock = Math.max(0, Math.floor(Number(req.body?.stock ?? 0)));
      const barcodeInput = normalizeBarcode(req.body?.barcode);

      if (!name || !Number.isFinite(price) || price <= 0) {
        res.status(400).json({ error: 'Valid product name and positive price are required.' });
        return;
      }

      if (barcodeInput) {
        const dup = await db
          .select({ id: schema.products.id, name: schema.products.name })
          .from(schema.products)
          .where(eq(schema.products.barcode, barcodeInput))
          .limit(1);
        if (dup[0]) {
          res.status(409).json({ error: `Barcode already assigned to "${dup[0].name}".` });
          return;
        }
      }

      const sku = `${domainKey.slice(0, 2).toUpperCase()}${Date.now().toString().slice(-6)}`;
      const barcode = barcodeInput || (await generateUniqueBarcode(domainKey));

      const created = await db.transaction(async (tx) => {
        const [prod] = await tx
          .insert(schema.products)
          .values({
            sku,
            domainKey,
            name,
            category,
            price: Number(price.toFixed(2)),
            gst: Number.isFinite(gst) ? gst : 5,
            stock,
            barcode,
            sold: 0,
          })
          .returning();

        await tx
          .update(schema.businessKpis)
          .set({
            totalProducts: sql`${schema.businessKpis.totalProducts} + 1`,
          })
          .where(eq(schema.businessKpis.profileKey, profileKey));

        await tx.insert(schema.notifications).values({
          domainKey,
          title: 'Product Added',
          detail: `${name} (${stock} units @ ₹${price}) added to inventory.`,
          icon: 'stock',
          isRead: false,
          timeLabel: 'Just now',
        });

        return prod;
      });

      broadcastRealtime('product:created', { domainKey, product: created });
      res.status(201).json(created);
    } catch (err) {
      console.error('Create product error:', err);
      const message = err instanceof Error ? err.message : 'Failed to save product.';
      const isUnique = message.toLowerCase().includes('unique') || message.toLowerCase().includes('duplicate');
      res.status(isUnique ? 409 : 500).json({ error: isUnique ? 'Barcode/SKU already exists. Please use a unique barcode.' : 'Failed to save product.', detail: message });
    }
  });

  app.patch('/api/products/:id/stock', requireAuth, async (req, res) => {
    try {
      const id = Number(req.params.id);
      const delta = Number(req.body?.delta);
      if (!Number.isInteger(id) || !Number.isFinite(delta)) {
        res.status(400).json({ error: 'Invalid product ID or stock delta.' });
        return;
      }

      const updated = await db.transaction(async (tx) => {
        const existingRows = await tx
          .select()
          .from(schema.products)
          .where(eq(schema.products.id, id))
          .limit(1);
        const existing = existingRows[0];
        if (!existing) return null;

        const nextStock = Math.max(0, existing.stock + Math.trunc(delta));
        const [prod] = await tx
          .update(schema.products)
          .set({ stock: nextStock })
          .where(eq(schema.products.id, id))
          .returning();

        const [setting] = await tx
          .select()
          .from(schema.storeSettings)
          .where(eq(schema.storeSettings.domainKey, existing.domainKey))
          .limit(1);
        const threshold = setting?.lowStockAlert ?? 10;

        if (nextStock <= threshold && existing.stock > threshold) {
          await tx.insert(schema.notifications).values({
            domainKey: existing.domainKey,
            title: 'Low Stock Alert',
            detail: `${existing.name} dropped to ${nextStock} units.`,
            icon: 'alert',
            isRead: false,
            timeLabel: 'Just now',
          });
        }
        return prod;
      });

      if (!updated) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }

      broadcastRealtime('product:updated', { domainKey: updated.domainKey, product: updated });
      res.json(updated);
    } catch (err) {
      console.error('Update stock error:', err);
      res.status(500).json({ error: 'Failed to update stock.' });
    }
  });

  app.post('/api/products/import', requireAuth, async (req, res) => {
    try {
      const domainKey = getDomainDef(String(req.body?.domainKey ?? 'supermarket')).key;
      const profileKey = getDomainDef(domainKey).profile;
      const items = Array.isArray(req.body?.items) ? req.body.items : [];
      if (items.length === 0) {
        res.status(400).json({ error: 'Provide at least one product row to import.' });
        return;
      }

      const result = await db.transaction(async (tx) => {
        const existingList = await tx
          .select()
          .from(schema.products)
          .where(eq(schema.products.domainKey, domainKey));

        const usedBarcodes = new Set(existingList.map((p) => normalizeBarcode(p.barcode)).filter(Boolean));
        let createdCount = 0;
        let updatedCount = 0;
        let idx = 0;

        for (const raw of items) {
          idx += 1;
          const name = String(raw?.name ?? '').trim();
          const price = Number(raw?.price);
          const stock = Math.max(0, Math.floor(Number(raw?.stock ?? 0)));
          const gst = Number.isFinite(Number(raw?.gst)) ? Number(raw.gst) : 5;
          const category = String(raw?.category ?? 'Imported').trim() || 'Imported';
          const barcode = normalizeBarcode(raw?.barcode);

          if (!name || !Number.isFinite(price) || price <= 0) continue;

          const matched = existingList.find(
            (p) =>
              p.name.toLowerCase() === name.toLowerCase() ||
              (barcode && normalizeBarcode(p.barcode) === barcode),
          );

          if (matched) {
            await tx
              .update(schema.products)
              .set({
                stock: matched.stock + stock,
                price: Number(price.toFixed(2)),
                gst,
                barcode: matched.barcode || barcode || matched.barcode,
              })
              .where(eq(schema.products.id, matched.id));
            if (barcode) usedBarcodes.add(barcode);
            updatedCount += 1;
          } else {
            let finalBarcode = barcode;
            if (!finalBarcode || usedBarcodes.has(finalBarcode)) {
              // ensure unique barcode for imported row
              do {
                finalBarcode = buildBarcodeCandidate();
              } while (usedBarcodes.has(finalBarcode));
            }
            usedBarcodes.add(finalBarcode);

            const sku = `IMP${Date.now().toString().slice(-5)}${idx}`;
            const [created] = await tx
              .insert(schema.products)
              .values({
                sku,
                domainKey,
                name,
                category,
                price: Number(price.toFixed(2)),
                gst,
                stock,
                barcode: finalBarcode,
                sold: 0,
              })
              .returning();
            existingList.push(created);
            createdCount += 1;
          }
        }

        if (createdCount > 0) {
          await tx
            .update(schema.businessKpis)
            .set({
              totalProducts: sql`${schema.businessKpis.totalProducts} + ${createdCount}`,
            })
            .where(eq(schema.businessKpis.profileKey, profileKey));
        }

        await tx.insert(schema.notifications).values({
          domainKey,
          title: 'Purchase Invoice Imported',
          detail: `${createdCount} new items added and ${updatedCount} existing items restocked.`,
          icon: 'stock',
          isRead: false,
          timeLabel: 'Just now',
        });

        return { createdCount, updatedCount };
      });

      broadcastRealtime('products:imported', { domainKey, ...result });
      res.status(201).json(result);
    } catch (err) {
      console.error('Import invoice error:', err);
      const message = err instanceof Error ? err.message : 'Failed to import invoice items.';
      const isUnique = message.toLowerCase().includes('unique') || message.toLowerCase().includes('duplicate');
      res.status(isUnique ? 409 : 500).json({
        error: isUnique ? 'Import failed due to duplicate barcode. Please ensure each barcode is unique.' : 'Failed to import invoice items.',
        detail: message,
      });
    }
  });

  app.patch('/api/products/:id', requireAuth, async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) {
        res.status(400).json({ error: 'Invalid product ID.' });
        return;
      }
      const existingRows = await db.select().from(schema.products).where(eq(schema.products.id, id)).limit(1);
      const existing = existingRows[0];
      if (!existing) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }
      const name = String(req.body?.name ?? existing.name).trim();
      const category = String(req.body?.category ?? existing.category).trim() || 'General';
      const price = Number(req.body?.price ?? existing.price);
      const gst = Number(req.body?.gst ?? existing.gst);
      const stock = Math.max(0, Math.floor(Number(req.body?.stock ?? existing.stock)));
      const barcode = normalizeBarcode(req.body?.barcode ?? existing.barcode);
      if (!name || !Number.isFinite(price) || price <= 0) {
        res.status(400).json({ error: 'Valid product name and positive price are required.' });
        return;
      }
      if (barcode && barcode !== existing.barcode) {
        const dup = await db
          .select({ id: schema.products.id, name: schema.products.name })
          .from(schema.products)
          .where(eq(schema.products.barcode, barcode))
          .limit(1);
        if (dup[0] && dup[0].id !== id) {
          res.status(409).json({ error: `Barcode already assigned to "${dup[0].name}".` });
          return;
        }
      }
      const [updated] = await db
        .update(schema.products)
        .set({
          name,
          category,
          price: Number(price.toFixed(2)),
          gst: Number.isFinite(gst) ? gst : existing.gst,
          stock,
          barcode: barcode || existing.barcode,
        })
        .where(eq(schema.products.id, id))
        .returning();
      broadcastRealtime('product:updated', { domainKey: updated.domainKey, product: updated });
      res.json(updated);
    } catch (err) {
      console.error('Update product error:', err);
      res.status(500).json({ error: 'Failed to update product.' });
    }
  });

  app.delete('/api/products/:id', requireAuth, async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) {
        res.status(400).json({ error: 'Invalid product ID.' });
        return;
      }

      const deleted = await db.transaction(async (tx) => {
        const [prod] = await tx
          .delete(schema.products)
          .where(eq(schema.products.id, id))
          .returning();
        if (!prod) return null;

        const profileKey = getDomainDef(prod.domainKey).profile;
        await tx
          .update(schema.businessKpis)
          .set({
            totalProducts: sql`GREATEST(${schema.businessKpis.totalProducts} - 1, 0)`,
          })
          .where(eq(schema.businessKpis.profileKey, profileKey));

        await tx.insert(schema.notifications).values({
          domainKey: prod.domainKey,
          title: 'Product Deleted',
          detail: `${prod.name} removed from inventory.`,
          icon: 'alert',
          isRead: false,
          timeLabel: 'Just now',
        });

        return prod;
      });

      if (!deleted) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }

      broadcastRealtime('product:deleted', { domainKey: deleted.domainKey, id: deleted.id });
      res.json({ ok: true });
    } catch (err) {
      console.error('Delete product error:', err);
      res.status(500).json({ error: 'Failed to delete product.' });
    }
  });

  app.post('/api/products/bulk-delete', requireAuth, async (req, res) => {
    try {
      const ids = parseIdList(req.body?.ids);
      if (!ids) {
        res.status(400).json({ error: 'Valid product IDs array required.' });
        return;
      }

      const deleted = await db.transaction(async (tx) => {
        const rows = await tx
          .delete(schema.products)
          .where(inArray(schema.products.id, ids))
          .returning();
        if (rows.length === 0) return rows;

        const profileCounts = new Map<string, number>();
        const domainCounts = new Map<string, number>();
        for (const prod of rows) {
          const profileKey = getDomainDef(prod.domainKey).profile;
          profileCounts.set(profileKey, (profileCounts.get(profileKey) ?? 0) + 1);
          domainCounts.set(prod.domainKey, (domainCounts.get(prod.domainKey) ?? 0) + 1);
        }

        for (const [profileKey, count] of profileCounts) {
          await tx
            .update(schema.businessKpis)
            .set({
              totalProducts: sql`GREATEST(${schema.businessKpis.totalProducts} - ${count}, 0)`,
            })
            .where(eq(schema.businessKpis.profileKey, profileKey));
        }

        for (const [domainKey, count] of domainCounts) {
          await tx.insert(schema.notifications).values({
            domainKey,
            title: 'Products Deleted',
            detail: `${count} product${count === 1 ? '' : 's'} removed from inventory.`,
            icon: 'alert',
            isRead: false,
            timeLabel: 'Just now',
          });
        }

        return rows;
      });

      broadcastRealtime('product:bulk-deleted', { ids, count: deleted.length });
      res.json({ ok: true, deletedCount: deleted.length });
    } catch (err) {
      console.error('Bulk delete products error:', err);
      res.status(500).json({ error: 'Failed to delete products.' });
    }
  });

  app.post('/api/products/barcode-lookup', requireAuth, async (req, res) => {
    try {
      const code = normalizeBarcode(req.body?.barcode ?? req.body?.code);
      const domainKey = req.body?.domainKey ? getDomainDef(String(req.body.domainKey)).key : undefined;
      if (!code) {
        res.status(400).json({ error: 'Barcode is required.' });
        return;
      }
      const conditions = [eq(schema.products.barcode, code)];
      if (domainKey) conditions.push(eq(schema.products.domainKey, domainKey));
      const rows = await db.select().from(schema.products).where(and(...conditions)).limit(1);
      const product = rows[0];
      if (!product) {
        res.status(404).json({ error: 'Product not found for this barcode.' });
        return;
      }
      res.json(product);
    } catch (err) {
      console.error('Barcode lookup (POST) error:', err);
      res.status(500).json({ error: 'Failed to lookup barcode.' });
    }
  });

  // --- POS Billing & Invoices ---
  app.post('/api/invoices', requireAuth, async (req, res) => {
    try {
      const domainDef = getDomainDef(String(req.body?.domainKey ?? 'supermarket'));
      const domainKey = domainDef.key;
      const profileKey = domainDef.profile;
      const isGst = Boolean(req.body?.isGst ?? true);
      const billDiscountPct = Math.min(90, Math.max(0, Number(req.body?.billDiscount ?? 0)));
      const paymentMethod = String(req.body?.paymentMethod ?? 'Cash');
      const customerIdRaw = req.body?.customerId ? Number(req.body.customerId) : null;
      const heldBillId = req.body?.heldBillId ? Number(req.body.heldBillId) : null;
      const cartItems = Array.isArray(req.body?.items) ? req.body.items : [];

      if (cartItems.length === 0) {
        res.status(400).json({ error: 'Cart cannot be empty when generating an invoice.' });
        return;
      }

      const createdInvoice = await db.transaction(async (tx) => {
        const productRows = await tx
          .select()
          .from(schema.products)
          .where(eq(schema.products.domainKey, domainKey));
        const prodMap = new Map(productRows.map((p) => [p.id, p]));

        let subtotal = 0;
        let itemDiscountSum = 0;
        const resolvedItems: schema.InvoiceItemPayload[] = [];

        for (const item of cartItems) {
          const prodId = Number(item?.productId);
          const qty = Math.max(1, Math.floor(Number(item?.qty ?? 1)));
          const discPct = Math.min(90, Math.max(0, Number(item?.discount ?? 0)));
          const scannedBarcode = normalizeBarcode(item?.barcode);
          const prod = prodMap.get(prodId);
          if (!prod) {
            throw new Error(`Product ID ${prodId} not found in ${domainDef.name}`);
          }
          // Barcode safety: if client sent a barcode, it must match the exact product barcode
          if (scannedBarcode && scannedBarcode !== normalizeBarcode(prod.barcode)) {
            throw new Error(`Barcode mismatch for ${prod.name}. Scanned barcode does not match this product.`);
          }
          if (prod.stock < qty) {
            throw new Error(`Insufficient stock for ${prod.name} (Available: ${prod.stock})`);
          }
          const lineGross = prod.price * qty;
          const lineDisc = lineGross * (discPct / 100);
          subtotal += lineGross;
          itemDiscountSum += lineDisc;

          resolvedItems.push({
            sku: prod.sku,
            name: prod.name,
            category: prod.category,
            price: prod.price,
            gst: prod.gst,
            qty,
            discount: discPct,
          });
        }

        const afterItemDiscount = subtotal - itemDiscountSum;
        const billDiscountAmt = afterItemDiscount * (billDiscountPct / 100);
        const totalDiscount = itemDiscountSum + billDiscountAmt;
        const taxableBase = Math.max(0, subtotal - totalDiscount);

        let tax = 0;
        if (isGst && subtotal > 0) {
          for (const li of resolvedItems) {
            const lineGross = li.price * li.qty;
            const lineAfterItem = lineGross * (1 - li.discount / 100);
            const lineAfterBill = lineAfterItem * (1 - billDiscountPct / 100);
            tax += lineAfterBill * (li.gst / 100);
          }
        }

        const finalSubtotal = Number(taxableBase.toFixed(2));
        const finalDiscount = Number(totalDiscount.toFixed(2));
        const finalTax = Number(tax.toFixed(2));
        const finalTotal = Number((finalSubtotal + finalTax).toFixed(2));

        let customerName = 'Walk-in Customer';
        let customerPhone = '';
        let linkedCustomerId: number | null = null;

        if (customerIdRaw && Number.isInteger(customerIdRaw)) {
          const [cust] = await tx
            .select()
            .from(schema.customers)
            .where(eq(schema.customers.id, customerIdRaw))
            .limit(1);
          if (cust) {
            customerName = cust.name;
            customerPhone = cust.phone;
            linkedCustomerId = cust.id;
            const isCredit = paymentMethod === 'Credit';
            await tx
              .update(schema.customers)
              .set({
                total: Number((cust.total + finalTotal).toFixed(2)),
                outstanding: isCredit
                  ? Number((cust.outstanding + finalTotal).toFixed(2))
                  : cust.outstanding,
              })
              .where(eq(schema.customers.id, cust.id));
          }
        }

        const [{ maxId }] = await tx
          .select({ maxId: sql<number>`COALESCE(MAX(${schema.invoices.id}), 0)` })
          .from(schema.invoices);
        const invoiceNo = `INV-${5600 + Number(maxId) + 1}`;

        const [inv] = await tx
          .insert(schema.invoices)
          .values({
            invoiceNo,
            domainKey,
            profileKey,
            customerId: linkedCustomerId,
            customerName,
            customerPhone,
            subtotal: finalSubtotal,
            discount: finalDiscount,
            tax: finalTax,
            total: finalTotal,
            paymentMethod,
            isGst,
            status: paymentMethod === 'Credit' ? 'Credit' : 'Paid',
            itemsJson: resolvedItems,
            dateLabel: formatShortDate(),
            isoDate: formatIsoDate(),
            createdBy: req.user?.email ?? 'demo@shopiq.com',
          })
          .returning();

        // Decrement stock & increment sold
        const [setting] = await tx
          .select()
          .from(schema.storeSettings)
          .where(eq(schema.storeSettings.domainKey, domainKey))
          .limit(1);
        const alertThreshold = setting?.lowStockAlert ?? 10;

        for (const item of cartItems) {
          const prodId = Number(item.productId);
          const qty = Math.max(1, Math.floor(Number(item.qty ?? 1)));
          const prod = prodMap.get(prodId)!;
          const nextStock = Math.max(0, prod.stock - qty);

          await tx
            .update(schema.products)
            .set({
              stock: nextStock,
              sold: prod.sold + qty,
            })
            .where(eq(schema.products.id, prod.id));

          if (nextStock <= alertThreshold && prod.stock > alertThreshold) {
            await tx.insert(schema.notifications).values({
              domainKey,
              title: 'Low Stock Alert',
              detail: `${prod.name} now has ${nextStock} units remaining.`,
              icon: 'alert',
              isRead: false,
              timeLabel: 'Just now',
            });
          }
        }

        // Update KPI aggregates
        const [kpiRow] = await tx
          .select()
          .from(schema.businessKpis)
          .where(eq(schema.businessKpis.profileKey, profileKey))
          .limit(1);

        if (kpiRow) {
          const series = Array.isArray(kpiRow.seriesJson) ? [...kpiRow.seriesJson] : [0, 0, 0, 0, 0, 0, 0];
          series[series.length - 1] = Number(((series[series.length - 1] ?? 0) + finalTotal).toFixed(2));
          await tx
            .update(schema.businessKpis)
            .set({
              todaySales: Number((kpiRow.todaySales + finalTotal).toFixed(2)),
              monthlySales: Number((kpiRow.monthlySales + finalTotal).toFixed(2)),
              totalRevenue: Number((kpiRow.totalRevenue + finalTotal).toFixed(2)),
              pendingPayments:
                paymentMethod === 'Credit'
                  ? Number((kpiRow.pendingPayments + finalTotal).toFixed(2))
                  : kpiRow.pendingPayments,
              seriesJson: series,
            })
            .where(eq(schema.businessKpis.profileKey, profileKey));
        }

        await tx.insert(schema.notifications).values({
          domainKey,
          title: `Invoice ${invoiceNo} Generated`,
          detail: `${customerName} • ₹${Math.round(finalTotal).toLocaleString('en-IN')} (${paymentMethod})`,
          icon: 'bill',
          isRead: false,
          timeLabel: 'Just now',
        });

        if (heldBillId && Number.isInteger(heldBillId)) {
          await tx.delete(schema.heldBills).where(eq(schema.heldBills.id, heldBillId));
        }

        return inv;
      });

      broadcastRealtime('invoice:created', {
        domainKey,
        profileKey,
        invoice: createdInvoice,
      });
      res.status(201).json(createdInvoice);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Checkout failed.';
      console.error('Create invoice error:', err);
      res.status(400).json({ error: msg });
    }
  });

  // --- Hold / Recall Bills ---
  app.post('/api/held-bills', requireAuth, async (req, res) => {
    try {
      const domainKey = getDomainDef(String(req.body?.domainKey ?? 'supermarket')).key;
      const customerName = String(req.body?.customerName ?? 'Walk-in Customer').trim() || 'Walk-in Customer';
      const isGst = Boolean(req.body?.isGst ?? true);
      const billDiscount = Math.max(0, Number(req.body?.billDiscount ?? 0));
      const paymentMethod = String(req.body?.paymentMethod ?? 'Cash');
      const itemsJson = Array.isArray(req.body?.itemsJson) ? req.body.itemsJson : [];

      if (itemsJson.length === 0) {
        res.status(400).json({ error: 'Cannot hold an empty cart.' });
        return;
      }

      const [held] = await db
        .insert(schema.heldBills)
        .values({
          domainKey,
          customerName,
          isGst,
          billDiscount,
          paymentMethod,
          itemsJson,
        })
        .returning();

      broadcastRealtime('held_bill:created', { domainKey, heldBill: held });
      res.status(201).json(held);
    } catch (err) {
      console.error('Hold bill error:', err);
      res.status(500).json({ error: 'Failed to hold bill.' });
    }
  });

  app.delete('/api/held-bills/:id', requireAuth, async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) {
        res.status(400).json({ error: 'Invalid held bill ID.' });
        return;
      }
      const [deleted] = await db
        .delete(schema.heldBills)
        .where(eq(schema.heldBills.id, id))
        .returning();
      if (deleted) {
        broadcastRealtime('held_bill:deleted', { domainKey: deleted.domainKey, id });
      }
      res.json({ ok: true });
    } catch (err) {
      console.error('Delete held bill error:', err);
      res.status(500).json({ error: 'Failed to remove held bill.' });
    }
  });

  // --- Customers ---
  app.post('/api/customers', requireAuth, async (req, res) => {
    try {
      const domainDef = getDomainDef(String(req.body?.domainKey ?? 'supermarket'));
      const profileKey = domainDef.profile;
      const name = String(req.body?.name ?? '').trim();
      const phone = String(req.body?.phone ?? '').trim();
      const area = String(req.body?.area ?? 'Coimbatore').trim() || 'Coimbatore';
      const creditLimit = Math.max(0, Number(req.body?.creditLimit ?? 5000));

      if (!name || !phone) {
        res.status(400).json({ error: 'Customer name and phone number are required.' });
        return;
      }

      const code = `C${Date.now().toString().slice(-6)}`;
      const created = await db.transaction(async (tx) => {
        const [cust] = await tx
          .insert(schema.customers)
          .values({
            code,
            profileKey,
            name,
            phone,
            area,
            total: 0,
            outstanding: 0,
            creditLimit,
          })
          .returning();

        await tx
          .update(schema.businessKpis)
          .set({
            totalCustomers: sql`${schema.businessKpis.totalCustomers} + 1`,
          })
          .where(eq(schema.businessKpis.profileKey, profileKey));

        await tx.insert(schema.notifications).values({
          domainKey: domainDef.key,
          title: 'New Customer Added',
          detail: `${name} (${area}) registered with ₹${creditLimit.toLocaleString('en-IN')} credit limit.`,
          icon: 'customer',
          isRead: false,
          timeLabel: 'Just now',
        });

        return { ...cust, history: [] };
      });

      broadcastRealtime('customer:created', { profileKey, customer: created });
      res.status(201).json(created);
    } catch (err) {
      console.error('Create customer error:', err);
      res.status(500).json({ error: 'Failed to create customer.' });
    }
  });

  app.post('/api/customers/:id/payment', requireAuth, async (req, res) => {
    try {
      const id = Number(req.params.id);
      const amount = Number(req.body?.amount);
      const domainKey = getDomainDef(String(req.body?.domainKey ?? 'supermarket')).key;
      if (!Number.isInteger(id) || !Number.isFinite(amount) || amount <= 0) {
        res.status(400).json({ error: 'Valid customer ID and payment amount are required.' });
        return;
      }

      const updated = await db.transaction(async (tx) => {
        const [cust] = await tx
          .select()
          .from(schema.customers)
          .where(eq(schema.customers.id, id))
          .limit(1);
        if (!cust) return null;

        const applied = Math.min(cust.outstanding, amount);
        const nextOutstanding = Number(Math.max(0, cust.outstanding - applied).toFixed(2));
        const [nextCust] = await tx
          .update(schema.customers)
          .set({ outstanding: nextOutstanding })
          .where(eq(schema.customers.id, id))
          .returning();

        await tx
          .update(schema.businessKpis)
          .set({
            pendingPayments: sql`GREATEST(0, ${schema.businessKpis.pendingPayments} - ${applied})`,
          })
          .where(eq(schema.businessKpis.profileKey, cust.profileKey));

        await tx.insert(schema.notifications).values({
          domainKey,
          title: 'Credit Payment Recorded',
          detail: `Received ₹${Math.round(applied).toLocaleString('en-IN')} from ${cust.name}.`,
          icon: 'credit',
          isRead: false,
          timeLabel: 'Just now',
        });

        return nextCust;
      });

      if (!updated) {
        res.status(404).json({ error: 'Customer not found.' });
        return;
      }

      broadcastRealtime('customer:updated', { profileKey: updated.profileKey, customer: updated });
      res.json(updated);
    } catch (err) {
      console.error('Record payment error:', err);
      res.status(500).json({ error: 'Failed to record payment.' });
    }
  });

  app.patch('/api/customers/:id', requireAuth, async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) {
        res.status(400).json({ error: 'Invalid customer ID.' });
        return;
      }
      const existingRows = await db.select().from(schema.customers).where(eq(schema.customers.id, id)).limit(1);
      const existing = existingRows[0];
      if (!existing) {
        res.status(404).json({ error: 'Customer not found.' });
        return;
      }
      const name = String(req.body?.name ?? existing.name).trim();
      const phone = String(req.body?.phone ?? existing.phone).trim();
      const area = String(req.body?.area ?? existing.area).trim() || existing.area;
      const creditLimit = Math.max(0, Number(req.body?.creditLimit ?? existing.creditLimit));
      if (!name || !phone) {
        res.status(400).json({ error: 'Customer name and phone number are required.' });
        return;
      }
      const [updated] = await db
        .update(schema.customers)
        .set({ name, phone, area, creditLimit })
        .where(eq(schema.customers.id, id))
        .returning();
      broadcastRealtime('customer:updated', { profileKey: updated.profileKey, customer: updated });
      res.json(updated);
    } catch (err) {
      console.error('Update customer error:', err);
      res.status(500).json({ error: 'Failed to update customer.' });
    }
  });

  app.delete('/api/customers/:id', requireAuth, async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) {
        res.status(400).json({ error: 'Invalid customer ID.' });
        return;
      }
      const deletedRows = await db.transaction(async (tx) => {
        const [cust] = await tx.delete(schema.customers).where(eq(schema.customers.id, id)).returning();
        if (!cust) return null;
        await tx
          .update(schema.businessKpis)
          .set({
            totalCustomers: sql`GREATEST(${schema.businessKpis.totalCustomers} - 1, 0)`,
            pendingPayments: sql`GREATEST(0, ${schema.businessKpis.pendingPayments} - ${cust.outstanding})`,
          })
          .where(eq(schema.businessKpis.profileKey, cust.profileKey));
        return cust;
      });
      if (!deletedRows) {
        res.status(404).json({ error: 'Customer not found.' });
        return;
      }
      broadcastRealtime('customer:deleted', { profileKey: deletedRows.profileKey, id });
      res.json({ ok: true });
    } catch (err) {
      console.error('Delete customer error:', err);
      res.status(500).json({ error: 'Failed to delete customer.' });
    }
  });

  app.post('/api/customers/bulk-delete', requireAuth, async (req, res) => {
    try {
      const ids = parseIdList(req.body?.ids);
      if (!ids) {
        res.status(400).json({ error: 'Valid customer IDs array required.' });
        return;
      }

      const deleted = await db.transaction(async (tx) => {
        const rows = await tx
          .delete(schema.customers)
          .where(inArray(schema.customers.id, ids))
          .returning();
        if (rows.length === 0) return rows;

        const profileStats = new Map<string, { count: number; outstanding: number }>();
        for (const cust of rows) {
          const stat = profileStats.get(cust.profileKey) ?? { count: 0, outstanding: 0 };
          stat.count += 1;
          stat.outstanding += cust.outstanding;
          profileStats.set(cust.profileKey, stat);
        }

        for (const [profileKey, stat] of profileStats) {
          await tx
            .update(schema.businessKpis)
            .set({
              totalCustomers: sql`GREATEST(${schema.businessKpis.totalCustomers} - ${stat.count}, 0)`,
              pendingPayments: sql`GREATEST(0, ${schema.businessKpis.pendingPayments} - ${stat.outstanding})`,
            })
            .where(eq(schema.businessKpis.profileKey, profileKey));
        }

        return rows;
      });

      broadcastRealtime('customer:bulk-deleted', { ids, count: deleted.length });
      res.json({ ok: true, deletedCount: deleted.length });
    } catch (err) {
      console.error('Bulk delete customers error:', err);
      res.status(500).json({ error: 'Failed to delete customers.' });
    }
  });

  app.patch('/api/customers/:id/limit', requireAuth, async (req, res) => {
    try {
      const id = Number(req.params.id);
      const creditLimit = Number(req.body?.creditLimit);
      if (!Number.isInteger(id) || !Number.isFinite(creditLimit) || creditLimit < 0) {
        res.status(400).json({ error: 'Valid customer ID and non-negative limit required.' });
        return;
      }

      const [updated] = await db
        .update(schema.customers)
        .set({ creditLimit })
        .where(eq(schema.customers.id, id))
        .returning();

      if (!updated) {
        res.status(404).json({ error: 'Customer not found.' });
        return;
      }

      broadcastRealtime('customer:updated', { profileKey: updated.profileKey, customer: updated });
      res.json(updated);
    } catch (err) {
      console.error('Update credit limit error:', err);
      res.status(500).json({ error: 'Failed to update credit limit.' });
    }
  });

  // --- Notifications ---
  app.post('/api/notifications/read-all', requireAuth, async (req, res) => {
    try {
      const domainKey = getDomainDef(String(req.body?.domainKey ?? 'supermarket')).key;
      await db
        .update(schema.notifications)
        .set({ isRead: true })
        .where(eq(schema.notifications.domainKey, domainKey));
      broadcastRealtime('notification:read', { domainKey, all: true });
      res.json({ ok: true });
    } catch (err) {
      console.error('Read all notifications error:', err);
      res.status(500).json({ error: 'Failed to update notifications.' });
    }
  });

  app.patch('/api/notifications/:id/read', requireAuth, async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) {
        res.status(400).json({ error: 'Invalid notification ID.' });
        return;
      }
      const [updated] = await db
        .update(schema.notifications)
        .set({ isRead: true })
        .where(eq(schema.notifications.id, id))
        .returning();
      if (updated) {
        broadcastRealtime('notification:read', { domainKey: updated.domainKey, id });
      }
      res.json(updated ?? { ok: true });
    } catch (err) {
      console.error('Read notification error:', err);
      res.status(500).json({ error: 'Failed to mark notification read.' });
    }
  });

  app.delete('/api/notifications/:id', requireAuth, async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) { res.status(400).json({ error: 'Invalid notification ID.' }); return; }
      const [deleted] = await db.delete(schema.notifications).where(eq(schema.notifications.id, id)).returning();
      if (deleted) broadcastRealtime('notification:deleted', { domainKey: deleted.domainKey, id });
      res.json({ ok: true });
    } catch (err) {
      console.error('Delete notification error:', err);
      res.status(500).json({ error: 'Failed to delete notification.' });
    }
  });

  app.post('/api/notifications/bulk-delete', requireAuth, async (req, res) => {
    try {
      const ids = parseIdList(req.body?.ids);
      if (!ids) {
        res.status(400).json({ error: 'Valid notification IDs array required.' });
        return;
      }

      const rows = await db
        .delete(schema.notifications)
        .where(inArray(schema.notifications.id, ids))
        .returning();

      broadcastRealtime('notification:bulk-deleted', { ids, count: rows.length });
      res.json({ ok: true, deletedCount: rows.length });
    } catch (err) {
      console.error('Bulk delete notifications error:', err);
      res.status(500).json({ error: 'Failed to delete notifications.' });
    }
  });

  // --- Manual Billing (independent of inventory) ---
  app.get('/api/manual-bills/next-number', requireAuth, async (req, res) => {
    try {
      const billDate = normalizeBillDate(req.query.date);
      const billNo = await computeNextManualBillNo(billDate);
      res.json({ billNo, billDate });
    } catch (err) {
      console.error('Next manual bill number error:', err);
      res.status(500).json({ error: 'Failed to generate the next bill number.' });
    }
  });

  app.get('/api/manual-bills', requireAuth, async (req, res) => {
    try {
      const domainKey = getDomainDef(String(req.query.domain ?? 'supermarket')).key;
      const rows = await db
        .select()
        .from(schema.manualBills)
        .where(eq(schema.manualBills.domainKey, domainKey))
        .orderBy(desc(schema.manualBills.id))
        .limit(500);
      res.json(rows);
    } catch (err) {
      console.error('List manual bills error:', err);
      res.status(500).json({ error: 'Failed to load manual bills.' });
    }
  });

  app.get('/api/manual-bills/:id', requireAuth, async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid manual bill ID.' });
        return;
      }
      const [row] = await db
        .select()
        .from(schema.manualBills)
        .where(eq(schema.manualBills.id, id))
        .limit(1);
      if (!row) {
        res.status(404).json({ error: 'Manual bill not found.' });
        return;
      }
      res.json(row);
    } catch (err) {
      console.error('Get manual bill error:', err);
      res.status(500).json({ error: 'Failed to load manual bill.' });
    }
  });

  app.post('/api/manual-bills', requireAuth, async (req, res) => {
    try {
      const domainDef = getDomainDef(String(req.body?.domainKey ?? 'supermarket'));
      const domainKey = domainDef.key;
      const profileKey = domainDef.profile;

      const parsed = parseManualBillPayload(req.body ?? {});
      if ('error' in parsed) {
        res.status(400).json({ error: parsed.error });
        return;
      }
      const {
        items,
        discountAmount,
        cgst,
        sgst,
        subtotal,
        total,
        amountTendered,
        balance,
        totalItems,
        totalQty,
        amountSaved,
        customerName,
        customerPhone,
        counterName,
        billDate,
        billTime,
      } = parsed.data;

      const requestedBillNo = String(req.body?.billNo ?? '').trim();
      const hasRequestedBillNo = requestedBillNo.length > 0;
      if (hasRequestedBillNo && !/^MB-\d{8}-\d{4,}$/.test(requestedBillNo)) {
        res.status(400).json({ error: 'Invalid bill number format.' });
        return;
      }
      if (hasRequestedBillNo) {
        const dup = await db
          .select({ id: schema.manualBills.id })
          .from(schema.manualBills)
          .where(eq(schema.manualBills.billNo, requestedBillNo))
          .limit(1);
        if (dup[0]) {
          res.status(409).json({ error: `Bill number ${requestedBillNo} already exists. Please refresh the bill number.` });
          return;
        }
      }

      let savedBill: typeof schema.manualBills.$inferSelect | null = null;
      let lastError: unknown = null;
      for (let attempt = 0; attempt < 5 && !savedBill; attempt += 1) {
        try {
          savedBill = await db.transaction(async (tx) => {
            let billNo: string;
            if (hasRequestedBillNo) {
              billNo = requestedBillNo;
            } else {
              const prefix = billDatePrefix(billDate);
              const existingRows = await tx
                .select({ billNo: schema.manualBills.billNo })
                .from(schema.manualBills)
                .where(like(schema.manualBills.billNo, `${prefix}%`));
              let maxSeq = 0;
              for (const row of existingRows) {
                const seq = Number(row.billNo.slice(prefix.length));
                if (Number.isInteger(seq) && seq > maxSeq) maxSeq = seq;
              }
              billNo = `${prefix}${String(maxSeq + 1 + attempt).padStart(4, '0')}`;
            }

            const [created] = await tx
              .insert(schema.manualBills)
              .values({
                billNo,
                domainKey,
                profileKey,
                customerName,
                customerPhone,
                counterName,
                billDate,
                billTime,
                itemsJson: items,
                subtotal,
                discountAmount: round2(discountAmount),
                cgst: round2(cgst),
                sgst: round2(sgst),
                total,
                amountTendered: round2(amountTendered),
                balance,
                totalItems,
                totalQty,
                amountSaved,
                createdBy: req.user?.email ?? '',
              })
              .returning();

            await tx.insert(schema.notifications).values({
              domainKey,
              title: `Manual Bill ${billNo} Saved`,
              detail: `${customerName || 'Walk-in Customer'} • ₹${total.toFixed(2)} (${totalItems} item${totalItems === 1 ? '' : 's'})`,
              icon: 'bill',
              isRead: false,
              timeLabel: 'Just now',
            });

            return created;
          });
        } catch (err) {
          lastError = err;
          const msg = String((err as any)?.message ?? '').toLowerCase();
          const isUnique = msg.includes('unique') || msg.includes('duplicate');
          if (!isUnique) throw err;
          if (hasRequestedBillNo) {
            res.status(409).json({ error: `Bill number ${requestedBillNo} already exists. Please refresh the bill number.` });
            return;
          }
        }
      }

      if (!savedBill) {
        console.error('Create manual bill error:', lastError);
        res.status(500).json({ error: 'Failed to generate a unique bill number. Please try again.' });
        return;
      }

      res.status(201).json(savedBill);
    } catch (err) {
      console.error('Create manual bill error:', err);
      const message = err instanceof Error ? err.message : 'Failed to save manual bill.';
      res.status(500).json({ error: message });
    }
  });

  app.put('/api/manual-bills/:id', requireAuth, async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid manual bill ID.' });
        return;
      }
      const [existing] = await db
        .select()
        .from(schema.manualBills)
        .where(eq(schema.manualBills.id, id))
        .limit(1);
      if (!existing) {
        res.status(404).json({ error: 'Manual bill not found.' });
        return;
      }
      if (
        req.body?.domainKey !== undefined &&
        req.body?.domainKey !== null &&
        req.body?.domainKey !== '' &&
        getDomainDef(String(req.body.domainKey)).key !== existing.domainKey
      ) {
        res.status(404).json({ error: 'Manual bill not found for this business domain.' });
        return;
      }

      const parsed = parseManualBillPayload(req.body ?? {});
      if ('error' in parsed) {
        res.status(400).json({ error: parsed.error });
        return;
      }
      const data = parsed.data;

      const [updated] = await db
        .update(schema.manualBills)
        .set({
          customerName: data.customerName,
          customerPhone: data.customerPhone,
          counterName: data.counterName,
          billDate: data.billDate,
          billTime: data.billTime,
          itemsJson: data.items,
          subtotal: data.subtotal,
          discountAmount: data.discountAmount,
          cgst: data.cgst,
          sgst: data.sgst,
          total: data.total,
          amountTendered: data.amountTendered,
          balance: data.balance,
          totalItems: data.totalItems,
          totalQty: data.totalQty,
          amountSaved: data.amountSaved,
        })
        .where(eq(schema.manualBills.id, id))
        .returning();

      if (!updated) {
        res.status(404).json({ error: 'Manual bill not found.' });
        return;
      }
      res.json(updated);
    } catch (err) {
      console.error('Update manual bill error:', err);
      const message = err instanceof Error ? err.message : 'Failed to update manual bill.';
      res.status(500).json({ error: message });
    }
  });

  app.delete('/api/manual-bills/:id', requireAuth, async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid manual bill ID.' });
        return;
      }
      const domainRaw = req.query.domain;
      const rows =
        typeof domainRaw === 'string' && domainRaw.trim() !== ''
          ? await db
              .delete(schema.manualBills)
              .where(
                and(
                  eq(schema.manualBills.id, id),
                  eq(schema.manualBills.domainKey, getDomainDef(domainRaw).key),
                ),
              )
              .returning()
          : await db
              .delete(schema.manualBills)
              .where(eq(schema.manualBills.id, id))
              .returning();
      if (!rows[0]) {
        res.status(404).json({ error: 'Manual bill not found.' });
        return;
      }
      res.json({ ok: true, deletedId: rows[0].id });
    } catch (err) {
      console.error('Delete manual bill error:', err);
      res.status(500).json({ error: 'Failed to delete manual bill.' });
    }
  });

  app.post('/api/manual-bills/bulk-delete', requireAuth, async (req, res) => {
    try {
      const ids = parseIdList(req.body?.ids);
      if (!ids) {
        res.status(400).json({ error: 'Select at least one valid bill to delete.' });
        return;
      }
      const domainRaw = req.body?.domainKey;
      const rows =
        typeof domainRaw === 'string' && domainRaw.trim() !== ''
          ? await db
              .delete(schema.manualBills)
              .where(
                and(
                  inArray(schema.manualBills.id, ids),
                  eq(schema.manualBills.domainKey, getDomainDef(domainRaw).key),
                ),
              )
              .returning()
          : await db
              .delete(schema.manualBills)
              .where(inArray(schema.manualBills.id, ids))
              .returning();
      res.json({
        ok: true,
        deletedCount: rows.length,
        deletedIds: rows.map((row) => row.id),
      });
    } catch (err) {
      console.error('Bulk delete manual bills error:', err);
      res.status(500).json({ error: 'Failed to delete the selected bills.' });
    }
  });

  // --- Settings ---
  app.patch('/api/settings', requireAuth, async (req, res) => {
    try {
      const domainDef = getDomainDef(String(req.body?.domainKey ?? 'supermarket'));
      const domainKey = domainDef.key;

      const existing = await db
        .select()
        .from(schema.storeSettings)
        .where(eq(schema.storeSettings.domainKey, domainKey))
        .limit(1);
      const current = existing[0];

      const shopName = String(req.body?.shopName ?? current?.shopName ?? domainDef.name).trim() || domainDef.name;
      const shopAddress = String(req.body?.shopAddress ?? current?.shopAddress ?? '').trim();
      const shopPhone = String(req.body?.shopPhone ?? current?.shopPhone ?? '').trim();
      const gstNumber = String(req.body?.gstNumber ?? current?.gstNumber ?? '').trim();
      const gtin = String(req.body?.gtin ?? current?.gtin ?? '').trim();
      const footerMessage =
        String(req.body?.footerMessage ?? current?.footerMessage ?? 'Thank You! Visit Again!').trim() ||
        'Thank You! Visit Again!';
      const taxInfo = String(req.body?.taxInfo ?? current?.taxInfo ?? 'Prices are tax inclusive').trim();
      const paperWidth = normalizePaperWidth(req.body?.paperWidth ?? current?.paperWidth ?? '80mm');
      const gstDefault = Boolean(req.body?.gstDefault ?? current?.gstDefault ?? true);
      const thermalDefault = Boolean(req.body?.thermalDefault ?? current?.thermalDefault ?? false);
      const lowStockAlert = Math.max(1, Math.floor(Number(req.body?.lowStockAlert ?? current?.lowStockAlert ?? 10)));
      const whatsapp = Boolean(req.body?.whatsapp ?? current?.whatsapp ?? true);
      const autoBackup = Boolean(req.body?.autoBackup ?? current?.autoBackup ?? true);

      let saved;
      if (current) {
        const [updated] = await db
          .update(schema.storeSettings)
          .set({
            shopName,
            shopAddress,
            shopPhone,
            gstNumber,
            gtin,
            footerMessage,
            taxInfo,
            paperWidth,
            gstDefault,
            thermalDefault,
            lowStockAlert,
            whatsapp,
            autoBackup,
            updatedAt: new Date(),
          })
          .where(eq(schema.storeSettings.domainKey, domainKey))
          .returning();
        saved = updated;
      } else {
        const [inserted] = await db
          .insert(schema.storeSettings)
          .values({
            domainKey,
            shopName,
            shopAddress,
            shopPhone,
            gstNumber,
            gtin,
            footerMessage,
            taxInfo,
            paperWidth,
            gstDefault,
            thermalDefault,
            lowStockAlert,
            whatsapp,
            autoBackup,
          })
          .returning();
        saved = inserted;
      }

      broadcastRealtime('settings:updated', { domainKey, settings: saved });
      res.json(saved);
    } catch (err) {
      console.error('Update settings error:', err);
      res.status(500).json({ error: 'Failed to update store settings.' });
    }
  });

  app.patch('/api/invoices/:id', requireAuth, async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) { res.status(400).json({ error: 'Invalid invoice ID.' }); return; }
      const existingRows = await db.select().from(schema.invoices).where(eq(schema.invoices.id, id)).limit(1);
      const existing = existingRows[0];
      if (!existing) { res.status(404).json({ error: 'Invoice not found.' }); return; }

      const customerName = String(req.body?.customerName ?? existing.customerName).trim() || existing.customerName;
      const paymentMethod = String(req.body?.paymentMethod ?? existing.paymentMethod).trim() || existing.paymentMethod;
      const status = String(req.body?.status ?? existing.status) === 'Credit' ? 'Credit' : 'Paid';

      const updated = await db.transaction(async (tx) => {
        // adjust credit/outstanding if credit status changed
        if (existing.customerId) {
          const [cust] = await tx.select().from(schema.customers).where(eq(schema.customers.id, existing.customerId)).limit(1);
          if (cust) {
            let outstanding = cust.outstanding;
            let pendingDelta = 0;
            const wasCredit = existing.status === 'Credit' || existing.paymentMethod === 'Credit';
            const isCredit = status === 'Credit' || paymentMethod === 'Credit';
            if (wasCredit && !isCredit) { outstanding = Math.max(0, outstanding - existing.total); pendingDelta -= existing.total; }
            if (!wasCredit && isCredit) { outstanding = outstanding + existing.total; pendingDelta += existing.total; }
            if (outstanding !== cust.outstanding) {
              await tx.update(schema.customers).set({ outstanding: Number(outstanding.toFixed(2)) }).where(eq(schema.customers.id, cust.id));
            }
            if (pendingDelta !== 0) {
              await tx.update(schema.businessKpis).set({ pendingPayments: sql`GREATEST(0, ${schema.businessKpis.pendingPayments} + ${pendingDelta})` }).where(eq(schema.businessKpis.profileKey, existing.profileKey));
            }
          }
        } else {
          const wasCredit = existing.status === 'Credit' || existing.paymentMethod === 'Credit';
          const isCredit = status === 'Credit' || paymentMethod === 'Credit';
          const pendingDelta = (!wasCredit && isCredit) ? existing.total : (wasCredit && !isCredit ? -existing.total : 0);
          if (pendingDelta !== 0) {
            await tx.update(schema.businessKpis).set({ pendingPayments: sql`GREATEST(0, ${schema.businessKpis.pendingPayments} + ${pendingDelta})` }).where(eq(schema.businessKpis.profileKey, existing.profileKey));
          }
        }

        const [inv] = await tx.update(schema.invoices).set({ customerName, paymentMethod, status }).where(eq(schema.invoices.id, id)).returning();
        return inv;
      });

      broadcastRealtime('invoice:updated', { domainKey: updated.domainKey, invoice: updated });
      res.json(updated);
    } catch (err) {
      console.error('Update invoice error:', err);
      res.status(500).json({ error: 'Failed to update invoice.' });
    }
  });

  app.delete('/api/invoices/:id', requireAuth, async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) { res.status(400).json({ error: 'Invalid invoice ID.' }); return; }
      const deleted = await db.transaction(async (tx) => {
        const [inv] = await tx.delete(schema.invoices).where(eq(schema.invoices.id, id)).returning();
        if (!inv) return null;
        const wasCredit = inv.status === 'Credit' || inv.paymentMethod === 'Credit';
        await tx.update(schema.businessKpis).set({
          todaySales: sql`GREATEST(0, ${schema.businessKpis.todaySales} - ${inv.total})`,
          monthlySales: sql`GREATEST(0, ${schema.businessKpis.monthlySales} - ${inv.total})`,
          totalRevenue: sql`GREATEST(0, ${schema.businessKpis.totalRevenue} - ${inv.total})`,
          pendingPayments: wasCredit ? sql`GREATEST(0, ${schema.businessKpis.pendingPayments} - ${inv.total})` : schema.businessKpis.pendingPayments,
        }).where(eq(schema.businessKpis.profileKey, inv.profileKey));
        if (inv.customerId && wasCredit) {
          await tx.update(schema.customers).set({ outstanding: sql`GREATEST(0, ${schema.customers.outstanding} - ${inv.total})` }).where(eq(schema.customers.id, inv.customerId));
        }
        return inv;
      });
      if (!deleted) { res.status(404).json({ error: 'Invoice not found.' }); return; }
      broadcastRealtime('invoice:deleted', { domainKey: deleted.domainKey, id });
      res.json({ ok: true });
    } catch (err) {
      console.error('Delete invoice error:', err);
      res.status(500).json({ error: 'Failed to delete invoice.' });
    }
  });

  app.post('/api/invoices/bulk-delete', requireAuth, async (req, res) => {
    try {
      const ids = parseIdList(req.body?.ids);
      if (!ids) {
        res.status(400).json({ error: 'Valid invoice IDs array required.' });
        return;
      }

      const deleted = await db.transaction(async (tx) => {
        const rows = await tx
          .delete(schema.invoices)
          .where(inArray(schema.invoices.id, ids))
          .returning();
        if (rows.length === 0) return rows;

        const profileStats = new Map<string, { total: number; credit: number }>();
        for (const inv of rows) {
          const stat = profileStats.get(inv.profileKey) ?? { total: 0, credit: 0 };
          stat.total += inv.total;
          if (inv.status === 'Credit' || inv.paymentMethod === 'Credit') {
            stat.credit += inv.total;
          }
          profileStats.set(inv.profileKey, stat);
        }

        for (const [profileKey, stat] of profileStats) {
          await tx
            .update(schema.businessKpis)
            .set({
              todaySales: sql`GREATEST(0, ${schema.businessKpis.todaySales} - ${stat.total})`,
              monthlySales: sql`GREATEST(0, ${schema.businessKpis.monthlySales} - ${stat.total})`,
              totalRevenue: sql`GREATEST(0, ${schema.businessKpis.totalRevenue} - ${stat.total})`,
              pendingPayments: sql`GREATEST(0, ${schema.businessKpis.pendingPayments} - ${stat.credit})`,
            })
            .where(eq(schema.businessKpis.profileKey, profileKey));
        }

        for (const inv of rows) {
          const wasCredit = inv.status === 'Credit' || inv.paymentMethod === 'Credit';
          if (inv.customerId && wasCredit) {
            await tx
              .update(schema.customers)
              .set({ outstanding: sql`GREATEST(0, ${schema.customers.outstanding} - ${inv.total})` })
              .where(eq(schema.customers.id, inv.customerId));
          }
        }

        return rows;
      });

      broadcastRealtime('invoice:bulk-deleted', { ids, count: deleted.length });
      res.json({ ok: true, deletedCount: deleted.length });
    } catch (err) {
      console.error('Bulk delete invoices error:', err);
      res.status(500).json({ error: 'Failed to delete invoices.' });
    }
  });

  // --- Super Admin Client Management ---
  app.post('/api/clients', requireAuth, requireSuperAdmin, async (req, res) => {
    try {
      const business = String(req.body?.business ?? '').trim();
      const owner = String(req.body?.owner ?? '').trim();
      const businessType = String(req.body?.businessType ?? 'Supermarket').trim() || 'Supermarket';
      const domain = String(req.body?.domain ?? '').trim();
      const login = String(req.body?.login ?? '').trim().toLowerCase();
      const statusRaw = String(req.body?.status ?? 'Active');
      const status =
        statusRaw === 'Trial' || statusRaw === 'Inactive' ? statusRaw : 'Active';

      if (!business || !owner || !domain || !login) {
        res.status(400).json({ error: 'Business, owner, domain, and login ID are required.' });
        return;
      }

      const code = `CL${Date.now().toString().slice(-5)}`;
      const [created] = await db
        .insert(schema.clients)
        .values({
          code,
          business,
          owner,
          businessType,
          domain,
          login,
          status,
        })
        .returning();

      broadcastRealtime('client:created', { client: created });
      res.status(201).json(created);
    } catch (err) {
      console.error('Create client error:', err);
      res.status(500).json({ error: 'Failed to add client.' });
    }
  });

  app.patch('/api/clients/:id', requireAuth, requireSuperAdmin, async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) {
        res.status(400).json({ error: 'Invalid client ID.' });
        return;
      }

      const [existing] = await db
        .select()
        .from(schema.clients)
        .where(eq(schema.clients.id, id))
        .limit(1);
      if (!existing) {
        res.status(404).json({ error: 'Client not found.' });
        return;
      }

      const status = req.body?.status ? String(req.body.status) : existing.status;
      const business = req.body?.business ? String(req.body.business).trim() : existing.business;
      const owner = req.body?.owner ? String(req.body.owner).trim() : existing.owner;
      const businessType = req.body?.businessType
        ? String(req.body.businessType).trim()
        : existing.businessType;
      const domain = req.body?.domain ? String(req.body.domain).trim() : existing.domain;
      const login = req.body?.login ? String(req.body.login).trim() : existing.login;

      const [updated] = await db
        .update(schema.clients)
        .set({ business, owner, businessType, domain, login, status })
        .where(eq(schema.clients.id, id))
        .returning();

      broadcastRealtime('client:updated', { client: updated });
      res.json(updated);
    } catch (err) {
      console.error('Update client error:', err);
      res.status(500).json({ error: 'Failed to update client.' });
    }
  });

  app.delete('/api/clients/:id', requireAuth, requireSuperAdmin, async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) {
        res.status(400).json({ error: 'Invalid client ID.' });
        return;
      }

      const [deleted] = await db
        .delete(schema.clients)
        .where(eq(schema.clients.id, id))
        .returning();
      if (!deleted) {
        res.status(404).json({ error: 'Client not found.' });
        return;
      }

      broadcastRealtime('client:deleted', { id });
      res.json({ ok: true });
    } catch (err) {
      console.error('Delete client error:', err);
      res.status(500).json({ error: 'Failed to delete client.' });
    }
  });

  app.post('/api/clients/bulk-delete', requireAuth, requireSuperAdmin, async (req, res) => {
    try {
      const ids = parseIdList(req.body?.ids);
      if (!ids) {
        res.status(400).json({ error: 'Valid client IDs array required.' });
        return;
      }

      const rows = await db
        .delete(schema.clients)
        .where(inArray(schema.clients.id, ids))
        .returning();

      broadcastRealtime('client:bulk-deleted', { ids, count: rows.length });
      res.json({ ok: true, deletedCount: rows.length });
    } catch (err) {
      console.error('Bulk delete clients error:', err);
      res.status(500).json({ error: 'Failed to delete clients.' });
    }
  });

  // --- Reset Demo Data ---
  app.post('/api/reset-demo', requireAuth, async (_req, res) => {
    try {
      await resetDatabaseToSeed();
      broadcastRealtime('data:reset', {});
      res.json({ ok: true });
    } catch (err) {
      console.error('Reset demo error:', err);
      res.status(500).json({ error: 'Failed to reset PostgreSQL database.' });
    }
  });

  // --- Vite / Static Frontend ---
  if (IS_PROD) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const reqUrl = new URL(request.url ?? '/', `http://${request.headers.host ?? 'localhost'}`);
    if (reqUrl.pathname !== '/ws') {
      return;
    }

    const token = reqUrl.searchParams.get('token');
    const session = verifySessionToken(token);
    if (!session) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }

    wss.handleUpgrade(request, socket, head, (ws) => {
      const authed = ws as AuthedSocket;
      authed.user = session;
      authed.isAlive = true;
      wss.emit('connection', authed, request);
    });
  });

  wss.on('connection', (ws: AuthedSocket) => {
    activeSockets.add(ws);
    ws.send(
      JSON.stringify({
        event: 'ws:connected',
        payload: { user: ws.user?.email },
        timestamp: Date.now(),
        activeConnections: activeSockets.size,
      }),
    );
    broadcastRealtime('presence:update', { activeConnections: activeSockets.size });

    ws.on('pong', () => {
      ws.isAlive = true;
    });

    ws.on('close', () => {
      activeSockets.delete(ws);
      broadcastRealtime('presence:update', { activeConnections: activeSockets.size });
    });

    ws.on('error', () => {
      activeSockets.delete(ws);
    });
  });

  const heartbeat = setInterval(() => {
    for (const ws of activeSockets) {
      if (ws.isAlive === false) {
        activeSockets.delete(ws);
        ws.terminate();
        continue;
      }
      ws.isAlive = false;
      ws.ping();
    }
  }, 30000);

  server.on('close', () => clearInterval(heartbeat));

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`ShopiQ Billing server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ShopiQ server:', err);
  process.exit(1);
});
