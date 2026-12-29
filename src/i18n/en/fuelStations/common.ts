// Fuel Stations strings: words the Fuel Stations screens share
// (the station picker, the shift list filters).
// Read as dictionary.fuelStations.common. Owner: scaffold (F0).
// Keep keys aligned with src/i18n/sw/fuelStations/common.ts.
const common = {
  // ---- Mobile: web hardcodes these in English (shifts/StationShiftsSelector and
  // dippings/DippingsSelector label the picker "Station"; shifts/SalesShifts and dippings/Dippings
  // show "Please select a Station" until one is chosen). ----
  station: 'Station',
  selectStation: 'Please select a Station',

  // ---- Mobile: web hardcodes these in English (the option labels of shifts/ShiftTeamsSelector
  // and shifts/StationShiftsStatusSelector; their field labels are dictionary.tooltips.shiftTeam
  // and dictionary.tooltips.status). ----
  shiftFilters: {
    all: 'All',
    pending: 'Pending',
    closed: 'Closed',
  },
};

export default common;
