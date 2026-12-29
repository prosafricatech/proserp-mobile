// Port of live-repo production/boms/BillOfMaterials.jsx: the bills of materials, searchable and
// paged (10 a page, like web's JumboRqList), under web's "Bill Of Materials" title with
// BillOfMaterialActionTail beside it. Web's ProductsProvider and ProductsSelectProvider feed the
// form, whose pickers load the product options themselves here. Manufacturing is online only:
// offline with no page loaded, the list says so (ProsRqList).

import React from 'react';
import { billOfMaterialsApi } from '../../../api/modules/manufacturing/billOfMaterials/services';
import type { BillOfMaterial } from '../../../api/modules/manufacturing/types';
import { useAuth } from '../../../auth/AuthProvider';
import ProsRqList from '../../../components/list/ProsRqList';
import { dictionary } from '../../../i18n';
import { mfgKeys } from '../manufacturingQueries';
import BillOfMaterialActionTail from './BillOfMaterialActionTail';
import BillOfMaterialsListItem from './BillOfMaterialsListItem';

const t = dictionary.manufacturing.boms;

// Web has a search box only, no filters.
type Filters = Record<string, never>;
const NO_FILTERS: Filters = {};

export default function BillOfMaterialsContent() {
  const { authOrganization } = useAuth();

  return (
    <ProsRqList<BillOfMaterial, Filters>
      title={t.list.title}
      queryKey={mfgKeys.billOfMaterials.list(authOrganization?.organization.id)}
      fetchPage={billOfMaterialsApi.list}
      filters={NO_FILTERS}
      emptyFilters={NO_FILTERS}
      onFiltersChange={() => undefined}
      actionTail={<BillOfMaterialActionTail />}
      renderItem={(billOfMaterial) => <BillOfMaterialsListItem billOfMaterial={billOfMaterial} />}
      keyExtractor={(billOfMaterial) => String(billOfMaterial.id)}
      pageSize={10}
    />
  );
}
