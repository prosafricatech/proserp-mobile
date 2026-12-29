import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Chip, IconButton, ProgressBar, Switch, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../../../api/client';
import {
  ledgersApi,
  type LedgerStatementParams,
} from '../../../../../api/modules/accounts/ledgers/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import FullScreenDialog from '../../../../../components/common/FullScreenDialog';
import DocumentViewer from '../../../../../components/documents/DocumentViewer';
import CostCenterMultiSelect, {
  type CostCenterOption,
} from '../../../../../components/form/CostCenterMultiSelect';
import DateTimeInput from '../../../../../components/form/DateTimeInput';
import { PERMISSIONS } from '../../../../../constants/permissions';
import { dictionary, format } from '../../../../../i18n';
import { shareExcel } from '../../../../../lib/files/share';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { readableDate } from '../../../../dashboard/format';
import { LANDSCAPE_PRINT_SIZE } from '../../../../pos/reports/shared/posReportHtml';
import LedgerStatementOnScreen from './LedgerStatementOnScreen';
import { ledgerStatementHtml } from './ledgerStatementHtml';

const filterText = dictionary.accounts.forms.ledgers.statementFilter;
const t = dictionary.accountsExtra.ledgers.statement;

export type LedgerStatementCurrencyRef = { id: number; code: string; symbol: string } | null;

export type LedgerStatementLedger = {
  id: number;
  name: string;
  increasesWith?: 'DR' | 'CR';
  currency?: LedgerStatementCurrencyRef;
};

// Web's "commingFilters": a caller that already knows the period opens the statement on it.
export type LedgerStatementFilters = {
  from: string;
  to: string;
  ledger_id?: number;
  cost_center_ids: number[] | 'all';
  with_item_description: boolean;
  ledgerName?: string;
  increasesWith?: 'DR' | 'CR';
  currency?: LedgerStatementCurrencyRef;
};

export type LedgerStatementDialogProps = {
  ledger?: LedgerStatementLedger;
  commingFilters?: LedgerStatementFilters;
  onClose: () => void;
};

// A web FormControlLabel + Switch.
function SwitchRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  const { palette } = useAppTheme();
  return (
    <View style={styles.switchRow}>
      <Text style={[styles.switchLabel, { color: palette.textPrimary }]}>{label}</Text>
      <Switch value={value} onValueChange={onChange} accessibilityLabel={label} />
    </View>
  );
}

