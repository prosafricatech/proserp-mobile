import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import {
  Button,
  Checkbox,
  Chip,
  Dialog,
  Portal,
  ProgressBar,
  Snackbar,
  Text,
} from 'react-native-paper';
import { getErrorMessage } from '../../../../api/client';
import {
  hrReportsApi,
  type LeaveRenewalAction,
  type LeaveRenewalGender,
  type LeaveRenewalScope,
  type LeaveRenewalsPreview,
} from '../../../../api/modules/humanResources/reports/services';
import { useAuth } from '../../../../auth/AuthProvider';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import { SelectInput } from '../../../../components/form/SelectField';
import { dictionary } from '../../../../i18n';
import { fonts, type Palette } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { reportStyles } from '../../payrollPeriods/PayrollComparison/payrollReportControls';
import ReportAlert from '../ReportAlert';
import ReportTable from '../ReportTable';
import ReportTitle from '../ReportTitle';
import { useReportLeaveTypes } from '../useReportOptions';

const t = dictionary.hr.reports;
const tr = t.leaveRenewals;

type Feedback = { message: string; tone: 'success' | 'error' };

function StatusChip({ action, palette }: { action: LeaveRenewalAction; palette: Palette }) {
  if (action === 'create') {
    return (
      <Chip compact style={{ backgroundColor: palette.warning }} textStyle={{ color: '#fff' }}>
        {tr.status.needsRenewal}
      </Chip>
    );
  }
  if (action === 'update') {
    return (
      <Chip compact style={{ backgroundColor: palette.info }} textStyle={{ color: '#fff' }}>
        {tr.status.active}
      </Chip>
    );
  }
  return <Chip compact>{tr.status.midCycle}</Chip>;
}

