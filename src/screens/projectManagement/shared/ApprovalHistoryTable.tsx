import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { dictionary, format } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { readableDate } from '../../dashboard/format';
import { DECISION_TONE, statusTone } from './documentStatus';
import ToneChip from './ToneChip';

const t = dictionary.projectManagement.core.approvals;
const decisionLabels: Record<string, string> = t.status;

// One decision of a claim / certificate approval chain (web ApprovalHistoryEntry).
export type ApprovalHistoryEntry = {
  id?: number | string;
  status?: string;
  remarks?: string | null;
  approval_date?: string | null;
  is_final?: boolean;
  is_superseded?: boolean;
  approval_chain_level?: {
    label?: string;
    role?: { name?: string };
  };
  creator?: { name?: string };
};

export type ApprovalHistoryTableProps = {
  approvals?: ApprovalHistoryEntry[];
};

// The decision chip's label: the localized status, "{status} (superseded)" once a later
// resubmission replaced it.
function decisionLabel(approval: ApprovalHistoryEntry) {
  const status = String(approval.status || '').toLowerCase();
  const label = decisionLabels[status];
  if (approval.is_superseded) {
    return format(t.superseded, { status: label ?? String(approval.status) });
  }
  return (label ?? approval.status) || '-';
}

// Port of live-repo projectManagement/approvals/ApprovalHistoryTable.tsx: the read-only record
// of a claim's / certificate's approval decisions (who decided what, when, with what remarks),
// shown wherever the full document is previewed. Web's table rows become one card per decision.
// Nothing here reads a screen-level context, so it works inside dialogs (Portals).
export default function ApprovalHistoryTable({ approvals }: ApprovalHistoryTableProps) {
  const { palette } = useAppTheme();
  if (!approvals?.length) return null;

  return (
    <View style={styles.wrapper}>
      <Text accessibilityRole="header" style={[styles.title, { color: palette.textPrimary }]}>
        {t.approvalHistory}
      </Text>
      {approvals.map((approval, index) => {
        const status = String(approval.status || '').toLowerCase();
        const level =
          approval.approval_chain_level?.role?.name || approval.approval_chain_level?.label || '-';

        return (
          <View
            key={approval.id ?? index}
            style={[styles.card, { backgroundColor: palette.paper, borderColor: palette.divider }]}
          >
            <HistoryField label={t.level} value={level} />
            <HistoryField
              label={t.decision}
              value={
                <ToneChip
                  label={decisionLabel(approval)}
                  tone={statusTone(DECISION_TONE, status)}
                />
              }
            />
            <HistoryField label={t.remarks} value={approval.remarks || '-'} />
            <HistoryField
              label={t.date}
              value={approval.approval_date ? readableDate(approval.approval_date, false) : '-'}
            />
            <HistoryField label={t.by} value={approval.creator?.name || '-'} />
          </View>
        );
      })}
    </View>
  );
}

// A column label on the left, the cell on the right.
function HistoryField({ label, value }: { label: string; value: React.ReactNode }) {
  const { palette } = useAppTheme();

  return (
    <View style={styles.field}>
      <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>{label}</Text>
      {typeof value === 'string' ? (
        <Text style={[styles.fieldValue, { color: palette.textPrimary }]}>{value}</Text>
      ) : (
        <View style={styles.fieldNode}>{value}</View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 8, marginBottom: 24 },
  title: { fontFamily: fonts.semiBold, fontSize: 16, textAlign: 'center', marginBottom: 4 },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 10, padding: 12, gap: 6 },
  field: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  fieldLabel: { width: 72, fontSize: 12 },
  fieldValue: { flex: 1, fontSize: 14 },
  fieldNode: { flex: 1, alignItems: 'flex-start' },
});
