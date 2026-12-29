// Port of live-repo payrollPeriods/tabs/PayrollPeriodAdvancesTab.tsx.
import { useMutation, useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  ActivityIndicator,
  Button,
  Card,
  Chip,
  IconButton,
  Portal,
  Searchbar,
  Snackbar,
  Text,
} from 'react-native-paper';
import { getErrorMessage } from '../../../../api/client';
import { shareDownloadedFile } from '../../../../api/modules/humanResources/payrollPeriods/download';
import { payrollPeriodsApi } from '../../../../api/modules/humanResources/payrollPeriods/services';
import { useAuth } from '../../../../auth/AuthProvider';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import { MODULES } from '../../../../constants/modules';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import BankFileDownloadMenu from '../../bankFile/BankFileDownloadMenu';
import AddAdvancesBatchDialog from '../advances/AddAdvancesBatchDialog';
import type { AdvanceSheetType } from '../advances/AdvanceSheetType';
import AdvanceTransferListDialog from '../advances/AdvanceTransferListDialog';
import MarkAdvancesPaidDialog from '../advances/MarkAdvancesPaidDialog';
import PayAdvancesDialog from '../advances/PayAdvancesDialog';
import { monthLabel } from '../periodUtils';
import AdvancesUploadDialog from './AdvancesUploadDialog';
import EditAdvanceDialog from './EditAdvanceDialog';
import type { PeriodAdvance } from './advanceTypes';
import { payrollRunKeys } from '../../payrollRuns/payrollRunShared';

const t = dictionary.hr.payrollPeriods;

type Props = {
  payrollPeriodId: number;
  year: number;
  month: number;
};

