import { yupResolver } from '@hookform/resolvers/yup';
import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import { useForm, useWatch, type Resolver } from 'react-hook-form';
import { ScrollView, StyleSheet, View } from 'react-native';
import { ProgressBar, Switch, Text } from 'react-native-paper';
import * as yup from 'yup';
import type {
  ZReportData,
  ZReportParams,
} from '../../../../api/modules/accounts/financialReports/otherReportsTypes';
import { financialReportsApi } from '../../../../api/modules/accounts/financialReports/services';
import { useAuth } from '../../../../auth/AuthProvider';
import DocumentViewer from '../../../../components/documents/DocumentViewer';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';
import { THERMAL_PAGE } from '../../../pos/counter/saleHtml';
import ReportActions from '../../../../components/common/ReportActions';
import ReportModal from '../../../pos/reports/shared/ReportModal';
import ReportNotice from '../../../pos/reports/shared/ReportNotice';
import { zReportHtml } from './zReportHtml';

const t = dictionary.accounts.reports;
const x = dictionary.accountsExtra.otherReports.zReport;
const loadFailed = dictionary.posExtra.reports.common.loadFailed;

const schema = yup.object({
  from: yup.string().required(t.common.startDateRequired).typeError(t.common.startDateRequired),
});

export type Props = { onClose: () => void };

// Port of live-repo accounts/reports/zReport/ZReport.jsx: the TRA Z report for a period. Web has
// no on-screen version, only the document (ZReportPDF) on an A4 or an 80mm thermal page. On a
// phone web offers the PDF as a download link; mobile opens the document viewer (PDF share)
// once the report has loaded, with the same A4 / 80mm switch. The reports hub (S7) shows this
// report only when organization.tra_serial_number is set.
export default function ZReport({ onClose }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  const [thermalPrinter, setThermalPrinter] = useState(false);

  // ===== Filters (web useForm) =====
  const {
    control,
    setValue,
    handleSubmit,
    formState: { errors },
  } = useForm<ZReportParams>({
    resolver: yupResolver(schema) as unknown as Resolver<ZReportParams>,
    defaultValues: {
      from: dayjs().startOf('day').toISOString(),
      to: dayjs().toISOString(),
    },
  });
  const from = useWatch({ control, name: 'from' });
  const to = useWatch({ control, name: 'to' });
  // WEB-QUIRK: the To picker starts at the end of today, but until it is changed the report
  // runs up to the moment the report was opened (the form's default), like web.
  const [endOfToday] = useState(() => dayjs().endOf('day').toISOString());
  const [toChanged, setToChanged] = useState(false);

  // ===== Report query =====
  const [applied, setApplied] = useState<ZReportParams | null>(null);
  const reportQuery = useQuery({
    queryKey: ['accounts', organization?.id, 'reports', 'zReport', applied],
    queryFn: () => financialReportsApi.zReport<ZReportData>(applied as ZReportParams),
    enabled: !!applied,
    // Web asks the backend again on every Filter.
    staleTime: 0,
  });
  const reportData = reportQuery.data;

  // The document opens with the request and shows the report once it arrives.
  const [showDocument, setShowDocument] = useState(false);
  const onFilter = handleSubmit((values) => {
    if (applied && JSON.stringify(applied) === JSON.stringify(values)) void reportQuery.refetch();
    else setApplied(values);
    setShowDocument(true);
  });

  const html = useMemo(
    () =>
      showDocument && reportData && organization && !reportQuery.isFetching
        ? zReportHtml({ reportData, organization, thermalPrinter })
        : null,
    [showDocument, reportData, organization, reportQuery.isFetching, thermalPrinter]
  );

  // A4 / 80mm (web Switch between two labels).
  const pageSwitch = (
    <View style={styles.switchRow}>
      <Text style={{ color: palette.textPrimary }}>{x.a4}</Text>
      <Switch
        value={thermalPrinter}
        onValueChange={setThermalPrinter}
        accessibilityLabel={`${x.a4} / ${x.thermal}`}
      />
      <Text style={{ color: palette.textPrimary }}>{x.thermal}</Text>
    </View>
  );

  return (
    <ReportModal closeLabel={t.common.close} onClose={onClose}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={[styles.title, { color: palette.textPrimary }]}>{t.zReport.title}</Text>

        <DateTimeInput
          label={t.common.from}
          value={from || null}
          minDate={organization?.recording_start_date}
          error={errors.from?.message}
          onChange={(value) =>
            setValue('from', value ?? '', { shouldValidate: true, shouldDirty: true })
          }
        />
        <DateTimeInput
          label={t.common.to}
          value={toChanged ? to || null : endOfToday}
          minDate={organization?.recording_start_date}
          onChange={(value) => {
            setToChanged(true);
            setValue('to', value ?? '', { shouldValidate: true, shouldDirty: true });
          }}
        />

        <ReportActions
          actionLabel={t.common.filter}
          loading={reportQuery.isFetching}
          onAction={() => void onFilter()}
          onPdf={reportData ? () => setShowDocument(true) : undefined}
        />
        {pageSwitch}

        {reportQuery.isFetching ? (
          <ProgressBar indeterminate style={styles.progress} />
        ) : reportQuery.isError ? (
          // Deliberate deviation: web leaves its loading skeleton on screen when the request fails.
          <ReportNotice severity="error" message={loadFailed} />
        ) : null}
      </ScrollView>

      {showDocument && !reportQuery.isError ? (
        <DocumentViewer
          title={t.zReport.title}
          fileName={`Z Report ${readableDate(reportData?.filters?.from)}-${readableDate(
            reportData?.filters?.to
          )}`}
          html={html}
          printSize={thermalPrinter ? THERMAL_PAGE : undefined}
          onDismiss={() => setShowDocument(false)}
          toolbar={
            <View style={[styles.toolbar, { borderColor: palette.divider }]}>{pageSwitch}</View>
          }
        />
      ) : null}
    </ReportModal>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 8 },
  title: { fontFamily: fonts.bold, fontSize: 20, textAlign: 'center', marginBottom: 4 },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  toolbar: { paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: 1 },
  progress: { marginTop: 8 },
});
