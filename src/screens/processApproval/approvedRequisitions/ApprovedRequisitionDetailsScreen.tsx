import type { DrawerScreenProps } from '@react-navigation/drawer';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Chip, Icon, Snackbar, Text } from 'react-native-paper';
import type { RequisitionApproval } from '../../../api/modules/processApproval/requisitions/services';
import { useAuth } from '../../../auth/AuthProvider';
import DetailScreen from '../../../components/common/DetailScreen';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import type { DrawerParamList } from '../../../navigation/AppDrawer';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { readableDate } from '../../dashboard/format';
import ApprovalItemAction from '../requisitions/approvals/ApprovalItemAction';
import { approvedAmount, approvedProgress } from './approvedFormat';
import ImprestRequisitionTabs from './ImprestRequisitionTabs';
import MaterialRequisitionTabs from './MaterialRequisitionTabs';
import ApprovedPayments from './payments/ApprovedPayments';
import ApprovedPurchases from './purchases/ApprovedPurchases';

type Props = DrawerScreenProps<DrawerParamList, 'ApprovedRequisitionDetails'>;

const t = dictionary.approvedRequisitions;
const types = dictionary.processApproval.processTypes;

// The expanded ApprovedRequisitionsListItem: the approval's View/attachments actions, then
// the per-process section (payments, purchase orders, imprest retirements, material tabs).
export default function ApprovedRequisitionDetailsScreen({ route, navigation }: Props) {
  const { palette } = useAppTheme();
  const { checkOrganizationPermission } = useAuth();
  const { approved } = route.params;
  const [notice, setNotice] = useState('');
  const progress = approvedProgress(approved);
  const processLabel = types[approved.process_type as keyof typeof types] ?? approved.process_type;

  return (
    <DetailScreen
      title={approved.requisition?.requisitionNo ?? ''}
      onBack={() => navigation.goBack()}
      actions={
        <ApprovalItemAction
          requisition={approved.requisition}
          approval={approved as RequisitionApproval}
          approvals={[approved]}
          onNotice={setNotice}
          hideOtherActions
        />
      }
    >
      <Card mode="outlined" style={{ backgroundColor: palette.paper }}>
        <Card.Content style={styles.section}>
          <View style={styles.heading}>
            <Text variant="titleMedium">{approved.requisition?.requisitionNo}</Text>
            <Chip compact style={{ backgroundColor: palette.success }} textStyle={styles.chipText}>
              {approved.status_label}
            </Chip>
          </View>
          <Info label={t.tooltips.approvalDate} value={readableDate(approved.approval_date)} />
          <Info label={t.tooltips.process} value={processLabel} />
          {approved.requisition?.cost_center?.name ? (
            <Info
              label={dictionary.retirements.costCenter}
              value={approved.requisition.cost_center.name}
            />
          ) : null}
          <Info label={t.tooltips.amount} value={approvedAmount(approved)} />
          {approved.remarks ? <Info label={t.tooltips.remarks} value={approved.remarks} /> : null}
          {progress.isFullyProcessed ? (
            <View style={styles.fully}>
              <Icon source="check-decagram" size={18} color={palette.success} />
              <Text style={{ color: palette.success }}>{progress.fullyLabel}</Text>
            </View>
          ) : null}
        </Card.Content>
      </Card>

      {progress.isImprest ? (
        <ImprestRequisitionTabs
          approved={approved}
          onNotice={setNotice}
          payments={
            // WEB-QUIRK: the imprest Payments tab shows Pay without the Pay permission check.
            <ApprovedPayments
              approved={approved}
              showPayButton={!progress.isFullyPaid}
              onNotice={setNotice}
            />
          }
        />
      ) : progress.isPayment ? (
        <ApprovedPayments
          approved={approved}
          showPayButton={
            checkOrganizationPermission(PERMISSIONS.APPROVED_REQUISITIONS_PAY) &&
            !progress.isFullyPaid
          }
          onNotice={setNotice}
        />
      ) : progress.isMaterial ? (
        <MaterialRequisitionTabs approved={approved} onNotice={setNotice} />
      ) : (
        <ApprovedPurchases
          approved={approved}
          showOrderButton={
            checkOrganizationPermission(PERMISSIONS.APPROVED_REQUISITIONS_PURCHASE) &&
            !approved.is_fully_ordered
          }
          onNotice={setNotice}
        />
      )}

      <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={3000}>
        {notice}
      </Snackbar>
    </DetailScreen>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  const { palette } = useAppTheme();
  return (
    <View style={styles.info}>
      <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
        {label}
      </Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 10 },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  chipText: { color: '#fff' },
  info: { gap: 2 },
  infoValue: { fontFamily: fonts.semiBold },
  fully: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
