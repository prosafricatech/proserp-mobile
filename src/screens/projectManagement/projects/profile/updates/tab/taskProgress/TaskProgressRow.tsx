// Port of live-repo projectManagement/projects/profile/updates/tab/taskProgress/TaskProgressRow.jsx:
// one task progress line of the update form (date, task, subcontract, quantity, remarks) with
// "Edit item" (TaskProgress in its place) and "Remove item". Expanded, it shows the line's
// "Material Used" tab: the material add form and the materials.
// Deviation: web copies a row's materials into the row's own state, keyed by the row's position,
// so after a line is removed the rows below show (and save) a neighbour's materials. Mobile keeps
// the materials on the line itself.
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Chip, Icon, IconButton, Text } from 'react-native-paper';
import type {
  Project,
  TimelineActivity,
} from '../../../../../../../api/modules/projectManagement/types';
import { dictionary } from '../../../../../../../i18n';
import { fonts } from '../../../../../../../theme/palette';
import { useAppTheme } from '../../../../../../../theme/ThemeProvider';
import { readableDate } from '../../../../../../dashboard/format';
import {
  lineSubcontractLabel,
  lineUnit,
  taskLabel,
  type MaterialLine,
  type TaskLine,
} from '../../updateLines';
import TaskProgress, { type TaskLineValues, type TaskProgressFormHandle } from './TaskProgress';
import MaterialIssuedForm from './taskProgressTab/materialUsed/MaterialIssuedForm';
import MaterialIssuedRow from './taskProgressTab/materialUsed/MaterialIssuedRow';

const tp = dictionary.projectManagement.updates.taskProgress;
const tips = dictionary.tooltips;

type Props = {
  line: TaskLine;
  index: number;
  lines: TaskLine[];
  removedLines: TaskLine[];
  project: Project;
  timelineActivities: TimelineActivity[];
  onApply: (line: TaskLineValues, index: number) => void;
  onRemove: (index: number) => void;
  onMaterialsChange: (index: number, update: (materials: MaterialLine[]) => MaterialLine[]) => void;
  // The row's edit form, while it is open (for the unsaved-line warning).
  formRef: (handle: TaskProgressFormHandle | null) => void;
};

export default function TaskProgressRow({
  line,
  index,
  lines,
  removedLines,
  project,
  timelineActivities,
  onApply,
  onRemove,
  onMaterialsChange,
  formRef,
}: Props) {
  const { palette } = useAppTheme();
  const [expanded, setExpanded] = useState(false);
  const [showForm, setShowForm] = useState(false);

  const subcontract = lineSubcontractLabel(line.project_subcontract);
  const quantity = `${line.quantity_executed ?? ''} ${lineUnit(line)}`;

  // ---------- Materials (web MaterialIssued) ----------
  const addMaterial = (material: MaterialLine) =>
    onMaterialsChange(index, (materials) => [...materials, material]);
  const replaceMaterial = (material: MaterialLine, at: number) =>
    onMaterialsChange(index, (materials) =>
      materials.map((item, position) => (position === at ? material : item))
    );
  const removeMaterial = (at: number) =>
    onMaterialsChange(index, (materials) => materials.filter((_, position) => position !== at));

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: palette.paper, borderColor: palette.divider },
        expanded && { borderTopColor: palette.primary },
      ]}
    >
      {showForm ? (
        <View style={styles.editor}>
          <TaskProgress
            ref={formRef}
            line={line}
            index={index}
            lines={lines}
            removedLines={removedLines}
            project={project}
            timelineActivities={timelineActivities}
            onApply={onApply}
            onCloseEdit={() => setShowForm(false)}
          />
        </View>
      ) : (
        <View style={styles.summaryRow}>
          <Pressable
            onPress={() => setExpanded((current) => !current)}
            accessibilityRole="button"
            accessibilityState={{ expanded }}
            style={styles.summary}
          >
            <View
              style={[
                styles.expandIcon,
                { borderColor: expanded ? palette.primary : palette.textSecondary },
              ]}
            >
              <Icon
                source={expanded ? 'minus' : 'plus'}
                size={14}
                color={expanded ? palette.primary : palette.textSecondary}
              />
            </View>
            <View style={styles.body}>
              <Text
                style={{ color: palette.textSecondary }}
                accessibilityLabel={`${tips.executionDate}: ${readableDate(line.execution_date, false)}`}
              >
                {readableDate(line.execution_date, false)}
              </Text>
              <Text
                style={[styles.task, { color: palette.textPrimary }]}
                accessibilityLabel={`${tips.taskName}: ${taskLabel(line.task)}`}
              >
                {taskLabel(line.task)}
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
                style={{ color: palette.textPrimary }}
                accessibilityLabel={`${tips.executedQuantity}: ${quantity}`}
              >
                {quantity}
              </Text>
              {line.remarks ? (
                <Text
                  style={{ color: palette.textSecondary }}
                  accessibilityLabel={`${tips.remarks}: ${line.remarks}`}
                >
                  {line.remarks}
                </Text>
              ) : null}
            </View>
          </Pressable>
          <IconButton
            icon="pencil-outline"
            size={20}
            accessibilityLabel={tips.editItem}
            onPress={() => setShowForm(true)}
          />
          <IconButton
            icon="close-box"
            size={20}
            iconColor={palette.error}
            accessibilityLabel={tips.removeItem}
            onPress={() => onRemove(index)}
          />
        </View>
      )}

      {expanded ? (
        <View style={[styles.details, { borderTopColor: palette.divider }]}>
          {/* Web: a tab bar with the single "Material Used" tab. */}
          <View
            style={styles.tabs}
            accessibilityRole="tablist"
            accessibilityLabel={tp.taskProgressTabs}
          >
            <Chip
              selected
              showSelectedCheck={false}
              accessibilityRole="tab"
              accessibilityState={{ selected: true }}
              style={{ backgroundColor: palette.primary }}
              textStyle={{ color: palette.primaryContrast }}
            >
              {tp.materialUsed}
            </Chip>
          </View>

          <MaterialIssuedForm
            line={line}
            lineIndex={index}
            lines={lines}
            project={project}
            onApply={addMaterial}
          />
          {line.material_used.map((material, materialIndex) => (
            <MaterialIssuedRow
              key={materialIndex}
              material={material}
              index={materialIndex}
              line={line}
              lineIndex={index}
              lines={lines}
              project={project}
              onApply={replaceMaterial}
              onRemove={removeMaterial}
            />
          ))}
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
  editor: { padding: 8 },
  summaryRow: { flexDirection: 'row', alignItems: 'flex-start' },
  summary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingLeft: 10,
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
  body: { flex: 1, gap: 2, minWidth: 0 },
  task: { fontFamily: fonts.semiBold },
  details: { borderTopWidth: 1, paddingHorizontal: 8, paddingBottom: 8 },
  tabs: { flexDirection: 'row', paddingVertical: 8 },
});
