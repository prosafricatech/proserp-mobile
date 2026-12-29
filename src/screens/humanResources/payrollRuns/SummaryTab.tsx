import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Icon, Text } from 'react-native-paper';
import type { EmployeeOption } from '../../../api/modules/humanResources/employees/services';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import EmployeeSelector from '../employees/EmployeeSelector';
import { money2 } from './payrollRunShared';

const t = dictionary.hr.payrollRuns.summary;

export type BreakdownLine = { label: string; amount: number };

type Props = {
  basic_salary?: number;
  employees?: number;
  gross_salary?: number;
  net_salary?: number;
  paye?: number;
  total_allowances?: number;
  total_deductions?: number;
  total_employer_contributions?: number;
  total_employer_cost?: number;
  allowance_breakdown?: BreakdownLine[];
  deduction_breakdown?: BreakdownLine[];
  contribution_breakdown?: BreakdownLine[];
  onSimulate?: (employeeId: number) => void;
  isSimulating?: boolean;
};

function SummaryCard({ label, value }: { label: string; value: string | number }) {
  const { palette } = useAppTheme();
  return (
    <View style={[styles.card, { backgroundColor: palette.paper, borderColor: palette.divider }]}>
      <Text style={[styles.cardLabel, { color: palette.textSecondary }]}>{label}</Text>
      <Text style={[styles.cardValue, { color: palette.textPrimary }]}>{value}</Text>
    </View>
  );
}

// A summary tile that expands to show its per-type breakdown when one is available (starts
// expanded, like web).
function ExpandableSummaryCard({
  label,
  total,
  breakdown,
}: {
  label: string;
  total: number;
  breakdown?: BreakdownLine[];
}) {
  const { palette } = useAppTheme();
  const [expanded, setExpanded] = useState(true);
  if (!breakdown || breakdown.length === 0) {
    return <SummaryCard label={label} value={money2(total)} />;
  }
  return (
    <View style={[styles.card, { backgroundColor: palette.paper, borderColor: palette.divider }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        onPress={() => setExpanded((value) => !value)}
        style={styles.expandHead}
      >
        <View style={styles.flex}>
          <Text style={[styles.cardLabel, { color: palette.textSecondary }]}>{label}</Text>
          <Text style={[styles.cardValue, { color: palette.textPrimary }]}>{money2(total)}</Text>
        </View>
        <Icon
          source={expanded ? 'chevron-up' : 'chevron-down'}
          size={22}
          color={palette.textSecondary}
        />
      </Pressable>
      {expanded
        ? breakdown.map((line, index) => (
            <View
              key={`${line.label}-${index}`}
              style={[styles.line, { borderColor: palette.divider }]}
            >
              <Text variant="bodySmall" style={[styles.flex, { color: palette.textSecondary }]}>
                {line.label}
              </Text>
              <Text variant="bodySmall" style={[styles.lineAmount, { color: palette.textPrimary }]}>
                {money2(line.amount)}
              </Text>
            </View>
          ))
        : null}
    </View>
  );
}

// Port of live-repo humanResources/payrollRuns/SummaryTab.tsx.
export default function SummaryTab({
  basic_salary = 0,
  employees = 0,
  gross_salary = 0,
  net_salary = 0,
  paye = 0,
  total_allowances = 0,
  total_deductions = 0,
  total_employer_contributions = 0,
  total_employer_cost = 0,
  allowance_breakdown,
  deduction_breakdown,
  contribution_breakdown,
  onSimulate,
  isSimulating = false,
}: Props) {
  const [selectedEmployee, setSelectedEmployee] = useState<EmployeeOption | null>(null);

  return (
    <View style={styles.container}>
      {onSimulate ? (
        <View style={styles.simulate}>
          <EmployeeSelector value={selectedEmployee?.id ?? null} onChange={setSelectedEmployee} />
          <Button
            mode="outlined"
            compact
            loading={isSimulating}
            disabled={!selectedEmployee || isSimulating}
            onPress={() => selectedEmployee && onSimulate(Number(selectedEmployee.id))}
          >
            {t.simulatePayslip}
          </Button>
        </View>
      ) : null}

      <SummaryCard label={t.employees} value={employees} />
      <SummaryCard label={t.basicSalary} value={money2(basic_salary)} />
      <SummaryCard label={t.grossSalary} value={money2(gross_salary)} />
      <ExpandableSummaryCard
        label={t.totalAllowances}
        total={total_allowances}
        breakdown={allowance_breakdown}
      />
      <ExpandableSummaryCard
        label={t.totalDeductions}
        total={total_deductions}
        breakdown={deduction_breakdown}
      />
      <ExpandableSummaryCard
        label={t.totalEmployerContributions}
        total={total_employer_contributions}
        breakdown={contribution_breakdown}
      />
      <SummaryCard label={t.paye} value={money2(paye)} />
      <SummaryCard label={t.netSalary} value={money2(net_salary)} />
      {/* Gross salary + employer-side contributions: the true cost to the employer. */}
      <SummaryCard label={t.totalEmployerCost} value={money2(total_employer_cost)} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 10 },
  simulate: { gap: 8 },
  flex: { flex: 1 },
  card: { borderWidth: 1, borderRadius: 10, padding: 12 },
  cardLabel: { fontSize: 14, marginBottom: 2 },
  cardValue: { fontFamily: fonts.semiBold, fontSize: 18 },
  expandHead: { flexDirection: 'row', alignItems: 'center' },
  line: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  lineAmount: { fontFamily: fonts.semiBold },
});
