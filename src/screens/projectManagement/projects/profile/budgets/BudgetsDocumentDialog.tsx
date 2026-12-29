import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Appbar, Switch, Text } from 'react-native-paper';
import type { BudgetDetails } from '../../../../../api/modules/accounts/budgets/services';
import type { Organization } from '../../../../../auth/types';
import FullScreenDialog from '../../../../../components/common/FullScreenDialog';
import DocumentViewer from '../../../../../components/documents/DocumentViewer';
import { dictionary } from '../../../../../i18n';
import { shareExcel } from '../../../../../lib/files/share';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { useProjectTasks } from './budgetQueries';
import { budgetsHtml } from './preview/budgetsHtml';
import BudgetsOnscreen from './preview/BudgetsOnscreen';
import type { GroupingMode } from './preview/budgetPreviewUtils';

const t = dictionary.accountsExtra.budgets;
const docs = dictionary.processApproval.form.documents;

type Props = {
  onClose: () => void;
  budgetDetails: BudgetDetails;
  baseCurrency?: { code: string };
  organization: Organization;
  // The budgeted-items drill-down: always detailed, without the summary or the export buttons.
  forceWithDetails?: boolean;
  // Web reads the project from useProjectProfile(), which is empty outside a project. Accounts >
  // Budgets passes nothing (no tasks, like web there); the project's Budgets tab passes the
  // project's id so "Group By Task" gets the timeline tasks.
  projectId?: number;
};

// Port of the BudgetsDocumentDialog function in live-repo projectManagement/projects/profile/
// budgets/BudgetsAccordionDetails.jsx: the budget document on screen with the Detailed and
// Group By Task switches; Excel shares the workbook and PDF opens the PDF layout to share.
export default function BudgetsDocumentDialog({
  onClose,
  budgetDetails,
  baseCurrency,
  organization,
  forceWithDetails = false,
  projectId,
}: Props) {
  const { palette } = useAppTheme();
  // Web also forces withDetails on through an effect; the prop never changes while mounted here.
  const [withDetailsChoice, setWithDetailsChoice] = useState(forceWithDetails);
  const withDetails = forceWithDetails || withDetailsChoice;
  const [groupingMode, setGroupingMode] = useState<GroupingMode>('default');
  const [isExporting, setIsExporting] = useState(false);
  const [showPdf, setShowPdf] = useState(false);
  const [notice, setNotice] = useState('');
  const { tasks: allTasks, isFetching: isTimelineActivitiesFetching } = useProjectTasks(projectId);

  const effectiveGrouping: GroupingMode = withDetails ? groupingMode : 'default';
  const title = budgetDetails?.name || t.preview.unnamedBudget;

  // ---- Handlers ----
  const handleDetailsChange = (checked: boolean) => {
    if (forceWithDetails) return;
    setWithDetailsChoice(checked);
    if (!checked) setGroupingMode('default');
  };

  const handleExcelExport = async () => {
    // The payload web posts to /api/exports/excel/budgetDetails.
    const exportedData = {
      allTasks,
      budgetDetails,
      baseCurrency,
      withDetails,
      grouping_mode: effectiveGrouping,
      organization,
    };
    setIsExporting(true);
    try {
      // exceljs is large: load the exporter only when it is needed.
      const { exportBudgetItemsDetailsExcel } =
        await import('../../../../../lib/excel/exporters/budgetDetails');
      const buffer = await exportBudgetItemsDetailsExcel(exportedData);
      await shareExcel(buffer, `${budgetDetails?.name || 'budget'}-details.xlsx`);
    } catch {
      setNotice(docs.exportFailed);
    } finally {
      setIsExporting(false);
    }
  };

  const switchRow = (label: string, value: boolean, onChange: (checked: boolean) => void) => (
    <View style={styles.switchRow}>
      <Text style={[styles.switchLabel, { color: palette.textPrimary }]}>{label}</Text>
      <Switch value={value} onValueChange={onChange} accessibilityLabel={label} />
    </View>
  );

  return (
    <FullScreenDialog
      title={title}
      closeLabel={t.common.close}
      onDismiss={onClose}
      loading={isTimelineActivitiesFetching}
      notice={notice}
      onNoticeDismiss={() => setNotice('')}
      actions={
        !forceWithDetails ? (
          <>
            <Appbar.Action
              icon="microsoft-excel"
              accessibilityLabel={docs.excel}
              disabled={isExporting}
              onPress={() => void handleExcelExport()}
            />
            <Appbar.Action
              icon="file-pdf-box"
              accessibilityLabel={docs.pdf}
              onPress={() => setShowPdf(true)}
            />
          </>
        ) : null
      }
      header={
        <View style={[styles.controls, { borderColor: palette.divider }]}>
          {!forceWithDetails
            ? switchRow(t.details.detailed, withDetails, handleDetailsChange)
            : null}
          {withDetails
            ? switchRow(t.details.groupByTask, groupingMode === 'task', (checked) =>
                setGroupingMode(checked ? 'task' : 'default')
              )
            : null}
        </View>
      }
    >
      <BudgetsOnscreen
        allTasks={allTasks}
        organization={organization}
        budgetDetails={budgetDetails}
        baseCurrency={baseCurrency}
        withDetails={withDetails}
        groupingMode={effectiveGrouping}
        hideSummary={forceWithDetails}
      />

      {showPdf ? (
        <DocumentViewer
          title={title}
          fileName="Budgets"
          html={budgetsHtml({
            allTasks,
            budgetDetails,
            baseCurrency,
            withDetails,
            groupingMode: effectiveGrouping,
            organization,
            labels: t.preview,
          })}
          onDismiss={() => setShowPdf(false)}
        />
      ) : null}
    </FullScreenDialog>
  );
}

const styles = StyleSheet.create({
  controls: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  switchLabel: { fontFamily: fonts.medium },
});
