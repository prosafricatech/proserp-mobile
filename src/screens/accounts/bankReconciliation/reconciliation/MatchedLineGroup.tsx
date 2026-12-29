import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Chip, IconButton, Text, Tooltip } from 'react-native-paper';
import {
  bankReconciliationApi,
  type MatchedLine,
  type ReconciliationMatch,
} from '../../../../api/modules/accounts/bankReconciliation/services';
import { useAuth } from '../../../../auth/AuthProvider';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import RecurringTag from '../../recurringTransactions/RecurringTag';
import {
  bankReconciliationKeys,
  responseMessage,
  transactionsKey,
} from '../bankReconciliationQueries';
import { daysBetween, formatAmount, formatDate } from './format';
import { descriptionIncludesVoucher } from './journalDisplay';

const t = dictionary.accountsExtra.bankReconciliation;
const tips = dictionary.tooltips;

type Props = {
  bankAccountId: number;
  matchedLine: MatchedLine;
  suggestionDayTolerance?: number;
  // The statement is completed: unmatching and undoing are switched off until it is reopened.
  locked?: boolean;
  // Web's snackbars (the workspace shows them).
  onNotice: (message: string) => void;
};

// Web's hover text on the day-gap chip.
const gapExplanation = (dayGap: number, exceedsTolerance: boolean, tolerance?: number) => {
  const days = Math.abs(dayGap);
  const direction =
    dayGap > 0
      ? days === 1
        ? t.matched.gapBeforeOne
        : format(t.matched.gapBeforeMany, { days })
      : days === 1
        ? t.matched.gapAfterOne
        : format(t.matched.gapAfterMany, { days });
  return (
    direction +
    (exceedsTolerance
      ? format(t.matched.gapExceedsTolerance, { tolerance: tolerance ?? '' })
      : t.matched.gapCheck)
  );
};

