// Port of the on-screen table of live-repo projectManagement/projectStatusReport/
// ProjectStatusReport.tsx. Its 13 columns become one card per project (S/N, name and number,
// then each figure; the five revenue / payment figures keep their percentage underneath), and
// the totals row becomes a last card.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type {
  ProjectStatusReport,
  ProjectStatusReportRow,
} from '../../../../api/modules/projectManagement/types';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { formatAmount, formatPercentage } from './statusReportFormat';

const t = dictionary.projectManagement.core.projectStatusReport;
const c = t.columns;

type Totals = NonNullable<ProjectStatusReport['totals']>;

export default function ProjectStatusReportOnScreen({
  rows,
  totals,
}: {
  rows: ProjectStatusReportRow[];
  totals: Totals;
}) {
  return (
    <View style={styles.list}>
      {rows.map((row, index) => (
        <ProjectCard key={row.id} row={row} serial={index + 1} />
      ))}
      <TotalsCard totals={totals} />
    </View>
  );
}

function ProjectCard({ row, serial }: { row: ProjectStatusReportRow; serial: number }) {
  const { palette } = useAppTheme();

  return (
    <View style={[styles.card, { backgroundColor: palette.paper, borderColor: palette.divider }]}>
      <View style={styles.header}>
        <Text style={[styles.serial, { color: palette.textSecondary }]}>{`${serial}.`}</Text>
        <View style={styles.flex}>
          <Text style={[styles.name, { color: palette.textPrimary }]}>{row.name}</Text>
          <Text style={[styles.caption, { color: palette.textSecondary }]}>{row.projectNo}</Text>
        </View>
      </View>

      <Figure label={c.client} value={row.client || '—'} />
      <Figure label={c.category} value={row.category || '—'} />
      <Figure label={c.contract_value} value={formatAmount(row.contract_value)} />
      <Figure
        label={c.site_implementation_percentage}
        value={formatPercentage(row.site_implementation_percentage)}
      />
      <Figure
        label={c.time_elapsed_percentage}
        value={formatPercentage(row.time_elapsed_percentage)}
      />
      <Figure
        label={c.progressive_revenue}
        value={formatAmount(row.progressive_revenue)}
        percentage={formatPercentage(row.progressive_revenue_percentage)}
      />
      <Figure
        label={c.billed_revenue}
        value={formatAmount(row.billed_revenue)}
        percentage={formatPercentage(row.billed_revenue_percentage)}
      />
      <Figure
        label={c.unbilled_revenue}
        value={formatAmount(row.unbilled_revenue)}
        percentage={formatPercentage(row.unbilled_revenue_percentage)}
      />
      <Figure
        label={c.received_payments}
        value={formatAmount(row.received_payments)}
        percentage={formatPercentage(row.received_payments_percentage)}
      />
      <Figure
        label={c.certified_pending_payment}
        value={formatAmount(row.certified_pending_payment)}
        percentage={formatPercentage(row.certified_pending_payment_percentage)}
      />
      <Figure label={c.outstanding_liabilities} value={formatAmount(row.outstanding_liabilities)} />
    </View>
  );
}

// Web's bold totals row: the amount columns only.
function TotalsCard({ totals }: { totals: Totals }) {
  const { palette } = useAppTheme();

  return (
    <View style={[styles.card, { backgroundColor: palette.paper, borderColor: palette.divider }]}>
      <Text style={[styles.name, { color: palette.textPrimary }]}>{t.total}</Text>
      <Figure bold label={c.contract_value} value={formatAmount(totals.contract_value)} />
      <Figure bold label={c.progressive_revenue} value={formatAmount(totals.progressive_revenue)} />
      <Figure bold label={c.billed_revenue} value={formatAmount(totals.billed_revenue)} />
      <Figure bold label={c.unbilled_revenue} value={formatAmount(totals.unbilled_revenue)} />
      <Figure bold label={c.received_payments} value={formatAmount(totals.received_payments)} />
      <Figure
        bold
        label={c.certified_pending_payment}
        value={formatAmount(totals.certified_pending_payment)}
      />
      <Figure
        bold
        label={c.outstanding_liabilities}
        value={formatAmount(totals.outstanding_liabilities)}
      />
    </View>
  );
}

// A column label on the left; the figure (and web's percentage caption) on the right.
function Figure({
  label,
  value,
  percentage,
  bold = false,
}: {
  label: string;
  value: string;
  percentage?: string;
  bold?: boolean;
}) {
  const { palette } = useAppTheme();

  return (
    <View style={[styles.figure, { borderTopColor: palette.divider }]}>
      <Text style={[styles.label, { color: palette.textSecondary }]}>{label}</Text>
      <View style={styles.values}>
        <Text
          style={[
            styles.value,
            { color: palette.textPrimary, fontFamily: bold ? fonts.bold : fonts.regular },
          ]}
        >
          {value}
        </Text>
        {percentage !== undefined ? (
          <Text style={[styles.caption, { color: palette.textSecondary }]}>{percentage}</Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  flex: { flex: 1 },
  card: { borderWidth: 1, borderRadius: 8, padding: 12 },
  header: { flexDirection: 'row', gap: 8, marginBottom: 6 },
  serial: { fontFamily: fonts.semiBold },
  name: { fontFamily: fonts.semiBold, fontSize: 15 },
  caption: { fontSize: 12 },
  figure: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingVertical: 6,
  },
  label: { flex: 1, fontSize: 13 },
  values: { alignItems: 'flex-end' },
  value: { textAlign: 'right' },
});
