import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
  AdminRestaurantSummary,
  ColorThemeId,
  CustomerOrder,
  DishCategory,
  EventDiscount,
  Language,
  MenuItem,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  PlatformSubscriptionConfig,
  RestaurantConfig,
  RestaurantSubscription,
  SubscriptionPaymentRecord,
  TableQR,
  ThemeMode,
} from '../types.ts';

export interface OwnerAccount {
  id: string;
  restaurantId: string;
  ownerName: string;
  contact: string; // normalized lowercase email or digits phone
  contactDisplay: string;
  passwordHash: string | null; // scrypt salt:hash
  createdAt: string;
}

interface OtpRecord {
  contact: string;
  otpHash: string;
  expiresAt: number;
}

interface DatabaseSchema {
  adminPasswordHash: string | null;
  platformPricing: PlatformSubscriptionConfig;
  owners: OwnerAccount[];
  restaurants: RestaurantConfig[];
  orders: CustomerOrder[];
  subscriptionPayments: SubscriptionPaymentRecord[];
  activePublicRestaurantId: string;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'srgo-db.json');

const SEED_RESTAURANT_ID = 'rest_srgo_default';

const DEFAULT_PLATFORM_PRICING: PlatformSubscriptionConfig = {
  basePrice: 50,
  billingCycle: 'monthly',
  payeeName: 'SRGO App Owner',
  payeeUpiId: 'srgo.owner@upi',
  festivalDiscountActive: true,
  festivalTitle: 'Festival Welcome Offer',
  festivalTitleHi: 'फेस्टिवल वेलकम ऑफर',
  festivalDiscountType: 'flat',
  festivalDiscountValue: 20,
  planFeatures:
    'Digital Photo Menu, Table 1-2-3+ QR Ordering, Online & Cash Bill Settlement, Event Discounts',
  planFeaturesHi:
    'फोटो मेन्यू डैशबोर्ड, टेबल 1-2-3+ क्यूआर ऑर्डरिंग, ऑनलाइन व कैश बिल पेमेंट, इवेंट डिस्काउंट',
};

const DEFAULT_EVENTS: EventDiscount[] = [
  {
    id: 'evt_weekend',
    title: 'Weekend Culinary Gala',
    titleHi: 'वीकेंड कुलिनरी उत्सव',
    discountType: 'percent',
    discountValue: 15,
    minOrder: 400,
    description: '15% instant off on orders ₹400 or above during special dining hours.',
    descriptionHi: '₹400 या उससे अधिक के ऑर्डर पर तुरंत 15% की छूट।',
    validUntil: '2026-12-31',
    active: true,
  },
  {
    id: 'evt_festive',
    title: 'New Season Welcome Offer',
    titleHi: 'नया सीज़न वेलकम ऑफर',
    discountType: 'flat',
    discountValue: 50,
    minOrder: 250,
    description: 'Flat ₹50 off on table orders above ₹250.',
    descriptionHi: '₹250 से ऊपर के टेबल ऑर्डर पर सीधे ₹50 की छूट।',
    validUntil: '2026-12-31',
    active: false,
  },
];

const DEFAULT_MENU: MenuItem[] = [
  {
    id: 'dish_butter_chicken',
    name: 'Charcoal Butter Chicken',
    nameHi: 'चारकोल बटर चिकन',
    price: 360,
    category: 'main_course',
    image: '/src/assets/images/srgo_butter_chicken_1796402318448.jpg',
    description: 'Slow-simmered velvety tomato makhani gravy with smoky tandoor chicken and garlic naan.',
    descriptionHi: 'धीमी आंच पर पकी मखनी ग्रेवी, तंदूरी चिकन और बटर गार्लिक नान के साथ।',
    isVeg: false,
    available: true,
  },
  {
    id: 'dish_paneer_tikka',
    name: 'Smoky Paneer Tikka',
    nameHi: 'स्मोकी पनीर टिक्का',
    price: 290,
    category: 'starters',
    image: '/src/assets/images/srgo_paneer_tikka_1796402318258.jpg',
    description: 'Cottage cheese cubes marinated in hung curd and Kashmiri spices, served with mint chutney.',
    descriptionHi: 'दही और कश्मीरी मसालों में मैरिनेट किया तंदूरी पनीर और पुदीना चटनी।',
    isVeg: true,
    available: true,
  },
  {
    id: 'dish_biryani_pot',
    name: 'Saffron Clay-Pot Biryani',
    nameHi: 'केसर हांडी दम बिरयानी',
    price: 340,
    category: 'breads_rice',
    image: '/src/assets/images/srgo_biryani_pot_1796402318633.jpg',
    description: 'Long-grain basmati slow-cooked under dough seal with saffron, fried shallots, and cucumber raita.',
    descriptionHi: 'केसर, भुने काजू और सुगंधित बासमती चावल से बनी दम बिरयानी और रायता।',
    isVeg: true,
    available: true,
  },
  {
    id: 'dish_masala_dosa',
    name: 'Crisp Ghee Masala Dosa',
    nameHi: 'क्रिस्प घी मसाला डोसा',
    price: 210,
    category: 'starters',
    image: '/src/assets/images/srgo_masala_dosa_1796402318872.jpg',
    description: 'Golden roasted lentil crepe filled with tempered potato masala, coconut chutney, and sambar.',
    descriptionHi: 'सुनहरा कुरकुरा घी डोसा, मसाला आलू, नारियल चटनी और गरमा-गरम सांभर।',
    isVeg: true,
    available: true,
  },
  {
    id: 'dish_mango_lassi',
    name: 'Alphonso Saffron Lassi',
    nameHi: 'अल्फांसो केसर लस्सी',
    price: 140,
    category: 'beverages',
    image: '/src/assets/images/srgo_mango_lassi_1796402319939.jpg',
    description: 'Chilled churned yogurt blended with ripe Alphonso mango pulp, saffron threads, and pistachios.',
    descriptionHi: 'ताजे आम, केसर और पिस्ता से सजी ठंडी और मलाईदार लस्सी।',
    isVeg: true,
    available: true,
  },
  {
    id: 'dish_gulab_jamun',
    name: 'Warm Rose Gulab Jamun',
    nameHi: 'गुलाब जामुन केसर सिरप',
    price: 130,
    category: 'desserts',
    image: '/src/assets/images/srgo_gulab_jamun_1796402318417.jpg',
    description: 'Soft khoya dumplings steeped in warm cardamom rose syrup topped with slivered pistachios.',
    descriptionHi: 'इलायची और गुलाब की चाशनी में डूबे नरम गरमा-गरम गुलाब जामुन।',
    isVeg: true,
    available: true,
  },
];

