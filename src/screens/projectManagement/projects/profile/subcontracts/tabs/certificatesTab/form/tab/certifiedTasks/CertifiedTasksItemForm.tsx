// Port of live-repo projectManagement/projects/profile/subcontracts/tabs/certificatesTab/form/tab/
// certifiedTasks/CertifiedTasksItemForm.tsx: the certified task line form, both as the tab's add
// form and as a row's editor. Picking a task fills its rate and unit and asks the backend how much
// of it is executed and still uncertified at the certificate date; the quantity may exceed
// neither.
import { yupResolver } from '@hookform/resolvers/yup';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useImperativeHandle, useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, IconButton, ProgressBar } from 'react-native-paper';
import * as yup from 'yup';
import { subcontractsApi } from '../../../../../../../../../../api/modules/projectManagement/subcontracts/services';
import { useAuth } from '../../../../../../../../../../auth/AuthProvider';
import {
  SelectInput,
  type SelectOption,
} from '../../../../../../../../../../components/form/SelectField';
import { dictionary, format } from '../../../../../../../../../../i18n';
import { useAppTheme } from '../../../../../../../../../../theme/ThemeProvider';
import { projectKeys } from '../../../../../../../../projectQueries';
import {
  atLeastTwoDecimals,
  type CertifiedTaskLine,
  type LineFormHandle,
} from '../../certificateLines';
import { LineNumberField, LineTextField } from '../../LineFields';

const t = dictionary.projectManagement.certificates.certifiedTasks;
const shared = dictionary.projectManagement.core.shared;
const tips = dictionary.tooltips;

type FormValues = {
  id?: number;
  project_subcontract_task_id?: number;
  certified_quantity?: number | string;
  remarks?: string;
  task?: CertifiedTaskLine['task'];
  response_uncertified_quantity?: number;
  response_executed_quantity?: number;
  rate?: number;
};

const schema = yup.object({
  project_subcontract_task_id: yup
    .number()
    .required(t.errors.taskRequired)
    .typeError(t.errors.taskRequired),
  certified_quantity: yup
    .number()
    .required(t.errors.quantityRequired)
    .positive(t.errors.quantityPositive)
    .typeError(t.errors.quantityValid)
    .test('min-certified', function (value) {
      const { response_uncertified_quantity } = this.parent as FormValues;
      if (response_uncertified_quantity == null || value == null) return true;
      return (
        value <= response_uncertified_quantity ||
        this.createError({
          message: format(t.errors.exceedsUncertified, {
            quantity: response_uncertified_quantity,
          }),
        })
      );
    })
    .test('max-executed', function (value) {
      const { response_executed_quantity } = this.parent as FormValues;
      if (response_executed_quantity == null || value == null) return true;
      return (
        value <= response_executed_quantity ||
        this.createError({
          message: format(t.errors.exceedsExecuted, { quantity: response_executed_quantity }),
        })
      );
    }),
});

type Props = {
  // Web certificate?.project_subcontract_id || subContract?.id: whose tasks are offered.
  subcontractId?: number;
  // The certificate date: the as_at of the task lookup.
  certificateDate: string;
  // The row being edited; none for the add form.
  taskItem?: CertifiedTaskLine;
  // Add / Done: the line to put on the list.
  onSubmitLine: (line: CertifiedTaskLine) => void;
  // A row editor's cancel button.
  onCancelEdit?: () => void;
  ref?: React.Ref<LineFormHandle>;
};

