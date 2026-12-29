import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { myHrPayslipsApi } from '../../../../api/modules/humanResources/myHr/payslips/services';
import { useAuth } from '../../../../auth/AuthProvider';
import { SelectInput, type SelectOption } from '../../../../components/form/SelectField';
import ProsRqList from '../../../../components/list/ProsRqList/ProsRqList';
import { dictionary } from '../../../../i18n';
import MyHrPayslipsListItem from './MyHrPayslipsListItem';

const t = dictionary.myHr.payslips;

type Filters = { payroll_period_id: string };
const emptyFilters: Filters = { payroll_period_id: '' };

// Port of live-repo humanResources/myHr/payslipsTab/MyHrPayslips.tsx: a payroll-period picker
// above the list (no keyword search on web).
export default function MyHrPayslips() {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization?.id;
  const [filters, setFilters] = useState<Filters>(emptyFilters);

  const { data: periodsPage } = useQuery({
    queryKey: ['myHr', organizationId, 'payrollPeriods'],
    queryFn: myHrPayslipsApi.payrollPeriods,
  });

  // Web label: "2026 - July (approved)". The first option clears the filter (web's clear button).
  const periodOptions: SelectOption[] = [
    { value: '', label: t.allPeriods },
    ...(periodsPage?.data ?? []).map((period) => ({
      value: String(period.id),
      label: `${period.year} - ${t.months[period.month - 1] || period.month}${
        period.status ? ` (${period.status})` : ''
      }`,
    })),
  ];

  return (
    <ProsRqList
      title=""
      searchable={false}
      queryKey={['myHr', organizationId, 'payslips']}
      fetchPage={myHrPayslipsApi.payslips}
      filters={filters}
      emptyFilters={emptyFilters}
      onFiltersChange={setFilters}
      toolbar={
        <SelectInput
          label={t.payrollPeriod}
          options={periodOptions}
          value={filters.payroll_period_id}
          onChange={(option) => setFilters({ payroll_period_id: option.value })}
        />
      }
      renderItem={(payslip) => <MyHrPayslipsListItem payslip={payslip} />}
      keyExtractor={(payslip) => String(payslip.id)}
      pageSize={10}
    />
  );
}
