import React, { useMemo, useState } from 'react';
import {
  Banknote,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  FileText,
  Printer,
  RefreshCw,
  Search,
} from 'lucide-react';
import { BillReceiptModal } from './BillReceiptModal';
import { getCopy } from '../i18n/translations';
import { buildSingleOrderReceiptPayload } from '../lib/billReceipt';
import type { CustomerOrder, Language, PaymentStatus } from '../types';

interface PaymentHistoryPanelProps {
  language: Language;
  orders: CustomerOrder[];
  restaurantName?: string;
  restaurantLocation?: string;
  onRefresh: () => void;
  onUpdatePayment: (id: string, paymentStatus: PaymentStatus) => Promise<void>;
}

type PaymentHistoryFilter = 'all' | 'paid_online' | 'cash_collected' | 'pending';

function formatDateTime(iso: string | null | undefined, lang: Language): string {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleString(lang === 'hi' ? 'en-IN' : undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export const PaymentHistoryPanel: React.FC<PaymentHistoryPanelProps> = ({
  language,
  orders,
  restaurantName = 'SRGO Restaurant',
  restaurantLocation = '',
  onRefresh,
  onUpdatePayment,
}) => {
  const t = getCopy(language);
  const [filter, setFilter] = useState<PaymentHistoryFilter>('all');
  const [search, setSearch] = useState('');
  const [receiptOrder, setReceiptOrder] = useState<CustomerOrder | null>(null);

  const sortedOrders = useMemo(
    () =>
      orders
        .slice()
        .sort((a, b) => (b.paidAt || b.createdAt).localeCompare(a.paidAt || a.createdAt)),
    [orders]
  );

  const summary = useMemo(() => {
    const onlineOrders = orders.filter((o) => o.paymentStatus === 'paid_online');
    const cashOrders = orders.filter((o) => o.paymentStatus === 'cash_collected');
    const pendingOrders = orders.filter(
      (o) => o.paymentStatus === 'unpaid' || o.paymentStatus === 'cash_requested'
    );

    const onlineTotal = onlineOrders.reduce((s, o) => s + o.total, 0);
    const cashTotal = cashOrders.reduce((s, o) => s + o.total, 0);
    const pendingTotal = pendingOrders.reduce((s, o) => s + o.total, 0);

    return {
      totalReceived: onlineTotal + cashTotal,
      receivedCount: onlineOrders.length + cashOrders.length,
      onlineTotal,
      onlineCount: onlineOrders.length,
      cashTotal,
      cashCount: cashOrders.length,
      pendingTotal,
      pendingCount: pendingOrders.length,
    };
  }, [orders]);

  const filteredPayments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sortedOrders.filter((ord) => {
      if (filter === 'paid_online' && ord.paymentStatus !== 'paid_online') return false;
      if (filter === 'cash_collected' && ord.paymentStatus !== 'cash_collected') return false;
      if (
        filter === 'pending' &&
        ord.paymentStatus !== 'unpaid' &&
        ord.paymentStatus !== 'cash_requested'
      ) {
        return false;
      }

      if (!q) return true;
      return (
        ord.id.toLowerCase().includes(q) ||
        ord.tableLabel.toLowerCase().includes(q) ||
        ord.customerName.toLowerCase().includes(q) ||
        ord.customerPhone.toLowerCase().includes(q) ||
        (ord.paymentRef || '').toLowerCase().includes(q)
      );
    });
  }, [sortedOrders, filter, search]);

  const handleExportCsv = () => {
    const header = [
      'Order ID',
      'Table',
      'Customer Name',
      'Customer Mobile',
      'Items',
      'Subtotal (INR)',
      'Discount (INR)',
      'Total (INR)',
      'Payment Status',
      'Receipt Ref',
      'Ordered At',
      'Paid At',
    ];
    const rows = filteredPayments.map((ord) => [
      ord.id,
      ord.tableLabel,
      ord.customerName,
      ord.customerPhone || '',
      ord.items.map((it) => `${it.qty}x ${it.name}`).join('; '),
      ord.subtotal,
      ord.discountAmount,
      ord.total,
      ord.paymentStatus,
      ord.paymentRef || '',
      ord.createdAt,
      ord.paidAt || '',
    ]);
    const csv = [header, ...rows]
      .map((line) => line.map(escapeCsvCell).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `srgo-customer-payments-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold text-zinc-900 dark:text-zinc-50 tracking-tight">
            {t.paymentHistoryHeader}
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1 max-w-2xl">
            {t.paymentHistoryLead}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {filteredPayments.length > 0 && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-semibold text-zinc-800 dark:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t.exportCsvLabel}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-semibold text-zinc-800 dark:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{t.refreshOrders}</span>
          </button>
        </div>
      </div>

      {/* 4-Column Tabular Settlement KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-zinc-200 dark:border-zinc-800 rounded-xl bg-white dark:bg-zinc-900 divide-y lg:divide-y-0 lg:divide-x divide-zinc-200 dark:divide-zinc-800">
        <div className="p-4">
          <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            {t.totalReceivedLabel}
          </div>
          <div className="font-mono-num text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-1">
            ₹{summary.totalReceived}
          </div>
          <div className="font-mono-num text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
            {summary.receivedCount} {t.transactionsLabel}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            {t.onlineReceivedLabel}
          </div>
          <div className="font-mono-num text-2xl font-bold text-zinc-900 dark:text-zinc-50 mt-1">
            ₹{summary.onlineTotal}
          </div>
          <div className="font-mono-num text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
            {summary.onlineCount} {t.transactionsLabel}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            {t.cashReceivedLabel}
          </div>
          <div className="font-mono-num text-2xl font-bold text-zinc-900 dark:text-zinc-50 mt-1">
            ₹{summary.cashTotal}
          </div>
          <div className="font-mono-num text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
            {summary.cashCount} {t.transactionsLabel}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            {t.pendingCollectionLabel}
          </div>
          <div className="font-mono-num text-2xl font-bold text-amber-700 dark:text-amber-300 mt-1">
            ₹{summary.pendingTotal}
          </div>
          <div className="font-mono-num text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
            {summary.pendingCount} {t.transactionsLabel}
          </div>
        </div>
      </div>

      {/* Search & Payment Filter Bar */}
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
            onClick={() => setFilter('paid_online')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
              filter === 'paid_online'
                ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-50 shadow-sm'
                : 'text-zinc-600 dark:text-zinc-400'
            }`}
          >
            {t.paymentMethodOnline}
          </button>
          <button
            type="button"
            onClick={() => setFilter('cash_collected')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
              filter === 'cash_collected'
                ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-50 shadow-sm'
                : 'text-zinc-600 dark:text-zinc-400'
            }`}
          >
            {t.paymentMethodCash}
          </button>
          <button
            type="button"
            onClick={() => setFilter('pending')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
              filter === 'pending'
                ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-50 shadow-sm'
                : 'text-zinc-600 dark:text-zinc-400'
            }`}
          >
            {t.filterPendingBills}
          </button>
        </div>
      </div>

      {/* Unified Customer Payment History Table */}
      {filteredPayments.length === 0 ? (
        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-10 text-center">
          <p className="text-sm text-zinc-500 dark:text-zinc-400">{t.noReceivedPayments}</p>
        </div>
      ) : (
        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-zinc-200 dark:border-zinc-800 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                <th className="py-3.5 px-4">{t.orderIdCol}</th>
                <th className="py-3.5 px-4">{t.customerCol}</th>
                <th className="py-3.5 px-4">{t.billSummaryCol}</th>
                <th className="py-3.5 px-4">{t.paymentCol}</th>
                <th className="py-3.5 px-4">{t.paidAtLabel}</th>
                <th className="py-3.5 px-4 text-right">{t.totalCol}</th>
                <th className="py-3.5 px-4 text-right">{t.viewBillReceipt}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800 text-sm">
              {filteredPayments.map((ord) => {
                const isSettled =
                  ord.paymentStatus === 'paid_online' || ord.paymentStatus === 'cash_collected';
                const totalDishQty = ord.items.reduce((sum, it) => sum + it.qty, 0);

                return (
                  <tr
                    key={ord.id}
                    className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40 transition-colors"
                  >
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="font-mono-num font-bold text-zinc-900 dark:text-zinc-100">
                        {ord.id}
                      </div>
                      <div className="text-xs text-zinc-500 dark:text-zinc-400">
                        {ord.tableLabel}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                        {ord.customerName}
                      </div>
                      {ord.customerPhone && (
                        <div className="font-mono-num text-xs text-zinc-500 dark:text-zinc-400">
                          {ord.customerPhone}
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-xs">
                      <div className="text-zinc-800 dark:text-zinc-200 font-medium">
                        <span className="font-mono-num">{totalDishQty}</span> {t.itemsCountSuffix}{' '}
                        ·{' '}
                        <span className="font-mono-num text-zinc-500 dark:text-zinc-400">
                          {t.subtotalLabel} ₹{ord.subtotal}
                        </span>
                      </div>
                      {ord.discountAmount > 0 && (
                        <div className="font-mono-num text-emerald-700 dark:text-emerald-400 mt-0.5">
                          -{`₹${ord.discountAmount}`}
                          {ord.eventTitle ? ` (${ord.eventTitle})` : ''}
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-xs">
                      {ord.paymentStatus === 'paid_online' && (
                        <div>
                          <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
                            <CreditCard className="w-3.5 h-3.5" />
                            <span>{t.paymentPaidOnline}</span>
                          </span>
                          {ord.paymentRef && (
                            <div className="font-mono-num text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                              {ord.paymentRef}
                            </div>
                          )}
                        </div>
                      )}

                      {ord.paymentStatus === 'cash_collected' && (
                        <div>
                          <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
                            <Banknote className="w-3.5 h-3.5" />
                            <span>{t.paymentCashCollected}</span>
                          </span>
                          {ord.paymentRef && (
                            <div className="font-mono-num text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                              {ord.paymentRef}
                            </div>
                          )}
                        </div>
                      )}

                      {ord.paymentStatus === 'cash_requested' && (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-300">
                            <Clock className="w-3.5 h-3.5" />
                            <span>{t.paymentCashRequested}</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdatePayment(ord.id, 'cash_collected')}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer"
                            style={{
                              backgroundColor: 'var(--accent)',
                              color: 'var(--accent-contrast)',
                            }}
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            <span>{t.markPaymentReceived}</span>
                          </button>
                        </div>
                      )}

                      {ord.paymentStatus === 'unpaid' && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-zinc-500 dark:text-zinc-400 mr-1">
                            {t.paymentUnpaid}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdatePayment(ord.id, 'paid_online')}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold cursor-pointer"
                          >
                            <CreditCard className="w-3 h-3" />
                            <span>{t.markOnlineReceived}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onUpdatePayment(ord.id, 'cash_collected')}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-100 text-[11px] font-semibold cursor-pointer"
                          >
                            <Banknote className="w-3 h-3" />
                            <span>{t.markCashReceived}</span>
                          </button>
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-4 font-mono-num text-xs text-zinc-600 dark:text-zinc-300 whitespace-nowrap">
                      {isSettled ? (
                        <div>{formatDateTime(ord.paidAt || ord.createdAt, language)}</div>
                      ) : (
                        <div className="text-zinc-400 dark:text-zinc-500">
                          {t.orderedAtLabel}: {formatDateTime(ord.createdAt, language)}
                        </div>
                      )}
                    </td>

                    <td
                      className={`py-3.5 px-4 text-right font-mono-num font-bold whitespace-nowrap ${
                        isSettled
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-zinc-900 dark:text-zinc-50'
                      }`}
                    >
                      ₹{ord.total}
                    </td>

                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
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
                          <span className="hidden xl:inline">{t.printBillBtn}</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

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
