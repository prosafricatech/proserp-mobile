import type en from '../../en/fuelStations/common';

// Swahili for dictionary.fuelStations.common; typed against the English file.
const common: typeof en = {
  // ---- Mobile: web hardcodes these in English (shifts/StationShiftsSelector and
  // dippings/DippingsSelector label the picker "Station"; shifts/SalesShifts and dippings/Dippings
  // show "Please select a Station" until one is chosen). ----
  station: 'Kituo',
  selectStation: 'Tafadhali chagua Kituo',

  // ---- Mobile: web hardcodes these in English (the option labels of shifts/ShiftTeamsSelector
  // and shifts/StationShiftsStatusSelector; their field labels are dictionary.tooltips.shiftTeam
  // and dictionary.tooltips.status). ----
  shiftFilters: {
    all: 'Zote',
    pending: 'Zinazosubiri',
    closed: 'Zilizofungwa',
  },
};

export default common;
