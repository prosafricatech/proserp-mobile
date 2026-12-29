import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type { Certificate } from '../../../../../../../../api/modules/projectManagement/types';
import type { Organization } from '../../../../../../../../auth/types';
import { documentColors } from '../../../../../../../../components/documents/documentHtml';
import { dictionary, format } from '../../../../../../../../i18n';
import { fonts } from '../../../../../../../../theme/palette';
import { useAppTheme } from '../../../../../../../../theme/ThemeProvider';
import { readableDate } from '../../../../../../../dashboard/format';
import ApprovalHistoryTable from '../../../../../../shared/ApprovalHistoryTable';
import {
  certificateSummary,
  certifiedItems,
  FIXED_2,
  formatNumber,
  MIN_2,
} from './certificateHtml';

const t = dictionary.projectManagement.documents.certificate;

type Cell = [label: string, value: string];

type Props = {
  certificate: Certificate;
  organization: Organization;
};

// Port of live-repo projectManagement/projects/profile/subcontracts/tabs/certificatesTab/preview/
// CertificateOnScreen.tsx: the subcontract certificate on screen. Web's tables become cards: the
// summary keeps its S/N | Particulars | Amount rows; each certified item shows its Price Schedule,
// Quantity and Amount column groups as three-figure blocks, and the totals row sits in the
// organization colour. Web's isFromProcessApproval only stretches the summary to the full width,
// which it always has on a phone.
export default function CertificateOnScreen({ certificate, organization }: Props) {
  const { palette, isDark } = useAppTheme();
  const { main: mainColor, contrast: contrastText } = documentColors(organization);
  const headerColor = isDark ? '#29f096' : mainColor;
  const currencyCode = certificate.currency?.code || 'TZS';
  const amountHeader = format(t.amountCurrency, { currency: currencyCode });

  const summary = certificateSummary(certificate);
  const { rows, totals } = certifiedItems(certificate);

  const stripe = (index: number) =>
    index % 2 === 1 ? (isDark ? '#333' : '#f9f9f9') : 'transparent';

  // ---- Shared pieces ----
  // One of web's column groups: its heading, then the label / figure cells.
  const figureGroup = (
    title: string,
    cells: Cell[],
    color: string = palette.textPrimary,
    labelColor: string = palette.textSecondary
  ) => (
    <View style={styles.group}>
      <Text style={[styles.groupTitle, { color: labelColor }]}>{title}</Text>
      <View style={styles.cells}>
        {cells.map(([label, value], index) => (
          <View key={index} style={styles.cell}>
            <Text style={[styles.cellLabel, { color: labelColor }]}>{label}</Text>
            <Text style={[styles.cellValue, { color }]}>{value}</Text>
          </View>
        ))}
      </View>
    </View>
  );

  const infoField = (label: string, value?: string) => (
    <View style={styles.infoField}>
      <Text variant="labelMedium" style={{ color: palette.textSecondary }}>
        {label}
      </Text>
      <Text style={[styles.infoValue, { color: palette.textPrimary }]}>{value}</Text>
    </View>
  );

  return (
    <View>
      {/* ==================== Header ==================== */}
      <View style={styles.header}>
        <Text style={[styles.title, { color: headerColor }]}>{t.certificateUpper}</Text>
        <Text style={[styles.number, { color: palette.textPrimary }]}>
          {certificate.certificateNo}
        </Text>
        {certificate.supplier_invoice?.invoiceNo ? (
          <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
            {format(t.bill, { billNo: certificate.supplier_invoice.invoiceNo })}
          </Text>
        ) : null}
      </View>

      {/* ==================== Certificate Info ==================== */}
      <View style={styles.info}>
        {infoField(
          t.certificateDate,
          readableDate(certificate.certificate_date ?? undefined, false)
        )}
        {infoField(t.subcontractor, certificate.subcontractor?.name)}
        {certificate.remarks ? infoField(t.remarks, certificate.remarks) : null}
      </View>

      {/* ==================== Summary Table ==================== */}
      <Text
        accessibilityRole="header"
        style={[styles.sectionTitle, { color: palette.textPrimary }]}
      >
        {t.summary}
      </Text>
      <View style={[styles.table, { borderColor: palette.divider }]}>
        <View style={[styles.bar, { backgroundColor: mainColor }]}>
          <Text style={[styles.serial, styles.bold, { color: contrastText }]}>{t.sn}</Text>
          <Text style={[styles.flex, styles.bold, { color: contrastText }]}>{t.particulars}</Text>
          <Text style={[styles.amount, styles.bold, { color: contrastText }]}>{amountHeader}</Text>
        </View>
        {summary.items.map((item, index) => (
          <View key={item.key} style={[styles.summaryRow, { backgroundColor: stripe(index) }]}>
            <Text style={[styles.serial, { color: palette.textPrimary }]}>{`${index + 1}.`}</Text>
            <View style={styles.flex}>
              <Text style={[styles.medium, { color: palette.textPrimary }]}>{item.particular}</Text>
              {item.ledgerName ? (
                <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                  {`(${item.ledgerName})`}
                </Text>
              ) : null}
            </View>
            <Text
              style={[
                styles.amount,
                styles.bold,
                { color: item.type === 'deduction' ? palette.error : palette.success },
              ]}
            >
              {formatNumber(item.amount, FIXED_2)}
            </Text>
          </View>
        ))}
        <View style={[styles.bar, styles.totalBar, { backgroundColor: mainColor }]}>
          <Text style={[styles.flex, styles.center, { color: contrastText }]}>
            {format(t.grandTotalCurrency, { currency: currencyCode })}
          </Text>
          <Text style={[styles.amount, { color: contrastText }]}>
            {formatNumber(summary.grandTotal, MIN_2)}
          </Text>
        </View>
      </View>

      {/* ==================== Certified Items Table ==================== */}
      <Text accessibilityRole="header" style={[styles.itemsTitle, { color: palette.textPrimary }]}>
        {t.certifiedItems}
      </Text>
      <View style={[styles.table, { borderColor: palette.divider }]}>
        <View style={[styles.bar, { backgroundColor: mainColor }]}>
          <Text style={[styles.serial, styles.bold, { color: contrastText }]}>{t.sn}</Text>
          <Text style={[styles.flex, styles.bold, { color: contrastText }]}>{t.description}</Text>
          <Text style={[styles.unit, styles.bold, { color: contrastText }]}>{t.unit}</Text>
        </View>
        {rows.map((row, index) => (
          <View key={row.key} style={[styles.row, { backgroundColor: stripe(index) }]}>
            <View style={styles.rowHead}>
              <Text style={[styles.serial, { color: palette.textPrimary }]}>{`${index + 1}.`}</Text>
              <Text style={[styles.flex, { color: palette.textPrimary }]}>{row.description}</Text>
              <Text style={[styles.unit, { color: palette.textPrimary }]}>{row.unit}</Text>
            </View>
            {figureGroup(t.priceSchedule, [
              [t.qty, formatNumber(row.contractQty)],
              [t.unitRate, formatNumber(row.unitRate)],
              [t.amount, formatNumber(row.contractAmount, MIN_2)],
            ])}
            {figureGroup(t.quantity, [
              [t.previous, formatNumber(row.previousQty)],
              [t.present, formatNumber(row.presentQty)],
              [t.cumulative, formatNumber(row.cumulativeQty)],
            ])}
            {figureGroup(amountHeader, [
              [t.previous, formatNumber(row.previousAmount, MIN_2)],
              [t.present, formatNumber(row.presentAmount, MIN_2)],
              [t.cumulative, formatNumber(row.cumulativeAmount, MIN_2)],
            ])}
          </View>
        ))}
        {/* Grand Total row: web's label spans the first five columns, then the contract amount
            and the three amounts. */}
        <View style={[styles.totals, { backgroundColor: mainColor }]}>
          <Text style={{ color: contrastText }}>
            {format(t.grandTotalUpper, { currency: currencyCode })}
          </Text>
          {figureGroup(
            t.priceSchedule,
            [[t.amount, formatNumber(totals.contractAmount, MIN_2)]],
            contrastText,
            contrastText
          )}
          {figureGroup(
            amountHeader,
            [
              [t.previous, formatNumber(totals.previousAmount, MIN_2)],
              [t.present, formatNumber(totals.presentAmount, MIN_2)],
              [t.cumulative, formatNumber(totals.cumulativeAmount, MIN_2)],
            ],
            contrastText,
            contrastText
          )}
        </View>
      </View>

      <ApprovalHistoryTable approvals={certificate.approvals} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bold: { fontFamily: fonts.bold },
  medium: { fontFamily: fonts.medium },
  center: { textAlign: 'center' },
  header: { alignItems: 'center', gap: 6, marginTop: 4, marginBottom: 20 },
  title: { fontFamily: fonts.bold, fontSize: 28, textAlign: 'center' },
  number: { fontFamily: fonts.bold, fontSize: 20, textAlign: 'center' },
  subtitle: { fontSize: 15, textAlign: 'center' },
  info: { gap: 12, marginBottom: 20 },
  infoField: { gap: 2 },
  infoValue: { fontFamily: fonts.medium, fontSize: 17 },
  sectionTitle: { fontFamily: fonts.medium, fontSize: 18, textAlign: 'center', marginBottom: 10 },
  itemsTitle: { fontFamily: fonts.medium, fontSize: 20, textAlign: 'center', marginBottom: 12 },
  table: { borderWidth: 1, borderRadius: 8, overflow: 'hidden', marginBottom: 24 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  totalBar: { paddingVertical: 12 },
  serial: { width: 32 },
  amount: { width: 120, textAlign: 'right' },
  unit: { width: 56, textAlign: 'center' },
  summaryRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 10, paddingVertical: 10 },
  row: { paddingHorizontal: 10, paddingVertical: 10, gap: 8 },
  rowHead: { flexDirection: 'row', gap: 8 },
  group: { gap: 2, paddingLeft: 40 },
  groupTitle: { fontFamily: fonts.semiBold, fontSize: 12 },
  cells: { flexDirection: 'row', gap: 8 },
  cell: { flex: 1, alignItems: 'flex-end' },
  cellLabel: { fontSize: 11, textAlign: 'right' },
  cellValue: { fontSize: 13, textAlign: 'right' },
  totals: { paddingHorizontal: 10, paddingVertical: 12, gap: 6 },
});
