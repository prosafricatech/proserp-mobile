// Port of live-repo projectManagement/projects/profile/subcontracts/tabs/tasks/SubContractTasks.jsx:
// add or edit a subcontract task (project task, expense ledger, quantity, rate, start and end
// dates, remarks).
// Render it only while open. It gets the timeline and the subcontract's tasks as props: its
// fields render in a Portal, outside the project profile provider.
import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useRef, useState } from 'react';
import { Controller, useForm, useWatch, type Path, type Resolver } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { ProgressBar, Text } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../../../../../api/client';
import { subcontractsApi } from '../../../../../../../api/modules/projectManagement/subcontracts/services';
import type {
  Subcontract,
  SubcontractTask,
  TimelineActivity,
} from '../../../../../../../api/modules/projectManagement/types';
import { wbsApi } from '../../../../../../../api/modules/projectManagement/wbs/services';
import { useAuth } from '../../../../../../../auth/AuthProvider';
import FormDialog from '../../../../../../../components/common/FormDialog';
import DateTimeInput from '../../../../../../../components/form/DateTimeInput';
import LedgerSelect from '../../../../../../../components/form/LedgerSelect';
import NumberInput from '../../../../../../../components/form/NumberInput';
import TextField from '../../../../../../../components/form/TextField';
import { dictionary, format } from '../../../../../../../i18n';
import { useAppTheme } from '../../../../../../../theme/ThemeProvider';
import OptionPicker, { type PickerOption } from '../../../../../../../components/form/OptionPicker';
import { projectKeys } from '../../../../../projectQueries';
import { flattenTasks } from '../../../../../shared/flatten';

const t = dictionary.projectManagement.subcontracts.subcontractTasks;
const core = dictionary.projectManagement.core;
const common = dictionary.masters.common;

// Web LedgerSelect allowedGroups.
const EXPENSE_GROUPS = ['Expenses'];

// The project tasks already in this subcontract (web existingTasks: each row's project_task).
export type ExistingTask = { id: number };

// Web existingTasks: subContractTasks?.flatMap(contract => contract.project_task). Mobile drops
// rows without a project task (web would fail on them while validating).
export const existingProjectTasks = (subcontractTasks: SubcontractTask[] | undefined) =>
  (subcontractTasks ?? []).flatMap((task): ExistingTask[] =>
    task.project_task ? [task.project_task] : []
  );

type FormValues = {
  id?: number;
  project_subcontract_id?: number;
  expense_ledger_id?: number | null;
  project_task_id?: number | null;
  unsubcontracted_quantity?: number | null;
  quantity?: number | null;
  rate?: number | null;
  start_date: string | null;
  end_date: string | null;
  remarks?: string | null;
};

// Fields a backend validation error can be shown under.
const FORM_FIELDS = new Set<string>([
  'project_task_id',
  'expense_ledger_id',
  'quantity',
  'rate',
  'start_date',
  'end_date',
  'remarks',
]);

// Web validationSchema (its yup context: existingTasks and the task being edited).
const buildSchema = (existingTasks: ExistingTask[], subcontractTask: SubcontractTask | null) =>
  yup.object({
    rate: yup.number().nullable().required(t.rateRequired).typeError(t.rateRequired),
    expense_ledger_id: yup
      .number()
      .nullable()
      .required(t.expenseLedgerRequired)
      .typeError(t.expenseLedgerRequired),
    project_task_id: yup
      .number()
      .nullable()
      .required(t.projectTaskRequired)
      .typeError(t.projectTaskRequired)
      .test(
        'unique-task',
        t.taskAlreadyInSubcontract,
        (value) =>
          // The edited task's own project task does not count.
          !existingTasks.some((task) =>
            subcontractTask && subcontractTask.project_task?.id === task.id
              ? false
              : task.id === value
          )
      ),
    quantity: yup
      .number()
      .nullable()
      .required(t.quantityRequired)
      .typeError(t.quantityRequired)
      .test('max-quantity', function (value) {
        const originalQuantity = this.parent.unsubcontracted_quantity as number | null | undefined;
        // WEB-QUIRK: web compares as JavaScript does, so a null remaining quantity counts as 0
        // (before a task is picked) and an undefined one never fails.
        if (value != null && originalQuantity !== undefined && value > (originalQuantity ?? 0)) {
          return this.createError({
            message: format(t.quantityExceeds, { remaining: originalQuantity ?? 0 }),
          });
        }
        return true;
      }),
  });

type Props = {
  subcontract: Subcontract;
  projectId: number;
  timelineActivities: TimelineActivity[];
  existingTasks: ExistingTask[];
  // The task being edited; none to add one.
  subcontractTask?: SubcontractTask | null;
  onClose: () => void;
  onNotice: (message: string) => void;
};

