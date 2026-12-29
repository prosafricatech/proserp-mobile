// Port of live-repo projectManagement/approvedSubcontractCertificates/
// ApprovedSubcontractCertificates.tsx: every subcontract certificate of the organization, whatever
// its status (searched, filtered by ProjectDocumentFilters and paged on the server, 20 per page),
// each with its approval and certificate actions and its approval history.
// Not ported: web reads an initial keyword from the page's ?search= (the app-wide search); the
// mobile route has no parameters.
import React, { useCallback, useState } from 'react';
import { certificatesApi } from '../../../api/modules/projectManagement/certificates/services';
import type { Certificate } from '../../../api/modules/projectManagement/types';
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
import ApprovedSubcontractCertificatesListItem from './ApprovedSubcontractCertificatesListItem';

const approvedCertificates = dictionary.projectManagement.core.approvedCertificates;

export type ApprovedSubcontractCertificatesContentProps = Record<string, never>;

const NO_NOTICE: NoticeState = { message: '' };

export default function ApprovedSubcontractCertificatesContent(
  _props: ApprovedSubcontractCertificatesContentProps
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

  // Web getApprovedSubcontractCertificates({ keyword, status, cost_center_ids,
  // next_approval_role_id, from, to, page, limit }).
  const fetchPage = useCallback(
    ({ page, limit, keyword, ...filterValues }: ProsRqPageRequest<DocumentFilters>) =>
      certificatesApi.approvedList({
        page,
        limit,
        keyword,
        ...documentFiltersToQueryParams(filterValues),
      }),
    []
  );

  return (
    <>
      <ProsRqList<Certificate, DocumentFilters>
        title={approvedCertificates.title}
        queryKey={projectKeys.certificates.approvedList(organizationId)}
        fetchPage={fetchPage}
        filters={filters}
        emptyFilters={EMPTY_DOCUMENT_FILTERS}
        onFiltersChange={setFilters}
        pageSize={20}
        filterContent={(value, onChange) => (
          <ProjectDocumentFilters value={value} onChange={onChange} />
        )}
        renderItem={(certificate) => (
          <ApprovedSubcontractCertificatesListItem
            certificate={certificate}
            onNotice={showNotice}
          />
        )}
        keyExtractor={(certificate) => String(certificate.id)}
      />

      <Notice
        message={notice.message}
        isError={notice.isError}
        onDismiss={() => setNotice(NO_NOTICE)}
      />
    </>
  );
}
