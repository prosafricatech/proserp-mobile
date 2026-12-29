// Port of live-repo projectManagement/projects/profile/claims/ProjectClaims.tsx: the project's
// payment claims (searched and paged on the server, 10 per page, filtered by from / to dates)
// with the add button, each claim's approval and claim actions.
// Reads useProjectProfile() here, in the screen tree, and passes the project id and deliverable
// groups down as props: the forms and dialogs render inside Portals (see the Portal rule in
// ProjectProfileProvider.tsx).
import React, { useCallback, useState } from 'react';
import { claimsApi } from '../../../../../api/modules/projectManagement/claims/services';
import type { Claim } from '../../../../../api/modules/projectManagement/types';
import { useAuth } from '../../../../../auth/AuthProvider';
import DateTimeInput from '../../../../../components/form/DateTimeInput';
import ProsRqList from '../../../../../components/list/ProsRqList';
import type { ProsRqPageRequest } from '../../../../../components/list/ProsRqList/types';
import { dictionary } from '../../../../../i18n';
import Notice, { type NoticeState } from '../../../../procurement/stores/shared/Notice';
import { projectKeys } from '../../../projectQueries';
import { useProjectProfile } from '../ProjectProfileProvider';
import ProjectClaimsActionTail from './ProjectClaimsActionTail';
import ProjectClaimsListItem from './ProjectClaimsListItem';

const c = dictionary.projectManagement.claims;
const clearDateLabel = dictionary.projectManagement.core.documentFilters.clearDate;

export type ProjectClaimsProps = Record<string, never>;

// Web's date filters (DateTimePicker values as ISO strings), applied together like web's apply
// button; the filter sheet's Clear is web's "clear and hide filters".
type Filters = { from: string | null; to: string | null };
const EMPTY_FILTERS: Filters = { from: null, to: null };

const NO_NOTICE: NoticeState = { message: '' };

export default function ProjectClaims(_props: ProjectClaimsProps) {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const { projectId, deliverableGroups } = useProjectProfile();
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [notice, setNotice] = useState<NoticeState>(NO_NOTICE);

  // Web enqueueSnackbar: every row, dialog and form reports through this one snackbar.
  const showNotice = useCallback(
    (message: string, isError?: boolean) => setNotice({ message, isError }),
    []
  );

  // Web projectClaimsList({ id, keyword, project_id, from, to, page, limit }).
  const fetchPage = useCallback(
    ({ page, limit, keyword, from, to }: ProsRqPageRequest<Filters>) =>
      claimsApi.list(projectId, {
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
      <ProsRqList<Claim, Filters>
        title=""
        queryKey={projectKeys.claims.list(organizationId, projectId)}
        fetchPage={fetchPage}
        filters={filters}
        emptyFilters={EMPTY_FILTERS}
        onFiltersChange={setFilters}
        pageSize={10}
        filterContent={(value, onChange) => (
          <>
            <DateTimeInput
              label={c.list.fromDate}
              value={value.from}
              clearLabel={clearDateLabel}
              onChange={(from) => onChange({ ...value, from })}
            />
            <DateTimeInput
              label={c.list.toDate}
              value={value.to}
              minDate={value.from}
              clearLabel={clearDateLabel}
              onChange={(to) => onChange({ ...value, to })}
            />
          </>
        )}
        actionTail={
          <ProjectClaimsActionTail
            projectId={projectId}
            deliverableGroups={deliverableGroups}
            onNotice={showNotice}
          />
        }
        renderItem={(claim) => (
          <ProjectClaimsListItem
            claim={claim}
            projectId={projectId}
            deliverableGroups={deliverableGroups}
            onNotice={showNotice}
          />
        )}
        keyExtractor={(claim) => String(claim.id)}
      />

      <Notice
        message={notice.message}
        isError={notice.isError}
        onDismiss={() => setNotice(NO_NOTICE)}
      />
    </>
  );
}
