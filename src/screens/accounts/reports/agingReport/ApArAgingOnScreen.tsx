import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type {
  AgingGroup,
  AgingLedgerRow,
  ApArAgingData,
} from '../../../../api/modules/accounts/financialReports/otherReportsTypes';
import type { Organization } from '../../../../auth/types';
import { documentColors } from '../../../../components/documents/documentHtml';
import TreeReportGrid, {
  type GridColumn,
  type GridRow,
} from '../../../../components/reports/TreeReportGrid';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { negligibleFixed2 } from '../../../pos/reports/shared/amounts';
import LedgerStatementDialog, {
  type LedgerStatementFilters,
} from '../../ledgers/list/ledgerStatement/LedgerStatementDialog';
import { agingBucketColumns } from './pruneZeroAgingRows';

const t = dictionary.accounts.reports;

// Port of live-repo accounts/reports/agingReport/ApArAgingOnScreen.jsx: the Accounts Payable /
// Receivable group tree with its aging buckets. Subgroups expand and collapse; a ledger's name
// opens its statement up to the report's As at date.
export default function ApArAgingOnScreen({
  reportData,
  organization,
}: {
  reportData: ApArAgingData;
  organization: Organization;
}) {
  const { palette } = useAppTheme();
  const { main, contrast } = documentColors(organization);
  const bucketColumns = agingBucketColumns();

  const [ledgerFilters, setLedgerFilters] = useState<LedgerStatementFilters | null>(null);
  const [openRows, setOpenRows] = useState<string[]>([]);

  const increasesWith = reportData.filters?.type === 'receivable' ? 'DR' : 'CR';

  const toggleRow = (rowId: string) =>
    setOpenRows((previous) =>
      previous.includes(rowId) ? previous.filter((id) => id !== rowId) : [...previous, rowId]
    );

  const handleViewLedger = (row: AgingLedgerRow) => {
    const costCenters = reportData.filters?.cost_centers || [];
    setLedgerFilters({
      from: organization.recording_start_date ?? '',
      to: reportData.as_at,
      cost_center_ids: costCenters.length ? costCenters.map((cc) => cc.id) : 'all',
      // Web's statement dialog always adds the item descriptions for a caller's filters.
      with_item_description: true,
      ledger_id: row.ledger_id,
      ledgerName: row.name,
      increasesWith,
    });
  };

  if (!reportData.group) return null;

  const columns: GridColumn[] = [
    ...bucketColumns.map((column) => ({ key: column.key, label: column.label })),
    { key: 'total', label: t.common.total },
  ];

  const figures = (buckets: AgingGroup['buckets'] | undefined, total: number | undefined) => [
    ...bucketColumns.map((column) => negligibleFixed2(buckets?.[column.key])),
    negligibleFixed2(total),
  ];

  const groupRows = (group: AgingGroup, level: number): GridRow[] => {
    const hasChildren = (group.children?.length ?? 0) > 0 || (group.ledgers?.length ?? 0) > 0;
    const rowId = `g-${group.id}`;
    const isOpen = level === 0 || openRows.includes(rowId);
    const expandable = level > 0 && hasChildren;

    return [
      {
        key: rowId,
        label: group.name,
        indent: level,
        bold: true,
        color: level === 0 ? contrast : undefined,
        background: level === 0 ? main : palette.background,
        expanded: expandable ? isOpen : undefined,
        onPress: expandable ? () => toggleRow(rowId) : undefined,
        figuresPressable: expandable,
        cells: figures(group.buckets, group.total),
      },
      ...(isOpen ? (group.children ?? []).flatMap((child) => groupRows(child, level + 1)) : []),
      ...(isOpen
        ? (group.ledgers ?? []).map((row, index): GridRow => ({
            key: `l-${row.ledger_id}`,
            label: row.name,
            indent: level + 1,
            link: true,
            accessibilityHint: dictionary.tooltips.clickToViewStatement,
            onPress: () => handleViewLedger(row),
            background: index % 2 === 0 ? palette.paper : palette.background,
            cells: [
              ...bucketColumns.map((column) => negligibleFixed2(row.buckets?.[column.key])),
              { text: negligibleFixed2(row.total), bold: true },
            ],
          }))
        : []),
    ];
  };

  const rows: GridRow[] = [
    ...groupRows(reportData.group, 0),
    {
      key: 'total',
      label: t.common.total,
      color: contrast,
      background: main,
      cells: figures(reportData.totals, reportData.grand_total),
    },
  ];

  return (
    <View style={styles.container}>
      <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
        {t.agingReport.agingNote}
      </Text>
      <TreeReportGrid
        leadingLabel={t.agingReport.name}
        columns={columns}
        rows={rows}
        headerBackground={main}
        headerColor={contrast}
      />

      {ledgerFilters ? (
        <LedgerStatementDialog
          commingFilters={ledgerFilters}
          onClose={() => setLedgerFilters(null)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 8, marginTop: 16 },
});
