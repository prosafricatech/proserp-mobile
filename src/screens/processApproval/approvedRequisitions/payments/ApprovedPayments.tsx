import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Card, Dialog, Divider, IconButton, Menu, Portal, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../../api/client';
import {
  paymentsApi,
  type ApprovedPaymentRow,
} from '../../../../api/modules/accounts/transactions/payments/services';
import {
  approvedRequisitionsApi,
  type ApprovedRequisition,
} from '../../../../api/modules/processApproval/approvedRequisitions/services';
import { useAuth } from '../../../../auth/AuthProvider';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import { Loading } from '../../../../components/common/ScreenState';
import DocumentViewer from '../../../../components/documents/DocumentViewer';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { paymentHtml } from '../../../accounts/transactions/payments/paymentHtml';
import { readableDate } from '../../../dashboard/format';
import AttachmentForm from '../../../filesShelf/attachments/AttachmentForm';
import ApprovedPaymentForm from './ApprovedPaymentForm';

const t = dictionary.approvedRequisitions.payments;

type Props = {
  approved: ApprovedRequisition;
  // ApprovedPaymentActionTail: shown by the caller's rule (permission / not fully paid).
  showPayButton: boolean;
  onNotice: (message: string) => void;
};

// Port of live-repo ApprovedPaymentActionTail + ApprovedPaymentListItem.
export default function ApprovedPayments({ approved, showPayButton, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const [paying, setPaying] = useState(false);

  const paymentsQuery = useQuery({
    queryKey: ['processApproval', organizationId, 'approvedPayments', approved.id],
    queryFn: () => approvedRequisitionsApi.payments(approved.id),
  });
  const detailsQuery = useQuery({
    queryKey: ['processApproval', organizationId, 'approvedRequisitionDetails', approved.id],
    queryFn: () => approvedRequisitionsApi.details(approved.id),
    enabled: paying,
  });

  const payments = paymentsQuery.data ?? [];

  return (
    <View style={styles.wrap}>
      {showPayButton ? (
        <Button mode="outlined" icon="cash" style={styles.end} onPress={() => setPaying(true)}>
          {t.pay}
        </Button>
      ) : null}

      {paymentsQuery.isFetching ? (
        <Loading />
      ) : payments.length ? (
        <Card mode="outlined" style={{ backgroundColor: palette.paper }}>
          {payments.map((payment, index) => (
            <View key={payment.id}>
              {index > 0 ? <Divider /> : null}
              <PaymentRow payment={payment} approved={approved} onNotice={onNotice} />
            </View>
          ))}
        </Card>
      ) : (
        <Card mode="outlined" style={{ backgroundColor: palette.paper }}>
          <Card.Content>
            <Text style={{ color: palette.info }}>{t.noPayments}</Text>
          </Card.Content>
        </Card>
      )}

      {paying && detailsQuery.isFetching ? <Loading /> : null}
      {paying && !detailsQuery.isFetching ? (
        <ApprovedPaymentForm
          approvedRequisition={approved}
          approvedDetails={detailsQuery.data}
          onDismiss={() => setPaying(false)}
          onNotice={onNotice}
        />
      ) : null}
    </View>
  );
}

// One payment row and ApprovedPaymentItemAction's menu.
function PaymentRow({
  payment,
  approved,
  onNotice,
}: {
  payment: ApprovedPaymentRow;
  approved: ApprovedRequisition;
  onNotice: (message: string) => void;
}) {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organization = authOrganization?.organization;
  const organizationId = organization?.id;
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const [mode, setMode] = useState<'view' | 'edit' | 'attachments' | null>(null);
  const [attachmentTarget, setAttachmentTarget] = useState<'payment' | 'requisition' | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // WEB-QUIRK: web compares the date strings, so "2026-12-14" is before today's ISO start.
  const canChange =
    checkOrganizationPermission(PERMISSIONS.ACCOUNTS_TRANSACTIONS_BACKDATE) ||
    payment.transaction_date >= dayjs().startOf('date').toISOString();
  const canRead = checkOrganizationPermission(PERMISSIONS.ACCOUNTS_TRANSACTIONS_READ);
  const canEdit = checkOrganizationPermission(PERMISSIONS.ACCOUNTS_TRANSACTIONS_EDIT);

  const paymentQuery = useQuery({
    queryKey: ['processApproval', organizationId, 'payment', payment.id],
    queryFn: () => paymentsApi.show(payment.id),
    enabled: (mode === 'view' && canRead) || (mode === 'edit' && canEdit),
  });
  const detailsQuery = useQuery({
    queryKey: ['processApproval', organizationId, 'approvedRequisitionDetails', approved.id],
    queryFn: () => approvedRequisitionsApi.details(approved.id),
    enabled: mode === 'edit' && canEdit,
  });

  const deleteMutation = useMutation({
    mutationFn: () => paymentsApi.remove(payment.id),
    onSuccess: (data) => {
      setConfirmDelete(false);
      void queryClient.invalidateQueries({
        queryKey: ['processApproval', organizationId, 'approvedPayments'],
      });
      void queryClient.invalidateQueries({
        queryKey: ['processApproval', organizationId, 'approvedRequisitions'],
      });
      if (data?.message) onNotice(data.message);
    },
    onError: (error) => {
      setConfirmDelete(false);
      onNotice(getErrorMessage(error));
    },
  });

  const pick = (next: typeof mode | 'delete') => {
    setMenuOpen(false);
    if (next === 'delete') setConfirmDelete(true);
    else setMode(next);
  };
  const close = () => setMode(null);
  const loading = paymentQuery.isFetching || detailsQuery.isFetching;

  return (
    <View style={styles.row}>
      <View style={styles.flex}>
        <View style={styles.rowTop}>
          <Text style={styles.bold} accessibilityHint={t.voucherNumber}>
            {payment.voucherNo}
          </Text>
          <Text style={styles.bold} accessibilityHint={t.amount}>
            {Number(payment.journals_sum_amount ?? 0).toLocaleString('en-US', {
              style: 'currency',
              currency: payment.currency?.code || 'USD',
            })}
          </Text>
        </View>
        <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
          {readableDate(payment.transaction_date)}
          {payment.reference ? `  ·  ${payment.reference}` : ''}
        </Text>
        {payment.narration ? <Text variant="bodySmall">{payment.narration}</Text> : null}
      </View>

      <Menu
        visible={menuOpen}
        onDismiss={() => setMenuOpen(false)}
        anchor={
          <IconButton
            icon="dots-horizontal"
            size={20}
            accessibilityLabel={t.actions}
            onPress={() => setMenuOpen(true)}
          />
        }
      >
        <Menu.Item leadingIcon="eye-outline" title={t.view} onPress={() => pick('view')} />
        <Menu.Item
          leadingIcon="paperclip"
          title={t.attachments}
          onPress={() => pick('attachments')}
        />
        {canChange ? (
          <Menu.Item leadingIcon="pencil-outline" title={t.edit} onPress={() => pick('edit')} />
        ) : null}
        {canChange ? (
          <Menu.Item
            leadingIcon="delete-outline"
            title={t.delete}
            titleStyle={{ color: palette.error }}
            onPress={() => pick('delete')}
          />
        ) : null}
      </Menu>

      {mode !== null && loading ? <Loading /> : null}

      {mode === 'view' && canRead && !loading && organization ? (
        <DocumentViewer
          title={payment.voucherNo}
          fileName={payment.voucherNo}
          html={paymentQuery.data ? paymentHtml(paymentQuery.data, organization) : null}
          onDismiss={close}
        />
      ) : null}
      {mode === 'edit' && canEdit && !loading && paymentQuery.data ? (
        <ApprovedPaymentForm
          payment={paymentQuery.data}
          prevApprovedDetails={detailsQuery.data}
          onDismiss={close}
          onNotice={onNotice}
        />
      ) : null}

      {/* TabbedAttachmentsDialog: the payment's own files and the requisition's (read-only). */}
      <Portal>
        <Dialog visible={mode === 'attachments' && !attachmentTarget} onDismiss={close}>
          <Dialog.Title>{t.attachmentsFor.replace('{no}', payment.voucherNo)}</Dialog.Title>
          <Dialog.Content style={styles.dialogButtons}>
            <Button mode="outlined" icon="paperclip" onPress={() => setAttachmentTarget('payment')}>
              {t.paymentTab}
            </Button>
            <Button
              mode="outlined"
              icon="paperclip"
              onPress={() => setAttachmentTarget('requisition')}
            >
              {t.requisitionTab}
            </Button>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={close}>{t.close}</Button>
          </Dialog.Actions>
        </Dialog>
        {/* View/Edit without the accounts permission: web shows UnauthorizedAccess. */}
        <Dialog
          visible={(mode === 'view' && !canRead) || (mode === 'edit' && !canEdit)}
          onDismiss={close}
        >
          <Dialog.Content>
            <Text>{t.unauthorized}</Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={close}>{t.close}</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
      <AttachmentForm
        visible={attachmentTarget === 'payment'}
        onDismiss={() => setAttachmentTarget(null)}
        attachmentable_type="payment"
        attachmentable_id={payment.id}
        attachment_sourceNo={payment.voucherNo}
      />
      <AttachmentForm
        visible={attachmentTarget === 'requisition'}
        onDismiss={() => setAttachmentTarget(null)}
        attachmentable_type="requisition"
        attachmentable_id={approved.requisition.id}
        attachment_sourceNo={approved.requisition.requisitionNo}
        readOnly
      />

      <ConfirmDialog
        visible={confirmDelete}
        title={t.deleteTitle}
        message={t.deleteMessage}
        confirming={deleteMutation.isPending}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => deleteMutation.mutate()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  end: { alignSelf: 'flex-end' },
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', padding: 12, gap: 4 },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  bold: { fontFamily: fonts.semiBold },
  dialogButtons: { gap: 10 },
});
