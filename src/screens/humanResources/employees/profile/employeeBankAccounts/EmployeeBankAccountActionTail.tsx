import React, { useState } from 'react';
import { IconButton, Portal, Snackbar } from 'react-native-paper';
import { dictionary } from '../../../../../i18n';
import EmployeeBankAccountForm from './EmployeeBankAccountForm';

// Port of live-repo employees/profile/employeeBankAccounts/EmployeeBankAccountActionTail.tsx.
export default function EmployeeBankAccountActionTail({ employeeId }: { employeeId?: number }) {
  const [formOpen, setFormOpen] = useState(false);
  const [notice, setNotice] = useState('');

  return (
    <>
      <IconButton
        icon="plus"
        mode="outlined"
        accessibilityLabel={dictionary.tooltips.addBankAccount}
        onPress={() => setFormOpen(true)}
      />
      {formOpen ? (
        <EmployeeBankAccountForm
          employeeId={employeeId}
          onDismiss={() => setFormOpen(false)}
          onSaved={setNotice}
        />
      ) : null}
      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={2800}>
          {notice}
        </Snackbar>
      </Portal>
    </>
  );
}
