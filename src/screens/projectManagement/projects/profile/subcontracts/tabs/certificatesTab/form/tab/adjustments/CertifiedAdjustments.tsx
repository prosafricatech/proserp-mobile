// Port of live-repo projectManagement/projects/profile/subcontracts/tabs/certificatesTab/form/tab/
// adjustments/CertifiedAdjustments.tsx: the adjustment line form, both as the tab's add form and
// as a row's editor. An addition or deduction against a complement ledger, for a fixed amount or
// a percentage of the gross.
import { yupResolver } from '@hookform/resolvers/yup';
import React, { useImperativeHandle, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, IconButton, SegmentedButtons } from 'react-native-paper';
import * as yup from 'yup';
import LedgerSelect from '../../../../../../../../../../components/form/LedgerSelect';
import { dictionary } from '../../../../../../../../../../i18n';
import { useAppTheme } from '../../../../../../../../../../theme/ThemeProvider';
import OperationSelector, {
  type Operation,
} from '../../../../../../../../shared/OperationSelector';
import {
  percentageAmount,
  twoDecimals,
  type AdjustmentLine,
  type LineFormHandle,
} from '../../certificateLines';
import { LineNumberField, LineTextField } from '../../LineFields';

const t = dictionary.projectManagement.certificates.certifiedAdjustments;
const shared = dictionary.projectManagement.core.shared;
const tips = dictionary.tooltips;

const COMPLEMENT_LEDGER_GROUPS = ['Expenses', 'Fixed Assets', 'Liabilities', 'Accounts Receivable'];

type FormValues = {
  type: Operation;
  description: string;
  amount?: number | string;
  complement_ledger_id?: number;
};

const schema = yup.object({
  type: yup.string().oneOf(['+', '-']).required(t.errors.typeRequired),
  description: yup.string().required(t.errors.descriptionRequired),
  amount: yup
    .number()
    .required(t.errors.amountRequired)
    .positive(t.errors.amountPositive)
    .typeError(t.errors.amountValid),
  complement_ledger_id: yup
    .number()
    .required(t.errors.ledgerRequired)
    .typeError(t.errors.ledgerRequired),
});

// Web normalizeType: a new line is a deduction.
const normalizeType = (type?: string): Operation => {
  if (!type) return '-';
  return type === 'addition' || type === '+' ? '+' : '-';
};

type Props = {
  // The row being edited; none for the add form.
  adjustment?: AdjustmentLine;
  grossAmount: number;
  // Add / Done: the line to put on the list.
  onSubmitLine: (line: AdjustmentLine) => void;
  // A row editor's cancel button.
  onCancelEdit?: () => void;
  ref?: React.Ref<LineFormHandle>;
};