// Web's small confirm Dialog: a title, a secondary paragraph, a coloured "cannot undo" line,
// Cancel and a coloured confirm button.
function RenewalConfirmDialog({
  visible,
  title,
  content,
  warningColor,
  confirmLabel,
  confirmColor,
  confirming,
  onCancel,
  onConfirm,
}: {
  visible: boolean;
  title: string;
  content: React.ReactNode;
  warningColor: string;
  confirmLabel: string;
  confirmColor: string;
  confirming?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const { palette } = useAppTheme();
  return (
    <Portal>
      <Dialog visible={visible} onDismiss={onCancel}>
        <Dialog.Title style={styles.dialogTitle}>{title}</Dialog.Title>
        <Dialog.Content style={styles.dialogContent}>
          <Text style={{ color: palette.textSecondary }}>{content}</Text>
          <Text style={{ color: warningColor }}>{tr.dialogs.cannotUndo}</Text>
        </Dialog.Content>
        <Dialog.Actions>
          <Button mode="outlined" onPress={onCancel}>
            {tr.buttons.cancel}
          </Button>
          <Button
            mode="contained"
            buttonColor={confirmColor}
            loading={confirming}
            disabled={confirming}
            onPress={onConfirm}
          >
            {confirmLabel}
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

// Port of live-repo reports/leaveRenewals/LeaveRenewalsReport.tsx.
export default function LeaveRenewalsReport() {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();

  // ===== Filter and selection state =====

  const [selectedLeaveTypeId, setSelectedLeaveTypeId] = useState<number | ''>('');
  const [scope, setScope] = useState<LeaveRenewalScope>('all');
  const [gender, setGender] = useState<LeaveRenewalGender>('');
  const [startDate, setStartDate] = useState('');
  const [appliedLeaveTypeId, setAppliedLeaveTypeId] = useState<number | ''>('');
  const [appliedScope, setAppliedScope] = useState<LeaveRenewalScope>('all');
  const [appliedGender, setAppliedGender] = useState<LeaveRenewalGender>('');
  const [appliedStartDate, setAppliedStartDate] = useState('');
  const [confirmApply, setConfirmApply] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [confirmBulkRealign, setConfirmBulkRealign] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const { data: leaveTypes } = useReportLeaveTypes();

  // ===== Preview query =====

  const { data, isFetching, isError, error, refetch } = useQuery<LeaveRenewalsPreview>({
    queryKey: [
      'humanResources',
      organizationId,
      'leaveRenewalsPreview',
      appliedLeaveTypeId,
      appliedScope,
      appliedGender,
      appliedStartDate,
    ],
    queryFn: () =>
      hrReportsApi.previewLeaveAllocation({
        leaveTypeId: Number(appliedLeaveTypeId),
        scope: appliedScope,
        gender: appliedGender || undefined,
        start_date: appliedStartDate || undefined,
      }),
    enabled: !!appliedLeaveTypeId,
  });

  // ===== Mutations =====

  const { mutate: applyAllocation, isPending: isApplying } = useMutation({
    mutationFn: hrReportsApi.applyLeaveAllocation,
    onSuccess: (result) => {
      setFeedback({
        message: tr.messages.applied
          .replace('{created}', String(result.created))
          .replace('{updated}', String(result.updated))
          .replace('{skipped}', String(result.skipped)),
        tone: 'success',
      });
      setConfirmApply(false);
      refetch();
      queryClient.invalidateQueries({
        queryKey: ['humanResources', organizationId, 'leaveBalancesReport'],
      });
    },
    onError: (mutationError) => {
      setFeedback({
        message: getErrorMessage(mutationError, tr.messages.applyError),
        tone: 'error',
      });
      setConfirmApply(false);
    },
  });

  const { mutate: bulkDelete, isPending: isBulkDeleting } = useMutation({
    mutationFn: hrReportsApi.bulkDeleteLeaveAllocations,
    onSuccess: (result) => {
      setFeedback({
        message: result?.message || tr.messages.allocationsDeleted,
        tone: 'success',
      });
      setSelectedIds([]);
      setConfirmBulkDelete(false);
      refetch();
    },
    onError: (mutationError) => {
      setFeedback({
        message: getErrorMessage(mutationError, tr.messages.deleteError),
        tone: 'error',
      });
      setConfirmBulkDelete(false);
    },
  });

  const { mutate: bulkRealign, isPending: isBulkRealigning } = useMutation({
    mutationFn: hrReportsApi.bulkUpdateLeaveAllocationsStartDate,
    onSuccess: (result) => {
      setFeedback({
        message: result?.message || tr.messages.startDateUpdated,
        tone: 'success',
      });
      setSelectedIds([]);
      setConfirmBulkRealign(false);
      refetch();
    },
    onError: (mutationError) => {
      setFeedback({
        message: getErrorMessage(mutationError, tr.messages.startDateError),
        tone: 'error',
      });
      setConfirmBulkRealign(false);
    },
  });

  // ===== Handlers =====

  const handlePreview = () => {
    if (!selectedLeaveTypeId) return;
    setSelectedIds([]);
    setAppliedLeaveTypeId(selectedLeaveTypeId);
    setAppliedScope(scope);
    setAppliedGender(gender);
    setAppliedStartDate(startDate);
  };

  const handleApply = (forceUpdate: boolean) => {
    if (!appliedLeaveTypeId) return;
    applyAllocation({
      leaveTypeId: appliedLeaveTypeId,
      scope: appliedScope,
      gender: appliedGender || undefined,
      start_date: appliedStartDate || undefined,
      force_update: forceUpdate,
    });
  };

  const rows = data?.rows || [];
  const needsRenewalCount = data?.would_create ?? 0;
  const selectableRows = rows.filter((row) => row.prior_allocation_id);
  const allSelectableSelected =
    selectableRows.length > 0 && selectedIds.length === selectableRows.length;
  const someSelected = selectedIds.length > 0 && !allSelectableSelected;

  const toggleSelectAll = () => {
    setSelectedIds(
      allSelectableSelected ? [] : selectableRows.map((row) => row.prior_allocation_id as number)
    );
  };

  const toggleSelectOne = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((existing) => existing !== id) : [...prev, id]
    );
  };

  const leaveTypeOptions = (leaveTypes ?? []).map((leaveType) => ({
    value: String(leaveType.id),
    label: leaveType.name,
  }));
  const scopeOptions = [
    { value: 'all', label: tr.options.allEmployees },
    { value: 'active_contracts', label: tr.options.activeContracts },
  ];
  const genderOptions = [
    { value: '', label: tr.options.any },
    { value: 'female', label: tr.options.female },
    { value: 'male', label: tr.options.male },
  ];

  // ===== Render =====

  return (
    <View style={[styles.flex, { backgroundColor: palette.background }]}>
      <ScrollView contentContainerStyle={reportStyles.content} keyboardShouldPersistTaps="handled">
        <ReportTitle title={tr.title} hint={tr.subtitle} />

        {/* Mobile: web's disabled "Select a leave type" menu entry is the empty-field prompt. */}
        <SelectInput
          label={t.common.leaveType}
          options={leaveTypeOptions}
          value={String(selectedLeaveTypeId)}
          onChange={(option) =>
            setSelectedLeaveTypeId(option.value === '' ? '' : Number(option.value))
          }
        />
        <SelectInput
          label={tr.labels.scope}
          options={scopeOptions}
          value={scope}
          onChange={(option) => setScope(option.value as LeaveRenewalScope)}
        />
        <SelectInput
          label={tr.labels.gender}
          options={genderOptions}
          value={gender}
          onChange={(option) => setGender(option.value as LeaveRenewalGender)}
        />
        <DateTimeInput
          label={tr.labels.startDateOptional}
          withTime={false}
          clearLabel={dictionary.processApproval.clearDate}
          value={startDate ? dayjs(startDate).toISOString() : null}
          onChange={(value) => setStartDate(value ? dayjs(value).format('YYYY-MM-DD') : '')}
        />
        <Button mode="contained" disabled={!selectedLeaveTypeId} onPress={handlePreview}>
          {tr.buttons.preview}
        </Button>

        {isFetching ? <ProgressBar indeterminate /> : null}

        {isError ? (
          <ReportAlert tone="error">
            {(error as Error)?.message || tr.messages.loadError}
          </ReportAlert>
        ) : null}

        {!appliedLeaveTypeId && !isFetching ? (
          <ReportAlert tone="info">{tr.messages.pickLeaveType}</ReportAlert>
        ) : null}

        {!!appliedLeaveTypeId && !isFetching && data ? (
          <View style={styles.results}>
            <Text style={{ color: palette.textSecondary }}>
              {`${tr.summary.newCyclesStart} `}
              <Text style={styles.bold}>{data.new_cycle_start_date}</Text>
              {!appliedStartDate ? ` ${tr.summary.automatic}` : ''}
            </Text>

            <ReportAlert tone={needsRenewalCount > 0 ? 'warning' : 'success'} outlined>
              {tr.summary.needRenewal.replace('{count}', String(needsRenewalCount))}
            </ReportAlert>
            <ReportAlert tone="info" outlined>
              {tr.summary.active.replace('{count}', String(data.would_update))}
            </ReportAlert>
            <ReportAlert tone="info" outlined muted>
              {tr.summary.midCycleSkipped.replace('{count}', String(data.would_skip))}
            </ReportAlert>

            {rows.length === 0 ? (
              <ReportAlert tone="info">{tr.messages.noEmployeesInScope}</ReportAlert>
            ) : (
              <ReportTable
                columns={[
                  {
                    label: (
                      <Checkbox
                        status={
                          allSelectableSelected
                            ? 'checked'
                            : someSelected
                              ? 'indeterminate'
                              : 'unchecked'
                        }
                        disabled={selectableRows.length === 0}
                        onPress={toggleSelectAll}
                      />
                    ),
                    width: 56,
                    align: 'center',
                  },
                  { label: t.common.employeeNo, width: 110 },
                  { label: t.common.name, width: 170 },
                  { label: t.common.department, width: 130 },
                  { label: t.common.status, width: 140 },
                  { label: tr.labels.currentStartDate, width: 140 },
                  { label: tr.labels.priorCycleEnd, width: 130 },
                ]}
                rowKeys={rows.map((row) => String(row.employee_id))}
                rows={rows.map((row) => [
                  <Checkbox
                    key="select"
                    status={
                      !!row.prior_allocation_id && selectedIds.includes(row.prior_allocation_id)
                        ? 'checked'
                        : 'unchecked'
                    }
                    disabled={!row.prior_allocation_id}
                    onPress={() =>
                      row.prior_allocation_id && toggleSelectOne(row.prior_allocation_id)
                    }
                  />,
                  row.employee_number,
                  row.employee_name,
                  row.department || '-',
                  <StatusChip key="status" action={row.action} palette={palette} />,
                  row.prior_start_date || '-',
                  row.prior_end_date || tr.summary.neverAllocated,
                ])}
              />
            )}

            {selectedIds.length > 0 ? (
              <ReportAlert
                tone="warning"
                outlined
                action={
                  <>
                    <Button
                      mode="outlined"
                      compact
                      textColor={palette.warning}
                      disabled={!startDate}
                      onPress={() => setConfirmBulkRealign(true)}
                    >
                      {tr.buttons.setStartDate}
                    </Button>
                    <Button
                      mode="outlined"
                      compact
                      textColor={palette.error}
                      onPress={() => setConfirmBulkDelete(true)}
                    >
                      {tr.buttons.delete}
                    </Button>
                  </>
                }
              >
                {tr.summary.selected.replace('{count}', String(selectedIds.length))}
                {!startDate ? ` ${tr.summary.pickStartDateHint}` : ''}
              </ReportAlert>
            ) : null}

            <Button
              mode="contained"
              buttonColor={palette.warning}
              style={styles.applyButton}
              loading={isApplying}
              disabled={rows.length === 0 || isApplying}
              onPress={() => setConfirmApply(true)}
            >
              {tr.buttons.apply}
            </Button>
          </View>
        ) : null}
      </ScrollView>

      {/* WEB-QUIRK kept: the apply confirm's Continue button has no loading state; web always
          sends force_update: true from it. */}
      <RenewalConfirmDialog
        visible={confirmApply}
        title={tr.dialogs.confirmTitle}
        content={tr.dialogs.confirmContent
          .replace('{created}', String(data?.would_create || 0))
          .replace('{updated}', String(data?.would_update || 0))
          .replace('{skipped}', String(data?.would_skip || 0))}
        warningColor={palette.warning}
        confirmLabel={tr.buttons.continue}
        confirmColor={palette.warning}
        onCancel={() => setConfirmApply(false)}
        onConfirm={() => handleApply(true)}
      />

      <RenewalConfirmDialog
        visible={confirmBulkDelete}
        title={tr.dialogs.deleteTitle.replace('{count}', String(selectedIds.length))}
        content={tr.dialogs.deleteContent}
        warningColor={palette.error}
        confirmLabel={tr.buttons.delete}
        confirmColor={palette.error}
        confirming={isBulkDeleting}
        onCancel={() => setConfirmBulkDelete(false)}
        onConfirm={() => bulkDelete(selectedIds)}
      />

      <RenewalConfirmDialog
        visible={confirmBulkRealign}
        title={tr.dialogs.setStartDateTitle.replace('{count}', String(selectedIds.length))}
        content={
          <>
            {`${tr.dialogs.setStartDateContentBefore} `}
            <Text style={styles.bold}>{startDate}</Text>
            {tr.dialogs.setStartDateContentAfter}
          </>
        }
        warningColor={palette.warning}
        confirmLabel={tr.buttons.continue}
        confirmColor={palette.warning}
        confirming={isBulkRealigning}
        onCancel={() => setConfirmBulkRealign(false)}
        onConfirm={() => bulkRealign({ ids: selectedIds, start_date: startDate })}
      />

      <Snackbar
        visible={!!feedback}
        onDismiss={() => setFeedback(null)}
        duration={4000}
        style={
          feedback
            ? { backgroundColor: feedback.tone === 'success' ? palette.success : palette.error }
            : undefined
        }
      >
        {feedback?.message}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bold: { fontFamily: fonts.bold },
  results: { gap: 12 },
  applyButton: { alignSelf: 'flex-start' },
  dialogTitle: { fontFamily: fonts.semiBold },
  dialogContent: { gap: 12 },
});
