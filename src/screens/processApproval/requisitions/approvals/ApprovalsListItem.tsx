import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Chip, Divider, Text } from 'react-native-paper';
import type {
  Requisition,
  RequisitionApproval,
} from '../../../../api/modules/processApproval/requisitions/services';
import { dictionary } from '../../../../i18n';
import type { Palette } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';
import ApprovalItemAction from './ApprovalItemAction';
import ApprovalsActionTail from './ApprovalsActionTail';

const t = dictionary.processApproval;

// ApprovalsListItem.tsx chip colours.
const statusColor = (approval: RequisitionApproval, palette: Palette) => {
  const status = approval.status?.toLowerCase();
  if (status === 'suspended') return palette.primary;
  if (status === 'rejected') return palette.error;
  if (status === 'on hold') return palette.warning;
  if (status === 'returned') return palette.secondary;
  if (status === 'submitted' && approval.status_label?.toLowerCase() === 'completed') {
    return palette.success;
  }
  return palette.info;
};

type Props = { requisition: Requisition; onNotice: (message: string) => void };

// Port of live-repo ApprovalsTab.tsx + ApprovalsListItem.tsx: the approve button while the
// chain has not started (or restarted), then every action with date, actor, amount, status.
export default function ApprovalsListItem({ requisition, onNotice }: Props) {
  const { palette } = useAppTheme();
  const approvals = requisition.approvals ?? [];
  // A superseded return-to-requester means the requester resubmitted: the chain restarted.
  const chainReset = approvals.length === 0 || !!approvals[approvals.length - 1]?.is_superseded;

  return (
    <Card mode="outlined" style={{ backgroundColor: palette.paper }}>
      <Card.Content style={styles.section}>
        <View style={styles.heading}>
          <Text variant="titleMedium">{t.approvalHistory}</Text>
          {chainReset ? (
            <ApprovalsActionTail requisition={requisition} onNotice={onNotice} />
          ) : null}
        </View>
        {approvals.length ? (
          approvals.map((approval, index) => (
            <View key={approval.id ?? index} style={styles.row}>
              {index > 0 ? <Divider /> : null}
              <Text variant="titleSmall" accessibilityHint={t.form.tooltips.actionDate}>
                {readableDate(approval.approval_date)}
              </Text>
              <Text variant="bodyMedium" accessibilityHint={t.form.tooltips.doneBy}>
                {approval.creator?.name}
              </Text>
              <View style={styles.heading}>
                <Text>
                  {(Number(approval.amount ?? 0) + Number(approval.vat_amount ?? 0)).toLocaleString(
                    'en-US',
                    { style: 'currency', currency: requisition.currency?.code || 'USD' }
                  )}
                </Text>
                <Chip
                  compact
                  textStyle={styles.chipText}
                  style={{ backgroundColor: statusColor(approval, palette) }}
                >
                  {approval.status_label}
                </Chip>
              </View>
              <ApprovalItemAction
                requisition={requisition}
                approval={approval}
                approvals={approvals}
                onNotice={onNotice}
              />
            </View>
          ))
        ) : (
          <Text style={{ color: palette.info }}>{t.form.approvalExtra.noApprovals}</Text>
        )}
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  section: { gap: 8 },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  row: { gap: 4, paddingVertical: 4 },
  chipText: { color: '#fff' },
});
