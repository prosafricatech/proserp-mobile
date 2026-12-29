import type {
  PeriodNode,
  TrialBalanceData,
  TrialBalanceGroupedData,
} from '../../../../api/modules/accounts/financialReports/types';
import type { Organization } from '../../../../auth/types';
import { dictionary } from '../../../../i18n';
import {
  hasNetBalance,
  hasPeriodActivity,
  periodPdfTable,
  periodReportHtml,
  pruneZeroNetTree,
  type PeriodPdfRow,
  type PeriodView,
} from '../periodColumns';

const t = dictionary.accounts.reports;

type FlatRow = { label: string; node: PeriodNode; level: number; isGroup: boolean };

// Grouped tree -> indented rows, as on screen and in the Balance Sheet PDF: a group row, then
// its sub-groups, then its own ledgers.
const flattenGroupsForPdf = (groups: PeriodNode[], level = 0): FlatRow[] =>
  groups.flatMap((group) => [
    { label: group.name ?? '', node: group, level, isGroup: true },
    ...flattenGroupsForPdf(group.children ?? [], level + 1),
    ...(group.ledgers ?? []).map((ledger) => ({
      label: ledger.name ?? '',
      node: ledger,
      level: level + 1,
      isGroup: false,
    })),
  ]);

type Props = {
  organization: Organization;
  printedBy?: string;
} & PeriodView &
  (
    | { grouped: true; reportData: TrialBalanceGroupedData }
    | { grouped: false; reportData: TrialBalanceData }
  );

// Port of the ReportDocumet in live-repo accounts/reports/"trial balance"/TrialBalance.jsx:
// the flat list (S/N, Ledger Name) or the grouped tree (Ledger Group), each closed by a TOTAL
// row (A4, landscape unless closing only).
export function trialBalanceHtml(props: Props) {
  const { organization, printedBy, netOnly = false, closingOnly = false } = props;
  const mainColor = organization.settings?.main_color || '#2113AD';
  const lightColor = organization.settings?.light_color || '#bec5da';
  const contrastText = organization.settings?.contrast_text || '#FFFFFF';
  const total = t.common.total.toUpperCase();

  let columns;
  let rows: PeriodPdfRow[];

  if (props.grouped) {
    const groups =
      (netOnly
        ? props.reportData.groups?.map((group) => pruneZeroNetTree(group, closingOnly))
        : props.reportData.groups) ?? [];

    columns = [{ label: t.trialBalance.ledgerGroup, flex: 3.4 }];
    rows = [
      ...flattenGroupsForPdf(groups).map((row) => ({
        cells: [{ text: row.label, indent: row.level }],
        node: row.node,
        backgroundColor: row.isGroup && row.level === 0 ? lightColor : '#FFFFFF',
        bold: row.isGroup,
      })),
      {
        cells: [{ text: total }],
        node: props.reportData.totals,
        backgroundColor: lightColor,
        bold: true,
      },
    ];
  } else {
    const ledgers = props.reportData.ledgers.filter((ledger) =>
      netOnly ? hasNetBalance(ledger, closingOnly) : hasPeriodActivity(ledger, closingOnly)
    );

    columns = [
      { label: t.common.serialNumber, flex: 0.4 },
      { label: t.trialBalance.ledgerName, flex: 3 },
    ];
    rows = [
      ...ledgers.map((ledger, index) => ({
        cells: [{ text: String(index + 1) }, { text: ledger.name ?? '' }],
        node: ledger,
        backgroundColor: index % 2 === 0 ? '#FFFFFF' : lightColor,
      })),
      {
        cells: [{ text: '' }, { text: total }],
        node: props.reportData.totals,
        backgroundColor: lightColor,
        bold: true,
      },
    ];
  }

  return periodReportHtml({
    organization,
    title: t.trialBalance.title,
    filters: props.reportData.filters,
    printedBy,
    costCenters: props.reportData.filters.cost_centers,
    closingOnly,
    table: periodPdfTable({
      columns,
      rows,
      filters: props.reportData.filters,
      mainColor,
      contrastText,
      netOnly,
      closingOnly,
    }),
  });
}
