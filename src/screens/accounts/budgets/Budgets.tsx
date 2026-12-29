import React, { useCallback, useMemo, useState } from 'react';
import { Portal, Snackbar } from 'react-native-paper';
import { budgetsApi, type BudgetListRow } from '../../../api/modules/accounts/budgets/services';
import { useAuth } from '../../../auth/AuthProvider';
import CostCenterMultiSelect, {
  type CostCenterOption,
} from '../../../components/form/CostCenterMultiSelect';
import ProsRqList from '../../../components/list/ProsRqList';
import type { ProsRqPageRequest } from '../../../components/list/ProsRqList/types';
import { dictionary } from '../../../i18n';
import BudgetsActionTail from '../../projectManagement/projects/profile/budgets/BudgetsActionTail';
import { budgetKeys } from '../../projectManagement/projects/profile/budgets/budgetQueries';
import BudgetsListItemInMasters from './BudgetsListItemInMasters';

const t = dictionary.accountsExtra.budgets;

type Filters = { costCenters: CostCenterOption[] };
const emptyFilters: Filters = { costCenters: [] };

// Port of live-repo accounts/budgets/Budgets.tsx: budgets of the user's cost centers, with a
// cost center filter (only for users with more than one), keyword search and the add button.
// WEB-QUIRK: web has no page-level permission gate here (only the menu entry is gated); kept.
// Web also deep-links ?search= from the global search; the mobile route has no such parameter.
export function Budgets() {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [notice, setNotice] = useState('');

  const userCostCenters: CostCenterOption[] = useMemo(
    () => authOrganization?.costCenters ?? [],
    [authOrganization?.costCenters]
  );
  const userCostCenterIds = useMemo(
    () => userCostCenters.map((costCenter) => costCenter.id),
    [userCostCenters]
  );
  const multiCostCenters = userCostCenters.length > 1;

  // WEB-QUIRK: web first sets cost_center_ids to 'all' for Cost Centers:All, but its second
  // effect runs in the same commit and replaces it with the selected cost centers or, with none
  // selected, the user's own cost centers. That effective behaviour is what the list sends.
  const fetchPage = useCallback(
    ({ page, limit, keyword, costCenters }: ProsRqPageRequest<Filters>) =>
      budgetsApi.list({
        page,
        limit,
        keyword,
        cost_center_ids: costCenters.length
          ? costCenters.map((costCenter) => costCenter.id)
          : userCostCenterIds,
      }),
    [userCostCenterIds]
  );

  return (
    <>
      <ProsRqList<BudgetListRow, Filters>
        title=""
        queryKey={[...budgetKeys.list(organizationId), { userCostCenterIds }]}
        fetchPage={fetchPage}
        filters={filters}
        emptyFilters={emptyFilters}
        onFiltersChange={setFilters}
        renderItem={(budget) => <BudgetsListItemInMasters budget={budget} onNotice={setNotice} />}
        keyExtractor={(budget) => String(budget.id)}
        pageSize={10}
        actionTail={<BudgetsActionTail isProjectBudget={false} onNotice={setNotice} />}
        toolbar={
          multiCostCenters ? (
            <CostCenterMultiSelect
              label={t.mobile.costCenters}
              value={filters.costCenters}
              onChange={(costCenters) => setFilters({ costCenters })}
            />
          ) : undefined
        }
      />
      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={2800}>
          {notice}
        </Snackbar>
      </Portal>
    </>
  );
}
