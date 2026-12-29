// Port of live-repo production/batches/ProductionBatchesItemAction.jsx: a batch row's menu.
// - View: the batch document (ProductionBatchDocumentDialog).
// - Edit: loads the batch (web EditBatch) and opens it in the manual form (ProductionBatchForm,
//   mode 'manual'), with the page's work center.
// - Delete: after web's confirmation.
// Web checks no permission for any of them (PRODUCTION_BATCHES_EDIT / _DELETE are not used);
// mobile mirrors it and the server decides. Messages go to the list's snackbar (`onNotice`),
// which stays when the deleted row goes.
//
// Deviations: when the batch cannot be loaded, web's Edit opens an empty new-batch form and its
// View fails; here both show the error (or the offline notice) with a retry. View and Edit wait
// while a stale cached copy reloads (web shows it at once), so the edit form never starts from
// details older than the last save.

import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { IconButton, Menu } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import { productionBatchesApi } from '../../../api/modules/manufacturing/productionBatches/services';
import type { ProductionBatch, WorkCenter } from '../../../api/modules/manufacturing/types';
import { useAuth } from '../../../auth/AuthProvider';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import FullScreenDialog from '../../../components/common/FullScreenDialog';
import { EmptyState, ErrorState } from '../../../components/common/ScreenState';
import { dictionary, format } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { mfgKeys } from '../manufacturingQueries';
import { isUnavailableOffline } from '../shared/manufacturingReferenceQueries';
import ProductionBatchForm from './form/ProductionBatchForm';
import ProductionBatchDocumentDialog from './ProductionBatchDocumentDialog';
import { useProductionBatchDetails } from './useProductionBatchDetails';

const t = dictionary.manufacturing.batchDocument.itemActions;
const tips = dictionary.tooltips;

type Props = {
  batch: ProductionBatch;
  /** The page's work center (web ProductionBatchesContext), for the edit form. */
  workCenter: WorkCenter;
  onNotice: (message: string) => void;
};

// Web EditBatch: a loader until the batch's details first load; then the manual form, which
// stays open and always gets the latest details. Deleting a saved consumption inside the form
// reloads them (web keeps the form open with setIsConsumptionDeletedInside), and the form shows
// the consumptions that are left.
function EditBatch({
  batch,
  workCenter,
  onClose,
  onNotice,
}: {
  batch: ProductionBatch;
  workCenter: WorkCenter;
  onClose: () => void;
  onNotice: (message: string) => void;
}) {
  const { query: detailQuery, batch: details } = useProductionBatchDetails(batch.id);

  if (details) {
    return (
      <ProductionBatchForm
        workCenter={workCenter}
        batch={details}
        mode="manual"
        onClose={onClose}
        onNotice={onNotice}
      />
    );
  }

  // Not loaded yet: the loader, or the error (with retry) / offline notice once the load stops.
  const failed = !detailQuery.isFetching && detailQuery.isError;
  const unavailable = isUnavailableOffline(detailQuery);
  return (
    <FullScreenDialog
      title={format(dictionary.manufacturing.batches.titles.edit, { batchNo: batch.batchNo })}
      closeLabel={tips.close}
      onDismiss={onClose}
      loading={!failed && !unavailable}
    >
      {failed ? (
        <ErrorState error={detailQuery.error} onRetry={() => void detailQuery.refetch()} />
      ) : unavailable ? (
        <EmptyState message={dictionary.offline.notAvailableOffline} />
      ) : null}
    </FullScreenDialog>
  );
}

export default function ProductionBatchesItemActions({ batch, workCenter, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const [viewOpen, setViewOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // ---- Delete (web deleteProductionBatch) ----
  const deleteBatch = useMutation({
    mutationFn: () => productionBatchesApi.remove(batch.id),
    onSuccess: (data) => {
      // Web ['productionBatches']: every work center's list; mobile also drops the batch's details.
      void queryClient.invalidateQueries({
        queryKey: mfgKeys.productionBatches.list(organizationId),
      });
      void queryClient.invalidateQueries({
        queryKey: mfgKeys.productionBatches.detail(organizationId, batch.id),
      });
      onNotice(data?.message || t.deleted);
    },
    onError: (error) => onNotice(getErrorMessage(error, t.deleteFailed)),
  });

  const open = (action: () => void) => () => {
    setMenuOpen(false);
    action();
  };

  return (
    <>
      <Menu
        visible={menuOpen}
        onDismiss={() => setMenuOpen(false)}
        anchor={
          <IconButton
            icon="dots-horizontal"
            accessibilityLabel={tips.actions}
            onPress={() => setMenuOpen(true)}
            style={styles.button}
          />
        }
      >
        <Menu.Item
          leadingIcon="eye-outline"
          title={tips.view}
          onPress={open(() => setViewOpen(true))}
        />
        <Menu.Item
          leadingIcon="pencil-outline"
          title={tips.edit}
          onPress={open(() => setEditOpen(true))}
        />
        <Menu.Item
          leadingIcon="delete-outline"
          title={tips.delete}
          titleStyle={{ color: palette.error }}
          disabled={deleteBatch.isPending}
          onPress={open(() => setConfirmDelete(true))}
        />
      </Menu>

      {viewOpen ? (
        <ProductionBatchDocumentDialog batchId={batch.id} onClose={() => setViewOpen(false)} />
      ) : null}

      {editOpen ? (
        <EditBatch
          batch={batch}
          workCenter={workCenter}
          onClose={() => setEditOpen(false)}
          onNotice={onNotice}
        />
      ) : null}

      <ConfirmDialog
        visible={confirmDelete}
        title={tips.delete}
        message={t.confirmDelete}
        confirmLabel={tips.delete}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          // Web hides the confirmation before the request runs.
          setConfirmDelete(false);
          deleteBatch.mutate();
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  button: { margin: 0, width: 44, height: 44 },
});
