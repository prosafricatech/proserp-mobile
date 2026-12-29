import React, { useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { Chip, Divider, Text } from 'react-native-paper';
import type { PurchaseOrder } from '../../../api/modules/procurement/purchaseOrders/services';
import type { Organization } from '../../../auth/types';
import { useAuth } from '../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary, format } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { readableDate } from '../../dashboard/format';
import PurchaseOrderAttachmentSections from './listItem/PurchaseOrderAttachmentSections';

const t = dictionary.procurementExtra.purchases.preview;
const tips = dictionary.tooltips;

const formatNumber = (value: number) =>
  value.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 });

type Props = {
  order: PurchaseOrder;
  organization: Organization;
  // Scrolls the dialog to a y offset of this preview (the attachments chip).
  onJumpTo?: (y: number) => void;
};

// Port of live-repo procurement/purchases/PurchaseOrderOnScreenPreview.jsx; the items and
// closures tables become one card per row.
export default function PurchaseOrderOnScreenPreview({ order, organization, onJumpTo }: Props) {
  const { palette, isDark } = useAppTheme();
  const { checkOrganizationPermission } = useAuth();
  const rootY = useRef(0);
  const attachmentsY = useRef(0);

  const totalAttachmentsCount =
    (order.attachments_count || 0) + (order.requisition_attachments_count || 0);
  const currencyCode = order.currency?.code || order.currency?.name || t.notAvailable;
  const headerColor = isDark ? '#29f096' : organization.settings?.main_color || '#2113AD';
  const withPrices = checkOrganizationPermission([
    PERMISSIONS.ACCOUNTS_REPORTS,
    PERMISSIONS.PURCHASES_CREATE,
    PERMISSIONS.APPROVED_REQUISITIONS_PURCHASE,
  ]);

  const items = order.purchase_order_items;
  const vatAmount = items.reduce(
    (total, item) => total + item.rate * item.quantity * item.vat_percentage * 0.01,
    0
  );
  const productsTotal = items.reduce(
    (total, item) => total + Number(item.rate || 0) * Number(item.quantity || 0),
    0
  );
  const additionalCosts = order.additional_costs || [];
  const totalAdditionalCosts = additionalCosts.reduce(
    (total, cost) => total + Number(cost?.amount || 0),
    0
  );
  const grandTotal = productsTotal + vatAmount + totalAdditionalCosts;

  // Web formats with the order currency's code; an unknown code falls back to "CODE 0.00".
  const formatCurrency = (amount: number) => {
    try {
      return amount.toLocaleString('en-US', {
        style: 'currency',
        currency: currencyCode,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
    } catch {
      return `${currencyCode} ${formatNumber(amount)}`;
    }
  };

  // ---------- building blocks ----------
  const meta = (label: string, value?: string | number | null) => (
    <View key={label} style={styles.meta}>
      <Text style={[styles.metaLabel, { color: headerColor }]}>{label}</Text>
      <Text style={{ color: palette.textPrimary }}>{value ?? ''}</Text>
    </View>
  );
  const sectionTitle = (title: string) => (
    <Text style={[styles.sectionTitle, { color: headerColor }]}>{title}</Text>
  );
  const box = [styles.box, { borderColor: palette.divider, backgroundColor: palette.background }];
  const detail = (label: string, value?: string | null) => (
    <View key={label} style={styles.detail}>
      <Text style={[styles.medium, { color: palette.textPrimary }]}>{label}</Text>
      <Text style={{ color: palette.textSecondary }}>{value ?? ''}</Text>
    </View>
  );
  const amountRow = (label: React.ReactNode, value: string, key: string, total = false) => (
    <View key={key} style={styles.amountRow}>
      <View style={styles.flex}>
        {typeof label === 'string' ? (
          <Text
            style={[
              total ? styles.total : styles.medium,
              { color: total ? headerColor : palette.textPrimary },
            ]}
          >
            {label}
          </Text>
        ) : (
          label
        )}
      </View>
      <Text
        style={[
          styles.mono,
          total ? styles.total : styles.medium,
          { color: total ? headerColor : palette.textPrimary },
        ]}
      >
        {value}
      </Text>
    </View>
  );
  const lineValue = (label: string, value: string) => (
    <View key={label} style={styles.amountRow}>
      <Text style={[styles.flex, { color: palette.textSecondary }]}>{label}</Text>
      <Text style={[styles.mono, { color: palette.textPrimary }]}>{value}</Text>
    </View>
  );

  return (
    <View style={styles.wrap} onLayout={(event) => (rootY.current = event.nativeEvent.layout.y)}>
      {/* Header Section */}
      <View style={styles.center}>
        <Text style={[styles.title, { color: headerColor }]}>{t.title}</Text>
        <Text style={[styles.number, { color: palette.textPrimary }]}>{order.orderNo}</Text>
        {totalAttachmentsCount > 0 ? (
          <Chip
            compact
            mode="outlined"
            icon="paperclip"
            textStyle={{ color: palette.info }}
            style={[styles.chip, { borderColor: palette.info }]}
            accessibilityHint={tips.jumpToAttachments}
            onPress={() => onJumpTo?.(rootY.current + attachmentsY.current)}
          >
            {format(t.attachmentsCount, { count: totalAttachmentsCount })}
          </Chip>
        ) : null}
      </View>

      {/* Order Information */}
      <View style={styles.metaGrid}>
        {meta(t.orderDate, readableDate(order.order_date))}
        {order.date_required ? meta(t.dateRequired, readableDate(order.date_required)) : null}
        {/* WEB-QUIRK: shown whenever the order has a cost center list, even an empty one. */}
        {order.cost_centers
          ? meta(t.purchaseFor, order.cost_centers.map((costCenter) => costCenter.name).join(', '))
          : null}
        {meta(t.createdBy, order.creator?.name)}
        {order.reference || order.requisitionNo
          ? meta(t.reference, order.reference || order.requisitionNo)
          : null}
        {meta(t.currency, currencyCode)}
        {Number(order.currency_id) > 1 ? meta(t.exchangeRate, order.exchange_rate) : null}
      </View>

      {/* Supplier Information */}
      <View style={box}>
        <Text style={[styles.sectionTitle, { color: headerColor }]}>{t.supplier}</Text>
        <Divider />
        <Text style={[styles.medium, styles.centerText, { color: palette.textPrimary }]}>
          {order.stakeholder?.name}
        </Text>
        {order.stakeholder?.address ? (
          <Text style={[styles.centerText, { color: palette.textSecondary }]}>
            {order.stakeholder.address}
          </Text>
        ) : null}
        <View style={styles.details}>
          {order.stakeholder_id === null ? detail(t.paidFrom, order.paid_from?.name) : null}
          {order.stakeholder?.tin ? detail(t.tin, order.stakeholder.tin) : null}
          {order.stakeholder?.vrn ? detail(t.vrn, order.stakeholder.vrn) : null}
          {order.stakeholder?.phone ? detail(t.phone, order.stakeholder.phone) : null}
          {order.stakeholder?.email ? detail(t.email, order.stakeholder.email) : null}
        </View>
      </View>

      {/* Items Section */}
      {sectionTitle(t.orderItems)}
      <View style={box}>
        {items.map((orderItem, index) => (
          <View key={orderItem.id ?? index} style={styles.item}>
            {index > 0 ? <Divider style={styles.itemDivider} /> : null}
            <Text style={[styles.bold, { color: palette.textPrimary }]}>
              {`${index + 1}. ${orderItem.product?.name ?? ''}`}
            </Text>
            {lineValue(t.unit, orderItem.measurement_unit?.symbol ?? '')}
            {lineValue(t.quantity, orderItem.quantity.toLocaleString())}
            {withPrices ? (
              <>
                {lineValue(vatAmount > 0 ? t.priceExcl : t.price, formatNumber(orderItem.rate))}
                {vatAmount > 0
                  ? lineValue(t.vat, formatNumber(orderItem.rate * orderItem.vat_percentage * 0.01))
                  : null}
                {lineValue(
                  vatAmount > 0 ? t.amountIncl : t.amount,
                  formatNumber(
                    orderItem.rate * orderItem.quantity * (1 + orderItem.vat_percentage * 0.01)
                  )
                )}
              </>
            ) : null}
          </View>
        ))}
      </View>

      {/* Totals Section */}
      {withPrices ? (
        <View style={box}>
          {amountRow(t.productTotal, formatCurrency(productsTotal), 'productTotal')}
          {additionalCosts.map((cost, index) => {
            const costLabel =
              cost.credit_ledger_name ||
              cost.ledger?.name ||
              cost.name ||
              format(t.additionalCost, { index: index + 1 });
            const costCurrency = cost.currency?.code || cost.currency_name || currencyCode || '';
            return amountRow(
              <Text style={[styles.medium, { color: palette.textPrimary }]}>
                {costLabel}
                {cost.vat_exempted ? (
                  <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                    {` ${t.vatExempt}`}
                  </Text>
                ) : null}
              </Text>,
              `${costCurrency} ${Number(cost.amount || 0).toLocaleString('en-US', {
                maximumFractionDigits: 2,
              })}`.trim(),
              String(cost.id || cost.requisition_additional_cost_id || index)
            );
          })}
          {vatAmount > 0 || totalAdditionalCosts > 0 ? (
            <>
              {vatAmount > 0 ? amountRow(t.vat, formatCurrency(vatAmount), 'vat') : null}
              {amountRow(t.grandTotal, formatCurrency(grandTotal), 'grandTotal', true)}
            </>
          ) : (
            amountRow(t.total, formatCurrency(productsTotal), 'total', true)
          )}
        </View>
      ) : null}

      {/* Payment terms and remarks */}
      {order.terms_of_payment || order.remarks ? (
        <View style={styles.metaGrid}>
          {order.terms_of_payment ? meta(t.paymentTerms, order.terms_of_payment) : null}
          {order.remarks ? meta(t.remarks, order.remarks) : null}
        </View>
      ) : null}

      {/* Closures */}
      {order.closures && order.closures.length > 0 ? (
        <>
          {sectionTitle(t.closingDetails)}
          <View style={box}>
            {order.closures.map((closure, index) => (
              <View key={closure.id} style={styles.item}>
                {index > 0 ? <Divider style={styles.itemDivider} /> : null}
                <Text style={[styles.bold, { color: palette.textPrimary }]}>{`${index + 1}.`}</Text>
                {lineValue(t.date, readableDate(closure.datetime_closed, true))}
                {lineValue(t.doneBy, closure.creator?.name ?? '')}
                {lineValue(t.remarks, closure.closing_remarks ?? '-')}
              </View>
            ))}
          </View>
        </>
      ) : null}

      {/* Attachments */}
      <View
        style={styles.attachments}
        onLayout={(event) => (attachmentsY.current = event.nativeEvent.layout.y)}
      >
        {sectionTitle(t.attachments)}
        <PurchaseOrderAttachmentSections order={order} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  flex: { flex: 1 },
  center: { alignItems: 'center', gap: 4 },
  centerText: { textAlign: 'center' },
  title: { fontFamily: fonts.bold, fontSize: 22, textAlign: 'center' },
  number: { fontFamily: fonts.bold, fontSize: 17 },
  chip: { marginTop: 4 },
  metaGrid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  meta: { flexBasis: '50%', paddingRight: 8, gap: 2 },
  metaLabel: { fontFamily: fonts.semiBold, fontSize: 13 },
  sectionTitle: { fontFamily: fonts.semiBold, fontSize: 17, textAlign: 'center', marginTop: 4 },
  box: { borderWidth: 1, borderRadius: 8, padding: 12, gap: 6 },
  details: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 16 },
  detail: { flexDirection: 'row', gap: 6 },
  item: { gap: 4 },
  itemDivider: { marginVertical: 6 },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  attachments: { gap: 12 },
  bold: { fontFamily: fonts.bold },
  medium: { fontFamily: fonts.medium },
  mono: { fontVariant: ['tabular-nums'] },
  total: { fontFamily: fonts.bold, fontSize: 16 },
});
