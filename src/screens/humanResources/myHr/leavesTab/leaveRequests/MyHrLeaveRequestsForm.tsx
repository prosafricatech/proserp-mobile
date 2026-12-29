import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import {
  ActivityIndicator,
  Appbar,
  Button,
  HelperText,
  Modal,
  Portal,
  Snackbar,
  TextInput,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as yup from 'yup';
import { getErrorMessage } from '../../../../../api/client';
import { myHrLeaveApi } from '../../../../../api/modules/humanResources/myHr/leave/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import DateTimeInput from '../../../../../components/form/DateTimeInput';
import { SelectInput } from '../../../../../components/form/SelectField';
import { dictionary } from '../../../../../i18n';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { computeLeaveDays } from '../../../leaveRequests/leaveDayCount';

const t = dictionary.myHr.leaves.requests.form;

type Field = 'leave_type_id' | 'start_date' | 'end_date' | 'days_requested' | 'reason';

type Values = {
  leave_type_id: number | null;
  start_date: string;
  end_date: string;
  days_requested: string;
  reason: string;
};

const schema = yup.object({
  leave_type_id: yup.number().nullable().required(t.errors.leaveTypeRequired),
  start_date: yup.string().required(t.errors.startDateRequired),
  end_date: yup.string().required(t.errors.endDateRequired),
  days_requested: yup
    .number()
    .typeError(t.errors.daysNumber)
    .required(t.errors.daysRequired)
    .min(0.5, t.errors.daysMin),
  reason: yup.string().max(1000, t.errors.reasonMax),
});

type Props = {
  onClose: () => void;
  onNotice: (message: string) => void;
};

// Port of live-repo leaveRequests/MyHrLeaveRequestsForm.tsx (create only; My HR never edits).
export default function MyHrLeaveRequestsForm({ onClose, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization?.id;
  const queryClient = useQueryClient();
  const [values, setValues] = useState<Values>({
    leave_type_id: null,
    start_date: '',
    end_date: '',
    days_requested: '1',
    reason: '',
  });
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [errorMessage, setErrorMessage] = useState('');

  // ---- Leave types ----
  const { data: leaveTypesPage, isFetching: fetchingLeaveTypes } = useQuery({
    queryKey: ['myHr', organizationId, 'leaveTypes'],
    queryFn: myHrLeaveApi.leaveTypes,
  });
  const leaveTypes = leaveTypesPage?.data ?? [];
  const selectedLeaveType = leaveTypes.find((type) => type.id === values.leave_type_id);

  // ---- Days hint (web computeLeaveDays + helper text) ----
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
    selectedLeaveType?.excludes_saturday && t.hint.saturdays,
    selectedLeaveType?.excludes_sunday && t.hint.sundays,
  ]
    .filter(Boolean)
    .join(t.hint.and);
  const daysDiffer = computedDays !== null && Number(values.days_requested) !== computedDays;
  const daysRequestedHint =
    computedDays === null
      ? undefined
      : (daysDiffer ? t.hint.differs : t.hint.matches)
          .replace('{days}', `${computedDays} ${computedDays === 1 ? t.hint.day : t.hint.days}`)
          .replace(
            '{excluded}',
            excludedDaysLabel ? t.hint.excluded.replace('{label}', excludedDaysLabel) : ''
          );

  // Web auto-fills days_requested whenever the type or dates change; a hand edit stays until
  // they change again.
  const changeAndRecount = (patch: Partial<Values>, field: Field) => {
    setValues((current) => {
      const next = { ...current, ...patch };
      const days = daysFor(next);
      return days !== null ? { ...next, days_requested: String(days) } : next;
    });
    setErrors((current) => ({ ...current, [field]: undefined, days_requested: undefined }));
  };

  // ---- Create mutation ----
  const mutation = useMutation({
    mutationFn: myHrLeaveApi.addLeaveRequest,
    onSuccess: () => {
      onNotice(t.messages.created);
      void queryClient.invalidateQueries({
        queryKey: ['myHr', organizationId, 'leaveRequests'],
      });
      onClose();
    },
    onError: (error) => {
      setErrorMessage(getErrorMessage(error));
      const validation = isAxiosError(error)
        ? (error.response?.data as { validation_errors?: Record<string, string[] | string> })
            ?.validation_errors
        : undefined;
      if (validation) {
        const next: Partial<Record<Field, string>> = {};
        Object.entries(validation).forEach(([field, message]) => {
          next[field as Field] = Array.isArray(message) ? message[0] : message;
        });
        setErrors(next);
      }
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
      leave_type_id: values.leave_type_id as number,
      start_date: values.start_date,
      end_date: values.end_date,
      days_requested: Number(values.days_requested),
      reason: values.reason,
    });
  };

  return (
    <Portal>
      <Modal
        visible
        dismissable={!mutation.isPending}
        onDismiss={onClose}
        contentContainerStyle={[styles.modal, { backgroundColor: palette.background }]}
      >
        <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
          <Appbar.Header statusBarHeight={0} style={{ backgroundColor: palette.paper }}>
            <Appbar.Content title={t.createTitle} />
            <Appbar.Action icon="close" onPress={onClose} disabled={mutation.isPending} />
          </Appbar.Header>

          <KeyboardAwareScrollView
            bottomOffset={24}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
          >
            {fetchingLeaveTypes && !leaveTypes.length ? (
              <ActivityIndicator />
            ) : (
              <SelectInput
                label={t.labels.leaveType}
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
                label={t.labels.daysRequested}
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
              label={t.labels.startDate}
              value={values.start_date || null}
              error={errors.start_date}
              onChange={(value) => changeAndRecount({ start_date: value ?? '' }, 'start_date')}
            />
            <DateTimeInput
              label={t.labels.endDate}
              value={values.end_date || null}
              error={errors.end_date}
              onChange={(value) => changeAndRecount({ end_date: value ?? '' }, 'end_date')}
            />

            <View>
              <TextInput
                mode="outlined"
                label={t.labels.reason}
                multiline
                numberOfLines={3}
                value={values.reason}
                error={!!errors.reason}
                onChangeText={(text) => {
                  setValues((current) => ({ ...current, reason: text }));
                  setErrors((current) => ({ ...current, reason: undefined }));
                }}
              />
              {errors.reason ? <HelperText type="error">{errors.reason}</HelperText> : null}
            </View>
          </KeyboardAwareScrollView>

          <View style={[styles.footer, { borderColor: palette.divider }]}>
            <Button onPress={onClose} disabled={mutation.isPending}>
              {t.buttons.cancel}
            </Button>
            <Button mode="contained" loading={mutation.isPending} onPress={submit}>
              {t.buttons.submit}
            </Button>
          </View>
        </SafeAreaView>
        <Snackbar visible={!!errorMessage} onDismiss={() => setErrorMessage('')} duration={4000}>
          {errorMessage}
        </Snackbar>
      </Modal>
    </Portal>
  );
}

const styles = StyleSheet.create({
  modal: { flex: 1, margin: 0 },
  flex: { flex: 1 },
  content: { padding: 16, gap: 12 },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    padding: 12,
    borderTopWidth: 1,
  },
});
