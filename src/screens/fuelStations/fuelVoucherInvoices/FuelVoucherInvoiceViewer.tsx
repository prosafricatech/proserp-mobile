import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { IconButton, Switch, Text } from 'react-native-paper';
import type { FuelVoucherInvoice } from '../../../api/modules/fuelStations/fuelVoucherInvoices/services';
import { useAuth } from '../../../auth/AuthProvider';
import DocumentViewer from '../../../components/documents/DocumentViewer';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { LANDSCAPE_PRINT_SIZE } from '../../pos/reports/shared/posReportHtml';
import FuelVoucherInvoicePaymentsPanel from './FuelVoucherInvoicePaymentsPanel';
import { fuelVoucherInvoiceHtml } from './fuelVoucherInvoiceHtml';

const t = dictionary.accountsExtra.billsInvoices.fuelVoucherInvoices;
const tips = dictionary.tooltips;

type Props = {
  // Null while the invoice is still loading (the viewer shows its spinner).
  invoice: FuelVoucherInvoice | null | undefined;
  // Off: lines of the same product and price are grouped. On: every voucher is listed.
  detailed: boolean;
  onDetailedChange: (detailed: boolean) => void;
  onDismiss: () => void;
  // The raise dialog's back arrow (web ArrowBack), returning to the new-invoice form.
  onBack?: () => void;
};

// A Fuel Voucher invoice as web shows it in FuelVoucherInvoiceDetailsDialog and after raising
// one in FuelVoucherInvoices: the Detailed switch, the payments panel, then the PDF (Summary in
// portrait, Detailed in landscape).
export default function FuelVoucherInvoiceViewer({
  invoice,
  detailed,
  onDetailedChange,
  onDismiss,
  onBack,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;

  const html = useMemo(
    () =>
      invoice && organization ? fuelVoucherInvoiceHtml(invoice, organization, !detailed) : null,
    [invoice, organization, detailed]
  );
  const invoiceNo = invoice?.invoice_no ?? '';

  return (
    <DocumentViewer
      title={invoiceNo}
      fileName={`Invoice ${invoiceNo.replace('/', '-')}${detailed ? ' Detailed' : ' Summary'}`}
      html={html}
      printSize={detailed ? LANDSCAPE_PRINT_SIZE : undefined}
      onDismiss={onDismiss}
      toolbar={
        invoice ? (
          <View style={[styles.toolbar, { borderColor: palette.divider }]}>
            <View style={styles.switchRow}>
              {onBack ? (
                <IconButton
                  icon="arrow-left"
                  iconColor={palette.primary}
                  accessibilityLabel={tips.back}
                  onPress={onBack}
                  style={styles.back}
                />
              ) : null}
              <Text style={{ color: palette.textPrimary }}>{t.detailed}</Text>
              <Switch
                value={detailed}
                onValueChange={onDetailedChange}
                accessibilityLabel={t.detailed}
              />
            </View>
            <ScrollView style={styles.panel} nestedScrollEnabled>
              <FuelVoucherInvoicePaymentsPanel invoice={invoice} />
            </ScrollView>
          </View>
        ) : null
      }
    />
  );
}

const styles = StyleSheet.create({
  toolbar: { paddingHorizontal: 12, paddingBottom: 8, borderBottomWidth: 1 },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  back: { position: 'absolute', left: 0 },
  // The receipts list scrolls on its own so the document keeps most of the screen.
  panel: { maxHeight: 220 },
});
