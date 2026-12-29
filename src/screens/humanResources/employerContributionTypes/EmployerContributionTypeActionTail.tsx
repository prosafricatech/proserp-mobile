import React, { useState } from 'react';
import { Button, Snackbar } from 'react-native-paper';
import { dictionary } from '../../../i18n';
import EmployerContributionTypeForm from './EmployerContributionTypeForm';

// Web EmployerContributionTypeActionTail has no permission gate on "add".
export default function EmployerContributionTypeActionTail() {
  const [formOpen, setFormOpen] = useState(false);
  const [notice, setNotice] = useState('');

  return (
    <>
      <Button icon="plus" mode="contained" onPress={() => setFormOpen(true)}>
        {dictionary.masters.common.add}
      </Button>
      {formOpen ? (
        <EmployerContributionTypeForm onDismiss={() => setFormOpen(false)} onSaved={setNotice} />
      ) : null}
      <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={2800}>
        {notice}
      </Snackbar>
    </>
  );
}
