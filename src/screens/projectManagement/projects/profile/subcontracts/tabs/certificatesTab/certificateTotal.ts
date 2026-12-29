// The formattedAmount of live-repo's CertificatesListItem and
// ApprovedSubcontractCertificatesListItem: the certificate's total in its currency (USD when it
// has none), "—" when there is no total.
import type { Certificate } from '../../../../../../../api/modules/projectManagement/types';
import { twoDecimals } from '../../../../../../dashboard/format';

export const certificateTotalLabel = (
  certificate: Pick<Certificate, 'total_amount' | 'currency'>
) => {
  if (!certificate.total_amount) return '—';
  const code = certificate.currency?.code || 'USD';
  try {
    return certificate.total_amount.toLocaleString('en-US', {
      style: 'currency',
      currency: code,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  } catch {
    // An unknown currency code throws (web would fail the whole row).
    return `${code} ${twoDecimals(certificate.total_amount)}`;
  }
};
