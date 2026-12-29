import { useQuery } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { StyleSheet } from 'react-native';
import { Appbar, Button, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../../../api/client';
import { ledgersApi } from '../../../../../api/modules/accounts/ledgers/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import FullScreenDialog from '../../../../../components/common/FullScreenDialog';
import DocumentViewer from '../../../../../components/documents/DocumentViewer';
import { dictionary, format } from '../../../../../i18n';
import { shareExcel } from '../../../../../lib/files/share';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import LedgerStatementOnScreen from '../../../../accounts/ledgers/list/ledgerStatement/LedgerStatementOnScreen';
import { readableDate } from '../../../../dashboard/format';
import { projectLiabilityDocumentHtml } from './projectLiabilityDocumentHtml';

const x = dictionary.accountsExtra.otherReports.liability;
const common = dictionary.posExtra.reports.common;

// Web's liabilitiesPaylod (DebtorCreditorOnScreen builds it): the ledger statement request for
// one ledger, plus the name and the side the document shows.
export type LiabilitiesPayload = {
  from: string;
  to: string;
  cost_center_ids: number[];
  with_item_description: boolean;
  ledger_id: number;
  liabilityName?: string;
  increasesWith?: 'DR' | 'CR';
};

export type ProjectLiabilityDocumentDialogProps = {
  liabilitiesPayload: LiabilitiesPayload;
  onClose: () => void;
};

// Port of live-repo projectManagement/projects/profile/dashboard/ProjectLiabilityDocumentDialog.jsx:
// one debtor's or creditor's ledger statement on screen, with its PDF (ProjectLiabilityDocumentPDF)
// and the ledger statement Excel file. Web goes full screen below md, which is every phone.
export default function ProjectLiabilityDocumentDialog({
  liabilitiesPayload,
  onClose,
}: ProjectLiabilityDocumentDialogProps) {
  const { palette } = useAppTheme();
  const { authOrganization, authUser } = useAuth();
  const organization = authOrganization?.organization;
  const { liabilityName, increasesWith } = liabilitiesPayload;

  const title = format(x.liabilityStatement, { name: liabilityName ?? x.liability });

  // ===== Statement query =====
  // WEB-QUIRK: the whole payload is sent as query parameters, liabilityName and increasesWith
  // included.
  const statementQuery = useQuery({
    queryKey: ['accounts', organization?.id, 'ledgerStatement', liabilitiesPayload],
    queryFn: () => ledgersApi.statement(liabilitiesPayload),
    enabled: Boolean(liabilitiesPayload.ledger_id),
  });
  const transactions = statementQuery.data;

  // ===== Excel (the ledger statement export, built on the device) =====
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
        ledgerName: liabilityName,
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
      setNotice(common.exportFailed);
    } finally {
      setExporting(false);
    }
  };

  // ===== PDF =====
  const [showPdf, setShowPdf] = useState(false);
  const html = useMemo(
    () =>
      showPdf && transactions && organization
        ? projectLiabilityDocumentHtml({
            transactionsData: transactions,
            organization,
            printedBy: authUser?.user?.name,
            ledgerName: liabilityName,
            increasesWith,
          })
        : null,
    [showPdf, transactions, organization, authUser?.user?.name, liabilityName, increasesWith]
  );

  return (
    <>
      <FullScreenDialog
        title={title}
        closeLabel={x.close}
        onDismiss={onClose}
        loading={statementQuery.isLoading}
        notice={notice}
        onNoticeDismiss={() => setNotice('')}
        actions={
          transactions ? (
            <>
              <Appbar.Action
                icon="microsoft-excel"
                accessibilityLabel={dictionary.tooltips.exportExcel}
                disabled={exporting}
                onPress={() => void exportExcel()}
              />
              <Appbar.Action
                icon="file-pdf-box"
                accessibilityLabel={dictionary.tooltips.togglePdfPreview}
                onPress={() => setShowPdf(true)}
              />
            </>
          ) : null
        }
        footer={
          <Button mode="outlined" compact onPress={onClose}>
            {x.close}
          </Button>
        }
      >
        {transactions ? (
          <LedgerStatementOnScreen transactionsData={transactions} increasesWith={increasesWith} />
        ) : statementQuery.isError ? (
          // Deliberate deviation: web has nothing to show when the statement fails to load.
          <Text style={[styles.error, { color: palette.error }]}>
            {getErrorMessage(statementQuery.error, x.loadFailed)}
          </Text>
        ) : null}
      </FullScreenDialog>

      {showPdf && transactions ? (
        <DocumentViewer
          title={format(x.statementTitle, {
            name: liabilityName ?? '',
            from: readableDate(transactions.filters?.from),
            to: readableDate(transactions.filters?.to),
          })}
          fileName={x.liabilityReport}
          html={html}
          onDismiss={() => setShowPdf(false)}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  error: { textAlign: 'center', marginTop: 16 },
});
