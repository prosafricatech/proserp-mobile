import { useQuery } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import {
  ActivityIndicator,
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
  loanRequestsApi,
  type HrLoanRequest,
} from '../../../api/modules/humanResources/loanRequests/services';
import { costCentersApi } from '../../../api/modules/masters/costCenters/services';
import { useAuth } from '../../../auth/AuthProvider';
import DocumentViewer from '../../../components/documents/DocumentViewer';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import { fonts, type Palette } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { readableDate } from '../../dashboard/format';
import HrLoanStatement from './HrLoanStatement';
import LoanApprovalActions from './LoanApprovalActions';
import { loanRequestHtml, loanStatementHtml } from './loanRequestHtml';
import LoanRequestItemActions from './LoanRequestItemActions';
import LoanRequestPreview, { formatCurrency, getLoanApprovalDecision } from './LoanRequestPreview';

const t = dictionary.hr.loanRequests;
const item = t.listItem;
const tips = dictionary.tooltips;

const STATUS_LABEL: Record<string, string> = {
  in_review: t.list.statusOptions.in_review,
  approved: t.list.statusOptions.approved,
  rejected: t.list.statusOptions.rejected,
  cancelled: t.list.statusOptions.cancelled,
};

// Web STATUS_COLOR: anything else (e.g. "on hold") uses the default chip colour.
const statusColor = (status: string, palette: Palette) =>
  ({
    in_review: palette.warning,
    approved: palette.success,
    rejected: palette.error,
  })[status] ?? palette.textSecondary;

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
            <Appbar.Action icon="close" accessibilityLabel={item.close} onPress={onDismiss} />
          </Appbar.Header>
          <ScrollView contentContainerStyle={styles.modalContent}>{children}</ScrollView>
          <View style={[styles.footer, { borderColor: palette.divider }]}>
            <Button onPress={onDismiss}>{item.close}</Button>
          </View>
        </SafeAreaView>
      </Modal>
    </Portal>
  );
}

