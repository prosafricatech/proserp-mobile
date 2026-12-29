import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Chip, IconButton, Portal, ProgressBar, Snackbar, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../../api/client';
import { posDeliveryNotesApi } from '../../../../api/modules/pos/sales/deliveryNotes/services';
import type { SalesOrder } from '../../../../api/modules/pos/sales/types';
import { useAuth } from '../../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';
import { useCounter } from '../CounterProvider';
import { deliveryKeys } from './dispatch/deliveryQueries';
import { DispatchDialog } from './dispatch/DispatchDialogs';
import SaleDeliveryNotesItemAction from './dispatch/SaleDeliveryNotesItemAction';

const tips = dictionary.tooltips;
const x = dictionary.posExtra.deliveries;

type Props = {
  sale: SalesOrder;
  expanded: boolean;
  // The dispatch report button from SalesListItemTabs. Web shows it in the same right-aligned
  // row as the Dispatch button, so it is rendered in this header.
  reportButton?: React.ReactNode;
};

// Port of live-repo pos/counter/salesListItem/SaleDeliveryNotes.tsx: the sale's delivery
// notes, plus the Dispatch button and dialog web keeps in SalesListItemTabs.tsx. It reads the
// counter here (inside CounterProvider) and hands the outlet to the dialogs, which render in a
// Portal outside it.
export function SaleDeliveryNotes({ sale, expanded, reportButton }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const { activeCounter, outlet } = useCounter();
  const [openDispatchDialog, setOpenDispatchDialog] = useState(false);
  const [notice, setNotice] = useState('');
  const saleId = Number(sale.id);

  // Web ['saleDeliveryNotes', { saleId }]: only while the sale is expanded, never for instant sales.
  const deliveryNotesQuery = useQuery({
    queryKey: deliveryKeys.saleDeliveryNotes(authOrganization?.organization.id, saleId),
    queryFn: () => posDeliveryNotesApi.list(saleId),
    enabled: !!expanded && !sale.is_instant_sale,
  });
  const saleDeliveryNotes = deliveryNotesQuery.data ?? [];

  // Web SalesListItemTabs: the Dispatch button's gate.
  const isLessThan24Hours = dayjs().diff(dayjs(sale.transaction_date), 'hours') < 24;
  const canDispatch =
    !sale.is_instant_sale &&
    sale.status !== 'Pending' &&
    sale.status !== 'Fulfilled' &&
    activeCounter?.id !== 'all' &&
    (checkOrganizationPermission([PERMISSIONS.SALES_DISPATCH_NOT_FULLY_PAID]) ||
      (checkOrganizationPermission([PERMISSIONS.SALES_DISPATCH]) && !!sale.is_fully_paid)) &&
    (checkOrganizationPermission([PERMISSIONS.SALES_DISPATCH_OLD_SALES]) || isLessThan24Hours);

  return (
    <View style={styles.container}>
      {reportButton || canDispatch ? (
        <View style={styles.header}>
          {reportButton}
          {canDispatch ? (
            <IconButton
              icon="truck-fast-outline"
              iconColor={palette.primary}
              accessibilityLabel={format(x.dispatches.dispatchSale, { saleNo: sale.saleNo })}
              onPress={() => setOpenDispatchDialog(true)}
            />
          ) : null}
        </View>
      ) : null}

      {deliveryNotesQuery.isLoading ? <ProgressBar indeterminate color={palette.primary} /> : null}

      {deliveryNotesQuery.isError ? (
        <View style={styles.error}>
          <Text style={{ color: palette.error }}>
            {getErrorMessage(deliveryNotesQuery.error, x.common.failed)}
          </Text>
          <Button compact onPress={() => void deliveryNotesQuery.refetch()}>
            {dictionary.shell.retry}
          </Button>
        </View>
      ) : null}

      {saleDeliveryNotes.length > 0 ? (
        saleDeliveryNotes.map((deliveryNote) => {
          const dispatchDate = readableDate(deliveryNote.dispatch_date);
          return (
            <View key={deliveryNote.id} style={[styles.row, { borderColor: palette.divider }]}>
              <View style={styles.line}>
                <Text
                  style={[styles.number, { color: palette.textPrimary }]}
                  accessibilityLabel={`${tips.deliveryNo}: ${deliveryNote.deliveryNo}`}
                >
                  {deliveryNote.deliveryNo}
                </Text>
                <Text
                  style={{ color: palette.textPrimary }}
                  accessibilityLabel={`${tips.dispatchDate}: ${dispatchDate}`}
                >
                  {dispatchDate}
                </Text>
              </View>
              <View style={styles.line}>
                <Text
                  style={[styles.flexText, { color: palette.textPrimary }]}
                  accessibilityLabel={`${tips.dispatchFrom}: ${deliveryNote.dispatch_from}`}
                >
                  {deliveryNote.dispatch_from}
                </Text>
                <Text
                  style={[styles.flexText, styles.right, { color: palette.textPrimary }]}
                  accessibilityLabel={`${tips.destination}: ${deliveryNote.destination}`}
                >
                  {deliveryNote.destination}
                </Text>
              </View>
              {deliveryNote.driver_information || deliveryNote.vehicle_information ? (
                <View style={styles.line}>
                  {deliveryNote.driver_information ? (
                    <Text
                      style={[styles.flexText, { color: palette.textPrimary }]}
                      accessibilityLabel={`${tips.driverInformation}: ${deliveryNote.driver_information}`}
                    >
                      {deliveryNote.driver_information}
                    </Text>
                  ) : null}
                  {deliveryNote.vehicle_information ? (
                    <Chip
                      compact
                      accessibilityLabel={`${tips.vehicleInformation}: ${deliveryNote.vehicle_information}`}
                    >
                      {deliveryNote.vehicle_information}
                    </Chip>
                  ) : null}
                </View>
              ) : null}
              {deliveryNote.remarks ? (
                <Text
                  variant="bodySmall"
                  style={{ color: palette.textSecondary }}
                  accessibilityLabel={`${tips.remarks}: ${deliveryNote.remarks}`}
                >
                  {deliveryNote.remarks}
                </Text>
              ) : null}

              <SaleDeliveryNotesItemAction
                deliveryNote={deliveryNote}
                saleId={saleId}
                outlet={outlet}
                onNotice={setNotice}
              />
            </View>
          );
        })
      ) : !deliveryNotesQuery.isLoading && !deliveryNotesQuery.isError ? (
        <View style={[styles.empty, { borderColor: palette.info }]}>
          <Text style={{ color: palette.info }}>{x.dispatches.noDispatch}</Text>
        </View>
      ) : null}

      {openDispatchDialog ? (
        <DispatchDialog
          sale={sale}
          outlet={outlet}
          onClose={() => setOpenDispatchDialog(false)}
          onNotice={setNotice}
        />
      ) : null}

      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={4000}>
          {notice}
        </Snackbar>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 6 },
  header: { flexDirection: 'row', justifyContent: 'flex-end' },
  error: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  row: { borderTopWidth: 1, paddingTop: 6, gap: 4 },
  line: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  number: { fontFamily: fonts.bold },
  flexText: { flexShrink: 1 },
  right: { textAlign: 'right' },
  empty: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10 },
});
