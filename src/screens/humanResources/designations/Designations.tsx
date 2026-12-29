import React from 'react';
import {
  designationsApi,
  type Designation,
} from '../../../api/modules/humanResources/designations/services';
import { useAuth } from '../../../auth/AuthProvider';
import ProsRqList from '../../../components/list/ProsRqList';
import { dictionary } from '../../../i18n';
import DesignationActionTail from './DesignationActionTail';
import DesignationListItem from './DesignationListItem';

export function Designations() {
  const { authOrganization } = useAuth();
  const queryKey = ['humanResources', authOrganization?.organization.id, 'designations'];

  return (
    <ProsRqList<Designation, Record<string, never>>
      title={dictionary.hr.designations.list.title}
      queryKey={queryKey}
      fetchPage={designationsApi.list}
      filters={{}}
      emptyFilters={{}}
      onFiltersChange={() => undefined}
      actionTail={<DesignationActionTail />}
      renderItem={(designation) => <DesignationListItem designation={designation} />}
      keyExtractor={(designation) => String(designation.id)}
      pageSize={10}
    />
  );
}
