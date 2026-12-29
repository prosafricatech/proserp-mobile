import React, { useState } from 'react';
import { IconButton } from 'react-native-paper';
import { useAuth } from '../../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary } from '../../../../i18n';
import { useStoreProfile } from '../profile/StoreProfileProvider';
import StockAdjustmentDialogForm from './StockAdjustmentDialogForm';

// Port of live-repo stockAdjustments/StockAdjustmentsActionTail.jsx.

export default function StockAdjustmentsActionTail({
  onNotice,
}: {
  onNotice: (message: string) => void;
}) {
  const { checkOrganizationPermission } = useAuth();
  const { activeStore } = useStoreProfile();
  const [open, setOpen] = useState(false);

  return (
    <>
      {checkOrganizationPermission(PERMISSIONS.STOCK_ADJUSTMENTS_CREATE) ? (
        <IconButton
          icon="plus"
          mode="outlined"
          accessibilityLabel={dictionary.tooltips.newStockAdjustment}
          onPress={() => setOpen(true)}
        />
      ) : null}
      {open && activeStore ? (
        <StockAdjustmentDialogForm
          activeStore={activeStore}
          onClose={() => setOpen(false)}
          onSaved={onNotice}
        />
      ) : null}
    </>
  );
}
