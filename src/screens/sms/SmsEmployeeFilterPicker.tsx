// Port of live-repo sms/SmsEmployeeFilterPicker.tsx (bulk send's employees): "send to all
// employees", or filter the employees by gender, department and cost center (at most 100, as
// web) and tick who to message. Employees without a phone number cannot be ticked.
// The ticks are the bulk form's state (value / onChange); the filters stay here.

import { useQuery } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Checkbox, List, SegmentedButtons, Text } from 'react-native-paper';
import { getErrorMessage } from '../../api/client';
import { smsApi } from '../../api/modules/sms/services';
import type { SmsEmployeeOption } from '../../api/modules/sms/types';
import { useAuth } from '../../auth/AuthProvider';
import InlineAlert from '../../components/common/InlineAlert';
import { costCenterOptions } from '../../components/form/costCenterOptions';
import PickerField, { type PickerFieldOption } from '../../components/form/pickers/PickerField';
import { dictionary, format } from '../../i18n';
import { fonts } from '../../theme/palette';
import { useAppTheme } from '../../theme/ThemeProvider';
import { isUnavailableOffline } from '../bioProduction/shared/bioReferenceQueries';
import { useAllDepartments } from '../humanResources/employees/employeesShared';
import SmsChip from './SmsChip';
import { smsKeys } from './smsQueries';

const t = dictionary.admin.sms.employeePicker;

/** Web's search limit: the picker lists at most this many employees. */
const EMPLOYEE_LIMIT = 100;

const GENDERS = [
  { value: '', label: t.any },
  { value: 'male', label: t.male },
  { value: 'female', label: t.female },
];

/** What the picker hands the bulk form (web onChange({ employeeIds, allEmployees })). */
export type SmsEmployeeSelection = { employeeIds: number[]; allEmployees: boolean };

export const EMPTY_EMPLOYEE_SELECTION: SmsEmployeeSelection = {
  employeeIds: [],
  allEmployees: false,
};

type Props = {
  value: SmsEmployeeSelection;
  onChange: (selection: SmsEmployeeSelection) => void;
};

