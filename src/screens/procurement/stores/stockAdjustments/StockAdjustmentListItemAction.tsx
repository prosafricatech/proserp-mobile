import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { IconButton, Menu } from 'react-native-paper';
import { getErrorMessage } from '../../../../api/client';
import {
  stockAdjustmentsApi,
  type StockAdjustmentRow,
} from '../../../../api/modules/procurement/stockAdjustments/services';
import type { Store } from '../../../../api/modules/procurement/stores/types';
import { useAuth } from '../../../../auth/AuthProvider';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import { ErrorState } from '../../../../components/common/ScreenState';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary, format } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import StoreOpsDialog from '../inventoryTransfer/shared/StoreOpsDialog';
import StoreOpsDocumentDialog from '../inventoryTransfer/shared/StoreOpsDocumentDialog';
import {
  invalidateStoreStock,
  stockAdjustmentKeys,
} from '../inventoryTransfer/shared/storeOpsQueries';
import { useStoreProfile } from '../profile/StoreProfileProvider';
import StockAdjustmentDialogForm from './StockAdjustmentDialogForm';
import StockAdjustmentOnScreen from './StockAdjustmentOnScreen';
import { stockAdjustmentHtml } from './stockAdjustmentHtml';

// Port of live-repo stockAdjustments/StockAdjustmentListItemAction.jsx (JumboDdMenu → Paper
// Menu).

const s = dictionary.procurement.forms.stores.stockAdjustment;
const x = dictionary.procurementExtra.storeOps;

function useAdjustmentDetails(id: number) {
  const { authOrganization } = useAuth();
  return useQuery({
    queryKey: stockAdjustmentKeys.detail(authOrganization?.organization.id, id),
    queryFn: () => stockAdjustmentsApi.show(id),
  });
}

// Web ActionDialogContent action "open": ONSCREEN and PDF.
function AdjustmentDocumentDialog({
  stockAdjustment,
  onClose,
}: {
  stockAdjustment: StockAdjustmentRow;
  onClose: () => void;
}) {
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  const details = useAdjustmentDetails(stockAdjustment.id);

  return (
    <StoreOpsDocumentDialog
      title={stockAdjustment.adjustmentNo}
      fileName={stockAdjustment.adjustmentNo}
      loading={details.isPending}
      error={details.error}
      onRetry={() => void details.refetch()}
      pdfHtml={
        details.data && organization ? stockAdjustmentHtml(details.data, organization) : null
      }
      onDismiss={onClose}
    >
      {details.data && organization ? (
        <StockAdjustmentOnScreen stockAdjustment={details.data} organization={organization} />
      ) : null}
    </StoreOpsDocumentDialog>
  );
}

// Web ActionDialogContent action "edit": load the adjustment, then show the form.
function AdjustmentEditLoader({
  stockAdjustment,
  activeStore,
  onClose,
  onNotice,
}: {
  stockAdjustment: StockAdjustmentRow;
  activeStore: Store;
  onClose: () => void;
  onNotice: (message: string) => void;
}) {
  const details = useAdjustmentDetails(stockAdjustment.id);

  if (!details.data) {
    return (
      <StoreOpsDialog
        title={format(s.titles.edit, { adjustmentNo: stockAdjustment.adjustmentNo })}
        cancelLabel={s.buttons.cancel}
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

  return (
    <StockAdjustmentDialogForm
      stockAdjustment={details.data}
      activeStore={activeStore}
      onClose={onClose}
      onSaved={onNotice}
    />
  );
}

type Props = {
  stockAdjustment: StockAdjustmentRow;
  onNotice: (message: string) => void;
};

export default function StockAdjustmentListItemAction({ stockAdjustment, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const { activeStore } = useStoreProfile();
  const queryClient = useQueryClient();
  const orgId = authOrganization?.organization.id;
  const [menuOpen, setMenuOpen] = useState(false);
  const [mode, setMode] = useState<'view' | 'edit' | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const deleteMutation = useMutation({
    mutationFn: () => stockAdjustmentsApi.remove(stockAdjustment.id),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: stockAdjustmentKeys.all(orgId) });
      void invalidateStoreStock(queryClient, orgId);
      onNotice(data?.message ?? '');
    },
    onError: (error) => onNotice(getErrorMessage(error, x.common.somethingWentWrong)),
  });

  // Once submitted for approval, the backend rejects edit/delete until the chain is resolved.
  const isLocked = stockAdjustment.status === 'in_review';
  const canView = checkOrganizationPermission(PERMISSIONS.STOCK_ADJUSTMENTS_READ);
  const canEdit = !isLocked && checkOrganizationPermission(PERMISSIONS.STOCK_ADJUSTMENTS_EDIT);
  const canDelete = !isLocked && checkOrganizationPermission(PERMISSIONS.STOCK_ADJUSTMENTS_DELETE);

  const choose = (next: 'view' | 'edit' | 'delete') => {
    setMenuOpen(false);
    if (next === 'delete') {
      setConfirmDelete(true);
      return;
    }
    if (next === 'edit') {
      // Web shows the form only after a fresh load of the adjustment.
      queryClient.removeQueries({
        queryKey: stockAdjustmentKeys.detail(orgId, stockAdjustment.id),
      });
    }
    setMode(next);
  };

  // Web renders the menu button even with no items; mobile leaves an empty menu out.
  if (!canView && !canEdit && !canDelete) return null;

  return (
    <>
      <Menu
        visible={menuOpen}
        onDismiss={() => setMenuOpen(false)}
        anchor={
          <IconButton
            icon="dots-horizontal"
            accessibilityLabel={dictionary.tooltips.actions}
            onPress={() => setMenuOpen(true)}
          />
        }
      >
        {canView ? (
          <Menu.Item
            leadingIcon="eye-outline"
            title={x.adjustments.actions.view}
            onPress={() => choose('view')}
          />
        ) : null}
        {canEdit ? (
          <Menu.Item
            leadingIcon="pencil-outline"
            title={x.adjustments.actions.edit}
            onPress={() => choose('edit')}
          />
        ) : null}
        {canDelete ? (
          <Menu.Item
            leadingIcon="delete-outline"
            title={x.adjustments.actions.delete}
            titleStyle={{ color: palette.error }}
            onPress={() => choose('delete')}
          />
        ) : null}
      </Menu>

      {mode === 'view' ? (
        <AdjustmentDocumentDialog stockAdjustment={stockAdjustment} onClose={() => setMode(null)} />
      ) : null}
      {mode === 'edit' && activeStore ? (
        <AdjustmentEditLoader
          stockAdjustment={stockAdjustment}
          activeStore={activeStore}
          onClose={() => setMode(null)}
          onNotice={onNotice}
        />
      ) : null}

      <ConfirmDialog
        visible={confirmDelete}
        title={x.adjustments.deleteDialog.title}
        message={x.adjustments.deleteDialog.message}
        confirmLabel={x.common.yes}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          deleteMutation.mutate();
        }}
      />
    </>
  );
}
