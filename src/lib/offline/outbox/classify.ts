import { isAxiosError } from 'axios';
import { getErrorMessage, getFieldErrors } from '../../../api/client';
import type { OutboxError, OutboxRowError } from './types';

// What a failed send means for a queued record. Pure, so the rules are easy to read and test.

export type SendFailure =
  /** The server answered and refused the record (4xx): the user must fix or discard it. */
  | { type: 'rejected'; error: OutboxError }
  /**
   * Try again later without asking the user: the server had a problem (5xx, 408, 425, 429), or
   * the session must be checked first (401; AuthProvider signs out if it is over).
   */
  | { type: 'retryLater'; error: OutboxError }
  /**
   * No answer at all. `maybeApplied` is true when the request may have reached the server
   * (a timeout, or a dropped connection while the device was online).
   */
  | { type: 'noResponse'; error: OutboxError; maybeApplied: boolean };

const RETRY_LATER_STATUSES = new Set([401, 408, 425, 429]);

const rowErrorsOf = (data: unknown): OutboxRowError[] | undefined => {
  const rows = (data as { row_errors?: unknown } | null)?.row_errors;
  if (!Array.isArray(rows)) return undefined;
  return rows
    .filter((row): row is OutboxRowError => typeof row?.message === 'string')
    .map((row) => ({ batch_id: row.batch_id, unit_id: row.unit_id, message: row.message }));
};

export function classifySendError(error: unknown, deviceOnline: boolean): SendFailure {
  const message = getErrorMessage(error);

  if (!isAxiosError(error)) {
    // A bug while building or reading the request: sending it again would fail the same way.
    return { type: 'rejected', error: { message } };
  }

  const status = error.response?.status;
  if (status !== undefined) {
    if (RETRY_LATER_STATUSES.has(status) || status >= 500) {
      return { type: 'retryLater', error: { message, status } };
    }
    const fieldErrors = getFieldErrors(error);
    return {
      type: 'rejected',
      error: {
        message,
        status,
        rowErrors: rowErrorsOf(error.response?.data),
        fieldErrors: Object.keys(fieldErrors).length ? fieldErrors : undefined,
      },
    };
  }

  if (error.code === 'ERR_CANCELED') {
    return { type: 'retryLater', error: { message } };
  }
  // A timeout means the request left the device. A network error while the device is offline
  // means it most likely never did; while online, the connection may have dropped mid-way.
  const timedOut = error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT';
  return { type: 'noResponse', error: { message }, maybeApplied: timedOut || deviceOnline };
}
