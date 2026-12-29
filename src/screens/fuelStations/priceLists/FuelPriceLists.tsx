import React from 'react';
import { PriceLists } from '../../pos/priceLists/PriceLists';

// Port of live-repo app/[lang]/(common)/fuelStations/price_lists/page.tsx: the POS price lists
// screen in fuel mode (fuel products only, GET /fuel-stations/fuel-pricelists).
export function FuelPriceLists() {
  return <PriceLists fuelPriceLists />;
}
