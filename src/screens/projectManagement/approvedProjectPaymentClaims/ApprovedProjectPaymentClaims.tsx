import React from 'react';
import ApprovedProjectPaymentClaimsContent from './ApprovedProjectPaymentClaimsContent';

// Port of live-repo projectManagement/approvedProjectPaymentClaims/
// ApprovedProjectPaymentClaims.tsx (Project Management > Project Payment Claims).
// WEB-QUIRK: web has no page gate here (only the menu entry is gated, by
// PROJECT_PAYMENT_CLAIMS_APPROVE); kept.
export function ApprovedProjectPaymentClaims() {
  return <ApprovedProjectPaymentClaimsContent />;
}
