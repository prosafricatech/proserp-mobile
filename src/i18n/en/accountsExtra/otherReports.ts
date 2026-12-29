// Cash flow, Z report, AP/AR aging and debtors/creditors: strings mobile needs that web hardcodes or lacks
// (read as dictionary.accountsExtra.otherReports). Keep keys aligned with src/i18n/sw/accountsExtra/otherReports.ts.
const otherReports = {
  common: {
    // Web CashFlow.jsx snackbar.
    excelDownloadError: 'Error downloading Excel',
  },
  // Web hardcodes these in "cash flow"/CashFlow.jsx and CashFlowOnScreen.jsx.
  cashFlow: {
    statementTitle: 'Cash Flow Statement',
    indirectMethod: 'Indirect method',
    none: 'None',
    loadFailed: 'Failed to load the Cash Flow Statement',
    operatingActivities: 'Cash flows from operating activities',
    investingActivities: 'Cash flows from investing activities',
    financingActivities: 'Cash flows from financing activities',
    netProfit: 'Net profit for the period',
    adjustments: 'Adjustments for non-cash items',
    workingCapital: 'Changes in working capital',
    netOperating: 'Net cash from operating activities',
    netInvesting: 'Net cash from investing activities',
    netFinancing: 'Net cash from financing activities',
    netChange: 'Net increase / (decrease) in cash',
    openingCash: 'Cash at beginning of period',
    closingCash: 'Cash at end of period',
    outOfBalance:
      'The sections do not add up to the change in cash (difference {difference}), which means the books themselves are out of balance for this period.',
  },
  // Web hardcodes these in zReport/ZReport.jsx and ZReportPDF.jsx.
  zReport: {
    a4: 'A4',
    thermal: '80mm',
    tin: 'TIN:',
    vrn: 'VRN:',
    uin: 'UIN:',
  },
  // The aging bucket headings web hardcodes (agingReport/ApArAgingOnScreen.jsx and ApArAgingPDF.tsx).
  agingReport: {
    days31To60: '31-60',
    days61To90: '61-90',
    days91To120: '91-120',
    over120: '120+',
  },
  // Web dictionary.projectManagement.dashboard (projectManagement/projectsCore.json) for the
  // project liability document, plus the PDF's hardcoded TOTAL.
  liability: {
    ledgerStatement: 'Ledger Statement',
    statementTitle: '{name} Statement {from} to {to}',
    totalCredits: 'Total Credits',
    totalDebits: 'Total Debits',
    printedBy: 'Printed By',
    printedOn: 'Printed On',
    costCenters: 'Cost Centers',
    date: 'Date',
    reference: 'Reference',
    description: 'Description',
    debit: 'Debit',
    credit: 'Credit',
    balance: 'Balance',
    liability: 'Liability',
    liabilityStatement: '{name} Statement',
    liabilityReport: 'Liability report',
    close: 'Close',
    total: 'TOTAL',
    // Mobile only: web shows nothing when the statement fails to load.
    loadFailed: 'The statement could not be loaded',
  },
};

export default otherReports;
