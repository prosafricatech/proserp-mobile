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
  IconButton,
  Modal,
  Portal,
  SegmentedButtons,
  Snackbar,
  Text,
  TextInput,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getErrorMessage } from '../../../api/client';
import { extractLedgers, ledgersApi } from '../../../api/modules/accounts/ledgers/services';
import { measurementUnitsApi } from '../../../api/modules/masters/measurementUnits/services';
import type {
  ApprovedRequisition,
  ApprovedRequisitionDetails,
} from '../../../api/modules/processApproval/approvedRequisitions/services';
import {
  requisitionsApi,
  type ProductOption,
} from '../../../api/modules/processApproval/requisitions/services';
import {
  retirementsApi,
  type Retirement,
  type RetirementItem,
} from '../../../api/modules/processApproval/retirements/services';
import { useAuth } from '../../../auth/AuthProvider';
import DateTimeInput from '../../../components/form/DateTimeInput';
import NumberInput from '../../../components/form/NumberInput';
import { SelectInput } from '../../../components/form/SelectField';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { formatAmount, unitAllowsFractional } from '../requisitions/form/itemMath';
import { retirementCurrency } from './retirementFormat';

const t = dictionary.retirements.form;
const ti = dictionary.retirements.item;

type LineType = 'EXPENSE' | 'PRODUCT';

type FormItem = {
  id?: number;
  imprest_retirement_item_id?: number;
  line_type: LineType;
  ledger_id: number | null;
  product_id: number | null;
  store_id: number | null;
  measurement_unit_id: number | null;
  quantity: number | null;
  rate: number | null;
  description: string;
  ledger?: { id?: number; name?: string } | null;
  product?: RetirementItem['product'];
};

const EMPTY_ITEM: FormItem = {
  line_type: 'EXPENSE',
  ledger_id: null,
  product_id: null,
  store_id: null,
  measurement_unit_id: null,
  quantity: null,
  rate: null,
  description: '',
};

const finite = (value: unknown) => (Number.isFinite(Number(value)) ? Number(value) : 0);
const lineAmount = (item: FormItem) => finite(item.quantity) * finite(item.rate);

// Existing retirement lines → editable rows (web's items initializer).
const initialItems = (
  retirement: Retirement | null,
  approvedDetails?: ApprovedRequisitionDetails
): FormItem[] => {
  if (retirement) {
    const source = retirement.items ?? [];
    if (!source.length) return [{ ...EMPTY_ITEM }];
    return source.map((item) => ({
      id: item.id,
      imprest_retirement_item_id:
        Number(item.imprest_retirement_item_id || item.id || 0) || undefined,
      line_type: item.product_id || item.product?.id || item.product ? 'PRODUCT' : 'EXPENSE',
      ledger_id: Number(item.ledger_id || item.ledger?.id) || null,
      product_id: Number(item.product_id || item.product?.id) || null,
      store_id: Number(item.store_id || item.store?.id) || null,
      measurement_unit_id: Number(item.measurement_unit_id || item.measurement_unit?.id) || null,
      quantity: Number.isFinite(Number(item.quantity)) ? Number(item.quantity) : 1,
      rate: Number.isFinite(Number(item.rate)) ? Number(item.rate) : 0,
      description: item.description || item.remarks || '',
      ledger: item.ledger,
      product: item.product,
    }));
  }

  // A new retirement starts from the approved lines fulfilled through the imprest.
  const imprestItems = (approvedDetails?.items ?? []).filter(
    (item) =>
      item.fulfillment_type?.toUpperCase() === 'IMPREST' ||
      approvedDetails?.process_type?.toUpperCase() === 'IMPREST'
  );
  if (!imprestItems.length) return [{ ...EMPTY_ITEM }];
  return imprestItems.map((item) => {
    const hasProduct = !!(item.product_id || item.product?.id || item.product);
    return {
      line_type: hasProduct ? 'PRODUCT' : 'EXPENSE',
      ledger_id: Number(item.ledger?.id) || null,
      product_id: hasProduct ? Number(item.product_id || item.product?.id) : null,
      store_id: hasProduct ? Number(item.store_id || item.store?.id) || null : null,
      measurement_unit_id: Number(item.measurement_unit?.id) || null,
      quantity: Number.isFinite(Number(item.quantity)) ? Number(item.quantity) : 1,
      rate: Number.isFinite(Number(item.rate)) ? Number(item.rate) : 0,
      description: item.remarks || '',
      ledger: item.ledger ? { id: item.ledger.id, name: item.ledger.name } : null,
      product: hasProduct ? (item.product ?? { id: item.product_id }) : null,
    };
  });
};

