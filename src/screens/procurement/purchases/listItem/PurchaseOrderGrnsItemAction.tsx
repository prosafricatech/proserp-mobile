import { useMutation } from '@tanstack/react-query';
import React, { useEffect, useState } from 'react';
import { Portal, Snackbar } from 'react-native-paper';
import { getErrorMessage } from '../../../../api/client';
import { grnsApi } from '../../../../api/modules/procurement/grns/services';
import type { PurchaseOrder } from '../../../../api/modules/procurement/purchaseOrders/services';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import { dictionary } from '../../../../i18n';
import AttachmentForm from '../../../filesShelf/attachments/AttachmentForm';
import GrnDocumentDialog from '../../grns/GrnDocumentDialog';
import { useInvalidateReceipts } from '../../grns/grnQueries';
import { closeOrderGrnDialog, useOrderGrnAction } from '../../grns/orderGrnActions';
import { PurchaseOrderReceiveForm } from '../receive/PurchaseOrderReceiveForm';

const t = dictionary.procurementExtra.grns;

// Port of live-repo purchases/listItem/PurchaseOrderGrnsItemAction.jsx: the dialogs opened by
// the GRN rows of PurchaseOrderGrns (unreceive confirmation, document, attachments and the
// edit receive form). It stays mounted with the order card so a dialog survives the card
// collapsing, as on web.
export function PurchaseOrderGrnsItemAction({ order }: { order: PurchaseOrder }) {
  const action = useOrderGrnAction(order.id);
  const invalidateReceipts = useInvalidateReceipts();
  const [notice, setNotice] = useState('');
  const close = () => closeOrderGrnDialog(order.id);

  // A dialog left open for this order must not reopen when the card mounts again.
  useEffect(() => () => closeOrderGrnDialog(order.id), [order.id]);

  // Web unReceiveGrn. Web also collapses the order card; the refreshed list shows the change.
  const unreceiveGrn = useMutation({
    mutationFn: (grnId: number) => grnsApi.unreceive(grnId),
    onSuccess: (data) => {
      invalidateReceipts();
      if (data?.message) setNotice(data.message);
    },
    onError: (error) => setNotice(getErrorMessage(error, t.receive.failed)),
  });

  const grn = action?.grn;

  return (
    <>
      <ConfirmDialog
        visible={action?.dialog === 'unreceive'}
        title={t.orderGrns.unreceiveTitle}
        message={t.orderGrns.unreceiveMessage}
        confirmLabel={t.orderGrns.yes}
        onCancel={close}
        onConfirm={() => {
          if (grn) unreceiveGrn.mutate(grn.id);
          close();
        }}
      />

      {grn && action?.dialog === 'view' ? (
        <GrnDocumentDialog grnId={grn.id} grnNo={grn.grnNo} onDismiss={close} />
      ) : null}

      {grn ? (
        <AttachmentForm
          visible={action?.dialog === 'attachments'}
          onDismiss={close}
          attachment_sourceNo={grn.grnNo}
          attachmentable_type="grn"
          attachment_name="Grn"
          attachmentable_id={grn.id}
        />
      ) : null}

      {grn && action?.dialog === 'edit' ? (
        <PurchaseOrderReceiveForm order={order} grn={grn} onClose={close} onNotice={setNotice} />
      ) : null}

      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={4000}>
          {notice}
        </Snackbar>
      </Portal>
    </>
  );
}
