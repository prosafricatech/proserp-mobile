import { yupResolver } from '@hookform/resolvers/yup';
import React, { useImperativeHandle, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import {
  Button,
  HelperText,
  IconButton,
  SegmentedButtons,
  Text,
  TextInput,
} from 'react-native-paper';
import * as yup from 'yup';
import AmountField, {
  formatCommaSeparatedValue,
} from '../../../../../../../../components/form/AmountField';
import LedgerSelect from '../../../../../../../../components/form/LedgerSelect';
import TextField from '../../../../../../../../components/form/TextField';
import { dictionary } from '../../../../../../../../i18n';
import { fonts } from '../../../../../../../../theme/palette';
import { useAppTheme } from '../../../../../../../../theme/ThemeProvider';
import OperationSelector, { type Operation } from '../../../../../../shared/OperationSelector';
import {
  percentageAmount,
  twoDecimals,
  type ClaimAdjustmentLine,
  type ClaimLineFormHandle,
} from '../../claimFormLines';

const t = dictionary.projectManagement.claims.claimAdjustments;
const sh = dictionary.projectManagement.core.shared;
const tips = dictionary.tooltips;

const COMPLEMENT_GROUPS = ['Expenses', 'Fixed Assets', 'Liabilities', 'Accounts Receivable'];

const schema = yup.object({
  type: yup.string().oneOf(['+', '-']).required(t.errors.typeRequired),
  description: yup.string().required(t.errors.descriptionRequired),
  amount: yup
    .number()
    .required(t.errors.amountRequired)
    .positive(t.errors.amountPositive)
    .typeError(t.errors.amountValid),
  complement_ledger_id: yup.number().nullable().required(t.errors.ledgerRequired),
});

// The amount is kept as typed text (AmountField); the line gets a number.
type FormValues = {
  type: Operation;
  type_name: string;
  description: string;
  amount: string;
  complement_ledger_id: number | null;
};

type Mode = 'amount' | 'percentage';

// Web normalizeType: anything but an addition is a deduction.
const normalizeType = (type?: string): Operation =>
  type === 'addition' || type === '+' ? '+' : '-';

// The amount a percentage gives, as the amount field holds it ('' while it gives none).
const amountForPercentage = (grossAmount: number, pct: string) => {
  if (pct === '' || Number.isNaN(Number(pct))) return '';
  return String(percentageAmount(grossAmount, pct));
};

type Props = {
  // The adjustment a row edits (web adjustment); none for the add form.
  adjustment?: ClaimAdjustmentLine;
  // The claim's gross amount: a "% of Gross" adjustment's amount follows it.
  grossAmount: number;
  // Adds the line (add form) or replaces the edited one (row).
  onSubmitLine: (line: ClaimAdjustmentLine) => void;
  // Web setShowForm(false): back to the row.
  onCloseEdit?: () => void;
  ref?: React.Ref<ClaimLineFormHandle<ClaimAdjustmentLine>>;
};

// Port of live-repo projectManagement/projects/profile/claims/form/tab/adjustments/
// ProjectClaimsAdjustments.tsx: the adjustment line form (type, complement ledger, a fixed amount
// or a percentage of the gross, description), used to add a line and, inside a row, to edit one.
export default function ProjectClaimsAdjustments({
  adjustment,
  grossAmount,
  onSubmitLine,
  onCloseEdit,
  ref,
}: Props) {
  const { palette } = useAppTheme();
  const initialPct = adjustment?.percentage != null ? String(Number(adjustment.percentage)) : '';
  const [byPercentage, setByPercentage] = useState(adjustment?.percentage != null);
  const [pct, setPct] = useState(initialPct);
  const pctTooHigh = byPercentage && Number(pct) > 100;

  // ---------- Form ----------
  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors, isDirty },
  } = useForm<FormValues>({
    resolver: yupResolver(schema) as never,
    defaultValues: {
      type: normalizeType(adjustment?.type),
      type_name: adjustment?.type_name || '',
      description: adjustment?.description || '',
      amount: adjustment?.amount ? String(adjustment.amount) : '',
      complement_ledger_id:
        adjustment?.complement_ledger_id || adjustment?.complement_ledger?.id || null,
    },
  });
  const [type, complementLedgerId] = useWatch({
    control,
    name: ['type', 'complement_ledger_id'],
  });

  // Web: in % mode the amount always follows the percentage and the current gross (an effect).
  // Mobile sets it when the percentage changes and again right before the line is built, so a
  // gross changed meanwhile (on the other tab) is used.
  const percentageAmountText = amountForPercentage(grossAmount, pct);
  const syncPercentageAmount = () => {
    if (byPercentage) setValue('amount', percentageAmountText);
  };

  // ---------- Submit ----------
  // Web updateItems: a row keeps its other keys.
  const buildLine = (values: FormValues): ClaimAdjustmentLine => {
    const formLine: ClaimAdjustmentLine = {
      type: values.type,
      type_name: values.type_name,
      description: values.description,
      amount: Number(values.amount),
      percentage: byPercentage && pct !== '' ? Number(pct) : null,
      complement_ledger_id: values.complement_ledger_id ?? undefined,
    };
    return adjustment ? { ...adjustment, ...formLine } : formLine;
  };

  const submit = () => {
    syncPercentageAmount();
    void handleSubmit((values) => {
      // Web: a percentage over 100 keeps the line off the list (the field says why).
      if (pctTooHigh) return;
      onSubmitLine(buildLine(values));
      onCloseEdit?.();
    })();
  };

  useImperativeHandle(ref, () => ({
    submit: () =>
      new Promise<ClaimAdjustmentLine | null>((resolve, reject) => {
        syncPercentageAmount();
        handleSubmit(
          (values) => {
            if (pctTooHigh) {
              resolve(null);
              return;
            }
            try {
              const built = buildLine(values);
              onCloseEdit?.();
              resolve(built);
            } catch (error) {
              reject(error);
            }
          },
          () => resolve(null)
        )().catch(reject);
      }),
    // The percentage is kept outside the form values.
    isDirty: () => isDirty || pct !== initialPct,
  }));

  // ---------- Handlers ----------
  const changeMode = (mode: string) => {
    if (mode === 'percentage') {
      setByPercentage(true);
      // The percentage starts empty, and so does the amount that follows it.
      setValue('amount', amountForPercentage(grossAmount, pct), { shouldDirty: true });
    } else {
      setByPercentage(false);
      setPct('');
    }
  };

  const changePercentage = (text: string) => {
    const raw = text.replace(/,/g, '');
    if (raw !== '' && !/^\d*\.?\d*$/.test(raw)) return;
    setPct(raw);
    setValue('amount', amountForPercentage(grossAmount, raw), {
      shouldDirty: true,
      shouldValidate: raw !== '',
    });
  };

  // Web shows the amount under the percentage. Web's percentage field shows no amount error, so a
  // percentage that gives no amount (an empty gross) did nothing on Add; mobile shows the error.
  const percentageHelper = pctTooHigh
    ? t.labels.percentageMax
    : (errors.amount?.message ??
      (Number(percentageAmountText) > 0 ? twoDecimals(Number(percentageAmountText)) : ''));
  const percentageHelperIsError = pctTooHigh || !!errors.amount;

  // ---------- Render ----------
  return (
    <View style={[styles.card, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      <OperationSelector
        label={t.labels.type}
        value={type}
        error={errors.type?.message}
        onChange={(option) => {
          setValue('type', option?.value || '-', { shouldDirty: true, shouldValidate: true });
          setValue('type_name', option?.label || '', { shouldDirty: true });
        }}
      />

      <LedgerSelect
        label={t.labels.complementLedger}
        allowedGroups={COMPLEMENT_GROUPS}
        value={complementLedgerId}
        error={errors.complement_ledger_id?.message}
        onChange={(ledger) =>
          setValue('complement_ledger_id', ledger ? ledger.id : null, {
            shouldDirty: true,
            shouldValidate: true,
          })
        }
      />

      <SegmentedButtons
        style={styles.modes}
        value={byPercentage ? 'percentage' : 'amount'}
        onValueChange={changeMode}
        buttons={[
          { value: 'amount' satisfies Mode, label: t.labels.amountMode },
          { value: 'percentage' satisfies Mode, label: t.labels.percentageMode },
        ]}
      />

      {byPercentage ? (
        <>
          <Text style={[styles.label, { color: palette.textSecondary }]}>
            {t.labels.percentage}
          </Text>
          <TextInput
            mode="outlined"
            keyboardType="decimal-pad"
            accessibilityLabel={t.labels.percentage}
            value={formatCommaSeparatedValue(pct)}
            onChangeText={changePercentage}
            error={percentageHelperIsError}
            outlineStyle={styles.outline}
            outlineColor={palette.divider}
            activeOutlineColor={palette.primary}
            textColor={palette.textPrimary}
            style={{ backgroundColor: palette.paper }}
          />
          <HelperText
            type={percentageHelperIsError ? 'error' : 'info'}
            visible={!!percentageHelper}
          >
            {percentageHelper}
          </HelperText>
        </>
      ) : (
        <AmountField control={control} name="amount" label={t.labels.amount} />
      )}

      <TextField
        control={control}
        name="description"
        label={t.labels.description}
        multiline
        numberOfLines={2}
      />

      <View style={styles.actions}>
        {adjustment && onCloseEdit ? (
          <IconButton
            icon="close-box-outline"
            iconColor={palette.error}
            accessibilityLabel={tips.cancelEdit}
            onPress={onCloseEdit}
          />
        ) : null}
        <Button mode="contained" icon={adjustment ? 'check' : 'plus'} onPress={submit}>
          {adjustment ? sh.done : sh.add}
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 4 },
  modes: { marginBottom: 12 },
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  outline: { borderRadius: 10 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 8 },
});
