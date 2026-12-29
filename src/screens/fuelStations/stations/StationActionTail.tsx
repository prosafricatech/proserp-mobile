// Port of live-repo fuelStation/Stations/StationActionTail.tsx: the "New Fuel Station" button,
// shown with FUEL_STATIONS_CREATE only, and the StationForm it opens.

import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { IconButton, Portal, Snackbar } from 'react-native-paper';
import { useAuth } from '../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import StationForm from './form/StationForm';

export default function StationActionTail() {
  const { checkOrganizationPermission } = useAuth();
  const [formOpen, setFormOpen] = useState(false);
  const [notice, setNotice] = useState('');

  if (!checkOrganizationPermission([PERMISSIONS.FUEL_STATIONS_CREATE])) return null;

  return (
    <>
      <IconButton
        icon="plus"
        mode="outlined"
        accessibilityLabel={dictionary.tooltips.newFuelStation}
        onPress={() => setFormOpen(true)}
        style={styles.button}
      />
      {formOpen ? <StationForm onClose={() => setFormOpen(false)} onSaved={setNotice} /> : null}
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
