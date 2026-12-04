import React from 'react';
import { Download, Printer, X } from 'lucide-react';
import { getCopy } from '../i18n/translations';
import {
  downloadBillReceiptPng,
  formatReceiptDateTime,
  type PrintableBillPayload,
} from '../lib/billReceipt';
import type { Language } from '../types';

interface BillReceiptModalProps {
  language: Language;
  payload: PrintableBillPayload;
  onClose: () => void;
}

export const BillReceiptModal: React.FC<BillReceiptModalProps> = ({
  language,
  payload,
  onClose,
}) => {
  const t = getCopy(language);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-zinc-950/60 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div
        id="srgo-print-area"
        className="w-full max-w-md rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-4 shadow-2xl max-h-[92vh] overflow-y-auto"
      >
        {/* Top Brand + Restaurant Header */}
        <div className="flex items-start justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-4">
          <div>
            <div className="font-display text-xs font-extrabold tracking-widest uppercase text-zinc-500 dark:text-zinc-400">
              SRGO · {payload.restaurantName}
            </div>
            {payload.restaurantLocation && (
              <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                {payload.restaurantLocation}
              </div>
            )}
            <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-50 mt-1">
              {payload.title}
            </h2>
            <div className="font-mono-num text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              {payload.orderCode} · {payload.tableLabel}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeLabel}
            className="no-print p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Customer & Timestamps */}
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div>
            <div className="text-zinc-500 dark:text-zinc-400">{t.customerCol}</div>
            <div className="font-semibold text-zinc-900 dark:text-zinc-100 mt-0.5">
              {payload.customerName}
            </div>
            {payload.customerPhone && (
              <div className="font-mono-num text-zinc-500 dark:text-zinc-400">
                {payload.customerPhone}
              </div>
            )}
          </div>
          <div className="text-right">
            <div className="text-zinc-500 dark:text-zinc-400">{t.orderedAtLabel}</div>
            <div className="font-mono-num text-zinc-900 dark:text-zinc-100 mt-0.5">
              {formatReceiptDateTime(payload.orderedAt, language)}
            </div>
            {payload.paidAt && (
              <div className="font-mono-num text-emerald-700 dark:text-emerald-400 mt-0.5">
                {t.paidAtLabel}: {formatReceiptDateTime(payload.paidAt, language)}
              </div>
            )}
          </div>
        </div>

        {/* Itemized Dishes */}
        <div className="border-t border-b border-zinc-200 dark:border-zinc-800 py-3 space-y-2">
          <div className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
            {t.orderItemsHeading}
          </div>
          <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {payload.items.map((item, idx) => (
              <div
                key={`receipt-item-${idx}-${item.name}`}
                className="py-2 flex items-center justify-between gap-4 text-sm"
              >
                <div>
                  <div className="font-medium text-zinc-900 dark:text-zinc-100">
                    {language === 'hi' ? item.nameHi : item.name}
                  </div>
                  <div className="font-mono-num text-xs text-zinc-500 dark:text-zinc-400">
                    ₹{item.price} × {item.qty}
                  </div>
                </div>
                <div className="font-mono-num font-semibold text-zinc-900 dark:text-zinc-100">
                  ₹{item.price * item.qty}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Totals */}
        <div className="space-y-1.5 text-sm">
          <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
            <span>{t.subtotalLabel}</span>
            <span className="font-mono-num">₹{payload.subtotal}</span>
          </div>
          {payload.discountAmount > 0 && (
            <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
              <span>
                {t.discountLabel}
                {payload.eventTitle ? ` (${payload.eventTitle})` : ''}
              </span>
              <span className="font-mono-num">-₹{payload.discountAmount}</span>
            </div>
          )}
          <div className="flex justify-between font-bold text-base text-zinc-900 dark:text-zinc-50 pt-2 border-t border-zinc-100 dark:border-zinc-800">
            <span>{t.totalLabel}</span>
            <span className="font-mono-num">₹{payload.total}</span>
          </div>
        </div>

        {/* Payment Method & Receipt Ref */}
        <div className="rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 p-3 flex items-center justify-between gap-2 text-xs">
          <span className="text-zinc-500 dark:text-zinc-400">{t.paymentCol}</span>
          <span className="font-semibold text-zinc-900 dark:text-zinc-100 font-mono-num text-right">
            {payload.paymentLabel}
            {payload.paymentRef ? ` · ${payload.paymentRef}` : ''}
          </span>
        </div>

        <p className="text-center text-xs text-zinc-500 dark:text-zinc-400 pt-1">
          {t.thankYouBillFooter}
        </p>

        {/* Actions (hidden during print) */}
        <div className="no-print grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-contrast)',
            }}
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{t.printBillBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => downloadBillReceiptPng(payload, language)}
            className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-800 dark:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t.downloadBillBtn}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
