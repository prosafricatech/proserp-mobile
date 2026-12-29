// Port of live-repo payrollPeriods/tabs/PayrollPeriodAdjustmentsTab.tsx — the period's ad-hoc
// allowances, deductions, overtime, absences and leave encashments. The web file's tables and
// dialogs live in ./adjustments/ and the batch dialogs beside this file.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { ActivityIndicator, Button, Chip, Portal, Snackbar } from 'react-native-paper';
import { payrollPeriodsApi } from '../../../../api/modules/humanResources/payrollPeriods/services';
import { useAuth } from '../../../../auth/AuthProvider';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import { dictionary } from '../../../../i18n';
import { monthLabel } from '../periodUtils';
import AddAdjustmentsBatchDialog from './AddAdjustmentsBatchDialog';
import { InfoPanel, SearchField } from './adjustments/AdjustmentControls';
import {
  AbsenceList,
  AdjustmentsList,
  LeaveEncashmentList,
  OvertimeList,
} from './adjustments/AdjustmentLists';
import { useAdjustmentsKey } from './adjustments/adjustmentQueries';
import BuyLeaveDialog from './adjustments/BuyLeaveDialog';
import EditAbsenceDialog from './adjustments/EditAbsenceDialog';
import EditAdjustmentDialog from './adjustments/EditAdjustmentDialog';
import EditOvertimeDialog from './adjustments/EditOvertimeDialog';
import {
  apiErrorMessage,
  emptyAdjustments,
  periodBounds,
  type AdjustmentKind,
  type DeletableKind,
  type PeriodAbsence,
  type PeriodAdjustments,
  type PeriodAllowance,
  type PeriodDeduction,
  type PeriodOvertime,
} from './adjustments/types';
import UploadAdjustmentsDialog from './adjustments/UploadAdjustmentsDialog';
import LogAbsenceBatchDialog from './LogAbsenceBatchDialog';
import LogAbsenceRangeDialog from './LogAbsenceRangeDialog';
import LogOvertimeBatchDialog from './LogOvertimeBatchDialog';
import { payrollRunKeys } from '../../payrollRuns/payrollRunShared';

const t = dictionary.hr.payrollPeriods;
const tab = t.adjustmentsTab;

type Props = {
  payrollPeriodId: number;
  year: number;
  month: number;
};

const SUB_TABS = [
  { label: tab.tabs.allowances, icon: 'plus-circle-outline' },
  { label: tab.tabs.deductions, icon: 'minus-circle-outline' },
  { label: tab.tabs.overtime, icon: 'clock-outline' },
  { label: tab.tabs.absent, icon: 'calendar-remove-outline' },
  { label: tab.tabs.leaveEncashment, icon: 'calendar-check-outline' },
];

