// Port of the list part of live-repo projectManagement/projectCategories/ProjectCategories.tsx:
// the searchable category list (10 per page) with the add button and each category's edit and
// delete actions. The page gates live in ProjectCategories.tsx.
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { projectCategoriesApi } from '../../../api/modules/projectManagement/projectCategories/services';
import type { ProjectCategory } from '../../../api/modules/projectManagement/types';
import { useAuth } from '../../../auth/AuthProvider';
import ProsRqList from '../../../components/list/ProsRqList';
import { dictionary } from '../../../i18n';
import Notice, { type NoticeState } from '../../procurement/stores/shared/Notice';
import { projectKeys } from '../projectQueries';
import ProjectCategoryActionTail from './ProjectCategoryActionTail';
import ProjectCategoryListItem from './ProjectCategoryListItem';

const t = dictionary.projectManagement.core.projectCategories;

type Filters = Record<string, never>;
const EMPTY_FILTERS: Filters = {};

const NO_NOTICE: NoticeState = { message: '' };

export type ProjectCategoriesContentProps = Record<string, never>;

export default function ProjectCategoriesContent(_props: ProjectCategoriesContentProps) {
  const { authOrganization } = useAuth();
  // Raised by the forms and the row actions; kept here so it outlives a deleted row.
  const [notice, setNotice] = useState<NoticeState>(NO_NOTICE);
  const showNotice = (message: string, isError?: boolean) => setNotice({ message, isError });

  return (
    <View style={styles.flex}>
      <ProsRqList<ProjectCategory, Filters>
        title={t.title}
        queryKey={projectKeys.projectCategories.list(authOrganization?.organization.id)}
        fetchPage={projectCategoriesApi.list}
        filters={EMPTY_FILTERS}
        emptyFilters={EMPTY_FILTERS}
        onFiltersChange={() => undefined}
        pageSize={10}
        actionTail={<ProjectCategoryActionTail onNotice={showNotice} />}
        renderItem={(category) => (
          <ProjectCategoryListItem category={category} onNotice={showNotice} />
        )}
        keyExtractor={(category) => String(category.id)}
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
