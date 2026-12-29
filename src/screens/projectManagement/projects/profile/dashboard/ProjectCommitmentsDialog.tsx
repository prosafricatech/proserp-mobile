// Port of the "Committed Cost" dialog of live-repo projectManagement/projects/profile/dashboard/
// ProjectDashboard.jsx (GET /projects/{id}/commitments): what the budget has committed but not
// yet spent, in four sections that open one at a time. Open purchase orders (each opens its GRNs
// report), stock on hand, subcontract work not yet certified and approved unpaid expenses (only
// while process approval is active). Each row is a card, as web lays them out on phones.
import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Chip, Icon, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../../../api/client';
import { projectsApi } from '../../../../../api/modules/projectManagement/projects/services';
import type { ProjectCommitments } from '../../../../../api/modules/projectManagement/types';
import { useAuth } from '../../../../../auth/AuthProvider';
import FullScreenDialog from '../../../../../components/common/FullScreenDialog';
import { dictionary, format } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import ReportNotice from '../../../../pos/reports/shared/ReportNotice';
import PurchaseGrnsReportDialog from '../../../../procurement/purchases/listItem/PurchaseGrnsReportDialog';
import { projectKeys } from '../../../projectQueries';
import { formatCurrency, formatDate, formatQuantity } from './dashboardData';

const t = dictionary.projectManagement.dashboard;

type Section = 'purchase_orders' | 'stock_on_hand' | 'subcontracts' | 'payments';

type PurchaseOrder = NonNullable<ProjectCommitments['purchase_orders']>[number];
type StockOnHand = NonNullable<ProjectCommitments['stock_on_hand']>[number];
type SubcontractWork = NonNullable<ProjectCommitments['subcontracts']>[number];
type UnpaidExpense = NonNullable<ProjectCommitments['payments']>[number];

type Props = {
  projectId: number;
  // The base currency code of the section totals and the stock values.
  currencyCode?: string;
  onClose: () => void;
};

export default function ProjectCommitmentsDialog({ projectId, currencyCode, onClose }: Props) {
  const { authOrganization } = useAuth();
  // Web collapses every section each time the dialog opens.
  const [expanded, setExpanded] = useState<Section | null>(null);
  const [grnsOrder, setGrnsOrder] = useState<{ id: number; orderNo: string } | null>(null);

  // ===== Commitments query (only while the dialog is open, as on web) =====
  const commitmentsQuery = useQuery({
    queryKey: projectKeys.projects.commitments(authOrganization?.organization.id, projectId),
    queryFn: () => projectsApi.commitments(projectId),
  });
  const commitments = commitmentsQuery.data;

  const purchaseOrders = commitments?.purchase_orders ?? [];
  const stockOnHand = commitments?.stock_on_hand ?? [];
  const subcontracts = commitments?.subcontracts ?? [];
  const payments = commitments?.payments ?? [];

  const toggle = (section: Section) =>
    setExpanded((current) => (current === section ? null : section));

  return (
    <>
      <FullScreenDialog
        title={t.committedCost}
        closeLabel={t.close}
        onDismiss={onClose}
        loading={commitmentsQuery.isLoading}
        footer={
          <Button mode="outlined" compact onPress={onClose}>
            {t.close}
          </Button>
        }
      >
        {commitmentsQuery.isError ? (
          // Deliberate deviation: web shows empty sections when the request fails.
          <ReportNotice severity="error" message={getErrorMessage(commitmentsQuery.error)} />
        ) : (
          <>
            <CommitmentSection
              title={t.unreceivedOrderAmounts}
              amount={formatCurrency(commitments?.committed_purchase_orders, currencyCode)}
              expanded={expanded === 'purchase_orders'}
              onToggle={() => toggle('purchase_orders')}
            >
              {purchaseOrders.length === 0 ? (
                <ReportNotice message={t.noOpenPurchaseOrders} />
              ) : (
                purchaseOrders.map((order) => (
                  <PurchaseOrderCard
                    key={order.id}
                    order={order}
                    onOpenGrns={() => setGrnsOrder({ id: order.id, orderNo: order.order_no ?? '' })}
                  />
                ))
              )}
            </CommitmentSection>

            <CommitmentSection
              title={t.stockInHand}
              amount={formatCurrency(commitments?.committed_stock_on_hand, currencyCode)}
              expanded={expanded === 'stock_on_hand'}
              onToggle={() => toggle('stock_on_hand')}
            >
              {stockOnHand.length === 0 ? (
                <ReportNotice message={t.noStockOnHand} />
              ) : (
                stockOnHand.map((stock) => (
                  <StockCard
                    key={stock.category_id ?? 'uncategorized'}
                    stock={stock}
                    currencyCode={currencyCode}
                  />
                ))
              )}
            </CommitmentSection>

            <CommitmentSection
              title={t.subcontractWorkNotCertified}
              amount={formatCurrency(commitments?.committed_subcontracts, currencyCode)}
              expanded={expanded === 'subcontracts'}
              onToggle={() => toggle('subcontracts')}
            >
              {subcontracts.length === 0 ? (
                <ReportNotice message={t.noUncertifiedSubcontractWork} />
              ) : (
                subcontracts.map((work) => (
                  <SubcontractCard
                    key={`${work.project_subcontract_id}-${work.project_task_id}`}
                    work={work}
                  />
                ))
              )}
            </CommitmentSection>

            {commitments?.process_approval_active !== false ? (
              <CommitmentSection
                title={t.unpaidExpenses}
                amount={formatCurrency(commitments?.committed_payments, currencyCode)}
                expanded={expanded === 'payments'}
                onToggle={() => toggle('payments')}
              >
                {payments.length === 0 ? (
                  <ReportNotice message={t.noPendingSupplierPayments} />
                ) : (
                  payments.map((payment) => <PaymentCard key={payment.id} payment={payment} />)
                )}
              </CommitmentSection>
            ) : null}
          </>
        )}
      </FullScreenDialog>

      {/* Web's dashboard GRNs dialog has On-screen and PDF only, no Excel export. */}
      {grnsOrder ? (
        <PurchaseGrnsReportDialog
          order={grnsOrder}
          onDismiss={() => setGrnsOrder(null)}
          showExcel={false}
        />
      ) : null}
    </>
  );
}

