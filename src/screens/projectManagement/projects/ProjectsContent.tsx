// Port of the list part of live-repo projectManagement/projects/Projects.tsx: the searchable
// project list (10 per page) with the New Project button. Tapping a project opens its profile.
// The page gates live in Projects.tsx.
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { projectsApi } from '../../../api/modules/projectManagement/projects/services';
import type { Project } from '../../../api/modules/projectManagement/types';
import { useAuth } from '../../../auth/AuthProvider';
import ProsRqList from '../../../components/list/ProsRqList';
import { dictionary } from '../../../i18n';
import Notice, { type NoticeState } from '../../procurement/stores/shared/Notice';
import { projectKeys } from '../projectQueries';
import ProjectActionTail from './ProjectActionTail';
import ProjectListItem from './ProjectListItem';

const t = dictionary.projectManagement.core.projects;

type Filters = Record<string, never>;
const EMPTY_FILTERS: Filters = {};

const NO_NOTICE: NoticeState = { message: '' };

export type ProjectsContentProps = Record<string, never>;

export default function ProjectsContent(_props: ProjectsContentProps) {
  const { authOrganization } = useAuth();
  // Raised by the form and the row actions; kept here so it outlives a deleted row.
  const [notice, setNotice] = useState<NoticeState>(NO_NOTICE);
  const showNotice = (message: string, isError?: boolean) => setNotice({ message, isError });

  return (
    <View style={styles.flex}>
      <ProsRqList<Project, Filters>
        title={t.title}
        queryKey={projectKeys.projects.list(authOrganization?.organization.id)}
        fetchPage={projectsApi.list}
        filters={EMPTY_FILTERS}
        emptyFilters={EMPTY_FILTERS}
        onFiltersChange={() => undefined}
        pageSize={10}
        actionTail={<ProjectActionTail onNotice={showNotice} />}
        renderItem={(project) => <ProjectListItem project={project} onNotice={showNotice} />}
        keyExtractor={(project) => String(project.id)}
      />

      <Notice
        message={notice.message}
        isError={notice.isError}
        onDismiss={() => setNotice(NO_NOTICE)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
});
