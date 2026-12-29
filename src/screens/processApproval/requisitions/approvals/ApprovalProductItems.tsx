import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  Button,
  Checkbox,
  DataTable,
  Dialog,
  Divider,
  IconButton,
  Portal,
  SegmentedButtons,
  Text,
  TextInput,
} from 'react-native-paper';
import {
  requisitionsApi,
  type MaterialFulfillment,
  type StockBalance,
} from '../../../../api/modules/processApproval/requisitions/services';
import { useAuth } from '../../../../auth/AuthProvider';
import NumberInput from '../../../../components/form/NumberInput';
import { SelectInput } from '../../../../components/form/SelectField';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import ProductVendors from '../form/ProductVendors';
import type { ApprovalErrors, ApprovalProductLine } from './approvalState';

const t = dictionary.processApproval.form;

type Props = {
  items: ApprovalProductLine[];
  initialItems: ApprovalProductLine[];
  sourceCount: number;
  errors: ApprovalErrors;
  isMaterialMode?: boolean;
  onChange: (items: ApprovalProductLine[]) => void;
};

// Port of live-repo ApprovalRequisitionProductItem.tsx: every requisition line is edited in
// place. Purchase lines carry VAT and vendors; material lines choose how they are fulfilled.
export default function ApprovalProductItems({
  items,
  initialItems,
  sourceCount,
  errors,
  isMaterialMode = false,
  onChange,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const organizationVat = Number(authOrganization?.organization.settings?.vat_percentage ?? 0);
  const [quantityErrors, setQuantityErrors] = useState<Record<number, string>>({});
  const [balancesOf, setBalancesOf] = useState<{ product: string; rows: StockBalance[] } | null>(
    null
  );

  const storesQuery = useQuery({
    queryKey: ['processApproval', organizationId, 'formOptions', 'stores'],
    queryFn: requisitionsApi.storeOptions,
    enabled: isMaterialMode,
  });
  const storeOptions = (storesQuery.data ?? []).map((store) => ({
    value: String(store.id),
    label: store.name,
  }));

  const update = (index: number, patch: Partial<ApprovalProductLine>) =>
    onChange(items.map((item, i) => (i === index ? { ...item, ...patch } : item)));

  const remove = (index: number) => onChange(items.filter((_, i) => i !== index));

  // handleSplitItem(): a copy of the line right under it, with no quantity yet.
  const split = (index: number) => {
    const item = items[index];
    const copy: ApprovalProductLine = {
      ...item,
      quantity: 0,
      rate: Number(item.rate || 0),
      remarks: '',
      fulfillment_type: item.fulfillment_type || 'PURCHASE',
      store_id: item.store_id || null,
    };
    onChange([...items.slice(0, index + 1), copy, ...items.slice(index + 1)]);
  };

  // validateQuantity(): a stock line may not take more than the chosen store holds;
  // a store missing from the balances holds 0.
  const checkBalance = (index: number, quantity: number, storeId: number | null) => {
    const balances = items[index]?.stock_balances ?? [];
    const available = Number(
      balances.find((balance) => balance.store_id === storeId)?.balance ?? 0
    );
    setQuantityErrors((current) => {
      const next = { ...current };
      if (storeId && quantity > 0 && quantity > available) {
        next[index] = t.approvalItem.quantityExceedsBalance
          .replace('{quantity}', quantity.toLocaleString())
          .replace('{balance}', available.toLocaleString());
      } else {
        delete next[index];
      }
      return next;
    });
  };

  const error = (index: number, field: string) => errors[`product_items[${index}].${field}`];

  return (
    <View style={styles.list}>
      {items.map((item, index) => {
        const unit = item.measurement_unit?.symbol;
        const header = (
          <View style={styles.titleRow}>
            <Text variant="titleSmall" style={styles.flex}>
              {`${index + 1}. ${item.product?.name ?? ''}`}
            </Text>
            {isMaterialMode && (item.stock_balances?.length ?? 0) > 0 ? (
              <IconButton
                icon="database-outline"
                size={20}
                accessibilityLabel={t.tooltips.viewAllStoreBalances}
                onPress={() =>
                  setBalancesOf({
                    product: item.product?.name || 'Product',
                    rows: item.stock_balances ?? [],
                  })
                }
              />
            ) : null}
          </View>
        );

        if (isMaterialMode) {
          const fulfillment = (item.fulfillment_type || 'PURCHASE') as MaterialFulfillment;
          return (
            <View key={`${item.id}-${index}`} style={styles.line}>
              <Divider />
              {header}
              <NumberInput
                label={t.common.quantity}
                value={item.quantity}
                suffix={unit}
                error={quantityErrors[index] || error(index, 'quantity')}
                onChange={(value) => {
                  update(index, { quantity: value ?? 0 });
                  checkBalance(index, value ?? 0, item.store_id ?? null);
                }}
              />
              <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                {t.approvalItem.fulfillment}
              </Text>
              <SegmentedButtons
                value={fulfillment}
                onValueChange={(value) =>
                  update(index, { fulfillment_type: value as MaterialFulfillment })
                }
                buttons={[
                  { value: 'STOCK', label: t.approvalItem.fulfillmentStock },
                  { value: 'PURCHASE', label: t.approvalItem.fulfillmentPurchase },
                  { value: 'IMPREST', label: t.approvalItem.fulfillmentImprest },
                ]}
              />
              {error(index, 'fulfillment_type') ? (
                <Text style={{ color: palette.error }}>{error(index, 'fulfillment_type')}</Text>
              ) : null}
              {fulfillment === 'STOCK' ? (
                <SelectInput
                  label={t.approvalItem.store}
                  options={storeOptions}
                  value={item.store_id ? String(item.store_id) : ''}
                  error={error(index, 'store_id')}
                  onChange={(option) => {
                    const storeId = Number(option.value);
                    update(index, {
                      store_id: storeId,
                      store: { id: storeId, name: option.label },
                    });
                    checkBalance(index, Number(item.quantity || 0), storeId);
                  }}
                />
              ) : (
                <NumberInput
                  label={t.common.rate}
                  value={item.rate}
                  error={error(index, 'rate')}
                  onChange={(value) => update(index, { rate: value ?? undefined })}
                />
              )}
              <RemarksInput
                value={item.remarks ?? ''}
                onChange={(remarks) => update(index, { remarks })}
              />
              <View style={styles.actions}>
                <IconButton
                  icon="call-split"
                  size={20}
                  iconColor={palette.primary}
                  accessibilityLabel={t.tooltips.splitThisItem}
                  onPress={() => split(index)}
                />
                {items.length > 1 ? (
                  <IconButton
                    icon="delete-outline"
                    size={20}
                    iconColor={palette.error}
                    accessibilityLabel={t.tooltips.deleteItem}
                    onPress={() => remove(index)}
                  />
                ) : null}
              </View>
            </View>
          );
        }

        const vatFactor = Number(item.vat_percentage || 0) * 0.01;
        const rate = Number(item.rate || 0);
        return (
          <View key={`${item.id}-${index}`} style={styles.line}>
            <Divider style={{ backgroundColor: palette.primary }} />
            {header}
            <View style={styles.row}>
              <NumberInput
                label={t.common.quantity}
                value={item.quantity}
                suffix={unit}
                error={error(index, 'quantity')}
                onChange={(value) => update(index, { quantity: value ?? undefined })}
              />
              <Checkbox.Item
                label={t.approvalItem.vat}
                status={item.vat_percentage ? 'checked' : 'unchecked'}
                onPress={() =>
                  update(index, { vat_percentage: item.vat_percentage ? 0 : organizationVat })
                }
                style={styles.vat}
              />
            </View>
            <View style={styles.row}>
              <NumberInput
                label={t.common.rate}
                value={item.rate}
                error={error(index, 'rate')}
                onChange={(value) => update(index, { rate: value ?? undefined })}
              />
              {vatFactor ? (
                <NumberInput
                  label={t.approvalItem.rateVatInclusive}
                  value={rate * (1 + vatFactor)}
                  error={error(index, 'rate')}
                  onChange={(value) =>
                    update(index, { rate: value === null ? undefined : value / (1 + vatFactor) })
                  }
                />
              ) : null}
            </View>
            <Text variant="titleSmall" style={styles.amount}>
              {(Number(item.quantity || 0) * rate * (1 + vatFactor)).toLocaleString()}
            </Text>
            <View style={styles.row}>
              <View style={styles.flex}>
                <RemarksInput
                  value={item.remarks ?? ''}
                  onChange={(remarks) => update(index, { remarks })}
                />
              </View>
              {items.length > 1 ? (
                <IconButton
                  icon="delete-outline"
                  size={20}
                  iconColor={palette.error}
                  accessibilityLabel={t.tooltips.deleteItem}
                  onPress={() => remove(index)}
                />
              ) : null}
            </View>
            <Text variant="labelLarge" style={{ color: palette.primary }}>
              {t.approvalItem.tabVendors}
            </Text>
            <ProductVendors
              vendors={item.vendors ?? []}
              onChange={(vendors) => update(index, { vendors })}
            />
          </View>
        );
      })}

      {sourceCount > 1 && items.length < initialItems.length ? (
        <Button
          mode="outlined"
          icon="restore"
          style={styles.reset}
          accessibilityHint={t.tooltips.restoreAllDeletedItems}
          onPress={() => onChange([...initialItems])}
        >
          {t.common.reset}
        </Button>
      ) : null}

      <Portal>
        <Dialog visible={!!balancesOf} onDismiss={() => setBalancesOf(null)}>
          <Dialog.Title>
            {t.approvalItem.storeBalances.replace('{product}', balancesOf?.product ?? '')}
          </Dialog.Title>
          <Dialog.Content>
            <DataTable>
              <DataTable.Header>
                <DataTable.Title>{t.approvalItem.storeName}</DataTable.Title>
                <DataTable.Title numeric>{t.approvalItem.balance}</DataTable.Title>
              </DataTable.Header>
              {balancesOf?.rows.length ? (
                balancesOf.rows.map((balance, index) => (
                  <DataTable.Row key={balance.store_id || index}>
                    <DataTable.Cell>{balance.store_name}</DataTable.Cell>
                    <DataTable.Cell numeric>
                      {Number(balance.balance || 0).toLocaleString()}
                    </DataTable.Cell>
                  </DataTable.Row>
                ))
              ) : (
                <Text style={[styles.empty, { color: palette.textSecondary }]}>
                  {t.approvalItem.noStoreBalances}
                </Text>
              )}
            </DataTable>
          </Dialog.Content>
          <Dialog.Actions>
            <Button mode="contained" onPress={() => setBalancesOf(null)}>
              {t.common.close}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
}

export function RemarksInput({
  value,
  onChange,
  multiline = false,
}: {
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
}) {
  const { palette } = useAppTheme();
  return (
    <TextInput
      mode="outlined"
      dense
      label={t.common.remarks}
      value={value}
      multiline={multiline}
      numberOfLines={multiline ? 2 : 1}
      outlineStyle={styles.outline}
      outlineColor={palette.divider}
      style={{ backgroundColor: palette.paper }}
      onChangeText={onChange}
    />
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { gap: 12 },
  line: { gap: 8 },
  titleRow: { flexDirection: 'row', alignItems: 'center', paddingTop: 8, minHeight: 40 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  vat: { paddingHorizontal: 0 },
  amount: { alignSelf: 'flex-end' },
  actions: { flexDirection: 'row', justifyContent: 'flex-end' },
  reset: { alignSelf: 'flex-end' },
  empty: { paddingVertical: 12, textAlign: 'center' },
  outline: { borderRadius: 10 },
});
