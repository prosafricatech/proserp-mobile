import type en from '../../en/accountsExtra/bankReconciliation';

// Swahili for dictionary.accountsExtra.bankReconciliation; typed against the English file.
const bankReconciliation: typeof en = {
  // BankAccounts, BankAccountListItem and BankAccountListItemAction (hardcoded English on web).
  accounts: {
    title: 'Upatanisho wa Benki',
    never: 'Bado',
    reconcile: 'Patanisha',
    edit: 'Hariri',
    delete: 'Futa',
    confirmDeleteTitle: 'Thibitisha Kufuta',
    confirmDeleteMessage: 'Una uhakika unataka kufuta akaunti ya benki ya {name}?',
    deleteFailed: 'Imeshindwa kufuta akaunti ya benki',
    yes: 'Ndiyo',
    openWorkspace: 'Fungua upatanisho wa {name}',
  },
  // BankAccountForm: web's yup schema shows yup's default English messages for the tolerance.
  accountForm: {
    toleranceNumber: 'Uvumilivu wa siku wa ulinganishaji otomatiki lazima uwe namba',
    toleranceMin: 'Uvumilivu wa siku wa ulinganishaji otomatiki lazima uwe 0 au zaidi',
    toleranceMax: 'Uvumilivu wa siku wa ulinganishaji otomatiki lazima uwe 60 au chini',
    // The clear button of the bank picker (web's MUI Autocomplete clear icon).
    clearBank: 'Ondoa benki',
  },
  // BankReconciliationWorkspace (hardcoded English on web).
  workspace: {
    // Web locked-hint.ts: the tooltip of every action a completed statement switches off.
    lockedHint: 'Taarifa hii imekamilishwa — ifungue upya ili kubadilisha hili.',
    noStatement: 'Bado hakuna taarifa iliyoingizwa kwa akaunti hii ya benki.',
    importStatement: 'Ingiza Taarifa ya Benki',
    importNewStatement: 'Ingiza Taarifa Mpya',
    deleteStatement: 'Futa Taarifa',
    statementReport: 'Taarifa ya Upatanisho',
    statementPeriod: 'Taarifa {from} – {to}',
    statementOption: '{from} – {to} ({status}{unmatched})',
    statementUnmatched: ', {count} haijalinganishwa',
    selectStatement: 'Taarifa',
    reopen: 'Fungua Upya',
    complete: 'Kamilisha Upatanisho',
    completeSuccess: 'Upatanisho umekamilishwa kwa mafanikio',
    completeFailed: 'Imeshindwa kukamilisha upatanisho',
    reopenTitle: 'Fungua upya upatanisho huu?',
    reopenMessage:
      'Taarifa hii ilikamilishwa na imefungwa. Kuifungua upya kunaruhusu ulinganisho kubadilishwa tena, na kunaondoa tarehe yake ya "mwisho kulinganishwa" hadi utakapoikamilisha tena. Mabadiliko haya yanarekodiwa kwenye kumbukumbu za ukaguzi.',
    reopenSuccess: 'Taarifa imefunguliwa upya',
    reopenFailed: 'Imeshindwa kufungua upya taarifa',
    deleteTitle: 'Futa taarifa hii?',
    deleteMessage:
      'Hii inafuta kabisa taarifa iliyoingizwa, kila mstari wake, na ulinganisho wote uliofanywa dhidi yake — na kuachilia rekodi za vitabuni zilizokuwa zimeunganishwa nazo. Hili haliwezi kutenduliwa. Anza upatanisho huu upya kabisa?',
    deleteSuccess: 'Taarifa imefutwa',
    deleteFailed: 'Imeshindwa kufuta taarifa',
    restoreSuccess: 'Mstari umerejeshwa',
    restoreFailed: 'Imeshindwa kurejesha mstari',
    unmarkSuccess: 'Imeondolewa kwenye zinazosubiri',
    unmarkFailed: 'Imeshindwa kuondoa alama',
    bulkSuccess: 'Imekamilika',
    bulkFailed: 'Kitendo cha pamoja kimeshindwa',
    selectedCount: '{count} zimechaguliwa',
    selectAll: 'Chagua zote ({count})',
    bulkTitleOne: '{action} kipengee 1?',
    bulkTitleMany: '{action} vipengee {count}?',
    yes: 'Ndiyo',
    from: 'Kuanzia',
    to: 'Hadi',
    clearDate: 'Futa tarehe',
    search: 'Tafuta',
    searchPlaceholder: 'Maelezo, rejea, hati, kiasi…',
    clearFilters: 'Futa vichujio',
    tabs: {
      unmatchedLines: 'Mistari ya Taarifa Isiyolinganishwa ({count})',
      unmatchedEntries: 'Rekodi za Vitabuni Zisizolinganishwa ({count})',
      matched: 'Zilizolinganishwa ({count})',
      ignored: 'Zilizopuuzwa ({count})',
      outstanding: 'Zinazosubiri ({count})',
    },
    noFilterMatches: 'Hakuna kinacholingana na vichujio vya sasa.',
    emptyUnmatchedLines: 'Hakuna mistari ya taarifa isiyolinganishwa.',
    emptyUnmatchedEntries: 'Hakuna rekodi za vitabuni zisizolinganishwa.',
    emptyMatched: 'Bado hakuna mistari iliyolinganishwa.',
    emptyIgnored: 'Hakuna mistari iliyopuuzwa.',
    emptyOutstanding: 'Hakuna rekodi za vitabuni zinazosubiri.',
    ignoreSelected: 'Puuza zilizochaguliwa',
    ignoreSelectedConfirm:
      'Mistari iliyochaguliwa itawekwa kando kama isiyotarajiwa kulingana na rekodi yoyote ya vitabuni. Mistari ambayo tayari ina rekodi za vitabuni zilizounganishwa itarukwa. Unaweza kuirejesha kutoka kichupo cha Zilizopuuzwa.',
    markOutstanding: 'Weka kama zinazosubiri',
    markOutstandingConfirm:
      'Rekodi za vitabuni zilizochaguliwa zitatambuliwa kama tofauti za muda na kuondolewa kwenye tofauti hadi zitakapoonekana kwenye taarifa ya baadaye. Rekodi ambazo tayari zimelinganishwa kikamilifu zitarukwa. Unaweza kuziondolea alama kutoka kichupo cha Zinazosubiri.',
    restoreSelected: 'Rejesha zilizochaguliwa',
    restoreSelectedConfirm:
      'Mistari iliyochaguliwa inarudi kwenye Mistari ya Taarifa Isiyolinganishwa.',
    restore: 'Rejesha',
    outstandingHelp:
      'Rekodi za vitabuni zinazotambuliwa kama tofauti halisi za muda (mfano hundi ambayo bado haijawasilishwa benki, au amana ambayo bado haijaingizwa) — hazihesabiwi kwenye tofauti iliyo juu hadi zitakapoonekana kwenye taarifa ya baadaye.',
    unmarkSelected: 'Ondoa alama kwenye zilizochaguliwa',
    unmarkSelectedConfirm:
      'Rekodi za vitabuni zilizochaguliwa zinarudi kwenye Rekodi za Vitabuni Zisizolinganishwa na kuhesabiwa tena kwenye tofauti.',
    markedBy: 'Iliwekwa kama inayosubiri na {name} tarehe {date}',
    markedNote: ' — "{note}"',
    unknownUser: 'hajulikani',
    unmark: 'Ondoa Alama',
    showMore: 'Onyesha zaidi ({shown} kati ya {total} zimeonyeshwa)',
    selectRow: 'Chagua',
  },
  // DifferenceSummary.
  summary: {
    closingBalance: 'Salio la Mwisho la Taarifa',
    bookBalance: 'Salio la Vitabu',
    difference: 'Tofauti',
    completed: 'Upatanisho huu umekamilishwa.',
    unbalanced:
      'Linganisha au puuza mistari ya taarifa iliyobaki, na linganisha au weka kama zinazosubiri rekodi za vitabuni zilizobaki, ili tofauti iwe sifuri kabla ya kukamilisha upatanisho huu.',
    balanced: 'Imesawazika — tayari kukamilisha upatanisho huu.',
  },
  // Shared by UnmatchedLineRow, UnmatchedJournalRow and MatchedLineGroup.
  rows: {
    matchSuccess: 'Imelinganishwa kwa mafanikio',
    matchFailed: 'Imeshindwa kulinganisha',
    removeSuccess: 'Imeondolewa kwa mafanikio',
    removeFailed: 'Imeshindwa kuondoa',
    remaining: 'Kilichobaki: {amount}',
    selectedTotal: 'Vilivyochaguliwa: {selected} / Kilichobaki: {remaining}',
    match: 'Linganisha',
    unlink: 'Tenganisha {name}',
  },
  // UnmatchedLineRow.
  lineRow: {
    ignoreSuccess: 'Mstari umepuuzwa',
    ignoreFailed: 'Imeshindwa kupuuza',
    reference: 'Rejea: {reference}',
    matchTo: 'Linganisha na rekodi za vitabuni',
    searchJournals: 'Tafuta rekodi za vitabuni…',
    suggestions:
      'Mapendekezo (gusa ili kuchagua; kiasi kinalingana lakini hakijathibitishwa kiotomatiki):',
  },
  // UnmatchedJournalRow.
  journalRow: {
    markOutstandingSuccess: 'Imewekwa kama inayosubiri',
    markOutstandingFailed: 'Imeshindwa kuweka kama inayosubiri',
    cancelSuccess: 'Muamala umeghairiwa',
    cancelFailed: 'Imeshindwa kughairi muamala',
    deleteSuccess: 'Muamala umefutwa',
    deleteFailed: 'Imeshindwa kufuta muamala',
    deleteTitle: 'Futa muamala huu ({type})?',
    deleteMessage:
      'Hii inafuta kabisa muamala na rekodi yake ya vitabuni. Hili haliwezi kutenduliwa. Endelea?',
    combineLines: 'Unganisha mistari ya taarifa',
    searchLines: 'Tafuta mistari ya taarifa…',
    markOutstanding: 'Weka kama Inayosubiri (tofauti ya muda)',
    cancel: 'Ghairi {type}',
    delete: 'Futa {type}',
  },
  // MatchedLineGroup.
  matched: {
    unmatchAllSuccess: 'Ulinganisho umeondolewa kwa mafanikio',
    unmatchAllFailed: 'Imeshindwa kuondoa ulinganisho',
    undoSuccess: 'Imetenguliwa',
    undoFailed: 'Imeshindwa kutengua',
    undoTitle: 'Tengua muamala huu?',
    undoMessage:
      'Hii inafuta kabisa muamala uliopelekwa kwa ajili ya ulinganisho huu — si ulinganisho wenyewe tu. Hili haliwezi kutenduliwa. Endelea?',
    statement: 'Taarifa',
    bookEntries: 'Rekodi {count} za vitabuni',
    unmatchAll: 'Ondoa Ulinganisho Wote',
    bookEntry: 'Rekodi ya Vitabuni',
    gap: 'Pengo la siku {days}',
    gapBeforeOne:
      'Rekodi ya vitabuni ina tarehe ya siku 1 kabla ya mstari wa taarifa — benki ilichelewa kukamilisha.',
    gapBeforeMany:
      'Rekodi ya vitabuni ina tarehe ya siku {days} kabla ya mstari wa taarifa — benki ilichelewa kukamilisha.',
    gapAfterOne: 'Rekodi ya vitabuni ina tarehe ya siku 1 baada ya mstari wa taarifa.',
    gapAfterMany: 'Rekodi ya vitabuni ina tarehe ya siku {days} baada ya mstari wa taarifa.',
    gapExceedsTolerance:
      ' Hilo ni pana kuliko dirisha la mapendekezo la siku {tolerance} la akaunti hii — hakikisha kwamba huu ndio ulinganisho sahihi.',
    gapCheck: ' Hakikisha kwamba huu ndio ulinganisho sahihi.',
    undo: 'Tengua',
  },
  // ReconciliationStatementReport and ReconciliationStatementOnScreen (hardcoded English on web;
  // the PDF and Excel keep web's English labels).
  statementReport: {
    title: 'Taarifa ya Upatanisho',
    bankAccount: 'Akaunti ya benki',
    from: 'Kuanzia',
    to: 'Hadi',
    generate: 'Tengeneza',
    close: 'Funga',
    views: {
      both: 'Zote mbili',
      reconciled: 'Zilizopatanishwa',
      unreconciled: 'Zisizopatanishwa',
    },
    loadFailed: 'Imeshindwa kupakia taarifa ya upatanisho',
    exportFailed: 'Faili la Excel halikuweza kutengenezwa',
    subtitle: '{account} · {from} hadi {to} · {view}',
    statementsCovered: 'Taarifa zilizohusika',
    noStatements: 'Hakuna taarifa ya benki inayoangukia kipindi hiki.',
    balances: 'Salio',
    bank: 'Benki',
    books: 'Vitabu',
    difference: 'Tofauti',
    wholePeriod: 'Kipindi chote',
    bankLines: 'Mistari ya benki',
    bookEntries: 'Rekodi za vitabuni',
    linesTitle: 'Mistari ya taarifa ya benki ({count})',
    entriesTitle: 'Rekodi za vitabuni ({count})',
    empty: 'Hakuna cha kuonyesha kwa chaguo hili.',
    notYetMatched: '{amount} bado hakijalinganishwa',
    // On-screen flags keep web's symbols.
    flagChips: {
      reconciled: '✔ Imepatanishwa',
      unreconciled: '✖ Haijapatanishwa',
      partial: '◐ Imelinganishwa kwa sehemu',
      outstanding: '◷ Inasubiri',
      ignored: '○ Imepuuzwa',
    },
    // reconciliation-statement-helpers wording, as shown on screen.
    text: {
      views: {
        both: 'Zilizopatanishwa na zisizopatanishwa',
        reconciled: 'Zilizopatanishwa pekee',
        unreconciled: 'Zisizopatanishwa pekee',
      },
      noVoucher: '[hakuna hati]',
      daysEarlier: 'siku {days} kabla',
      daysLater: 'siku {days} baadaye',
      matchedBy: '{name}, {date}',
      completedBy: ' na {name} tarehe {date}',
      balances: 'Benki {bankOpening} → {bankClosing} · Vitabu {bookOpening} → {bookClosing}',
      opening: 'Mwanzo',
      movement: 'Mabadiliko',
      closing: 'Mwisho',
    },
  },
};

export default bankReconciliation;