// Web Accordion: the section's name and committed amount; one section open at a time.
function CommitmentSection({
  title,
  amount,
  expanded,
  onToggle,
  children,
}: {
  title: string;
  amount: string;
  expanded: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  const { palette } = useAppTheme();

  return (
    <View
      style={[styles.section, { backgroundColor: palette.paper, borderColor: palette.divider }]}
    >
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        style={({ pressed }) => [styles.sectionHeader, pressed ? styles.pressed : null]}
      >
        <View style={styles.flex}>
          <Text style={{ color: palette.textPrimary }}>{title}</Text>
          <Text style={[styles.sectionAmount, { color: palette.textPrimary }]}>{amount}</Text>
        </View>
        <Icon
          source={expanded ? 'chevron-up' : 'chevron-down'}
          size={22}
          color={palette.textSecondary}
        />
      </Pressable>
      {expanded ? <View style={styles.sectionBody}>{children}</View> : null}
    </View>
  );
}

// A caption over a value (web's caption + body2 pair in the phone cards).
function Figure({ label, value, width }: { label: string; value: string; width: `${number}%` }) {
  const { palette } = useAppTheme();

  return (
    <View style={[styles.figure, { width }]}>
      <Text style={[styles.caption, { color: palette.textSecondary }]}>{label}</Text>
      <Text style={{ color: palette.textPrimary }}>{value}</Text>
    </View>
  );
}

function RowCard({ children }: { children: React.ReactNode }) {
  const { palette } = useAppTheme();
  return <View style={[styles.card, { borderColor: palette.divider }]}>{children}</View>;
}

function Divider() {
  const { palette } = useAppTheme();
  return <View style={[styles.divider, { backgroundColor: palette.divider }]} />;
}

function PurchaseOrderCard({
  order,
  onOpenGrns,
}: {
  order: PurchaseOrder;
  onOpenGrns: () => void;
}) {
  const { palette } = useAppTheme();
  const orderDate = formatDate(order.order_date);

  return (
    <RowCard>
      <View style={styles.cardHeader}>
        {/* The order number opens its GRNs report. */}
        <Pressable
          onPress={onOpenGrns}
          accessibilityRole="button"
          accessibilityHint={format(t.viewGrnsReport, { orderNo: order.order_no ?? '' })}
          hitSlop={8}
          style={({ pressed }) => [styles.orderNo, pressed ? styles.pressed : null]}
        >
          <Icon source="eye-outline" size={18} color={palette.textSecondary} />
          <Text style={[styles.subtitle, { color: palette.textPrimary }]}>{order.order_no}</Text>
        </Pressable>
        {order.status ? (
          <Chip compact style={styles.status} textStyle={styles.statusText}>
            {order.status}
          </Chip>
        ) : null}
      </View>
      <Text style={[styles.caption, { color: palette.textSecondary }]}>
        {`${order.stakeholder ?? ''}${orderDate ? ` · ${orderDate}` : ''}`}
      </Text>

      <Divider />

      <View style={styles.figures}>
        <Figure
          width="50%"
          label={t.ordered}
          value={formatCurrency(order.inventory_amount, order.currency)}
        />
        <Figure
          width="50%"
          label={t.received}
          value={formatCurrency(order.received_amount, order.currency)}
        />
        <Figure
          width="50%"
          label={t.paidInAdvance}
          value={formatCurrency(order.paid_amount, order.currency)}
        />
        <Figure
          width="50%"
          label={t.outstanding}
          value={formatCurrency(order.outstanding_amount, order.currency)}
        />
      </View>
    </RowCard>
  );
}

function StockCard({ stock, currencyCode }: { stock: StockOnHand; currencyCode?: string }) {
  const { palette } = useAppTheme();

  return (
    <RowCard>
      <View style={styles.cardHeader}>
        <Text style={[styles.flex, { color: palette.textPrimary }]}>{stock.category}</Text>
        <Text style={{ color: palette.textPrimary }}>
          {formatCurrency(stock.value, currencyCode)}
        </Text>
      </View>
    </RowCard>
  );
}

// Web's phone card shows the not-certified quantity and the value; mobile also shows the
// executed and certified quantities of web's table.
function SubcontractCard({ work }: { work: SubcontractWork }) {
  const { palette } = useAppTheme();

  return (
    <RowCard>
      <Text style={[styles.subtitle, { color: palette.textPrimary }]}>{work.task_name}</Text>
      <Text style={[styles.caption, { color: palette.textSecondary }]}>
        {`${work.subcontract_no ?? ''}${work.subcontractor ? ` · ${work.subcontractor}` : ''}`}
      </Text>

      <Divider />

      <View style={styles.figures}>
        <Figure width="50%" label={t.executedQty} value={formatQuantity(work.executed_quantity)} />
        <Figure
          width="50%"
          label={t.certifiedQty}
          value={formatQuantity(work.certified_quantity)}
        />
        <Figure
          width="50%"
          label={t.uncertifiedQty}
          value={formatQuantity(work.uncertified_quantity)}
        />
        <Figure width="50%" label={t.value} value={formatCurrency(work.amount, work.currency)} />
      </View>
    </RowCard>
  );
}

function PaymentCard({ payment }: { payment: UnpaidExpense }) {
  const { palette } = useAppTheme();
  const dateRequired = formatDate(payment.date_required);

  return (
    <RowCard>
      <Text style={[styles.subtitle, { color: palette.textPrimary }]}>
        {payment.requisition_no}
      </Text>
      <Text style={[styles.caption, { color: palette.textSecondary }]}>{payment.ledger}</Text>
      <Text style={[styles.caption, { color: palette.textSecondary }]}>
        {`${payment.requester ?? ''}${dateRequired ? ` · ${dateRequired}` : ''}`}
      </Text>

      <Divider />

      <View style={styles.figures}>
        <Figure
          width="33.33%"
          label={t.approved}
          value={formatCurrency(payment.amount, payment.currency)}
        />
        <Figure
          width="33.33%"
          label={t.paid}
          value={formatCurrency(payment.paid_amount, payment.currency)}
        />
        <Figure
          width="33.33%"
          label={t.unpaid}
          value={formatCurrency(payment.unpaid_amount, payment.currency)}
        />
      </View>
    </RowCard>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.6 },
  section: { borderWidth: 1, borderRadius: 8, overflow: 'hidden' },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12 },
  sectionAmount: { fontFamily: fonts.semiBold, marginTop: 4 },
  sectionBody: { paddingHorizontal: 12, paddingBottom: 12, gap: 10 },
  card: { borderWidth: 1, borderRadius: 8, padding: 12 },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  orderNo: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 },
  subtitle: { fontFamily: fonts.semiBold },
  caption: { fontSize: 12 },
  status: { flexShrink: 0 },
  statusText: { fontSize: 11 },
  divider: { height: StyleSheet.hairlineWidth, marginVertical: 8 },
  figures: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 8 },
  figure: { paddingRight: 8 },
});
