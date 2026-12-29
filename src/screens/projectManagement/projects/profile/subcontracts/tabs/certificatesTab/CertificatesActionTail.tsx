// Port of live-repo projectManagement/projects/profile/subcontracts/tabs/certificatesTab/
// CertificatesActionTail.tsx: the Add Certificate button of a subcontract's Certificates tab
// (PROJECT_SUBCONTRACTS_CREATE), which opens the certificate form for that subcontract.
import React, { useState } from 'react';
import { IconButton } from 'react-native-paper';
import type { Subcontract } from '../../../../../../../api/modules/projectManagement/types';
import { useAuth } from '../../../../../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../../../../../constants/permissions';
import { dictionary } from '../../../../../../../i18n';
import CertificateForm from './form/CertificateForm';

type Props = {
  subcontract: Subcontract;
  onNotice: (message: string, isError?: boolean) => void;
};

export default function CertificatesActionTail({ subcontract, onNotice }: Props) {
  const { checkOrganizationPermission } = useAuth();
  const [openForm, setOpenForm] = useState(false);

  if (!checkOrganizationPermission(PERMISSIONS.PROJECT_SUBCONTRACTS_CREATE)) return null;

  return (
    <>
      <IconButton
        icon="plus"
        accessibilityLabel={dictionary.tooltips.addCertificate}
        onPress={() => setOpenForm(true)}
      />
      {openForm ? (
        <CertificateForm
          subcontract={subcontract}
          onClose={() => setOpenForm(false)}
          onNotice={onNotice}
        />
      ) : null}
    </>
  );
}
