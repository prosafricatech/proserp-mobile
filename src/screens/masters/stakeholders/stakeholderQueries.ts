// Shared query keys and the option-list hook for stakeholders. Ports live-repo
// masters/stakeholders/StakeholderSelectProvider (['stakeholders', type] →
// stakeholderServices.getSelectOptions(type)): every module's stakeholder picker reads the same
// cached list, and every stakeholder mutation refreshes it through `stakeholderKeys.all`.
import { useQuery } from '@tanstack/react-query';
import { stakeholdersApi } from '../../../api/modules/masters/stakeholders/services';
import { useAuth } from '../../../auth/AuthProvider';

type OrganizationId = number | string | undefined;

/** The `type` GET /stakeholders?type=… accepts for an options request. */
export type StakeholderOptionsType = 'all' | 'customers' | 'suppliers';

export const stakeholderKeys = {
  // The master list (ProsRqList appends { keyword, filters }) and every key below. Stakeholder
  // create, edit, delete and quick add invalidate this prefix.
  all: (organizationId: OrganizationId) => ['masters', organizationId, 'stakeholders'],
  options: (organizationId: OrganizationId, type: StakeholderOptionsType = 'all') => [
    'masters',
    organizationId,
    'stakeholders',
    'options',
    type,
  ],
};

/**
 * Web StakeholderSelectProvider: GET /stakeholders?type={type} (the raw stakeholders). Callers
 * map them to their own picker options.
 */
export function useStakeholderOptionsQuery(
  type: StakeholderOptionsType = 'all',
  options: { enabled?: boolean } = {}
) {
  const { authOrganization } = useAuth();
  return useQuery({
    queryKey: stakeholderKeys.options(authOrganization?.organization.id, type),
    queryFn: () => stakeholdersApi.listOptions(type),
    ...options,
  });
}
