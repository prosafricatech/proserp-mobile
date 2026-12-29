import type {
  BalanceSheetData,
  PeriodNode,
} from '../../../../api/modules/accounts/financialReports/types';
import type { Organization } from '../../../../auth/types';
import { dictionary } from '../../../../i18n';
import {
  hasPeriodActivity,
  periodPdfTable,
  periodReportHtml,
  pruneZeroNetTree,
  type PeriodPdfRow,
  type PeriodView,
} from '../periodColumns';

const t = dictionary.accounts.reports;

// Walks the balance sheet tree into indented rows; a node with visible children is followed by
// its own "Total" row, as on screen.
const flattenForPdf = (
  nodes: PeriodNode[],
  level: number,
  closingOnly: boolean,
  totalLabel: string,
  lightColor: string
): PeriodPdfRow[] =>
  nodes
    .filter((node) => hasPeriodActivity(node, closingOnly))
    .flatMap((node) => {
      const visibleChildren = (node.children ?? []).filter((child) =>
        hasPeriodActivity(child, closingOnly)
      );
      return [
        {
          cells: [{ text: node.name ?? '', indent: level }],
          node,
          bold: level === 0,
          backgroundColor: level === 0 ? lightColor : '#FFFFFF',
        },
        ...flattenForPdf(visibleChildren, level + 1, closingOnly, totalLabel, lightColor),
        ...(visibleChildren.length > 0
          ? [
              {
                cells: [{ text: `${totalLabel} ${node.name ?? ''}`, indent: level }],
                node,
                bold: true,
                backgroundColor: '#FFFFFF',
              },
            ]
          : []),
      ];
    });

// Port of the ReportDocument in live-repo accounts/reports/"balance sheet"/BalanceSheet.jsx
// (A4, landscape unless closing only).
export function balanceSheetHtml({
  reportData,
  organization,
  printedBy,
  netOnly = false,
  closingOnly = false,
}: {
  reportData: BalanceSheetData;
  organization: Organization;
  printedBy?: string;
} & PeriodView) {
  const mainColor = organization.settings?.main_color || '#2113AD';
  const contrastText = organization.settings?.contrast_text || 'black';
  const lightColor = organization.settings?.light_color || '#bec5da';

  const components =
    (netOnly
      ? reportData.balanceSheetData?.map((node) => pruneZeroNetTree(node, closingOnly))
      : reportData.balanceSheetData) ?? [];

  return periodReportHtml({
    organization,
    title: t.balanceSheet.title,
    filters: reportData.filters,
    printedBy,
    closingOnly,
    table: periodPdfTable({
      columns: [{ label: t.balanceSheet.category, flex: 3 }],
      rows: flattenForPdf(components, 0, closingOnly, t.common.total, lightColor),
      filters: reportData.filters,
      mainColor,
      contrastText,
      netOnly,
      closingOnly,
    }),
  });
}
