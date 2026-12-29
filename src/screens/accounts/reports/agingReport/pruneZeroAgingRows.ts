import type {
  AgingBucketKey,
  AgingBuckets,
  AgingGroup,
  ApArAgingData,
} from '../../../../api/modules/accounts/financialReports/otherReportsTypes';
import { dictionary } from '../../../../i18n';
import { zeroIfNegligible } from '../../../pos/reports/shared/amounts';

// Port of live-repo accounts/reports/agingReport/pruneZeroAgingRows.js.

const isAllZero = (row: { total?: number; buckets?: AgingBuckets }) =>
  zeroIfNegligible(row.total) === 0 &&
  Object.values(row.buckets || {}).every((value) => zeroIfNegligible(value) === 0);

// Drops ledgers whose every column shows 0 once amounts within +/-0.05 are treated as 0, then any
// group left with no ledgers or subgroups. The root group is always kept so the report can still
// say there is nothing outstanding. Group and grand totals are untouched.
const pruneGroup = (group: AgingGroup, isRoot = false): AgingGroup | null => {
  const ledgers = (group.ledgers || []).filter((ledger) => !isAllZero(ledger));
  const children = (group.children || [])
    .map((child) => pruneGroup(child))
    .filter((child): child is AgingGroup => !!child);

  if (!isRoot && ledgers.length === 0 && children.length === 0) return null;
  return { ...group, ledgers, children };
};

export const pruneZeroAgingRows = (report: ApArAgingData): ApArAgingData =>
  report?.group ? { ...report, group: pruneGroup(report.group, true) } : report;

// reportData.group is the Accounts Receivable/Payable tree root rather than a flat rows array:
// walk it to tell whether there is anything to show or export (web hasAgingRows).
export const hasAgingRows = (group?: AgingGroup | null): boolean =>
  !!group &&
  ((group.ledgers?.length ?? 0) > 0 || (group.children || []).some((child) => hasAgingRows(child)));

// Web getBucketColumns(): the aging buckets in column order.
export const agingBucketColumns = (): { key: AgingBucketKey; label: string }[] => {
  const x = dictionary.accountsExtra.otherReports.agingReport;
  return [
    { key: 'current', label: dictionary.accounts.reports.agingReport.current },
    { key: 'days_31_60', label: x.days31To60 },
    { key: 'days_61_90', label: x.days61To90 },
    { key: 'days_91_120', label: x.days91To120 },
    { key: 'over_120', label: x.over120 },
  ];
};
