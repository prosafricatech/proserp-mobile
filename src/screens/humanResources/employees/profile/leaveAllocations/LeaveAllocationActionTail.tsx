import React, { useState } from 'react';
import { IconButton, Portal, Snackbar } from 'react-native-paper';
import { dictionary } from '../../../../../i18n';
import LeaveAllocationForm from './LeaveAllocationForm';

// Port of live-repo employees/profile/leaveAllocations/LeaveAllocationActionTail.tsx.
export default function LeaveAllocationActionTail({ employeeId }: { employeeId?: number }) {
  const [formOpen, setFormOpen] = useState(false);
  const [notice, setNotice] = useState('');

  return (
    <>
      <IconButton
        icon="plus"
        mode="outlined"
        accessibilityLabel={dictionary.tooltips.addLeaveAllocation}
        onPress={() => setFormOpen(true)}
      />
      {formOpen ? (
        <LeaveAllocationForm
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
