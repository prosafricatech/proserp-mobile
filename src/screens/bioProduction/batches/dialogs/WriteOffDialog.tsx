// Port of live-repo bioProduction/batches/dialogs/WriteOffDialog.tsx: writes off the mortality
// beyond the stages' allowance as a loss, after a preview of how many and (money users only) at
// what cost. Also useWriteOffPreview, which HarvestDialog reads to block a harvest until the
// abnormal mortality is written off.

import { yupResolver } from '@hookform/resolvers/yup';
import { useQuery } from '@tanstack/react-query';
import React from 'react';
import { Controller, useForm, type Resolver } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { ProgressBar, Text } from 'react-native-paper';
import * as yup from 'yup';
import { batchesApi } from '../../../../api/modules/bioProduction/batches/services';
import { useAuth } from '../../../../auth/AuthProvider';
import LedgerSelect from '../../../../components/form/LedgerSelect';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import InlineAlert from '../../../../components/common/InlineAlert';
import { bioKeys } from '../../bioQueries';
import { animalText } from '../../shared/animalText';
import { nowStamp } from '../../shared/dateTime';
import { useBioAccess } from '../../shared/useBioAccess';
import ActionDialog, {
  FormDate,
  showFieldErrors,
  useBatchAction,
  type BatchDialogProps,
} from './ActionDialog';

const text = dictionary.bioProduction.batches;
const dialog = text.dialogs.writeOff;

const EXPENSE_GROUPS = ['Expenses'];

/** Web ['bioWriteOffPreview', batchId]: the abnormal mortality still to write off. */
export const useWriteOffPreview = (batchId: number, enabled: boolean) => {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;

  return useQuery({
    queryKey: bioKeys.batches.writeOffPreview(organizationId, batchId),
    queryFn: () => batchesApi.writeOffPreview(batchId),
    enabled: enabled && organizationId != null,
  });
};

// Web's own money here: up to two decimals, unlike the tables' fixed two.
const money = (value: number) => value.toLocaleString(undefined, { maximumFractionDigits: 2 });

const schema = yup.object({
  date: yup.string().required(text.validation.dateRequired),
  loss_ledger_id: yup
    .number()
    .typeError(text.validation.ledgerRequired)
    .required(text.validation.ledgerRequired),
});

type FormValues = { date: string; loss_ledger_id: number | null };

export default function WriteOffDialog({ batch, onClose, onNotice }: BatchDialogProps) {
  const { palette } = useAppTheme();
  const { finance } = useBioAccess();
  const animals = batch.species_template?.count_label;
  const { data: preview, isFetching } = useWriteOffPreview(batch.id, true);

  const { control, handleSubmit, setError } = useForm<FormValues>({
    resolver: yupResolver(schema) as unknown as Resolver<FormValues>,
    defaultValues: { date: nowStamp(), loss_ledger_id: null },
  });

  const { mutate, isPending, error, reset } = useBatchAction(
    batch.id,
    batchesApi.writeOffMortality,
    { onDone: onClose, onNotice, onFieldErrors: showFieldErrors(setError) }
  );
  const nothing = !isFetching && preview?.quantity === 0;

  return (
    <ActionDialog
      title={dialog.title}
      help={dialog.help}
      loading={isPending}
      disableSubmit={!preview || nothing}
      error={error}
      onErrorDismiss={reset}
      onClose={onClose}
      onSubmit={handleSubmit((data) =>
        mutate({ id: batch.id, date: data.date, loss_ledger_id: Number(data.loss_ledger_id) })
      )}
    >
      {isFetching ? <ProgressBar indeterminate color={palette.primary} /> : null}
      {nothing ? <InlineAlert severity="success">{dialog.nothing}</InlineAlert> : null}

      {preview && preview.quantity > 0 ? (
        <View style={styles.preview}>
          {!finance ? (
            <Text style={{ color: palette.textPrimary }}>
              {format(animalText(text.mobile.writeOffCount, animals), {
                quantity: preview.quantity.toLocaleString(),
              })}
            </Text>
          ) : (
            <>
              <Text style={{ color: palette.textPrimary }}>
                {format(animalText(dialog.summary, animals), {
                  quantity: preview.quantity.toLocaleString(),
                  rate: money(preview.cost_per_fish),
                })}
              </Text>
              <View style={styles.figures}>
                <View style={styles.figure}>
                  <Text style={[styles.figureLabel, { color: palette.textSecondary }]}>
                    {dialog.balance}
                  </Text>
                  <Text style={[styles.figureValue, { color: palette.textPrimary }]}>
                    {money(preview.wip_balance)}
                  </Text>
                </View>
                <View style={styles.figure}>
                  <Text style={[styles.figureLabel, { color: palette.textSecondary }]}>
                    {dialog.total}
                  </Text>
                  <Text style={[styles.figureValue, { color: palette.error }]}>
                    {money(preview.amount)}
                  </Text>
                </View>
              </View>
              {preview.stages.map((stage) => (
                <Text
                  key={stage.batch_stage_id}
                  style={[styles.stage, { color: palette.textPrimary }]}
                >
                  {`${stage.name}: ${stage.quantity.toLocaleString()} → ${money(stage.amount)}`}
                </Text>
              ))}
            </>
          )}
        </View>
      ) : null}

      <FormDate control={control} name="date" label={text.labels.date} minDate={batch.start_date} />
      <Controller
        name="loss_ledger_id"
        control={control}
        render={({ field, fieldState }) => (
          <LedgerSelect
            label={dialog.lossLedger}
            allowedGroups={EXPENSE_GROUPS}
            value={field.value}
            error={fieldState.error?.message}
            onChange={(ledger) => field.onChange(ledger?.id ?? null)}
          />
        )}
      />
    </ActionDialog>
  );
}

const styles = StyleSheet.create({
  preview: { gap: 8 },
  figures: { flexDirection: 'row', gap: 16 },
  figure: { flex: 1 },
  figureLabel: { fontSize: 14 },
  figureValue: { fontFamily: fonts.semiBold, fontSize: 24 },
  stage: { fontSize: 14 },
});
