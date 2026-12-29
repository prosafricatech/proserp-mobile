import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import {
  Appbar,
  Button,
  Card,
  HelperText,
  IconButton,
  Modal,
  Portal,
  Text,
  TextInput,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as yup from 'yup';
import { getErrorMessage } from '../../../../api/client';
import { extractLedgers, ledgersApi } from '../../../../api/modules/accounts/ledgers/services';
import {
  paymentsApi,
  type Payment,
} from '../../../../api/modules/accounts/transactions/payments/services';
import type {
  ApprovedRequisition,
  ApprovedRequisitionDetails,
} from '../../../../api/modules/processApproval/approvedRequisitions/services';
import { useAuth } from '../../../../auth/AuthProvider';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import NumberInput from '../../../../components/form/NumberInput';
import { SelectInput } from '../../../../components/form/SelectField';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { pendingApprovalCountsKey } from '../../pendingApprovals/usePendingApprovalCounts';

const t = dictionary.approvedRequisitions.payments;

// LedgerSelect allowedGroups of the "Pay From (Credit)" field.
const CREDIT_GROUPS = [
  'Current Assets',
  'Current Liabilities',
  'Cash and Cash Equivalents',
  'Banks',
  'Accounts Payable',
  'Accounts Receivable',
];

type FormItem = {
  id?: number;
  debit_ledger_id: number;
  ledger: { id: number; name: string };
  credit_ledger_id?: number | null;
  credit_ledger?: { id: number; name: string };
  debitLedgerName?: string;
  amount: number;
  unpaid_amount: number;
  description: string;
  requisition_approval_ledger_item_id?: number;
  fulfillment_type?: string;
};

type Values = {
  narration: string;
  credit_ledger_id: number;
  currency_id: number;
  exchange_rate: number;
  transactionDate: string;
  items: FormItem[];
};

const schema = yup.object({
  narration: yup.string().required(t.validation.narration),
  credit_ledger_id: yup
    .number()
    .typeError(t.validation.creditLedger)
    .required(t.validation.creditLedger)
    .positive(t.validation.creditLedger),
  currency_id: yup
    .number()
    .typeError(t.validation.currency)
    .required(t.validation.currency)
    .positive(t.validation.currency),
  exchange_rate: yup
    .number()
    .typeError(t.validation.exchangeRate)
    .required(t.validation.exchangeRate)
    .positive(t.validation.exchangeRate),
  transactionDate: yup.string().required(t.validation.paymentDate),
  items: yup.array().min(1, t.validation.atLeastOneItem).required(t.validation.atLeastOneItem),
});

type Props = {
  approvedRequisition?: ApprovedRequisition;
  // New payment: the approval's lines.
  approvedDetails?: ApprovedRequisitionDetails;
  // Editing: the payment and the approval it settles.
  payment?: Payment | null;
  prevApprovedDetails?: ApprovedRequisitionDetails;
  onDismiss: () => void;
  onNotice: (message: string) => void;
};

// Port of live-repo approvedPayment/form/ApprovedPaymentForm.tsx + ApprovedPaymentItemForm.tsx.
export default function ApprovedPaymentForm({
  approvedRequisition,
  approvedDetails,
  payment = null,
  prevApprovedDetails,
  onDismiss,
  onNotice,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();

  const resolved = approvedDetails || prevApprovedDetails || null;
  const isEditMode = !!payment;
  const isImprestPayment =
    approvedRequisition?.process_type === 'IMPREST' ||
    resolved?.process_type === 'IMPREST' ||
    approvedDetails?.process_type === 'MATERIAL';
  const isMaterialPayment = payment
    ? payment.items.some(
        (item) => (item as { fulfillment_type?: string }).fulfillment_type === 'PURCHASE'
      )
    : approvedRequisition?.process_type === 'MATERIAL' || resolved?.process_type === 'MATERIAL';
  const imprestLedger =
    approvedRequisition?.requisition?.imprest_ledger ||
    resolved?.imprest_ledger ||
    resolved?.requisition?.imprest_ledger ||
    null;
  const imprestLedgerName = imprestLedger?.name || '';
  const imprestLedgerBalance = resolved?.imprest_ledger_balance;

  // Imprest payments add the debit ledger name to a new line's description.
  const buildDescription = (raw: string | undefined, debitLedgerName?: string) => {
    const base = String(raw || '').trim();
    const debitLabel = String(debitLedgerName || '').trim();
    if (isEditMode || !isImprestPayment || !debitLabel) return base;
    if (base.toLowerCase().includes(debitLabel.toLowerCase())) return base;
    return base ? `${base} ${debitLabel}` : debitLabel;
  };

  const [items, setItems] = useState<FormItem[]>(() => {
    if (payment) {
      const previousItems = prevApprovedDetails?.items ?? resolved?.items ?? [];
      return payment.items.map((payItem, index) => {
        let prevItem = payItem.debit_ledger_id
          ? previousItems.find(
              (item) => Number(item.ledger?.id) === Number(payItem.debit_ledger_id)
            )
          : undefined;
        if (!prevItem && payItem.requisition_approval_ledger_item_id) {
          prevItem = previousItems.find(
            (item) => Number(item.id) === Number(payItem.requisition_approval_ledger_item_id)
          );
        }
        if (!prevItem && previousItems[index]) prevItem = previousItems[index];
        const unpaid = isMaterialPayment
          ? 0
          : prevItem
            ? Number(payItem.amount || 0) + Number(prevItem.unpaid_amount || 0)
            : 0;
        const forced = imprestLedger
          ? { id: Number(imprestLedger.id), name: String(imprestLedger.name || '') }
          : null;
        const ledgerName =
          payItem.debitLedgerName ||
          payItem.ledger?.name ||
          prevItem?.ledger?.name ||
          forced?.name ||
          '';
        const ledgerId = Number(
          payItem.debit_ledger_id || payItem.ledger?.id || prevItem?.ledger?.id || forced?.id || 0
        );
        const creditLedgerId = payItem.credit_ledger_id || payItem.credit_ledger?.id || null;
        return {
          id: payItem.id,
          debit_ledger_id: ledgerId,
          ledger: { id: ledgerId, name: ledgerName },
          credit_ledger_id: creditLedgerId,
          debitLedgerName: payItem.debitLedgerName,
          credit_ledger: creditLedgerId
            ? { id: Number(creditLedgerId), name: payItem.credit_ledger?.name || '' }
            : undefined,
          amount: Number(payItem.amount || 0),
          unpaid_amount: unpaid,
          description: buildDescription(payItem.description || payItem.remarks || '', ledgerName),
          requisition_approval_ledger_item_id:
            payItem.requisition_approval_ledger_item_id || prevItem?.id || undefined,
          fulfillment_type:
            prevItem?.fulfillment_type || (isImprestPayment ? 'IMPREST' : 'PURCHASE'),
        };
      });
    }
    if (approvedDetails) {
      return (approvedDetails.items ?? [])
        .filter((item) =>
          isMaterialPayment ? item.fulfillment_type === 'IMPREST' : Number(item.unpaid_amount) > 0
        )
        .map((item) => {
          const ledgerId = Number(item.ledger?.id || item.ledger_id || 0);
          const ledgerName = item.ledger?.name || item.ledger_name || '';
          const vatFactor = Number(item.vat_percentage || 0) * 0.01;
          const derived = isMaterialPayment
            ? Number(item.quantity || 0) * Number(item.rate || 0) * (1 + vatFactor)
            : Number(item.unpaid_amount || 0);
          const creditLedgerId = item.credit_ledger_id || item.credit_ledger?.id || null;
          return {
            debit_ledger_id: ledgerId,
            ledger: { id: ledgerId, name: ledgerName },
            credit_ledger_id: creditLedgerId,
            credit_ledger: creditLedgerId
              ? { id: Number(creditLedgerId), name: item.credit_ledger?.name || '' }
              : undefined,
            amount: derived,
            unpaid_amount: isMaterialPayment ? derived : Number(item.unpaid_amount || 0),
            description: buildDescription(item.description || item.remarks || '', ledgerName),
            requisition_approval_ledger_item_id: item.id,
            fulfillment_type: item.fulfillment_type || 'PURCHASE',
          };
        });
    }
    return [];
  });

  const [creditLedgerId, setCreditLedgerId] = useState<number>(payment?.credit_ledger_id || 0);
  const currencyId = payment ? payment.currency.id : (resolved?.currency?.id ?? 1);
  const currencyLabel = payment
    ? `${payment.currency.name ?? ''} (${payment.currency.code})`
    : resolved?.currency?.name || resolved?.currency?.code || '';
  const [exchangeRate, setExchangeRate] = useState<number | null>(
    payment ? (payment.exchange_rate ?? 1) : (resolved?.currency?.exchangeRate ?? 1)
  );
  const costCenters = approvedRequisition
    ? [approvedRequisition.requisition.cost_center].filter(Boolean)
    : payment?.cost_centers || [];
  const [transactionDate, setTransactionDate] = useState<string | null>(
    payment ? payment.transactionDate : dayjs().toISOString()
  );
  const [narration, setNarration] = useState(payment?.narration || '');
  // WEB-QUIRK: the reference field has no default, so editing starts empty.
  const [reference, setReference] = useState('');
  const [errors, setErrors] = useState<Partial<Record<keyof Values, string>>>({});
  const [serverError, setServerError] = useState<Record<string, string | string[]> | null>(null);

  // ---------- options ----------
  const ledgerGroupsQuery = useQuery({
    queryKey: ['processApproval', organizationId, 'formOptions', 'ledgerOptions'],
    queryFn: () => ledgersApi.options(),
  });
  const creditLedgers = useMemo(
    () => extractLedgers(ledgerGroupsQuery.data, { allowedGroups: CREDIT_GROUPS }),
    [ledgerGroupsQuery.data]
  );
  const creditOptions = creditLedgers.map((ledger) => ({
    value: String(ledger.id),
    label: ledger.name,
  }));
  if (
    payment?.credit_ledger_id &&
    !creditOptions.some((option) => option.value === String(payment.credit_ledger_id))
  ) {
    creditOptions.unshift({
      value: String(payment.credit_ledger_id),
      label: payment.creditLedgerName || `#${payment.credit_ledger_id}`,
    });
  }

  const minDate = checkOrganizationPermission(PERMISSIONS.ACCOUNTS_TRANSACTIONS_BACKDATE)
    ? authOrganization?.organization.recording_start_date
    : dayjs().startOf('day').toISOString();
  const maxDate = checkOrganizationPermission(PERMISSIONS.ACCOUNTS_TRANSACTIONS_POSTDATE)
    ? dayjs().add(10, 'year').endOf('year').toISOString()
    : dayjs().endOf('day').toISOString();

  // ---------- mutation ----------
  const mutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      payment
        ? paymentsApi.update(payload as { id: number } & Record<string, unknown>)
        : paymentsApi.add(payload),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({
        queryKey: ['processApproval', organizationId, 'approvedRequisitions'],
      });
      void queryClient.invalidateQueries({
        queryKey: ['processApproval', organizationId, 'approvedPayments'],
      });
      void queryClient.invalidateQueries({ queryKey: pendingApprovalCountsKey(organizationId) });
      if (data?.message) onNotice(data.message);
      onDismiss();
    },
    onError: (error) => {
      if (isAxiosError(error) && error.response?.status === 400) {
        setServerError(
          (error.response.data as { validation_errors?: Record<string, string | string[]> })
            ?.validation_errors ?? null
        );
      }
      onNotice(getErrorMessage(error));
    },
  });

  // ---------- items ----------
  const clearServerError = (key: string) =>
    setServerError((current) => {
      if (!current?.[key]) return current;
      const next = { ...current };
      delete next[key];
      return Object.keys(next).length ? next : null;
    });
  const changeItem = (index: number, patch: Partial<FormItem>) => {
    setItems((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));
    Object.keys(patch).forEach((key) => clearServerError(`items.${index}.${key}`));
  };
  const removeItem = (index: number) => setItems((prev) => prev.filter((_, i) => i !== index));
  const fieldError = (index: number, field: string) => {
    const value = serverError?.[`items.${index}.${field}`];
    return Array.isArray(value) ? value[0] || '' : value || '';
  };
  const debitLabel = (item: FormItem) => {
    const source = imprestLedgerName.trim();
    const own = String(item.ledger?.name || '').trim();
    if (!isImprestPayment || !source) return own;
    if (!own || source === own) return source;
    return `${source} (${own})`;
  };

  const totalAmount = items.reduce(
    (sum, item) => sum + (Number.isFinite(Number(item.amount)) ? Number(item.amount) : 0),
    0
  );

  const submit = () => {
    const values: Values = {
      narration,
      credit_ledger_id: creditLedgerId,
      currency_id: currencyId,
      exchange_rate: exchangeRate ?? 0,
      transactionDate: transactionDate ?? '',
      items,
    };
    try {
      schema.validateSync(values, { abortEarly: false });
      setErrors({});
    } catch (error) {
      if (error instanceof yup.ValidationError) {
        const next: Partial<Record<keyof Values, string>> = {};
        error.inner.forEach((issue) => {
          const key = issue.path as keyof Values;
          if (key && !next[key]) next[key] = issue.message;
        });
        setErrors(next);
      }
      return;
    }
    const itemKey = isMaterialPayment
      ? 'requisition_approval_product_item_id'
      : 'requisition_approval_ledger_item_id';
    mutation.mutate({
      id: payment?.id,
      requisition_approval_id: approvedDetails?.id,
      credit_ledger_id: creditLedgerId,
      currency_id: currencyId,
      exchange_rate: exchangeRate,
      cost_centers: costCenters,
      transactionDate,
      narration,
      reference,
      items: items
        .filter((item) => isMaterialPayment || item.unpaid_amount > 0)
        .map((item) => ({
          debit_ledger_id: imprestLedger ? imprestLedger.id : item.debit_ledger_id,
          [itemKey]: item.requisition_approval_ledger_item_id,
          amount: Number.isFinite(Number(item.amount)) ? Number(item.amount) : 0,
          description: String(item.description || '').trim(),
          ...(item.credit_ledger_id ? { credit_ledger_id: item.credit_ledger_id } : {}),
        })),
    });
  };

  const title = payment
    ? isImprestPayment
      ? t.titleEditImprest
      : t.titleEdit
    : isImprestPayment
      ? t.titleNewImprest
      : t.titleNew;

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
            <Appbar.Action icon="close" accessibilityLabel={t.cancel} onPress={onDismiss} />
          </Appbar.Header>

          <KeyboardAwareScrollView
            style={styles.flex}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            bottomOffset={24}
          >
            <DateTimeInput
              label={t.paymentDate}
              value={transactionDate}
              minDate={minDate}
              maxDate={maxDate}
              error={errors.transactionDate}
              onChange={setTransactionDate}
            />
            <SelectInput
              label={t.payFromCredit}
              options={creditOptions}
              value={creditLedgerId ? String(creditLedgerId) : ''}
              error={errors.credit_ledger_id}
              onChange={(option) => setCreditLedgerId(Number(option.value) || 0)}
            />
            <View>
              <TextInput
                mode="outlined"
                label={t.reference}
                value={reference}
                onChangeText={(value) => {
                  setReference(value);
                  setServerError(null);
                }}
              />
              {serverError?.reference ? (
                <HelperText type="error">{String(serverError.reference)}</HelperText>
              ) : null}
            </View>
            <TextInput mode="outlined" label={t.currency} value={currencyLabel} disabled />
            {currencyId > 1 ? (
              <NumberInput
                label={t.exchangeRate}
                value={exchangeRate}
                error={errors.exchange_rate}
                onChange={setExchangeRate}
              />
            ) : null}
            <TextInput
              mode="outlined"
              label={t.costCenters}
              value={costCenters.map((center) => center?.name).join(', ')}
              disabled
            />

            {isImprestPayment && imprestLedger ? (
              <Card mode="outlined" style={{ backgroundColor: palette.paper }}>
                <Card.Content>
                  <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                    {t.imprestLedgerWithName.replace('{name}', imprestLedgerName)}
                  </Text>
                  <Text>
                    {imprestLedgerBalance
                      ? `${t.balance.replace(
                          '{balance}',
                          imprestLedgerBalance.amount.toLocaleString('en-US', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })
                        )} ${imprestLedgerBalance.side}`
                      : '-'}
                  </Text>
                </Card.Content>
              </Card>
            ) : null}

            {errors.items && items.length < 1 ? (
              <HelperText type="error" visible>
                {errors.items}
              </HelperText>
            ) : null}

            {items.map((item, index) => {
              const amountError =
                !isMaterialPayment && item.amount > item.unpaid_amount ? t.debitExceedsUnpaid : '';
              const hasCredit = item.credit_ledger_id || item.credit_ledger?.id;
              return (
                <Card
                  key={`${item.id || index}-${index}`}
                  mode="outlined"
                  style={{ backgroundColor: palette.paper }}
                >
                  <Card.Content style={styles.item}>
                    <View style={styles.itemHeader}>
                      <View style={styles.flex}>
                        <Text style={styles.bold} accessibilityHint={t.debitLedger}>
                          {`${index + 1}. ${debitLabel(item)}`}
                        </Text>
                        {hasCredit ? (
                          <Text
                            variant="bodySmall"
                            style={{ color: palette.textSecondary }}
                            accessibilityHint={t.creditLedger}
                          >
                            ({item.credit_ledger?.name || item.debitLedgerName})
                          </Text>
                        ) : null}
                      </View>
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
                    {!isMaterialPayment ? (
                      <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                        {`${t.unpaidAmount}: ${Number(item.unpaid_amount || 0).toLocaleString()}`}
                      </Text>
                    ) : null}
                    <NumberInput
                      label={t.amount}
                      value={item.amount}
                      error={fieldError(index, 'amount') || amountError}
                      onChange={(amount) => changeItem(index, { amount: amount ?? 0 })}
                    />
                    <TextInput
                      mode="outlined"
                      label={t.description}
                      value={item.description}
                      error={!!fieldError(index, 'description')}
                      onChangeText={(description) => changeItem(index, { description })}
                    />
                    {fieldError(index, 'description') ? (
                      <HelperText type="error">{fieldError(index, 'description')}</HelperText>
                    ) : null}
                  </Card.Content>
                </Card>
              );
            })}

            <Text style={styles.total} accessibilityHint={t.totalAmount}>
              {totalAmount.toLocaleString()}
            </Text>
            <View>
              <TextInput
                mode="outlined"
                label={t.narration}
                multiline
                numberOfLines={2}
                value={narration}
                error={!!errors.narration}
                onChangeText={setNarration}
              />
              {errors.narration ? <HelperText type="error">{errors.narration}</HelperText> : null}
            </View>
          </KeyboardAwareScrollView>

          <View style={[styles.footer, { borderColor: palette.divider }]}>
            <Button onPress={onDismiss} disabled={mutation.isPending}>
              {t.cancel}
            </Button>
            {items.length > 0 ? (
              <Button
                mode="contained"
                onPress={submit}
                loading={mutation.isPending}
                disabled={mutation.isPending}
              >
                {t.submit}
              </Button>
            ) : null}
          </View>
        </SafeAreaView>
      </Modal>
    </Portal>
  );
}

const styles = StyleSheet.create({
  modal: { flex: 1, margin: 0 },
  flex: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  item: { gap: 8 },
  itemHeader: { flexDirection: 'row', alignItems: 'flex-start' },
  bold: { fontFamily: fonts.semiBold },
  total: { fontFamily: fonts.bold, fontSize: 22, textAlign: 'right' },
  footer: {
    borderTopWidth: 1,
    padding: 12,
    gap: 8,
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
});
