import React, { useMemo, useState } from 'react';
import { Plus, Search, Pencil, Trash2, Upload, UtensilsCrossed, X } from 'lucide-react';
import { getCopy } from '../i18n/translations';
import { CATEGORY_LABELS } from '../lib/themes';
import type { DishCategory, Language, MenuItem } from '../types';

const PRESET_PHOTOS = [
  { label: 'Butter Chicken', url: '/src/assets/images/srgo_butter_chicken_1796402318448.jpg' },
  { label: 'Paneer Tikka', url: '/src/assets/images/srgo_paneer_tikka_1796402318258.jpg' },
  { label: 'Dum Biryani', url: '/src/assets/images/srgo_biryani_pot_1796402318633.jpg' },
  { label: 'Masala Dosa', url: '/src/assets/images/srgo_masala_dosa_1796402318872.jpg' },
  { label: 'Mango Lassi', url: '/src/assets/images/srgo_mango_lassi_1796402319939.jpg' },
  { label: 'Gulab Jamun', url: '/src/assets/images/srgo_gulab_jamun_1796402318417.jpg' },
];

async function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxWidth = 720;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => reject(new Error('Invalid image file'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

interface DishCardImageProps {
  src: string;
  alt: string;
}

export const DishCardImage: React.FC<DishCardImageProps> = ({ src, alt }) => {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-zinc-100 dark:bg-zinc-800 text-zinc-400 dark:text-zinc-500 p-4 text-center">
        <UtensilsCrossed className="w-7 h-7 mb-1.5" />
        <span className="text-xs font-medium truncate max-w-full">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setFailed(true)}
      className="w-full h-full object-cover"
    />
  );
};

interface MenuDashboardPanelProps {
  language: Language;
  menu: MenuItem[];
  onAddDish: (item: Omit<MenuItem, 'id'>) => Promise<void>;
  onUpdateDish: (item: MenuItem) => Promise<void>;
  onDeleteDish: (id: string) => Promise<void>;
}

