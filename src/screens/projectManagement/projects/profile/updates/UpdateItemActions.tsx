// Port of live-repo projectManagement/projects/profile/updates/UpdateItemAction.jsx: an update's
// Edit button (EditUpdate loads the update's details, then opens UpdatesForm) and Delete button
// (with a confirmation).
// WEB-QUIRK: no permission checks: web shows both buttons to everyone who can open the project.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton } from 'react-native-paper';
import { getErrorMessage } from '../../../../../api/client';
import { updatesApi } from '../../../../../api/modules/projectManagement/updates/services';
import type {
  Project,
  ProjectUpdate,
  TimelineActivity,
} from '../../../../../api/modules/projectManagement/types';
import { useAuth } from '../../../../../auth/AuthProvider';
import ConfirmDialog from '../../../../../components/common/ConfirmDialog';
import FullScreenDialog from '../../../../../components/common/FullScreenDialog';
import { ErrorState } from '../../../../../components/common/ScreenState';
import { dictionary } from '../../../../../i18n';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { projectKeys } from '../../../projectQueries';
import UpdatesForm from './UpdatesForm';

const u = dictionary.projectManagement.updates;
const tips = dictionary.tooltips;

type Props = {
  update: ProjectUpdate;
  project: Project;
  timelineActivities: TimelineActivity[];
  // The edit form is open (the row stops loading the details meanwhile, as on web).
  editing: boolean;
  onEditingChange: (editing: boolean) => void;
  onNotice: (message: string, isError?: boolean) => void;
};

export default function UpdateItemActions({
  update,
  project,
  timelineActivities,
  editing,
  onEditingChange,
  onNotice,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  // ---------- Delete ----------
  const deleteMutation = useMutation({
    mutationFn: () => updatesApi.remove(update.id),
    onSuccess: (data) => {
      setConfirmingDelete(false);
      // Web invalidates ['projectUpdates']. Mobile also refreshes the executed quantities and
      // what is left on each subcontract. (The deleted update's details are left alone: reloading
      // them would only fail.)
      void queryClient.invalidateQueries({
        queryKey: projectKeys.updates.list(organizationId, project.id),
      });
      void queryClient.invalidateQueries({
        queryKey: projectKeys.timelineActivities(organizationId, project.id),
      });
      void queryClient.invalidateQueries({
        queryKey: projectKeys.subcontracts.options(organizationId, project.id),
      });
      if (data?.message) onNotice(data.message);
    },
    onError: (error) => {
      setConfirmingDelete(false);
      onNotice(getErrorMessage(error), true);
    },
  });

  return (
    <>
      <View style={styles.actions}>
        <IconButton
          icon="pencil-outline"
          iconColor={palette.primary}
          size={20}
          accessibilityLabel={tips.edit}
          onPress={() => onEditingChange(true)}
        />
        <IconButton
          icon="delete-outline"
          iconColor={palette.error}
          size={20}
          accessibilityLabel={tips.delete}
          onPress={() => setConfirmingDelete(true)}
        />
      </View>

      {editing ? (
        <EditUpdate
          updateId={update.id}
          project={project}
          timelineActivities={timelineActivities}
          onClose={() => onEditingChange(false)}
          onNotice={onNotice}
        />
      ) : null}

      <ConfirmDialog
        visible={confirmingDelete}
        title={dictionary.projectManagement.core.common.confirmDelete}
        message={u.list.confirmDeleteText}
        confirming={deleteMutation.isPending}
        onCancel={() => setConfirmingDelete(false)}
        onConfirm={() => deleteMutation.mutate()}
      />
    </>
  );
}

// Web EditUpdate: the form opens on fresh details (web shows a skeleton while they load).
function EditUpdate({
  updateId,
  project,
  timelineActivities,
  onClose,
  onNotice,
}: {
  updateId: number;
  project: Project;
  timelineActivities: TimelineActivity[];
  onClose: () => void;
  onNotice: (message: string, isError?: boolean) => void;
}) {
  const { authOrganization } = useAuth();
  const details = useQuery({
    queryKey: projectKeys.updates.detail(authOrganization?.organization.id, updateId),
    queryFn: () => updatesApi.details(updateId),
    refetchOnMount: 'always',
  });

  // Once the form is open, a later refetch does not replace it (and the input typed in it).
  if (!details.isFetchedAfterMount || (details.isFetching && !details.data)) {
    return (
      <FullScreenDialog
        title={u.form.titles.edit}
        closeLabel={tips.close}
        onDismiss={onClose}
        loading
      />
    );
  }

  // Web would open an empty "new update" form here; mobile says why the update did not load.
  if (!details.data) {
    return (
      <FullScreenDialog title={u.form.titles.edit} closeLabel={tips.close} onDismiss={onClose}>
        <ErrorState error={details.error} onRetry={() => void details.refetch()} />
      </FullScreenDialog>
    );
  }

  return (
    <UpdatesForm
      update={details.data}
      project={project}
      timelineActivities={timelineActivities}
      onClose={onClose}
      onNotice={onNotice}
    />
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', justifyContent: 'flex-end' },
});
