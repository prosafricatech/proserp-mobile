import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Chip, Divider, Text, Tooltip } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import { recurringTransactionsApi } from '../../../api/modules/accounts/recurringTransactions/services';
import { useAuth } from '../../../auth/AuthProvider';
import FullScreenDialog from '../../../components/common/FullScreenDialog';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary, format } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { LabeledInput, RecurringAlert } from './recurringInputs';
import { useRecurringKeys } from './recurringQueries';
import {
  formatScheduleAmount,
  ScheduleField,
  scheduleDate,
  scheduleEvery,
  scheduleProgress,
  scheduleStatusLabel,
  scheduleTypeLabel,
} from './RecurringTransactionListItem';
import type { RecurringRun, RecurringScheduleDetails } from './recurringUtils';

const t = dictionary.accounts.recurringTransactions;

type Props = {
  scheduleId: number;
  onClose: () => void;
};

// Port of live-repo accounts/recurringTransactions/RecurringTransactionViewDialogContent.tsx: the
// schedule, its lines and its posting history, where a posted occurrence can be cancelled with a
// reason (RECURRING_TRANSACTIONS_CANCEL_OCCURRENCE). Web's tables become cards.
export default function RecurringTransactionViewDialog({ scheduleId, onClose }: Props) {
  const { palette } = useAppTheme();
  const { checkOrganizationPermission } = useAuth();
  const queryClient = useQueryClient();
  const keys = useRecurringKeys();
  const [notice, setNotice] = useState('');
  const [cancelRun, setCancelRun] = useState<RecurringRun | null>(null);
  const [reason, setReason] = useState('');

  const scheduleQuery = useQuery({
    queryKey: keys.detail(scheduleId),
    queryFn: () => recurringTransactionsApi.show<RecurringScheduleDetails>(scheduleId),
  });
  const schedule = scheduleQuery.data;

  // ---- Cancel one posting ----
  const cancelOccurrence = useMutation({
    mutationFn: (run: RecurringRun) =>
      recurringTransactionsApi.cancelOccurrence({ id: scheduleId, runId: run.id, reason }),
    onSuccess: (data) => {
      setNotice(data?.message ?? '');
      setCancelRun(null);
      setReason('');
      void queryClient.invalidateQueries({ queryKey: keys.detail(scheduleId) });
      void queryClient.invalidateQueries({ queryKey: keys.transactions });
    },
    onError: (error) => setNotice(getErrorMessage(error)),
  });

  const canCancel = checkOrganizationPermission([
    PERMISSIONS.RECURRING_TRANSACTIONS_CANCEL_OCCURRENCE,
  ]);

  const sectionTitle = (title: string) => (
    <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>{title}</Text>
  );
  const box = [styles.box, { borderColor: palette.divider, backgroundColor: palette.paper }];

  const renderBody = (details: RecurringScheduleDetails) => {
    const payload = details.payload;
    const runs = details.runs ?? [];
    const isTotal = details.amount_mode === 'total';

    return (
      <>
        {details.last_error ? (
          <RecurringAlert tone="error">
            {`${t.view.labels.lastError}: ${details.last_error}`}
          </RecurringAlert>
        ) : null}

        <View style={styles.fields}>
          <ScheduleField
            label={t.list.labels.type}
            value={scheduleTypeLabel(details.transaction_type)}
          />
          <ScheduleField
            label={t.list.labels.status}
            value={
              <Chip compact mode="outlined" textStyle={styles.chipText}>
                {scheduleStatusLabel(details.status)}
              </Chip>
            }
          />
          <ScheduleField
            label={t.form.labels.amountMode}
            value={isTotal ? t.form.labels.total : t.form.labels.fixed}
          />
          <ScheduleField label={t.view.labels.repeats} value={scheduleEvery(details)} />
          <ScheduleField label={t.form.labels.startDate} value={scheduleDate(details.start_date)} />
          <ScheduleField
            label={t.form.labels.postTime}
            value={`${(details.post_time ?? '00:00').slice(0, 5)} (${details.timezone ?? ''})`}
          />
          <ScheduleField
            label={isTotal ? t.form.labels.periods : t.form.labels.ends}
            value={
              details.end_date
                ? scheduleDate(details.end_date)
                : (details.max_occurrences ?? t.form.labels.never)
            }
          />
          <ScheduleField label={t.list.labels.next} value={scheduleDate(details.next_run_date)} />
          <ScheduleField label={t.list.labels.progress} value={scheduleProgress(details)} />
          <ScheduleField label={t.view.labels.narration} value={payload?.narration ?? null} />
        </View>

        <Divider />
        {sectionTitle(t.view.labels.lines)}
        <View style={box}>
          {(payload?.items ?? []).map((item, index) => (
            <View key={index} style={styles.card}>
              {index > 0 ? <Divider style={styles.cardDivider} /> : null}
              <ScheduleField label={t.view.labels.debit} value={item.debit_ledger_name ?? null} />
              <ScheduleField label={t.view.labels.credit} value={item.credit_ledger_name ?? null} />
              <ScheduleField label={t.view.labels.description} value={item.description ?? null} />
              <ScheduleField
                label={isTotal ? t.view.labels.totalAmount : t.view.labels.amount}
                value={formatScheduleAmount(item.amount)}
              />
            </View>
          ))}
        </View>

        <Divider />
        {sectionTitle(t.view.labels.history)}
        {runs.length === 0 ? (
          <Text style={{ color: palette.textSecondary }}>{t.view.labels.noRuns}</Text>
        ) : (
          <View style={box}>
            {runs.map((run, index) => (
              <View key={run.id} style={styles.card}>
                {index > 0 ? <Divider style={styles.cardDivider} /> : null}
                <View style={styles.runHeader}>
                  <Text style={[styles.strong, { color: palette.textPrimary }]}>
                    {`#${run.occurrence_no}`}
                  </Text>
                  <RunStatusChip run={run} />
                </View>
                <ScheduleField
                  label={t.view.labels.date}
                  value={scheduleDate(run.scheduled_date)}
                />
                <ScheduleField label={t.view.labels.voucher} value={run.voucherNo ?? null} />
                {canCancel && run.status === 'posted' && !run.cancelled_at ? (
                  <Button
                    compact
                    mode="text"
                    textColor={palette.error}
                    style={styles.runAction}
                    onPress={() => setCancelRun(run)}
                  >
                    {t.view.buttons.cancelOccurrence}
                  </Button>
                ) : null}
              </View>
            ))}
          </View>
        )}
      </>
    );
  };

  return (
    <FullScreenDialog
      title={schedule?.name ?? t.view.title}
      closeLabel={t.view.buttons.close}
      onDismiss={onClose}
      loading={scheduleQuery.isPending}
      notice={notice}
      onNoticeDismiss={() => setNotice('')}
      footer={<Button onPress={onClose}>{t.view.buttons.close}</Button>}
    >
      {scheduleQuery.isError && !schedule ? (
        <RecurringAlert tone="error">{getErrorMessage(scheduleQuery.error)}</RecurringAlert>
      ) : null}
      {schedule ? renderBody(schedule) : null}

      {cancelRun ? (
        <FullScreenDialog
          title={format(t.view.cancelDialog.title, { voucherNo: cancelRun.voucherNo ?? '' })}
          closeLabel={t.form.buttons.cancel}
          onDismiss={() => setCancelRun(null)}
          dismissable={!cancelOccurrence.isPending}
          footer={
            <>
              <Button onPress={() => setCancelRun(null)} disabled={cancelOccurrence.isPending}>
                {t.form.buttons.cancel}
              </Button>
              <Button
                mode="contained"
                buttonColor={palette.error}
                loading={cancelOccurrence.isPending}
                disabled={cancelOccurrence.isPending || !reason.trim()}
                onPress={() => cancelOccurrence.mutate(cancelRun)}
              >
                {t.view.buttons.confirmCancel}
              </Button>
            </>
          }
        >
          <Text style={[styles.intro, { color: palette.textSecondary }]}>
            {t.view.cancelDialog.content}
          </Text>
          <LabeledInput
            label={t.view.cancelDialog.reason}
            value={reason}
            multiline
            onChangeText={setReason}
          />
        </FullScreenDialog>
      ) : null}
    </FullScreenDialog>
  );
}

