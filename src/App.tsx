import { useCallback, useEffect, useRef, useState } from 'react';
import { AdminView } from './components/AdminView.tsx';
import { AuthScreen } from './components/AuthScreen.tsx';
import { BillingView } from './components/BillingView.tsx';
import { CustomersView } from './components/CustomersView.tsx';
import { DashboardView } from './components/DashboardView.tsx';
import { InventoryView } from './components/InventoryView.tsx';
import { ManualBillingView } from './components/ManualBillingView.tsx';
import { NavigationShell } from './components/NavigationShell.tsx';
import { NotificationsView } from './components/NotificationsView.tsx';
import { ReportsView } from './components/ReportsView.tsx';
import { SettingsView } from './components/SettingsView.tsx';
import { useRealtimeSocket } from './hooks/useRealtimeSocket.ts';
import { apiRequest } from './lib/api.ts';
import { BUSINESS_DOMAINS } from './shared/catalog.ts';
import type {
  BootstrapPayload,
  CartItem,
  ClientRecord,
  HeldBill,
  InvoiceRecord,
  NavSection,
  Product,
  StoreSettings,
  UserSession,
} from './types/shopiq.ts';

export default function App() {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserSession | null>(null);
  const [domainKey, setDomainKey] = useState<string>('supermarket');
  const [activeNav, setActiveNav] = useState<NavSection>('dashboard');
  const [globalSearch, setGlobalSearch] = useState<string>('');
  const [data, setData] = useState<BootstrapPayload | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [pendingDomainSwitch, setPendingDomainSwitch] = useState<string | null>(null);
  const [uploadModalOpen, setUploadModalOpen] = useState<boolean>(false);
  const [toast, setToast] = useState<string | null>(null);

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3200);
  }, []);

  const loadBootstrap = useCallback(
    async (authToken: string, targetDomain: string) => {
      setLoading(true);
      try {
        const res = await apiRequest<BootstrapPayload>(
          `/api/bootstrap?domain=${encodeURIComponent(targetDomain)}`,
          {},
          authToken,
        );
        setData(res);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to load data');
      } finally {
        setLoading(false);
      }
    },
    [showToast],
  );

  useEffect(() => {
    if (token) {
      void loadBootstrap(token, domainKey);
    }
  }, [token, domainKey, loadBootstrap]);

  const { connected: wsConnected, activeConnections } = useRealtimeSocket({
    token,
    onEvent: (msg) => {
      if (!token || msg.event === 'ws:connected' || msg.event === 'presence:update') return;
      void loadBootstrap(token, domainKey);
    },
  });

  const handleAuthenticated = (newToken: string, loggedUser: UserSession) => {
    setToken(newToken);
    setUser(loggedUser);
    setDomainKey(loggedUser.profile || 'supermarket');
    setActiveNav('dashboard');
    setCart([]);
  };

  const handleLogout = () => {
    setToken(null);
    setUser(null);
    setData(null);
    setCart([]);
  };

  const handleSelectDomain = (nextKey: string) => {
    if (nextKey === domainKey) return;
    if (cart.length > 0) {
      setPendingDomainSwitch(nextKey);
      return;
    }
    setDomainKey(nextKey);
    setCart([]);
  };

  const addToCart = (product: Product) => {
    let message: string | null = null;
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.product.id === product.id);
      if (idx >= 0) {
        const current = prev[idx];
        if (current.qty >= product.stock) {
          message = `Only ${product.stock} in stock for ${product.name}.`;
          return prev;
        }
        const copy = [...prev];
        copy[idx] = { ...current, qty: current.qty + 1 };
        message = `${product.name} quantity updated to ${copy[idx].qty}.`;
        return copy;
      }
      if (product.stock <= 0) {
        message = `${product.name} is out of stock.`;
        return prev;
      }
      message = `${product.name} added to bill.`;
      return [...prev, { product, qty: 1, discount: 0 }];
    });
    if (message) showToast(message);
  };

  const updateCartQty = (productId: number, qty: number) => {
    if (qty <= 0) {
      setCart((prev) => prev.filter((i) => i.product.id !== productId));
      return;
    }
    setCart((prev) =>
      prev.map((i) =>
        i.product.id === productId
          ? { ...i, qty: Math.min(i.product.stock, qty) }
          : i,
      ),
    );
  };

  const updateCartDiscount = (productId: number, discount: number) => {
    setCart((prev) =>
      prev.map((i) => (i.product.id === productId ? { ...i, discount } : i)),
    );
  };

  const removeFromCart = (productId: number) => {
    setCart((prev) => prev.filter((i) => i.product.id !== productId));
  };

  if (!token || !user) {
    return <AuthScreen onAuthenticated={handleAuthenticated} />;
  }

  const currentDomain =
    BUSINESS_DOMAINS.find((d) => d.key === domainKey) ?? BUSINESS_DOMAINS[0];
  const unreadNotifications =
    data?.notifications.filter((n) => !n.isRead).length ?? 0;

  return (
    <NavigationShell
      activeNav={activeNav}
      onSelectNav={setActiveNav}
      domainKey={domainKey}
      onSelectDomain={handleSelectDomain}
      globalSearch={globalSearch}
      onGlobalSearchChange={setGlobalSearch}
      unreadNotifications={unreadNotifications}
      user={user}
      wsConnected={wsConnected}
      activeConnections={activeConnections || data?.activeConnections || 0}
      onLogout={handleLogout}
    >
      {!data ? (
        <div className="glass card p-10 text-center text-sm font-bold text-slate-500">
          Loading {currentDomain.label} workspace from PostgreSQL...
        </div>
      ) : (
        <>
          {activeNav === 'dashboard' && (
            <DashboardView
              domainLabel={currentDomain.label}
              settings={data.settings}
              kpi={data.kpi}
              products={data.products}
              onNavigate={setActiveNav}
              onQuickAddProduct={addToCart}
              onRestockProduct={async (productId, delta) => {
                await apiRequest(
                  `/api/products/${productId}/stock`,
                  { method: 'PATCH', body: JSON.stringify({ delta }) },
                  token,
                );
                await loadBootstrap(token, domainKey);
                showToast(`Restocked +${delta} units`);
              }}
              onOpenUploadModal={() => {
                setActiveNav('inventory');
                setUploadModalOpen(true);
              }}
            />
          )}

          {activeNav === 'billing' && (
            <BillingView
              domainKey={domainKey}
              domainLabel={currentDomain.label}
              settings={data.settings}
              products={data.products}
              customers={data.customers}
              heldBills={data.heldBills}
              cart={cart}
              globalSearch={globalSearch}
              onAddToCart={addToCart}
              onUpdateCartQty={updateCartQty}
              onUpdateCartDiscount={updateCartDiscount}
              onRemoveFromCart={removeFromCart}
              onClearCart={() => setCart([])}
              onLookupBarcode={async (barcode) => {
                try {
                  return await apiRequest<Product>(
                    `/api/products/barcode/${encodeURIComponent(barcode)}?domain=${encodeURIComponent(domainKey)}`,
                    {},
                    token,
                  );
                } catch {
                  return null;
                }
              }}
              onCheckout={async ({
                customerId,
                isGst,
                billDiscount,
                paymentMethod,
                heldBillId,
              }) => {
                const inv = await apiRequest<InvoiceRecord>(
                  '/api/invoices',
                  {
                    method: 'POST',
                    body: JSON.stringify({
                      domainKey,
                      customerId,
                      isGst,
                      billDiscount,
                      paymentMethod,
                      heldBillId,
                      items: cart.map((c) => ({
                        productId: c.product.id,
                        barcode: c.product.barcode,
                        qty: c.qty,
                        discount: c.discount,
                      })),
                    }),
                  },
                  token,
                );
                setCart([]);
                await loadBootstrap(token, domainKey);
                showToast(`Invoice ${inv.invoiceNo} generated`);
                return inv;
              }}
              onHoldBill={async ({
                customerName,
                isGst,
                billDiscount,
                paymentMethod,
              }) => {
                await apiRequest(
                  '/api/held-bills',
                  {
                    method: 'POST',
                    body: JSON.stringify({
                      domainKey,
                      customerName,
                      isGst,
                      billDiscount,
                      paymentMethod,
                      itemsJson: cart.map((c) => ({
                        productSku: c.product.sku,
                        qty: c.qty,
                        discount: c.discount,
                      })),
                    }),
                  },
                  token,
                );
                setCart([]);
                await loadBootstrap(token, domainKey);
                showToast(`Bill placed on hold for ${customerName}`);
              }}
              onRecallHeldBill={(held: HeldBill) => {
                const rebuilt: CartItem[] = [];
                for (const item of held.itemsJson) {
                  const prod = data.products.find((p) => p.sku === item.productSku);
                  if (prod && prod.stock > 0) {
                    rebuilt.push({
                      product: prod,
                      qty: Math.min(prod.stock, item.qty),
                      discount: item.discount,
                    });
                  }
                }
                setCart(rebuilt);
                showToast(`Recalled held bill (${rebuilt.length} items)`);
              }}
              onDeleteHeldBill={async (heldId) => {
                await apiRequest(`/api/held-bills/${heldId}`, { method: 'DELETE' }, token);
                await loadBootstrap(token, domainKey);
              }}
            />
          )}

          {activeNav === 'manual-billing' && (
            <ManualBillingView
              domainKey={domainKey}
              domainLabel={currentDomain.name}
              token={token}
              user={user}
              settings={data.settings}
              showToast={showToast}
            />
          )}

          {activeNav === 'inventory' && (
            <InventoryView
              domainLabel={currentDomain.label}
              settings={data.settings}
              products={data.products}
              globalSearch={globalSearch}
              uploadModalOpen={uploadModalOpen}
              onSetUploadModalOpen={setUploadModalOpen}
              onCreateProduct={async (payload) => {
                await apiRequest(
                  '/api/products',
                  {
                    method: 'POST',
                    body: JSON.stringify({ domainKey, ...payload }),
                  },
                  token,
                );
                await loadBootstrap(token, domainKey);
                showToast(`Added ${payload.name} to inventory`);
              }}
              onUpdateProduct={async (productId, payload) => {
                await apiRequest(
                  `/api/products/${productId}`,
                  { method: 'PATCH', body: JSON.stringify(payload) },
                  token,
                );
                await loadBootstrap(token, domainKey);
                showToast(`${payload.name} updated`);
              }}
              onAdjustStock={async (productId, delta) => {
                await apiRequest(
                  `/api/products/${productId}/stock`,
                  { method: 'PATCH', body: JSON.stringify({ delta }) },
                  token,
                );
                await loadBootstrap(token, domainKey);
                showToast(delta > 0 ? `Added +${delta} stock` : 'Reduced 1 unit');
              }}
              onDeleteProduct={async (productId) => {
                await apiRequest(`/api/products/${productId}`, { method: 'DELETE' }, token);
                await loadBootstrap(token, domainKey);
                showToast('Product deleted from inventory');
              }}
              onBulkDeleteProducts={async (ids) => {
                await apiRequest('/api/products/bulk-delete', { method: 'POST', body: JSON.stringify({ ids }) }, token);
                await loadBootstrap(token, domainKey);
                showToast(`${ids.length} product${ids.length === 1 ? '' : 's'} deleted from inventory`);
              }}
              onImportProducts={async (items) => {
                const res = await apiRequest<{
                  createdCount: number;
                  updatedCount: number;
                }>(
                  '/api/products/import',
                  { method: 'POST', body: JSON.stringify({ domainKey, items }) },
                  token,
                );
                await loadBootstrap(token, domainKey);
                showToast(`Imported ${res.createdCount + res.updatedCount} items`);
                return res;
              }}
              onBillProduct={(product) => {
                addToCart(product);
                setActiveNav('billing');
              }}
            />
          )}

          {activeNav === 'customers' && (
            <CustomersView
              customers={data.customers}
              globalSearch={globalSearch}
              onCreateCustomer={async (payload) => {
                await apiRequest(
                  '/api/customers',
                  {
                    method: 'POST',
                    body: JSON.stringify({ domainKey, ...payload }),
                  },
                  token,
                );
                await loadBootstrap(token, domainKey);
                showToast(`Customer ${payload.name} saved`);
              }}
              onUpdateCustomer={async (customerId, payload) => {
                await apiRequest(
                  `/api/customers/${customerId}`,
                  { method: 'PATCH', body: JSON.stringify(payload) },
                  token,
                );
                await loadBootstrap(token, domainKey);
                showToast(`${payload.name} updated`);
              }}
              onDeleteCustomer={async (customerId) => {
                await apiRequest(`/api/customers/${customerId}`, { method: 'DELETE' }, token);
                await loadBootstrap(token, domainKey);
                showToast('Customer deleted');
              }}
              onBulkDeleteCustomers={async (ids) => {
                await apiRequest('/api/customers/bulk-delete', { method: 'POST', body: JSON.stringify({ ids }) }, token);
                await loadBootstrap(token, domainKey);
                showToast(`${ids.length} customer${ids.length === 1 ? '' : 's'} deleted`);
              }}
              onRecordPayment={async (customerId, amount) => {
                await apiRequest(
                  `/api/customers/${customerId}/payment`,
                  {
                    method: 'POST',
                    body: JSON.stringify({ domainKey, amount }),
                  },
                  token,
                );
                await loadBootstrap(token, domainKey);
                showToast(`Recorded payment of ₹${amount}`);
              }}
              onUpdateCreditLimit={async (customerId, creditLimit) => {
                await apiRequest(
                  `/api/customers/${customerId}/limit`,
                  {
                    method: 'PATCH',
                    body: JSON.stringify({ creditLimit }),
                  },
                  token,
                );
                await loadBootstrap(token, domainKey);
                showToast('Credit limit updated');
              }}
              onNavigateToBilling={() => setActiveNav('billing')}
            />
          )}

          {activeNav === 'reports' && (
            <ReportsView
              domainLabel={currentDomain.label}
              kpi={data.kpi}
              invoices={data.invoices}
              products={data.products}
              onUpdateInvoice={async (id, payload) => {
                await apiRequest(`/api/invoices/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }, token);
                await loadBootstrap(token, domainKey);
                showToast('Invoice updated');
              }}
              onDeleteInvoice={async (id) => {
                await apiRequest(`/api/invoices/${id}`, { method: 'DELETE' }, token);
                await loadBootstrap(token, domainKey);
                showToast('Invoice deleted');
              }}
              onBulkDeleteInvoices={async (ids) => {
                await apiRequest('/api/invoices/bulk-delete', { method: 'POST', body: JSON.stringify({ ids }) }, token);
                await loadBootstrap(token, domainKey);
                showToast(`${ids.length} invoice${ids.length === 1 ? '' : 's'} deleted`);
              }}
              onUpdateProduct={async (productId, payload) => {
                await apiRequest(`/api/products/${productId}`, { method: 'PATCH', body: JSON.stringify(payload) }, token);
                await loadBootstrap(token, domainKey);
                showToast(`${payload.name} updated`);
              }}
              onDeleteProduct={async (productId) => {
                await apiRequest(`/api/products/${productId}`, { method: 'DELETE' }, token);
                await loadBootstrap(token, domainKey);
                showToast('Product deleted');
              }}
              onBulkDeleteProducts={async (ids) => {
                await apiRequest('/api/products/bulk-delete', { method: 'POST', body: JSON.stringify({ ids }) }, token);
                await loadBootstrap(token, domainKey);
                showToast(`${ids.length} product${ids.length === 1 ? '' : 's'} deleted`);
              }}
            />
          )}

          {activeNav === 'admin' && (
            <AdminView
              userRole={user.role}
              clients={data.clients}
              onCreateClient={async (payload) => {
                await apiRequest<ClientRecord>(
                  '/api/clients',
                  { method: 'POST', body: JSON.stringify(payload) },
                  token,
                );
                await loadBootstrap(token, domainKey);
                showToast(`Client ${payload.business} added`);
              }}
              onUpdateClient={async (id, payload) => {
                await apiRequest<ClientRecord>(
                  `/api/clients/${id}`,
                  { method: 'PATCH', body: JSON.stringify(payload) },
                  token,
                );
                await loadBootstrap(token, domainKey);
                showToast('Client updated');
              }}
              onDeleteClient={async (id) => {
                await apiRequest(`/api/clients/${id}`, { method: 'DELETE' }, token);
                await loadBootstrap(token, domainKey);
                showToast('Client removed');
              }}
              onBulkDeleteClients={async (ids) => {
                await apiRequest('/api/clients/bulk-delete', { method: 'POST', body: JSON.stringify({ ids }) }, token);
                await loadBootstrap(token, domainKey);
                showToast(`${ids.length} client${ids.length === 1 ? '' : 's'} removed`);
              }}
            />
          )}

          {activeNav === 'notifications' && (
            <NotificationsView
              notifications={data.notifications}
              onMarkRead={async (id) => {
                await apiRequest(`/api/notifications/${id}/read`, { method: 'PATCH' }, token);
                await loadBootstrap(token, domainKey);
              }}
              onMarkAllRead={async () => {
                await apiRequest(
                  '/api/notifications/read-all',
                  { method: 'POST', body: JSON.stringify({ domainKey }) },
                  token,
                );
                await loadBootstrap(token, domainKey);
                showToast('All notifications marked read');
              }}
              onDelete={async (id) => {
                await apiRequest(`/api/notifications/${id}`, { method: 'DELETE' }, token);
                await loadBootstrap(token, domainKey);
                showToast('Notification deleted');
              }}
              onBulkDelete={async (ids) => {
                await apiRequest('/api/notifications/bulk-delete', { method: 'POST', body: JSON.stringify({ ids }) }, token);
                await loadBootstrap(token, domainKey);
                showToast(`${ids.length} notification${ids.length === 1 ? '' : 's'} deleted`);
              }}
            />
          )}

          {activeNav === 'settings' && (
            <SettingsView
              domainLabel={currentDomain.label}
              settings={data.settings}
              onSaveSettings={async (next: Omit<StoreSettings, 'domainKey'>) => {
                await apiRequest(
                  '/api/settings',
                  { method: 'PATCH', body: JSON.stringify({ domainKey, ...next }) },
                  token,
                );
                await loadBootstrap(token, domainKey);
                showToast('Store settings saved to PostgreSQL');
              }}
              onResetDemoData={async () => {
                await apiRequest('/api/reset-demo', { method: 'POST' }, token);
                setCart([]);
                await loadBootstrap(token, domainKey);
                showToast('PostgreSQL database reset to clean demo seed');
              }}
            />
          )}
        </>
      )}

      {/* Confirmation Dialog when switching domain with active cart */}
      {pendingDomainSwitch && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl space-y-4 pop">
            <h3 className="font-extrabold text-lg text-slate-900">Switch Business Domain?</h3>
            <p className="text-sm text-slate-600">
              You currently have {cart.length} item(s) in your POS cart. Switching domains will
              clear the active cart.
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setPendingDomainSwitch(null)}
                className="px-4 py-2 rounded-2xl bg-slate-100 text-xs font-bold text-slate-700"
              >
                Keep Current Bill
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = pendingDomainSwitch;
                  setPendingDomainSwitch(null);
                  setCart([]);
                  setDomainKey(target);
                }}
                className="grad2 text-white px-4 py-2 rounded-2xl text-xs font-extrabold"
              >
                Switch Domain
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Toast Notification */}
      {toast && (
        <div className="fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-50 bg-slate-900 text-white px-4 py-3 rounded-2xl text-xs font-bold shadow-xl pop no-print">
          {toast}
        </div>
      )}
    </NavigationShell>
  );
}
