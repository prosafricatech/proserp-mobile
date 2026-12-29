// Port of live-repo projectManagement/projects/profile/projectUsers/ProjectUserAction.tsx: the
// row's Detach button and its confirmation. The dialog renders in a Portal, so the project and
// cost center ids come as props (never from useProjectProfile()).
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Button, Dialog, IconButton, Portal, Snackbar, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../../../api/client';
import { costCentersApi } from '../../../../../api/modules/masters/costCenters/services';
import type { ProjectUser } from '../../../../../api/modules/projectManagement/types';
import { useAuth } from '../../../../../auth/AuthProvider';
import { dictionary } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { projectKeys } from '../../../projectQueries';

const core = dictionary.projectManagement.core;
const t = core.projectUsers;

type Props = {
  user: ProjectUser;
  projectId: number;
  costCenterId?: number;
  onNotice: (message: string) => void;
};

export default function ProjectUserItemActions({ user, projectId, costCenterId, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // ---------- detach (web projectsServices.detachUsers) ----------
  const detachMutation = useMutation({
    mutationFn: () => costCentersApi.detachUsers(costCenterId as number, [user.id]),
    onSuccess: (data) => {
      onNotice(data?.message || t.detachSuccess);
      void queryClient.invalidateQueries({
        queryKey: projectKeys.projects.users(organizationId, projectId),
      });
      // Web refreshes only the list; mobile also refreshes the attach picker's exclusions, so a
      // detached user can be attached again at once.
      void queryClient.invalidateQueries({
        queryKey: projectKeys.costCenterUsers(organizationId, costCenterId),
      });
      setDialogOpen(false);
    },
    // Web keeps the dialog open on failure.
    onError: (error) => setErrorMessage(getErrorMessage(error, t.errorOccurred)),
  });

  const close = () => {
    setDialogOpen(false);
    setErrorMessage('');
  };

  return (
    <>
      <IconButton
        icon="link-off"
        iconColor={palette.error}
        accessibilityLabel={dictionary.tooltips.detachUser}
        onPress={() => setDialogOpen(true)}
      />

      {dialogOpen ? (
        <Portal>
          <Dialog visible dismissable={!detachMutation.isPending} onDismiss={close}>
            <Dialog.Title>{t.detachUser}</Dialog.Title>
            <Dialog.Content>
              <Text>
                {t.detachConfirmPrefix}
                <Text style={styles.bold}>{user.name}</Text>
                {t.detachConfirmSuffix}
              </Text>
            </Dialog.Content>
            <Dialog.Actions>
              <Button disabled={detachMutation.isPending} onPress={close}>
                {core.common.cancel}
              </Button>
              <Button
                mode="contained"
                buttonColor={palette.error}
                textColor={palette.primaryContrast}
                loading={detachMutation.isPending}
                disabled={detachMutation.isPending}
                onPress={() => detachMutation.mutate()}
              >
                {detachMutation.isPending ? t.detaching : t.detach}
              </Button>
            </Dialog.Actions>
          </Dialog>

          <Snackbar
            visible={!!errorMessage}
            onDismiss={() => setErrorMessage('')}
            duration={4000}
            style={{ backgroundColor: palette.error }}
          >
            {errorMessage}
          </Snackbar>
        </Portal>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  bold: { fontFamily: fonts.bold },
});
