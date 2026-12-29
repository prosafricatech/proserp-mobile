import dayjs from 'dayjs';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type { PostTransactionsPayload } from '../../../api/modules/humanResources/payrollRuns/services';
import DateTimeInput from '../../../components/form/DateTimeInput';
import { SelectInput } from '../../../components/form/SelectField';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import HrDecisionDialog from '../HrDecisionDialog';
import HrFieldLabel from '../HrFieldLabel';
import { useRunLedgerOptions } from './payrollRunShared';

type Labels = {
  postTitle: string;
  postInfo: string;
  salaryExpenseAccount: string;
  payeAccount: string;
  fallbackPayableAccount: string;
  transactionDate: string;
  cancel: string;
  post: string;
};

const emptyForm = (): PostTransactionsPayload => ({
  salary_expense_ledger_id: 0,
  paye_payable_ledger_id: 0,
  fallback_payable_ledger_id: 0,
  transaction_date: dayjs().toISOString(),
});

// The "Post Payroll Transactions" dialog both PayrollRunActions and PayrollRunItemAction
// render (web duplicates it in each). Mounted only while open, so it starts empty each time.
export default function PostTransactionsDialog({
  labels: t,
  submitting,
  errorMessage,
  onErrorDismiss,
  onDismiss,
  onSubmit,
}: {
  labels: Labels;
  submitting: boolean;
  errorMessage?: string;
  onErrorDismiss?: () => void;
  onDismiss: () => void;
  onSubmit: (form: PostTransactionsPayload) => void;
}) {
  const { palette } = useAppTheme();
  const [postForm, setPostForm] = useState<PostTransactionsPayload>(emptyForm);
  const expenseOptions = useRunLedgerOptions(['Expenses'], true);
  const liabilityOptions = useRunLedgerOptions(['Liabilities'], true);

  const isPostFormValid =
    postForm.salary_expense_ledger_id > 0 &&
    postForm.paye_payable_ledger_id > 0 &&
    postForm.fallback_payable_ledger_id > 0;

  const ledgerField = (
    label: string,
    key: keyof Omit<PostTransactionsPayload, 'transaction_date'>,
    options: typeof expenseOptions
  ) => (
    <SelectInput
      label={label}
      options={options}
      value={postForm[key] ? String(postForm[key]) : ''}
      onChange={(option) =>
        setPostForm((state) => ({ ...state, [key]: Number(option.value) || 0 }))
      }
    />
  );

  return (
    <HrDecisionDialog
      title={t.postTitle}
      cancelLabel={t.cancel}
      submitting={submitting}
      errorMessage={errorMessage}
      onErrorDismiss={onErrorDismiss}
      onDismiss={onDismiss}
      actions={[
        {
          label: t.post,
          color: palette.primary,
          disabled: !isPostFormValid,
          onPress: () => onSubmit(postForm),
        },
      ]}
    >
      <View style={[styles.alert, { borderColor: palette.info }]}>
        <Text style={{ color: palette.textPrimary }}>{t.postInfo}</Text>
      </View>
      <HrFieldLabel
        label={t.salaryExpenseAccount}
        hint={dictionary.tooltips.usedAsTheDebitAccountFor}
      />
      {ledgerField(t.salaryExpenseAccount, 'salary_expense_ledger_id', expenseOptions)}
      {ledgerField(t.payeAccount, 'paye_payable_ledger_id', liabilityOptions)}
      {ledgerField(t.fallbackPayableAccount, 'fallback_payable_ledger_id', liabilityOptions)}
      <DateTimeInput
        label={t.transactionDate}
        value={postForm.transaction_date || null}
        onChange={(value) =>
          setPostForm((state) => ({ ...state, transaction_date: value || undefined }))
        }
      />
    </HrDecisionDialog>
  );
}

const styles = StyleSheet.create({
  alert: { borderWidth: 1, borderRadius: 8, padding: 12 },
});
