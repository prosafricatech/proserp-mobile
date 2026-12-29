import React, { useState } from 'react';
import { IconButton, Portal, Snackbar } from 'react-native-paper';
import { dictionary } from '../../../i18n';
import LoanRequestsForm from './LoanRequestsForm';

// Port of live-repo LoanRequestsActionTail (the list shows it only with Loans:Create).
export default function LoanRequestsActionTail() {
  const [formOpen, setFormOpen] = useState(false);
  const [notice, setNotice] = useState('');

  return (
    <>
      <IconButton
        icon="plus"
        mode="outlined"
        accessibilityLabel={dictionary.tooltips.addLoanRequest}
        onPress={() => setFormOpen(true)}
      />
      {formOpen ? (
        <LoanRequestsForm onClose={() => setFormOpen(false)} onNotice={setNotice} />
      ) : null}
      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={2800}>
          {notice}
        </Snackbar>
      </Portal>
    </>
  );
}
