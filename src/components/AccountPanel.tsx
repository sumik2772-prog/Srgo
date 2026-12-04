import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  LocateFixed,
  MapPin,
  QrCode,
  ShieldCheck,
  User,
} from 'lucide-react';
import { getCopy } from '../i18n/translations';
import type { CustomerOrder, Language, RestaurantConfig } from '../types';

interface AccountPanelProps {
  language: Language;
  restaurant: RestaurantConfig;
  orders: CustomerOrder[];
  onSaveProfile: (patch: {
    name: string;
    ownerName: string;
    upiId: string;
    location: string;
  }) => Promise<void>;
}

export const AccountPanel: React.FC<AccountPanelProps> = ({
  language,
  restaurant,
  orders,
  onSaveProfile,
}) => {
  const t = getCopy(language);
  const [name, setName] = useState(restaurant.name);
  const [ownerName, setOwnerName] = useState(restaurant.ownerName);
  const [upiId, setUpiId] = useState(restaurant.upiId || '');
  const [location, setLocation] = useState(restaurant.location || '');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);

  const paymentSummary = useMemo(() => {
    const received = orders.filter(
      (o) => o.paymentStatus === 'paid_online' || o.paymentStatus === 'cash_collected'
    );
    const onlineTotal = received
      .filter((o) => o.paymentStatus === 'paid_online')
      .reduce((s, o) => s + o.total, 0);
    const cashTotal = received
      .filter((o) => o.paymentStatus === 'cash_collected')
      .reduce((s, o) => s + o.total, 0);
    const pendingTotal = orders
      .filter((o) => o.paymentStatus === 'unpaid' || o.paymentStatus === 'cash_requested')
      .reduce((s, o) => s + o.total, 0);

    return {
      received,
      onlineTotal,
      cashTotal,
      totalReceived: onlineTotal + cashTotal,
      pendingTotal,
    };
  }, [orders]);

  const handleUseCurrentLocation = () => {
    setGpsError(null);
    if (!navigator.geolocation) {
      setGpsError(t.gpsNotAvailable);
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = `${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`;
        setLocation((prev) =>
          prev.trim() && !prev.includes(',') ? `${prev.trim()} (${coords})` : coords
        );
        setGpsLoading(false);
      },
      () => {
        setGpsError(t.gpsNotAvailable);
        setGpsLoading(false);
      },
      { timeout: 8000 }
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !ownerName.trim()) return;
    setSaving(true);
    try {
      await onSaveProfile({
        name: name.trim(),
        ownerName: ownerName.trim(),
        upiId: upiId.trim(),
        location: location.trim(),
      });
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 2200);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold text-zinc-900 dark:text-zinc-50 tracking-tight">
            {t.accountHeader}
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1 max-w-2xl">
            {t.accountLead}
          </p>
        </div>

        {savedNotice && (
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 px-3 py-1.5 rounded-lg shrink-0">
            <Check className="w-3.5 h-3.5" />
            <span>{t.savedToast}</span>
          </div>
        )}
      </div>

      {/* 4-Column Payments Received KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-zinc-200 dark:border-zinc-800 rounded-xl bg-white dark:bg-zinc-900 divide-y lg:divide-y-0 lg:divide-x divide-zinc-200 dark:divide-zinc-800">
        <div className="p-4 md:p-5">
          <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            {t.totalReceivedLabel}
          </div>
          <div className="font-mono-num text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-1">
            ₹{paymentSummary.totalReceived}
          </div>
        </div>
        <div className="p-4 md:p-5">
          <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            {t.onlineReceivedLabel}
          </div>
          <div className="font-mono-num text-2xl font-bold text-zinc-900 dark:text-zinc-50 mt-1">
            ₹{paymentSummary.onlineTotal}
          </div>
        </div>
        <div className="p-4 md:p-5">
          <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            {t.cashReceivedLabel}
          </div>
          <div className="font-mono-num text-2xl font-bold text-zinc-900 dark:text-zinc-50 mt-1">
            ₹{paymentSummary.cashTotal}
          </div>
        </div>
        <div className="p-4 md:p-5">
          <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            {t.pendingCollectionLabel}
          </div>
          <div className="font-mono-num text-2xl font-bold text-amber-700 dark:text-amber-300 mt-1">
            ₹{paymentSummary.pendingTotal}
          </div>
        </div>
      </div>

      {/* Restaurant & Owner Details + Subscription Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-5"
        >
          <div className="flex items-center gap-2">
            <User className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-50">
              {t.accountProfileTitle}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                {t.restaurantName}
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-sm text-zinc-900 dark:text-zinc-100"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                {t.ownerName}
              </label>
              <input
                type="text"
                required
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-sm text-zinc-900 dark:text-zinc-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                {t.contactLabel}
              </label>
              <input
                type="text"
                readOnly
                value={restaurant.contact}
                className="w-full h-10 px-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-800/60 font-mono-num text-sm text-zinc-600 dark:text-zinc-300 cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                {t.upiIdLabel}
              </label>
              <div className="relative">
                <QrCode className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  placeholder={t.upiIdPlaceholder}
                  className="w-full h-10 pl-9 pr-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 font-mono-num text-sm text-zinc-900 dark:text-zinc-100"
                />
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                {t.locationLabel}
              </label>
              <button
                type="button"
                disabled={gpsLoading}
                onClick={handleUseCurrentLocation}
                className="inline-flex items-center gap-1 text-xs font-semibold hover:underline cursor-pointer"
                style={{ color: 'var(--accent)' }}
              >
                <LocateFixed className="w-3.5 h-3.5" />
                <span>{t.useGpsBtn}</span>
              </button>
            </div>
            <div className="relative">
              <MapPin className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder={t.locationPlaceholder}
                className="w-full h-10 pl-9 pr-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-sm text-zinc-900 dark:text-zinc-100"
              />
            </div>
            {gpsError && (
              <p className="text-xs text-amber-700 dark:text-amber-300 mt-1.5">{gpsError}</p>
            )}
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-contrast)',
              }}
            >
              {t.saveChanges}
            </button>
          </div>
        </form>

        {/* Subscription Details Card */}
        <div className="lg:col-span-5 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-50">
              {t.subscriptionDetailsTitle}
            </h2>
          </div>

          <dl className="divide-y divide-zinc-100 dark:divide-zinc-800 text-xs">
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-zinc-500 dark:text-zinc-400">{t.adminColStatus}</dt>
              <dd className="font-semibold text-emerald-700 dark:text-emerald-400">
                {restaurant.subscription.active ? t.adminStatusActive : t.adminStatusLocked}
              </dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-zinc-500 dark:text-zinc-400">{t.adminColPaid}</dt>
              <dd className="font-mono-num font-bold text-zinc-900 dark:text-zinc-50">
                ₹{restaurant.subscription.paidAmount}
              </dd>
            </div>
            {restaurant.subscription.discountApplied > 0 && (
              <div className="py-3 flex justify-between gap-4">
                <dt className="text-zinc-500 dark:text-zinc-400">{t.paywallFestivalDiscount}</dt>
                <dd className="font-mono-num font-semibold text-emerald-600 dark:text-emerald-400">
                  -₹{restaurant.subscription.discountApplied}
                </dd>
              </div>
            )}
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-zinc-500 dark:text-zinc-400">{t.planRefLabel}</dt>
              <dd className="font-mono-num text-zinc-800 dark:text-zinc-200">
                {restaurant.subscription.paymentRef || '—'}
              </dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-zinc-500 dark:text-zinc-400">{t.planValidUntil}</dt>
              <dd className="font-mono-num text-zinc-800 dark:text-zinc-200">
                {restaurant.subscription.expiresAt
                  ? new Date(restaurant.subscription.expiresAt).toLocaleDateString()
                  : '—'}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Payments Received Ledger */}
      <section className="space-y-4">
        <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-50">
          {t.paymentsReceivedTitle}
        </h2>

        {paymentSummary.received.length === 0 ? (
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
            {t.noReceivedPayments}
          </div>
        ) : (
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                  <th className="py-3.5 px-4">{t.orderIdCol}</th>
                  <th className="py-3.5 px-4">{t.tableCol}</th>
                  <th className="py-3.5 px-4">{t.customerCol}</th>
                  <th className="py-3.5 px-4">{t.paymentCol}</th>
                  <th className="py-3.5 px-4">{t.paidAtLabel}</th>
                  <th className="py-3.5 px-4 text-right">{t.totalCol}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800 text-sm">
                {paymentSummary.received.map((ord) => (
                  <tr key={ord.id}>
                    <td className="py-3 px-4 font-mono-num font-semibold text-zinc-900 dark:text-zinc-100">
                      {ord.id}
                    </td>
                    <td className="py-3 px-4 text-zinc-700 dark:text-zinc-300">
                      {ord.tableLabel}
                    </td>
                    <td className="py-3 px-4 text-zinc-700 dark:text-zinc-300">
                      {ord.customerName}
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <div className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>
                          {ord.paymentStatus === 'paid_online'
                            ? t.paymentPaidOnline
                            : t.paymentCashCollected}
                        </span>
                      </div>
                      {ord.paymentRef && (
                        <div className="font-mono-num text-[11px] text-zinc-500 dark:text-zinc-400">
                          {ord.paymentRef}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono-num text-xs text-zinc-600 dark:text-zinc-300 whitespace-nowrap">
                      {new Date(ord.paidAt || ord.createdAt).toLocaleString(
                        language === 'hi' ? 'en-IN' : undefined,
                        {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        }
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num font-bold text-emerald-700 dark:text-emerald-400">
                      ₹{ord.total}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
