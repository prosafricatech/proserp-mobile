import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { View } from 'react-native';
import { ActivityIndicator, HelperText, TextInput } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../api/client';
import {
  leaveRequestsApi,
  type HrLeaveRequestPayload,
  type LeaveRequest,
} from '../../../api/modules/humanResources/leaveRequests/services';
import { leaveTypesApi } from '../../../api/modules/humanResources/leaveTypes/services';
import { useAuth } from '../../../auth/AuthProvider';
import FormDialog from '../../../components/common/FormDialog';
import DateTimeInput from '../../../components/form/DateTimeInput';
import { SelectInput } from '../../../components/form/SelectField';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import EmployeeSelector from '../employees/EmployeeSelector';
import { computeLeaveDays } from './leaveDayCount';

const t = dictionary.hr.leaveRequests;
const common = dictionary.hr.profileSectionsCommon;

type Field =
  'employee_id' | 'leave_type_id' | 'start_date' | 'end_date' | 'days_requested' | 'reason';

type Values = {
  employee_id: number | null;
  leave_type_id: number | null;
  start_date: string;
  end_date: string;
  days_requested: string;
  reason: string;
};

const schema = yup.object({
  employee_id: yup.number().nullable().required(t.form.validation.employeeRequired),
  leave_type_id: yup.number().nullable().required(t.form.validation.leaveTypeRequired),
  start_date: yup.string().required(t.form.validation.startDateRequired),
  end_date: yup.string().required(t.form.validation.endDateRequired),
  days_requested: yup
    .number()
    .typeError(t.form.validation.daysNumber)
    .required(t.form.validation.daysRequired)
    .min(0.5, t.form.validation.daysMin),
  reason: yup.string().max(1000, t.form.validation.reasonMax),
});

type Props = {
  leaveRequest?: LeaveRequest | null;
  // Inside an employee's profile the employee is fixed, so the selector is hidden.
  employeeId?: number;
  onClose: () => void;
  onNotice: (message: string) => void;
};

