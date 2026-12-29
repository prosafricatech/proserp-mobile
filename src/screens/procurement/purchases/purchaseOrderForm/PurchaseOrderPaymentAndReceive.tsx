import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Checkbox, TextInput } from 'react-native-paper';
import { extractLedgers } from '../../../../api/modules/accounts/ledgers/services';
import type { PurchaseOrder } from '../../../../api/modules/procurement/purchaseOrders/services';
import { SelectInput, type SelectOption } from '../../../../components/form/SelectField';
import { indentedStoreOptions, storeTreeOptions } from '../../../../components/form/storeTree';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { useStoreOptions } from '../../shared/useProcurementOptions';
import { useLedgerGroups } from '../purchaseOrderQueries';
import { ledgerLabel } from './purchaseOrderFormTypes';

const t = dictionary.procurement.forms.purchases.orderPayment.labels;
const extra = dictionary.procurementExtra.purchases.form;

// LedgerSelect allowedGroups of "Pay from".
const PAY_FROM_GROUPS = ['Cash and cash equivalents'];

type Props = {
  order: PurchaseOrder | null;
  termsOfPayment: string | null;
  remarks: string | null;
  onTermsOfPaymentChange: (value: string) => void;
  onRemarksChange: (value: string) => void;
  // The supplier, or null for a cash purchase (both checkboxes need a supplier).
  stakeholderId: number | null;
  canInstantPay: boolean;
  canInstantReceive: boolean;
  // What will be submitted (the dialog applies the cash-purchase and permission rules).
  instantPay: boolean;
  instantReceive: boolean;
  onInstantPayChange: (value: boolean) => void;
  onInstantReceiveChange: (value: boolean) => void;
  // An Inventory product is ordered, so goods can be received into a store.
  displayStoreSelector: boolean;
  creditLedgerId: number | null;
  storeId: number | null;
  onCreditLedgerChange: (id: number | null) => void;
  onStoreChange: (id: number | null) => void;
  creditLedgerError?: string;
  storeError?: string;
};

// Port of live-repo procurement/purchases/purchaseOrderForm/PurchaseOrderPaymentAndReceive.jsx:
// payment terms, remarks, instant payment (pay from) and instant receive (store).
export default function PurchaseOrderPaymentAndReceive({
  order,
  termsOfPayment,
  remarks,
  onTermsOfPaymentChange,
  onRemarksChange,
  stakeholderId,
  canInstantPay,
  canInstantReceive,
  instantPay,
  instantReceive,
  onInstantPayChange,
  onInstantReceiveChange,
  displayStoreSelector,
  creditLedgerId,
  storeId,
  onCreditLedgerChange,
  onStoreChange,
  creditLedgerError,
  storeError,
}: Props) {
  const { palette } = useAppTheme();
  const ledgerGroupsQuery = useLedgerGroups();
  // Web fetches the store options once the store picker can appear.
  const storesQuery = useStoreOptions(displayStoreSelector);

  const payFromOptions: SelectOption[] = useMemo(() => {
    const options = extractLedgers(ledgerGroupsQuery.data, { allowedGroups: PAY_FROM_GROUPS }).map(
      (ledger) => ({ value: String(ledger.id), label: ledgerLabel(ledger) })
    );
    // The saved ledger stays visible while the options load (web defaultValue).
    if (order?.credit_ledger && !options.some((o) => o.value === String(order.credit_ledger?.id))) {
      options.unshift({
        value: String(order.credit_ledger.id),
        label: order.credit_ledger.name ?? '',
      });
    }
    return options;
  }, [ledgerGroupsQuery.data, order]);

  const storeOptions: SelectOption[] = useMemo(() => {
    // StoreSelector allowSubStores: every store followed by its sub-stores.
    const options = indentedStoreOptions(
      storeTreeOptions(storesQuery.data ?? [], { dedupe: false }),
      '  '
    );
    if (order?.store && !options.some((o) => o.value === String(order.store?.id))) {
      options.unshift({ value: String(order.store.id), label: order.store.name ?? '' });
    }
    return options;
  }, [storesQuery.data, order]);

  return (
    <View style={styles.container}>
      <TextInput
        mode="outlined"
        label={t.paymentTerms}
        multiline
        numberOfLines={3}
        value={termsOfPayment ?? ''}
        onChangeText={onTermsOfPaymentChange}
        style={{ backgroundColor: palette.paper }}
      />
      <TextInput
        mode="outlined"
        label={t.remarks}
        multiline
        numberOfLines={3}
        value={remarks ?? ''}
        onChangeText={onRemarksChange}
        style={{ backgroundColor: palette.paper }}
      />

      {canInstantPay ? (
        <Checkbox.Item
          label={t.instantPayment}
          status={instantPay ? 'checked' : 'unchecked'}
          disabled={!stakeholderId}
          position="leading"
          style={styles.checkbox}
          onPress={() => onInstantPayChange(!instantPay)}
        />
      ) : null}
      {instantPay ? (
        <SelectInput
          label={t.payFrom}
          options={payFromOptions}
          value={creditLedgerId ? String(creditLedgerId) : ''}
          error={creditLedgerError}
          onChange={(option) => onCreditLedgerChange(Number(option.value) || null)}
        />
      ) : null}

      {displayStoreSelector && canInstantReceive ? (
        <>
          <Checkbox.Item
            label={t.instantReceive}
            status={instantReceive ? 'checked' : 'unchecked'}
            disabled={!stakeholderId || !canInstantReceive}
            position="leading"
            style={styles.checkbox}
            onPress={() => onInstantReceiveChange(!instantReceive)}
          />
          {displayStoreSelector && instantReceive ? (
            <SelectInput
              label={extra.store}
              options={storeOptions}
              value={storeId ? String(storeId) : ''}
              error={storeError}
              onChange={(option) => onStoreChange(Number(option.value) || null)}
            />
          ) : null}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 10 },
  checkbox: { paddingHorizontal: 0, paddingVertical: 0 },
});
