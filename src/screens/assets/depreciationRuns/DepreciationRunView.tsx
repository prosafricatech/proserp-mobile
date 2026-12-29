// Port of live-repo assets/depreciationRuns/DepreciationRunViewDialogContent.tsx and its dialog in
// DepreciationRunItemAction.tsx: a run loaded by id (web ['depreciationRun', runId]) with its
// narration, the total charge, every asset's entry and the journals it posted, laid out as web's
// phone cards. The PDF button opens the document (DepreciationRunPDF) in the document viewer,
// which also shares the backend's workbook; the Excel button shares that workbook straight away,
// as web downloads it. Both files are named "Depreciation Run - <period>", like web.
// The caller mounts it while open.

import { useQuery } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Appbar, Divider, ProgressBar, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import {
  depreciationRunsApi,
  type DepreciationRun,
  type DepreciationRunDetail,
} from '../../../api/modules/assets/depreciationRuns/services';
import { useAuth } from '../../../auth/AuthProvider';
import FullScreenDialog from '../../../components/common/FullScreenDialog';
import { EmptyState, ErrorState } from '../../../components/common/ScreenState';
import DocumentViewer from '../../../components/documents/DocumentViewer';
import { dictionary } from '../../../i18n';
import { shareExcel } from '../../../lib/files/share';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { isUnavailableOffline } from '../../bioProduction/shared/bioReferenceQueries';
import { assetKeys } from '../assetQueries';
import { depreciationRunHtml } from './depreciationRunHtml';
import { fmt, periodLabel, runFileName, sumAmounts } from './depreciationRunFormat';
import {
  FieldRow,
  JournalCard,
  OutlinedCard,
  SectionTitle,
  TotalBox,
} from './DepreciationRunParts';

const t = dictionary.assets.depreciationRuns;
const labels = t.view.labels;

type Props = {
  // The list's row: its period titles the dialog until the run has loaded.
  run: DepreciationRun;
  onClose: () => void;
};

export default function DepreciationRunView({ run, onClose }: Props) {
  const { authOrganization, authUser } = useAuth();
  const organization = authOrganization?.organization;
  const [pdfOpen, setPdfOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState('');

  // ---------- The run with its entries and journals (web getOne) ----------
  const detailQuery = useQuery({
    queryKey: assetKeys.depreciationRuns.detail(organization?.id, run.id),
    queryFn: () => depreciationRunsApi.show(run.id),
  });
  const detail = detailQuery.data;

  const periodStart = detail?.period_start ?? run.period_start;
  const title = `${t.view.title} — ${periodLabel(periodStart)}`;
  const fileName = runFileName(periodStart);

  // Web DepreciationRunPDF, drawn once per opening (its "Printed On" time stays put).
  const printedBy = authUser?.user?.name;
  const html = useMemo(
    () =>
      pdfOpen && detail && organization
        ? depreciationRunHtml(detail, organization, printedBy)
        : null,
    [pdfOpen, detail, organization, printedBy]
  );

  const exportExcel = () => depreciationRunsApi.exportExcel(run.id);

  // Web handleExportExcel: the backend's workbook, shared instead of downloaded.
  const shareWorkbook = async () => {
    setExporting(true);
    try {
      await shareExcel(await exportExcel(), `${fileName}.xlsx`);
    } catch (error) {
      setNotice(getErrorMessage(error, t.mobile.exportFailed));
    } finally {
      setExporting(false);
    }
  };

  return (
    <>
      <FullScreenDialog
        title={title}
        closeLabel={t.form.buttons.close}
        onDismiss={onClose}
        actions={
          <>
            <Appbar.Action
              icon="file-pdf-box"
              accessibilityLabel={t.mobile.pdf}
              disabled={!detail || !organization}
              onPress={() => setPdfOpen(true)}
            />
            <Appbar.Action
              icon="microsoft-excel"
              accessibilityLabel={t.mobile.excel}
              disabled={!detail || exporting}
              onPress={() => void shareWorkbook()}
            />
          </>
        }
        header={exporting ? <ProgressBar indeterminate /> : null}
        loading={detailQuery.isPending && detailQuery.fetchStatus === 'fetching'}
        notice={notice}
        onNoticeDismiss={() => setNotice('')}
      >
        {detail ? (
          <RunDetails run={detail} />
        ) : isUnavailableOffline(detailQuery) ? (
          <EmptyState message={dictionary.offline.notAvailableOffline} />
        ) : detailQuery.isError ? (
          // Deviation: web keeps its progress bar when the run fails to load; mobile says why and
          // offers a retry.
          <ErrorState error={detailQuery.error} onRetry={() => void detailQuery.refetch()} />
        ) : null}
      </FullScreenDialog>

      {html ? (
        <DocumentViewer
          title={title}
          fileName={fileName}
          html={html}
          onDismiss={() => setPdfOpen(false)}
          excel={exportExcel}
        />
      ) : null}
    </>
  );
}

/** Web's phone layout of the run: narration, total, entry cards, then the journal cards. */
function RunDetails({ run }: { run: DepreciationRunDetail }) {
  const { palette } = useAppTheme();
  const totalCharge = sumAmounts(run.entries, (entry) => entry.depreciation_amount);

  return (
    <>
      {run.narration ? (
        <Text variant="bodyMedium" style={{ color: palette.textSecondary }}>
          {run.narration}
        </Text>
      ) : null}

      <TotalBox label={t.form.preview.totalCharge} amount={totalCharge} />

      {(run.entries ?? []).map((entry) => {
        const asset = entry.asset_detail;
        const product = asset?.product_item?.product;
        const name = `${asset?.code ?? ''} — ${product?.name ?? ''}`;
        return (
          <OutlinedCard key={entry.id}>
            <Text
              variant="bodyMedium"
              accessibilityLabel={`${labels.asset}: ${name}`}
              style={[styles.asset, { color: palette.textPrimary }]}
            >
              {name}
            </Text>
            <Divider style={styles.divider} />
            <View style={styles.fields}>
              <FieldRow label={labels.category} value={product?.category?.name} />
              <FieldRow label={labels.costCenter} value={asset?.cost_center?.name} />
              <FieldRow label={labels.charge} value={fmt(entry.depreciation_amount)} numeric />
              <FieldRow
                label={labels.accumulatedAfter}
                value={fmt(entry.accumulated_depreciation_after)}
                numeric
              />
              <FieldRow label={labels.nbvAfter} value={fmt(entry.net_book_value_after)} numeric />
            </View>
          </OutlinedCard>
        );
      })}

      <SectionTitle>{labels.journal}</SectionTitle>
      {(run.journals ?? []).map((journal) => (
        <JournalCard
          key={journal.id}
          caption={
            journal.cost_centers?.length
              ? journal.cost_centers.map((costCenter) => costCenter.name).join(', ')
              : null
          }
          debit={journal.debit_ledger?.name}
          credit={journal.credit_ledger?.name}
          amount={journal.amount}
        />
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  asset: { fontFamily: fonts.medium },
  divider: { marginVertical: 4 },
  fields: { gap: 6 },
});
