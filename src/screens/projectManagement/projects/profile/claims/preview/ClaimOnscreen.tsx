import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type { Claim } from '../../../../../../api/modules/projectManagement/types';
import type { Organization } from '../../../../../../auth/types';
import { documentColors } from '../../../../../../components/documents/documentHtml';
import { dictionary, format } from '../../../../../../i18n';
import { fonts } from '../../../../../../theme/palette';
import { useAppTheme } from '../../../../../../theme/ThemeProvider';
import { readableDate } from '../../../../../dashboard/format';
import ApprovalHistoryTable from '../../../../shared/ApprovalHistoryTable';
import { claimDerivations, claimSummary, FIXED_2, formatNumber, MIN_2 } from './claimHtml';

const t = dictionary.projectManagement.documents.claim;

// MUI action.hover, the shade of web's odd rows.
const hoverShade = (isDark: boolean) => (isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.04)');

// ClaimOnscreen formatAmount: two decimals with the minus sign in front.
const signedAmount = (amount: number) => {
  const formatted = formatNumber(Math.abs(amount), FIXED_2);
  return amount < 0 ? `-${formatted}` : formatted;
};

type Cell = [label: string, value: string];

type Props = {
  claim: Claim;
  organization: Organization;
};

// Port of live-repo projectManagement/projects/profile/claims/ClaimOnscreen.tsx: the payment
// claim on screen. Web's tables become cards: the summary keeps its S/N | Particulars | Amount
// rows; each claim derivation row shows its Price Schedule, Quantity and Amount column groups as
// three-figure blocks, and the totals row sits in the organization colour.
export default function ClaimOnscreen({ claim, organization }: Props) {
  const { palette, isDark } = useAppTheme();
  const { main: mainColor, contrast: contrastText } = documentColors(organization);
  const headerColor = isDark ? '#29f096' : mainColor;
  const currencyCode = claim.currency?.code || 'TZS';
  const amountHeader = format(t.amountWithCurrency, { currency: currencyCode });

  const summary = claimSummary(claim);
  const { rows, totals } = claimDerivations(claim, { deliverableUnitFallback: true });

  const stripe = (index: number) => (index % 2 === 1 ? hoverShade(isDark) : 'transparent');

  // ---- Shared pieces ----
  const caption = (text: string) => (
    <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
      {text}
    </Text>
  );

  // One of web's column groups: its heading, then three label / figure cells.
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

  // Web shows the claim date in medium weight and the remarks in the regular one.
  const infoField = (label: string, value: string, medium = false) => (
    <View style={styles.infoField}>
      <Text variant="labelMedium" style={{ color: palette.textSecondary }}>
        {label}
      </Text>
      <Text style={[medium && styles.medium, { color: palette.textPrimary }]}>{value}</Text>
    </View>
  );

  return (
    <View>
      {/* ==================== Header ==================== */}
      <View style={styles.header}>
        <Text style={[styles.title, { color: headerColor }]}>{t.paymentClaim.toUpperCase()}</Text>
        <Text style={[styles.number, { color: palette.textPrimary }]}>{claim.claimNo}</Text>
        {claim.customer_invoice?.invoiceNo ? (
          <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
            {`${t.invoice}: ${claim.customer_invoice.invoiceNo}`}
          </Text>
        ) : null}
        {claim.project?.name ? (
          <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
            {`${t.project}: ${claim.project.name}`}
          </Text>
        ) : null}
      </View>

      {/* ==================== Claim Info ==================== */}
      <View style={styles.info}>
        {infoField(t.claimDate, readableDate(claim.claim_date, false), true)}
        {claim.remarks ? infoField(t.remarks, claim.remarks) : null}
      </View>

      {/* ==================== Summary Table ==================== */}
      <Text accessibilityRole="header" style={[styles.sectionTitle, { color: headerColor }]}>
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
              <Text style={{ color: palette.textPrimary }}>{item.particular}</Text>
              {item.ledgerName ? caption(`(${item.ledgerName})`) : null}
            </View>
            <Text
              style={[
                styles.amount,
                styles.medium,
                { color: item.type === 'deduction' ? palette.error : palette.textPrimary },
              ]}
            >
              {signedAmount(item.amount)}
            </Text>
          </View>
        ))}
        <View style={[styles.bar, { backgroundColor: mainColor }]}>
          <Text style={[styles.flex, styles.bold, styles.center, { color: contrastText }]}>
            {format(t.grandTotalWithCurrency, { currency: currencyCode })}
          </Text>
          <Text style={[styles.amount, styles.bold, { color: contrastText }]}>
            {formatNumber(summary.grandTotal, FIXED_2)}
          </Text>
        </View>
      </View>

      {/* ==================== Claim Derivations Table ==================== */}
      <Text accessibilityRole="header" style={[styles.sectionTitle, { color: headerColor }]}>
        {t.claimDerivations}
      </Text>
      <View style={[styles.table, { borderColor: palette.divider }]}>
        <View style={[styles.bar, { backgroundColor: mainColor }]}>
          <Text style={[styles.serial, styles.bold, { color: contrastText }]}>{t.sn}</Text>
          <Text style={[styles.flex, styles.bold, { color: contrastText }]}>{t.description}</Text>
          <Text style={[styles.unit, styles.bold, { color: contrastText }]}>{t.unit}</Text>
        </View>
        {rows.map((row, index) => (
          <View key={row.sn} style={[styles.row, { backgroundColor: stripe(index) }]}>
            <View style={styles.rowHead}>
              <Text style={[styles.serial, { color: palette.textPrimary }]}>{`${row.sn}.`}</Text>
              <View style={styles.flex}>
                <Text style={{ color: palette.textPrimary }}>{row.description}</Text>
                {row.ledger ? caption(`(${row.ledger})`) : null}
                {row.remarks ? caption(`(${row.remarks})`) : null}
              </View>
              <Text style={[styles.unit, { color: palette.textPrimary }]}>{row.unit}</Text>
            </View>
            {/* WEB-QUIRK: the Price Schedule's Qty and Amount are the present quantity and
                amount. */}
            {figureGroup(t.priceSchedule, [
              [t.qty, formatNumber(row.presentQty)],
              [t.rate, formatNumber(row.unitRate, MIN_2)],
              [t.amount, formatNumber(row.presentAmount, MIN_2)],
            ])}
            {figureGroup(t.quantity, [
              [t.prevQty, formatNumber(row.previousQty)],
              [t.presQty, formatNumber(row.presentQty)],
              [t.cumQty, formatNumber(row.cumulativeQty)],
            ])}
            {figureGroup(amountHeader, [
              [t.prevAmt, formatNumber(row.previousAmount, MIN_2)],
              [t.presAmt, formatNumber(row.presentAmount, MIN_2)],
              [t.cumAmt, formatNumber(row.cumulativeAmount, MIN_2)],
            ])}
          </View>
        ))}
        {/* Grand Total row: web's label spans the first nine columns, then the three amounts. */}
        <View style={[styles.totals, { backgroundColor: mainColor }]}>
          <Text style={[styles.bold, { color: contrastText }]}>
            {format(t.grandTotalUpper, { currency: currencyCode })}
          </Text>
          {figureGroup(
            amountHeader,
            [
              [t.prevAmt, formatNumber(totals.previousAmount, MIN_2)],
              [t.presAmt, formatNumber(totals.presentAmount, MIN_2)],
              [t.cumAmt, formatNumber(totals.cumulativeAmount, MIN_2)],
            ],
            contrastText,
            contrastText
          )}
        </View>
      </View>

      <ApprovalHistoryTable approvals={claim.approvals} />

      {/* ==================== Signature ==================== */}
      <View style={styles.signature}>
        <Text style={[styles.signatureLabel, { color: headerColor }]}>{`${t.preparedBy}:`}</Text>
        <Text style={[styles.medium, { color: palette.textPrimary }]}>{claim.creator?.name}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bold: { fontFamily: fonts.bold },
  medium: { fontFamily: fonts.medium },
  center: { textAlign: 'center' },
  header: { alignItems: 'center', gap: 4, marginTop: 4, marginBottom: 20 },
  title: { fontFamily: fonts.bold, fontSize: 24, textAlign: 'center' },
  number: { fontFamily: fonts.bold, fontSize: 18, textAlign: 'center' },
  subtitle: { fontSize: 15, textAlign: 'center' },
  info: { gap: 12, marginBottom: 20 },
  infoField: { gap: 2 },
  sectionTitle: { fontFamily: fonts.semiBold, fontSize: 17, textAlign: 'center', marginBottom: 8 },
  table: { borderWidth: 1, borderRadius: 8, overflow: 'hidden', marginBottom: 24 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  serial: { width: 32 },
  amount: { width: 120, textAlign: 'right' },
  unit: { width: 56, textAlign: 'center' },
  summaryRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 10, paddingVertical: 8 },
  row: { paddingHorizontal: 10, paddingVertical: 10, gap: 8 },
  rowHead: { flexDirection: 'row', gap: 8 },
  group: { gap: 2, paddingLeft: 40 },
  groupTitle: { fontFamily: fonts.semiBold, fontSize: 12 },
  cells: { flexDirection: 'row', gap: 8 },
  cell: { flex: 1, alignItems: 'flex-end' },
  cellLabel: { fontSize: 11, textAlign: 'right' },
  cellValue: { fontSize: 13, textAlign: 'right' },
  totals: { paddingHorizontal: 10, paddingVertical: 10, gap: 6 },
  signature: { alignItems: 'center', gap: 2, marginTop: 24, marginBottom: 8 },
  signatureLabel: { fontFamily: fonts.bold, fontSize: 15 },
});
