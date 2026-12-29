import React, { useState } from 'react';
import { IconButton, Portal, Snackbar } from 'react-native-paper';
import { dictionary } from '../../../../i18n';
import LoanRequestForm from './LoanRequestForm';

// Port of live-repo humanResources/myHr/loansTab/MyHrLoansActionTail.tsx. The success
// snackbar lives here because the form closes on success.
export default function MyHrLoansActionTail() {
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState('');
  return (
    <>
      <IconButton
        icon="plus"
        mode="outlined"
        accessibilityLabel={dictionary.myHr.loans.item.add}
        onPress={() => setOpen(true)}
      />
      {open ? <LoanRequestForm onClose={() => setOpen(false)} onNotice={setNotice} /> : null}
      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={3000}>
          {notice}
        </Snackbar>
      </Portal>
    </>
  );
}
