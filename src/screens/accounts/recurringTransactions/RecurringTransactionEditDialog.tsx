import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Button, Divider } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import { recurringTransactionsApi } from '../../../api/modules/accounts/recurringTransactions/services';
import FullScreenDialog from '../../../components/common/FullScreenDialog';
import { dictionary } from '../../../i18n';
import { RecurringAlert } from './recurringInputs';
import RecurringLinesEditor from './RecurringLinesEditor';
import { useRecurringKeys } from './recurringQueries';
import RecurringScheduleFields from './RecurringScheduleFields';
import {
  isScheduleFormComplete,
  scheduleFormFromSchedule,
  scheduleLinesAreValid,
  scheduleLinesFromPayload,
  scheduleLinesToBody,
  toSchedulePayload,
  type RecurringScheduleDetails,
  type ScheduleForm,
  type ScheduleLines,
} from './recurringUtils';

const t = dictionary.accounts.recurringTransactions.form;

type Props = {
  scheduleId: number;
  onClose: () => void;
  // Web's success snackbar, shown by the caller (the dialog closes).
  onNotice: (message: string) => void;
};

// Port of live-repo accounts/recurringTransactions/RecurringTransactionEditDialogContent.tsx:
// edits when and how often, and what each posting contains (narration, ledgers, amounts,
// descriptions). Currency and cost centers stay as they were copied. Changes reach future postings
// only; the ones already made are not touched.
export default function RecurringTransactionEditDialog({ scheduleId, onClose, onNotice }: Props) {
  const keys = useRecurringKeys();

  const scheduleQuery = useQuery({
    queryKey: keys.detail(scheduleId),
    queryFn: () => recurringTransactionsApi.show<RecurringScheduleDetails>(scheduleId),
  });

  if (!scheduleQuery.data) {
    return (
      <FullScreenDialog
        title={t.editTitle}
        closeLabel={t.buttons.cancel}
        onDismiss={onClose}
        loading={scheduleQuery.isPending}
        footer={<Button onPress={onClose}>{t.buttons.cancel}</Button>}
      >
        {scheduleQuery.isError ? (
          <RecurringAlert tone="error">{getErrorMessage(scheduleQuery.error)}</RecurringAlert>
        ) : null}
      </FullScreenDialog>
    );
  }

  return <EditScheduleForm schedule={scheduleQuery.data} onClose={onClose} onNotice={onNotice} />;
}

// Mounted once the schedule has loaded, so the form starts from it (web fills it in an effect).
function EditScheduleForm({
  schedule,
  onClose,
  onNotice,
}: {
  schedule: RecurringScheduleDetails;
  onClose: () => void;
  onNotice: (message: string) => void;
}) {
  const queryClient = useQueryClient();
  const keys = useRecurringKeys();
  const [notice, setNotice] = useState('');
  const [form, setForm] = useState<ScheduleForm>(() => scheduleFormFromSchedule(schedule));
  const [lines, setLines] = useState<ScheduleLines>(() =>
    scheduleLinesFromPayload(schedule.payload)
  );

  const structureLocked = (schedule.occurrences_count ?? 0) > 0;
  const type = schedule.transaction_type;
  // A total spread over periods is calculated from its lines, so once it has posted they are
  // history; the server refuses the change too.
  const linesEditable = !(structureLocked && schedule.amount_mode === 'total');
  const linesValid = !linesEditable || scheduleLinesAreValid(type, lines);

  // ---- Save ----
  const save = useMutation({
    mutationFn: () => {
      const payload = schedule.payload;
      // The update endpoint takes the same shape as creation. The lines come from the editor, or
      // are sent back as stored when they cannot change.
      const edited = linesEditable
        ? scheduleLinesToBody(type, lines)
        : {
            narration: payload.narration,
            header_ledger_id: payload.header_ledger_id,
            items: payload.items,
          };

      return recurringTransactionsApi.update({
        id: schedule.id,
        body: {
          ...toSchedulePayload(form),
          ...edited,
          currency_id: payload.currency_id,
          exchange_rate: payload.exchange_rate,
          cost_centers: (payload.cost_center_ids ?? []).map((id) => ({ id })),
        },
      });
    },
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: keys.list });
      void queryClient.invalidateQueries({ queryKey: keys.detail(schedule.id) });
      onNotice(data?.message ?? t.messages.updated);
      onClose();
    },
    onError: (error) => setNotice(getErrorMessage(error)),
  });

  return (
    <FullScreenDialog
      title={t.editTitle}
      closeLabel={t.buttons.cancel}
      onDismiss={onClose}
      dismissable={!save.isPending}
      notice={notice}
      onNoticeDismiss={() => setNotice('')}
      footer={
        <>
          <Button onPress={onClose} disabled={save.isPending}>
            {t.buttons.cancel}
          </Button>
          <Button
            mode="contained"
            loading={save.isPending}
            disabled={save.isPending || !isScheduleFormComplete(form) || !linesValid}
            onPress={() => save.mutate()}
          >
            {t.buttons.save}
          </Button>
        </>
      }
    >
      {structureLocked ? <RecurringAlert tone="info">{t.helper.locked}</RecurringAlert> : null}
      <RecurringScheduleFields
        form={form}
        setForm={setForm}
        structureLocked={structureLocked}
        timezone={schedule.timezone ?? undefined}
      />
      <Divider style={styles.divider} />
      {linesEditable ? (
        <>
          {structureLocked ? (
            <RecurringAlert tone="info">{t.lines.appliesLater}</RecurringAlert>
          ) : null}
          <RecurringLinesEditor type={type} value={lines} onChange={setLines} />
        </>
      ) : (
        <RecurringAlert tone="info">{t.lines.lockedTotal}</RecurringAlert>
      )}
    </FullScreenDialog>
  );
}

const styles = StyleSheet.create({
  divider: { marginVertical: 8 },
});
