import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import type { TransactionMessage } from '../../../api/modules/accounts/transactions/types';
import type { CostCenter } from '../../../api/modules/masters/types';
import { useAuth } from '../../../auth/AuthProvider';
import FormDialog from '../../../components/common/FormDialog';
import CostCenterMultiSelect, {
  type CostCenterOption,
} from '../../../components/form/CostCenterMultiSelect';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { onePerType, transactionKeys } from './transactionHelpers';

// Port of live-repo accounts/transactions/ReconciledCostCentersForm.tsx. Once a transaction is
// matched in a bank reconciliation the backend rejects a full update, so its edit opens this
// instead: only the cost centers change, through the type's updateCostCenters endpoint. Renders
// the whole dialog. Users: every transaction item action (payments, receipts, transfers,
// journals).

const t = dictionary.accounts.forms.transactions.reconciled;

export type ReconciledCostCentersFormProps = {
  voucherNo?: string;
  transactionDate?: string;
  narration?: string;
  currentCostCenters: CostCenter[];
  onClose: () => void;
  // The type's updateCostCenters service call, e.g. (c) => receiptsApi.updateCostCenters(id, c).
  updateCostCenters: (costCenters: { id: number }[]) => Promise<unknown>;
  // The success message for the caller's snackbar (web enqueueSnackbar).
  onNotice?: (message: string) => void;
};

// Web formatDate: new Date(date).toLocaleDateString().
const formatDate = (date?: string) => (date ? new Date(date).toLocaleDateString() : '');

export default function ReconciledCostCentersForm({
  voucherNo,
  transactionDate,
  narration,
  currentCostCenters,
  onClose,
  updateCostCenters,
  onNotice,
}: ReconciledCostCentersFormProps) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const queryClient = useQueryClient();
  const [costCenters, setCostCenters] = useState<CostCenterOption[]>(currentCostCenters);
  const [errorMessage, setErrorMessage] = useState('');

  // ---- Mutation ----

  const mutation = useMutation({
    mutationFn: () =>
      updateCostCenters(costCenters.map((costCenter) => ({ id: Number(costCenter.id) }))),
    onSuccess: (data) => {
      onNotice?.((data as TransactionMessage | undefined)?.message || t.messages.updateSuccess);
      void queryClient.invalidateQueries({
        queryKey: transactionKeys.all(authOrganization?.organization.id),
      });
      onClose();
    },
    onError: (error) => setErrorMessage(getErrorMessage(error)),
  });

  return (
    <FormDialog
      title={voucherNo || t.title}
      cancelLabel={t.buttons.cancel}
      submitLabel={t.buttons.save}
      submitting={mutation.isPending}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onClose}
      onSubmit={() => mutation.mutate()}
    >
      <View style={[styles.alert, { backgroundColor: `${palette.info}1A` }]}>
        <Icon source="information-outline" size={20} color={palette.info} />
        <Text style={[styles.alertText, { color: palette.textPrimary }]}>{t.alert}</Text>
      </View>

      <View style={styles.detail}>
        <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
          {t.labels.date}
        </Text>
        <Text style={{ color: palette.textPrimary }}>{formatDate(transactionDate)}</Text>
      </View>
      <View style={styles.detail}>
        <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
          {t.labels.narration}
        </Text>
        <Text style={{ color: palette.textPrimary }}>{narration}</Text>
      </View>

      <CostCenterMultiSelect
        label={t.labels.costCenters}
        value={costCenters}
        onChange={(value) => setCostCenters(onePerType(value))}
      />
    </FormDialog>
  );
}

const styles = StyleSheet.create({
  alert: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
  },
  alertText: { flex: 1, fontFamily: fonts.regular },
  detail: { marginBottom: 12, gap: 2 },
});
