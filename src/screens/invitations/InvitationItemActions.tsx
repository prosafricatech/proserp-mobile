// Port of the ItemAction menu and respondToInvitation of live-repo
// invitations/InvitationListItem.tsx: Accept or Decline an invitation, each after web's
// confirmation, then the server's message (or web's "Response recorded"). Web checks no
// permission. Web stays on the page afterwards, and so does mobile.
//
// Deviations: web closes the confirmation before the request runs; here it shows the request
// running and closes when it ends. On a failure web always shows "Something went wrong"; here
// the server's reason shows when it gives one.

import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Icon, IconButton, Menu } from 'react-native-paper';
import { getErrorMessage } from '../../api/client';
import { invitationsApi, type Invitation } from '../../api/modules/invitations/services';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { dictionary, format } from '../../i18n';
import { useAppTheme } from '../../theme/ThemeProvider';
import { invitationKeys, organizationsListKey } from './invitationsQueries';

const t = dictionary.admin.invitations;
const tips = dictionary.tooltips;

type Props = {
  organization: Invitation;
  /** Shows a message in the list's snackbar, which stays when the answered invitation goes. */
  onNotice: (message: string) => void;
};

export default function InvitationItemActions({ organization, onNotice }: Props) {
  const { palette } = useAppTheme();
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirm, setConfirm] = useState<'accept' | 'decline' | null>(null);
  const names = { organizationName: organization.name };

  // ---------- Respond (web respondToInvitation) ----------
  const respond = useMutation({
    mutationFn: (response: boolean) => invitationsApi.respond(organization.id, response),
    onSuccess: (data) => onNotice(data?.message || t.responseRecorded),
    onError: (error) => onNotice(getErrorMessage(error, t.somethingWentWrong)),
    onSettled: (_data, _error, response) => {
      setConfirm(null);
      // Web refreshes ['invitations'] in a `finally`, so after a failure too.
      void queryClient.invalidateQueries({ queryKey: invitationKeys.all });
      // Mobile: the Organizations screen stays mounted, so its list learns of the joined
      // organization here (web loads it afresh when /organizations opens).
      if (response) void queryClient.invalidateQueries({ queryKey: organizationsListKey });
    },
  });

  const choose = (action: 'accept' | 'decline') => () => {
    setMenuOpen(false);
    setConfirm(action);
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
          leadingIcon={({ size }) => (
            <Icon source="account-plus-outline" size={size} color={palette.success} />
          )}
          title={t.accept}
          disabled={respond.isPending}
          onPress={choose('accept')}
        />
        <Menu.Item
          leadingIcon={({ size }) => (
            <Icon source="minus-circle" size={size} color={palette.error} />
          )}
          title={t.decline}
          disabled={respond.isPending}
          onPress={choose('decline')}
        />
      </Menu>

      <ConfirmDialog
        visible={confirm === 'accept'}
        title={t.acceptTitle}
        message={format(t.acceptMessage, names)}
        confirmLabel={t.yes}
        confirming={respond.isPending}
        onCancel={() => setConfirm(null)}
        onConfirm={() => respond.mutate(true)}
      />
      <ConfirmDialog
        visible={confirm === 'decline'}
        title={format(t.declineTitle, names)}
        message={t.declineMessage}
        confirmLabel={t.yes}
        confirming={respond.isPending}
        onCancel={() => setConfirm(null)}
        onConfirm={() => respond.mutate(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  button: { margin: 0, width: 44, height: 44 },
});
