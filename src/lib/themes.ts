import type { ColorThemeId, DishCategory, OrderStatus } from '../types';

export interface ColorThemeOption {
  id: ColorThemeId;
  labelEn: string;
  labelHi: string;
  swatch: string;
}

export const COLOR_THEMES: ColorThemeOption[] = [
  { id: 'saffron', labelEn: 'Saffron Spice', labelHi: 'केसरिया', swatch: '#D97706' },
  { id: 'emerald', labelEn: 'Emerald Basil', labelHi: 'तुलसी हरा', swatch: '#059669' },
  { id: 'crimson', labelEn: 'Crimson Tandoor', labelHi: 'तंदूर लाल', swatch: '#DC2626' },
  { id: 'indigo', labelEn: 'Royal Indigo', labelHi: 'शाही नीला', swatch: '#4F46E5' },
];

export const CATEGORY_LABELS: Record<DishCategory, { en: string; hi: string }> = {
  starters: { en: 'Starters', hi: 'स्टार्टर्स' },
  main_course: { en: 'Main Course', hi: 'मेन कोर्स' },
  breads_rice: { en: 'Breads & Rice', hi: 'रोटी और चावल' },
  beverages: { en: 'Beverages', hi: 'पेय पदार्थ' },
  desserts: { en: 'Desserts', hi: 'मिठाइयाँ' },
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, { en: string; hi: string }> = {
  pending: { en: 'Pending', hi: 'प्रतीक्षित' },
  preparing: { en: 'Preparing', hi: 'तैयार हो रहा है' },
  served: { en: 'Served', hi: 'परोसा गया' },
  paid: { en: 'Paid', hi: 'भुगतान पूर्ण' },
};
