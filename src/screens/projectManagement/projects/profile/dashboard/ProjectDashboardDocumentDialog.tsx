// Port of DashboardDocumentDialog in live-repo projectManagement/projects/profile/dashboard/
// ProjectDashboard.jsx: the creditors / debtors summary or the inventory value summary, on screen,
// as a PDF (ProjectLiabilitiesPDF / ProjectInventoryValuePDF) and as an Excel file. The inventory
// document opens on its trend chart, whose interval the user picks.
import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Appbar, Button, Chip } from 'react-native-paper';
import type { Interval } from '../../../../../api/modules/dashboard/services';
import type { Project } from '../../../../../api/modules/projectManagement/types';
import { useAuth } from '../../../../../auth/AuthProvider';
import FullScreenDialog from '../../../../../components/common/FullScreenDialog';
import DocumentViewer from '../../../../../components/documents/DocumentViewer';
import { dictionary } from '../../../../../i18n';
import { shareExcel } from '../../../../../lib/files/share';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { SelectMenu } from '../../../../dashboard/ui';
import ProjectInventoryValueTrend from './ProjectInventoryValueTrend';
import type { InventoryDocument } from './ProjectInventoryValueCard';
import type { LiabilitiesDocument } from './ProjectLiabilitiesCard';
import ProjectSummaryOnScreen from './ProjectSummaryOnScreen';
import { projectInventoryValueHtml, projectLiabilitiesHtml } from './projectSummaryHtml';
import { useProjectInventoryValue } from './useProjectInventoryValue';

const t = dictionary.projectManagement.dashboard;
const common = dictionary.posExtra.reports.common;

export type DashboardDocument =
  ({ type: 'liabilities' } & LiabilitiesDocument) | ({ type: 'inventory' } & InventoryDocument);

// The inventory document has a trend and an on-screen view; the liabilities one is on screen only.
type DocumentView = 'trend' | 'onscreen';

type Props = {
  document: DashboardDocument;
  // From useProjectProfile() in the tab: this dialog renders in a Portal.
  project: Project;
  currencyCode?: string;
  onClose: () => void;
};

export default function ProjectDashboardDocumentDialog({
  document,
  project,
  currencyCode,
  onClose,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  const isInventoryDocument = document.type === 'inventory';
  const { rows, total } = document;

  const title =
    document.type === 'liabilities'
      ? document.kind === 'creditors'
        ? t.projectCreditorsSummary
        : t.projectDebtorsSummary
      : t.projectInventoryValueSummary;
  const fileName = `${title} ${project.name || t.project}`;

  // ===== Views =====
  const [view, setView] = useState<DocumentView>(isInventoryDocument ? 'trend' : 'onscreen');
  const [range, setRange] = useState<Interval>('day');

  // ===== Trend query (inventory only) =====
  const trendQuery = useProjectInventoryValue(project, range, isInventoryDocument);

  // ===== Excel (built on the device) =====
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState('');

  const exportExcel = async () => {
    setExporting(true);
    try {
      const stamp = dayjs().format('DD MMM YYYY, HH:mm');
      // exceljs is large: load the exporter only when it is needed.
      if (document.type === 'liabilities') {
        const { exportProjectLiabilitiesExcel } =
          await import('../../../../../lib/excel/exporters/projectLiabilitiesReport');
        const buffer = await exportProjectLiabilitiesExcel({
          organization,
          project,
          currencyCode,
          rows,
          total,
          activeTab: document.kind === 'creditors' ? 0 : 1,
        });
        const name =
          document.kind === 'creditors' ? 'project-creditors-report' : 'project-debtors-report';
        await shareExcel(buffer, `${name}_${stamp}.xlsx`);
      } else {
        const { exportProjectInventoryValuesReportExcel } =
          await import('../../../../../lib/excel/exporters/projectInventoryValuesReport');
        const buffer = await exportProjectInventoryValuesReportExcel({
          organization,
          project,
          currencyCode,
          rows,
          total,
        });
        await shareExcel(buffer, `project-inventory-value-report_${stamp}.xlsx`);
      }
    } catch {
      // Web only logs the failure.
      setNotice(common.exportFailed);
    } finally {
      setExporting(false);
    }
  };

  // ===== PDF =====
  const [showPdf, setShowPdf] = useState(false);
  const html = useMemo(() => {
    if (!showPdf || !organization) return null;
    const summary = { organization, project, currencyCode, rows, total };
    return document.type === 'liabilities'
      ? projectLiabilitiesHtml({ ...summary, kind: document.kind })
      : projectInventoryValueHtml(summary);
  }, [showPdf, organization, project, currencyCode, rows, total, document]);

  return (
    <>
      <FullScreenDialog
        title={title}
        closeLabel={t.close}
        onDismiss={onClose}
        notice={notice}
        onNoticeDismiss={() => setNotice('')}
        actions={
          <>
            {exporting ? (
              <ActivityIndicator style={styles.exporting} />
            ) : (
              <Appbar.Action
                icon="microsoft-excel"
                accessibilityLabel={dictionary.tooltips.exportExcel}
                onPress={() => void exportExcel()}
              />
            )}
            <Appbar.Action
              icon="file-pdf-box"
              accessibilityLabel={dictionary.tooltips.togglePdfPreview}
              onPress={() => setShowPdf(true)}
            />
          </>
        }
        header={
          isInventoryDocument ? (
            <View style={[styles.header, { borderColor: palette.divider }]}>
              <View style={styles.chips}>
                {(['trend', 'onscreen'] as const).map((option) => {
                  const selected = view === option;
                  return (
                    <Chip
                      key={option}
                      selected={selected}
                      showSelectedCheck={false}
                      accessibilityRole="tab"
                      accessibilityState={{ selected }}
                      onPress={() => setView(option)}
                      style={selected ? { backgroundColor: palette.primary } : null}
                      textStyle={selected ? { color: palette.primaryContrast } : null}
                    >
                      {option === 'trend' ? t.trend : t.onScreen}
                    </Chip>
                  );
                })}
              </View>
              {/* Web: the interval of the trend (a Select "Interval" on phones). */}
              {view === 'trend' ? (
                <SelectMenu
                  label={t.interval}
                  value={range}
                  onChange={setRange}
                  options={[
                    ['day', t.daily],
                    ['week', t.weekly],
                    ['month', t.monthly],
                    ['year', t.yearly],
                  ]}
                />
              ) : null}
            </View>
          ) : null
        }
        footer={
          <Button mode="outlined" compact onPress={onClose}>
            {t.close}
          </Button>
        }
      >
        {view === 'trend' ? (
          trendQuery.isLoading ? (
            <ActivityIndicator style={styles.loading} />
          ) : (
            <ProjectInventoryValueTrend data={trendQuery.data ?? []} />
          )
        ) : (
          <ProjectSummaryOnScreen
            rows={rows}
            total={total}
            currencyCode={currencyCode}
            emptyMessage={isInventoryDocument ? t.noInventoryValuesNow : t.noLiabilitiesFound}
            totalLabel={isInventoryDocument ? t.totalValue : t.total}
          />
        )}
      </FullScreenDialog>

      {showPdf ? (
        <DocumentViewer
          title={title}
          fileName={fileName}
          html={html}
          onDismiss={() => setShowPdf(false)}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  exporting: { marginHorizontal: 14 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  chips: { flexDirection: 'row', gap: 8 },
  loading: { paddingVertical: 48 },
});
