import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Appbar, Button, SegmentedButtons, Switch, Text } from 'react-native-paper';
import type { Organization } from '../../../../auth/types';
import FullScreenDialog from '../../../../components/common/FullScreenDialog';
import { ErrorState } from '../../../../components/common/ScreenState';
import DocumentViewer from '../../../../components/documents/DocumentViewer';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import SalePreviewOnscreen from '../../onScreenPreviews/SalePreviewOnscreen';
import { useSaleDetails, useSaleReceipts } from '../counterQueries';
import { saleHtml, THERMAL_PAGE } from '../saleHtml';

const t = dictionary.posExtra.counter.document;

type Props = {
  saleId: number;
  saleNo: string;
  organization: Organization;
  onClose: () => void;
};

// Port of DocumentDialogContent in live-repo pos/counter/salesListItem/
// CounterSalesListItemAction.tsx: the sale on screen first, with the Order Statement switch;
// the PDF button (web FileExportGrid exportPdf) opens SalePDF in the document viewer with
// the A4 / 80mm switch and its share button.
export default function SaleDocumentDialog({ saleId, saleNo, organization, onClose }: Props) {
  const { palette } = useAppTheme();
  const saleQuery = useSaleDetails(saleId);
  // Web shows only a spinner while the sale is (re)fetched.
  const sale = saleQuery.isFetching ? undefined : saleQuery.data;
  const [thermalPrinter, setThermalPrinter] = useState(false);
  const [showPdf, setShowPdf] = useState(false);
  const [showStatement, setShowStatement] = useState(false);

  // Web only loads the receipts while the order statement is shown.
  const receiptsQuery = useSaleReceipts(saleId, showStatement);
  const saleReceipts = receiptsQuery.data;
  const isLoadingStatement = receiptsQuery.isLoading;

  const statementSwitch = (
    <View style={styles.switchRow}>
      <Text variant="bodyMedium" style={{ color: palette.textPrimary }}>
        {t.orderStatement}
      </Text>
      <Switch
        value={showStatement}
        onValueChange={setShowStatement}
        accessibilityLabel={t.orderStatement}
      />
    </View>
  );

  return (
    <FullScreenDialog
      title={sale?.saleNo ?? saleNo}
      closeLabel={t.close}
      onDismiss={onClose}
      loading={saleQuery.isFetching}
      actions={
        <Appbar.Action
          icon="file-pdf-box"
          accessibilityLabel={t.pdf}
          disabled={!sale}
          onPress={() => setShowPdf(true)}
        />
      }
      footer={
        <Button mode="outlined" onPress={onClose}>
          {t.close}
        </Button>
      }
    >
      {saleQuery.isError ? (
        <ErrorState error={saleQuery.error} onRetry={() => void saleQuery.refetch()} />
      ) : null}

      {sale ? (
        <>
          {statementSwitch}
          <SalePreviewOnscreen
            organization={organization}
            sale={sale}
            showStatement={showStatement}
            saleReceipts={saleReceipts}
            isLoadingStatement={isLoadingStatement}
          />
        </>
      ) : null}

      {showPdf && sale ? (
        <DocumentViewer
          title={sale.saleNo}
          fileName={`${sale.saleNo}_${thermalPrinter ? '80mm' : 'A4'}`}
          // The viewer waits for the statement's receipts instead of printing an empty one.
          html={
            showStatement && isLoadingStatement
              ? null
              : saleHtml(sale, organization, { thermalPrinter, showStatement, saleReceipts })
          }
          printSize={thermalPrinter ? THERMAL_PAGE : undefined}
          onDismiss={() => setShowPdf(false)}
          toolbar={
            <View style={[styles.toolbar, { borderColor: palette.divider }]}>
              {statementSwitch}
              <SegmentedButtons
                value={thermalPrinter ? 'thermal' : 'a4'}
                onValueChange={(value) => setThermalPrinter(value === 'thermal')}
                buttons={[
                  { value: 'a4', label: t.a4 },
                  { value: 'thermal', label: t.thermal },
                ]}
              />
            </View>
          }
        />
      ) : null}
    </FullScreenDialog>
  );
}

const styles = StyleSheet.create({
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
  },
  toolbar: { paddingHorizontal: 12, paddingVertical: 8, gap: 8, borderBottomWidth: 1 },
});
