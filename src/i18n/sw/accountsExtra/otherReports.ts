import type en from '../../en/accountsExtra/otherReports';

// Swahili for dictionary.accountsExtra.otherReports; typed against the English file.
const otherReports: typeof en = {
  common: {
    excelDownloadError: 'Hitilafu wakati wa kupakua Excel',
  },
  cashFlow: {
    statementTitle: 'Taarifa ya Mtiririko wa Fedha',
    indirectMethod: 'Mbinu isiyo ya moja kwa moja',
    none: 'Hakuna',
    loadFailed: 'Imeshindikana kupakia Taarifa ya Mtiririko wa Fedha',
    operatingActivities: 'Mtiririko wa fedha kutoka shughuli za uendeshaji',
    investingActivities: 'Mtiririko wa fedha kutoka shughuli za uwekezaji',
    financingActivities: 'Mtiririko wa fedha kutoka shughuli za ufadhili',
    netProfit: 'Faida halisi ya kipindi',
    adjustments: 'Marekebisho ya vipengele visivyo vya fedha taslimu',
    workingCapital: 'Mabadiliko ya mtaji wa uendeshaji',
    netOperating: 'Fedha halisi kutoka shughuli za uendeshaji',
    netInvesting: 'Fedha halisi kutoka shughuli za uwekezaji',
    netFinancing: 'Fedha halisi kutoka shughuli za ufadhili',
    netChange: 'Ongezeko / (upungufu) halisi wa fedha taslimu',
    openingCash: 'Fedha taslimu mwanzoni mwa kipindi',
    closingCash: 'Fedha taslimu mwishoni mwa kipindi',
    outOfBalance:
      'Sehemu hizi hazijumuiki kufikia mabadiliko ya fedha taslimu (tofauti {difference}), ikimaanisha kwamba vitabu vyenyewe havilingani kwa kipindi hiki.',
  },
  zReport: {
    a4: 'A4',
    thermal: '80mm',
    tin: 'TIN:',
    vrn: 'VRN:',
    uin: 'UIN:',
  },
  agingReport: {
    days31To60: '31-60',
    days61To90: '61-90',
    days91To120: '91-120',
    over120: '120+',
  },
  liability: {
    ledgerStatement: 'Taarifa ya Leja',
    statementTitle: 'Taarifa ya {name} {from} hadi {to}',
    totalCredits: 'Jumla ya Mikopo',
    totalDebits: 'Jumla ya Madeni',
    printedBy: 'Imechapishwa Na',
    printedOn: 'Imechapishwa Tarehe',
    costCenters: 'Vituo vya Gharama',
    date: 'Tarehe',
    reference: 'Rejea',
    description: 'Maelezo',
    debit: 'Deni (Debit)',
    credit: 'Mkopo (Credit)',
    balance: 'Salio',
    liability: 'Deni',
    liabilityStatement: 'Taarifa ya {name}',
    liabilityReport: 'Ripoti ya madeni',
    close: 'Funga',
    total: 'JUMLA',
    loadFailed: 'Taarifa haikuweza kupakiwa',
  },
};

export default otherReports;
