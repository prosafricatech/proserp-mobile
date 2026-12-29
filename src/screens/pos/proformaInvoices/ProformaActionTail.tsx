import React, { useState } from 'react';
import { IconButton } from 'react-native-paper';
import { useAuth } from '../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import ProformaForm from './form/ProformaForm';

type Props = {
  onNotice: (message: string) => void;
};

// Port of live-repo pos/proformaInvoices/ProformaActionTail.tsx: "New Proforma" with
// ProformaInvoices:Create, opening ProformaForm.
export default function ProformaActionTail({ onNotice }: Props) {
  const { checkOrganizationPermission } = useAuth();
  const [openDialog, setOpenDialog] = useState(false);

  if (!checkOrganizationPermission(PERMISSIONS.PROFORMA_INVOICES_CREATE)) return null;

  return (
    <>
      <IconButton
        icon="plus"
        mode="outlined"
        accessibilityLabel={dictionary.tooltips.newProforma}
        onPress={() => setOpenDialog(true)}
      />
      {openDialog ? (
        <ProformaForm onClose={() => setOpenDialog(false)} onNotice={onNotice} />
      ) : null}
    </>
  );
}
