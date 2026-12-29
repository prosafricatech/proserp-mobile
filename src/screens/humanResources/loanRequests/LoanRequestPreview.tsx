import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Chip, Icon, Text } from 'react-native-paper';
import type {
  LoanRequestApproval,
  MyHrLoanRequest,
} from '../../../api/modules/humanResources/myHr/loanRequests/services';
import { dictionary } from '../../../i18n';
import { fonts, type Palette } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { readableDate } from '../../dashboard/format';

const t = dictionary.loanRequests;
const statusLabels = t.statusOptions as Record<string, string>;

type Decision = 'approved' | 'rejected' | 'on hold' | 'unknown';

// live-repo loanRequests/loanApprovalUtils.ts getLoanApprovalDecision.
export const getLoanApprovalDecision = (approval: LoanRequestApproval | undefined): Decision => {
  const status = String(approval?.status || '').toLowerCase();
  const label = String(approval?.status_label || '').toLowerCase();
  if (status === 'rejected' || label === 'rejected') return 'rejected';
  if (status === 'on hold' || label === 'on hold') return 'on hold';
  if (status === 'approved' || label === 'approved') return 'approved';
  return 'unknown';
};

export const formatCurrency = (value?: number | null) =>
  value != null ? Number(value).toLocaleString() : '—';

export const loanStatusColor = (status: string, palette: Palette) =>
  ({
    in_review: palette.warning,
    approved: palette.success,
    rejected: palette.error,
    'on hold': palette.info,
  })[status] ?? palette.textSecondary;

const decisionColor = (decision: Decision, palette: Palette) =>
  ({
    approved: palette.success,
    rejected: palette.error,
    'on hold': palette.warning,
    unknown: palette.textSecondary,
  })[decision];

const decisionIcon = (decision: Decision) =>
  ({
    approved: 'check-circle',
    rejected: 'close-circle-outline',
    'on hold': 'pause-circle-outline',
    unknown: 'timer-sand-empty',
  })[decision];

