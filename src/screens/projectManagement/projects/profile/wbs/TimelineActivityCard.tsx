// Port of the TimelineActivityAccordion in live-repo projectManagement/projects/profile/wbs/
// WBSListItem.jsx (web accordion → expandable card): an activity's name, code, description,
// dates, duration, days remaining, progress and weight; expanded, its task / sub-activity search,
// the add task and add sub-activity buttons, its tasks and its sub-activities (the same card,
// nested).
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, Searchbar, Text } from 'react-native-paper';
import type {
  ProjectTask,
  TimelineActivity,
} from '../../../../../api/modules/projectManagement/types';
import { dictionary, format } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { readableDate } from '../../../../dashboard/format';
import TasksActionTail from './task/TasksActionTail';
import TasksListItem from './task/TasksListItem';
import WbsItemActions from './WbsItemActions';
import ProgressWithLabel, { executionStatus, WeightChip } from './WbsProgress';

const c = dictionary.projectManagement.wbs.common;
const m = dictionary.projectManagement.wbs.mobile;
const tips = dictionary.tooltips;
const common = dictionary.masters.common;

// Web search: the name or the description contains the (trimmed, lower-case) query.
export const matchesQuery = (
  item: { name?: string | null; description?: string | null },
  normalizedQuery: string
) =>
  (item.name?.toLowerCase() || '').includes(normalizedQuery) ||
  (item.description?.toLowerCase() || '').includes(normalizedQuery);

const filterTasks = (tasks: ProjectTask[], normalizedQuery: string) =>
  normalizedQuery ? tasks.filter((task) => matchesQuery(task, normalizedQuery)) : tasks;

// Web filterActivityChildren: keep a sub-activity that matches, or has matching tasks or
// sub-activities; a kept one carries only its matching tasks and sub-activities.
function filterActivityChildren(
  children: TimelineActivity[],
  normalizedQuery: string
): TimelineActivity[] {
  if (!normalizedQuery) {
    return children;
  }

  return children.reduce<TimelineActivity[]>((acc, child) => {
    const filteredChildren = filterActivityChildren(child.children || [], normalizedQuery);
    const filteredTasks = filterTasks(child.tasks || [], normalizedQuery);

    if (
      matchesQuery(child, normalizedQuery) ||
      filteredTasks.length > 0 ||
      filteredChildren.length > 0
    ) {
      acc.push({ ...child, tasks: filteredTasks, children: filteredChildren });
    }

    return acc;
  }, []);
}

// Web activity dates: "start → end", "start" alone, "Not Set → end", or "Not Set".
function activityDateRange(activity: TimelineActivity) {
  if (!activity.start_date && !activity.end_date) return c.notSet;
  const start = activity.start_date ? readableDate(activity.start_date, false) : c.notSet;
  const end = activity.end_date ? `→ ${readableDate(activity.end_date, false)}` : '';
  return `${start} ${end}`;
}

type Props = {
  activity: TimelineActivity;
  expanded: boolean;
  onToggle: () => void;
  onNotice: (message: string) => void;
};

