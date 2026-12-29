import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Divider, IconButton, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../../../api/client';
import {
  inventoryTransfersApi,
  type InventoryTransferRow,
  type InventoryTrnRow,
} from '../../../../../api/modules/procurement/inventoryTransfers/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import ConfirmDialog from '../../../../../components/common/ConfirmDialog';
import { dictionary, format } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { readableDate } from '../../../../dashboard/format';
import { useStoreProfile } from '../../profile/StoreProfileProvider';
import InventoryTransferTrnOnScreen from '../documents/InventoryTransferTrnOnScreen';
import { inventoryTransferTrnHtml } from '../documents/inventoryTransferTrnHtml';
import StoreOpsDocumentDialog from '../shared/StoreOpsDocumentDialog';
import { inventoryTransferKeys, invalidateStoreStock } from '../shared/storeOpsQueries';

// Port of live-repo inventoryTransfer/listItem/InventoryTransferTrns.jsx and
// InventoryTransferTrnsItemAction.jsx (TRN document and unreceive).

const x = dictionary.procurementExtra.storeOps;

// Web DocumentDialog: the TRN, ONSCREEN and PDF.
function TrnDocumentDialog({ trn, onClose }: { trn: InventoryTrnRow; onClose: () => void }) {
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  const details = useQuery({
    queryKey: inventoryTransferKeys.trn(organization?.id, trn.id),
    queryFn: () => inventoryTransfersApi.trn(trn.id),
  });

  return (
    <StoreOpsDocumentDialog
      title={trn.trnNo}
      fileName={details.data?.trnNo ?? trn.trnNo}
      loading={details.isPending}
      error={details.error}
      onRetry={() => void details.refetch()}
      pdfHtml={
        details.data && organization ? inventoryTransferTrnHtml(details.data, organization) : null
      }
      onDismiss={onClose}
    >
      {details.data && organization ? (
        <InventoryTransferTrnOnScreen trn={details.data} organization={organization} />
      ) : null}
    </StoreOpsDocumentDialog>
  );
}

type Props = {
  transfer: InventoryTransferRow;
  trns?: InventoryTrnRow[];
  onNotice: (message: string) => void;
  onUnreceived: () => void;
};

export default function InventoryTransferTrns({ transfer, trns, onNotice, onUnreceived }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const { activeStore } = useStoreProfile();
  const queryClient = useQueryClient();
  const orgId = authOrganization?.organization.id;
  const [viewing, setViewing] = useState<InventoryTrnRow | null>(null);
  const [unreceiving, setUnreceiving] = useState<InventoryTrnRow | null>(null);

  const unreceiveMutation = useMutation({
    mutationFn: (id: number) => inventoryTransfersApi.unreceiveTrn(id),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: inventoryTransferKeys.all(orgId) });
      void invalidateStoreStock(queryClient, orgId);
      onNotice(data?.message ?? '');
      onUnreceived();
    },
    onError: (error) => onNotice(getErrorMessage(error, x.transfers.trns.somethingWentWrong)),
  });

  if (!trns) return null;

  return (
    <View>
      {trns.length > 0 ? (
        <Text style={[styles.heading, { color: palette.textPrimary }]}>
          {x.transfers.trns.title}
        </Text>
      ) : null}
      {trns.map((trn) => (
        <View key={trn.id}>
          <Divider />
          <View style={styles.row}>
            <View style={styles.body}>
              <Text
                style={{ color: palette.textSecondary }}
                accessibilityHint={dictionary.tooltips.dateReceived}
              >
                {readableDate(trn.date_received)}
              </Text>
              <Text
                style={[styles.number, { color: palette.textPrimary }]}
                accessibilityHint={dictionary.tooltips.grnNo2}
              >
                {trn.trnNo}
              </Text>
              {trn.remarks ? (
                <Text
                  style={{ color: palette.textPrimary }}
                  accessibilityHint={dictionary.tooltips.remark}
                >
                  {trn.remarks}
                </Text>
              ) : null}
            </View>
            <IconButton
              icon="eye-outline"
              accessibilityLabel={format(x.transfers.trns.view, { trnNo: trn.trnNo })}
              onPress={() => setViewing(trn)}
            />
            {activeStore?.id !== transfer.source_store_id ? (
              <IconButton
                icon="undo"
                iconColor={palette.error}
                disabled={unreceiveMutation.isPending}
                accessibilityLabel={format(x.transfers.trns.unreceive, { trnNo: trn.trnNo })}
                onPress={() => setUnreceiving(trn)}
              />
            ) : null}
          </View>
        </View>
      ))}

      {viewing ? <TrnDocumentDialog trn={viewing} onClose={() => setViewing(null)} /> : null}

      <ConfirmDialog
        visible={!!unreceiving}
        title={x.transfers.trns.unreceiveTitle}
        message={x.transfers.trns.unreceiveMessage}
        confirmLabel={x.common.yes}
        onCancel={() => setUnreceiving(null)}
        onConfirm={() => {
          if (unreceiving) unreceiveMutation.mutate(unreceiving.id);
          setUnreceiving(null);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { fontFamily: fonts.semiBold, marginTop: 4, marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 },
  body: { flex: 1, gap: 2 },
  number: { fontFamily: fonts.semiBold },
});
