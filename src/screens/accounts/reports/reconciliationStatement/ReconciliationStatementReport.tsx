import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Chip, IconButton, Portal, ProgressBar, Snackbar, Text } from 'react-native-paper';
import {
  bankReconciliationApi,
  type StatementView,
} from '../../../../api/modules/accounts/bankReconciliation/services';
import { useAuth } from '../../../../auth/AuthProvider';
import DocumentViewer from '../../../../components/documents/DocumentViewer';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import { SelectInput } from '../../../../components/form/SelectField';
import { dictionary } from '../../../../i18n';
import { shareExcel } from '../../../../lib/files/share';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { LANDSCAPE_PRINT_SIZE } from '../../../pos/reports/shared/posReportHtml';
import ReportModal from '../../../pos/reports/shared/ReportModal';
import {
  bankReconciliationKeys,
  reconciliationStatementKey,
  responseMessage,
} from '../../bankReconciliation/bankReconciliationQueries';
import InlineAlert from '../../../../components/common/InlineAlert';
import { reconciliationStatementHtml } from './reconciliationStatementHtml';
import { reportFileName } from './reconciliationStatementHelpers';
import ReconciliationStatementOnScreen from './ReconciliationStatementOnScreen';

const t = dictionary.accountsExtra.bankReconciliation.statementReport;

const VIEWS: StatementView[] = ['both', 'reconciled', 'unreconciled'];

export type Props = {
  onClose: () => void;
  // Opened from the reconciliation workspace: start on this account and period and generate
  // straight away instead of waiting for "Generate".
  bankAccountId?: number;
  from?: string;
  to?: string;
  // Web: the report sits in its own dialog and needs its own Close button. ReportModal always
  // has one, so mobile accepts it only to keep the contract.
  standalone?: boolean;
};

type Submitted = { bankAccountId: number; from: string; to: string };

