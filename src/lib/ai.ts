import { supabase } from './supabase';
import type { AiProvider, Language, ReminderKey, Repeat } from './types';
import { REMINDER_KEYS, REPEATS } from './types';
import { isValidKey, isValidTime } from './date';
import { isCategory, type CategoryKey } from './categories';

/** Fields the AI fills in from a quick entry. */
export interface ParsedEntry {
  title: string;
  comment: string;
  date: string;
  time: string | null;
  reminders: ReminderKey[];
  repeat: Repeat;
  category?: CategoryKey;
  duration?: number;
}

async function callAi<T>(body: Record<string, unknown>): Promise<T> {
  if (!supabase) throw new Error('Supabase not configured');
  const { data: session } = await supabase.auth.getSession();
  if (!session.session) throw new Error('NOT_SIGNED_IN');
  const { data, error } = await supabase.functions.invoke('ai', { body });
  if (error) {
    // Show the server's own message (e.g. a missing API key) instead of a generic error.
    let detail = error.message;
    const ctx = (error as { context?: unknown }).context;
    if (ctx instanceof Response) {
      try {
        const j = await ctx.clone().json();
        if (j?.error) detail = String(j.error);
      } catch {
        try {
          detail = (await ctx.text()) || detail;
        } catch {}
      }
    }
    throw new Error(detail);
  }
  if (data?.error) throw new Error(String(data.error));
  return data as T;
}

function nowParts() {
  const now = new Date();
  const pad = (n: number) => (n < 10 ? '0' + n : '' + n);
  return {
    today: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
    now: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
    weekday: now.toLocaleDateString('en-US', { weekday: 'long' }),
  };
}

const validDuration = (v: unknown): v is number => typeof v === 'number' && v > 0 && v <= 24 * 60;

/** Turn free text like "Zahnarzt morgen 15 Uhr" into form fields. */
export async function parseQuickEntry(text: string, provider: AiProvider, lang: Language): Promise<ParsedEntry> {
  const raw = await callAi<Partial<ParsedEntry> & { durationMinutes?: unknown }>({ action: 'parse', provider, lang, text, ...nowParts() });
  const { today } = nowParts();
  return {
    title: typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim() : text.trim(),
    comment: typeof raw.comment === 'string' ? raw.comment : '',
    date: isValidKey(raw.date) ? raw.date : today,
    time: isValidTime(raw.time) ? raw.time : null,
    reminders: Array.isArray(raw.reminders) ? raw.reminders.filter((r): r is ReminderKey => REMINDER_KEYS.includes(r as ReminderKey)) : [],
    repeat: REPEATS.includes(raw.repeat as Repeat) ? (raw.repeat as Repeat) : 'none',
    ...(isCategory(raw.category) ? { category: raw.category } : {}),
    ...(validDuration(raw.durationMinutes) && isValidTime(raw.time) ? { duration: Math.round(raw.durationMinutes) } : {}),
  };
}

/** Split a sentence like "Milch, Brot und Batterien kaufen" into separate todos. */
export async function parseTodoList(text: string, provider: AiProvider, lang: Language): Promise<string[]> {
  const raw = await callAi<{ items?: unknown }>({ action: 'todos', provider, lang, text, ...nowParts() });
  const list = Array.isArray(raw.items) ? raw.items.filter((x): x is string => typeof x === 'string' && !!x.trim()).map((x) => x.trim()) : [];
  if (list.length === 0) throw new Error('Empty response');
  return list.slice(0, 50);
}