// Web: Failed (red, the error as its title), Cancelled (plain) or Posted (green).
function RunStatusChip({ run }: { run: RecurringRun }) {
  const { palette } = useAppTheme();

  if (run.status === 'failed') {
    const chip = (
      <Chip
        compact
        mode="outlined"
        accessibilityHint={run.error ?? undefined}
        style={{ borderColor: palette.error }}
        textStyle={[styles.chipText, { color: palette.error }]}
      >
        {t.view.runStatus.failed}
      </Chip>
    );
    return run.error ? <Tooltip title={run.error}>{chip}</Tooltip> : chip;
  }
  if (run.cancelled_at) {
    return (
      <Chip compact mode="outlined" textStyle={styles.chipText}>
        {t.view.runStatus.cancelled}
      </Chip>
    );
  }
  return (
    <Chip
      compact
      mode="outlined"
      style={{ borderColor: palette.success }}
      textStyle={[styles.chipText, { color: palette.success }]}
    >
      {t.view.runStatus.posted}
    </Chip>
  );
}

const styles = StyleSheet.create({
  fields: { gap: 8 },
  sectionTitle: { fontFamily: fonts.semiBold, fontSize: 15 },
  box: { borderWidth: 1, borderRadius: 8, padding: 12, gap: 6 },
  card: { gap: 4 },
  cardDivider: { marginVertical: 6 },
  runHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  runAction: { alignSelf: 'flex-end' },
  strong: { fontFamily: fonts.bold },
  chipText: { fontSize: 12 },
  intro: { lineHeight: 20 },
});
