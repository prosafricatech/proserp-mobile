import type { DebtorCreditorData } from '../../../../api/modules/accounts/financialReports/otherReportsTypes';
import type { PeriodNode } from '../../../../api/modules/accounts/financialReports/types';
import type { Organization } from '../../../../auth/types';
import { documentColors } from '../../../../components/documents/documentHtml';
import { dictionary } from '../../../../i18n';
import {
  periodPdfTable,
  periodReportHtml,
  pruneZeroNetTree,
  type PeriodPdfRow,
  type PeriodView,
} from '../periodColumns';

const t = dictionary.accounts.reports;

type TreeRow = { name: string; node: PeriodNode; level: number; isGroup: boolean };

// Web flattenGroupTree: the grouped debtors/creditors tree as indented rows, in the order the
// backend's Excel export uses (a group, its subgroups, then that group's ledgers).
const flattenGroupTree = (group: PeriodNode, level: number, rows: TreeRow[] = []) => {
  rows.push({ name: group.name ?? '', node: group, level, isGroup: true });
  (group.children ?? []).forEach((child) => flattenGroupTree(child, level + 1, rows));
  (group.ledgers ?? []).forEach((ledger) =>
    rows.push({ name: ledger.name ?? '', node: ledger, level: level + 1, isGroup: false })
  );
  return rows;
};

// The report's title: web picks it from the data (debtors or creditors), not from the Type field.
export const debtorCreditorTitle = (reportData: DebtorCreditorData) =>
  reportData.debtors ? t.debtorCreditor.debtorsReport : t.debtorCreditor.creditorsReport;

// Port of the ReportDocumet in live-repo accounts/reports/debtorCreditor/DebtorCreditorReport.jsx:
// A4, landscape unless closing only.
export function debtorCreditorHtml({
  reportData,
  organization,
  printedBy,
  netOnly = false,
  closingOnly = false,
}: {
  reportData: DebtorCreditorData;
  organization: Organization;
  printedBy?: string;
} & PeriodView) {
  const { main, light, contrast } = documentColors(organization);
  const rawRootGroup = reportData.debtors || reportData.creditors;
  const rootGroup =
    rawRootGroup && netOnly ? pruneZeroNetTree(rawRootGroup, closingOnly) : rawRootGroup;

  const rows: PeriodPdfRow[] = [
    ...(rootGroup ? flattenGroupTree(rootGroup, 0) : []).map((row, index) => ({
      cells: [{ text: row.name, indent: row.level }],
      node: row.node,
      backgroundColor: row.isGroup ? light : index % 2 === 0 ? '#FFFFFF' : light,
      bold: row.isGroup,
    })),
    {
      cells: [{ text: t.common.total }],
      node: reportData.total ?? {},
      backgroundColor: light,
      bold: true,
    },
  ];

  return periodReportHtml({
    organization,
    title: debtorCreditorTitle(reportData),
    filters: reportData.filters,
    printedBy,
    costCenters: reportData.filters?.cost_centers,
    closingOnly,
    table: periodPdfTable({
      columns: [{ label: t.debtorCreditor.name, flex: 3 }],
      rows,
      filters: reportData.filters,
      mainColor: main,
      contrastText: contrast,
      netOnly,
      closingOnly,
    }),
  });
}
