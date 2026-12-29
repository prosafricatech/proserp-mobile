import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Chip, IconButton, Portal, ProgressBar, Snackbar, Text } from 'react-native-paper';
import { grnsApi, type OrderGrn } from '../../../../api/modules/procurement/grns/services';
import type { PurchaseOrder } from '../../../../api/modules/procurement/purchaseOrders/services';
import { useAuth } from '../../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import PurchaseBillDetailsDialog from '../../../accounts/purchaseBills/PurchaseBillDetailsDialog';
import { readableDate } from '../../../dashboard/format';
import { grnKeys } from '../../grns/grnQueries';
import { openOrderGrnDialog } from '../../grns/orderGrnActions';
import { PurchaseBillFormDialog } from '../../grns/PurchaseBillFormDialog';

const t = dictionary.procurementExtra.grns.orderGrns;
const tips = dictionary.tooltips;

// Port of live-repo purchases/listItem/PurchaseOrderGrns.jsx: the order's GRNs with their
// billing chips and buttons. Web reads the GRNs from the list item context (fetched once the
// accordion opens); mobile fetches them when this is shown, i.e. when the order card is
// expanded. The Unreceive / Edit / Attachments / View dialogs open in
// PurchaseOrderGrnsItemAction.
export function PurchaseOrderGrns({ order }: { order: PurchaseOrder }) {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organization = authOrganization?.organization;
  const deferGrnBilling = !!organization?.settings?.defer_grn_billing;
  const canViewBills = checkOrganizationPermission(PERMISSIONS.SUPPLIER_BILLS_READ);
  const canUnreceive = checkOrganizationPermission([PERMISSIONS.PURCHASES_UNRECEIVE]);
  const canCreateBill = checkOrganizationPermission(PERMISSIONS.SUPPLIER_BILLS_CREATE);
  const [billGrn, setBillGrn] = useState<OrderGrn | null>(null);
  const [viewBillId, setViewBillId] = useState<number | null>(null);
  const [notice, setNotice] = useState('');

  const grnsQuery = useQuery({
    queryKey: grnKeys.order(organization?.id, order.id),
    queryFn: () => grnsApi.orderGrns(order.id),
  });
  const purchaseOrderGrns = grnsQuery.data ?? [];

  return (
    <View style={styles.container}>
      {grnsQuery.isLoading ? <ProgressBar indeterminate color={palette.primary} /> : null}
      {purchaseOrderGrns.length > 0 ? (
        <Text style={[styles.title, { color: palette.textPrimary }]}>{t.title}</Text>
      ) : null}

      {purchaseOrderGrns.map((orderGrn) => {
        const date = readableDate(orderGrn.date_received);
        const storeName = orderGrn.store?.name ?? '';
        const notInstant = order.status !== 'Instantly Received';
        return (
          <View key={orderGrn.id} style={[styles.row, { borderColor: palette.divider }]}>
            <View style={styles.line}>
              <Text
                style={{ color: palette.textPrimary }}
                accessibilityLabel={`${tips.dateReceived}: ${date}`}
              >
                {date}
              </Text>
              <Text
                style={[styles.store, { color: palette.textPrimary }]}
                accessibilityLabel={`${tips.store}: ${storeName}`}
              >
                {storeName}
              </Text>
            </View>

            <View style={styles.chips}>
              <Text
                style={[styles.grnNo, { color: palette.textPrimary }]}
                accessibilityLabel={`${tips.grnNo2}: ${orderGrn.grnNo}`}
              >
                {orderGrn.grnNo}
              </Text>
              {deferGrnBilling && orderGrn.billed ? (
                canViewBills && orderGrn.bill_id ? (
                  <Chip
                    compact
                    mode="outlined"
                    textStyle={{ color: palette.success }}
                    style={{ borderColor: palette.success }}
                    accessibilityLabel={`${t.billed}: ${tips.viewThePurchaseBillCreatedFor}`}
                    onPress={() => setViewBillId(orderGrn.bill_id ?? null)}
                  >
                    {t.billed}
                  </Chip>
                ) : (
                  <Chip
                    compact
                    mode="outlined"
                    textStyle={{ color: palette.success }}
                    style={{ borderColor: palette.success }}
                    accessibilityLabel={`${t.billed}: ${tips.aPurchaseBillHasBeenCreated}`}
                  >
                    {t.billed}
                  </Chip>
                )
              ) : null}
              {deferGrnBilling &&
              orderGrn.billed === false &&
              Number(orderGrn.unbilled_amount) > 0 ? (
                <Chip
                  compact
                  mode="outlined"
                  textStyle={{ color: palette.warning }}
                  style={{ borderColor: palette.warning }}
                  accessibilityLabel={`${t.unbilled}: ${tips.notYetBilledToTheSupplier}`}
                >
                  {t.unbilled}
                </Chip>
              ) : null}
            </View>
            {orderGrn.reference ? (
              <Text
                variant="bodySmall"
                style={{ color: palette.textSecondary }}
                accessibilityLabel={`${tips.reference}: ${orderGrn.reference}`}
              >
                {orderGrn.reference}
              </Text>
            ) : null}

            <View style={styles.actions}>
              {!orderGrn.billed && notInstant && order.status !== 'Closed' && canUnreceive ? (
                <IconButton
                  icon="undo"
                  iconColor={palette.error}
                  accessibilityLabel={format(t.unreceive, { grnNo: orderGrn.grnNo })}
                  onPress={() => openOrderGrnDialog(order.id, orderGrn, 'unreceive')}
                />
              ) : null}
              {!orderGrn.billed && notInstant ? (
                <IconButton
                  icon="pencil-outline"
                  accessibilityLabel={format(t.edit, { grnNo: orderGrn.grnNo })}
                  onPress={() => openOrderGrnDialog(order.id, orderGrn, 'edit')}
                />
              ) : null}
              <IconButton
                icon="paperclip"
                accessibilityLabel={format(t.attachments, { grnNo: orderGrn.grnNo })}
                onPress={() => openOrderGrnDialog(order.id, orderGrn, 'attachments')}
              />
              <IconButton
                icon="eye-outline"
                accessibilityLabel={format(t.view, { grnNo: orderGrn.grnNo })}
                onPress={() => openOrderGrnDialog(order.id, orderGrn, 'view')}
              />
              {deferGrnBilling &&
              !orderGrn.billed &&
              Number(orderGrn.unbilled_amount) > 0 &&
              canCreateBill ? (
                <IconButton
                  icon="receipt-text-outline"
                  accessibilityLabel={format(t.createBill, { grnNo: orderGrn.grnNo })}
                  onPress={() => setBillGrn(orderGrn)}
                />
              ) : null}
            </View>
          </View>
        );
      })}

      {billGrn ? (
        <PurchaseBillFormDialog
          grn={billGrn}
          onClose={() => setBillGrn(null)}
          onNotice={setNotice}
        />
      ) : null}
      {viewBillId ? (
        <PurchaseBillDetailsDialog id={viewBillId} onDismiss={() => setViewBillId(null)} />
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
  title: { fontFamily: fonts.medium, fontSize: 15 },
  row: { borderTopWidth: 1, paddingTop: 6, gap: 4 },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
  store: { flexShrink: 1, textAlign: 'right' },
  chips: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  grnNo: { fontFamily: fonts.semiBold },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap' },
});
