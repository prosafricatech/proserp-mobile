import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Chip } from 'react-native-paper';
import type { ApprovedRequisition } from '../../../api/modules/processApproval/approvedRequisitions/services';
import { useAuth } from '../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import ApprovedRetirements from './ApprovedRetirements';
import ApprovedIssues from './issues/ApprovedIssues';
import ApprovedPayments from './payments/ApprovedPayments';
import ApprovedPurchases from './purchases/ApprovedPurchases';

const t = dictionary.approvedRequisitions.issues.tabs;

type MaterialTab = 'purchaseOrders' | 'payments' | 'retirements' | 'storeIssues';

type Props = {
  approved: ApprovedRequisition;
  onNotice: (message: string) => void;
};

// Port of live-repo approvedRequisitions/material/MaterialRequisitionTabs.tsx.
export default function MaterialRequisitionTabs({ approved, onNotice }: Props) {
  const { checkOrganizationPermission } = useAuth();
  const [tab, setTab] = useState<MaterialTab>('purchaseOrders');

  const isFullyOrdered = approved.is_fully_ordered === true;
  const isFullyPaid = approved.is_fully_paid === true;
  const isFullyIssued = approved.is_fully_issued === true;
  const isFullyFulfilled = approved.is_fully_fulfilled === true;

  // "Done" only hides the action that raises a new one; a tab with history stays visible.
  // Payments only exist when part of the request was routed to an imprest.
  const visible: Record<MaterialTab, boolean> = {
    purchaseOrders: !isFullyOrdered || (approved.purchase_orders_count || 0) > 0,
    payments: (approved.imprest_amount || 0) > 0 || (approved.payments_count || 0) > 0,
    retirements: !!approved.can_retire && !isFullyFulfilled,
    storeIssues: !isFullyIssued || (approved.issues_count || 0) > 0,
  };
  const tabs = (Object.keys(visible) as MaterialTab[]).filter((key) => visible[key]);
  const activeTab = tabs.includes(tab) ? tab : tabs[0];

  return (
    <View style={styles.wrap}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tabs}
      >
        {tabs.map((key) => (
          <Chip
            key={key}
            selected={activeTab === key}
            showSelectedCheck={false}
            mode={activeTab === key ? 'flat' : 'outlined'}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === key }}
            onPress={() => setTab(key)}
          >
            {t[key]}
          </Chip>
        ))}
      </ScrollView>

      {activeTab === 'purchaseOrders' ? (
        <ApprovedPurchases
          approved={approved}
          showOrderButton={
            checkOrganizationPermission(PERMISSIONS.APPROVED_REQUISITIONS_PURCHASE) &&
            !isFullyOrdered
          }
          onNotice={onNotice}
        />
      ) : null}
      {activeTab === 'payments' ? (
        <ApprovedPayments
          approved={approved}
          showPayButton={
            checkOrganizationPermission(PERMISSIONS.APPROVED_REQUISITIONS_PAY) && !isFullyPaid
          }
          onNotice={onNotice}
        />
      ) : null}
      {activeTab === 'retirements' ? (
        // WEB-QUIRK: unlike the imprest tabs, this tab has no IMPREST_RETIREMENTS_READ check.
        <ApprovedRetirements approved={approved} showRetireButton onNotice={onNotice} />
      ) : null}
      {activeTab === 'storeIssues' ? (
        <ApprovedIssues
          approved={approved}
          showIssueButton={
            checkOrganizationPermission(PERMISSIONS.INVENTORY_CONSUMPTIONS_CREATE) && !isFullyIssued
          }
          onNotice={onNotice}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  tabs: { gap: 8 },
});
