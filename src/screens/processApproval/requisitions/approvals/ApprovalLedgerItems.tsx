import { useQuery } from '@tanstack/react-query';
import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Divider, IconButton, Text } from 'react-native-paper';
import { extractLedgers, ledgersApi } from '../../../../api/modules/accounts/ledgers/services';
import { useAuth } from '../../../../auth/AuthProvider';
import NumberInput from '../../../../components/form/NumberInput';
import { SelectInput } from '../../../../components/form/SelectField';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';
import {
  RelatableViewButton,
  relatableKind,
  viewRelatableLabel,
} from '../documents/RelatableViewActions';
import { RemarksInput } from './ApprovalProductItems';
import type { ApprovalErrors, ApprovalLedgerLine, ApprovalSplit } from './approvalState';

const t = dictionary.processApproval.form;

type Props = {
  items: ApprovalLedgerLine[];
  initialItems: ApprovalLedgerLine[];
  sourceCount: number;
  errors: ApprovalErrors;
  isPaymentType: boolean;
  onChange: (items: ApprovalLedgerLine[]) => void;
};

const round2 = (value: number) => Math.round(value * 100) / 100;

// handleUpdateSplit(): amount sets the rate; quantity or rate recompute the amount.
const patchSplit = (split: ApprovalSplit, patch: Partial<ApprovalSplit>): ApprovalSplit => {
  const next = { ...split, ...patch };
  if ('amount' in patch) {
    const amount = Number(patch.amount || 0);
    const quantity = Number(split.quantity || 1);
    return { ...next, rate: round2(quantity > 0 ? amount / quantity : 0), amount };
  }
  if ('quantity' in patch) {
    const quantity = Number(patch.quantity || 0);
    const rate = Number(split.rate || 0);
    return {
      ...next,
      quantity: quantity || null,
      amount: quantity > 0 && rate > 0 ? round2(quantity * rate) : null,
    };
  }
  if ('rate' in patch) {
    const rate = Number(patch.rate || 0);
    const quantity = Number(split.quantity || 0);
    return {
      ...next,
      rate: rate || null,
      amount: quantity > 0 && rate > 0 ? round2(quantity * rate) : null,
    };
  }
  return next;
};

