import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import {
  Appbar,
  Button,
  Card,
  Chip,
  HelperText,
  Modal,
  Portal,
  Text,
  TextInput,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { isAxiosError } from 'axios';
import { extractLedgers, ledgersApi } from '../../../api/modules/accounts/ledgers/services';
import { measurementUnitsApi } from '../../../api/modules/masters/measurementUnits/services';
import { requisitionsApi } from '../../../api/modules/processApproval/requisitions/services';
import {
  approvalItems,
  retirementApprovals,
  retirementsApi,
  type Retirement,
  type RetirementItem,
} from '../../../api/modules/processApproval/retirements/services';
import { useAuth } from '../../../auth/AuthProvider';
import NumberInput from '../../../components/form/NumberInput';
import { SelectInput } from '../../../components/form/SelectField';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import AttachmentForm from '../../filesShelf/attachments/AttachmentForm';
import { pendingApprovalCountsKey } from '../pendingApprovals/usePendingApprovalCounts';
import { formatAmount } from '../requisitions/form/itemMath';

const t = dictionary.retirements.approval;
const ti = dictionary.retirements.item;

type ApprovalItem = {
  imprest_retirement_item_id: number;
  line_type: 'EXPENSE' | 'PRODUCT';
  ledger_id: number | null;
  product_id: number | null;
  store_id: number | null;
  measurement_unit_id: number | null;
  quantity: number;
  rate: number;
  description: string;
  ledger?: { id?: number; name?: string } | null;
  product?: RetirementItem['product'];
  store?: { id?: number; name?: string } | null;
};

type FieldErrors = {
  source?: string;
  measurement_unit_id?: string;
  quantity?: string;
  rate?: string;
};
type Status = 'approved' | 'on hold' | 'rejected';

// Lines of the last approval that has items, otherwise the retirement's own lines.
function seedItems(retirement: Retirement): ApprovalItem[] {
  const lastWithItems = [...retirementApprovals(retirement)]
    .reverse()
    .find((approval) => approvalItems(approval).length > 0);
  const source = lastWithItems ? approvalItems(lastWithItems) : (retirement.items ?? []);
  return source.map((item) => {
    const isProductLine = Number(item.product_id || item.product?.id) > 0;
    return {
      imprest_retirement_item_id: Number(item.imprest_retirement_item_id || item.id || 0),
      line_type: isProductLine ? 'PRODUCT' : 'EXPENSE',
      ledger_id: isProductLine ? null : Number(item.ledger_id || item.ledger?.id) || null,
      product_id: isProductLine ? Number(item.product_id || item.product?.id) || null : null,
      store_id: isProductLine ? Number(item.store_id || item.store?.id) || null : null,
      measurement_unit_id: Number(item.measurement_unit_id || item.measurement_unit?.id) || null,
      quantity: Number.isFinite(Number(item.quantity)) ? Number(item.quantity) : 1,
      rate: Number.isFinite(Number(item.rate)) ? Number(item.rate) : 0,
      description: item.description || item.remarks || '',
      ledger: item.ledger,
      product: item.product,
      store: item.store,
    };
  });
}

type Props = {
  retirement: Retirement;
  isEdit: boolean;
  onDismiss: () => void;
  onNotice: (message: string) => void;
};

// Port of live-repo imprestRetirement/form/ImprestRetirementApprovalForm.tsx.
export default function RetirementApprovalForm({ retirement, isEdit, onDismiss, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();

  // ---------- approval level ----------
  const approvals = retirementApprovals(retirement);
  const latestApproval =
    retirement.latest_approval || retirement.approval || approvals[approvals.length - 1] || null;
  const approvalId = Number(latestApproval?.id || 0) || 0;
  const nextLevel = retirement.next_approval_level;
  const nextLevelId = Number(nextLevel?.id ?? 0) || 0;
  const nextLevelIsFinal = Number(nextLevel?.is_final ?? nextLevel?.can_finalize ?? 0) || 0;
  const editChainLevelId =
    Number(
      latestApproval?.chain_level_id ??
        latestApproval?.approval_chain_level_id ??
        latestApproval?.approval_chain_level?.id ??
        latestApproval?.chain_level?.id ??
        0
    ) || 0;
  const editIsFinal =
    Number(
      latestApproval?.is_final ??
        latestApproval?.approval_chain_level?.is_final ??
        latestApproval?.chain_level?.is_final ??
        0
    ) || 0;
  const chainLevelId = isEdit ? editChainLevelId : nextLevelId;
  const isFinal = isEdit ? editIsFinal : nextLevelIsFinal;
  const isFinalLevel = Boolean(isFinal);

  const [items, setItems] = useState<ApprovalItem[]>(() => seedItems(retirement));
  const [fieldErrors, setFieldErrors] = useState<FieldErrors[]>([]);
  const [remarks, setRemarks] = useState('');
  const [clientError, setClientError] = useState<string | null>(null);
  const [documentsOpen, setDocumentsOpen] = useState(false);

  // ---------- options ----------
  const optionsKey = (name: string) => ['processApproval', organizationId, 'formOptions', name];
  const productsQuery = useQuery({
    queryKey: optionsKey('products'),
    queryFn: requisitionsApi.productOptions,
  });
  const ledgerGroupsQuery = useQuery({
    queryKey: optionsKey('ledgerOptions'),
    queryFn: () => ledgersApi.options(),
  });
  const unitsQuery = useQuery({
    queryKey: optionsKey('measurementUnits'),
    queryFn: measurementUnitsApi.listAll,
  });
  const storesQuery = useQuery({
    queryKey: optionsKey('stores'),
    queryFn: requisitionsApi.storeOptions,
  });
  // Web's ProductSelect here has no excludeIds: every product.
  const products = productsQuery.data ?? [];
  const ledgers = useMemo(
    () => extractLedgers(ledgerGroupsQuery.data, {}),
    [ledgerGroupsQuery.data]
  );
  const units = unitsQuery.data ?? [];
  const stores = storesQuery.data ?? [];

  // ---------- totals ----------
  const currencyCode =
    String(
      retirement.currency?.code ||
        retirement.currency_code ||
        retirement.imprest_approval?.requisition?.currency?.code ||
        ''
    ).trim() || 'TZS';
  const money = (value: number) => {
    try {
      return value.toLocaleString('en-US', { style: 'currency', currency: currencyCode });
    } catch {
      return formatAmount(value);
    }
  };
  const totalAmount = items.reduce(
    (sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.rate) || 0),
    0
  );
  const totalRetiredToDate = Number(retirement.imprest_approval?.total_retired || 0);
  const statusLabel = String(retirement.status_label || retirement.status || '');
  const retirementNo = retirement.retirementNo || `#${retirement.id}`;
  const formattedDate = retirement.retirement_date
    ? dayjs(retirement.retirement_date).format('DD/MM/YYYY')
    : '-';

  // ---------- items ----------
  const handleItemChange = (
    index: number,
    patch: Partial<ApprovalItem>,
    clearFields: (keyof FieldErrors)[] = []
  ) => {
    setItems((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));
    if (clearFields.length) {
      setFieldErrors((prev) => {
        const next = [...prev];
        next[index] = { ...(next[index] || {}) };
        clearFields.forEach((field) => delete next[index][field]);
        return next;
      });
    }
  };

  // ---------- mutation ----------
  const mutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      isEdit
        ? retirementsApi.updateApproval(payload as { id: number } & Record<string, unknown>)
        : retirementsApi.approve(payload),
    onSuccess: async (response) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ['processApproval', organizationId, 'retirements'],
        }),
        queryClient.invalidateQueries({
          queryKey: ['processApproval', organizationId, 'retirement'],
        }),
        queryClient.invalidateQueries({
          queryKey: ['processApproval', organizationId, 'retirementApproval'],
        }),
        queryClient.invalidateQueries({ queryKey: pendingApprovalCountsKey(organizationId) }),
      ]);
      onNotice(response?.message || t.decisionRecorded);
      onDismiss();
    },
    onError: (error) => {
      const message = isAxiosError(error)
        ? (error.response?.data as { message?: string } | undefined)?.message
        : undefined;
      onNotice(message || t.submitFailed);
    },
  });

  const validateItems = () => {
    const next: FieldErrors[] = items.map(() => ({}));
    let hasAnyError = false;
    items.forEach((item, index) => {
      if (item.line_type === 'PRODUCT') {
        if (!item.product_id) {
          next[index].source = t.productRequired;
          hasAnyError = true;
        }
        if (!item.store_id) {
          next[index].source = next[index].source ? t.productAndStoreRequired : t.storeRequired;
          hasAnyError = true;
        }
      } else if (!item.ledger_id) {
        next[index].source = t.ledgerRequired;
        hasAnyError = true;
      }
      if (!item.measurement_unit_id) {
        next[index].measurement_unit_id = t.unitRequired;
        hasAnyError = true;
      }
      if (!Number.isFinite(Number(item.quantity)) || Number(item.quantity) <= 0) {
        next[index].quantity = t.quantityGreaterThanZero;
        hasAnyError = true;
      }
      if (isFinalLevel && (!Number.isFinite(Number(item.rate)) || Number(item.rate) <= 0)) {
        next[index].rate = t.rateRequiredFinal;
        hasAnyError = true;
      }
    });
    setFieldErrors(next);
    return !hasAnyError;
  };

  const validate = (requireRemarks: boolean) => {
    if (!chainLevelId) {
      setClientError(t.chainLevelUnknown);
      return false;
    }
    if (requireRemarks && !remarks.trim()) {
      setClientError(t.remarksRequired);
      return false;
    }
    if (!validateItems()) {
      setClientError(isFinalLevel ? t.finalItemsInvalid : t.itemsInvalid);
      return false;
    }
    setClientError(null);
    return true;
  };

  const run = (status: Status) => {
    if (!validate(status !== 'approved')) return;
    if (isEdit && !approvalId) {
      setClientError(t.approvalRecordUnknown);
      return;
    }
    const payload: Record<string, unknown> = {
      ...(isEdit ? { id: approvalId } : {}),
      imprest_retirement_id: retirement.id,
      chain_level_id: chainLevelId,
      is_final: isFinal,
      status,
      approval_date: dayjs().format('YYYY-MM-DD'),
      remarks: remarks.trim() || null,
    };
    if (status === 'approved' || status === 'on hold') {
      const built = items
        .map((item) => {
          const isProductLine = item.line_type === 'PRODUCT';
          return {
            imprest_retirement_item_id: item.imprest_retirement_item_id,
            line_type: item.line_type,
            ledger_id: isProductLine ? null : Number(item.ledger_id || 0),
            product_id: isProductLine ? Number(item.product_id || 0) : null,
            store_id: isProductLine ? Number(item.store_id || 0) : null,
            measurement_unit_id: Number(item.measurement_unit_id || 0),
            quantity: Number(item.quantity) || 0,
            rate: Number(item.rate) || 0,
            description: item.description || '',
          };
        })
        .filter(
          (line) =>
            line.imprest_retirement_item_id > 0 &&
            line.measurement_unit_id > 0 &&
            line.quantity > 0 &&
            (!isFinalLevel || line.rate > 0)
        );
      if (built.length) payload.items = built;
    }
    mutation.mutate(payload);
  };

  const handleRemarksChange = (value: string) => {
    setRemarks(value);
    if (clientError === t.remarksRequired && value.trim()) setClientError(null);
  };

  const busy = mutation.isPending;
  const title = (isEdit ? t.titleEdit : t.titleApprove).replace('{no}', retirementNo);

  return (
    <Portal>
      <Modal
        visible
        onDismiss={onDismiss}
        contentContainerStyle={[styles.modal, { backgroundColor: palette.background }]}
      >
        <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
          <Appbar.Header statusBarHeight={0} style={{ backgroundColor: palette.paper }}>
            <Appbar.Content title={title} />
            <Appbar.Action icon="close" accessibilityLabel={t.close} onPress={onDismiss} />
          </Appbar.Header>

          <KeyboardAwareScrollView
            style={styles.flex}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            bottomOffset={24}
          >
            <Card mode="outlined" style={{ backgroundColor: palette.paper }}>
              <Card.Content style={styles.summary}>
                <Chip compact style={styles.chip}>
                  {t.status.replace('{status}', statusLabel)}
                </Chip>
                <Text style={styles.bold}>{retirementNo}</Text>
                <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                  {t.retirementDate.replace('{date}', formattedDate)}
                </Text>
                <View style={styles.totals}>
                  <View style={styles.flex}>
                    <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                      {t.totalRetiredToDate}
                    </Text>
                    <Text style={[styles.total, { color: palette.info }]}>
                      {money(totalRetiredToDate)}
                    </Text>
                  </View>
                  <View style={styles.flex}>
                    <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                      {t.currentItemsTotal}
                    </Text>
                    <Text style={[styles.total, { color: palette.success }]}>
                      {money(totalAmount)}
                    </Text>
                  </View>
                </View>
              </Card.Content>
            </Card>

            {items.map((item, index) => {
              const isProductLine = item.line_type === 'PRODUCT';
              const errors = fieldErrors[index] || {};
              return (
                <Card
                  key={`${item.imprest_retirement_item_id}-${index}`}
                  mode="outlined"
                  style={{ backgroundColor: palette.paper }}
                >
                  <Card.Content style={styles.item}>
                    <Text variant="titleSmall">{`${index + 1}.`}</Text>
                    {isProductLine ? (
                      <>
                        <SelectInput
                          label={ti.product}
                          options={withCurrent(
                            products.map((p) => ({ value: String(p.id), label: p.name })),
                            item.product_id,
                            item.product?.item_name || item.product?.name
                          )}
                          value={item.product_id ? String(item.product_id) : ''}
                          error={errors.source}
                          onChange={(option) => {
                            const product = products.find((p) => String(p.id) === option.value);
                            handleItemChange(
                              index,
                              {
                                product_id: Number(product?.id || 0) || null,
                                product: product ?? null,
                                store_id: null,
                                store: null,
                                measurement_unit_id:
                                  Number(
                                    product?.primary_unit?.id ||
                                      product?.measurement_unit_id ||
                                      product?.measurement_unit?.id ||
                                      0
                                  ) || item.measurement_unit_id,
                              },
                              ['source', 'measurement_unit_id']
                            );
                          }}
                        />
                        <SelectInput
                          label={ti.store}
                          options={withCurrent(
                            stores.map((s) => ({ value: String(s.id), label: s.name })),
                            item.store_id,
                            item.store?.name
                          )}
                          value={item.store_id ? String(item.store_id) : ''}
                          error={errors.source}
                          onChange={(option) => {
                            const store = stores.find((s) => String(s.id) === option.value);
                            handleItemChange(
                              index,
                              { store_id: Number(option.value) || null, store: store ?? null },
                              ['source']
                            );
                          }}
                        />
                      </>
                    ) : (
                      <SelectInput
                        label={t.itemLedger}
                        options={withCurrent(
                          ledgers.map((l) => ({ value: String(l.id), label: l.name })),
                          item.ledger_id,
                          item.ledger?.name
                        )}
                        value={item.ledger_id ? String(item.ledger_id) : ''}
                        error={errors.source}
                        onChange={(option) => {
                          const ledger = ledgers.find((l) => String(l.id) === option.value);
                          handleItemChange(
                            index,
                            {
                              ledger_id: Number(option.value) || null,
                              ledger: ledger ? { id: ledger.id, name: ledger.name } : null,
                            },
                            ['source']
                          );
                        }}
                      />
                    )}
                    <SelectInput
                      label={ti.unit}
                      options={units.map((unit) => ({ value: String(unit.id), label: unit.name }))}
                      value={item.measurement_unit_id ? String(item.measurement_unit_id) : ''}
                      error={errors.measurement_unit_id}
                      onChange={(option) =>
                        handleItemChange(
                          index,
                          { measurement_unit_id: Number(option.value) || null },
                          ['measurement_unit_id']
                        )
                      }
                    />
                    <View style={styles.row}>
                      <View style={styles.flex}>
                        <NumberInput
                          label={ti.quantity}
                          value={item.quantity}
                          error={errors.quantity}
                          onChange={(quantity) =>
                            handleItemChange(index, { quantity: quantity ?? 0 }, ['quantity'])
                          }
                        />
                      </View>
                      <View style={styles.flex}>
                        <NumberInput
                          label={ti.rate}
                          value={item.rate}
                          error={errors.rate}
                          onChange={(rate) =>
                            handleItemChange(index, { rate: rate ?? 0 }, ['rate'])
                          }
                        />
                      </View>
                    </View>
                    <TextInput
                      mode="outlined"
                      label={ti.amount}
                      disabled
                      value={formatAmount((Number(item.quantity) || 0) * (Number(item.rate) || 0))}
                    />
                    <TextInput
                      mode="outlined"
                      label={ti.description}
                      multiline
                      numberOfLines={2}
                      value={item.description}
                      onChangeText={(description) => handleItemChange(index, { description })}
                    />
                  </Card.Content>
                </Card>
              );
            })}

            <TextInput
              mode="outlined"
              label={t.remarks}
              multiline
              numberOfLines={2}
              value={remarks}
              onChangeText={handleRemarksChange}
            />
            {clientError ? (
              <HelperText type="error" visible style={styles.error}>
                {clientError}
              </HelperText>
            ) : null}

            <Text style={styles.bold}>{t.supportingDocuments}</Text>
            <Button
              mode="outlined"
              icon="paperclip"
              style={styles.start}
              onPress={() => setDocumentsOpen(true)}
            >
              {t.supportingDocuments}
            </Button>
          </KeyboardAwareScrollView>

          <View style={[styles.footer, { borderColor: palette.divider }]}>
            <Button onPress={onDismiss} disabled={busy}>
              {t.close}
            </Button>
            <Button
              mode="outlined"
              textColor={palette.error}
              loading={busy}
              disabled={busy}
              onPress={() => run('rejected')}
            >
              {t.reject}
            </Button>
            <Button
              mode="outlined"
              textColor={palette.warning}
              loading={busy}
              disabled={busy}
              onPress={() => run('on hold')}
            >
              {t.onHold}
            </Button>
            <Button
              mode="contained"
              buttonColor={palette.success}
              loading={busy}
              disabled={busy}
              onPress={() => run('approved')}
            >
              {t.approve}
            </Button>
          </View>
        </SafeAreaView>

        <AttachmentForm
          visible={documentsOpen}
          onDismiss={() => setDocumentsOpen(false)}
          readOnly
          attachmentable_id={retirement.id}
          attachmentable_type="imprest_retirement"
          attachment_name={dictionary.retirements.attachmentName}
          attachment_sourceNo={
            retirement.imprest_approval?.requisition?.requisitionNo || retirement.retirementNo || ''
          }
        />
      </Modal>
    </Portal>
  );
}

function withCurrent(
  options: { value: string; label: string }[],
  id: number | null,
  name?: string
) {
  if (!id || options.some((option) => option.value === String(id))) return options;
  return [{ value: String(id), label: name || `#${id}` }, ...options];
}

const styles = StyleSheet.create({
  modal: { flex: 1, margin: 0 },
  flex: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  summary: { gap: 6 },
  chip: { alignSelf: 'flex-start' },
  bold: { fontFamily: fonts.semiBold },
  totals: { flexDirection: 'row', gap: 12, marginTop: 6 },
  total: { fontFamily: fonts.bold, fontSize: 18 },
  item: { gap: 10 },
  row: { flexDirection: 'row', gap: 8 },
  error: { paddingHorizontal: 0 },
  start: { alignSelf: 'flex-start' },
  footer: {
    borderTopWidth: 1,
    padding: 12,
    gap: 8,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
  },
});
