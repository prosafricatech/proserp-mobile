import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Chip, Text } from 'react-native-paper';
import type { PayrollPeriod } from '../../../api/modules/humanResources/payrollPeriods/types';
import type { PayrollRun } from '../../../api/modules/humanResources/payrollRuns/types';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { readableDate } from '../../dashboard/format';
import PayrollApprovalItemAction from './PayrollApprovalItemAction';
import PayrollApprovalsActionTail from './PayrollApprovalsActionTail';

const t = dictionary.hr.payrollRuns.approvalsTab;
const tips = dictionary.tooltips;

type Props = {
  payrollRun: PayrollRun;
  selectedPayrollPeriod?: PayrollPeriod | null;
  onNotice: (message: string) => void;
};

// Port of live-repo humanResources/payrollRuns/PayrollRunTabs.tsx ApprovalsTab (web TabPanel
// is replaced by the list item's tab switch).
export function ApprovalsTab({ payrollRun, selectedPayrollPeriod, onNotice }: Props) {
  const { palette } = useAppTheme();
  const approvals = payrollRun?.approvals || [];

  return (
    <View style={styles.container}>
      {approvals.length === 0 ? (
        <View style={styles.tail}>
          <PayrollApprovalsActionTail
            payrollRun={payrollRun}
            selectedPayrollPeriod={selectedPayrollPeriod}
            onNotice={onNotice}
          />
        </View>
      ) : null}

      {approvals.length > 0 ? (
        approvals.map((approval, index) => {
          const approvalStatus = (approval.status || '').toLowerCase();
          const chipColor =
            approvalStatus === 'rejected'
              ? palette.error
              : approvalStatus === 'on hold'
                ? palette.warning
                : approvalStatus === 'approved'
                  ? palette.success
                  : palette.info;
          // The level's own title, preferring the historical level stored on the approval
          // over the run's current chain configuration.
          const chainLevel = payrollRun?.approval_chain?.levels?.find(
            (level) =>
              Number(level.id) ===
              Number(approval.chain_level_id || approval.approval_chain_level_id)
          );
          // Decision label joined with the role that held the level ("Approved by Finance").
          const levelLabel = [
            approval.label || approval.approval_chain_level?.label,
            approval.approval_chain_level?.role?.name || chainLevel?.role?.name,
          ]
            .filter(Boolean)
            .join(` ${t.by} `);

          return (
            <View
              key={approval.id || index}
              style={[
                styles.approval,
                index > 0 && styles.divided,
                { borderColor: palette.divider },
              ]}
            >
              <View style={styles.flex}>
                <Text
                  style={[styles.value, { color: palette.textPrimary }]}
                  accessibilityLabel={tips.actionDate}
                >
                  {approval.approval_date ? readableDate(approval.approval_date) : '-'}
                </Text>
                <Text
                  style={[styles.value, { color: palette.textPrimary }]}
                  accessibilityLabel={tips.doneBy}
                >
                  {approval.creator?.name || '-'}
                </Text>
                <View style={styles.chipRow}>
                  <Chip
                    compact
                    accessibilityLabel={approval.status || t.pending}
                    style={{ backgroundColor: chipColor }}
                    textStyle={[styles.chipText, { color: palette.primaryContrast }]}
                  >
                    {levelLabel || approval.status || t.pending}
                  </Chip>
                  {approval.remarks ? (
                    <Text variant="bodySmall" style={{ color: palette.textPrimary }}>
                      {approval.remarks}
                    </Text>
                  ) : null}
                </View>
              </View>
              {/* WEB-QUIRK kept: web passes no selectedPayrollPeriod here. */}
              <PayrollApprovalItemAction
                payrollRun={payrollRun}
                approval={approval}
                approvals={approvals}
                onNotice={onNotice}
              />
            </View>
          );
        })
      ) : (
        <View style={[styles.alert, { borderColor: palette.info }]}>
          <Text style={{ color: palette.textPrimary }}>{t.noApprovals}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 8 },
  tail: { alignItems: 'flex-end' },
  flex: { flex: 1, gap: 4 },
  approval: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, gap: 8 },
  divided: { borderTopWidth: 1 },
  value: { fontFamily: fonts.semiBold, fontSize: 15 },
  chipRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  chipText: { textTransform: 'capitalize' },
  alert: { borderWidth: 1, borderRadius: 8, padding: 12 },
});
