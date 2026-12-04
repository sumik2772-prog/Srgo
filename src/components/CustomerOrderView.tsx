import React, { useCallback, useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  Banknote,
  CheckCircle2,
  CreditCard,
  MapPin,
  Minus,
  Plus,
  Printer,
  QrCode,
  ReceiptText,
  Search,
  ShoppingBag,
  Sun,
  Moon,
  X,
} from 'lucide-react';
import { SrgoLogo } from './SrgoLogo';
import { DishCardImage } from './MenuDashboardPanel';
import { QrScannerWidget } from './TableQrScannerPanel';
import { BillReceiptModal } from './BillReceiptModal';
import { getCopy } from '../i18n/translations';
import {
  buildCombinedTableReceiptPayload,
  buildSingleOrderReceiptPayload,
  type PrintableBillPayload,
} from '../lib/billReceipt';
import { CATEGORY_LABELS } from '../lib/themes';
import { api } from '../lib/api';
import type {
  CustomerOrder,
  DishCategory,
  Language,
  PaymentMethod,
  RestaurantConfig,
  ThemeMode,
} from '../types';

interface CustomerOrderViewProps {
  restaurant: RestaurantConfig;
  initialTableNumber: number | null;
  language: Language;
  themeMode: ThemeMode;
  isOwnerLoggedIn: boolean;
  onChangeLanguage: (lang: Language) => void;
  onChangeThemeMode: (mode: ThemeMode) => void;
  onBackToOwner: () => void;
  onOrderCreated: (order: CustomerOrder) => void;
  onTableOrdersUpdated?: () => void;
}

