// Port of the View dialog of live-repo fuelStation/shifts/SalesShiftsItemAction.jsx
// (DocumentDialog: SalesShiftOnScreen / SalesShiftPDF with the "Detailed" switch, and the
// Excel export) and of reports/shiftsSummaryReport/ShiftPreviewDialog.tsx: one shift's document,
// loaded by id (web ['showshiftDetails', { id }], read fresh on every open).
// The shifts list passes its `station` (web reads the station's teams, pumps, tanks and name):
// the Detailed switch, Excel and PDF. The shifts summary report has no station and passes none,
// as web ShiftPreviewDialog: the summary only, with the shift's own team, no pump or tank names
// and no payments received.
// The caller mounts it while open, like the other document dialogs.
//
// Web finds each payment's ledgers in the chart of accounts and counts as cash payments the
// ones paid into a ledger of group 13 (salesShiftAmounts.shiftPayments). The page waits for the
// shift, the product names and the ledgers, as web waits for its providers.
//
// Deviation: the Excel file has the shift number as its name, like the PDF (the shared document
// viewer names both files alike); web names it "Shift-{station}-{end}-{team}". The shifts summary
// report's preview also has the viewer's PDF button, which web's preview lacks.

import { useQuery } from '@tanstack/react-query';
import React, { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Switch, Text } from 'react-native-paper';
import { salesShiftsApi } from '../../../api/modules/fuelStations/salesShifts/services';
import type { FuelProduct, FuelStation } from '../../../api/modules/fuelStations/types';
import { useAuth } from '../../../auth/AuthProvider';
import FullScreenDialog from '../../../components/common/FullScreenDialog';
import { EmptyState, ErrorState } from '../../../components/common/ScreenState';
import DocumentViewer from '../../../components/documents/DocumentViewer';
import { dictionary, format } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { readableDate } from '../../dashboard/format';
import { useProductOptions } from '../../procurement/shared/useProcurementOptions';
import { fuelKeys } from '../fuelQueries';
import { isUnavailableOffline, useFuelLedgerOptions } from '../shared/fuelReferenceQueries';
import { shiftPayments, type ShiftPayment } from './salesShiftAmounts';
import { salesShiftHtml } from './salesShiftHtml';

const t = dictionary.fuelStations.shiftDocument;
const docs = dictionary.processApproval.form.documents;
const shiftLabels = dictionary.fuelStations.shifts.labels;

const NO_PAYMENTS: ShiftPayment[] = [];
const ALL_LEDGERS = {};

export type SalesShiftDocumentDialogProps = {
  shiftId: number;
  onClose: () => void;
  station?: FuelStation | null;
};

export default function SalesShiftDocumentDialog({
  shiftId,
  onClose,
  station,
}: SalesShiftDocumentDialogProps) {
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  const { palette, isDark } = useAppTheme();
  const [detailed, setDetailed] = useState(false);

  // With the station: the list's View. Without: the shifts summary report's preview.
  const fromList = !!station;

  // ---- Queries ----
  const detailQuery = useQuery({
    queryKey: fuelKeys.salesShifts.detail(organization?.id, shiftId),
    queryFn: () => salesShiftsApi.show(shiftId),
  });
  // Web ProductsSelectProvider and LedgerSelectProvider (ungroupedLedgerOptions).
  const productsQuery = useProductOptions();
  const ledgerOptions = useFuelLedgerOptions(ALL_LEDGERS, fromList);
  const shift = detailQuery.data;

  // Web names products from its product list ("Product {id}" otherwise). The station, its pumps
  // and the shift's tanks also carry product names; they fill in while that list is missing.
  const productNames = useMemo(() => {
    const names = new Map<number, string>();
    const add = (product?: FuelProduct | null) => {
      if (product) names.set(product.id, product.name);
    };
    station?.products?.forEach(add);
    station?.fuel_pumps?.forEach((pump) => add(pump.product));
    shift?.shift_tanks?.forEach((tank) => add(tank.product));
    productsQuery.data?.forEach(add);
    return names;
  }, [station, shift, productsQuery.data]);

  // WEB-QUIRK: the shifts summary report's preview gets no payments received (web
  // ShiftPreviewDialog passes empty lists), so its GRAND TOTAL is the collected cash only.
  const { payments, cashPayments } = useMemo(
    () =>
      shift && fromList
        ? shiftPayments(shift, ledgerOptions.ledgers)
        : { payments: NO_PAYMENTS, cashPayments: NO_PAYMENTS },
    [shift, fromList, ledgerOptions.ledgers]
  );

  const productName = useCallback(
    (productId: number) =>
      productNames.get(productId) ?? format(t.productFallback, { id: productId }),
    [productNames]
  );

  // Web shows a progress bar while the shift loads (also when it reloads it on open).
  const waiting =
    !shift ||
    detailQuery.isFetching ||
    productsQuery.isLoading ||
    (fromList && ledgerOptions.isLoading);

  const html = useMemo(
    () =>
      waiting || !shift || !organization
        ? null
        : salesShiftHtml(shift, {
            detailed: fromList && detailed,
            organization,
            stationName: station?.name,
            teams: station?.shifts,
            pumps: station?.fuel_pumps,
            tanks: station?.tanks,
            productName,
            payments,
            cashPayments,
            isDark,
          }),
    [
      waiting,
      shift,
      organization,
      fromList,
      detailed,
      station,
      productName,
      payments,
      cashPayments,
      isDark,
    ]
  );

  const title = fromList
    ? (shift?.shiftNo ?? t.title)
    : dictionary.fuelStations.reports.shiftsSummary.shiftPreview;

  // ---- No shift to show: the error, or offline with nothing saved ----
  if (!shift && (detailQuery.isError || isUnavailableOffline(detailQuery))) {
    return (
      <FullScreenDialog title={title} closeLabel={docs.close} onDismiss={onClose}>
        {detailQuery.isError ? (
          <ErrorState error={detailQuery.error} onRetry={() => void detailQuery.refetch()} />
        ) : (
          <EmptyState message={dictionary.offline.notAvailableOffline} />
        )}
      </FullScreenDialog>
    );
  }

  // Web DocumentDialog's Excel button: the same view (summary or detailed) as a workbook.
  const excel =
    station && shift && organization
      ? async () => {
          const { exportSalesShiftExcel } = await import('../../../lib/excel/exporters/salesShift');
          return exportSalesShiftExcel({
            shift,
            organization,
            stationName: station.name,
            detailed,
            pumps: station.fuel_pumps ?? [],
            productName,
            payments,
            cashPayments,
            text: { ...t, shiftStart: shiftLabels.shiftStart, shiftEnd: shiftLabels.shiftEnd },
          });
        }
      : undefined;

  return (
    <DocumentViewer
      title={title}
      fileName={shift?.shiftNo ?? String(shiftId)}
      // Web SalesShiftsItemAction names the workbook after the station, shift end and team.
      excelFileName={
        station && shift
          ? `Shift-${station.name}-${readableDate(shift.shift_end)}-${shift.shift?.name ?? ''}`
          : undefined
      }
      html={html}
      onDismiss={onClose}
      excel={excel}
      toolbar={
        fromList ? (
          <View style={[styles.toolbar, { borderColor: palette.divider }]}>
            <Text style={{ color: palette.textPrimary }}>{t.detailed}</Text>
            <Switch value={detailed} onValueChange={setDetailed} accessibilityLabel={t.detailed} />
          </View>
        ) : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 48,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
  },
});
