import React, { useCallback, useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import { Camera, Check, Copy, Download, ExternalLink, Plus, QrCode, StopCircle, Trash2, Upload } from 'lucide-react';
import { getCopy } from '../i18n/translations';
import type { Language, TableQR } from '../types';

export function parseTableFromQrPayload(raw: string): number | null {
  const text = raw.trim();
  if (!text) return null;
  if (/^\d+$/.test(text)) {
    const n = Number(text);
    return n > 0 ? n : null;
  }
  const srgoMatch = text.match(/SRGO:TABLE:(\d+)/i);
  if (srgoMatch) return Number(srgoMatch[1]);

  try {
    const url = new URL(text);
    const tParam = url.searchParams.get('table');
    if (tParam && Number(tParam) > 0) return Number(tParam);
  } catch {
    // not a full URL
  }
  const queryMatch = text.match(/table=(\d+)/i);
  if (queryMatch) return Number(queryMatch[1]);
  return null;
}

interface QrScannerWidgetProps {
  language: Language;
  tables: TableQR[];
  onScannedTable: (tableNumber: number) => void;
}

export const QrScannerWidget: React.FC<QrScannerWidgetProps> = ({
  language,
  tables,
  onScannedTable,
}) => {
  const t = getCopy(language);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    setScanning(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const startCamera = async () => {
    setScanError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setScanError(t.cameraUnavailable);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setScanning(true);

      window.setTimeout(() => {
        if (!videoRef.current) return;
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch(() => {});

        let lastTick = 0;
        const tick = (now: number) => {
          if (!videoRef.current || !canvasRef.current || !streamRef.current) return;
          if (now - lastTick >= 120 && videoRef.current.readyState === videoRef.current.HAVE_ENOUGH_DATA) {
            lastTick = now;
            const canvas = canvasRef.current;
            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            if (ctx) {
              canvas.width = videoRef.current.videoWidth || 320;
              canvas.height = videoRef.current.videoHeight || 240;
              ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
              const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
              const code = jsQR(imgData.data, imgData.width, imgData.height);
              if (code && code.data) {
                const tableNum = parseTableFromQrPayload(code.data);
                if (tableNum) {
                  stopCamera();
                  onScannedTable(tableNum);
                  return;
                }
              }
            }
          }
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      }, 60);
    } catch {
      setScanError(t.cameraUnavailable);
      stopCamera();
    }
  };

  const handleUploadQrImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0);
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imgData.data, imgData.width, imgData.height);
        if (code && code.data) {
          const tableNum = parseTableFromQrPayload(code.data);
          if (tableNum) {
            onScannedTable(tableNum);
            return;
          }
        }
        setScanError(
          language === 'hi'
            ? 'इस इमेज में वैध SRGO टेबल क्यूआर कोड नहीं मिला।'
            : 'No valid SRGO table QR code found in this image.'
        );
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-base font-bold text-zinc-900 dark:text-zinc-50 flex items-center gap-2">
            <QrCode className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <span>{t.scannerTitle}</span>
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">{t.scannerDesc}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!scanning ? (
            <button
              type="button"
              onClick={startCamera}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-contrast)',
              }}
            >
              <Camera className="w-3.5 h-3.5" />
              <span>{t.startCamera}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={stopCamera}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
            >
              <StopCircle className="w-3.5 h-3.5" />
              <span>{t.stopCamera}</span>
            </button>
          )}

          <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-800 dark:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer whitespace-nowrap shrink-0">
            <Upload className="w-3.5 h-3.5" />
            <span>{t.uploadQrImage}</span>
            <input
              type="file"
              accept="image/*"
              onChange={handleUploadQrImage}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {scanning && (
        <div className="relative rounded-xl overflow-hidden bg-black aspect-video max-w-md border border-zinc-200 dark:border-zinc-700">
          <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
          <canvas ref={canvasRef} className="hidden" />
        </div>
      )}

      {scanError && (
        <p className="text-xs font-medium text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/50 rounded-lg px-3 py-2">
          {scanError}
        </p>
      )}

      <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mr-1">
          {t.quickSelectTable}
        </span>
        {tables.map((tbl) => (
          <button
            key={tbl.id}
            type="button"
            onClick={() => onScannedTable(tbl.number)}
            className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-xs font-semibold text-zinc-800 dark:text-zinc-100 hover:border-zinc-400 dark:hover:border-zinc-500 transition-colors cursor-pointer"
          >
            {tbl.label}
          </button>
        ))}
      </div>
    </div>
  );
};

interface TableQrCardProps {
  language: Language;
  restaurantId: string;
  table: TableQR;
  canDelete: boolean;
  onOpenCustomerTable: (tableNumber: number) => void;
  onDeleteTable: (id: string) => void;
}

