// Public surface of the outbox. See outbox.ts for how records are kept and sent.
export { outbox, isInScope, type OutboxInput, type OutboxScope, type SubmitResult } from './outbox';
export { registerOutboxKind, getOutboxKind } from './kinds';
export { useOutboxItems, useOutboxState, useOutboxSummary, type OutboxItemsFilter } from './hooks';
export type {
  OutboxError,
  OutboxItem,
  OutboxKindConfig,
  OutboxRowError,
  OutboxStatus,
  QueuedRequest,
} from './types';
