// Port of live-repo organizations/profile/users/ActionTail.tsx: the Invite Users button and its
// dialog. Web shows it for the loaded organization (the tab itself needs USERS_INVITE or
// USERS_MANAGE). Web's list / grid buttons are not ported (see UsersTab).

import React, { useState } from 'react';
import { IconButton, Portal, Snackbar } from 'react-native-paper';
import { useAuth } from '../../../../auth/AuthProvider';
import type { Organization } from '../../../../auth/types';
import { dictionary } from '../../../../i18n';
import InvitationForm from './InvitationForm';

const t = dictionary.organizationProfile.users.actionTail;

export default function UsersActionTail({ organization }: { organization: Organization }) {
  const { authOrganization } = useAuth();
  const [formOpen, setFormOpen] = useState(false);
  const [notice, setNotice] = useState('');

  const isAuthOrganization =
    authOrganization?.organization?.id !== undefined &&
    String(authOrganization.organization.id) === String(organization.id);

  if (!isAuthOrganization) return null;

  return (
    <>
      <IconButton
        icon="plus"
        mode="outlined"
        accessibilityLabel={t.inviteUsersTooltip}
        onPress={() => setFormOpen(true)}
      />
      {formOpen ? (
        <InvitationForm
          organization={organization}
          onDismiss={() => setFormOpen(false)}
          onSent={setNotice}
        />
      ) : null}
      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={2800}>
          {notice}
        </Snackbar>
      </Portal>
    </>
  );
}
