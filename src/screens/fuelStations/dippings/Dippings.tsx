// Port of live-repo fuelStation/dippings/DippingsSelector.jsx (the page behind Fuel › Dippings;
// web has no page gate, the menu gates the item): the station picker, then the chosen station's
// dippings (DippingsContent).

import React from 'react';
import StationFirstPage from '../shared/StationFirstPage';
import DippingsContent from './DippingsContent';

export function FuelDippings() {
  return <StationFirstPage>{(station) => <DippingsContent station={station} />}</StationFirstPage>;
}
