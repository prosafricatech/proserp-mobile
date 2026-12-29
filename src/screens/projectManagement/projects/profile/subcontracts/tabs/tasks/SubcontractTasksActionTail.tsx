// Port of live-repo projectManagement/projects/profile/subcontracts/tabs/tasks/
// SubContractTasksActionTail.jsx: the add task button (ProjectSubcontracts:Edit) that opens the
// subcontract task form.
import React, { useState } from 'react';
import { IconButton } from 'react-native-paper';
import type {
  Subcontract,
  SubcontractTask,
  TimelineActivity,
} from '../../../../../../../api/modules/projectManagement/types';
import { useAuth } from '../../../../../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../../../../../constants/permissions';
import { dictionary } from '../../../../../../../i18n';
import SubcontractTaskForm, { existingProjectTasks } from './SubcontractTaskForm';

const tips = dictionary.tooltips;

type Props = {
  subcontract: Subcontract;
  projectId: number;
  timelineActivities: TimelineActivity[];
  subcontractTasks: SubcontractTask[] | undefined;
  onNotice: (message: string) => void;
};

export default function SubcontractTasksActionTail({
  subcontract,
  projectId,
  timelineActivities,
  subcontractTasks,
  onNotice,
}: Props) {
  const { checkOrganizationPermission } = useAuth();
  const [openDialog, setOpenDialog] = useState(false);

  if (!checkOrganizationPermission(PERMISSIONS.PROJECT_SUBCONTRACTS_EDIT)) {
    return null;
  }

  return (
    <>
      <IconButton
        icon="checkbox-marked-circle-plus-outline"
        mode="outlined"
        accessibilityLabel={tips.addNewTask}
        onPress={() => setOpenDialog(true)}
      />
      {openDialog ? (
        <SubcontractTaskForm
          subcontract={subcontract}
          projectId={projectId}
          timelineActivities={timelineActivities}
          existingTasks={existingProjectTasks(subcontractTasks)}
          onClose={() => setOpenDialog(false)}
          onNotice={onNotice}
        />
      ) : null}
    </>
  );
}
