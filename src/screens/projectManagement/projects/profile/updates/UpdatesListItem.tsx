// Port of live-repo projectManagement/projects/profile/updates/UpdatesListItem.jsx: one project
// update as an expandable card (update date and date modified). Expanded, it loads the update's
// details and shows the edit / delete buttons, then the Description and Tasks Progress tabs:
// the description's HTML, and each task progress line with the materials it used.
import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ActivityIndicator, Chip, Divider, Icon, Text } from 'react-native-paper';
import { updatesApi } from '../../../../../api/modules/projectManagement/updates/services';
import type {
  Project,
  ProjectUpdate,
  TaskExecution,
  TimelineActivity,
} from '../../../../../api/modules/projectManagement/types';
import { useAuth } from '../../../../../auth/AuthProvider';
import { ErrorState } from '../../../../../components/common/ScreenState';
import { dictionary } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { readableDate } from '../../../../dashboard/format';
import { projectKeys } from '../../../projectQueries';
import UpdateDescriptionView from './UpdateDescriptionView';
import UpdateItemActions from './UpdateItemActions';
import {
  lineSubcontractLabel,
  lineUnit,
  listDescription,
  materialUnit,
  taskLabel,
} from './updateLines';

const u = dictionary.projectManagement.updates;
const tips = dictionary.tooltips;

type TabKey = 'description' | 'tasksProgress';
const TABS: TabKey[] = ['description', 'tasksProgress'];

type Props = {
  update: ProjectUpdate;
  project: Project;
  timelineActivities: TimelineActivity[];
  onNotice: (message: string, isError?: boolean) => void;
};

export default function UpdatesListItem({ update, project, timelineActivities, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const [expanded, setExpanded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [tab, setTab] = useState<TabKey>('description');

  // Web loads the details while the card is open and the edit form is closed.
  const details = useQuery({
    queryKey: projectKeys.updates.detail(authOrganization?.organization.id, update.id),
    queryFn: () => updatesApi.details(update.id),
    enabled: expanded && !editing,
  });

  const updateDate = readableDate(update.update_date, true);
  const modifiedDate = readableDate(update.updated_at, true);

  const renderDetails = () => {
    if (details.isFetching) return <ActivityIndicator style={styles.loading} />;
    // Web keeps its skeleton on screen after an error; mobile says what failed.
    if (details.isError && !details.data) {
      return <ErrorState error={details.error} onRetry={() => void details.refetch()} />;
    }
    if (!details.data) return null;

    const executions = details.data.task_executions || [];
    return (
      <>
        <View style={styles.tabs} accessibilityRole="tablist">
          {TABS.map((key) => {
            const selected = key === tab;
            return (
              <Chip
                key={key}
                selected={selected}
                showSelectedCheck={false}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                onPress={() => setTab(key)}
                style={selected ? { backgroundColor: palette.primary } : null}
                textStyle={selected ? { color: palette.primaryContrast } : null}
              >
                {u.list.tabs[key]}
              </Chip>
            );
          })}
        </View>

        {tab === 'description' ? (
          <UpdateDescriptionView html={listDescription(details.data.description)} />
        ) : executions.length === 0 ? (
          <Text style={{ color: palette.textSecondary }}>{u.list.noTaskProgress}</Text>
        ) : (
          <View style={styles.executions}>
            {executions.map((execution, index) => (
              <ExecutionCard key={index} execution={execution} />
            ))}
          </View>
        )}
      </>
    );
  };

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: palette.paper, borderColor: palette.divider },
        expanded && { borderTopColor: palette.primary },
      ]}
    >
      <Pressable
        onPress={() => setExpanded((current) => !current)}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        style={styles.summary}
      >
        <ExpandIcon expanded={expanded} />
        <View style={styles.dates}>
          <View style={styles.date}>
            <Text variant="labelSmall" style={{ color: palette.textSecondary }}>
              {tips.startDate}
            </Text>
            <Text numberOfLines={1} style={[styles.dateText, { color: palette.textPrimary }]}>
              {updateDate}
            </Text>
          </View>
          <View style={styles.date}>
            <Text variant="labelSmall" style={{ color: palette.textSecondary }}>
              {tips.dateModified}
            </Text>
            <Text numberOfLines={1} style={[styles.dateText, { color: palette.textPrimary }]}>
              {modifiedDate}
            </Text>
          </View>
        </View>
      </Pressable>

      {expanded ? (
        <View style={[styles.details, { borderTopColor: palette.divider }]}>
          <UpdateItemActions
            update={update}
            project={project}
            timelineActivities={timelineActivities}
            editing={editing}
            onEditingChange={setEditing}
            onNotice={onNotice}
          />
          {renderDetails()}
        </View>
      ) : null}
    </View>
  );
}