export default function CertifiedAdjustments({
  adjustment,
  grossAmount,
  onSubmitLine,
  onCancelEdit,
  ref,
}: Props) {
  const { palette } = useAppTheme();

  const [byPercentage, setByPercentage] = useState(adjustment?.percentage != null);
  const [pct, setPct] = useState(
    adjustment?.percentage != null ? String(Number(adjustment.percentage)) : ''
  );
  const pctTooHigh = byPercentage && Number(pct) > 100;

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors, isDirty },
  } = useForm<FormValues>({
    resolver: yupResolver(schema) as never,
    defaultValues: {
      type: normalizeType(adjustment?.type),
      description: adjustment?.description || '',
      amount: adjustment?.amount ? Number(adjustment.amount) : undefined,
      complement_ledger_id: adjustment?.complement_ledger_id || adjustment?.complement_ledger?.id,
    },
  });
  const [type, description, amount, complementLedgerId] = useWatch({
    control,
    name: ['type', 'description', 'amount', 'complement_ledger_id'],
  });

  // ---------- "% of Gross" ----------
  // Web keeps the amount at pct% of the gross in an effect while the mode is on (empty while no
  // percentage is typed). Mobile sets it where the percentage or the mode changes, and again just
  // before the line is checked, so it still follows a gross that changed meanwhile. An empty
  // percentage leaves the amount unset, so switching the mode alone is not unsaved input.
  const amountFor = (percentage: string) =>
    percentage === '' ? undefined : percentageAmount(grossAmount, percentage);
  const percentageResult = byPercentage ? amountFor(pct) : undefined;

  const changeMode = (mode: string) => {
    const percentageMode = mode === 'percentage';
    setByPercentage(percentageMode);
    if (!percentageMode) {
      // Web: the amount keeps the last computed value.
      setPct('');
      return;
    }
    setValue('amount', amountFor(pct), { shouldDirty: true, shouldValidate: pct !== '' });
  };

  const changePercentage = (value: string | undefined) => {
    const next = value ?? '';
    setPct(next);
    setValue('amount', amountFor(next), { shouldDirty: true, shouldValidate: next !== '' });
  };

  // ---------- Add / Done (web onSubmit) ----------
  // The certificate form appends or replaces the line, then clears the add form / closes the row
  // editor, as web's reset() + setClearFormKey + setShowForm(false) do.
  const applyLine = (values: FormValues) => {
    onSubmitLine({
      ...adjustment,
      description: values.description,
      type: values.type,
      amount: values.amount,
      percentage: byPercentage && pct !== '' ? Number(pct) : null,
      complement_ledger_id: values.complement_ledger_id,
    });
  };

  // Resolves true once the line is on the list. Web: a percentage over 100 blocks it (its field
  // says why).
  // WEB-QUIRK: in "% of Gross" mode the amount's own errors are not shown, so an empty percentage
  // blocks the line without a message.
  const submitLine = () =>
    new Promise<boolean>((resolve, reject) => {
      if (byPercentage) setValue('amount', amountFor(pct));
      handleSubmit(
        (values) => {
          if (pctTooHigh) {
            resolve(false);
            return;
          }
          applyLine(values);
          resolve(true);
        },
        () => resolve(false)
      )().catch(reject);
    });

  useImperativeHandle(ref, () => ({
    isDirty: () => isDirty,
    submit: submitLine,
  }));

  return (
    <View style={styles.form}>
      {/* Deviation: web's OperationSelector ignores the value it is given, so the type shows
          blank while the line holds '-' (a new line is a deduction) or the edited line's type;
          mobile shows the type the line will get. */}
      <View>
        <OperationSelector
          label={t.labels.type}
          value={type}
          error={errors.type?.message}
          onChange={(option) => {
            if (option) setValue('type', option.value, { shouldValidate: true, shouldDirty: true });
          }}
        />
      </View>

      <View>
        <LedgerSelect
          label={t.labels.complementLedger}
          value={complementLedgerId}
          allowedGroups={COMPLEMENT_LEDGER_GROUPS}
          error={errors.complement_ledger_id?.message}
          onChange={(ledger) =>
            setValue('complement_ledger_id', ledger ? ledger.id : undefined, {
              shouldValidate: true,
              shouldDirty: true,
            })
          }
        />
      </View>

      <SegmentedButtons
        value={byPercentage ? 'percentage' : 'amount'}
        onValueChange={changeMode}
        buttons={[
          { value: 'amount', label: t.labels.amountMode },
          { value: 'percentage', label: t.labels.percentageMode },
        ]}
        style={styles.mode}
      />

      <View>
        {byPercentage ? (
          <LineNumberField
            label={t.labels.percentage}
            value={pct}
            error={pctTooHigh ? t.labels.percentageMax : undefined}
            helper={
              percentageResult != null && percentageResult > 0
                ? twoDecimals(percentageResult)
                : undefined
            }
            onChange={changePercentage}
          />
        ) : (
          <LineNumberField
            label={t.labels.amount}
            value={amount}
            error={errors.amount?.message}
            onChange={(value) =>
              setValue('amount', value, { shouldValidate: true, shouldDirty: true })
            }
          />
        )}
      </View>

      <LineTextField
        label={t.labels.description}
        value={description ?? ''}
        multiline
        error={errors.description?.message}
        onChange={(text) =>
          setValue('description', text, { shouldValidate: true, shouldDirty: true })
        }
      />

      <View style={styles.actions}>
        <Button
          mode="contained"
          compact
          icon={adjustment ? 'check' : 'plus'}
          onPress={() => void submitLine()}
        >
          {adjustment ? shared.done : shared.add}
        </Button>
        {adjustment && onCancelEdit ? (
          <IconButton
            icon="close-box"
            size={20}
            iconColor={palette.error}
            accessibilityLabel={tips.cancelEdit}
            onPress={onCancelEdit}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 4, paddingVertical: 8 },
  mode: { marginBottom: 12 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 4 },
});
