import React, { useState } from 'react';
import { IconButton, Portal, Snackbar } from 'react-native-paper';
import { dictionary } from '../../../../../i18n';
import EmployeeEmployerContributionForm from './EmployeeEmployerContributionForm';

// Port of live-repo employees/profile/employeeEmployerContributions/EmployeeEmployerContributionActionTail.tsx
// (no permission gate on web).
export default function EmployeeEmployerContributionActionTail({
  employeeId,
}: {
  employeeId?: number;
}) {
  const [formOpen, setFormOpen] = useState(false);
  const [notice, setNotice] = useState('');

  return (
    <>
      <IconButton
        icon="plus"
        mode="outlined"
        accessibilityLabel={dictionary.tooltips.addEmployeeEmployerContribution}
        onPress={() => setFormOpen(true)}
      />
      {formOpen ? (
        <EmployeeEmployerContributionForm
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
