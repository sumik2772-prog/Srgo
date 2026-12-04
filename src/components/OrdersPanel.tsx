import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Banknote,
  CheckCircle2,
  CreditCard,
  FileText,
  Printer,
  RefreshCw,
  Search,
} from 'lucide-react';
import { BillReceiptModal } from './BillReceiptModal';
import { getCopy } from '../i18n/translations';
import { buildSingleOrderReceiptPayload } from '../lib/billReceipt';
import { ORDER_STATUS_LABELS } from '../lib/themes';
import type { CustomerOrder, Language, OrderStatus, PaymentStatus } from '../types';

interface OrdersPanelProps {
  language: Language;
  orders: CustomerOrder[];
  restaurantName?: string;
  restaurantLocation?: string;
  onRefresh: () => void;
  onUpdateStatus: (id: string, status: OrderStatus) => Promise<void>;
  onUpdatePayment: (id: string, paymentStatus: PaymentStatus) => Promise<void>;
  onOpenPaymentHistory?: () => void;
}

type OrderFilter = 'all' | 'payment_received' | 'cash_pending' | OrderStatus;

const STATUS_STYLE: Record<OrderStatus, string> = {
  pending:
    'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900',
  preparing:
    'text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-900',
  served:
    'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900',
  paid: 'text-zinc-700 dark:text-zinc-300 bg-zinc-100 dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700',
};

