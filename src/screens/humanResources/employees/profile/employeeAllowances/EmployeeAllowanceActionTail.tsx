import React, { useState } from 'react';
import { IconButton, Portal, Snackbar } from 'react-native-paper';
import { dictionary } from '../../../../../i18n';
import EmployeeAllowanceForm from './EmployeeAllowanceForm';

// Port of live-repo employees/profile/employeeAllowances/EmployeeAllowanceActionTail.tsx
// (no permission gate on web).
export default function EmployeeAllowanceActionTail({ employeeId }: { employeeId?: number }) {
  const [formOpen, setFormOpen] = useState(false);
  const [notice, setNotice] = useState('');

  return (
    <>
      <IconButton
        icon="plus"
        mode="outlined"
        accessibilityLabel={dictionary.tooltips.addEmployeeAllowance}
        onPress={() => setFormOpen(true)}
      />
      {formOpen ? (
        <EmployeeAllowanceForm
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