export default function TimelineActivityCard({ activity, expanded, onToggle, onNotice }: Props) {
  const { palette } = useAppTheme();
  // Web keys the sub-activities' open state by their index in the filtered list; mobile keys it
  // by id, so a search does not open a different sub-activity.
  const [childExpanded, setChildExpanded] = useState<Record<number, boolean>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const tasks = activity.tasks ?? [];
  const children = activity.children ?? [];
  const filteredTasks = useMemo(
    () => filterTasks(activity.tasks ?? [], normalizedQuery),
    [activity.tasks, normalizedQuery]
  );
  const filteredChildren = useMemo(
    () => filterActivityChildren(activity.children ?? [], normalizedQuery),
    [activity.children, normalizedQuery]
  );

  const toggleChild = (childId: number) =>
    setChildExpanded((previous) => ({ ...previous, [childId]: !previous[childId] }));

  // ---------- summary values ----------
  const status = executionStatus(activity);
  const dates = activityDateRange(activity);
  const duration = activity.number_of_days ? `${activity.number_of_days} ${c.days}` : '-';
  // Web: a negative count shows as 0, in red unless the activity is on track.
  const pastEndDate = (activity.days_remaining ?? 0) < 0;
  const daysRemaining = pastEndDate ? 0 : (activity.days_remaining ?? '—');
  const overdue = pastEndDate && status.tone !== 'success';
  // WEB-QUIRK: a weight the backend sends as text shows as 0 (web checks typeof === 'number').
  const weight = `${
    typeof activity.weighted_percentage === 'number' ? activity.weighted_percentage.toFixed(2) : 0
  }% ${c.weight}`;

  return (
    <View style={[styles.card, { backgroundColor: palette.paper, borderColor: palette.divider }]}>
      {/* ---------- summary (web AccordionSummary) ---------- */}
      <View style={styles.summaryRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          accessibilityHint={format(expanded ? m.collapse : m.expand, { name: activity.name })}
          onPress={onToggle}
          style={styles.summary}
        >
          <Icon
            source={expanded ? 'minus-box-outline' : 'plus-box-outline'}
            size={22}
            color={expanded ? palette.primary : palette.textSecondary}
          />
          <View style={styles.summaryBody}>
            <Text
              style={[styles.name, { color: palette.textPrimary }]}
              accessibilityLabel={`${tips.activityName}: ${activity.name}`}
            >
              {activity.name}
            </Text>
            {activity.code ? (
              <Text
                style={[styles.code, { color: palette.textSecondary }]}
                accessibilityLabel={`${tips.activityCode}: ${activity.code}`}
              >
                {activity.code}
              </Text>
            ) : null}
            {activity.description ? (
              <Text
                style={[styles.description, { color: palette.textSecondary }]}
                accessibilityLabel={`${tips.description}: ${activity.description}`}
              >
                {activity.description}
              </Text>
            ) : null}
            <Text
              style={[styles.body, { color: palette.textPrimary }]}
              accessibilityLabel={`${tips.startToEndDate}: ${dates}`}
            >
              {dates}
            </Text>
            <View
              accessible
              accessibilityLabel={`${tips.durationInDaysAndDaysRemaining}: ${c.duration} ${duration}, ${c.remaining} ${daysRemaining}`}
            >
              <Text style={[styles.body, { color: palette.textSecondary }]}>
                <Text style={styles.strong}>{c.duration}:</Text> {duration}
              </Text>
              <Text
                style={[styles.caption, { color: overdue ? palette.error : palette.textSecondary }]}
              >
                <Text style={styles.strong}>{c.remaining}:</Text> {daysRemaining}
              </Text>
            </View>
          </View>
        </Pressable>
        <WbsItemActions activity={activity} onNotice={onNotice} />
      </View>

      <View style={styles.progressRow}>
        <View style={styles.flex}>
          <ProgressWithLabel status={status} precision="twoDecimals" onPress={onToggle} />
        </View>
        <WeightChip label={weight} />
      </View>

      {/* ---------- details (web AccordionDetails, mounted only while open) ---------- */}
      {expanded ? (
        <View style={[styles.details, { borderColor: palette.divider }]}>
          <View style={styles.detailsToolbar}>
            {children.length > 0 || tasks.length > 0 ? (
              <Searchbar
                placeholder={common.search}
                accessibilityLabel={tips.searchTasksOrActivities}
                value={searchQuery}
                onChangeText={setSearchQuery}
                style={[styles.search, { backgroundColor: palette.background }]}
              />
            ) : (
              <View style={styles.flex} />
            )}
            {/* Tasks go on activities without sub-activities, sub-activities on activities
                without tasks. */}
            {!children.length ? <TasksActionTail activity={activity} onNotice={onNotice} /> : null}
            {!tasks.length ? (
              <WbsItemActions activity={activity} isAccDetails onNotice={onNotice} />
            ) : null}
          </View>

          <TasksListItem filteredTasks={filteredTasks} activity={activity} onNotice={onNotice} />

          {filteredChildren.length > 0 ? (
            <View style={styles.children}>
              {filteredChildren.map((child) => (
                <TimelineActivityCard
                  key={child.id}
                  activity={child}
                  expanded={!!childExpanded[child.id]}
                  onToggle={() => toggleChild(child.id)}
                  onNotice={onNotice}
                />
              ))}
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    borderTopWidth: 2,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 10,
    overflow: 'hidden',
  },
  summaryRow: { flexDirection: 'row', alignItems: 'flex-start' },
  summary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingLeft: 14,
    paddingTop: 12,
    paddingBottom: 8,
  },
  summaryBody: { flex: 1, gap: 2 },
  name: { fontFamily: fonts.semiBold, fontSize: 15 },
  code: { fontFamily: fonts.regular, fontSize: 13 },
  description: { fontFamily: fonts.regular, fontSize: 14 },
  body: { fontFamily: fonts.regular, fontSize: 14, marginTop: 4 },
  caption: { fontFamily: fonts.regular, fontSize: 12 },
  strong: { fontFamily: fonts.bold },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 12,
    paddingHorizontal: 14,
    paddingBottom: 12,
  },
  flex: { flex: 1 },
  details: { borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: 8, gap: 8 },
  detailsToolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
  },
  search: { flex: 1 },
  children: { paddingHorizontal: 8 },
});
