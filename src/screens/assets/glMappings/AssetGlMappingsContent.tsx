// Port of live-repo assets/glMappings/AssetGlMappings.tsx below its page gates
// (AssetGlMappings.tsx): the GL mappings, searchable and paged (10 a page, like web's
// JumboRqList), under web's "Asset GL Mappings" title with AssetGlMappingActionTail beside it.
// Web's page also loads the product categories and wraps the list in LedgerSelectProvider, only to
// feed the form; here the form's pickers load their own (shared, cached) options. The save and
// delete notices show here, so a deleted row's notice outlives the row.

import React, { useState } from 'react';
import { Portal, Snackbar } from 'react-native-paper';
import {
  assetGlMappingsApi,
  type AssetGlMapping,
} from '../../../api/modules/assets/glMappings/services';
import { useAuth } from '../../../auth/AuthProvider';
import ProsRqList from '../../../components/list/ProsRqList';
import { dictionary } from '../../../i18n';
import { assetKeys } from '../assetQueries';
import AssetGlMappingActionTail from './AssetGlMappingActionTail';
import AssetGlMappingListItem from './AssetGlMappingListItem';

const t = dictionary.assets.glMappings;

// Web has a search box only, no filters.
type Filters = Record<string, never>;
const NO_FILTERS: Filters = {};

export default function AssetGlMappingsContent() {
  const { authOrganization } = useAuth();
  const [notice, setNotice] = useState('');

  return (
    <>
      <ProsRqList<AssetGlMapping, Filters>
        title={t.list.labels.listHeader}
        queryKey={assetKeys.glMappings.list(authOrganization?.organization.id)}
        fetchPage={assetGlMappingsApi.list}
        filters={NO_FILTERS}
        emptyFilters={NO_FILTERS}
        onFiltersChange={() => undefined}
        actionTail={<AssetGlMappingActionTail onNotice={setNotice} />}
        renderItem={(mapping) => <AssetGlMappingListItem mapping={mapping} onNotice={setNotice} />}
        keyExtractor={(mapping) => String(mapping.id)}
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