export default function PayrollPeriodAdjustmentsTab({ payrollPeriodId, year, month }: Props) {
  const { authOrganization } = useAuth();
  const queryClient = useQueryClient();
  const adjustmentsKey = useAdjustmentsKey(payrollPeriodId);

  const [tabValue, setTabValue] = useState(0);
  const [searches, setSearches] = useState(['', '', '', '', '']);
  const [notice, setNotice] = useState('');

  // Dialog state.
  const [uploadOpen, setUploadOpen] = useState(false);
  const [batchKind, setBatchKind] = useState<AdjustmentKind | null>(null);
  const [overtimeBatchOpen, setOvertimeBatchOpen] = useState(false);
  const [absenceBatchOpen, setAbsenceBatchOpen] = useState(false);
  const [absenceRangeOpen, setAbsenceRangeOpen] = useState(false);
  const [buyLeaveOpen, setBuyLeaveOpen] = useState(false);
  const [editingAdjustment, setEditingAdjustment] = useState<{
    kind: AdjustmentKind;
    item: PeriodAllowance | PeriodDeduction;
  } | null>(null);
  const [editingOvertime, setEditingOvertime] = useState<PeriodOvertime | null>(null);
  const [editingAbsence, setEditingAbsence] = useState<PeriodAbsence | null>(null);
  const [deleting, setDeleting] = useState<{ id: number; kind: DeletableKind } | null>(null);

  // Dated entries must fall within the period's month.
  const { periodStart, periodEnd, defaultDate } = periodBounds(year, month);
  const monthName = monthLabel(month);

  // ---- Adjustments for the period ----
  const adjustmentsQuery = useQuery({
    queryKey: adjustmentsKey,
    queryFn: () => payrollPeriodsApi.adjustmentReview(payrollPeriodId),
  });
  const adjustments: PeriodAdjustments =
    adjustmentsQuery.data?.data || adjustmentsQuery.data || emptyAdjustments;
  const refetchAdjustments = () => {
    void queryClient.invalidateQueries({ queryKey: adjustmentsKey });
  };

  // ---- Locked state ----
  // Entries are only read when a run's payslips are generated; once a run has moved past Draft
  // the forms are disabled (the backend enforces this too — GuardsPayrollPeriodEditability).
  const runsQuery = useQuery({
    // web ['payrollRunsForPeriod', id] — shared with the payroll-run screens so run actions refresh it.
    queryKey: payrollRunKeys.forPeriod(authOrganization?.organization.id, payrollPeriodId),
    queryFn: () => payrollPeriodsApi.runs({ payroll_period_id: payrollPeriodId }),
  });
  const periodRuns: { status?: string }[] = runsQuery.data?.data || [];
  const lockedRun = periodRuns.find((run) => run.status !== 'draft');
  const isPeriodLocked = !!lockedRun;
  const lockedStatus = lockedRun
    ? (t.common.status as Record<string, string>)[(lockedRun.status || '').toLowerCase()] ||
      lockedRun.status ||
      ''
    : '';

  // ---- Delete (any entry kind) ----
  const deleteMutation = useMutation({
    mutationFn: ({ id, kind }: { id: number; kind: DeletableKind }) => {
      switch (kind) {
        case 'allowance':
          return payrollPeriodsApi.deleteAllowance(id);
        case 'deduction':
          return payrollPeriodsApi.deleteDeduction(id);
        case 'overtime':
          return payrollPeriodsApi.deleteOvertime(id);
        case 'absence':
          return payrollPeriodsApi.deleteAbsence(id);
        default:
          return payrollPeriodsApi.deleteLeaveEncashment(id);
      }
    },
    onSuccess: (_data, { kind }) => {
      setDeleting(null);
      refetchAdjustments();
      setNotice(
        {
          allowance: tab.messages.allowanceDeleted,
          deduction: tab.messages.deductionDeleted,
          overtime: tab.messages.overtimeRemoved,
          absence: tab.messages.absenceRemoved,
          leaveEncashment: tab.messages.leaveEncashmentRemoved,
        }[kind]
      );
    },
    onError: (error) => {
      setDeleting(null);
      setNotice(apiErrorMessage(error));
    },
  });

  const requestDelete = (id: number, kind: DeletableKind) => setDeleting({ id, kind });

  const onSaved = (message: string) => {
    refetchAdjustments();
    setNotice(message);
  };

  const setSearch = (index: number, value: string) =>
    setSearches((prev) => prev.map((s, i) => (i === index ? value : s)));

  // ---- Header action for the active sub-tab ----
  const lockedHint = (template: string) =>
    isPeriodLocked ? template.replace('{status}', String(lockedStatus)) : undefined;

  const renderActions = () => {
    if (tabValue === 2) {
      return (
        <Button
          mode="contained"
          icon="clock-outline"
          disabled={isPeriodLocked}
          accessibilityHint={lockedHint(tab.locked.overtime)}
          onPress={() => setOvertimeBatchOpen(true)}
        >
          {tab.buttons.logOvertime}
        </Button>
      );
    }
    if (tabValue === 3) {
      return (
        <View style={styles.actions}>
          <Button
            mode="contained"
            icon="calendar-remove-outline"
            disabled={isPeriodLocked}
            accessibilityHint={lockedHint(tab.locked.absence)}
            onPress={() => setAbsenceBatchOpen(true)}
          >
            {tab.buttons.logAbsence}
          </Button>
          <Button
            mode="outlined"
            icon="calendar-remove-outline"
            disabled={isPeriodLocked}
            accessibilityHint={lockedHint(tab.locked.absence)}
            onPress={() => setAbsenceRangeOpen(true)}
          >
            {tab.buttons.logByDateRange}
          </Button>
        </View>
      );
    }
    if (tabValue === 4) {
      return (
        <Button
          mode="contained"
          icon="calendar-check-outline"
          disabled={isPeriodLocked}
          accessibilityHint={lockedHint(tab.locked.leaveEncashment)}
          onPress={() => setBuyLeaveOpen(true)}
        >
          {tab.buttons.buyLeave}
        </Button>
      );
    }
    return (
      <View style={styles.actions}>
        <Button
          mode="outlined"
          icon="plus-circle-outline"
          disabled={isPeriodLocked}
          accessibilityHint={lockedHint(tab.locked.adjustments)}
          onPress={() => setBatchKind(tabValue === 0 ? 'allowance' : 'deduction')}
        >
          {tabValue === 0 ? tab.buttons.addAllowance : tab.buttons.addDeduction}
        </Button>
        <Button
          mode="contained"
          icon="upload"
          disabled={isPeriodLocked}
          accessibilityHint={lockedHint(tab.locked.adjustments)}
          onPress={() => setUploadOpen(true)}
        >
          {tab.buttons.uploadAdjustments}
        </Button>
      </View>
    );
  };

  // ---- Active sub-tab panel ----
  const panels = [
    { title: tab.panels.allowancesTitle, description: tab.panels.adHocDescription },
    { title: tab.panels.deductionsTitle, description: tab.panels.adHocDescription },
    { title: tab.panels.overtimeTitle, description: tab.panels.overtimeDescription },
    { title: tab.panels.absencesTitle, description: tab.panels.absencesDescription },
    { title: tab.panels.leaveEncashmentTitle, description: tab.panels.leaveEncashmentDescription },
  ];
  const searchPlaceholders = [
    tab.search.typeRemarks,
    tab.search.typeRemarks,
    tab.search.typeRemarks,
    tab.search.nameRemarks,
    tab.search.leaveType,
  ];

  const renderList = () => {
    const search = searches[tabValue];
    switch (tabValue) {
      case 0:
      case 1: {
        const kind: AdjustmentKind = tabValue === 0 ? 'allowance' : 'deduction';
        return (
          <AdjustmentsList
            kind={kind}
            items={(kind === 'allowance' ? adjustments.allowances : adjustments.deductions) || []}
            search={search}
            locked={isPeriodLocked}
            onEdit={(item) => setEditingAdjustment({ kind, item })}
            onDelete={requestDelete}
          />
        );
      }
      case 2:
        return (
          <OvertimeList
            items={adjustments.overtime || []}
            search={search}
            locked={isPeriodLocked}
            onEdit={setEditingOvertime}
            onDelete={requestDelete}
          />
        );
      case 3:
        return (
          <AbsenceList
            items={adjustments.absences || []}
            search={search}
            locked={isPeriodLocked}
            onEdit={setEditingAbsence}
            onDelete={requestDelete}
          />
        );
      default:
        return (
          <LeaveEncashmentList
            items={adjustments.leaveEncashments || []}
            search={search}
            locked={isPeriodLocked}
            onDelete={requestDelete}
          />
        );
    }
  };

  return (
    <View style={styles.container}>
      {isPeriodLocked ? (
        <InfoPanel
          severity="warning"
          title={tab.locked.title.replace('{status}', String(lockedStatus))}
        >
          {tab.locked.description}
        </InfoPanel>
      ) : null}

      {/* ---- Sub-tabs (web scrollable MUI Tabs) ---- */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={styles.chips}>
          {SUB_TABS.map((subTab, index) => (
            <Chip
              key={subTab.label}
              icon={subTab.icon}
              selected={tabValue === index}
              showSelectedOverlay
              accessibilityRole="tab"
              accessibilityState={{ selected: tabValue === index }}
              onPress={() => {
                setTabValue(index);
                refetchAdjustments();
              }}
            >
              {subTab.label}
            </Chip>
          ))}
        </View>
      </ScrollView>

      {renderActions()}

      <InfoPanel
        title={panels[tabValue].title
          .replace('{month}', String(monthName))
          .replace('{year}', String(year))}
      >
        {panels[tabValue].description}
      </InfoPanel>

      <SearchField
        placeholder={searchPlaceholders[tabValue]}
        value={searches[tabValue]}
        onChange={(value) => setSearch(tabValue, value)}
      />

      {adjustmentsQuery.isLoading ? (
        <View style={styles.loading}>
          <ActivityIndicator />
        </View>
      ) : (
        renderList()
      )}

      {/* ---- Dialogs ---- */}
      {uploadOpen ? (
        <UploadAdjustmentsDialog
          payrollPeriodId={payrollPeriodId}
          onDismiss={() => setUploadOpen(false)}
          onImported={refetchAdjustments}
        />
      ) : null}
      {editingAdjustment ? (
        <EditAdjustmentDialog
          kind={editingAdjustment.kind}
          item={editingAdjustment.item}
          onDismiss={() => setEditingAdjustment(null)}
          onSaved={onSaved}
        />
      ) : null}
      {editingOvertime ? (
        <EditOvertimeDialog
          item={editingOvertime}
          periodStart={periodStart}
          periodEnd={periodEnd}
          monthName={String(monthName)}
          year={year}
          onDismiss={() => setEditingOvertime(null)}
          onSaved={onSaved}
        />
      ) : null}
      {editingAbsence ? (
        <EditAbsenceDialog
          item={editingAbsence}
          periodStart={periodStart}
          periodEnd={periodEnd}
          monthName={String(monthName)}
          year={year}
          onDismiss={() => setEditingAbsence(null)}
          onSaved={onSaved}
        />
      ) : null}
      {batchKind ? (
        <AddAdjustmentsBatchDialog
          kind={batchKind}
          payrollPeriodId={payrollPeriodId}
          onClose={() => setBatchKind(null)}
          onSaved={refetchAdjustments}
          onNotice={setNotice}
        />
      ) : null}
      {overtimeBatchOpen ? (
        <LogOvertimeBatchDialog
          payrollPeriodId={payrollPeriodId}
          periodStart={periodStart}
          periodEnd={periodEnd}
          defaultDate={defaultDate()}
          monthName={monthName}
          year={year}
          onClose={() => setOvertimeBatchOpen(false)}
          onSaved={refetchAdjustments}
          onNotice={setNotice}
        />
      ) : null}
      {absenceBatchOpen ? (
        <LogAbsenceBatchDialog
          payrollPeriodId={payrollPeriodId}
          periodStart={periodStart}
          periodEnd={periodEnd}
          defaultDate={defaultDate()}
          monthName={monthName}
          year={year}
          onClose={() => setAbsenceBatchOpen(false)}
          onSaved={refetchAdjustments}
          onNotice={setNotice}
        />
      ) : null}
      {absenceRangeOpen ? (
        <LogAbsenceRangeDialog
          payrollPeriodId={payrollPeriodId}
          periodStart={periodStart}
          periodEnd={periodEnd}
          monthName={monthName}
          year={year}
          onClose={() => setAbsenceRangeOpen(false)}
          onSaved={refetchAdjustments}
          onNotice={setNotice}
        />
      ) : null}
      {buyLeaveOpen ? (
        <BuyLeaveDialog
          payrollPeriodId={payrollPeriodId}
          year={year}
          onDismiss={() => setBuyLeaveOpen(false)}
          onSaved={onSaved}
        />
      ) : null}

      <ConfirmDialog
        visible={!!deleting}
        title={tab.delete.title}
        message={deleting ? tab.delete.message[deleting.kind] : ''}
        confirmLabel={t.common.delete}
        confirming={deleteMutation.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() => deleting && deleteMutation.mutate(deleting)}
      />

      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={4000}>
          {notice}
        </Snackbar>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  chips: { flexDirection: 'row', gap: 8, paddingVertical: 4 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  loading: { paddingVertical: 32, alignItems: 'center' },
});
