import AsyncStorage from '@react-native-async-storage/async-storage';
import type { DehydratedState } from '@tanstack/react-query';
import type {
  PersistedClient,
  Persister,
  PersistQueryClientOptions,
} from '@tanstack/react-query-persist-client';
import Constants from 'expo-constants';

// Reference data saved on the device (Hatua 12, user decision 2026-12-23: "React Query +
// outbox"). Only queries that spread `persistedQuery` into their options are saved: the farms,
// units, parameters and open batches an offline form needs. Every other query stays in memory
// only, as before. App.tsx restores the saved queries at start-up (PersistQueryClientProvider).

/** How long saved reference data stays usable without a fresh copy from the server. */
export const OFFLINE_DATA_MAX_AGE = 7 * 24 * 60 * 60 * 1000;

/**
 * Spread into the options of a query whose data an offline form needs:
 * `useQuery({ queryKey, queryFn, ...persistedQuery })`.
 * The key must include the organization id, so one organization's data never shows in another.
 */
export const persistedQuery = {
  meta: { persist: true },
  gcTime: OFFLINE_DATA_MAX_AGE,
};

// Bump when the shape of saved data changes, so old copies are dropped instead of misread.
const STORAGE_VERSION = 1;
const INDEX_KEY = 'proserp.queryCache.index';
const QUERY_KEY_PREFIX = 'proserp.queryCache.query.';
// Cache events come in bursts; write at most once a second.
const WRITE_DELAY = 1000;

type SavedQuery = DehydratedState['queries'][number];
type SavedIndex = { timestamp: number; buster: string; hashes: string[] };

// Only the data and the time it was fetched are saved:
// - a failed refetch must not drop data that is still useful offline;
// - an error object can carry the request headers (the bearer token), so errors are never saved.
const toSaved = (query: SavedQuery): SavedQuery => ({
  queryKey: query.queryKey,
  queryHash: query.queryHash,
  meta: query.meta,
  dehydratedAt: query.dehydratedAt,
  state: {
    data: query.state.data,
    dataUpdatedAt: query.state.dataUpdatedAt,
    dataUpdateCount: 1,
    error: null,
    errorUpdateCount: 0,
    errorUpdatedAt: 0,
    fetchFailureCount: 0,
    fetchFailureReason: null,
    fetchMeta: null,
    isInvalidated: false,
    status: 'success',
    fetchStatus: 'idle',
  },
});

const parseSaved = (value: string | null): SavedQuery | null => {
  if (!value) return null;
  try {
    return JSON.parse(value) as SavedQuery;
  } catch {
    return null;
  }
};

// AsyncStorage reads fail for a single value above about 2 MB on Android, so each query is
// saved under its own key, with a small index listing them. Only queries whose data changed are
// written again.
function createDevicePersister(): Persister {
  // queryHash → dataUpdatedAt of the copy on the device.
  const saved = new Map<string, number>();
  let latest: PersistedClient | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let writing: Promise<void> = Promise.resolve();

  const write = async (client: PersistedClient) => {
    const queries = client.clientState.queries;
    const hashes = queries.map((query) => query.queryHash);
    const changed = queries.filter(
      (query) => saved.get(query.queryHash) !== query.state.dataUpdatedAt
    );
    const gone = [...saved.keys()].filter((hash) => !hashes.includes(hash));
    const index: SavedIndex = { timestamp: client.timestamp, buster: client.buster, hashes };

    await AsyncStorage.multiSet([
      ...changed.map((query): [string, string] => [
        QUERY_KEY_PREFIX + query.queryHash,
        JSON.stringify(toSaved(query)),
      ]),
      [INDEX_KEY, JSON.stringify(index)],
    ]);
    if (gone.length) {
      await AsyncStorage.multiRemove(gone.map((hash) => QUERY_KEY_PREFIX + hash));
    }
    changed.forEach((query) => saved.set(query.queryHash, query.state.dataUpdatedAt));
    gone.forEach((hash) => saved.delete(hash));
  };

  return {
    persistClient(client) {
      latest = client;
      if (timer) return;
      timer = setTimeout(() => {
        timer = null;
        const next = latest;
        latest = null;
        if (!next) return;
        writing = writing
          .then(() => write(next))
          .catch((error) => {
            if (__DEV__) console.warn('[offline] saving reference data failed', error);
          });
      }, WRITE_DELAY);
    },

    async restoreClient() {
      const index = parseIndex(await AsyncStorage.getItem(INDEX_KEY));
      if (!index) return undefined;

      const entries = await AsyncStorage.multiGet(
        index.hashes.map((hash) => QUERY_KEY_PREFIX + hash)
      );
      const now = Date.now();
      const queries: SavedQuery[] = [];
      const expired: string[] = [];
      entries.forEach(([key, value]) => {
        const query = parseSaved(value);
        if (query && now - query.state.dataUpdatedAt <= OFFLINE_DATA_MAX_AGE) {
          queries.push(query);
          saved.set(query.queryHash, query.state.dataUpdatedAt);
        } else {
          expired.push(key);
        }
      });
      if (expired.length) await AsyncStorage.multiRemove(expired);

      return {
        timestamp: index.timestamp,
        buster: index.buster,
        clientState: { queries, mutations: [] },
      };
    },

    async removeClient() {
      latest = null;
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      const keys = await AsyncStorage.getAllKeys();
      await AsyncStorage.multiRemove(
        keys.filter((key) => key === INDEX_KEY || key.startsWith(QUERY_KEY_PREFIX))
      );
      saved.clear();
    },
  };
}

const parseIndex = (value: string | null): SavedIndex | null => {
  if (!value) return null;
  try {
    const index = JSON.parse(value) as SavedIndex;
    return Array.isArray(index.hashes) ? index : null;
  } catch {
    return null;
  }
};

/** Options for PersistQueryClientProvider in App.tsx. */
export const queryPersistOptions: Omit<PersistQueryClientOptions, 'queryClient'> = {
  persister: createDevicePersister(),
  maxAge: OFFLINE_DATA_MAX_AGE,
  // A new app version may read the data differently: start again rather than misread it.
  buster: `${Constants.expoConfig?.version ?? 'dev'}-${STORAGE_VERSION}`,
  dehydrateOptions: {
    shouldDehydrateQuery: (query) => query.meta?.persist === true && query.state.data !== undefined,
    // Writes that wait for the network go through the outbox, never paused mutations.
    shouldDehydrateMutation: () => false,
  },
  // Restored queries have no screen watching them yet; keep them as long as the data is usable,
  // or they would be dropped (and deleted from the device) after the default five minutes.
  hydrateOptions: { defaultOptions: { queries: { gcTime: OFFLINE_DATA_MAX_AGE } } },
};
