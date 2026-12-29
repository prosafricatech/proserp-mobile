import React, { useState } from 'react';
import { Button, Snackbar } from 'react-native-paper';
import { dictionary } from '../../../i18n';
import PublicHolidayForm from './PublicHolidayForm';

// Web PublicHolidayActionTail has no permission gate on "add".
export default function PublicHolidayActionTail() {
  const [formOpen, setFormOpen] = useState(false);
  const [notice, setNotice] = useState('');

  return (
    <>
      <Button icon="plus" mode="contained" onPress={() => setFormOpen(true)}>
        {dictionary.masters.common.add}
      </Button>
      {formOpen ? (
        <PublicHolidayForm onDismiss={() => setFormOpen(false)} onSaved={setNotice} />
      ) : null}
      <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={2800}>
        {notice}
      </Snackbar>
    </>
  );
}
