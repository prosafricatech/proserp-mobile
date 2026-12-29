import React, { useState } from 'react';
import { IconButton, Portal, Snackbar } from 'react-native-paper';
import { dictionary } from '../../../i18n';
import { SaleDialogForm } from './saleForm/SaleDialogForm';

// Port of live-repo pos/counter/CounterSalesActionTail.tsx: the New Sale button, its form and
// the form's success message (web enqueueSnackbar). The form renders outside any Portal here,
// so it can read useCounter() itself.
export default function CounterSalesActionTail() {
  const [openDialog, setOpenDialog] = useState(false);
  const [notice, setNotice] = useState('');

  return (
    <>
      <IconButton
        icon="plus"
        mode="outlined"
        accessibilityLabel={dictionary.tooltips.newSale}
        onPress={() => setOpenDialog(true)}
      />
      {openDialog ? (
        <SaleDialogForm onClose={() => setOpenDialog(false)} onNotice={setNotice} />
      ) : null}
      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={3000}>
          {notice}
        </Snackbar>
      </Portal>
    </>
  );
}