const TableQrCard: React.FC<TableQrCardProps> = ({
  language,
  restaurantId,
  table,
  canDelete,
  onOpenCustomerTable,
  onDeleteTable,
}) => {
  const t = getCopy(language);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const qrValue = `${window.location.origin}/?table=${table.number}&r=${encodeURIComponent(restaurantId)}`;

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(qrValue, {
      width: 320,
      margin: 2,
      color: {
        dark: '#18181b',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [qrValue]);

  const handleDownload = () => {
    if (!qrDataUrl) return;
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 400;
      canvas.height = 480;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#18181b';
        ctx.font = 'bold 28px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('SRGO', 200, 48);
        ctx.drawImage(img, 40, 68, 320, 320);
        ctx.font = 'bold 24px sans-serif';
        ctx.fillText(table.label, 200, 428);
        ctx.fillStyle = '#52525b';
        ctx.font = '14px sans-serif';
        ctx.fillText('Scan to Order & Pay Bill', 200, 456);
        const link = document.createElement('a');
        link.href = canvas.toDataURL('image/png');
        link.download = `SRGO-Table-${table.number}.png`;
        link.click();
      } else {
        const link = document.createElement('a');
        link.href = qrDataUrl;
        link.download = `SRGO-Table-${table.number}.png`;
        link.click();
      }
    };
    img.src = qrDataUrl;
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(qrValue);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors cleanly
    }
  };

  return (
    <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 flex flex-col justify-between gap-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-display text-base font-bold text-zinc-900 dark:text-zinc-50">
            {table.label}
          </h3>
          <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 font-mono-num">
            #{table.number} · {table.seats} {t.seatsLabel}
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleCopyLink}
            title={t.copyLinkLabel}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? t.copiedLabel : t.copyLinkLabel}</span>
          </button>
          {canDelete && (
            <button
              type="button"
              onClick={() => onDeleteTable(table.id)}
              aria-label={t.deleteLabel}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <div className="bg-white rounded-xl p-3 border border-zinc-200 flex items-center justify-center aspect-square max-w-[200px] mx-auto w-full">
        {qrDataUrl ? (
          <img
            src={qrDataUrl}
            alt={`SRGO ${table.label} QR Code`}
            className="w-full h-full object-contain"
          />
        ) : (
          <QrCode className="w-16 h-16 text-zinc-300" />
        )}
      </div>

      <div className="grid grid-cols-2 gap-2 pt-1">
        <button
          type="button"
          onClick={handleDownload}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-800 dark:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{t.downloadQr}</span>
        </button>
        <button
          type="button"
          onClick={() => onOpenCustomerTable(table.number)}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
          style={{
            backgroundColor: 'var(--accent)',
            color: 'var(--accent-contrast)',
          }}
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>{t.openCustomerTable}</span>
        </button>
      </div>
    </div>
  );
};

interface TableQrScannerPanelProps {
  language: Language;
  restaurantId: string;
  tables: TableQR[];
  onCreateTable: (body: { number?: number; label?: string; seats?: number }) => Promise<void>;
  onDeleteTable: (id: string) => Promise<void>;
  onOpenCustomerTable: (tableNumber: number) => void;
}

export const TableQrScannerPanel: React.FC<TableQrScannerPanelProps> = ({
  language,
  restaurantId,
  tables,
  onCreateTable,
  onDeleteTable,
  onOpenCustomerTable,
}) => {
  const t = getCopy(language);
  const nextDefaultNumber = tables.reduce((max, tbl) => Math.max(max, tbl.number), 0) + 1;

  const [tableNumber, setTableNumber] = useState<number>(nextDefaultNumber);
  const [tableLabel, setTableLabel] = useState<string>('');
  const [seats, setSeats] = useState<number>(4);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setTableNumber(nextDefaultNumber);
  }, [nextDefaultNumber]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCreating(true);
    try {
      await onCreateTable({
        number: tableNumber,
        label: tableLabel.trim() || `Table ${tableNumber}`,
        seats,
      });
      setTableLabel('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create table QR');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl md:text-3xl font-bold text-zinc-900 dark:text-zinc-50 tracking-tight">
          {t.qrHeader}
        </h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1 max-w-2xl">
          {t.qrLead}
        </p>
      </div>

      {/* Live QR Code Scanner */}
      <QrScannerWidget
        language={language}
        tables={tables}
        onScannedTable={onOpenCustomerTable}
      />

      {/* Create New Table QR Code Form */}
      <form
        onSubmit={handleCreate}
        className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-4"
      >
        <h2 className="font-display text-base font-bold text-zinc-900 dark:text-zinc-50">
          {t.createTableTitle}
        </h2>
        {error && (
          <p className="text-xs font-medium text-red-600 dark:text-red-400">{error}</p>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
              {t.tableNumberLabel}
            </label>
            <input
              type="number"
              min={1}
              required
              value={tableNumber}
              onChange={(e) => setTableNumber(Number(e.target.value))}
              className="w-full h-10 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 font-mono-num text-sm text-zinc-900 dark:text-zinc-100"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
              {t.tableNameLabel}
            </label>
            <input
              type="text"
              value={tableLabel}
              onChange={(e) => setTableLabel(e.target.value)}
              placeholder={`Table ${tableNumber}`}
              className="w-full h-10 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-sm text-zinc-900 dark:text-zinc-100"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
              {t.seatsLabel}
            </label>
            <input
              type="number"
              min={1}
              max={24}
              value={seats}
              onChange={(e) => setSeats(Number(e.target.value))}
              className="w-full h-10 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 font-mono-num text-sm text-zinc-900 dark:text-zinc-100"
            />
          </div>
          <button
            type="submit"
            disabled={creating}
            className="h-10 px-4 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-contrast)',
            }}
          >
            <Plus className="w-4 h-4" />
            <span>{t.createTableBtn}</span>
          </button>
        </div>
      </form>

      {/* Tables QR Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {tables.map((tbl) => (
          <TableQrCard
            key={tbl.id}
            language={language}
            restaurantId={restaurantId}
            table={tbl}
            canDelete={tables.length > 1}
            onOpenCustomerTable={onOpenCustomerTable}
            onDeleteTable={onDeleteTable}
          />
        ))}
      </div>
    </div>
  );
};
