import { onlineManager, type QueryClient, type QueryKey } from '@tanstack/react-query';
import * as Crypto from 'expo-crypto';
import { sendQueuedRequest } from '../../../api/client';
import { classifySendError, type SendFailure } from './classify';
import { getOutboxKind } from './kinds';
import { outboxStorage } from './storage';
import type { OutboxError, OutboxItem, OutboxStatus, QueuedRequest } from './types';

// The outbox: records saved on the device until the server has them (Hatua 12).
//
// - `submit` is what a form calls. Online, it sends right away so the form can show the
//   server's answer; offline, or when the answer is lost, it keeps the record for later.
// - The runner sends kept records oldest first, one at a time, for the signed-in user and
//   organization only. It runs when the connection returns, when the app comes to the
//   foreground, after a new record, and from "Sync now" (OfflineSync.tsx wires these).
// - The server wins (user decision, 2026-12-23): a refused record stays "rejected" with the
//   server's message until the user fixes or discards it. Nothing is dropped silently.

export type OutboxScope = { userId: string; organizationId: string };

export type OutboxState = {
  loaded: boolean;
  /** Every saved record on the device, all users and organizations, oldest first. */
  items: OutboxItem[];
  /** The signed-in user and organization; only their records are shown and sent. */
  scope: OutboxScope | null;
  syncing: boolean;
  /** The last time the runner sent records, for a short "sent" message. */
  lastSent: { count: number; at: number } | null;
};

export type OutboxInput = {
  kind: string;
  request: QueuedRequest;
  /** One line for the pending-sync list, in the user's language. */
  summary: string;
  context?: OutboxItem['context'];
  /** Queries to refresh once the server has the record. */
  invalidate?: QueryKey[];
  /** When the user captured the record; defaults to now. */
  capturedAt?: string;
};

export type SubmitResult<T> = { queued: false; data: T } | { queued: true; item: OutboxItem };

// ---------------------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------------------

let state: OutboxState = { loaded: false, items: [], scope: null, syncing: false, lastSent: null };
const listeners = new Set<() => void>();
let queryClient: QueryClient | null = null;

const setState = (patch: Partial<OutboxState>) => {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
};

