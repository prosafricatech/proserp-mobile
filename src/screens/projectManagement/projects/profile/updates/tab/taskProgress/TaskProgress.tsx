// Port of live-repo projectManagement/projects/profile/updates/tab/taskProgress/TaskProgress.jsx:
// the task progress line form, as the add form of the Tasks Progress tab or in place of a row
// ("Edit item"). It records the quantity executed on a project task, optionally under a
// subcontract, and checks it against what is left of the task (and of the subcontract's share).
// Rendered inside the update form's Portal: the project and its timeline come as props.
import { yupResolver } from '@hookform/resolvers/yup';
import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useEffect, useImperativeHandle, useState } from 'react';
import { useForm, useWatch, type Resolver } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import {
  ActivityIndicator,
  Button,
  HelperText,
  IconButton,
  ProgressBar,
  Text,
  TextInput,
} from 'react-native-paper';
import * as yup from 'yup';
import { subcontractsApi } from '../../../../../../../api/modules/projectManagement/subcontracts/services';
import type {
  Project,
  ProjectTask,
  SubcontractOption,
  TimelineActivity,
} from '../../../../../../../api/modules/projectManagement/types';
import { wbsApi } from '../../../../../../../api/modules/projectManagement/wbs/services';
import { useAuth } from '../../../../../../../auth/AuthProvider';
import DateTimeInput from '../../../../../../../components/form/DateTimeInput';
import { formatCommaSeparatedValue } from '../../../../../../../components/form/AmountField';
import type { SelectOption } from '../../../../../../../components/form/SelectField';
import TextField from '../../../../../../../components/form/TextField';
import { dictionary, format } from '../../../../../../../i18n';
import { fonts } from '../../../../../../../theme/palette';
import { useAppTheme } from '../../../../../../../theme/ThemeProvider';
import { readableDate } from '../../../../../../dashboard/format';
import ClearableSelect from '../../../../../../procurement/reports/shared/ClearableSelect';
import { projectKeys } from '../../../../../projectQueries';
import { subcontractOptionLabel, timelineTasks, type TaskLine } from '../../updateLines';

const tp = dictionary.projectManagement.updates.taskProgress;
const tips = dictionary.tooltips;

// What the update form needs from an open task progress form (the unsaved-line warning).
export type TaskProgressFormHandle = {
  // The form holds values that are not on the list.
  isDirty: () => boolean;
};

// The line the form produces; the update form keeps the line's materials.
export type TaskLineValues = Omit<TaskLine, 'material_used'>;

type TaskValues = {
  execution_date: string;
  project_subcontract_id: number | null;
  project_subcontract: SubcontractOption | null;
  project_task_id: number | null;
  task: ProjectTask | null;
  // As typed; null until something is typed.
  quantity_executed: string | null;
  remarks: string;
  unit_symbol: string | null;
};

// What the balance rule reads besides the form values (web: the form context and the hidden
// unexcuted_task_quantity value).
type TaskContext = {
  lines: TaskLine[];
  line: TaskLine | null;
  index: number;
  removedLines: TaskLine[];
  unexecutedQuantity?: number;
};

// Web: never typed → "required"; emptied → 0 ("greater than zero").
function parseQuantity(text: unknown) {
  if (text === null || text === undefined) return undefined;
  if (typeof text === 'number') return text;
  if (text === '') return 0;
  return parseFloat(String(text).replace(/,/g, ''));
}

const sumQuantities = (lines: TaskLine[]) =>
  lines.reduce((sum, item) => sum + Number(item.quantity_executed || 0), 0);

