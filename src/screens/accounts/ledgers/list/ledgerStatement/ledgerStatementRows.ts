import type { LedgerStatementData } from '../../../../../api/modules/accounts/ledgers/services';

// The row building shared by live-repo LedgerStatementOnScreen.tsx and the ReportDocument (PDF) in
// LedgerStatementDialogContent.tsx: the first transaction is the opening balance, it seeds the
// running balance but stays out of the totals.

export type StatementRow = {
  transactionDate: string;
  reference: string;
  description: string;
  correspondingLedger: string;
  debit: number | null;
  credit: number | null;
  balance: number;
  debit_foreign: number | null;
  credit_foreign: number | null;
  balance_foreign: number | null;
  isOpeningBalance: boolean;
  isCancelled?: boolean;
  isReversal?: boolean;
  isScheduled?: boolean;
};

export type StatementSummary = {
  rows: StatementRow[];
  hasForeignCurrency: boolean;
  currencyCode: string;
  currencySymbol: string;
  totalCredits: number;
  totalDebits: number;
  totalForeignCredits: number;
  totalForeignDebits: number;
};

// Web formatBalance: two decimals, and "-0.00" shown as "0.00".
export const formatBalance = (balance: number) => {
  const formatted = balance.toLocaleString('en-US', {
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
  });
  return formatted === '-0.00' ? '0.00' : formatted;
};

// Web: a debit/credit cell shows "-" for an empty or zero amount.
export const amountOrDash = (value: number | null | undefined) =>
  value && value !== 0 ? formatBalance(value) : '-';

export function buildStatement(
  transactionsData: LedgerStatementData,
  increasesWith?: 'DR' | 'CR'
): StatementSummary {
  const currency = transactionsData.filters?.ledger?.currency;
  const hasForeignCurrency = !!currency;
  const [openingBalanceTx, ...restTransactions] = transactionsData.transactions ?? [];
  const isDebit = increasesWith === 'DR';
  const movement = (debit: number, credit: number) => (isDebit ? debit - credit : credit - debit);

  const openingBalance = openingBalanceTx
    ? movement(openingBalanceTx.debit, openingBalanceTx.credit)
    : 0;
  const foreignOpeningBalance =
    openingBalanceTx && hasForeignCurrency
      ? movement(openingBalanceTx.debit_foreign || 0, openingBalanceTx.credit_foreign || 0)
      : 0;

  let runningBalance = openingBalance;
  let foreignRunningBalance = foreignOpeningBalance;

  const rows: StatementRow[] = [
    ...(openingBalanceTx
      ? [
          {
            transactionDate: openingBalanceTx.transactionDate,
            reference: '',
            description: openingBalanceTx.description,
            correspondingLedger: '',
            debit: null,
            credit: null,
            balance: openingBalance,
            // Web shows the opening row's foreign debit/credit but not its base ones.
            debit_foreign: hasForeignCurrency ? openingBalanceTx.debit_foreign || null : null,
            credit_foreign: hasForeignCurrency ? openingBalanceTx.credit_foreign || null : null,
            balance_foreign: hasForeignCurrency ? foreignOpeningBalance : null,
            isOpeningBalance: true,
            isCancelled: false,
            isReversal: false,
            isScheduled: false,
          },
        ]
      : []),
    ...restTransactions.map((transaction) => {
      runningBalance += movement(transaction.debit, transaction.credit);
      if (hasForeignCurrency) {
        foreignRunningBalance += movement(
          transaction.debit_foreign || 0,
          transaction.credit_foreign || 0
        );
      }
      return {
        transactionDate: transaction.transactionDate,
        reference: `${transaction.voucherNo || ''} ${transaction.reference || ''}`.trim(),
        description: transaction.description,
        correspondingLedger: transaction.correspondingLedger || '',
        debit: transaction.debit,
        credit: transaction.credit,
        balance: runningBalance,
        debit_foreign: hasForeignCurrency ? transaction.debit_foreign || null : null,
        credit_foreign: hasForeignCurrency ? transaction.credit_foreign || null : null,
        balance_foreign: hasForeignCurrency ? foreignRunningBalance : null,
        isOpeningBalance: false,
        isCancelled: transaction.isCancelled,
        isReversal: transaction.isReversal,
        isScheduled: transaction.isScheduled,
      };
    }),
  ];

  const sum = (pick: (row: (typeof restTransactions)[number]) => number | undefined) =>
    restTransactions.reduce((total, row) => total + (pick(row) || 0), 0);

  return {
    rows,
    hasForeignCurrency,
    currencyCode: currency?.code || '',
    currencySymbol: currency?.symbol || '',
    totalCredits: sum((row) => row.credit),
    totalDebits: sum((row) => row.debit),
    totalForeignCredits: hasForeignCurrency ? sum((row) => row.credit_foreign) : 0,
    totalForeignDebits: hasForeignCurrency ? sum((row) => row.debit_foreign) : 0,
  };
}
