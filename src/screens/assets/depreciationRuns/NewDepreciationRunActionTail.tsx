// Port of live-repo assets/depreciationRuns/NewDepreciationRunActionTail.tsx: the "New Depreciation
// Run" button, shown with ASSETS_DEPRECIATE only, and the form it opens (fresh on every open, as
// web's dialog mounts its content only while open).

import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { IconButton } from 'react-native-paper';
import { useAuth } from '../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import NewDepreciationRunForm from './NewDepreciationRunForm';

type Props = {
  // The list shows the success message after the form closes.
  onNotice: (message: string) => void;
};

export default function NewDepreciationRunActionTail({ onNotice }: Props) {
  const { checkOrganizationPermission } = useAuth();
  const [open, setOpen] = useState(false);

  if (!checkOrganizationPermission([PERMISSIONS.ASSETS_DEPRECIATE])) return null;

  return (
    <>
      <IconButton
        icon="plus"
        mode="outlined"
        accessibilityLabel={dictionary.assets.depreciationRuns.list.labels.newRunLabel}
        onPress={() => setOpen(true)}
        style={styles.button}
      />
      {open ? <NewDepreciationRunForm onClose={() => setOpen(false)} onPosted={onNotice} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  button: { margin: 0, width: 44, height: 44 },
});
