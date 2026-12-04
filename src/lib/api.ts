import type {
  AdminRestaurantSummary,
  ColorThemeId,
  CustomerOrder,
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
  ThemeMode,
} from '../types';

let memoryToken: string | null = null;

export function setAuthToken(token: string | null) {
  memoryToken = token;
}

export function getAuthToken(): string | null {
  return memoryToken;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('Content-Type', 'application/json');
  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }
  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export interface AuthResponse {
  token: string;
  owner: {
    id: string;
    ownerName: string;
    contact: string;
  };
  restaurant: RestaurantConfig;
}

export const api = {
  register(body: {
    restaurantName: string;
    ownerName: string;
    contact: string;
    password: string;
    upiId?: string;
    location?: string;
  }) {
    return request<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },
  loginPassword(body: { contact: string; password: string }) {
    return request<AuthResponse>('/api/auth/login-password', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },
  requestOtp(contact: string) {
    return request<{ sent: boolean; previewOtp: string }>('/api/auth/request-otp', {
      method: 'POST',
      body: JSON.stringify({ contact }),
    });
  },
  verifyOtp(contact: string, otp: string) {
    return request<AuthResponse>('/api/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ contact, otp }),
    });
  },
  getPublicRestaurant(restaurantId?: string) {
    const q = restaurantId ? `?r=${encodeURIComponent(restaurantId)}` : '';
    return request<{ restaurant: RestaurantConfig }>(`/api/public/restaurant${q}`);
  },
  submitCustomerOrder(body: {
    restaurantId?: string;
    tableNumber: number;
    customerName: string;
    customerPhone: string;
    paymentMethod?: PaymentMethod;
    items: Array<{ dishId: string; qty: number }>;
  }) {
    return request<{ order: CustomerOrder }>('/api/public/orders', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },
  getTableBill(restaurantId: string | undefined, tableNumber: number) {
    const params = new URLSearchParams({ table: String(tableNumber) });
    if (restaurantId) params.set('r', restaurantId);
    return request<{ orders: CustomerOrder[]; totalAmount: number }>(
      `/api/public/table-bill?${params.toString()}`
    );
  },
  payTableBill(body: {
    restaurantId?: string;
    tableNumber: number;
    paymentMethod: 'online' | 'cash_at_table';
  }) {
    return request<{
      orders: CustomerOrder[];
      totalAmount: number;
      paymentRef: string | null;
    }>('/api/public/table-bill/pay', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },
  updateOrderPayment(id: string, paymentStatus: PaymentStatus) {
    return request<{ order: CustomerOrder }>(
      `/api/owner/orders/${encodeURIComponent(id)}/payment`,
      {
        method: 'PATCH',
        body: JSON.stringify({ paymentStatus }),
      }
    );
  },
  updateSettings(patch: Partial<{
    name: string;
    ownerName: string;
    upiId: string;
    location: string;
    language: Language;
    themeMode: ThemeMode;
    colorTheme: ColorThemeId;
  }>) {
    return request<{ restaurant: RestaurantConfig }>('/api/owner/settings', {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
  },
  saveEvents(events: EventDiscount[]) {
    return request<{ restaurant: RestaurantConfig }>('/api/owner/events', {
      method: 'PUT',
      body: JSON.stringify({ events }),
    });
  },
  addMenuItem(item: Omit<MenuItem, 'id'>) {
    return request<{ restaurant: RestaurantConfig }>('/api/owner/menu', {
      method: 'POST',
      body: JSON.stringify(item),
    });
  },
  updateMenuItem(item: MenuItem) {
    return request<{ restaurant: RestaurantConfig }>(`/api/owner/menu/${encodeURIComponent(item.id)}`, {
      method: 'PUT',
      body: JSON.stringify(item),
    });
  },
  deleteMenuItem(id: string) {
    return request<{ restaurant: RestaurantConfig }>(`/api/owner/menu/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
  createTable(body: { number?: number; label?: string; seats?: number }) {
    return request<{ restaurant: RestaurantConfig }>('/api/owner/tables', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },
  deleteTable(id: string) {
    return request<{ restaurant: RestaurantConfig }>(`/api/owner/tables/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
  getOrders() {
    return request<{ orders: CustomerOrder[] }>('/api/owner/orders');
  },
  updateOrderStatus(id: string, status: OrderStatus) {
    return request<{ order: CustomerOrder }>(`/api/owner/orders/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },
  getSubscriptionQuote() {
    return request<{
      quote: {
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
      };
      subscription: RestaurantSubscription;
    }>('/api/owner/subscription/quote');
  },
  paySubscription(paymentMethod: 'upi' | 'card' = 'upi') {
    return request<{ restaurant: RestaurantConfig }>('/api/owner/subscription/pay', {
      method: 'POST',
      body: JSON.stringify({ paymentMethod }),
    });
  },
  getAdminStatus() {
    return request<{ configured: boolean }>('/api/admin/status');
  },
  claimAdmin(passcode: string) {
    return request<{
      token: string;
      pricing: PlatformSubscriptionConfig;
      restaurants: AdminRestaurantSummary[];
      payments: SubscriptionPaymentRecord[];
    }>('/api/admin/claim', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    });
  },
  loginAdmin(passcode: string) {
    return request<{
      token: string;
      pricing: PlatformSubscriptionConfig;
      restaurants: AdminRestaurantSummary[];
      payments: SubscriptionPaymentRecord[];
    }>('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    });
  },
  getAdminOverview() {
    return request<{
      pricing: PlatformSubscriptionConfig;
      restaurants: AdminRestaurantSummary[];
      payments: SubscriptionPaymentRecord[];
    }>('/api/admin/overview');
  },
  updateAdminPricing(patch: Partial<PlatformSubscriptionConfig>) {
    return request<{ pricing: PlatformSubscriptionConfig }>('/api/admin/pricing', {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
  },
  setRestaurantSubscription(restaurantId: string, active: boolean) {
    return request<{ restaurants: AdminRestaurantSummary[] }>(
      `/api/admin/restaurants/${encodeURIComponent(restaurantId)}/subscription`,
      {
        method: 'PATCH',
        body: JSON.stringify({ active }),
      }
    );
  },
};
