// The reports hub and financial statements: strings mobile needs that web hardcodes or lacks
// (read as dictionary.accountsExtra.financialReports). Keep keys aligned with src/i18n/sw/accountsExtra/financialReports.ts.
const financialReports = {
  // Mobile only: web leaves a spinner (load) or only logs the failure (Income Statement Excel).
  loadFailed: 'Could not load the report',
  exportFailed: 'Could not export the Excel file',
};

export default financialReports;
