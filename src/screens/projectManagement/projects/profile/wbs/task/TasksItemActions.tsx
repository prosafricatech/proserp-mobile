// Port of live-repo projectManagement/projects/profile/wbs/task/TasksItemAction.jsx: a task's
// actions menu: view (everyone), edit (Projects:Edit) and delete (Projects:Delete).
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Icon, IconButton, Menu } from 'react-native-paper';
import { getErrorMessage } from '../../../../../../api/client';
import type {
  ProjectTask,
  TimelineActivity,
} from '../../../../../../api/modules/projectManagement/types';
import { wbsApi } from '../../../../../../api/modules/projectManagement/wbs/services';
import { useAuth } from '../../../../../../auth/AuthProvider';
import ConfirmDialog from '../../../../../../components/common/ConfirmDialog';
import { PERMISSIONS } from '../../../../../../constants/permissions';
import { dictionary } from '../../../../../../i18n';
import { useAppTheme } from '../../../../../../theme/ThemeProvider';
import { projectKeys } from '../../../../projectQueries';
import { useProjectProfile } from '../../ProjectProfileProvider';
import TasksForm from './TasksForm';
import TaskView from './TaskView';

const w = dictionary.projectManagement.wbs;
const tips = dictionary.tooltips;
const common = dictionary.masters.common;

type Props = {
  task: ProjectTask;
  activity: TimelineActivity;
  onNotice: (message: string) => void;
};

export default function TasksItemActions({ task, activity, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const { projectId } = useProjectProfile();
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const [openEditDialog, setOpenEditDialog] = useState(false);
  const [openViewDialog, setOpenViewDialog] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const canEdit = checkOrganizationPermission(PERMISSIONS.PROJECTS_EDIT);
  const canDelete = checkOrganizationPermission(PERMISSIONS.PROJECTS_DELETE);

  // ---------- Delete mutation ----------
  const deleteMutation = useMutation({
    mutationFn: () => wbsApi.removeTask(task.id),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({
        queryKey: projectKeys.timelineActivities(authOrganization?.organization.id, projectId),
      });
      onNotice(data?.message || common.deleted);
    },
    onError: (error) => onNotice(getErrorMessage(error, w.mobile.somethingWentWrong)),
  });

  const pick = (open: () => void) => {
    setMenuOpen(false);
    open();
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
          />
        }
      >
        <Menu.Item
          leadingIcon="eye-outline"
          title={w.common.view}
          onPress={() => pick(() => setOpenViewDialog(true))}
        />
        {canEdit ? (
          <Menu.Item
            leadingIcon="pencil-outline"
            title={w.common.edit}
            onPress={() => pick(() => setOpenEditDialog(true))}
          />
        ) : null}
        {canDelete ? (
          <Menu.Item
            // Web colours only the delete icon (DeleteOutlined color='error').
            leadingIcon={({ size }) => (
              <Icon source="delete-outline" size={size} color={palette.error} />
            )}
            title={w.common.delete}
            disabled={deleteMutation.isPending}
            onPress={() => pick(() => setConfirmDelete(true))}
          />
        ) : null}
      </Menu>

      {openEditDialog ? (
        <TasksForm
          task={task}
          activity={activity}
          onClose={() => setOpenEditDialog(false)}
          onNotice={onNotice}
        />
      ) : null}
      {openViewDialog ? (
        <TaskView task={task} activity={activity} onClose={() => setOpenViewDialog(false)} />
      ) : null}

      {confirmDelete ? (
        <ConfirmDialog
          visible
          title={w.common.confirmDelete}
          message={w.task.confirmDeleteText}
          confirmLabel={w.common.delete}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={() => {
            setConfirmDelete(false);
            deleteMutation.mutate();
          }}
        />
      ) : null}
    </>
  );
}
