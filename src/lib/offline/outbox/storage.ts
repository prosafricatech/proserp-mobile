import AsyncStorage from '@react-native-async-storage/async-storage';
import type { OutboxItem } from './types';

// The outbox on the device: one AsyncStorage value per record, plus an index that keeps their
// order (oldest first). Writes run one after another so the index never loses an id.

const INDEX_KEY = 'proserp.outbox.index';
const ITEM_KEY_PREFIX = 'proserp.outbox.item.';

const itemKey = (id: string) => ITEM_KEY_PREFIX + id;

let writing: Promise<void> = Promise.resolve();

const queueWrite = (write: () => Promise<void>) => {
  const next = writing.then(write);
  // A failed write must not block the ones after it; the caller still sees the error.
  writing = next.catch(() => undefined);
  return next;
};

const parse = <T>(value: string | null): T | null => {
  if (!value) return null;
  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
};

export const outboxStorage = {
  async loadAll(): Promise<OutboxItem[]> {
    const ids = parse<string[]>(await AsyncStorage.getItem(INDEX_KEY)) ?? [];
    if (!ids.length) return [];
    const entries = await AsyncStorage.multiGet(ids.map(itemKey));
    return entries
      .map(([, value]) => parse<OutboxItem>(value))
      .filter((item): item is OutboxItem => item !== null);
  },

  /**
   * Saves a new record and the order. `orderedIds` is read when the write runs, so a write that
   * waited behind another one still saves the latest order.
   */
  add(item: OutboxItem, orderedIds: () => string[]) {
    return queueWrite(() =>
      AsyncStorage.multiSet([
        [itemKey(item.id), JSON.stringify(item)],
        [INDEX_KEY, JSON.stringify(orderedIds())],
      ])
    );
  },

  update(item: OutboxItem) {
    return queueWrite(() => AsyncStorage.setItem(itemKey(item.id), JSON.stringify(item)));
  },

  remove(id: string, orderedIds: () => string[]) {
    return queueWrite(async () => {
      await AsyncStorage.setItem(INDEX_KEY, JSON.stringify(orderedIds()));
      await AsyncStorage.removeItem(itemKey(id));
    });
  },
};
