import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Chip, Text } from 'react-native-paper';
import type { MyHrPayslipListItem } from '../../../../api/modules/humanResources/myHr/payslips/services';
import { dictionary } from '../../../../i18n';
import { fonts, type Palette } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { formatMoney, statusTone, type PayrollTone } from '../../payroll/payrollUtils';
import MyHrPayslipItemAction from './MyHrPayslipItemAction';

const t = dictionary.myHr.payslips;

const toneColor = (tone: PayrollTone, palette: Palette) =>
  tone === 'default' ? palette.textSecondary : palette[tone];

// Port of live-repo humanResources/myHr/payslipsTab/MyHrPayslipsListItem.tsx.
export default function MyHrPayslipsListItem({ payslip }: { payslip: MyHrPayslipListItem }) {
  const { palette } = useAppTheme();
  const period = payslip.run?.period;
  const periodLabel = period ? `${t.months[period.month - 1] || period.month} ${period.year}` : '—';

  // This payslip's own paid state, not the run's: "partially_paid"/"paid" describe the run in
  // aggregate, so an untouched payslip on such a run shows "Unpaid".
  const balanceRemaining = payslip.balance_remaining ?? 0;
  const paidAmount = payslip.paid_amount ?? 0;
  const isPaid = balanceRemaining <= 0.01 && (paidAmount > 0 || payslip.basic_salary > 0);
  const isPartiallyPaid = !isPaid && paidAmount > 0;
  const runStatusRaw = (payslip.run?.status || '').toLowerCase();
  const runIsPaying = ['partially_paid', 'paid'].includes(runStatusRaw);
  const paymentStatusLabel = isPaid
    ? t.status.paid
    : isPartiallyPaid
      ? t.status.partiallyPaid
      : runIsPaying
        ? t.status.unpaid
        : payslip.run?.status_label || payslip.run?.status || '—';
  const tone: PayrollTone = isPaid
    ? 'success'
    : isPartiallyPaid
      ? 'warning'
      : runIsPaying
        ? 'default'
        : statusTone(payslip.run?.status || '');

  return (
    <View style={[styles.card, { backgroundColor: palette.paper, borderColor: palette.divider }]}>
      <View style={styles.row}>
        <View style={styles.shrink}>
          <Text style={[styles.title, { color: palette.textPrimary }]} numberOfLines={1}>
            {periodLabel}
          </Text>
          <Text variant="bodyMedium" style={{ color: palette.textSecondary }} numberOfLines={1}>
            {payslip.contract?.designation?.title || '—'}
          </Text>
        </View>
        <MyHrPayslipItemAction payslipId={payslip.id} />
      </View>

      <View style={styles.figures}>
        <View accessibilityLabel={`${t.basicSalary}: ${formatMoney(payslip.basic_salary)}`}>
          <Text variant="labelSmall" style={{ color: palette.textSecondary }}>
            {t.basicSalary}
          </Text>
          <Text style={{ color: palette.textPrimary }}>{formatMoney(payslip.basic_salary)}</Text>
        </View>
        <View accessibilityLabel={`${t.paye}: ${formatMoney(payslip.paye)}`}>
          <Text variant="labelSmall" style={{ color: palette.textSecondary }}>
            {t.paye}
          </Text>
          <Text style={{ color: palette.textPrimary }}>{formatMoney(payslip.paye)}</Text>
        </View>
        <Chip
          compact
          style={[styles.chip, { backgroundColor: toneColor(tone, palette) }]}
          textStyle={{ color: palette.primaryContrast }}
          accessibilityHint={t.paymentStatus}
        >
          {paymentStatusLabel}
        </Chip>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, padding: 12, marginBottom: 10, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  shrink: { flexShrink: 1, minWidth: 0 },
  title: { fontFamily: fonts.bold, fontSize: 14 },
  figures: { flexDirection: 'row', alignItems: 'center', gap: 20, flexWrap: 'wrap' },
  chip: { marginLeft: 'auto' },
});
