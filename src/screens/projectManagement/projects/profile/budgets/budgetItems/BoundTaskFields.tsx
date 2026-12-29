import React from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton } from 'react-native-paper';
import { SelectInput } from '../../../../../../components/form/SelectField';
import { dictionary } from '../../../../../../i18n';
import { taskSelectOptions, type BoundTo, type TaskOption } from './budgetItemTypes';

const i = dictionary.accountsExtra.budgetForm.items;
const m = dictionary.accountsExtra.budgetForm.mobile;

type Props = {
  boundTo: BoundTo;
  task: TaskOption | null;
  // The project's timeline tasks (web allTasks).
  tasks: TaskOption[];
  taskLabel: string;
  boundToError?: string;
  taskError?: string;
  onBoundToChange: (value: BoundTo) => void;
  onTaskChange: (task: TaskOption | null) => void;
};

// The "Bound To" select and the task picker of the budget item forms (web Select with the single
// "Task" choice, then an Autocomplete over the project's tasks). The clear button stands in for
// the Autocomplete's clear icon.
export default function BoundTaskFields({
  boundTo,
  task,
  tasks,
  taskLabel,
  boundToError,
  taskError,
  onBoundToChange,
  onTaskChange,
}: Props) {
  // Web offers the tasks once Bound To is Task; the picked task shows even when it is not listed.
  const offered = boundTo === 'Task' ? tasks : [];
  const choices =
    task && !offered.some((option) => option.id === task.id) ? [...offered, task] : offered;

  return (
    <>
      <SelectInput
        label={i.labels.boundTo}
        options={[{ value: 'Task', label: i.labels.task }]}
        value={boundTo}
        error={boundToError}
        onChange={() => onBoundToChange('Task')}
      />
      <View style={styles.row}>
        <View style={styles.flex}>
          <SelectInput
            label={taskLabel}
            options={taskSelectOptions(choices)}
            value={task ? String(task.id) : ''}
            error={taskError}
            onChange={(option) =>
              onTaskChange(choices.find((choice) => String(choice.id) === option.value) ?? null)
            }
          />
        </View>
        {task ? (
          <IconButton
            icon="close"
            style={styles.sideButton}
            accessibilityLabel={m.clear}
            onPress={() => onTaskChange(null)}
          />
        ) : null}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  flex: { flex: 1 },
  sideButton: { marginTop: 25 },
});
