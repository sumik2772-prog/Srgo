import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  CreditCard,
  Lock,
  LogOut,
  Moon,
  QrCode,
  ShieldCheck,
  Sparkles,
  Sun,
} from 'lucide-react';
import { SrgoLogo } from './SrgoLogo';
import { getCopy } from '../i18n/translations';
import { api } from '../lib/api';
import type { Language, RestaurantConfig, ThemeMode } from '../types';

interface SubscriptionPaywallProps {
  restaurant: RestaurantConfig;
  ownerName: string;
  language: Language;
  themeMode: ThemeMode;
  onChangeLanguage: (lang: Language) => void;
  onChangeThemeMode: (mode: ThemeMode) => void;
  onActivated: (updated: RestaurantConfig) => void;
  onLogout: () => void;
}

export const SubscriptionPaywall: React.FC<SubscriptionPaywallProps> = ({
  restaurant,
  ownerName,
  language,
  themeMode,
  onChangeLanguage,
  onChangeThemeMode,
  onActivated,
  onLogout,
}) => {
  const t = getCopy(language);
  const [quote, setQuote] = useState<{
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
  } | null>(null);
  const [method, setMethod] = useState<'upi' | 'card'>('upi');
  const [upiQrDataUrl, setUpiQrDataUrl] = useState<string>('');
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getSubscriptionQuote()
      .then((res) => setQuote(res.quote))
      .catch((err) =>
        setError(err instanceof Error ? err.message : 'Unable to load pricing')
      );
  }, []);

  useEffect(() => {
    if (!quote) return;
    const upiUri = `upi://pay?pa=${encodeURIComponent(quote.payeeUpiId)}&pn=${encodeURIComponent(
      quote.payeeName
    )}&am=${quote.finalPrice}&cu=INR&tn=${encodeURIComponent('SRGO App Subscription')}`;
    let cancelled = false;
    QRCode.toDataURL(upiUri, {
      width: 240,
      margin: 2,
      color: { dark: '#18181b', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) setUpiQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [quote]);

  const handlePayAndUnlock = async () => {
    setError(null);
    setPaying(true);
    try {
      const res = await api.paySubscription(method);
      onActivated(res.restaurant);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment failed');
    } finally {
      setPaying(false);
    }
  };

  const featuresList =
    (language === 'hi' ? quote?.planFeaturesHi : quote?.planFeatures)
      ?.split(',')
      .map((s) => s.trim())
      .filter(Boolean) || [];

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-50 flex flex-col">
      {/* Strict 3-Zone Header */}
      <header className="border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <SrgoLogo size="md" />

          <div className="hidden sm:flex items-center gap-2 text-xs font-medium text-zinc-500 dark:text-zinc-400">
            <Lock className="w-3.5 h-3.5" />
            <span>{restaurant.name}</span>
            <span aria-hidden="true">·</span>
            <span>{ownerName}</span>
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

      <main className="flex-1 max-w-4xl w-full mx-auto px-6 py-8 md:py-12 flex flex-col justify-center">
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 md:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                <Lock className="w-3.5 h-3.5" />
                <span>{t.paywallLockedNote}</span>
              </div>
              <h1 className="font-display text-2xl md:text-3xl font-bold text-zinc-900 dark:text-zinc-50">
                {t.paywallTitle}
              </h1>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 max-w-xl">
                {t.paywallSubtitle}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 p-1 bg-zinc-100 dark:bg-zinc-800 rounded-lg">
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
                className="p-2 rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 cursor-pointer"
                aria-label={t.themeModeLabel}
              >
                {themeMode === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          {quote && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pt-5 border-t border-zinc-200 dark:border-zinc-800">
              {/* Left: Features + Direct Payout Receiver + Price Breakdown */}
              <div className="md:col-span-6 space-y-5">
                <div className="space-y-3">
                  <div className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                    {t.paywallIncluded}
                  </div>
                  <ul className="space-y-2">
                    {featuresList.map((feat) => (
                      <li
                        key={feat}
                        className="flex items-start gap-2 text-sm text-zinc-800 dark:text-zinc-200"
                      >
                        <Check
                          className="w-4 h-4 mt-0.5 shrink-0"
                          style={{ color: 'var(--accent)' }}
                        />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Price Breakdown */}
                <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-2.5 text-xs">
                  {quote.festivalApplied && (
                    <div className="flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
                      <Sparkles className="w-4 h-4 shrink-0" />
                      <span>
                        {language === 'hi' ? quote.festivalTitleHi : quote.festivalTitle} ·{' '}
                        {t.paywallFestivalBadge}
                      </span>
                    </div>
                  )}

                  <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
                    <span>
                      {t.paywallBasePrice} (
                      {quote.billingCycle === 'yearly' ? t.yearly : t.monthly})
                    </span>
                    <span className="font-mono-num font-semibold">₹{quote.basePrice}</span>
                  </div>

                  {quote.festivalApplied && quote.discountAmount > 0 && (
                    <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-semibold">
                      <span>{t.paywallFestivalDiscount}</span>
                      <span className="font-mono-num">-₹{quote.discountAmount}</span>
                    </div>
                  )}

                  <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800 flex items-baseline justify-between">
                    <span className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
                      {t.paywallFinalPayable}
                    </span>
                    <span className="font-mono-num text-3xl font-extrabold text-zinc-900 dark:text-zinc-50">
                      ₹{quote.finalPrice}
                    </span>
                  </div>
                </div>

                {/* Direct Payout to App Owner Verification */}
                <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex items-start gap-2.5 text-xs">
                  <ShieldCheck className="w-4 h-4 mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <div>
                    <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                      {t.payingDirectTo}: {quote.payeeName}
                    </div>
                    <div className="font-mono-num text-zinc-500 dark:text-zinc-400">
                      UPI: {quote.payeeUpiId}
                    </div>
                  </div>
                </div>
              </div>

              {/* Right: Payment Mode + Direct App Owner UPI QR + Pay Action */}
              <div className="md:col-span-6 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-5 flex flex-col justify-between gap-4">
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-1 p-1 bg-zinc-200/70 dark:bg-zinc-800 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setMethod('upi')}
                      className={`py-2 px-3 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                        method === 'upi'
                          ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-50 shadow-xs'
                          : 'text-zinc-600 dark:text-zinc-400'
                      }`}
                    >
                      <QrCode className="w-3.5 h-3.5" />
                      <span>{t.payViaUpiQr}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setMethod('card')}
                      className={`py-2 px-3 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                        method === 'card'
                          ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-50 shadow-xs'
                          : 'text-zinc-600 dark:text-zinc-400'
                      }`}
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      <span>{t.payViaCard}</span>
                    </button>
                  </div>

                  {method === 'upi' ? (
                    <div className="flex flex-col items-center text-center space-y-2.5 py-2">
                      <div className="bg-white p-2.5 rounded-xl border border-zinc-200 w-40 h-40 flex items-center justify-center">
                        {upiQrDataUrl ? (
                          <img
                            src={upiQrDataUrl}
                            alt={`UPI QR ${quote.payeeUpiId}`}
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          <QrCode className="w-16 h-16 text-zinc-300" />
                        )}
                      </div>
                      <div className="font-mono-num text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                        {quote.payeeUpiId}
                      </div>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 max-w-xs">
                        {t.scanUpiQrHint}
                      </p>
                    </div>
                  ) : (
                    <div className="py-6 text-center space-y-2">
                      <CreditCard className="w-10 h-10 mx-auto text-zinc-400" />
                      <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        {t.payViaCard}
                      </div>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        {t.payingDirectTo} · {quote.payeeName}
                      </p>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  disabled={paying}
                  onClick={handlePayAndUnlock}
                  className="w-full h-11 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-2 transition-opacity disabled:opacity-50 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-contrast)',
                  }}
                >
                  <CreditCard className="w-4 h-4" />
                  <span>
                    {t.paywallPayBtn} (₹{quote.finalPrice})
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
