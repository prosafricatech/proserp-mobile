// Port of live-repo projectManagement/projects/profile/wbs/task/TasksForm.jsx: add a task to an
// activity or edit one: milestone, quantity and unit, dependencies, handlers, dates, weight,
// position, description and the deliverables it contributes to. Web has no unsaved-line warning
// here (the contribution rows are edited in place and saved with the task), so the "Add and
// Submit" rule does not apply.
import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import { useFieldArray, useForm, useWatch, type FieldPath, type Resolver } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, Checkbox, IconButton, ProgressBar, Text } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../../../../api/client';
import type {
  MeasurementUnit,
  OrganizationUser,
} from '../../../../../../api/modules/masters/types';
import type {
  ProjectTask,
  ProjectTaskPayload,
  TimelineActivity,
} from '../../../../../../api/modules/projectManagement/types';
import { wbsApi } from '../../../../../../api/modules/projectManagement/wbs/services';
import { useAuth } from '../../../../../../auth/AuthProvider';
import FormDialog from '../../../../../../components/common/FormDialog';
import DateTimeInput from '../../../../../../components/form/DateTimeInput';
import { SelectInput } from '../../../../../../components/form/SelectField';
import TextField from '../../../../../../components/form/TextField';
import UsersSelector from '../../../../../../components/form/UsersSelector';
import { dictionary, format } from '../../../../../../i18n';
import { fonts } from '../../../../../../theme/palette';
import { useAppTheme } from '../../../../../../theme/ThemeProvider';
import MultiSelect from '../../../../../../components/form/MultiSelect';
import {
  unitLabel,
  useAllMeasurementUnits,
} from '../../../../../procurement/products/productsShared';
import { projectKeys } from '../../../../projectQueries';
import {
  flattenDeliverables,
  flattenTasks,
  type FlatDeliverable,
} from '../../../../shared/flatten';
import {
  allocatedWeight,
  positionChoices,
  positionIndexFor,
  taskPositionOptions,
  totalWeightError,
  type PositionOption,
} from '../../../../shared/weights';
import { useProjectProfile } from '../../ProjectProfileProvider';
import ClearableSelect from '../ClearableSelect';
import PercentField, { sanitizedNumber } from '../PercentField';

const t = dictionary.projectManagement.wbs.forms.tasks;
const sh = dictionary.projectManagement.core.shared;
const m = dictionary.projectManagement.wbs.mobile;
const tips = dictionary.tooltips;
const common = dictionary.masters.common;

// Web useForm context: the activity's tasks (for the weight total) and the task being edited.
type FormContext = { activityTasks?: ProjectTask[]; task?: ProjectTask | null };

const schema = yup.object({
  name: yup
    .string()
    .required(t.errors.nameRequired)
    .typeError(t.errors.nameRequired)
    // Matches project_tasks.name's column width (varchar(191)), like the backend's max:191.
    .max(191, t.errors.nameMax),
  start_date: yup.string().required(sh.startDateRequired).typeError(sh.startDateRequired),
  end_date: yup.string().required(sh.endDateRequired).typeError(sh.endDateRequired),
  quantity: yup
    .number()
    .positive(sh.quantityRequired)
    .required(sh.quantityRequired)
    .typeError(sh.quantityRequired)
    .test('whole-unit', sh.wholeUnit, function (value) {
      // WEB-QUIRK: measurement_unit is only set when a unit is picked in this form, so a task
      // edited without re-picking its unit skips the whole-units check.
      const unit = (this.parent as { measurement_unit?: MeasurementUnit | null }).measurement_unit;
      return unit?.allows_fractional !== false || !value || Number.isInteger(value);
    }),
  measurement_unit_id: yup.number().required(sh.unitRequired).typeError(sh.unitRequired),
  weighted_percentage: yup
    .number()
    .required(t.errors.weightRequired)
    .typeError(t.errors.weightRequired)
    .min(0, t.errors.weightMin)
    .max(100, sh.weightMax)
    .test('check-total', '', function (value) {
      const { activityTasks, task } = (this.options.context ?? {}) as FormContext;
      if (!activityTasks) return true;
      // The other tasks of the activity (the edited task is left out by id).
      const allocated = allocatedWeight(activityTasks, (item) => !!task && item.id === task.id);
      const error = totalWeightError(allocated, value, t.errors.totalExceedsActivity);
      return error ? this.createError({ message: error }) : true;
    }),
  deliverable_contributions: yup.array().of(
    yup.object().shape({
      deliverable_id: yup.number().nullable().notRequired(),
      contribution_percentage: yup
        .number()
        .nullable()
        .when('deliverable_id', {
          is: (value: unknown) => value !== null && value !== undefined,
          then: (rule) =>
            rule
              .min(0, t.errors.contributionMin)
              .max(100, t.errors.contributionMax)
              .required(t.errors.contributionRequired)
              .typeError(t.errors.contributionType),
          otherwise: (rule) => rule.nullable(),
        }),
    })
  ),
});

