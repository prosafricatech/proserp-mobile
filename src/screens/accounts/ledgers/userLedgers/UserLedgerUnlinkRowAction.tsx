import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { isAxiosError } from 'axios';
import { Button, Dialog, IconButton, Portal, Snackbar, Text } from 'react-native-paper';
import { userLedgersApi } from '../../../../api/modules/accounts/userLedgers/services';
import { useAuth } from '../../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary, format } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { invalidateUserLedgerQueries } from '../ledgerQueries';

const action = dictionary.accounts.forms.ledgers.userLedgerAction;
const u = dictionary.accountsExtra.ledgers.userLedgers;

// Web: the backend message, else the error's own message, else the fallback.
const errorMessage = (error: unknown, fallback: string) =>
  (isAxiosError(error) ? (error.response?.data as { message?: string })?.message : undefined) ||
  (error instanceof Error ? error.message : '') ||
  fallback;

type Props = {
  userLedgerId: number;
  userName?: string;
  ledgerName?: string;
  // The list shows the success snackbar: the unlinked row unmounts with its own.
  onNotice: (message: string) => void;
};

// Port of live-repo accounts/ledgers/userLedgers/UserLedgerUnlinkRowAction.tsx: the red
// link-off button (AccountsMasters:Edit) and its confirmation.
export default function UserLedgerUnlinkRowAction({
  userLedgerId,
  userName,
  ledgerName,
  onNotice,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const queryClient = useQueryClient();
  const [openConfirm, setOpenConfirm] = useState(false);
  const [notice, setNotice] = useState('');

  const unlink = useMutation({
    mutationFn: () => userLedgersApi.unlink(userLedgerId),
    onSuccess: (data) => {
      invalidateUserLedgerQueries(queryClient, authOrganization?.organization.id);
      onNotice(data?.message || action.messages.unlinkSuccess);
      setOpenConfirm(false);
    },
    // Web keeps the confirmation open after a failure.
    onError: (error) => setNotice(errorMessage(error, u.unlinkFailed)),
  });

  if (!checkOrganizationPermission(PERMISSIONS.ACCOUNTS_MASTERS_EDIT)) return null;

  return (
    <>
      <IconButton
        icon="link-off"
        size={20}
        iconColor={palette.error}
        accessibilityLabel={dictionary.tooltips.unlinkUserFromLedger}
        onPress={() => setOpenConfirm(true)}
      />

      <Portal>
        <Dialog
          visible={openConfirm}
          onDismiss={() => {
            if (!unlink.isPending) setOpenConfirm(false);
          }}
        >
          <Dialog.Title style={{ textAlign: 'center' }}>{u.confirmUnlinkTitle}</Dialog.Title>
          <Dialog.Content>
            <Text style={{ color: palette.textPrimary }}>
              {format(action.confirm.unlink, {
                user: userName || u.thisUser,
                ledger: ledgerName || u.thisLedger,
              })}
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button disabled={unlink.isPending} onPress={() => setOpenConfirm(false)}>
              {action.buttons.cancel}
            </Button>
            <Button
              mode="contained"
              buttonColor={palette.error}
              loading={unlink.isPending}
              disabled={unlink.isPending}
              onPress={() => unlink.mutate()}
            >
              {u.unlink}
            </Button>
          </Dialog.Actions>
        </Dialog>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')}>
          {notice}
        </Snackbar>
      </Portal>
    </>
  );
}
