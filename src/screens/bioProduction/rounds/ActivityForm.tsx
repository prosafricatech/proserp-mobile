// Port of live-repo bioProduction/rounds/ActivityForm.tsx: recurring stage work (a net change,
// say) done in several cages at once: pick the activity and the date, tick the cages it was done
// in, save. Each cage shows how it stands (late, due soon, never logged) so the late ones can be
// ticked in one go. What a stage calls for is set on the species template.
//
// It renders its own full-screen dialog; `item` loads a saved record for correction. Web reads
// the farm from FarmFirstPage's context; contexts do not reach Paper portals, so it is a prop.
// Web lists the cages in a box that scrolls on its own; the dialog scrolls here instead.
//
// Offline (Hatua 12, user decision 2026-12-23): a new activity record goes through the outbox,
// so it is kept on the device without a network and sent later; the cages and their activities
// come from the copy saved on the device. `outboxItem` opens a kept record the server refused,
// to be fixed and saved in its place. Corrections are saved online only.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Checkbox, Chip, ProgressBar, Switch, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import { roundRequests, roundsApi } from '../../../api/modules/bioProduction/rounds/services';
import type {
  ActivityRoundPayload,
  BioFarm,
  RoundBatchRow,
  RoundDueActivity,
  RoundRecord,
  RoundSaved,
} from '../../../api/modules/bioProduction/types';
import { useAuth } from '../../../auth/AuthProvider';
import FullScreenDialog from '../../../components/common/FullScreenDialog';
import { EmptyState, ErrorState } from '../../../components/common/ScreenState';
import OfflineDataNotice from '../../../components/offline/OfflineDataNotice';
import { dictionary, format } from '../../../i18n';
import { outbox, type OutboxItem } from '../../../lib/offline/outbox';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { bioKeys } from '../bioQueries';
import BioSelect from '../shared/BioSelect';
import { isUnavailableOffline, useBioRoundBatches } from '../shared/bioReferenceQueries';
import { nowStamp } from '../shared/dateTime';
import InfoHint from '../shared/InfoHint';
import PlainField from './PlainField';
import RecordDateField from './RecordDateField';
import RoundNotice from './RoundNotice';
import {
  activitySaveKeys,
  outboxSummary,
  refusedFields,
  refusedLines,
  ROUND_OUTBOX_KINDS,
  savedMessage,
  type SaveResult,
} from './roundSaves';

const text = dictionary.bioProduction.rounds;
const t = text.activity;
const common = dictionary.bioProduction.common;
const pendingSync = dictionary.offline.pendingSync;
const masters = dictionary.masters.common;

const STAMP = 'YYYY-MM-DD HH:mm:ss';
const NO_BATCHES: RoundBatchRow[] = [];

/**
 * The activity as a person names it: batches on different stages share one name, so they can be
 * recorded in one go.
 */
const keyOf = (name: string) => name.trim().toLowerCase();

const natural = (a: string, b: string) =>
  a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });

/** Refusals by batch: `row_errors[{ batch_id, message }]`. */
const byBatch = (rows: { batch_id?: number | string; message: string }[]) =>
  rows.reduce<Record<number, string[]>>((all, row) => {
    if (row.batch_id == null) return all;
    const id = Number(row.batch_id);

    return { ...all, [id]: [...(all[id] ?? []), row.message] };
  }, {});

type Entry = { row: RoundBatchRow; due: RoundDueActivity };

export type ActivityFormProps = {
  farm: BioFarm;
  /** A saved record to correct; the list passes the record, so its number titles the form. */
  item?: { id: number; recordNo?: string } | null;
  /** An activity record kept on the device that the server refused, opened to be fixed. */
  outboxItem?: OutboxItem | null;
  onClose: () => void;
  onNotice: (message: string) => void;
};

/** Web's wrapper: a saved record is loaded with its lines before it is edited. */
export default function ActivityForm({
  farm,
  item,
  outboxItem,
  onClose,
  onNotice,
}: ActivityFormProps) {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const editing = !!item?.id;

  const recordQuery = useQuery({
    queryKey: bioKeys.rounds.editDetail(organizationId, item?.id),
    queryFn: () => roundsApi.get(item!.id),
    enabled: editing && organizationId != null,
    gcTime: 0,
  });
  const record = recordQuery.data;

  if (!editing || record) {
    return (
      <ActivityFormBody
        farm={farm}
        record={record ?? null}
        outboxItem={editing ? null : (outboxItem ?? null)}
        onClose={onClose}
        onNotice={onNotice}
      />
    );
  }

  const unavailable = isUnavailableOffline(recordQuery);

  return (
    <FullScreenDialog
      title={item?.recordNo ? format(text.edit.activity, { recordNo: item.recordNo }) : common.edit}
      closeLabel={dictionary.tooltips.close}
      onDismiss={onClose}
      loading={!unavailable && !recordQuery.isError}
    >
      {unavailable ? <EmptyState message={dictionary.offline.notAvailableOffline} /> : null}
      {recordQuery.isError ? (
        <ErrorState error={recordQuery.error} onRetry={() => recordQuery.refetch()} />
      ) : null}
    </FullScreenDialog>
  );
}

