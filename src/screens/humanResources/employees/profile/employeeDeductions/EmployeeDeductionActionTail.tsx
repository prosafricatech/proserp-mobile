import React, { useState } from 'react';
import { IconButton, Portal, Snackbar } from 'react-native-paper';
import { dictionary } from '../../../../../i18n';
import EmployeeDeductionForm from './EmployeeDeductionForm';

// Port of live-repo employees/profile/employeeDeductions/EmployeeDeductionActionTail.tsx
// (no permission gate on web).
export default function EmployeeDeductionActionTail({ employeeId }: { employeeId?: number }) {
  const [formOpen, setFormOpen] = useState(false);
  const [notice, setNotice] = useState('');

  return (
    <>
      <IconButton
        icon="plus"
        mode="outlined"
        accessibilityLabel={dictionary.tooltips.addEmployeeDeduction}
        onPress={() => setFormOpen(true)}
      />
      {formOpen ? (
        <EmployeeDeductionForm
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
