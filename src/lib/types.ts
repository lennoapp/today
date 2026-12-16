import type { CategoryKey } from './categories';

export type ReminderKey = 'dayBefore' | 'min30' | 'h1' | 'h3';
export type Repeat = 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';
export type Language = 'de' | 'en';
export type AiProvider = 'claude' | 'gemini';

/** A todo (time === null) or an appointment (time set). */
export interface Item {
  id: string;
  title: string;
  comment: string;
  /** Start date, YYYY-MM-DD */
  date: string;
  /** HH:MM, or null for a general todo without a time */
  time: string | null;
  reminders: ReminderKey[];
  repeat: Repeat;
  /** Optional category; decides the colour of the entry */
  category?: CategoryKey;
  /** Dates (YYYY-MM-DD) on which this item was checked off */
  doneDates: string[];
  /** Dates of a recurring series that were deleted individually */
  exDates: string[];
  createdAt: number;
  updatedAt: number;
  /** Soft delete so the deletion can be synced */
  deleted?: boolean;
}

/** One concrete appearance of an item on a given day. */
export interface Occurrence {
  item: Item;
  date: string;
  done: boolean;
}

export interface Settings {
  language: Language;
  aiProvider: AiProvider;
}

export const REMINDER_KEYS: ReminderKey[] = ['dayBefore', 'h3', 'h1', 'min30'];
export const REPEATS: Repeat[] = ['none', 'daily', 'weekly', 'monthly', 'yearly'];
