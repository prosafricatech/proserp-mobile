import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Switch, Text } from 'react-native-paper';
import { dictionary, format } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';

// Port of live-repo accounts/transactions/payments/PayrollPaymentLinesSwitch.tsx.

type SalaryPaymentItem = {
  debit_ledger_id?: number;
  credit_ledger_id?: number | null;
  debitLedgerName?: string;
  description?: string;
  amount: number;
};

type SalaryPaymentVoucher<T extends SalaryPaymentItem> = {
  payroll_salary_payment?: boolean;
  items: T[];
};

// Web wording, kept for the PDF (document labels stay English like web).
const englishDescription = (count: number) =>
  `Net salary payment - ${count} ${count === 1 ? 'employee' : 'employees'}`;

// The on-screen wording in the active language.
export const localizedSalaryDescription = (count: number) =>
  format(
    count === 1
      ? dictionary.accountsExtra.transactions.paymentPreview.netSalaryOne
      : dictionary.accountsExtra.transactions.paymentPreview.netSalaryMany,
    { count }
  );

// A payroll net-salary payment has one line per employee. This collapses them into one line per
// ledger (normally the one Salary Payable line) carrying the full amount, for the voucher view
// that shouldn't list every employee. The data itself isn't touched and the total is unchanged.
export function collapseSalaryPaymentItems<
  T extends SalaryPaymentItem,
  V extends SalaryPaymentVoucher<T>,
>(voucher: V, describe: (count: number) => string = englishDescription): V {
  if (!voucher?.payroll_salary_payment) return voucher;

  const groups = new Map<string, { first: T; amount: number; count: number }>();
  voucher.items.forEach((item) => {
    const key = `${item.debit_ledger_id ?? item.debitLedgerName}|${item.credit_ledger_id ?? ''}`;
    const group = groups.get(key);
    if (group) {
      group.amount += Number(item.amount) || 0;
      group.count += 1;
    } else {
      groups.set(key, { first: item, amount: Number(item.amount) || 0, count: 1 });
    }
  });

  return {
    ...voucher,
    items: Array.from(groups.values()).map(({ first, amount, count }) => ({
      ...first,
      description: describe(count),
      amount: Math.round(amount * 100) / 100,
    })),
  };
}

// The "Employee-wise lines" switch: off = one total line, on = a line per employee.
export function EmployeeLinesSwitch({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const { palette } = useAppTheme();
  const label = dictionary.accountsExtra.transactions.paymentPreview.employeeLines;

  return (
    <View style={styles.row}>
      <Text style={{ color: palette.textPrimary }}>{label}</Text>
      <Switch value={checked} onValueChange={onChange} accessibilityLabel={label} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
});
