import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Icon, IconButton, Menu } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import { proformasApi } from '../../../api/modules/pos/proformas/services';
import type { Proforma } from '../../../api/modules/pos/proformas/types';
import { useAuth } from '../../../auth/AuthProvider';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import AttachmentForm from '../../filesShelf/attachments/AttachmentForm';
import { useSalesOutlet } from '../outlet/OutletProvider';
import ProformaForm from './form/ProformaForm';
import ProformaSaleForm from './form/ProformaSaleForm';
import ProformaDocumentDialog from './ProformaDocumentDialog';
import { proformaKeys, useOrganizationId } from './proformaQueries';

const tips = dictionary.tooltips;
const extra = dictionary.posExtra.proformas;

type OpenDialog = 'view' | 'sale' | 'attachments' | 'edit' | null;

type Props = {
  proforma: Proforma;
  onNotice: (message: string) => void;
};

// Web shows the backend's message on errors.
const backendMessage = (error: unknown) =>
  (error as { response?: { data?: { message?: string } } })?.response?.data?.message;

// Port of live-repo pos/proformaInvoices/ProformaItemAction.tsx: View, Sale, Attachments, Edit
// and Delete, with web's permission and "not All Outlets" gates.
export default function ProformaItemAction({ proforma, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { checkOrganizationPermission } = useAuth();
  const { activeOutlet } = useSalesOutlet();
  const organizationId = useOrganizationId();
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const [openDialog, setOpenDialog] = useState<OpenDialog>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const oneOutlet = String(activeOutlet?.id) !== 'all';
  const canSale = checkOrganizationPermission(PERMISSIONS.SALES_CREATE) && oneOutlet;
  const canEdit = checkOrganizationPermission(PERMISSIONS.PROFORMA_INVOICES_EDIT) && oneOutlet;
  const canDelete = checkOrganizationPermission(PERMISSIONS.PROFORMA_INVOICES_DELETE);

  // ---- Delete ----
  const deleteProforma = useMutation({
    mutationFn: () => proformasApi.remove(proforma.id!),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: proformaKeys.list(organizationId) });
      onNotice(data?.message || extra.messages.deleted);
    },
    onError: (error) => onNotice(backendMessage(error) || getErrorMessage(error)),
  });

  const open = (dialog: Exclude<OpenDialog, null>) => {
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
            disabled={deleteProforma.isPending}
            onPress={() => setMenuOpen(true)}
          />
        }
      >
        <Menu.Item leadingIcon="eye-outline" title={tips.view} onPress={() => open('view')} />
        {canSale ? (
          <Menu.Item
            leadingIcon="tag-outline"
            title={extra.actions.sale}
            onPress={() => open('sale')}
          />
        ) : null}
        <Menu.Item
          leadingIcon="paperclip"
          title={tips.attachments}
          onPress={() => open('attachments')}
        />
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
        <ProformaDocumentDialog proforma={proforma} onDismiss={close} />
      ) : null}
      {openDialog === 'edit' ? (
        <ProformaForm proforma={proforma} onClose={close} onNotice={onNotice} />
      ) : null}
      {openDialog === 'sale' ? (
        <ProformaSaleForm proforma={proforma} onClose={close} onNotice={onNotice} />
      ) : null}
      <AttachmentForm
        visible={openDialog === 'attachments'}
        onDismiss={close}
        attachment_sourceNo={proforma.proformaNo}
        attachmentable_type="proforma_invoice"
        attachment_name="Proforma Invoice"
        attachmentable_id={proforma.id as number}
      />

      <ConfirmDialog
        visible={confirmDelete}
        title={extra.deleteDialog.title}
        message={extra.deleteDialog.message}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          // Web hides the dialog first, then deletes.
          setConfirmDelete(false);
          deleteProforma.mutate();
        }}
      />
    </>
  );
}