export const outboxStore = {
  getState: () => state,
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

export const isInScope = (item: OutboxItem, scope: OutboxScope | null) =>
  !!scope &&
  item.scope.userId === scope.userId &&
  item.scope.organizationId === scope.organizationId;

const sameScope = (a: OutboxScope | null, b: OutboxScope | null) =>
  a?.userId === b?.userId && a?.organizationId === b?.organizationId;

const currentIds = () => state.items.map((item) => item.id);
const findItem = (id: string) => state.items.find((item) => item.id === id);
const nowIso = () => new Date().toISOString();

// After a lost response the server may have the record: send it again only when a second copy
// is harmless; otherwise mark it "unknown" (checked on the server first, or left to the user).
const statusAfterLostResponse = (kind: string): OutboxStatus =>
  getOutboxKind(kind)?.duplicateSafe ? 'pending' : 'unknown';

// ---------------------------------------------------------------------------------------
// Loading and saving
// ---------------------------------------------------------------------------------------

let loading: Promise<void> | null = null;

function ensureLoaded() {
  if (!loading) {
    loading = outboxStorage
      .loadAll()
      .then((saved) => {
        // A record still "sending" means the app stopped mid-send.
        const items = saved.map((item) =>
          item.status === 'sending' ? { ...item, status: statusAfterLostResponse(item.kind) } : item
        );
        items
          .filter((item, index) => item.status !== saved[index].status)
          .forEach((item) => void outboxStorage.update(item));
        setState({ loaded: true, items });
      })
      .catch((error) => {
        // Never start from an empty list over records we could not read: try again next time.
        loading = null;
        throw error;
      });
  }
  return loading;
}

async function addItem(item: OutboxItem) {
  setState({ items: [...state.items, item] });
  try {
    await outboxStorage.add(item, currentIds);
  } catch (error) {
    setState({ items: state.items.filter((saved) => saved.id !== item.id) });
    throw error;
  }
}

async function updateItem(id: string, patch: Partial<OutboxItem>) {
  const current = findItem(id);
  if (!current) return undefined;
  const next = { ...current, ...patch };
  setState({ items: state.items.map((item) => (item.id === id ? next : item)) });
  await outboxStorage.update(next);
  return next;
}

async function removeItem(id: string) {
  if (!findItem(id)) return;
  setState({ items: state.items.filter((item) => item.id !== id) });
  await outboxStorage.remove(id, currentIds);
}

const invalidate = (keys: QueryKey[]) =>
  keys.forEach((queryKey) => void queryClient?.invalidateQueries({ queryKey }));

async function completed(item: OutboxItem) {
  await removeItem(item.id);
  invalidate(item.invalidate);
}

// ---------------------------------------------------------------------------------------
// Runner
// ---------------------------------------------------------------------------------------

let running = false;
let runAgain = false;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let failures = 0;

// Server trouble or a flaky connection: wait 5 s, 10 s, 20 s … up to 5 minutes.
function scheduleRetry() {
  failures += 1;
  const delay = Math.min(5 * 60_000, 5_000 * 2 ** (failures - 1));
  if (retryTimer) clearTimeout(retryTimer);
  retryTimer = setTimeout(() => {
    retryTimer = null;
    void syncNow();
  }, delay);
}

type SendStep = 'sent' | 'next' | 'stop';

async function applyFailure(item: OutboxItem, failure: SendFailure): Promise<SendStep> {
  if (failure.type === 'rejected') {
    await updateItem(item.id, { status: 'rejected', error: failure.error });
    return 'next';
  }
  if (failure.type === 'retryLater') {
    await updateItem(item.id, { status: 'pending', error: failure.error });
    scheduleRetry();
    return 'stop';
  }
  const status = failure.maybeApplied ? statusAfterLostResponse(item.kind) : 'pending';
  await updateItem(item.id, { status, error: failure.error });
  if (onlineManager.isOnline()) scheduleRetry();
  return 'stop';
}

async function send(item: OutboxItem): Promise<SendStep> {
  await updateItem(item.id, {
    status: 'sending',
    attempts: item.attempts + 1,
    lastAttemptAt: nowIso(),
  });
  try {
    await sendQueuedRequest(item.request, item.id);
  } catch (error) {
    return applyFailure(item, classifySendError(error, onlineManager.isOnline()));
  }
  failures = 0;
  await completed(item);
  return 'sent';
}

// 'found': the server has it already; 'missing': send it; 'error': could not check now.
async function checkOnServer(item: OutboxItem): Promise<'found' | 'missing' | 'error'> {
  const findOnServer = getOutboxKind(item.kind)?.findOnServer;
  if (!findOnServer) return 'error';
  try {
    return (await findOnServer(item)) ? 'found' : 'missing';
  } catch {
    scheduleRetry();
    return 'error';
  }
}

const isSendable = (item: OutboxItem) =>
  item.status === 'pending' ||
  (item.status === 'unknown' && !!getOutboxKind(item.kind)?.findOnServer);

async function runPass() {
  const scope = state.scope;
  if (!scope) return;
  const queue = state.items.filter((item) => isInScope(item, scope) && isSendable(item));
  if (!queue.length) return;

  setState({ syncing: true });
  let sent = 0;
  for (const queued of queue) {
    if (!onlineManager.isOnline() || !sameScope(state.scope, scope)) break;
    // The user may have discarded or fixed it while earlier records were sending.
    const item = findItem(queued.id);
    if (!item || !isSendable(item)) continue;

    if (item.status === 'unknown') {
      const check = await checkOnServer(item);
      if (check === 'error') break;
      if (check === 'found') {
        await completed(item);
        sent += 1;
        continue;
      }
    }
    const step = await send(item);
    if (step === 'sent') sent += 1;
    if (step === 'stop') break;
  }
  setState({ syncing: false, ...(sent ? { lastSent: { count: sent, at: Date.now() } } : {}) });
}

/** Sends what is waiting, if the device is online and someone is signed in. */
export async function syncNow() {
  if (running) {
    runAgain = true;
    return;
  }
  running = true;
  try {
    await ensureLoaded();
    do {
      runAgain = false;
      if (!onlineManager.isOnline()) break;
      await runPass();
    } while (runAgain);
  } catch (error) {
    if (__DEV__) console.warn('[outbox] sync failed', error);
  } finally {
    running = false;
    if (state.syncing) setState({ syncing: false });
  }
}

// ---------------------------------------------------------------------------------------
// What forms and screens call
// ---------------------------------------------------------------------------------------

function requireScope() {
  if (!state.scope) throw new Error('Sign in to save records.');
  return state.scope;
}

const itemFields = (input: OutboxInput, existing?: OutboxItem) => ({
  kind: input.kind,
  request: input.request,
  summary: input.summary,
  context: input.context ?? existing?.context ?? {},
  invalidate: input.invalidate ?? existing?.invalidate ?? [],
  capturedAt: input.capturedAt ?? existing?.capturedAt ?? nowIso(),
});

async function createItem(
  id: string,
  scope: OutboxScope,
  input: OutboxInput,
  status: OutboxStatus,
  error?: OutboxError
) {
  const item: OutboxItem = {
    id,
    ...itemFields(input),
    scope,
    status,
    attempts: 0,
    ...(error ? { error } : {}),
  };
  await addItem(item);
  return item;
}

/**
 * Saves a record. Online, it is sent now: the result is the server's answer, and a refusal
 * (4xx) or server error is thrown for the form to show, with nothing kept. Offline, or when the
 * answer is lost on the way, the record is kept on the device and `{ queued: true }` is
 * returned. On success the `invalidate` queries are refreshed.
 *
 * `replaceId` saves the user's fix of a kept record (the pending-sync screen's "Fix"): the record
 * keeps its id, so it is never sent twice under two references.
 */
export async function submit<T = unknown>(
  input: OutboxInput & { replaceId?: string }
): Promise<SubmitResult<T>> {
  await ensureLoaded();
  const scope = requireScope();
  const existing = input.replaceId ? findItem(input.replaceId) : undefined;
  const id = existing?.id ?? Crypto.randomUUID();
  const fields = itemFields(input, existing);

  if (!onlineManager.isOnline()) {
    const item = existing
      ? await updateItem(id, { ...fields, status: 'pending', error: undefined })
      : await createItem(id, scope, input, 'pending');
    return { queued: true, item: item as OutboxItem };
  }

  if (existing) {
    // "sending" keeps the runner away from it while this request is out.
    await updateItem(id, {
      ...fields,
      status: 'sending',
      attempts: existing.attempts + 1,
      lastAttemptAt: nowIso(),
    });
  }

  let data: T;
  try {
    data = (await sendQueuedRequest(fields.request, id)).data as T;
  } catch (error) {
    const failure = classifySendError(error, onlineManager.isOnline());
    if (failure.type === 'noResponse') {
      const status = failure.maybeApplied ? statusAfterLostResponse(input.kind) : 'pending';
      const item = existing
        ? await updateItem(id, { status, error: failure.error })
        : await createItem(id, scope, input, status, failure.error);
      if (onlineManager.isOnline()) scheduleRetry();
      return { queued: true, item: item as OutboxItem };
    }
    if (existing) {
      if (failure.type === 'retryLater') {
        // Already a kept record: it stays kept and is sent later.
        const item = await updateItem(id, { status: 'pending', error: failure.error });
        scheduleRetry();
        return { queued: true, item: item as OutboxItem };
      }
      await updateItem(id, { status: 'rejected', error: failure.error });
    }
    throw error;
  }

  if (existing) await removeItem(id);
  invalidate(fields.invalidate);
  return { queued: false, data };
}

export const outbox = {
  submit,
  syncNow,

  get: (id: string) => findItem(id),

  /** "Send again": a rejected record, or an unconfirmed one the user decides to resend. */
  async retry(id: string) {
    const item = findItem(id);
    if (!item || item.status === 'sending') return;
    // An unconfirmed record of a kind the app can check stays "unknown": the runner looks for
    // it on the server before sending it again.
    const checkFirst = item.status === 'unknown' && !!getOutboxKind(item.kind)?.findOnServer;
    await updateItem(id, { status: checkFirst ? 'unknown' : 'pending' });
    failures = 0;
    void syncNow();
  },

  /** Deletes a record that has not reached the server. */
  discard: (id: string) => removeItem(id),

  /** Called by OfflineSync when the signed-in user or organization changes. */
  setScope(scope: OutboxScope | null) {
    if (sameScope(state.scope, scope)) return;
    setState({ scope });
    if (scope) void syncNow();
    else if (retryTimer) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
  },

  /** Called by OfflineSync: the client whose queries are refreshed after a send. */
  setQueryClient(client: QueryClient) {
    queryClient = client;
  },

  load: () => ensureLoaded(),
};
