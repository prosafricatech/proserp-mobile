import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Chip, IconButton, Menu, Text } from 'react-native-paper';
import {
  bankReconciliationApi,
  type UnmatchedBookEntry,
  type UnmatchedLineItem,
} from '../../../../api/modules/accounts/bankReconciliation/services';
import { useAuth } from '../../../../auth/AuthProvider';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import RecurringTag from '../../recurringTransactions/RecurringTag';
import {
  bankReconciliationKeys,
  responseMessage,
  transactionsKey,
} from '../bankReconciliationQueries';
import CancelTransactionDialog from './CancelTransactionDialog';
import { formatAmount, formatDate } from './format';
import { descriptionIncludesVoucher } from './journalDisplay';
import MatchPicker from './MatchPicker';
import { quickActionsFor } from './transactionQuickActions';

const t = dictionary.accountsExtra.bankReconciliation;
const typeLabels = dictionary.accounts.forms.bankReconciliation.postTransaction.types;
const tips = dictionary.tooltips;

type Props = {
  bankAccountId: number;
  journal: UnmatchedBookEntry;
  allUnmatchedLines: UnmatchedLineItem[];
  bankAccountLedgerId?: number;
  existingMatches: UnmatchedBookEntry['existing_matches'];
  remainingAmount: number;
  tolerance?: number;
  // The statement is completed: matching and marking outstanding are switched off until it is
  // reopened.
  locked?: boolean;
  // Web's snackbars (the workspace shows them).
  onNotice: (message: string) => void;
};

const lineLabel = (option: UnmatchedLineItem) =>
  `${formatDate(option.line.line_date)} — ${option.line.description} — ${formatAmount(
    option.remaining_amount
  )}`;
const lineKey = (option: UnmatchedLineItem) => option.line.id;

