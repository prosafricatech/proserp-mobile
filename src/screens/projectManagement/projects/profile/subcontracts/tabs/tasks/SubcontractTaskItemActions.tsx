// Port of live-repo projectManagement/projects/profile/subcontracts/tabs/tasks/
// SubContractTaskItemAction.jsx: a subcontract task's menu. Edit (ProjectSubcontracts:Edit) opens
// the task form; Delete (ProjectSubcontracts:Delete) asks first.
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { IconButton, Menu } from 'react-native-paper';
import { getErrorMessage } from '../../../../../../../api/client';
import { subcontractsApi } from '../../../../../../../api/modules/projectManagement/subcontracts/services';
import type {
  Subcontract,
  SubcontractTask,
  TimelineActivity,
} from '../../../../../../../api/modules/projectManagement/types';
import { useAuth } from '../../../../../../../auth/AuthProvider';
import ConfirmDialog from '../../../../../../../components/common/ConfirmDialog';
import { PERMISSIONS } from '../../../../../../../constants/permissions';
import { dictionary } from '../../../../../../../i18n';
import { useAppTheme } from '../../../../../../../theme/ThemeProvider';
import { projectKeys } from '../../../../../projectQueries';
import SubcontractTaskForm, { existingProjectTasks } from './SubcontractTaskForm';

const t = dictionary.projectManagement.subcontracts.subcontractTasks;
const core = dictionary.projectManagement.core;
const tips = dictionary.tooltips;

type Props = {
  subcontract: Subcontract;
  projectId: number;
  timelineActivities: TimelineActivity[];
  subcontractTask: SubcontractTask;
  subcontractTasks: SubcontractTask[];
  onNotice: (message: string, isError?: boolean) => void;
};

export default function SubcontractTaskItemActions({
  subcontract,
  projectId,
  timelineActivities,
  subcontractTask,
  subcontractTasks,
  onNotice,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const [menuVisible, setMenuVisible] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const canEdit = checkOrganizationPermission(PERMISSIONS.PROJECT_SUBCONTRACTS_EDIT);
  const canDelete = checkOrganizationPermission(PERMISSIONS.PROJECT_SUBCONTRACTS_DELETE);

  // ---------- delete (web deleteSubContractTask) ----------
  const deleteMutation = useMutation({
    mutationFn: () => subcontractsApi.removeTask(subcontractTask.id),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({
        queryKey: projectKeys.subcontracts.tasks(organizationId, subcontract.id),
      });
      // Web refreshes only the tasks; the subcontract's contract sum changes too, as after a
      // task is added or edited.
      void queryClient.invalidateQueries({
        queryKey: projectKeys.subcontracts.list(organizationId, projectId),
      });
      onNotice(data?.message || dictionary.masters.common.deleted);
    },
    onError: (error) => onNotice(getErrorMessage(error), true),
  });

  // Web renders an empty menu when neither action is allowed; mobile hides it.
  if (!canEdit && !canDelete) {
    return null;
  }

  return (
    <>
      <Menu
        visible={menuVisible}
        onDismiss={() => setMenuVisible(false)}
        anchor={
          <IconButton
            icon="dots-horizontal"
            accessibilityLabel={tips.actions}
            disabled={deleteMutation.isPending}
            onPress={() => setMenuVisible(true)}
          />
        }
      >
        {canEdit ? (
          <Menu.Item
            leadingIcon="pencil-outline"
            title={core.common.edit}
            onPress={() => {
              setMenuVisible(false);
              setEditOpen(true);
            }}
          />
        ) : null}
        {canDelete ? (
          <Menu.Item
            leadingIcon="delete-outline"
            title={core.common.delete}
            titleStyle={{ color: palette.error }}
            onPress={() => {
              setMenuVisible(false);
              setConfirmingDelete(true);
            }}
          />
        ) : null}
      </Menu>

      {editOpen ? (
        <SubcontractTaskForm
          subcontract={subcontract}
          projectId={projectId}
          timelineActivities={timelineActivities}
          existingTasks={existingProjectTasks(subcontractTasks)}
          subcontractTask={subcontractTask}
          onClose={() => setEditOpen(false)}
          onNotice={onNotice}
        />
      ) : null}

      {/* Web closes the confirmation, then deletes. */}
      <ConfirmDialog
        visible={confirmingDelete}
        title={core.common.confirmDelete}
        message={t.confirmDeleteText}
        confirmLabel={core.common.delete}
        onCancel={() => setConfirmingDelete(false)}
        onConfirm={() => {
          setConfirmingDelete(false);
          deleteMutation.mutate();
        }}
      />
    </>
  );
}