export default function SubcontractTaskForm({
  subcontract,
  projectId,
  timelineActivities,
  existingTasks,
  subcontractTask = null,
  onClose,
  onNotice,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  const organizationId = organization?.id;
  const queryClient = useQueryClient();
  const [unitToDisplay, setUnitToDisplay] = useState<string | null>(
    subcontractTask?.project_task?.measurement_unit?.symbol ?? null
  );
  const [isRetrievingDetails, setIsRetrievingDetails] = useState(false);
  const [dialogError, setDialogError] = useState('');
  // Only the latest picked task's details may update the form.
  const latestDetailsRequest = useRef(0);

  const schema = useMemo(
    () => buildSchema(existingTasks, subcontractTask),
    [existingTasks, subcontractTask]
  );

  const { control, handleSubmit, setValue, setError, getValues, trigger } = useForm<FormValues>({
    resolver: yupResolver(schema) as unknown as Resolver<FormValues>,
    defaultValues: {
      id: subcontractTask?.id,
      project_subcontract_id: subcontractTask
        ? subcontractTask.project_subcontract_id
        : subcontract.id,
      expense_ledger_id: subcontractTask?.expense_ledger_id,
      project_task_id: subcontractTask?.project_task_id,
      unsubcontracted_quantity: subcontractTask ? subcontractTask.unsubcontracted_quantity : null,
      quantity: subcontractTask?.quantity,
      rate: subcontractTask?.rate,
      start_date: subcontractTask?.start_date
        ? dayjs(subcontractTask.start_date).toISOString()
        : null,
      end_date: subcontractTask?.end_date ? dayjs(subcontractTask.end_date).toISOString() : null,
      remarks: subcontractTask?.remarks,
    },
  });
  const startDate = useWatch({ control, name: 'start_date' });

  // ---------- task options (web getTaskOptions: every task of the timeline) ----------
  const tasks = useMemo(() => flattenTasks(timelineActivities), [timelineActivities]);
  const taskOptions = useMemo<PickerOption[]>(
    () => tasks.map((task) => ({ value: String(task.id), label: task.name })),
    [tasks]
  );
  // The saved task keeps its name if the timeline does not hold it.
  const savedTaskOptions = useMemo<PickerOption[]>(
    () =>
      subcontractTask?.project_task
        ? [
            {
              value: String(subcontractTask.project_task.id),
              label: subcontractTask.project_task.name ?? '',
            },
          ]
        : [],
    [subcontractTask]
  );

  // Web useEffect on unsubcontracted_quantity: re-check an entered quantity against it.
  const revalidateQuantity = () => {
    if (Number(getValues('quantity')) > 0) {
      void trigger('quantity');
    }
  };

  // Web retrieveTaskDetails (GET /project-tasks/{id}): the task's unsubcontracted quantity.
  const retrieveTaskDetails = async (taskId: number) => {
    const request = latestDetailsRequest.current + 1;
    latestDetailsRequest.current = request;
    setIsRetrievingDetails(true);
    try {
      const details = await queryClient.fetchQuery({
        queryKey: projectKeys.tasks.detail(organizationId, taskId),
        queryFn: () => wbsApi.taskDetails(taskId),
        staleTime: 0,
      });
      if (request === latestDetailsRequest.current) {
        setValue('unsubcontracted_quantity', details?.unsubcontracted_quantity);
        revalidateQuantity();
      }
    } catch (error) {
      // Web leaves its progress bar running when this fails; mobile reports it.
      if (request === latestDetailsRequest.current) {
        setDialogError(getErrorMessage(error));
      }
    } finally {
      if (request === latestDetailsRequest.current) {
        setIsRetrievingDetails(false);
      }
    }
  };

  // Web Autocomplete onChange: the unit and the task's quantity at once, then its details.
  const changeTask = (values: string[]) => {
    const task = tasks.find((option) => String(option.id) === values[0]);
    if (task) {
      setUnitToDisplay(task.measurement_unit?.symbol ?? null);
      setValue('unsubcontracted_quantity', task.quantity);
      setValue('project_task_id', task.id, { shouldValidate: true, shouldDirty: true });
      revalidateQuantity();
      void retrieveTaskDetails(task.id);
    } else {
      setUnitToDisplay(null);
      setValue('project_task_id', null, { shouldValidate: true, shouldDirty: true });
    }
  };

  // ---------- save (web addSubContractTask / updateSubContractTask) ----------
  const mutation = useMutation({
    mutationFn: (values: FormValues) =>
      subcontractTask
        ? subcontractsApi.updateTask({ ...values, id: subcontractTask.id })
        : subcontractsApi.createTask(values),
    onSuccess: (data) => {
      // Web invalidates ['subContractTasks'] and ['subcontracts'] (the contract sum changes).
      void queryClient.invalidateQueries({
        queryKey: projectKeys.subcontracts.tasks(organizationId, subcontract.id),
      });
      void queryClient.invalidateQueries({
        queryKey: projectKeys.subcontracts.list(organizationId, projectId),
      });
      onNotice(data?.message || (subcontractTask ? common.saved : common.created));
      onClose();
    },
    onError: (error) => {
      Object.entries(getFieldErrors(error)).forEach(([field, message]) => {
        if (FORM_FIELDS.has(field)) {
          setError(field as Path<FormValues>, { type: 'server', message });
        }
      });
      setDialogError(getErrorMessage(error));
    },
  });

  const onSubmit = handleSubmit((values) => mutation.mutate(values));

  return (
    <FormDialog
      title={subcontractTask ? t.editTitle : t.newTitle}
      cancelLabel={core.common.cancel}
      submitLabel={core.common.submit}
      submitting={mutation.isPending}
      errorMessage={dialogError}
      onErrorDismiss={() => setDialogError('')}
      onDismiss={onClose}
      onSubmit={() => void onSubmit()}
    >
      <Controller
        control={control}
        name="project_task_id"
        render={({ field, fieldState }) => (
          <OptionPicker
            label={t.projectTask}
            options={taskOptions}
            knownOptions={savedTaskOptions}
            value={field.value != null ? [String(field.value)] : []}
            clearable
            error={fieldState.error?.message}
            onChange={changeTask}
          />
        )}
      />

      <Controller
        control={control}
        name="expense_ledger_id"
        render={({ field, fieldState }) => (
          <LedgerSelect
            label={t.expense}
            allowedGroups={EXPENSE_GROUPS}
            value={field.value}
            error={fieldState.error?.message}
            // WEB-QUIRK: web sets 0 when the ledger is cleared.
            onChange={(ledger) =>
              setValue('expense_ledger_id', ledger ? ledger.id : 0, {
                shouldValidate: true,
                shouldDirty: true,
              })
            }
          />
        )}
      />

      {/* Web shows a progress bar instead of the quantity while the task's details load. */}
      {isRetrievingDetails ? (
        <View style={styles.retrieving}>
          <Text style={[styles.label, { color: palette.textSecondary }]}>{t.quantityLabel}</Text>
          <ProgressBar indeterminate color={palette.primary} />
        </View>
      ) : (
        <Controller
          control={control}
          name="quantity"
          render={({ field, fieldState }) => (
            <NumberInput
              label={t.quantityLabel}
              value={field.value}
              suffix={unitToDisplay ?? undefined}
              blankZero
              error={fieldState.error?.message}
              // WEB-QUIRK: an emptied quantity is sent as 0.
              onChange={(value) =>
                setValue('quantity', value ?? 0, { shouldValidate: true, shouldDirty: true })
              }
            />
          )}
        />
      )}

      <Controller
        control={control}
        name="rate"
        render={({ field, fieldState }) => (
          <NumberInput
            label={t.rateLabel}
            value={field.value}
            blankZero
            error={fieldState.error?.message}
            // WEB-QUIRK: an emptied rate is sent as 0.
            onChange={(value) =>
              setValue('rate', value ?? 0, { shouldValidate: true, shouldDirty: true })
            }
          />
        )}
      />

      {/* Web DateTimePicker: no clear button, the value is sent as an ISO string. */}
      <Controller
        control={control}
        name="start_date"
        render={({ field, fieldState }) => (
          <DateTimeInput
            label={t.startDate}
            value={field.value}
            minDate={organization?.recording_start_date}
            error={fieldState.error?.message}
            onChange={(value) =>
              setValue('start_date', value, { shouldValidate: true, shouldDirty: true })
            }
          />
        )}
      />

      <Controller
        control={control}
        name="end_date"
        render={({ field, fieldState }) => (
          <DateTimeInput
            label={t.endDate}
            value={field.value}
            minDate={startDate}
            error={fieldState.error?.message}
            onChange={(value) =>
              setValue('end_date', value, { shouldValidate: true, shouldDirty: true })
            }
          />
        )}
      />

      <TextField control={control} name="remarks" label={t.remarks} multiline numberOfLines={2} />
    </FormDialog>
  );
}

const styles = StyleSheet.create({
  retrieving: { gap: 8, paddingVertical: 8 },
  label: { fontSize: 13 },
});
