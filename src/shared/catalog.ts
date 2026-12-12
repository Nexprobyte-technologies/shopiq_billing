export interface DomainDefinition {
  key: string;
  label: string;
  slug: string;
  name: string;
  domain: string;
  profile: 'supermarket' | 'pharmacy' | 'textile';
}

export interface SeedProduct {
  id: string;
  name: string;
  category: string;
  price: number;
  gst: number;
  stock: number;
  barcode: string;
  sold: number;
}

export interface SeedCustomerHistoryItem {
  date: string;
  inv: string;
  amount: number;
  status: 'Paid' | 'Credit';
}

export interface SeedCustomer {
  id: string;
  name: string;
  phone: string;
  area: string;
  total: number;
  outstanding: number;
  limit: number;
  history: SeedCustomerHistoryItem[];
}

export interface SeedKpi {
  name: string;
  tag: string;
  today: number;
  monthly: number;
  revenue: number;
  totalProducts: number;
  totalCustomers: number;
  pending: number;
  series: number[];
  gstin: string;
}

export interface SeedClient {
  id: string;
  business: string;
  owner: string;
  type: string;
  domain: string;
  login: string;
  status: 'Active' | 'Trial' | 'Inactive';
}

export const COMPANY_GSTIN = '33GRAPM4348L1ZJ';
export const COMPANY_ADDRESS =
  '1st Floor, Ninjammal Complex, Manikarampalayam, Coimbatore 641006';

export const BUSINESS_DOMAINS: DomainDefinition[] = [
  { key: 'supermarket', label: 'Grocery & Supermarket', slug: 'grocery-supermarket', name: 'FreshMart Supermarket', domain: 'freshmart.shopiq.demo', profile: 'supermarket' },
  { key: 'pharmacy', label: 'Medical & Pharmacy', slug: 'medical-pharmacy', name: 'MediCare Pharmacy', domain: 'medicare.shopiq.demo', profile: 'pharmacy' },
  { key: 'textile', label: 'Textile & Readymade Shops', slug: 'textile-readymade', name: 'StyleNest Fancy Store', domain: 'stylenest.shopiq.demo', profile: 'textile' },
  { key: 'departmental', label: 'Departmental Stores', slug: 'departmental-stores', name: 'FreshMart Departmental Store', domain: 'shopiq.demo/departmental-stores', profile: 'supermarket' },
  { key: 'fancy', label: 'Fancy Stores', slug: 'fancy-stores', name: 'StyleNest Fancy Store', domain: 'shopiq.demo/fancy-stores', profile: 'textile' },
  { key: 'mobile', label: 'Mobile Shops', slug: 'mobile-shops', name: 'ShopiQ Mobile Shop', domain: 'shopiq.demo/mobile-shops', profile: 'supermarket' },
  { key: 'electrical', label: 'Electrical Shops', slug: 'electrical-shops', name: 'ShopiQ Electrical Shop', domain: 'shopiq.demo/electrical-shops', profile: 'supermarket' },
  { key: 'hardware', label: 'Hardware Shops', slug: 'hardware-shops', name: 'Sri Hardware Point', domain: 'shopiq.demo/hardware-shops', profile: 'supermarket' },
  { key: 'footwear', label: 'Footwear Shops', slug: 'footwear-shops', name: 'ShopiQ Footwear Shop', domain: 'shopiq.demo/footwear-shops', profile: 'textile' },
  { key: 'bakery', label: 'Bakery & Sweets', slug: 'bakery-sweets', name: 'ShopiQ Bakery & Sweets', domain: 'shopiq.demo/bakery-sweets', profile: 'supermarket' },
  { key: 'restaurant', label: 'Restaurants & Hotels', slug: 'restaurants-hotels', name: 'Annapurna Restaurant', domain: 'shopiq.demo/restaurants-hotels', profile: 'supermarket' },
  { key: 'fastfood', label: 'Fast Food Shops', slug: 'fast-food-shops', name: 'ShopiQ Fast Food', domain: 'shopiq.demo/fast-food-shops', profile: 'supermarket' },
  { key: 'meat', label: 'Chicken & Meat Shops', slug: 'chicken-meat-shops', name: 'ShopiQ Chicken & Meat Shop', domain: 'shopiq.demo/chicken-meat-shops', profile: 'supermarket' },
  { key: 'vegetable', label: 'Vegetable & Fruit Shops', slug: 'vegetable-fruit-shops', name: 'FreshMart Vegetable & Fruit Shop', domain: 'shopiq.demo/vegetable-fruit-shops', profile: 'supermarket' },
  { key: 'cosmetics', label: 'Cosmetics Shops', slug: 'cosmetics-shops', name: 'ShopiQ Cosmetics Shop', domain: 'shopiq.demo/cosmetics-shops', profile: 'pharmacy' },
  { key: 'gift', label: 'Gift Shops', slug: 'gift-shops', name: 'ShopiQ Gift Shop', domain: 'shopiq.demo/gift-shops', profile: 'textile' },
  { key: 'stationery', label: 'Stationery Shops', slug: 'stationery-shops', name: 'ShopiQ Stationery Shop', domain: 'shopiq.demo/stationery-shops', profile: 'supermarket' },
  { key: 'automobile', label: 'Automobile Spare Parts', slug: 'automobile-spare-parts', name: 'ShopiQ Automobile Spare Parts', domain: 'shopiq.demo/automobile-spare-parts', profile: 'supermarket' },
  { key: 'appliances', label: 'Home Appliances', slug: 'home-appliances', name: 'ShopiQ Home Appliances', domain: 'shopiq.demo/home-appliances', profile: 'supermarket' },
  { key: 'jewellery', label: 'Jewellery Shops', slug: 'jewellery-shops', name: 'ShopiQ Jewellery Shop', domain: 'shopiq.demo/jewellery-shops', profile: 'textile' },
  { key: 'paint', label: 'Paint Shops', slug: 'paint-shops', name: 'ShopiQ Paint Shop', domain: 'shopiq.demo/paint-shops', profile: 'supermarket' },
  { key: 'furniture', label: 'Furniture Shops', slug: 'furniture-shops', name: 'ShopiQ Furniture Shop', domain: 'shopiq.demo/furniture-shops', profile: 'supermarket' },
  { key: 'pet', label: 'Pet Shops', slug: 'pet-shops', name: 'ShopiQ Pet Shop', domain: 'shopiq.demo/pet-shops', profile: 'supermarket' },
  { key: 'book', label: 'Book Shops', slug: 'book-shops', name: 'ShopiQ Book Shop', domain: 'shopiq.demo/book-shops', profile: 'supermarket' },
  { key: 'wholesale', label: 'Wholesale & Distributors', slug: 'wholesale-distributors', name: 'ShopiQ Wholesale & Distributors', domain: 'shopiq.demo/wholesale-distributors', profile: 'supermarket' },
];

