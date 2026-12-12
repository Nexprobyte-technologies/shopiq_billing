export type UserRole = 'Store Owner' | 'Super Admin' | 'Cashier';

export type NavSection =
  | 'dashboard'
  | 'billing'
  | 'inventory'
  | 'customers'
  | 'reports'
  | 'admin'
  | 'settings'
  | 'notifications';

export interface UserSession {
  id: number;
  email: string;
  name: string;
  role: UserRole;
  profile: string;
}

export interface Product {
  id: number;
  sku: string;
  domainKey: string;
  name: string;
  category: string;
  price: number;
  gst: number;
  stock: number;
  barcode: string;
  sold: number;
}

export interface CustomerHistoryItem {
  date: string;
  inv: string;
  amount: number;
  status: 'Paid' | 'Credit';
}

export interface Customer {
  id: number;
  code: string;
  profileKey: string;
  name: string;
  phone: string;
  area: string;
  total: number;
  outstanding: number;
  creditLimit: number;
  history: CustomerHistoryItem[];
}

export interface InvoiceItem {
  sku: string;
  name: string;
  category: string;
  price: number;
  gst: number;
  qty: number;
  discount: number;
}

export interface InvoiceRecord {
  id: number;
  invoiceNo: string;
  domainKey: string;
  profileKey: string;
  customerId: number | null;
  customerName: string;
  customerPhone: string;
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  paymentMethod: string;
  isGst: boolean;
  status: 'Paid' | 'Credit';
  itemsJson: InvoiceItem[];
  dateLabel: string;
  isoDate: string;
  createdBy: string;
}

export interface HeldCartItem {
  productSku: string;
  qty: number;
  discount: number;
}

export interface HeldBill {
  id: number;
  domainKey: string;
  customerName: string;
  isGst: boolean;
  billDiscount: number;
  paymentMethod: string;
  itemsJson: HeldCartItem[];
  createdAt: string;
}

export interface BusinessKpi {
  profileKey: string;
  todaySales: number;
  monthlySales: number;
  totalRevenue: number;
  totalProducts: number;
  totalCustomers: number;
  pendingPayments: number;
  seriesJson: number[];
}

export interface ClientRecord {
  id: number;
  code: string;
  business: string;
  owner: string;
  businessType: string;
  domain: string;
  login: string;
  status: 'Active' | 'Trial' | 'Inactive';
}

export interface NotificationItem {
  id: number;
  domainKey: string;
  title: string;
  detail: string;
  icon: string;
  isRead: boolean;
  timeLabel: string;
}

export interface StoreSettings {
  domainKey: string;
  shopName: string;
  gstDefault: boolean;
  thermalDefault: boolean;
  lowStockAlert: number;
  whatsapp: boolean;
  autoBackup: boolean;
}

export interface CartItem {
  product: Product;
  qty: number;
  discount: number;
}

export interface BootstrapPayload {
  domainKey: string;
  profileKey: 'supermarket' | 'pharmacy' | 'textile';
  products: Product[];
  customers: Customer[];
  invoices: InvoiceRecord[];
  heldBills: HeldBill[];
  kpi: BusinessKpi;
  notifications: NotificationItem[];
  settings: StoreSettings;
  clients: ClientRecord[];
  activeConnections: number;
}

export interface RealtimeMessage {
  event: string;
  payload: Record<string, unknown>;
  timestamp: number;
  activeConnections?: number;
}