// Port of live-repo humanResources/loanRequests/LoanRequestsListItem.tsx: a summary row that
// expands (with Loans:Read) into print / preview / statement / lifecycle actions and the
// Summary / Approvals tabs.
export default function LoanRequestsListItem({ loanRequest }: { loanRequest: HrLoanRequest }) {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organization = authOrganization?.organization;
  const canReadLoanDetails = checkOrganizationPermission(PERMISSIONS.LOANS_READ);
  const [expanded, setExpanded] = useState(false);
  const [activeTab, setActiveTab] = useState<'summary' | 'approvals'>('summary');
  const [openPreview, setOpenPreview] = useState(false);
  const [openStatement, setOpenStatement] = useState(false);
  const [statementPdf, setStatementPdf] = useState(false);
  const [openPrint, setOpenPrint] = useState(false);
  const [notice, setNotice] = useState('');

  // ---- Queries ----
  const detailQuery = useQuery({
    queryKey: ['humanResources', organization?.id, 'loanRequests', 'detail', loanRequest.id],
    queryFn: () => loanRequestsApi.show(loanRequest.id),
    enabled: expanded && canReadLoanDetails,
  });
  const statementQuery = useQuery({
    queryKey: ['humanResources', organization?.id, 'loanRequests', 'statement', loanRequest.id],
    queryFn: () => loanRequestsApi.statement(loanRequest.id),
    enabled: openStatement,
  });
  const usersQuery = useQuery({
    queryKey: ['organizations', organization?.id, 'users'],
    queryFn: () => costCentersApi.organizationUsers(organization!.id),
    enabled: expanded && !!organization?.id,
  });

  const details = detailQuery.data ?? loanRequest;
  const approvals = details.approvals || [];
  const reviewedBy = useMemo(
    () =>
      (usersQuery.data ?? []).find((user) => Number(user.id) === Number(details.reviewed_by))?.name,
    [usersQuery.data, details.reviewed_by]
  );

  const formatMonths = (count: number | string) => item.months.replace('{count}', String(count));
  const employeeName = loanRequest.employee
    ? `${loanRequest.employee.first_name} ${loanRequest.employee.last_name}`
    : t.common.employeeFallback.replace('{id}', String(loanRequest.employee_id));
  // status_label is backend-computed ("Waiting for {Role}" while a chain level is pending).
  const statusChip = (request: HrLoanRequest) => {
    const color = statusColor(request.status, palette);
    return (
      <Chip compact mode="outlined" style={{ borderColor: color }} textStyle={{ color }}>
        {request.status_label || STATUS_LABEL[request.status] || request.status || item.pending}
      </Chip>
    );
  };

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
    <View style={[styles.section, { borderColor: palette.divider }]}>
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
              numberOfLines={1}
              style={[styles.title, { color: palette.textPrimary }]}
              accessibilityLabel={`${tips.employee}: ${employeeName}`}
            >
              {employeeName}
            </Text>
            <View style={styles.statusRow}>
              {statusChip(loanRequest)}
              {loanRequest.disbursed_at ? (
                <Icon source="check-decagram" size={20} color={palette.success} />
              ) : null}
            </View>
          </View>
          <Text
            style={{ color: palette.textPrimary }}
            accessibilityLabel={`${tips.amountRequested}: ${formatCurrency(loanRequest.amount)}`}
          >
            {formatCurrency(loanRequest.amount)}
            {' · '}
            {formatMonths(loanRequest.installments)}
          </Text>
          <Text style={{ color: palette.textSecondary }} accessibilityLabel={tips.loanRequestDate}>
            {readableDate(loanRequest.requested_at || loanRequest.created_at, false)}
          </Text>
          {loanRequest.disbursed_at ? (
            <Text variant="bodySmall" style={{ color: palette.success }}>
              {item.disbursedOn.replace('{date}', readableDate(loanRequest.disbursed_at, false))}
            </Text>
          ) : null}
        </View>
      </Pressable>

      {expanded && canReadLoanDetails ? (
        <View style={[styles.details, { borderColor: palette.divider }]}>
          <View style={styles.actions}>
            <IconButton
              icon="printer-outline"
              size={20}
              iconColor={palette.primary}
              accessibilityLabel={tips.printLoanApplicationForm}
              onPress={() => setOpenPrint(true)}
            />
            <IconButton
              icon="file-eye-outline"
              size={20}
              iconColor={palette.primary}
              accessibilityLabel={tips.preview}
              onPress={() => setOpenPreview(true)}
            />
            {details.status === 'approved' ? (
              <IconButton
                icon="receipt-text-outline"
                size={20}
                iconColor={palette.primary}
                accessibilityLabel={tips.statement}
                onPress={() => setOpenStatement(true)}
              />
            ) : null}
            <LoanRequestItemActions loanRequest={details} onNotice={setNotice} />
          </View>

          <SegmentedButtons
            value={activeTab}
            onValueChange={(value) => setActiveTab(value as 'summary' | 'approvals')}
            buttons={[
              { value: 'summary', label: item.tabs.summary },
              { value: 'approvals', label: item.tabs.approvals },
            ]}
          />

          {detailQuery.isLoading ? (
            <ActivityIndicator />
          ) : activeTab === 'summary' ? (
            <View style={styles.sections}>
              {section(item.sections.loanDetails, [
                field(item.fields.employee, employeeName),
                field(item.fields.department, details.department?.name),
                field(item.fields.amountRequested, formatCurrency(details.amount)),
                field(item.fields.installmentsRequested, formatMonths(details.installments)),
                field(item.fields.reason, details.reason),
              ])}
              {section(item.sections.approvalDecision, [
                field(item.fields.status, statusChip(details)),
                field(item.fields.amountApproved, formatCurrency(details.amount_approved)),
                field(
                  item.fields.installmentsApproved,
                  details.installments_approved != null
                    ? formatMonths(details.installments_approved)
                    : undefined
                ),
                field(item.fields.installmentAmount, formatCurrency(details.installment_amount)),
                field(
                  item.fields.reviewedBy,
                  details.reviewed_by
                    ? (reviewedBy ?? item.userFallback.replace('{id}', String(details.reviewed_by)))
                    : undefined
                ),
                field(
                  item.fields.reviewedAt,
                  details.reviewed_at ? readableDate(details.reviewed_at, false) : undefined
                ),
                field(item.fields.reviewRemarks, details.review_remarks),
              ])}
              {section(item.sections.disbursementPayment, [
                field(
                  item.fields.disbursedAt,
                  details.disbursed_at ? readableDate(details.disbursed_at, false) : undefined
                ),
                field(
                  item.fields.disbursedBy,
                  details.disbursed_by ? `${details.disbursed_by.name}` : undefined
                ),
                field(item.fields.disbursementReference, details.disbursement_reference),
                field(item.fields.paymentVoucher, details.payment?.voucherNo),
                field(item.fields.paymentNarration, details.payment?.narration ?? '-', true),
              ])}
            </View>
          ) : (
            <View>
              {/* Not gated on approvals.length — it derives the pending level itself (web). */}
              {details.approval_chain_id ? (
                <View style={styles.actions}>
                  <LoanApprovalActions loanRequest={details} onNotice={setNotice} />
                </View>
              ) : null}
              {approvals.length > 0 ? (
                approvals.map((approval, index) => {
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
                      <View style={styles.approvalText}>
                        <Text
                          style={[styles.approvalValue, { color: palette.textPrimary }]}
                          accessibilityLabel={tips.actionDate}
                        >
                          {approval.approval_date ? readableDate(approval.approval_date) : ''}
                        </Text>
                        <Text
                          style={[styles.approvalValue, { color: palette.textPrimary }]}
                          accessibilityLabel={tips.doneBy}
                        >
                          {approval.creator?.name || ''}
                        </Text>
                        <Chip
                          compact
                          style={[styles.chip, { backgroundColor: chipColor }]}
                          textStyle={{ color: palette.primaryContrast }}
                        >
                          {approval.status
                            ? decision === 'approved'
                              ? item.decisions.approved
                              : decision === 'rejected'
                                ? item.decisions.rejected
                                : decision === 'on hold'
                                  ? item.decisions.onHold
                                  : approval.status
                            : item.pending}
                        </Chip>
                      </View>
                      <LoanApprovalActions
                        loanRequest={details}
                        approval={approval}
                        onNotice={setNotice}
                      />
                    </View>
                  );
                })
              ) : (
                <View style={[styles.alert, { borderColor: palette.info }]}>
                  <Text style={{ color: palette.textPrimary }}>{item.noApprovals}</Text>
                </View>
              )}
            </View>
          )}
        </View>
      ) : null}

      {openPreview ? (
        <FullScreen title={t.pdf.applicationForm} onDismiss={() => setOpenPreview(false)}>
          <LoanRequestPreview loanRequest={details} />
        </FullScreen>
      ) : null}

      {openStatement ? (
        <FullScreen
          title={tips.statement}
          onDismiss={() => setOpenStatement(false)}
          actions={
            <Appbar.Action
              icon="file-pdf-box"
              accessibilityLabel={dictionary.processApproval.form.documents.pdf}
              disabled={!statementQuery.data || !organization}
              onPress={() => setStatementPdf(true)}
            />
          }
        >
          <HrLoanStatement
            data={statementQuery.data}
            isLoading={statementQuery.isLoading}
            loanId={details.id}
            onNotice={setNotice}
          />
          {statementPdf && statementQuery.data && organization ? (
            <DocumentViewer
              title={t.pdf.statement}
              fileName={`Loan Statement - ${
                details.employee
                  ? `${details.employee.first_name} ${details.employee.last_name}`
                  : `Employee ${details.employee_id}`
              }`}
              html={loanStatementHtml(statementQuery.data, organization)}
              onDismiss={() => setStatementPdf(false)}
            />
          ) : null}
        </FullScreen>
      ) : null}

      {openPrint && organization ? (
        <DocumentViewer
          title={t.pdf.applicationForm}
          fileName={`Loan Application - ${employeeName.trim()}`}
          html={loanRequestHtml(details, organization)}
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
  title: { fontFamily: fonts.semiBold, fontSize: 15, flexShrink: 1 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 },
  details: { borderTopWidth: 1, padding: 12, gap: 10 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap' },
  sections: { gap: 10 },
  section: { borderWidth: 1, borderRadius: 10, padding: 10, gap: 8 },
  sectionTitle: { fontFamily: fonts.semiBold, fontSize: 15 },
  fields: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  field: { flexGrow: 1, flexBasis: '45%', borderWidth: 1, borderRadius: 8, padding: 10, gap: 4 },
  wideField: { flexBasis: '100%' },
  fieldValue: { fontFamily: fonts.medium, fontSize: 15 },
  approval: { flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, paddingVertical: 8 },
  approvalText: { flex: 1, gap: 4 },
  approvalValue: { fontFamily: fonts.medium },
  chip: { alignSelf: 'flex-start' },
  alert: { borderWidth: 1, borderRadius: 10, padding: 12 },
  modal: { flex: 1, margin: 0 },
  flex: { flex: 1 },
  modalContent: { padding: 16, paddingBottom: 32 },
  footer: { flexDirection: 'row', justifyContent: 'flex-end', padding: 8, borderTopWidth: 1 },
});
