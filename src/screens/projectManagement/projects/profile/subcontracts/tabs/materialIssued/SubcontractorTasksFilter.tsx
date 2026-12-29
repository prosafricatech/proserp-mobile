// Port of live-repo projectManagement/projects/profile/subcontracts/tabs/materialIssued/
// SubContratorTasksFilter.tsx: pick any of the subcontract's tasks to filter the material issued.
import React, { useMemo } from 'react';
import type { SubcontractTask } from '../../../../../../../api/modules/projectManagement/types';
import { dictionary, format } from '../../../../../../../i18n';
import OptionPicker, { type PickerOption } from '../../../../../../../components/form/OptionPicker';

const t = dictionary.projectManagement.subcontracts.materialIssued;

type Props = {
  tasks: SubcontractTask[];
  value: number[];
  onChange: (taskIds: number[]) => void;
};

export default function SubcontractorTasksFilter({ tasks, value, onChange }: Props) {
  // Web options: one per project task (deduplicated), named "Task {id}" when the name is missing.
  const options = useMemo<PickerOption[]>(() => {
    const taskMap = new Map<number, PickerOption>();
    tasks.forEach((task) => {
      const taskId = Number(task?.project_task_id || task?.project_task?.id || 0);
      if (!taskId || taskMap.has(taskId)) return;
      taskMap.set(taskId, {
        value: String(taskId),
        label: task?.project_task?.name || format(t.task, { id: taskId }),
      });
    });
    return Array.from(taskMap.values());
  }, [tasks]);

  // Web keeps only the selected ids its options hold.
  const selected = value.map(String).filter((id) => options.some((option) => option.value === id));

  return (
    <OptionPicker
      label={t.filterByTasks}
      options={options}
      value={selected}
      multiple
      onChange={(values) => onChange(values.map(Number))}
    />
  );
}
