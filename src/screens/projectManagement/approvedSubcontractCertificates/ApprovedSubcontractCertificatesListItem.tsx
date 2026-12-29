// Port of live-repo projectManagement/approvedSubcontractCertificates/
// ApprovedSubcontractCertificatesListItem.tsx: a compact certificate summary (number, date,
// project, subcontractor, remarks, total, status) that expands to the certificate's approval and
// certificate actions and its approval history. Web keeps it visually identical to the payment
// claims list.
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Chip, Icon, Text } from 'react-native-paper';
import type { Certificate } from '../../../api/modules/projectManagement/types';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { readableDate } from '../../dashboard/format';
import CertificateApprovalsActionTail from '../projects/profile/subcontracts/tabs/certificatesTab/CertificateApprovalsActionTail';
import CertificateItemActions from '../projects/profile/subcontracts/tabs/certificatesTab/CertificateItemActions';
import { certificateTotalLabel } from '../projects/profile/subcontracts/tabs/certificatesTab/certificateTotal';
import ApprovalHistoryTable from '../shared/ApprovalHistoryTable';
import { APPROVED_LIST_STATUS_TONE, statusTone } from '../shared/documentStatus';
import InvoiceLinkChip from '../shared/InvoiceLinkChip';
import ToneChip from '../shared/ToneChip';

const t = dictionary.projectManagement.certificates;
const approvedCertificates = dictionary.projectManagement.core.approvedCertificates;
const tips = dictionary.tooltips;

type Props = {
  certificate: Certificate;
  onNotice: (message: string, isError?: boolean) => void;
};

export default function ApprovedSubcontractCertificatesListItem({ certificate, onNotice }: Props) {
  const { palette } = useAppTheme();
  const [expanded, setExpanded] = useState(false);

  const certificateNo = certificate.certificateNo || approvedCertificates.draftPending;
  const date = certificate.certificate_date ? readableDate(certificate.certificate_date) : '—';
  const projectName = certificate.project?.name || '—';
  const remarks = certificate.remarks || '—';
  const total = certificateTotalLabel(certificate);
  // WEB-QUIRK: without a status_label the backend's raw status (e.g. "in_review") is shown.
  const statusLabel = certificate.status_label || certificate.status || '—';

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
            style={[styles.certificateNo, { color: palette.textPrimary }]}
            accessibilityLabel={`${tips.certificateNumber}: ${certificateNo}`}
          >
            {certificateNo}
          </Text>
          <Text
            variant="bodySmall"
            style={{ color: palette.textSecondary }}
            accessibilityLabel={`${tips.certificateDate}: ${date}`}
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
          {certificate.subcontractor?.name ? (
            <Chip
              compact
              style={styles.chip}
              textStyle={styles.chipText}
              ellipsizeMode="tail"
              accessibilityLabel={certificate.subcontractor.name}
            >
              {certificate.subcontractor.name}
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
              {certificate.status === 'invoiced' ? (
                // Web hardcodes the "Invoiced" tooltip in English.
                <InvoiceLinkChip
                  kind="supplier"
                  documentNo={certificate.supplier_invoice?.invoiceNo}
                  tooltip={t.invoiced}
                />
              ) : (
                <ToneChip
                  label={statusLabel}
                  tone={statusTone(APPROVED_LIST_STATUS_TONE, certificate.status)}
                  accessibilityLabel={`${tips.status}: ${statusLabel}`}
                />
              )}
            </View>
            <Text
              style={[styles.amount, { color: palette.textPrimary }]}
              accessibilityLabel={`${tips.certifiedTotalAmount}: ${total}`}
            >
              {total}
            </Text>
          </View>
        </View>
      </Pressable>

      {expanded ? (
        <View style={[styles.details, { borderTopColor: palette.divider }]}>
          <View style={styles.actions}>
            <CertificateApprovalsActionTail certificate={certificate} onNotice={onNotice} />
            <CertificateItemActions certificate={certificate} onNotice={onNotice} />
          </View>
          <ApprovalHistoryTable approvals={certificate.approvals} />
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
  certificateNo: { fontFamily: fonts.semiBold, fontSize: 15 },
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