// Port of live-repo accounts/ledgers/list/ledgerStatement/LedgerStatementDialogContent.tsx with
// its MUI Dialog: a full-screen sheet. Opened for one ledger it shows the web filters (cost
// centers, period, Detailed, Show Cancellations) and loads on Filter; opened with
// commingFilters (report drill-downs) it loads that period straight away and hides the
// filters. The statement shows on screen; the PDF opens in the document viewer and the Excel
// file is built on the device.
export default function LedgerStatementDialog({
  ledger,
  commingFilters,
  onClose,
}: LedgerStatementDialogProps) {
  const { palette } = useAppTheme();
  const { authOrganization, authUser, checkOrganizationPermission } = useAuth();
  const organization = authOrganization?.organization;

  // ===== Filters (web useForm defaultValues) =====
  const [from, setFrom] = useState(
    () => commingFilters?.from || dayjs().startOf('day').toISOString()
  );
  const [to, setTo] = useState(() => commingFilters?.to || dayjs().endOf('day').toISOString());
  const [costCenters, setCostCenters] = useState<CostCenterOption[]>([]);
  const [costCenterIds, setCostCenterIds] = useState<number[] | 'all'>(
    () =>
      commingFilters?.cost_center_ids ??
      (checkOrganizationPermission(PERMISSIONS.COST_CENTERS_ALL)
        ? 'all'
        : ((authOrganization?.costCenters as CostCenterOption[] | undefined)?.map((costCenter) =>
            Number(costCenter.id)
          ) ?? []))
  );
  const [withItemDescription, setWithItemDescription] = useState(!!commingFilters);
  const [hideCancelled, setHideCancelled] = useState(true);

  // ===== Statement query =====
  // WEB-QUIRK: with commingFilters web requests { ...commingFilters, with_item_description: true },
  // so the caller's extra keys (ledgerName, increasesWith, currency) go along as query
  // parameters and hide_cancelled is not sent.
  const [applied, setApplied] = useState<LedgerStatementParams | null>(null);
  const params = useMemo<LedgerStatementParams | null>(
    () =>
      commingFilters
        ? ({ ...commingFilters, with_item_description: true } as LedgerStatementParams)
        : applied,
    [commingFilters, applied]
  );
  const statementQuery = useQuery({
    queryKey: ['accounts', organization?.id, 'ledgerStatement', params],
    queryFn: () => ledgersApi.statement(params as LedgerStatementParams),
    enabled: !!params?.ledger_id,
  });
  // Web drops the statement when a request fails.
  const transactions = statementQuery.isError ? null : (statementQuery.data ?? null);

  const onFilter = () => {
    const next = {
      from,
      to,
      ledger_id: ledger?.id as number,
      cost_center_ids: costCenterIds,
      with_item_description: withItemDescription,
      hide_cancelled: hideCancelled,
    };
    if (applied && JSON.stringify(applied) === JSON.stringify(next)) void statementQuery.refetch();
    else setApplied(next);
  };

  // ===== Names, currency and file names =====
  const ledgerName = commingFilters?.ledgerName;
  const increasesWith = ledger?.increasesWith || commingFilters?.increasesWith;
  // Web reads the period now in the filter fields (the caller's period with commingFilters).
  const effectiveFrom = commingFilters ? commingFilters.from : from;
  const effectiveTo = commingFilters ? commingFilters.to : to;
  const downloadFileName = `${ledger?.name || ledgerName} Statement ${readableDate(
    effectiveFrom
  )}-${readableDate(effectiveTo)}`;

  const statementCurrency = transactions?.filters?.ledger?.currency;
  const hasForeignCurrency = !!(statementCurrency || ledger?.currency || commingFilters?.currency);
  const currencyCode =
    statementCurrency?.code || ledger?.currency?.code || commingFilters?.currency?.code || '';

  const title = ledger
    ? format(t.title, { name: ledger.name })
    : ledgerName
      ? format(t.title, { name: ledgerName })
      : t.defaultTitle;

  // ===== Excel (web builds it in a Next route; mobile on the device) =====
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState('');

  const exportExcel = async () => {
    if (!transactions) return;
    setExporting(true);
    try {
      // exceljs is large: load the exporter only when it is needed.
      const { exportLedgerStatement } =
        await import('../../../../../lib/excel/exporters/ledgerStatement');
      const buffer = await exportLedgerStatement({
        transactionsData: transactions,
        authOrganization,
        user: authUser?.user,
        ledger: { ...ledger, currency: statementCurrency || ledger?.currency },
        ledgerName,
        increasesWith,
      });
      await shareExcel(
        buffer,
        `Ledger_Statement_Report_ ${readableDate(transactions.filters?.from, true)} - ${readableDate(
          transactions.filters?.to,
          true
        )}.xlsx`
      );
    } catch {
      // Web only logs the failure.
      setNotice(t.exportFailed);
    } finally {
      setExporting(false);
    }
  };

  // ===== PDF =====
  const [showPdf, setShowPdf] = useState(false);
  const html = useMemo(
    () =>
      showPdf && transactions && organization
        ? ledgerStatementHtml({
            transactionsData: transactions,
            organization,
            printedBy: authUser?.user?.name,
            ledgerName: ledger?.name || ledgerName,
            increasesWith,
          })
        : null,
    [
      showPdf,
      transactions,
      organization,
      authUser?.user?.name,
      ledger?.name,
      ledgerName,
      increasesWith,
    ]
  );

  return (
    <>
      <FullScreenDialog
        title={title}
        closeLabel={filterText.buttons.close}
        onDismiss={onClose}
        notice={notice}
        onNoticeDismiss={() => setNotice('')}
      >
        {!commingFilters ? (
          <>
            {hasForeignCurrency ? (
              <Chip
                compact
                mode="outlined"
                style={[styles.currency, { borderColor: palette.primary }]}
                textStyle={{ color: palette.primary }}
              >
                {currencyCode}
              </Chip>
            ) : null}

            {/* WEB-QUIRK: picking cost centers sends their ids; clearing them all sends an
                empty list (web does not go back to 'all' or the user's cost centers). */}
            <CostCenterMultiSelect
              label={filterText.labels.costCenters}
              value={costCenters}
              onChange={(picked) => {
                setCostCenters(picked);
                setCostCenterIds(picked.map((costCenter) => Number(costCenter.id)));
              }}
            />
            <DateTimeInput
              label={filterText.labels.from}
              value={from || null}
              minDate={organization?.recording_start_date}
              onChange={(value) => setFrom(value ?? '')}
            />
            <DateTimeInput
              label={filterText.labels.to}
              value={to || null}
              minDate={from || null}
              onChange={(value) => setTo(value ?? '')}
            />
            <SwitchRow
              label={filterText.labels.detailed}
              value={withItemDescription}
              onChange={setWithItemDescription}
            />
            <SwitchRow
              label={filterText.labels.showCancellations}
              value={!hideCancelled}
              onChange={(showCancellations) => setHideCancelled(!showCancellations)}
            />
          </>
        ) : null}

        {/* Web FileExportGrid (only once a statement is loaded) next to the Filter button. */}
        {transactions || !commingFilters ? (
          <View style={styles.actions}>
            {transactions ? (
              <>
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
              </>
            ) : null}
            {!commingFilters ? (
              <Button
                mode="contained"
                loading={statementQuery.isFetching}
                disabled={statementQuery.isFetching}
                onPress={onFilter}
              >
                {filterText.buttons.filter}
              </Button>
            ) : null}
          </View>
        ) : null}

        {statementQuery.isFetching ? (
          <ProgressBar indeterminate style={styles.progress} />
        ) : transactions ? (
          <LedgerStatementOnScreen transactionsData={transactions} increasesWith={increasesWith} />
        ) : statementQuery.isError ? (
          // Web shows nothing when the statement fails to load.
          <Text style={[styles.error, { color: palette.error }]}>
            {getErrorMessage(statementQuery.error, t.loadFailed)}
          </Text>
        ) : null}
      </FullScreenDialog>

      {showPdf && transactions ? (
        <DocumentViewer
          title={title}
          fileName={downloadFileName}
          html={html}
          printSize={transactions.filters?.ledger?.currency ? LANDSCAPE_PRINT_SIZE : undefined}
          onDismiss={() => setShowPdf(false)}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  currency: { alignSelf: 'center' },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
  },
  switchLabel: { flexShrink: 1, marginRight: 12 },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
    gap: 4,
  },
  progress: { marginTop: 8 },
  error: { textAlign: 'center', marginTop: 8 },
});
