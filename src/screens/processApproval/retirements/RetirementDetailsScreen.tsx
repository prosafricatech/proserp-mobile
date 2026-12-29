import type { DrawerScreenProps } from '@react-navigation/drawer';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import isSameOrAfter from 'dayjs/plugin/isSameOrAfter';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  Card,
  Chip,
  Divider,
  IconButton,
  SegmentedButtons,
  Snackbar,
  Text,
} from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import {
  approvalItems,
  retirementApprovals,
  retirementsApi,
  type Retirement,
} from '../../../api/modules/processApproval/retirements/services';
import { useAuth } from '../../../auth/AuthProvider';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import DetailScreen from '../../../components/common/DetailScreen';
import { ErrorState, Loading } from '../../../components/common/ScreenState';
import DocumentViewer from '../../../components/documents/DocumentViewer';
import { dictionary } from '../../../i18n';
import type { DrawerParamList } from '../../../navigation/AppDrawer';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { readableDate } from '../../dashboard/format';
import AttachmentForm from '../../filesShelf/attachments/AttachmentForm';
import RetirementApprovalActions from './RetirementApprovalActions';
import RetirementApprovalForm from './RetirementApprovalForm';
import { approvalState } from './retirementApprovalRules';
import RetirementForm from './RetirementForm';
import {
  formatRetirementAmount,
  itemSource,
  retirementCurrency,
  retirementStatusColor,
  totalRetired,
} from './retirementFormat';
import { retirementHtml } from './retirementHtml';

dayjs.extend(isSameOrAfter);

const t = dictionary.retirements;

type Props = DrawerScreenProps<DrawerParamList, 'RetirementDetails'>;

