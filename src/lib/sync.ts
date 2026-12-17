import { mergeItems } from './merge';
import { supabase } from './supabase';
import type { Item } from './types';

interface Row {
  id: string;
  user_id: string;
  data: Item;
  updated_at: number;
  deleted: boolean;
}

/**
 * Two-way sync with the `items` table in Supabase.
 * Throws if Supabase is not configured or nobody is signed in.
 */
export async function syncItems(local: Item[]): Promise<Item[]> {
  if (!supabase) throw new Error('Supabase not configured');
  const { data: sessionData } = await supabase.auth.getSession();
  const user = sessionData.session?.user;
  if (!user) throw new Error('Not signed in');

  const { data, error } = await supabase.from('items').select('id,user_id,data,updated_at,deleted');
  if (error) throw error;
  const remote = ((data ?? []) as Row[]).map((r) => ({ ...r.data, id: r.id, updatedAt: Number(r.updated_at), deleted: r.deleted }));

  const { merged, toPush } = mergeItems(local, remote);
  if (toPush.length > 0) {
    const rows = toPush.map((it) => ({
      id: it.id,
      user_id: user.id,
      data: it,
      updated_at: it.updatedAt,
      deleted: !!it.deleted,
    }));
    const { error: upsertError } = await supabase.from('items').upsert(rows);
    if (upsertError) throw upsertError;
  }
  return merged;
}

export async function isSignedIn(): Promise<boolean> {
  if (!supabase) return false;
  const { data } = await supabase.auth.getSession();
  return !!data.session;
}
