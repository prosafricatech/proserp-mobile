import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton } from 'react-native-paper';
import { getErrorMessage } from '../../../../../api/client';
import {
  inventoryTransfersApi,
  type InventoryTransferRow,
} from '../../../../../api/modules/procurement/inventoryTransfers/services';
import type { Store } from '../../../../../api/modules/procurement/stores/types';
import { useAuth } from '../../../../../auth/AuthProvider';
import ConfirmDialog from '../../../../../components/common/ConfirmDialog';
import { ErrorState } from '../../../../../components/common/ScreenState';
import { PERMISSIONS } from '../../../../../constants/permissions';
import { dictionary, format } from '../../../../../i18n';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { inventoryTransferHtml } from '../../../storeIssues/storeIssueHtml';
import { useStoreProfile } from '../../profile/StoreProfileProvider';
import InventoryTransferOnScreen from '../documents/InventoryTransferOnScreen';
import InventoryTransferForm from '../form/InventoryTransferForm';
import InventoryTransferReceiveForm from '../form/InventoryTransferReceiveForm';
import StoreOpsDialog from '../shared/StoreOpsDialog';
import StoreOpsDocumentDialog from '../shared/StoreOpsDocumentDialog';
import { inventoryTransferKeys, invalidateStoreStock } from '../shared/storeOpsQueries';

// Port of live-repo inventoryTransfer/listItem/InventoryTransferListItemAction.jsx.

const t = dictionary.procurement.forms.stores.inventoryTransfer;
const x = dictionary.procurementExtra.storeOps;

type Mode = 'view' | 'edit' | 'receive';

type DialogProps = {
  transfer: InventoryTransferRow;
  // Store profile values, passed in because dialogs render in a portal.
  activeStore: Store;
  mainStore?: Store;
  onClose: () => void;
  onNotice: (message: string) => void;
};

function useTransferDetails(id: number) {
  const { authOrganization } = useAuth();
  return useQuery({
    queryKey: inventoryTransferKeys.detail(authOrganization?.organization.id, id),
    queryFn: () => inventoryTransfersApi.show(id),
  });
}

// Web ActionDialog "openDocument": ONSCREEN and PDF.
function TransferDocumentDialog({ transfer, onClose }: Pick<DialogProps, 'transfer' | 'onClose'>) {
  const { authOrganization } = useAuth();
  const details = useTransferDetails(transfer.id);
  const organization = authOrganization?.organization;

  return (
    <StoreOpsDocumentDialog
      title={transfer.transferNo}
      fileName={details.data?.transferNo ?? transfer.transferNo}
      loading={details.isPending}
      error={details.error}
      onRetry={() => void details.refetch()}
      pdfHtml={
        details.data && organization ? inventoryTransferHtml(details.data, organization) : null
      }
      onDismiss={onClose}
    >
      {details.data && organization ? (
        <InventoryTransferOnScreen transfer={details.data} organization={organization} />
      ) : null}
    </StoreOpsDocumentDialog>
  );
}

// Web ActionDialog "openEditForm" and ReceiveDialog: load the transfer, then show the form.
function TransferFormLoader({
  mode,
  transfer,
  activeStore,
  mainStore,
  onClose,
  onNotice,
}: DialogProps & { mode: 'edit' | 'receive' }) {
  const details = useTransferDetails(transfer.id);
  const title = format(mode === 'edit' ? t.titles.edit : t.titles.receive, {
    transferNo: transfer.transferNo,
  });

  if (!details.data) {
    return (
      <StoreOpsDialog
        title={title}
        cancelLabel={t.buttons.cancel}
        onDismiss={onClose}
        loading={details.isPending}
        actions={[]}
      >
        {details.isError ? (
          <ErrorState error={details.error} onRetry={() => void details.refetch()} />
        ) : null}
      </StoreOpsDialog>
    );
  }

  return mode === 'edit' ? (
    <InventoryTransferForm
      transfer={details.data}
      activeStore={activeStore}
      mainStore={mainStore}
      onClose={onClose}
      onSaved={onNotice}
    />
  ) : (
    <InventoryTransferReceiveForm
      transfer={details.data}
      mainStore={mainStore}
      onClose={onClose}
      onSaved={onNotice}
    />
  );
}

type Props = {
  transfer: InventoryTransferRow;
  onNotice: (message: string) => void;
};

export default function InventoryTransferListItemAction({ transfer, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const { activeStore, mainStore } = useStoreProfile();
  const queryClient = useQueryClient();
  const orgId = authOrganization?.organization.id;
  const [mode, setMode] = useState<Mode | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const deleteMutation = useMutation({
    mutationFn: () => inventoryTransfersApi.remove(transfer.id),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: inventoryTransferKeys.all(orgId) });
      void invalidateStoreStock(queryClient, orgId);
      onNotice(data?.message ?? '');
    },
    onError: (error) => onNotice(getErrorMessage(error, x.common.somethingWentWrong)),
  });

  // ---- Gates (web shows these icons without the transfer EDIT/DELETE permissions) ----
  const status = transfer.status;
  const isSourceStore = activeStore?.id === transfer.source_store_id;
  // WEB-QUIRK: the backdate check compares date strings, not dates.
  const withinDate =
    checkOrganizationPermission(PERMISSIONS.INVENTORY_TRANSFERS_BACKDATE) ||
    transfer.transfer_date >= dayjs().startOf('date').toISOString();
  const canEdit =
    transfer.is_editable !== false &&
    withinDate &&
    transfer.external_transfer === null &&
    isSourceStore &&
    (status === 'Pending' || status === 'Completed');
  const canReceive = !isSourceStore && (status === 'Pending' || status === 'Partially Received');
  const canDelete =
    withinDate &&
    !transfer.external_transfer &&
    isSourceStore &&
    (status === 'Pending' || !['Fully Received', 'Partially Received'].includes(status));

  const close = () => setMode(null);

  return (
    <View style={styles.actions}>
      <IconButton
        icon="eye-outline"
        accessibilityLabel={format(x.transfers.actions.view, { transferNo: transfer.transferNo })}
        onPress={() => setMode('view')}
      />
      {canEdit ? (
        <IconButton
          icon="pencil-outline"
          accessibilityLabel={format(x.transfers.actions.edit, { transferNo: transfer.transferNo })}
          onPress={() => setMode('edit')}
        />
      ) : null}
      {canReceive ? (
        <IconButton
          icon="clipboard-check-outline"
          accessibilityLabel={format(x.transfers.actions.receive, {
            transferNo: transfer.transferNo,
          })}
          onPress={() => setMode('receive')}
        />
      ) : null}
      {canDelete ? (
        <IconButton
          icon="delete-outline"
          iconColor={palette.error}
          disabled={deleteMutation.isPending}
          accessibilityLabel={format(x.transfers.actions.delete, {
            transferNo: transfer.transferNo,
          })}
          onPress={() => setConfirmDelete(true)}
        />
      ) : null}

      {mode === 'view' ? <TransferDocumentDialog transfer={transfer} onClose={close} /> : null}
      {(mode === 'edit' || mode === 'receive') && activeStore ? (
        <TransferFormLoader
          mode={mode}
          transfer={transfer}
          activeStore={activeStore}
          mainStore={mainStore}
          onClose={close}
          onNotice={onNotice}
        />
      ) : null}

      <ConfirmDialog
        visible={confirmDelete}
        title={x.transfers.deleteDialog.title}
        message={x.transfers.deleteDialog.message}
        confirmLabel={x.common.yes}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          deleteMutation.mutate();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap' },
});
