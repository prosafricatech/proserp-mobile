import type en from '../../en/admin/sms';

// Swahili for dictionary.admin.sms; typed against the English file.
const sms: typeof en = {
  // ---- Copied from web dictionary.forms.sms
  // (src/dictionaries/sw/forms/adminAndAuth.json). ----
  send: {
    labels: {
      recipients: 'Wapokeaji',
      message: 'Ujumbe',
    },
    placeholders: {
      recipients: 'Namba moja ya simu kwa kila mstari au zitenganishwe kwa koma, mf. 255700000000',
    },
    helper: {
      recipientCount: 'Wapokeaji {count}',
      characters: 'Herufi {length}/{max}, ~sehemu {segments} za SMS kwa kila mmoja',
    },
    buttons: {
      send: 'Tuma SMS',
    },
    errors: {
      recipientsRequired: 'Angalau mpokeaji mmoja anahitajika',
      messageRequired: 'Ujumbe unahitajika',
      messageMax: 'Ujumbe usizidi herufi {max}',
    },
  },
  bulk: {
    labels: {
      stakeholderGroups: 'Makundi ya Wadau',
      individualStakeholders: 'Wadau Mmoja Mmoja',
      sendToAllStakeholders: 'Tuma kwa wadau wote',
      employeesHeading:
        'Wafanyakazi (chuja kwa jinsia, idara, au kituo cha gharama, kisha chagua wa kutumia ujumbe)',
      rawRecipients: 'Wapokeaji wa Moja kwa Moja (hiari)',
      placeholdersLabel: 'Vijazaji:',
      messageTemplate: 'Kiolezo cha Ujumbe',
    },
    placeholders: {
      rawRecipients: 'Mmoja kwa kila mstari: simu au simu,jina\nmf. 255700000000,John',
      messageTemplate: 'Habari {name}, ...',
    },
    helper: {
      characters: 'Herufi {length}/918',
    },
    alerts: {
      checkingStakeholders: 'Inakagua idadi ya wadau wote...',
      allStakeholders:
        'Hii itatuma ujumbe kwa kila mdau mwenye namba halali ya simu kati ya wadau {total} kwa jumla.',
      result: '{message} — {sent} zimetumwa, {skipped} zimerukwa',
    },
    buttons: {
      send: 'Tuma SMS za Wingi',
    },
    messages: {
      selectAtLeastOne: 'Chagua angalau kundi, mdau, mfanyakazi, au mpokeaji mmoja',
    },
    errors: {
      templateRequired: 'Kiolezo cha ujumbe kinahitajika',
      templateMax: 'Ujumbe usizidi herufi 918',
    },
  },
  employeePicker: {
    sendToAll: 'Tuma kwa wafanyakazi wote (puuza vichujio vilivyo hapa chini)',
    checkingCount: 'Inakagua idadi ya wafanyakazi wote...',
    allEmployeesWarning:
      'Hii itatuma ujumbe kwa kila mfanyakazi mwenye namba halali ya simu kati ya wafanyakazi {total} kwa jumla. Wasio na namba halali ya simu wataruka kiotomatiki.',
    gender: 'Jinsia',
    any: 'Yoyote',
    male: 'Mwanaume',
    female: 'Mwanamke',
    department: 'Idara',
    costCenter: 'Kituo cha Gharama',
    searching: 'Inatafuta wafanyakazi...',
    noMatch: 'Hakuna wafanyakazi wanaolingana na kichujio hiki.',
    selectAllWithPhone: 'Chagua wote wenye namba ya simu ({count})',
    withoutPhone: '{count} bila namba ya simu',
    noPhone: 'Hakuna namba ya simu',
  },

  // ---- Mobile: web hardcodes these in English (Sms.tsx tabs, SmsBalanceCard, the message and
  // transaction rows). ----
  tabs: {
    send: 'Tuma SMS',
    bulkSend: 'Tuma kwa Wingi',
    messages: 'Jumbe',
    transactions: 'Miamala',
  },
  balance: {
    label: 'Salio la SMS',
    inactive: 'Akaunti ya SMS haifanyi kazi',
    lowBalance: 'Salio liko chini',
  },
  statuses: {
    sent: 'Imetumwa',
    delivered: 'Imefika',
    failed: 'Imeshindwa',
  },
  messageRow: {
    segments: 'Sehemu za SMS: {count}',
  },
  transactionRow: {
    balanceAfter: 'Salio: {balance}',
    types: {
      topup: 'Kuongeza salio',
      deduction: 'Makato',
      refund: 'Marejesho',
      adjustment: 'Marekebisho',
    },
  },
};

export default sms;
