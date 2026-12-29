import React from 'react';
import { StyleSheet } from 'react-native';
import { Button, Dialog, Portal } from 'react-native-paper';
import type { PurchaseOrder } from '../../../../api/modules/procurement/purchaseOrders/services';
import { dictionary, format } from '../../../../i18n';
import AttachmentForm from '../../../filesShelf/attachments/AttachmentForm';
import PurchaseOrderAttachmentSections from './PurchaseOrderAttachmentSections';

const t = dictionary.procurementExtra.purchases.attachments;

type Props = {
  order: Pick<PurchaseOrder, 'id' | 'orderNo' | 'requisition_id'>;
  onDismiss: () => void;
};

// Port of the AttachDialog in live-repo PurchaseOrderListItemAction.jsx (TabbedAttachmentsDialog
// "Attachments For {orderNo}"): the Purchase Order section, plus the read-only Requisition
// section when the order came from a requisition.
export default function PurchaseOrderAttachmentsDialog({ order, onDismiss }: Props) {
  // Web opens with the first section expanded; with only the order's own section, mobile shows
  // its files straight away.
  if (!order.requisition_id) {
    return (
      <AttachmentForm
        visible
        onDismiss={onDismiss}
        attachmentable_id={order.id}
        attachmentable_type="purchase_order"
        attachment_name={t.purchaseOrder}
        attachment_sourceNo={order.orderNo}
      />
    );
  }

  return (
    <Portal>
      <Dialog visible onDismiss={onDismiss}>
        <Dialog.Title style={styles.title}>
          {format(t.title, { orderNo: order.orderNo })}
        </Dialog.Title>
        <Dialog.Content>
          <PurchaseOrderAttachmentSections order={order} />
        </Dialog.Content>
        <Dialog.Actions>
          <Button mode="outlined" onPress={onDismiss}>
            {t.close}
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

const styles = StyleSheet.create({
  title: { textAlign: 'center' },
});
