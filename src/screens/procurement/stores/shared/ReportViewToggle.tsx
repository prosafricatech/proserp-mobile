import React from 'react';
import { SegmentedButtons } from 'react-native-paper';
import { dictionary } from '../../../../i18n';

export type ReportView = 'screen' | 'pdf';

// Web's On-Screen / PDF tabs of the store reports (shown below the lg breakpoint, so on every
// phone). PDF opens the document viewer.
export default function ReportViewToggle({
  value,
  onChange,
}: {
  value: ReportView;
  onChange: (value: ReportView) => void;
}) {
  return (
    <SegmentedButtons
      value={value}
      onValueChange={(next) => onChange(next as ReportView)}
      buttons={[
        {
          value: 'screen',
          icon: 'monitor',
          label: dictionary.procurement.reports.storeReports.stockMovementReport.onScreen,
        },
        {
          value: 'pdf',
          icon: 'file-pdf-box',
          label: dictionary.procurementExtra.stores.reports.pdf,
        },
      ]}
    />
  );
}
