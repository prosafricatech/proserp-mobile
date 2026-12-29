import React, { useState } from 'react';
import { IconButton, Snackbar } from 'react-native-paper';
import { dictionary } from '../../../i18n';
import LeaveRequestForm from './LeaveRequestForm';

export default function LeaveRequestActionTail({ employeeId }: { employeeId?: number }) {
  const [formOpen, setFormOpen] = useState(false);
  const [notice, setNotice] = useState('');

  return (
    <>
      <IconButton
        icon="plus"
        mode="outlined"
        accessibilityLabel={dictionary.tooltips.addLeaveRequest}
        onPress={() => setFormOpen(true)}
      />
      {formOpen ? (
        <LeaveRequestForm
          employeeId={employeeId}
          onClose={() => setFormOpen(false)}
          onNotice={setNotice}
        />
      ) : null}
      <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={2800}>
        {notice}
      </Snackbar>
    </>
  );
}