function formatDateTime(iso: string | null | undefined, lang: Language): string {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleString(lang === 'hi' ? 'en-IN' : undefined, {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const OrdersPanel: React.FC<OrdersPanelProps> = ({
  language,
  orders,
  restaurantName = 'SRGO Restaurant',
  restaurantLocation = '',
  onRefresh,
  onUpdateStatus,
  onUpdatePayment,
  onOpenPaymentHistory,
}) => {
  const t = getCopy(language);
  const [filter, setFilter] = useState<OrderFilter>('all');
  const [search, setSearch] = useState('');
  const [receiptOrder, setReceiptOrder] = useState<CustomerOrder | null>(null);

  const cashPendingOrders = useMemo(
    () => orders.filter((o) => o.paymentStatus === 'cash_requested'),
    [orders]
  );

  const settledOrders = useMemo(
    () =>
      orders
        .filter((o) => o.paymentStatus === 'paid_online' || o.paymentStatus === 'cash_collected')
        .slice()
        .sort((a, b) => (b.paidAt || b.createdAt).localeCompare(a.paidAt || a.createdAt)),
    [orders]
  );

  const stats = useMemo(() => {
    const totalValue = orders.reduce((s, o) => s + o.total, 0);
    const cashPendingTotal = cashPendingOrders.reduce((s, o) => s + o.total, 0);
    const onlineTotal = settledOrders
      .filter((o) => o.paymentStatus === 'paid_online')
      .reduce((s, o) => s + o.total, 0);
    const cashTotal = settledOrders
      .filter((o) => o.paymentStatus === 'cash_collected')
      .reduce((s, o) => s + o.total, 0);

    return {
      totalValue,
      cashPendingTotal,
      onlineTotal,
      cashTotal,
      receivedTotal: onlineTotal + cashTotal,
      receivedCount: settledOrders.length,
    };
  }, [orders, cashPendingOrders, settledOrders]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((ord) => {
      if (filter === 'cash_pending' && ord.paymentStatus !== 'cash_requested') return false;
      if (
        filter === 'payment_received' &&
        ord.paymentStatus !== 'paid_online' &&
        ord.paymentStatus !== 'cash_collected'
      ) {
        return false;
      }
      if (
        filter !== 'all' &&
        filter !== 'cash_pending' &&
        filter !== 'payment_received' &&
        ord.status !== filter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        ord.id.toLowerCase().includes(q) ||
        ord.tableLabel.toLowerCase().includes(q) ||
        ord.customerName.toLowerCase().includes(q) ||
        ord.items.some(
          (it) =>
            it.name.toLowerCase().includes(q) || it.nameHi.toLowerCase().includes(q)
        )
      );
    });
  }, [orders, filter, search]);

  return (
    <div className="space-y-6">
      {/* Header + Mode Tabs */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold text-zinc-900 dark:text-zinc-50 tracking-tight">
            {t.ordersHeader}
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1 max-w-2xl">
            {t.ordersLead}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onOpenPaymentHistory && (
            <button
              type="button"
              onClick={onOpenPaymentHistory}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-semibold text-zinc-800 dark:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>{t.viewFullPaymentHistory}</span>
              <span className="font-mono-num text-[11px] opacity-75">
                ({settledOrders.length})
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-semibold text-zinc-800 dark:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{t.refreshOrders}</span>
          </button>
        </div>
      </div>

      {/* 4-Column Tabular KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-zinc-200 dark:border-zinc-800 rounded-xl bg-white dark:bg-zinc-900 divide-y lg:divide-y-0 lg:divide-x divide-zinc-200 dark:divide-zinc-800">
        <div className="p-4">
          <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            {t.ordersKpiTotal}
          </div>
          <div className="font-mono-num text-2xl font-bold text-zinc-900 dark:text-zinc-50 mt-1">
            {orders.length}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            {t.ordersKpiRevenue}
          </div>
          <div className="font-mono-num text-2xl font-bold text-zinc-900 dark:text-zinc-50 mt-1">
            ₹{stats.totalValue}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            {t.ordersKpiCashPending}
          </div>
          <div className="font-mono-num text-2xl font-bold text-amber-700 dark:text-amber-300 mt-1">
            ₹{stats.cashPendingTotal}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            {t.paymentsReceivedTitle}
          </div>
          <div className="font-mono-num text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-1">
            ₹{stats.receivedTotal}
          </div>
        </div>
      </div>

      <div className="space-y-5">
          {/* Cash Collection at Table Action Strip */}
          {cashPendingOrders.length > 0 && (
            <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-900 dark:text-amber-200">
                <Banknote className="w-4 h-4" />
                <span>{t.cashAlertTitle}</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {cashPendingOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-amber-200 dark:border-amber-900/70 bg-white dark:bg-zinc-900 px-3.5 py-2.5"
                  >
                    <div className="text-xs">
                      <span className="font-bold text-zinc-900 dark:text-zinc-50">
                        {ord.tableLabel}
                      </span>
                      <span className="mx-1.5 text-zinc-400">·</span>
                      <span className="font-mono-num font-bold text-zinc-900 dark:text-zinc-50">
                        ₹{ord.total}
                      </span>
                      <span className="mx-1.5 text-zinc-400">·</span>
                      <span className="font-mono-num text-zinc-500 dark:text-zinc-400">
                        {ord.id}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onUpdatePayment(ord.id, 'cash_collected')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                      style={{
                        backgroundColor: 'var(--accent)',
                        color: 'var(--accent-contrast)',
                      }}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{t.collectCashBtn}</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Search & Status Filter Bar */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="relative max-w-sm w-full">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t.ordersSearchPlaceholder}
                className="w-full h-10 pl-9 pr-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-900/15"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-zinc-100 dark:bg-zinc-800/80 rounded-xl overflow-x-auto">
              <button
                type="button"
                onClick={() => setFilter('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === 'all'
                    ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-50 shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400'
                }`}
              >
                {t.filterAll}
              </button>
              <button
                type="button"
                onClick={() => setFilter('payment_received')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === 'payment_received'
                    ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-50 shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400'
                }`}
              >
                {t.filterPaymentReceived}
              </button>
              <button
                type="button"
                onClick={() => setFilter('cash_pending')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === 'cash_pending'
                    ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-50 shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400'
                }`}
              >
                {t.filterCashPending}
              </button>
              {(Object.keys(ORDER_STATUS_LABELS) as OrderStatus[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setFilter(st)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                    filter === st
                      ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-50 shadow-sm'
                      : 'text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  {language === 'hi' ? ORDER_STATUS_LABELS[st].hi : ORDER_STATUS_LABELS[st].en}
                </button>
              ))}
            </div>
          </div>

          {/* Detailed Order Cards */}
          {filteredOrders.length === 0 ? (
            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-10 text-center">
              <p className="text-sm text-zinc-500 dark:text-zinc-400">{t.noOrdersYet}</p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredOrders.map((ord) => {
                const nextStatus: { status: OrderStatus; label: string } | null =
                  ord.status === 'pending'
                    ? { status: 'preparing', label: t.startPreparingBtn }
                    : ord.status === 'preparing'
                      ? { status: 'served', label: t.markServedBtn }
                      : ord.status === 'served'
                        ? { status: 'paid', label: t.markPaidBtn }
                        : null;

                return (
                  <article
                    key={ord.id}
                    className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden"
                  >
                    {/* Top Metadata Strip */}
                    <div className="px-4 py-3 border-b border-zinc-100 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                        <span className="font-mono-num font-bold text-zinc-900 dark:text-zinc-50">
                          {ord.id}
                        </span>
                        <span className="text-zinc-300 dark:text-zinc-700">·</span>
                        <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                          {ord.tableLabel}
                        </span>
                        <span className="text-zinc-300 dark:text-zinc-700">·</span>
                        <span className="text-zinc-700 dark:text-zinc-300 font-medium">
                          {ord.customerName}
                        </span>
                        {ord.customerPhone && (
                          <span className="font-mono-num text-xs text-zinc-500 dark:text-zinc-400">
                            ({ord.customerPhone})
                          </span>
                        )}
                        <span className="text-zinc-300 dark:text-zinc-700">·</span>
                        <span className="font-mono-num text-xs text-zinc-500 dark:text-zinc-400">
                          {t.orderedAtLabel}: {formatDateTime(ord.createdAt, language)}
                        </span>
                      </div>

                      <div className="flex items-center gap-2.5">
                        <span className="font-mono-num text-base font-bold text-zinc-900 dark:text-zinc-50">
                          ₹{ord.total}
                        </span>
                        <button
                          type="button"
                          onClick={() => setReceiptOrder(ord)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>{t.viewBillReceipt}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setReceiptOrder(ord);
                            window.setTimeout(() => window.print(), 80);
                          }}
                          title={t.printBillBtn}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">{t.printBillBtn}</span>
                        </button>
                        <select
                          value={ord.status}
                          onChange={(e) => onUpdateStatus(ord.id, e.target.value as OrderStatus)}
                          className={`h-8 px-2.5 rounded-lg border text-xs font-semibold cursor-pointer ${STATUS_STYLE[ord.status]}`}
                        >
                          {(Object.keys(ORDER_STATUS_LABELS) as OrderStatus[]).map((st) => (
                            <option key={st} value={st}>
                              {language === 'hi'
                                ? ORDER_STATUS_LABELS[st].hi
                                : ORDER_STATUS_LABELS[st].en}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Itemized Dish Breakdown */}
                    <div className="px-4 py-2 divide-y divide-zinc-100 dark:divide-zinc-800/80">
                      {ord.items.map((item, idx) => (
                        <div
                          key={`${ord.id}-${item.dishId}-${idx}`}
                          className="py-2 flex items-center justify-between gap-4 text-sm"
                        >
                          <div className="min-w-0 flex items-center gap-2">
                            <span className="font-medium text-zinc-900 dark:text-zinc-100 truncate">
                              {language === 'hi' ? item.nameHi : item.name}
                            </span>
                            <span className="font-mono-num text-xs text-zinc-500 dark:text-zinc-400 shrink-0">
                              ₹{item.price} × {item.qty}
                            </span>
                          </div>
                          <div className="font-mono-num text-sm font-semibold text-zinc-900 dark:text-zinc-100 shrink-0">
                            ₹{item.price * item.qty}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Billing Summary & Action Footer */}
                    <div className="px-4 py-3 bg-zinc-50/70 dark:bg-zinc-950/50 border-t border-zinc-100 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                        <div className="text-zinc-600 dark:text-zinc-400">
                          {t.subtotalLabel}:{' '}
                          <span className="font-mono-num font-semibold text-zinc-900 dark:text-zinc-100">
                            ₹{ord.subtotal}
                          </span>
                        </div>
                        {ord.discountAmount > 0 && (
                          <div className="text-emerald-700 dark:text-emerald-400 font-medium">
                            {t.discountLabel}:{' '}
                            <span className="font-mono-num font-semibold">
                              -₹{ord.discountAmount}
                            </span>
                            {ord.eventTitle && (
                              <span className="ml-1 text-zinc-500 dark:text-zinc-400">
                                ({ord.eventTitle})
                              </span>
                            )}
                          </div>
                        )}
                        <span className="text-zinc-300 dark:text-zinc-700">·</span>

                        {ord.paymentStatus === 'paid_online' && (
                          <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{t.paymentPaidOnline}</span>
                            {ord.paymentRef && (
                              <span className="font-mono-num font-normal text-zinc-500 dark:text-zinc-400">
                                · {ord.paymentRef}
                              </span>
                            )}
                          </span>
                        )}
                        {ord.paymentStatus === 'cash_collected' && (
                          <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{t.paymentCashCollected}</span>
                            {ord.paymentRef && (
                              <span className="font-mono-num font-normal text-zinc-500 dark:text-zinc-400">
                                · {ord.paymentRef}
                              </span>
                            )}
                          </span>
                        )}
                        {ord.paymentStatus === 'cash_requested' && (
                          <span className="font-semibold text-amber-700 dark:text-amber-300">
                            {t.paymentCashRequested}
                          </span>
                        )}
                        {ord.paymentStatus === 'unpaid' && (
                          <span className="text-zinc-500 dark:text-zinc-400">
                            {t.paymentUnpaid}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {nextStatus && (
                          <button
                            type="button"
                            onClick={() => onUpdateStatus(ord.id, nextStatus.status)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-semibold text-zinc-800 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                          >
                            <span>{nextStatus.label}</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        )}

                        {ord.paymentStatus === 'cash_requested' && (
                          <button
                            type="button"
                            onClick={() => onUpdatePayment(ord.id, 'cash_collected')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                            style={{
                              backgroundColor: 'var(--accent)',
                              color: 'var(--accent-contrast)',
                            }}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{t.markPaymentReceived}</span>
                          </button>
                        )}

                        {ord.paymentStatus === 'unpaid' && (
                          <>
                            <button
                              type="button"
                              onClick={() => onUpdatePayment(ord.id, 'paid_online')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-semibold cursor-pointer"
                            >
                              <CreditCard className="w-3.5 h-3.5" />
                              <span>{t.markOnlineReceived}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onUpdatePayment(ord.id, 'cash_collected')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-100 text-xs font-semibold cursor-pointer"
                            >
                              <Banknote className="w-3.5 h-3.5" />
                              <span>{t.markCashReceived}</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

      {/* Printable Bill Receipt Modal */}
      {receiptOrder && (
        <BillReceiptModal
          language={language}
          payload={buildSingleOrderReceiptPayload(
            receiptOrder,
            language,
            restaurantName,
            restaurantLocation
          )}
          onClose={() => setReceiptOrder(null)}
        />
      )}
    </div>
  );
};
