import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, IconButton } from 'react-native-paper';
import { dictionary } from '../../i18n';

// The action row under a report's filters: web FileExportGrid (Excel export / PDF toggle) next
// to the Filter or Generate button. Shared by the POS, accounts, procurement, Bio Production and
// Fuel Stations reports.
export default function ReportActions({
  actionLabel,
  loading,
  onAction,
  onExcel,
  exportingExcel = false,
  onPdf,
  pdfActive = false,
}: {
  actionLabel: string;
  loading: boolean;
  onAction: () => void;
  // Omitted while web hides the export buttons.
  onExcel?: () => void;
  exportingExcel?: boolean;
  onPdf?: () => void;
  pdfActive?: boolean;
}) {
  return (
    <View style={styles.row}>
      {onExcel ? (
        <IconButton
          icon="microsoft-excel"
          mode="outlined"
          loading={exportingExcel}
          disabled={exportingExcel}
          accessibilityLabel={dictionary.tooltips.exportExcel}
          onPress={onExcel}
        />
      ) : null}
      {onPdf ? (
        <IconButton
          icon="file-pdf-box"
          mode={pdfActive ? 'contained' : 'outlined'}
          accessibilityLabel={dictionary.tooltips.togglePdfPreview}
          onPress={onPdf}
        />
      ) : null}
      <Button mode="contained" loading={loading} disabled={loading} onPress={onAction}>
        {actionLabel}
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
    gap: 4,
    marginTop: 8,
  },
});