function ExpandIcon({ expanded }: { expanded: boolean }) {
  const { palette } = useAppTheme();
  const color = expanded ? palette.primary : palette.textSecondary;
  return (
    <View style={[styles.expandIcon, { borderColor: color }]}>
      <Icon source={expanded ? 'minus' : 'plus'} size={14} color={color} />
    </View>
  );
}

// One task progress line of the update, opening onto the materials it used.
function ExecutionCard({ execution }: { execution: TaskExecution }) {
  const { palette } = useAppTheme();
  const [expanded, setExpanded] = useState(false);

  const executionDate = readableDate(execution.execution_date, false);
  const task = taskLabel(execution.task);
  const subcontract = lineSubcontractLabel(execution.project_subcontract);
  const quantity = `${execution.quantity_executed ?? ''} ${lineUnit(execution)}`;
  const materials = execution.material_used ?? [];

  return (
    <View style={[styles.execution, { borderColor: palette.divider }]}>
      <Pressable
        onPress={() => setExpanded((current) => !current)}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        style={styles.summary}
      >
        <ExpandIcon expanded={expanded} />
        <View style={styles.body}>
          <Text
            style={{ color: palette.textSecondary }}
            accessibilityLabel={`${tips.executionDate}: ${executionDate}`}
          >
            {executionDate}
          </Text>
          <Text
            style={[styles.task, { color: palette.textPrimary }]}
            accessibilityLabel={`${tips.taskName}: ${task}`}
          >
            {task}
          </Text>
          {subcontract ? (
            <Text
              variant="bodySmall"
              style={{ color: palette.textSecondary }}
              accessibilityLabel={`${tips.subcontract}: ${subcontract}`}
            >
              {subcontract}
            </Text>
          ) : null}
          <Text
            style={{ color: palette.success }}
            accessibilityLabel={`${tips.executedQuantity}: ${quantity}`}
          >
            {quantity}
          </Text>
        </View>
      </Pressable>

      {expanded ? (
        <View style={styles.materials}>
          {materials.length > 0 ? (
            <>
              <Text style={[styles.materialsTitle, { color: palette.primary }]}>
                {u.list.materialsUsed}
              </Text>
              {materials.map((material, index) => (
                <View key={index}>
                  <Divider />
                  <View style={styles.material}>
                    <Text style={[styles.number, { color: palette.textSecondary }]}>
                      {index + 1}.
                    </Text>
                    <View style={styles.body}>
                      <Text
                        style={{ color: palette.textPrimary }}
                        accessibilityLabel={`${tips.product}: ${material.product?.name ?? ''}`}
                      >
                        {material.product?.name}
                      </Text>
                      <Text
                        style={{ color: palette.textSecondary }}
                        accessibilityLabel={`${tips.store}: ${material.store?.name ?? ''}`}
                      >
                        {material.store?.name}
                      </Text>
                      <Text
                        style={{ color: palette.textPrimary }}
                        accessibilityLabel={`${tips.quantity}: ${material.quantity ?? ''} ${materialUnit(material)}`}
                      >
                        {material.quantity} {materialUnit(material)}
                      </Text>
                      {material.remarks ? (
                        <Text
                          style={{ color: palette.textSecondary }}
                          accessibilityLabel={`${tips.remarks}: ${material.remarks}`}
                        >
                          {material.remarks}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                </View>
              ))}
            </>
          ) : (
            <Text style={{ color: palette.textSecondary }}>{u.list.noMaterialsUsed}</Text>
          )}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderTopWidth: 2,
    borderRadius: 12,
    marginBottom: 10,
    overflow: 'hidden',
  },
  summary: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingLeft: 10,
    paddingRight: 8,
    paddingVertical: 8,
  },
  expandIcon: {
    marginTop: 2,
    width: 22,
    height: 22,
    borderWidth: 1,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dates: { flex: 1, flexDirection: 'row', gap: 8 },
  date: { flex: 1, minWidth: 0 },
  dateText: { fontFamily: fonts.semiBold, fontSize: 14 },
  details: { borderTopWidth: 1, paddingHorizontal: 8, paddingBottom: 12 },
  loading: { marginVertical: 16 },
  tabs: { flexDirection: 'row', gap: 8, paddingBottom: 12 },
  executions: { gap: 8 },
  execution: { borderWidth: 1, borderRadius: 8, overflow: 'hidden' },
  body: { flex: 1, gap: 2, minWidth: 0 },
  task: { fontFamily: fonts.medium },
  materials: { paddingHorizontal: 10, paddingBottom: 10, gap: 4 },
  materialsTitle: { fontFamily: fonts.semiBold, marginBottom: 4 },
  material: { flexDirection: 'row', paddingVertical: 6 },
  number: { width: 28 },
});
