// Extra POS strings (saleForm) that web hardcodes in JSX or that mobile needs.
// Web dictionary strings live in dictionary.pos; add only what is missing there.
// Keep keys aligned with src/i18n/sw/pos/saleForm.ts.
const saleForm = {
  // Default labels of the shared web pickers the sale form uses without a label prop
  // (ProductSelect, StoreSelector, CurrencySelector).
  labels: {
    product: 'Select Product',
    store: 'Store',
    currency: 'Currency',
  },
  validation: {
    // live-repo app/helpers/measurement-unit-helpers.js wholeUnitQuantityTest.
    wholeUnit: 'This product is sold in whole units — quantity cannot be a fraction',
  },
  messages: {
    // Shown only when the backend answers a save without a message.
    saved: 'Sale saved',
  },
  // Web forms/projectsAndMisc.json assetBookingQuickAdd (AssetBookingQuickAddForm).
  assetBookingQuickAdd: {
    titles: {
      attachBooking: 'Attach an Asset Booking',
    },
    labels: {
      asset: 'Asset',
      start: 'Start',
      end: 'End',
      rate: 'Rate',
    },
    messages: {
      noBillingProduct:
        "{code} has no billing product mapped — you'll need to add the appropriate item to this sale manually.",
      enterRate:
        "Enter a rate to add {item} as a line item on this sale — it won't be added automatically without one.",
      theBillingProduct: 'the billing product',
      checkingAvailability: 'Checking availability…',
      alreadyBooked:
        '{code} is already booked for part of this period{conflict}. Pick a different time or asset.',
    },
    buttons: {
      cancel: 'Cancel',
      add: 'Add',
    },
  },
};

export default saleForm;