type Contribution = {
  deliverable_id: number | null;
  contribution_percentage: number | null;
  // Web currentPercentage: the saved share, left out of the deliverable's total while editing.
  currentPercentage?: number | null;
};

// Web posts its whole form state (position_index and measurement_unit only once picked).
type FormValues = {
  id?: number;
  name?: string | null;
  code?: string | null;
  description?: string | null;
  measurement_unit_id?: number | string | null;
  measurement_unit?: MeasurementUnit | null;
  // Text in the box; the schema casts it to a number on submit.
  quantity?: string | null;
  start_date: string | null;
  end_date: string | null;
  handlers_ids?: (number | string)[];
  weighted_percentage?: number | null;
  project_activity_id?: number;
  is_milestone: boolean | number;
  deliverable_contributions: Contribution[];
  dependency_ids?: number[];
  position_index?: number | null;
};

// Web dayjs(date).toISOString(); an unreadable date leaves the field empty instead of throwing.
const toIso = (value?: string | null) => {
  const date = dayjs(value);
  return date.isValid() ? date.toISOString() : null;
};

const positionKey = (option: PositionOption) =>
  option.id === null ? 'beginning' : String(option.id);

const VALIDATE = { shouldValidate: true, shouldDirty: true } as const;

type Props = {
  // The task to edit; omit it to add a task to the activity.
  task?: ProjectTask | null;
  activity: TimelineActivity;
  onClose: () => void;
  onNotice: (message: string) => void;
};

