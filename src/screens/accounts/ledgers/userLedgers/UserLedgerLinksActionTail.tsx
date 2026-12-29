import { useMutation, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Dialog, IconButton, Portal, Snackbar, Text } from 'react-native-paper';
import type { CreatedLedger } from '../../../../api/modules/accounts/ledgers/services';
import { userLedgersApi } from '../../../../api/modules/accounts/userLedgers/services';
import type { OrganizationUser } from '../../../../api/modules/masters/types';
import { useAuth } from '../../../../auth/AuthProvider';
import LedgerSelect from '../../../../components/form/LedgerSelect';
import UsersSelector from '../../../../components/form/UsersSelector';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import LedgerForm from '../forms/LedgerForm';
import { invalidateUserLedgerQueries } from '../ledgerQueries';

const action = dictionary.accounts.forms.ledgers.userLedgerAction;
const u = dictionary.accountsExtra.ledgers.userLedgers;

type PickedLedger = { id: number; name: string };

// Web: the backend message, else the error's own message, else the fallback.
const errorMessage = (error: unknown, fallback: string) =>
  (isAxiosError(error) ? (error.response?.data as { message?: string })?.message : undefined) ||
  (error instanceof Error ? error.message : '') ||
  fallback;

// Web's warning text with the user and ledger names in bold.
function BoldNames({ template, values }: { template: string; values: Record<string, string> }) {
  return (
    <>
      {template.split(/(\{\w+\})/).map((part, index) => {
        const key = part.match(/^\{(\w+)\}$/)?.[1];
        return key && key in values ? (
          <Text key={index} style={styles.bold}>
            {values[key]}
          </Text>
        ) : (
          part
        );
      })}
    </>
  );
}

// Port of live-repo accounts/ledgers/userLedgers/UserLedgerLinksActionTail.tsx: the link button
// (AccountsMasters:Edit) and its "Link User" dialog. The ledger picker can quick add a ledger
// with the full ledger form, which then becomes the picked ledger.
export default function UserLedgerLinksActionTail() {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const queryClient = useQueryClient();
  const [openDialog, setOpenDialog] = useState(false);
  const [openQuickAdd, setOpenQuickAdd] = useState(false);
  // WEB-QUIRK: Cancel keeps the picked user and ledger for the next time the dialog opens.
  const [selectedUser, setSelectedUser] = useState<OrganizationUser | null>(null);
  const [selectedLedger, setSelectedLedger] = useState<PickedLedger | null>(null);
  const [addedLedger, setAddedLedger] = useState<CreatedLedger | null>(null);
  const [notice, setNotice] = useState('');

  const link = useMutation({
    mutationFn: async () => {
      if (!selectedUser?.id || !selectedLedger?.id) throw new Error(u.selectUserAndLedger);
      return userLedgersApi.link({
        user_id: Number(selectedUser.id),
        ledger_id: selectedLedger.id,
        type: 'imprest',
      });
    },
    onSuccess: (data) => {
      invalidateUserLedgerQueries(queryClient, authOrganization?.organization.id);
      setNotice(data?.message || action.messages.linkSuccess);
      setSelectedLedger(null);
      setSelectedUser(null);
      setOpenDialog(false);
    },
    onError: (error) => setNotice(errorMessage(error, u.linkFailed)),
  });

  if (!checkOrganizationPermission(PERMISSIONS.ACCOUNTS_MASTERS_EDIT)) return null;

  const disabled = !selectedUser?.id || !selectedLedger?.id;

  return (
    <>
      <IconButton
        icon="link-variant"
        mode="contained"
        accessibilityLabel={dictionary.tooltips.linkUserToLedger}
        onPress={() => setOpenDialog(true)}
      />

      <Portal>
        <Dialog
          visible={openDialog}
          onDismiss={() => {
            if (!link.isPending) setOpenDialog(false);
          }}
        >
          <Dialog.Title style={styles.center}>{u.linkTitle}</Dialog.Title>
          <Dialog.Content style={styles.content}>
            <UsersSelector
              label={action.labels.selectUser}
              value={selectedUser}
              onChange={setSelectedUser}
            />
            <View style={styles.row}>
              <View style={styles.flex}>
                <LedgerSelect
                  value={selectedLedger?.id}
                  addedLedger={addedLedger}
                  onChange={(ledger) => setSelectedLedger(ledger)}
                />
              </View>
              <IconButton
                icon="plus"
                mode="outlined"
                style={styles.sideButton}
                accessibilityLabel={dictionary.tooltips.quickAddLedger}
                onPress={() => setOpenQuickAdd(true)}
              />
            </View>
            {selectedUser?.name && selectedLedger?.name ? (
              <View
                style={[
                  styles.warning,
                  { borderColor: palette.warning, backgroundColor: palette.background },
                ]}
              >
                <Text style={{ color: palette.textPrimary }}>
                  <BoldNames
                    template={u.aboutToLink}
                    values={{ user: selectedUser.name, ledger: selectedLedger.name }}
                  />
                </Text>
              </View>
            ) : null}
          </Dialog.Content>
          <Dialog.Actions>
            <Button disabled={link.isPending} onPress={() => setOpenDialog(false)}>
              {action.buttons.cancel}
            </Button>
            <Button
              mode="contained"
              icon="link-variant"
              loading={link.isPending}
              disabled={disabled || link.isPending}
              onPress={() => link.mutate()}
            >
              {u.link}
            </Button>
          </Dialog.Actions>
        </Dialog>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')}>
          {notice}
        </Snackbar>
      </Portal>

      {openQuickAdd ? (
        <LedgerForm
          isQuickAdd
          onClose={() => setOpenQuickAdd(false)}
          onAdded={(ledger) => {
            setAddedLedger(ledger);
            setSelectedLedger(ledger);
          }}
          onNotice={setNotice}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  center: { textAlign: 'center' },
  content: { gap: 12 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 4 },
  flex: { flex: 1 },
  // Lines the side button up with the input (the field label sits above it).
  sideButton: { marginTop: 25 },
  warning: { borderWidth: 1, borderRadius: 8, padding: 12 },
  bold: { fontFamily: fonts.bold },
});
