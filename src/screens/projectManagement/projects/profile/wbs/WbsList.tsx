// Port of live-repo projectManagement/projects/profile/wbs/WBSListItem.jsx (WBSListItem): the
// WBS tab. The project's timeline activities, searched by name or description and sorted by
// position, each an expandable TimelineActivityCard, with the "New Timeline Activity" button.
// Reads useProjectProfile() here in the screen tree and passes what the dialogs need as props.
//
// Not ported: the Gantt chart and the tasks tree view (Highcharts views web shows only on md and
// larger screens) and the WBS clone dialog (its button is commented out on web and it has no BFF
// route).
import { useQueryClient } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { Chip, Icon, Portal, Searchbar, Snackbar, Text } from 'react-native-paper';
import type { TimelineActivity } from '../../../../../api/modules/projectManagement/types';
import { useAuth } from '../../../../../auth/AuthProvider';
import { dictionary } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { projectKeys } from '../../../projectQueries';
import { useProjectProfile } from '../ProjectProfileProvider';
import TimelineActivityCard, { matchesQuery } from './TimelineActivityCard';
import WbsActionTail from './WbsActionTail';

const w = dictionary.projectManagement.wbs;
const common = dictionary.masters.common;

// Web renders long lists in batches: past 80 activities it shows the first 60, then 40 more each
// time the list is scrolled to within 220 px of its end (or "Load more activities" is pressed).
const LARGE_LIST_THRESHOLD = 80;
const INITIAL_VISIBLE_COUNT = 60;
const BATCH_SIZE = 40;
const LOAD_MORE_DISTANCE = 220;

// Web order: by position_index, activities without one (null, or missing) last.
const byPosition = (a: TimelineActivity, b: TimelineActivity) => {
  if (a.position_index == null) return 1;
  if (b.position_index == null) return -1;
  return a.position_index - b.position_index;
};

export type WbsListProps = Record<string, never>;

export default function WbsList(_props: WbsListProps) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const { projectId, timelineActivities } = useProjectProfile();
  const queryClient = useQueryClient();

  const [expandedById, setExpandedById] = useState<Record<number, boolean>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_COUNT);
  const [refreshing, setRefreshing] = useState(false);
  // Web enqueueSnackbar: the forms and row actions report here.
  const [notice, setNotice] = useState('');

  // ---------- search, order and batches ----------
  // The search matches top-level activities only; each card searches its own tasks and
  // sub-activities.
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const sortedActivities = useMemo(() => {
    const filtered = normalizedQuery
      ? timelineActivities.filter((activity) => matchesQuery(activity, normalizedQuery))
      : timelineActivities;
    return [...filtered].sort(byPosition);
  }, [timelineActivities, normalizedQuery]);

  const isLargeList = sortedActivities.length > LARGE_LIST_THRESHOLD;
  const visibleActivities = isLargeList
    ? sortedActivities.slice(0, visibleCount)
    : sortedActivities;
  const hasMore = isLargeList && visibleCount < sortedActivities.length;

  const loadMore = () => {
    if (!hasMore) return;
    setVisibleCount((previous) => Math.min(previous + BATCH_SIZE, sortedActivities.length));
  };

  const onScroll = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = nativeEvent;
    const distanceToBottom = contentSize.height - contentOffset.y - layoutMeasurement.height;
    if (distanceToBottom < LOAD_MORE_DISTANCE) {
      loadMore();
    }
  };

  const toggle = (activityId: number) =>
    setExpandedById((previous) => ({ ...previous, [activityId]: !previous[activityId] }));

  // Pull to refresh reloads the activity tree (web refetches it when the window regains focus).
  const refresh = async () => {
    setRefreshing(true);
    try {
      await queryClient.refetchQueries({
        queryKey: projectKeys.timelineActivities(authOrganization?.organization.id, projectId),
      });
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <View style={styles.screen}>
      {/* ---------- toolbar ---------- */}
      <View style={styles.toolbar}>
        {timelineActivities.length > 0 ? (
          <Searchbar
            placeholder={common.search}
            value={searchQuery}
            onChangeText={setSearchQuery}
            style={[styles.search, { backgroundColor: palette.paper }]}
          />
        ) : (
          <View style={styles.flex} />
        )}
        <WbsActionTail onNotice={setNotice} />
      </View>

      {/* ---------- activities ---------- */}
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        onScroll={hasMore ? onScroll : undefined}
        scrollEventThrottle={100}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void refresh()}
            tintColor={palette.primary}
          />
        }
      >
        {visibleActivities.length > 0 ? (
          visibleActivities.map((activity) => (
            <TimelineActivityCard
              key={activity.id}
              activity={activity}
              expanded={!!expandedById[activity.id]}
              onToggle={() => toggle(activity.id)}
              onNotice={setNotice}
            />
          ))
        ) : (
          // Web: an outlined info Alert.
          <View style={[styles.notFound, { borderColor: palette.info }]}>
            <Icon source="information-outline" size={22} color={palette.info} />
            <Text style={[styles.notFoundText, { color: palette.textPrimary }]}>
              {w.activity.notFound}
            </Text>
          </View>
        )}

        {hasMore ? (
          <View style={styles.loadMore}>
            <Chip mode="outlined" onPress={loadMore}>
              {w.activity.loadMore}
            </Chip>
          </View>
        ) : null}
      </ScrollView>

      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={4000}>
          {notice}
        </Snackbar>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 4,
  },
  flex: { flex: 1 },
  search: { flex: 1 },
  content: { padding: 12, paddingBottom: 32 },
  notFound: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  notFoundText: { flex: 1, fontFamily: fonts.regular, fontSize: 14 },
  loadMore: { alignItems: 'center', paddingVertical: 8 },
});
