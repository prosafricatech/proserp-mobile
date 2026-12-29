import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import isSameOrAfter from 'dayjs/plugin/isSameOrAfter';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Chip, Divider, Text, Button, Snackbar } from 'react-native-paper';
import type { DrawerScreenProps } from '@react-navigation/drawer';
import {
  requisitionsApi,
  type Requisition,
} from '../../../api/modules/processApproval/requisitions/services';
import { ErrorState, Loading } from '../../../components/common/ScreenState';
import DetailScreen from '../../../components/common/DetailScreen';
import type { DrawerParamList } from '../../../navigation/AppDrawer';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { useAuth } from '../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../constants/permissions';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import RequisitionForm from './RequisitionForm';
import ApprovalsListItem from './approvals/ApprovalsListItem';
import { RequisitionDocumentActions } from './documents/RequisitionDocumentActions';
import { getErrorMessage } from '../../../api/client';

dayjs.extend(isSameOrAfter);

type Props = DrawerScreenProps<DrawerParamList, 'RequisitionDetails'>;

const formatAmount = (amount?: number, currency?: string) =>
  `${new Intl.NumberFormat().format(amount ?? 0)}${currency ? ` ${currency}` : ''}`;

const processTypeLabel = (
  processType: Requisition['process_type'],
  labels: typeof dictionary.processApproval.processTypes
) => {
  const normalized = String(processType).toUpperCase();
  return labels[normalized as keyof typeof labels] ?? String(processType);
};

