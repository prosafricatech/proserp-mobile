import type en from '../../en/pos/saleForm';

// Swahili for src/i18n/en/pos/saleForm.ts. Keys must match the English file.
const saleForm: typeof en = {
  labels: {
    product: 'Chagua Bidhaa',
    store: 'Stoo',
    currency: 'Sarafu',
  },
  validation: {
    wholeUnit: 'Bidhaa hii huuzwa kwa vipimo kamili — idadi haiwezi kuwa sehemu',
  },
  messages: {
    saved: 'Mauzo yamehifadhiwa',
  },
  assetBookingQuickAdd: {
    titles: {
      attachBooking: 'Ambatisha Uhifadhi wa Mali',
    },
    labels: {
      asset: 'Mali',
      start: 'Kuanza',
      end: 'Kuisha',
      rate: 'Kiwango',
    },
    messages: {
      noBillingProduct:
        '{code} haina bidhaa ya kutoza iliyounganishwa — utahitaji kuongeza kipengee sahihi kwenye mauzo haya mwenyewe.',
      enterRate:
        'Weka kiwango ili kuongeza {item} kama kipengee kwenye mauzo haya — haitaongezwa kiotomatiki bila kiwango.',
      theBillingProduct: 'bidhaa ya kutoza',
      checkingAvailability: 'Inakagua upatikanaji…',
      alreadyBooked:
        '{code} tayari imehifadhiwa kwa sehemu ya kipindi hiki{conflict}. Chagua muda au mali tofauti.',
    },
    buttons: {
      cancel: 'Ghairi',
      add: 'Ongeza',
    },
  },
};

export default saleForm;
