// Port of live-repo assets/register/AssetRegisterActionTail.tsx: "Import Opening Balances" and
// "Register Asset", shown with ASSETS_CREATE only, and the dialogs they open.

import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton, Portal, Snackbar } from 'react-native-paper';
import { useAuth } from '../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import AssetForm from './form/AssetForm';
import AssetImportDialog from './import/AssetImportDialog';

const labels = dictionary.assets.register.list.labels;

export default function AssetRegisterActionTail() {
  const { checkOrganizationPermission } = useAuth();
  const [formOpen, setFormOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [notice, setNotice] = useState('');

  if (!checkOrganizationPermission([PERMISSIONS.ASSETS_CREATE])) return null;

  return (
    <>
      <View style={styles.row}>
        <IconButton
          icon="file-upload-outline"
          mode="outlined"
          accessibilityLabel={labels.importLabel}
          onPress={() => setImportOpen(true)}
          style={styles.button}
        />
        <IconButton
          icon="plus"
          mode="outlined"
          accessibilityLabel={labels.newCreateLabel}
          onPress={() => setFormOpen(true)}
          style={styles.button}
        />
      </View>

      {formOpen ? (
        <AssetForm mode="create" onClose={() => setFormOpen(false)} onSaved={setNotice} />
      ) : null}
      {importOpen ? <AssetImportDialog onClose={() => setImportOpen(false)} /> : null}

      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={3000}>
          {notice}
        </Snackbar>
      </Portal>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
  button: { margin: 0, width: 44, height: 44 },
});
