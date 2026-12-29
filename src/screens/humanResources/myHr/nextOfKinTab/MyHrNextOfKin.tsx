import React, { useState } from 'react';
import { myHrNextOfKinApi } from '../../../../api/modules/humanResources/myHr/nextOfKin/services';
import { useAuth } from '../../../../auth/AuthProvider';
import ProsRqList from '../../../../components/list/ProsRqList/ProsRqList';
import NextOfKinsListItem from './NextOfKinsListItem';

const emptyFilters = {};

// Port of live-repo humanResources/myHr/nextOfKinTab/MyHrNextOfKin.tsx (search toolbar is
// commented out on web, so the list has no search here either).
export default function MyHrNextOfKin() {
  const { authOrganization } = useAuth();
  const [filters, setFilters] = useState(emptyFilters);
  return (
    <ProsRqList
      title=""
      searchable={false}
      queryKey={['myHr', authOrganization?.organization?.id, 'nextOfKin']}
      fetchPage={myHrNextOfKinApi.nextOfKin}
      filters={filters}
      emptyFilters={emptyFilters}
      onFiltersChange={setFilters}
      renderItem={(nextOfKin) => <NextOfKinsListItem nextOfKin={nextOfKin} />}
      keyExtractor={(nextOfKin) => String(nextOfKin.id)}
      pageSize={10}
    />
  );
}
