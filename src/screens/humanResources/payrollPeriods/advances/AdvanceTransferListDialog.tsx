// Port of live-repo payrollPeriods/advances/AdvanceTransferListDialog.tsx.
import React, { useMemo } from 'react';
import { payrollPeriodsApi } from '../../../../api/modules/humanResources/payrollPeriods/services';
import { useAuth } from '../../../../auth/AuthProvider';
import { dictionary } from '../../../../i18n';
import DocumentViewer from '../../../../components/documents/DocumentViewer';
import { advanceSheetPeriodLabel, advanceTransferHtml } from './advanceTransferHtml';
import type { AdvanceSheetType } from './AdvanceSheetType';

type Props = {
  advanceSheet: AdvanceSheetType;
  payrollPeriodId: number;
  open: boolean;
  setOpen: (value: boolean) => void;
};

// Mobile: web toggles between an on-screen MUI table and the react-pdf preview; both show the
// same sheet, so mobile renders the document once (WebView) with PDF and Excel share buttons.
// The Excel file is still built by the backend (transfer-sheet-excel), like web.
export default function AdvanceTransferListDialog({
  advanceSheet,
  payrollPeriodId,
  open,
  setOpen,
}: Props) {
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  const payrollPeriod = advanceSheetPeriodLabel(advanceSheet);

  const html = useMemo(
    () => (organization ? advanceTransferHtml(organization, advanceSheet) : null),
    [organization, advanceSheet]
  );

  if (!open) return null;

  return (
    <DocumentViewer
      title={dictionary.hr.payrollPeriods.advances.transfer.title}
      // Mobile: one share name for both exports (web: PDF "Advance-Transfer-Sheet", Excel
      // "Advance Transfer Sheet-{period}.xlsx").
      fileName={`Advance Transfer Sheet-${payrollPeriod}`}
      html={html}
      onDismiss={() => setOpen(false)}
      excel={async () =>
        (await payrollPeriodsApi.advanceTransferSheetExcel(payrollPeriodId)).buffer
      }
    />
  );
}