export const SEED_PRODUCTS: Record<string, SeedProduct[]> = {
  supermarket: [
    { id: 'S1', name: 'Basmati Rice 5kg', category: 'Grocery', price: 485, gst: 5, stock: 42, barcode: '8901030895123', sold: 182 },
    { id: 'S2', name: 'Sunflower Oil 1L', category: 'Grocery', price: 142, gst: 5, stock: 18, barcode: '8901030895124', sold: 156 },
    { id: 'S3', name: 'Toor Dal 1kg', category: 'Grocery', price: 168, gst: 5, stock: 7, barcode: '8901030895125', sold: 143 },
    { id: 'S4', name: 'Milk 500ml', category: 'Dairy', price: 32, gst: 0, stock: 96, barcode: '8901030895126', sold: 312 },
    { id: 'S5', name: 'Whole Wheat Bread', category: 'Bakery', price: 45, gst: 5, stock: 24, barcode: '8901030895127', sold: 128 },
    { id: 'S6', name: 'Eggs Tray 30', category: 'Dairy', price: 198, gst: 0, stock: 31, barcode: '8901030895128', sold: 98 },
    { id: 'S7', name: 'Green Tea 250g', category: 'Beverages', price: 285, gst: 12, stock: 12, barcode: '8901030895129', sold: 74 },
    { id: 'S8', name: 'Instant Coffee 200g', category: 'Beverages', price: 385, gst: 18, stock: 9, barcode: '8901030895130', sold: 86 },
    { id: 'S9', name: 'Almonds 500g', category: 'Dry Fruits', price: 495, gst: 5, stock: 15, barcode: '8901030895131', sold: 64 },
    { id: 'S10', name: 'Dishwash Liquid 900ml', category: 'Household', price: 189, gst: 18, stock: 38, barcode: '8901030895132', sold: 92 },
    { id: 'S11', name: 'Laundry Detergent 3kg', category: 'Household', price: 445, gst: 18, stock: 6, barcode: '8901030895133', sold: 58 },
    { id: 'S12', name: 'Dark Chocolate 150g', category: 'Snacks', price: 145, gst: 18, stock: 52, barcode: '8901030895134', sold: 141 },
  ],
  pharmacy: [
    { id: 'P1', name: 'Paracetamol 650mg (15 Tabs)', category: 'Tablets', price: 32, gst: 12, stock: 210, barcode: '8901030794101', sold: 420 },
    { id: 'P2', name: 'Vitamin C + Zinc (15 Tabs)', category: 'Supplements', price: 145, gst: 12, stock: 86, barcode: '8901030794102', sold: 184 },
    { id: 'P3', name: 'Cough Relief Syrup 100ml', category: 'Syrups', price: 98, gst: 12, stock: 44, barcode: '8901030794103', sold: 156 },
    { id: 'P4', name: 'Antacid Tablets (20)', category: 'Tablets', price: 72, gst: 12, stock: 9, barcode: '8901030794104', sold: 132 },
    { id: 'P5', name: 'Antiseptic Cream 50g', category: 'Care', price: 125, gst: 12, stock: 28, barcode: '8901030794105', sold: 98 },
    { id: 'P6', name: 'Multivitamin Syrup 200ml', category: 'Syrups', price: 185, gst: 12, stock: 14, barcode: '8901030794106', sold: 76 },
    { id: 'P7', name: 'Digital Thermometer', category: 'Devices', price: 295, gst: 12, stock: 18, barcode: '8901030794107', sold: 54 },
    { id: 'P8', name: 'Hand Sanitizer 500ml', category: 'Care', price: 145, gst: 18, stock: 62, barcode: '8901030794108', sold: 118 },
  ],
  textile: [
    { id: 'T1', name: 'Pure Cotton Saree — Indigo', category: 'Sarees', price: 1450, gst: 5, stock: 18, barcode: '8901030692101', sold: 68 },
    { id: 'T2', name: 'Handloom Cotton Shirt', category: 'Men', price: 895, gst: 5, stock: 24, barcode: '8901030692102', sold: 92 },
    { id: 'T3', name: 'Silk Blend Dupatta', category: 'Women', price: 650, gst: 5, stock: 11, barcode: '8901030692103', sold: 54 },
    { id: 'T4', name: 'Kids Festive Set', category: 'Kids', price: 1180, gst: 5, stock: 9, barcode: '8901030692104', sold: 41 },
    { id: 'T5', name: 'Linen Kurti — Sand', category: 'Women', price: 1095, gst: 5, stock: 16, barcode: '8901030692105', sold: 73 },
    { id: 'T6', name: 'Formal Trousers', category: 'Men', price: 1240, gst: 5, stock: 21, barcode: '8901030692106', sold: 58 },
    { id: 'T7', name: 'Block Print Bedsheet', category: 'Home', price: 980, gst: 5, stock: 13, barcode: '8901030692107', sold: 47 },
    { id: 'T8', name: 'Cotton Towel Set (4)', category: 'Home', price: 720, gst: 5, stock: 32, barcode: '8901030692108', sold: 66 },
  ],
  departmental: [
    { id: 'D1', name: 'Toor Dal 1kg', category: 'Grocery', price: 168, gst: 5, stock: 38, barcode: '8901031001001', sold: 142 },
    { id: 'D2', name: 'Sunflower Oil 1L', category: 'Grocery', price: 142, gst: 5, stock: 22, barcode: '8901031001002', sold: 131 },
    { id: 'D3', name: 'Bath Soap Bar (Pack of 4)', category: 'Personal Care', price: 189, gst: 18, stock: 46, barcode: '8901031001003', sold: 118 },
    { id: 'D4', name: 'Toothpaste 200g', category: 'Personal Care', price: 145, gst: 18, stock: 54, barcode: '8901031001004', sold: 126 },
    { id: 'D5', name: 'Floor Cleaner 1L', category: 'Household', price: 185, gst: 18, stock: 29, barcode: '8901031001005', sold: 84 },
    { id: 'D6', name: 'Instant Noodles (Pack of 12)', category: 'Snacks', price: 144, gst: 18, stock: 64, barcode: '8901031001006', sold: 152 },
    { id: 'D7', name: 'Tea Powder 500g', category: 'Beverages', price: 265, gst: 5, stock: 18, barcode: '8901031001007', sold: 98 },
    { id: 'D8', name: 'Biscuits Family Pack 800g', category: 'Snacks', price: 120, gst: 18, stock: 41, barcode: '8901031001008', sold: 141 },
    { id: 'D9', name: 'Shampoo 650ml', category: 'Personal Care', price: 385, gst: 18, stock: 19, barcode: '8901031001009', sold: 76 },
    { id: 'D10', name: 'Washing Powder 2kg', category: 'Household', price: 295, gst: 18, stock: 8, barcode: '8901031001010', sold: 69 },
  ],
  fancy: [
    { id: 'F1', name: 'Artificial Pearl Necklace Set', category: 'Jewellery', price: 349, gst: 12, stock: 24, barcode: '8901031002001', sold: 74 },
    { id: 'F2', name: 'Hair Clips Set (12 Pcs)', category: 'Accessories', price: 129, gst: 12, stock: 58, barcode: '8901031002002', sold: 132 },
    { id: 'F3', name: 'Bangles Set — Multicolour', category: 'Jewellery', price: 249, gst: 12, stock: 31, barcode: '8901031002003', sold: 88 },
    { id: 'F4', name: 'Compact Mirror with LED', category: 'Accessories', price: 299, gst: 18, stock: 17, barcode: '8901031002004', sold: 52 },
    { id: 'F5', name: 'Nail Polish Combo (6)', category: 'Cosmetics', price: 399, gst: 18, stock: 27, barcode: '8901031002005', sold: 96 },
    { id: 'F6', name: 'Satin Scrunchies (Pack of 8)', category: 'Accessories', price: 159, gst: 12, stock: 73, barcode: '8901031002006', sold: 148 },
    { id: 'F7', name: 'Earrings — Jhumka Pair', category: 'Jewellery', price: 279, gst: 12, stock: 21, barcode: '8901031002007', sold: 81 },
    { id: 'F8', name: 'Sunglasses — UV Protect', category: 'Accessories', price: 499, gst: 18, stock: 14, barcode: '8901031002008', sold: 64 },
    { id: 'F9', name: 'Wrist Watch — Floral Dial', category: 'Accessories', price: 899, gst: 18, stock: 9, barcode: '8901031002009', sold: 43 },
  ],
  mobile: [
    { id: 'M1', name: 'Tempered Glass Screen Guard', category: 'Accessories', price: 199, gst: 18, stock: 84, barcode: '8901031003001', sold: 312 },
    { id: 'M2', name: 'Fast Charger 20W Type-C', category: 'Chargers', price: 699, gst: 18, stock: 42, barcode: '8901031003002', sold: 186 },
    { id: 'M3', name: 'Wired Earphone with Mic', category: 'Audio', price: 449, gst: 18, stock: 56, barcode: '8901031003003', sold: 214 },
    { id: 'M4', name: 'Back Cover — Clear', category: 'Accessories', price: 249, gst: 18, stock: 96, barcode: '8901031003004', sold: 268 },
    { id: 'M5', name: 'Bluetooth Earbuds', category: 'Audio', price: 1299, gst: 18, stock: 28, barcode: '8901031003005', sold: 142 },
    { id: 'M6', name: 'USB Type-C Cable 1m', category: 'Cables', price: 199, gst: 18, stock: 110, barcode: '8901031003006', sold: 238 },
    { id: 'M7', name: 'Power Bank 10000mAh', category: 'Power', price: 1499, gst: 18, stock: 19, barcode: '8901031003007', sold: 98 },
    { id: 'M8', name: 'Mobile Stand — Foldable', category: 'Accessories', price: 299, gst: 18, stock: 37, barcode: '8901031003008', sold: 76 },
    { id: 'M9', name: 'Memory Card 64GB', category: 'Storage', price: 899, gst: 18, stock: 23, barcode: '8901031003009', sold: 84 },
    { id: 'M10', name: 'Bluetooth Speaker Mini', category: 'Audio', price: 999, gst: 18, stock: 15, barcode: '8901031003010', sold: 67 },
  ],
  electrical: [
    { id: 'E1', name: 'LED Bulb 9W (Pack of 2)', category: 'Lighting', price: 189, gst: 18, stock: 68, barcode: '8901031004001', sold: 182 },
    { id: 'E2', name: 'Ceiling Fan 1200mm', category: 'Fans', price: 1899, gst: 18, stock: 14, barcode: '8901031004002', sold: 64 },
    { id: 'E3', name: 'Switch Board 6A', category: 'Wiring', price: 249, gst: 18, stock: 45, barcode: '8901031004003', sold: 96 },
    { id: 'E4', name: 'Extension Cord 5m', category: 'Wiring', price: 399, gst: 18, stock: 31, barcode: '8901031004004', sold: 78 },
    { id: 'E5', name: 'Copper Wire Roll 90m', category: 'Wiring', price: 2499, gst: 18, stock: 8, barcode: '8901031004005', sold: 38 },
    { id: 'E6', name: 'Tube Light 20W LED', category: 'Lighting', price: 349, gst: 18, stock: 39, barcode: '8901031004006', sold: 112 },
    { id: 'E7', name: 'MCB 32A Single Pole', category: 'Safety', price: 299, gst: 18, stock: 26, barcode: '8901031004007', sold: 58 },
    { id: 'E8', name: 'Table Fan 400mm', category: 'Fans', price: 1499, gst: 18, stock: 12, barcode: '8901031004008', sold: 47 },
    { id: 'E9', name: 'Door Bell — Wireless', category: 'Accessories', price: 549, gst: 18, stock: 22, barcode: '8901031004009', sold: 54 },
  ],
  hardware: [
    { id: 'H1', name: 'Claw Hammer 16oz', category: 'Tools', price: 349, gst: 18, stock: 34, barcode: '8901031005001', sold: 88 },
    { id: 'H2', name: 'Screwdriver Set (8 Pcs)', category: 'Tools', price: 449, gst: 18, stock: 28, barcode: '8901031005002', sold: 92 },
    { id: 'H3', name: 'Door Lock — Mortise', category: 'Locks', price: 899, gst: 18, stock: 18, barcode: '8901031005003', sold: 61 },
    { id: 'H4', name: 'PVC Pipe 1 inch — 10ft', category: 'Plumbing', price: 189, gst: 18, stock: 52, barcode: '8901031005004', sold: 104 },
    { id: 'H5', name: 'Wall Putty 5kg', category: 'Paint Supplies', price: 299, gst: 18, stock: 24, barcode: '8901031005005', sold: 73 },
    { id: 'H6', name: 'Measuring Tape 5m', category: 'Tools', price: 149, gst: 18, stock: 47, barcode: '8901031005006', sold: 118 },
    { id: 'H7', name: 'Hinges Pair — Steel', category: 'Fittings', price: 199, gst: 18, stock: 63, barcode: '8901031005007', sold: 89 },
    { id: 'H8', name: 'Drill Machine 13mm', category: 'Power Tools', price: 2499, gst: 18, stock: 7, barcode: '8901031005008', sold: 36 },
    { id: 'H9', name: 'Nails & Screws Kit 500g', category: 'Fittings', price: 129, gst: 18, stock: 81, barcode: '8901031005009', sold: 141 },
  ],
  footwear: [
    { id: 'FW1', name: 'Men Running Shoes', category: 'Men', price: 1299, gst: 12, stock: 22, barcode: '8901031006001', sold: 96 },
    { id: 'FW2', name: 'Women Sandals — Block Heel', category: 'Women', price: 899, gst: 12, stock: 18, barcode: '8901031006002', sold: 84 },
    { id: 'FW3', name: 'Kids School Shoes', category: 'Kids', price: 699, gst: 12, stock: 31, barcode: '8901031006003', sold: 112 },
    { id: 'FW4', name: 'Men Leather Slippers', category: 'Men', price: 749, gst: 12, stock: 26, barcode: '8901031006004', sold: 78 },
    { id: 'FW5', name: 'Women Kolhapuri Chappal', category: 'Women', price: 549, gst: 12, stock: 29, barcode: '8901031006005', sold: 69 },
    { id: 'FW6', name: 'Canvas Sneakers', category: 'Unisex', price: 999, gst: 12, stock: 19, barcode: '8901031006006', sold: 91 },
    { id: 'FW7', name: 'Sports Sandals', category: 'Unisex', price: 649, gst: 12, stock: 34, barcode: '8901031006007', sold: 73 },
    { id: 'FW8', name: 'Formal Shoes — Black', category: 'Men', price: 1599, gst: 12, stock: 11, barcode: '8901031006008', sold: 52 },
  ],
  bakery: [
    { id: 'B1', name: 'Chocolate Cake 500g', category: 'Cakes', price: 349, gst: 5, stock: 14, barcode: '8901031007001', sold: 164 },
    { id: 'B2', name: 'Whole Wheat Bread 400g', category: 'Bread', price: 45, gst: 5, stock: 48, barcode: '8901031007002', sold: 238 },
    { id: 'B3', name: 'Veg Puff (2 Pcs)', category: 'Snacks', price: 40, gst: 5, stock: 36, barcode: '8901031007003', sold: 196 },
    { id: 'B4', name: 'Butter Cookies 250g', category: 'Cookies', price: 95, gst: 18, stock: 29, barcode: '8901031007004', sold: 118 },
    { id: 'B5', name: 'Bun Butter Jam', category: 'Snacks', price: 35, gst: 5, stock: 42, barcode: '8901031007005', sold: 152 },
    { id: 'B6', name: 'Black Forest Pastry', category: 'Cakes', price: 85, gst: 5, stock: 21, barcode: '8901031007006', sold: 132 },
    { id: 'B7', name: 'Fruit Cake 400g', category: 'Cakes', price: 285, gst: 5, stock: 12, barcode: '8901031007007', sold: 76 },
    { id: 'B8', name: 'Choco Chip Muffin', category: 'Cakes', price: 55, gst: 5, stock: 33, barcode: '8901031007008', sold: 141 },
    { id: 'B9', name: 'Rusks — Milk (300g)', category: 'Cookies', price: 75, gst: 5, stock: 38, barcode: '8901031007009', sold: 98 },
  ],
  restaurant: [
    { id: 'R1', name: 'Meals — Full Veg', category: 'Meals', price: 120, gst: 5, stock: 999, barcode: '8901031008001', sold: 284 },
    { id: 'R2', name: 'Chicken Biryani', category: 'Biryani', price: 180, gst: 5, stock: 999, barcode: '8901031008002', sold: 312 },
    { id: 'R3', name: 'Masala Dosa', category: 'Tiffin', price: 70, gst: 5, stock: 999, barcode: '8901031008003', sold: 268 },
    { id: 'R4', name: 'Idli (3 Pcs) + Sambar', category: 'Tiffin', price: 45, gst: 5, stock: 999, barcode: '8901031008004', sold: 241 },
    { id: 'R5', name: 'Paneer Butter Masala', category: 'Curry', price: 160, gst: 5, stock: 999, barcode: '8901031008005', sold: 148 },
    { id: 'R6', name: 'Ghee Roast Dosa', category: 'Tiffin', price: 95, gst: 5, stock: 999, barcode: '8901031008006', sold: 186 },
    { id: 'R7', name: 'Filter Coffee', category: 'Beverages', price: 25, gst: 5, stock: 999, barcode: '8901031008007', sold: 342 },
    { id: 'R8', name: 'Veg Fried Rice', category: 'Meals', price: 130, gst: 5, stock: 999, barcode: '8901031008008', sold: 132 },
    { id: 'R9', name: 'Parotta (2) + Kurma', category: 'Meals', price: 80, gst: 5, stock: 999, barcode: '8901031008009', sold: 198 },
  ],
  fastfood: [
    { id: 'FF1', name: 'Veg Burger', category: 'Burgers', price: 89, gst: 5, stock: 48, barcode: '8901031009001', sold: 212 },
    { id: 'FF2', name: 'Chicken Burger', category: 'Burgers', price: 129, gst: 5, stock: 36, barcode: '8901031009002', sold: 186 },
    { id: 'FF3', name: 'French Fries — Regular', category: 'Sides', price: 99, gst: 5, stock: 54, barcode: '8901031009003', sold: 238 },
    { id: 'FF4', name: 'Chicken Nuggets (6 Pcs)', category: 'Sides', price: 149, gst: 5, stock: 29, barcode: '8901031009004', sold: 142 },
    { id: 'FF5', name: 'Veg Pizza — Small', category: 'Pizza', price: 199, gst: 5, stock: 21, barcode: '8901031009005', sold: 128 },
    { id: 'FF6', name: 'Chicken Shawarma Roll', category: 'Rolls', price: 110, gst: 5, stock: 32, barcode: '8901031009006', sold: 174 },
    { id: 'FF7', name: 'Cold Drink 250ml', category: 'Beverages', price: 30, gst: 18, stock: 96, barcode: '8901031009007', sold: 296 },
    { id: 'FF8', name: 'Momos (6 Pcs) Veg', category: 'Snacks', price: 79, gst: 5, stock: 27, barcode: '8901031009008', sold: 158 },
  ],
  meat: [
    { id: 'MT1', name: 'Chicken — Broiler 1kg', category: 'Chicken', price: 220, gst: 0, stock: 24, barcode: '8901031010001', sold: 212 },
    { id: 'MT2', name: 'Chicken — Country 1kg', category: 'Chicken', price: 420, gst: 0, stock: 9, barcode: '8901031010002', sold: 86 },
    { id: 'MT3', name: 'Mutton 500g', category: 'Mutton', price: 450, gst: 0, stock: 12, barcode: '8901031010003', sold: 98 },
    { id: 'MT4', name: 'Chicken Leg Piece 500g', category: 'Chicken', price: 140, gst: 0, stock: 18, barcode: '8901031010004', sold: 142 },
    { id: 'MT5', name: 'Chicken 65 — Ready Fry', category: 'Ready to Cook', price: 260, gst: 5, stock: 15, barcode: '8901031010005', sold: 74 },
    { id: 'MT6', name: 'Eggs — Tray 30', category: 'Eggs', price: 198, gst: 0, stock: 31, barcode: '8901031010006', sold: 168 },
    { id: 'MT7', name: 'Fish — Seer 500g', category: 'Fish', price: 380, gst: 0, stock: 8, barcode: '8901031010007', sold: 64 },
    { id: 'MT8', name: 'Chicken Breast 500g', category: 'Chicken', price: 180, gst: 0, stock: 16, barcode: '8901031010008', sold: 112 },
  ],
  vegetable: [
    { id: 'V1', name: 'Tomato 1kg', category: 'Vegetables', price: 32, gst: 0, stock: 58, barcode: '8901031011001', sold: 284 },
    { id: 'V2', name: 'Onion 1kg', category: 'Vegetables', price: 38, gst: 0, stock: 64, barcode: '8901031011002', sold: 262 },
    { id: 'V3', name: 'Potato 1kg', category: 'Vegetables', price: 34, gst: 0, stock: 49, barcode: '8901031011003', sold: 218 },
    { id: 'V4', name: 'Banana (Dozen)', category: 'Fruits', price: 48, gst: 0, stock: 42, barcode: '8901031011004', sold: 196 },
    { id: 'V5', name: 'Apple — Shimla 1kg', category: 'Fruits', price: 180, gst: 0, stock: 21, barcode: '8901031011005', sold: 118 },
    { id: 'V6', name: 'Green Chilli 250g', category: 'Vegetables', price: 18, gst: 0, stock: 73, barcode: '8901031011006', sold: 184 },
    { id: 'V7', name: 'Carrot 500g', category: 'Vegetables', price: 28, gst: 0, stock: 36, barcode: '8901031011007', sold: 142 },
    { id: 'V8', name: 'Mango 1kg', category: 'Fruits', price: 120, gst: 0, stock: 19, barcode: '8901031011008', sold: 156 },
    { id: 'V9', name: 'Coconut (1 Pc)', category: 'Vegetables', price: 30, gst: 0, stock: 44, barcode: '8901031011009', sold: 132 },
  ],
  cosmetics: [
    { id: 'C1', name: 'Face Cream 100ml', category: 'Skin Care', price: 249, gst: 18, stock: 32, barcode: '8901031012001', sold: 118 },
    { id: 'C2', name: 'Lipstick — Matte Red', category: 'Makeup', price: 349, gst: 18, stock: 24, barcode: '8901031012002', sold: 96 },
    { id: 'C3', name: 'Face Wash 150ml', category: 'Skin Care', price: 199, gst: 18, stock: 41, barcode: '8901031012003', sold: 142 },
    { id: 'C4', name: 'Kajal Pencil', category: 'Makeup', price: 149, gst: 18, stock: 58, barcode: '8901031012004', sold: 168 },
    { id: 'C5', name: 'Hair Oil 200ml', category: 'Hair Care', price: 229, gst: 18, stock: 29, barcode: '8901031012005', sold: 108 },
    { id: 'C6', name: 'Compact Powder', category: 'Makeup', price: 299, gst: 18, stock: 19, barcode: '8901031012006', sold: 84 },
    { id: 'C7', name: 'Sunscreen SPF 50 — 100ml', category: 'Skin Care', price: 399, gst: 18, stock: 22, barcode: '8901031012007', sold: 92 },
    { id: 'C8', name: 'Nail Polish Remover 100ml', category: 'Nails', price: 89, gst: 18, stock: 46, barcode: '8901031012008', sold: 76 },
    { id: 'C9', name: 'Perfume 100ml', category: 'Fragrance', price: 599, gst: 18, stock: 13, barcode: '8901031012009', sold: 68 },
  ],
  gift: [
    { id: 'G1', name: 'Photo Frame — Wooden 8x10', category: 'Frames', price: 299, gst: 18, stock: 27, barcode: '8901031013001', sold: 82 },
    { id: 'G2', name: 'Soft Toy — Teddy 2ft', category: 'Toys', price: 599, gst: 12, stock: 16, barcode: '8901031013002', sold: 96 },
    { id: 'G3', name: 'Greeting Card — Birthday', category: 'Cards', price: 49, gst: 12, stock: 84, barcode: '8901031013003', sold: 184 },
    { id: 'G4', name: 'Gift Box — Empty Fancy', category: 'Packaging', price: 149, gst: 18, stock: 39, barcode: '8901031013004', sold: 112 },
    { id: 'G5', name: 'Artificial Flower Bouquet', category: 'Decor', price: 349, gst: 18, stock: 21, barcode: '8901031013005', sold: 68 },
    { id: 'G6', name: 'Mug — Personalised Print', category: 'Mugs', price: 249, gst: 18, stock: 31, barcode: '8901031013006', sold: 118 },
    { id: 'G7', name: 'Chocolate Gift Hamper', category: 'Hampers', price: 499, gst: 18, stock: 14, barcode: '8901031013007', sold: 74 },
    { id: 'G8', name: 'Candle Set — Scented (3)', category: 'Decor', price: 279, gst: 18, stock: 18, barcode: '8901031013008', sold: 58 },
  ],
  stationery: [
    { id: 'ST1', name: 'Notebook — Ruled 200 Pages', category: 'Notebooks', price: 85, gst: 12, stock: 86, barcode: '8901031014001', sold: 214 },
    { id: 'ST2', name: 'Ball Pen — Blue (Pack of 10)', category: 'Pens', price: 99, gst: 12, stock: 112, barcode: '8901031014002', sold: 268 },
    { id: 'ST3', name: 'Geometry Box', category: 'Instruments', price: 149, gst: 12, stock: 42, barcode: '8901031014003', sold: 118 },
    { id: 'ST4', name: 'A4 Paper — 500 Sheets', category: 'Paper', price: 329, gst: 12, stock: 24, barcode: '8901031014004', sold: 84 },
    { id: 'ST5', name: 'Colour Pencils (24)', category: 'Art', price: 189, gst: 12, stock: 36, barcode: '8901031014005', sold: 96 },
    { id: 'ST6', name: 'School Bag — 32L', category: 'Bags', price: 899, gst: 12, stock: 13, barcode: '8901031014006', sold: 62 },
    { id: 'ST7', name: 'Stapler + Pins', category: 'Office', price: 149, gst: 18, stock: 29, barcode: '8901031014007', sold: 78 },
    { id: 'ST8', name: 'Water Bottle — Steel 1L', category: 'Bottles', price: 399, gst: 18, stock: 21, barcode: '8901031014008', sold: 88 },
    { id: 'ST9', name: 'Eraser + Sharpener Combo', category: 'Accessories', price: 29, gst: 12, stock: 148, barcode: '8901031014009', sold: 196 },
  ],
  automobile: [
    { id: 'A1', name: 'Engine Oil 1L — 20W40', category: 'Oil', price: 449, gst: 18, stock: 28, barcode: '8901031015001', sold: 96 },
    { id: 'A2', name: 'Brake Pads — Front Pair', category: 'Brakes', price: 899, gst: 18, stock: 14, barcode: '8901031015002', sold: 58 },
    { id: 'A3', name: 'Air Filter', category: 'Filters', price: 349, gst: 18, stock: 22, barcode: '8901031015003', sold: 72 },
    { id: 'A4', name: 'Spark Plug', category: 'Engine', price: 189, gst: 18, stock: 46, barcode: '8901031015004', sold: 118 },
    { id: 'A5', name: 'Headlight Bulb H4', category: 'Lighting', price: 299, gst: 18, stock: 31, barcode: '8901031015005', sold: 84 },
    { id: 'A6', name: 'Clutch Cable', category: 'Cables', price: 249, gst: 18, stock: 19, barcode: '8901031015006', sold: 64 },
    { id: 'A7', name: 'Tyre Tube 3.00-17', category: 'Tyres', price: 449, gst: 18, stock: 16, barcode: '8901031015007', sold: 52 },
    { id: 'A8', name: 'Bike Chain Sprocket Kit', category: 'Engine', price: 1299, gst: 18, stock: 9, barcode: '8901031015008', sold: 41 },
    { id: 'A9', name: 'Car Shampoo 500ml', category: 'Care', price: 199, gst: 18, stock: 33, barcode: '8901031015009', sold: 76 },
  ],
  appliances: [
    { id: 'AP1', name: 'Mixer Grinder 750W', category: 'Kitchen', price: 3299, gst: 18, stock: 11, barcode: '8901031016001', sold: 58 },
    { id: 'AP2', name: 'Electric Kettle 1.7L', category: 'Kitchen', price: 1299, gst: 18, stock: 16, barcode: '8901031016002', sold: 74 },
    { id: 'AP3', name: 'Iron Box — Steam', category: 'Home', price: 1499, gst: 18, stock: 13, barcode: '8901031016003', sold: 62 },
    { id: 'AP4', name: 'Induction Stove', category: 'Kitchen', price: 1899, gst: 18, stock: 9, barcode: '8901031016004', sold: 48 },
    { id: 'AP5', name: 'Ceiling Fan — BLDC', category: 'Fans', price: 2899, gst: 18, stock: 8, barcode: '8901031016005', sold: 44 },
    { id: 'AP6', name: 'Table Grinder 2L', category: 'Kitchen', price: 5499, gst: 18, stock: 6, barcode: '8901031016006', sold: 32 },
    { id: 'AP7', name: 'Rice Cooker 1.8L', category: 'Kitchen', price: 2199, gst: 18, stock: 10, barcode: '8901031016007', sold: 51 },
    { id: 'AP8', name: 'Vacuum Cleaner 1200W', category: 'Home', price: 4499, gst: 18, stock: 5, barcode: '8901031016008', sold: 28 },
  ],
  jewellery: [
    { id: 'J1', name: 'Gold Ring — 22K (4g)', category: 'Gold', price: 24999, gst: 3, stock: 6, barcode: '8901031017001', sold: 28 },
    { id: 'J2', name: 'Gold Earrings — Stud (3g)', category: 'Gold', price: 18999, gst: 3, stock: 5, barcode: '8901031017002', sold: 24 },
    { id: 'J3', name: 'Silver Anklet Pair', category: 'Silver', price: 2499, gst: 3, stock: 12, barcode: '8901031017003', sold: 46 },
    { id: 'J4', name: 'Gold Chain — 8g', category: 'Gold', price: 48999, gst: 3, stock: 3, barcode: '8901031017004', sold: 16 },
    { id: 'J5', name: 'Silver Ring', category: 'Silver', price: 1299, gst: 3, stock: 18, barcode: '8901031017005', sold: 52 },
    { id: 'J6', name: 'Imitation Necklace Set', category: 'Imitation', price: 1499, gst: 12, stock: 14, barcode: '8901031017006', sold: 68 },
    { id: 'J7', name: 'Gold Bangle — 6g', category: 'Gold', price: 36999, gst: 3, stock: 4, barcode: '8901031017007', sold: 19 },
    { id: 'J8', name: 'Diamond Pendant', category: 'Diamond', price: 15999, gst: 3, stock: 4, barcode: '8901031017008', sold: 14 },
  ],
  paint: [
    { id: 'PT1', name: 'Emulsion Paint — 4L White', category: 'Wall Paint', price: 1299, gst: 18, stock: 18, barcode: '8901031018001', sold: 72 },
    { id: 'PT2', name: 'Enamel Paint — 1L', category: 'Enamel', price: 349, gst: 18, stock: 26, barcode: '8901031018002', sold: 88 },
    { id: 'PT3', name: 'Primer — 4L', category: 'Primer', price: 699, gst: 18, stock: 21, barcode: '8901031018003', sold: 64 },
    { id: 'PT4', name: 'Paint Brush — 4 inch', category: 'Tools', price: 129, gst: 18, stock: 48, barcode: '8901031018004', sold: 118 },
    { id: 'PT5', name: 'Roller Set', category: 'Tools', price: 249, gst: 18, stock: 29, barcode: '8901031018005', sold: 92 },
    { id: 'PT6', name: 'Wall Putty — 20kg', category: 'Putty', price: 799, gst: 18, stock: 12, barcode: '8901031018006', sold: 54 },
    { id: 'PT7', name: 'Texture Paint — 10L', category: 'Wall Paint', price: 3299, gst: 18, stock: 7, barcode: '8901031018007', sold: 38 },
    { id: 'PT8', name: 'Spray Paint — Black 400ml', category: 'Spray', price: 199, gst: 18, stock: 34, barcode: '8901031018008', sold: 76 },
  ],
  furniture: [
    { id: 'FU1', name: 'Wooden Chair', category: 'Seating', price: 2499, gst: 18, stock: 12, barcode: '8901031019001', sold: 42 },
    { id: 'FU2', name: 'Study Table', category: 'Tables', price: 4999, gst: 18, stock: 7, barcode: '8901031019002', sold: 31 },
    { id: 'FU3', name: 'Bookshelf — 4 Tier', category: 'Storage', price: 5999, gst: 18, stock: 5, barcode: '8901031019003', sold: 26 },
    { id: 'FU4', name: 'Double Bed — Queen', category: 'Beds', price: 18999, gst: 18, stock: 3, barcode: '8901031019004', sold: 14 },
    { id: 'FU5', name: 'Plastic Chair', category: 'Seating', price: 899, gst: 18, stock: 28, barcode: '8901031019005', sold: 88 },
    { id: 'FU6', name: 'Coffee Table', category: 'Tables', price: 3499, gst: 18, stock: 8, barcode: '8901031019006', sold: 36 },
    { id: 'FU7', name: 'Wardrobe — 2 Door', category: 'Storage', price: 12999, gst: 18, stock: 4, barcode: '8901031019007', sold: 21 },
    { id: 'FU8', name: 'Sofa — 3 Seater', category: 'Seating', price: 21999, gst: 18, stock: 3, barcode: '8901031019008', sold: 18 },
  ],
  pet: [
    { id: 'PE1', name: 'Dog Food — Chicken 3kg', category: 'Dog Food', price: 899, gst: 12, stock: 21, barcode: '8901031020001', sold: 88 },
    { id: 'PE2', name: 'Cat Food — Tuna 1.5kg', category: 'Cat Food', price: 649, gst: 12, stock: 18, barcode: '8901031020002', sold: 72 },
    { id: 'PE3', name: 'Pet Shampoo 300ml', category: 'Grooming', price: 299, gst: 18, stock: 26, barcode: '8901031020003', sold: 64 },
    { id: 'PE4', name: 'Dog Leash — 1.5m', category: 'Accessories', price: 349, gst: 18, stock: 24, barcode: '8901031020004', sold: 58 },
    { id: 'PE5', name: 'Chew Toy — Bone', category: 'Toys', price: 199, gst: 12, stock: 38, barcode: '8901031020005', sold: 96 },
    { id: 'PE6', name: 'Bird Seed Mix 1kg', category: 'Bird Food', price: 149, gst: 5, stock: 31, barcode: '8901031020006', sold: 54 },
    { id: 'PE7', name: 'Aquarium Fish Food 100g', category: 'Fish Food', price: 129, gst: 5, stock: 42, barcode: '8901031020007', sold: 68 },
    { id: 'PE8', name: 'Pet Bed — Medium', category: 'Beds', price: 799, gst: 18, stock: 11, barcode: '8901031020008', sold: 38 },
  ],
  book: [
    { id: 'BK1', name: 'Tamil Grammar Guide', category: 'School', price: 249, gst: 0, stock: 34, barcode: '8901031021001', sold: 88 },
    { id: 'BK2', name: 'Maths Workbook — Class 8', category: 'School', price: 199, gst: 0, stock: 42, barcode: '8901031021002', sold: 112 },
    { id: 'BK3', name: 'English Story Book', category: 'Stories', price: 179, gst: 0, stock: 29, barcode: '8901031021003', sold: 76 },
    { id: 'BK4', name: 'General Knowledge Book', category: 'Reference', price: 299, gst: 0, stock: 22, barcode: '8901031021004', sold: 68 },
    { id: 'BK5', name: 'Exam Guide — 10th', category: 'Guides', price: 399, gst: 0, stock: 18, barcode: '8901031021005', sold: 94 },
    { id: 'BK6', name: 'Colouring Book', category: 'Kids', price: 99, gst: 0, stock: 56, barcode: '8901031021006', sold: 142 },
    { id: 'BK7', name: 'Dictionary — Tamil-English', category: 'Reference', price: 449, gst: 0, stock: 15, barcode: '8901031021007', sold: 52 },
    { id: 'BK8', name: 'Notebook — Long 320 Pages', category: 'Notebooks', price: 120, gst: 12, stock: 64, barcode: '8901031021008', sold: 158 },
  ],
  wholesale: [
    { id: 'W1', name: 'Rice Bag — 25kg (Wholesale)', category: 'Grocery', price: 1850, gst: 5, stock: 36, barcode: '8901031022001', sold: 96 },
    { id: 'W2', name: 'Cooking Oil — 5L Tin', category: 'Grocery', price: 675, gst: 5, stock: 28, barcode: '8901031022002', sold: 84 },
    { id: 'W3', name: 'Sugar — 25kg Bag', category: 'Grocery', price: 1050, gst: 5, stock: 31, barcode: '8901031022003', sold: 78 },
    { id: 'W4', name: 'Soap Carton (48 Pcs)', category: 'FMCG', price: 2280, gst: 18, stock: 16, barcode: '8901031022004', sold: 62 },
    { id: 'W5', name: 'Biscuit Carton (24 Packs)', category: 'FMCG', price: 1440, gst: 18, stock: 19, barcode: '8901031022005', sold: 71 },
    { id: 'W6', name: 'Tea Powder — 5kg Bulk', category: 'Beverages', price: 1850, gst: 5, stock: 14, barcode: '8901031022006', sold: 58 },
    { id: 'W7', name: 'Detergent — 10kg Bulk', category: 'Household', price: 1450, gst: 18, stock: 12, barcode: '8901031022007', sold: 54 },
    { id: 'W8', name: 'Milk Powder — 1kg (Pack of 10)', category: 'Dairy', price: 3850, gst: 5, stock: 9, barcode: '8901031022008', sold: 38 },
  ],
};

