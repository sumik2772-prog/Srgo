import React, { useState } from 'react';
import {
  Check,
  Lock,
  LogOut,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Sun,
  Unlock,
} from 'lucide-react';
import { SrgoLogo } from './SrgoLogo';
import { getCopy } from '../i18n/translations';
import { COLOR_THEMES } from '../lib/themes';
import type {
  AdminRestaurantSummary,
  ColorThemeId,
  Language,
  PlatformSubscriptionConfig,
  SubscriptionPaymentRecord,
  ThemeMode,
} from '../types';

interface AppOwnerConsoleProps {
  language: Language;
  themeMode: ThemeMode;
  colorTheme: ColorThemeId;
  pricing: PlatformSubscriptionConfig;
  restaurants: AdminRestaurantSummary[];
  payments: SubscriptionPaymentRecord[];
  onChangeLanguage: (lang: Language) => void;
  onChangeThemeMode: (mode: ThemeMode) => void;
  onChangeColorTheme: (color: ColorThemeId) => void;
  onSavePricing: (patch: Partial<PlatformSubscriptionConfig>) => Promise<void>;
  onToggleRestaurantAccess: (restaurantId: string, active: boolean) => Promise<void>;
  onRefreshOverview: () => Promise<void>;
  onLogout: () => void;
}

