// Admin and tools strings: SMS (balance, send, bulk send with the employee picker, messages
// and transactions).
// Read as dictionary.admin.sms. Owner: A4 (SMS).
// Web hardcodes the page title, tabs, balance card and list rows in English; A4 adds them.
// Keep keys aligned with src/i18n/sw/admin/sms.ts.
const sms = {
  // ---- Copied from web dictionary.forms.sms
  // (src/dictionaries/en/forms/adminAndAuth.json). ----
  send: {
    labels: {
      recipients: 'Recipients',
      message: 'Message',
    },
    placeholders: {
      recipients: 'One phone number per line or comma-separated, e.g. 255700000000',
    },
    helper: {
      recipientCount: '{count} recipient(s)',
      characters: '{length}/{max} characters, ~{segments} SMS segment(s) each',
    },
    buttons: {
      send: 'Send SMS',
    },
    errors: {
      recipientsRequired: 'At least one recipient is required',
      messageRequired: 'Message is required',
      messageMax: 'Message must be at most {max} characters',
    },
  },
  bulk: {
    labels: {
      stakeholderGroups: 'Stakeholder Groups',
      individualStakeholders: 'Individual Stakeholders',
      sendToAllStakeholders: 'Send to all stakeholders',
      employeesHeading:
        'Employees (filter by gender, department, or cost center, then pick who to message)',
      rawRecipients: 'Raw Recipients (optional)',
      placeholdersLabel: 'Placeholders:',
      messageTemplate: 'Message Template',
    },
    placeholders: {
      rawRecipients: 'One per line: phone or phone,name\ne.g. 255700000000,John',
      messageTemplate: 'Hello {name}, ...',
    },
    helper: {
      characters: '{length}/918 characters',
    },
    alerts: {
      checkingStakeholders: 'Checking total stakeholder count...',
      allStakeholders:
        'This will message every stakeholder with a valid phone number out of {total} total stakeholders.',
      result: '{message} — {sent} sent, {skipped} skipped',
    },
    buttons: {
      send: 'Send Bulk SMS',
    },
    messages: {
      selectAtLeastOne: 'Select at least one group, stakeholder, employee, or recipient',
    },
    errors: {
      templateRequired: 'Message template is required',
      templateMax: 'Message must be at most 918 characters',
    },
  },
  employeePicker: {
    sendToAll: 'Send to all employees (ignore filters below)',
    checkingCount: 'Checking total employee count...',
    allEmployeesWarning:
      'This will message every employee with a valid phone number out of {total} total employees. Those without a valid phone number are skipped automatically.',
    gender: 'Gender',
    any: 'Any',
    male: 'Male',
    female: 'Female',
    department: 'Department',
    costCenter: 'Cost Center',
    searching: 'Searching employees...',
    noMatch: 'No employees match this filter.',
    selectAllWithPhone: 'Select all with a phone number ({count})',
    withoutPhone: '{count} without phone number',
    noPhone: 'No phone number',
  },

  // ---- Mobile: web hardcodes these in English (Sms.tsx tabs, SmsBalanceCard, the message and
  // transaction rows). ----
  tabs: {
    send: 'Send SMS',
    bulkSend: 'Bulk Send',
    messages: 'Messages',
    transactions: 'Transactions',
  },
  balance: {
    label: 'SMS Balance',
    inactive: 'SMS account inactive',
    lowBalance: 'Low balance',
  },
  // A message's or send result's status. Web shows the backend value as it is; a value not
  // listed here still does.
  statuses: {
    sent: 'Sent',
    delivered: 'Delivered',
    failed: 'Failed',
  },
  messageRow: {
    segments: 'SMS segments: {count}',
  },
  transactionRow: {
    balanceAfter: 'Bal: {balance}',
    types: {
      topup: 'Top-up',
      deduction: 'Deduction',
      refund: 'Refund',
      adjustment: 'Adjustment',
    },
  },
};

export default sms;