// Port of live-repo employees/profile/leaveRequests/LeaveRequestForm.tsx.
export default function LeaveRequestForm({ leaveRequest, employeeId, onClose, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const isEditing = !!leaveRequest?.id;

  // Edit opens with a fresh copy of the request, like web EditLeaveRequest.
  const detailQuery = useQuery({
    queryKey: ['humanResources', organizationId, 'leaveRequests', 'detail', leaveRequest?.id],
    queryFn: () => leaveRequestsApi.show(leaveRequest!.id),
    enabled: isEditing,
  });
  const record = detailQuery.data ?? leaveRequest;

  const initial = (source?: LeaveRequest | null): Values => ({
    employee_id: employeeId ?? source?.employee_id ?? null,
    leave_type_id: source?.leave_type_id ?? null,
    start_date: source?.start_date || '',
    end_date: source?.end_date || '',
    days_requested: String(source?.days_requested ?? 1),
    reason: source?.reason || '',
  });
  const [values, setValues] = useState<Values>(() => initial(record));
  const [loadedId, setLoadedId] = useState(detailQuery.data ? record?.id : undefined);
  // Re-seed once the fresh copy arrives (React's "adjust state while rendering").
  if (detailQuery.data && loadedId !== detailQuery.data.id) {
    setLoadedId(detailQuery.data.id);
    setValues(initial(detailQuery.data));
  }
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [errorMessage, setErrorMessage] = useState('');

  // ---- Leave types (web getLeaveTypesList page 1, limit 200) ----
  const leaveTypesQuery = useQuery({
    queryKey: ['humanResources', organizationId, 'leaveTypes', 'options'],
    queryFn: () => leaveTypesApi.list({ page: 1, limit: 200 }),
  });
  const leaveTypes = leaveTypesQuery.data?.data ?? [];
  const selectedLeaveType = leaveTypes.find((type) => type.id === values.leave_type_id);

  const daysFor = (next: Values) => {
    const type = leaveTypes.find((item) => item.id === next.leave_type_id);
    return computeLeaveDays(
      next.start_date,
      next.end_date,
      !!type?.excludes_saturday,
      !!type?.excludes_sunday
    );
  };
  const computedDays = daysFor(values);
  const excludedDaysLabel = [
    selectedLeaveType?.excludes_saturday && t.form.hint.saturdays,
    selectedLeaveType?.excludes_sunday && t.form.hint.sundays,
  ]
    .filter(Boolean)
    .join(t.form.hint.and);
  const daysDiffer = computedDays !== null && Number(values.days_requested) !== computedDays;
  const daysRequestedHint =
    computedDays === null
      ? undefined
      : t.form.hint.summary
          .replace(
            '{days}',
            (computedDays === 1 ? t.dayCountOne : t.dayCountMany).replace(
              '{n}',
              String(computedDays)
            )
          )
          .replace(
            '{excluded}',
            excludedDaysLabel ? t.form.hint.excluded.replace('{excluded}', excludedDaysLabel) : ''
          )
          .replace('{match}', daysDiffer ? t.form.hint.differs : t.form.hint.matches);

  // Changing the type or dates recounts days_requested; a hand edit stays until they change.
  const changeAndRecount = (patch: Partial<Values>, field: Field) => {
    setValues((current) => {
      const next = { ...current, ...patch };
      const days = daysFor(next);
      return days !== null ? { ...next, days_requested: String(days) } : next;
    });
    setErrors((current) => ({ ...current, [field]: undefined, days_requested: undefined }));
  };

  // ---- Save ----
  const mutation = useMutation({
    mutationFn: (payload: HrLeaveRequestPayload) =>
      isEditing
        ? leaveRequestsApi.update({ ...payload, id: leaveRequest!.id })
        : leaveRequestsApi.create(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['humanResources', organizationId, 'leaveRequests'],
      });
      onNotice(isEditing ? t.messages.updated : t.messages.added);
      onClose();
    },
    onError: (error) => {
      setErrors(getFieldErrors(error) as Partial<Record<Field, string>>);
      setErrorMessage(getErrorMessage(error, common.somethingWentWrong));
    },
  });

  const submit = () => {
    try {
      schema.validateSync(values, { abortEarly: false });
    } catch (error) {
      if (error instanceof yup.ValidationError) {
        const next: Partial<Record<Field, string>> = {};
        error.inner.forEach((issue) => {
          const key = issue.path as Field;
          if (key && !next[key]) next[key] = issue.message;
        });
        setErrors(next);
      }
      return;
    }
    mutation.mutate({
      employee_id: values.employee_id as number,
      leave_type_id: values.leave_type_id as number,
      start_date: values.start_date,
      end_date: values.end_date,
      days_requested: Number(values.days_requested),
      reason: values.reason,
    });
  };

  return (
    <FormDialog
      title={isEditing ? t.form.editTitle : t.form.addTitle}
      cancelLabel={common.cancel}
      submitLabel={common.submit}
      submitting={mutation.isPending}
      loading={isEditing && detailQuery.isFetching}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onClose}
      onSubmit={submit}
    >
      {!employeeId ? (
        <EmployeeSelector
          value={values.employee_id}
          error={errors.employee_id}
          onChange={(employee) => {
            setValues((current) => ({ ...current, employee_id: employee?.id ?? null }));
            setErrors((current) => ({ ...current, employee_id: undefined }));
          }}
        />
      ) : null}
      {leaveTypesQuery.isFetching && !leaveTypes.length ? (
        <ActivityIndicator />
      ) : (
        <SelectInput
          label={t.form.labels.leaveType}
          options={leaveTypes.map((type) => ({ value: String(type.id), label: type.name }))}
          value={values.leave_type_id ? String(values.leave_type_id) : ''}
          error={errors.leave_type_id}
          onChange={(option) =>
            changeAndRecount({ leave_type_id: Number(option.value) }, 'leave_type_id')
          }
        />
      )}
      <View>
        <TextInput
          mode="outlined"
          label={t.form.labels.daysRequested}
          keyboardType="decimal-pad"
          value={values.days_requested}
          error={!!errors.days_requested}
          onChangeText={(text) => {
            setValues((current) => ({ ...current, days_requested: text }));
            setErrors((current) => ({ ...current, days_requested: undefined }));
          }}
        />
        {errors.days_requested ? (
          <HelperText type="error">{errors.days_requested}</HelperText>
        ) : daysRequestedHint ? (
          <HelperText type="info" style={daysDiffer ? { color: palette.warning } : undefined}>
            {daysRequestedHint}
          </HelperText>
        ) : null}
      </View>
      <DateTimeInput
        label={t.form.labels.startDate}
        value={values.start_date || null}
        error={errors.start_date}
        onChange={(value) => changeAndRecount({ start_date: value ?? '' }, 'start_date')}
      />
      <DateTimeInput
        label={t.form.labels.endDate}
        value={values.end_date || null}
        error={errors.end_date}
        onChange={(value) => changeAndRecount({ end_date: value ?? '' }, 'end_date')}
      />
      <View>
        <TextInput
          mode="outlined"
          label={t.form.labels.reason}
          multiline
          numberOfLines={2}
          value={values.reason}
          error={!!errors.reason}
          onChangeText={(text) => {
            setValues((current) => ({ ...current, reason: text }));
            setErrors((current) => ({ ...current, reason: undefined }));
          }}
        />
        {errors.reason ? <HelperText type="error">{errors.reason}</HelperText> : null}
      </View>
    </FormDialog>
  );
}
