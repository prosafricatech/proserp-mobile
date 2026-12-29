import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SegmentedButtons } from 'react-native-paper';
import type { ApprovedRequisition } from '../../../api/modules/processApproval/approvedRequisitions/services';
import { useAuth } from '../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import ApprovedRetirements from './ApprovedRetirements';

const t = dictionary.retirements;

type Props = {
  approved: ApprovedRequisition;
  onNotice: (message: string) => void;
  payments: React.ReactNode;
};

// Port of live-repo imprestRetirement/ImprestRequisitionTabs.tsx: Payments, and Retirements
// (ImprestRetirementActionTail + ImprestRetirementListItem) for users who may read them.
export default function ImprestRequisitionTabs({ approved, onNotice, payments }: Props) {
  const { checkOrganizationPermission } = useAuth();
  const canReadRetirements = checkOrganizationPermission(PERMISSIONS.IMPREST_RETIREMENTS_READ);
  const [tab, setTab] = useState<'payments' | 'retirements'>('payments');
  const activeTab = canReadRetirements ? tab : 'payments';

  return (
    <View style={styles.wrap}>
      {canReadRetirements ? (
        <SegmentedButtons
          value={activeTab}
          onValueChange={(value) => setTab(value as 'payments' | 'retirements')}
          buttons={[
            { value: 'payments', label: t.payments },
            { value: 'retirements', label: t.title },
          ]}
        />
      ) : null}

      {activeTab === 'payments' ? payments : null}

      {activeTab === 'retirements' ? (
        <ApprovedRetirements
          approved={approved}
          showRetireButton={!!approved.can_retire}
          onNotice={onNotice}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
});