// The expanded RetirementsListItem: ImprestRetirementItemAction (preview, delete draft), the
// retirement facts and lines, then the Approvals / Attachments tabs.
export default function RetirementDetailsScreen({ route, navigation }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, hasOrganizationRole } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const organization = authOrganization?.organization;
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'approvals' | 'attachments'>('approvals');
  const [viewing, setViewing] = useState(false);
  const [attachmentsOpen, setAttachmentsOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editing, setEditing] = useState(false);
  const [approving, setApproving] = useState(false);
  const [notice, setNotice] = useState('');

  const query = useQuery({
    queryKey: ['processApproval', organizationId, 'retirement', route.params.id],
    queryFn: () => retirementsApi.show(route.params.id),
  });

  const deleteMutation = useMutation({
    mutationFn: () => retirementsApi.remove(route.params.id),
    onSuccess: (data) => {
      setConfirmDelete(false);
      void queryClient.invalidateQueries({
        queryKey: ['processApproval', organizationId, 'retirements'],
      });
      // Opened from an approved imprest: go back there; otherwise to the Retirements list.
      if (route.params.approvedRequisition) navigation.goBack();
      else navigation.navigate('Retirements', { notice: data?.message || t.draftDeleted });
      void queryClient.invalidateQueries({
        queryKey: ['processApproval', organizationId, 'approvalRetirements'],
      });
    },
    onError: (error) => {
      setConfirmDelete(false);
      setNotice(getErrorMessage(error, t.deleteFailed));
    },
  });

  if (query.isPending) return <Loading />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;

  const retirement: Retirement = query.data;
  const approvals = retirementApprovals(retirement);
  // canEditOrDeleteRetirement: no approvals yet and not back-dated before today.
  const canEditOrDelete =
    approvals.length === 0 &&
    dayjs(retirement.retirement_date).isSameOrAfter(dayjs().startOf('day'));
  // ImprestRetirementItemAction: Approve on the retirement itself while it has no approvals.
  const currentApproval = retirement.latest_approval || retirement.approval || null;
  const { isFinalApproval, isOnHold, isRejected, isApproved, isPendingApproval } = approvalState(
    currentApproval,
    retirement
  );
  const nextLevel = retirement.next_approval_level;
  const canApproveNext =
    Boolean(nextLevel?.id) &&
    hasOrganizationRole(nextLevel?.role?.name ?? '') &&
    !isFinalApproval &&
    !isOnHold &&
    !isRejected &&
    (isPendingApproval || isApproved || approvals.length === 0);
  const showApprove = canApproveNext && approvals.length === 0;
  const latestApprovalId = Number(retirement.latest_approval?.id || 0) || null;
  const currencyCode = retirementCurrency(retirement);
  const previewCurrency =
    retirement.currency?.code ||
    retirement.currency_code ||
    retirement.imprest_approval?.requisition?.currency?.code ||
    'TZS';
  const money = (value: number) => formatRetirementAmount(value, previewCurrency);

  return (
    <DetailScreen
      title={retirement.retirementNo ?? ''}
      onBack={() => navigation.goBack()}
      actions={
        <View style={styles.actions}>
          <IconButton
            icon="eye-outline"
            accessibilityLabel={t.tooltips.previewRetirement}
            onPress={() => setViewing(true)}
          />
          {canEditOrDelete ? (
            <IconButton
              icon="pencil-outline"
              accessibilityLabel={t.tooltips.edit}
              onPress={() => setEditing(true)}
            />
          ) : null}
          {showApprove ? (
            <IconButton
              icon="clipboard-check-outline"
              accessibilityLabel={t.tooltips.approve}
              onPress={() => setApproving(true)}
            />
          ) : null}
          {canEditOrDelete ? (
            <IconButton
              icon="delete-outline"
              iconColor={palette.error}
              accessibilityLabel={t.tooltips.delete}
              onPress={() => setConfirmDelete(true)}
            />
          ) : null}
        </View>
      }
    >
      <Card mode="outlined" style={{ backgroundColor: palette.paper }}>
        <Card.Content style={styles.section}>
          <View style={styles.heading}>
            <Text variant="titleMedium">{retirement.retirementNo}</Text>
            <Chip compact>{retirement.status_label || retirement.status || '-'}</Chip>
          </View>
          <Info
            label={t.tooltips.retirementDate}
            value={readableDate(retirement.retirement_date)}
          />
          <Info
            label={t.tooltips.referenceRequisition}
            value={retirement.imprest_approval?.requisition?.requisitionNo || '-'}
          />
          <Info
            label={t.costCenter}
            value={retirement.imprest_approval?.requisition?.cost_center?.name || '-'}
          />
          <Info label={t.imprestLedger} value={retirement.ledger?.name || '-'} />
          <Info
            label={t.approvedAmount}
            value={money(Number(retirement.imprest_approval?.amount || 0))}
          />
          <Info label={t.totalRetired} value={money(totalRetired(retirement))} />
          {retirement.remarks ? (
            <Info label={t.tooltips.remarks} value={retirement.remarks} />
          ) : null}
        </Card.Content>
      </Card>

      <Card mode="outlined" style={{ backgroundColor: palette.paper }}>
        <Card.Content style={styles.section}>
          <Text variant="titleMedium">{t.items}</Text>
          {(retirement.items ?? []).length ? (
            (retirement.items ?? []).map((item, index) => (
              <View key={item.id ?? index} style={styles.line}>
                {index > 0 ? <Divider /> : null}
                <Text variant="titleSmall">{`${index + 1}. ${itemSource(retirement, item)}`}</Text>
                <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                  {item.description || '-'}
                </Text>
                <Text style={styles.amount}>
                  {Number(item.amount || 0).toLocaleString('en-US', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </Text>
              </View>
            ))
          ) : (
            <Text style={{ color: palette.textSecondary }}>{t.noItems}</Text>
          )}
        </Card.Content>
      </Card>

      <SegmentedButtons
        value={tab}
        onValueChange={(value) => setTab(value as 'approvals' | 'attachments')}
        buttons={[
          { value: 'approvals', label: t.tabs.approvals },
          { value: 'attachments', label: t.tabs.attachments },
        ]}
      />

      {tab === 'approvals' ? (
        <Card mode="outlined" style={{ backgroundColor: palette.paper }}>
          <Card.Content style={styles.section}>
            {approvals.length ? (
              approvals.map((approval, index) => {
                const chipColor = retirementStatusColor(
                  approval.status || approval.status_label,
                  approval.status_label,
                  palette
                );
                const approvalTotal = Number.isFinite(Number(approval.amount))
                  ? Number(approval.amount)
                  : approvalItems(approval).reduce(
                      (sum, item) =>
                        sum +
                        (Number.isFinite(Number(item.amount))
                          ? Number(item.amount)
                          : Number(item.quantity || 0) * Number(item.rate || 0)),
                      0
                    );
                return (
                  <View key={approval.id ?? index} style={styles.line}>
                    {index > 0 ? <Divider /> : null}
                    <View style={styles.heading}>
                      <Text variant="titleSmall" accessibilityHint={t.tooltips.approvalDate}>
                        {readableDate(approval.approval_date)}
                      </Text>
                      <Chip
                        compact
                        mode={chipColor ? 'flat' : 'outlined'}
                        style={chipColor ? { backgroundColor: chipColor } : undefined}
                        textStyle={chipColor ? styles.chipText : undefined}
                      >
                        {approval.status_label}
                      </Chip>
                    </View>
                    <Text
                      variant="bodySmall"
                      style={{ color: palette.textSecondary }}
                      accessibilityHint={t.tooltips.approvedBy}
                    >
                      {approval.creator?.name}
                    </Text>
                    <Text accessibilityHint={t.tooltips.amount}>
                      {formatRetirementAmount(approvalTotal, currencyCode)}
                    </Text>
                    {approval.remarks ? (
                      <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                        {approval.remarks}
                      </Text>
                    ) : null}
                    <RetirementApprovalActions
                      retirement={retirement}
                      approval={approval}
                      approvals={approvals}
                      isLatestApprovalRow={
                        latestApprovalId
                          ? Number(approval.id) === latestApprovalId
                          : index === approvals.length - 1
                      }
                      onNotice={setNotice}
                    />
                  </View>
                );
              })
            ) : (
              <Text style={{ color: palette.info }}>{t.noApprovals}</Text>
            )}
          </Card.Content>
        </Card>
      ) : (
        <Card mode="outlined" style={{ backgroundColor: palette.paper }}>
          <Card.Content>
            <IconButton
              icon="paperclip"
              mode="contained"
              accessibilityLabel={t.tooltips.attachments}
              onPress={() => setAttachmentsOpen(true)}
            />
          </Card.Content>
        </Card>
      )}

      <AttachmentForm
        visible={attachmentsOpen}
        onDismiss={() => setAttachmentsOpen(false)}
        attachment_name={t.attachmentName}
        attachmentable_type="imprest_retirement"
        attachmentable_id={retirement.id}
        attachment_sourceNo={retirement.retirementNo || ''}
      />
      {viewing && organization ? (
        <DocumentViewer
          title={retirement.retirementNo || ''}
          fileName={retirement.retirementNo || `retirement-${retirement.id}`}
          html={retirementHtml(retirement, organization)}
          onDismiss={() => setViewing(false)}
        />
      ) : null}
      {approving ? (
        <RetirementApprovalForm
          retirement={retirement}
          isEdit={false}
          onDismiss={() => setApproving(false)}
          onNotice={setNotice}
        />
      ) : null}
      {editing ? (
        <RetirementForm
          retirement={retirement}
          approvedRequisition={route.params.approvedRequisition}
          onDismiss={() => setEditing(false)}
          onNotice={setNotice}
        />
      ) : null}
      <ConfirmDialog
        visible={confirmDelete}
        title={t.deleteDraftTitle}
        message={t.deleteDraftMessage.replace(
          '{no}',
          retirement.retirementNo || `#${retirement.id}`
        )}
        confirming={deleteMutation.isPending}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => deleteMutation.mutate()}
      />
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
  actions: { flexDirection: 'row', alignItems: 'center' },
  section: { gap: 10 },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  info: { gap: 2 },
  infoValue: { fontWeight: '600' },
  line: { gap: 4, paddingVertical: 4 },
  amount: { alignSelf: 'flex-end', fontWeight: '600' },
  chipText: { color: '#fff' },
});
