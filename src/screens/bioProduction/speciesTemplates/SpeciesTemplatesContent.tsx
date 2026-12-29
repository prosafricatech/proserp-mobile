// Port of the list part of live-repo bioProduction/speciesTemplates/SpeciesTemplates.tsx
// (SpeciesTemplatesContent), which web renders through the shared BioMasterList: the species
// templates list, searchable and paged (10 at a time), with the "new template" button for those
// who may create templates. Web wraps it in ProductsSelectProvider for the form's product
// pickers; on mobile those pickers read the shared product options query. The page gate is
// SpeciesTemplates.tsx.

import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Snackbar } from 'react-native-paper';
import { speciesTemplatesApi } from '../../../api/modules/bioProduction/speciesTemplates/services';
import type { BioSpeciesTemplate } from '../../../api/modules/bioProduction/types';
import { useAuth } from '../../../auth/AuthProvider';
import ProsRqList from '../../../components/list/ProsRqList';
import { dictionary } from '../../../i18n';
import { bioKeys } from '../bioQueries';
import SpeciesTemplateActionTail from './SpeciesTemplateActionTail';
import SpeciesTemplateListItem from './SpeciesTemplateListItem';

const text = dictionary.bioProduction.speciesTemplates;

type Filters = Record<string, never>;
const NO_FILTERS: Filters = {};

export default function SpeciesTemplatesContent() {
  const { authOrganization } = useAuth();
  // The page shows the messages of its forms and rows (a deleted row unmounts with its own).
  const [notice, setNotice] = useState('');

  return (
    <View style={styles.screen}>
      <ProsRqList<BioSpeciesTemplate, Filters>
        title={text.pageTitle}
        queryKey={bioKeys.speciesTemplates.list(authOrganization?.organization.id)}
        fetchPage={speciesTemplatesApi.list}
        filters={NO_FILTERS}
        emptyFilters={NO_FILTERS}
        onFiltersChange={() => undefined}
        pageSize={10}
        searchPlaceholder={text.searchPlaceholder}
        actionTail={<SpeciesTemplateActionTail onNotice={setNotice} />}
        renderItem={(template) => (
          <SpeciesTemplateListItem template={template} onNotice={setNotice} />
        )}
        keyExtractor={(template) => String(template.id)}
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
