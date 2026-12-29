import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { HelperText, Text, TextInput } from 'react-native-paper';
import { getErrorMessage } from '../../../../api/client';
import {
  stockAdjustmentsApi,
  type StockAdjustmentApproval,
  type StockAdjustmentApprovalPayload,
  type StockAdjustmentRow,
} from '../../../../api/modules/procurement/stockAdjustments/services';
import { useAuth } from '../../../../auth/AuthProvider';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import StoreOpsDialog from '../inventoryTransfer/shared/StoreOpsDialog';
import {
  invalidateStoreStock,
  stockAdjustmentKeys,
} from '../inventoryTransfer/shared/storeOpsQueries';

// Port of live-repo stockAdjustments/StockAdjustmentApprovalDialog.jsx.

const x = dictionary.procurementExtra.storeOps;
const a = x.adjustments.approval;

export const getStockAdjustmentApprovalDecision = (approval?: StockAdjustmentApproval) => {
  const status = String(approval?.status || '').toLowerCase();
  if (status === 'rejected') return 'rejected';
  if (status === 'on hold') return 'on hold';
  if (status === 'approved') return 'approved';
  return 'unknown';
};

export const getNextPendingStockAdjustmentApprovalLevel = (
  stockAdjustment?: StockAdjustmentRow
) => {
  if (!stockAdjustment) return undefined;

  const levels = [...(stockAdjustment.approval_chain?.levels || [])].sort(
    (first, second) => Number(first.position_index || 0) - Number(second.position_index || 0)
  );
  if (!levels.length) return undefined;

  const approvals = stockAdjustment.approvals ?? [];
  const latestApproval = approvals[approvals.length - 1];
  if (!latestApproval) return levels[0];

  if (getStockAdjustmentApprovalDecision(latestApproval) !== 'approved') return undefined;

  const latestLevelId = Number(latestApproval.approval_chain_level_id);
  if (!latestLevelId) return levels[0];

  const latestLevelIndex = levels.findIndex((level) => Number(level.id) === latestLevelId);
  if (latestLevelIndex < 0) return undefined;

  return levels[latestLevelIndex + 1];
};

type Props = {
  stockAdjustment: StockAdjustmentRow;
  onClose: () => void;
  onNotice: (message: string) => void;
};

// Mounted when opened, so every opening starts with now and empty remarks (web resets both
// when `open` turns true).
export default function StockAdjustmentApprovalDialog({
  stockAdjustment,
  onClose,
  onNotice,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const queryClient = useQueryClient();
  const orgId = authOrganization?.organization.id;
  const [remarks, setRemarks] = useState('');
  const [remarksError, setRemarksError] = useState('');
  const [approvalDate, setApprovalDate] = useState<string | null>(() => new Date().toISOString());
  const [errorMessage, setErrorMessage] = useState('');
  const pendingLevel = getNextPendingStockAdjustmentApprovalLevel(stockAdjustment);

  const approvalMutation = useMutation({
    mutationFn: (payload: StockAdjustmentApprovalPayload) =>
      stockAdjustmentsApi.addApproval(payload),
    onSuccess: () => {
      // Web invalidates this adjustment and the adjustment lists.
      void queryClient.invalidateQueries({ queryKey: stockAdjustmentKeys.all(orgId) });
      // A final approval posts the adjustment, which moves stock.
      void invalidateStoreStock(queryClient, orgId);
      onNotice(a.recorded);
      onClose();
    },
    onError: (error) => setErrorMessage(getErrorMessage(error, x.common.somethingWentWrong)),
  });

  const handleDecision = (status: StockAdjustmentApprovalPayload['status']) => {
    if (status !== 'approved' && !remarks.trim()) {
      setRemarksError(a.remarksRequired);
      return;
    }
    setRemarksError('');

    const chainLevelId = Number(pendingLevel?.id);
    if (!chainLevelId) {
      setErrorMessage(a.pendingLevelNotFound);
      return;
    }

    approvalMutation.mutate({
      adjustment_id: stockAdjustment.id,
      chain_level_id: chainLevelId,
      status,
      remarks,
      approval_date: approvalDate || undefined,
    });
  };

  return (
    <StoreOpsDialog
      title={a.title}
      cancelLabel={x.common.cancel}
      onDismiss={onClose}
      submitting={approvalMutation.isPending}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      actions={[
        {
          key: 'rejected',
          label: a.reject,
          color: palette.error,
          onPress: () => handleDecision('rejected'),
        },
        {
          key: 'on hold',
          label: a.hold,
          color: palette.warning,
          onPress: () => handleDecision('on hold'),
        },
        {
          key: 'approved',
          label: a.approve,
          color: palette.success,
          onPress: () => handleDecision('approved'),
        },
      ]}
    >
      <DateTimeInput label={a.approvalDate} value={approvalDate} onChange={setApprovalDate} />
      <View>
        <Text style={[styles.label, { color: palette.textSecondary }]}>{a.remarks}</Text>
        <TextInput
          mode="outlined"
          multiline
          numberOfLines={2}
          value={remarks}
          error={!!remarksError}
          accessibilityLabel={a.remarks}
          outlineStyle={styles.outline}
          outlineColor={palette.divider}
          activeOutlineColor={palette.primary}
          textColor={palette.textPrimary}
          style={{ backgroundColor: palette.paper }}
          onChangeText={(text) => {
            setRemarksError('');
            setRemarks(text);
          }}
        />
        <HelperText type="error" visible={!!remarksError}>
          {remarksError}
        </HelperText>
      </View>
    </StoreOpsDialog>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  outline: { borderRadius: 10 },
});