// Port of live-repo ApprovalRequisitionLedgerItem.tsx: payment and imprest lines are edited
// in place; a payment line can be split across credit ledgers.
export default function ApprovalLedgerItems({
  items,
  initialItems,
  sourceCount,
  errors,
  isPaymentType,
  onChange,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;

  // LedgerSelect with no group limits: every ledger can take a split.
  const ledgerGroupsQuery = useQuery({
    queryKey: ['processApproval', organizationId, 'formOptions', 'ledgerOptions'],
    queryFn: () => ledgersApi.options(),
    enabled: isPaymentType,
  });
  const ledgerOptions = useMemo(
    () =>
      extractLedgers(ledgerGroupsQuery.data, {}).map((ledger) => ({
        value: String(ledger.id),
        label: ledger.name,
      })),
    [ledgerGroupsQuery.data]
  );

  const update = (index: number, patch: Partial<ApprovalLedgerLine>) =>
    onChange(items.map((item, i) => (i === index ? { ...item, ...patch } : item)));

  const updateSplit = (index: number, splitIndex: number, patch: Partial<ApprovalSplit>) =>
    update(index, {
      splits: items[index].splits.map((split, i) =>
        i === splitIndex ? patchSplit(split, patch) : split
      ),
    });

  const error = (path: string) => errors[`ledger_items[${path}`];

  return (
    <View style={styles.list}>
      {items.map((item, index) => {
        const rate = Number(item.rate || 0);
        const quantity = Number(item.quantity || 0);
        const relatable = item.relatable;
        const relatedKind = relatable ? relatableKind(relatable, 'certificateNo') : null;
        return (
          <View key={`item-${item.id || index}-${index}`} style={styles.line}>
            <Divider style={{ backgroundColor: palette.primary }} />
            <Text variant="titleSmall" style={styles.title}>
              {`${index + 1}. ${item.ledger?.name ?? ''}`}
            </Text>
            {relatable ? (
              <View style={styles.related}>
                <Text variant="bodySmall" style={[styles.shrink, { color: palette.textSecondary }]}>
                  {`${relatable.orderNo || relatable.certificateNo || relatable.invoiceNo || ''} (${readableDate(
                    relatable.order_date ||
                      relatable.certificate_date ||
                      relatable.transaction_date,
                    false
                  )})`}
                </Text>
                {/* Web's eye opens the related purchase order, certificate or bill. */}
                {relatedKind ? (
                  <RelatableViewButton
                    kind={relatedKind}
                    id={relatable.id}
                    accessibilityLabel={viewRelatableLabel[relatedKind]}
                  />
                ) : null}
              </View>
            ) : null}
            <View style={styles.row}>
              <NumberInput
                label={t.common.quantity}
                value={item.quantity ?? 0}
                suffix={item.measurement_unit?.symbol}
                error={error(`${index}].quantity`)}
                onChange={(value) => {
                  const next = value ?? 0;
                  update(index, {
                    quantity: next,
                    ...(item.amount !== undefined ? { amount: next * rate } : {}),
                  });
                }}
              />
              <NumberInput
                label={t.common.rate}
                value={rate}
                error={error(`${index}].rate`)}
                onChange={(value) => {
                  const next = value ?? 0;
                  update(index, {
                    rate: next,
                    ...(item.amount !== undefined ? { amount: quantity * next } : {}),
                  });
                }}
              />
            </View>
            <NumberInput
              label={t.common.amount}
              value={item.amount !== undefined ? item.amount : quantity * rate}
              onChange={(value) => {
                const amount = value ?? 0;
                const divisor = item.quantity || 1;
                update(index, { amount, rate: round2(divisor > 0 ? amount / divisor : 0) });
              }}
            />
            <RemarksInput
              multiline
              value={item.remarks ?? ''}
              onChange={(remarks) => update(index, { remarks })}
            />
            {isPaymentType ? (
              <View style={styles.actions}>
                <IconButton
                  icon="call-split"
                  size={20}
                  iconColor={palette.primary}
                  accessibilityLabel={t.tooltips.addSplitAllocationUnderThisItem}
                  onPress={() =>
                    update(index, {
                      splits: [
                        ...item.splits,
                        {
                          credit_ledger_id: null,
                          quantity: null,
                          rate: null,
                          amount: null,
                          remarks: '',
                        },
                      ],
                    })
                  }
                />
                {items.length > 1 ? (
                  <IconButton
                    icon="delete-outline"
                    size={20}
                    iconColor={palette.error}
                    accessibilityLabel={t.tooltips.deleteItem}
                    onPress={() => onChange(items.filter((_, i) => i !== index))}
                  />
                ) : null}
              </View>
            ) : null}

            {item.splits.length ? (
              <View style={styles.splits}>
                <Text variant="labelMedium" style={{ color: palette.textSecondary }}>
                  {t.approvalItem.splitAllocations}
                </Text>
                {item.splits.map((split, splitIndex) => {
                  const path = `${index}].splits[${splitIndex}]`;
                  const displayAmount =
                    Number(split.amount || 0) ||
                    Number(split.quantity || 0) * Number(split.rate || 0);
                  return (
                    <View
                      key={`split-${index}-${splitIndex}`}
                      style={[
                        styles.split,
                        { backgroundColor: palette.background, borderLeftColor: palette.secondary },
                      ]}
                    >
                      <SelectInput
                        label={t.approvalItem.creditLedger}
                        options={ledgerOptions}
                        value={split.credit_ledger_id ? String(split.credit_ledger_id) : ''}
                        error={error(`${path}.credit_ledger_id`)}
                        onChange={(option) =>
                          updateSplit(index, splitIndex, {
                            credit_ledger_id: Number(option.value),
                            ledger: { id: Number(option.value), name: option.label },
                          })
                        }
                      />
                      <View style={styles.row}>
                        <NumberInput
                          label={t.common.qty}
                          value={split.quantity}
                          blankZero
                          error={error(`${path}.quantity`)}
                          onChange={(value) => updateSplit(index, splitIndex, { quantity: value })}
                        />
                        <NumberInput
                          label={t.common.rate}
                          value={split.rate}
                          blankZero
                          error={error(`${path}.rate`)}
                          onChange={(value) => updateSplit(index, splitIndex, { rate: value })}
                        />
                      </View>
                      <NumberInput
                        label={t.common.amount}
                        value={displayAmount > 0 ? displayAmount : null}
                        onChange={(value) => updateSplit(index, splitIndex, { amount: value })}
                      />
                      <View style={styles.row}>
                        <View style={styles.flex}>
                          <RemarksInput
                            multiline
                            value={split.remarks ?? ''}
                            onChange={(remarks) => updateSplit(index, splitIndex, { remarks })}
                          />
                        </View>
                        <IconButton
                          icon="delete-outline"
                          size={20}
                          iconColor={palette.error}
                          accessibilityLabel={t.tooltips.removeSplit}
                          onPress={() =>
                            update(index, {
                              splits: item.splits.filter((_, i) => i !== splitIndex),
                            })
                          }
                        />
                      </View>
                    </View>
                  );
                })}
              </View>
            ) : null}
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
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { gap: 12 },
  line: { gap: 8 },
  title: { paddingTop: 8 },
  related: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  shrink: { flexShrink: 1 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end' },
  splits: { gap: 8, paddingLeft: 8 },
  split: { gap: 8, padding: 8, borderLeftWidth: 3, borderRadius: 4 },
  reset: { alignSelf: 'flex-end' },
});
