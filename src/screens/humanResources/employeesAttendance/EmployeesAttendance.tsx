import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Chip, Text } from 'react-native-paper';
import {
  employeesAttendanceApi,
  type EmployeeAttendance,
} from '../../../api/modules/humanResources/employeesAttendance/services';
import { employeeName } from '../../../api/modules/humanResources/employees/services';
import { useAuth } from '../../../auth/AuthProvider';
import DateTimeInput from '../../../components/form/DateTimeInput';
import { SelectInput } from '../../../components/form/SelectField';
import ProsRqList from '../../../components/list/ProsRqList';
import type { ProsRqPageRequest } from '../../../components/list/ProsRqList/types';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { useAllEmployees } from '../employees/EmployeeSelector';
import EmployeesAttendanceActionTail from './EmployeesAttendanceActionTail';
import EmployeesAttendanceListItem from './EmployeesAttendanceListItem';

const t = dictionary.hr.employeesAttendance;
const allLabel = dictionary.processApproval.processTypes.all;

type Filters = {
  employee_id: number | null;
  type: string | null;
  from: string;
  to: string;
};
const emptyFilters: Filters = { employee_id: null, type: null, from: '', to: '' };

const TYPE_OPTIONS = [
  { label: t.list.types.present, value: 'present' },
  { label: t.list.types.absent, value: 'absent' },
  { label: t.list.types['on leave'], value: 'on leave' },
];

// Port of live-repo employeesAttendance/EmployeesAteendance.tsx
// (web route /humanResources/employeesAttendance).
export function EmployeesAttendance() {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const employeesQuery = useAllEmployees();

  // Web EmployeeSelector with its clear button: an "All" option resets the filter.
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

  const fetchPage = ({ type, ...params }: ProsRqPageRequest<Filters>) =>
    employeesAttendanceApi.list({ ...params, type: type ?? undefined });

  return (
    <ProsRqList<EmployeeAttendance, Filters>
      title={t.title}
      queryKey={['humanResources', authOrganization?.organization.id, 'employeesAttendance']}
      fetchPage={fetchPage}
      filters={filters}
      emptyFilters={emptyFilters}
      onFiltersChange={setFilters}
      // Web's JumboSearch is commented out on this list.
      searchable={false}
      actionTail={<EmployeesAttendanceActionTail />}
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
          <View>
            <Text style={[styles.label, { color: palette.textSecondary }]}>
              {t.list.labels.status}
            </Text>
            <View style={styles.chips}>
              <Chip
                selected={filters.type === null}
                showSelectedCheck={false}
                mode={filters.type === null ? 'flat' : 'outlined'}
                onPress={() => setFilters((current) => ({ ...current, type: null }))}
              >
                {allLabel}
              </Chip>
              {TYPE_OPTIONS.map((option) => (
                <Chip
                  key={option.value}
                  selected={filters.type === option.value}
                  showSelectedCheck={false}
                  mode={filters.type === option.value ? 'flat' : 'outlined'}
                  onPress={() => setFilters((current) => ({ ...current, type: option.value }))}
                >
                  {option.label}
                </Chip>
              ))}
            </View>
          </View>
          {/* WEB-QUIRK kept: web's From/To pickers only update on a picked date, so a date
              cannot be cleared once set (no clear button here either). */}
          <View style={styles.dates}>
            <View style={styles.flex}>
              <DateTimeInput
                label={t.list.labels.from}
                withTime={false}
                value={filters.from || null}
                onChange={(value) => {
                  if (value) setFilters((current) => ({ ...current, from: value }));
                }}
              />
            </View>
            <View style={styles.flex}>
              <DateTimeInput
                label={t.list.labels.to}
                withTime={false}
                value={filters.to || null}
                onChange={(value) => {
                  if (value) setFilters((current) => ({ ...current, to: value }));
                }}
              />
            </View>
          </View>
        </View>
      }
      renderItem={(employeeAttendance) => (
        <EmployeesAttendanceListItem employeeAttendance={employeeAttendance} />
      )}
      keyExtractor={(employeeAttendance) => String(employeeAttendance.id)}
      pageSize={10}
    />
  );
}

const styles = StyleSheet.create({
  toolbar: { gap: 12 },
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  dates: { flexDirection: 'row', gap: 8 },
  flex: { flex: 1 },
});
