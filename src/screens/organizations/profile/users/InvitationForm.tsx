// Port of live-repo organizations/profile/users/{InvitationForm,InvitationQueue}.tsx: look up
// an email and add it to the queue (Add), tick each queued user's roles, then Send Invitations.
// Web's Send button sits under the queue and shows only when the queue has someone; mobile's is
// the dialog's footer button, off while the queue is empty.

import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, Text } from 'react-native-paper';
import * as yup from 'yup';
import { organizationRolesApi } from '../../../../api/modules/organizations/roles/services';
import {
  organizationUsersApi,
  userToInviteFailure,
} from '../../../../api/modules/organizations/users/services';
import type { Organization } from '../../../../auth/types';
import FormDialog from '../../../../components/common/FormDialog';
import TextField from '../../../../components/form/TextField';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { isUnavailableOffline } from '../../../bioProduction/shared/bioReferenceQueries';
import { orgProfileKeys } from '../orgProfileQueries';
import InvitationQueueItem, { type Invitee } from './InvitationQueueItem';

const t = dictionary.organizationProfile.users.actionTail.inviteDialog;
const f = t.form;

// Web's rules for the email field.
const schema = yup.object({
  email: yup
    .string()
    .required(f.validation.required)
    .matches(/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,4}$/i, { message: f.validation.invalid }),
});

type FormValues = yup.InferType<typeof schema>;

export default function InvitationForm({
  organization,
  onDismiss,
  onSent,
}: {
  organization: Organization;
  onDismiss: () => void;
  onSent: (message: string) => void;
}) {
  const { palette } = useAppTheme();
  const queryClient = useQueryClient();
  const [invitees, setInvitees] = useState<Invitee[]>([]);
  // Messages shown inside the dialog (web snackbars while it is open).
  const [notice, setNotice] = useState('');

  const { control, handleSubmit, reset } = useForm<FormValues>({
    resolver: yupResolver(schema),
    defaultValues: { email: '' },
  });

  // ---------- the organization's roles ----------
  const roles = useQuery({
    queryKey: orgProfileKeys.roles(organization.id),
    queryFn: () => organizationRolesApi.list(organization.id),
  });
  const offline = isUnavailableOffline(roles);

  // ---------- add to the queue ----------
  const addInvitee = useMutation({
    mutationFn: ({ email }: FormValues) =>
      organizationUsersApi.userToInvite(organization.id, email),
    onSuccess: (user) => {
      const invitee: Invitee = {
        id: user.id || Date.now(),
        name: user.name,
        email: user.email,
        registered: true,
        roles: (roles.data ?? []).map((role) => ({ id: role.id, name: role.name })),
        selectedRoles: [],
      };
      if (invitees.some((item) => item.email === invitee.email)) {
        // Web keeps the typed email here.
        setNotice(f.messages.alreadyQueued);
      } else {
        setInvitees((current) => [...current, invitee]);
        setNotice(f.messages.success);
        reset();
      }
    },
    onError: (error, { email }) => {
      const failure = userToInviteFailure(error);
      if (failure === 'notFound') {
        // Web queues an unregistered email; the backend sends it an invitation to register.
        const invitee: Invitee = {
          id: Date.now(),
          name: '',
          email,
          registered: false,
          selectedRoles: [],
        };
        if (invitees.some((item) => item.email === invitee.email)) {
          setNotice(f.messages.alreadyQueued);
        } else {
          setNotice(f.messages.notFound);
          setInvitees((current) => [...current, invitee]);
        }
      } else if (failure === 'alreadyMember') {
        setNotice(f.messages.alreadyMember);
      } else {
        setNotice(f.messages.error);
      }
      reset();
    },
  });

  // ---------- send ----------
  const invite = useMutation({
    mutationFn: () =>
      organizationUsersApi.invite(
        organization.id,
        invitees.map((invitee) => ({ id: invitee.id, selectedRoles: invitee.selectedRoles }))
      ),
    onSuccess: () => {
      onSent(f.successMessage);
      void queryClient.invalidateQueries({ queryKey: orgProfileKeys.users.list(organization.id) });
      onDismiss();
    },
    onError: () => setNotice(f.errorMessage),
  });

  const send = () => {
    if (invite.isPending) return;
    // WEB-QUIRK: every queued user needs a role, but an unregistered email shows no roles to
    // tick, so web never sends a queue that holds one until it is removed. Kept.
    if (invitees.some((invitee) => invitee.selectedRoles.length < 1)) {
      setNotice(f.validation.roleRequired);
      return;
    }
    invite.mutate();
  };

  const add = () => {
    if (addInvitee.isPending) return;
    void handleSubmit((values) => addInvitee.mutate(values))();
  };

  return (
    <FormDialog
      title={t.title}
      cancelLabel={dictionary.organizationProfile.users.mobile.cancel}
      submitLabel={f.submitButton}
      submitting={invite.isPending}
      submitDisabled={invitees.length === 0}
      // Web shows skeletons while the roles load.
      loading={roles.isPending && !offline}
      errorMessage={notice}
      onErrorDismiss={() => setNotice('')}
      onDismiss={onDismiss}
      onSubmit={send}
    >
      {offline ? (
        <Text style={{ color: palette.textSecondary }}>
          {dictionary.offline.notAvailableOffline}
        </Text>
      ) : (
        <>
          {/* ---------- email + Add ---------- */}
          <View style={styles.addRow}>
            <View style={styles.flex}>
              <TextField
                control={control}
                name="email"
                label={f.emailLabel}
                placeholder={f.emailPlaceholder}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                returnKeyType="done"
                onSubmitEditing={add}
              />
            </View>
            <Button
              mode="contained"
              loading={addInvitee.isPending}
              disabled={addInvitee.isPending}
              onPress={add}
              style={styles.addButton}
            >
              {f.addButton}
            </Button>
          </View>

          {/* ---------- the queue ---------- */}
          {invitees.map((invitee) => (
            <InvitationQueueItem
              key={invitee.email}
              invitee={invitee}
              onChangeRoles={(selectedRoles) =>
                setInvitees((current) =>
                  current.map((item) =>
                    item.email === invitee.email ? { ...item, selectedRoles } : item
                  )
                )
              }
              onRemove={() =>
                setInvitees((current) => current.filter((item) => item.email !== invitee.email))
              }
            />
          ))}
        </>
      )}
    </FormDialog>
  );
}

const styles = StyleSheet.create({
  addRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  flex: { flex: 1 },
  // Lines the button up with the outlined input under TextField's label.
  addButton: { marginTop: 30 },
});
