import React, { useState } from 'react';
import { Button } from 'react-native-paper';
import { useAuth } from '../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import RequisitionForm from './RequisitionForm';

// Port of live-repo RequisitionsActionTail.tsx: the "+" for users with REQUISITIONS_CREATE.
export default function RequisitionsActionTail() {
  const { checkOrganizationPermission } = useAuth();
  const [formOpen, setFormOpen] = useState(false);

  if (!checkOrganizationPermission(PERMISSIONS.REQUISITIONS_CREATE)) return null;

  return (
    <>
      <Button icon="plus" mode="contained" onPress={() => setFormOpen(true)}>
        {dictionary.processApproval.create}
      </Button>
      <RequisitionForm visible={formOpen} onDismiss={() => setFormOpen(false)} />
    </>
  );
}
