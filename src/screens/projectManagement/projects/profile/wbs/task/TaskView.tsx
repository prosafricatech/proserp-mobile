// Port of live-repo projectManagement/projects/profile/wbs/task/TaskView.tsx: a task's summary,
// then two tabs: the deliverables it contributes to, and the material used on it (searchable,
// 20 per page, aggregated per product by default; web borrows the subcontracts tab's
// MaterialIssuedSelector switch for that). Web's table rows become cards and its page
// navigator a "Load more" button, since the list sits inside the scrolling dialog.
import { useInfiniteQuery } from '@tanstack/react-query';
import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ActivityIndicator, Button, Chip, Searchbar, Switch, Text } from 'react-native-paper';
import type {
  ProjectTask,
  TaskMaterialUsed,
  TimelineActivity,
} from '../../../../../../api/modules/projectManagement/types';
import { wbsApi } from '../../../../../../api/modules/projectManagement/wbs/services';
import { useAuth } from '../../../../../../auth/AuthProvider';
import FullScreenDialog from '../../../../../../components/common/FullScreenDialog';
import { ErrorState } from '../../../../../../components/common/ScreenState';
import { dictionary, format } from '../../../../../../i18n';
import { fonts } from '../../../../../../theme/palette';
import { useAppTheme } from '../../../../../../theme/ThemeProvider';
import { projectKeys } from '../../../../projectQueries';
import TaskViewListItem, { formatNumber } from './TaskViewListItem';
import TaskViewSummary from './TaskViewSummary';

const w = dictionary.projectManagement.wbs;
const tv = w.taskView;
const common = dictionary.masters.common;

// Web JumboRqList itemsPerPage.
const PAGE_SIZE = 20;

type TabKey = 'deliverables' | 'materialUsed';
const TABS: TabKey[] = ['deliverables', 'materialUsed'];

type Props = {
  task: ProjectTask;
  activity: TimelineActivity;
  onClose: () => void;
};

