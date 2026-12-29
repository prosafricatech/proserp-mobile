import React, { useState } from 'react';
import { IconButton, Portal, Snackbar } from 'react-native-paper';
import { dictionary } from '../../../../../i18n';
import EmployeesContractsForm from './EmployeesContractsForm';

// Port of live-repo employees/profile/employeesContracts/EmployeesContractsActionTail.tsx.
export default function EmployeesContractsActionTail({ employeeId }: { employeeId?: number }) {
  const [formOpen, setFormOpen] = useState(false);
  const [notice, setNotice] = useState('');

  return (
    <>
      <IconButton
        icon="plus"
        mode="outlined"
        accessibilityLabel={dictionary.tooltips.addContract}
        onPress={() => setFormOpen(true)}
      />
      {formOpen ? (
        <EmployeesContractsForm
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
