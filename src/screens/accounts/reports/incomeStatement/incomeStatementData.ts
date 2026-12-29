import type {
  IncomeStatementAmount,
  IncomeStatementData,
  IncomeStatementNode,
} from '../../../../api/modules/accounts/financialReports/types';

// The helpers live-repo IncomeStatementOnScreen.jsx and IncomeStatementPDF.jsx each define for
// themselves: the three sections, the period columns and the totals.

export type StatementPeriod = {
  period: string;
  start_datetime?: string | null;
  end_datetime?: string | null;
};

// Web shows the report (and its export buttons) only when a section has rows.
export const hasStatementRows = (reportData?: IncomeStatementData | null) =>
  !!reportData &&
  (reportData.direct_expenses?.length > 0 ||
    reportData.incomes?.length > 0 ||
    reportData.indirect_expenses?.length > 0);

// Web reads the camelCase names first.
export const statementSections = (reportData?: IncomeStatementData | null) => ({
  incomes: reportData?.incomes || [],
  directExpenses: reportData?.directExpenses || reportData?.direct_expenses || [],
  indirectExpenses: reportData?.indirectExpenses || reportData?.indirect_expenses || [],
});

export const ledgerTotal = (ledger?: IncomeStatementNode | null) => {
  if (!Array.isArray(ledger?.amounts)) return 0;
  return ledger.amounts.reduce((acc, item) => acc + (Number(item?.amount) || 0), 0);
};

// The distinct periods of the given nodes' amounts, oldest first.
export const statementPeriods = (nodes: IncomeStatementNode[]): StatementPeriod[] => {
  const periodMeta = nodes
    .flatMap((ledger) => (Array.isArray(ledger.amounts) ? ledger.amounts : []))
    .reduce<Record<string, StatementPeriod>>((acc, item) => {
      if (!item?.period) return acc;
      if (!acc[item.period]) {
        acc[item.period] = {
          period: item.period,
          start_datetime: item.start_datetime,
          end_datetime: item.end_datetime,
        };
      }
      return acc;
    }, {});

  return Object.values(periodMeta).sort((a, b) => {
    const aTime = a.start_datetime ? new Date(a.start_datetime).getTime() : 0;
    const bTime = b.start_datetime ? new Date(b.start_datetime).getTime() : 0;
    return aTime - bTime;
  });
};

export const amountItemByPeriod = (
  ledger: IncomeStatementNode,
  period: string
): IncomeStatementAmount | null => {
  if (!Array.isArray(ledger?.amounts)) return null;
  return ledger.amounts.find((item) => item.period === period) || null;
};

export const amountByPeriod = (ledger: IncomeStatementNode, period: string) =>
  Number(amountItemByPeriod(ledger, period)?.amount) || 0;

export const sectionPeriodTotal = (items: IncomeStatementNode[], period: string) => {
  if (!Array.isArray(items)) return 0;
  return items.reduce((acc, ledger) => acc + amountByPeriod(ledger, period), 0);
};

export const sectionTotal = (items: IncomeStatementNode[]) =>
  items.reduce((acc, ledger) => acc + ledgerTotal(ledger), 0);

// Web formatDateTime: toLocaleString('en-GB', { short month, 2-digit day/hour/minute }).
export const formatDateTime = (value?: string | null) => {
  if (!value) return '-';
  const parsedDate = new Date(value);
  if (Number.isNaN(parsedDate.getTime())) return value;
  return parsedDate.toLocaleString('en-GB', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
};

// "start - end" of a period, or '' when the backend sent no bounds.
export const periodTimeframe = (item?: StatementPeriod | IncomeStatementAmount | null) =>
  item?.start_datetime && item?.end_datetime
    ? `${formatDateTime(item.start_datetime)} - ${formatDateTime(item.end_datetime)}`
    : '';
