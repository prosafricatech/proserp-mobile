// Port of live-repo projectManagement/projects/profile/subcontracts/tabs/certificatesTab/
// CertificatesListItem.tsx: one certificate of a subcontract. Its date, number ("Draft / Pending"
// until it has one) with the status (the Supplier Bill once invoiced), remarks, total, and the
// approval and row actions.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type { Certificate } from '../../../../../../../api/modules/projectManagement/types';
import { dictionary } from '../../../../../../../i18n';
import { fonts } from '../../../../../../../theme/palette';
import { useAppTheme } from '../../../../../../../theme/ThemeProvider';
import { readableDate } from '../../../../../../dashboard/format';
import { CERTIFICATES_STATUS_TONE, statusTone } from '../../../../../shared/documentStatus';
import InvoiceLinkChip from '../../../../../shared/InvoiceLinkChip';
import ToneChip from '../../../../../shared/ToneChip';
import CertificateApprovalsActionTail from './CertificateApprovalsActionTail';
import CertificateItemActions from './CertificateItemActions';
import { certificateTotalLabel } from './certificateTotal';

const t = dictionary.projectManagement.certificates;
const tips = dictionary.tooltips;

type Props = {
  certificate: Certificate;
  onNotice: (message: string, isError?: boolean) => void;
};

export default function CertificatesListItem({ certificate, onNotice }: Props) {
  const { palette } = useAppTheme();
  const date = certificate.certificate_date
    ? readableDate(certificate.certificate_date, false)
    : '—';
  const certificateNo = certificate.certificateNo || t.draftPending;
  const total = certificateTotalLabel(certificate);

  return (
    <View style={[styles.row, { borderColor: palette.divider }]}>
      <View style={styles.line}>
        <Text
          accessibilityLabel={`${tips.certificateDate}: ${date}`}
          style={[styles.date, { color: palette.textPrimary }]}
        >
          {date}
        </Text>
        <Text
          accessibilityLabel={`${tips.certifiedTotalAmount}: ${total}`}
          style={[styles.total, { color: palette.textPrimary }]}
        >
          {total}
        </Text>
      </View>

      <View style={styles.numberLine}>
        <Text
          accessibilityLabel={`${tips.certificateNumber}: ${certificateNo}`}
          style={{ color: palette.textSecondary }}
        >
          {certificateNo}
        </Text>
        {certificate.status === 'invoiced' ? (
          <InvoiceLinkChip
            kind="supplier"
            documentNo={certificate.supplier_invoice?.invoiceNo}
            tooltip={t.invoiced}
          />
        ) : certificate.approval_chain && certificate.status_label ? (
          <ToneChip
            label={certificate.status_label}
            tone={statusTone(CERTIFICATES_STATUS_TONE, certificate.status)}
            accessibilityLabel={`${tips.status}: ${certificate.status_label}`}
          />
        ) : certificate.status === 'draft' ? (
          <ToneChip label={t.draft} tone="warning" />
        ) : null}
      </View>

      {certificate.remarks ? (
        <Text numberOfLines={2} style={{ color: palette.textPrimary }}>
          {certificate.remarks}
        </Text>
      ) : null}

      <View style={styles.actions}>
        <CertificateApprovalsActionTail certificate={certificate} onNotice={onNotice} />
        <CertificateItemActions certificate={certificate} onNotice={onNotice} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 8, paddingTop: 8, gap: 4 },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  date: { fontFamily: fonts.semiBold, fontSize: 15 },
  total: { fontFamily: fonts.semiBold, fontSize: 16, flexShrink: 1, textAlign: 'right' },
  numberLine: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
  },
});
