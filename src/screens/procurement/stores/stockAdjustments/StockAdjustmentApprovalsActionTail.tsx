import React, { useState } from 'react';
import { IconButton } from 'react-native-paper';
import type { StockAdjustmentRow } from '../../../../api/modules/procurement/stockAdjustments/services';
import { useAuth } from '../../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary } from '../../../../i18n';
import StockAdjustmentApprovalDialog, {
  getNextPendingStockAdjustmentApprovalLevel,
} from './StockAdjustmentApprovalDialog';

// Port of live-repo stockAdjustments/StockAdjustmentApprovalsActionTail.jsx.

type Props = {
  stockAdjustment: StockAdjustmentRow;
  onNotice: (message: string) => void;
};

export default function StockAdjustmentApprovalsActionTail({ stockAdjustment, onNotice }: Props) {
  const { hasOrganizationRole, checkOrganizationPermission } = useAuth();
  const [open, setOpen] = useState(false);

  const pendingLevel = getNextPendingStockAdjustmentApprovalLevel(stockAdjustment);
  const pendingRoleName = pendingLevel?.role?.name || '';
  const normalizedStatus = (stockAdjustment.status || '').toLowerCase();

  const canApprove =
    !!stockAdjustment.approval_chain &&
    !!pendingLevel &&
    (!pendingRoleName || hasOrganizationRole(pendingRoleName)) &&
    normalizedStatus === 'in_review' &&
    checkOrganizationPermission(PERMISSIONS.STOCK_ADJUSTMENTS_APPROVE);

  return (
    <>
      {canApprove ? (
        <IconButton
          icon="text-box-check-outline"
          mode="outlined"
          size={20}
          accessibilityLabel={dictionary.tooltips.approveStockAdjustment}
          onPress={() => setOpen(true)}
        />
      ) : null}
      {open ? (
        <StockAdjustmentApprovalDialog
          stockAdjustment={stockAdjustment}
          onClose={() => setOpen(false)}
          onNotice={onNotice}
        />
      ) : null}
    </>
  );
}
