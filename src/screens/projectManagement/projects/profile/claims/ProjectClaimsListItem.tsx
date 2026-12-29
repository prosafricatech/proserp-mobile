import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type { Claim, DeliverableGroup } from '../../../../../api/modules/projectManagement/types';
import { dictionary, format } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { currency, readableDate } from '../../../../dashboard/format';
import { PROJECT_CLAIMS_STATUS_TONE, statusTone } from '../../../shared/documentStatus';
import InvoiceLinkChip from '../../../shared/InvoiceLinkChip';
import ToneChip from '../../../shared/ToneChip';
import ProjectClaimApprovalsActionTail from './ProjectClaimApprovalsActionTail';
import ProjectClaimItemActions from './ProjectClaimItemActions';

const c = dictionary.projectManagement.claims;
const tips = dictionary.tooltips;

type Props = {
  claim: Claim;
  projectId: number;
  deliverableGroups: DeliverableGroup[];
  onNotice: (message: string, isError?: boolean) => void;
};

// Port of live-repo projectManagement/projects/profile/claims/ProjectClaimsListItem.tsx: one
// claim of the project (date, number with its status, remarks, amount) with its approval and
// claim actions.
export default function ProjectClaimsListItem({
  claim,
  projectId,
  deliverableGroups,
  onNotice,
}: Props) {
  const { palette } = useAppTheme();
  const date = claim.claim_date ? readableDate(claim.claim_date) : '-';
  const claimNo = claim.claimNo || '-';
  const amount =
    claim.amount != null && claim.currency?.code
      ? currency(Number(claim.amount), claim.currency.code)
      : '-';
  const remarks = claim.remarks || '-';

  // Invoiced: the invoice chip; with an approval chain: the backend's status label; else a
  // draft chip.
  let statusChip: React.ReactNode = null;
  if (claim.status === 'invoiced') {
    statusChip = (
      <InvoiceLinkChip
        kind="customer"
        documentNo={claim.customer_invoice?.invoiceNo}
        tooltip={
          claim.invoice_date
            ? format(c.list.invoicedOn, { date: readableDate(claim.invoice_date) })
            : c.list.invoiced
        }
      />
    );
  } else if (claim.approval_chain && claim.status_label) {
    statusChip = (
      <ToneChip
        label={claim.status_label}
        tone={statusTone(PROJECT_CLAIMS_STATUS_TONE, claim.status)}
      />
    );
  } else if (claim.status === 'draft') {
    statusChip = <ToneChip label={c.list.draft} tone="warning" />;
  }

  return (
    <View style={[styles.card, { backgroundColor: palette.paper, borderColor: palette.divider }]}>
      <View style={styles.header}>
        <View style={styles.titles}>
          <Text
            style={[styles.date, { color: palette.textPrimary }]}
            accessibilityLabel={`${tips.claimDate}: ${date}`}
          >
            {date}
          </Text>
          <View style={styles.numberRow}>
            <Text
              style={{ color: palette.textPrimary }}
              accessibilityLabel={`${tips.claimNo}: ${claimNo}`}
            >
              {claimNo}
            </Text>
            {statusChip}
          </View>
        </View>
        <Text
          style={[styles.amount, { color: palette.textPrimary }]}
          accessibilityLabel={`${tips.amount}: ${amount}`}
        >
          {amount}
        </Text>
      </View>

      <Text
        numberOfLines={2}
        style={{ color: palette.textSecondary }}
        accessibilityLabel={`${tips.remarks}: ${remarks}`}
      >
        {remarks}
      </Text>

      <View style={styles.actions}>
        <ProjectClaimApprovalsActionTail claim={claim} onNotice={onNotice} />
        <ProjectClaimItemActions
          claim={claim}
          projectId={projectId}
          deliverableGroups={deliverableGroups}
          onNotice={onNotice}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingTop: 10,
    marginBottom: 10,
  },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  titles: { flex: 1, gap: 4, minWidth: 0 },
  date: { fontFamily: fonts.semiBold },
  numberRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  amount: { fontFamily: fonts.semiBold },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end' },
});