export const CustomerOrderView: React.FC<CustomerOrderViewProps> = ({
  restaurant,
  initialTableNumber,
  language,
  themeMode,
  onChangeLanguage,
  onChangeThemeMode,
  onBackToOwner,
  onOrderCreated,
  onTableOrdersUpdated,
}) => {
  const t = getCopy(language);
  const [tableNumber, setTableNumber] = useState<number>(initialTableNumber || 1);
  const [showScanner, setShowScanner] = useState<boolean>(initialTableNumber === null);
  const [categoryFilter, setCategoryFilter] = useState<'all' | DishCategory>('all');
  const [search, setSearch] = useState('');
  const [vegOnly, setVegOnly] = useState(false);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [checkoutPayment, setCheckoutPayment] = useState<PaymentMethod>('unpaid');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<CustomerOrder | null>(null);

  // Table Total Bill & Settlement State
  const [tableBillOrders, setTableBillOrders] = useState<CustomerOrder[]>([]);
  const [tableBillTotal, setTableBillTotal] = useState<number>(0);
  const [billModalOpen, setBillModalOpen] = useState<boolean>(false);
  const [billSettling, setBillSettling] = useState<boolean>(false);
  const [restaurantUpiQr, setRestaurantUpiQr] = useState<string>('');
  const [billNotice, setBillNotice] = useState<{
    method: 'online' | 'cash_at_table';
    amount: number;
    ref: string | null;
    receiptPayload: PrintableBillPayload;
  } | null>(null);
  const [printableBill, setPrintableBill] = useState<PrintableBillPayload | null>(null);

  const activeTable = restaurant.tables.find((tb) => tb.number === tableNumber);
  const activeEvents = restaurant.events.filter((ev) => ev.active);

  const loadTableBill = useCallback(async () => {
    try {
      const res = await api.getTableBill(restaurant.id, tableNumber);
      setTableBillOrders(res.orders);
      setTableBillTotal(res.totalAmount);
    } catch {
      // ignore gracefully
    }
  }, [restaurant.id, tableNumber]);

  useEffect(() => {
    loadTableBill();
  }, [loadTableBill]);

  useEffect(() => {
    if (!restaurant.upiId || tableBillTotal <= 0) {
      setRestaurantUpiQr('');
      return;
    }
    const upiUri = `upi://pay?pa=${encodeURIComponent(restaurant.upiId)}&pn=${encodeURIComponent(
      restaurant.name
    )}&am=${tableBillTotal}&cu=INR&tn=${encodeURIComponent(`Table ${tableNumber} Bill`)}`;
    let cancelled = false;
    QRCode.toDataURL(upiUri, {
      width: 200,
      margin: 2,
      color: { dark: '#18181b', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) setRestaurantUpiQr(url);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [restaurant.upiId, restaurant.name, tableBillTotal, tableNumber]);

  const availableDishes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return restaurant.menu.filter((item) => {
      if (!item.available) return false;
      if (vegOnly && !item.isVeg) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.nameHi.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    });
  }, [restaurant.menu, categoryFilter, vegOnly, search]);

  const cartItems = useMemo(() => {
    return Object.entries(cart)
      .filter(([, qty]) => qty > 0)
      .map(([dishId, qty]) => {
        const dish = restaurant.menu.find((m) => m.id === dishId);
        return dish ? { dish, qty } : null;
      })
      .filter((x): x is { dish: NonNullable<typeof x>['dish']; qty: number } => x !== null);
  }, [cart, restaurant.menu]);

  const subtotal = useMemo(() => {
    return cartItems.reduce((sum, entry) => sum + entry.dish.price * entry.qty, 0);
  }, [cartItems]);

  const estimatedDiscount = useMemo(() => {
    if (subtotal <= 0) return 0;
    let evtDisc = 0;
    for (const ev of activeEvents) {
      if (subtotal < ev.minOrder) continue;
      const val =
        ev.discountType === 'percent'
          ? Math.round((subtotal * ev.discountValue) / 100)
          : ev.discountValue;
      if (val > evtDisc) evtDisc = val;
    }
    return Math.min(subtotal, evtDisc);
  }, [subtotal, activeEvents]);

  const totalPayable = Math.max(0, subtotal - estimatedDiscount);

  const updateQty = (dishId: string, delta: number) => {
    setCart((prev) => {
      const nextQty = Math.max(0, (prev[dishId] || 0) + delta);
      return { ...prev, [dishId]: nextQty };
    });
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cartItems.length === 0) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await api.submitCustomerOrder({
        restaurantId: restaurant.id,
        tableNumber,
        customerName: customerName.trim() || 'Guest',
        customerPhone: customerPhone.trim(),
        paymentMethod: checkoutPayment,
        items: cartItems.map((c) => ({ dishId: c.dish.id, qty: c.qty })),
      });
      setConfirmedOrder(res.order);
      setCart({});
      onOrderCreated(res.order);
      await loadTableBill();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Order failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePayTableBill = async (method: 'online' | 'cash_at_table') => {
    setBillSettling(true);
    try {
      const tableLabel = activeTable ? activeTable.label : `${t.tableBadge} ${tableNumber}`;
      const basePayload = buildCombinedTableReceiptPayload(
        tableBillOrders,
        tableLabel,
        language,
        restaurant.name,
        restaurant.location
      );
      const res = await api.payTableBill({
        restaurantId: restaurant.id,
        tableNumber,
        paymentMethod: method,
      });
      setBillNotice({
        method,
        amount: res.totalAmount,
        ref: res.paymentRef,
        receiptPayload: {
          ...basePayload,
          total: res.totalAmount,
          paymentLabel:
            method === 'online' ? t.paymentPaidOnline : t.paymentCashRequested,
          paymentRef: res.paymentRef,
          paidAt: method === 'online' ? new Date().toISOString() : null,
        },
      });
      await loadTableBill();
      onTableOrdersUpdated?.();
    } catch {
      // handled cleanly
    } finally {
      setBillSettling(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-50 flex flex-col">
      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
        <div className="max-w-7xl mx-auto px-4 md:px-6 h-16 flex items-center justify-between gap-8">
          <SrgoLogo size="sm" />

          <div className="hidden md:flex items-center gap-3 text-xs font-medium text-zinc-600 dark:text-zinc-300 whitespace-nowrap">
            <span className="font-semibold text-zinc-900 dark:text-zinc-100">
              {restaurant.name}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num">
              {activeTable ? activeTable.label : `${t.tableBadge} ${tableNumber}`}
            </span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setShowScanner((s) => !s)}
              className="hover:underline cursor-pointer"
            >
              {t.navScanner}
            </button>
          </div>

          <button
            type="button"
            onClick={onBackToOwner}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-800 dark:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{t.ownerPortal}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-6 py-6 space-y-6">
        {/* Table Bar + Location + Total Bill Action + Preferences */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-50">
              {activeTable ? activeTable.label : `${t.tableBadge} ${tableNumber}`}
            </span>

            {restaurant.location && (
              <span className="inline-flex items-center gap-1 text-xs text-zinc-500 dark:text-zinc-400">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span>{restaurant.location}</span>
              </span>
            )}

            <button
              type="button"
              onClick={() => setShowScanner((s) => !s)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-semibold text-zinc-700 dark:text-zinc-200 cursor-pointer whitespace-nowrap"
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>{t.navScanner}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setBillNotice(null);
                setBillModalOpen(true);
                loadTableBill();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-contrast)',
              }}
            >
              <ReceiptText className="w-3.5 h-3.5" />
              <span>
                {t.tableBillBtn}
                {tableBillTotal > 0 ? ` · ₹${tableBillTotal}` : ''}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-zinc-200/70 dark:bg-zinc-800 rounded-lg">
              <button
                type="button"
                onClick={() => onChangeLanguage('en')}
                className={`px-2 py-1 text-xs font-semibold rounded cursor-pointer ${
                  language === 'en'
                    ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-50'
                    : 'text-zinc-600 dark:text-zinc-400'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => onChangeLanguage('hi')}
                className={`px-2 py-1 text-xs font-semibold rounded cursor-pointer ${
                  language === 'hi'
                    ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-50'
                    : 'text-zinc-600 dark:text-zinc-400'
                }`}
              >
                हिंदी
              </button>
            </div>
            <button
              type="button"
              onClick={() => onChangeThemeMode(themeMode === 'light' ? 'dark' : 'light')}
              className="p-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 cursor-pointer"
              aria-label={t.themeModeLabel}
            >
              {themeMode === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* QR Scanner (Collapsible) */}
        {showScanner && (
          <QrScannerWidget
            language={language}
            tables={restaurant.tables}
            onScannedTable={(num) => {
              setTableNumber(num);
              setShowScanner(false);
              setConfirmedOrder(null);
              setBillNotice(null);
            }}
          />
        )}

        {/* Active Event Offers Strip */}
        {activeEvents.length > 0 && (
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
            <span className="font-semibold" style={{ color: 'var(--accent)' }}>
              {t.activeOffersTitle}:
            </span>
            {activeEvents.map((ev, idx) => (
              <span key={ev.id} className="text-zinc-700 dark:text-zinc-300">
                {idx > 0 && <span className="mr-3 text-zinc-400">·</span>}
                <strong className="font-semibold">{language === 'hi' ? ev.titleHi : ev.title}</strong>{' '}
                ({ev.discountType === 'percent' ? `${ev.discountValue}%` : `₹${ev.discountValue}`}{' '}
                off, min ₹{ev.minOrder})
              </span>
            ))}
          </div>
        )}

        {/* Order Confirmed State with Direct Bill Payment Actions */}
        {confirmedOrder ? (
          <div className="max-w-lg mx-auto rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-8 text-center space-y-5">
            <CheckCircle2 className="w-12 h-12 mx-auto text-emerald-600 dark:text-emerald-400" />
            <div className="space-y-1">
              <div className="font-mono-num text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                {confirmedOrder.id} · {confirmedOrder.tableLabel}
              </div>
              <h2 className="font-display text-2xl font-bold text-zinc-900 dark:text-zinc-50">
                {t.orderConfirmedTitle}
              </h2>
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                {t.orderConfirmedDesc}
              </p>
            </div>
            <div className="border-t border-b border-zinc-200 dark:border-zinc-800 py-3 text-sm space-y-1">
              {confirmedOrder.items.map((it) => (
                <div key={it.dishId} className="flex justify-between">
                  <span>
                    {it.qty}× {language === 'hi' ? it.nameHi : it.name}
                  </span>
                  <span className="font-mono-num">₹{it.price * it.qty}</span>
                </div>
              ))}
              {confirmedOrder.discountAmount > 0 && (
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400 text-xs pt-1">
                  <span>{t.discountLabel}</span>
                  <span className="font-mono-num">-₹{confirmedOrder.discountAmount}</span>
                </div>
              )}
              <div className="flex justify-between font-bold pt-2 text-base">
                <span>{t.totalLabel}</span>
                <span className="font-mono-num">₹{confirmedOrder.total}</span>
              </div>
              <div className="flex justify-between text-xs text-zinc-500 dark:text-zinc-400 pt-1">
                <span>{t.paymentCol}</span>
                <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                  {confirmedOrder.paymentStatus === 'paid_online'
                    ? `${t.paymentPaidOnline} (${confirmedOrder.paymentRef})`
                    : confirmedOrder.paymentStatus === 'cash_requested'
                    ? t.paymentCashRequested
                    : t.paymentUnpaid}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              {tableBillTotal > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setBillNotice(null);
                    setBillModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-contrast)',
                  }}
                >
                  <ReceiptText className="w-4 h-4" />
                  <span>
                    {t.requestBillTitle} (₹{tableBillTotal})
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  setPrintableBill(
                    buildSingleOrderReceiptPayload(
                      confirmedOrder,
                      language,
                      restaurant.name,
                      restaurant.location
                    )
                  )
                }
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-800 dark:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>{t.printBillBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => setConfirmedOrder(null)}
                className="px-5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-800 dark:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
              >
                {t.orderAnother}
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Menu Column */}
            <div className="lg:col-span-8 space-y-4">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={t.searchDishes}
                    className="w-full h-10 pl-9 pr-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-sm text-zinc-900 dark:text-zinc-100"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setVegOnly((v) => !v)}
                  className={`h-10 px-3 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                    vegOnly
                      ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                      : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300'
                  }`}
                >
                  {t.vegOnlyLabel}
                </button>
              </div>
              <div className="flex items-center gap-1 p-1 bg-zinc-200/70 dark:bg-zinc-800 rounded-xl overflow-x-auto">
                <button
                  type="button"
                  onClick={() => setCategoryFilter('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                    categoryFilter === 'all'
                      ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-50 shadow-sm'
                      : 'text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  {t.allCategories}
                </button>
                {(Object.keys(CATEGORY_LABELS) as DishCategory[]).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                      categoryFilter === cat
                        ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-50 shadow-sm'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    {language === 'hi' ? CATEGORY_LABELS[cat].hi : CATEGORY_LABELS[cat].en}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {availableDishes.map((dish) => {
                  const qty = cart[dish.id] || 0;
                  return (
                    <div
                      key={dish.id}
                      className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden flex flex-col justify-between"
                    >
                      <div>
                        <div className="aspect-[4/3] w-full bg-zinc-100 dark:bg-zinc-800">
                          <DishCardImage
                            src={dish.image}
                            alt={language === 'hi' ? dish.nameHi : dish.name}
                          />
                        </div>
                        <div className="p-4 space-y-1.5">
                          <div className="text-xs text-zinc-500 dark:text-zinc-400">
                            {dish.isVeg ? t.vegLabel : t.nonVegLabel}
                          </div>
                          <div className="flex items-baseline justify-between gap-2">
                            <h3 className="font-display text-base font-bold text-zinc-900 dark:text-zinc-50">
                              {language === 'hi' ? dish.nameHi : dish.name}
                            </h3>
                            <span className="font-mono-num text-sm font-bold text-zinc-900 dark:text-zinc-50">
                              ₹{dish.price}
                            </span>
                          </div>
                          <p className="text-xs text-zinc-600 dark:text-zinc-400 line-clamp-2">
                            {language === 'hi' ? dish.descriptionHi : dish.description}
                          </p>
                        </div>
                      </div>

                      <div className="px-4 pb-4 pt-1 flex justify-end">
                        {qty === 0 ? (
                          <button
                            type="button"
                            onClick={() => updateQty(dish.id, 1)}
                            className="px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                            style={{
                              backgroundColor: 'var(--accent)',
                              color: 'var(--accent-contrast)',
                            }}
                          >
                            {t.addToCart}
                          </button>
                        ) : (
                          <div className="inline-flex items-center gap-3 border border-zinc-200 dark:border-zinc-700 rounded-lg px-2 py-1">
                            <button
                              type="button"
                              onClick={() => updateQty(dish.id, -1)}
                              className="p-1 text-zinc-700 dark:text-zinc-200 cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="font-mono-num text-xs font-bold w-4 text-center">
                              {qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateQty(dish.id, 1)}
                              className="p-1 text-zinc-700 dark:text-zinc-200 cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Cart & Bill Column */}
            <aside id="customer-cart-box" className="lg:col-span-4 lg:sticky lg:top-22 space-y-4 pb-16 lg:pb-0">
              {/* Active Table Total Bill Card when pending orders exist */}
              {tableBillTotal > 0 && (
                <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400">
                      {t.tableBillTitle}
                    </div>
                    <div className="font-mono-num text-xl font-bold text-zinc-900 dark:text-zinc-50">
                      ₹{tableBillTotal}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setBillNotice(null);
                      setBillModalOpen(true);
                    }}
                    className="px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    style={{
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-contrast)',
                    }}
                  >
                    {t.requestBillTitle}
                  </button>
                </div>
              )}

              <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-base font-bold text-zinc-900 dark:text-zinc-50 flex items-center gap-2">
                    <ShoppingBag className="w-4 h-4" />
                    <span>{t.yourCart}</span>
                  </h2>
                  <span className="font-mono-num text-xs text-zinc-500 dark:text-zinc-400">
                    {activeTable ? activeTable.label : `${t.tableBadge} ${tableNumber}`}
                  </span>
                </div>

                {cartItems.length === 0 ? (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 py-6 text-center">
                    {t.emptyCart}
                  </p>
                ) : (
                  <form onSubmit={handlePlaceOrder} className="space-y-4">
                    <div className="divide-y divide-zinc-100 dark:divide-zinc-800 max-h-56 overflow-y-auto">
                      {cartItems.map(({ dish, qty }) => (
                        <div key={dish.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <div className="font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                              {language === 'hi' ? dish.nameHi : dish.name}
                            </div>
                            <div className="font-mono-num text-zinc-500 dark:text-zinc-400">
                              ₹{dish.price} × {qty}
                            </div>
                          </div>
                          <div className="font-mono-num font-bold text-zinc-900 dark:text-zinc-100 shrink-0">
                            ₹{dish.price * qty}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-2.5">
                      <input
                        type="text"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder={t.customerNameInput}
                        className="w-full h-9 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-xs text-zinc-900 dark:text-zinc-100"
                      />
                      <input
                        type="tel"
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder={t.customerPhoneInput}
                        className="w-full h-9 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-xs text-zinc-900 dark:text-zinc-100"
                      />
                    </div>

                    {/* Direct Payment Choice at Order Time */}
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                        {t.paymentChoiceLabel}
                      </label>
                      <div className="grid grid-cols-1 gap-1.5">
                        <button
                          type="button"
                          onClick={() => setCheckoutPayment('online')}
                          className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-semibold text-left transition-colors cursor-pointer ${
                            checkoutPayment === 'online'
                              ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                              : 'border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200'
                          }`}
                        >
                          <CreditCard className="w-3.5 h-3.5 shrink-0" />
                          <span>{t.payOnlineNow}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setCheckoutPayment('cash_at_table')}
                          className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-semibold text-left transition-colors cursor-pointer ${
                            checkoutPayment === 'cash_at_table'
                              ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                              : 'border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200'
                          }`}
                        >
                          <Banknote className="w-3.5 h-3.5 shrink-0" />
                          <span>{t.payCashAtTable}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setCheckoutPayment('unpaid')}
                          className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-semibold text-left transition-colors cursor-pointer ${
                            checkoutPayment === 'unpaid'
                              ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                              : 'border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200'
                          }`}
                        >
                          <ReceiptText className="w-3.5 h-3.5 shrink-0" />
                          <span>{t.payLaterOrder}</span>
                        </button>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800 space-y-1.5 text-xs">
                      <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
                        <span>{t.subtotalLabel}</span>
                        <span className="font-mono-num">₹{subtotal}</span>
                      </div>
                      {estimatedDiscount > 0 && (
                        <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                          <span>{t.discountLabel}</span>
                          <span className="font-mono-num">-₹{estimatedDiscount}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-sm font-bold text-zinc-900 dark:text-zinc-50 pt-1">
                        <span>{t.totalLabel}</span>
                        <span className="font-mono-num">₹{totalPayable}</span>
                      </div>
                    </div>

                    {error && (
                      <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
                    )}

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full h-10 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-50"
                      style={{
                        backgroundColor: 'var(--accent)',
                        color: 'var(--accent-contrast)',
                      }}
                    >
                      {t.placeOrderBtn}
                    </button>
                  </form>
                )}
              </div>
            </aside>
          </div>
        )}
      </main>

      {/* Total Table Bill & Payment Modal */}
      {billModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-50">
                  {t.tableBillTitle}
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 font-mono-num">
                  {activeTable ? activeTable.label : `${t.tableBadge} ${tableNumber}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBillModalOpen(false)}
                className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {billNotice ? (
              <div className="py-4 text-center space-y-3">
                <CheckCircle2 className="w-11 h-11 mx-auto text-emerald-600 dark:text-emerald-400" />
                <h3 className="font-display text-xl font-bold text-zinc-900 dark:text-zinc-50">
                  {billNotice.method === 'online'
                    ? t.onlinePaidTitle
                    : t.cashRequestedTitle}
                </h3>
                <div className="font-mono-num text-2xl font-bold text-zinc-900 dark:text-zinc-50">
                  ₹{billNotice.amount}
                </div>
                {billNotice.ref && (
                  <div className="font-mono-num text-xs text-zinc-500 dark:text-zinc-400">
                    Ref: {billNotice.ref}
                  </div>
                )}
                <p className="text-sm text-zinc-600 dark:text-zinc-400">
                  {billNotice.method === 'online'
                    ? t.onlinePaidDesc
                    : t.cashRequestedDesc}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setBillModalOpen(false);
                      setPrintableBill(billNotice.receiptPayload);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-800 dark:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>{t.printBillBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setBillModalOpen(false)}
                    className="px-5 py-2 rounded-lg text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-contrast)',
                    }}
                  >
                    {t.closeLabel}
                  </button>
                </div>
              </div>
            ) : tableBillOrders.length === 0 ? (
              <div className="py-8 text-center space-y-3">
                <p className="text-sm text-zinc-500 dark:text-zinc-400">{t.tableBillEmpty}</p>
                <button
                  type="button"
                  onClick={() => setBillModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-semibold cursor-pointer"
                >
                  {t.closeLabel}
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="divide-y divide-zinc-100 dark:divide-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-xl px-4">
                  {tableBillOrders.map((ord) => (
                    <div key={ord.id} className="py-3 space-y-1 text-xs">
                      <div className="flex justify-between font-semibold text-zinc-900 dark:text-zinc-100">
                        <span className="font-mono-num">{ord.id}</span>
                        <span className="font-mono-num">₹{ord.total}</span>
                      </div>
                      <div className="text-zinc-500 dark:text-zinc-400">
                        {ord.items
                          .map((i) => `${i.qty}× ${language === 'hi' ? i.nameHi : i.name}`)
                          .join(', ')}
                      </div>
                      {ord.paymentStatus === 'cash_requested' && (
                        <div className="text-amber-700 dark:text-amber-300 font-medium">
                          {t.paymentCashRequested}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between gap-3 pt-2 border-t border-zinc-200 dark:border-zinc-800">
                  <div>
                    <span className="text-sm font-semibold text-zinc-700 dark:text-zinc-300 block">
                      {t.totalLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setBillModalOpen(false);
                        setPrintableBill(
                          buildCombinedTableReceiptPayload(
                            tableBillOrders,
                            activeTable ? activeTable.label : `${t.tableBadge} ${tableNumber}`,
                            language,
                            restaurant.name,
                            restaurant.location
                          )
                        );
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold hover:underline cursor-pointer mt-0.5"
                      style={{ color: 'var(--accent)' }}
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>{t.printBillBtn}</span>
                    </button>
                  </div>
                  <span className="font-mono-num text-2xl font-bold text-zinc-900 dark:text-zinc-50">
                    ₹{tableBillTotal}
                  </span>
                </div>

                {restaurant.upiId && (
                  <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3.5 flex items-center gap-4">
                    {restaurantUpiQr && (
                      <div className="bg-white p-1.5 rounded-lg border border-zinc-200 w-20 h-20 shrink-0">
                        <img
                          src={restaurantUpiQr}
                          alt={`UPI ${restaurant.upiId}`}
                          className="w-full h-full object-contain"
                        />
                      </div>
                    )}
                    <div className="min-w-0 text-xs space-y-0.5">
                      <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                        {t.payToRestaurantUpi}
                      </div>
                      <div className="font-mono-num text-zinc-600 dark:text-zinc-300 truncate">
                        {restaurant.upiId}
                      </div>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <button
                    type="button"
                    disabled={billSettling}
                    onClick={() => handlePayTableBill('online')}
                    className="p-3.5 rounded-xl text-left space-y-1 cursor-pointer transition-opacity disabled:opacity-50"
                    style={{
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-contrast)',
                    }}
                  >
                    <div className="flex items-center gap-2 text-xs font-bold">
                      <CreditCard className="w-4 h-4" />
                      <span>{t.payOnlineNow}</span>
                    </div>
                    <p className="text-[11px] opacity-90">{t.payOnlineDesc}</p>
                  </button>

                  <button
                    type="button"
                    disabled={billSettling}
                    onClick={() => handlePayTableBill('cash_at_table')}
                    className="p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-left space-y-1 text-zinc-900 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-700 cursor-pointer transition-colors disabled:opacity-50"
                  >
                    <div className="flex items-center gap-2 text-xs font-bold">
                      <Banknote className="w-4 h-4" />
                      <span>{t.payCashAtTable}</span>
                    </div>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      {t.payCashTableDesc}
                    </p>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      {/* Compact Mobile Bottom Cart & Bill Bar (<= 15% mobile height) */}
      {(cartItems.length > 0 || tableBillTotal > 0) && !confirmedOrder && !billModalOpen && (
        <div className="lg:hidden fixed bottom-0 inset-x-0 z-20 border-t border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-xs px-4 h-14 flex items-center justify-between gap-3">
          {cartItems.length > 0 ? (
            <>
              <div className="text-xs">
                <span className="font-mono-num font-bold text-zinc-900 dark:text-zinc-50">
                  {cartItems.reduce((s, c) => s + c.qty, 0)} {t.itemsCol} · ₹{totalPayable}
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  document.getElementById('customer-cart-box')?.scrollIntoView({ behavior: 'smooth' })
                }
                className="px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-contrast)',
                }}
              >
                {t.yourCart}
              </button>
            </>
          ) : (
            <>
              <div className="text-xs font-mono-num font-bold text-zinc-900 dark:text-zinc-50">
                {t.tableBillBtn} · ₹{tableBillTotal}
              </div>
              <button
                type="button"
                onClick={() => {
                  setBillNotice(null);
                  setBillModalOpen(true);
                  loadTableBill();
                }}
                className="px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-contrast)',
                }}
              >
                {t.requestBillTitle}
              </button>
            </>
          )}
        </div>
      )}
      {printableBill && (
        <BillReceiptModal
          language={language}
          payload={printableBill}
          onClose={() => setPrintableBill(null)}
        />
      )}
    </div>
  );
};
