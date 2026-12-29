// The organization's automatic depreciation settings (web ['depreciationTemplate']), shared by
// the Auto-run button (live-repo DepreciationAutoRunAction.tsx) and its dialog
// (DepreciationAutoRunDialogContent.tsx). Online only, like every asset screen.

import { useQuery } from '@tanstack/react-query';
import { depreciationRunsApi } from '../../../api/modules/assets/depreciationRuns/services';
import { useAuth } from '../../../auth/AuthProvider';
import { assetKeys } from '../assetQueries';

/** `enabled`: web's button only asks with ASSETS_DEPRECIATE; its dialog always asks. */
export function useDepreciationTemplate(enabled = true) {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;

  return useQuery({
    queryKey: assetKeys.depreciationRuns.template(organizationId),
    queryFn: () => depreciationRunsApi.template(),
    enabled: enabled && !!organizationId,
  });
}