export const SEED_CUSTOMERS: Record<'supermarket' | 'pharmacy' | 'textile', SeedCustomer[]> = {
  supermarket: [
    {
      id: 'C1',
      name: 'Anitha Ravikumar',
      phone: '+91 98421 45670',
      area: 'Manikarampalayam',
      total: 18420,
      outstanding: 2400,
      limit: 10000,
      history: [
        { date: '12 May 2026', inv: 'INV-2481', amount: 2840, status: 'Paid' },
        { date: '28 Apr 2026', inv: 'INV-2310', amount: 1950, status: 'Paid' },
        { date: '10 Apr 2026', inv: 'INV-2198', amount: 2400, status: 'Credit' },
      ],
    },
    {
      id: 'C2',
      name: 'Karthik Murugan',
      phone: '+91 97865 11234',
      area: 'Gandhipuram',
      total: 12480,
      outstanding: 0,
      limit: 5000,
      history: [
        { date: '14 May 2026', inv: 'INV-2490', amount: 1420, status: 'Paid' },
        { date: '02 May 2026', inv: 'INV-2388', amount: 1890, status: 'Paid' },
      ],
    },
    {
      id: 'C3',
      name: 'Divya Suresh',
      phone: '+91 90031 77890',
      area: 'RS Puram',
      total: 9640,
      outstanding: 1250,
      limit: 8000,
      history: [{ date: '09 May 2026', inv: 'INV-2452', amount: 1250, status: 'Credit' }],
    },
    {
      id: 'C4',
      name: 'Mohammed Rafiq',
      phone: '+91 98430 22110',
      area: 'Town Hall',
      total: 22150,
      outstanding: 5200,
      limit: 15000,
      history: [
        { date: '15 May 2026', inv: 'INV-2498', amount: 3200, status: 'Paid' },
        { date: '01 May 2026', inv: 'INV-2365', amount: 5200, status: 'Credit' },
      ],
    },
    {
      id: 'C5',
      name: 'Priya Lakshmi',
      phone: '+91 94426 88901',
      area: 'Saibaba Colony',
      total: 7820,
      outstanding: 0,
      limit: 5000,
      history: [{ date: '11 May 2026', inv: 'INV-2461', amount: 980, status: 'Paid' }],
    },
  ],
  pharmacy: [
    {
      id: 'PC1',
      name: 'Ramesh Babu',
      phone: '+91 98421 99110',
      area: 'Peelamedu',
      total: 8920,
      outstanding: 850,
      limit: 6000,
      history: [
        { date: '15 May 2026', inv: 'INV-8812', amount: 640, status: 'Paid' },
        { date: '03 May 2026', inv: 'INV-8690', amount: 850, status: 'Credit' },
      ],
    },
    {
      id: 'PC2',
      name: 'Saraswathi Amma',
      phone: '+91 94433 44550',
      area: 'Vadavalli',
      total: 12400,
      outstanding: 0,
      limit: 5000,
      history: [{ date: '14 May 2026', inv: 'INV-8801', amount: 1120, status: 'Paid' }],
    },
    {
      id: 'PC3',
      name: 'Vignesh Kumar',
      phone: '+91 97890 22330',
      area: 'Singanalur',
      total: 5420,
      outstanding: 420,
      limit: 4000,
      history: [{ date: '12 May 2026', inv: 'INV-8778', amount: 420, status: 'Credit' }],
    },
  ],
  textile: [
    {
      id: 'TC1',
      name: 'Meenakshi Devi',
      phone: '+91 98422 77881',
      area: 'Race Course',
      total: 28400,
      outstanding: 3400,
      limit: 20000,
      history: [
        { date: '13 May 2026', inv: 'INV-5512', amount: 4890, status: 'Paid' },
        { date: '28 Apr 2026', inv: 'INV-5380', amount: 3400, status: 'Credit' },
      ],
    },
    {
      id: 'TC2',
      name: 'Arjun Prakash',
      phone: '+91 97911 33445',
      area: 'Gandhipuram',
      total: 15200,
      outstanding: 0,
      limit: 10000,
      history: [{ date: '10 May 2026', inv: 'INV-5490', amount: 3650, status: 'Paid' }],
    },
    {
      id: 'TC3',
      name: 'Nithya Rajan',
      phone: '+91 90032 66778',
      area: 'Kovaipudur',
      total: 19800,
      outstanding: 1800,
      limit: 15000,
      history: [
        { date: '08 May 2026', inv: 'INV-5451', amount: 5200, status: 'Paid' },
        { date: '20 Apr 2026', inv: 'INV-5310', amount: 1800, status: 'Credit' },
      ],
    },
  ],
};

