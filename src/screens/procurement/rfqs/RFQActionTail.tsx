import React, { useState } from 'react';
import { IconButton, Portal, Snackbar } from 'react-native-paper';
import { useAuth } from '../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import RFQForm from './form/RFQForm';

// Port of live-repo procurement/rfqs/RFQActionTail.tsx: the "New RFQ" button (RFQs:Create).
export default function RFQActionTail() {
  const { checkOrganizationPermission } = useAuth();
  const [formOpen, setFormOpen] = useState(false);
  const [notice, setNotice] = useState('');

  if (!checkOrganizationPermission(PERMISSIONS.RFQS_CREATE)) {
    return null;
  }

  return (
    <>
      <IconButton
        icon="plus"
        mode="outlined"
        accessibilityLabel={dictionary.tooltips.newRfq}
        onPress={() => setFormOpen(true)}
      />
      {formOpen ? <RFQForm onDismiss={() => setFormOpen(false)} onSaved={setNotice} /> : null}
      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={3000}>
          {notice}
        </Snackbar>
      </Portal>
    </>
  );
}
