import React, { useState } from 'react';
import { Plus, Trash2, Check, Pencil, Sparkles, Tag } from 'lucide-react';
import { getCopy } from '../i18n/translations';
import type { EventDiscount, Language } from '../types';

interface EventsPanelProps {
  language: Language;
  events: EventDiscount[];
  menuCount: number;
  tablesCount: number;
  liveOrdersCount: number;
  onSaveEvents: (events: EventDiscount[]) => Promise<void>;
}

export const EventsPanel: React.FC<EventsPanelProps> = ({
  language,
  events,
  menuCount,
  tablesCount,
  liveOrdersCount,
  onSaveEvents,
}) => {
  const t = getCopy(language);
  const [eventDraft, setEventDraft] = useState<EventDiscount | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const activeEvents = events.filter((e) => e.active);

  const notifySaved = () => {
    setSavedNotice(t.savedToast);
    window.setTimeout(() => setSavedNotice(null), 2200);
  };

  const handleToggleEvent = async (id: string) => {
    const updated = events.map((ev) => (ev.id === id ? { ...ev, active: !ev.active } : ev));
    setSaving(true);
    try {
      await onSaveEvents(updated);
      notifySaved();
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteEvent = async (id: string) => {
    const updated = events.filter((ev) => ev.id !== id);
    setSaving(true);
    try {
      await onSaveEvents(updated);
      notifySaved();
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEventDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventDraft) return;
    const exists = events.some((ev) => ev.id === eventDraft.id);
    const updated = exists
      ? events.map((ev) => (ev.id === eventDraft.id ? eventDraft : ev))
      : [eventDraft, ...events];
    setSaving(true);
    try {
      await onSaveEvents(updated);
      setEventDraft(null);
      notifySaved();
    } finally {
      setSaving(false);
    }
  };

  const handleAddNewEvent = () => {
    const fresh: EventDiscount = {
      id: `evt_${Date.now()}`,
      title: 'Festive Dining Offer',
      titleHi: 'फेस्टिव डाइनिंग ऑफर',
      discountType: 'percent',
      discountValue: 20,
      minOrder: 300,
      description: 'Special event discount applied automatically at checkout.',
      descriptionHi: 'बिल पर अपने आप लागू होने वाला स्पेशल इवेंट डिस्काउंट।',
      validUntil: '2026-12-31',
      active: true,
    };
    setEventDraft(fresh);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold text-zinc-900 dark:text-zinc-50 tracking-tight">
            {t.eventsHeader}
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1 max-w-2xl">
            {t.eventsLead}
          </p>
        </div>

        {savedNotice && (
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 px-3 py-1.5 rounded-lg shrink-0">
            <Check className="w-3.5 h-3.5" />
            <span>{savedNotice}</span>
          </div>
        )}
      </div>

      {/* 4-Column Tabular KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-zinc-200 dark:border-zinc-800 rounded-xl bg-white dark:bg-zinc-900 divide-y lg:divide-y-0 lg:divide-x divide-zinc-200 dark:divide-zinc-800">
        <div className="p-4 md:p-5">
          <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{t.kpiActiveEvents}</div>
          <div className="font-mono-num text-2xl font-bold text-zinc-900 dark:text-zinc-50 mt-1">
            {activeEvents.length} / {events.length}
          </div>
        </div>
        <div className="p-4 md:p-5">
          <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{t.kpiMenuItems}</div>
          <div className="font-mono-num text-2xl font-bold text-zinc-900 dark:text-zinc-50 mt-1">
            {menuCount}
          </div>
        </div>
        <div className="p-4 md:p-5">
          <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{t.kpiTables}</div>
          <div className="font-mono-num text-2xl font-bold text-zinc-900 dark:text-zinc-50 mt-1">
            {tablesCount}
          </div>
        </div>
        <div className="p-4 md:p-5">
          <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{t.kpiLiveOrders}</div>
          <div className="font-mono-num text-2xl font-bold text-zinc-900 dark:text-zinc-50 mt-1">
            {liveOrdersCount}
          </div>
        </div>
      </div>

      {/* New Event & Festive Discounts Section */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-50">
              {t.eventsTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleAddNewEvent}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-contrast)',
            }}
          >
            <Plus className="w-4 h-4" />
            <span>{t.addEvent}</span>
          </button>
        </div>

        {eventDraft && (
          <form
            onSubmit={handleSaveEventDraft}
            className="p-5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-4"
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  {t.eventTitleLabel} (EN)
                </label>
                <input
                  type="text"
                  required
                  value={eventDraft.title}
                  onChange={(e) => setEventDraft({ ...eventDraft, title: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-sm text-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  {t.eventTitleLabel} (HI)
                </label>
                <input
                  type="text"
                  required
                  value={eventDraft.titleHi}
                  onChange={(e) => setEventDraft({ ...eventDraft, titleHi: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-sm text-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  {t.eventTypeLabel}
                </label>
                <select
                  value={eventDraft.discountType}
                  onChange={(e) =>
                    setEventDraft({
                      ...eventDraft,
                      discountType: e.target.value === 'flat' ? 'flat' : 'percent',
                    })
                  }
                  className="w-full h-10 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-sm text-zinc-900 dark:text-zinc-100"
                >
                  <option value="percent">{t.percentOff}</option>
                  <option value="flat">{t.flatOff}</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  {t.discountValueLabel}
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={eventDraft.discountValue}
                  onChange={(e) =>
                    setEventDraft({ ...eventDraft, discountValue: Number(e.target.value) })
                  }
                  className="w-full h-10 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 font-mono-num text-sm text-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  {t.minOrderLabel}
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={eventDraft.minOrder}
                  onChange={(e) =>
                    setEventDraft({ ...eventDraft, minOrder: Number(e.target.value) })
                  }
                  className="w-full h-10 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 font-mono-num text-sm text-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  {t.validUntilLabel}
                </label>
                <input
                  type="date"
                  value={eventDraft.validUntil}
                  onChange={(e) => setEventDraft({ ...eventDraft, validUntil: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 font-mono-num text-sm text-zinc-900 dark:text-zinc-100"
                />
              </div>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setEventDraft(null)}
                className="px-4 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-700 dark:text-zinc-300 cursor-pointer"
              >
                {t.cancelLabel}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-contrast)',
                }}
              >
                {t.saveChanges}
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {events.map((ev) => (
            <div
              key={ev.id}
              className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 flex flex-col justify-between gap-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Tag className="w-4 h-4 text-zinc-400" />
                    <h3 className="font-display text-base font-bold text-zinc-900 dark:text-zinc-50">
                      {language === 'hi' ? ev.titleHi : ev.title}
                    </h3>
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400 flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-mono-num font-semibold text-zinc-900 dark:text-zinc-100">
                      {ev.discountType === 'percent' ? `${ev.discountValue}% OFF` : `₹${ev.discountValue} OFF`}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num">Min ₹{ev.minOrder}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num">{ev.validUntil}</span>
                  </div>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 pt-1">
                    {language === 'hi' ? ev.descriptionHi : ev.description}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleToggleEvent(ev.id)}
                  className={`text-xs font-semibold px-2.5 py-1 rounded-md border shrink-0 transition-colors cursor-pointer ${
                    ev.active
                      ? 'border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/30'
                      : 'border-zinc-200 dark:border-zinc-700 text-zinc-500 dark:text-zinc-400 bg-zinc-50 dark:bg-zinc-800'
                  }`}
                >
                  {ev.active ? t.activeLabel : t.pausedLabel}
                </button>
              </div>

              <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setEventDraft({ ...ev })}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:underline cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>{t.editLabel}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteEvent(ev.id)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{t.deleteLabel}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