export const MenuDashboardPanel: React.FC<MenuDashboardPanelProps> = ({
  language,
  menu,
  onAddDish,
  onUpdateDish,
  onDeleteDish,
}) => {
  const t = getCopy(language);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | DishCategory>('all');
  const [vegOnly, setVegOnly] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [nameHi, setNameHi] = useState('');
  const [price, setPrice] = useState<number>(220);
  const [category, setCategory] = useState<DishCategory>('main_course');
  const [description, setDescription] = useState('');
  const [image, setImage] = useState(PRESET_PHOTOS[0].url);
  const [isVeg, setIsVeg] = useState(true);
  const [available, setAvailable] = useState(true);

  const filteredMenu = useMemo(() => {
    const q = search.trim().toLowerCase();
    return menu.filter((item) => {
      if (vegOnly && !item.isVeg) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.nameHi.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    });
  }, [menu, search, categoryFilter, vegOnly]);

  const openAddModal = () => {
    setEditingId(null);
    setName('');
    setNameHi('');
    setPrice(220);
    setCategory('main_course');
    setDescription('');
    setImage(PRESET_PHOTOS[0].url);
    setIsVeg(true);
    setAvailable(true);
    setModalOpen(true);
  };

  const openEditModal = (item: MenuItem) => {
    setEditingId(item.id);
    setName(item.name);
    setNameHi(item.nameHi);
    setPrice(item.price);
    setCategory(item.category);
    setDescription(item.description);
    setImage(item.image);
    setIsVeg(item.isVeg);
    setAvailable(item.available);
    setModalOpen(true);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file);
      setImage(compressed);
    } catch {
      // keep existing image
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        nameHi: (nameHi || name).trim(),
        price: Math.max(1, Math.round(Number(price) || 1)),
        category,
        description: description.trim(),
        descriptionHi: description.trim(),
        image,
        isVeg,
        available,
      };
      if (editingId) {
        await onUpdateDish({ ...payload, id: editingId });
      } else {
        await onAddDish(payload);
      }
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAvailability = async (item: MenuItem) => {
    await onUpdateDish({ ...item, available: !item.available });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold text-zinc-900 dark:text-zinc-50 tracking-tight">
            {t.menuHeader}
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1 max-w-2xl">
            {t.menuLead}
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          style={{
            backgroundColor: 'var(--accent)',
            color: 'var(--accent-contrast)',
          }}
        >
          <Plus className="w-4 h-4" />
          <span>{t.addDish}</span>
        </button>
      </div>

      {/* Search, Veg Filter & Category Filter Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-2 max-w-md w-full">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.searchDishes}
              className="w-full h-10 pl-9 pr-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-900/15"
            />
          </div>
          <button
            type="button"
            onClick={() => setVegOnly((v) => !v)}
            className={`h-10 px-3 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              vegOnly
                ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300'
            }`}
          >
            {t.vegOnlyLabel}
          </button>
        </div>

        <div className="flex items-center gap-1 p-1 bg-zinc-100 dark:bg-zinc-800/80 rounded-xl overflow-x-auto">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              categoryFilter === 'all'
                ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-50 shadow-sm'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
            }`}
          >
            {t.allCategories}
          </button>
          {(Object.keys(CATEGORY_LABELS) as DishCategory[]).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                categoryFilter === cat
                  ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-50 shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              {language === 'hi' ? CATEGORY_LABELS[cat].hi : CATEGORY_LABELS[cat].en}
            </button>
          ))}
        </div>
      </div>

      {/* Menu Grid */}
      {filteredMenu.length === 0 ? (
        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-10 text-center">
          <p className="text-sm text-zinc-500 dark:text-zinc-400">{t.noDishesFound}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filteredMenu.map((item) => (
            <article
              key={item.id}
              className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden flex flex-col justify-between transition-transform duration-150 hover:-translate-y-0.5"
            >
              <div>
                <div className="aspect-[4/3] w-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                  <DishCardImage
                    src={item.image}
                    alt={language === 'hi' ? item.nameHi : item.name}
                  />
                </div>
                <div className="p-5 space-y-2">
                  {/* Unboxed zero-pill metadata */}
                  <div className="flex items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                    <div className="flex items-center gap-1.5">
                      <span>
                        {language === 'hi'
                          ? CATEGORY_LABELS[item.category].hi
                          : CATEGORY_LABELS[item.category].en}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{item.isVeg ? t.vegLabel : t.nonVegLabel}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleAvailability(item)}
                      className={`font-semibold cursor-pointer ${
                        item.available
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-zinc-400 dark:text-zinc-500 line-through'
                      }`}
                    >
                      {item.available ? t.availableLabel : t.soldOutLabel}
                    </button>
                  </div>

                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="font-display text-base font-bold text-zinc-900 dark:text-zinc-50">
                      {language === 'hi' ? item.nameHi : item.name}
                    </h3>
                    <span className="font-mono-num text-base font-bold text-zinc-900 dark:text-zinc-50 shrink-0">
                      ₹{item.price}
                    </span>
                  </div>

                  <p className="text-xs text-zinc-600 dark:text-zinc-400 line-clamp-2 leading-relaxed">
                    {language === 'hi' ? item.descriptionHi : item.description}
                  </p>
                </div>
              </div>

              <div className="px-5 py-3 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => openEditModal(item)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:underline cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>{t.editLabel}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteDish(item.id)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{t.deleteLabel}</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Add / Edit Dish Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 max-h-[90vh] overflow-y-auto space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-50">
                {editingId ? t.editDish : t.addDish}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                    {t.dishNameEn}
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Paneer Lababdar"
                    className="w-full h-10 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-sm text-zinc-900 dark:text-zinc-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                    {t.dishNameHi}
                  </label>
                  <input
                    type="text"
                    value={nameHi}
                    onChange={(e) => setNameHi(e.target.value)}
                    placeholder="पनीर लबाबदार"
                    className="w-full h-10 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-sm text-zinc-900 dark:text-zinc-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                    {t.dishPrice}
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={price}
                    onChange={(e) => setPrice(Number(e.target.value))}
                    className="w-full h-10 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 font-mono-num text-sm text-zinc-900 dark:text-zinc-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                    {t.dishCategory}
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as DishCategory)}
                    className="w-full h-10 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-sm text-zinc-900 dark:text-zinc-100"
                  >
                    {(Object.keys(CATEGORY_LABELS) as DishCategory[]).map((cat) => (
                      <option key={cat} value={cat}>
                        {language === 'hi' ? CATEGORY_LABELS[cat].hi : CATEGORY_LABELS[cat].en}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={() => setIsVeg(!isVeg)}
                    className="w-full h-10 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-800 dark:text-zinc-100 bg-zinc-50 dark:bg-zinc-950 cursor-pointer"
                  >
                    {isVeg ? t.vegLabel : t.nonVegLabel}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  {t.dishDesc}
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-sm text-zinc-900 dark:text-zinc-100"
                />
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    {t.dishPhoto}
                  </label>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-800 dark:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{t.uploadPhoto}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {PRESET_PHOTOS.map((preset) => (
                    <button
                      key={preset.url}
                      type="button"
                      onClick={() => setImage(preset.url)}
                      className={`aspect-[4/3] rounded-lg overflow-hidden border-2 transition-all cursor-pointer ${
                        image === preset.url
                          ? 'border-zinc-900 dark:border-zinc-100 scale-[1.03]'
                          : 'border-transparent opacity-75 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={preset.url}
                        alt={preset.label}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-700 dark:text-zinc-300 cursor-pointer"
                >
                  {t.cancelLabel}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-lg text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-contrast)',
                  }}
                >
                  {t.saveDish}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
