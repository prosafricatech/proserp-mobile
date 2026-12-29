import { useQuery } from '@tanstack/react-query';
import React from 'react';
import type { OnboardingDeduction } from '../../../../api/modules/humanResources/employees/services';
import { deductionTypesApi } from '../../../../api/modules/humanResources/deductionTypes/services';
import { useAuth } from '../../../../auth/AuthProvider';
import { dictionary } from '../../../../i18n';
import ScopeTypeTab from './ScopeTypeTab';

const t = dictionary.hr.employees.deductions;

// Port of live-repo employees/DeductionsTab.tsx (employee onboarding optional data).
export default function DeductionsTab({ onAdd }: { onAdd: (row: OnboardingDeduction) => void }) {
  const { authOrganization } = useAuth();
  const deductionTypesQuery = useQuery({
    queryKey: ['humanResources', authOrganization?.organization.id, 'deductionTypes', 'options'],
    queryFn: () => deductionTypesApi.list({ page: 1, limit: 200 }),
  });

  return (
    <ScopeTypeTab
      typeLabel={t.labels.deductionType}
      typeRequired={t.errors.typeRequired}
      scopeRequired={t.errors.scopeRequired}
      types={deductionTypesQuery.data?.data ?? []}
      loading={deductionTypesQuery.isFetching}
      onAdd={({ name, ...row }) => onAdd({ ...row, deduction_name: name })}
    />
  );
}
