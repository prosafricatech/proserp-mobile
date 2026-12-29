import { useNavigation, type NavigationProp } from '@react-navigation/native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { IconButton, Menu, Portal, Snackbar } from 'react-native-paper';
import {
  bankReconciliationApi,
  type BankAccount,
} from '../../../../api/modules/accounts/bankReconciliation/services';
import { useAuth } from '../../../../auth/AuthProvider';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary, format } from '../../../../i18n';
import type { DrawerParamList } from '../../../../navigation/AppDrawer';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { bankReconciliationKeys, responseMessage } from '../bankReconciliationQueries';
import BankAccountForm from '../forms/BankAccountForm';

const t = dictionary.accountsExtra.bankReconciliation.accounts;

// Port of live-repo accounts/bankReconciliation/list/BankAccountListItemAction.tsx: Reconcile for
// everyone, Edit and Delete behind their BankReconciliation permissions.
export default function BankAccountListItemAction({ bankAccount }: { bankAccount: BankAccount }) {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  // Called here, in the screen tree; the menu items run inside the Menu's portal.
  const navigation = useNavigation<NavigationProp<DrawerParamList>>();
  const [menuOpen, setMenuOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [notice, setNotice] = useState('');

  const canEdit = checkOrganizationPermission(PERMISSIONS.BANK_RECONCILIATION_EDIT);
  const canDelete = checkOrganizationPermission(PERMISSIONS.BANK_RECONCILIATION_DELETE);

  // ---- Delete ----
  const deleteMutation = useMutation({
    mutationFn: () => bankReconciliationApi.deleteBankAccount(bankAccount.id),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({
        queryKey: bankReconciliationKeys.bankAccounts(organizationId),
      });
      // The ledger can be linked to a bank account again.
      void queryClient.invalidateQueries({
        queryKey: bankReconciliationKeys.eligibleLedgers(organizationId),
      });
      setNotice(data.message ?? '');
    },
    onError: (error) => setNotice(responseMessage(error, t.deleteFailed)),
  });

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
        <Menu.Item
          leadingIcon="swap-horizontal"
          title={t.reconcile}
          onPress={() => {
            setMenuOpen(false);
            navigation.navigate('BankReconciliationWorkspace', { bankAccountId: bankAccount.id });
          }}
        />
        {canEdit ? (
          <Menu.Item
            leadingIcon="pencil-outline"
            title={t.edit}
            onPress={() => {
              setMenuOpen(false);
              setEditOpen(true);
            }}
          />
        ) : null}
        {canDelete ? (
          <Menu.Item
            leadingIcon="delete-outline"
            title={t.delete}
            titleStyle={{ color: palette.error }}
            onPress={() => {
              setMenuOpen(false);
              setConfirmDelete(true);
            }}
          />
        ) : null}
      </Menu>
      {editOpen ? (
        <BankAccountForm
          bankAccount={bankAccount}
          onClose={() => setEditOpen(false)}
          onSaved={setNotice}
        />
      ) : null}
      {confirmDelete ? (
        <ConfirmDialog
          visible
          title={t.confirmDeleteTitle}
          message={format(t.confirmDeleteMessage, { name: bankAccount.ledger?.name ?? '' })}
          confirmLabel={t.yes}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={() => {
            setConfirmDelete(false);
            deleteMutation.mutate();
          }}
        />
      ) : null}
      {/* Mounted only with a message: every row of the list has one. */}
      {notice ? (
        <Portal>
          <Snackbar visible onDismiss={() => setNotice('')} duration={2800}>
            {notice}
          </Snackbar>
        </Portal>
      ) : null}
    </>
  );
}
