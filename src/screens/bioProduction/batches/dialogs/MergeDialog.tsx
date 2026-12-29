// Port of live-repo bioProduction/batches/dialogs/MergeDialog.tsx: sends the batch's animals to
// other batches on the same stage: all of them (the batch is dissolved) or some (a split, the
// batch carries on with the rest). Each line is an open batch, which takes the animals in its
// cage, or a new batch started for them in a cage. Shows what each ends up with first, and asks
// to confirm when average weights are far apart.

import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, Checkbox, IconButton, Text } from 'react-native-paper';
import { batchesApi } from '../../../../api/modules/bioProduction/batches/services';
import type { MergeTargetLine } from '../../../../api/modules/bioProduction/types';
import { useAuth } from '../../../../auth/AuthProvider';
import TextField from '../../../../components/form/TextField';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import InlineAlert from '../../../../components/common/InlineAlert';
import { bioKeys } from '../../bioQueries';
import BioSelect, { type BioOption } from '../../shared/BioSelect';
import InfoHint from '../../shared/InfoHint';
import NumberField, { FormNumber } from '../../shared/NumberField';
import { animalText } from '../../shared/animalText';
import { nowStamp } from '../../shared/dateTime';
import { useBioMoney } from '../../shared/useBioMoney';
import { fromGrams, toGrams, withUnit } from '../../shared/weightUnit';
import ActionDialog, {
  FormDate,
  HintRow,
  useBatchAction,
  type BatchDialogProps,
} from './ActionDialog';
import UnitChoice from './UnitChoice';

const text = dictionary.bioProduction.batches;

type Line = {
  key: number;
  target: string | number;
  unit: number | '';
  quantity: string;
  weight: string;
};

type FormValues = { date: string; from_weight: string; remarks: string };

const NEW = 'new';

const num = (value: number | null | undefined, digits = 2) =>
  value == null ? '—' : Number(value).toLocaleString(undefined, { maximumFractionDigits: digits });

const blankLine = (key: number): Line => ({ key, target: '', unit: '', quantity: '', weight: '' });

