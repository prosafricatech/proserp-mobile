import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Icon, IconButton, Menu } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import { priceListsApi } from '../../../api/modules/pos/priceLists/services';
import type { PriceList } from '../../../api/modules/pos/priceLists/types';
import { useAuth } from '../../../auth/AuthProvider';
import AccessNotice from '../../../components/common/AccessNotice';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import FullScreenDialog from '../../../components/common/FullScreenDialog';
import { ErrorState } from '../../../components/common/ScreenState';
import DocumentViewer from '../../../components/documents/DocumentViewer';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary, format } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { readableDate } from '../../dashboard/format';
import PriceListForm from './form/PriceListForm';
import { priceListFileName, priceListHtml } from './priceListHtml';
import { invalidatePriceLists, priceListKeys } from './priceListQueries';

const tips = dictionary.tooltips;
const t = dictionary.pos.forms.priceLists;
const x = dictionary.posExtra.masters.priceLists;
const common = dictionary.masters.common;

// Web shows the backend's message on errors.
const backendMessage = (error: unknown) =>
  (error as { response?: { data?: { message?: string } } })?.response?.data?.message;

type DialogProps = {
  priceList: PriceList;
  onDismiss: () => void;
};

// Web DocumentDialog: GET /price_list/{id}, then PriceListPDF for users with Price Lists:Read.
function PriceListDocumentDialog({ priceList, onDismiss }: DialogProps) {
  const { authUser, authOrganization, checkOrganizationPermission } = useAuth();
  const organization = authOrganization?.organization;
  const canRead = checkOrganizationPermission(PERMISSIONS.PRICE_LISTS_READ);
  const title = format(x.documentTitle, { date: readableDate(priceList.effective_date) });

  const detailQuery = useQuery({
    queryKey: priceListKeys.detail(organization?.id, priceList.id),
    queryFn: () => priceListsApi.show(priceList.id),
    enabled: canRead,
  });

  if (!canRead || (detailQuery.isError && !detailQuery.data)) {
    return (
      <FullScreenDialog title={title} closeLabel={tips.close} onDismiss={onDismiss}>
        {!canRead ? (
          <AccessNotice
            kind="unauthorized"
            strings={dictionary.posExtra.masters.access}
            onNavigate={onDismiss}
          />
        ) : (
          <ErrorState error={detailQuery.error} onRetry={() => void detailQuery.refetch()} />
        )}
      </FullScreenDialog>
    );
  }

  return (
    <DocumentViewer
      title={title}
      fileName={priceListFileName(priceList)}
      html={
        detailQuery.data && organization
          ? priceListHtml({
              priceList: detailQuery.data,
              organization,
              printedBy: authUser?.user?.name,
            })
          : null
      }
      onDismiss={onDismiss}
    />
  );
}

type EditProps = DialogProps & {
  fuelPriceLists?: boolean;
  onNotice: (message: string) => void;
};

// Web EditForm: waits for a fresh GET /price_list/{id}, then opens the form with it.
function EditPriceList({ priceList, fuelPriceLists, onDismiss, onNotice }: EditProps) {
  const { authOrganization } = useAuth();
  const detailQuery = useQuery({
    queryKey: priceListKeys.detail(authOrganization?.organization.id, priceList.id),
    queryFn: () => priceListsApi.show(priceList.id),
  });

  if (detailQuery.data && detailQuery.isFetchedAfterMount) {
    return (
      <PriceListForm
        priceList={detailQuery.data}
        fuelPriceLists={fuelPriceLists}
        onClose={onDismiss}
        onNotice={onNotice}
      />
    );
  }

  return (
    <FullScreenDialog
      title={t.title.edit}
      closeLabel={t.buttons.cancel}
      onDismiss={onDismiss}
      loading={!detailQuery.isError}
    >
      {detailQuery.isError ? (
        <ErrorState error={detailQuery.error} onRetry={() => void detailQuery.refetch()} />
      ) : null}
    </FullScreenDialog>
  );
}

type Props = {
  priceList: PriceList;
  fuelPriceLists?: boolean;
  onNotice: (message: string) => void;
};

// Port of live-repo pos/priceLists/PriceListsItemAction.tsx: View (the price list document),
// Edit and Delete, each behind web's permission.
export default function PriceListsItemAction({ priceList, fuelPriceLists, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const [openDialog, setOpenDialog] = useState<'view' | 'edit' | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const canEdit = checkOrganizationPermission(PERMISSIONS.PRICE_LISTS_EDIT);
  const canDelete = checkOrganizationPermission(PERMISSIONS.PRICE_LISTS_DELETE);

  // ---- Delete ----
  const deletePriceList = useMutation({
    mutationFn: () => priceListsApi.remove(priceList.id),
    onSuccess: (data) => {
      invalidatePriceLists(queryClient, organizationId, priceList.id);
      onNotice(data?.message || common.deleted);
    },
    onError: (error) => onNotice(backendMessage(error) || getErrorMessage(error, common.failed)),
  });

  const open = (dialog: 'view' | 'edit') => {
    setMenuOpen(false);
    setOpenDialog(dialog);
  };
  const close = () => setOpenDialog(null);

  return (
    <>
      <Menu
        visible={menuOpen}
        onDismiss={() => setMenuOpen(false)}
        anchor={
          <IconButton
            icon="dots-horizontal"
            size={20}
            accessibilityLabel={tips.actions}
            disabled={deletePriceList.isPending}
            onPress={() => setMenuOpen(true)}
          />
        }
      >
        <Menu.Item leadingIcon="eye-outline" title={tips.view} onPress={() => open('view')} />
        {canEdit ? (
          <Menu.Item leadingIcon="pencil-outline" title={tips.edit} onPress={() => open('edit')} />
        ) : null}
        {canDelete ? (
          <Menu.Item
            // Web colours only the delete icon (DeleteOutlined color='error').
            leadingIcon={({ size }) => (
              <Icon source="delete-outline" size={size} color={palette.error} />
            )}
            title={tips.delete}
            onPress={() => {
              setMenuOpen(false);
              setConfirmDelete(true);
            }}
          />
        ) : null}
      </Menu>

      {openDialog === 'view' ? (
        <PriceListDocumentDialog priceList={priceList} onDismiss={close} />
      ) : null}
      {openDialog === 'edit' ? (
        <EditPriceList
          priceList={priceList}
          fuelPriceLists={fuelPriceLists}
          onDismiss={close}
          onNotice={onNotice}
        />
      ) : null}

      <ConfirmDialog
        visible={confirmDelete}
        title={x.confirmDeleteTitle}
        message={x.confirmDeleteBody}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          // Web hides the dialog first, then deletes.
          setConfirmDelete(false);
          deletePriceList.mutate();
        }}
      />
    </>
  );
}
