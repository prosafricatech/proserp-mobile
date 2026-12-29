import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, ProgressBar, Snackbar } from 'react-native-paper';
import { getErrorMessage } from '../../../../api/client';
import {
  hrReportsApi,
  type LeaveBalancesParams,
  type LeaveBalancesResponse,
} from '../../../../api/modules/humanResources/reports/services';
import { useAuth } from '../../../../auth/AuthProvider';
import DocumentViewer from '../../../../components/documents/DocumentViewer';
import { SelectInput } from '../../../../components/form/SelectField';
import { dictionary } from '../../../../i18n';
import { shareExcel } from '../../../../lib/files/share';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import {
  ReportExportButtons,
  reportStyles,
} from '../../payrollPeriods/PayrollComparison/payrollReportControls';
import ReportAlert from '../ReportAlert';
import ReportTable from '../ReportTable';
import ReportTitle from '../ReportTitle';
import { useReportFilterOptions, useReportLeaveTypes } from '../useReportOptions';
import { leaveBalancesReportHtml } from './leaveBalancesReportHtml';

const t = dictionary.hr.reports;

type AppliedFilters = {
  year: number;
  employeeId: number | null;
  departmentId: number | null;
  leaveTypeId: number | null;
};

const fmt = (value: number) =>
  Number(value || 0).toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });

const toParams = (filters: AppliedFilters): LeaveBalancesParams => ({
  year: filters.year,
  employee_id: filters.employeeId ?? undefined,
  department_id: filters.departmentId ?? undefined,
  leave_type_id: filters.leaveTypeId ?? undefined,
});

