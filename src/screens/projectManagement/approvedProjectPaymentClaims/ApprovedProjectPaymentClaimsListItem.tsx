import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Chip, Icon, Text } from 'react-native-paper';
import type { Claim, DeliverableGroup } from '../../../api/modules/projectManagement/types';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { readableDate } from '../../dashboard/format';
import ProjectClaimApprovalsActionTail from '../projects/profile/claims/ProjectClaimApprovalsActionTail';
import ProjectClaimItemActions from '../projects/profile/claims/ProjectClaimItemActions';
import ApprovalHistoryTable from '../shared/ApprovalHistoryTable';
import { APPROVED_LIST_STATUS_TONE, statusTone } from '../shared/documentStatus';
import InvoiceLinkChip from '../shared/InvoiceLinkChip';
import ToneChip from '../shared/ToneChip';

const c = dictionary.projectManagement.claims;
const approvedClaims = dictionary.projectManagement.core.approvedClaims;
const tips = dictionary.tooltips;

// WEB-QUIRK: outside a project web's claim form has no project profile, so editing a claim from
// this list offers no deliverables to pick (the claim keeps its own lines and project_id).
const NO_DELIVERABLE_GROUPS: DeliverableGroup[] = [];

// Web: total_amount as en-US currency with 2 decimals (USD when the claim has no currency).
const totalAmount = (claim: Claim) => {
  if (claim.total_amount == null) return '—';
  const code = claim.currency?.code || 'USD';
  const value = Number(claim.total_amount);
  try {
    return value.toLocaleString('en-US', {
      style: 'currency',
      currency: code,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  } catch {
    return `${code} ${value.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
};

type Props = {
  claim: Claim;
  onNotice: (message: string, isError?: boolean) => void;
};

// Port of live-repo projectManagement/approvedProjectPaymentClaims/
// ApprovedProjectPaymentClaimsListItem.tsx: a compact claim summary (number, date, project,
// client, remarks, total, status) that expands to the claim's approval and claim actions and its
// approval history.
export default function ApprovedProjectPaymentClaimsListItem({ claim, onNotice }: Props) {
  const { palette } = useAppTheme();
  const [expanded, setExpanded] = useState(false);

  const claimNo = claim.claimNo || approvedClaims.draftPending;
  const date = claim.claim_date ? readableDate(claim.claim_date) : '—';
  const projectName = claim.project?.name || '—';
  const remarks = claim.remarks || '—';
  const total = totalAmount(claim);
  // WEB-QUIRK: without a status_label the backend's raw status (e.g. "in_review") is shown.
  const statusLabel = claim.status_label || claim.status || '—';

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: palette.paper, borderColor: palette.divider },
        expanded && { borderTopColor: palette.primary },
      ]}
    >
      <Pressable
        onPress={() => setExpanded((current) => !current)}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        style={styles.summary}
      >
        <View
          style={[
            styles.expandIcon,
            { borderColor: expanded ? palette.primary : palette.textSecondary },
          ]}
        >
          <Icon
            source={expanded ? 'minus' : 'plus'}
            size={14}
            color={expanded ? palette.primary : palette.textSecondary}
          />
        </View>

        <View style={styles.body}>
          <Text
            numberOfLines={1}
            style={[styles.claimNo, { color: palette.textPrimary }]}
            accessibilityLabel={`${tips.claimNumber}: ${claimNo}`}
          >
            {claimNo}
          </Text>
          <Text
            variant="bodySmall"
            style={{ color: palette.textSecondary }}
            accessibilityLabel={`${tips.claimDate}: ${date}`}
          >
            {date}
          </Text>

          <Text
            numberOfLines={1}
            style={[styles.project, { color: palette.textPrimary }]}
            accessibilityLabel={`${tips.project}: ${projectName}`}
          >
            {projectName}
          </Text>
          {claim.client?.name ? (
            <Chip compact style={styles.chip} textStyle={styles.chipText} ellipsizeMode="tail">
              {claim.client.name}
            </Chip>
          ) : null}

          <Text
            numberOfLines={1}
            style={{ color: palette.textPrimary }}
            accessibilityLabel={`${tips.remarks}: ${remarks}`}
          >
            {remarks}
          </Text>

          <View style={styles.statusRow}>
            <View accessibilityLabel={tips.status}>
              {claim.status === 'invoiced' ? (
                // Web hardcodes the "Invoiced" tooltip in English.
                <InvoiceLinkChip
                  kind="customer"
                  documentNo={claim.customer_invoice?.invoiceNo}
                  tooltip={c.list.invoiced}
                />
              ) : (
                <ToneChip
                  label={statusLabel}
                  tone={statusTone(APPROVED_LIST_STATUS_TONE, claim.status)}
                  accessibilityLabel={`${tips.status}: ${statusLabel}`}
                />
              )}
            </View>
            <Text
              style={[styles.amount, { color: palette.textPrimary }]}
              accessibilityLabel={`${tips.totalAmount}: ${total}`}
            >
              {total}
            </Text>
          </View>
        </View>
      </Pressable>

      {expanded ? (
        <View style={[styles.details, { borderTopColor: palette.divider }]}>
          <View style={styles.actions}>
            <ProjectClaimApprovalsActionTail claim={claim} onNotice={onNotice} />
            <ProjectClaimItemActions
              claim={claim}
              deliverableGroups={NO_DELIVERABLE_GROUPS}
              onNotice={onNotice}
            />
          </View>
          <ApprovalHistoryTable approvals={claim.approvals} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderTopWidth: 2,
    borderRadius: 12,
    marginBottom: 10,
    overflow: 'hidden',
  },
  summary: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  expandIcon: {
    marginTop: 4,
    width: 22,
    height: 22,
    borderWidth: 1,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flex: 1, gap: 3, minWidth: 0 },
  claimNo: { fontFamily: fonts.semiBold, fontSize: 15 },
  project: { fontFamily: fonts.medium, marginTop: 4 },
  chip: { alignSelf: 'flex-start', maxWidth: '100%' },
  chipText: { fontSize: 12, marginVertical: 2 },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  amount: { fontFamily: fonts.semiBold },
  details: { borderTopWidth: 1, paddingHorizontal: 8, paddingBottom: 8, gap: 8 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end' },
});
