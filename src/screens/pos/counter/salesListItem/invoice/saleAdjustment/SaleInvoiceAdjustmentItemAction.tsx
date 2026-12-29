import { useMutation } from '@tanstack/react-query';
import React, { useState } from 'react';
import { IconButton, Menu } from 'react-native-paper';
import { getErrorMessage } from '../../../../../../api/client';
import {
  posSaleAdjustmentsApi,
  type AdjustmentNoteType,
} from '../../../../../../api/modules/pos/sales/adjustments/services';
import { useAuth } from '../../../../../../auth/AuthProvider';
import ConfirmDialog from '../../../../../../components/common/ConfirmDialog';
import { PERMISSIONS } from '../../../../../../constants/permissions';
import { dictionary } from '../../../../../../i18n';
import { useAppTheme } from '../../../../../../theme/ThemeProvider';
import UnauthorizedDialog from '../../../UnauthorizedDialog';
import { useInvalidateSaleDocuments } from '../invoiceQueries';
import { AdjustmentDocumentDialog, EditAdjustmentDialog } from './SaleAdjustmentAction';

const x = dictionary.posExtra.invoices;
const tips = dictionary.tooltips;

type Props = {
  // A debit or credit note row of the accounts transactions list.
  transaction: { id: number };
  type: AdjustmentNoteType;
  onNotice: (message: string) => void;
};

// Port of live-repo invoice/saleAdjustment/SaleInvoiceAdjustmentItemAction.tsx: the actions
// menu web's accounts TransactionListItem shows for debit and credit notes. Mobile has no
// transactions list yet; this is ready for it.
export default function SaleInvoiceAdjustmentItemAction({ transaction, type, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { checkOrganizationPermission } = useAuth();
  const invalidate = useInvalidateSaleDocuments();
  const [menuVisible, setMenuVisible] = useState(false);
  const [open, setOpen] = useState<'document' | 'edit' | 'delete' | null>(null);
  const close = () => setOpen(null);

  const canRead = checkOrganizationPermission([PERMISSIONS.ACCOUNTS_TRANSACTIONS_READ]);
  const canEdit = checkOrganizationPermission([PERMISSIONS.ACCOUNTS_TRANSACTIONS_EDIT]);
  const canDelete = checkOrganizationPermission([PERMISSIONS.ACCOUNTS_TRANSACTIONS_DELETE]);

  // ---------- mutation ----------
  const deleteMutation = useMutation({
    mutationFn: posSaleAdjustmentsApi.remove,
    onSuccess: (data) => {
      onNotice(data?.message ?? '');
      // Web refreshes ['transactions']; the note's sale tabs change as well.
      invalidate({ transactions: true, invoices: true, adjustments: true });
    },
    onError: (error) => onNotice(getErrorMessage(error, x.common.somethingWentWrong)),
  });

  const choose = (action: 'document' | 'edit' | 'delete') => {
    setMenuVisible(false);
    setOpen(action);
  };

  if (!canRead && !canEdit && !canDelete) return null;

  return (
    <>
      <Menu
        visible={menuVisible}
        onDismiss={() => setMenuVisible(false)}
        anchor={
          <IconButton
            icon="dots-horizontal"
            accessibilityLabel={tips.actions}
            onPress={() => setMenuVisible(true)}
          />
        }
      >
        {canRead ? (
          <Menu.Item
            leadingIcon="eye-outline"
            title={tips.view}
            onPress={() => choose('document')}
          />
        ) : null}
        {canEdit ? (
          <Menu.Item
            leadingIcon="pencil-outline"
            title={tips.edit}
            onPress={() => choose('edit')}
          />
        ) : null}
        {canDelete ? (
          <Menu.Item
            leadingIcon="delete-outline"
            title={tips.delete}
            titleStyle={{ color: palette.error }}
            onPress={() => choose('delete')}
          />
        ) : null}
      </Menu>

      {/* Web checks the permission again inside each dialog. */}
      {open === 'document' ? (
        canRead ? (
          <AdjustmentDocumentDialog id={transaction.id} type={type} onClose={close} />
        ) : (
          <UnauthorizedDialog onDismiss={close} />
        )
      ) : null}

      {open === 'edit' ? (
        canEdit ? (
          <EditAdjustmentDialog
            id={transaction.id}
            type={type}
            onClose={close}
            onSaved={onNotice}
          />
        ) : (
          <UnauthorizedDialog onDismiss={close} />
        )
      ) : null}

      <ConfirmDialog
        visible={open === 'delete'}
        title={x.adjustments.confirmDeleteTitle}
        message={x.adjustments.confirmDeleteMessage}
        confirmLabel={x.common.yes}
        onCancel={close}
        onConfirm={() => {
          close();
          deleteMutation.mutate({ id: transaction.id, type });
        }}
      />
    </>
  );
}
