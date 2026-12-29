// Port of the Inventory Value card of live-repo projectManagement/projects/profile/dashboard/
// ProjectDashboard.jsx: the value of the project's stock per product category on the latest day.
// The total opens the inventory value document (trend, on screen, PDF, Excel).
import React from 'react';
import type { Project } from '../../../../../api/modules/projectManagement/types';
import { dictionary } from '../../../../../i18n';
import ReportNotice from '../../../../pos/reports/shared/ReportNotice';
import { formatAmount, inventorySnapshotRows, type SummaryRow } from './dashboardData';
import { AmountRow, CardLoading, DashboardCard, TotalRow } from './dashboardUi';
import { useProjectInventoryValue } from './useProjectInventoryValue';

const t = dictionary.projectManagement.dashboard;

export type InventoryDocument = { rows: SummaryRow[]; total: number };

export default function ProjectInventoryValueCard({
  project,
  onOpenDocument,
}: {
  project: Project;
  // Web handleOpenDocumentDialog('inventory').
  onOpenDocument: (document: InventoryDocument) => void;
}) {
  const inventoryQuery = useProjectInventoryValue(project, 'day');

  // The latest day's values, one row per product category.
  const values = inventoryQuery.data ?? [];
  const snapshot = values[values.length - 1];
  const rows = inventorySnapshotRows(snapshot);
  const total = snapshot?.total ?? 0;
  const canOpenDocument = rows.length > 0;

  return (
    <DashboardCard icon="package-variant-closed" title={t.inventoryValue}>
      {inventoryQuery.isLoading ? (
        <CardLoading />
      ) : snapshot ? (
        rows.map((row) => (
          <AmountRow key={row.label} label={row.label} amount={formatAmount(row.value)} />
        ))
      ) : (
        <ReportNotice message={t.noInventoryValuesNow} />
      )}

      {snapshot ? (
        <TotalRow
          label={t.total}
          amount={formatAmount(total)}
          onPress={canOpenDocument ? () => onOpenDocument({ rows, total }) : undefined}
        />
      ) : null}
    </DashboardCard>
  );
}
