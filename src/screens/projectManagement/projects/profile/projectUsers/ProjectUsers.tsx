// Port of live-repo projectManagement/projects/profile/projectUsers/ProjectUsers.jsx: the Users
// tab, the project's team (GET /projects/{id}/users, searchable, 10 per page) with attach and
// detach. The team is the project's cost center's users, so attach / detach act on the cost
// center. The tab reads useProjectProfile() here, in the screen tree, and passes the ids on.
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { projectsApi } from '../../../../../api/modules/projectManagement/projects/services';
import type { ProjectUser } from '../../../../../api/modules/projectManagement/types';
import { useAuth } from '../../../../../auth/AuthProvider';
import ProsRqList from '../../../../../components/list/ProsRqList';
import Notice, { type NoticeState } from '../../../../procurement/stores/shared/Notice';
import { projectKeys } from '../../../projectQueries';
import { useProjectProfile } from '../ProjectProfileProvider';
import ProjectUsersActionTail from './ProjectUsersActionTail';
import ProjectUsersListItem from './ProjectUsersListItem';

type Filters = Record<string, never>;
const EMPTY_FILTERS: Filters = {};

const NO_NOTICE: NoticeState = { message: '' };

export type ProjectUsersProps = Record<string, never>;

export default function ProjectUsers(_props: ProjectUsersProps) {
  const { authOrganization } = useAuth();
  const { project, projectId } = useProjectProfile();
  const costCenterId = project.cost_center?.id;
  // Raised by the attach form and the detach dialogs; kept here so it outlives a detached row.
  const [notice, setNotice] = useState<NoticeState>(NO_NOTICE);
  const showNotice = (message: string) => setNotice({ message });

  return (
    <View style={styles.flex}>
      <ProsRqList<ProjectUser, Filters>
        title=""
        queryKey={projectKeys.projects.users(authOrganization?.organization.id, projectId)}
        fetchPage={(params) => projectsApi.users(projectId, params)}
        filters={EMPTY_FILTERS}
        emptyFilters={EMPTY_FILTERS}
        onFiltersChange={() => undefined}
        pageSize={10}
        actionTail={
          <ProjectUsersActionTail
            projectId={projectId}
            costCenterId={costCenterId}
            onNotice={showNotice}
          />
        }
        renderItem={(user) => (
          <ProjectUsersListItem
            user={user}
            projectId={projectId}
            costCenterId={costCenterId}
            onNotice={showNotice}
          />
        )}
        keyExtractor={(user) => String(user.id)}
      />

      <Notice message={notice.message} onDismiss={() => setNotice(NO_NOTICE)} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
});
