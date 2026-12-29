import { yupResolver } from '@hookform/resolvers/yup';
import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import { useForm, useWatch, type Resolver } from 'react-hook-form';
import { ScrollView, StyleSheet } from 'react-native';
import { Portal, ProgressBar, Snackbar, Text } from 'react-native-paper';
import * as yup from 'yup';
import { financialReportsApi } from '../../../../api/modules/accounts/financialReports/services';
import type { BalanceSheetParams } from '../../../../api/modules/accounts/financialReports/types';
import { useAuth } from '../../../../auth/AuthProvider';
import DocumentViewer from '../../../../components/documents/DocumentViewer';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import { dictionary } from '../../../../i18n';
import { shareExcel } from '../../../../lib/files/share';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';
import ReportActions from '../../../../components/common/ReportActions';
import ReportModal from '../../../pos/reports/shared/ReportModal';
import ReportNotice from '../../../pos/reports/shared/ReportNotice';
import { periodPrintSize } from '../periodColumns';
import { PeriodSwitches } from '../PeriodFigures';
import { balanceSheetHtml } from './balanceSheetHtml';
import BalanceSheetOnScreen from './BalanceSheetOnScreen';

const t = dictionary.accounts.reports;
const extras = dictionary.accountsExtra.financialReports;

type FormValues = { from: string; to: string };

const schema = yup.object({
  from: yup.string().required(t.common.fromDateRequired).typeError(t.common.fromDateRequired),
  to: yup.string().required(t.common.toDateRequired).typeError(t.common.toDateRequired),
});

export type Props = {
  onClose: () => void;
  // The dashboard's balance sheet trend opens the report as at its end date and loads it
  // straight away.
  as_at?: string;
};

const reportKey = (organizationId: unknown, params: BalanceSheetParams | null) => [
  'accounts',
  organizationId,
  'reports',
  'balanceSheet',
  params,
];

// Port of live-repo accounts/reports/"balance sheet"/BalanceSheet.jsx: the period filters, the
// Net only / Closing only views, the on-screen statement, its PDF and the backend-built Excel.
export default function BalanceSheet({ onClose, as_at }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, authUser } = useAuth();
  const organization = authOrganization?.organization;
  const user = authUser?.user;

  // ===== Filters (web useForm) =====
  // dayjs(undefined) is now: without as_at the period runs from the start of this year to now.
  const {
    control,
    setValue,
    getValues,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: yupResolver(schema) as unknown as Resolver<FormValues>,
    defaultValues: {
      from: dayjs(as_at).startOf('year').toISOString(),
      to: dayjs(as_at).toISOString(),
    },
  });
  const fromValue = useWatch({ control, name: 'from' });
  const toValue = useWatch({ control, name: 'to' });

  // Web keeps these outside the form: they change the view at once, without a reload.
  const [netOnly, setNetOnly] = useState(true);
  const [closingOnly, setClosingOnly] = useState(true);

  // ===== Report query =====
  // Opened from the dashboard (as_at), the report loads straight away.
  // WEB-QUIRK: that first load sends as_at as given for `to`, not the field's ISO value.
  const [applied, setApplied] = useState<BalanceSheetParams | null>(() =>
    as_at
      ? {
          from: dayjs(as_at).startOf('year').toISOString(),
          to: as_at,
          display_as: 'on screen',
        }
      : null
  );
  const reportQuery = useQuery({
    queryKey: reportKey(organization?.id, applied),
    queryFn: () => financialReportsApi.balanceSheet(applied as BalanceSheetParams),
    enabled: !!applied,
  });
  const reportData = reportQuery.data;

  // WEB-QUIRK: web's display mode never leaves 'on screen' (the PDF is drawn from that data).
  const onFilter = handleSubmit(({ from, to }) => {
    const params: BalanceSheetParams = { from, to, display_as: 'on screen' };
    if (applied && JSON.stringify(applied) === JSON.stringify(params)) void reportQuery.refetch();
    else setApplied(params);
  });

  // ===== Excel (built by the backend) and PDF =====
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState('');
  const [showPdf, setShowPdf] = useState(false);

  // WEB-QUIRK: the export uses the dates now in the fields, even before Filter is pressed.
  const exportExcel = async () => {
    setExporting(true);
    try {
      const { from, to } = getValues();
      const buffer = await financialReportsApi.balanceSheetExcel({
        from,
        to,
        net_only: netOnly,
        closing_only: closingOnly,
      });
      await shareExcel(
        buffer,
        `Balance Sheet ${readableDate(from, true)} to ${readableDate(to, true)}.xlsx`
      );
    } catch {
      setNotice(t.common.excelDownloadError);
    } finally {
      setExporting(false);
    }
  };

  const html = useMemo(
    () =>
      showPdf && reportData && organization
        ? balanceSheetHtml({
            reportData,
            organization,
            printedBy: user?.name,
            netOnly,
            closingOnly,
          })
        : null,
    [showPdf, reportData, organization, user?.name, netOnly, closingOnly]
  );

  return (
    <ReportModal closeLabel={t.common.close} onClose={onClose}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={[styles.title, { color: palette.textPrimary }]}>{t.balanceSheet.title}</Text>

        <DateTimeInput
          label={t.common.from}
          value={fromValue || null}
          minDate={organization?.recording_start_date}
          error={errors.from?.message}
          onChange={(value) =>
            setValue('from', value ?? '', { shouldValidate: true, shouldDirty: true })
          }
        />
        <DateTimeInput
          label={t.common.to}
          value={toValue || null}
          minDate={organization?.recording_start_date}
          error={errors.to?.message}
          onChange={(value) =>
            setValue('to', value ?? '', { shouldValidate: true, shouldDirty: true })
          }
        />

        <PeriodSwitches
          netOnly={netOnly}
          closingOnly={closingOnly}
          onNetOnlyChange={setNetOnly}
          onClosingOnlyChange={setClosingOnly}
        />

        <ReportActions
          actionLabel={t.common.filter}
          loading={reportQuery.isFetching}
          onAction={() => void onFilter()}
          onExcel={reportData ? () => void exportExcel() : undefined}
          exportingExcel={exporting}
          onPdf={reportData ? () => setShowPdf(true) : undefined}
        />

        {reportQuery.isFetching ? (
          <ProgressBar indeterminate style={styles.progress} />
        ) : reportQuery.isError ? (
          <ReportNotice severity="error" message={extras.loadFailed} />
        ) : reportData ? (
          <BalanceSheetOnScreen
            key={JSON.stringify(applied)}
            reportData={reportData}
            netOnly={netOnly}
            closingOnly={closingOnly}
          />
        ) : null}
      </ScrollView>

      {showPdf && reportData ? (
        <DocumentViewer
          title={t.balanceSheet.title}
          fileName={`Balance Sheet ${readableDate(
            reportData.filters?.from ?? undefined,
            true
          )} to ${readableDate(reportData.filters?.to ?? undefined, true)}`}
          html={html}
          printSize={periodPrintSize(closingOnly)}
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
  content: { padding: 16, gap: 8 },
  title: { fontFamily: fonts.bold, fontSize: 20, textAlign: 'center', marginBottom: 4 },
  progress: { marginTop: 8 },
});
