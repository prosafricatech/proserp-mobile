// Port of live-repo assets/glMappings/AssetGlMappingActionTail.tsx: the "New GL Mapping" button,
// shown with ASSETS_SETUP only, and the form it opens.

import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { IconButton } from 'react-native-paper';
import { useAuth } from '../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import AssetGlMappingForm from './AssetGlMappingForm';

const t = dictionary.assets.glMappings;

export default function AssetGlMappingActionTail({
  onNotice,
}: {
  onNotice: (message: string) => void;
}) {
  const { checkOrganizationPermission } = useAuth();
  const [formOpen, setFormOpen] = useState(false);

  if (!checkOrganizationPermission([PERMISSIONS.ASSETS_SETUP])) return null;

  return (
    <>
      <IconButton
        icon="plus"
        mode="outlined"
        accessibilityLabel={t.list.labels.newCreateLabel}
        onPress={() => setFormOpen(true)}
        style={styles.button}
      />
      {formOpen ? (
        <AssetGlMappingForm onClose={() => setFormOpen(false)} onSaved={onNotice} />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  // 44pt touch target.
  button: { margin: 0, width: 44, height: 44 },
});
