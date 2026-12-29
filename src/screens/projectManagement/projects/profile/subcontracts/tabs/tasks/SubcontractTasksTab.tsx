// Port of live-repo projectManagement/projects/profile/subcontracts/tabs/tasks/SubContractTaskTab.jsx:
// the subcontract's tasks (GET /project-subcontract/{id}/tasks, a plain array fetched once the row
// is expanded) under the add task button.
import { useQuery } from '@tanstack/react-query';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { subcontractsApi } from '../../../../../../../api/modules/projectManagement/subcontracts/services';
import type {
  Subcontract,
  TimelineActivity,
} from '../../../../../../../api/modules/projectManagement/types';
import { useAuth } from '../../../../../../../auth/AuthProvider';
import { ErrorState } from '../../../../../../../components/common/ScreenState';
import { projectKeys } from '../../../../../projectQueries';
import SubcontractTasksActionTail from './SubcontractTasksActionTail';
import SubcontractTasksListItem from './SubcontractTasksListItem';

type Props = {
  subcontract: Subcontract;
  projectId: number;
  timelineActivities: TimelineActivity[];
  isExpanded: boolean;
  onNotice: (message: string, isError?: boolean) => void;
};

export default function SubcontractTasksTab({
  subcontract,
  projectId,
  timelineActivities,
  isExpanded,
  onNotice,
}: Props) {
  const { authOrganization } = useAuth();

  // ---------- tasks (web ['subContractTasks', { id }], enabled while expanded) ----------
  const tasksQuery = useQuery({
    queryKey: projectKeys.subcontracts.tasks(authOrganization?.organization.id, subcontract.id),
    queryFn: () => subcontractsApi.tasks(subcontract.id),
    enabled: isExpanded,
  });

  return (
    <View>
      <View style={styles.tail}>
        <SubcontractTasksActionTail
          subcontract={subcontract}
          projectId={projectId}
          timelineActivities={timelineActivities}
          subcontractTasks={tasksQuery.data}
          onNotice={onNotice}
        />
      </View>

      {/* Web has no error state (it shows "No tasks found"); mobile offers a retry. */}
      {tasksQuery.isError ? (
        <ErrorState error={tasksQuery.error} onRetry={() => void tasksQuery.refetch()} />
      ) : (
        <SubcontractTasksListItem
          subcontract={subcontract}
          projectId={projectId}
          timelineActivities={timelineActivities}
          subcontractTasks={tasksQuery.data ?? []}
          isLoading={tasksQuery.isLoading}
          onNotice={onNotice}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tail: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 8 },
});
