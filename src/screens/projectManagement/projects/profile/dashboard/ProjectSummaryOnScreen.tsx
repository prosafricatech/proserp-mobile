// Port of live-repo projectManagement/projects/profile/dashboard/ProjectLiabilitiesOnScreen.jsx
// and ProjectInventoryValueOnScreen.jsx (the same list): one row per creditor / debtor group and
// ledger, or per product category, then the total. Mobile indents the liabilities rows by their
// tree level and bolds the groups, like the PDF.
import React from 'react';
import { View } from 'react-native';
import ReportNotice from '../../../../pos/reports/shared/ReportNotice';
import { formatCurrency, type SummaryRow } from './dashboardData';
import { AmountRow } from './dashboardUi';

const INDENT = 16;

export default function ProjectSummaryOnScreen({
  rows,
  total,
  currencyCode,
  emptyMessage,
  totalLabel,
}: {
  rows: SummaryRow[];
  total: number;
  currencyCode?: string;
  emptyMessage: string;
  totalLabel: string;
}) {
  return (
    <View>
      {rows.length ? (
        rows.map((row, index) => (
          <AmountRow
            key={`${row.label}-${index}`}
            label={row.label}
            amount={formatCurrency(row.value, currencyCode)}
            bold={row.isGroup}
            indent={(row.level ?? 0) * INDENT}
          />
        ))
      ) : (
        <ReportNotice message={emptyMessage} />
      )}
      <AmountRow label={totalLabel} amount={formatCurrency(total, currencyCode)} bold />
    </View>
  );
}