// Port of live-repo accounts/bankReconciliation/reconciliation/UnmatchedJournalRow.tsx: one book
// entry not yet matched, with the statement lines it can be matched to and its row actions.
export default function UnmatchedJournalRow({
  bankAccountId,
  journal,
  allUnmatchedLines,
  bankAccountLedgerId,
  existingMatches,
  remainingAmount,
  tolerance = 0.01,
  locked = false,
  onNotice,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();

  // Mirror of the direction filter in UnmatchedLineRow: a receipt (money in) can only be
  // combined with incoming lines, a payment (money out) only with outgoing ones.
  const isJournalInflow =
    bankAccountLedgerId != null && journal.debit_ledger_id === bankAccountLedgerId;
  const directionFilteredLines = bankAccountLedgerId
    ? allUnmatchedLines.filter((option) =>
        isJournalInflow ? option.line.amount > 0 : option.line.amount < 0
      )
    : allUnmatchedLines;

  const [selectedLines, setSelectedLines] = useState<UnmatchedLineItem[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [cancelError, setCancelError] = useState('');
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const invalidate = () =>
    void queryClient.invalidateQueries({
      queryKey: bankReconciliationKeys.account(organizationId, bankAccountId),
    });

  const quickActions = quickActionsFor(journal.journalable_type);
  const typeLabel = quickActions ? typeLabels[quickActions.type] : '';
  const canMarkOutstanding = checkOrganizationPermission(PERMISSIONS.BANK_RECONCILIATION_EDIT);
  const canCancel = !!quickActions && checkOrganizationPermission(quickActions.cancelPermissions);
  const canDelete = !!quickActions && checkOrganizationPermission(quickActions.deletePermissions);
  const hasAnyRowAction = canMarkOutstanding || canCancel || canDelete;

  const selectedTotal = selectedLines.reduce((sum, option) => sum + option.remaining_amount, 0);
  const isBalanced = Math.abs(selectedTotal - remainingAmount) <= tolerance;

  // ---- Match the selected statement lines ----
  const matchMutation = useMutation({
    mutationFn: () =>
      bankReconciliationApi.matchJournal(
        bankAccountId,
        journal.id,
        selectedLines.map((option) => option.line.id)
      ),
    onSuccess: (data) => {
      onNotice(data.message || t.rows.matchSuccess);
      setSelectedLines([]);
      invalidate();
    },
    onError: (error) => onNotice(responseMessage(error, t.rows.matchFailed)),
  });

  // ---- Unlink one existing match ----
  const removeMatchMutation = useMutation({
    mutationFn: (matchId: number) => bankReconciliationApi.removeMatch(matchId),
    onSuccess: (data) => {
      onNotice(data.message || t.rows.removeSuccess);
      invalidate();
    },
    onError: (error) => onNotice(responseMessage(error, t.rows.removeFailed)),
  });

  // ---- Mark as outstanding ----
  // WEB-QUIRK: web marks a single entry without a note (the bulk action has none either).
  const markOutstandingMutation = useMutation({
    mutationFn: () => bankReconciliationApi.markOutstanding(bankAccountId, journal.id),
    onSuccess: (data) => {
      onNotice(data.message || t.journalRow.markOutstandingSuccess);
      invalidate();
    },
    onError: (error) => onNotice(responseMessage(error, t.journalRow.markOutstandingFailed)),
  });

  // ---- Cancel / delete the transaction behind the entry ----
  const cancelMutation = useMutation({
    mutationFn: (reason: string) => quickActions!.cancel(journal.journalable_id!, reason),
    onSuccess: (data) => {
      onNotice(data.message || t.journalRow.cancelSuccess);
      setCancelDialogOpen(false);
      invalidate();
      void queryClient.invalidateQueries({ queryKey: transactionsKey(organizationId) });
    },
    onError: (error) => setCancelError(responseMessage(error, t.journalRow.cancelFailed)),
  });

  const deleteMutation = useMutation({
    mutationFn: () => quickActions!.delete(journal.journalable_id!),
    onSuccess: (data) => {
      onNotice(data.message || t.journalRow.deleteSuccess);
      invalidate();
      void queryClient.invalidateQueries({ queryKey: transactionsKey(organizationId) });
    },
    onError: (error) => onNotice(responseMessage(error, t.journalRow.deleteFailed)),
  });

  return (
    <View style={[styles.row, { borderColor: palette.divider }]}>
      <View style={styles.heading}>
        <View style={styles.flex}>
          <View style={styles.dateRow}>
            <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
              {formatDate(journal.journal_date)}
              {!descriptionIncludesVoucher(journal) && journal.voucher_no
                ? ` — ${journal.voucher_no}`
                : ''}
            </Text>
            {journal.is_scheduled ? <RecurringTag /> : null}
          </View>
          <Text variant="bodyMedium" style={{ color: palette.textPrimary }}>
            {journal.description}
          </Text>
          {journal.counterparty ? (
            <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
              {journal.counterparty}
            </Text>
          ) : null}
        </View>
        <View style={styles.amountBox}>
          <Text style={[styles.amount, { color: palette.textPrimary }]}>
            {formatAmount(journal.comparable_amount)}
          </Text>
          {existingMatches.length > 0 ? (
            <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
              {format(t.rows.remaining, { amount: formatAmount(remainingAmount) })}
            </Text>
          ) : null}
        </View>
      </View>

      {existingMatches.length > 0 ? (
        <View style={styles.chips}>
          {existingMatches.map((match) => {
            const label = `${match.statement_line.description} — ${formatAmount(
              match.matched_amount
            )}`;
            return (
              <Chip
                key={match.id}
                compact
                textStyle={styles.chipText}
                closeIcon="link-variant-off"
                onClose={locked ? undefined : () => removeMatchMutation.mutate(match.id)}
                closeIconAccessibilityLabel={format(t.rows.unlink, { name: label })}
              >
                {label}
              </Chip>
            );
          })}
        </View>
      ) : null}

      <MatchPicker
        label={t.journalRow.combineLines}
        placeholder={t.journalRow.searchLines}
        options={directionFilteredLines}
        value={selectedLines}
        onChange={setSelectedLines}
        getKey={lineKey}
        getLabel={lineLabel}
        disabled={locked}
      />

      {selectedLines.length > 0 ? (
        <Text variant="bodySmall" style={{ color: isBalanced ? palette.success : palette.warning }}>
          {format(t.rows.selectedTotal, {
            selected: formatAmount(selectedTotal),
            remaining: formatAmount(remainingAmount),
          })}
          {isBalanced ? ' ✓' : ''}
        </Text>
      ) : null}

      <View style={styles.actions}>
        <Button
          mode="contained"
          compact
          icon="check-circle-outline"
          accessibilityHint={tips.matchSelectedStatementLinesToThis}
          disabled={locked || selectedLines.length === 0 || !isBalanced || matchMutation.isPending}
          loading={matchMutation.isPending}
          onPress={() => matchMutation.mutate()}
        >
          {t.rows.match}
        </Button>
        {hasAnyRowAction ? (
          <Menu
            visible={menuOpen}
            onDismiss={() => setMenuOpen(false)}
            anchor={
              <IconButton
                icon="dots-vertical"
                size={22}
                accessibilityLabel={tips.moreActions}
                onPress={() => setMenuOpen(true)}
              />
            }
          >
            {canMarkOutstanding ? (
              <Menu.Item
                leadingIcon="pause-circle-outline"
                title={t.journalRow.markOutstanding}
                disabled={locked}
                onPress={() => {
                  setMenuOpen(false);
                  markOutstandingMutation.mutate();
                }}
              />
            ) : null}
            {canCancel ? (
              <Menu.Item
                leadingIcon="cancel"
                title={format(t.journalRow.cancel, { type: typeLabel })}
                onPress={() => {
                  setMenuOpen(false);
                  setCancelError('');
                  setCancelDialogOpen(true);
                }}
              />
            ) : null}
            {canDelete ? (
              <Menu.Item
                leadingIcon="delete-outline"
                title={format(t.journalRow.delete, { type: typeLabel })}
                titleStyle={{ color: palette.error }}
                onPress={() => {
                  setMenuOpen(false);
                  setConfirmDeleteOpen(true);
                }}
              />
            ) : null}
          </Menu>
        ) : null}
      </View>

      {cancelDialogOpen ? (
        <CancelTransactionDialog
          loading={cancelMutation.isPending}
          notice={cancelError}
          onNoticeDismiss={() => setCancelError('')}
          onClose={() => setCancelDialogOpen(false)}
          onConfirm={(reason) => cancelMutation.mutate(reason)}
        />
      ) : null}
      {confirmDeleteOpen ? (
        <ConfirmDialog
          visible
          title={format(t.journalRow.deleteTitle, { type: typeLabel.toLowerCase() })}
          message={t.journalRow.deleteMessage}
          confirmLabel={t.workspace.yes}
          onCancel={() => setConfirmDeleteOpen(false)}
          onConfirm={() => {
            setConfirmDeleteOpen(false);
            deleteMutation.mutate();
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { gap: 8, paddingVertical: 12, borderBottomWidth: 1 },
  heading: { flexDirection: 'row', gap: 12 },
  flex: { flex: 1 },
  dateRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  amountBox: { alignItems: 'flex-end' },
  amount: { fontFamily: fonts.semiBold, fontSize: 15 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chipText: { fontSize: 12 },
  actions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 4 },
});
