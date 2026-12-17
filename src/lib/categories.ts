import type { Theme } from './theme';
import type { Item } from './types';

export type CategoryKey = 'work' | 'private' | 'health' | 'shopping' | 'birthday' | 'sport' | 'other';

export const CATEGORY_KEYS: CategoryKey[] = ['work', 'private', 'health', 'shopping', 'birthday', 'sport', 'other'];

/** Default colour per category (readable in light and dark mode). */
export const CATEGORY_COLORS: Record<CategoryKey, string> = {
  work: '#1C7ED6',
  private: '#7048E8',
  health: '#2F9E44',
  shopping: '#F08C00',
  birthday: '#E64980',
  sport: '#0CA678',
  other: '#868E96',
};

export const CATEGORY_ICONS: Record<CategoryKey, string> = {
  work: '💼',
  private: '🏠',
  health: '🩺',
  shopping: '🛒',
  birthday: '🎂',
  sport: '🏃',
  other: '📌',
};

export function isCategory(v: unknown): v is CategoryKey {
  return typeof v === 'string' && (CATEGORY_KEYS as string[]).includes(v);
}

/** Accent colour of an entry: its category colour, otherwise orange (todo) or blue (appointment). */
export function accentOf(item: Pick<Item, 'time' | 'category'>, c: Theme): string {
  if (item.category && CATEGORY_COLORS[item.category]) return CATEGORY_COLORS[item.category];
  return item.time === null ? c.todo : c.event;
}

/** Light background tint for an entry. */
export function tintOf(item: Pick<Item, 'time' | 'category'>, c: Theme): string {
  if (item.category && CATEGORY_COLORS[item.category]) return CATEGORY_COLORS[item.category] + (c.isDark ? '33' : '1A');
  return item.time === null ? c.todoBg : c.eventBg;
}

/** Simple keyword detection for the offline parser. */
const KEYWORDS: [CategoryKey, RegExp][] = [
  ['birthday', /geburtstag|birthday|bday/i],
  ['health', /arzt|ärzt|zahnarzt|doktor|doctor|dentist|physio|therapie|therapy|krankenhaus|hospital|apotheke|pharmacy|impf/i],
  ['sport', /sport|training|gym|fitness|joggen|laufen|running|yoga|schwimmen|swim|fußball|fussball|football|tennis/i],
  ['shopping', /einkauf|einkaufen|kaufen|supermarkt|shopping|buy|groceries|besorgen/i],
  ['work', /meeting|büro|office|arbeit|work|kunde|client|präsentation|presentation|besprechung|call mit|projekt|project/i],
];

export function guessCategory(text: string): CategoryKey | undefined {
  for (const [key, re] of KEYWORDS) if (re.test(text)) return key;
  return undefined;
}