const DEFAULT_TABLES: TableQR[] = [
  { id: 'tbl_1', number: 1, label: 'Table 1', seats: 4, active: true },
  { id: 'tbl_2', number: 2, label: 'Table 2', seats: 4, active: true },
  { id: 'tbl_3', number: 3, label: 'Table 3', seats: 6, active: true },
];

function createDefaultSubscription(active = false): RestaurantSubscription {
  return {
    active,
    hasUsedFirstDiscount: active,
    paidAmount: active ? 50 : 0,
    discountApplied: 0,
    festivalAppliedTitle: null,
    paymentRef: active ? 'SRGO-SUB-DEMO' : null,
    activatedAt: active ? new Date().toISOString() : null,
    expiresAt: active
      ? new Date(Date.now() + 30 * 24 * 60 * 60_000).toISOString()
      : null,
  };
}

function createDefaultRestaurant(
  id: string,
  name: string,
  ownerName: string,
  contact: string,
  subscriptionActive = false,
  upiId = '',
  location = ''
): RestaurantConfig {
  return {
    id,
    name,
    ownerName,
    contact,
    upiId,
    location,
    language: 'en',
    themeMode: 'light',
    colorTheme: 'saffron',
    subscription: createDefaultSubscription(subscriptionActive),
    events: structuredClone(DEFAULT_EVENTS),
    menu: structuredClone(DEFAULT_MENU),
    tables: structuredClone(DEFAULT_TABLES),
  };
}

function createInitialDb(): DatabaseSchema {
  const defaultRestaurant = createDefaultRestaurant(
    SEED_RESTAURANT_ID,
    'SRGO Spice Kitchen',
    'Aarav Sharma',
    'owner@srgo.app',
    false,
    'spicekitchen@upi',
    'Connaught Place, New Delhi'
  );
  const demoOwner: OwnerAccount = {
    id: 'own_demo',
    restaurantId: SEED_RESTAURANT_ID,
    ownerName: 'Aarav Sharma',
    contact: 'owner@srgo.app',
    contactDisplay: 'owner@srgo.app',
    passwordHash: null, // OTP-first demo account; must activate subscription before dashboard unlocks
    createdAt: new Date().toISOString(),
  };
  return {
    adminPasswordHash: null,
    platformPricing: structuredClone(DEFAULT_PLATFORM_PRICING),
    owners: [demoOwner],
    restaurants: [defaultRestaurant],
    orders: [
      {
        id: 'ORD-1041',
        restaurantId: SEED_RESTAURANT_ID,
        tableNumber: 1,
        tableLabel: 'Table 1',
        customerName: 'Rohan Verma',
        customerPhone: '9811223344',
        eventTitle: 'Weekend Culinary Gala',
        items: [
          {
            dishId: 'dish_butter_chicken',
            name: 'Charcoal Butter Chicken',
            nameHi: 'चारकोल बटर चिकन',
            price: 360,
            qty: 1,
          },
          {
            dishId: 'dish_mango_lassi',
            name: 'Alphonso Saffron Lassi',
            nameHi: 'अल्फांसो केसर लस्सी',
            price: 140,
            qty: 2,
          },
        ],
        subtotal: 640,
        discountAmount: 115,
        total: 525,
        status: 'preparing',
        paymentMethod: 'cash_at_table',
        paymentStatus: 'cash_requested',
        paymentRef: null,
        createdAt: new Date(Date.now() - 8 * 60_000).toISOString(),
      },
    ],
    subscriptionPayments: [],
    activePublicRestaurantId: SEED_RESTAURANT_ID,
  };
}