export default function MergeDialog({ batch, onClose, onNotice }: BatchDialogProps) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const label = batch.species_template?.count_label;
  // The strings say {animals}, which reads as what this species is counted as (fish, birds, ...).
  const dialog = Object.fromEntries(
    Object.entries(text.dialogs.merge).map(([key, value]) => [key, animalText(value, label)])
  ) as typeof text.dialogs.merge;
  const money = useBioMoney();
  const unit = batch.species_template?.weight_unit;
  const alive = batch.current_quantity;

  const [lines, setLines] = useState<Line[]>(() => [blankLine(1)]);
  // The choice of animals and weights the gap was confirmed for: a different choice starts a
  // fresh decision (web clears its checkbox in an effect when the choice changes).
  const [confirmedFor, setConfirmedFor] = useState<string | null>(null);

  const { control, handleSubmit } = useForm<FormValues>({
    defaultValues: { date: nowStamp(), from_weight: '', remarks: '' },
  });
  const [date, fromWeight] = useWatch({ control, name: ['date', 'from_weight'] });
  const grams = (value: unknown) =>
    value === '' || value == null || Number(value) <= 0 ? undefined : toGrams(Number(value), unit);

  const { data: targets, isLoading: loadingTargets } = useQuery({
    queryKey: bioKeys.batches.mergeTargets(organizationId, batch.id),
    queryFn: () => batchesApi.mergeTargets(batch.id),
    enabled: organizationId != null,
  });

  // What the lines say, for the server: a batch or a cage for a new one, the animals it takes
  // (none: what is left) and its weight if typed.
  const payload: MergeTargetLine[] = lines.flatMap((line) => {
    if (line.target === '' || (line.target === NEW && line.unit === '')) return [];
    const quantity = line.quantity === '' ? undefined : Number(line.quantity);

    return [
      {
        ...(line.target === NEW
          ? { new_unit_id: Number(line.unit) }
          : { into_batch_id: Number(line.target) }),
        quantity,
        into_weight_g: line.target === NEW ? undefined : grams(line.weight),
      },
    ];
  });
  const complete = payload.length === lines.length;
  const params = {
    id: batch.id,
    date: date || undefined,
    from_weight_g: grams(fromWeight),
    targets: payload,
  };

  const { data: preview, error: previewError } = useQuery({
    queryKey: bioKeys.batches.mergePreview(organizationId, params),
    queryFn: () => batchesApi.mergePreview(params),
    enabled: organizationId != null && complete && !!date,
    retry: false,
  });
  const plan = complete ? preview?.preview : undefined;
  const refused =
    complete && previewError
      ? ((previewError as { response?: { data?: { message?: string } } }).response?.data?.message ??
        null)
      : null;

  const signature = JSON.stringify([payload, fromWeight]);
  const confirmed = confirmedFor === signature;

  const { mutate, isPending, error, reset } = useBatchAction(batch.id, batchesApi.merge, {
    onDone: onClose,
    onNotice,
  });

  const gram = (value: number | null | undefined) =>
    value == null ? '—' : `${num(fromGrams(value, unit), 3)} ${unit === 'kg' ? 'kg' : 'g'}`;
  const taken = new Set(lines.map((line) => line.target));
  const optionsFor = (line: Line): BioOption[] => [
    ...(targets?.data ?? [])
      .filter((target) => target.id === line.target || !taken.has(target.id))
      .map((target) => ({
        value: target.id,
        label: `${target.batchNo} · ${target.unit ?? '—'}`,
        hint: `${target.current_quantity.toLocaleString()} · ${target.stage ?? ''}`,
      })),
    { value: NEW, label: dialog.newBatch, hint: dialog.newBatchHint },
  ];
  const change = (key: number, patch: Partial<Line>) =>
    setLines((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line)));
  const addLine = () =>
    setLines((current) => [
      ...current,
      blankLine(Math.max(0, ...current.map((line) => line.key)) + 1),
    ]);
  const placed = lines.reduce((sum, line) => sum + (Number(line.quantity) || 0), 0);
  const blanks = lines.filter((line) => line.quantity === '').length;
  const left = alive - placed;

  const planLine = (index: number) => {
    const target = plan?.targets[index];
    if (!plan || !target) return null;

    const weights = target.new
      ? gram(target.merged_weight_g)
      : `${gram(target.weight_g)} + ${gram(plan.from.weight_g)} = ${gram(target.merged_weight_g)}`;
    const cost =
      target.cost_amount != null
        ? ` · ${format(dialog.cost, {
            amount: money(target.cost_amount),
            perFish: money(target.cost_per_fish_after),
          })}`
        : '';

    return (
      <View style={styles.planLine}>
        <Text style={[styles.caption, styles.flex, { color: palette.textSecondary }]}>
          {format(dialog.line, {
            count: target.quantity.toLocaleString(),
            total: target.total_quantity.toLocaleString(),
            weights,
          })}
          {cost}
        </Text>
        {!target.new && target.merged_weight_g == null ? <InfoHint text={dialog.noWeight} /> : null}
      </View>
    );
  };

  return (
    <ActionDialog
      title={dialog.title}
      loading={isPending}
      disableSubmit={!plan || (plan.warning && !confirmed)}
      error={error}
      onErrorDismiss={reset}
      onClose={onClose}
      onSubmit={handleSubmit((data) =>
        mutate({
          id: batch.id,
          date: data.date,
          remarks: data.remarks || undefined,
          from_weight_g: grams(data.from_weight),
          targets: payload,
          confirm_weight_gap: confirmed || undefined,
        })
      )}
    >
      <View style={styles.heading}>
        <Text style={[styles.headingText, { color: palette.textPrimary }]}>
          {format(dialog.heading, { batch: batch.batchNo })}
        </Text>
        <InfoHint text={dialog.help} />
      </View>

      <FormDate control={control} name="date" label={text.labels.date} minDate={batch.start_date} />
      <HintRow hint={dialog.weightHelp}>
        <FormNumber
          control={control}
          name="from_weight"
          label={withUnit(format(dialog.fromWeight, { batch: batch.batchNo }), unit)}
        />
      </HintRow>

      {lines.map((line, index) => (
        <View key={line.key} style={[styles.line, { borderColor: palette.divider }]}>
          <View style={styles.lineHead}>
            <View style={styles.flex}>
              <BioSelect
                required
                label={dialog.into}
                options={optionsFor(line)}
                value={line.target}
                loading={loadingTargets}
                onChange={(value) => change(line.key, { target: value, unit: '' })}
              />
            </View>
            {lines.length > 1 ? (
              <IconButton
                icon="delete-outline"
                style={styles.remove}
                accessibilityLabel={dialog.remove}
                onPress={() =>
                  setLines((current) => current.filter((each) => each.key !== line.key))
                }
              />
            ) : null}
          </View>
          {line.target === NEW ? (
            <UnitChoice
              batch={batch}
              label={dialog.cage}
              stageName={batch.current_stage?.name}
              value={line.unit}
              onChange={(value) => change(line.key, { unit: value })}
            />
          ) : null}
          <View style={styles.row}>
            <View style={styles.flex}>
              <NumberField
                integer
                label={dialog.quantity}
                placeholder={blanks === 1 && line.quantity === '' ? dialog.rest : undefined}
                value={line.quantity}
                onChange={(value) => change(line.key, { quantity: value })}
              />
            </View>
            {line.target !== NEW ? (
              <View style={styles.flex}>
                <NumberField
                  label={withUnit(dialog.intoWeight, unit)}
                  value={line.weight}
                  onChange={(value) => change(line.key, { weight: value })}
                />
              </View>
            ) : null}
          </View>
          {planLine(index)}
        </View>
      ))}

      <View style={styles.addRow}>
        <Button icon="plus" disabled={blanks > 0 && left <= 0} onPress={addLine}>
          {dialog.add}
        </Button>
        <Text style={[styles.body, { color: left < 0 ? palette.error : palette.textSecondary }]}>
          {left < 0
            ? format(dialog.tooMany, { alive: alive.toLocaleString() })
            : blanks > 0
              ? dialog.restShort
              : format(dialog.remaining, {
                  left: left.toLocaleString(),
                  alive: alive.toLocaleString(),
                })}
        </Text>
      </View>
      {!loadingTargets && (targets?.data ?? []).length === 0 ? (
        <Text style={[styles.caption, { color: palette.textSecondary }]}>{dialog.noTargets}</Text>
      ) : null}

      {refused ? <InlineAlert severity="error">{refused}</InlineAlert> : null}
      {plan ? (
        <View style={styles.heading}>
          <Text style={[styles.body, styles.flex, { color: palette.textPrimary }]}>
            {plan.remaining === 0
              ? format(dialog.dissolves, { batch: plan.from.batchNo })
              : format(dialog.splits, {
                  count: plan.remaining.toLocaleString(),
                  batch: plan.from.batchNo,
                })}
            {plan.cost_amount != null
              ? ` · ${format(dialog.costTotal, { amount: money(plan.cost_amount) })}`
              : ''}
          </Text>
          <InfoHint text={plan.remaining === 0 ? dialog.dissolvesHelp : dialog.splitsHelp} />
        </View>
      ) : null}
      {plan?.warning ? (
        <View>
          <InlineAlert severity="warning">
            {format(dialog.gapWarning, {
              limit: String(plan.gap_limit_pct),
              batches: plan.targets
                .filter((target) => target.warning)
                .map((target) => `${target.batchNo ?? dialog.newBatch}: ${num(target.gap_pct, 1)}%`)
                .join(', '),
            })}
          </InlineAlert>
          <Checkbox.Item
            label={dialog.confirmGap}
            position="leading"
            status={confirmed ? 'checked' : 'unchecked'}
            onPress={() => setConfirmedFor(confirmed ? null : signature)}
            labelStyle={styles.checkLabel}
          />
        </View>
      ) : null}

      <TextField control={control} name="remarks" label={text.labels.remarks} multiline />
    </ActionDialog>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  headingText: { flex: 1, fontFamily: fonts.semiBold, fontSize: 14 },
  line: { borderWidth: 1, borderRadius: 8, padding: 12, gap: 12 },
  lineHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 4 },
  // Lines the button up with the picker under its label.
  remove: { margin: 0, marginTop: 22, width: 44, height: 44 },
  row: { flexDirection: 'row', gap: 8 },
  planLine: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  caption: { fontSize: 12 },
  addRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  body: { fontSize: 14 },
  checkLabel: { textAlign: 'left', fontSize: 14 },
});