export const AppOwnerConsole: React.FC<AppOwnerConsoleProps> = ({
  language,
  themeMode,
  colorTheme,
  pricing,
  restaurants,
  payments,
  onChangeLanguage,
  onChangeThemeMode,
  onChangeColorTheme,
  onSavePricing,
  onToggleRestaurantAccess,
  onRefreshOverview,
  onLogout,
}) => {
  const t = getCopy(language);
  const [draft, setDraft] = useState<PlatformSubscriptionConfig>({ ...pricing });
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const previewDiscount =
    draft.festivalDiscountActive && draft.basePrice > 0
      ? Math.min(
          draft.basePrice,
          draft.festivalDiscountType === 'percent'
            ? Math.round((draft.basePrice * draft.festivalDiscountValue) / 100)
            : draft.festivalDiscountValue
        )
      : 0;
  const previewFinal = Math.max(0, draft.basePrice - previewDiscount);

  const totalRevenue = payments.reduce((sum, p) => sum + p.paidAmount, 0);
  const activeCount = restaurants.filter((r) => r.subscription.active).length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSavePricing(draft);
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 2200);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-50 flex flex-col">
      {/* Strict 3-Zone Header */}
      <header className="sticky top-0 z-30 border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <SrgoLogo size="md" />

          <div className="hidden sm:flex items-center gap-3 text-xs font-semibold text-zinc-600 dark:text-zinc-300">
            <span>{t.adminHeader}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num">₹{pricing.basePrice}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num">{pricing.payeeUpiId}</span>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-800 dark:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer whitespace-nowrap shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{t.logout}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8 space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl md:text-3xl font-bold text-zinc-900 dark:text-zinc-50 tracking-tight">
              {t.adminHeader}
            </h1>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1 max-w-2xl">
              {t.adminLead}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onRefreshOverview}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-semibold text-zinc-700 dark:text-zinc-200 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{t.adminRefreshBtn}</span>
            </button>
            <div className="flex items-center gap-1 p-1 bg-zinc-200/70 dark:bg-zinc-800 rounded-lg">
              <button
                type="button"
                onClick={() => onChangeLanguage('en')}
                className={`px-2.5 py-1 text-xs font-semibold rounded cursor-pointer ${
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
                className={`px-2.5 py-1 text-xs font-semibold rounded cursor-pointer ${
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
            <div className="flex items-center gap-1.5">
              {COLOR_THEMES.map((ct) => (
                <button
                  key={ct.id}
                  type="button"
                  onClick={() => onChangeColorTheme(ct.id)}
                  className={`w-5 h-5 rounded-full cursor-pointer ${
                    colorTheme === ct.id
                      ? 'ring-2 ring-offset-2 ring-zinc-900 dark:ring-zinc-100'
                      : 'opacity-80 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: ct.swatch }}
                />
              ))}
            </div>
          </div>
        </div>

        {/* 4-Column Tabular KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 border border-zinc-200 dark:border-zinc-800 rounded-xl bg-white dark:bg-zinc-900 divide-y lg:divide-y-0 lg:divide-x divide-zinc-200 dark:divide-zinc-800">
          <div className="p-4 md:p-5">
            <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              {t.adminKpiRevenue}
            </div>
            <div className="font-mono-num text-2xl font-bold text-zinc-900 dark:text-zinc-50 mt-1">
              ₹{totalRevenue}
            </div>
          </div>
          <div className="p-4 md:p-5">
            <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              {t.adminKpiActiveSubs}
            </div>
            <div className="font-mono-num text-2xl font-bold text-zinc-900 dark:text-zinc-50 mt-1">
              {activeCount} / {restaurants.length}
            </div>
          </div>
          <div className="p-4 md:p-5">
            <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              {t.adminKpiCurrentPlan}
            </div>
            <div className="font-mono-num text-2xl font-bold text-zinc-900 dark:text-zinc-50 mt-1">
              ₹{pricing.basePrice}
            </div>
          </div>
          <div className="p-4 md:p-5">
            <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              {t.adminKpiOfferStatus}
            </div>
            <div className="font-mono-num text-2xl font-bold text-zinc-900 dark:text-zinc-50 mt-1">
              ₹{previewFinal}
            </div>
          </div>
        </div>

        {/* Subscription Charge, Payout UPI & First-Time Festival Discount Editor */}
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-0.5">
              <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-50 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                <span>{t.adminPricingTitle}</span>
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">{t.adminOnlyNote}</p>
            </div>
            {savedNotice && (
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 px-3 py-1.5 rounded-lg">
                <Check className="w-3.5 h-3.5" />
                <span>{t.savedToast}</span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                {t.adminBasePriceLabel}
              </label>
              <input
                type="number"
                min={0}
                required
                value={draft.basePrice}
                onChange={(e) => setDraft({ ...draft, basePrice: Number(e.target.value) })}
                className="w-full h-11 px-3.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 font-mono-num text-lg font-bold text-zinc-900 dark:text-zinc-50"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {[50, 99, 149, 299].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setDraft({ ...draft, basePrice: preset })}
                    className={`px-2.5 py-1 rounded text-xs font-mono-num font-semibold border cursor-pointer ${
                      draft.basePrice === preset
                        ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                        : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300'
                    }`}
                  >
                    ₹{preset}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                {t.adminBillingLabel}
              </label>
              <select
                value={draft.billingCycle}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    billingCycle: e.target.value === 'yearly' ? 'yearly' : 'monthly',
                  })
                }
                className="w-full h-11 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-sm text-zinc-900 dark:text-zinc-100"
              >
                <option value="monthly">{t.monthly}</option>
                <option value="yearly">{t.yearly}</option>
              </select>
            </div>

            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-4 flex flex-col justify-center">
              <div className="text-xs text-zinc-500 dark:text-zinc-400">
                {t.paywallFinalPayable}
              </div>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="font-mono-num text-2xl font-extrabold text-zinc-900 dark:text-zinc-50">
                  ₹{previewFinal}
                </span>
                {previewDiscount > 0 && (
                  <span className="font-mono-num text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
                    (Base ₹{draft.basePrice} - ₹{previewDiscount})
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Direct App Owner Payout UPI Settings */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-4 border-t border-zinc-200 dark:border-zinc-800">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                {t.payeeNameLabel}
              </label>
              <input
                type="text"
                required
                value={draft.payeeName}
                onChange={(e) => setDraft({ ...draft, payeeName: e.target.value })}
                placeholder="SRGO App Owner"
                className="w-full h-10 px-3.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-sm text-zinc-900 dark:text-zinc-100"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                {t.payeeUpiLabel}
              </label>
              <input
                type="text"
                required
                value={draft.payeeUpiId}
                onChange={(e) => setDraft({ ...draft, payeeUpiId: e.target.value })}
                placeholder="yourname@okaxis"
                className="w-full h-10 px-3.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 font-mono-num text-sm text-zinc-900 dark:text-zinc-100"
              />
            </div>
          </div>

          {/* Festival First-Time Discount Controls */}
          <div className="pt-5 border-t border-zinc-200 dark:border-zinc-800 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                <span className="font-display text-base font-bold text-zinc-900 dark:text-zinc-50">
                  {t.adminFestivalToggle}
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  setDraft({
                    ...draft,
                    festivalDiscountActive: !draft.festivalDiscountActive,
                  })
                }
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                  draft.festivalDiscountActive
                    ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                    : 'border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400'
                }`}
              >
                {draft.festivalDiscountActive ? t.activeLabel : t.pausedLabel}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  {t.adminFestivalTitleEn}
                </label>
                <input
                  type="text"
                  value={draft.festivalTitle}
                  onChange={(e) => setDraft({ ...draft, festivalTitle: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-sm text-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  {t.adminFestivalTitleHi}
                </label>
                <input
                  type="text"
                  value={draft.festivalTitleHi}
                  onChange={(e) => setDraft({ ...draft, festivalTitleHi: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-sm text-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  {t.adminFestivalType}
                </label>
                <select
                  value={draft.festivalDiscountType}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      festivalDiscountType: e.target.value === 'percent' ? 'percent' : 'flat',
                    })
                  }
                  className="w-full h-10 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-sm text-zinc-900 dark:text-zinc-100"
                >
                  <option value="flat">{t.flatOff}</option>
                  <option value="percent">{t.percentOff}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  {t.adminFestivalValue}
                </label>
                <input
                  type="number"
                  min={0}
                  value={draft.festivalDiscountValue}
                  onChange={(e) =>
                    setDraft({ ...draft, festivalDiscountValue: Number(e.target.value) })
                  }
                  className="w-full h-10 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 font-mono-num text-sm text-zinc-900 dark:text-zinc-100"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-lg text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-contrast)',
              }}
            >
              {t.adminSavePricing}
            </button>
          </div>
        </form>

        {/* Direct Subscription Payouts Ledger */}
        <section className="space-y-4">
          <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-50">
            {t.adminPaymentsTitle}
          </h2>
          {payments.length === 0 ? (
            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
              {t.adminNoPayments}
            </div>
          ) : (
            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-200 dark:border-zinc-800 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                    <th className="py-3.5 px-4">{t.adminColRestaurant}</th>
                    <th className="py-3.5 px-4">{t.adminColOwner}</th>
                    <th className="py-3.5 px-4">{t.adminColMethod}</th>
                    <th className="py-3.5 px-4">{t.adminColDate}</th>
                    <th className="py-3.5 px-4 text-right">{t.adminColPaid}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800 text-sm">
                  {payments.map((pay) => (
                    <tr key={pay.id}>
                      <td className="py-3 px-4 font-semibold text-zinc-900 dark:text-zinc-50">
                        {pay.restaurantName}
                      </td>
                      <td className="py-3 px-4 text-xs text-zinc-600 dark:text-zinc-300">
                        {pay.ownerName}
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <div className="font-mono-num font-semibold text-zinc-800 dark:text-zinc-200">
                          {pay.paymentRef}
                        </div>
                        <div className="text-zinc-500 dark:text-zinc-400">
                          {pay.paymentMethod.toUpperCase()} · {pay.paidToUpi}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs font-mono-num text-zinc-500 dark:text-zinc-400">
                        {new Date(pay.paidAt).toLocaleDateString()}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num font-bold text-emerald-700 dark:text-emerald-400">
                        ₹{pay.paidAmount}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Registered Restaurants & Subscription Status */}
        <section className="space-y-4">
          <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-50">
            {t.adminRestaurantsTitle}
          </h2>
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                  <th className="py-3.5 px-4">{t.adminColRestaurant}</th>
                  <th className="py-3.5 px-4">{t.adminColOwner}</th>
                  <th className="py-3.5 px-4">{t.adminColStatus}</th>
                  <th className="py-3.5 px-4 text-right">{t.adminColPaid}</th>
                  <th className="py-3.5 px-4 text-right">{t.adminColAction}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800 text-sm">
                {restaurants.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3.5 px-4 font-semibold text-zinc-900 dark:text-zinc-50">
                      {r.name}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-zinc-600 dark:text-zinc-300">
                      <div>{r.ownerName}</div>
                      <div className="font-mono-num text-zinc-400">{r.contact}</div>
                    </td>
                    <td className="py-3.5 px-4 text-xs font-semibold">
                      {r.subscription.active ? (
                        <span className="text-emerald-700 dark:text-emerald-400">
                          {t.adminStatusActive}
                        </span>
                      ) : (
                        <span className="text-amber-700 dark:text-amber-300">
                          {t.adminStatusLocked}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num font-bold">
                      ₹{r.subscription.paidAmount}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onToggleRestaurantAccess(r.id, !r.subscription.active)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-semibold hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
                      >
                        {r.subscription.active ? (
                          <>
                            <Lock className="w-3.5 h-3.5" />
                            <span>{t.adminRevokeBtn}</span>
                          </>
                        ) : (
                          <>
                            <Unlock className="w-3.5 h-3.5" />
                            <span>{t.adminGrantBtn}</span>
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
};
