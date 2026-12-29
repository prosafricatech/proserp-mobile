import React, { useState } from 'react';
import { Button, Snackbar } from 'react-native-paper';
import { dictionary } from '../../../i18n';
import DepartmentForm from './DepartmentForm';

// Web DepartmentActionTail has no permission gate on "add".
export default function DepartmentActionTail() {
  const [formOpen, setFormOpen] = useState(false);
  const [notice, setNotice] = useState('');

  return (
    <>
      <Button icon="plus" mode="contained" onPress={() => setFormOpen(true)}>
        {dictionary.masters.common.add}
      </Button>
      {formOpen ? (
        <DepartmentForm onDismiss={() => setFormOpen(false)} onSaved={setNotice} />
      ) : null}
      <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={2800}>
        {notice}
      </Snackbar>
    </>
  );
}
