// Assets strings: Reports > Fixed Asset Schedule.
// Read as dictionary.assets.reports. Owner: B1 (asset GL mappings + Fixed Asset Schedule).
// Keep keys aligned with src/i18n/sw/assets/reports.ts.
const reports = {
  // ---- Copied from web dictionary.reports
  // (src/dictionaries/en/assets/assets.json). ----
  schedule: {
    title: 'Fixed Asset Schedule',
    labels: {
      from: 'From',
      to: 'To',
      category: 'Category',
      assetsCount: 'Assets',
      costBf: 'Cost B/F',
      additions: 'Additions',
      disposalsCost: 'Disposals',
      costCf: 'Cost C/F',
      depBf: 'Depreciation B/F',
      depCharge: 'Charge',
      depReleased: 'Released on Disposal',
      depCf: 'Depreciation C/F',
      nbvCf: 'Net Book Value',
      total: 'TOTAL',
      showDetails: 'Show asset-level detail',
    },
    buttons: {
      run: 'Run Report',
      downloadExcel: 'Download Excel',
    },
    downloading: 'Downloading...',
  },

  // ---- Mobile: what a failed run or Excel shows when the server gives no message (web shows
  // the response's status text; its BFF answers a failed Excel with the excelFailed text). ----
  mobile: {
    loadFailed: 'Could not load the report',
    excelFailed: 'Failed to generate the asset schedule',
  },
};

export default reports;