// Port of live-repo accounts/bankReconciliation/reconciliation/MatchedLineGroup.tsx: a statement
// line with the book entries it was matched to.
export default function MatchedLineGroup({
  bankAccountId,
  matchedLine,
  suggestionDayTolerance,
  locked = false,
  onNotice,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const { line, matches, total_matched } = matchedLine;
  const [undoMatch, setUndoMatch] = useState<ReconciliationMatch | null>(null);
  // Web shows the day-gap explanation on hover; a tap toggles it here.
  const [gapOpenFor, setGapOpenFor] = useState<number | null>(null);

  const invalidate = () =>
    void queryClient.invalidateQueries({
      queryKey: bankReconciliationKeys.account(organizationId, bankAccountId),
    });

  // ---- Unlink one book entry ----
  const removeMatchMutation = useMutation({
    mutationFn: (matchId: number) => bankReconciliationApi.removeMatch(matchId),
    onSuccess: (data) => {
      onNotice(data.message || t.rows.removeSuccess);
      invalidate();
    },
    onError: (error) => onNotice(responseMessage(error, t.rows.removeFailed)),
  });

  // ---- Unlink every book entry from the line ----
  const unmatchAllMutation = useMutation({
    mutationFn: () => bankReconciliationApi.unmatchLine(line.id),
    onSuccess: (data) => {
      onNotice(data.message || t.matched.unmatchAllSuccess);
      invalidate();
    },
    onError: (error) => onNotice(responseMessage(error, t.matched.unmatchAllFailed)),
  });

  // ---- Undo a transaction posted from the workspace (deletes it) ----
  const undoMutation = useMutation({
    mutationFn: (matchId: number) => bankReconciliationApi.undoPostedTransaction(matchId),
    onSuccess: (data) => {
      onNotice(data.message || t.matched.undoSuccess);
      invalidate();
      // The deleted transaction leaves the Transactions list too.
      void queryClient.invalidateQueries({ queryKey: transactionsKey(organizationId) });
    },
    onError: (error) => onNotice(responseMessage(error, t.matched.undoFailed)),
  });

  return (
    <View style={[styles.group, { borderColor: palette.divider }]}>
      <View style={styles.heading}>
        <View style={styles.flex}>
          <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
            {t.matched.statement}
          </Text>
          <Text variant="bodyMedium" style={{ color: palette.textPrimary }}>
            {`${formatDate(line.line_date)} — ${line.description}`}
          </Text>
        </View>
        <View style={styles.amountBox}>
          <Text style={[styles.amount, { color: palette.textPrimary }]}>
            {formatAmount(total_matched)}
          </Text>
          {matches.length > 1 ? (
            <Chip
              compact
              mode="outlined"
              style={{ borderColor: palette.info }}
              textStyle={[styles.chipText, { color: palette.info }]}
            >
              {format(t.matched.bookEntries, { count: matches.length })}
            </Chip>
          ) : null}
        </View>
      </View>
      {matches.length > 1 ? (
        <View style={styles.end}>
          <Button
            compact
            textColor={palette.error}
            disabled={locked || unmatchAllMutation.isPending}
            onPress={() => unmatchAllMutation.mutate()}
          >
            {t.matched.unmatchAll}
          </Button>
        </View>
      ) : null}

      <View style={styles.matches}>
        {matches.map((match) => {
          const dayGap = daysBetween(match.journal?.journal_date, line.line_date);
          const exceedsTolerance =
            !!dayGap && suggestionDayTolerance != null && Math.abs(dayGap) > suggestionDayTolerance;
          const gapColor = exceedsTolerance ? palette.error : palette.warning;
          return (
            <View key={match.id} style={[styles.match, { borderColor: palette.divider }]}>
              <View style={styles.heading}>
                <View style={styles.flex}>
                  <View style={styles.titleRow}>
                    <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                      {t.matched.bookEntry}
                      {!descriptionIncludesVoucher(match.journal) && match.journal?.voucher_no
                        ? ` — ${match.journal.voucher_no}`
                        : ''}
                    </Text>
                    {match.journal?.is_scheduled ? <RecurringTag /> : null}
                  </View>
                  <Text variant="bodyMedium" style={{ color: palette.textPrimary }}>
                    {`${formatDate(match.journal?.journal_date)} — ${match.journal?.description}`}
                  </Text>
                  {match.journal?.counterparty ? (
                    <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                      {match.journal.counterparty}
                    </Text>
                  ) : null}
                </View>
                <View style={styles.amountBox}>
                  <Text style={[styles.matchAmount, { color: palette.textPrimary }]}>
                    {formatAmount(match.matched_amount)}
                  </Text>
                  {/* Web shows the raw match_type ('auto' / 'manual'). */}
                  <Chip
                    compact
                    mode="outlined"
                    style={{
                      borderColor: match.match_type === 'auto' ? palette.success : palette.info,
                    }}
                    textStyle={[
                      styles.chipText,
                      { color: match.match_type === 'auto' ? palette.success : palette.info },
                    ]}
                  >
                    {match.match_type}
                  </Chip>
                </View>
              </View>

              <View style={styles.matchActions}>
                {dayGap ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityHint={gapExplanation(
                      dayGap,
                      exceedsTolerance,
                      suggestionDayTolerance
                    )}
                    onPress={() =>
                      setGapOpenFor((current) => (current === match.id ? null : match.id))
                    }
                  >
                    <View
                      style={[
                        styles.gap,
                        {
                          borderColor: gapColor,
                          backgroundColor: exceedsTolerance ? gapColor : 'transparent',
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.gapText,
                          { color: exceedsTolerance ? palette.primaryContrast : gapColor },
                        ]}
                      >
                        {format(t.matched.gap, { days: Math.abs(dayGap) })}
                      </Text>
                    </View>
                  </Pressable>
                ) : null}
                {match.created_transaction ? (
                  <Button
                    compact
                    icon="undo"
                    textColor={palette.error}
                    accessibilityHint={tips.undoDeletesThisTransactionSinceIt}
                    disabled={locked || undoMutation.isPending}
                    loading={undoMutation.isPending}
                    onPress={() => setUndoMatch(match)}
                  >
                    {t.matched.undo}
                  </Button>
                ) : (
                  <Tooltip title={tips.removeThisBookEntryFromThe}>
                    <IconButton
                      icon="link-variant-off"
                      size={20}
                      iconColor={palette.error}
                      accessibilityLabel={tips.removeThisBookEntryFromThe}
                      disabled={locked || removeMatchMutation.isPending}
                      onPress={() => removeMatchMutation.mutate(match.id)}
                    />
                  </Tooltip>
                )}
              </View>
              {dayGap && gapOpenFor === match.id ? (
                <Text variant="bodySmall" style={{ color: gapColor }}>
                  {gapExplanation(dayGap, exceedsTolerance, suggestionDayTolerance)}
                </Text>
              ) : null}
            </View>
          );
        })}
      </View>

      {undoMatch ? (
        <ConfirmDialog
          visible
          title={t.matched.undoTitle}
          message={t.matched.undoMessage}
          confirmLabel={t.workspace.yes}
          onCancel={() => setUndoMatch(null)}
          onConfirm={() => {
            undoMutation.mutate(undoMatch.id);
            setUndoMatch(null);
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { paddingVertical: 12, borderBottomWidth: 1, gap: 6 },
  heading: { flexDirection: 'row', gap: 12 },
  flex: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  amountBox: { alignItems: 'flex-end', gap: 4 },
  amount: { fontFamily: fonts.semiBold, fontSize: 15 },
  matchAmount: { fontFamily: fonts.semiBold, fontSize: 14 },
  chipText: { fontSize: 11, lineHeight: 14, marginVertical: 2 },
  end: { flexDirection: 'row', justifyContent: 'flex-end' },
  matches: { gap: 6, paddingLeft: 8 },
  match: { gap: 4, paddingTop: 6, borderTopWidth: StyleSheet.hairlineWidth },
  matchActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 6,
  },
  gap: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 8, paddingVertical: 2 },
  gapText: { fontFamily: fonts.semiBold, fontSize: 12 },
});
