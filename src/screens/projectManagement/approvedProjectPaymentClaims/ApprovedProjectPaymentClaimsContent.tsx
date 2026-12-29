// Port of live-repo projectManagement/approvedProjectPaymentClaims/
// ApprovedProjectPaymentClaims.tsx: every payment claim of the organization, whatever its status
// (searched, filtered by ProjectDocumentFilters and paged on the server, 20 per page), each with
// its approval and claim actions and its approval history.
// Not ported: web reads an initial keyword from the page's ?search= (the app-wide search); the
// mobile route has no parameters.
import React, { useCallback, useState } from 'react';
import { claimsApi } from '../../../api/modules/projectManagement/claims/services';
import type { Claim } from '../../../api/modules/projectManagement/types';
import { useAuth } from '../../../auth/AuthProvider';
import ProsRqList from '../../../components/list/ProsRqList';
import type { ProsRqPageRequest } from '../../../components/list/ProsRqList/types';
import { dictionary } from '../../../i18n';
import Notice, { type NoticeState } from '../../procurement/stores/shared/Notice';
import { projectKeys } from '../projectQueries';
import ProjectDocumentFilters, {
  documentFiltersToQueryParams,
  EMPTY_DOCUMENT_FILTERS,
  type DocumentFilters,
} from '../shared/ProjectDocumentFilters';
import ApprovedProjectPaymentClaimsListItem from './ApprovedProjectPaymentClaimsListItem';

const approvedClaims = dictionary.projectManagement.core.approvedClaims;

export type ApprovedProjectPaymentClaimsContentProps = Record<string, never>;

const NO_NOTICE: NoticeState = { message: '' };

export default function ApprovedProjectPaymentClaimsContent(
  _props: ApprovedProjectPaymentClaimsContentProps
) {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const [filters, setFilters] = useState<DocumentFilters>(EMPTY_DOCUMENT_FILTERS);
  const [notice, setNotice] = useState<NoticeState>(NO_NOTICE);

  // Web enqueueSnackbar: every row and dialog reports through this one snackbar.
  const showNotice = useCallback(
    (message: string, isError?: boolean) => setNotice({ message, isError }),
    []
  );

  // Web getApprovedProjectPaymentClaims({ keyword, status, cost_center_ids, from, to, page,
  // limit }).
  const fetchPage = useCallback(
    ({ page, limit, keyword, ...filterValues }: ProsRqPageRequest<DocumentFilters>) =>
      claimsApi.approvedList({
        page,
        limit,
        keyword,
        ...documentFiltersToQueryParams(filterValues),
      }),
    []
  );

  return (
    <>
      <ProsRqList<Claim, DocumentFilters>
        title={approvedClaims.title}
        queryKey={projectKeys.claims.approvedList(organizationId)}
        fetchPage={fetchPage}
        filters={filters}
        emptyFilters={EMPTY_DOCUMENT_FILTERS}
        onFiltersChange={setFilters}
        pageSize={20}
        filterContent={(value, onChange) => (
          <ProjectDocumentFilters value={value} onChange={onChange} />
        )}
        renderItem={(claim) => (
          <ApprovedProjectPaymentClaimsListItem claim={claim} onNotice={showNotice} />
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