let dbCache: DatabaseSchema | null = null;
const otpStore = new Map<string, OtpRecord>();

function ensureDb(): DatabaseSchema {
  if (dbCache) return dbCache;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as DatabaseSchema;
      if (parsed && Array.isArray(parsed.restaurants) && Array.isArray(parsed.owners)) {
        if (!parsed.platformPricing) {
          parsed.platformPricing = structuredClone(DEFAULT_PLATFORM_PRICING);
        } else {
          if (!parsed.platformPricing.payeeName) {
            parsed.platformPricing.payeeName = DEFAULT_PLATFORM_PRICING.payeeName;
          }
          if (!parsed.platformPricing.payeeUpiId) {
            parsed.platformPricing.payeeUpiId = DEFAULT_PLATFORM_PRICING.payeeUpiId;
          }
        }
        if (parsed.adminPasswordHash === undefined) {
          parsed.adminPasswordHash = null;
        }
        if (!Array.isArray(parsed.subscriptionPayments)) {
          parsed.subscriptionPayments = [];
        }
        parsed.restaurants = parsed.restaurants.map((r) => ({
          ...r,
          upiId:
            typeof r.upiId === 'string'
              ? r.upiId
              : r.id === SEED_RESTAURANT_ID
              ? 'spicekitchen@upi'
              : '',
          location:
            typeof r.location === 'string'
              ? r.location
              : r.id === SEED_RESTAURANT_ID
              ? 'Connaught Place, New Delhi'
              : '',
          subscription: r.subscription || createDefaultSubscription(false),
        }));
        parsed.orders = (parsed.orders || []).map((o) => ({
          ...o,
          paymentMethod: o.paymentMethod || 'unpaid',
          paymentStatus:
            o.paymentStatus || (o.status === 'paid' ? 'cash_collected' : 'unpaid'),
          paymentRef: o.paymentRef ?? null,
        }));
        dbCache = parsed;
        return dbCache;
      }
    }
  } catch {
    // Fall back to fresh seed on parse/read failure
  }
  dbCache = createInitialDb();
  persistDb(dbCache);
  return dbCache;
}

function persistDb(db: DatabaseSchema): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tmpFile, DB_FILE);
}

