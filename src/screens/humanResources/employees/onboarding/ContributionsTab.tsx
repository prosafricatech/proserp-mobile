import { useQuery } from '@tanstack/react-query';
import React from 'react';
import type { OnboardingContribution } from '../../../../api/modules/humanResources/employees/services';
import { employerContributionTypesApi } from '../../../../api/modules/humanResources/employerContributionTypes/services';
import { useAuth } from '../../../../auth/AuthProvider';
import { dictionary } from '../../../../i18n';
import ScopeTypeTab from './ScopeTypeTab';

const t = dictionary.hr.employees.contributions;

// Port of live-repo employees/ContributionsTab.tsx (employee onboarding optional data).
export default function ContributionsTab({
  onAdd,
}: {
  onAdd: (row: OnboardingContribution) => void;
}) {
  const { authOrganization } = useAuth();
  const contributionTypesQuery = useQuery({
    queryKey: [
      'humanResources',
      authOrganization?.organization.id,
      'employerContributionTypes',
      'options',
    ],
    queryFn: () => employerContributionTypesApi.list({ page: 1, limit: 200 }),
  });

  return (
    <ScopeTypeTab
      typeLabel={t.labels.contributionType}
      typeRequired={t.errors.typeRequired}
      scopeRequired={t.errors.scopeRequired}
      types={contributionTypesQuery.data?.data ?? []}
      loading={contributionTypesQuery.isFetching}
      onAdd={({ name, ...row }) => onAdd({ ...row, contribution_name: name })}
    />
  );
}