type Props = {
  // null = a new retirement (ImprestRetirementActionTail, startNew).
  retirement: Retirement | null;
  approvedRequisition?: ApprovedRequisition;
  approvedDetails?: ApprovedRequisitionDetails;
  onDismiss: () => void;
  onNotice: (message: string) => void;
};

// Port of live-repo imprestRetirement/form/ImprestRetirementForm.tsx: a new retirement from
// an approved imprest, or editing a draft.
export default function RetirementForm({
  retirement,
  approvedRequisition,
  approvedDetails,
  onDismiss,
  onNotice,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();

  const [retirementId, setRetirementId] = useState<number | null>(retirement?.id ?? null);
  const [ledgerId, setLedgerId] = useState<number | null>(
    Number(
      retirement?.ledger_id ||
        retirement?.ledger?.id ||
        approvedDetails?.imprest_ledger?.id ||
        approvedDetails?.ledger_id
    ) || null
  );
  const [retirementDate, setRetirementDate] = useState<string | null>(
    retirement?.retirement_date
      ? dayjs(retirement.retirement_date).toISOString()
      : dayjs().toISOString()
  );
  const [remarks, setRemarks] = useState(retirement?.remarks || '');
  const [items, setItems] = useState<FormItem[]>(() => initialItems(retirement, approvedDetails));
  const [clientError, setClientError] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const statusLabel = retirement?.status_label || retirement?.status || 'Draft';

  // ---------- options ----------
  const optionsKey = (name: string) => ['processApproval', organizationId, 'formOptions', name];
  const myLedgersQuery = useQuery({
    queryKey: optionsKey('myLedgers'),
    queryFn: ledgersApi.myLedgers,
  });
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

  const myImprestLedgers = useMemo(
    () =>
      (myLedgersQuery.data ?? [])
        .filter((entry) => String(entry?.type || '').toLowerCase() === 'imprest')
        .map((entry) => ({
          id: Number(entry?.ledger_id || entry?.ledger?.id),
          name: entry?.ledger?.name || t.ledgerNo.replace('{id}', String(entry?.ledger_id)),
          balance: entry?.ledger?.balance,
        }))
        .filter((entry) => Number.isFinite(entry.id)),
    [myLedgersQuery.data]
  );
  // ProductSelect excludeIds={nonInventoryIds}: only inventory products.
  const products = useMemo(
    () => (productsQuery.data ?? []).filter((product) => product.type === 'Inventory'),
    [productsQuery.data]
  );
  const ledgers = useMemo(
    () => extractLedgers(ledgerGroupsQuery.data, {}),
    [ledgerGroupsQuery.data]
  );
  const units = unitsQuery.data ?? [];
  const stores = storesQuery.data ?? [];

  // Web fills an empty ledger with the user's first imprest ledger (an effect there).
  const effectiveLedgerId = ledgerId ?? myImprestLedgers[0]?.id ?? null;

  // ---------- totals and balances ----------
  const totalAmount = items.reduce((sum, item) => sum + lineAmount(item), 0);
  // WEB-QUIRK: opened from Retirements (no approved requisition), the approved amount shows 0
  // and the reference requisition is empty.
  const ceilingAmount = Number(approvedDetails?.amount || approvedRequisition?.amount || 0);
  const referenceRequisitionNo = approvedRequisition?.requisition?.requisitionNo || '';
  const rawCode = String(
    (retirement ? retirementCurrency(retirement) : null) ||
      approvedRequisition?.requisition?.currency?.code ||
      ''
  )
    .trim()
    .toUpperCase();
  const currencyCode = /^[A-Z]{3}$/.test(rawCode) ? rawCode : null;
  const formatMoney = (value: number) => {
    const safeValue = Number.isFinite(value) ? value : 0;
    return currencyCode
      ? safeValue.toLocaleString('en-US', { style: 'currency', currency: currencyCode })
      : formatAmount(safeValue);
  };

  // DR is the available side; going below zero shows the remainder as CR (over-retirement).
  const selectedLedger = myImprestLedgers.find((option) => option.id === effectiveLedgerId);
  const balance = selectedLedger?.balance;
  const currentSigned =
    balance == null ? null : balance.side === 'CR' ? -balance.amount : balance.amount;
  const afterSigned = currentSigned === null ? null : currentSigned - totalAmount;
  const signedDisplay = (value: number) =>
    `${formatMoney(Math.abs(value))} ${value < 0 ? 'CR' : 'DR'}`;
  const balanceText = (value: { amount: number; side: string }) =>
    `${formatAmount(value.amount)} ${value.side}`;

  const statusRaw = statusLabel.toLowerCase();
  const canSubmitForApproval =
    statusRaw === 'draft' || statusRaw === 'suspended' || statusRaw.includes('reject');
  const requisitionApprovalId =
    retirement?.requisition_approval_id ||
    retirement?.imprest_approval?.id ||
    approvedDetails?.id ||
    approvedRequisition?.id ||
    null;
  const paidThroughLabel =
    selectedLedger?.name ||
    retirement?.ledger?.name ||
    (effectiveLedgerId ? t.ledgerNo.replace('{id}', String(effectiveLedgerId)) : '-');
  const displayNo = retirement?.retirementNo || (retirementId ? `#${retirementId}` : '');

  // ---------- mutations ----------
  const invalidate = () => {
    void queryClient.invalidateQueries({
      queryKey: ['processApproval', organizationId, 'retirements'],
    });
    void queryClient.invalidateQueries({
      queryKey: ['processApproval', organizationId, 'retirement'],
    });
    void queryClient.invalidateQueries({
      queryKey: ['processApproval', organizationId, 'approvalRetirements'],
    });
  };

  // The backend may answer with only a message ("… IR/123 …"); then find the new draft by number.
  const resolveCreatedId = async (response: Awaited<ReturnType<typeof retirementsApi.add>>) => {
    const directId = Number(
      response?.id ||
        response?.data?.id ||
        response?.retirement?.id ||
        response?.data?.retirement?.id ||
        response?.imprest_retirement?.id ||
        0
    );
    if (directId) return directId;
    const match = String(response?.message || '').match(/IR\/\d+/i);
    if (!match?.[0] || !requisitionApprovalId) return null;
    const list = await retirementsApi.forApproval(Number(requisitionApprovalId));
    const found = list.find(
      (entry) => String(entry?.retirementNo || '').toUpperCase() === match[0].toUpperCase()
    );
    return Number(found?.id || 0) || null;
  };

  const addMutation = useMutation({
    mutationFn: retirementsApi.add,
    onSuccess: async (response) => {
      setNotice(response?.message || t.draftCreated);
      invalidate();
      const createdId = await resolveCreatedId(response);
      if (createdId) setRetirementId(createdId);
    },
    onError: (error) => setNotice(getErrorMessage(error)),
  });

  const updateMutation = useMutation({
    mutationFn: retirementsApi.update,
    onSuccess: (response) => {
      setNotice(response?.message || t.draftUpdated);
      invalidate();
    },
    onError: (error) => setNotice(getErrorMessage(error)),
  });

  const submitMutation = useMutation({
    mutationFn: retirementsApi.submit,
    onSuccess: (response) => {
      invalidate();
      onNotice(response?.message || t.submittedForApproval);
      onDismiss();
    },
    onError: (error) => setNotice(getErrorMessage(error)),
  });

  // ---------- items ----------
  const updateItem = (index: number, patch: Partial<FormItem>) =>
    setItems((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  const removeItem = (index: number) => setItems((prev) => prev.filter((_, i) => i !== index));
  const appendItem = () => setItems((prev) => [...prev, { ...EMPTY_ITEM }]);

  const validateBeforeSave = () => {
    const fail = (message: string) => {
      setClientError(message);
      return false;
    };
    if (!requisitionApprovalId) return fail(t.approvalRefMissing);
    if (!effectiveLedgerId) return fail(t.ledgerRequired);
    if (!retirementDate) return fail(t.dateRequired);
    if (items.length < 1) return fail(t.itemRequired);

    const hasInvalidItem = items.some((item) => {
      const quantity = Number(item.quantity);
      const rate = Number(item.rate);
      const hasInvalidSource =
        item.line_type === 'PRODUCT' ? !item.product_id || !item.store_id : !item.ledger_id;
      return (
        hasInvalidSource ||
        !item.measurement_unit_id ||
        !Number.isFinite(quantity) ||
        quantity <= 0 ||
        !Number.isFinite(rate) ||
        rate <= 0
      );
    });
    if (hasInvalidItem) return fail(t.itemInvalid);

    const fractionalNotAllowed = items.some((item) => {
      const quantity = Number(item.quantity);
      if (
        item.line_type !== 'PRODUCT' ||
        !Number.isFinite(quantity) ||
        Number.isInteger(quantity)
      ) {
        return false;
      }
      return !unitAllowsFractional(item.product as ProductOption, item.measurement_unit_id);
    });
    if (fractionalNotAllowed) return fail(t.wholeUnits);

    setClientError(null);
    return true;
  };

  const buildPayload = () => ({
    requisition_approval_id: requisitionApprovalId,
    ledger_id: effectiveLedgerId,
    retirement_date: retirementDate ? dayjs(retirementDate).format('YYYY-MM-DD') : null,
    remarks,
    items: items.map((item) => ({
      line_type: item.line_type,
      ledger_id: item.ledger_id,
      product_id: item.product_id || null,
      store_id: item.store_id || null,
      measurement_unit_id: item.measurement_unit_id,
      quantity: finite(item.quantity),
      rate: finite(item.rate),
      description: item.description || '',
    })),
  });

  const handleSave = () => {
    if (!validateBeforeSave()) return;
    if (retirementId) updateMutation.mutate({ ...buildPayload(), id: retirementId });
    else addMutation.mutate(buildPayload());
  };

  // WEB-QUIRK: a saved draft is submitted as last saved; unsaved edits are not sent first.
  const handleSubmit = async () => {
    if (retirementId) {
      submitMutation.mutate(retirementId);
      return;
    }
    if (!validateBeforeSave()) return;
    try {
      const response = await addMutation.mutateAsync(buildPayload());
      const createdId = await resolveCreatedId(response);
      if (!createdId) {
        setNotice(t.resolveIdFailed);
        return;
      }
      submitMutation.mutate(createdId);
    } catch {
      // addMutation.onError already showed the message.
    }
  };

  const busy = addMutation.isPending || updateMutation.isPending || submitMutation.isPending;

  return (
    <Portal>
      <Modal
        visible
        onDismiss={onDismiss}
        contentContainerStyle={[styles.modal, { backgroundColor: palette.background }]}
      >
        <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
          <Appbar.Header statusBarHeight={0} style={{ backgroundColor: palette.paper }}>
            <Appbar.Content
              title={retirementId ? t.titleUpdate.replace('{no}', displayNo) : t.title}
            />
            <Appbar.Action icon="close" accessibilityLabel={t.cancel} onPress={onDismiss} />
          </Appbar.Header>

          <KeyboardAwareScrollView
            style={styles.flex}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            bottomOffset={24}
          >
            <Chip compact style={styles.status}>
              {t.status.replace('{status}', statusLabel)}
            </Chip>

            <View style={styles.tiles}>
              <Tile
                label={t.approvedAmount}
                value={formatMoney(ceilingAmount)}
                color={palette.success}
              />
              <Tile
                label={t.totalItemsAmount}
                value={formatMoney(totalAmount)}
                color={palette.info}
              />
              {currentSigned !== null ? (
                <Tile
                  label={t.currentBalance}
                  value={signedDisplay(currentSigned)}
                  color={palette.secondary}
                />
              ) : null}
              {afterSigned !== null ? (
                <Tile
                  label={t.balanceAfterRetirement}
                  value={signedDisplay(afterSigned)}
                  color={afterSigned < 0 ? palette.error : palette.success}
                  emphasize={afterSigned < 0}
                />
              ) : null}
            </View>

            <View>
              <SelectInput
                label={t.imprestLedger}
                options={myImprestLedgers.map((ledger) => ({
                  value: String(ledger.id),
                  label: ledger.name,
                  description: ledger.balance
                    ? t.balance.replace('{balance}', balanceText(ledger.balance))
                    : undefined,
                }))}
                value={effectiveLedgerId ? String(effectiveLedgerId) : ''}
                onChange={(option) => setLedgerId(Number(option.value) || null)}
              />
              {balance ? (
                <HelperText type="info">
                  {t.currentBalanceValue.replace('{balance}', balanceText(balance))}
                </HelperText>
              ) : null}
            </View>
            <DateTimeInput
              label={t.retirementDate}
              value={retirementDate}
              onChange={setRetirementDate}
            />
            <TextInput
              mode="outlined"
              label={t.referenceRequisition}
              value={referenceRequisitionNo}
              disabled
            />
            <TextInput
              mode="outlined"
              label={t.remarks}
              value={remarks}
              onChangeText={setRemarks}
              multiline
              numberOfLines={2}
            />

            {items.map((item, index) => {
              const isProductLine = item.line_type === 'PRODUCT';
              return (
                <Card
                  key={`${item.id || 'new'}-${index}`}
                  mode="outlined"
                  style={{ backgroundColor: palette.paper }}
                >
                  <Card.Content style={styles.item}>
                    <View style={styles.itemHeader}>
                      <Text variant="titleSmall">{`${index + 1}.`}</Text>
                      {items.length > 1 ? (
                        <IconButton
                          icon="close-box"
                          iconColor={palette.error}
                          size={20}
                          accessibilityLabel={t.removeItem}
                          onPress={() => removeItem(index)}
                        />
                      ) : null}
                    </View>

                    <Text style={[styles.label, { color: palette.textSecondary }]}>
                      {ti.lineType}
                    </Text>
                    <SegmentedButtons
                      value={item.line_type}
                      onValueChange={(value) => {
                        const lineType: LineType = value === 'PRODUCT' ? 'PRODUCT' : 'EXPENSE';
                        updateItem(index, {
                          line_type: lineType,
                          ledger_id: lineType === 'EXPENSE' ? item.ledger_id : null,
                          product_id: lineType === 'PRODUCT' ? item.product_id : null,
                          store_id: lineType === 'PRODUCT' ? item.store_id : null,
                        });
                      }}
                      buttons={[
                        { value: 'EXPENSE', label: ti.expense },
                        { value: 'PRODUCT', label: ti.productType },
                      ]}
                    />

                    {isProductLine ? (
                      <>
                        <SelectInput
                          label={ti.product}
                          options={withCurrent(
                            products.map((product) => ({
                              value: String(product.id),
                              label: product.name,
                            })),
                            item.product_id,
                            item.product?.item_name || item.product?.name
                          )}
                          value={item.product_id ? String(item.product_id) : ''}
                          onChange={(option) => {
                            const product = products.find((p) => String(p.id) === option.value);
                            updateItem(index, {
                              product_id: Number(product?.id || 0) || null,
                              product: product ?? null,
                              store_id: null,
                              measurement_unit_id:
                                Number(
                                  product?.primary_unit?.id ||
                                    product?.measurement_unit_id ||
                                    product?.measurement_unit?.id ||
                                    0
                                ) || item.measurement_unit_id,
                            });
                          }}
                        />
                        <SelectInput
                          label={ti.store}
                          options={stores.map((store) => ({
                            value: String(store.id),
                            label: store.name,
                          }))}
                          value={item.store_id ? String(item.store_id) : ''}
                          onChange={(option) =>
                            updateItem(index, { store_id: Number(option.value) || null })
                          }
                        />
                      </>
                    ) : (
                      <SelectInput
                        label={ti.itemLedgerPaidVia.replace('{ledger}', String(paidThroughLabel))}
                        options={withCurrent(
                          ledgers.map((ledger) => ({
                            value: String(ledger.id),
                            label: ledger.name,
                          })),
                          item.ledger_id,
                          item.ledger?.name
                        )}
                        value={item.ledger_id ? String(item.ledger_id) : ''}
                        onChange={(option) => {
                          const ledger = ledgers.find((l) => String(l.id) === option.value);
                          updateItem(index, {
                            ledger_id: Number(option.value) || null,
                            ledger: ledger ? { id: ledger.id, name: ledger.name } : null,
                          });
                        }}
                      />
                    )}

                    <SelectInput
                      label={ti.unit}
                      options={units.map((unit) => ({ value: String(unit.id), label: unit.name }))}
                      value={item.measurement_unit_id ? String(item.measurement_unit_id) : ''}
                      onChange={(option) =>
                        updateItem(index, { measurement_unit_id: Number(option.value) || null })
                      }
                    />
                    <View style={styles.row}>
                      <View style={styles.flex}>
                        <NumberInput
                          label={ti.quantity}
                          value={item.quantity ?? 0}
                          onChange={(quantity) => updateItem(index, { quantity: quantity ?? 0 })}
                        />
                      </View>
                      <View style={styles.flex}>
                        <NumberInput
                          label={ti.rate}
                          value={item.rate ?? 0}
                          onChange={(rate) => updateItem(index, { rate: rate ?? 0 })}
                        />
                      </View>
                    </View>
                    <TextInput
                      mode="outlined"
                      label={ti.amount}
                      value={formatAmount(lineAmount(item))}
                      disabled
                    />
                    <TextInput
                      mode="outlined"
                      label={ti.description}
                      value={item.description}
                      onChangeText={(description) => updateItem(index, { description })}
                      multiline
                      numberOfLines={2}
                    />
                  </Card.Content>
                </Card>
              );
            })}

            <Button mode="outlined" icon="plus" style={styles.addItem} onPress={appendItem}>
              {t.addItem}
            </Button>

            {clientError ? (
              <HelperText type="error" visible style={styles.error}>
                {clientError}
              </HelperText>
            ) : null}
          </KeyboardAwareScrollView>

          <View style={[styles.footer, { borderColor: palette.divider }]}>
            <Button onPress={onDismiss} disabled={busy}>
              {t.cancel}
            </Button>
            <Button
              mode="contained"
              onPress={handleSave}
              loading={addMutation.isPending || updateMutation.isPending}
              disabled={busy}
            >
              {retirementId ? t.update : t.saveDraft}
            </Button>
            {canSubmitForApproval ? (
              <Button
                mode="contained"
                buttonColor={palette.success}
                onPress={() => void handleSubmit()}
                loading={submitMutation.isPending}
                disabled={busy}
              >
                {t.submit}
              </Button>
            ) : null}
          </View>
        </SafeAreaView>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={3000}>
          {notice}
        </Snackbar>
      </Modal>
    </Portal>
  );
}

// Web selectors show the saved line's name even before (or without) the options list.
function withCurrent(
  options: { value: string; label: string }[],
  id: number | null,
  name?: string
) {
  if (!id || options.some((option) => option.value === String(id))) return options;
  return [{ value: String(id), label: name || `#${id}` }, ...options];
}

function Tile({
  label,
  value,
  color,
  emphasize = false,
}: {
  label: string;
  value: string;
  color: string;
  emphasize?: boolean;
}) {
  return (
    <View style={[styles.tile, { borderColor: color }]}>
      <Text variant="bodySmall">{label}</Text>
      <Text style={[styles.tileValue, emphasize ? { color } : null]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  modal: { flex: 1, margin: 0 },
  flex: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  status: { alignSelf: 'flex-start' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { flexGrow: 1, flexBasis: '45%', borderWidth: 1, borderRadius: 8, padding: 10, gap: 2 },
  tileValue: { fontFamily: fonts.semiBold, fontSize: 16 },
  item: { gap: 10 },
  itemHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { fontFamily: fonts.semiBold, fontSize: 13 },
  row: { flexDirection: 'row', gap: 8 },
  addItem: { alignSelf: 'flex-end' },
  error: { paddingHorizontal: 0 },
  footer: {
    borderTopWidth: 1,
    padding: 12,
    gap: 8,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
  },
});
