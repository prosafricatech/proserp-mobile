import React from 'react';
import ApprovedSubcontractCertificatesContent from './ApprovedSubcontractCertificatesContent';

// Port of live-repo projectManagement/approvedSubcontractCertificates/
// ApprovedSubcontractCertificates.tsx (Project Management > Subcontract Certificates).
// WEB-QUIRK: web has no page gate here (only the menu entry is gated, by
// PROJECT_SUBCONTRACT_CERTIFICATES_APPROVE); kept.
export function ApprovedSubcontractCertificates() {
  return <ApprovedSubcontractCertificatesContent />;
}
