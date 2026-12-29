import { useSyncExternalStore } from 'react';
import { isInScope, outboxStore } from './outbox';
import type { OutboxItem } from './types';

const getState = outboxStore.getState;

/** The whole outbox state; re-renders when anything in it changes. */
export function useOutboxState() {
  return useSyncExternalStore(outboxStore.subscribe, getState, getState);
}

export type OutboxItemsFilter = {
  kinds?: readonly string[];
  /** Every listed context value must match, for example `{ farmId: 3 }`. */
  context?: OutboxItem['context'];
};

const matches = (item: OutboxItem, filter?: OutboxItemsFilter) =>
  (!filter?.kinds || filter.kinds.includes(item.kind)) &&
  Object.entries(filter?.context ?? {}).every(([key, value]) => item.context[key] === value);

/** The signed-in user's records still on the device, oldest first. */
export function useOutboxItems(filter?: OutboxItemsFilter) {
  const { items, scope } = useOutboxState();
  return items.filter((item) => isInScope(item, scope) && matches(item, filter));
}

/** Counts for the header icon and the sign-out warning. */
export function useOutboxSummary() {
  const { items, scope, syncing, lastSent } = useOutboxState();
  let waiting = 0;
  let attention = 0;
  let otherAccounts = 0;
  items.forEach((item) => {
    if (!isInScope(item, scope)) otherAccounts += 1;
    else if (item.status === 'rejected' || item.status === 'unknown') attention += 1;
    else waiting += 1;
  });
  return { waiting, attention, total: waiting + attention, otherAccounts, syncing, lastSent };
}
