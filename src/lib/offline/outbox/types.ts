import type { QueryKey } from '@tanstack/react-query';

// The outbox keeps records captured without a network on the device and sends them, oldest
// first, when the connection returns (Hatua 12, user decision 2026-12-23: only the Bio
// measurement, activity and weight-sample rounds are queued).

/**
 * A POST the outbox can send later. Services build it (the URL stays in the service file) and
 * screens hand it to `outbox.enqueue`.
 */
export type QueuedRequest = {
  method: 'POST';
  url: string;
  data: unknown;
};

/**
 * - `pending`: waiting for the network or for its turn.
 * - `sending`: being sent now.
 * - `rejected`: the server refused it (4xx). It waits for the user to fix or discard it.
 * - `unknown`: the connection dropped after the request left, so the server may already have
 *   it. Kinds with `findOnServer` are checked automatically; others wait for the user.
 */
export type OutboxStatus = 'pending' | 'sending' | 'rejected' | 'unknown';

/** Bio round lines the server refused, as `row_errors[{ batch_id, message }]`. */
// A refused line: batch_id on batch lines, unit_id on measurement lines (web MeasurementForm).
export type OutboxRowError = {
  batch_id?: number | string;
  unit_id?: number | string;
  message: string;
};

export type OutboxError = {
  message: string;
  status?: number;
  rowErrors?: OutboxRowError[];
  fieldErrors?: Record<string, string>;
};

export type OutboxItem = {
  /** Client reference (UUID), sent as the `Idempotency-Key` header on every attempt. */
  id: string;
  /** What the record is, for example 'bioRound.measurement'; see `registerOutboxKind`. */
  kind: string;
  request: QueuedRequest;
  /** Who captured it: an item is only sent while the same user and organization are signed in. */
  scope: { userId: string; organizationId: string };
  /** Free values the consumer needs later, for example `{ farmId, farmName }`. */
  context: Record<string, string | number | null>;
  /** One line describing the record, in the language it was captured in. */
  summary: string;
  /** When the user saved it (device clock, ISO 8601). */
  capturedAt: string;
  status: OutboxStatus;
  attempts: number;
  lastAttemptAt?: string;
  error?: OutboxError;
  /** Queries to refresh once the server has the record. */
  invalidate: QueryKey[];
};

export type OutboxKindConfig = {
  /** Shown in the pending-sync list. */
  label: () => string;
  /**
   * Sending a second copy is harmless (measurements, activities): after a lost response the
   * item is simply sent again.
   */
  duplicateSafe: boolean;
  /**
   * For kinds that are not duplicate safe: after a lost response, look for the record on the
   * server. Resolve `true` when the server already has it; the item then counts as sent.
   */
  findOnServer?: (item: OutboxItem) => Promise<boolean>;
  /** Opens the consumer's form to fix a rejected item (the pending-sync screen's "Fix"). */
  openEditor?: (item: OutboxItem) => void;
};
