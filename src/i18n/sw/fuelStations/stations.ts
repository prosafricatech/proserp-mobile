import type en from '../../en/fuelStations/stations';

// Swahili for dictionary.fuelStations.stations; typed against the English file.
const stations: typeof en = {
  // ---- Copied from web dictionary.forms.stations
  // (src/dictionaries/sw/forms/productionAndFuel.json). ----
  titles: {
    edit: 'Hariri {name}',
    new: 'Kituo Kipya',
  },
  labels: {
    stationName: 'Jina la kituo',
    address: 'Anwani',
    users: 'Watumiaji',
    collectionAccounts: 'Akaunti za Makusanyo',
    shiftName: 'Jina la Zamu',
    startTime: 'Muda wa Kuanza',
    endTime: 'Muda wa Kuisha',
    description: 'Maelezo',
    cashierName: 'Jina la Mtunza Fedha',
    ledgers: 'Leja',
    fuel: 'Mafuta',
    pumpName: 'Jina la Pampu',
    tank: 'Tanki',
  },
  tabs: {
    shifts: 'Zamu',
    cashiers: 'Watunza Fedha',
    fuelPumps: 'Pampu za Mafuta',
  },
  buttons: {
    addShift: 'Ongeza Zamu',
    addCashier: 'Ongeza Mtunza Fedha',
    addFuelPump: 'Ongeza Pampu ya Mafuta',
    cancel: 'Ghairi',
    previous: 'Iliyotangulia',
    next: 'Inayofuata',
    submit: 'Wasilisha',
  },
  messages: {
    created: 'Kituo kimeundwa kwa mafanikio',
    updated: 'Kituo kimesasishwa kwa mafanikio',
  },
  validation: {
    stationNameRequired: 'Jina la kituo linahitajika',
    atLeastOneCollectionAccount: 'Angalau akaunti moja ya makusanyo inahitajika',
    collectionAccountsRequired: 'Akaunti za Makusanyo zinahitajika',
    shiftNameRequired: 'Jina la zamu linahitajika',
    startTimeRequired: 'Muda wa kuanza unahitajika',
    endTimeRequired: 'Muda wa kuisha unahitajika',
    atLeastOneShift: 'Angalau Zamu moja inahitajika',
    cashierNameRequired: 'Jina la mtunza fedha linahitajika',
    atLeastOneLedger: 'Angalau leja moja inahitajika',
    ledgerNameRequired: 'Jina la leja linahitajika',
    atLeastOneCashier: 'Angalau Mtunza Fedha mmoja anahitajika',
    pumpNameRequired: 'Jina la pampu linahitajika',
    fuelNameRequired: 'Jina la mafuta linahitajika',
    tankNameRequired: 'Jina la tanki linahitajika',
    atLeastOneFuelPump: 'Angalau Pampu moja ya Mafuta inahitajika',
  },

  // ---- Mobile: web hardcodes these in English (the "Fuel Stations" title of Stations.tsx;
  // StationItemAction's confirm dialog and snackbars). Its Edit and Delete menu items use
  // dictionary.masters.common. ----
  list: {
    title: 'Vituo vya Mafuta',
  },
  actions: {
    confirmDelete: 'Una uhakika unataka kufuta kituo hiki?',
    deleted: 'Kituo kimefutwa kwa mafanikio',
    deleteFailed: 'Imeshindwa kufuta kituo',
  },
};

export default stations;
