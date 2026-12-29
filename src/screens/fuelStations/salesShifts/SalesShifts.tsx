// Port of live-repo fuelStation/shifts/StationShiftsSelector.jsx (the page behind Fuel › Sales
// Shifts; web has no page gate, the menu gates the item): the station picker, then the chosen
// station's sales shifts (SalesShiftsContent).

import React from 'react';
import StationFirstPage from '../shared/StationFirstPage';
import SalesShiftsContent from './SalesShiftsContent';

export function FuelSalesShifts() {
  return (
    <StationFirstPage>{(station) => <SalesShiftsContent station={station} />}</StationFirstPage>
  );
}
