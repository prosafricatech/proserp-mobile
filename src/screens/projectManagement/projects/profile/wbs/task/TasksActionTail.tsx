// Port of live-repo projectManagement/projects/profile/wbs/task/TasksActionTail.jsx: the "Add
// {activity} Task" button of an expanded activity card (Projects:Edit) and its form.
import React, { useState } from 'react';
import { IconButton } from 'react-native-paper';
import type { TimelineActivity } from '../../../../../../api/modules/projectManagement/types';
import { useAuth } from '../../../../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../../../../constants/permissions';
import { dictionary, format } from '../../../../../../i18n';
import { useAppTheme } from '../../../../../../theme/ThemeProvider';
import TasksForm from './TasksForm';

const w = dictionary.projectManagement.wbs;

type Props = {
  activity: TimelineActivity;
  onNotice: (message: string) => void;
};

export default function TasksActionTail({ activity, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { checkOrganizationPermission } = useAuth();
  const [openDialog, setOpenDialog] = useState(false);

  if (!checkOrganizationPermission(PERMISSIONS.PROJECTS_EDIT)) {
    return null;
  }

  return (
    <>
      <IconButton
        icon="checkbox-marked-circle-plus-outline"
        iconColor={palette.primary}
        accessibilityLabel={format(w.task.addTaskFor, { name: activity?.name })}
        onPress={() => setOpenDialog(true)}
      />
      {openDialog ? (
        <TasksForm activity={activity} onClose={() => setOpenDialog(false)} onNotice={onNotice} />
      ) : null}
    </>
  );
}
