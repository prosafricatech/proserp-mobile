import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import {
  Appbar,
  Button,
  Chip,
  Icon,
  IconButton,
  Modal,
  Portal,
  SegmentedButtons,
  Snackbar,
  Text,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  myHrLoanRequestsApi,
  type MyHrLoanRequest,
} from '../../../../api/modules/humanResources/myHr/loanRequests/services';
import { useAuth } from '../../../../auth/AuthProvider';
import DocumentViewer from '../../../../components/documents/DocumentViewer';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';
import { loanRequestHtml, loanStatementHtml } from '../../loanRequests/loanRequestHtml';
import LoanRequestPreview, {
  formatCurrency,
  getLoanApprovalDecision,
  loanStatusColor,
} from '../../loanRequests/LoanRequestPreview';
import LoanStatementView from '../../loanRequests/LoanStatementView';
import LoanRequestForm from './LoanRequestForm';

const t = dictionary.myHr.loans.item;

const STATUS_LABEL_KEY: Record<string, keyof typeof t.statuses> = {
  in_review: 'inReview',
  approved: 'approved',
  rejected: 'rejected',
  cancelled: 'cancelled',
  'on hold': 'onHold',
};

function FullScreen({
  title,
  onDismiss,
  actions,
  children,
}: {
  title: string;
  onDismiss: () => void;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { palette } = useAppTheme();
  return (
    <Portal>
      <Modal
        visible
        onDismiss={onDismiss}
        contentContainerStyle={[styles.modal, { backgroundColor: palette.background }]}
      >
        <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
          <Appbar.Header statusBarHeight={0} style={{ backgroundColor: palette.paper }}>
            <Appbar.Content title={title} />
            {actions}
            <Appbar.Action icon="close" accessibilityLabel={t.close} onPress={onDismiss} />
          </Appbar.Header>
          <ScrollView contentContainerStyle={styles.modalContent}>{children}</ScrollView>
          <View style={[styles.footer, { borderColor: palette.divider }]}>
            <Button onPress={onDismiss}>{t.close}</Button>
          </View>
        </SafeAreaView>
      </Modal>
    </Portal>
  );
}

// Port of live-repo humanResources/myHr/loansTab/MyHrLoanRequestsListItem.tsx: an expandable
// row with print / preview / statement / edit actions and Summary / Approvals tabs.
export default function MyHrLoanRequestsListItem({
  loanRequest,
}: {
  loanRequest: MyHrLoanRequest;
}) {
  const { palette } = useAppTheme();
  const { authUser, authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  const userName = authUser?.user?.name;
  const [expanded, setExpanded] = useState(false);
  const [activeTab, setActiveTab] = useState<'summary' | 'approvals'>('summary');
  const [openEdit, setOpenEdit] = useState(false);
  const [openPreview, setOpenPreview] = useState(false);
  const [openStatement, setOpenStatement] = useState(false);
  const [statementPdf, setStatementPdf] = useState(false);
  const [openPrint, setOpenPrint] = useState(false);
  const [notice, setNotice] = useState('');

  const statement = useQuery({
    queryKey: ['myHr', organization?.id, 'loanStatement', loanRequest.id],
    queryFn: () => myHrLoanRequestsApi.loanStatement(loanRequest.id),
    enabled: openStatement,
  });

  const color = loanStatusColor(loanRequest.status, palette);
  // status_label is backend-computed ("Waiting for {Role}" while a level is pending).
  const statusLabel =
    loanRequest.status_label ||
    (STATUS_LABEL_KEY[loanRequest.status]
      ? t.statuses[STATUS_LABEL_KEY[loanRequest.status]]
      : '') ||
    loanRequest.status ||
    t.statuses.pending;
  const hasDecision =
    loanRequest.amount_approved != null || loanRequest.installments_approved != null;
  const approvals = loanRequest.approvals || [];
  // Only the creator may edit, and only before anyone has acted on it.
  const canEdit =
    loanRequest.status === 'in_review' && loanRequest.created_by === Number(authUser?.user?.id);

  const statusChip = (
    <Chip compact mode="outlined" style={{ borderColor: color }} textStyle={{ color }}>
      {statusLabel}
    </Chip>
  );

  const field = (label: string, value?: React.ReactNode, wide = false) => (
    <View
      key={label}
      style={[styles.field, wide && styles.wideField, { borderColor: palette.divider }]}
    >
      <Text variant="labelSmall" style={{ color: palette.textSecondary }}>
        {label}
      </Text>
      {typeof value === 'string' || typeof value === 'number' || value == null ? (
        <Text style={[styles.fieldValue, { color: palette.textPrimary }]}>{value ?? '—'}</Text>
      ) : (
        value
      )}
    </View>
  );

  const section = (title: string, children: React.ReactNode) => (
    <View style={[styles.section, { backgroundColor: palette.paper }]}>
      <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>{title}</Text>
      <View style={styles.fields}>{children}</View>
    </View>
  );

  return (
    <View style={[styles.card, { backgroundColor: palette.paper, borderColor: palette.divider }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        onPress={() => setExpanded((value) => !value)}
        style={styles.summary}
      >
        <Icon
          source={expanded ? 'minus-box-outline' : 'plus-box-outline'}
          size={22}
          color={expanded ? palette.primary : palette.textSecondary}
        />
        <View style={styles.summaryBody}>
          <View style={styles.row}>
            <Text
              style={[styles.amount, { color: palette.textPrimary }]}
              accessibilityLabel={`${t.requestedAmount}: ${formatCurrency(loanRequest.amount)}`}
            >
              {formatCurrency(loanRequest.amount)}
            </Text>
            <View style={styles.statusRow}>
              {statusChip}
              {loanRequest.disbursed_at ? (
                <Icon source="check-decagram" size={20} color={palette.success} />
              ) : null}
            </View>
          </View>
          <Text style={{ color: palette.textSecondary }}>
            {t.monthsShort.replace('{count}', String(loanRequest.installments))}
            {' · '}
            {readableDate(loanRequest.requested_at || loanRequest.created_at, false)}
          </Text>
          <Text
            style={{ color: palette.textPrimary }}
            accessibilityLabel={t.approvedAmountInstallments}
          >
            {hasDecision
              ? t.approvedShort
                  .replace('{amount}', formatCurrency(loanRequest.amount_approved))
                  .replace('{count}', String(loanRequest.installments_approved))
              : '—'}
          </Text>
          {loanRequest.disbursed_at ? (
            <Text variant="bodySmall" style={{ color: palette.success }}>
              {t.disbursedOn.replace('{date}', readableDate(loanRequest.disbursed_at, false))}
            </Text>
          ) : null}
        </View>
      </Pressable>

      {expanded ? (
        <View style={styles.details}>
          <View style={styles.actions}>
            <IconButton
              icon="printer-outline"
              iconColor={palette.primary}
              accessibilityLabel={t.print}
              onPress={() => setOpenPrint(true)}
            />
            <IconButton
              icon="file-eye-outline"
              iconColor={palette.primary}
              accessibilityLabel={t.preview}
              onPress={() => setOpenPreview(true)}
            />
            {loanRequest.status === 'approved' ? (
              <IconButton
                icon="receipt-text-outline"
                iconColor={palette.primary}
                accessibilityLabel={t.statement}
                onPress={() => setOpenStatement(true)}
              />
            ) : null}
            {canEdit ? (
              <IconButton
                icon="pencil-outline"
                iconColor={palette.primary}
                accessibilityLabel={t.edit}
                onPress={() => setOpenEdit(true)}
              />
            ) : null}
          </View>

          <SegmentedButtons
            value={activeTab}
            onValueChange={(value) => setActiveTab(value as 'summary' | 'approvals')}
            buttons={[
              { value: 'summary', label: t.tabs.summary },
              { value: 'approvals', label: t.tabs.approvals },
            ]}
          />

          {activeTab === 'summary' ? (
            <View style={styles.sections}>
              {section(t.sections.loanDetails, [
                field(t.fields.department, loanRequest.department?.name),
                field(t.fields.amountRequested, formatCurrency(loanRequest.amount)),
                field(
                  t.fields.installmentsRequested,
                  t.monthsCount.replace('{count}', String(loanRequest.installments))
                ),
                field(t.fields.reason, loanRequest.reason),
              ])}
              {section(t.sections.approvalDecision, [
                field(t.fields.status, statusChip),
                field(t.fields.amountApproved, formatCurrency(loanRequest.amount_approved)),
                field(
                  t.fields.installmentsApproved,
                  loanRequest.installments_approved != null
                    ? t.monthsCount.replace('{count}', String(loanRequest.installments_approved))
                    : undefined
                ),
                field(t.fields.installmentAmount, formatCurrency(loanRequest.installment_amount)),
                field(
                  t.fields.reviewedAt,
                  loanRequest.reviewed_at ? readableDate(loanRequest.reviewed_at, false) : undefined
                ),
                field(t.fields.reviewRemarks, loanRequest.review_remarks),
              ])}
              {section(t.sections.disbursementPayment, [
                field(
                  t.fields.disbursedAt,
                  loanRequest.disbursed_at
                    ? readableDate(loanRequest.disbursed_at, false)
                    : undefined
                ),
                field(
                  t.fields.disbursedBy,
                  loanRequest.disbursed_by ? `${loanRequest.disbursed_by.name}` : undefined
                ),
                field(t.fields.disbursementReference, loanRequest.disbursement_reference),
                field(t.fields.paymentVoucher, loanRequest.payment?.voucherNo),
                field(t.fields.paymentNarration, loanRequest.payment?.narration ?? '-', true),
              ])}
            </View>
          ) : approvals.length > 0 ? (
            <View>
              {approvals.map((approval, index) => {
                const decision = getLoanApprovalDecision(approval);
                const chipColor =
                  decision === 'rejected'
                    ? palette.error
                    : decision === 'on hold'
                      ? palette.warning
                      : decision === 'approved'
                        ? palette.success
                        : palette.info;
                return (
                  <View
                    key={approval.id || index}
                    style={[styles.approval, { borderColor: palette.divider }]}
                  >
                    <Text
                      style={[styles.approvalText, { color: palette.textPrimary }]}
                      accessibilityLabel={t.actionDate}
                    >
                      {approval.approval_date ? readableDate(approval.approval_date) : ''}
                    </Text>
                    <Text
                      style={[styles.approvalText, { color: palette.textPrimary }]}
                      accessibilityLabel={t.doneBy}
                    >
                      {approval.creator?.name || ''}
                    </Text>
                    <Chip
                      compact
                      style={[styles.approvalChip, { backgroundColor: chipColor }]}
                      textStyle={{ color: palette.primaryContrast }}
                    >
                      {approval.status || t.statuses.pending}
                    </Chip>
                  </View>
                );
              })}
            </View>
          ) : (
            <View style={[styles.alert, { borderColor: palette.info }]}>
              <Text style={{ color: palette.textPrimary }}>{t.noApprovals}</Text>
            </View>
          )}
        </View>
      ) : null}

      {openEdit ? (
        <LoanRequestForm
          loan={loanRequest}
          onClose={() => setOpenEdit(false)}
          onNotice={setNotice}
        />
      ) : null}

      {openPreview ? (
        <FullScreen title={t.yourLoanRequest} onDismiss={() => setOpenPreview(false)}>
          <LoanRequestPreview loanRequest={loanRequest} title={t.yourLoanRequest} />
        </FullScreen>
      ) : null}

      {openStatement ? (
        <FullScreen
          title={t.statement}
          onDismiss={() => setOpenStatement(false)}
          actions={
            <Appbar.Action
              icon="file-pdf-box"
              accessibilityLabel={dictionary.processApproval.form.documents.pdf}
              disabled={!statement.data || !organization}
              onPress={() => setStatementPdf(true)}
            />
          }
        >
          <LoanStatementView data={statement.data} isLoading={statement.isLoading} />
          {statementPdf && statement.data && organization ? (
            <DocumentViewer
              title={dictionary.loanRequests.pdf.statement}
              fileName={`Loan Statement - ${
                statement.data.loan?.employee_name || `Employee ${loanRequest.employee_id}`
              }`}
              html={loanStatementHtml(statement.data, organization)}
              onDismiss={() => setStatementPdf(false)}
            />
          ) : null}
        </FullScreen>
      ) : null}

      {openPrint && organization ? (
        <DocumentViewer
          title={dictionary.loanRequests.pdf.applicationForm}
          fileName={`Loan Application - ${userName || 'Employee'}`}
          html={loanRequestHtml(loanRequest, organization, userName)}
          onDismiss={() => setOpenPrint(false)}
        />
      ) : null}

      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={3000}>
          {notice}
        </Snackbar>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, marginBottom: 10, overflow: 'hidden' },
  summary: { flexDirection: 'row', gap: 10, padding: 12, alignItems: 'flex-start' },
  summaryBody: { flex: 1, gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 },
  amount: { fontFamily: fonts.bold, fontSize: 16 },
  details: { paddingHorizontal: 12, paddingBottom: 16, gap: 12 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end' },
  sections: { gap: 12 },
  section: { gap: 8 },
  sectionTitle: { fontFamily: fonts.semiBold, fontSize: 15 },
  fields: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  field: { flexGrow: 1, flexBasis: '45%', borderWidth: 1, borderRadius: 10, padding: 10, gap: 4 },
  wideField: { flexBasis: '100%' },
  fieldValue: { fontFamily: fonts.medium, fontSize: 15 },
  approval: { borderTopWidth: 1, paddingVertical: 8, gap: 4 },
  approvalText: { fontFamily: fonts.semiBold },
  approvalChip: { alignSelf: 'flex-start' },
  alert: { borderWidth: 1, borderRadius: 8, padding: 12 },
  modal: { flex: 1, margin: 0 },
  flex: { flex: 1 },
  modalContent: { padding: 16, paddingBottom: 32 },
  footer: { flexDirection: 'row', justifyContent: 'flex-end', padding: 8, borderTopWidth: 1 },
});
