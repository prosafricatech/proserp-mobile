import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Icon, IconButton, Menu } from 'react-native-paper';
import { getErrorMessage } from '../../../../api/client';
import { ledgersApi, type LedgerListRow } from '../../../../api/modules/accounts/ledgers/services';
import { useAuth } from '../../../../auth/AuthProvider';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import TransferFormDialog from '../../transactions/transfers/TransferFormDialog';
import LedgerForm from '../forms/LedgerForm';
import { invalidateLedgerQueries } from '../ledgerQueries';
import LedgerStatementDialog from './ledgerStatement/LedgerStatementDialog';

const t = dictionary.accountsExtra.ledgers.actions;

type OpenDialog = 'edit' | 'statement' | 'fundTransfer' | null;

// Port of live-repo accounts/ledgers/list/LedgerListItemAction.tsx: the row menu with Edit,
// Statement, Fund Transfer and Delete, each behind web's conditions. Ledgers 1-10 are the
// system ledgers: they cannot be edited or deleted.
export default function LedgerListItemAction({
  ledger,
  onNotice,
}: {
  ledger: LedgerListRow;
  // The list shows the snackbars: a deleted row unmounts with its own.
  onNotice: (message: string) => void;
}) {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const [openDialog, setOpenDialog] = useState<OpenDialog>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // ===== Visibility (web menuItems) =====
  const canEdit = ledger.id > 10 && checkOrganizationPermission(PERMISSIONS.ACCOUNTS_MASTERS_EDIT);
  const canFundTransfer =
    !!ledger.is_cash_or_bank &&
    ledger.balance?.side === 'DR' &&
    (ledger.balance?.amount ?? 0) > 0 &&
    checkOrganizationPermission(PERMISSIONS.FUND_TRANSFERS_CREATE);
  const canDelete =
    ledger.balance?.amount === 0 &&
    ledger.id > 10 &&
    checkOrganizationPermission(PERMISSIONS.ACCOUNTS_MASTERS_DELETE);

  // ===== Delete =====
  const deleteLedger = useMutation({
    mutationFn: () => ledgersApi.remove(ledger.id),
    onSuccess: (data) => {
      invalidateLedgerQueries(queryClient, organizationId);
      if (data?.message) onNotice(data.message);
    },
    onError: (error) => onNotice(getErrorMessage(error)),
  });

  const open = (dialog: Exclude<OpenDialog, null>) => {
    setMenuOpen(false);
    setOpenDialog(dialog);
  };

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
        {canEdit ? (
          <Menu.Item leadingIcon="pencil-outline" title={t.edit} onPress={() => open('edit')} />
        ) : null}
        <Menu.Item
          leadingIcon="timeline-text-outline"
          title={t.statement}
          onPress={() => open('statement')}
        />
        {canFundTransfer ? (
          <Menu.Item
            leadingIcon="swap-horizontal"
            title={t.fundTransfer}
            onPress={() => open('fundTransfer')}
          />
        ) : null}
        {canDelete ? (
          <Menu.Item
            leadingIcon={({ size }) => (
              <Icon source="delete-outline" size={size} color={palette.error} />
            )}
            title={t.delete}
            onPress={() => {
              setMenuOpen(false);
              setConfirmDelete(true);
            }}
          />
        ) : null}
      </Menu>

      {openDialog === 'edit' ? (
        <LedgerForm ledger={ledger} onClose={() => setOpenDialog(null)} onNotice={onNotice} />
      ) : null}
      {openDialog === 'statement' ? (
        <LedgerStatementDialog
          ledger={{
            id: ledger.id,
            name: ledger.name,
            increasesWith: ledger.increasesWith,
            currency: ledger.currency ?? null,
          }}
          onClose={() => setOpenDialog(null)}
        />
      ) : null}
      {openDialog === 'fundTransfer' ? (
        <TransferFormDialog
          defaultCreditLedgerId={ledger.id}
          defaultAmount={ledger.balance?.amount}
          onClose={() => setOpenDialog(null)}
          onNotice={onNotice}
        />
      ) : null}

      {/* Web closes the confirmation as soon as Yes is pressed, then deletes. */}
      <ConfirmDialog
        visible={confirmDelete}
        title={t.confirmDeleteTitle}
        message={t.confirmDeleteMessage}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          deleteLedger.mutate();
        }}
      />
    </>
  );
}