export default function CertifiedTasksItemForm({
  subcontractId,
  certificateDate,
  taskItem,
  onSubmitLine,
  onCancelEdit,
  ref,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();

  const [unitToDisplay, setUnitToDisplay] = useState<string | undefined>(
    taskItem?.unit_symbol ||
      taskItem?.task?.measurement_unit?.symbol ||
      taskItem?.measurement_unit?.symbol
  );
  const [isRetrievingDetails, setIsRetrievingDetails] = useState(false);

  const {
    control,
    handleSubmit,
    setValue,
    getValues,
    formState: { errors, isDirty },
  } = useForm<FormValues>({
    resolver: yupResolver(schema) as never,
    defaultValues: {
      id: taskItem?.id,
      project_subcontract_task_id: taskItem?.project_subcontract_task_id,
      certified_quantity: taskItem?.certified_quantity,
      remarks: taskItem?.remarks || '',
      task: taskItem?.task,
      response_uncertified_quantity: taskItem?.response_uncertified_quantity,
      response_executed_quantity: taskItem?.response_executed_quantity,
      rate: taskItem?.rate ? taskItem.rate : taskItem?.task?.rate,
    },
  });
  const [taskId, quantity, rate, remarks] = useWatch({
    control,
    name: ['project_subcontract_task_id', 'certified_quantity', 'rate', 'remarks'],
  });

  // ---------- the subcontract's tasks (web ['subContractTasks', id]) ----------
  const tasksQuery = useQuery({
    queryKey: projectKeys.subcontracts.tasks(organizationId, subcontractId),
    queryFn: () => subcontractsApi.tasks(subcontractId as number),
    enabled: !!subcontractId,
  });
  const subcontractTasks = useMemo(() => tasksQuery.data ?? [], [tasksQuery.data]);
  const taskOptions = useMemo<SelectOption[]>(
    () =>
      subcontractTasks.map((subcontractTask) => ({
        value: String(subcontractTask.id),
        label: subcontractTask.project_task?.name || '',
      })),
    [subcontractTasks]
  );

  // ---------- executed / uncertified quantity at the certificate date ----------
  // WEB-QUIRK: web ignores a failed lookup, so the quantity is then checked against neither.
  const retrieveTaskDetails = async (id: number) => {
    setIsRetrievingDetails(true);
    try {
      const details = await queryClient.fetchQuery({
        queryKey: projectKeys.subcontracts.taskDetails(organizationId, id, certificateDate),
        queryFn: () => subcontractsApi.taskDetails(id, certificateDate),
        staleTime: 0,
      });
      // A later pick replaced this task while the answer was on its way.
      if (getValues('project_subcontract_task_id') !== id) return;
      setValue('response_uncertified_quantity', details?.uncertified_quantity ?? 0);
      setValue('response_executed_quantity', details?.executed_quantity ?? 0);
    } catch {
      // Web has no catch either: the line keeps whatever limits it had.
    } finally {
      setIsRetrievingDetails(false);
    }
  };

  const pickTask = (option: SelectOption) => {
    const subcontractTask = subcontractTasks.find((item) => String(item.id) === option.value);
    if (!subcontractTask) return;
    const task = subcontractTask.project_task;
    setUnitToDisplay(task?.measurement_unit?.symbol);
    setValue('task', task ?? undefined);
    setValue(
      'rate',
      subcontractTask.rate ?? (task as { rate?: number } | null | undefined)?.rate ?? 0
    );
    setValue('project_subcontract_task_id', subcontractTask.id, {
      shouldDirty: true,
      shouldValidate: true,
    });
    void retrieveTaskDetails(subcontractTask.id);
  };

  // ---------- Add / Done (web updateItems) ----------
  // The certificate form appends or replaces the line, then clears the add form / closes the row
  // editor, as web's reset() + setClearFormKey + setShowForm(false) do.
  const applyLine = (values: FormValues) => {
    onSubmitLine({ ...values, unit_symbol: unitToDisplay, rate: values.rate });
  };

  useImperativeHandle(ref, () => ({
    isDirty: () => isDirty,
    submit: () =>
      new Promise<boolean>((resolve, reject) => {
        handleSubmit(
          (values) => {
            applyLine(values);
            resolve(true);
          },
          () => resolve(false)
        )().catch(reject);
      }),
  }));

  return (
    <View style={styles.form}>
      <View>
        {tasksQuery.isLoading ? (
          <ProgressBar indeterminate color={palette.primary} style={styles.progress} />
        ) : (
          <SelectInput
            label={t.labels.projectTask}
            options={taskOptions}
            value={taskId != null ? String(taskId) : ''}
            error={errors.project_subcontract_task_id?.message}
            onChange={pickTask}
          />
        )}
      </View>

      <View>
        {isRetrievingDetails ? (
          <ProgressBar indeterminate color={palette.primary} style={styles.progress} />
        ) : (
          <LineNumberField
            label={t.labels.certifiedQuantity}
            value={quantity}
            affix={unitToDisplay}
            error={errors.certified_quantity?.message}
            onChange={(value) =>
              setValue('certified_quantity', value, { shouldDirty: true, shouldValidate: true })
            }
          />
        )}
      </View>

      <LineTextField
        label={t.labels.rate}
        value={rate != null ? atLeastTwoDecimals(Number(rate)) : ''}
        readOnly
      />

      <LineTextField
        label={t.labels.remarks}
        value={remarks ?? ''}
        multiline
        onChange={(text) => setValue('remarks', text, { shouldDirty: true })}
      />

      <View style={styles.actions}>
        <Button
          mode="contained"
          compact
          icon={taskItem ? 'check' : 'plus'}
          onPress={() => void handleSubmit(applyLine)()}
        >
          {taskItem ? shared.done : shared.add}
        </Button>
        {taskItem && onCancelEdit ? (
          <IconButton
            icon="close-box"
            size={20}
            iconColor={palette.error}
            accessibilityLabel={tips.cancelEdit}
            onPress={onCancelEdit}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 4, paddingVertical: 8 },
  progress: { marginVertical: 24 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 4 },
});
