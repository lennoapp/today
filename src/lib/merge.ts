import type { Item } from './types';

/**
 * Last-write-wins merge by `updatedAt`. Soft-deleted items are kept so the
 * deletion reaches every device.
 * Returns the merged list and the items the server needs to receive.
 */
export function mergeItems(local: Item[], remote: Item[]): { merged: Item[]; toPush: Item[] } {
  const byId = new Map<string, Item>();
  const remoteById = new Map<string, Item>();
  for (const r of remote) {
    remoteById.set(r.id, r);
    byId.set(r.id, r);
  }
  const toPush: Item[] = [];
  for (const l of local) {
    const r = remoteById.get(l.id);
    if (!r || l.updatedAt > r.updatedAt) {
      byId.set(l.id, l);
      toPush.push(l);
    }
  }
  return { merged: [...byId.values()], toPush };
}
