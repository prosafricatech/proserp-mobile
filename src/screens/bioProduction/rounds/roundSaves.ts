// What saving or deleting a daily record touches. The query lists are web's invalidations
// (RoundForm, MeasurementForm, ActivityForm and RoundListItem's delete), written with bioKeys.
// The measurement, activity and weight-sample records may be kept on the device and sent later
// (Hatua 12, user decision 2026-12-23): their outbox kinds and the one-line summary the
// pending-sync screen shows are here too.

import { onlineManager, type QueryKey } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { getFieldErrors } from '../../../api/client';
import type {
  BatchRoundMode,
  RoundDeleteRowError,
  RoundMode,
  RoundSaved,
} from '../../../api/modules/bioProduction/types';
import { dictionary, format } from '../../../i18n';
import type { OutboxItem } from '../../../lib/offline/outbox';
import { readableDate } from '../../dashboard/format';
import { bioKeys } from '../bioQueries';

const text = dictionary.bioProduction.rounds;

type OrganizationId = number | string | undefined;

// ---- Outbox ----

/** The outbox kinds of the three records that may wait on the device for the network. */
export const ROUND_OUTBOX_KINDS = {
  measurement: 'bioRound.measurement',
  activity: 'bioRound.activity',
  weighing: 'bioRound.weighing',
} as const;

export type OfflineRoundMode = keyof typeof ROUND_OUTBOX_KINDS;

export const isOfflineMode = (mode: RoundMode): mode is OfflineRoundMode =>
  mode in ROUND_OUTBOX_KINDS;

/** "Weight Samples · Farm A · 3 units weighed · 24 Dec 2026 10:30". */
export const outboxSummary = (
  mode: OfflineRoundMode,
  farmName: string,
  detail: string,
  date: string
) =>
  format(text.outbox.summary, {
    kind: text.titles[mode],
    farm: farmName,
    detail,
    time: readableDate(date, true),
  });

/** A kept record being fixed (pending sync's "Fix"): only refused ones are opened for a fix. */
export const isFixable = (item: OutboxItem | null | undefined): item is OutboxItem =>
  !!item && item.status === 'rejected';

/**
 * A save either reached the server (its answer) or was kept on the device. Saves that never use
 * the outbox (the other five kinds, every edit) always answer `queued: false`.
 */
export type SaveResult = { queued: false; data: RoundSaved } | { queued: true };

/**
 * The message a finished save shows: the server's, with a paid cost record's payment number. A
 * record kept on the device says why: no connection, or no answer while online (sent later).
 */
export const savedMessage = (result: SaveResult) =>
  result.queued
    ? onlineManager.isOnline()
      ? dictionary.offline.queuedNoAnswer
      : dictionary.offline.queued
    : result.data.paymentNo
      ? `${result.data.message} · ${result.data.paymentNo}`
      : result.data.message;

// ---- What the server refused ----

/** Lines the server refused when saving: `row_errors[{ batch_id | unit_id, message }]`. */
export type SaveRefusal = {
  batch_id?: number | string;
  unit_id?: number | string;
  message: string;
};

export const refusedLines = (error: unknown): SaveRefusal[] | undefined => {
  if (!isAxiosError(error)) return undefined;
  const rows = (error.response?.data as { row_errors?: unknown } | undefined)?.row_errors;
  return Array.isArray(rows) ? (rows as SaveRefusal[]) : undefined;
};

/** Lines a delete could not reverse: `row_errors[{ unit, batchNo, message }]`. */
export const refusedDeletes = (error: unknown): RoundDeleteRowError[] | undefined => {
  if (!isAxiosError(error)) return undefined;
  const rows = (error.response?.data as { row_errors?: unknown } | undefined)?.row_errors;
  return Array.isArray(rows) ? (rows as RoundDeleteRowError[]) : undefined;
};

/** Field errors of a refused save ({ field: message }), for the fields the forms show. */
export const refusedFields = (error: unknown) => getFieldErrors(error);

// ---- Queries each save refreshes (web invalidations) ----

/** RoundForm (feeding, mortality, weighing, cost, harvest, produce). */
export const roundSaveKeys = (organizationId: OrganizationId, mode: BatchRoundMode): QueryKey[] => [
  bioKeys.rounds.list(organizationId, mode),
  bioKeys.rounds.detail(organizationId),
  bioKeys.batches.produce(organizationId),
  bioKeys.rounds.batches(organizationId),
  bioKeys.stock(organizationId),
  bioKeys.batches.list(organizationId),
  bioKeys.batches.detail(organizationId),
  bioKeys.batches.inputs(organizationId),
  bioKeys.batches.mortalities(organizationId),
];

/** MeasurementForm. */
export const measurementSaveKeys = (organizationId: OrganizationId): QueryKey[] => [
  bioKeys.rounds.list(organizationId, 'measurement'),
  bioKeys.rounds.detail(organizationId),
  bioKeys.productionUnits.environment(organizationId),
  bioKeys.batches.summary(organizationId),
];

/** ActivityForm. */
export const activitySaveKeys = (organizationId: OrganizationId): QueryKey[] => [
  bioKeys.rounds.list(organizationId, 'activity'),
  bioKeys.rounds.detail(organizationId),
  bioKeys.rounds.batches(organizationId),
  bioKeys.batches.summary(organizationId),
  bioKeys.dashboard.data(organizationId),
];

/** RoundListItem's delete. */
export const recordDeleteKeys = (organizationId: OrganizationId, mode: RoundMode): QueryKey[] => [
  bioKeys.rounds.list(organizationId, mode),
  bioKeys.batches.detail(organizationId),
  bioKeys.batches.list(organizationId),
  bioKeys.batches.inputs(organizationId),
  bioKeys.batches.mortalities(organizationId),
  bioKeys.batches.summary(organizationId),
  bioKeys.dashboard.data(organizationId),
];
