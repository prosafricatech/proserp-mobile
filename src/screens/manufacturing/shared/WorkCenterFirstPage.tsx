// Port of live-repo production/batches/ProductionBatches.jsx (the work-center picker above the
// production batches) with the notice of ProductionBatchesList.jsx. The options are the user's
// work centers (useUserWorkCenters); with exactly one it is chosen for them. The choice is not
// remembered: web keeps it in the page's state only. Until a work center is chosen the page shows
// web's "Please select a Work Center".
//
// Web hands the work center to the list as a prop and to the forms through
// ProductionBatchesContext. Contexts do not reach Paper portals (dialogs, full-screen forms), so
// mobile passes it explicitly: `children` is called with the chosen work center, and dialogs and
// forms receive it as a prop.
//
// Manufacturing is online only: offline with no work centers loaded, the page says so.
//
// Deviation: web replaces the whole page with a progress bar while the work centers load; here a
// thin bar shows under the picker and the page stays. The picker cannot be cleared back to no
// work center (clearing only brings back the notice on web).

import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ProgressBar } from 'react-native-paper';
import type { WorkCenter } from '../../../api/modules/manufacturing/types';
import InlineAlert from '../../../components/common/InlineAlert';
import { EmptyState, ErrorState, Loading } from '../../../components/common/ScreenState';
import { SelectInput } from '../../../components/form/SelectField';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { isUnavailableOffline, useUserWorkCenters } from './manufacturingReferenceQueries';

const t = dictionary.manufacturing.common;

const NO_WORK_CENTERS: WorkCenter[] = [];

type Props = {
  /**
   * The page below the picker, given the chosen work center (always the latest copy from the
   * list).
   */
  children: (workCenter: WorkCenter) => React.ReactNode;
};

export default function WorkCenterFirstPage({ children }: Props) {
  const { palette } = useAppTheme();

  const workCentersQuery = useUserWorkCenters();
  const workCenters = workCentersQuery.data ?? NO_WORK_CENTERS;

  // The work center picked on this page; until then the only one, when there is just one.
  const [chosenId, setChosenId] = useState<number | null>(null);
  const listed = (id: number | null) =>
    id != null && workCenters.some((workCenter) => workCenter.id === id) ? id : null;
  const workCenterId = listed(chosenId) ?? (workCenters.length === 1 ? workCenters[0].id : null);
  const workCenter = workCenters.find((item) => item.id === workCenterId) ?? null;

  const body = () => {
    if (workCenter) return children(workCenter);
    if (isUnavailableOffline(workCentersQuery)) {
      return <EmptyState message={dictionary.offline.notAvailableOffline} />;
    }
    if (workCentersQuery.isError && !workCentersQuery.data) {
      return (
        <ErrorState error={workCentersQuery.error} onRetry={() => workCentersQuery.refetch()} />
      );
    }
    if (workCentersQuery.isLoading) return <Loading />;
    return (
      <View style={styles.notice}>
        <InlineAlert severity="info">{t.selectWorkCenter}</InlineAlert>
      </View>
    );
  };

  return (
    <View style={[styles.flex, { backgroundColor: palette.background }]}>
      <View style={[styles.header, { borderBottomColor: palette.divider }]}>
        <SelectInput
          label={t.workCenter}
          options={workCenters.map((item) => ({ value: String(item.id), label: item.name }))}
          value={workCenterId == null ? '' : String(workCenterId)}
          onChange={(option) => setChosenId(Number(option.value))}
        />
        {workCentersQuery.isFetching ? (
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
