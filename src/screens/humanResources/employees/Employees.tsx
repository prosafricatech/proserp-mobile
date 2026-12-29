import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Chip, Portal, Snackbar, Text } from 'react-native-paper';
import {
  employeesApi,
  type Employee,
} from '../../../api/modules/humanResources/employees/services';
import { useAuth } from '../../../auth/AuthProvider';
import CostCenterMultiSelect, {
  type CostCenterOption,
} from '../../../components/form/CostCenterMultiSelect';
import ProsRqList from '../../../components/list/ProsRqList';
import type { ProsRqPageRequest } from '../../../components/list/ProsRqList/types';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import EmployeeActionTail from './EmployeeActionTail';
import EmployeeFilterMultiSelect from './EmployeeFilterMultiSelect';
import EmployeesListItem from './EmployeesListItem';
import { useAllDepartments, useAllDesignations, useEmployeesKey } from './employeesShared';

const t = dictionary.hr.employees.list;

type Status = 'active' | 'inactive' | 'all';

type Filters = {
  status: Status;
  department_ids: number[];
  designation_ids: number[];
  cost_center_ids: (number | string)[];
};

// Deactivated employees are hidden by default (the backend's default too) — switch to
// "Deactivated"/"All" to find one and reactivate them.
// WEB-QUIRK kept: web seeds cost_center_ids with the user's cost centers, but the
// selectedCostCenter effect immediately replaces them with [] on mount, so the list starts
// unfiltered by cost center.
const emptyFilters: Filters = {
  status: 'active',
  department_ids: [],
  designation_ids: [],
  cost_center_ids: [],
};

const STATUS_OPTIONS: { value: Status; label: string }[] = [
  { value: 'active', label: t.status.active },
  { value: 'inactive', label: t.status.inactive },
  { value: 'all', label: t.status.all },
];

// Port of live-repo humanResources/employees/Employees.tsx (route /humanResources/employees).
// Status stays in the toolbar; department, designation and cost center filters live in the
// filter sheet.
export function Employees() {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const employeesKey = useEmployeesKey();
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [notice, setNotice] = useState('');

  const departmentsQuery = useAllDepartments();
  const designationsQuery = useAllDesignations();
  const departmentOptions = useMemo(
    () => (departmentsQuery.data ?? []).map((item) => ({ id: item.id, label: item.name })),
    [departmentsQuery.data]
  );
  const designationOptions = useMemo(
    () => (designationsQuery.data ?? []).map((item) => ({ id: item.id, label: item.title })),
    [designationsQuery.data]
  );
  const costCenters: CostCenterOption[] = useMemo(
    () => authOrganization?.costCenters ?? [],
    [authOrganization?.costCenters]
  );

  const fetchPage = (params: ProsRqPageRequest<Filters>) => employeesApi.list(params);

  return (
    <>
      <ProsRqList<Employee, Filters>
        title={t.title}
        queryKey={[...employeesKey, 'list']}
        fetchPage={fetchPage}
        filters={filters}
        emptyFilters={emptyFilters}
        onFiltersChange={setFilters}
        pageSize={10}
        actionTail={
          checkOrganizationPermission([PERMISSIONS.EMPLOYEES_CREATE]) ? (
            <EmployeeActionTail onNotice={setNotice} />
          ) : undefined
        }
        toolbar={
          <View>
            <Text style={[styles.label, { color: palette.textSecondary }]}>{t.labels.status}</Text>
            <View style={styles.chips}>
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
        }
        filterContent={(draft, onChange) => (
          <View style={styles.filters}>
            <EmployeeFilterMultiSelect
              label={dictionary.hr.departments.selector.label}
              options={departmentOptions}
              value={draft.department_ids}
              loading={departmentsQuery.isLoading}
              onChange={(department_ids) => onChange({ ...draft, department_ids })}
            />
            <EmployeeFilterMultiSelect
              label={dictionary.hr.designations.selector.label}
              options={designationOptions}
              value={draft.designation_ids}
              loading={designationsQuery.isLoading}
              onChange={(designation_ids) => onChange({ ...draft, designation_ids })}
            />
            <CostCenterMultiSelect
              label={t.labels.costCenters}
              value={costCenters.filter((costCenter) =>
                draft.cost_center_ids.some((id) => String(id) === String(costCenter.id))
              )}
              onChange={(value) =>
                onChange({ ...draft, cost_center_ids: value.map((costCenter) => costCenter.id) })
              }
            />
          </View>
        )}
        renderItem={(employee) => <EmployeesListItem employee={employee} onNotice={setNotice} />}
        keyExtractor={(employee) => String(employee.id)}
      />
      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={3000}>
          {notice}
        </Snackbar>
      </Portal>
    </>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filters: { gap: 16 },
});
