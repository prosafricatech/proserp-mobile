import dayjs from 'dayjs';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Chip, Icon, Text } from 'react-native-paper';
import type {
  LeaveRequest,
  LeaveRequestApproval,
} from '../../../api/modules/humanResources/myHr/leave/services';
import { dictionary } from '../../../i18n';
import { fonts, type Palette } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { readableDate } from '../../dashboard/format';

const t = dictionary.leaveRequests;
const statusLabels = t.status as Record<string, string>;

type Decision = 'approved' | 'rejected' | 'on hold' | 'unknown';

const getDecision = (approval: LeaveRequestApproval | undefined): Decision => {
  const status = String(approval?.status || '').toLowerCase();
  const label = String(approval?.status_label || '').toLowerCase();
  if (status === 'rejected' || label === 'rejected') return 'rejected';
  if (status === 'on hold' || label === 'on hold') return 'on hold';
  if (status === 'approved' || label === 'approved') return 'approved';
  return 'unknown';
};

const statusColor = (status: string, palette: Palette) =>
  ({
    in_review: palette.warning,
    approved: palette.success,
    rejected: palette.error,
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

type Props = {
  leaveRequest: LeaveRequest;
  // Overrides "First Last" — the self-service side shows "Your Leave Request".
  title?: string;
};

// Port of live-repo employees/profile/leaveRequests/LeaveRequestPreview.tsx: dates/days/reason,
// then the approval chain as a timeline (including the level it is waiting for).
export default function LeaveRequestPreview({ leaveRequest, title }: Props) {
  const { palette } = useAppTheme();
  const employeeName =
    title ??
    (leaveRequest.employee
      ? `${leaveRequest.employee.first_name} ${leaveRequest.employee.last_name}`
      : t.preview.employeeFallback.replace('{id}', String(leaveRequest.employee_id)));
  const statusLabel =
    leaveRequest.status_label ||
    statusLabels[leaveRequest.status] ||
    leaveRequest.status ||
    t.status.pending;

  const levels = [...(leaveRequest.approval_chain?.levels || [])].sort(
    (a, b) => Number(a.position_index || 0) - Number(b.position_index || 0)
  );
  const approvals = [...(leaveRequest.approvals || [])].sort(
    (a, b) => new Date(a.approval_date || 0).getTime() - new Date(b.approval_date || 0).getTime()
  );
  const isFullyDecided =
    approvals.some((a) => a.is_final) ||
    ['approved', 'rejected', 'cancelled'].includes(leaveRequest.status);
  const nextLevel =
    !isFullyDecided && levels.length > approvals.length ? levels[approvals.length] : undefined;
  const daysLabel =
    leaveRequest.days_granted != null
      ? t.preview.daysGranted
          .replace('{granted}', String(leaveRequest.days_granted))
          .replace('{requested}', String(leaveRequest.days_requested))
      : t.dayCountMany.replace('{n}', String(leaveRequest.days_requested));

  const figure = (label: string, value: string) => (
    <View style={styles.figure}>
      <Text variant="labelSmall" style={{ color: palette.textSecondary }}>
        {label}
      </Text>
      <Text style={[styles.figureValue, { color: palette.textPrimary }]}>{value}</Text>
    </View>
  );

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <View style={styles.shrink}>
          <Text style={[styles.title, { color: palette.textPrimary }]}>{employeeName}</Text>
          <Text variant="bodyMedium" style={{ color: palette.textSecondary }}>
            {leaveRequest.leave_type?.name ||
              t.typeFallback.replace('{id}', String(leaveRequest.leave_type_id))}
            {leaveRequest.reason ? ` · ${leaveRequest.reason}` : ''}
          </Text>
        </View>
        <Chip
          compact
          mode="outlined"
          style={{ borderColor: statusColor(leaveRequest.status, palette) }}
          textStyle={{ color: statusColor(leaveRequest.status, palette) }}
        >
          {statusLabel}
        </Chip>
      </View>

      <View style={[styles.card, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
        {figure(t.preview.startDate, dayjs(leaveRequest.start_date).format('YYYY-MM-DD'))}
        {figure(t.preview.endDate, dayjs(leaveRequest.end_date).format('YYYY-MM-DD'))}
        {figure(t.preview.days, daysLabel)}
      </View>

      <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>
        {t.preview.approvalStages}
      </Text>

      {approvals.length === 0 && !nextLevel ? (
        <View style={[styles.info, { borderColor: palette.info }]}>
          <Text style={{ color: palette.textPrimary }}>
            {leaveRequest.reviewed_at
              ? `${t.preview.decidedDirectly.replace(
                  '{date}',
                  readableDate(leaveRequest.reviewed_at, false)
                )}${leaveRequest.review_remarks ? ` — "${leaveRequest.review_remarks}"` : ''}`
              : t.preview.noChain}
          </Text>
        </View>
      ) : (
        <View>
          {approvals.map((approval, index) => {
            const decision = getDecision(approval);
            const actionLabel =
              decision === 'approved'
                ? approval.label || t.preview.approved
                : decision === 'rejected'
                  ? t.preview.rejected
                  : decision === 'on hold'
                    ? t.preview.putOnHold
                    : t.preview.decisionRecorded;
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
                      {statusLabels[(approval.status || 'pending').toLowerCase()] ??
                        approval.status}
                    </Chip>
                  </View>
                  {approval.approval_date ? (
                    <Text variant="bodyMedium" style={{ color: palette.textSecondary }}>
                      {readableDate(approval.approval_date, false)}
                    </Text>
                  ) : null}
                  {approval.days_approved != null ? (
                    <Text variant="bodyMedium" style={{ color: palette.textPrimary }}>
                      {t.preview.approvedDays.replace('{n}', String(approval.days_approved))}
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
                  <Chip compact>{t.preview.pending}</Chip>
                </View>
                <Text variant="bodyMedium" style={{ color: palette.textSecondary }}>
                  {t.preview.notReached}
                </Text>
              </View>
            </View>
          ) : null}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 16 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  shrink: { flex: 1 },
  title: { fontFamily: fonts.bold, fontSize: 18 },
  card: { borderWidth: 1, borderRadius: 12, padding: 16, gap: 12 },
  figure: { gap: 2 },
  figureValue: { fontFamily: fonts.medium, fontSize: 17 },
  sectionTitle: { fontFamily: fonts.semiBold, fontSize: 16 },
  info: { borderWidth: 1, borderRadius: 8, padding: 12 },
  step: { flexDirection: 'row', gap: 12 },
  rail: { alignItems: 'center', paddingTop: 2 },
  line: { width: 2, flexGrow: 1, minHeight: 32, marginVertical: 4 },
  stepBody: { flex: 1, gap: 2 },
  stepGap: { paddingBottom: 20 },
  stepHead: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  stepTitle: { fontFamily: fonts.semiBold },
});
