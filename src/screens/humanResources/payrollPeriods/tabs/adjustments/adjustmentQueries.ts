// Query hooks shared by the Adjustments tab and its dialogs.
import { useQueries, useQuery } from '@tanstack/react-query';
import { allowanceTypesApi } from '../../../../../api/modules/humanResources/allowanceTypes/services';
import { deductionTypesApi } from '../../../../../api/modules/humanResources/deductionTypes/services';
import { overtimeTypesApi } from '../../../../../api/modules/humanResources/overtimeTypes/services';
import { payrollPeriodsApi } from '../../../../../api/modules/humanResources/payrollPeriods/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import type { AdjustmentKind, OvertimeTypeOption } from './types';

const useOrgKey = () => {
  const { authOrganization } = useAuth();
  return ['humanResources', authOrganization?.organization.id] as const;
};

export const useAdjustmentsKey = (payrollPeriodId: number) => [
  ...useOrgKey(),
  'payrollPeriods',
  'adjustments',
  payrollPeriodId,
];

// Web getOvertimeTypesList({ limit: 200 }).
export const useOvertimeTypes = (enabled = true) => {
  const org = useOrgKey();
  const query = useQuery({
    queryKey: [...org, 'overtimeTypes', 'all200'],
    queryFn: () => overtimeTypesApi.list({ page: 1, limit: 200 }),
    enabled,
  });
  return (query.data?.data || []) as OvertimeTypeOption[];
};

// Web getAllowanceTypesList / getDeductionTypesList({ limit: 200 }).
export const useAdjustmentTypes = (kind: AdjustmentKind) => {
  const org = useOrgKey();
  const query = useQuery({
    queryKey: [...org, kind === 'allowance' ? 'allowanceTypes' : 'deductionTypes', 'all200'],
    queryFn: (): Promise<{ data?: { id: number; name: string }[] }> =>
      kind === 'allowance'
        ? allowanceTypesApi.list({ page: 1, limit: 200 })
        : deductionTypesApi.list({ page: 1, limit: 200 }),
  });
  return (query.data?.data || []).map((type) => ({
    id: type.id,
    name: type.name,
  }));
};

const hourlyRateKey = (org: readonly unknown[], employeeId?: number | null) => [
  ...org,
  'payrollPeriods',
  'absenceHourlyRate',
  employeeId,
];

// Web getAbsenceHourlyRate(employee_id) → { hourly_rate }.
export const useAbsenceHourlyRate = (employeeId: number | null | undefined, enabled = true) => {
  const org = useOrgKey();
  const query = useQuery({
    queryKey: hourlyRateKey(org, employeeId),
    queryFn: () => payrollPeriodsApi.absenceHourlyRate(employeeId!),
    enabled: enabled && !!employeeId,
  });
  return (query.data?.hourly_rate ?? null) as number | null;
};

// One derived-rate query per distinct employee in a batch (web ran one per row component).
export const useAbsenceHourlyRates = (employeeIds: number[]) => {
  const org = useOrgKey();
  const unique = Array.from(new Set(employeeIds));
  const results = useQueries({
    queries: unique.map((employeeId) => ({
      queryKey: hourlyRateKey(org, employeeId),
      queryFn: () => payrollPeriodsApi.absenceHourlyRate(employeeId),
    })),
  });
  const rates = new Map<number, number | null>();
  unique.forEach((employeeId, index) =>
    rates.set(employeeId, (results[index].data?.hourly_rate ?? null) as number | null)
  );
  return rates;
};
