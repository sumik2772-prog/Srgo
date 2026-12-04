import React, { useCallback, useEffect, useState } from 'react';
import {
  BadgePercent,
  ClipboardList,
  LogOut,
  Moon,
  QrCode,
  Sun,
  User,
  Utensils,
  Wallet,
} from 'lucide-react';
import { WelcomeSplash } from './components/WelcomeSplash';
import { AuthScreen } from './components/AuthScreen';
import { SubscriptionPaywall } from './components/SubscriptionPaywall';
import { AppOwnerConsole } from './components/AppOwnerConsole';
import { EventsPanel } from './components/EventsPanel';
import { MenuDashboardPanel } from './components/MenuDashboardPanel';
import { TableQrScannerPanel } from './components/TableQrScannerPanel';
import { OrdersPanel } from './components/OrdersPanel';
import { PaymentHistoryPanel } from './components/PaymentHistoryPanel';
import { AccountPanel } from './components/AccountPanel';
import { CustomerOrderView } from './components/CustomerOrderView';
import { SrgoLogo } from './components/SrgoLogo';
import { getCopy } from './i18n/translations';
import { COLOR_THEMES } from './lib/themes';
import { api, setAuthToken, type AuthResponse } from './lib/api';
import type {
  AdminRestaurantSummary,
  ColorThemeId,
  CustomerOrder,
  EventDiscount,
  Language,
  MenuItem,
  OrderStatus,
  PaymentStatus,
  PlatformSubscriptionConfig,
  RestaurantConfig,
  SubscriptionPaymentRecord,
  ThemeMode,
} from './types';

type OwnerTab = 'events' | 'menu' | 'tables' | 'orders' | 'payments' | 'account';
type AppScreen = 'welcome' | 'auth' | 'owner' | 'admin' | 'customer';

function readInitialTableParam(): { table: number | null; rId?: string } {
  try {
    const params = new URLSearchParams(window.location.search);
    const tParam = params.get('table');
    const rParam = params.get('r') || undefined;
    if (tParam && Number(tParam) > 0) {
      return { table: Number(tParam), rId: rParam };
    }
    return { table: null, rId: rParam };
  } catch {
    return { table: null };
  }
}

