// Extra POS strings (masters) that web hardcodes in JSX or that mobile needs.
// Web dictionary strings live in dictionary.pos; add only what is missing there.
// Keep keys aligned with src/i18n/sw/pos/masters.ts.
const masters = {
  // live-repo shared/Information/UnsubscribedAccess.tsx and UnauthorizedAccess.tsx.
  access: {
    unsubscribed: 'Your organization has not subscribed to {modules}',
    unauthorized: 'You do not have permission to access the requested page!',
    goToDashboard: 'Go to Dashboard',
    posModule: 'Point of Sale (POS)',
  },
  common: {
    // Default labels of web StoreSelector, ProductCategoriesSelector and UsersSelector.
    store: 'Store',
    productCategory: 'Product Category',
    users: 'Users',
  },
  // Mobile picker (web MUI Autocomplete).
  picker: {
    clear: 'Clear selection',
    done: 'Done',
  },
  outletSelector: {
    label: 'Outlet',
    allOutlets: 'All Outlets',
  },
  outlets: {
    title: 'Sales Outlets',
    stores: 'Stores',
    countersCount: 'Counters: {count}',
    usersCount: 'Users: {count}',
  },
  outletForm: {
    removeCounter: 'Remove counter',
  },
  priceLists: {
    title: 'Price Lists',
    addPriceList: 'Add Price List',
    priceListExcel: 'Price List Excel',
    confirmDeleteTitle: 'Confirm Price',
    confirmDeleteBody: 'Are you sure you want to delete this Price?',
    documentTitle: 'Price List from {date}',
  },
  priceListForm: {
    // Mobile names the invalid row web blocks silently.
    rowError: 'Item {number}: {message}',
  },
  priceListExcel: {
    title: 'Excel Template',
    effectiveDate: 'Effective Date',
    outlets: 'Outlets',
    chooseFile: 'Choose file',
    noFileChosen: 'No file chosen',
    upload: 'Upload',
    or: 'OR',
    downloadPrompt: 'Download Excel template to prepare your data:',
    downloadTemplate: 'Download Template',
    cancel: 'Cancel',
    effectiveDateRequired: 'Effective date is required',
    outletsRequired: 'At least one outlet must be selected',
    fileRequired: 'Excel file is required',
    downloadError: 'Error downloading Excel template',
  },
  posSettings: {
    title: '{name} Settings',
    moduleNotFound: 'POS module not found in active subscriptions',
  },
  // live-repo sharedComponents/ModuleSettings.tsx.
  moduleSettings: {
    empty: 'No module settings found',
    noChanges: 'No changes to save',
    save: 'Save',
    failed: 'An error occurred',
    infoAbout: 'About {name}',
  },
};

export default masters;