// Rendered in the screen tree next to the button that opens it (it returns a FormDialog), so it
// may read the profile context; only its children render in the Portal.
export default function TasksForm({ task = null, activity, onClose, onNotice }: Props) {
  const { palette } = useAppTheme();
  const queryClient = useQueryClient();
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  const { deliverableGroups, timelineActivities, project } = useProjectProfile();
  // WEB-QUIRK: web reads the flag with === 1, so a task the backend sends as `true` opens
  // unchecked; it posts an untouched flag as true / false and a toggled one as 1 / 0.
  const [isMilestone, setIsMilestone] = useState(task?.is_milestone === 1);
  // The picked handlers, shown by the selector (web UsersSelector defaultValue).
  const [handlers, setHandlers] = useState<OrganizationUser[]>(() =>
    (task?.handlers ?? []).map((handler) => ({ id: handler.id, name: handler.name ?? '' }))
  );
  // Web's Position Autocomplete has no default value, even when editing.
  const [position, setPosition] = useState<PositionOption | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const unitsQuery = useAllMeasurementUnits();

  // ---------- Options ----------
  const allTasks = useMemo(() => flattenTasks(timelineActivities), [timelineActivities]);
  const deliverables = useMemo(() => flattenDeliverables(deliverableGroups), [deliverableGroups]);
  const deliverableOptions = useMemo(
    () =>
      deliverables.map((deliverable) => ({
        value: String(deliverable.id),
        label: deliverable.description,
      })),
    [deliverables]
  );
  const units = unitsQuery.data ?? [];
  const positionOptions = positionChoices(taskPositionOptions(activity.tasks, task), task);

  // ---------- Form ----------
  const {
    control,
    setValue,
    setError,
    clearErrors,
    trigger,
    getValues,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues, FormContext>({
    resolver: yupResolver(schema) as unknown as Resolver<FormValues, FormContext>,
    defaultValues: {
      id: task?.id,
      name: task?.name,
      code: task?.code,
      description: task?.description,
      measurement_unit_id: task?.measurement_unit_id,
      quantity:
        task?.quantity === undefined || task?.quantity === null ? undefined : String(task.quantity),
      start_date: task ? toIso(task.start_date) : null,
      end_date: task ? toIso(task.end_date) : null,
      handlers_ids: task?.id ? task.handlers?.map((handler) => handler.id) : [],
      weighted_percentage: task?.weighted_percentage,
      project_activity_id: task ? task.project_activity_id : activity.id,
      is_milestone: task?.is_milestone === 1,
      deliverable_contributions: task
        ? (task.deliverables ?? []).map((deliverable) => ({
            deliverable_id: deliverable.id,
            contribution_percentage: deliverable.contribution_percentage ?? null,
            currentPercentage: deliverable.contribution_percentage ?? null,
          }))
        : [],
      dependency_ids: task?.id ? task.dependencies?.map((dependency) => dependency.id) : [],
    },
    context: { activityTasks: activity.tasks ?? [], task },
  });

  const { fields, append, remove } = useFieldArray({ control, name: 'deliverable_contributions' });
  const [startDate, endDate, measurementUnitId, dependencyIds, contributions] = useWatch({
    control,
    name: [
      'start_date',
      'end_date',
      'measurement_unit_id',
      'dependency_ids',
      'deliverable_contributions',
    ],
  });

  // Web: every task of the project except the one being edited; the picked ones in tree order.
  const dependencyOptions = (task ? allTasks.filter((item) => item.id !== task.id) : allTasks).map(
    (item) => ({ value: item.id, label: item.name })
  );
  const dependencyValue = allTasks
    .filter((item) => (dependencyIds ?? []).includes(item.id))
    .map((item) => item.id);

  // ---------- Save (add / edit) ----------
  const mutation = useMutation({
    mutationFn: (values: FormValues) =>
      task
        ? wbsApi.updateTask({ ...(values as unknown as ProjectTaskPayload), id: task.id })
        : wbsApi.createTask(values as unknown as ProjectTaskPayload),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({
        queryKey: projectKeys.timelineActivities(organization?.id, project.id),
      });
      onNotice(data?.message || (task ? common.saved : common.created));
      onClose();
    },
    onError: (error) => {
      // Web shows a 400's validation_errors under the contribution rows only (and other
      // failures in a snackbar); mobile maps every field error and always shows the message.
      Object.entries(getFieldErrors(error)).forEach(([field, message]) =>
        setError(field as FieldPath<FormValues>, { type: 'server', message })
      );
      setErrorMessage(getErrorMessage(error, m.somethingWentWrong));
    },
  });

  // ---------- Field handlers (web onChange) ----------
  const toggleMilestone = () => {
    const isChecked = !isMilestone;
    setIsMilestone(isChecked);
    setValue('is_milestone', isChecked ? 1 : 0, VALIDATE);

    // A milestone is one unit that ends the day it starts.
    if (isChecked) {
      setValue('quantity', '1', VALIDATE);
      const currentStartDate = getValues('start_date');
      if (currentStartDate) {
        setValue('end_date', dayjs(currentStartDate).endOf('day').toISOString(), VALIDATE);
      }
    }
  };

  const changeStartDate = (value: string | null) => {
    setValue('start_date', value, VALIDATE);
    if (isMilestone && value) {
      setValue('end_date', dayjs(value).endOf('day').toISOString(), VALIDATE);
    }
  };

  // Web: a deliverable already on another row is refused with an error (the row keeps its
  // previous deliverable); clearing a row re-checks its percentage, which is then optional.
  const changeDeliverable = (index: number, deliverable: FlatDeliverable | null) => {
    const path = `deliverable_contributions.${index}.deliverable_id` as const;
    clearErrors(path);

    const currentDeliverables = (getValues('deliverable_contributions') ?? [])
      .map((item) => item.deliverable_id)
      .filter((id) => id !== null);
    const isDuplicate = currentDeliverables.some((id) => id === deliverable?.id);

    if (isDuplicate) {
      setError(path, { type: 'manual', message: t.errors.duplicateDeliverable });
    } else {
      clearErrors(path);
      setValue(path, deliverable?.id || null, VALIDATE);
    }

    if (!deliverable) {
      void trigger(`deliverable_contributions.${index}.contribution_percentage`);
    }
  };

  // Web: the deliverable's shares in this activity's tasks plus the new share (minus the saved
  // share of this task) must stay within 100%.
  // WEB-QUIRK: only this activity's tasks are counted (other activities' shares of the same
  // deliverable are not), and a share over 100% shows its error but keeps the last accepted
  // value in the form, which a submit then saves (web's resolver replaces the manual error).
  const changeContribution = (index: number, text: string) => {
    const path = `deliverable_contributions.${index}.contribution_percentage` as const;
    clearErrors(path);

    const inputValue = sanitizedNumber(text) || 0;
    const rows = getValues('deliverable_contributions') ?? [];
    const allDeliverables = (activity.tasks ?? []).flatMap((item) => item.deliverables ?? []);
    const currentDeliverableId = rows[index]?.deliverable_id;
    const totalExistingContribution = allDeliverables
      .filter((deliverable) => deliverable.id === currentDeliverableId)
      .reduce((total, deliverable) => total + (deliverable.contribution_percentage || 0), 0);
    const totalContributions =
      totalExistingContribution + inputValue - (rows[index]?.currentPercentage || 0);

    if (totalContributions > 100) {
      setError(path, {
        type: 'manual',
        message: format(t.errors.contributionExceeds, { total: totalContributions }),
      });
    } else {
      clearErrors(path);
      setValue(path, inputValue, VALIDATE);
    }
  };

  const title = task
    ? format(t.titles.edit, { name: task.name })
    : format(t.titles.new, { name: activity.name });

  return (
    <FormDialog
      title={title}
      cancelLabel={sh.cancel}
      submitLabel={sh.submit}
      submitting={mutation.isPending}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onClose}
      onSubmit={() => void handleSubmit((values) => mutation.mutate(values))()}
    >
      <TextField control={control} name="name" label={t.labels.taskName} />
      <TextField control={control} name="code" label={sh.code} />

      <Checkbox.Item
        label={t.labels.milestone}
        status={isMilestone ? 'checked' : 'unchecked'}
        position="leading"
        onPress={toggleMilestone}
        style={styles.checkbox}
        labelStyle={[styles.checkboxLabel, { color: palette.textPrimary }]}
      />

      {/* Web makes the quantity read-only for a milestone. */}
      <TextField
        control={control}
        name="quantity"
        label={sh.quantity}
        keyboardType="decimal-pad"
        disabled={isMilestone}
      />

      {/* ---------- measurement unit (web MeasurementSelector) ---------- */}
      <View style={styles.field}>
        {unitsQuery.isLoading ? (
          <ProgressBar indeterminate color={palette.primary} />
        ) : (
          <SelectInput
            label={sh.measurementUnit}
            options={units.map((unit) => ({ value: String(unit.id), label: unitLabel(unit) }))}
            value={
              measurementUnitId === undefined || measurementUnitId === null
                ? ''
                : String(measurementUnitId)
            }
            error={errors.measurement_unit_id?.message}
            onChange={(option) => {
              const unit = units.find((item) => String(item.id) === option.value) ?? null;
              setValue('measurement_unit', unit);
              setValue('measurement_unit_id', unit ? unit.id : '', VALIDATE);
            }}
          />
        )}
      </View>

      <View style={styles.field}>
        <MultiSelect
          label={t.labels.dependencies}
          options={dependencyOptions}
          value={dependencyValue}
          onChange={(ids) => setValue('dependency_ids', ids, VALIDATE)}
        />
      </View>

      <View style={styles.field}>
        <UsersSelector
          multiple
          label={t.labels.handlers}
          value={handlers}
          error={errors.handlers_ids?.message}
          onChange={(users) => {
            setHandlers(users);
            setValue(
              'handlers_ids',
              users.map((user) => user.id),
              VALIDATE
            );
          }}
        />
      </View>

      {/* ---------- dates (web DateTimePicker, not before the recording start date) ---------- */}
      <View style={styles.field}>
        <DateTimeInput
          label={sh.startDate}
          value={startDate}
          minDate={organization?.recording_start_date}
          error={errors.start_date?.message}
          onChange={changeStartDate}
        />
      </View>
      {/* Web disables the end date of a milestone (it follows the start date). */}
      <View
        style={[styles.field, isMilestone ? styles.disabled : null]}
        pointerEvents={isMilestone ? 'none' : 'auto'}
        accessibilityState={{ disabled: isMilestone }}
      >
        <DateTimeInput
          label={sh.endDate}
          value={endDate}
          minDate={startDate ?? organization?.recording_start_date}
          error={errors.end_date?.message}
          onChange={(value) => setValue('end_date', value, VALIDATE)}
        />
      </View>

      <PercentField
        label={t.labels.weightPercentage}
        defaultValue={task?.weighted_percentage}
        error={errors.weighted_percentage?.message}
        onChangeText={(text) =>
          setValue('weighted_percentage', text ? sanitizedNumber(text) : 0, VALIDATE)
        }
      />

      <ClearableSelect
        label={sh.position}
        options={positionOptions.map((option) => ({
          value: positionKey(option),
          label: option.name,
        }))}
        value={position ? positionKey(position) : ''}
        error={errors.position_index?.message}
        onChange={(picked) => {
          const option = picked
            ? (positionOptions.find((item) => positionKey(item) === picked.value) ?? null)
            : null;
          setPosition(option);
          setValue('position_index', positionIndexFor(option), VALIDATE);
        }}
      />

      <TextField
        control={control}
        name="description"
        label={sh.description}
        multiline
        numberOfLines={2}
      />

      {/* ---------- deliverable contributions ---------- */}
      <Text
        accessibilityRole="header"
        style={[styles.sectionTitle, { color: palette.textPrimary }]}
      >
        {t.titles.deliverableContributions}
      </Text>

      {fields.map((field, index) => {
        const rowErrors = errors.deliverable_contributions?.[index];
        const deliverableId = contributions?.[index]?.deliverable_id;
        return (
          <View key={field.id} style={[styles.contribution, { borderColor: palette.divider }]}>
            <View style={styles.flex}>
              <ClearableSelect
                label={t.labels.deliverable}
                options={deliverableOptions}
                value={
                  deliverableId === null || deliverableId === undefined ? '' : String(deliverableId)
                }
                error={rowErrors?.deliverable_id?.message}
                onChange={(option) =>
                  changeDeliverable(
                    index,
                    option
                      ? (deliverables.find((item) => String(item.id) === option.value) ?? null)
                      : null
                  )
                }
              />
              <PercentField
                label={t.labels.contributionPercentage}
                defaultValue={field.contribution_percentage}
                error={rowErrors?.contribution_percentage?.message}
                onChangeText={(text) => changeContribution(index, text)}
              />
            </View>
            <IconButton
              icon="close-box"
              iconColor={palette.error}
              size={20}
              style={styles.remove}
              accessibilityLabel={tips.removeDeliverableContribution}
              onPress={() => remove(index)}
            />
          </View>
        );
      })}

      <View style={styles.addRow}>
        <Button
          mode="outlined"
          icon="plus"
          accessibilityHint={tips.addDeliverableContribution}
          onPress={() => append({ deliverable_id: null, contribution_percentage: null })}
        >
          {t.buttons.addContribution}
        </Button>
      </View>
    </FormDialog>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  field: { marginBottom: 12 },
  checkbox: { paddingHorizontal: 0 },
  checkboxLabel: { fontFamily: fonts.medium, textAlign: 'left' },
  disabled: { opacity: 0.5 },
  sectionTitle: {
    fontFamily: fonts.bold,
    fontSize: 18,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 4,
  },
  contribution: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 4,
    borderTopWidth: 1,
    paddingTop: 8,
  },
  remove: { marginTop: 25 },
  addRow: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 8 },
});
