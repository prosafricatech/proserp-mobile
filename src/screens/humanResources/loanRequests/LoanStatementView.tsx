import React from 'react';
import { StyleSheet, View } from 'react-native';
import { ActivityIndicator, Chip, Text } from 'react-native-paper';
import type {
  LoanStatement,
  LoanStatementRow,
} from '../../../api/modules/humanResources/myHr/loanRequests/services';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';

const t = dictionary.loanRequests.statement;

const money = (value?: number | null) => (value != null ? Number(value).toLocaleString() : '—');

type Props = {
  data: LoanStatement | undefined;
  isLoading: boolean;
  // HR-only extras (web LoanStatement without a self-service `service`): the excused
  // periods block under the summary, and a per-row action column on the history table.
  afterSummary?: React.ReactNode;
  renderHistoryAction?: (row: LoanStatementRow) => React.ReactNode;
};

// Port of live-repo humanResources/loanRequests/LoanStatement.tsx. My HR renders it bare (its
// own service); HR's HrLoanStatement passes the skip and receipt-reversal controls.
export default function LoanStatementView({
  data,
  isLoading,
  afterSummary,
  renderHistoryAction,
}: Props) {
  const { palette } = useAppTheme();
  if (isLoading) return <ActivityIndicator style={styles.loading} />;
  if (!data) return null;

  const { loan, history, projection, summary } = data;
  const initiatedRepayments = data.initiated_repayments ?? [];

  const tile = (label: string, value: string) => (
    <View style={[styles.tile, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
        {label}
      </Text>
      <Text style={[styles.tileValue, { color: palette.textPrimary }]}>{value}</Text>
    </View>
  );

  const alert = (color: string, children: React.ReactNode) => (
    <View style={[styles.alert, { borderColor: color }]}>{children}</View>
  );

  const table = (
    headers: string[],
    rows: LoanStatementRow[],
    projected = false,
    renderAction?: (row: LoanStatementRow) => React.ReactNode
  ) => (
    <View style={[styles.table, { borderColor: palette.divider }]}>
      <View style={[styles.tableRow, { borderColor: palette.divider }]}>
        {headers.map((header, index) => (
          <Text
            key={header}
            style={[
              index === 0 ? styles.firstCell : styles.numberCell,
              styles.headCell,
              { color: palette.textPrimary },
            ]}
          >
            {header}
          </Text>
        ))}
        {renderAction ? <View style={styles.actionCell} /> : null}
      </View>
      {rows.map((row, index) => {
        const textStyle = [
          { color: projected ? palette.textSecondary : palette.textPrimary },
          projected && styles.italic,
        ];
        return (
          <View key={index} style={[styles.tableRow, { borderColor: palette.divider }]}>
            <View style={styles.firstCell}>
              <Text style={textStyle}>{row.period_label}</Text>
              {row.type === 'manual_repayment' ? (
                <Chip
                  compact
                  mode="outlined"
                  style={[styles.manual, { borderColor: palette.info }]}
                  textStyle={{ color: palette.info }}
                >
                  {t.history.manual}
                </Chip>
              ) : null}
              {row.narration ? (
                <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                  {row.narration}
                </Text>
              ) : null}
            </View>
            <Text style={[styles.numberCell, ...textStyle]}>{money(row.amount)}</Text>
            <Text style={[styles.numberCell, ...textStyle]}>{money(row.running_balance)}</Text>
            {renderAction ? <View style={styles.actionCell}>{renderAction(row)}</View> : null}
          </View>
        );
      })}
    </View>
  );

  return (
    <View style={styles.wrap}>
      <Text style={[styles.title, { color: palette.textPrimary }]}>
        {loan.employee_name ||
          dictionary.loanRequests.common.employeeFallback.replace('{id}', String(loan.employee_id))}
      </Text>

      <View style={styles.tiles}>
        {tile(t.summary.amountApproved, money(summary.amount_approved))}
        {tile(t.summary.recoveredSoFar, money(summary.amount_recovered))}
        {tile(t.summary.outstandingBalance, money(summary.outstanding_balance))}
        {tile(
          t.summary.projectedPayoff,
          summary.fully_recovered ? t.summary.fullyRecovered : summary.projected_payoff || '—'
        )}
      </View>

      {afterSummary}

      {initiatedRepayments.length > 0 ? (
        <>
          <Text style={[styles.heading, { color: palette.textPrimary }]}>{t.awaiting.heading}</Text>
          {alert(
            palette.warning,
            initiatedRepayments.map((row) => (
              <Text key={row.id} style={{ color: palette.textPrimary }}>
                {t.awaiting.row
                  .replace('{amount}', money(row.amount))
                  .replace('{name}', row.requested_by || '—')
                  .replace('{narration}', row.narration ? ` — ${row.narration}` : '')}
              </Text>
            ))
          )}
        </>
      ) : null}

      <Text style={[styles.heading, { color: palette.textPrimary }]}>{t.history.heading}</Text>
      {history.length === 0
        ? alert(palette.info, <Text style={{ color: palette.textPrimary }}>{t.history.empty}</Text>)
        : table(
            [
              t.history.columns.periodSource,
              t.history.columns.amountRecovered,
              t.history.columns.balanceAfter,
            ],
            history,
            false,
            renderHistoryAction
          )}

      <Text style={[styles.heading, { color: palette.textPrimary }]}>{t.projection.heading}</Text>
      {summary.fully_recovered ? (
        alert(
          palette.success,
          <Text style={{ color: palette.textPrimary }}>{t.projection.fullyRecovered}</Text>
        )
      ) : projection.length === 0 ? (
        alert(
          palette.warning,
          <Text style={{ color: palette.textPrimary }}>{t.projection.unavailable}</Text>
        )
      ) : (
        <>
          {alert(
            palette.info,
            <Text style={{ color: palette.textPrimary }}>{t.projection.estimateOnly}</Text>
          )}
          {table(
            [
              t.projection.columns.periodProjected,
              t.projection.columns.expectedDeduction,
              t.history.columns.balanceAfter,
            ],
            projection,
            true
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  loading: { marginTop: 32 },
  wrap: { gap: 12 },
  title: { fontFamily: fonts.bold, fontSize: 18 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { flexGrow: 1, flexBasis: '45%', borderWidth: 1, borderRadius: 10, padding: 12 },
  tileValue: { fontFamily: fonts.medium, fontSize: 18, marginTop: 4 },
  heading: { fontFamily: fonts.semiBold, fontSize: 16, marginTop: 4 },
  alert: { borderWidth: 1, borderRadius: 8, padding: 12, gap: 4 },
  table: { borderWidth: 1, borderRadius: 8, overflow: 'hidden' },
  tableRow: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, padding: 8, gap: 8 },
  firstCell: { flex: 1.4 },
  numberCell: { flex: 1, textAlign: 'right' },
  headCell: { fontFamily: fonts.semiBold },
  italic: { fontStyle: 'italic' },
  actionCell: { width: 40, alignItems: 'flex-end', justifyContent: 'center' },
  manual: { alignSelf: 'flex-start', marginTop: 2 },
});
