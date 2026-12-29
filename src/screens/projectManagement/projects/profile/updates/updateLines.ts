// Port of the helpers live-repo projectManagement/projects/profile/updates keeps inline:
// UpdatesForm.jsx parseDescription and its task_executions mapping, UpdatesListItem.jsx's
// description parsing, the task / subcontract labels of the list and the rows, and
// TaskProgress.jsx getTaskOptions. Also the shapes of the lines the update form edits.
import type {
  MaterialUsed,
  ProjectTask,
  ProjectUpdate,
  SubcontractOption,
  TaskExecution,
  TimelineActivity,
} from '../../../../../api/modules/projectManagement/types';
import type {
  ProductOption,
  StoreOption,
} from '../../../../../api/modules/processApproval/requisitions/services';

// ---------- Lines ----------

// One material of a task progress line. Web MaterialIssuedForm saves its whole form state, so a
// line added or edited on the form carries these extra keys to the backend too.
export type MaterialLine = Omit<MaterialUsed, 'product' | 'store'> & {
  product?: ProductOption | { id: number; name?: string } | null;
  store?: StoreOption | { id: number; name?: string } | null;
  execution_date?: string;
  projectTaskIndex?: number;
  new_added?: boolean;
  available_balance?: number | 'N/A';
  current_balance?: number;
};

// One task progress line (web taskProgressItems). Loaded lines keep every field the backend sent.
export type TaskLine = Omit<TaskExecution, 'material_used' | 'project_task_id' | 'unit_symbol'> & {
  material_used: MaterialLine[];
  project_task_id?: number | null;
  unit_symbol?: string | null;
  // WEB-QUIRK: web's spelling; it is sent with the line.
  unexcuted_task_quantity?: number;
};

// Web UpdatesForm task_executions mapping, plus what each row's MaterialIssuedForm syncs into its
// line as soon as it mounts: material_used (at least []) with the line's execution_date on each
// material.
export function initialLines(update?: ProjectUpdate | null): TaskLine[] {
  return (update?.task_executions ?? []).map((execution) => ({
    ...execution,
    project_task_id: execution.task?.id,
    material_used: (execution.material_used ?? []).map((material) => ({
      ...material,
      execution_date: execution.execution_date,
    })),
  }));
}

// ---------- Description ----------

// Web UpdatesForm parseDescription: the stored description is a JSON array holding the HTML.
// Anything else opens the editor empty.
export function parseDescription(raw?: string | null): string | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    const html: unknown = parsed[0];
    return html === null || html === undefined ? null : String(html);
  } catch {
    return null;
  }
}

// WEB-QUIRK: the list (UpdatesListItem) shows a description it cannot parse as it is, while the
// form opens it empty (parseDescription above).
export function listDescription(raw?: string | null): string {
  try {
    // A JSON null throws here, like on web, and shows the raw text.
    const html: unknown = raw ? (JSON.parse(raw) as Record<number, unknown>)[0] : raw;
    return html === null || html === undefined ? '' : String(html);
  } catch {
    return raw || '';
  }
}

// ---------- Labels ----------

// Web formatTaskLabel: "code - name", or the name alone.
export function taskLabel(task?: Pick<ProjectTask, 'code' | 'name'> | null) {
  if (!task) return '';
  return task.code ? `${task.code} - ${task.name}` : task.name;
}

// Web shows the subcontract under the task only when it has both a subcontractor and a number.
export function lineSubcontractLabel(subcontract?: SubcontractOption | null) {
  const name = subcontract?.subcontractor?.name;
  return name && subcontract?.subcontractNo ? `${name} (${subcontract.subcontractNo})` : '';
}

// The subcontract picker's option label: "subcontractor (number)".
export function subcontractOptionLabel(subcontract: SubcontractOption) {
  return `${subcontract.subcontractor?.name ?? ''} (${subcontract.subcontractNo ?? ''})`;
}

// Web shows unit_symbol, or the task's unit.
export function lineUnit(line: Pick<TaskLine, 'unit_symbol' | 'task'>) {
  return line.unit_symbol || line.task?.measurement_unit?.symbol || '';
}

export function materialUnit(material: MaterialLine) {
  return material.unit_symbol || material.measurement_unit?.symbol || '';
}

// ---------- Options ----------

// Web TaskProgress getTaskOptions: every task of the timeline, an activity's own tasks before
// its children's. The task objects are kept as they are: the line sends them to the backend.
export function timelineTasks(activities?: TimelineActivity[] | null): ProjectTask[] {
  return (activities ?? []).flatMap((activity) => [
    ...(activity.tasks ?? []),
    ...timelineTasks(activity.children ?? []),
  ]);
}
