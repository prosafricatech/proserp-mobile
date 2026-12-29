import type en from '../../en/accountsExtra/budgetForm';

// Swahili for dictionary.accountsExtra.budgetForm; typed against the English file.
const budgetForm: typeof en = {
  // Web dictionary.forms.projects.budgets.
  form: {
    errors: {
      nameRequired: 'Jina la bajeti linahitajika',
      startDateRequired: 'Tarehe ya Kuanza inahitajika',
      endDateRequired: 'Tarehe ya Kuisha inahitajika',
      endAfterStart: 'Tarehe ya kuisha lazima iwe baada ya tarehe ya kuanza',
      costCenterRequired: 'Kituo cha Gharama kinahitajika',
    },
    titles: {
      duplicate: 'Nakili Bajeti ya {name}',
      edit: 'Hariri Bajeti ya {name}',
      newProject: 'Bajeti Mpya ya Mradi',
      new: 'Bajeti Mpya',
    },
    dialogs: {
      restoreTitle: 'Rejesha Kazi za Mkataba Mdogo za Awali?',
      restoreText:
        'Una Kazi za Mkataba Mdogo za awali kwa kituo hiki cha gharama. Je, ungependa kuzirejesha au kuanza na orodha tupu?',
      lossTitle: 'Kazi za Mkataba Mdogo Zitapotea',
      lossText:
        'Kubadilisha kituo cha gharama kutafuta Kazi zote za Mkataba Mdogo za sasa. Je, unataka kuendelea?',
      unsavedTitle: 'Kipengee cha Gharama Hakijahifadhiwa',
      unsavedText:
        'Una mabadiliko ambayo hayajahifadhiwa kwenye fomu ya Vipengee vya Gharama. Je, unataka kuongeza kipengee kwanza, au kuwasilisha bila kukiongeza?',
    },
    buttons: {
      startNew: 'Anza Upya',
      restorePrevious: 'Rejesha za Awali',
      cancel: 'Ghairi',
      continue: 'Endelea',
      submit: 'Wasilisha',
      submitWithoutAdd: 'Wasilisha Bila Kuongeza',
      addAndSubmit: 'Ongeza na Wasilisha',
    },
    labels: {
      budgetName: 'Jina la Bajeti',
      startDate: 'Tarehe ya Kuanza',
      endDate: 'Tarehe ya Kuisha',
      costCenter: 'Kituo cha Gharama',
      remarks: 'Maoni',
      optionalFilters: 'Vichujio Hiari',
      filtersHint:
        'Tumia vichujio hivi kupunguza vipengee vilivyoorodheshwa. Acha wazi kuonyesha vyote.',
      showFilters: 'Onyesha Vichujio',
      filterBoundTo: 'Chuja kwa Kilichofungwa (Hiari)',
      all: 'Vyote',
      task: 'Kazi',
      filterByTask: 'Chuja kwa Kazi (Hiari)',
      selectBoundTo: 'Chagua Kilichofungwa ili kuwezesha kichujio cha Kazi',
      filterByExpense: 'Chuja kwa Gharama (Hiari)',
      filterByProduct: 'Chuja kwa Bidhaa (Hiari)',
      filterBySubTask: 'Chuja kwa Kazi ya Mkataba Mdogo (Hiari)',
      notRequired: 'Si lazima',
    },
    tabs: {
      expenseItems: 'Vipengee vya Gharama',
      productItems: 'Vipengee vya Bidhaa',
      subcontractTask: 'Kazi ya Mkataba Mdogo',
      summary: 'Muhtasari',
    },
  },

  // Web dictionary.forms.projects.budgetItems.
  items: {
    errors: {
      productRequired: 'Jina la bidhaa linahitajika',
      expenseRequired: 'Jina la gharama linahitajika',
      currencyRequired: 'Sarafu inahitajika',
      exchangeRateRequired: 'Kiwango cha ubadilishaji kinahitajika',
      rateRequired: 'Kiwango kinahitajika',
      quantityRequired: 'Kiasi kinahitajika',
      unitRequired: 'Kipimo kinahitajika',
      wholeUnit: 'Kipimo hiki ni cha vipimo kamili tu — kiasi hakiwezi kuwa sehemu',
      alternativeSameAsMain: 'Bidhaa mbadala haiwezi kuwa sawa na Bidhaa Kuu.',
      boundToRequired: 'Kilichofungwa kinahitajika',
      selectTaskRequired: 'Kuchagua Kazi kunahitajika',
    },
    labels: {
      productName: 'Jina la bidhaa',
      expenseName: 'Jina la Gharama',
      boundTo: 'Kilichofungwa',
      task: 'Kazi',
      selectTask: 'Chagua Kazi',
      select: 'Chagua',
      unit: 'Kipimo',
      quantity: 'Kiasi',
      rate: 'Kiwango',
      exchangeRate: 'Kiwango cha Ubadilishaji',
      description: 'Maelezo',
      alternativeProducts: 'Bidhaa Mbadala',
      quickAddLedger: 'Ongeza Leja Haraka',
    },
    buttons: {
      done: 'Imekamilika',
      add: 'Ongeza',
    },
  },

  // Web dictionary.projectManagement.budgets.summary (the keys the summary tab shows).
  summary: {
    expenseItems: 'Vipengee vya Matumizi',
    productItems: 'Vipengee vya Bidhaa',
    subcontractTasks: 'Kazi za Mkataba Mdogo',
    overallTabsTotal: 'Jumla ya Jumla ya Vichupo',
    items: 'Vipengee',
    shareOfGrandTotal: 'Sehemu ya Jumla Kuu',
    totalAmount: 'Kiasi Jumla',
    grandTotal: 'Jumla Kuu',
  },

  // Strings web hardcodes in English, and mobile-only labels.
  mobile: {
    currency: 'Sarafu',
    exchangeRateShort: 'Ubadilishaji: {rate}',
    wholeUnitProduct: 'Bidhaa hii inauzwa kwa vipimo kamili — idadi haiwezi kuwa sehemu',
    clear: 'Futa',
    somethingWentWrong: 'Hitilafu imetokea',
  },
};

export default budgetForm;
