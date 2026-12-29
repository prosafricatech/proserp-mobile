import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Chip, Text } from 'react-native-paper';
import {
  loanRequestsApi,
  type HrLoanRequest,
} from '../../../api/modules/humanResources/loanRequests/services';
import { employeeName } from '../../../api/modules/humanResources/employees/services';
import { useAuth } from '../../../auth/AuthProvider';
import { SelectInput } from '../../../components/form/SelectField';
import ProsRqList from '../../../components/list/ProsRqList';
import type { ProsRqPageRequest } from '../../../components/list/ProsRqList/types';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import RequisitionsWaitingForSelector from '../../processApproval/requisitions/RequisitionsWaitingForSelector';
import { useAllEmployees } from '../employees/EmployeeSelector';
import LoanRequestsActionTail from './LoanRequestsActionTail';
import LoanRequestsListItem from './LoanRequestsListItem';

const t = dictionary.hr.loanRequests.list;
const allLabel = dictionary.processApproval.processTypes.all;

type Filters = {
  employee_id: number | null;
  status: string | null;
  next_approval_role_id: number | null;
};
const emptyFilters: Filters = { employee_id: null, status: null, next_approval_role_id: null };

const STATUS_OPTIONS = [
  { label: t.statusOptions.in_review, value: 'in_review' },
  { label: t.statusOptions.on_hold, value: 'on hold' },
  { label: t.statusOptions.approved, value: 'approved' },
  { label: t.statusOptions.rejected, value: 'rejected' },
  { label: t.statusOptions.cancelled, value: 'cancelled' },
];

type Props = {
  // Accounts › Approved Loans passes 'approved' (web <LoanRequests defaultStatus='approved' />).
  defaultStatus?: string;
  defaultDisbursed?: boolean;
};

// Port of live-repo humanResources/loanRequests/LoanRequests.tsx.
export function LoanRequests({ defaultStatus, defaultDisbursed }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const employeesQuery = useAllEmployees();
  const employeeOptions = useMemo(
    () => [
      { value: '', label: allLabel },
      ...(employeesQuery.data ?? []).map((employee) => ({
        value: String(employee.id),
        label: employeeName(employee),
        description: employee.employee_number,
      })),
    ],
    [employeesQuery.data]
  );

  const fetchPage = (params: ProsRqPageRequest<Filters>) =>
    loanRequestsApi.list({
      ...params,
      status: defaultStatus ?? params.status,
      disbursed: defaultDisbursed === undefined ? undefined : defaultDisbursed ? 1 : 0,
    });

  return (
    <ProsRqList<HrLoanRequest, Filters>
      title={defaultStatus ? t.approvedTitle : t.title}
      queryKey={[
        'humanResources',
        authOrganization?.organization.id,
        'loanRequests',
        { defaultStatus, defaultDisbursed },
      ]}
      fetchPage={fetchPage}
      filters={filters}
      emptyFilters={emptyFilters}
      onFiltersChange={setFilters}
      searchable={false}
      actionTail={
        checkOrganizationPermission(PERMISSIONS.LOANS_CREATE) ? (
          <LoanRequestsActionTail />
        ) : undefined
      }
      toolbar={
        <View style={styles.toolbar}>
          <SelectInput
            label={dictionary.hr.employees.selector.label}
            options={employeeOptions}
            value={filters.employee_id ? String(filters.employee_id) : ''}
            onChange={(option) =>
              setFilters((current) => ({
                ...current,
                employee_id: option.value ? Number(option.value) : null,
              }))
            }
          />
          {!defaultStatus ? (
            <View>
              <Text style={[styles.label, { color: palette.textSecondary }]}>{t.status}</Text>
              <View style={styles.chips}>
                <Chip
                  selected={filters.status === null}
                  showSelectedCheck={false}
                  mode={filters.status === null ? 'flat' : 'outlined'}
                  onPress={() => setFilters((current) => ({ ...current, status: null }))}
                >
                  {allLabel}
                </Chip>
                {STATUS_OPTIONS.map((option) => (
                  <Chip
                    key={option.value}
                    selected={filters.status === option.value}
                    showSelectedCheck={false}
                    mode={filters.status === option.value ? 'flat' : 'outlined'}
                    onPress={() => setFilters((current) => ({ ...current, status: option.value }))}
                  >
                    {option.label}
                  </Chip>
                ))}
              </View>
            </View>
          ) : null}
          <RequisitionsWaitingForSelector
            value={filters.next_approval_role_id}
            onChange={(next_approval_role_id) =>
              setFilters((current) => ({ ...current, next_approval_role_id }))
            }
          />
        </View>
      }
      renderItem={(loanRequest) => <LoanRequestsListItem loanRequest={loanRequest} />}
      keyExtractor={(loanRequest) => String(loanRequest.id)}
      pageSize={10}
    />
  );
}

const styles = StyleSheet.create({
  toolbar: { gap: 12 },
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