export const SEED_KPIS: Record<'supermarket' | 'pharmacy' | 'textile', SeedKpi> = {
  supermarket: {
    name: 'FreshMart Supermarket',
    tag: 'Supermarket • Coimbatore',
    today: 48250,
    monthly: 842600,
    revenue: 2418900,
    totalProducts: 1248,
    totalCustomers: 864,
    pending: 62400,
    series: [31200, 38500, 29800, 44200, 39600, 46800, 48250],
    gstin: COMPANY_GSTIN,
  },
  pharmacy: {
    name: 'MediCare Pharmacy',
    tag: 'Pharmacy • Coimbatore',
    today: 28640,
    monthly: 612400,
    revenue: 1845200,
    totalProducts: 842,
    totalCustomers: 512,
    pending: 28400,
    series: [19800, 22400, 20100, 26800, 24300, 27500, 28640],
    gstin: COMPANY_GSTIN,
  },
  textile: {
    name: 'StyleNest Fancy Store',
    tag: 'Textile / Fancy Store • Coimbatore',
    today: 36580,
    monthly: 724800,
    revenue: 1987500,
    totalProducts: 968,
    totalCustomers: 642,
    pending: 41800,
    series: [24800, 29200, 27400, 33800, 31200, 34900, 36580],
    gstin: COMPANY_GSTIN,
  },
};