export function normalizeContact(raw: string): string {
  const trimmed = raw.trim().toLowerCase();
  if (trimmed.includes('@')) return trimmed;
  return trimmed.replace(/[\s\-()+]/g, '');
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function isValidImageUrl(url: string): boolean {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/src/assets/')) return true;
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return trimmed.length <= 1_800_000; // ~1.3MB max encoded image
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function registerOwner(params: {
  restaurantName: string;
  ownerName: string;
  contact: string;
  password: string;
  upiId?: string;
  location?: string;
}): { ok: true; owner: OwnerAccount; restaurant: RestaurantConfig } | { ok: false; error: string } {
  const db = ensureDb();
  const normalized = normalizeContact(params.contact);
  if (!normalized || normalized.length < 4) {
    return { ok: false, error: 'Please enter a valid email or mobile number.' };
  }
  if (db.owners.some((o) => o.contact === normalized)) {
    return { ok: false, error: 'An account with this email or mobile already exists.' };
  }
  const restId = `rest_${crypto.randomBytes(6).toString('hex')}`;
  const ownerId = `own_${crypto.randomBytes(6).toString('hex')}`;
  const restaurant = createDefaultRestaurant(
    restId,
    params.restaurantName.trim().slice(0, 80),
    params.ownerName.trim().slice(0, 60),
    params.contact.trim().slice(0, 80),
    false,
    typeof params.upiId === 'string' ? params.upiId.trim().slice(0, 80) : '',
    typeof params.location === 'string' ? params.location.trim().slice(0, 140) : ''
  );
  const owner: OwnerAccount = {
    id: ownerId,
    restaurantId: restId,
    ownerName: params.ownerName.trim().slice(0, 60),
    contact: normalized,
    contactDisplay: params.contact.trim().slice(0, 80),
    passwordHash: hashPassword(params.password),
    createdAt: new Date().toISOString(),
  };
  db.restaurants.push(restaurant);
  db.owners.push(owner);
  db.activePublicRestaurantId = restId;
  persistDb(db);
  return { ok: true, owner, restaurant };
}

export function loginWithPassword(
  contactInput: string,
  password: string
): { ok: true; owner: OwnerAccount; restaurant: RestaurantConfig } | { ok: false; error: string } {
  const db = ensureDb();
  const normalized = normalizeContact(contactInput);
  const owner = db.owners.find((o) => o.contact === normalized);
  if (!owner || !owner.passwordHash) {
    return { ok: false, error: 'Invalid credentials or account uses OTP sign-in.' };
  }
  if (!verifyPassword(password, owner.passwordHash)) {
    return { ok: false, error: 'Incorrect password. Please try again or use OTP login.' };
  }
  const restaurant = db.restaurants.find((r) => r.id === owner.restaurantId);
  if (!restaurant) {
    return { ok: false, error: 'Restaurant profile not found.' };
  }
  db.activePublicRestaurantId = restaurant.id;
  persistDb(db);
  return { ok: true, owner, restaurant };
}

export function createOtpForContact(
  contactInput: string
): { ok: true; otp: string; isNewDemoReady: boolean } | { ok: false; error: string } {
  const db = ensureDb();
  const normalized = normalizeContact(contactInput);
  if (!normalized || normalized.length < 4) {
    return { ok: false, error: 'Enter a valid mobile number or email address.' };
  }
  const owner = db.owners.find((o) => o.contact === normalized);
  if (!owner) {
    return { ok: false, error: 'No owner account found for this contact. Please register first.' };
  }
  const otp = String(crypto.randomInt(100000, 1000000));
  const otpHash = crypto.createHash('sha256').update(`${normalized}:${otp}`).digest('hex');
  otpStore.set(normalized, {
    contact: normalized,
    otpHash,
    expiresAt: Date.now() + 5 * 60_000,
  });
  return { ok: true, otp, isNewDemoReady: true };
}

export function verifyOtpForContact(
  contactInput: string,
  otpInput: string
): { ok: true; owner: OwnerAccount; restaurant: RestaurantConfig } | { ok: false; error: string } {
  const db = ensureDb();
  const normalized = normalizeContact(contactInput);
  const rec = otpStore.get(normalized);
  if (!rec) {
    return { ok: false, error: 'Please request an OTP first.' };
  }
  if (Date.now() > rec.expiresAt) {
    otpStore.delete(normalized);
    return { ok: false, error: 'OTP expired. Request a new code.' };
  }
  const cleanOtp = otpInput.trim();
  const candidateHash = crypto.createHash('sha256').update(`${normalized}:${cleanOtp}`).digest('hex');
  if (!crypto.timingSafeEqual(Buffer.from(candidateHash), Buffer.from(rec.otpHash))) {
    return { ok: false, error: 'Incorrect OTP code.' };
  }
  otpStore.delete(normalized);
  const owner = db.owners.find((o) => o.contact === normalized);
  if (!owner) {
    return { ok: false, error: 'Account not found.' };
  }
  const restaurant = db.restaurants.find((r) => r.id === owner.restaurantId);
  if (!restaurant) {
    return { ok: false, error: 'Restaurant profile not found.' };
  }
  db.activePublicRestaurantId = restaurant.id;
  persistDb(db);
  return { ok: true, owner, restaurant };
}

export function getOwnerAndRestaurant(ownerId: string): {
  owner: OwnerAccount;
  restaurant: RestaurantConfig;
} | null {
  const db = ensureDb();
  const owner = db.owners.find((o) => o.id === ownerId);
  if (!owner) return null;
  const restaurant = db.restaurants.find((r) => r.id === owner.restaurantId);
  if (!restaurant) return null;
  return { owner, restaurant };
}

export function getPublicRestaurant(restaurantId?: string): RestaurantConfig {
  const db = ensureDb();
  const targetId = restaurantId || db.activePublicRestaurantId || SEED_RESTAURANT_ID;
  return (
    db.restaurants.find((r) => r.id === targetId) ||
    db.restaurants[0]
  );
}

export function updateRestaurantSettings(
  restaurantId: string,
  patch: Partial<{
    name: string;
    ownerName: string;
    upiId: string;
    location: string;
    language: Language;
    themeMode: ThemeMode;
    colorTheme: ColorThemeId;
  }>
): RestaurantConfig | null {
  const db = ensureDb();
  const rest = db.restaurants.find((r) => r.id === restaurantId);
  if (!rest) return null;
  if (typeof patch.name === 'string' && patch.name.trim()) {
    rest.name = patch.name.trim().slice(0, 80);
  }
  if (typeof patch.ownerName === 'string' && patch.ownerName.trim()) {
    const cleanOwner = patch.ownerName.trim().slice(0, 60);
    rest.ownerName = cleanOwner;
    const owner = db.owners.find((o) => o.restaurantId === restaurantId);
    if (owner) {
      owner.ownerName = cleanOwner;
    }
  }
  if (typeof patch.upiId === 'string') {
    rest.upiId = patch.upiId.trim().slice(0, 80);
  }
  if (typeof patch.location === 'string') {
    rest.location = patch.location.trim().slice(0, 140);
  }
  if (patch.language === 'en' || patch.language === 'hi') {
    rest.language = patch.language;
  }
  if (patch.themeMode === 'light' || patch.themeMode === 'dark') {
    rest.themeMode = patch.themeMode;
  }
  if (
    patch.colorTheme === 'saffron' ||
    patch.colorTheme === 'emerald' ||
    patch.colorTheme === 'crimson' ||
    patch.colorTheme === 'indigo'
  ) {
    rest.colorTheme = patch.colorTheme;
  }
  persistDb(db);
  return rest;
}

export function updateEvents(
  restaurantId: string,
  events: EventDiscount[]
): RestaurantConfig | null {
  const db = ensureDb();
  const rest = db.restaurants.find((r) => r.id === restaurantId);
  if (!rest) return null;
  rest.events = events.slice(0, 12).map((e) => ({
    id: String(e.id || `evt_${crypto.randomBytes(4).toString('hex')}`).slice(0, 40),
    title: String(e.title || 'Event Offer').trim().slice(0, 80),
    titleHi: String(e.titleHi || e.title || 'इवेंट ऑफर').trim().slice(0, 80),
    discountType: e.discountType === 'flat' ? 'flat' : 'percent',
    discountValue: Math.max(
      0,
      Math.min(e.discountType === 'flat' ? 50000 : 90, Math.round(Number(e.discountValue) || 0))
    ),
    minOrder: Math.max(0, Math.min(100000, Math.round(Number(e.minOrder) || 0))),
    description: String(e.description || '').trim().slice(0, 200),
    descriptionHi: String(e.descriptionHi || e.description || '').trim().slice(0, 200),
    validUntil: String(e.validUntil || '2026-12-31').slice(0, 20),
    active: Boolean(e.active),
  }));
  persistDb(db);
  return rest;
}

const VALID_CATEGORIES = new Set<DishCategory>([
  'starters',
  'main_course',
  'breads_rice',
  'beverages',
  'desserts',
]);

export function upsertMenuItem(
  restaurantId: string,
  item: Omit<MenuItem, 'id'> & { id?: string }
): { ok: true; restaurant: RestaurantConfig } | { ok: false; error: string } {
  const db = ensureDb();
  const rest = db.restaurants.find((r) => r.id === restaurantId);
  if (!rest) return { ok: false, error: 'Restaurant not found.' };

  const image = isValidImageUrl(item.image)
    ? item.image.trim()
    : '/src/assets/images/srgo_butter_chicken_1796402318448.jpg';

  const clean: MenuItem = {
    id: item.id ? String(item.id).slice(0, 40) : `dish_${crypto.randomBytes(5).toString('hex')}`,
    name: String(item.name || '').trim().slice(0, 80),
    nameHi: String(item.nameHi || item.name || '').trim().slice(0, 80),
    price: Math.max(1, Math.min(100000, Math.round(Number(item.price) || 0))),
    category: VALID_CATEGORIES.has(item.category) ? item.category : 'main_course',
    image,
    description: String(item.description || '').trim().slice(0, 240),
    descriptionHi: String(item.descriptionHi || item.description || '').trim().slice(0, 240),
    isVeg: Boolean(item.isVeg),
    available: item.available !== false,
  };

  if (!clean.name) {
    return { ok: false, error: 'Dish name is required.' };
  }

  const idx = rest.menu.findIndex((m) => m.id === clean.id);
  if (idx >= 0) {
    rest.menu[idx] = clean;
  } else {
    rest.menu.unshift(clean);
  }
  persistDb(db);
  return { ok: true, restaurant: rest };
}

export function deleteMenuItem(restaurantId: string, itemId: string): RestaurantConfig | null {
  const db = ensureDb();
  const rest = db.restaurants.find((r) => r.id === restaurantId);
  if (!rest) return null;
  rest.menu = rest.menu.filter((m) => m.id !== itemId);
  persistDb(db);
  return rest;
}

export function createTableQR(
  restaurantId: string,
  params: { number?: number; label?: string; seats?: number }
): { ok: true; restaurant: RestaurantConfig; table: TableQR } | { ok: false; error: string } {
  const db = ensureDb();
  const rest = db.restaurants.find((r) => r.id === restaurantId);
  if (!rest) return { ok: false, error: 'Restaurant not found.' };

  const maxNum = rest.tables.reduce((max, t) => Math.max(max, t.number), 0);
  const number =
    typeof params.number === 'number' && params.number > 0
      ? Math.round(params.number)
      : maxNum + 1;

  if (rest.tables.some((t) => t.number === number)) {
    return { ok: false, error: `Table ${number} already exists.` };
  }

  const table: TableQR = {
    id: `tbl_${crypto.randomBytes(4).toString('hex')}`,
    number,
    label: (params.label && params.label.trim().slice(0, 32)) || `Table ${number}`,
    seats: Math.max(1, Math.min(24, Math.round(Number(params.seats) || 4))),
    active: true,
  };
  rest.tables.push(table);
  rest.tables.sort((a, b) => a.number - b.number);
  persistDb(db);
  return { ok: true, restaurant: rest, table };
}

export function deleteTableQR(restaurantId: string, tableId: string): RestaurantConfig | null {
  const db = ensureDb();
  const rest = db.restaurants.find((r) => r.id === restaurantId);
  if (!rest) return null;
  rest.tables = rest.tables.filter((t) => t.id !== tableId);
  persistDb(db);
  return rest;
}

export function createCustomerOrder(params: {
  restaurantId?: string;
  tableNumber: number;
  customerName: string;
  customerPhone: string;
  paymentMethod?: PaymentMethod;
  items: Array<{ dishId: string; qty: number }>;
}): { ok: true; order: CustomerOrder } | { ok: false; error: string } {
  const db = ensureDb();
  const rest = getPublicRestaurant(params.restaurantId);
  if (!rest) return { ok: false, error: 'Restaurant not found.' };

  const table = rest.tables.find((t) => t.number === Number(params.tableNumber));
  const tableNumber = table ? table.number : Math.max(1, Math.round(Number(params.tableNumber) || 1));
  const tableLabel = table ? table.label : `Table ${tableNumber}`;

  const verifiedItems = [];
  let subtotal = 0;

  for (const entry of params.items) {
    const dish = rest.menu.find((m) => m.id === entry.dishId && m.available);
    if (!dish) continue;
    const qty = Math.max(1, Math.min(50, Math.round(Number(entry.qty) || 1)));
    verifiedItems.push({
      dishId: dish.id,
      name: dish.name,
      nameHi: dish.nameHi,
      price: dish.price,
      qty,
    });
    subtotal += dish.price * qty;
  }

  if (verifiedItems.length === 0) {
    return { ok: false, error: 'Please select at least one available dish.' };
  }

  // Server-calculated best active event discount
  let eventDiscount = 0;
  let eventTitle: string | null = null;
  for (const ev of rest.events) {
    if (!ev.active || subtotal < ev.minOrder) continue;
    const val =
      ev.discountType === 'percent'
        ? Math.round((subtotal * ev.discountValue) / 100)
        : ev.discountValue;
    if (val > eventDiscount) {
      eventDiscount = val;
      eventTitle = ev.title;
    }
  }

  const discountAmount = Math.min(subtotal, eventDiscount);
  const total = Math.max(0, subtotal - discountAmount);

  const method: PaymentMethod =
    params.paymentMethod === 'online' || params.paymentMethod === 'cash_at_table'
      ? params.paymentMethod
      : 'unpaid';
  const paymentStatus: PaymentStatus =
    method === 'online'
      ? 'paid_online'
      : method === 'cash_at_table'
      ? 'cash_requested'
      : 'unpaid';
  const paymentRef =
    method === 'online' ? `SRGO-UPI-${crypto.randomBytes(3).toString('hex').toUpperCase()}` : null;

  const nowIso = new Date().toISOString();
  const order: CustomerOrder = {
    id: `ORD-${1042 + db.orders.length}`,
    restaurantId: rest.id,
    tableNumber,
    tableLabel,
    customerName: String(params.customerName || 'Guest').trim().slice(0, 60) || 'Guest',
    customerPhone: String(params.customerPhone || '').trim().slice(0, 20),
    eventTitle,
    items: verifiedItems,
    subtotal,
    discountAmount,
    total,
    status: 'pending',
    paymentMethod: method,
    paymentStatus,
    paymentRef,
    paidAt: method === 'online' ? nowIso : null,
    createdAt: nowIso,
  };

  db.orders.unshift(order);
  persistDb(db);
  return { ok: true, order };
}

export function getPublicTableOrders(
  restaurantId: string | undefined,
  tableNumber: number
): CustomerOrder[] {
  const db = ensureDb();
  const rest = getPublicRestaurant(restaurantId);
  return db.orders.filter(
    (o) =>
      o.restaurantId === rest.id &&
      o.tableNumber === Number(tableNumber) &&
      o.paymentStatus !== 'paid_online' &&
      o.paymentStatus !== 'cash_collected'
  );
}

export function payPublicTableBill(params: {
  restaurantId?: string;
  tableNumber: number;
  paymentMethod: 'online' | 'cash_at_table';
}): { ok: true; orders: CustomerOrder[]; totalAmount: number; paymentRef: string | null } | { ok: false; error: string } {
  const db = ensureDb();
  const rest = getPublicRestaurant(params.restaurantId);
  const targetOrders = db.orders.filter(
    (o) =>
      o.restaurantId === rest.id &&
      o.tableNumber === Number(params.tableNumber) &&
      o.paymentStatus !== 'paid_online' &&
      o.paymentStatus !== 'cash_collected'
  );
  if (targetOrders.length === 0) {
    return { ok: false, error: 'No pending bill found for this table.' };
  }
  const paymentRef =
    params.paymentMethod === 'online'
      ? `SRGO-UPI-${crypto.randomBytes(3).toString('hex').toUpperCase()}`
      : null;

  let totalAmount = 0;
  const nowIso = new Date().toISOString();
  for (const ord of targetOrders) {
    totalAmount += ord.total;
    ord.paymentMethod = params.paymentMethod;
    ord.paymentStatus =
      params.paymentMethod === 'online' ? 'paid_online' : 'cash_requested';
    if (paymentRef) {
      ord.paymentRef = paymentRef;
    }
    if (params.paymentMethod === 'online') {
      ord.paidAt = nowIso;
      if (ord.status === 'served') {
        ord.status = 'paid';
      }
    }
  }
  persistDb(db);
  return { ok: true, orders: targetOrders, totalAmount, paymentRef };
}

export function getOrdersForRestaurant(restaurantId: string): CustomerOrder[] {
  const db = ensureDb();
  return db.orders.filter((o) => o.restaurantId === restaurantId);
}

export function updateOrderStatus(
  restaurantId: string,
  orderId: string,
  status: OrderStatus
): CustomerOrder | null {
  const db = ensureDb();
  const order = db.orders.find((o) => o.id === orderId && o.restaurantId === restaurantId);
  if (!order) return null;
  if (status === 'pending' || status === 'preparing' || status === 'served' || status === 'paid') {
    order.status = status;
    if (status === 'paid' && order.paymentStatus === 'cash_requested') {
      order.paymentStatus = 'cash_collected';
      order.paidAt = new Date().toISOString();
      if (!order.paymentRef) {
        order.paymentRef = `SRGO-CASH-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      }
    }
    persistDb(db);
  }
  return order;
}

export function updateOrderPaymentStatus(
  restaurantId: string,
  orderId: string,
  paymentStatus: PaymentStatus
): CustomerOrder | null {
  const db = ensureDb();
  const order = db.orders.find((o) => o.id === orderId && o.restaurantId === restaurantId);
  if (!order) return null;
  if (
    paymentStatus === 'unpaid' ||
    paymentStatus === 'paid_online' ||
    paymentStatus === 'cash_requested' ||
    paymentStatus === 'cash_collected'
  ) {
    order.paymentStatus = paymentStatus;
    if (paymentStatus === 'cash_collected') {
      order.paymentMethod = 'cash_at_table';
      order.status = 'paid';
      order.paidAt = new Date().toISOString();
      if (!order.paymentRef) {
        order.paymentRef = `SRGO-CASH-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      }
    } else if (paymentStatus === 'paid_online') {
      order.paymentMethod = 'online';
      order.status = 'paid';
      order.paidAt = new Date().toISOString();
      if (!order.paymentRef) {
        order.paymentRef = `SRGO-UPI-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      }
    }
    persistDb(db);
  }
  return order;
}

export function getPlatformPricing(): PlatformSubscriptionConfig {
  const db = ensureDb();
  return db.platformPricing;
}

export function updatePlatformPricing(
  patch: Partial<PlatformSubscriptionConfig>
): PlatformSubscriptionConfig {
  const db = ensureDb();
  const curr = db.platformPricing;
  db.platformPricing = {
    basePrice:
      typeof patch.basePrice === 'number'
        ? Math.max(0, Math.min(100000, Math.round(patch.basePrice)))
        : curr.basePrice,
    billingCycle:
      patch.billingCycle === 'yearly'
        ? 'yearly'
        : patch.billingCycle === 'monthly'
        ? 'monthly'
        : curr.billingCycle,
    payeeName:
      typeof patch.payeeName === 'string' && patch.payeeName.trim()
        ? patch.payeeName.trim().slice(0, 60)
        : curr.payeeName,
    payeeUpiId:
      typeof patch.payeeUpiId === 'string' && patch.payeeUpiId.trim()
        ? patch.payeeUpiId.trim().slice(0, 80)
        : curr.payeeUpiId,
    festivalDiscountActive:
      typeof patch.festivalDiscountActive === 'boolean'
        ? patch.festivalDiscountActive
        : curr.festivalDiscountActive,
    festivalTitle:
      typeof patch.festivalTitle === 'string' && patch.festivalTitle.trim()
        ? patch.festivalTitle.trim().slice(0, 80)
        : curr.festivalTitle,
    festivalTitleHi:
      typeof patch.festivalTitleHi === 'string' && patch.festivalTitleHi.trim()
        ? patch.festivalTitleHi.trim().slice(0, 80)
        : curr.festivalTitleHi,
    festivalDiscountType:
      patch.festivalDiscountType === 'percent' || patch.festivalDiscountType === 'flat'
        ? patch.festivalDiscountType
        : curr.festivalDiscountType,
    festivalDiscountValue:
      typeof patch.festivalDiscountValue === 'number'
        ? Math.max(
            0,
            Math.min(
              (patch.festivalDiscountType || curr.festivalDiscountType) === 'percent' ? 95 : 100000,
              Math.round(patch.festivalDiscountValue)
            )
          )
        : curr.festivalDiscountValue,
    planFeatures:
      typeof patch.planFeatures === 'string'
        ? patch.planFeatures.trim().slice(0, 240)
        : curr.planFeatures,
    planFeaturesHi:
      typeof patch.planFeaturesHi === 'string'
        ? patch.planFeaturesHi.trim().slice(0, 240)
        : curr.planFeaturesHi,
  };
  persistDb(db);
  return db.platformPricing;
}

export function getSubscriptionQuote(restaurant: RestaurantConfig): {
  basePrice: number;
  billingCycle: 'monthly' | 'yearly';
  payeeName: string;
  payeeUpiId: string;
  discountAmount: number;
  finalPrice: number;
  festivalApplied: boolean;
  festivalTitle: string | null;
  festivalTitleHi: string | null;
  planFeatures: string;
  planFeaturesHi: string;
} {
  const db = ensureDb();
  const p = db.platformPricing;
  const eligibleForFestival =
    p.festivalDiscountActive && !restaurant.subscription.hasUsedFirstDiscount;

  let discountAmount = 0;
  if (eligibleForFestival && p.basePrice > 0) {
    discountAmount =
      p.festivalDiscountType === 'percent'
        ? Math.round((p.basePrice * p.festivalDiscountValue) / 100)
        : p.festivalDiscountValue;
    discountAmount = Math.min(p.basePrice, Math.max(0, discountAmount));
  }

  return {
    basePrice: p.basePrice,
    billingCycle: p.billingCycle,
    payeeName: p.payeeName,
    payeeUpiId: p.payeeUpiId,
    discountAmount,
    finalPrice: Math.max(0, p.basePrice - discountAmount),
    festivalApplied: eligibleForFestival && discountAmount > 0,
    festivalTitle: eligibleForFestival ? p.festivalTitle : null,
    festivalTitleHi: eligibleForFestival ? p.festivalTitleHi : null,
    planFeatures: p.planFeatures,
    planFeaturesHi: p.planFeaturesHi,
  };
}

export function activateRestaurantSubscription(
  restaurantId: string,
  paymentMethod: 'upi' | 'card' = 'upi'
): { ok: true; restaurant: RestaurantConfig } | { ok: false; error: string } {
  const db = ensureDb();
  const rest = db.restaurants.find((r) => r.id === restaurantId);
  if (!rest) return { ok: false, error: 'Restaurant not found.' };

  const quote = getSubscriptionQuote(rest);
  const days = quote.billingCycle === 'yearly' ? 365 : 30;
  const now = Date.now();
  const paymentRef = `SRGO-SUB-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const paidAt = new Date(now).toISOString();

  rest.subscription = {
    active: true,
    hasUsedFirstDiscount: true,
    paidAmount: quote.finalPrice,
    discountApplied: quote.discountAmount,
    festivalAppliedTitle: quote.festivalApplied ? quote.festivalTitle : null,
    paymentRef,
    activatedAt: paidAt,
    expiresAt: new Date(now + days * 24 * 60 * 60_000).toISOString(),
  };

  db.subscriptionPayments.unshift({
    id: `pay_${crypto.randomBytes(5).toString('hex')}`,
    restaurantId: rest.id,
    restaurantName: rest.name,
    ownerName: rest.ownerName,
    basePrice: quote.basePrice,
    discountApplied: quote.discountAmount,
    paidAmount: quote.finalPrice,
    billingCycle: quote.billingCycle,
    paymentMethod: paymentMethod === 'card' ? 'card' : 'upi',
    paymentRef,
    paidToUpi: quote.payeeUpiId,
    paidAt,
  });

  persistDb(db);
  return { ok: true, restaurant: rest };
}

export function isAdminPasscodeConfigured(): boolean {
  const envPass = process.env.APP_ADMIN_PASSCODE?.trim();
  if (envPass) return true;
  const db = ensureDb();
  return Boolean(db.adminPasswordHash);
}

export function claimAdminPasscode(
  passcode: string
): { ok: true } | { ok: false; error: string } {
  const envPass = process.env.APP_ADMIN_PASSCODE?.trim();
  const db = ensureDb();
  if (envPass || db.adminPasswordHash) {
    return { ok: false, error: 'App Owner passcode is already set.' };
  }
  if (!passcode || passcode.length < 4) {
    return { ok: false, error: 'Passcode must be at least 4 characters.' };
  }
  db.adminPasswordHash = hashPassword(passcode);
  persistDb(db);
  return { ok: true };
}

export function verifyAdminPasscode(passcode: string): boolean {
  const envPass = process.env.APP_ADMIN_PASSCODE?.trim();
  if (envPass) {
    const a = crypto.createHash('sha256').update(passcode).digest();
    const b = crypto.createHash('sha256').update(envPass).digest();
    return crypto.timingSafeEqual(a, b);
  }
  const db = ensureDb();
  if (!db.adminPasswordHash) return false;
  return verifyPassword(passcode, db.adminPasswordHash);
}

export function listAllRestaurantsForAdmin(): AdminRestaurantSummary[] {
  const db = ensureDb();
  return db.restaurants.map((r) => ({
    id: r.id,
    name: r.name,
    ownerName: r.ownerName,
    contact: r.contact,
    subscription: r.subscription,
  }));
}

export function listSubscriptionPaymentsForAdmin(): SubscriptionPaymentRecord[] {
  const db = ensureDb();
  return db.subscriptionPayments;
}

export function adminSetRestaurantSubscriptionActive(
  restaurantId: string,
  active: boolean
): AdminRestaurantSummary[] {
  const db = ensureDb();
  const rest = db.restaurants.find((r) => r.id === restaurantId);
  if (rest) {
    rest.subscription.active = active;
    if (active && !rest.subscription.activatedAt) {
      rest.subscription.activatedAt = new Date().toISOString();
      rest.subscription.expiresAt = new Date(
        Date.now() + 30 * 24 * 60 * 60_000
      ).toISOString();
      rest.subscription.paymentRef = 'SRGO-ADMIN-GRANTED';
    }
    persistDb(db);
  }
  return listAllRestaurantsForAdmin();
}