const taskSchema = yup.object({
  project_task_id: yup.number().nullable().required(tp.projectTaskRequired),
  quantity_executed: yup
    .number()
    .transform((_value, original) => parseQuantity(original))
    .typeError(tp.quantityRequired)
    .positive(tp.quantityPositive)
    .required(tp.quantityRequired)
    .test('balance-check', '', (value, context) => {
      const { task, project_subcontract: subcontract } = context.parent as TaskValues;
      const { lines, line, index, removedLines, unexecutedQuantity } = context.options
        .context as TaskContext;
      if (!task || value === undefined) return true;

      const unit = (task.measurement_unit?.symbol || '').trim();
      const previousQuantity = Number(line?.quantity_executed || 0);

      // WEB-QUIRK: only unsaved lines (no id) of the task count against what is left, and lines
      // removed from the update give their quantity back, saved or not.
      const projectAvailable = Number(unexecutedQuantity || 0) + previousQuantity;
      const draftProject = sumQuantities(
        lines.filter(
          (item, position) => !item.id && item.task?.id === task.id && position !== index
        )
      );
      const removedProject = sumQuantities(
        removedLines.filter((item) => item.task?.id === task.id)
      );
      const remaining = projectAvailable - draftProject + removedProject;
      if (value > remaining) {
        return context.createError({
          message: format(tp.exceedProjectBalance, { remaining, unit }),
        });
      }

      if (subcontract) {
        const taskInSubcontract = (subcontract.tasks || []).find(
          (item) => item.project_task_id === task.id
        );
        const subcontractAvailable =
          Number(taskInSubcontract?.unexecuted_quantity || 0) + previousQuantity;
        const sameSubcontract = (item: TaskLine) =>
          item.task?.id === task.id && item.project_subcontract?.id === subcontract.id;
        const draftSubcontract = sumQuantities(
          lines.filter((item, position) => !item.id && sameSubcontract(item) && position !== index)
        );
        const removedSubcontract = sumQuantities(removedLines.filter(sameSubcontract));
        const remainingSub = subcontractAvailable - draftSubcontract + removedSubcontract;
        if (value > remainingSub) {
          return context.createError({
            message: format(tp.exceedSubcontractBalance, { remainingSub, remaining, unit }),
          });
        }
      }
      return true;
    }),
});

const taskResolver = yupResolver(taskSchema) as unknown as Resolver<TaskValues, TaskContext>;

type Props = {
  // The line a row edits, at `index`; none (and -1) for the add form.
  line?: TaskLine | null;
  index?: number;
  lines: TaskLine[];
  removedLines: TaskLine[];
  project: Project;
  timelineActivities: TimelineActivity[];
  onApply: (line: TaskLineValues, index: number) => void;
  onCloseEdit?: () => void;
  ref?: React.Ref<TaskProgressFormHandle>;
};

// Waits for the project's subcontracts (web shows a skeleton until they load), so the form can
// start with a row's full subcontract.
export default function TaskProgress(props: Props) {
  const { authOrganization } = useAuth();
  const subcontractOptions = useQuery({
    queryKey: projectKeys.subcontracts.options(authOrganization?.organization.id, props.project.id),
    queryFn: () => subcontractsApi.options(props.project.id),
    // Web keeps the options for 5 minutes. Mobile refetches them on open once they are stale or
    // invalidated (a subcontract or an update was saved), where web never refetches on mount.
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });

  // (Loading means there are no options yet.)
  if (subcontractOptions.isLoading) {
    return <ActivityIndicator style={styles.loading} />;
  }
  return <TaskProgressForm {...props} subcontractOptions={subcontractOptions.data ?? []} />;
}

