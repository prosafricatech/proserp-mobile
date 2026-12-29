import { useMutation, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { Appbar, Button, HelperText, Modal, Portal, Snackbar, TextInput } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as yup from 'yup';
import { getErrorMessage } from '../../../../api/client';
import {
  myHrLoanRequestsApi,
  type LoanRecoveryMode,
  type MyHrLoanRequest,
} from '../../../../api/modules/humanResources/myHr/loanRequests/services';
import { useAuth } from '../../../../auth/AuthProvider';
import NumberInput from '../../../../components/form/NumberInput';
import { SelectInput } from '../../../../components/form/SelectField';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';

const t = dictionary.myHr.loans.form;

type Field = 'amount' | 'installments' | 'installment_amount_requested' | 'reason';

type Values = {
  amount: number | null;
  recovery_mode: LoanRecoveryMode;
  installments: string;
  installment_amount_requested: number | null;
  reason: string;
};

const schema = yup.object({
  amount: yup.number().nullable().required(t.errors.required).min(0, t.errors.amountMin),
  recovery_mode: yup.string().oneOf(['installments', 'fixed_amount']).required(),
  installments: yup.string().when('recovery_mode', {
    is: 'installments',
    then: (rule) => rule.required(t.errors.installmentsRequired),
    otherwise: (rule) => rule.nullable(),
  }),
  installment_amount_requested: yup
    .number()
    .nullable()
    .when('recovery_mode', {
      is: 'fixed_amount',
      then: (rule) =>
        rule
          .required(t.errors.fixedAmountRequired)
          .max(yup.ref('amount'), t.errors.exceedsLoanAmount),
      otherwise: (rule) => rule.nullable(),
    }),
  reason: yup.string().nullable(),
});

type Props = {
  // Present when editing (creator only, while still in review).
  loan?: MyHrLoanRequest | null;
  onClose: () => void;
  onNotice: (message: string) => void;
};

// Port of live-repo humanResources/myHr/loansTab/LoanRequstForm.tsx.
export default function LoanRequestForm({ loan = null, onClose, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization?.id;
  const queryClient = useQueryClient();
  const isEditing = !!loan?.id;
  const [values, setValues] = useState<Values>({
    amount: loan?.amount ?? null,
    recovery_mode: loan?.recovery_mode ?? 'installments',
    installments: loan?.installments ? String(loan.installments) : '',
    installment_amount_requested: loan?.installment_amount_requested ?? null,
    reason: loan?.reason ?? '',
  });
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [errorMessage, setErrorMessage] = useState('');

  const change = <K extends keyof Values>(field: K, value: Values[K]) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  // ---- Save mutation ----
  const mutation = useMutation({
    mutationFn: (payload: Values) =>
      isEditing
        ? myHrLoanRequestsApi.updateLoanRequest({ id: loan!.id, ...payload })
        : myHrLoanRequestsApi.addLoanRequest(payload),
    onSuccess: () => {
      onNotice(isEditing ? t.messages.updated : t.messages.added);
      void queryClient.invalidateQueries({
        queryKey: ['myHr', organizationId, 'loanRequests'],
      });
      onClose();
    },
    onError: (error) => {
      const serverMessage = isAxiosError(error)
        ? (error.response?.data as { message?: string })?.message
        : undefined;
      setErrorMessage(serverMessage || getErrorMessage(error) || t.messages.somethingWentWrong);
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
    mutation.mutate(values);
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
            <Appbar.Content title={isEditing ? t.editTitle : t.createTitle} />
            <Appbar.Action icon="close" onPress={onClose} disabled={mutation.isPending} />
          </Appbar.Header>

          <KeyboardAwareScrollView
            bottomOffset={24}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
          >
            <NumberInput
              label={t.labels.amount}
              value={values.amount}
              error={errors.amount}
              onChange={(value) => change('amount', value)}
            />

            <SelectInput
              label={t.labels.recoveryMode}
              options={[
                { value: 'installments', label: t.labels.byInstallmentCount },
                { value: 'fixed_amount', label: t.labels.byFixedAmount },
              ]}
              value={values.recovery_mode}
              onChange={(option) => change('recovery_mode', option.value as LoanRecoveryMode)}
            />

            {values.recovery_mode === 'fixed_amount' ? (
              <View>
                <NumberInput
                  label={t.labels.amountPerPeriod}
                  value={values.installment_amount_requested}
                  error={errors.installment_amount_requested}
                  onChange={(value) => change('installment_amount_requested', value)}
                />
                {!errors.installment_amount_requested ? (
                  <HelperText type="info">{t.helpers.installmentsDerived}</HelperText>
                ) : null}
              </View>
            ) : (
              <View>
                <TextInput
                  mode="outlined"
                  label={t.labels.installments}
                  keyboardType="number-pad"
                  value={values.installments}
                  error={!!errors.installments}
                  onChangeText={(text) => change('installments', text)}
                />
                {errors.installments ? (
                  <HelperText type="error">{errors.installments}</HelperText>
                ) : null}
              </View>
            )}

            <TextInput
              mode="outlined"
              label={t.labels.reason}
              multiline
              numberOfLines={2}
              value={values.reason}
              onChangeText={(text) => change('reason', text)}
            />
          </KeyboardAwareScrollView>

          <View style={[styles.footer, { borderColor: palette.divider }]}>
            <Button onPress={onClose} disabled={mutation.isPending}>
              {t.buttons.cancel}
            </Button>
            <Button mode="contained" loading={mutation.isPending} onPress={submit}>
              {isEditing ? t.buttons.update : t.buttons.create}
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
