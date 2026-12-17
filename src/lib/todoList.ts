import AsyncStorage from '@react-native-async-storage/async-storage';

/** An entry of the general ToDo list (no date, local only). */
export interface TodoEntry {
  id: string;
  title: string;
  createdAt: number;
  /** When it was ticked off, or null while open */
  doneAt: number | null;
}

const KEY = 'today.todolist.v1';
export const KEEP_DONE_MS = 7 * 24 * 60 * 60 * 1000;

/** Open entries first (oldest first), ticked-off ones at the bottom (most recent first). */
export function sortTodos(list: TodoEntry[]): TodoEntry[] {
  const open = list.filter((x) => x.doneAt === null).sort((a, b) => a.createdAt - b.createdAt);
  const done = list.filter((x) => x.doneAt !== null).sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0));
  return [...open, ...done];
}

/** Drop entries that were ticked off more than 7 days ago. */
export function pruneTodos(list: TodoEntry[], now = Date.now()): TodoEntry[] {
  return list.filter((x) => x.doneAt === null || now - x.doneAt < KEEP_DONE_MS);
}

export async function loadTodos(): Promise<TodoEntry[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? pruneTodos(JSON.parse(raw) as TodoEntry[]) : [];
  } catch {
    return [];
  }
}

export const saveTodos = (list: TodoEntry[]) => AsyncStorage.setItem(KEY, JSON.stringify(list));
