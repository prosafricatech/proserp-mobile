// Port of live-repo projectManagement/projects/profile/updates/Updates.jsx: the project's updates
// (searched and paged on the server, 10 per page) with the From / To date filters and the add
// button. Each update expands into its description and task progress (UpdatesListItem).
// Reads useProjectProfile() here, in the screen tree, and passes the project and its timeline
// down as props: the forms render inside Portals (see the Portal rule in
// ProjectProfileProvider.tsx).
import React, { useCallback, useState } from 'react';
import { updatesApi } from '../../../../../api/modules/projectManagement/updates/services';
import type { ProjectUpdate } from '../../../../../api/modules/projectManagement/types';
import { useAuth } from '../../../../../auth/AuthProvider';
import DateTimeInput from '../../../../../components/form/DateTimeInput';
import ProsRqList from '../../../../../components/list/ProsRqList';
import type { ProsRqPageRequest } from '../../../../../components/list/ProsRqList/types';
import { dictionary } from '../../../../../i18n';
import Notice, { type NoticeState } from '../../../../procurement/stores/shared/Notice';
import { projectKeys } from '../../../projectQueries';
import { useProjectProfile } from '../ProjectProfileProvider';
import UpdatesActionTail from './UpdatesActionTail';
import UpdatesListItem from './UpdatesListItem';

const u = dictionary.projectManagement.updates;

export type UpdatesProps = Record<string, never>;

// Web date filters: ISO date-times, sent as from / to.
type Filters = { from: string | null; to: string | null };
const EMPTY_FILTERS: Filters = { from: null, to: null };
const NO_NOTICE: NoticeState = { message: '' };

export default function Updates(_props: UpdatesProps) {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const { project, projectId, timelineActivities } = useProjectProfile();
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [notice, setNotice] = useState<NoticeState>(NO_NOTICE);

  const showNotice = useCallback(
    (message: string, isError?: boolean) => setNotice({ message, isError }),
    []
  );

  // Web projectUpdatesList({ id, keyword, project_id, from, to, page, limit }).
  // Web's date pickers throw (handleDateChange reads an undefined `field`), so its filters never
  // apply; mobile sends the picked dates.
  const fetchPage = useCallback(
    ({ page, limit, keyword, from, to }: ProsRqPageRequest<Filters>) =>
      updatesApi.list(projectId, {
        page,
        limit,
        keyword,
        from: from ?? undefined,
        to: to ?? undefined,
      }),
    [projectId]
  );

  return (
    <>
      <ProsRqList<ProjectUpdate, Filters>
        title=""
        queryKey={projectKeys.updates.list(organizationId, projectId)}
        fetchPage={fetchPage}
        filters={filters}
        emptyFilters={EMPTY_FILTERS}
        onFiltersChange={setFilters}
        pageSize={10}
        filterContent={(value, onChange) => (
          <>
            <DateTimeInput
              label={u.list.fromDate}
              value={value.from}
              onChange={(from) => onChange({ ...value, from })}
            />
            <DateTimeInput
              label={u.list.toDate}
              value={value.to}
              minDate={value.from}
              onChange={(to) => onChange({ ...value, to })}
            />
          </>
        )}
        actionTail={
          <UpdatesActionTail
            project={project}
            timelineActivities={timelineActivities}
            onNotice={showNotice}
          />
        }
        renderItem={(update) => (
          <UpdatesListItem
            update={update}
            project={project}
            timelineActivities={timelineActivities}
            onNotice={showNotice}
          />
        )}
        keyExtractor={(update) => String(update.id)}
      />

      <Notice
        message={notice.message}
        isError={notice.isError}
        onDismiss={() => setNotice(NO_NOTICE)}
      />
    </>
  );
}
