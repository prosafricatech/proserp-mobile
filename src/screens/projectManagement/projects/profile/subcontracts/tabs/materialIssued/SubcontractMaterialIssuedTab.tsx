// Port of live-repo projectManagement/projects/profile/subcontracts/tabs/materialIssued/
// SubContractMaterialIssuedTab.jsx: the material issued to the subcontract
// (GET /project-subcontract/{id}/material-used, 10 per page), searched, filtered by the
// subcontract's tasks and aggregated per product by default. On phones web stacks the search,
// the tasks filter and the switch, in that order.
// Mobile: the list sits inside the expanded subcontract row (itself a list row), so it pages with
// "Load more" instead of a nested scrolling list.
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ActivityIndicator, Button, Searchbar, Text } from 'react-native-paper';
import { subcontractsApi } from '../../../../../../../api/modules/projectManagement/subcontracts/services';
import type { Subcontract } from '../../../../../../../api/modules/projectManagement/types';
import { useAuth } from '../../../../../../../auth/AuthProvider';
import { ErrorState } from '../../../../../../../components/common/ScreenState';
import { useDebouncedValue } from '../../../../../../../components/form/pickers/PickerField';
import { dictionary } from '../../../../../../../i18n';
import { useAppTheme } from '../../../../../../../theme/ThemeProvider';
import { projectKeys } from '../../../../../projectQueries';
import MaterialIssuedSelector from './MaterialIssuedSelector';
import SubcontractMaterialIssuedListItem from './SubcontractMaterialIssuedListItem';
import SubcontractorTasksFilter from './SubcontractorTasksFilter';

const common = dictionary.masters.common;

const PAGE_SIZE = 10;

type Props = {
  subcontract: Subcontract;
};

export default function SubcontractMaterialIssuedTab({ subcontract }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const [search, setSearch] = useState('');
  const keyword = useDebouncedValue(search.trim());
  const [aggregated, setAggregated] = useState(true);
  const [projectTaskIds, setProjectTaskIds] = useState<number[]>([]);

  // ---------- tasks for the filter (web ['subContractTasksForMaterialIssued', { id }]) ----------
  const tasksQuery = useQuery({
    queryKey: projectKeys.subcontracts.tasks(organizationId, subcontract.id),
    queryFn: () => subcontractsApi.tasks(subcontract.id),
  });

  // ---------- material issued (web 'SubContractMaterialIssued') ----------
  const materialQuery = useInfiniteQuery({
    queryKey: [
      ...projectKeys.subcontracts.materialIssued(organizationId, subcontract.id),
      { keyword, aggregated, projectTaskIds },
    ],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      subcontractsApi.materialIssued(subcontract.id, {
        keyword,
        aggregated,
        project_task_ids: projectTaskIds,
        page: pageParam,
        limit: PAGE_SIZE,
      }),
    getNextPageParam: (last, pages) => {
      if (last.last_page != null) {
        const current = last.current_page ?? pages.length;
        return current < last.last_page ? current + 1 : undefined;
      }
      return (last.data?.length ?? 0) === PAGE_SIZE ? pages.length + 1 : undefined;
    },
  });
  const rows = useMemo(
    () => materialQuery.data?.pages.flatMap((page) => page.data ?? []) ?? [],
    [materialQuery.data]
  );

  const listContent = materialQuery.isLoading ? (
    <ActivityIndicator style={styles.loading} />
  ) : materialQuery.isError && !materialQuery.data ? (
    <ErrorState error={materialQuery.error} onRetry={() => void materialQuery.refetch()} />
  ) : rows.length === 0 ? (
    <Text style={[styles.empty, { color: palette.textSecondary }]}>
      {keyword ? common.noResults : common.empty}
    </Text>
  ) : (
    rows.map((row, index) => (
      <SubcontractMaterialIssuedListItem
        // Web primaryKey: product_name when aggregated, id otherwise.
        key={`${String(aggregated ? row.product_name : row.id)}-${index}`}
        row={row}
      />
    ))
  );

  return (
    <View style={styles.tab}>
      <View style={styles.toolbar}>
        <Searchbar
          placeholder={common.search}
          value={search}
          onChangeText={setSearch}
          style={{ backgroundColor: palette.paper }}
        />
        <SubcontractorTasksFilter
          tasks={tasksQuery.data ?? []}
          value={projectTaskIds}
          onChange={setProjectTaskIds}
        />
        <MaterialIssuedSelector aggregated={aggregated} onChange={setAggregated} />
      </View>

      <View>{listContent}</View>

      {materialQuery.hasNextPage ? (
        <Button
          mode="outlined"
          loading={materialQuery.isFetchingNextPage}
          disabled={materialQuery.isFetchingNextPage}
          onPress={() => void materialQuery.fetchNextPage()}
          style={styles.loadMore}
        >
          {common.loadMore}
        </Button>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tab: { gap: 8 },
  toolbar: { gap: 8, paddingHorizontal: 8 },
  loading: { paddingVertical: 16 },
  empty: { textAlign: 'center', paddingVertical: 12 },
  loadMore: { marginHorizontal: 8 },
});
