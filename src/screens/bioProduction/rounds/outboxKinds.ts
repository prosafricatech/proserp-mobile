// Registers the Bio daily records that the outbox may keep on the device (measurement, activity
// and weight-sample rounds; Hatua 12 user decision, 2026-12-23) with registerOutboxKind from
// src/lib/offline/outbox. src/offlineKinds.ts imports this file at start-up.
//
// - Measurements and activities are safe to send twice (the server takes a repeated reading or
//   activity as the same work), so after a lost answer they are simply sent again.
// - A weight sample is not: a second copy would be a second weighing. After a lost answer the
//   outbox first looks for it on the server (findOnServer below) and only sends it when it is
//   not there.
// - "Fix" on the pending-sync screen opens the record's list with `outboxItemId`, which opens
//   its form with what was saved (DailyRecordsContent).

import dayjs from 'dayjs';
import { roundsApi } from '../../../api/modules/bioProduction/rounds/services';
import type { RoundRecord, WeighingRoundPayload } from '../../../api/modules/bioProduction/types';
import { dictionary } from '../../../i18n';
import { registerOutboxKind, type OutboxItem } from '../../../lib/offline/outbox';
import { navigationRef } from '../../../navigation/navigationRef';
import { ROUND_OUTBOX_KINDS } from './roundSaves';

const text = dictionary.bioProduction.rounds;

const STAMP = 'YYYY-MM-DD HH:mm:ss';

/** Grams a saved average weight may differ by from the one sent (the server's rounding). */
const WEIGHT_TOLERANCE_G = 0.5;

/** Whether a saved weighing holds exactly the lines sent: the same batches, counts and weights. */
const sameLines = (record: RoundRecord, body: WeighingRoundPayload) => {
  const unmatched = [...(record.lines ?? [])];
  if (unmatched.length !== body.entries.length) return false;

  return body.entries.every((entry) => {
    const index = unmatched.findIndex(
      (line) =>
        Number(line.batch_id) === Number(entry.batch_id) &&
        Number(line.sample_size) === entry.sample_size &&
        Math.abs(Number(line.average_weight_g) - entry.average_weight_g) <= WEIGHT_TOLERANCE_G
    );
    if (index === -1) return false;
    unmatched.splice(index, 1);

    return true;
  });
};

/**
 * Whether the server already has a kept weight sample whose answer was lost: the farm's weighings
 * dated within a minute of it, with as many lines, are read one by one for the same lines.
 * Network and server errors are thrown, so the outbox checks again later instead of sending.
 */
async function weighingOnServer(item: OutboxItem) {
  const body = item.request.data as WeighingRoundPayload;
  const at = dayjs(body.sample_date);
  const page = await roundsApi.list({
    kind: 'weighing',
    farm_id: body.farm_id,
    from: at.subtract(1, 'minute').startOf('minute').format(STAMP),
    to: at.add(1, 'minute').endOf('minute').format(STAMP),
    page: 1,
    limit: 100,
  });
  const candidates = (page.data ?? []).filter(
    (record) => Number(record.lines_count) === body.entries.length
  );

  for (const candidate of candidates) {
    if (sameLines(await roundsApi.get(candidate.id), body)) return true;
  }

  return false;
}

registerOutboxKind(ROUND_OUTBOX_KINDS.measurement, {
  label: () => text.titles.measurement,
  duplicateSafe: true,
  openEditor: (item) => {
    if (!navigationRef.isReady()) return;
    navigationRef.navigate('App', {
      screen: 'BioMeasurementRecords',
      params: { outboxItemId: item.id },
    });
  },
});

registerOutboxKind(ROUND_OUTBOX_KINDS.activity, {
  label: () => text.titles.activity,
  duplicateSafe: true,
  openEditor: (item) => {
    if (!navigationRef.isReady()) return;
    navigationRef.navigate('App', {
      screen: 'BioActivityRecords',
      params: { outboxItemId: item.id },
    });
  },
});

registerOutboxKind(ROUND_OUTBOX_KINDS.weighing, {
  label: () => text.titles.weighing,
  duplicateSafe: false,
  findOnServer: weighingOnServer,
  openEditor: (item) => {
    if (!navigationRef.isReady()) return;
    navigationRef.navigate('App', {
      screen: 'BioWeightRecords',
      params: { outboxItemId: item.id },
    });
  },
});