export default function SmsEmployeeFilterPicker({ value, onChange }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const [gender, setGender] = useState('');
  const [departmentId, setDepartmentId] = useState<string | null>(null);
  const [costCenterId, setCostCenterId] = useState<string | null>(null);

  const { allEmployees } = value;
  const selectedIds = new Set(value.employeeIds);
  const hasFilter = !allEmployees && (!!gender || !!departmentId || !!costCenterId);

  // ---------- filter options ----------
  // Web DepartmentsProvider (['fetchDepartments']) and CostCenterSelector (the user's cost
  // centers, grouped by type).
  const departmentsQuery = useAllDepartments();
  const departmentOptions: PickerFieldOption[] = useMemo(
    () =>
      (departmentsQuery.data ?? []).map((department) => ({
        key: String(department.id),
        label: department.name,
      })),
    [departmentsQuery.data]
  );
  const costCenterChoices: PickerFieldOption[] = useMemo(
    () =>
      costCenterOptions(authOrganization?.costCenters ?? []).map((option) => ({
        key: option.value,
        label: option.label,
        description: option.description,
      })),
    [authOrganization?.costCenters]
  );

  // ---------- employees matching the filters (web ['sms-employee-filter', ...]) ----------
  const employeesQuery = useQuery({
    queryKey: smsKeys.employeeFilter(organizationId, { gender, departmentId, costCenterId }),
    queryFn: () =>
      smsApi.searchEmployees({
        gender: gender || undefined,
        department_ids: departmentId ? [departmentId] : undefined,
        cost_center_ids: costCenterId ? [costCenterId] : undefined,
        limit: EMPLOYEE_LIMIT,
      }),
    enabled: hasFilter,
  });

  // ---------- the employee total for the "send to all" warning ----------
  // Web ['sms-employee-total-count']: one employee a page, for its `total`.
  const totalQuery = useQuery({
    queryKey: smsKeys.employeeTotalCount(organizationId),
    queryFn: () => smsApi.searchEmployees({ limit: 1 }),
    enabled: allEmployees,
  });

  const employees: SmsEmployeeOption[] = employeesQuery.data?.data || [];
  const withPhone = employees.filter((employee) => employee.phone_number);
  const withoutPhoneCount = employees.length - withPhone.length;
  const totalEmployeeCount = totalQuery.data?.total ?? null;

  // ---------- selection ----------
  // Web clears the ticks whenever a filter changes, and when "send to all" is switched.
  const clearTicks = () => onChange({ employeeIds: [], allEmployees: false });

  const toggleAllEmployees = () => onChange({ employeeIds: [], allEmployees: !allEmployees });

  const toggleOne = (id: number) => {
    const next = new Set(selectedIds);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    onChange({
      employeeIds: employees.filter((employee) => next.has(employee.id)).map(({ id }) => id),
      allEmployees: false,
    });
  };

  const toggleAll = () =>
    onChange({
      employeeIds:
        selectedIds.size === withPhone.length ? [] : withPhone.map((employee) => employee.id),
      allEmployees: false,
    });

  const allChecked = withPhone.length > 0 && selectedIds.size === withPhone.length;
  const someChecked = selectedIds.size > 0 && selectedIds.size < withPhone.length;

  // ---------- the matching employees ----------
  const renderEmployees = () => {
    if (isUnavailableOffline(employeesQuery)) {
      return (
        <Text style={{ color: palette.textSecondary }}>
          {dictionary.offline.notAvailableOffline}
        </Text>
      );
    }
    if (employeesQuery.isFetching) {
      return <Text style={{ color: palette.textSecondary }}>{t.searching}</Text>;
    }
    // Deviation: when the search fails web shows "No employees match this filter."; mobile
    // shows the error with a retry.
    if (employeesQuery.isError && !employeesQuery.data) {
      return (
        <View style={styles.error}>
          <Text style={[styles.flex, { color: palette.textSecondary }]}>
            {getErrorMessage(employeesQuery.error)}
          </Text>
          <Button compact onPress={() => void employeesQuery.refetch()}>
            {dictionary.shell.retry}
          </Button>
        </View>
      );
    }
    if (employees.length === 0) {
      return <Text style={{ color: palette.textSecondary }}>{t.noMatch}</Text>;
    }

    return (
      <>
        <Checkbox.Item
          mode="android"
          position="leading"
          label={format(t.selectAllWithPhone, { count: withPhone.length })}
          status={allChecked ? 'checked' : someChecked ? 'indeterminate' : 'unchecked'}
          onPress={toggleAll}
          disabled={withPhone.length === 0}
          style={styles.checkboxItem}
          labelStyle={styles.checkboxLabel}
        />
        {withoutPhoneCount > 0 ? (
          <SmsChip tone="warning" label={format(t.withoutPhone, { count: withoutPhoneCount })} />
        ) : null}
        <ScrollView
          nestedScrollEnabled
          keyboardShouldPersistTaps="handled"
          style={[styles.employeeList, { borderColor: palette.divider }]}
        >
          {employees.map((employee) => {
            const hasPhone = !!employee.phone_number;
            const checked = selectedIds.has(employee.id);
            return (
              <List.Item
                key={employee.id}
                title={`${employee.first_name} ${employee.last_name}`}
                description={employee.phone_number || t.noPhone}
                onPress={() => toggleOne(employee.id)}
                disabled={!hasPhone}
                style={hasPhone ? undefined : styles.noPhone}
                accessibilityRole="checkbox"
                accessibilityState={{ checked, disabled: !hasPhone }}
                left={() => (
                  <View pointerEvents="none" style={styles.rowCheckbox}>
                    <Checkbox.Android
                      status={checked ? 'checked' : 'unchecked'}
                      disabled={!hasPhone}
                    />
                  </View>
                )}
              />
            );
          })}
        </ScrollView>
      </>
    );
  };

  return (
    <View style={styles.container}>
      <Checkbox.Item
        mode="android"
        position="leading"
        label={t.sendToAll}
        status={allEmployees ? 'checked' : 'unchecked'}
        onPress={toggleAllEmployees}
        style={styles.checkboxItem}
        labelStyle={styles.checkboxLabel}
      />

      {allEmployees ? (
        <InlineAlert severity="warning">
          {totalQuery.isFetching
            ? t.checkingCount
            : format(t.allEmployeesWarning, { total: totalEmployeeCount ?? '?' })}
        </InlineAlert>
      ) : null}

      {/* ---------- filters ---------- */}
      <View>
        <Text style={[styles.label, { color: palette.textSecondary }]}>{t.gender}</Text>
        <SegmentedButtons
          value={gender}
          onValueChange={(next) => {
            setGender(next);
            clearTicks();
          }}
          buttons={GENDERS.map((option) => ({
            value: option.value,
            label: option.label,
            disabled: allEmployees,
          }))}
        />
      </View>
      <View>
        <PickerField
          label={t.department}
          options={departmentOptions}
          selectedKey={departmentId}
          selectedLabel={departmentOptions.find((option) => option.key === departmentId)?.label}
          onSelect={(key) => {
            setDepartmentId(key);
            clearTicks();
          }}
          loading={departmentsQuery.isLoading}
          disabled={allEmployees}
        />
      </View>
      <View>
        <PickerField
          label={t.costCenter}
          options={costCenterChoices}
          selectedKey={costCenterId}
          selectedLabel={costCenterChoices.find((option) => option.key === costCenterId)?.label}
          onSelect={(key) => {
            setCostCenterId(key);
            clearTicks();
          }}
          disabled={allEmployees}
        />
      </View>

      {hasFilter ? renderEmployees() : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  flex: { flex: 1 },
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  checkboxItem: { paddingHorizontal: 0 },
  checkboxLabel: { textAlign: 'left' },
  error: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  employeeList: { maxHeight: 300, borderWidth: 1, borderRadius: 8 },
  noPhone: { opacity: 0.5 },
  rowCheckbox: { justifyContent: 'center', paddingLeft: 8 },
});