// Port of live-repo reports/leaveBalances/LeaveBalancesReport.tsx.
export default function LeaveBalancesReport() {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  const [now] = useState(() => new Date());

  // ===== Filter state =====

  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<number | null>(null);
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<number | null>(null);
  const [selectedLeaveTypeId, setSelectedLeaveTypeId] = useState<number | ''>('');
  const [isExporting, setIsExporting] = useState(false);
  const [showOnScreen, setShowOnScreen] = useState(true);
  const [notice, setNotice] = useState('');
  const [appliedFilters, setAppliedFilters] = useState<AppliedFilters>({
    year: now.getFullYear(),
    employeeId: null,
    departmentId: null,
    leaveTypeId: null,
  });

  const { employees, departments, employeeOptions, departmentOptions } = useReportFilterOptions();
  const { data: leaveTypes } = useReportLeaveTypes();

  // ===== Report query =====

  const { data, isFetching, isError, error } = useQuery<LeaveBalancesResponse>({
    queryKey: [
      'humanResources',
      organization?.id,
      'leaveBalancesReport',
      appliedFilters.year,
      appliedFilters.employeeId,
      appliedFilters.departmentId,
      appliedFilters.leaveTypeId,
    ],
    queryFn: () => hrReportsApi.leaveBalances(toParams(appliedFilters)),
    staleTime: 30_000,
  });

  // ===== Handlers =====

  const handleFilter = () => {
    setAppliedFilters({
      year: selectedYear,
      employeeId: selectedEmployeeId,
      departmentId: selectedDepartmentId,
      leaveTypeId: selectedLeaveTypeId === '' ? null : Number(selectedLeaveTypeId),
    });
  };

  // Mobile: web downloads "Leave Balances - {year}.xlsx"; the phone shares it.
  const handleExcelExport = async () => {
    setIsExporting(true);
    try {
      const buffer = await hrReportsApi.exportLeaveBalances(toParams(appliedFilters));
      await shareExcel(buffer, `Leave Balances - ${appliedFilters.year}.xlsx`);
    } catch (err) {
      setNotice(getErrorMessage(err, t.leaveBalances.messages.exportError));
    } finally {
      setIsExporting(false);
    }
  };

  const yearOptions = Array.from({ length: 5 }, (_, index) => now.getFullYear() - index).map(
    (year) => ({ value: String(year), label: String(year) })
  );
  const leaveTypeOptions = [
    { value: '', label: t.leaveBalances.allLeaveTypes },
    ...(leaveTypes ?? []).map((leaveType) => ({
      value: String(leaveType.id),
      label: leaveType.name,
    })),
  ];
  const rows = data?.rows || [];
  const totals = data?.totals;

  // WEB-QUIRK kept: the PDF filters line describes the selected (not yet applied) filters.
  const selectedEmployee = employees.find((employee) => employee.id === selectedEmployeeId);
  const selectedDepartment = departments.find(
    (department) => department.id === selectedDepartmentId
  );
  const filtersLabel =
    [
      selectedEmployee
        ? `${t.common.employee}: ${selectedEmployee.first_name} ${selectedEmployee.last_name}`
        : null,
      selectedDepartment ? `${t.common.department}: ${selectedDepartment.name}` : null,
      selectedLeaveTypeId !== ''
        ? `${t.common.leaveType}: ${leaveTypes?.find((lt) => lt.id === selectedLeaveTypeId)?.name ?? ''}`
        : null,
    ]
      .filter(Boolean)
      .join(', ') || t.leaveBalances.allEmployees;

  // ===== Render =====

  return (
    <View style={[styles.flex, { backgroundColor: palette.background }]}>
      <ScrollView contentContainerStyle={reportStyles.content} keyboardShouldPersistTaps="handled">
        <ReportTitle
          title={t.leaveBalances.title}
          hint={t.leaveBalances.subtitle.replace('{year}', String(appliedFilters.year))}
        />

        <SelectInput
          label={t.common.year}
          options={yearOptions}
          value={String(selectedYear)}
          onChange={(option) => setSelectedYear(Number(option.value))}
        />
        <SelectInput
          label={t.common.employee}
          options={employeeOptions}
          value={selectedEmployeeId ? String(selectedEmployeeId) : ''}
          onChange={(option) => setSelectedEmployeeId(option.value ? Number(option.value) : null)}
        />
        <SelectInput
          label={t.common.department}
          options={departmentOptions}
          value={selectedDepartmentId ? String(selectedDepartmentId) : ''}
          onChange={(option) => setSelectedDepartmentId(option.value ? Number(option.value) : null)}
        />
        <SelectInput
          label={t.common.leaveType}
          options={leaveTypeOptions}
          value={String(selectedLeaveTypeId)}
          onChange={(option) =>
            setSelectedLeaveTypeId(option.value === '' ? '' : Number(option.value))
          }
        />

        <View style={reportStyles.actions}>
          <Button mode="contained" onPress={handleFilter}>
            {t.common.filter}
          </Button>
          <ReportExportButtons
            exportingExcel={isExporting}
            onExcel={() => void handleExcelExport()}
            onPdf={() => setShowOnScreen((prev) => !prev)}
          />
        </View>

        {isFetching ? <ProgressBar indeterminate /> : null}

        {isError ? (
          <ReportAlert tone="error">
            {(error as Error)?.message || t.leaveBalances.messages.loadError}
          </ReportAlert>
        ) : null}

        {!isFetching && rows.length === 0 && !isError ? (
          <ReportAlert tone="info">{t.leaveBalances.messages.noRecords}</ReportAlert>
        ) : null}

        {rows.length > 0 ? (
          <ReportTable
            columns={[
              { label: t.common.employeeNo, width: 110 },
              { label: t.common.name, width: 180 },
              { label: t.common.department, width: 140 },
              { label: t.common.leaveType, width: 140 },
              { label: t.leaveBalances.columns.allocated, width: 90, align: 'right' },
              { label: t.leaveBalances.columns.used, width: 80, align: 'right' },
              { label: t.leaveBalances.columns.remaining, width: 100, align: 'right' },
            ]}
            rowKeys={rows.map((row, index) => `${row.employee_id}-${row.leave_type}-${index}`)}
            rows={rows.map((row) => [
              row.employee_number,
              row.employee_name,
              row.department || '-',
              row.leave_type || '-',
              fmt(row.allocated_days),
              fmt(row.used_days),
              fmt(row.remaining_days),
            ])}
            totalRow={
              totals
                ? [
                    { content: t.common.total, span: 4 },
                    { content: fmt(totals.allocated_days) },
                    { content: fmt(totals.used_days) },
                    { content: fmt(totals.remaining_days) },
                  ]
                : undefined
            }
          />
        ) : null}
      </ScrollView>

      {/* Mobile: web swaps the table for an inline PDF viewer; the phone opens the document
          full screen and closing it returns to the table. */}
      {rows.length > 0 && !showOnScreen && organization && data ? (
        <DocumentViewer
          title={t.leaveBalances.title}
          fileName={`Leave Balances - ${appliedFilters.year}`}
          html={leaveBalancesReportHtml({ data, organization, filtersLabel })}
          onDismiss={() => setShowOnScreen(true)}
        />
      ) : null}

      <Snackbar
        visible={!!notice}
        onDismiss={() => setNotice('')}
        duration={4000}
        style={{ backgroundColor: palette.error }}
      >
        {notice}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
});