export default function App() {
  const initialQuery = readInitialTableParam();
  const [screen, setScreen] = useState<AppScreen>('welcome');
  const [pendingCustomerTable, setPendingCustomerTable] = useState<number | null>(
    initialQuery.table
  );

  // Preferences state synced to <html>
  const [language, setLanguage] = useState<Language>('en');
  const [themeMode, setThemeMode] = useState<ThemeMode>('light');
  const [colorTheme, setColorTheme] = useState<ColorThemeId>('saffron');

  // Owner Auth + Restaurant Data
  const [owner, setOwner] = useState<AuthResponse['owner'] | null>(null);
  const [restaurant, setRestaurant] = useState<RestaurantConfig | null>(null);
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [activeTab, setActiveTab] = useState<OwnerTab>('events');

  // App Owner Admin Session
  const [adminPricing, setAdminPricing] = useState<PlatformSubscriptionConfig | null>(null);
  const [adminRestaurants, setAdminRestaurants] = useState<AdminRestaurantSummary[]>([]);
  const [adminPayments, setAdminPayments] = useState<SubscriptionPaymentRecord[]>([]);

  // Keep <html> classes & data-color-theme attribute synced
  useEffect(() => {
    const root = document.documentElement;
    if (themeMode === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.setAttribute('data-color-theme', colorTheme);
  }, [themeMode, colorTheme]);

  // Fetch public restaurant data for customer QR mode
  const loadPublicRestaurant = useCallback(async (rId?: string) => {
    try {
      const res = await api.getPublicRestaurant(rId);
      setRestaurant((prev) => prev || res.restaurant);
    } catch {
      // handled gracefully
    }
  }, []);

  useEffect(() => {
    if (initialQuery.table !== null) {
      loadPublicRestaurant(initialQuery.rId);
    }
  }, [initialQuery.table, initialQuery.rId, loadPublicRestaurant]);

  const fetchOwnerOrders = useCallback(async () => {
    try {
      const res = await api.getOrders();
      setOrders(res.orders);
    } catch {
      // ignore if subscription locked or unauthenticated
    }
  }, []);

  const handleWelcomeDone = useCallback(() => {
    setScreen((curr) => {
      if (curr !== 'welcome') return curr;
      if (pendingCustomerTable !== null) return 'customer';
      if (adminPricing) return 'admin';
      return owner ? 'owner' : 'auth';
    });
  }, [pendingCustomerTable, owner, adminPricing]);

  const handleAuthSuccess = async (auth: AuthResponse) => {
    setAuthToken(auth.token);
    setAdminPricing(null);
    setOwner(auth.owner);
    setRestaurant(auth.restaurant);
    setLanguage(auth.restaurant.language);
    setThemeMode(auth.restaurant.themeMode);
    setColorTheme(auth.restaurant.colorTheme);
    setActiveTab('events');
    setScreen('owner');
    if (auth.restaurant.subscription.active) {
      await fetchOwnerOrders();
    }
  };

  const handleAdminAuthSuccess = (data: {
    token: string;
    pricing: PlatformSubscriptionConfig;
    restaurants: AdminRestaurantSummary[];
    payments: SubscriptionPaymentRecord[];
  }) => {
    setAuthToken(data.token);
    setOwner(null);
    setAdminPricing(data.pricing);
    setAdminRestaurants(data.restaurants);
    setAdminPayments(data.payments);
    setScreen('admin');
  };

  const handleLogout = () => {
    setAuthToken(null);
    setOwner(null);
    setAdminPricing(null);
    setAdminRestaurants([]);
    setAdminPayments([]);
    setOrders([]);
    setScreen('auth');
  };

  const handleLanguageChange = async (next: Language) => {
    setLanguage(next);
    if (owner) {
      try {
        const res = await api.updateSettings({ language: next });
        setRestaurant(res.restaurant);
      } catch {
        // local state updated
      }
    }
  };

  const handleThemeModeChange = async (next: ThemeMode) => {
    setThemeMode(next);
    if (owner) {
      try {
        const res = await api.updateSettings({ themeMode: next });
        setRestaurant(res.restaurant);
      } catch {
        // local state updated
      }
    }
  };

  const handleColorThemeChange = async (next: ColorThemeId) => {
    setColorTheme(next);
    if (owner) {
      try {
        const res = await api.updateSettings({ colorTheme: next });
        setRestaurant(res.restaurant);
      } catch {
        // local state updated
      }
    }
  };

  const openCustomerMode = async (tableNum: number | null) => {
    if (!restaurant) {
      await loadPublicRestaurant();
    }
    setPendingCustomerTable(tableNum);
    setScreen('customer');
  };

  if (screen === 'welcome') {
    return <WelcomeSplash language={language} onContinue={handleWelcomeDone} />;
  }

  if (screen === 'customer' && restaurant) {
    return (
      <CustomerOrderView
        restaurant={restaurant}
        initialTableNumber={pendingCustomerTable}
        language={language}
        themeMode={themeMode}
        isOwnerLoggedIn={Boolean(owner)}
        onChangeLanguage={handleLanguageChange}
        onChangeThemeMode={handleThemeModeChange}
        onBackToOwner={() => {
          setPendingCustomerTable(null);
          setScreen(owner ? 'owner' : 'auth');
        }}
        onOrderCreated={(ord) => {
          setOrders((prev) => [ord, ...prev]);
        }}
        onTableOrdersUpdated={fetchOwnerOrders}
      />
    );
  }

  if (screen === 'admin' && adminPricing) {
    return (
      <AppOwnerConsole
        language={language}
        themeMode={themeMode}
        colorTheme={colorTheme}
        pricing={adminPricing}
        restaurants={adminRestaurants}
        payments={adminPayments}
        onChangeLanguage={handleLanguageChange}
        onChangeThemeMode={handleThemeModeChange}
        onChangeColorTheme={handleColorThemeChange}
        onSavePricing={async (patch) => {
          const res = await api.updateAdminPricing(patch);
          setAdminPricing(res.pricing);
        }}
        onToggleRestaurantAccess={async (restaurantId, active) => {
          const res = await api.setRestaurantSubscription(restaurantId, active);
          setAdminRestaurants(res.restaurants);
        }}
        onRefreshOverview={async () => {
          const res = await api.getAdminOverview();
          setAdminPricing(res.pricing);
          setAdminRestaurants(res.restaurants);
          setAdminPayments(res.payments);
        }}
        onLogout={handleLogout}
      />
    );
  }

  if (screen === 'auth' || !owner || !restaurant) {
    return (
      <AuthScreen
        language={language}
        themeMode={themeMode}
        colorTheme={colorTheme}
        onChangeLanguage={handleLanguageChange}
        onChangeThemeMode={handleThemeModeChange}
        onChangeColorTheme={handleColorThemeChange}
        onAuthSuccess={handleAuthSuccess}
        onAdminAuthSuccess={handleAdminAuthSuccess}
      />
    );
  }

  // Hard Subscription Paywall: Restaurant Owner cannot open app until subscription is paid!
  if (!restaurant.subscription.active) {
    return (
      <SubscriptionPaywall
        restaurant={restaurant}
        ownerName={owner.ownerName}
        language={language}
        themeMode={themeMode}
        onChangeLanguage={handleLanguageChange}
        onChangeThemeMode={handleThemeModeChange}
        onActivated={async (updated) => {
          setRestaurant(updated);
          await fetchOwnerOrders();
        }}
        onLogout={handleLogout}
      />
    );
  }

  const t = getCopy(language);

  const navItems: Array<{ id: OwnerTab; label: string; icon: React.ReactNode }> = [
    { id: 'events', label: t.navEvents, icon: <BadgePercent className="w-4 h-4" /> },
    { id: 'menu', label: t.navMenu, icon: <Utensils className="w-4 h-4" /> },
    { id: 'tables', label: t.navQrTables, icon: <QrCode className="w-4 h-4" /> },
    { id: 'orders', label: t.navOrders, icon: <ClipboardList className="w-4 h-4" /> },
    { id: 'payments', label: t.navPayments, icon: <Wallet className="w-4 h-4" /> },
    { id: 'account', label: t.navAccount, icon: <User className="w-4 h-4" /> },
  ];

  const handleSaveProfile = async (patch: {
    name: string;
    ownerName: string;
    upiId: string;
    location: string;
  }) => {
    const res = await api.updateSettings(patch);
    setRestaurant(res.restaurant);
    setOwner((prev) => (prev ? { ...prev, ownerName: res.restaurant.ownerName } : prev));
  };

  const handleSaveEvents = async (events: EventDiscount[]) => {
    const res = await api.saveEvents(events);
    setRestaurant(res.restaurant);
  };

  const handleAddDish = async (item: Omit<MenuItem, 'id'>) => {
    const res = await api.addMenuItem(item);
    setRestaurant(res.restaurant);
  };

  const handleUpdateDish = async (item: MenuItem) => {
    const res = await api.updateMenuItem(item);
    setRestaurant(res.restaurant);
  };

  const handleDeleteDish = async (id: string) => {
    const res = await api.deleteMenuItem(id);
    setRestaurant(res.restaurant);
  };

  const handleCreateTable = async (body: { number?: number; label?: string; seats?: number }) => {
    const res = await api.createTable(body);
    setRestaurant(res.restaurant);
  };

  const handleDeleteTable = async (id: string) => {
    const res = await api.deleteTable(id);
    setRestaurant(res.restaurant);
  };

  const handleUpdateOrderStatus = async (id: string, status: OrderStatus) => {
    const res = await api.updateOrderStatus(id, status);
    setOrders((prev) => prev.map((o) => (o.id === id ? res.order : o)));
  };

  const handleUpdateOrderPayment = async (id: string, paymentStatus: PaymentStatus) => {
    const res = await api.updateOrderPayment(id, paymentStatus);
    setOrders((prev) => prev.map((o) => (o.id === id ? res.order : o)));
  };

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-50 flex flex-col">
      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
        <div className="max-w-[1440px] mx-auto px-4 md:px-6 h-16 flex items-center justify-between gap-8">
          <SrgoLogo size="md" />

          <nav className="hidden md:flex items-center gap-5 text-sm font-medium overflow-x-auto">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  if (item.id === 'orders' || item.id === 'payments') fetchOwnerOrders();
                }}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                  activeTab === item.id
                    ? 'text-zinc-900 dark:text-zinc-50 font-semibold'
                    : 'border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                }`}
                style={
                  activeTab === item.id
                    ? { borderColor: 'var(--accent)' }
                    : undefined
                }
              >
                {item.label}
              </button>
            ))}
          </nav>

          <button
            type="button"
            onClick={() => openCustomerMode(restaurant.tables[0]?.number || 1)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-contrast)',
            }}
          >
            <QrCode className="w-4 h-4" />
            <span>{t.customerPreview}</span>
          </button>
        </div>
      </header>

      {/* Main Sidebar + Content Canvas */}
      <div className="flex-1 max-w-[1440px] w-full mx-auto flex flex-col lg:flex-row">
        <aside className="lg:w-64 shrink-0 border-b lg:border-b-0 lg:border-r border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 md:p-5 flex flex-col justify-between gap-6">
          <div className="space-y-6">
            <div className="pb-4 border-b border-zinc-100 dark:border-zinc-800">
              <div className="text-xs text-zinc-500 dark:text-zinc-400">
                {t.restaurantLabel}
              </div>
              <div className="font-display text-base font-bold text-zinc-900 dark:text-zinc-50 truncate mt-0.5">
                {restaurant.name}
              </div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                {owner.ownerName}
              </div>
            </div>

            <nav className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-1 gap-1.5">
              {navItems.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      if (item.id === 'orders' || item.id === 'payments') fetchOwnerOrders();
                    }}
                    className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      isActive
                        ? 'text-zinc-900 dark:text-zinc-50 bg-zinc-100 dark:bg-zinc-800'
                        : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-800/50 hover:text-zinc-900 dark:hover:text-zinc-100'
                    }`}
                  >
                    <span style={isActive ? { color: 'var(--accent)' } : undefined}>
                      {item.icon}
                    </span>
                    <span className="truncate flex-1 text-left">{item.label}</span>
                    {item.id === 'orders' && orders.length > 0 && (
                      <span className="font-mono-num text-[11px] text-zinc-500 dark:text-zinc-400">
                        {orders.length}
                      </span>
                    )}
                    {item.id === 'payments' && orders.length > 0 && (
                      <span className="font-mono-num text-[11px] text-zinc-500 dark:text-zinc-400">
                        {
                          orders.filter(
                            (o) =>
                              o.paymentStatus === 'paid_online' ||
                              o.paymentStatus === 'cash_collected'
                          ).length
                        }
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="pt-4 border-t border-zinc-100 dark:border-zinc-800 space-y-4">
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                {t.languageLabel}
              </div>
              <div className="grid grid-cols-2 gap-1 p-1 bg-zinc-100 dark:bg-zinc-800 rounded-lg">
                <button
                  type="button"
                  onClick={() => handleLanguageChange('en')}
                  className={`py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    language === 'en'
                      ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-50 shadow-xs'
                      : 'text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => handleLanguageChange('hi')}
                  className={`py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    language === 'hi'
                      ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-50 shadow-xs'
                      : 'text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  हिंदी
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                {t.themeModeLabel}
              </span>
              <button
                type="button"
                onClick={() =>
                  handleThemeModeChange(themeMode === 'light' ? 'dark' : 'light')
                }
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-800 dark:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
              >
                {themeMode === 'light' ? (
                  <>
                    <Moon className="w-3.5 h-3.5" />
                    <span>{t.darkMode}</span>
                  </>
                ) : (
                  <>
                    <Sun className="w-3.5 h-3.5" />
                    <span>{t.lightMode}</span>
                  </>
                )}
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                {t.colorThemeLabel}
              </div>
              <div className="flex items-center gap-2">
                {COLOR_THEMES.map((ct) => (
                  <button
                    key={ct.id}
                    type="button"
                    title={language === 'hi' ? ct.labelHi : ct.labelEn}
                    onClick={() => handleColorThemeChange(ct.id)}
                    className={`w-6 h-6 rounded-full transition-transform cursor-pointer ${
                      colorTheme === ct.id
                        ? 'ring-2 ring-offset-2 ring-zinc-900 dark:ring-zinc-100 dark:ring-offset-zinc-900 scale-110'
                        : 'opacity-80 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: ct.swatch }}
                  />
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{t.logout}</span>
            </button>
          </div>
        </aside>

        <main className="flex-1 min-w-0 p-4 md:p-8">
          {activeTab === 'events' && (
            <EventsPanel
              language={language}
              events={restaurant.events}
              menuCount={restaurant.menu.length}
              tablesCount={restaurant.tables.length}
              liveOrdersCount={orders.length}
              onSaveEvents={handleSaveEvents}
            />
          )}

          {activeTab === 'menu' && (
            <MenuDashboardPanel
              language={language}
              menu={restaurant.menu}
              onAddDish={handleAddDish}
              onUpdateDish={handleUpdateDish}
              onDeleteDish={handleDeleteDish}
            />
          )}

          {activeTab === 'tables' && (
            <TableQrScannerPanel
              language={language}
              restaurantId={restaurant.id}
              tables={restaurant.tables}
              onCreateTable={handleCreateTable}
              onDeleteTable={handleDeleteTable}
              onOpenCustomerTable={(num) => openCustomerMode(num)}
            />
          )}

          {activeTab === 'orders' && (
            <OrdersPanel
              language={language}
              orders={orders}
              restaurantName={restaurant.name}
              restaurantLocation={restaurant.location}
              onRefresh={fetchOwnerOrders}
              onUpdateStatus={handleUpdateOrderStatus}
              onUpdatePayment={handleUpdateOrderPayment}
              onOpenPaymentHistory={() => {
                setActiveTab('payments');
                fetchOwnerOrders();
              }}
            />
          )}

          {activeTab === 'payments' && (
            <PaymentHistoryPanel
              language={language}
              orders={orders}
              restaurantName={restaurant.name}
              restaurantLocation={restaurant.location}
              onRefresh={fetchOwnerOrders}
              onUpdatePayment={handleUpdateOrderPayment}
            />
          )}

          {activeTab === 'account' && (
            <AccountPanel
              language={language}
              restaurant={restaurant}
              orders={orders}
              onSaveProfile={handleSaveProfile}
            />
          )}
        </main>
      </div>
    </div>
  );
}
