import React, { useImperativeHandle, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Checkbox, IconButton, Text } from 'react-native-paper';
import { extractLedgers } from '../../../../api/modules/accounts/ledgers/services';
import NumberInput from '../../../../components/form/NumberInput';
import { SelectInput, type SelectOption } from '../../../../components/form/SelectField';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { useLedgerGroups } from '../purchaseOrderQueries';
import { ledgerLabel, type OrderCost, type OrderLineFormHandle } from './purchaseOrderFormTypes';

const t = dictionary.procurement.forms.purchases.orderForm;
const tips = dictionary.tooltips;

// LedgerSelect allowedGroups of the cost name picker.
const COST_GROUPS = ['Expenses'];

type Props = {
  // Editing a row (web PurchaseOrderAdditionalCostsTabRow renders this form with its cost).
  additionalCost?: OrderCost | null;
  onSubmit: (cost: OrderCost) => void;
  onCloseEdit?: () => void;
  // Lets the order form save this cost from "Add and Submit".
  ref?: React.Ref<OrderLineFormHandle>;
};

type Errors = Partial<Record<'ledger_id' | 'amount', string>>;

// Port of live-repo procurement/purchases/purchaseOrderForm/PurchaseOrderAdditionalCostsTab.jsx:
// the cost (an Expenses ledger), its amount and whether it is VAT exempted.
export default function PurchaseOrderAdditionalCostsTab({
  additionalCost = null,
  onSubmit,
  onCloseEdit,
  ref,
}: Props) {
  const { palette } = useAppTheme();
  const ledgerGroupsQuery = useLedgerGroups();

  const [ledgerId, setLedgerId] = useState<number | null>(additionalCost?.ledger_id ?? null);
  const [ledgerName, setLedgerName] = useState<string | null>(
    additionalCost ? additionalCost.ledger?.name || additionalCost.ledger_name || null : null
  );
  const [amount, setAmount] = useState<number | null>(
    additionalCost?.amount != null ? Number(additionalCost.amount) : null
  );
  const [vatExempted, setVatExempted] = useState(!!additionalCost?.vat_exempted);
  const [errors, setErrors] = useState<Errors>({});
  // The form holds input that is not on the order yet (web isDirty).
  const [dirty, setDirty] = useState(false);

  const ledgerOptions: SelectOption[] = useMemo(
    () =>
      extractLedgers(ledgerGroupsQuery.data, { allowedGroups: COST_GROUPS }).map((ledger) => ({
        value: String(ledger.id),
        label: ledgerLabel(ledger),
      })),
    [ledgerGroupsQuery.data]
  );

  const submit = () => {
    const next: Errors = {};
    if (!ledgerId) next.ledger_id = t.errors.validation.costName.required;
    if (!amount || amount <= 0) next.amount = t.errors.validation.amount.required;
    setErrors(next);
    if (!ledgerId || !amount || Object.keys(next).length) return false;

    onSubmit({
      ledger_name: ledgerName ?? undefined,
      ledger_id: ledgerId,
      amount,
      vat_exempted: vatExempted,
    });
    if (!additionalCost) {
      // Web reset(): the add form starts empty again.
      setLedgerId(null);
      setLedgerName(null);
      setAmount(null);
      setVatExempted(false);
      setDirty(false);
    }
    return true;
  };

  useImperativeHandle(ref, () => ({ submit, isDirty: () => dirty }));

  return (
    <View style={[styles.card, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      <SelectInput
        label={t.labels.costName}
        options={ledgerOptions}
        value={ledgerId ? String(ledgerId) : ''}
        error={errors.ledger_id}
        onChange={(option) => {
          const ledger = extractLedgers(ledgerGroupsQuery.data, {
            allowedGroups: COST_GROUPS,
          }).find((candidate) => String(candidate.id) === option.value);
          setLedgerName(ledger?.name ?? option.label);
          setLedgerId(Number(option.value));
          setErrors((current) => ({ ...current, ledger_id: undefined }));
          setDirty(true);
        }}
      />
      <NumberInput
        label={t.labels.amount}
        value={amount}
        error={errors.amount}
        onChange={(value) => {
          setAmount(value ?? 0);
          setErrors((current) => ({ ...current, amount: undefined }));
          setDirty(true);
        }}
      />
      <Checkbox.Item
        label={t.labels.vatExempted}
        status={vatExempted ? 'checked' : 'unchecked'}
        position="leading"
        style={styles.checkbox}
        accessibilityLabel={t.labels.vatExempted}
        onPress={() => {
          setVatExempted((value) => !value);
          setDirty(true);
        }}
      />
      <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
        {tips.thisCostWillNotAttractVat}
      </Text>
      <View style={styles.actions}>
        {additionalCost ? (
          <IconButton
            icon="close-box-outline"
            iconColor={palette.success}
            accessibilityLabel={tips.closeEdit}
            onPress={onCloseEdit}
          />
        ) : null}
        <Button mode="contained" icon={additionalCost ? 'check' : 'plus'} onPress={submit}>
          {additionalCost ? t.buttons.done : t.buttons.add}
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 8 },
  checkbox: { paddingHorizontal: 0, paddingVertical: 0 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 8 },
});
