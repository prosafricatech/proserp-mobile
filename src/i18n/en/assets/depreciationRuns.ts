// Assets strings: Depreciation Runs (list, new run with preview, auto-run settings, the run
// view and its PDF).
// Read as dictionary.assets.depreciationRuns. Owner: B2 (depreciation runs).
// Keep keys aligned with src/i18n/sw/assets/depreciationRuns.ts.
const depreciationRuns = {
  // ---- Copied from web dictionary.depreciationRuns
  // (src/dictionaries/en/assets/assets.json). ----
  autoRun: {
    button: 'Auto-run',
    statusOn: 'On',
    statusOff: 'Off',
    title: 'Automatic Depreciation',
    intro:
      'Depreciation is posted automatically only when this is switched on. Until then, runs are posted by hand.',
    notSetUp: 'Automatic depreciation has not been set up for this organization.',
    labels: {
      enabled: 'Post depreciation automatically',
      timing: 'When to post',
      monthEnd: 'On the last day of each month',
      dayOfNextMonth: 'From a day of the following month',
      runDay: 'Day of the month (1 to 28)',
      startMonth: 'First month to post',
      narration: 'Narration',
      postedAs: 'Posted as',
      notifyPosted: 'Notify when a run is posted',
      notifySkipped: 'Notify when a month cannot be posted',
      notifyUsers: 'Notify these people',
      latestPosted: 'Latest posted month',
      nextMonth: 'Next month to post',
      lastRun: 'Last automatic run',
      lastProblem: 'Stopped because',
    },
    helper: {
      monthEnd:
        'Posts the month on its own last day, in the nightly run at 23:50 UTC (02:50 in Dar es Salaam).',
      dayOfNextMonth:
        'Posts the previous month on or after this day. If a night is missed, the next night makes it up.',
      startMonth:
        'Used only until the first run exists. After that it carries on from the latest posted month.',
      startMonthRequired: 'Required: no depreciation run has been posted yet.',
      narration: 'Use {month} for the period, for example "October 2026".',
      timezone:
        "Each run is dated the last moment (23:59:59) of its month's last day, in {timezone}, the timezone this was saved in.",
      notifyUsers: 'Leave empty to notify everyone who can post depreciation.',
    },
    buttons: {
      save: 'Save',
      cancel: 'Cancel',
    },
    messages: {
      saved: 'Automatic depreciation settings saved',
    },
  },
  list: {
    labels: {
      listHeader: 'Depreciation Runs',
      period: 'Period',
      assetsCount: 'Assets',
      totalDepreciation: 'Total Depreciation',
      status: 'Status',
      postedBy: 'Posted By',
      actions: 'Actions',
      newRunLabel: 'New Depreciation Run',
      year: 'Year',
      allYears: 'All Years',
    },
    status: {
      draft: 'Draft',
      posted: 'Posted',
    },
    actionsTitle: {
      labels: {
        view: 'View',
        rollback: 'Roll Back',
      },
    },
    dialog: {
      showDialog: {
        title: 'Confirm Rollback?',
        content:
          'If you say yes, every entry and journal in this run will be removed and the assets will revert to their previous depreciation figures. Only the latest run can be rolled back.',
      },
    },
  },
  form: {
    title: 'New Depreciation Run',
    steps: {
      period: 'Choose Period',
      preview: 'Review',
      posted: 'Posted',
    },
    labels: {
      period: 'Period',
      narration: 'Narration',
    },
    preview: {
      heading: 'Review before posting',
      noLines: 'No depreciation to charge for this period.',
      assetsCount: 'assets',
      categoryHeader: 'By Category',
      journalPreview: 'Journals to be posted (one per category)',
      totalCharge: 'Total Charge for Period',
      debit: 'Debit',
      credit: 'Credit',
      amount: 'Amount',
      missingMappings:
        'These categories have assets to depreciate but no GL mapping. Set them up under Masters → GL Mappings first:',
    },
    buttons: {
      preview: 'Preview',
      post: 'Post Run',
      back: 'Back',
      cancel: 'Cancel',
      close: 'Close',
    },
    messages: {
      postSuccess: 'Depreciation run was posted successfully',
      rollbackSuccess: 'Depreciation run has been rolled back successfully',
    },
    errors: {
      validation: {
        period: {
          required: 'Choose a period to run',
        },
      },
    },
  },
  view: {
    title: 'Depreciation Run',
    labels: {
      asset: 'Asset',
      category: 'Category',
      costCenter: 'Cost Center',
      charge: 'Charge',
      accumulatedAfter: 'Accumulated After',
      nbvAfter: 'NBV After',
      journal: 'Journal',
    },
  },

  // ---- Mobile: text web hardcodes in English or takes from other dictionaries, and what the
  // phone's controls need. ----
  mobile: {
    // The View dialog's buttons (web hardcodes "PDF" and "Excel").
    pdf: 'PDF',
    excel: 'Excel',
    exportFailed: 'The file could not be created',
    // Web's confirmation dialog (dictionary.forms.yes).
    yes: 'Yes',
    somethingWentWrong: 'Something went wrong',
    // The month picker (web: the browser's month field).
    months: [
      'January',
      'February',
      'March',
      'April',
      'May',
      'June',
      'July',
      'August',
      'September',
      'October',
      'November',
      'December',
    ],
    clearMonth: 'Clear the month',
  },
};

export default depreciationRuns;
