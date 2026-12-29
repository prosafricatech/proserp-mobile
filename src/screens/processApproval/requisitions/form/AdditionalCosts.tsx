import { yupResolver } from '@hookform/resolvers/yup';
import React, { useImperativeHandle, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, IconButton, Text } from 'react-native-paper';
import * as yup from 'yup';
import type { LedgerOption } from '../../../../api/modules/accounts/ledgers/services';
import type { RequisitionAdditionalCost } from '../../../../api/modules/processApproval/requisitions/services';
import SelectField from '../../../../components/form/SelectField';
import TextField from '../../../../components/form/TextField';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { formatAmount, toNumber } from './itemMath';

const t = dictionary.processApproval.form;

type Values = { ledger_id: string; reference: string; amount: string };

const schema = yup.object({
  ledger_id: yup.string().required(t.additionalCosts.validation.costName),
  reference: yup.string().default(''),
  amount: yup
    .string()
    .required(t.additionalCosts.validation.amount)
    .test('amount', t.additionalCosts.validation.amount, (value) => toNumber(value) > 0),
});

// One open cost form (the add form, or a row being edited), for "Add and Submit".
type CostFormHandle = {
  // Validates and applies the cost (adds it, or replaces the edited one); false when invalid.
  submit: () => Promise<boolean>;
  // The form holds values that are not on the list (web dirtyFields).
  isDirty: () => boolean;
};

export type AdditionalCostsHandle = {
  // The add form or a row being edited holds input that is not on the list.
  hasUnaddedCost: () => boolean;
  // Applies every cost form that holds input; false when one of them is invalid.
  applyUnaddedCosts: () => Promise<boolean>;
};

type CostsUpdate = (costs: RequisitionAdditionalCost[]) => RequisitionAdditionalCost[];

// Port of live-repo PurchaseRequisitionAdditionalCostsTab.tsx: one cost line.
function AdditionalCostForm({
  ledgers,
  cost,
  onSave,
  onClose,
  ref,
}: {
  ledgers: LedgerOption[];
  cost?: RequisitionAdditionalCost;
  onSave: (cost: RequisitionAdditionalCost) => void;
  onClose?: () => void;
  ref?: React.Ref<CostFormHandle>;
}) {
  const { palette } = useAppTheme();
  const {
    control,
    handleSubmit,
    reset,
    formState: { isDirty },
  } = useForm<Values>({
    resolver: yupResolver(schema),
    defaultValues: {
      ledger_id: cost ? String(cost.ledger_id) : '',
      reference: cost?.reference ?? '',
      amount: cost ? String(cost.amount) : '',
    },
  });

  // Web updateItems: add the cost, or replace the edited one.
  const apply = (values: Values) => {
    const ledger = ledgers.find((option) => String(option.id) === values.ledger_id);
    onSave({
      ...cost,
      ledger_id: Number(values.ledger_id),
      credit_ledger_name: ledger?.name ?? cost?.credit_ledger_name,
      reference: values.reference,
      amount: toNumber(values.amount),
    });
    if (!cost) reset({ ledger_id: '', reference: '', amount: '' });
  };

  useImperativeHandle(ref, () => ({
    submit: () =>
      new Promise<boolean>((resolve) => {
        void handleSubmit(
          (values) => {
            apply(values);
            resolve(true);
          },
          () => resolve(false)
        )();
      }),
    isDirty: () => isDirty,
  }));

  return (
    <View style={[styles.card, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      <SelectField
        control={control}
        name="ledger_id"
        label={t.additionalCosts.costName}
        icon="book-outline"
        options={ledgers.map((ledger) => ({ value: String(ledger.id), label: ledger.name }))}
      />
      <TextField control={control} name="reference" label={t.common.reference} icon="pound" />
      <TextField
        control={control}
        name="amount"
        label={t.common.amount}
        icon="cash"
        keyboardType="decimal-pad"
      />
      <View style={styles.actions}>
        {onClose ? <Button onPress={onClose}>{t.ledgerItem.closeEdit}</Button> : null}
        <Button
          mode="contained"
          icon={cost ? 'check' : 'plus'}
          onPress={() => void handleSubmit(apply)()}
        >
          {cost ? t.common.done : t.common.add}
        </Button>
      </View>
    </View>
  );
}

type Props = {
  ledgers: LedgerOption[]; // expense ledgers only, like web's allowedGroups={['Expenses']}
  costs: RequisitionAdditionalCost[];
  // Updates from the current list, so the add form and a row edit applied in one press both land.
  onChange: (update: CostsUpdate) => void;
  ref?: React.Ref<AdditionalCostsHandle>;
};

// The "Additional Costs" tab of a PURCHASE requisition: the form plus the added rows
// (PurchaseRequisitionAdditionalCostsTab + AdditionalCostsTabRow on web).
export default function AdditionalCosts({ ledgers, costs, onChange, ref }: Props) {
  const { palette } = useAppTheme();
  const [editing, setEditing] = useState<number | null>(null);

  // The open cost forms: web's add form and row editors all report to one isDirty flag.
  const costForms = useRef(new Map<string, CostFormHandle>());
  const trackCostForm = (key: string, form: CostFormHandle | null) => {
    if (form) costForms.current.set(key, form);
    else costForms.current.delete(key);
  };

  useImperativeHandle(ref, () => ({
    hasUnaddedCost: () => [...costForms.current.values()].some((form) => form.isDirty()),
    applyUnaddedCosts: async () => {
      const forms = [...costForms.current.values()].filter((form) => form.isDirty());
      const applied = await Promise.all(forms.map((form) => form.submit()));
      return applied.every(Boolean);
    },
  }));

  return (
    <View style={styles.wrapper}>
      <AdditionalCostForm
        ledgers={ledgers}
        onSave={(cost) => onChange((current) => [...current, cost])}
        ref={(form) => trackCostForm('add', form)}
      />
      {costs.map((cost, index) =>
        editing === index ? (
          <AdditionalCostForm
            key={`edit-${index}`}
            ledgers={ledgers}
            cost={cost}
            onClose={() => setEditing(null)}
            onSave={(updated) => {
              onChange((current) => current.map((item, i) => (i === index ? updated : item)));
              setEditing(null);
            }}
            ref={(form) => trackCostForm(`edit-${index}`, form)}
          />
        ) : (
          <View
            key={`${cost.ledger_id}-${index}`}
            style={[styles.row, { borderColor: palette.divider, backgroundColor: palette.paper }]}
          >
            <View style={styles.grow}>
              <Text style={[styles.name, { color: palette.textPrimary }]}>
                {cost.credit_ledger_name ?? cost.ledger?.name}
              </Text>
              {cost.reference ? (
                <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                  {cost.reference}
                </Text>
              ) : null}
            </View>
            <Text style={[styles.name, { color: palette.textPrimary }]}>
              {formatAmount(cost.amount)}
            </Text>
            <IconButton
              icon="pencil-outline"
              size={18}
              accessibilityLabel={t.extra.edit}
              onPress={() => setEditing(index)}
            />
            <IconButton
              icon="close"
              size={18}
              iconColor={palette.error}
              accessibilityLabel={t.extra.remove}
              onPress={() => onChange((current) => current.filter((_, i) => i !== index))}
            />
          </View>
        )
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 10 },
  card: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 4 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 4 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingLeft: 12,
  },
  grow: { flex: 1 },
  name: { fontFamily: fonts.semiBold },
});
