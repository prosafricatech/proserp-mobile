// Port of the list part of live-repo bioProduction/measurementParameters/MeasurementParameters.tsx
// (MeasurementParametersContent), which web renders through the shared BioMasterList: the
// parameters list, searchable and paged (10 at a time), with the "new parameter" button for
// those who may create parameters. The page gate is MeasurementParameters.tsx.

import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Snackbar } from 'react-native-paper';
import { measurementParametersApi } from '../../../api/modules/bioProduction/measurementParameters/services';
import type { BioMeasurementParameter } from '../../../api/modules/bioProduction/types';
import { useAuth } from '../../../auth/AuthProvider';
import ProsRqList from '../../../components/list/ProsRqList';
import { dictionary } from '../../../i18n';
import { bioKeys } from '../bioQueries';
import ParameterActionTail from './ParameterActionTail';
import ParameterListItem from './ParameterListItem';

const text = dictionary.bioProduction.measurementParameters;

type Filters = Record<string, never>;
const NO_FILTERS: Filters = {};

export default function MeasurementParametersContent() {
  const { authOrganization } = useAuth();
  // The page shows the messages of its forms and rows (a deleted row unmounts with its own).
  const [notice, setNotice] = useState('');

  return (
    <View style={styles.screen}>
      <ProsRqList<BioMeasurementParameter, Filters>
        title={text.pageTitle}
        queryKey={bioKeys.measurementParameters.list(authOrganization?.organization.id)}
        fetchPage={measurementParametersApi.list}
        filters={NO_FILTERS}
        emptyFilters={NO_FILTERS}
        onFiltersChange={() => undefined}
        pageSize={10}
        searchPlaceholder={text.searchPlaceholder}
        actionTail={<ParameterActionTail onNotice={setNotice} />}
        renderItem={(parameter) => <ParameterListItem parameter={parameter} onNotice={setNotice} />}
        keyExtractor={(parameter) => String(parameter.id)}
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
