import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import {
  activateRestaurantSubscription,
  adminSetRestaurantSubscriptionActive,
  claimAdminPasscode,
  createCustomerOrder,
  createOtpForContact,
  createTableQR,
  deleteMenuItem,
  deleteTableQR,
  getOrdersForRestaurant,
  getOwnerAndRestaurant,
  getPlatformPricing,
  getPublicRestaurant,
  getPublicTableOrders,
  getSubscriptionQuote,
  isAdminPasscodeConfigured,
  listAllRestaurantsForAdmin,
  listSubscriptionPaymentsForAdmin,
  loginWithPassword,
  payPublicTableBill,
  registerOwner,
  updateEvents,
  updateOrderPaymentStatus,
  updateOrderStatus,
  updatePlatformPricing,
  updateRestaurantSettings,
  upsertMenuItem,
  verifyAdminPasscode,
  verifyOtpForContact,
} from './src/server/store.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const SESSION_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

interface TokenPayload {
  role: 'owner' | 'admin';
  ownerId?: string;
  restaurantId?: string;
  exp: number;
}

function signToken(payload: TokenPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expected = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as TokenPayload;
    if (!parsed.role || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

interface AuthedRequest extends Request {
  auth?: TokenPayload;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const token = header.slice(7).trim();
  const payload = verifyToken(token);
  if (!payload || payload.role !== 'owner' || !payload.ownerId || !payload.restaurantId) {
    res.status(401).json({ error: 'Session expired. Please sign in again.' });
    return;
  }
  req.auth = payload;
  next();
}

function requireActiveSubscription(req: AuthedRequest, res: Response, next: NextFunction): void {
  const data = getOwnerAndRestaurant(req.auth!.ownerId!);
  if (!data || !data.restaurant.subscription.active) {
    res.status(403).json({
      error: 'Active SRGO subscription required before accessing restaurant tools.',
    });
    return;
  }
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'App Owner authentication required.' });
    return;
  }
  const token = header.slice(7).trim();
  const payload = verifyToken(token);
  if (!payload || payload.role !== 'admin') {
    res.status(401).json({ error: 'App Owner session expired.' });
    return;
  }
  req.auth = payload;
  next();
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '3mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', app: 'SRGO' });
  });

  // --- Auth Endpoints ---
  app.post('/api/auth/register', (req, res) => {
    const { restaurantName, ownerName, contact, password, upiId, location } = req.body || {};
    if (
      typeof restaurantName !== 'string' ||
      typeof ownerName !== 'string' ||
      typeof contact !== 'string' ||
      typeof password !== 'string' ||
      !restaurantName.trim() ||
      !ownerName.trim() ||
      password.length < 4
    ) {
      res.status(400).json({ error: 'All fields are required (password min 4 characters).' });
      return;
    }
    const result = registerOwner({
      restaurantName,
      ownerName,
      contact,
      password,
      upiId: typeof upiId === 'string' ? upiId : '',
      location: typeof location === 'string' ? location : '',
    });
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    const token = signToken({
      role: 'owner',
      ownerId: result.owner.id,
      restaurantId: result.restaurant.id,
      exp: Date.now() + 7 * 24 * 60 * 60_000,
    });
    res.json({
      token,
      owner: {
        id: result.owner.id,
        ownerName: result.owner.ownerName,
        contact: result.owner.contactDisplay,
      },
      restaurant: result.restaurant,
    });
  });

  app.post('/api/auth/login-password', (req, res) => {
    const { contact, password } = req.body || {};
    if (typeof contact !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Contact and password are required.' });
      return;
    }
    const result = loginWithPassword(contact, password);
    if (!result.ok) {
      res.status(401).json({ error: result.error });
      return;
    }
    const token = signToken({
      role: 'owner',
      ownerId: result.owner.id,
      restaurantId: result.restaurant.id,
      exp: Date.now() + 7 * 24 * 60 * 60_000,
    });
    res.json({
      token,
      owner: {
        id: result.owner.id,
        ownerName: result.owner.ownerName,
        contact: result.owner.contactDisplay,
      },
      restaurant: result.restaurant,
    });
  });

  app.post('/api/auth/request-otp', (req, res) => {
    const { contact } = req.body || {};
    if (typeof contact !== 'string') {
      res.status(400).json({ error: 'Email or mobile number is required.' });
      return;
    }
    const result = createOtpForContact(contact);
    if (!result.ok) {
      res.status(404).json({ error: result.error });
      return;
    }
    res.json({
      sent: true,
      previewOtp: result.otp,
    });
  });

  app.post('/api/auth/verify-otp', (req, res) => {
    const { contact, otp } = req.body || {};
    if (typeof contact !== 'string' || typeof otp !== 'string') {
      res.status(400).json({ error: 'Contact and OTP are required.' });
      return;
    }
    const result = verifyOtpForContact(contact, otp);
    if (!result.ok) {
      res.status(401).json({ error: result.error });
      return;
    }
    const token = signToken({
      role: 'owner',
      ownerId: result.owner.id,
      restaurantId: result.restaurant.id,
      exp: Date.now() + 7 * 24 * 60 * 60_000,
    });
    res.json({
      token,
      owner: {
        id: result.owner.id,
        ownerName: result.owner.ownerName,
        contact: result.owner.contactDisplay,
      },
      restaurant: result.restaurant,
    });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    const data = getOwnerAndRestaurant(req.auth!.ownerId!);
    if (!data) {
      res.status(404).json({ error: 'Owner account not found.' });
      return;
    }
    res.json({
      owner: {
        id: data.owner.id,
        ownerName: data.owner.ownerName,
        contact: data.owner.contactDisplay,
      },
      restaurant: data.restaurant,
    });
  });

  // --- App Owner (Platform Admin) Auth & Pricing Controls ---
  app.get('/api/admin/status', (_req, res) => {
    res.json({ configured: isAdminPasscodeConfigured() });
  });

  app.post('/api/admin/claim', (req, res) => {
    const { passcode } = req.body || {};
    if (typeof passcode !== 'string') {
      res.status(400).json({ error: 'Passcode is required.' });
      return;
    }
    const result = claimAdminPasscode(passcode);
    if (!result.ok) {
      res.status(409).json({ error: result.error });
      return;
    }
    const token = signToken({
      role: 'admin',
      exp: Date.now() + 7 * 24 * 60 * 60_000,
    });
    res.json({
      token,
      pricing: getPlatformPricing(),
      restaurants: listAllRestaurantsForAdmin(),
      payments: listSubscriptionPaymentsForAdmin(),
    });
  });

  app.post('/api/admin/login', (req, res) => {
    const { passcode } = req.body || {};
    if (typeof passcode !== 'string' || !verifyAdminPasscode(passcode)) {
      res.status(401).json({ error: 'Invalid App Owner passcode.' });
      return;
    }
    const token = signToken({
      role: 'admin',
      exp: Date.now() + 7 * 24 * 60 * 60_000,
    });
    res.json({
      token,
      pricing: getPlatformPricing(),
      restaurants: listAllRestaurantsForAdmin(),
      payments: listSubscriptionPaymentsForAdmin(),
    });
  });

  app.get('/api/admin/overview', requireAdmin, (_req, res) => {
    res.json({
      pricing: getPlatformPricing(),
      restaurants: listAllRestaurantsForAdmin(),
      payments: listSubscriptionPaymentsForAdmin(),
    });
  });

  app.put('/api/admin/pricing', requireAdmin, (req, res) => {
    const pricing = updatePlatformPricing(req.body || {});
    res.json({ pricing });
  });

  app.patch('/api/admin/restaurants/:id/subscription', requireAdmin, (req, res) => {
    const { active } = req.body || {};
    const restaurants = adminSetRestaurantSubscriptionActive(
      req.params.id,
      Boolean(active)
    );
    res.json({ restaurants });
  });

  // --- Restaurant Owner Subscription Quote & Paywall Activation ---
  app.get('/api/owner/subscription/quote', requireAuth, (req: AuthedRequest, res) => {
    const data = getOwnerAndRestaurant(req.auth!.ownerId!);
    if (!data) {
      res.status(404).json({ error: 'Restaurant not found.' });
      return;
    }
    res.json({
      quote: getSubscriptionQuote(data.restaurant),
      subscription: data.restaurant.subscription,
    });
  });

  app.post('/api/owner/subscription/pay', requireAuth, (req: AuthedRequest, res) => {
    const method = req.body?.paymentMethod === 'card' ? 'card' : 'upi';
    const result = activateRestaurantSubscription(req.auth!.restaurantId!, method);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ restaurant: result.restaurant });
  });

  // --- Public Customer QR Menu & Order Routes ---
  app.get('/api/public/restaurant', (req, res) => {
    const restaurantId = typeof req.query.r === 'string' ? req.query.r : undefined;
    const restaurant = getPublicRestaurant(restaurantId);
    res.json({ restaurant });
  });

  app.post('/api/public/orders', (req, res) => {
    const {
      restaurantId,
      tableNumber,
      customerName,
      customerPhone,
      paymentMethod,
      items,
    } = req.body || {};
    if (!Array.isArray(items) || items.length === 0) {
      res.status(400).json({ error: 'Cart is empty.' });
      return;
    }
    const result = createCustomerOrder({
      restaurantId: typeof restaurantId === 'string' ? restaurantId : undefined,
      tableNumber: Number(tableNumber) || 1,
      customerName: typeof customerName === 'string' ? customerName : 'Guest',
      customerPhone: typeof customerPhone === 'string' ? customerPhone : '',
      paymentMethod:
        paymentMethod === 'online' || paymentMethod === 'cash_at_table'
          ? paymentMethod
          : 'unpaid',
      items,
    });
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json({ order: result.order });
  });

  app.get('/api/public/table-bill', (req, res) => {
    const restaurantId = typeof req.query.r === 'string' ? req.query.r : undefined;
    const tableNumber = Number(req.query.table) || 1;
    const orders = getPublicTableOrders(restaurantId, tableNumber);
    const totalAmount = orders.reduce((sum, o) => sum + o.total, 0);
    res.json({ orders, totalAmount });
  });

  app.post('/api/public/table-bill/pay', (req, res) => {
    const { restaurantId, tableNumber, paymentMethod } = req.body || {};
    if (paymentMethod !== 'online' && paymentMethod !== 'cash_at_table') {
      res.status(400).json({ error: 'Choose Online Payment or Cash at Table.' });
      return;
    }
    const result = payPublicTableBill({
      restaurantId: typeof restaurantId === 'string' ? restaurantId : undefined,
      tableNumber: Number(tableNumber) || 1,
      paymentMethod,
    });
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({
      orders: result.orders,
      totalAmount: result.totalAmount,
      paymentRef: result.paymentRef,
    });
  });

  // --- Protected Owner Routes (Subscription Gate Enforced) ---
  app.put('/api/owner/settings', requireAuth, (req: AuthedRequest, res) => {
    const updated = updateRestaurantSettings(req.auth!.restaurantId!, req.body || {});
    if (!updated) {
      res.status(404).json({ error: 'Restaurant not found.' });
      return;
    }
    res.json({ restaurant: updated });
  });

  app.put('/api/owner/events', requireAuth, requireActiveSubscription, (req: AuthedRequest, res) => {
    const { events } = req.body || {};
    if (!Array.isArray(events)) {
      res.status(400).json({ error: 'Invalid events payload.' });
      return;
    }
    const updated = updateEvents(req.auth!.restaurantId!, events);
    if (!updated) {
      res.status(404).json({ error: 'Restaurant not found.' });
      return;
    }
    res.json({ restaurant: updated });
  });

  app.post('/api/owner/menu', requireAuth, requireActiveSubscription, (req: AuthedRequest, res) => {
    const result = upsertMenuItem(req.auth!.restaurantId!, req.body || {});
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ restaurant: result.restaurant });
  });

  app.put('/api/owner/menu/:id', requireAuth, requireActiveSubscription, (req: AuthedRequest, res) => {
    const result = upsertMenuItem(req.auth!.restaurantId!, {
      ...(req.body || {}),
      id: req.params.id,
    });
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ restaurant: result.restaurant });
  });

  app.delete('/api/owner/menu/:id', requireAuth, requireActiveSubscription, (req: AuthedRequest, res) => {
    const updated = deleteMenuItem(req.auth!.restaurantId!, req.params.id);
    if (!updated) {
      res.status(404).json({ error: 'Restaurant not found.' });
      return;
    }
    res.json({ restaurant: updated });
  });

  app.post('/api/owner/tables', requireAuth, requireActiveSubscription, (req: AuthedRequest, res) => {
    const result = createTableQR(req.auth!.restaurantId!, req.body || {});
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json({ restaurant: result.restaurant, table: result.table });
  });

  app.delete('/api/owner/tables/:id', requireAuth, requireActiveSubscription, (req: AuthedRequest, res) => {
    const updated = deleteTableQR(req.auth!.restaurantId!, req.params.id);
    if (!updated) {
      res.status(404).json({ error: 'Restaurant not found.' });
      return;
    }
    res.json({ restaurant: updated });
  });

  app.get('/api/owner/orders', requireAuth, requireActiveSubscription, (req: AuthedRequest, res) => {
    const orders = getOrdersForRestaurant(req.auth!.restaurantId!);
    res.json({ orders });
  });

  app.patch('/api/owner/orders/:id', requireAuth, requireActiveSubscription, (req: AuthedRequest, res) => {
    const { status } = req.body || {};
    const order = updateOrderStatus(req.auth!.restaurantId!, req.params.id, status);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    res.json({ order });
  });

  app.patch('/api/owner/orders/:id/payment', requireAuth, requireActiveSubscription, (req: AuthedRequest, res) => {
    const { paymentStatus } = req.body || {};
    const order = updateOrderPaymentStatus(
      req.auth!.restaurantId!,
      req.params.id,
      paymentStatus
    );
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    res.json({ order });
  });

  const distDir = path.resolve(process.cwd(), 'dist');
  const distIndex = path.join(distDir, 'index.html');
  const isDevLifecycle =
    process.env.npm_lifecycle_event === 'dev' ||
    process.env.NODE_ENV === 'development';
  const useProdStatic =
    process.env.NODE_ENV === 'production' ||
    process.env.npm_lifecycle_event === 'start' ||
    (!isDevLifecycle && fs.existsSync(distIndex));

  if (!useProdStatic) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, allowedHosts: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(distIndex);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SRGO server listening on port ${PORT}`);
  });
}

startServer();
