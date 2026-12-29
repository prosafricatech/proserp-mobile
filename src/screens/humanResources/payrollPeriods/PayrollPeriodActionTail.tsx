// Port of live-repo humanResources/payrollPeriods/PayrollPeriodActionTail.tsx (no permission
// gate on web).
import React, { useState } from 'react';
import { IconButton, Portal, Snackbar } from 'react-native-paper';
import { dictionary } from '../../../i18n';
import PayrollPeriodForm from './PayrollPeriodForm';

export default function PayrollPeriodActionTail() {
  const [openDialog, setOpenDialog] = useState(false);
  const [notice, setNotice] = useState('');

  return (
    <>
      <IconButton
        icon="plus"
        mode="outlined"
        accessibilityLabel={dictionary.tooltips.createPayrollPeriod}
        onPress={() => setOpenDialog(true)}
      />
      {openDialog ? (
        <PayrollPeriodForm onClose={() => setOpenDialog(false)} onNotice={setNotice} />
      ) : null}
      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={2800}>
          {notice}
        </Snackbar>
      </Portal>
    </>
  );
}
