import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Chip, IconButton, Text, Tooltip } from 'react-native-paper';
import {
  bankReconciliationApi,
  type BookEntry,
  type LineMatch,
  type StatementLine,
} from '../../../../api/modules/accounts/bankReconciliation/services';
import { useAuth } from '../../../../auth/AuthProvider';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { bankReconciliationKeys, responseMessage } from '../bankReconciliationQueries';
import { formatAmount, formatDate } from './format';
import { journalDisplayParts } from './journalDisplay';
import MatchPicker from './MatchPicker';
import PostTransactionDialog from './PostTransactionDialog';

const t = dictionary.accountsExtra.bankReconciliation;
const tips = dictionary.tooltips;

type Props = {
  bankAccountId: number;
  line: StatementLine;
  suggestions: BookEntry[];
  allUnmatchedJournals: BookEntry[];
  bankAccountLedgerId?: number;
  existingMatches: LineMatch[];
  remainingAmount: number;
  tolerance?: number;
  // The statement is completed: every action is switched off until it is reopened.
  locked?: boolean;
  // Web's snackbars (the workspace shows them).
  onNotice: (message: string) => void;
};

const journalLabel = (journal: BookEntry) =>
  `${formatDate(journal.journal_date)} — ${journalDisplayParts(journal).join(' — ')} — ${formatAmount(
    journal.comparable_amount
  )}`;
const journalKey = (journal: BookEntry) => journal.id;

// Port of live-repo accounts/bankReconciliation/reconciliation/UnmatchedLineRow.tsx: one statement
// line not yet matched, with the book entries it can be matched to.
export default function UnmatchedLineRow({
  bankAccountId,
  line,
  suggestions,
  allUnmatchedJournals,
  bankAccountLedgerId,
  existingMatches,
  remainingAmount,
  tolerance = 0.01,
  locked = false,
  onNotice,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();

  // A journal can only settle this line if its direction against the bank ledger agrees with
  // the line's own sign — money in (positive) must debit the bank ledger, money out (negative)
  // must credit it.
  const directionFilteredJournals = bankAccountLedgerId
    ? allUnmatchedJournals.filter((journal) =>
        line.amount > 0
          ? journal.debit_ledger_id === bankAccountLedgerId
          : journal.credit_ledger_id === bankAccountLedgerId
      )
    : allUnmatchedJournals;

  const [selectedJournals, setSelectedJournals] = useState<BookEntry[]>(
    suggestions.length === 1 ? [suggestions[0]] : []
  );
  const [postDialogOpen, setPostDialogOpen] = useState(false);

  // The whole account: the workspace and the statement list's unmatched counts.
  const invalidate = () =>
    void queryClient.invalidateQueries({
      queryKey: bankReconciliationKeys.account(organizationId, bankAccountId),
    });

  const selectedTotal = selectedJournals.reduce(
    (sum, journal) => sum + Math.abs(journal.comparable_amount),
    0
  );
  const isBalanced = Math.abs(selectedTotal - remainingAmount) <= tolerance;

  // ---- Match the selected book entries ----
  const matchMutation = useMutation({
    mutationFn: () =>
      bankReconciliationApi.matchLine(
        line.id,
        selectedJournals.map((journal) => journal.id)
      ),
    onSuccess: (data) => {
      onNotice(data.message || t.rows.matchSuccess);
      setSelectedJournals([]);
      invalidate();
    },
    onError: (error) => onNotice(responseMessage(error, t.rows.matchFailed)),
  });

  // ---- Ignore the line ----
  const ignoreMutation = useMutation({
    mutationFn: () => bankReconciliationApi.ignoreLine(line.id),
    onSuccess: (data) => {
      onNotice(data.message || t.lineRow.ignoreSuccess);
      invalidate();
    },
    onError: (error) => onNotice(responseMessage(error, t.lineRow.ignoreFailed)),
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

  return (
    <View style={[styles.row, { borderColor: palette.divider }]}>
      <View style={styles.heading}>
        <View style={styles.flex}>
          <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
            {formatDate(line.line_date)}
          </Text>
          <Text variant="bodyMedium" style={{ color: palette.textPrimary }}>
            {line.description}
          </Text>
          {line.reference ? (
            <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
              {format(t.lineRow.reference, { reference: line.reference })}
            </Text>
          ) : null}
        </View>
        <View style={styles.amountBox}>
          <Text
            style={[styles.amount, { color: line.amount < 0 ? palette.error : palette.success }]}
          >
            {formatAmount(line.amount)}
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
            const label = `${journalDisplayParts(match.journal).join(' — ')} — ${formatAmount(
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
        label={t.lineRow.matchTo}
        placeholder={t.lineRow.searchJournals}
        options={directionFilteredJournals}
        value={selectedJournals}
        onChange={setSelectedJournals}
        getKey={journalKey}
        getLabel={journalLabel}
        disabled={locked}
      />

      {suggestions.length > 0 ? (
        <View style={styles.suggestions}>
          <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
            {t.lineRow.suggestions}
          </Text>
          <View style={styles.chips}>
            {suggestions.map((suggestion) => {
              const isSelected = selectedJournals.some((journal) => journal.id === suggestion.id);
              return (
                <Chip
                  key={suggestion.id}
                  compact
                  disabled={locked}
                  mode={isSelected ? 'flat' : 'outlined'}
                  selected={isSelected}
                  icon={isSelected ? 'check-circle-outline' : undefined}
                  showSelectedCheck={false}
                  textStyle={styles.chipText}
                  accessibilityState={{ selected: isSelected, disabled: locked }}
                  onPress={() =>
                    setSelectedJournals((previous) =>
                      isSelected
                        ? previous.filter((journal) => journal.id !== suggestion.id)
                        : [...previous, suggestion]
                    )
                  }
                >
                  {journalLabel(suggestion)}
                </Chip>
              );
            })}
          </View>
        </View>
      ) : null}

      {selectedJournals.length > 0 ? (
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
          accessibilityHint={tips.matchSelectedBookEntriesToThis}
          disabled={
            locked || selectedJournals.length === 0 || !isBalanced || matchMutation.isPending
          }
          loading={matchMutation.isPending}
          onPress={() => matchMutation.mutate()}
        >
          {t.rows.match}
        </Button>
        <Tooltip title={tips.postTheMissingTransactionEG}>
          <IconButton
            icon="plus-circle-outline"
            size={22}
            accessibilityLabel={tips.postTheMissingTransactionEG}
            disabled={locked || existingMatches.length > 0}
            onPress={() => setPostDialogOpen(true)}
          />
        </Tooltip>
        <Tooltip title={tips.ignoreThisLineNotExpectedTo}>
          <IconButton
            icon="eye-off-outline"
            size={22}
            accessibilityLabel={tips.ignoreThisLineNotExpectedTo}
            disabled={locked || ignoreMutation.isPending || existingMatches.length > 0}
            onPress={() => ignoreMutation.mutate()}
          />
        </Tooltip>
      </View>

      {postDialogOpen ? (
        <PostTransactionDialog
          bankAccountId={bankAccountId}
          line={line}
          onClose={() => setPostDialogOpen(false)}
          onNotice={onNotice}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { gap: 8, paddingVertical: 12, borderBottomWidth: 1 },
  heading: { flexDirection: 'row', gap: 12 },
  flex: { flex: 1 },
  amountBox: { alignItems: 'flex-end' },
  amount: { fontFamily: fonts.semiBold, fontSize: 15 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chipText: { fontSize: 12 },
  suggestions: { gap: 4 },
  actions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 4 },
});
