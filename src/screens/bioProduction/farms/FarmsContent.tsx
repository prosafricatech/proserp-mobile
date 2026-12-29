// Port of the list part of live-repo bioProduction/farms/Farms.tsx (FarmsContent), which web
// renders through the shared BioMasterList: the farms list, searchable and paged (10 at a time),
// with the "new farm" button for those who may create farms. The page gate is Farms.tsx.

import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Snackbar } from 'react-native-paper';
import { farmsApi } from '../../../api/modules/bioProduction/farms/services';
import type { BioFarm } from '../../../api/modules/bioProduction/types';
import { useAuth } from '../../../auth/AuthProvider';
import ProsRqList from '../../../components/list/ProsRqList';
import { dictionary } from '../../../i18n';
import { bioKeys } from '../bioQueries';
import FarmActionTail from './FarmActionTail';
import FarmListItem from './FarmListItem';

const text = dictionary.bioProduction.farms;

type Filters = Record<string, never>;
const NO_FILTERS: Filters = {};

export default function FarmsContent() {
  const { authOrganization } = useAuth();
  // The page shows the messages of its forms and rows (a deleted row unmounts with its own).
  const [notice, setNotice] = useState('');

  return (
    <View style={styles.screen}>
      <ProsRqList<BioFarm, Filters>
        title={text.pageTitle}
        queryKey={bioKeys.farms.list(authOrganization?.organization.id)}
        fetchPage={farmsApi.list}
        filters={NO_FILTERS}
        emptyFilters={NO_FILTERS}
        onFiltersChange={() => undefined}
        pageSize={10}
        searchPlaceholder={text.searchPlaceholder}
        actionTail={<FarmActionTail onNotice={setNotice} />}
        renderItem={(farm) => <FarmListItem farm={farm} onNotice={setNotice} />}
        keyExtractor={(farm) => String(farm.id)}
      />
      <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={4000}>
        {notice}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
});
