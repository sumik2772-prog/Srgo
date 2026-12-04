export type Language = 'en' | 'hi';
export type ThemeMode = 'light' | 'dark';
export type ColorThemeId = 'saffron' | 'emerald' | 'crimson' | 'indigo';

export interface EventDiscount {
  id: string;
  title: string;
  titleHi: string;
  discountType: 'percent' | 'flat';
  discountValue: number;
  minOrder: number;
  description: string;
  descriptionHi: string;
  validUntil: string;
  active: boolean;
}

export type DishCategory =
  | 'starters'
  | 'main_course'
  | 'breads_rice'
  | 'beverages'
  | 'desserts';

export interface MenuItem {
  id: string;
  name: string;
  nameHi: string;
  price: number;
  category: DishCategory;
  image: string;
  description: string;
  descriptionHi: string;
  isVeg: boolean;
  available: boolean;
}

export interface TableQR {
  id: string;
  number: number;
  label: string;
  seats: number;
  active: boolean;
}

export type OrderStatus = 'pending' | 'preparing' | 'served' | 'paid';
export type PaymentMethod = 'unpaid' | 'online' | 'cash_at_table';
export type PaymentStatus = 'unpaid' | 'paid_online' | 'cash_requested' | 'cash_collected';

export interface OrderItem {
  dishId: string;
  name: string;
  nameHi: string;
  price: number;
  qty: number;
}

export interface CustomerOrder {
  id: string;
  restaurantId: string;
  tableNumber: number;
  tableLabel: string;
  customerName: string;
  customerPhone: string;
  eventTitle: string | null;
  items: OrderItem[];
  subtotal: number;
  discountAmount: number;
  total: number;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentRef?: string | null;
  paidAt?: string | null;
  createdAt: string;
}

export interface PlatformSubscriptionConfig {
  basePrice: number;
  billingCycle: 'monthly' | 'yearly';
  payeeName: string;
  payeeUpiId: string;
  festivalDiscountActive: boolean;
  festivalTitle: string;
  festivalTitleHi: string;
  festivalDiscountType: 'percent' | 'flat';
  festivalDiscountValue: number;
  planFeatures: string;
  planFeaturesHi: string;
}

export interface RestaurantSubscription {
  active: boolean;
  hasUsedFirstDiscount: boolean;
  paidAmount: number;
  discountApplied: number;
  festivalAppliedTitle: string | null;
  paymentRef: string | null;
  activatedAt: string | null;
  expiresAt: string | null;
}

export interface SubscriptionPaymentRecord {
  id: string;
  restaurantId: string;
  restaurantName: string;
  ownerName: string;
  basePrice: number;
  discountApplied: number;
  paidAmount: number;
  billingCycle: 'monthly' | 'yearly';
  paymentMethod: 'upi' | 'card';
  paymentRef: string;
  paidToUpi: string;
  paidAt: string;
}

export interface RestaurantConfig {
  id: string;
  name: string;
  ownerName: string;
  contact: string;
  upiId: string;
  location: string;
  language: Language;
  themeMode: ThemeMode;
  colorTheme: ColorThemeId;
  subscription: RestaurantSubscription;
  events: EventDiscount[];
  menu: MenuItem[];
  tables: TableQR[];
}

export interface AdminRestaurantSummary {
  id: string;
  name: string;
  ownerName: string;
  contact: string;
  subscription: RestaurantSubscription;
}

