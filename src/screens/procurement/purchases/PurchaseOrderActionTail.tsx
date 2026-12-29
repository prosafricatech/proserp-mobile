import React, { useState } from 'react';
import { IconButton } from 'react-native-paper';
import { useAuth } from '../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import PurchaseOrderDialogForm from './purchaseOrderForm/PurchaseOrderDialogForm';

type Props = {
  onNotice: (message: string) => void;
};

// Port of live-repo procurement/purchases/PurchaseOrderActionTail.jsx: the "New Purchase
// Order" button and its order form, for users who may create purchases.
export default function PurchaseOrderActionTail({ onNotice }: Props) {
  const { checkOrganizationPermission } = useAuth();
  const [openDialog, setOpenDialog] = useState(false);

  if (!checkOrganizationPermission(PERMISSIONS.PURCHASES_CREATE)) return null;

  return (
    <>
      <IconButton
        icon="plus"
        mode="contained"
        accessibilityLabel={dictionary.tooltips.newPurchaseOrder}
        onPress={() => setOpenDialog(true)}
      />
      {openDialog ? (
        <PurchaseOrderDialogForm onClose={() => setOpenDialog(false)} onNotice={onNotice} />
      ) : null}
    </>
  );
}
