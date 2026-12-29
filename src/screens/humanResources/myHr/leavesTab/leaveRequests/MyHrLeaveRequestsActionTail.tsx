import React, { useState } from 'react';
import { IconButton, Portal, Snackbar } from 'react-native-paper';
import { dictionary } from '../../../../../i18n';
import MyHrLeaveRequestsForm from './MyHrLeaveRequestsForm';

// Port of live-repo leaveRequests/MyHrLeaveRequestsActionTail.tsx. The success snackbar lives
// here because the form closes on success.
export default function MyHrLeaveRequestsActionTail() {
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState('');
  return (
    <>
      <IconButton
        icon="plus"
        mode="outlined"
        accessibilityLabel={dictionary.myHr.leaves.requests.add}
        onPress={() => setOpen(true)}
      />
      {open ? <MyHrLeaveRequestsForm onClose={() => setOpen(false)} onNotice={setNotice} /> : null}
      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={3000}>
          {notice}
        </Snackbar>
      </Portal>
    </>
  );
}
