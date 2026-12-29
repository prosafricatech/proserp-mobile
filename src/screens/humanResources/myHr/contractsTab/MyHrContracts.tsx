import React, { useState } from 'react';
import { myHrContractsApi } from '../../../../api/modules/humanResources/myHr/contracts/services';
import { useAuth } from '../../../../auth/AuthProvider';
import ProsRqList from '../../../../components/list/ProsRqList/ProsRqList';
import MyHrContractsListItem from './MyHrContractsListItem';

const emptyFilters = {};

// Port of live-repo humanResources/myHr/contractsTab/MyHrContracts.tsx (search toolbar is
// commented out on web, so the list has no search here either).
export default function MyHrContracts() {
  const { authOrganization } = useAuth();
  const [filters, setFilters] = useState(emptyFilters);
  return (
    <ProsRqList
      title=""
      searchable={false}
      queryKey={['myHr', authOrganization?.organization?.id, 'contracts']}
      fetchPage={myHrContractsApi.contracts}
      filters={filters}
      emptyFilters={emptyFilters}
      onFiltersChange={setFilters}
      renderItem={(contract) => <MyHrContractsListItem contract={contract} />}
      keyExtractor={(contract) => String(contract.id)}
      pageSize={10}
    />
  );
}
