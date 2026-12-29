// Port of live-repo production/boms/BillOfMaterialActionTail.jsx: the "New Bill Of Material"
// button and the BillOfMaterialForm it opens. Web checks no permission here (it imports
// PERMISSIONS but uses none), so neither does mobile: the server decides.

import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { IconButton, Portal, Snackbar } from 'react-native-paper';
import { dictionary } from '../../../i18n';
import BillOfMaterialForm from './form/BillOfMaterialForm';

export default function BillOfMaterialActionTail() {
  const [formOpen, setFormOpen] = useState(false);
  const [notice, setNotice] = useState('');

  return (
    <>
      <IconButton
        icon="plus"
        mode="outlined"
        accessibilityLabel={dictionary.tooltips.newBillOfMaterial}
        onPress={() => setFormOpen(true)}
        style={styles.button}
      />
      {formOpen ? (
        <BillOfMaterialForm onClose={() => setFormOpen(false)} onSaved={setNotice} />
      ) : null}
      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={2800}>
          {notice}
        </Snackbar>
      </Portal>
    </>
  );
}

const styles = StyleSheet.create({
  button: { margin: 0, width: 44, height: 44 },
});
