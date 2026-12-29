// Port of the inventory value queries in live-repo projectManagement/projects/profile/dashboard/
// ProjectDashboard.jsx: the card's (['inventoryValueTrend', costCenterId], per day) and the
// document dialog's trend (['inventoryValueTrend', range]). Both read one key per cost center
// and interval, so two projects no longer share a trend cache.
import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { dashboardApi, type Interval } from '../../../../../api/modules/dashboard/services';
import type { Project } from '../../../../../api/modules/projectManagement/types';
import { useAuth } from '../../../../../auth/AuthProvider';
import { projectKeys } from '../../../projectQueries';
import {
  processInventoryValues,
  projectCostCenterIds,
  projectStartDate,
  type InventoryValuePoint,
} from './dashboardData';

// Works inside a Portal too (useAuth and React Query only): pass the project as a prop.
export function useProjectInventoryValue(project: Project, aggregateBy: Interval, enabled = true) {
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;

  return useQuery({
    queryKey: projectKeys.projects.inventoryValue(
      organization?.id,
      project.cost_center?.id,
      aggregateBy
    ),
    // Web financialReportsServices.inventoryValue → /api/financialReports/inventoryValue →
    // GET /accounts/inventory-value, from the project's start until now.
    queryFn: async () => {
      const values = await dashboardApi.inventoryValue({
        from: projectStartDate(project, organization),
        to: dayjs().toISOString(),
        cost_center_ids: projectCostCenterIds(project),
        aggregate_by: aggregateBy,
        group_by: 'product_category',
      });
      return processInventoryValues(values as InventoryValuePoint[], aggregateBy);
    },
    enabled,
  });
}
