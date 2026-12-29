// Port of live-repo projectManagement/projects/profile/subcontracts/Subcontracts.jsx: the
// project's subcontracts (searched and paged on the server, 10 per page) with the add button.
// Each row expands into its Tasks, Certificates, Material Used and Attachments sub-tabs
// (SubcontractListItem).
// Reads useProjectProfile() here, in the screen tree, and passes the project and its timeline
// down as props: the forms render inside Portals (see the Portal rule in
// ProjectProfileProvider.tsx).
import React, { useCallback, useState } from 'react';
import { subcontractsApi } from '../../../../../api/modules/projectManagement/subcontracts/services';
import type { Subcontract } from '../../../../../api/modules/projectManagement/types';
import { useAuth } from '../../../../../auth/AuthProvider';
import ProsRqList from '../../../../../components/list/ProsRqList';
import type { ProsRqPageRequest } from '../../../../../components/list/ProsRqList/types';
import Notice, { type NoticeState } from '../../../../procurement/stores/shared/Notice';
import { projectKeys } from '../../../projectQueries';
import { useProjectProfile } from '../ProjectProfileProvider';
import SubcontractActionTail from './SubcontractActionTail';
import SubcontractListItem from './SubcontractListItem';

export type SubcontractsProps = Record<string, never>;

// Web has no filters on this list, only the keyword search.
type Filters = Record<string, never>;
const EMPTY_FILTERS: Filters = {};

const NO_NOTICE: NoticeState = { message: '' };

export default function Subcontracts(_props: SubcontractsProps) {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const { project, projectId, timelineActivities } = useProjectProfile();
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [notice, setNotice] = useState<NoticeState>(NO_NOTICE);

  // Web enqueueSnackbar: every row, sub-tab and form reports through this one snackbar.
  const showNotice = useCallback(
    (message: string, isError?: boolean) => setNotice({ message, isError }),
    []
  );

  // Web getSubcontractsList({ id, keyword, project_id, page, limit }).
  const fetchPage = useCallback(
    ({ page, limit, keyword }: ProsRqPageRequest<Filters>) =>
      subcontractsApi.list(projectId, { page, limit, keyword }),
    [projectId]
  );

  return (
    <>
      <ProsRqList<Subcontract, Filters>
        title=""
        queryKey={projectKeys.subcontracts.list(organizationId, projectId)}
        fetchPage={fetchPage}
        filters={filters}
        emptyFilters={EMPTY_FILTERS}
        onFiltersChange={setFilters}
        pageSize={10}
        actionTail={<SubcontractActionTail project={project} onNotice={showNotice} />}
        renderItem={(subcontract) => (
          <SubcontractListItem
            subcontract={subcontract}
            project={project}
            timelineActivities={timelineActivities}
            onNotice={showNotice}
          />
        )}
        keyExtractor={(subcontract) => String(subcontract.id)}
      />

      <Notice
        message={notice.message}
        isError={notice.isError}
        onDismiss={() => setNotice(NO_NOTICE)}
      />
    </>
  );
}