type BodyProps = {
  farm: BioFarm;
  record: RoundRecord | null;
  outboxItem: OutboxItem | null;
  onClose: () => void;
  onNotice: (message: string) => void;
};

function ActivityFormBody({ farm, record, outboxItem, onClose, onNotice }: BodyProps) {
  const { palette, isDark } = useAppTheme();
  // Web marks a refused cage with the error colour at 10% (alpha(error, 0.1)).
  const refusedBackground = isDark ? 'rgba(231, 49, 69, 0.18)' : 'rgba(231, 49, 69, 0.1)';
  const queryClient = useQueryClient();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  // A kept record being fixed: what it was saved with.
  const kept = outboxItem ? (outboxItem.request.data as ActivityRoundPayload) : null;

  const [date, setDate] = useState(() =>
    record ? dayjs(record.record_date).format(STAMP) : (kept?.event_date ?? nowStamp())
  );
  // The activity picked on the form; until then the saved record's (or the kept record's).
  const [picked, setPicked] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<number>>(
    () =>
      new Set(
        record
          ? (record.lines ?? []).map((line) => line.batch_id)
          : (kept?.entries ?? []).map((entry) => entry.batch_id)
      )
  );
  const [remarks, setRemarks] = useState<string>(() =>
    String(record?.lines?.[0]?.remarks ?? kept?.entries[0]?.remarks ?? '')
  );
  const [search, setSearch] = useState('');
  const [onlyLate, setOnlyLate] = useState(false);
  const [rowErrors, setRowErrors] = useState<Record<number, string[]>>(() =>
    byBatch(outboxItem?.error?.rowErrors ?? [])
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>(
    () => outboxItem?.error?.fieldErrors ?? {}
  );
  const [notice, setNotice] = useState('');
  // One save at a time: a second tap while the first is on its way does nothing.
  const saving = useRef(false);

  const batchesQuery = useBioRoundBatches(farm.id, 'activity');
  const batches = batchesQuery.data ?? NO_BATCHES;
  const isLoading = batchesQuery.isLoading;

  // A kept record names the activity by its id (one per stage): its name, from the cages.
  const keptName = useMemo(() => {
    const activityId = kept?.entries[0]?.activity_id;
    if (activityId == null) return '';
    for (const row of batches) {
      const found = (row.activities ?? []).find((activity) => activity.activity_id === activityId);
      if (found) return keyOf(found.activity);
    }
    return '';
  }, [batches, kept]);
  const savedName = record?.lines?.[0]?.activity ? keyOf(String(record.lines[0].activity)) : '';
  const chosen = picked ?? (record ? savedName : keptName);

  // Every activity name the open batches' stages call for.
  const names = useMemo(() => {
    const found = new Map<string, string>();
    batches.forEach((row) =>
      (row.activities ?? []).forEach((activity) =>
        found.set(keyOf(activity.activity), activity.activity)
      )
    );
    (record?.lines ?? []).forEach(
      (line) => line.activity && found.set(keyOf(String(line.activity)), String(line.activity))
    );

    return Array.from(found.entries())
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => natural(a.label, b.label));
  }, [batches, record]);

  // One row for each batch whose stage calls for the chosen activity.
  const rows = useMemo(
    () =>
      batches
        .map((row) => ({
          row,
          due: (row.activities ?? []).find((activity) => keyOf(activity.activity) === chosen),
        }))
        .filter((entry): entry is Entry => !!entry.due)
        .sort((a, b) => natural(a.row.unit.name, b.row.unit.name)),
    [batches, chosen]
  );

  const query = search.trim().toLowerCase();
  const visible = rows.filter(
    ({ row, due }) =>
      (!onlyLate || !!due.severity) &&
      (!query || `${row.unit.name} ${row.batchNo}`.toLowerCase().includes(query))
  );
  const lateCount = rows.filter(({ due }) => !!due.severity).length;
  const chosenRows = rows.filter(({ row }) => selected.has(row.batch_id));
  const activityLabel = names.find((name) => name.value === chosen)?.label ?? '';

  const toggle = (batchId: number) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(batchId)) next.delete(batchId);
      else next.add(batchId);

      return next;
    });

  const setMany = (ids: number[], on: boolean) =>
    setSelected((current) => {
      const next = new Set(current);
      ids.forEach((id) => (on ? next.add(id) : next.delete(id)));

      return next;
    });

  const standing = (due: RoundDueActivity) => {
    const dueOn = format(t.dueOn, { date: dayjs(due.due_date).format('D MMM') });
    const color = due.severity
      ? due.severity === 'critical'
        ? palette.error
        : palette.warning
      : due.never
        ? palette.textSecondary
        : palette.success;

    if (due.severity) {
      return (
        <Chip compact style={{ backgroundColor: color }} textStyle={styles.lateText}>
          {format(t.late, { days: due.over_days })}
        </Chip>
      );
    }

    return (
      <Chip
        compact
        mode="outlined"
        style={[styles.chip, { borderColor: color }]}
        textStyle={{ color: due.never ? palette.textPrimary : color }}
      >
        {dueOn}
      </Chip>
    );
  };

  // ---- Save ----
  const throughOutbox = !record;

  const save = useMutation({
    mutationFn: async (): Promise<SaveResult> => {
      const payload: ActivityRoundPayload = {
        farm_id: farm.id,
        event_date: date,
        entries: chosenRows.map(({ row, due }) => ({
          batch_id: row.batch_id,
          activity_id: due.activity_id,
          remarks: remarks.trim() || undefined,
        })),
      };

      if (record) {
        return { queued: false, data: await roundsApi.updateActivity(record.id, payload) };
      }

      const result = await outbox.submit<RoundSaved>({
        kind: ROUND_OUTBOX_KINDS.activity,
        request: roundRequests.activities(payload),
        summary: outboxSummary(
          'activity',
          farm.name,
          `${activityLabel} · ${format(text.summary.activity, { count: chosenRows.length })}`,
          date
        ),
        context: { farmId: farm.id, farmName: farm.name },
        invalidate: activitySaveKeys(organizationId),
        replaceId: outboxItem?.id,
      });

      return result.queued ? { queued: true } : { queued: false, data: result.data };
    },
    onSuccess: (result) => {
      onNotice(savedMessage(result));
      onClose();
      // The outbox refreshes these itself once the server has the record.
      if (!throughOutbox) {
        activitySaveKeys(organizationId).forEach(
          (queryKey) => void queryClient.invalidateQueries({ queryKey })
        );
      }
    },
    onError: (error) => {
      setFieldErrors(refusedFields(error));
      const refused = refusedLines(error);
      if (refused) {
        setRowErrors(byBatch(refused));
        setNotice(text.messages.nothingSaved);

        return;
      }
      setNotice(getErrorMessage(error, masters.failed));
    },
  });

  const submit = async () => {
    if (saving.current) return;
    saving.current = true;
    setRowErrors({});
    try {
      await save.mutateAsync();
    } catch {
      // Shown by the mutation's onError; the form stays open.
    } finally {
      saving.current = false;
    }
  };

  // Refusals of a kept record that name no cage on the list, and its field errors.
  const keptMessages = [
    ...(outboxItem?.error?.rowErrors ?? [])
      .filter((row) => row.batch_id == null)
      .map((row) => row.message),
    ...Object.entries(fieldErrors)
      .filter(([field]) => field !== 'event_date')
      .map(([, message]) => message),
  ];

  const title = record
    ? format(text.edit.activity, { recordNo: record.recordNo })
    : outboxItem
      ? format(text.outbox.fixTitle, { title: text.new.activity })
      : text.new.activity;

  return (
    <FullScreenDialog
      title={title}
      closeLabel={dictionary.tooltips.close}
      onDismiss={onClose}
      notice={notice}
      onNoticeDismiss={() => setNotice('')}
      footer={
        <>
          <Button onPress={onClose}>{common.cancel}</Button>
          <Button
            mode="contained"
            loading={save.isPending}
            disabled={!chosen || chosenRows.length === 0 || save.isPending}
            onPress={() => void submit()}
          >
            {common.submit}
          </Button>
        </>
      }
    >
      {outboxItem?.error ? (
        <RoundNotice severity="error">
          {[`${pendingSync.statuses.rejected}: ${outboxItem.error.message}`, ...keptMessages]
            .filter(Boolean)
            .join('\n')}
        </RoundNotice>
      ) : null}

      <OfflineDataNotice updatedAt={batchesQuery.dataUpdatedAt} />

      {/* WEB-QUIRK: unlike the other record forms, web's ActivityForm picker has no recording
          start date, only "not in the future"; kept as web. */}
      <RecordDateField
        label={text.labels.dateTime}
        value={date}
        onChange={(value) => value && setDate(value)}
        error={fieldErrors.event_date}
        fromRecordingStart={false}
      />
      <View style={styles.inline}>
        <View style={styles.flex}>
          <BioSelect
            required
            label={t.activity}
            options={names}
            value={chosen}
            onChange={(value) => {
              setPicked(String(value));
              setSelected(new Set());
              setRowErrors({});
            }}
            loading={isLoading}
            disabled={!!record}
          />
        </View>
        <InfoHint text={t.help} />
      </View>
      <PlainField label={t.remarks} value={remarks} onChangeText={setRemarks} maxLength={255} />

      {isLoading ? <ProgressBar indeterminate color={palette.primary} /> : null}
      {isUnavailableOffline(batchesQuery) ? (
        <EmptyState message={dictionary.offline.notAvailableOffline} />
      ) : !isLoading && names.length === 0 ? (
        <RoundNotice severity="info">{t.noneSet}</RoundNotice>
      ) : null}

      {chosen ? (
        <>
          <PlainField label={t.search} value={search} onChangeText={setSearch} />
          <View style={styles.inline}>
            <Switch
              value={onlyLate}
              onValueChange={setOnlyLate}
              accessibilityLabel={format(t.onlyLate, { count: lateCount })}
            />
            <Text style={[styles.flex, { color: palette.textPrimary }]}>
              {format(t.onlyLate, { count: lateCount })}
            </Text>
          </View>
          <View style={styles.buttons}>
            <Button
              compact
              disabled={lateCount === 0}
              onPress={() =>
                setMany(
                  rows.filter(({ due }) => !!due.severity).map(({ row }) => row.batch_id),
                  true
                )
              }
            >
              {t.selectLate}
            </Button>
            <Button
              compact
              disabled={visible.length === 0}
              onPress={() =>
                setMany(
                  visible.map(({ row }) => row.batch_id),
                  true
                )
              }
            >
              {t.selectShown}
            </Button>
            <Button
              compact
              textColor={palette.secondary}
              disabled={selected.size === 0}
              onPress={() => setSelected(new Set())}
            >
              {t.clear}
            </Button>
          </View>

          <View style={[styles.list, { borderColor: palette.divider }]}>
            {visible.length === 0 ? (
              <Text style={[styles.empty, { color: palette.textSecondary }]}>{t.noCages}</Text>
            ) : null}
            {visible.map(({ row, due }) => {
              const checked = selected.has(row.batch_id);
              const refused = rowErrors[row.batch_id];

              return (
                <Pressable
                  key={row.batch_id}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked }}
                  accessibilityLabel={`${row.unit.name} · ${row.batchNo}`}
                  onPress={() => toggle(row.batch_id)}
                  style={[
                    styles.cage,
                    {
                      borderColor: palette.divider,
                      backgroundColor: refused ? refusedBackground : 'transparent',
                    },
                  ]}
                >
                  <Checkbox.Android
                    status={checked ? 'checked' : 'unchecked'}
                    accessibilityLabel={`${row.unit.name} · ${row.batchNo}`}
                    onPress={() => toggle(row.batch_id)}
                  />
                  <View style={styles.flex}>
                    <Text
                      numberOfLines={1}
                      style={[styles.cageName, { color: palette.textPrimary }]}
                    >
                      {row.unit.name}
                    </Text>
                    <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                      {`${row.batchNo} · ${row.stage?.name ?? ''}`}
                    </Text>
                    <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                      {due.never
                        ? t.neverLogged
                        : format(t.lastDone, {
                            date: dayjs(due.last_done).format('D MMM YYYY'),
                          })}
                      {refused?.map((message) => (
                        <Text key={message} variant="bodySmall" style={{ color: palette.error }}>
                          {` · ${message}`}
                        </Text>
                      ))}
                    </Text>
                  </View>
                  {standing(due)}
                </Pressable>
              );
            })}
          </View>
          <Text variant="titleMedium" style={[styles.total, { color: palette.textPrimary }]}>
            {format(t.total, { count: chosenRows.length })}
          </Text>
        </>
      ) : null}

      {Object.keys(rowErrors).length > 0 ? (
        <RoundNotice severity="error">{text.messages.nothingSaved}</RoundNotice>
      ) : null}
    </FullScreenDialog>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 4 },
  list: { borderWidth: 1, borderRadius: 10, overflow: 'hidden' },
  empty: { padding: 16 },
  cage: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 4,
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    minHeight: 56,
  },
  cageName: { fontFamily: fonts.medium },
  chip: { backgroundColor: 'transparent' },
  lateText: { color: '#FFFFFF' },
  total: { textAlign: 'right', fontFamily: fonts.semiBold },
});
