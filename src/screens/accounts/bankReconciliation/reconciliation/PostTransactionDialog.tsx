import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Chip, Text } from 'react-native-paper';
import {
  bankReconciliationApi,
  type PostTransactionType,
  type StatementLine,
} from '../../../../api/modules/accounts/bankReconciliation/services';
import type { LedgerOption } from '../../../../api/modules/accounts/ledgers/services';
import { useAuth } from '../../../../auth/AuthProvider';
import FullScreenDialog from '../../../../components/common/FullScreenDialog';
import CostCenterMultiSelect, {
  type CostCenterOption,
} from '../../../../components/form/CostCenterMultiSelect';
import LedgerSelect from '../../../../components/form/LedgerSelect';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import {
  bankReconciliationKeys,
  responseMessage,
  transactionsKey,
} from '../bankReconciliationQueries';
import { formatAmount, formatDate } from './format';
import InlineAlert from '../../../../components/common/InlineAlert';
import LabeledInput from './LabeledInput';

const t = dictionary.accounts.forms.bankReconciliation.postTransaction;

type Props = {
  bankAccountId: number;
  line: StatementLine;
  onClose: () => void;
  // Web's success snackbar; the workspace shows it once this dialog has closed.
  onNotice: (message: string) => void;
};

// Port of live-repo accounts/bankReconciliation/reconciliation/PostTransactionDialog.tsx: posts the
// transaction a statement line is missing from the books (POST
// /accounts/bank-statement-lines/{id}/post-transaction) and matches the line to it.
export default function PostTransactionDialog({ bankAccountId, line, onClose, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();

  const isOutflow = line.amount < 0;

  // A type only ever shows up if the user is both allowed to create that transaction type at
  // all, and it's the right direction for this line (a Payment can't record money coming in, a
  // Receipt can't record money going out — Fund Transfer and Journal Voucher work either way).
  const availableTypes = useMemo(() => {
    if (!checkOrganizationPermission(PERMISSIONS.BANK_RECONCILIATION_CREATE)) return [];

    const candidates: {
      type: PostTransactionType;
      permissions: string[];
      allowedForDirection: boolean;
    }[] = [
      {
        type: 'payment',
        permissions: [PERMISSIONS.ACCOUNTS_TRANSACTIONS_CREATE, PERMISSIONS.PAYMENTS_CREATE],
        allowedForDirection: isOutflow,
      },
      {
        type: 'receipt',
        permissions: [PERMISSIONS.ACCOUNTS_TRANSACTIONS_CREATE, PERMISSIONS.RECEIPTS_CREATE],
        allowedForDirection: !isOutflow,
      },
      {
        type: 'fund_transfer',
        permissions: [PERMISSIONS.ACCOUNTS_TRANSACTIONS_CREATE, PERMISSIONS.FUND_TRANSFERS_CREATE],
        allowedForDirection: true,
      },
      {
        type: 'journal_voucher',
        permissions: [
          PERMISSIONS.ACCOUNTS_TRANSACTIONS_CREATE,
          PERMISSIONS.JOURNAL_VOUCHERS_CREATE,
        ],
        allowedForDirection: true,
      },
    ];

    return candidates
      .filter(
        (candidate) =>
          candidate.allowedForDirection && checkOrganizationPermission(candidate.permissions)
      )
      .map((candidate) => candidate.type);
  }, [checkOrganizationPermission, isOutflow]);

  const [type, setType] = useState<PostTransactionType | null>(availableTypes[0] ?? null);
  const [otherLedger, setOtherLedger] = useState<LedgerOption | null>(null);
  const [narration, setNarration] = useState(line.description || '');
  const [reference, setReference] = useState('');
  const [costCenters, setCostCenters] = useState<CostCenterOption[]>([]);
  const [notice, setNotice] = useState('');

  const effectiveType = type && availableTypes.includes(type) ? type : (availableTypes[0] ?? null);

  // ---- Post & match ----
  const postMutation = useMutation({
    mutationFn: () =>
      bankReconciliationApi.postTransaction(line.id, {
        type: effectiveType,
        other_ledger_id: otherLedger?.id,
        narration,
        reference: reference || undefined,
        cost_center_ids: costCenters.map((costCenter) => costCenter.id),
      }),
    onSuccess: (result) => {
      void queryClient.invalidateQueries({
        queryKey: bankReconciliationKeys.account(organizationId, bankAccountId),
      });
      // The new payment/receipt/transfer/journal shows in the Transactions list too.
      void queryClient.invalidateQueries({ queryKey: transactionsKey(organizationId) });
      onNotice(result.message || t.messages.success);
      onClose();
    },
    onError: (error) => setNotice(responseMessage(error, t.messages.failed)),
  });

  const canSubmit = !!effectiveType && !!otherLedger && !!narration.trim();

  const ledgerLabel =
    effectiveType === 'payment'
      ? t.labels.paidToExpense
      : effectiveType === 'receipt'
        ? t.labels.receivedFromIncome
        : t.labels.otherLedger;

  return (
    <FullScreenDialog
      title={t.title}
      closeLabel={t.buttons.cancel}
      onDismiss={onClose}
      dismissable={!postMutation.isPending}
      notice={notice}
      onNoticeDismiss={() => setNotice('')}
      footer={
        <>
          <Button onPress={onClose} disabled={postMutation.isPending}>
            {t.buttons.cancel}
          </Button>
          {availableTypes.length > 0 ? (
            <Button
              mode="contained"
              disabled={!canSubmit || postMutation.isPending}
              loading={postMutation.isPending}
              onPress={() => postMutation.mutate()}
            >
              {t.buttons.postAndMatch}
            </Button>
          ) : null}
        </>
      }
    >
      <View>
        <Text variant="bodyMedium" style={{ color: palette.textSecondary }}>
          {`${formatDate(line.line_date)} — ${line.description}`}
        </Text>
        <Text style={[styles.amount, { color: isOutflow ? palette.error : palette.success }]}>
          {formatAmount(Math.abs(line.amount))}
        </Text>
      </View>

      {availableTypes.length === 0 ? (
        <InlineAlert severity="warning">{t.alerts.noPermission}</InlineAlert>
      ) : (
        <>
          {/* Web ToggleButtonGroup (exclusive, never empty). */}
          <View style={styles.types}>
            {availableTypes.map((option) => (
              <Chip
                key={option}
                selected={effectiveType === option}
                showSelectedCheck={false}
                mode={effectiveType === option ? 'flat' : 'outlined'}
                accessibilityState={{ selected: effectiveType === option }}
                onPress={() => setType(option)}
              >
                {t.types[option]}
              </Chip>
            ))}
          </View>
          <CostCenterMultiSelect
            label={t.labels.costCenters}
            value={costCenters}
            onChange={setCostCenters}
          />
          <LedgerSelect
            label={ledgerLabel}
            value={otherLedger?.id}
            onChange={setOtherLedger}
            notAllowedLedgers={[]}
          />
          <LabeledInput label={t.labels.narration} value={narration} onChangeText={setNarration} />
          <LabeledInput label={t.labels.reference} value={reference} onChangeText={setReference} />
        </>
      )}
    </FullScreenDialog>
  );
}

const styles = StyleSheet.create({
  amount: { fontFamily: fonts.semiBold, fontSize: 20, marginTop: 2 },
  types: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
