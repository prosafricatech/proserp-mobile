import type { OutboxKindConfig } from './types';

// What the outbox knows about each kind of record. Consumers register their kinds in a module
// that App.tsx imports at start-up (src/offlineKinds.ts), so the runner can check and send
// records saved in an earlier session before their screen is opened.

const kinds = new Map<string, OutboxKindConfig>();

export function registerOutboxKind(kind: string, config: OutboxKindConfig) {
  kinds.set(kind, config);
}

/** A kind this app version no longer registers is sent as it is, with the safe defaults. */
export function getOutboxKind(kind: string): OutboxKindConfig | undefined {
  return kinds.get(kind);
}