export default function PayrollPeriodAdvancesTab({ payrollPeriodId, year, month }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, organizationHasSubscribed, checkOrganizationPermission } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const canPayApprovedPayroll = checkOrganizationPermission(PERMISSIONS.APPROVED_PAYROLL_PAY);
  const orgHasAccountsAndFinance = organizationHasSubscribed(MODULES.ACCOUNTS_AND_FINANCE);
  const monthName = monthLabel(month);

  const [search, setSearch] = useState('');
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [addBatchDialogOpen, setAddBatchDialogOpen] = useState(false);
  const [editingAdvance, setEditingAdvance] = useState<PeriodAdvance | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [transferSheetOpen, setTransferSheetOpen] = useState(false);
  const [transferSheet, setTransferSheet] = useState<AdvanceSheetType | null>(null);
  const [payDialogOpen, setPayDialogOpen] = useState(false);
  const [markPaidDialogOpen, setMarkPaidDialogOpen] = useState(false);
  const [confirmReverse, setConfirmReverse] = useState<'payment' | 'markPaid' | null>(null);
  const [notice, setNotice] = useState('');

  // ---- Queries ----
  const advancesQuery = useQuery({
    queryKey: ['humanResources', organizationId, 'payrollPeriods', 'advances', payrollPeriodId],
    queryFn: () => payrollPeriodsApi.advances(payrollPeriodId),
  });
  const refetchAdvances = () => void advancesQuery.refetch();
  const advances: PeriodAdvance[] = advancesQuery.data?.data || [];

  // Advances are only read when a run's payslips are generated. Once this period's run has moved
  // past Draft, uploading/editing/deleting an advance wouldn't be reflected in it, so those
  // actions are disabled (the backend enforces this too). Paying is unaffected.
  const periodRunsQuery = useQuery({
    // web ['payrollRunsForPeriod', id] — shared with the payroll-run screens so run actions refresh it.
    queryKey: payrollRunKeys.forPeriod(organizationId, payrollPeriodId),
    queryFn: () => payrollPeriodsApi.runs({ payroll_period_id: payrollPeriodId }),
  });
  const periodRuns: { status?: string }[] = periodRunsQuery.data?.data || [];
  const lockedRun = periodRuns.find((run) => run.status !== 'draft');
  const isPeriodLocked = !!lockedRun;
  const lockedStatus =
    (t.common.status as Record<string, string>)[lockedRun?.status?.toLowerCase() ?? ''] ||
    String(lockedRun?.status);

  // ---- Mutations ----
  const deleteAdvanceMutation = useMutation({
    mutationFn: (id: number) => payrollPeriodsApi.deleteAdvance(id),
    onSuccess: () => {
      setDeletingId(null);
      refetchAdvances();
      setNotice(t.advancesTab.messages.removed);
    },
    onError: (error) => {
      setDeletingId(null);
      setNotice(getErrorMessage(error));
    },
  });

  const { mutate: fetchTransferSheet, isPending: isLoadingTransferSheet } = useMutation({
    mutationFn: () => payrollPeriodsApi.advanceTransferSheet(payrollPeriodId),
    onSuccess: (response: any) => {
      setTransferSheet(response?.data || response);
      setTransferSheetOpen(true);
    },
    onError: (error) => setNotice(getErrorMessage(error)),
  });

  const { mutate: reverseAdvancesPayment, isPending: isReversingPayment } = useMutation({
    mutationFn: (paymentId: number) =>
      payrollPeriodsApi.reverseAdvancesPayment({ id: payrollPeriodId, payment_id: paymentId }),
    onSuccess: () => {
      refetchAdvances();
      setNotice(t.advancesTab.messages.paymentReversed);
    },
    onError: (error) => setNotice(getErrorMessage(error)),
  });

  const { mutate: reverseAdvancesMarkPaid, isPending: isReversingMarkPaid } = useMutation({
    mutationFn: () => payrollPeriodsApi.reverseAdvancesMarkPaid(payrollPeriodId),
    onSuccess: () => {
      refetchAdvances();
      setNotice(t.advancesTab.messages.revertedToUnpaid);
    },
    onError: (error) => setNotice(getErrorMessage(error)),
  });

  // ---- Handlers ----
  const paidRow = advances.find((a) => a.paid_at && a.payment_id);

  const handleReverseAdvancesPayment = () => {
    if (!paidRow?.payment_id) return;
    setConfirmReverse('payment');
  };

  const handleDownloadBankFile = async (format: string) => {
    const file = await payrollPeriodsApi.advancesBankFile(payrollPeriodId, format);
    // Some formats (e.g. CRDB) are plain delimited text, not Excel — the extension follows the
    // Content-Type the backend sent, like web's blob.type check.
    const extension = file.mimeType.startsWith('text/plain') ? 'txt' : 'xlsx';
    await shareDownloadedFile(
      { ...file, filename: null },
      `Advance Bank File - ${format}.${extension}`
    );
  };

  const filteredAdvances = advances.filter((advance) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    const employee = advance.employee;
    const haystack = [
      employee?.employee_number,
      employee?.first_name,
      employee?.last_name,
      advance.remarks,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });

  // WEB-QUIRK kept: the footer total sums every advance, even while a search filters the rows.
  const total = advances.reduce((sum, a) => sum + Number(a.amount || 0), 0);
  const hasUnpaid = advances.some((a) => !a.paid_at);
  const hasPaidViaPayment = advances.some((a) => a.paid_at && a.payment_id);
  const hasPaidManually = advances.some((a) => a.paid_at && !a.payment_id);

  const lockedHint = isPeriodLocked
    ? t.advancesTab.locked.tooltip.replace('{status}', lockedStatus)
    : undefined;

  return (
    <View style={styles.root}>
      {isPeriodLocked ? (
        <View style={[styles.alert, { borderColor: palette.warning }]}>
          <Text style={[styles.bold, { color: palette.textPrimary }]}>
            {t.advancesTab.locked.title.replace('{status}', lockedStatus)}
          </Text>
          <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
            {t.advancesTab.locked.body}
          </Text>
        </View>
      ) : null}

      {/* ---- Toolbar ---- */}
      <View style={styles.toolbar}>
        <Button
          mode="outlined"
          icon="receipt"
          onPress={() => fetchTransferSheet()}
          loading={isLoadingTransferSheet}
          disabled={advances.length === 0 || isLoadingTransferSheet}
        >
          {t.advancesTab.generateTransferSheet}
        </Button>
        <BankFileDownloadMenu
          onDownload={handleDownloadBankFile}
          disabled={advances.length === 0}
        />
        {canPayApprovedPayroll ? (
          orgHasAccountsAndFinance ? (
            <Button
              mode="outlined"
              icon="bank-outline"
              textColor={palette.success}
              onPress={() => setPayDialogOpen(true)}
              disabled={!hasUnpaid}
            >
              {t.advancesTab.payAdvances}
            </Button>
          ) : (
            <Button
              mode="outlined"
              icon="bank-outline"
              textColor={palette.success}
              onPress={() => setMarkPaidDialogOpen(true)}
              disabled={!hasUnpaid}
            >
              {t.advancesTab.markAdvancesPaid}
            </Button>
          )
        ) : null}
        {canPayApprovedPayroll && orgHasAccountsAndFinance && hasPaidViaPayment ? (
          <Button
            mode="outlined"
            icon="undo"
            textColor={palette.warning}
            onPress={handleReverseAdvancesPayment}
            loading={isReversingPayment}
            disabled={isReversingPayment}
          >
            {t.advancesTab.reversePaymentButton}
          </Button>
        ) : null}
        {canPayApprovedPayroll && !orgHasAccountsAndFinance && hasPaidManually ? (
          <Button
            mode="outlined"
            icon="undo"
            textColor={palette.warning}
            onPress={() => setConfirmReverse('markPaid')}
            loading={isReversingMarkPaid}
            disabled={isReversingMarkPaid}
          >
            {t.advancesTab.undoMarkPaid.title}
          </Button>
        ) : null}
        <Button
          mode="outlined"
          icon="plus-circle-outline"
          accessibilityHint={lockedHint}
          onPress={() => setAddBatchDialogOpen(true)}
          disabled={isPeriodLocked}
        >
          {t.advancesTab.addAdvance}
        </Button>
        <Button
          mode="contained"
          icon="upload"
          accessibilityHint={lockedHint}
          onPress={() => setUploadDialogOpen(true)}
          disabled={isPeriodLocked}
        >
          {t.advancesTab.uploadAdvances}
        </Button>
      </View>
      {/* Mobile: web shows the locked reason as a tooltip on the disabled buttons. */}
      {lockedHint ? (
        <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
          {lockedHint}
        </Text>
      ) : null}

      <View style={[styles.alert, { borderColor: palette.info }]}>
        <Text style={[styles.bold, { color: palette.textPrimary }]}>
          {t.advancesTab.heading.replace('{month}', monthName).replace('{year}', String(year))}
        </Text>
        <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
          {t.advancesTab.info}
        </Text>
      </View>

      <Searchbar
        placeholder={t.advancesTab.searchPlaceholder}
        value={search}
        onChangeText={setSearch}
        style={styles.search}
        inputStyle={styles.searchInput}
      />

      {/* ---- Advances ---- */}
      {advancesQuery.isLoading ? (
        <ActivityIndicator style={styles.loading} />
      ) : advances.length === 0 ? (
        <View style={[styles.alert, { borderColor: palette.info }]}>
          <Text style={{ color: palette.textPrimary }}>{t.advancesTab.empty}</Text>
        </View>
      ) : filteredAdvances.length === 0 ? (
        <View style={[styles.alert, { borderColor: palette.info }]}>
          <Text style={{ color: palette.textPrimary }}>
            {t.advancesTab.noMatch.replace('{search}', search)}
          </Text>
        </View>
      ) : (
        <View style={styles.list}>
          {filteredAdvances.map((advance) => {
            const employee = advance.employee;
            const editLabel = advance.paid_at
              ? t.advancesTab.tooltips.paidCannotEdit
              : isPeriodLocked
                ? t.advancesTab.tooltips.periodLocked
                : t.common.edit;
            const deleteLabel = advance.paid_at
              ? t.advancesTab.tooltips.paidCannotDelete
              : isPeriodLocked
                ? t.advancesTab.tooltips.periodLocked
                : t.common.delete;
            const locked = !!advance.paid_at || isPeriodLocked;
            return (
              <Card key={advance.id} mode="outlined" style={{ backgroundColor: palette.paper }}>
                <Card.Content style={styles.cardContent}>
                  <View style={styles.cardRow}>
                    <Text style={[styles.flex, { color: palette.textPrimary }]}>
                      {`${employee?.employee_number || t.common.notAvailable} — ${employee?.first_name || ''} ${employee?.last_name || ''}`}
                    </Text>
                    <Chip
                      compact
                      mode="outlined"
                      style={{ borderColor: advance.paid_at ? palette.success : palette.divider }}
                      textStyle={{
                        color: advance.paid_at ? palette.success : palette.textSecondary,
                      }}
                    >
                      {advance.paid_at ? t.common.paid : t.common.unpaid}
                    </Chip>
                  </View>
                  <View style={styles.cardRow}>
                    <View style={styles.flex}>
                      <Text style={[styles.bold, { color: palette.textPrimary }]}>
                        {Number(advance.amount).toLocaleString()}
                      </Text>
                      <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                        {advance.remarks || '-'}
                      </Text>
                    </View>
                    <IconButton
                      icon="pencil-outline"
                      iconColor={palette.primary}
                      size={20}
                      accessibilityLabel={editLabel}
                      disabled={locked}
                      onPress={() => setEditingAdvance(advance)}
                    />
                    <IconButton
                      icon="delete-outline"
                      iconColor={palette.error}
                      size={20}
                      accessibilityLabel={deleteLabel}
                      disabled={locked}
                      onPress={() => setDeletingId(advance.id)}
                    />
                  </View>
                </Card.Content>
              </Card>
            );
          })}
          <View style={[styles.totalRow, { borderColor: palette.divider }]}>
            <Text style={[styles.bold, styles.flex, { color: palette.textPrimary }]}>
              {`${t.advancesTab.total} (${filteredAdvances.length}${
                filteredAdvances.length !== advances.length
                  ? ` ${t.common.of} ${advances.length}`
                  : ''
              })`}
            </Text>
            <Text style={[styles.bold, { color: palette.textPrimary }]}>
              {total.toLocaleString()}
            </Text>
          </View>
        </View>
      )}

      {/* ---- Dialogs ---- */}
      <AddAdvancesBatchDialog
        open={addBatchDialogOpen}
        onClose={() => setAddBatchDialogOpen(false)}
        payrollPeriodId={payrollPeriodId}
        onSaved={refetchAdvances}
        onNotice={setNotice}
      />

      {uploadDialogOpen ? (
        <AdvancesUploadDialog
          payrollPeriodId={payrollPeriodId}
          onClose={() => setUploadDialogOpen(false)}
          onImported={refetchAdvances}
        />
      ) : null}

      {editingAdvance ? (
        <EditAdvanceDialog
          advance={editingAdvance}
          onClose={() => setEditingAdvance(null)}
          onSaved={() => {
            setEditingAdvance(null);
            refetchAdvances();
            setNotice(t.advancesTab.messages.updated);
          }}
        />
      ) : null}

      <ConfirmDialog
        visible={deletingId !== null}
        title={t.advancesTab.confirmDelete}
        message={t.advancesTab.deleteConfirm}
        confirmLabel={t.common.delete}
        confirming={deleteAdvanceMutation.isPending}
        onCancel={() => setDeletingId(null)}
        onConfirm={() => {
          if (deletingId) deleteAdvanceMutation.mutate(deletingId);
        }}
      />

      <ConfirmDialog
        visible={confirmReverse !== null}
        title={
          confirmReverse === 'payment'
            ? t.advancesTab.reversePayment.title
            : t.advancesTab.undoMarkPaid.title
        }
        message={
          confirmReverse === 'payment'
            ? t.advancesTab.reversePayment.content
            : t.advancesTab.undoMarkPaid.content
        }
        confirmLabel={
          confirmReverse === 'payment'
            ? t.advancesTab.reversePaymentButton
            : t.advancesTab.undoMarkPaid.title
        }
        onCancel={() => setConfirmReverse(null)}
        onConfirm={() => {
          const kind = confirmReverse;
          setConfirmReverse(null);
          if (kind === 'payment' && paidRow?.payment_id) reverseAdvancesPayment(paidRow.payment_id);
          if (kind === 'markPaid') reverseAdvancesMarkPaid();
        }}
      />

      {transferSheet ? (
        <AdvanceTransferListDialog
          advanceSheet={transferSheet}
          payrollPeriodId={payrollPeriodId}
          open={transferSheetOpen}
          setOpen={setTransferSheetOpen}
        />
      ) : null}

      <PayAdvancesDialog
        open={payDialogOpen}
        onClose={() => setPayDialogOpen(false)}
        payrollPeriodId={payrollPeriodId}
        onSuccess={refetchAdvances}
        onNotice={setNotice}
      />

      {/* Mark Advances as Paid (no-Accounts orgs) */}
      <MarkAdvancesPaidDialog
        open={markPaidDialogOpen}
        onClose={() => setMarkPaidDialogOpen(false)}
        payrollPeriodId={payrollPeriodId}
        onSuccess={refetchAdvances}
        onNotice={setNotice}
      />

      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={3500}>
          {notice}
        </Snackbar>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 16 },
  flex: { flex: 1 },
  bold: { fontFamily: fonts.semiBold },
  alert: { borderWidth: 1, borderRadius: 8, padding: 12, gap: 4 },
  toolbar: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  search: { height: 44 },
  searchInput: { minHeight: 44 },
  loading: { paddingVertical: 32 },
  list: { gap: 8 },
  cardContent: { gap: 4 },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    paddingTop: 10,
    paddingHorizontal: 4,
  },
});