export default function RequisitionDetailsScreen({ route, navigation }: Props) {
  const { palette } = useAppTheme();
  const t = dictionary.processApproval;
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const [editOpen, setEditOpen] = useState(false);
  const [duplicateOpen, setDuplicateOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [notice, setNotice] = useState('');
  const query = useQuery({
    queryKey: ['processApproval', organizationId, 'requisition', route.params.id],
    queryFn: () => requisitionsApi.get(route.params.id),
  });
  const deleteMutation = useMutation({
    mutationFn: () => {
      if (!query.data) throw new Error('Requisition is not loaded');
      return requisitionsApi.remove(query.data.id);
    },
    onSuccess: (data) => {
      setConfirmDelete(false);
      void queryClient.invalidateQueries({
        queryKey: ['processApproval', organizationId, 'requisitions'],
      });
      // This screen is gone after a delete, so the list shows the message (web's snackbar).
      navigation.navigate('Requisitions', { notice: data?.message ?? t.deleted });
    },
    onError: (error) => setNotice(getErrorMessage(error, t.failed)),
  });

  if (query.isPending) return <Loading />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;

  const requisition = query.data;
  const approvals = requisition.approvals ?? [];
  // Same rules as live-repo RequisitionsItemAction.tsx: no extra permission gates. A
  // requisition returned to the requester may be edited whatever its date; only an
  // untouched draft can be deleted.
  const dateAllowed =
    checkOrganizationPermission(PERMISSIONS.REQUISITIONS_BACKDATE) ||
    dayjs(requisition.requisition_date).isSameOrAfter(dayjs().startOf('day'));
  const canEdit = approvals.length === 0 ? dateAllowed : !!requisition.is_returned_to_requester;
  const canDelete = approvals.length === 0 && dateAllowed;

  return (
    <DetailScreen
      title={requisition.requisitionNo}
      onBack={() => navigation.goBack()}
      actions={
        <View style={styles.actions}>
          <RequisitionDocumentActions requisition={requisition} />
          {/* RequisitionsItemAction.tsx shows Duplicate on every requisition. */}
          <Button compact onPress={() => setDuplicateOpen(true)}>
            {t.form.extra.duplicate}
          </Button>
          {canEdit ? (
            <Button compact onPress={() => setEditOpen(true)}>
              {t.edit}
            </Button>
          ) : null}
          {canDelete ? (
            <Button compact textColor={palette.error} onPress={() => setConfirmDelete(true)}>
              {t.delete}
            </Button>
          ) : null}
        </View>
      }
    >
      <Card mode="outlined" style={{ backgroundColor: palette.paper }}>
        <Card.Content style={styles.section}>
          <View style={styles.heading}>
            <Text variant="titleMedium">{t.summary}</Text>
            <Chip compact>{requisition.status_label ?? requisition.status ?? '—'}</Chip>
          </View>
          <Info
            label={t.processType}
            value={processTypeLabel(requisition.process_type, t.processTypes)}
          />
          <Info label={t.date} value={requisition.requisition_date} />
          <Info label={t.requiredDate} value={requisition.date_required ?? '—'} />
          <Info label={t.costCenter} value={requisition.cost_center?.name ?? '—'} />
          <Info label={t.requestedBy} value={requisition.creator?.name ?? '—'} />
          <Info label={t.reference} value={requisition.reference ?? '—'} />
          <Info
            label={t.total}
            value={formatAmount(requisition.amount, requisition.currency?.code)}
          />
          {requisition.remarks ? <Info label={t.remarks} value={requisition.remarks} /> : null}
        </Card.Content>
      </Card>

      {requisition.items?.length ? (
        <Card mode="outlined" style={{ backgroundColor: palette.paper }}>
          <Card.Content style={styles.section}>
            <Text variant="titleMedium">{t.items}</Text>
            {requisition.items.map((item, index) => (
              <View key={item.id ?? index} style={styles.row}>
                <Text variant="titleSmall">
                  {item.product?.name ?? item.ledger?.name ?? t.item}
                </Text>
                <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                  {item.quantity ?? 0} {item.measurement_unit?.symbol ?? ''} ×{' '}
                  {formatAmount(item.rate, requisition.currency?.code)}
                </Text>
                {item.remarks ? <Text variant="bodySmall">{item.remarks}</Text> : null}
                <Text variant="labelLarge" style={styles.amount}>
                  {formatAmount(
                    item.amount ?? (item.quantity ?? 0) * (item.rate ?? 0),
                    requisition.currency?.code
                  )}
                </Text>
                {index < (requisition.items?.length ?? 0) - 1 ? <Divider /> : null}
              </View>
            ))}
          </Card.Content>
        </Card>
      ) : null}

      {requisition.leave_items?.length ? (
        <Card mode="outlined" style={{ backgroundColor: palette.paper }}>
          <Card.Content style={styles.section}>
            <Text variant="titleMedium">{t.leaveDetails}</Text>
            {requisition.leave_items.map((item, index) => (
              <View key={item.id ?? index} style={styles.row}>
                <Text variant="titleSmall">
                  {item.employee
                    ? `${item.employee.first_name ?? ''} ${item.employee.last_name ?? ''}`.trim()
                    : t.employee}
                </Text>
                <Text>{item.leave_type?.name ?? '—'}</Text>
                <Text variant="bodySmall">
                  {item.start_date} – {item.end_date}
                </Text>
                <Text variant="bodySmall">
                  {item.days_requested ?? 0} {t.days}
                </Text>
                {item.reason ? <Text variant="bodySmall">{item.reason}</Text> : null}
                {index < (requisition.leave_items?.length ?? 0) - 1 ? <Divider /> : null}
              </View>
            ))}
          </Card.Content>
        </Card>
      ) : null}

      <ApprovalsListItem requisition={requisition} onNotice={setNotice} />

      <RequisitionForm
        visible={editOpen}
        requisition={requisition}
        onDismiss={() => setEditOpen(false)}
      />
      <RequisitionForm
        visible={duplicateOpen}
        requisition={requisition}
        isDuplicate
        onDismiss={() => setDuplicateOpen(false)}
      />
      <ConfirmDialog
        visible={confirmDelete}
        title={t.delete}
        message={t.deleteConfirm}
        confirming={deleteMutation.isPending}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => deleteMutation.mutate()}
      />
      <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={2800}>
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
  section: { gap: 12 },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  info: { gap: 2 },
  infoValue: { fontWeight: '600' },
  row: { gap: 6, paddingVertical: 8 },
  amount: { alignSelf: 'flex-end', fontWeight: '600' },
  actions: { flexDirection: 'row', alignItems: 'center' },
});
