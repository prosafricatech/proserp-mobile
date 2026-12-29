import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Checkbox, Chip, ProgressBar, Snackbar } from 'react-native-paper';
import { getErrorMessage } from '../../../../api/client';
import {
  hrReportsApi,
  type StaffLoansParams,
  type StaffLoansResponse,
} from '../../../../api/modules/humanResources/reports/services';
import { useAuth } from '../../../../auth/AuthProvider';
import DocumentViewer from '../../../../components/documents/DocumentViewer';
import { SelectInput } from '../../../../components/form/SelectField';
import { dictionary } from '../../../../i18n';
import { shareExcel } from '../../../../lib/files/share';
import type { Palette } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import {
  ReportExportButtons,
  reportStyles,
} from '../../payrollPeriods/PayrollComparison/payrollReportControls';
import ReportAlert from '../ReportAlert';
import ReportTable from '../ReportTable';
import ReportTitle from '../ReportTitle';
import { useReportFilterOptions } from '../useReportOptions';
import { STAFF_LOANS_PRINT_SIZE, staffLoanReportHtml } from './staffLoanReportHtml';

const t = dictionary.hr.reports;

const STATUS_OPTIONS = [
  { label: t.staffLoans.statusOptions.all, value: '' },
  { label: t.staffLoans.statusOptions.in_review, value: 'in_review' },
  { label: t.staffLoans.statusOptions.approved, value: 'approved' },
  { label: t.staffLoans.statusOptions.rejected, value: 'rejected' },
  { label: t.staffLoans.statusOptions.cancelled, value: 'cancelled' },
];

const statusColor = (status: string, palette: Palette) =>
  ({
    in_review: palette.warning,
    approved: palette.success,
    rejected: palette.error,
  })[status] ?? palette.textSecondary;

type AppliedFilters = {
  employeeId: number | null;
  departmentId: number | null;
  status: string;
  onlyOutstanding: boolean;
};