// "Requested" next to "Approved"; the requested figure is struck through when they differ.
function CompareField({
  label,
  requested,
  approved,
}: {
  label: string;
  requested: string;
  approved?: string;
}) {
  const { palette } = useAppTheme();
  const changed = approved != null && approved !== requested;
  return (
    <View style={styles.compare}>
      <Text variant="labelSmall" style={{ color: palette.textSecondary }}>
        {label}
      </Text>
      <View style={styles.compareRow}>
        <View>
          <Text
            style={[
              styles.figure,
              { color: changed ? palette.textSecondary : palette.textPrimary },
              changed && styles.struck,
            ]}
          >
            {requested}
          </Text>
          <Text variant="labelSmall" style={{ color: palette.textSecondary }}>
            {t.preview.requested}
          </Text>
        </View>
        {approved != null ? (
          <View>
            <Text
              style={[
                styles.figure,
                styles.bold,
                { color: changed ? palette.primary : palette.textPrimary },
              ]}
            >
              {approved}
            </Text>
            <Text variant="labelSmall" style={{ color: palette.textSecondary }}>
              {t.preview.approved}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

type Props = {
  loanRequest: MyHrLoanRequest;
  title?: string;
};

// Port of live-repo humanResources/loanRequests/LoanRequestPreview.tsx.
export default function LoanRequestPreview({ loanRequest, title }: Props) {
  const { palette } = useAppTheme();
  const formatMonths = (count: number | string) =>
    t.preview.monthsShort.replace('{count}', String(count));
  const perPeriod = (value?: number | null) =>
    t.preview.perPeriod.replace('{amount}', formatCurrency(value));

  const employeeName =
    title ??
    (loanRequest.employee
      ? `${loanRequest.employee.first_name} ${loanRequest.employee.last_name}`
      : t.common.employeeFallback.replace('{id}', String(loanRequest.employee_id)));
  const statusLabel =
    loanRequest.status_label ||
    statusLabels[loanRequest.status] ||
    loanRequest.status ||
    t.listItem.pending;
  const color = loanStatusColor(loanRequest.status, palette);

  const levels = [...(loanRequest.approval_chain?.levels || [])].sort(
    (a, b) => Number(a.position_index || 0) - Number(b.position_index || 0)
  );
  // Sorted by decision date, not matched to a level id (levels can be replaced after a decision).
  const approvals = [...(loanRequest.approvals || [])].sort(
    (a, b) => new Date(a.approval_date || 0).getTime() - new Date(b.approval_date || 0).getTime()
  );
  const isFullyDecided =
    approvals.some((a) => a.is_final) ||
    ['approved', 'rejected', 'cancelled'].includes(loanRequest.status);
  const nextLevel =
    !isFullyDecided && levels.length > approvals.length ? levels[approvals.length] : undefined;
  const fixed = loanRequest.recovery_mode === 'fixed_amount';

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <View style={styles.shrink}>
          <Text style={[styles.title, { color: palette.textPrimary }]}>{employeeName}</Text>
          <Text variant="bodyMedium" style={{ color: palette.textSecondary }}>
            {loanRequest.department?.name}
            {loanRequest.reason ? ` · ${loanRequest.reason}` : ''}
          </Text>
        </View>
        <Chip compact mode="outlined" style={{ borderColor: color }} textStyle={{ color }}>
          {statusLabel}
        </Chip>
      </View>

      <View style={[styles.card, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
        <CompareField
          label={t.common.amount}
          requested={formatCurrency(loanRequest.amount)}
          approved={
            loanRequest.amount_approved != null
              ? formatCurrency(loanRequest.amount_approved)
              : undefined
          }
        />
        <CompareField
          label={fixed ? t.preview.recoveryAmount : t.installments}
          requested={
            fixed
              ? perPeriod(loanRequest.installment_amount_requested)
              : formatMonths(loanRequest.installments)
          }
          approved={
            fixed
              ? loanRequest.installment_amount != null
                ? perPeriod(loanRequest.installment_amount)
                : undefined
              : loanRequest.installments_approved != null
                ? formatMonths(loanRequest.installments_approved)
                : undefined
          }
        />
        {loanRequest.installment_amount != null ? (
          <Text variant="bodyMedium" style={{ color: palette.textSecondary }}>
            {t.preview.deductedPerPeriod}{' '}
            <Text style={[styles.bold, { color: palette.textPrimary }]}>
              {formatCurrency(loanRequest.installment_amount)}
            </Text>
            {fixed && loanRequest.installments_approved != null
              ? t.preview.flatRateNote.replace('{count}', String(loanRequest.installments_approved))
              : ''}
          </Text>
        ) : null}
        {loanRequest.recovery_start_date ? (
          <Text variant="bodyMedium" style={{ color: palette.textSecondary }}>
            {t.preview.recoveryStarts}{' '}
            <Text style={[styles.bold, { color: palette.textPrimary }]}>
              {new Date(loanRequest.recovery_start_date).toLocaleDateString(undefined, {
                year: 'numeric',
                month: 'long',
              })}
            </Text>
            {loanRequest.status === 'in_review' ? ` ${t.preview.requestedNote}` : ''}
          </Text>
        ) : null}
      </View>

      <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>
        {t.preview.approvalStages}
      </Text>

      {approvals.length === 0 && !nextLevel ? (
        <View style={[styles.alert, { borderColor: palette.info }]}>
          <Text style={{ color: palette.textPrimary }}>
            {loanRequest.reviewed_at
              ? `${t.preview.decidedDirectly.replace(
                  '{date}',
                  readableDate(loanRequest.reviewed_at, false)
                )}${loanRequest.review_remarks ? ` — "${loanRequest.review_remarks}"` : ''}`
              : t.preview.noChain}
          </Text>
        </View>
      ) : (
        <View>
          {approvals.map((approval, index) => {
            const decision = getLoanApprovalDecision(approval);
            // An approval uses its level's own label (e.g. "Checked") instead of "Approved".
            const actionLabel =
              decision === 'approved'
                ? approval.approval_chain_level?.label || t.preview.actions.approved
                : decision === 'rejected'
                  ? t.preview.actions.rejected
                  : decision === 'on hold'
                    ? t.preview.actions.onHold
                    : t.preview.actions.recorded;
            const chipLabel = approval.status
              ? decision === 'approved'
                ? t.listItem.decisions.approved
                : decision === 'rejected'
                  ? t.listItem.decisions.rejected
                  : decision === 'on hold'
                    ? t.listItem.decisions.onHold
                    : approval.status
              : t.listItem.pending;
            const isLast = !nextLevel && index === approvals.length - 1;
            return (
              <View key={approval.id ?? index} style={styles.step}>
                <View style={styles.rail}>
                  <Icon
                    source={decisionIcon(decision)}
                    size={26}
                    color={decisionColor(decision, palette)}
                  />
                  {!isLast ? (
                    <View style={[styles.line, { backgroundColor: palette.divider }]} />
                  ) : null}
                </View>
                <View style={[styles.stepBody, !isLast && styles.stepGap]}>
                  <View style={styles.stepHead}>
                    <Text style={[styles.stepTitle, { color: palette.textPrimary }]}>
                      {t.preview.actionBy
                        .replace('{action}', actionLabel)
                        .replace('{name}', approval.creator?.name || t.preview.unknownReviewer)}
                    </Text>
                    <Chip
                      compact
                      style={{ backgroundColor: decisionColor(decision, palette) }}
                      textStyle={{ color: palette.primaryContrast }}
                    >
                      {chipLabel}
                    </Chip>
                  </View>
                  {approval.approval_date ? (
                    <Text variant="bodyMedium" style={{ color: palette.textSecondary }}>
                      {readableDate(approval.approval_date, false)}
                    </Text>
                  ) : null}
                  {approval.amount_approved != null || approval.installments_approved != null ? (
                    <Text variant="bodyMedium" style={{ color: palette.textPrimary }}>
                      {t.preview.approvedAmount.replace(
                        '{amount}',
                        approval.amount_approved != null
                          ? formatCurrency(approval.amount_approved)
                          : ''
                      )}
                      {approval.recovery_mode === 'fixed_amount'
                        ? approval.installment_amount_approved != null
                          ? t.preview.atPerPeriod.replace(
                              '{amount}',
                              formatCurrency(approval.installment_amount_approved)
                            )
                          : ''
                        : approval.installments_approved != null
                          ? t.preview.overMonths.replace(
                              '{count}',
                              String(approval.installments_approved)
                            )
                          : ''}
                    </Text>
                  ) : null}
                  {approval.remarks ? (
                    <Text variant="bodyMedium" style={{ color: palette.textSecondary }}>
                      “{approval.remarks}”
                    </Text>
                  ) : null}
                </View>
              </View>
            );
          })}
          {nextLevel ? (
            <View style={styles.step}>
              <View style={styles.rail}>
                <Icon
                  source={decisionIcon('unknown')}
                  size={26}
                  color={decisionColor('unknown', palette)}
                />
              </View>
              <View style={styles.stepBody}>
                <View style={styles.stepHead}>
                  <Text style={[styles.stepTitle, { color: palette.textPrimary }]}>
                    {t.preview.waitingFor.replace(
                      '{role}',
                      nextLevel.role?.name || t.preview.nextReviewer
                    )}
                  </Text>
                  <Chip compact>{t.listItem.pending}</Chip>
                </View>
                <Text variant="bodyMedium" style={{ color: palette.textSecondary }}>
                  {t.preview.notReached}
                </Text>
              </View>
            </View>
          ) : null}
        </View>
      )}

      {loanRequest.disbursed_at ? (
        <View style={[styles.alert, { borderColor: palette.success }]}>
          <Text style={{ color: palette.textPrimary }}>
            {t.listItem.disbursedOn.replace(
              '{date}',
              readableDate(loanRequest.disbursed_at, false)
            )}
            {loanRequest.disbursed_by
              ? t.preview.disbursedBy.replace('{name}', String(loanRequest.disbursed_by.name))
              : ''}
            {loanRequest.disbursement_reference
              ? t.preview.reference.replace('{reference}', loanRequest.disbursement_reference)
              : ''}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 16 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  shrink: { flex: 1 },
  title: { fontFamily: fonts.bold, fontSize: 18 },
  card: { borderWidth: 1, borderRadius: 12, padding: 16, gap: 12 },
  compare: { gap: 2 },
  compareRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 16 },
  figure: { fontFamily: fonts.medium, fontSize: 17 },
  bold: { fontFamily: fonts.bold },
  struck: { textDecorationLine: 'line-through' },
  sectionTitle: { fontFamily: fonts.semiBold, fontSize: 16 },
  alert: { borderWidth: 1, borderRadius: 8, padding: 12 },
  step: { flexDirection: 'row', gap: 12 },
  rail: { alignItems: 'center', paddingTop: 2 },
  line: { width: 2, flexGrow: 1, minHeight: 32, marginVertical: 4 },
  stepBody: { flex: 1, gap: 2 },
  stepGap: { paddingBottom: 20 },
  stepHead: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  stepTitle: { fontFamily: fonts.semiBold },
});
