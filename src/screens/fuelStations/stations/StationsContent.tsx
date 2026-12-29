// Port of the list part of live-repo fuelStation/Stations/Stations.tsx: the stations, searchable
// and paged (10 a page, like web's JumboRqList), under web's "Fuel Stations" title with
// StationActionTail beside it. The page gates are Stations.tsx. Web's ProductsProvider,
// ProductsSelectProvider and LedgerSelectProvider only feed StationForm, whose pickers load
// their own options here.

import React from 'react';
import { stationsApi } from '../../../api/modules/fuelStations/stations/services';
import type { FuelStation } from '../../../api/modules/fuelStations/types';
import { useAuth } from '../../../auth/AuthProvider';
import ProsRqList from '../../../components/list/ProsRqList';
import { dictionary } from '../../../i18n';
import { fuelKeys } from '../fuelQueries';
import StationActionTail from './StationActionTail';
import StationListItem from './StationListItem';

const t = dictionary.fuelStations.stations;

// Web has a search box only, no filters.
type Filters = Record<string, never>;
const NO_FILTERS: Filters = {};

export default function StationsContent() {
  const { authOrganization } = useAuth();

  return (
    <ProsRqList<FuelStation, Filters>
      title={t.list.title}
      queryKey={fuelKeys.stations.list(authOrganization?.organization.id)}
      fetchPage={stationsApi.list}
      filters={NO_FILTERS}
      emptyFilters={NO_FILTERS}
      onFiltersChange={() => undefined}
      actionTail={<StationActionTail />}
      renderItem={(station) => <StationListItem station={station} />}
      keyExtractor={(station) => String(station.id)}
      pageSize={10}
    />
  );
}
