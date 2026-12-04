import { getCopy } from '../i18n/translations';
import type { CustomerOrder, Language } from '../types';

export interface PrintableBillPayload {
  title: string;
  orderCode: string;
  tableLabel: string;
  customerName: string;
  customerPhone?: string;
  restaurantName: string;
  restaurantLocation?: string;
  items: Array<{
    name: string;
    nameHi: string;
    price: number;
    qty: number;
  }>;
  subtotal: number;
  discountAmount: number;
  eventTitle?: string | null;
  total: number;
  paymentLabel: string;
  paymentRef?: string | null;
  orderedAt: string;
  paidAt?: string | null;
}

export function formatReceiptDateTime(iso: string | null | undefined, lang: Language): string {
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

export function buildSingleOrderReceiptPayload(
  order: CustomerOrder,
  language: Language,
  restaurantName = 'SRGO Restaurant',
  restaurantLocation = ''
): PrintableBillPayload {
  const t = getCopy(language);
  const paymentLabel =
    order.paymentStatus === 'paid_online'
      ? t.paymentPaidOnline
      : order.paymentStatus === 'cash_collected'
        ? t.paymentCashCollected
        : order.paymentStatus === 'cash_requested'
          ? t.paymentCashRequested
          : t.paymentUnpaid;

  return {
    title: t.billReceiptTitle,
    orderCode: order.id,
    tableLabel: order.tableLabel,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    restaurantName,
    restaurantLocation,
    items: order.items,
    subtotal: order.subtotal,
    discountAmount: order.discountAmount,
    eventTitle: order.eventTitle,
    total: order.total,
    paymentLabel,
    paymentRef: order.paymentRef,
    orderedAt: order.createdAt,
    paidAt: order.paidAt,
  };
}

export function buildCombinedTableReceiptPayload(
  orders: CustomerOrder[],
  tableLabel: string,
  language: Language,
  restaurantName = 'SRGO Restaurant',
  restaurantLocation = ''
): PrintableBillPayload {
  const t = getCopy(language);
  const mergedItems: PrintableBillPayload['items'] = [];
  for (const ord of orders) {
    for (const item of ord.items) {
      const existing = mergedItems.find(
        (m) => m.name === item.name && m.price === item.price
      );
      if (existing) {
        existing.qty += item.qty;
      } else {
        mergedItems.push({ ...item });
      }
    }
  }

  const subtotal = orders.reduce((s, o) => s + o.subtotal, 0);
  const discountAmount = orders.reduce((s, o) => s + o.discountAmount, 0);
  const total = orders.reduce((s, o) => s + o.total, 0);
  const primary = orders[0];
  const anyCashReq = orders.some((o) => o.paymentStatus === 'cash_requested');
  const allPaidOnline = orders.every((o) => o.paymentStatus === 'paid_online');

  return {
    title: t.tableTotalBillReceipt,
    orderCode: orders.map((o) => o.id).join(', '),
    tableLabel,
    customerName: primary?.customerName || 'Guest',
    customerPhone: primary?.customerPhone || '',
    restaurantName,
    restaurantLocation,
    items: mergedItems,
    subtotal,
    discountAmount,
    eventTitle: orders.find((o) => o.eventTitle)?.eventTitle || null,
    total,
    paymentLabel: allPaidOnline
      ? t.paymentPaidOnline
      : anyCashReq
        ? t.paymentCashRequested
        : t.paymentUnpaid,
    paymentRef: orders.find((o) => o.paymentRef)?.paymentRef || null,
    orderedAt: primary?.createdAt || new Date().toISOString(),
    paidAt: orders.find((o) => o.paidAt)?.paidAt || null,
  };
}

export function downloadBillReceiptPng(
  payload: PrintableBillPayload,
  language: Language
): void {
  const t = getCopy(language);
  const width = 560;
  const lineH = 28;
  const headerHeight = payload.restaurantLocation ? 178 : 154;
  const metaHeight = payload.customerPhone ? 96 : 76;
  const itemsHeight = Math.max(1, payload.items.length) * 44 + 28;
  const totalsHeight = payload.discountAmount > 0 ? 156 : 124;
  const footerHeight = 84;
  const height = headerHeight + metaHeight + itemsHeight + totalsHeight + footerHeight;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  const pad = 32;
  let y = 42;

  // Brand & Restaurant
  ctx.fillStyle = '#18181b';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SRGO', width / 2, y);
  y += 28;

  ctx.font = 'bold 18px sans-serif';
  ctx.fillText(payload.restaurantName, width / 2, y);
  y += 22;

  if (payload.restaurantLocation) {
    ctx.fillStyle = '#52525b';
    ctx.font = '13px sans-serif';
    ctx.fillText(payload.restaurantLocation.slice(0, 58), width / 2, y);
    y += 22;
  }

  ctx.fillStyle = '#52525b';
  ctx.font = '13px sans-serif';
  ctx.fillText(`${payload.title} · ${payload.tableLabel}`, width / 2, y);
  y += 24;

  const drawDivider = (ypos: number) => {
    ctx.strokeStyle = '#e4e4e7';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad, ypos);
    ctx.lineTo(width - pad, ypos);
    ctx.stroke();
  };

  drawDivider(y);
  y += 26;

  // Order & Customer Info
  ctx.textAlign = 'left';
  ctx.fillStyle = '#18181b';
  ctx.font = 'bold 14px monospace';
  ctx.fillText(payload.orderCode.slice(0, 34), pad, y);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#52525b';
  ctx.font = '13px sans-serif';
  ctx.fillText(formatReceiptDateTime(payload.orderedAt, language), width - pad, y);
  y += 24;

  ctx.textAlign = 'left';
  ctx.fillStyle = '#18181b';
  ctx.font = '14px sans-serif';
  ctx.fillText(`${t.customerCol}: ${payload.customerName}`, pad, y);
  if (payload.customerPhone) {
    y += 20;
    ctx.fillStyle = '#52525b';
    ctx.font = '13px monospace';
    ctx.fillText(payload.customerPhone, pad, y);
  }
  y += 20;

  drawDivider(y);
  y += 26;

  // Itemized Rows
  for (const item of payload.items) {
    const label = language === 'hi' ? item.nameHi : item.name;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#18181b';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(label.slice(0, 34), pad, y);

    ctx.textAlign = 'right';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(`₹${item.price * item.qty}`, width - pad, y);

    y += 19;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#71717a';
    ctx.font = '12px monospace';
    ctx.fillText(`₹${item.price} x ${item.qty}`, pad, y);
    y += lineH - 3;
  }

  drawDivider(y);
  y += 26;

  // Totals
  ctx.textAlign = 'left';
  ctx.fillStyle = '#52525b';
  ctx.font = '14px sans-serif';
  ctx.fillText(t.subtotalLabel, pad, y);
  ctx.textAlign = 'right';
  ctx.font = '14px monospace';
  ctx.fillText(`₹${payload.subtotal}`, width - pad, y);
  y += 24;

  if (payload.discountAmount > 0) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#047857';
    ctx.font = '14px sans-serif';
    ctx.fillText(t.discountLabel, pad, y);
    ctx.textAlign = 'right';
    ctx.font = '14px monospace';
    ctx.fillText(`-₹${payload.discountAmount}`, width - pad, y);
    y += 24;
  }

  ctx.textAlign = 'left';
  ctx.fillStyle = '#18181b';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText(t.totalLabel, pad, y);
  ctx.textAlign = 'right';
  ctx.font = 'bold 18px monospace';
  ctx.fillText(`₹${payload.total}`, width - pad, y);
  y += 28;

  ctx.textAlign = 'left';
  ctx.fillStyle = '#52525b';
  ctx.font = '13px sans-serif';
  ctx.fillText(
    `${t.paymentCol}: ${payload.paymentLabel}${payload.paymentRef ? ` (${payload.paymentRef})` : ''}`,
    pad,
    y
  );
  y += 32;

  drawDivider(y);
  y += 28;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#52525b';
  ctx.font = '13px sans-serif';
  ctx.fillText(t.thankYouBillFooter, width / 2, y);

  const safeSlug = payload.orderCode.split(',')[0].trim().replace(/[^A-Za-z0-9_-]/g, '');
  const link = document.createElement('a');
  link.href = canvas.toDataURL('image/png');
  link.download = `SRGO-Bill-${safeSlug || 'Table'}.png`;
  link.click();
}
