import React, { useState } from 'react';
import {
  employeeAuditTrailApi,
  type Movement,
  type MovementType,
} from '../../../../../api/modules/humanResources/employeeAuditTrail/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import ProsRqList from '../../../../../components/list/ProsRqList/ProsRqList';
import type { ProsRqPageRequest } from '../../../../../components/list/ProsRqList/types';
import type { EmployeeProfileSectionProps } from '../types';
import AuditTrailListItem, { movementKey } from './AuditTrailListItem';
import MovementTypeSelector from './MovementTypeSelector';

type Filters = { type: MovementType };
const emptyFilters: Filters = { type: 'all' };

// Port of live-repo employees/profile/auditTrail/AuditTrailTab.tsx: the employee's cost center,
// department and manager movements, filtered by movement type.
export function AuditTrailTab({ employee }: EmployeeProfileSectionProps) {
  const { authOrganization } = useAuth();
  const [filters, setFilters] = useState<Filters>(emptyFilters);

  // WEB-QUIRK kept: the web search box and pagination reach only the BFF, which does not
  // forward them, so the backend always returns the whole list (shown as a single page here).
  const fetchPage = async ({ type }: ProsRqPageRequest<Filters>) => ({
    data: await employeeAuditTrailApi.movements(employee.id, type),
    current_page: 1,
    last_page: 1,
  });

  return (
    <ProsRqList<Movement, Filters>
      title=""
      queryKey={[
        'humanResources',
        authOrganization?.organization.id,
        'employeeMovements',
        employee.id,
      ]}
      fetchPage={fetchPage}
      filters={filters}
      emptyFilters={emptyFilters}
      onFiltersChange={setFilters}
      toolbar={
        <MovementTypeSelector value={filters.type} onChange={(type) => setFilters({ type })} />
      }
      renderItem={(movement) => (
        <AuditTrailListItem movement={movement} showType={filters.type === 'all'} />
      )}
      keyExtractor={movementKey}
      pageSize={20}
    />
  );
}
