// Fuel Stations strings: Masters > Stations
// (list, form with the Shifts, Cashiers and Fuel pumps tabs).
// Read as dictionary.fuelStations.stations. Owner: F1 (stations and dippings).
// Keep keys aligned with src/i18n/sw/fuelStations/stations.ts.
const stations = {
  // ---- Copied from web dictionary.forms.stations
  // (src/dictionaries/en/forms/productionAndFuel.json). ----
  titles: {
    edit: 'Edit {name}',
    new: 'New Station',
  },
  labels: {
    stationName: 'Station name',
    address: 'Address',
    users: 'Users',
    collectionAccounts: 'Collection Accounts',
    shiftName: 'Shift Name',
    startTime: 'Start Time',
    endTime: 'End Time',
    description: 'Description',
    cashierName: 'Cashier Name',
    ledgers: 'Ledgers',
    fuel: 'Fuel',
    pumpName: 'Pump Name',
    tank: 'Tank',
  },
  tabs: {
    shifts: 'Shifts',
    cashiers: 'Cashiers',
    fuelPumps: 'Fuel Pumps',
  },
  buttons: {
    addShift: 'Add Shift',
    addCashier: 'Add Cashier',
    addFuelPump: 'Add Fuel Pump',
    cancel: 'Cancel',
    previous: 'Previous',
    next: 'Next',
    submit: 'Submit',
  },
  messages: {
    created: 'Station created successfully',
    updated: 'Station updated successfully',
  },
  validation: {
    stationNameRequired: 'Station name is required',
    atLeastOneCollectionAccount: 'At least one collection Account is required',
    collectionAccountsRequired: 'Collection Accounts are required',
    shiftNameRequired: 'Shift name is required',
    startTimeRequired: 'Start time is required',
    endTimeRequired: 'End time is required',
    atLeastOneShift: 'At least one Shift required',
    cashierNameRequired: 'Cashier name is required',
    atLeastOneLedger: 'At least one ledger is required',
    ledgerNameRequired: 'Ledger name is required',
    atLeastOneCashier: 'At least one Cashier required',
    pumpNameRequired: 'Pump name is required',
    fuelNameRequired: 'Fuel name is required',
    tankNameRequired: 'Tank name is required',
    atLeastOneFuelPump: 'At least one Fuel Pump required',
  },

  // ---- Mobile: web hardcodes these in English (the "Fuel Stations" title of Stations.tsx;
  // StationItemAction's confirm dialog and snackbars). Its Edit and Delete menu items use
  // dictionary.masters.common. ----
  list: {
    title: 'Fuel Stations',
  },
  actions: {
    confirmDelete: 'Are you sure you want to delete this station?',
    deleted: 'Station deleted successfully',
    deleteFailed: 'Failed to delete station',
  },
};

export default stations;
