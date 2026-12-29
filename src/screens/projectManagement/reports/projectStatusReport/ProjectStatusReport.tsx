// Port of live-repo projectManagement/projectStatusReport/ProjectStatusReport.tsx: every
// project's contract value, site progress, time elapsed, revenue (progressive, billed, unbilled),
// payments (received, certified pending) and outstanding liabilities as at a date and time, with
// the PDF (ProjectStatusReportPDF) and the Excel export. Opened from the Project Management
// reports page and from the dashboard's Quick Reports tile; both wrap it in a full-screen dialog
// with a Close button, which this component brings itself.
import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { IconButton, Portal, ProgressBar, Snackbar, Text } from 'react-native-paper';
import { projectReportsApi } from '../../../../api/modules/projectManagement/reports/services';
import type {
  ProjectStatusReport as ProjectStatusReportData,
  ProjectStatusReportRow,
} from '../../../../api/modules/projectManagement/types';
import { useAuth } from '../../../../auth/AuthProvider';
import DocumentViewer from '../../../../components/documents/DocumentViewer';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import { dictionary } from '../../../../i18n';
import { shareExcel } from '../../../../lib/files/share';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';
import { LANDSCAPE_PRINT_SIZE } from '../../../pos/reports/shared/posReportHtml';
import ReportModal from '../../../pos/reports/shared/ReportModal';
import { projectKeys } from '../../projectQueries';
import ProjectStatusReportOnScreen from './ProjectStatusReportOnScreen';
import { projectStatusReportHtml } from './projectStatusReportHtml';

const t = dictionary.projectManagement.core.projectStatusReport;
const common = dictionary.posExtra.reports.common;

type Totals = NonNullable<ProjectStatusReportData['totals']>;

const NO_ROWS: ProjectStatusReportRow[] = [];
const NO_TOTALS: Totals = {};

export default function ProjectStatusReport({ onClose }: { onClose: () => void }) {
  const { palette } = useAppTheme();
  const { authOrganization, authUser } = useAuth();
  const organization = authOrganization?.organization;

  // ===== Filter: as at (default now); a new date reloads the report =====
  const [asAt, setAsAt] = useState(() => dayjs().toISOString());

  // ===== Report query =====
  const reportQuery = useQuery({
    queryKey: projectKeys.reports.projectStatus(organization?.id, asAt),
    queryFn: () => projectReportsApi.projectStatus({ as_at: asAt }),
  });
  const rows = reportQuery.data?.data ?? NO_ROWS;
  const totals = reportQuery.data?.totals ?? NO_TOTALS;
  // Web prefers the backend's message.
  const loadError =
    (reportQuery.error as { response?: { data?: { message?: string } } } | null)?.response?.data
      ?.message || t.loadFailed;

  const fileName = `${t.title} ${readableDate(asAt, true)}`;

  // ===== Excel (built on the device) =====
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState('');

  const exportExcel = async () => {
    setExporting(true);
    try {
      // exceljs is large: load the exporter only when it is needed.
      const { exportProjectStatusReportExcel } =
        await import('../../../../lib/excel/exporters/projectStatusReport');
      const buffer = await exportProjectStatusReportExcel({
        authOrganization,
        rows,
        totals,
        asAt,
      });
      await shareExcel(buffer, `${fileName}.xlsx`);
    } catch {
      // Web does not report the failure.
      setNotice(common.exportFailed);
    } finally {
      setExporting(false);
    }
  };

  // ===== PDF =====
  const [showPdf, setShowPdf] = useState(false);
  const html = useMemo(
    () =>
      showPdf && organization
        ? projectStatusReportHtml({
            organization,
            printedBy: authUser?.user?.name,
            rows,
            totals,
            asAt,
          })
        : null,
    [showPdf, organization, authUser?.user?.name, rows, totals, asAt]
  );

  return (
    <ReportModal closeLabel={dictionary.projectManagement.dashboard.close} onClose={onClose}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {/* Web DialogTitle: the centred title, with a close icon below lg (phones). */}
        <View style={styles.header}>
          <Text accessibilityRole="header" style={[styles.title, { color: palette.textPrimary }]}>
            {t.title}
          </Text>
          <IconButton
            icon="close-circle-outline"
            iconColor={palette.primary}
            size={20}
            accessibilityLabel={dictionary.tooltips.close}
            onPress={onClose}
            style={styles.closeIcon}
          />
        </View>

        <DateTimeInput
          label={t.asAt}
          value={asAt}
          onChange={(value) => setAsAt(value ?? dayjs().toISOString())}
        />

        {/* Web FileExportGrid: shown once the report has rows. */}
        {rows.length > 0 ? (
          <View style={styles.actions}>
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

        {reportQuery.isFetching ? (
          <ProgressBar indeterminate style={styles.progress} />
        ) : reportQuery.isError ? (
          <Text style={[styles.message, { color: palette.error }]}>{loadError}</Text>
        ) : rows.length > 0 ? (
          <ProjectStatusReportOnScreen rows={rows} totals={totals} />
        ) : (
          <Text style={[styles.message, { color: palette.textSecondary }]}>{t.noProjects}</Text>
        )}
      </ScrollView>

      {showPdf && rows.length > 0 ? (
        <DocumentViewer
          title={t.title}
          fileName={fileName}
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
  content: { padding: 16, gap: 8 },
  header: { justifyContent: 'center', marginBottom: 4 },
  // Room for the close icon on the right, so a long title stays centred.
  title: { fontFamily: fonts.bold, fontSize: 20, textAlign: 'center', paddingHorizontal: 40 },
  closeIcon: { position: 'absolute', right: -8, top: -8, margin: 0 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 4 },
  progress: { marginTop: 8 },
  message: { textAlign: 'center', paddingVertical: 24 },
});