export const SEED_CLIENTS: SeedClient[] = [
  { id: 'CL1', business: 'FreshMart Supermarket', owner: 'Anitha R.', type: 'Supermarket', domain: 'freshmart.shopiq.in', login: 'freshmart', status: 'Active' },
  { id: 'CL2', business: 'MediCare Pharmacy', owner: 'Ramesh B.', type: 'Pharmacy', domain: 'medicare.shopiq.in', login: 'medicare', status: 'Active' },
  { id: 'CL3', business: 'StyleNest Fancy Store', owner: 'Meenakshi D.', type: 'Textile', domain: 'stylenest.shopiq.in', login: 'stylenest', status: 'Active' },
  { id: 'CL4', business: 'Annapurna Restaurant', owner: 'Karthik M.', type: 'Restaurant', domain: 'annapurna.shopiq.in', login: 'annapurna', status: 'Trial' },
  { id: 'CL5', business: 'Sri Hardware Point', owner: 'Suresh K.', type: 'Hardware', domain: 'srihardware.shopiq.in', login: 'srihardware', status: 'Inactive' },
];

export const formatINR = (amount: number): string =>
  '₹' + Math.round(amount).toLocaleString('en-IN');

export const formatShortDate = (): string =>
  new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

export const formatIsoDate = (): string => new Date().toISOString().slice(0, 10);

export function numberToWordsINR(num: number): string {
  const ones = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
    'Seventeen', 'Eighteen', 'Nineteen',
  ];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const twoDigits = (n: number) =>
    n < 20 ? ones[n] : tens[Math.floor(n / 10)] + (n % 10 ? ' ' + ones[n % 10] : '');
  const threeDigits = (n: number) => {
    const h = Math.floor(n / 100);
    const rem = n % 100;
    return (h ? ones[h] + ' Hundred' : '') + (h && rem ? ' ' : '') + (rem ? twoDigits(rem) : '');
  };
  if (num === 0) return 'Zero';
  let out = '';
  const lakhs = Math.floor(num / 100000);
  if (lakhs) out += threeDigits(lakhs) + ' Lakh ';
  const thousands = Math.floor((num % 100000) / 1000);
  if (thousands) out += threeDigits(thousands) + ' Thousand ';
  const rest = num % 1000;
  if (rest) out += threeDigits(rest);
  return out.trim();
}
