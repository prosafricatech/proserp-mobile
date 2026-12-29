// Port of live-repo bioProduction/unitGroups/UnitGroups.tsx (UnitGroupsPage and
// UnitGroupsContent, the latter on the shared BioMasterList): for those who may read Bio Farming
// reports, a "Cost by group" button that opens BioReports on the group-cost report; then the unit
// groups list, searchable and paged (10 at a time), filtered by farm, with the "new group"
// button for those who may create groups. The page gate is UnitGroups.tsx.

import { useNavigation, type NavigationProp } from '@react-navigation/native';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Snackbar } from 'react-native-paper';
import type { BioUnitGroup } from '../../../api/modules/bioProduction/types';
import { unitGroupsApi } from '../../../api/modules/bioProduction/unitGroups/services';
import { useAuth } from '../../../auth/AuthProvider';
import ProsRqList from '../../../components/list/ProsRqList';
import { dictionary } from '../../../i18n';
import type { DrawerParamList } from '../../../navigation/AppDrawer';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { bioKeys } from '../bioQueries';
import BioSelect from '../shared/BioSelect';
import { useBioFarmOptions } from '../shared/bioReferenceQueries';
import { useBioAccess } from '../shared/useBioAccess';
import UnitGroupActionTail from './UnitGroupActionTail';
import UnitGroupListItem from './UnitGroupListItem';

const text = dictionary.bioProduction.unitGroups;

// Web sends farm_id only when a farm is chosen.
type Filters = { farm_id?: number };
const NO_FILTERS: Filters = {};

export default function UnitGroupsContent() {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const canReport = useBioAccess().reports;
  const navigation = useNavigation<NavigationProp<DrawerParamList>>();
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  // The page shows the messages of its forms and rows (a deleted row unmounts with its own).
  const [notice, setNotice] = useState('');

  const farmsQuery = useBioFarmOptions();

  return (
    <View style={[styles.screen, { backgroundColor: palette.background }]}>
      {canReport ? (
        <View style={styles.reportRow}>
          <Button
            mode="outlined"
            icon="chart-bar"
            compact
            onPress={() => navigation.navigate('BioReports', { report: 'group-cost' })}
          >
            {text.costReport}
          </Button>
        </View>
      ) : null}

      <ProsRqList<BioUnitGroup, Filters>
        title={text.pageTitle}
        queryKey={bioKeys.unitGroups.list(authOrganization?.organization.id)}
        fetchPage={unitGroupsApi.list}
        filters={filters}
        emptyFilters={NO_FILTERS}
        onFiltersChange={setFilters}
        pageSize={10}
        searchPlaceholder={text.searchPlaceholder}
        toolbar={
          <BioSelect
            label={text.labels.farm}
            loading={farmsQuery.isLoading}
            options={(farmsQuery.data ?? []).map((farm) => ({ value: farm.id, label: farm.name }))}
            value={filters.farm_id ?? ''}
            onChange={(value) => setFilters(value === '' ? NO_FILTERS : { farm_id: Number(value) })}
          />
        }
        actionTail={<UnitGroupActionTail onNotice={setNotice} />}
        renderItem={(group) => <UnitGroupListItem group={group} onNotice={setNotice} />}
        keyExtractor={(group) => String(group.id)}
      />

      <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={4000}>
        {notice}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  reportRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: 16,
    paddingTop: 12,
  },
});
