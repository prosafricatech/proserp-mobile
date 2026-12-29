// Port of live-repo projectManagement/projects/profile/projectUsers/ProjectUsersForm.jsx: attach
// organization users to the project's team (its cost center's users). Users already on the
// cost center are left out of the picker. Web calls axios directly here; mobile goes through
// costCentersApi. Render it only while open. It renders in a Portal, so the project and cost
// center ids come as props (never from useProjectProfile()).
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Button, Dialog, Portal, Snackbar } from 'react-native-paper';
import { getFieldErrors } from '../../../../../api/client';
import { costCentersApi } from '../../../../../api/modules/masters/costCenters/services';
import type { OrganizationUser } from '../../../../../api/modules/masters/types';
import { useAuth } from '../../../../../auth/AuthProvider';
import UsersSelector from '../../../../../components/form/UsersSelector';
import { dictionary } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { projectKeys } from '../../../projectQueries';

const t = dictionary.projectManagement.core.projectUsersForm;

const NO_USERS: OrganizationUser[] = [];

type Props = {
  projectId: number;
  costCenterId?: number;
  onClose: () => void;
  onNotice: (message: string) => void;
};

export default function ProjectUsersForm({ projectId, costCenterId, onClose, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const [selectedUsers, setSelectedUsers] = useState<OrganizationUser[]>([]);
  const [fieldError, setFieldError] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // ---------- users already on the cost center (web ['cost-center-users', id]) ----------
  const costCenterUsersQuery = useQuery({
    queryKey: projectKeys.costCenterUsers(organizationId, costCenterId),
    queryFn: () => costCentersApi.users(costCenterId as number),
    enabled: !!costCenterId,
  });

  // ---------- attach ----------
  const mutation = useMutation({
    mutationFn: () =>
      costCentersApi.attachUsers(
        costCenterId as number,
        selectedUsers.map((user) => user.id)
      ),
    onSuccess: () => {
      // Web shows its own message here, not the backend's.
      onNotice(t.messages.attached);
      // Web invalidates ['projectUsers'] and ['cost-center-users'].
      void queryClient.invalidateQueries({
        queryKey: projectKeys.projects.users(organizationId, projectId),
      });
      void queryClient.invalidateQueries({
        queryKey: projectKeys.costCenterUsers(organizationId, costCenterId),
      });
      onClose();
    },
    onError: (error) => {
      setFieldError(getFieldErrors(error).user_ids ?? '');
      // Web shows "Operation failed" whatever the backend answers.
      setErrorMessage(t.messages.failed);
    },
  });

  return (
    <Portal>
      <Dialog visible dismissable={!mutation.isPending} onDismiss={onClose}>
        <Dialog.Title style={[styles.title, { color: palette.textPrimary }]}>
          {t.titles.attachUsers}
        </Dialog.Title>
        <Dialog.Content>
          <UsersSelector
            multiple
            label={t.labels.selectUsers}
            excludeUsers={costCenterUsersQuery.data ?? NO_USERS}
            value={selectedUsers}
            error={fieldError}
            onChange={(users) => {
              setSelectedUsers(users);
              setFieldError('');
            }}
          />
        </Dialog.Content>
        <Dialog.Actions>
          <Button mode="outlined" disabled={mutation.isPending} onPress={onClose}>
            {t.buttons.cancel}
          </Button>
          <Button
            mode="contained"
            buttonColor={palette.success}
            textColor={palette.primaryContrast}
            loading={mutation.isPending}
            disabled={selectedUsers.length === 0 || mutation.isPending}
            onPress={() => mutation.mutate()}
          >
            {t.buttons.attach}
          </Button>
        </Dialog.Actions>
      </Dialog>

      {/* Web keeps the dialog open on failure; the message shows above it. */}
      <Snackbar
        visible={!!errorMessage}
        onDismiss={() => setErrorMessage('')}
        duration={4000}
        style={{ backgroundColor: palette.error }}
      >
        {errorMessage}
      </Snackbar>
    </Portal>
  );
}

const styles = StyleSheet.create({
  title: { textAlign: 'center', fontFamily: fonts.bold },
});
