import { useMutation } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton } from 'react-native-paper';
import { getErrorMessage } from '../../../../../api/client';
import type { UserOutlet } from '../../../../../api/modules/pos/counter/types';
import {
  posDeliveryNotesApi,
  type SaleDeliveryNote,
} from '../../../../../api/modules/pos/sales/deliveryNotes/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import ConfirmDialog from '../../../../../components/common/ConfirmDialog';
import { PERMISSIONS } from '../../../../../constants/permissions';
import { dictionary, format } from '../../../../../i18n';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import AttachmentForm from '../../../../filesShelf/attachments/AttachmentForm';
import DeliveryNoteDocumentDialog from './DeliveryNoteDocumentDialog';
import { useInvalidateDispatches } from './deliveryQueries';
import { EditDeliveryNote } from './DispatchDialogs';

const x = dictionary.posExtra.deliveries;

type Dialog = 'dispatch' | 'deliveryNote' | 'attachments' | 'edit' | 'delete';

type Props = {
  deliveryNote: SaleDeliveryNote;
  saleId: number;
  outlet: UserOutlet | null;
  onNotice: (message: string) => void;
};

// Port of live-repo pos/counter/salesListItem/SaleDeliveryNotesItemAction.tsx with the row
// buttons web keeps in SaleDeliveryNotes.tsx: view the dispatch or the delivery note,
// attachments, and edit / delete while the note may still change.
export default function SaleDeliveryNotesItemAction({
  deliveryNote,
  saleId,
  outlet,
  onNotice,
}: Props) {
  const { palette } = useAppTheme();
  const { checkOrganizationPermission } = useAuth();
  const invalidateDispatches = useInvalidateDispatches();
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const close = () => setDialog(null);
  const number = { number: deliveryNote.deliveryNo };

  // ---------- delete ----------
  const deleteDeliveryNote = useMutation({
    mutationFn: () => posDeliveryNotesApi.remove(deliveryNote.id),
    onSuccess: (data) => {
      onNotice(data?.message || x.dispatches.deleted);
      invalidateDispatches(saleId, deliveryNote.id);
    },
    onError: (error) => onNotice(getErrorMessage(error, x.common.failed)),
  });

  // WEB-QUIRK: web compares the dispatch date and the start of today as ISO strings; the
  // SalesDispatch:Edit / SalesDispatch:Delete permissions are not consulted on web either.
  const changeable =
    (checkOrganizationPermission(PERMISSIONS.SALES_DISPATCH_BACKDATE) ||
      deliveryNote.dispatch_date >= dayjs().startOf('date').toISOString()) &&
    !deliveryNote.is_invoiced;

  return (
    <View style={styles.actions}>
      <IconButton
        icon="clipboard-search-outline"
        size={20}
        accessibilityLabel={format(x.dispatches.viewDispatch, {
          deliveryNo: deliveryNote.deliveryNo,
        })}
        onPress={() => setDialog('dispatch')}
      />
      <IconButton
        icon="truck-delivery-outline"
        size={20}
        accessibilityLabel={format(x.dispatches.viewDeliveryNote, {
          deliveryNo: deliveryNote.deliveryNo,
        })}
        onPress={() => setDialog('deliveryNote')}
      />
      <IconButton
        icon="paperclip"
        size={20}
        accessibilityLabel={format(x.common.attachments, number)}
        onPress={() => setDialog('attachments')}
      />
      {changeable ? (
        <>
          <IconButton
            icon="pencil-outline"
            size={20}
            accessibilityLabel={format(x.common.edit, number)}
            onPress={() => setDialog('edit')}
          />
          <IconButton
            icon="delete-outline"
            size={20}
            iconColor={palette.error}
            accessibilityLabel={format(x.common.delete, number)}
            disabled={deleteDeliveryNote.isPending}
            onPress={() => setDialog('delete')}
          />
        </>
      ) : null}

      {dialog === 'dispatch' || dialog === 'deliveryNote' ? (
        <DeliveryNoteDocumentDialog
          deliveryNote={deliveryNote}
          dispatchPreview={dialog === 'dispatch'}
          onDismiss={close}
        />
      ) : null}

      <AttachmentForm
        visible={dialog === 'attachments'}
        onDismiss={close}
        attachmentable_id={Number(deliveryNote.id)}
        attachmentable_type="delivery_note"
        attachment_name="Delivery Note"
        attachment_sourceNo={deliveryNote.deliveryNo}
      />

      {dialog === 'edit' ? (
        <EditDeliveryNote
          deliveryNote={deliveryNote}
          outlet={outlet}
          onClose={close}
          onNotice={onNotice}
        />
      ) : null}

      {/* Web closes the confirmation at once and deletes in the background. */}
      <ConfirmDialog
        visible={dialog === 'delete'}
        title={x.common.deleteTitle}
        message={x.dispatches.deleteMessage}
        confirmLabel={x.common.yes}
        onCancel={close}
        onConfirm={() => {
          close();
          deleteDeliveryNote.mutate();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap' },
});