// Port of live-repo accounts/reports/reconciliationStatement/ReconciliationStatementReport.tsx:
// one bank account's reconciled and unreconciled lines and book entries for a period, on screen,
// as a PDF and as an Excel file. Opened from the reports hub and from the workspace.
export default function ReconciliationStatementReport({
  onClose,
  bankAccountId: initialBankAccountId,
  from: initialFrom,
  to: initialTo,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, authUser } = useAuth();
  const organization = authOrganization?.organization;
  const organizationId = organization?.id;
  const user = authUser?.user;

  // ===== Filters =====
  const [bankAccountId, setBankAccountId] = useState<number | null>(initialBankAccountId ?? null);
  const [from, setFrom] = useState<string | null>(() =>
    (initialFrom ? dayjs(initialFrom) : dayjs().startOf('month')).toISOString()
  );
  const [to, setTo] = useState<string | null>(() =>
    (initialTo ? dayjs(initialTo) : dayjs()).toISOString()
  );
  const [view, setView] = useState<StatementView>('both');
  // Only fetch when "Generate" is pressed, with the values used at that moment.
  const [submitted, setSubmitted] = useState<Submitted | null>(
    initialBankAccountId && initialFrom && initialTo
      ? {
          bankAccountId: initialBankAccountId,
          from: dayjs(initialFrom).format('YYYY-MM-DD'),
          to: dayjs(initialTo).format('YYYY-MM-DD'),
        }
      : null
  );
  const [showPdf, setShowPdf] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState('');

  // ===== Queries =====
  const accountsQuery = useQuery({
    queryKey: bankReconciliationKeys.bankAccountOptions(organizationId),
    queryFn: () => bankReconciliationApi.bankAccounts({ page: 1, limit: 200 }),
  });
  const accountOptions = useMemo(
    () =>
      (accountsQuery.data?.data ?? []).map((account) => ({
        value: String(account.id),
        label: `${account.ledger?.name ?? ''}${account.bank?.name ? ` — ${account.bank.name}` : ''}`,
      })),
    [accountsQuery.data]
  );

  const reportQuery = useQuery({
    queryKey: [...reconciliationStatementKey(organizationId), submitted, view],
    queryFn: () =>
      bankReconciliationApi.reconciliationStatement(submitted!.bankAccountId, {
        from: submitted!.from,
        to: submitted!.to,
        view,
      }),
    enabled: !!submitted,
    retry: false,
  });
  const { data, isFetching, isError, error } = reportQuery;

  const canGenerate = !!bankAccountId && !!from && !!to && !dayjs(to).isBefore(dayjs(from));

  // ===== Excel (built on the device, like web's BFF exporter) =====
  const exportExcel = async () => {
    if (!data) return;
    setExporting(true);
    try {
      // exceljs is large: load the exporter only when it is needed.
      const { exportReconciliationStatementToExcel } =
        await import('../../../../lib/excel/exporters/reconciliationStatement');
      const buffer = await exportReconciliationStatementToExcel({
        reportData: data,
        authOrganization,
        user,
      });
      await shareExcel(buffer, `${reportFileName(data)}.xlsx`);
    } catch {
      // Web has no message for a failed export.
      setNotice(t.exportFailed);
    } finally {
      setExporting(false);
    }
  };

  const html = useMemo(
    () =>
      showPdf && data && organization
        ? reconciliationStatementHtml({ reportData: data, organization, printedBy: user?.name })
        : null,
    [showPdf, data, organization, user?.name]
  );

  return (
    <ReportModal closeLabel={t.close} onClose={onClose}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={[styles.title, { color: palette.textPrimary }]}>{t.title}</Text>

        <SelectInput
          label={t.bankAccount}
          options={accountOptions}
          value={bankAccountId ? String(bankAccountId) : ''}
          onChange={(option) => setBankAccountId(Number(option.value))}
        />
        <View style={styles.dates}>
          <View style={styles.flex}>
            <DateTimeInput
              label={t.from}
              value={from}
              minDate={organization?.recording_start_date}
              onChange={setFrom}
            />
          </View>
          <View style={styles.flex}>
            <DateTimeInput label={t.to} value={to} minDate={from} onChange={setTo} />
          </View>
        </View>
        <Button
          mode="contained"
          loading={isFetching}
          disabled={!canGenerate || isFetching}
          onPress={() =>
            setSubmitted({
              bankAccountId: Number(bankAccountId),
              from: dayjs(from).format('YYYY-MM-DD'),
              to: dayjs(to).format('YYYY-MM-DD'),
            })
          }
        >
          {t.generate}
        </Button>

        {/* Web ToggleButtonGroup (exclusive) next to the export buttons. */}
        <View style={styles.toolbar}>
          <View style={styles.views}>
            {VIEWS.map((option) => (
              <Chip
                key={option}
                selected={view === option}
                showSelectedCheck={false}
                mode={view === option ? 'flat' : 'outlined'}
                accessibilityState={{ selected: view === option }}
                onPress={() => setView(option)}
              >
                {t.views[option]}
              </Chip>
            ))}
          </View>
          {data ? (
            <View style={styles.exports}>
              <IconButton
                icon="microsoft-excel"
                mode="outlined"
                loading={exporting}
                disabled={exporting}
                accessibilityLabel={dictionary.tooltips.exportExcel}
                onPress={() => void exportExcel()}
              />
              <IconButton
                icon="file-pdf-box"
                mode="outlined"
                accessibilityLabel={dictionary.tooltips.togglePdfPreview}
                onPress={() => setShowPdf(true)}
              />
            </View>
          ) : null}
        </View>

        {isFetching ? <ProgressBar indeterminate color={palette.primary} /> : null}
        {isError ? (
          <InlineAlert severity="error">{responseMessage(error, t.loadFailed)}</InlineAlert>
        ) : null}
        {data && !isFetching ? <ReconciliationStatementOnScreen reportData={data} /> : null}
      </ScrollView>

      {showPdf && data ? (
        <DocumentViewer
          title={t.title}
          fileName={reportFileName(data)}
          html={html}
          printSize={LANDSCAPE_PRINT_SIZE}
          onDismiss={() => setShowPdf(false)}
        />
      ) : null}

      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')}>
          {notice}
        </Snackbar>
      </Portal>
    </ReportModal>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12 },
  title: { fontFamily: fonts.bold, fontSize: 20, textAlign: 'center', marginBottom: 4 },
  dates: { flexDirection: 'row', gap: 8 },
  flex: { flex: 1 },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  views: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  exports: { flexDirection: 'row' },
});
