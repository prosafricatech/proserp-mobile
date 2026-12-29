// Port of live-repo assets/depreciationRuns/DepreciationRuns.tsx below its page gates (applied by
// DepreciationRuns.tsx): the "Depreciation Runs" list, 10 a page, filtered by year (all years, or
// one from this year back to the organization's recording start year), with the New Depreciation
// Run button beside the title and the Auto-run button beside the year. Web's list has no search
// box. Online only: offline with nothing loaded, the list says so.
// The success and error messages of the rows and buttons show here, so a message outlives the
// row or dialog that sent it.

import dayjs from 'dayjs';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Portal, Snackbar } from 'react-native-paper';
import {
  depreciationRunsApi,
  type DepreciationRun,
} from '../../../api/modules/assets/depreciationRuns/services';
import { useAuth } from '../../../auth/AuthProvider';
import { SelectInput, type SelectOption } from '../../../components/form/SelectField';
import ProsRqList from '../../../components/list/ProsRqList';
import { dictionary } from '../../../i18n';
import { assetKeys } from '../assetQueries';
import DepreciationAutoRunAction from './DepreciationAutoRunAction';
import DepreciationRunListItem from './DepreciationRunListItem';
import NewDepreciationRunActionTail from './NewDepreciationRunActionTail';

const t = dictionary.assets.depreciationRuns.list.labels;

// Web queryParams: the year, 'all' or a year (sent as `year`).
type Filters = { year: string };
const ALL_YEARS: Filters = { year: 'all' };

// Web yearOptions: this year back to the recording start year; this year alone without a valid
// recording start date (or one in the future).
function yearOptions(recordingStartDate?: string | null): SelectOption[] {
  const currentYear = dayjs().year();
  const recordingStart = dayjs(recordingStartDate ?? undefined);
  const recordingStartYear = recordingStart.isValid() ? recordingStart.year() : currentYear;
  const startYear = Math.min(recordingStartYear, currentYear);
  const options: SelectOption[] = [{ value: 'all', label: t.allYears }];
  for (let year = currentYear; year >= startYear; year--) {
    options.push({ value: String(year), label: String(year) });
  }
  return options;
}

export default function DepreciationRunsContent() {
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  const [filters, setFilters] = useState<Filters>(ALL_YEARS);
  const [notice, setNotice] = useState('');

  return (
    <>
      <ProsRqList<DepreciationRun, Filters>
        title={t.listHeader}
        queryKey={assetKeys.depreciationRuns.list(organization?.id)}
        fetchPage={({ page, limit, year }) => depreciationRunsApi.list({ year, page, limit })}
        filters={filters}
        emptyFilters={ALL_YEARS}
        onFiltersChange={setFilters}
        searchable={false}
        pageSize={10}
        actionTail={<NewDepreciationRunActionTail onNotice={setNotice} />}
        toolbar={
          <View style={styles.toolbar}>
            <View style={styles.year}>
              <SelectInput
                label={t.year}
                options={yearOptions(organization?.recording_start_date)}
                value={filters.year}
                onChange={(option) => setFilters({ year: option.value })}
              />
            </View>
            <View style={styles.autoRun}>
              <DepreciationAutoRunAction onNotice={setNotice} />
            </View>
          </View>
        }
        renderItem={(run) => <DepreciationRunListItem run={run} onNotice={setNotice} />}
        keyExtractor={(run) => String(run.id)}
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
  toolbar: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  year: { flex: 1, minWidth: 120 },
  // Lines the button up with the year field (its label sits above the field).
  autoRun: { marginTop: 30, flexShrink: 1 },
});