function TaskProgressForm({
  line = null,
  index = -1,
  lines,
  removedLines,
  project,
  timelineActivities,
  onApply,
  onCloseEdit,
  ref,
  subcontractOptions,
}: Props & { subcontractOptions: SubcontractOption[] }) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();

  // ---------- Form ----------
  const [defaults] = useState<TaskValues>(() => {
    // Web swaps a row's lightweight subcontract for the full option (with its tasks).
    const option = line?.project_subcontract_id
      ? subcontractOptions.find((item) => item.id === line.project_subcontract_id)
      : undefined;
    const subcontract =
      option && !line?.project_subcontract?.tasks?.length
        ? option
        : (line?.project_subcontract ?? null);
    return {
      execution_date: line ? dayjs(line.execution_date).toISOString() : dayjs().toISOString(),
      project_subcontract_id: line?.project_subcontract_id || null,
      project_subcontract: subcontract,
      project_task_id: line?.project_task_id ?? null,
      task: line?.task ?? null,
      quantity_executed:
        line?.quantity_executed !== undefined && line?.quantity_executed !== null
          ? String(line.quantity_executed)
          : null,
      remarks: line?.remarks || '',
      unit_symbol: line?.unit_symbol || null,
    };
  });

  const { control, handleSubmit, setValue, getValues, reset, trigger, formState } =
    useForm<TaskValues>({
      defaultValues: defaults,
      // The balance rule reads the lines and the task's unexecuted quantity of the latest render.
      resolver: (values, _context, options) => taskResolver(values, validationContext, options),
    });
  const executionDate = useWatch({ control, name: 'execution_date' });
  const subcontract = useWatch({ control, name: 'project_subcontract' });
  const task = useWatch({ control, name: 'task' });
  const taskId = useWatch({ control, name: 'project_task_id' });
  const quantityText = useWatch({ control, name: 'quantity_executed' });

  // WEB-QUIRK: the unit next to the quantity starts from the row's unit_symbol only, follows the
  // picked task, and is not cleared when a line is added.
  const [unitToDisplay, setUnitToDisplay] = useState<string | null>(line?.unit_symbol || null);

  // ---------- Task details (web retrieveTaskDetails) ----------
  const taskDetails = useQuery({
    queryKey: projectKeys.tasks.detail(authOrganization?.organization.id, taskId ?? undefined),
    queryFn: () => wbsApi.taskDetails(Number(taskId)),
    enabled: !!taskId,
    staleTime: 0,
  });
  const unexecutedQuantity = taskDetails.data
    ? taskDetails.data.unexecuted_quantity || 0
    : line?.unexcuted_task_quantity;
  const validationContext: TaskContext = {
    lines,
    line,
    index,
    removedLines,
    unexecutedQuantity,
  };

  // Web checks the quantity again whenever the subcontract, the task or the quantity changes;
  // mobile also when the task's figures arrive.
  useEffect(() => {
    if (quantityText !== null && quantityText !== undefined) void trigger('quantity_executed');
  }, [subcontract?.id, taskId, quantityText, unexecutedQuantity, trigger]);

  useImperativeHandle(ref, () => ({
    isDirty: () => {
      const values = getValues();
      return (
        values.execution_date !== defaults.execution_date ||
        values.project_subcontract_id !== defaults.project_subcontract_id ||
        values.project_task_id !== defaults.project_task_id ||
        parseQuantity(values.quantity_executed) !== parseQuantity(defaults.quantity_executed) ||
        (values.remarks ?? '') !== defaults.remarks
      );
    },
  }));

  // ---------- Save (web updateItems) ----------
  const apply = (values: TaskValues) => {
    onApply(
      {
        id: line?.id,
        quantity_executed: parseQuantity(values.quantity_executed),
        unexcuted_task_quantity: unexecutedQuantity,
        project_task_id: values.project_task_id,
        task: values.task,
        execution_date: values.execution_date,
        project_subcontract_id: values.project_subcontract_id,
        project_subcontract: values.project_subcontract,
        remarks: values.remarks,
        unit_symbol: values.unit_symbol,
      },
      index
    );
    reset();
    onCloseEdit?.();
  };

  // ---------- Options ----------
  const subcontractChoices = [...subcontractOptions];
  if (subcontract && !subcontractChoices.some((item) => item.id === subcontract.id)) {
    subcontractChoices.unshift(subcontract);
  }
  const subcontractSelectOptions: SelectOption[] = subcontractChoices.map((item) => ({
    value: String(item.id),
    label: subcontractOptionLabel(item),
  }));

  // Web: a subcontract limits the tasks to its own.
  const allTasks = timelineTasks(timelineActivities);
  const allowedTaskIds = subcontract
    ? (subcontract.tasks || []).map((item) => item.project_task_id)
    : null;
  const taskChoices = allowedTaskIds
    ? allTasks.filter((item) => allowedTaskIds.includes(item.id))
    : allTasks;
  if (task && !taskChoices.some((item) => item.id === task.id)) taskChoices.unshift(task);
  const taskOptions: SelectOption[] = taskChoices.map((item) => ({
    value: String(item.id),
    label: item.name,
    description: item.code ?? undefined,
    keywords: item.code ?? undefined,
  }));

  // ---------- Handlers ----------
  const selectSubcontract = (option: SelectOption | null) => {
    const picked = option
      ? subcontractChoices.find((item) => String(item.id) === option.value)
      : undefined;
    setValue('project_subcontract_id', picked ? picked.id : null);
    setValue('project_subcontract', picked ?? null);
    setValue('task', null);
    setValue('project_task_id', null);
  };

  const selectTask = (option: SelectOption | null) => {
    const picked = option
      ? taskChoices.find((item) => String(item.id) === option.value)
      : undefined;
    if (picked) {
      setUnitToDisplay(picked.measurement_unit?.symbol ?? null);
      setValue('task', picked);
      setValue('project_task_id', picked.id, { shouldValidate: true, shouldDirty: true });
    } else {
      setUnitToDisplay(null);
      setValue('task', null);
      setValue('unit_symbol', null);
      setValue('project_task_id', null, { shouldValidate: true, shouldDirty: true });
    }
  };

  const changeQuantity = (text: string) => {
    const raw = text.replace(/,/g, '');
    if (raw !== '' && !/^\d*\.?\d*$/.test(raw)) return;
    // WEB-QUIRK: the line's unit_symbol is only set when the quantity is typed.
    setValue('unit_symbol', unitToDisplay);
    setValue('quantity_executed', raw, { shouldValidate: true, shouldDirty: true });
  };

  // Web: a row's date is locked once it has materials.
  const dateLocked = !!line && line.material_used.length > 0;
  const quantityError = formState.errors.quantity_executed?.message;

  return (
    <View style={[styles.form, { borderColor: palette.divider }]}>
      {dateLocked ? (
        <View>
          <Text style={[styles.label, { color: palette.textSecondary }]}>{tp.executionDate}</Text>
          <TextInput
            mode="outlined"
            value={readableDate(executionDate, true)}
            disabled
            accessibilityLabel={tp.executionDate}
            outlineStyle={styles.outline}
            left={<TextInput.Icon icon="calendar-clock" size={20} />}
          />
        </View>
      ) : (
        <DateTimeInput
          label={tp.executionDate}
          value={executionDate}
          maxDate={dayjs().toISOString()}
          onChange={(value) =>
            setValue('execution_date', value ?? '', { shouldValidate: true, shouldDirty: true })
          }
        />
      )}

      <ClearableSelect
        label={tp.subcontractOptional}
        options={subcontractSelectOptions}
        value={subcontract ? String(subcontract.id) : ''}
        onChange={selectSubcontract}
      />

      <ClearableSelect
        label={tp.projectTask}
        options={taskOptions}
        value={taskId ? String(taskId) : ''}
        error={formState.errors.project_task_id?.message}
        onChange={selectTask}
      />

      <View>
        <Text style={[styles.label, { color: palette.textSecondary }]}>{tp.quantityExecuted}</Text>
        {taskDetails.isFetching ? (
          <ProgressBar indeterminate style={styles.progress} />
        ) : (
          <TextInput
            mode="outlined"
            value={formatCommaSeparatedValue(quantityText)}
            keyboardType="decimal-pad"
            accessibilityLabel={tp.quantityExecuted}
            error={!!quantityError}
            outlineStyle={styles.outline}
            outlineColor={palette.divider}
            style={{ backgroundColor: palette.paper }}
            right={unitToDisplay ? <TextInput.Affix text={unitToDisplay} /> : undefined}
            onChangeText={changeQuantity}
          />
        )}
        <HelperText type="error" visible={!!quantityError}>
          {quantityError}
        </HelperText>
      </View>

      <TextField control={control} name="remarks" label={tp.remarks} multiline numberOfLines={2} />

      <View style={styles.actions}>
        <Button
          mode="contained"
          compact
          icon={line ? 'check' : 'plus'}
          onPress={() => void handleSubmit(apply)()}
        >
          {line ? tp.done : tp.add}
        </Button>
        {line ? (
          <IconButton
            icon="close-box-outline"
            iconColor={palette.success}
            accessibilityLabel={tips.closeEdit}
            onPress={onCloseEdit}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  loading: { marginVertical: 24 },
  form: { borderWidth: 1, borderRadius: 10, padding: 10, gap: 4 },
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  outline: { borderRadius: 10 },
  progress: { marginVertical: 22 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 4 },
});
