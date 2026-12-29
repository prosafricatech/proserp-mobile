import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { ledgersApi, type LedgerGroup } from '../../../api/modules/accounts/ledgers/services';
import { useAuth } from '../../../auth/AuthProvider';

// A ledger group flattened out of the GET /accounts/ledger_group tree.
export type FlatLedgerGroup = {
  id: number;
  name: string;
  nature_id: number;
  ledger_group_id?: number | null;
};

export const ledgerGroupsKey = (organizationId?: number | string) => [
  'accounts',
  organizationId,
  'ledgerGroups',
];

// Port of live-repo accounts/ledgerGroups/LedgerGroupProvider.tsx: loads the group tree and
// lists every group depth-first (parents before their children), as the web options do.
export function useLedgerGroupOptions() {
  const { authOrganization } = useAuth();
  const query = useQuery({
    queryKey: ledgerGroupsKey(authOrganization?.organization.id),
    queryFn: ledgersApi.ledgerGroups,
  });

  const options = useMemo(() => {
    const flat: FlatLedgerGroup[] = [];
    const walk = (groups: LedgerGroup[]) => {
      groups.forEach((group) => {
        flat.push({
          id: group.id,
          name: group.name,
          nature_id: group.nature_id,
          ledger_group_id: group.ledger_group_id,
        });
        if (group.children) walk(group.children);
      });
    };
    walk(query.data?.ledgerGroups ?? []);
    return flat;
  }, [query.data]);

  return { options, isLoading: query.isLoading };
}
