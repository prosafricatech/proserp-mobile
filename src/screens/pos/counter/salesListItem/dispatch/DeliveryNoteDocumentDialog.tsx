import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Appbar, Button, SegmentedButtons } from 'react-native-paper';
import {
  posDeliveryNotesApi,
  type SaleDeliveryNote,
} from '../../../../../api/modules/pos/sales/deliveryNotes/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import FullScreenDialog from '../../../../../components/common/FullScreenDialog';
import { ErrorState } from '../../../../../components/common/ScreenState';
import DocumentViewer from '../../../../../components/documents/DocumentViewer';
import { dictionary } from '../../../../../i18n';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { DeliveryNoteOnScreen, DispatchOnScreen } from './DeliveryOnScreen';
import { deliveryKeys } from './deliveryQueries';
import { deliveryNoteHtml, dispatchHtml, THERMAL_PAGE } from './PDFs/deliveryHtml';

const docs = dictionary.processApproval.form.documents;
const x = dictionary.posExtra.deliveries;

type Props = {
  deliveryNote: SaleDeliveryNote;
  // Web openDispatchPreview: the dispatch layout instead of the delivery note.
  dispatchPreview: boolean;
  onDismiss: () => void;
};

// Port of the DocumentDialog of live-repo SaleDeliveryNotesItemAction.tsx. Web's small-screen
// layout opens on the On Screen tab; its PDF tab becomes the PDF button, which opens the PDF
// layout in the document viewer with the share button (and, for the delivery note, web's
// A4 / 80mm switch).
export default function DeliveryNoteDocumentDialog({
  deliveryNote,
  dispatchPreview,
  onDismiss,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  const [showPdf, setShowPdf] = useState(false);
  const [thermalPrinter, setThermalPrinter] = useState(false);

  // Web ['deliveryNotes', { id }] → posServices.deliveryNoteDetails.
  const detailsQuery = useQuery({
    queryKey: deliveryKeys.deliveryNote(organization?.id, deliveryNote.id),
    queryFn: () => posDeliveryNotesApi.show(deliveryNote.id),
  });
  const delivery = detailsQuery.data;

  const html =
    delivery && organization
      ? dispatchPreview
        ? dispatchHtml(delivery, organization)
        : deliveryNoteHtml(delivery, organization, thermalPrinter)
      : null;

  return (
    <FullScreenDialog
      title={deliveryNote.deliveryNo}
      closeLabel={x.common.close}
      onDismiss={onDismiss}
      loading={detailsQuery.isPending}
      actions={
        <Appbar.Action
          icon="file-pdf-box"
          accessibilityLabel={docs.pdf}
          disabled={!delivery}
          onPress={() => setShowPdf(true)}
        />
      }
      footer={
        <Button mode="outlined" onPress={onDismiss}>
          {x.common.close}
        </Button>
      }
    >
      {detailsQuery.isError ? (
        <ErrorState error={detailsQuery.error} onRetry={() => void detailsQuery.refetch()} />
      ) : null}

      {delivery && organization ? (
        dispatchPreview ? (
          <DispatchOnScreen delivery={delivery} organization={organization} />
        ) : (
          <DeliveryNoteOnScreen delivery={delivery} organization={organization} />
        )
      ) : null}

      {showPdf && delivery ? (
        <DocumentViewer
          title={deliveryNote.deliveryNo}
          fileName={
            dispatchPreview
              ? `Dispatch ${deliveryNote.deliveryNo}`
              : `Delivery Note ${deliveryNote.deliveryNo}`
          }
          html={html}
          printSize={!dispatchPreview && thermalPrinter ? THERMAL_PAGE : undefined}
          onDismiss={() => setShowPdf(false)}
          toolbar={
            dispatchPreview ? undefined : (
              <View style={[styles.toolbar, { borderColor: palette.divider }]}>
                <SegmentedButtons
                  value={thermalPrinter ? 'thermal' : 'a4'}
                  onValueChange={(value) => setThermalPrinter(value === 'thermal')}
                  buttons={[
                    { value: 'a4', label: x.document.a4 },
                    { value: 'thermal', label: x.document.thermal },
                  ]}
                />
              </View>
            )
          }
        />
      ) : null}
    </FullScreenDialog>
  );
}

const styles = StyleSheet.create({
  toolbar: { paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: 1 },
});