const fmt = (value: number) =>
  Number(value || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const toParams = (filters: AppliedFilters): StaffLoansParams => ({
  employee_id: filters.employeeId ?? undefined,
  department_id: filters.departmentId ?? undefined,
  status: filters.status || undefined,
  only_outstanding: filters.onlyOutstanding || undefined,
});

// Port of live-repo reports/staffLoans/StaffLoanReport.tsx.
export default function StaffLoanReport() {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;

  // ===== Filter state =====

  const [selectedEmployeeId, setSelectedEmployeeId] = useState<number | null>(null);
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<number | null>(null);
  const [selectedStatus, setSelectedStatus] = useState('');
  const [onlyOutstanding, setOnlyOutstanding] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [showOnScreen, setShowOnScreen] = useState(true);
  const [notice, setNotice] = useState('');
  const [appliedFilters, setAppliedFilters] = useState<AppliedFilters>({
    employeeId: null,
    departmentId: null,
    status: '',
    onlyOutstanding: false,
  });

  const { employees, departments, employeeOptions, departmentOptions } = useReportFilterOptions();

  // ===== Report query =====

  const { data, isFetching, isError, error } = useQuery<StaffLoansResponse>({
    queryKey: [
      'humanResources',
      organization?.id,
      'staffLoansReport',
      appliedFilters.employeeId,
      appliedFilters.departmentId,
      appliedFilters.status,
      appliedFilters.onlyOutstanding,
    ],
    queryFn: () => hrReportsApi.staffLoans(toParams(appliedFilters)),
    staleTime: 30_000,
  });

  // ===== Handlers =====

  const handleFilter = () => {
    setAppliedFilters({
      employeeId: selectedEmployeeId,
      departmentId: selectedDepartmentId,
      status: selectedStatus,
      onlyOutstanding,
    });
  };

  // Mobile: web downloads "Staff Loans Report.xlsx"; the phone shares it.
  const handleExcelExport = async () => {
    setIsExporting(true);
    try {
      const buffer = await hrReportsApi.exportStaffLoans(toParams(appliedFilters));
      await shareExcel(buffer, 'Staff Loans Report.xlsx');
    } catch (err) {
      setNotice(getErrorMessage(err, t.staffLoans.messages.exportError));
    } finally {
      setIsExporting(false);
    }
  };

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
      selectedStatus
        ? `${t.common.status}: ${STATUS_OPTIONS.find((o) => o.value === selectedStatus)?.label ?? ''}`
        : null,
      onlyOutstanding ? t.staffLoans.onlyOutstanding : null,
    ]
      .filter(Boolean)
      .join(', ') || t.staffLoans.allLoans;

  // ===== Render =====

  return (
    <View style={[styles.flex, { backgroundColor: palette.background }]}>
      <ScrollView contentContainerStyle={reportStyles.content} keyboardShouldPersistTaps="handled">
        <ReportTitle title={t.staffLoans.title} hint={t.staffLoans.subtitle} />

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
          label={t.common.status}
          options={STATUS_OPTIONS}
          value={selectedStatus}
          onChange={(option) => setSelectedStatus(option.value)}
        />
        <Checkbox.Item
          label={t.staffLoans.onlyOutstanding}
          status={onlyOutstanding ? 'checked' : 'unchecked'}
          onPress={() => setOnlyOutstanding((value) => !value)}
          position="leading"
          style={styles.checkbox}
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
            {(error as Error)?.message || t.staffLoans.messages.loadError}
          </ReportAlert>
        ) : null}

        {!isFetching && rows.length === 0 && !isError ? (
          <ReportAlert tone="info">{t.staffLoans.messages.noRecords}</ReportAlert>
        ) : null}

        {rows.length > 0 ? (
          <ReportTable
            columns={[
              { label: t.common.employeeNo, width: 110 },
              { label: t.common.name, width: 170 },
              { label: t.common.department, width: 130 },
              { label: t.common.status, width: 170 },
              { label: t.staffLoans.columns.requested, width: 110 },
              { label: t.staffLoans.columns.amountApproved, width: 130, align: 'right' },
              { label: t.staffLoans.columns.installment, width: 110, align: 'right' },
              { label: t.staffLoans.columns.disbursed, width: 90, align: 'center' },
              { label: t.staffLoans.columns.recovered, width: 110, align: 'right' },
              { label: t.staffLoans.columns.outstanding, width: 120, align: 'right' },
            ]}
            rowKeys={rows.map((row) => String(row.loan_id))}
            rows={rows.map((row) => [
              row.employee_number,
              row.employee_name,
              row.department || '-',
              <View key="status" style={styles.chips}>
                <Chip
                  compact
                  style={{ backgroundColor: statusColor(row.status, palette) }}
                  textStyle={{ color: palette.primaryContrast }}
                >
                  {row.status_label}
                </Chip>
                {row.fully_recovered ? (
                  <Chip
                    compact
                    mode="outlined"
                    style={{ borderColor: palette.success }}
                    textStyle={{ color: palette.success }}
                  >
                    {t.staffLoans.fullyRecovered}
                  </Chip>
                ) : null}
              </View>,
              row.requested_at || '-',
              fmt(row.amount_approved),
              fmt(row.installment_amount),
              row.disbursed ? t.common.yes : t.common.no,
              fmt(row.amount_recovered),
              fmt(row.outstanding_balance),
            ])}
            totalRow={
              totals
                ? [
                    {
                      content: t.common.totalWithCount.replace('{count}', String(totals.count)),
                      span: 5,
                    },
                    { content: fmt(totals.amount_approved) },
                    { content: '' },
                    { content: '' },
                    { content: fmt(totals.amount_recovered) },
                    { content: fmt(totals.outstanding_balance) },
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
          title={t.staffLoans.pdfTitle}
          fileName="Staff Loans Report"
          html={staffLoanReportHtml({ data, organization, filtersLabel })}
          printSize={STAFF_LOANS_PRINT_SIZE}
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
  checkbox: { paddingHorizontal: 0 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
});
