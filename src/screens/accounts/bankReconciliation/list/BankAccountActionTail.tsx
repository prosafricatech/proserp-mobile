import React, { useState } from 'react';
import { IconButton, Portal, Snackbar, Tooltip } from 'react-native-paper';
import { useAuth } from '../../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary } from '../../../../i18n';
import BankAccountForm from '../forms/BankAccountForm';

// Port of live-repo accounts/bankReconciliation/list/BankAccountActionTail.tsx: the add button,
// shown only with BankReconciliation:Create.
export default function BankAccountActionTail() {
  const { checkOrganizationPermission } = useAuth();
  const [formOpen, setFormOpen] = useState(false);
  const [notice, setNotice] = useState('');

  if (!checkOrganizationPermission(PERMISSIONS.BANK_RECONCILIATION_CREATE)) {
    return null;
  }

  return (
    <>
      <Tooltip title={dictionary.tooltips.addBankAccount}>
        <IconButton
          icon="plus"
          mode="outlined"
          accessibilityLabel={dictionary.tooltips.addBankAccount}
          onPress={() => setFormOpen(true)}
        />
      </Tooltip>
      {formOpen ? <BankAccountForm onClose={() => setFormOpen(false)} onSaved={setNotice} /> : null}
      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={2800}>
          {notice}
        </Snackbar>
      </Portal>
    </>
  );
}
