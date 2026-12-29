import React from 'react';
import {
  employerContributionTypesApi,
  type EmployerContributionType,
} from '../../../api/modules/humanResources/employerContributionTypes/services';
import { useAuth } from '../../../auth/AuthProvider';
import ProsRqList from '../../../components/list/ProsRqList';
import { dictionary } from '../../../i18n';
import EmployerContributionTypeActionTail from './EmployerContributionTypeActionTail';
import EmployerContributionTypeListItem from './EmployerContributionTypeListItem';

export function EmployerContributionTypes() {
  const { authOrganization } = useAuth();
  const queryKey = [
    'humanResources',
    authOrganization?.organization.id,
    'employerContributionTypes',
  ];

  return (
    <ProsRqList<EmployerContributionType, Record<string, never>>
      title={dictionary.hr.employerContributionTypes.list.title}
      queryKey={queryKey}
      fetchPage={employerContributionTypesApi.list}
      filters={{}}
      emptyFilters={{}}
      onFiltersChange={() => undefined}
      actionTail={<EmployerContributionTypeActionTail />}
      renderItem={(contributionType) => (
        <EmployerContributionTypeListItem contributionType={contributionType} />
      )}
      keyExtractor={(contributionType) => String(contributionType.id)}
      pageSize={50}
    />
  );
}
