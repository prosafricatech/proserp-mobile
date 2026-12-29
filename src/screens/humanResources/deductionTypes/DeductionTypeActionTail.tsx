import React, { useState } from 'react';
import { Button, Snackbar } from 'react-native-paper';
import { dictionary } from '../../../i18n';
import DeductionTypeForm from './DeductionTypeForm';

// Web DeductionTypeActionTail has no permission gate on "add".
export default function DeductionTypeActionTail() {
  const [formOpen, setFormOpen] = useState(false);
  const [notice, setNotice] = useState('');

  return (
    <>
      <Button icon="plus" mode="contained" onPress={() => setFormOpen(true)}>
        {dictionary.masters.common.add}
      </Button>
      {formOpen ? (
        <DeductionTypeForm onDismiss={() => setFormOpen(false)} onSaved={setNotice} />
      ) : null}
      <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={2800}>
        {notice}
      </Snackbar>
    </>
  );
}