export default function TaskView({ task, activity, onClose }: Props) {
  const { palette } = useAppTheme();
  const [selectedTab, setSelectedTab] = useState<TabKey>('deliverables');
  // Web queryOptions.queryParams live in the dialog, so they survive a switch between the tabs.
  const [aggregated, setAggregated] = useState(true);
  const [search, setSearch] = useState('');

  const taskDeliverables = task.deliverables ?? [];

  // Web: "{weight}% of {activity}" when the task has a weight.
  const activityName = activity?.name || tv.detailsAndUsage;
  const subtitle = task.weighted_percentage
    ? `${task.weighted_percentage.toLocaleString('en-US')}${tv.percentOf}${activityName}`
    : activityName;

  return (
    <FullScreenDialog
      title={task.name ? format(tv.taskTitle, { name: task.name }) : tv.taskDetails}
      closeLabel={w.common.close}
      onDismiss={onClose}
      footer={
        <Button mode="outlined" onPress={onClose}>
          {w.common.close}
        </Button>
      }
    >
      <Text style={[styles.subtitle, { color: palette.textSecondary }]}>{subtitle}</Text>

      <TaskViewSummary task={task} />

      {/* ---------- tabs ---------- */}
      <View style={styles.tabs} accessibilityRole="tablist">
        {TABS.map((tab) => {
          const selected = tab === selectedTab;
          return (
            <Chip
              key={tab}
              selected={selected}
              showSelectedCheck={false}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              onPress={() => setSelectedTab(tab)}
              style={[styles.tab, selected ? { backgroundColor: palette.primary } : null]}
              textStyle={selected ? { color: palette.primaryContrast } : null}
            >
              {tv[tab]}
            </Chip>
          );
        })}
      </View>

      {/* ---------- tab content ---------- */}
      {selectedTab === 'deliverables' ? (
        taskDeliverables.length > 0 ? (
          <View style={styles.list} accessibilityLabel={tv.deliverablesTable}>
            {taskDeliverables.map((item, index) => (
              <View
                key={item.id ?? index}
                style={[
                  styles.card,
                  { borderColor: palette.divider, backgroundColor: palette.paper },
                ]}
              >
                <Text
                  style={[styles.cardTitle, { color: palette.textPrimary }]}
                  accessibilityLabel={`${tv.description}: ${item.description ?? ''}`}
                >
                  {item.description}
                </Text>
                <View style={styles.cardRow}>
                  <Text
                    style={[styles.caption, { color: palette.textSecondary }]}
                    accessibilityLabel={`${tv.code}: ${item.code ?? ''}`}
                  >
                    {tv.code}: {item.code}
                  </Text>
                  <Text
                    style={[styles.caption, { color: palette.textPrimary }]}
                    accessibilityLabel={`${tv.contributionPercentage}: ${formatNumber(
                      item.contribution_percentage
                    )}`}
                  >
                    {tv.contributionPercentage}: {formatNumber(item.contribution_percentage)}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        ) : (
          <View style={[styles.empty, { borderColor: palette.divider }]}>
            <Text style={{ color: palette.textSecondary }}>{tv.noDeliverables}</Text>
          </View>
        )
      ) : (
        <MaterialUsedList
          taskId={task.id}
          aggregated={aggregated}
          onAggregatedChange={setAggregated}
          search={search}
          onSearchChange={setSearch}
        />
      )}
    </FullScreenDialog>
  );
}

type MaterialUsedListProps = {
  taskId: number;
  aggregated: boolean;
  onAggregatedChange: (aggregated: boolean) => void;
  search: string;
  onSearchChange: (search: string) => void;
};

// Web JumboRqList ['taskMaterialsUsed', { id, aggregated, keyword, page, limit }].
function MaterialUsedList({
  taskId,
  aggregated,
  onAggregatedChange,
  search,
  onSearchChange,
}: MaterialUsedListProps) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const [keyword, setKeyword] = useState(() => search.trim());

  useEffect(() => {
    const timeout = setTimeout(() => setKeyword(search.trim()), 350);
    return () => clearTimeout(timeout);
  }, [search]);

  // ---------- Material used pages ----------
  const query = useInfiniteQuery({
    queryKey: [
      ...projectKeys.tasks.materialUsed(authOrganization?.organization.id, taskId),
      { aggregated, keyword },
    ],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      wbsApi.taskMaterialUsed(taskId, { aggregated, keyword, page: pageParam, limit: PAGE_SIZE }),
    getNextPageParam: (last, pages) => {
      if (last?.last_page != null) {
        const current = last.current_page ?? pages.length;
        return current < last.last_page ? current + 1 : undefined;
      }
      return (last?.data?.length ?? 0) === PAGE_SIZE ? pages.length + 1 : undefined;
    },
  });

  const materials = useMemo(
    () => query.data?.pages.flatMap((page) => page?.data ?? []) ?? [],
    [query.data]
  );

  // Web primaryKey: product_id for aggregated rows, id otherwise.
  const rowKey = (material: TaskMaterialUsed, index: number) =>
    String((aggregated ? material.product_id : material.id) ?? `row-${index}`);

  return (
    <View style={styles.list}>
      {/* ---------- toolbar: aggregated switch and search ---------- */}
      <View style={styles.switchRow}>
        <Switch
          value={aggregated}
          onValueChange={onAggregatedChange}
          accessibilityLabel={tv.aggregated}
        />
        <Text style={[styles.switchLabel, { color: palette.textPrimary }]}>{tv.aggregated}</Text>
      </View>
      <Searchbar
        placeholder={common.search}
        value={search}
        onChangeText={onSearchChange}
        style={{ backgroundColor: palette.paper }}
      />

      {/* ---------- rows ---------- */}
      {query.isPending ? (
        <ActivityIndicator style={styles.loading} />
      ) : query.isError && !query.data ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : materials.length === 0 ? (
        <Text style={[styles.emptyText, { color: palette.textSecondary }]}>
          {keyword ? common.noResults : common.empty}
        </Text>
      ) : (
        materials.map((material, index) => (
          <TaskViewListItem
            key={rowKey(material, index)}
            material={material}
            isAggregated={aggregated}
          />
        ))
      )}

      {query.hasNextPage ? (
        <Button
          mode="outlined"
          loading={query.isFetchingNextPage}
          disabled={query.isFetchingNextPage}
          onPress={() => void query.fetchNextPage()}
        >
          {common.loadMore}
        </Button>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  subtitle: { textAlign: 'center', fontFamily: fonts.regular, fontSize: 14 },
  tabs: { flexDirection: 'row', gap: 8 },
  tab: { flex: 1 },
  list: { gap: 10 },
  card: { borderWidth: 1, borderRadius: 10, padding: 12, gap: 6 },
  cardTitle: { fontFamily: fonts.semiBold, fontSize: 14 },
  cardRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 },
  caption: { fontFamily: fonts.regular, fontSize: 13 },
  empty: { borderWidth: 1, borderRadius: 10, padding: 16 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  switchLabel: { fontFamily: fonts.medium },
  loading: { paddingVertical: 16 },
  emptyText: { textAlign: 'center', paddingVertical: 12 },
});
