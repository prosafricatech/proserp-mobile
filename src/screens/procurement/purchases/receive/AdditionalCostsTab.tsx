import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Checkbox, IconButton, TextInput } from 'react-native-paper';
import type { Currency } from '../../../../api/modules/masters/types';
import NumberInput from '../../../../components/form/NumberInput';
import { SelectInput, type SelectOption } from '../../../../components/form/SelectField';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import type { CostFormErrors, CostFormValues } from './receiveMath';

const t = dictionary.procurement.forms.purchases.receive.additionalCosts;
const extra = dictionary.procurementExtra.grns.receive;
const tips = dictionary.tooltips;

type Props = {
  // An existing row being edited (web `additionalCost` given): Done + close edit.
  editing: boolean;
  values: CostFormValues;
  // Shown once the form was submitted (web errors after handleSubmit).
  errors?: CostFormErrors;
  currencies: Currency[];
  // Web LedgerSelect allowedGroups ['Expenses'].
  ledgerOptions: SelectOption[];
  // Web organization.settings.defer_grn_billing: VAT Exempt only matters to purchase bills.
  deferGrnBilling: boolean;
  onChange: (values: CostFormValues) => void;
  onSubmit: () => void;
  onCloseEdit?: () => void;
};

// Port of live-repo receiveFormTabs/AdditionalCosts/AdditionalCostsTab.jsx: the form that adds
// an additional cost, or edits one row. Its values live in the receive form so the unsaved
// cost guard can save or discard them.
export default function AdditionalCostsTab({
  editing,
  values,
  errors,
  currencies,
  ledgerOptions,
  deferGrnBilling,
  onChange,
  onSubmit,
  onCloseEdit,
}: Props) {
  const { palette } = useAppTheme();
  const set = (patch: Partial<CostFormValues>) => onChange({ ...values, ...patch });

  // A row's ledger may sit outside the Expenses groups (e.g. a prepopulated order cost);
  // web still shows it as the selected value.
  const ledgers = useMemo(() => {
    const id = values.credit_ledger_id;
    if (!id || ledgerOptions.some((option) => option.value === String(id))) return ledgerOptions;
    return [{ value: String(id), label: values.credit_ledger_name ?? '' }, ...ledgerOptions];
  }, [ledgerOptions, values.credit_ledger_id, values.credit_ledger_name]);

  const currencyOptions = useMemo(
    () =>
      currencies.map((currency) => ({
        value: String(currency.id),
        label: `${currency.name_plural} (${currency.symbol})`,
      })),
    [currencies]
  );

  return (
    <View style={[styles.card, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      <SelectInput
        label={t.labels.costName}
        options={ledgers}
        value={values.credit_ledger_id ? String(values.credit_ledger_id) : ''}
        error={errors?.credit_ledger_id}
        onChange={(option) =>
          set({ credit_ledger_name: option.label, credit_ledger_id: Number(option.value) })
        }
      />
      <TextInput
        mode="outlined"
        dense
        label={t.labels.reference}
        value={values.reference ?? ''}
        onChangeText={(reference) => set({ reference })}
        outlineStyle={styles.outline}
        outlineColor={palette.divider}
        style={{ backgroundColor: palette.paper }}
      />
      <SelectInput
        label={extra.currency}
        options={currencyOptions}
        value={values.currency_id ? String(values.currency_id) : ''}
        error={errors?.currency_id}
        onChange={(option) => {
          const currency = currencies.find((item) => String(item.id) === option.value);
          set({
            currency_id: currency ? Number(currency.id) : 1,
            currency_name: currency?.name,
            exchange_rate: currency ? (currency.exchangeRate ?? null) : 1,
          });
        }}
      />
      <View style={styles.row}>
        {values.currency_id > 1 ? (
          <NumberInput
            label={t.labels.exchangeRate}
            value={values.exchange_rate}
            error={errors?.exchange_rate}
            onChange={(exchange_rate) => set({ exchange_rate })}
          />
        ) : null}
        <NumberInput
          label={t.labels.amount}
          value={values.amount}
          error={errors?.amount}
          onChange={(amount) => set({ amount: amount ?? 0 })}
        />
      </View>

      <Checkbox.Item
        label={t.labels.owedToSupplier}
        status={values.owed_to_supplier ? 'checked' : 'unchecked'}
        accessibilityLabel={`${t.labels.owedToSupplier}. ${tips.foldsThisCostIntoTheGrn}`}
        onPress={() => set({ owed_to_supplier: !values.owed_to_supplier })}
        position="leading"
        style={styles.checkbox}
        labelStyle={styles.checkboxLabel}
      />
      {values.owed_to_supplier && deferGrnBilling ? (
        <Checkbox.Item
          label={t.labels.vatExempt}
          status={values.vat_exempted ? 'checked' : 'unchecked'}
          accessibilityLabel={`${t.labels.vatExempt}. ${tips.excludesThisCostFromVatWhen}`}
          onPress={() => set({ vat_exempted: !values.vat_exempted })}
          position="leading"
          style={styles.checkbox}
          labelStyle={styles.checkboxLabel}
        />
      ) : null}

      <View style={styles.actions}>
        <Button mode="contained" compact icon={editing ? 'check' : 'plus'} onPress={onSubmit}>
          {editing ? t.buttons.done : t.buttons.add}
        </Button>
        {editing && onCloseEdit ? (
          <IconButton
            icon="close-box"
            size={22}
            iconColor={palette.success}
            accessibilityLabel={tips.closeEdit}
            onPress={onCloseEdit}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, padding: 10, gap: 8 },
  row: { flexDirection: 'row', gap: 8 },
  outline: { borderRadius: 10 },
  checkbox: { paddingHorizontal: 0, paddingVertical: 2 },
  checkboxLabel: { textAlign: 'left' },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 4 },
});
