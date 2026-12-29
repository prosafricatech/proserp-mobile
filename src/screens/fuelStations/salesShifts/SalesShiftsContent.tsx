// Port of live-repo fuelStation/shifts/SalesShifts.jsx (with SalesShiftsListItem,
// SalesShiftsActionTail and SalesShiftsItemAction): a station's sales shifts, searchable and
// paged (10 a page, like web), filtered by shift team, status and dates. Web's `activeStation`
// prop is `station`; the picker is StationFirstPage. Web's ledger, stakeholder and product select
// providers only feed the shift form, whose pickers load their own options here.
//
// Web toolbar → mobile: Status and Shift Team stay visible under the search bar. Web's From / To
// (behind its filter toggle, applied with its "Filter Dates" button) move into the filter sheet:
// Apply is that button, Clear is web's "Clear Filters", which clears the dates only. Web shows no
// title above the list; the add button sits where a title would be.

import dayjs from 'dayjs';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Portal, Snackbar } from 'react-native-paper';
import { salesShiftsApi } from '../../../api/modules/fuelStations/salesShifts/services';
import type {
  FuelStation,
  SalesShift,
  SalesShiftStatusFilter,
} from '../../../api/modules/fuelStations/types';
import { useAuth } from '../../../auth/AuthProvider';
import DateTimeInput from '../../../components/form/DateTimeInput';
import ProsRqList from '../../../components/list/ProsRqList';
import { dictionary } from '../../../i18n';
import { fuelKeys } from '../fuelQueries';
import ShiftTeamsSelector, { type ShiftTeamFilter } from '../shared/ShiftTeamsSelector';
import StationShiftsStatusSelector from '../shared/StationShiftsStatusSelector';
import SalesShiftsActionTail from './SalesShiftsActionTail';
import SalesShiftsListItem from './SalesShiftsListItem';

const t = dictionary.fuelStations.shiftDocument.list;

export type SalesShiftsContentProps = {
  station: FuelStation;
};

type Filters = {
  sales_outlet_shift_id: ShiftTeamFilter;
  status: SalesShiftStatusFilter;
  from: string | null;
  to: string | null;
};

// Web starts with every team ('null'), every status and no dates.
const INITIAL_FILTERS: Filters = {
  sales_outlet_shift_id: 'null',
  status: 'All',
  from: null,
  to: null,
};

export default function SalesShiftsContent({ station }: SalesShiftsContentProps) {
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;

  // WEB-QUIRK: the filters stay when another station is picked, the chosen team included (web
  // keeps its query params and only swaps the station id).
  const [filters, setFilters] = useState(INITIAL_FILTERS);

  // Delete messages from the rows (a deleted row leaves the list, its snackbar would go with it).
  const [notice, setNotice] = useState('');

  return (
    <>
      <ProsRqList<SalesShift, Filters>
        title=""
        queryKey={fuelKeys.salesShifts.list(organization?.id, station.id)}
        fetchPage={(params) => salesShiftsApi.list({ ...params, stationId: station.id })}
        filters={filters}
        emptyFilters={{ ...filters, from: null, to: null }}
        onFiltersChange={setFilters}
        toolbar={
          <View style={styles.toolbar}>
            <View style={styles.selector}>
              <StationShiftsStatusSelector
                value={filters.status}
                onChange={(status) => setFilters((current) => ({ ...current, status }))}
              />
            </View>
            <View style={styles.selector}>
              <ShiftTeamsSelector
                station={station}
                value={filters.sales_outlet_shift_id}
                onChange={(sales_outlet_shift_id) =>
                  setFilters((current) => ({ ...current, sales_outlet_shift_id }))
                }
              />
            </View>
          </View>
        }
        filterContent={(draft, setDraft) => (
          <>
            <DateTimeInput
              label={t.from}
              value={draft.from}
              minDate={organization?.recording_start_date}
              onChange={(from) => setDraft({ ...draft, from })}
            />
            <DateTimeInput
              label={t.to}
              value={draft.to}
              // WEB-QUIRK: web's minimum is dayjs(from), which is now until a From date is picked.
              minDate={draft.from ?? dayjs().toISOString()}
              onChange={(to) => setDraft({ ...draft, to })}
            />
          </>
        )}
        actionTail={<SalesShiftsActionTail station={station} onNotice={setNotice} />}
        renderItem={(shift) => (
          <SalesShiftsListItem shift={shift} station={station} onNotice={setNotice} />
        )}
        keyExtractor={(shift) => String(shift.id)}
        pageSize={10}
      />
      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={2800}>
          {notice}
        </Snackbar>
      </Portal>
    </>
  );
}

const styles = StyleSheet.create({
  toolbar: { flexDirection: 'row', gap: 8 },
  selector: { flex: 1 },
});
