// Port of live-repo fuelStation/dippings/Dippings.tsx (with DippingsListItem, DippingsItemAction,
// DippingsOnScreen and DippingsPDF): the chosen station's dippings, searchable and paged (10 a
// page, like web), each with View and Delete. Web's `activeStation` prop is `station`; the
// picker above is StationFirstPage (Dippings.tsx). Web's create button (DippingsActionTail) and
// Edit are commented out, so mobile has neither: the shift form's Dipping tab records dippings.

import React from 'react';
import { dippingsApi } from '../../../api/modules/fuelStations/dippings/services';
import type { Dipping, FuelStation } from '../../../api/modules/fuelStations/types';
import { useAuth } from '../../../auth/AuthProvider';
import ProsRqList from '../../../components/list/ProsRqList';
import { fuelKeys } from '../fuelQueries';
import DippingListItem from './DippingListItem';

export type DippingsContentProps = {
  station: FuelStation;
};

// Web has a search box only, no filters.
type Filters = Record<string, never>;
const NO_FILTERS: Filters = {};

export default function DippingsContent({ station }: DippingsContentProps) {
  const { authOrganization } = useAuth();

  return (
    <ProsRqList<Dipping, Filters>
      // Web shows no title above the list.
      title=""
      queryKey={fuelKeys.dippings.list(authOrganization?.organization.id, station.id)}
      fetchPage={(params) => dippingsApi.list(station.id, params)}
      filters={NO_FILTERS}
      emptyFilters={NO_FILTERS}
      onFiltersChange={() => undefined}
      renderItem={(dipping) => <DippingListItem dipping={dipping} />}
      keyExtractor={(dipping) => String(dipping.id)}
      pageSize={10}
    />
  );
}
