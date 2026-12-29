// Port of live-repo fuelStation/shifts/StationShiftsSelector.jsx and
// dippings/DippingsSelector.jsx (with Stations/StationProvider.tsx, which nothing renders): the
// station picker above the sales shifts and dippings pages. The options are the user's stations
// (useUserStations, saved on the device, so the page also opens offline); with exactly one it is
// chosen for them. The choice is not remembered: web keeps it in the page's state only. Until a
// station is chosen the page shows web's "Please select a Station".
//
// Web hands the station to the page as a prop and through StationFormContext. Contexts do not
// reach Paper portals (dialogs, full-screen forms), so mobile passes it explicitly: `children` is
// called with the chosen station, and dialogs and forms receive it as a prop.
//
// Deviation: web replaces the whole page with a progress bar while the stations load or refresh;
// here a thin bar shows under the picker and the page stays. The picker cannot be cleared back to
// no station (clearing only brings back the notice on web).

import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ProgressBar } from 'react-native-paper';
import type { FuelStation } from '../../../api/modules/fuelStations/types';
import InlineAlert from '../../../components/common/InlineAlert';
import { EmptyState, ErrorState, Loading } from '../../../components/common/ScreenState';
import { SelectInput } from '../../../components/form/SelectField';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { isUnavailableOffline, useUserStations } from './fuelReferenceQueries';

const t = dictionary.fuelStations.common;

const NO_STATIONS: FuelStation[] = [];

type Props = {
  /** The page below the picker, given the chosen station (always the latest copy from the list). */
  children: (station: FuelStation) => React.ReactNode;
};

export default function StationFirstPage({ children }: Props) {
  const { palette } = useAppTheme();

  const stationsQuery = useUserStations();
  const stations = stationsQuery.data ?? NO_STATIONS;

  // The station picked on this page; until then the only one, when there is just one.
  const [chosenId, setChosenId] = useState<number | null>(null);
  const listed = (id: number | null) =>
    id != null && stations.some((station) => station.id === id) ? id : null;
  const stationId = listed(chosenId) ?? (stations.length === 1 ? stations[0].id : null);
  const station = stations.find((item) => item.id === stationId) ?? null;

  const body = () => {
    if (station) return children(station);
    if (isUnavailableOffline(stationsQuery)) {
      return <EmptyState message={dictionary.offline.notAvailableOffline} />;
    }
    if (stationsQuery.isError && !stationsQuery.data) {
      return <ErrorState error={stationsQuery.error} onRetry={() => stationsQuery.refetch()} />;
    }
    if (stationsQuery.isLoading) return <Loading />;
    return (
      <View style={styles.notice}>
        <InlineAlert severity="info">{t.selectStation}</InlineAlert>
      </View>
    );
  };

  return (
    <View style={[styles.flex, { backgroundColor: palette.background }]}>
      <View style={[styles.header, { borderBottomColor: palette.divider }]}>
        <SelectInput
          label={t.station}
          options={stations.map((item) => ({ value: String(item.id), label: item.name }))}
          value={stationId == null ? '' : String(stationId)}
          onChange={(option) => setChosenId(Number(option.value))}
        />
        {stationsQuery.isFetching ? (
          <ProgressBar indeterminate color={palette.primary} style={styles.progress} />
        ) : null}
      </View>
      <View style={styles.flex}>{body()}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: {
    paddingHorizontal: 16,
    paddingTop: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  progress: { marginBottom: 4 },
  notice: { padding: 16 },
});
