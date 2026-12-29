import type { Palette } from '../../../theme/palette';

// The MUI chip colours web gives claim / certificate statuses and approval decisions, and how
// they map onto the mobile palette. 'default' is a plain outlined chip.
export type ChipTone = 'default' | 'success' | 'warning' | 'error' | 'info' | 'secondary';

// Web STATUS_CHIP_COLOR of ApprovedProjectPaymentClaimsListItem and
// ApprovedSubcontractCertificatesListItem (the org-wide lists).
export const APPROVED_LIST_STATUS_TONE: Record<string, ChipTone> = {
  draft: 'warning',
  in_review: 'info',
  approved: 'success',
  rejected: 'error',
  invoiced: 'success',
  returned: 'secondary',
};

// Web STATUS_CHIP_COLOR of ProjectClaimsListItem (the project's Claims tab).
export const PROJECT_CLAIMS_STATUS_TONE: Record<string, ChipTone> = {
  draft: 'warning',
  in_review: 'info',
  approved: 'success',
  invoiced: 'success',
  rejected: 'error',
  returned: 'warning',
};

// Web STATUS_CHIP_COLOR of CertificatesListItem (a subcontract's Certificates tab). It has no
// invoiced entry, so an invoiced certificate's status chip is 'default' there.
export const CERTIFICATES_STATUS_TONE: Record<string, ChipTone> = {
  draft: 'warning',
  in_review: 'info',
  approved: 'success',
  rejected: 'error',
  returned: 'warning',
};

// Web DECISION_CHIP_COLOR of ApprovalHistoryTable (one approval's decision).
export const DECISION_TONE: Record<string, ChipTone> = {
  approved: 'success',
  'on hold': 'warning',
  rejected: 'error',
  returned: 'info',
};

// The tone for a status from one of the maps above ('default' when it has none).
export const statusTone = (map: Record<string, ChipTone>, status?: string | null): ChipTone =>
  map[String(status || '')] ?? 'default';

// The palette colour of a tone; undefined for 'default' (the chip keeps its outline colour).
export function toneColor(palette: Palette, tone: ChipTone): string | undefined {
  switch (tone) {
    case 'success':
      return palette.success;
    case 'warning':
      return palette.warning;
    case 'error':
      return palette.error;
    case 'info':
      return palette.info;
    case 'secondary':
      return palette.secondary;
    default:
      return undefined;
  }
}
