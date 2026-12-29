import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Icon, Text } from 'react-native-paper';
import { budgetsApi } from '../../../../../api/modules/accounts/budgets/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import FullScreenDialog from '../../../../../components/common/FullScreenDialog';
import { ErrorState } from '../../../../../components/common/ScreenState';
import { dictionary, format } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { formatAmount } from './budgetAmounts';
import { budgetKeys } from './budgetQueries';

const t = dictionary.accountsExtra.budgets;

type Section = 'purchase_orders' | 'stock_on_hand' | 'payments';

type Props = {
  budgetId: number;
  // The expense row whose Committed figure was tapped.
  item: { ledger_id: number; name?: string };
  baseCurrency?: { code: string };
  onClose: () => void;
};

const displayDate = (value?: string | null) => (value ? dayjs(value).format('DD-MM-YYYY') : '');

// Port of the committed dialog in live-repo projectManagement/projects/profile/budgets/
// BudgetsAccordionDetails.jsx (its small-screen card layout): what makes up one expense ledger's
// Committed figure — open purchase orders, stock on hand and, with Process Approval, unpaid
// approved expenses. One section is open at a time, as with web's accordions.
export default function BudgetCommittedDialog({ budgetId, item, baseCurrency, onClose }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const [expandedSection, setExpandedSection] = useState<Section | null>(null);
  const baseCode = baseCurrency?.code;

  const committedQuery = useQuery({
    queryKey: budgetKeys.committedCostItems(
      authOrganization?.organization.id,
      budgetId,
      item.ledger_id
    ),
    queryFn: () => budgetsApi.committedCostItems(budgetId, item.ledger_id),
  });
  const details = committedQuery.data;

  // ---- Pieces ----
  const emptyNote = (message: string) => (
    <View style={[styles.alert, { borderColor: palette.info }]}>
      <Text style={{ color: palette.textPrimary }}>{message}</Text>
    </View>
  );

  const card = (key: string | number, children: React.ReactNode) => (
    <View
      key={key}
      style={[styles.card, { borderColor: palette.divider, backgroundColor: palette.paper }]}
    >
      {children}
    </View>
  );

  const amountRow = (label: string, value: string) => (
    <View style={styles.amountRow}>
      <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
        {label}
      </Text>
      <Text variant="bodyMedium" style={{ color: palette.textPrimary }}>
        {value}
      </Text>
    </View>
  );

  const section = (key: Section, title: string, total: number, content: React.ReactNode) => {
    const expanded = expandedSection === key;
    return (
      <View key={key} style={[styles.section, { borderColor: palette.divider }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          onPress={() => setExpandedSection(expanded ? null : key)}
          style={styles.sectionHead}
        >
          <Text style={[styles.flex, { color: palette.textPrimary }]}>{title}</Text>
          <Text style={[styles.total, { color: palette.textPrimary }]}>
            {formatAmount(total, baseCode)}
          </Text>
          <Icon
            source={expanded ? 'chevron-up' : 'chevron-down'}
            size={22}
            color={palette.textSecondary}
          />
        </Pressable>
        {expanded ? <View style={styles.sectionBody}>{content}</View> : null}
      </View>
    );
  };

  const purchaseOrders = details?.purchase_orders || [];
  const stockOnHand = details?.stock_on_hand || [];
  const payments = details?.payments || [];

  return (
    <FullScreenDialog
      title={format(t.details.committedTitle, { name: item.name ?? '' })}
      closeLabel={t.common.close}
      onDismiss={onClose}
      loading={committedQuery.isPending}
      footer={<Button onPress={onClose}>{t.common.close}</Button>}
    >
      {committedQuery.isError && !details ? (
        <ErrorState error={committedQuery.error} onRetry={() => void committedQuery.refetch()} />
      ) : (
        <>
          {section(
            'purchase_orders',
            t.details.unreceivedOrders,
            details?.committed_purchase_orders || 0,
            <>
              {purchaseOrders.length === 0 ? emptyNote(t.details.noOpenPurchaseOrders) : null}
              {purchaseOrders.map((po) =>
                card(
                  po.order_id,
                  <>
                    <Text style={[styles.strong, { color: palette.textPrimary }]}>
                      {po.order_no}
                    </Text>
                    <Text variant="bodyMedium" style={{ color: palette.textSecondary }}>
                      {po.stakeholder}
                      {po.order_date ? ` · ${displayDate(po.order_date)}` : ''}
                    </Text>
                    {amountRow(
                      t.details.outstanding,
                      formatAmount(po.amount_display, po.currency || baseCode)
                    )}
                  </>
                )
              )}
            </>
          )}

          {section(
            'stock_on_hand',
            t.details.stockInHand,
            details?.committed_stock_on_hand || 0,
            <>
              {stockOnHand.length === 0 ? emptyNote(t.details.noStock) : null}
              {stockOnHand.map((stock) =>
                card(
                  stock.category_id ?? 'uncategorized',
                  <View style={styles.stockRow}>
                    <Text style={[styles.flex, { color: palette.textPrimary }]}>
                      {stock.category}
                    </Text>
                    <Text style={{ color: palette.textPrimary }}>
                      {formatAmount(stock.amount, baseCode)}
                    </Text>
                  </View>
                )
              )}
            </>
          )}

          {details?.process_approval_active !== false
            ? section(
                'payments',
                t.details.unpaidExpenses,
                details?.committed_payments || 0,
                <>
                  {payments.length === 0 ? emptyNote(t.details.noPendingPayments) : null}
                  {payments.map((payment) =>
                    card(
                      payment.requisition_id,
                      <>
                        <Text style={[styles.strong, { color: palette.textPrimary }]}>
                          {payment.requisition_no}
                        </Text>
                        <Text variant="bodyMedium" style={{ color: palette.textSecondary }}>
                          {payment.requester}
                          {payment.date_required ? ` · ${displayDate(payment.date_required)}` : ''}
                        </Text>
                        {amountRow(t.details.unpaid, formatAmount(payment.amount, baseCode))}
                      </>
                    )
                  )}
                </>
              )
            : null}
        </>
      )}
    </FullScreenDialog>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  strong: { fontFamily: fonts.semiBold },
  total: { fontFamily: fonts.semiBold },
  section: { borderWidth: 1, borderRadius: 10, overflow: 'hidden' },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, minHeight: 48 },
  sectionBody: { paddingHorizontal: 12, paddingBottom: 12, gap: 10 },
  card: { borderWidth: 1, borderRadius: 8, padding: 12, gap: 2 },
  amountRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  stockRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  alert: { borderWidth: 1, borderRadius: 10, padding: 12 },
});
