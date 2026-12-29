import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Badge, Chip, Icon, Text } from 'react-native-paper';
import type { SalesOrder } from '../../../../api/modules/pos/sales/types';
import { dictionary, format } from '../../../../i18n';
import { fonts, type Palette } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { currency, readableDate } from '../../../dashboard/format';
import { saleStatusLabel } from '../CounterSalesStatusSelector';
import CounterSalesListItemAction from './CounterSalesListItemAction';
import SalesListItemTabs, { type SaleTabKey } from './SalesListItemTabs';

const t = dictionary.posExtra.counter.listItem;
const tips = dictionary.tooltips;

// Web getStatusColor().
const statusColor = (status: string, palette: Palette) => {
  switch (status) {
    case 'Complete':
    case 'Fulfilled':
      return palette.success;
    case 'Partially Fulfilled':
      return palette.info;
    case 'Over Fulfilled':
      return palette.warning;
    default:
      return palette.primary;
  }
};

type Props = {
  sale: SalesOrder;
  onNotice: (message: string) => void;
};

// Port of live-repo pos/counter/salesListItem/CounterSalesListItem.tsx: the accordion row
// becomes an expandable card; tooltips become accessibility labels.
export default function CounterSalesListItem({ sale, onNotice }: Props) {
  const { palette } = useAppTheme();
  const [expanded, setExpanded] = useState(false);
  // Web keeps the selected tab in the row, so it survives collapsing and expanding.
  const [activeTab, setActiveTab] = useState<SaleTabKey | null>(null);

  const totalAmount = currency(sale.amount + sale.vat_amount, sale.currency?.code ?? '');
  const booking = sale.asset_booking;
  // On web this is the booking's hover tooltip; a phone has no hover, so it is shown inline.
  const bookingLabel = booking
    ? format(t.booking, {
        code: booking.code,
        asset: `${booking.asset_detail?.code ?? ''}${
          booking.asset_detail?.product_item?.identification
            ? ` (${booking.asset_detail.product_item.identification})`
            : ''
        }`,
      })
    : '';
  const color = statusColor(sale.status, palette);
  const attachments = sale.attachments_count ?? 0;

  return (
    <View style={[styles.card, { backgroundColor: palette.paper, borderColor: palette.divider }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={format(t.showDetails, { saleNo: sale.saleNo })}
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
            <View style={styles.grow}>
              <Text
                style={[styles.saleNo, { color: palette.textPrimary }]}
                accessibilityLabel={`${tips.saleNo}: ${sale.saleNo}`}
              >
                {sale.saleNo}
              </Text>
              <Text
                variant="bodySmall"
                style={{ color: palette.textSecondary }}
                accessibilityLabel={`${tips.saleDate}: ${readableDate(sale.transaction_date)}`}
              >
                {readableDate(sale.transaction_date)}
              </Text>
            </View>
            {attachments > 0 ? (
              <View accessibilityLabel={`${tips.attachmentsCount}: ${attachments}`}>
                <Icon source="paperclip" size={18} color={palette.textSecondary} />
                <Badge size={16} style={[styles.badge, { backgroundColor: palette.info }]}>
                  {attachments}
                </Badge>
              </View>
            ) : null}
          </View>

          <Text
            style={[styles.customer, { color: palette.textPrimary }]}
            accessibilityLabel={`${tips.customer}: ${sale.stakeholder?.name ?? ''}`}
          >
            {sale.stakeholder?.name}
          </Text>
          {sale.debit_ledger && sale.payment_method === 'Instant' ? (
            <Chip
              compact
              style={styles.chip}
              textStyle={styles.chipText}
              accessibilityLabel={`${tips.instantlyPaidTo}: ${sale.debit_ledger.name}`}
            >
              {sale.debit_ledger.name}
            </Chip>
          ) : null}
          {booking ? (
            <View>
              <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                {bookingLabel}
              </Text>
              <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                {readableDate(booking.start_at)} — {readableDate(booking.end_at)}
              </Text>
            </View>
          ) : null}

          {sale.reference ? (
            <Text
              style={{ color: palette.textPrimary }}
              accessibilityLabel={`${tips.reference}: ${sale.reference}`}
            >
              {sale.reference}
            </Text>
          ) : null}
          {sale.remarks ? (
            <Text
              variant="bodySmall"
              style={{ color: palette.textSecondary }}
              accessibilityLabel={`${tips.remarks}: ${sale.remarks}`}
            >
              {sale.remarks}
            </Text>
          ) : null}

          <View style={styles.row}>
            <View style={styles.status}>
              <Chip
                compact
                style={[styles.chip, { backgroundColor: color }]}
                textStyle={[styles.chipText, { color: palette.primaryContrast }]}
                accessibilityLabel={`${tips.status}: ${saleStatusLabel(sale.status)}`}
              >
                {saleStatusLabel(sale.status)}
              </Chip>
              {sale.is_fully_paid ? (
                <View accessibilityLabel={tips.fullyPaid}>
                  <Icon source="check-decagram" size={20} color={palette.success} />
                </View>
              ) : null}
            </View>
            <Text
              style={[styles.amount, { color: palette.textPrimary }]}
              accessibilityLabel={`${tips.amount}: ${totalAmount}`}
            >
              {totalAmount}
            </Text>
          </View>
        </View>
      </Pressable>

      {expanded ? (
        <View style={[styles.details, { borderColor: palette.divider }]}>
          <CounterSalesListItemAction sale={sale} onNotice={onNotice} />
          {!sale.is_instant_sale || !!sale.is_invoiceable || !!sale.is_invoiced ? (
            <SalesListItemTabs
              sale={sale}
              expanded={expanded}
              activeTab={activeTab}
              onTabChange={setActiveTab}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, marginBottom: 10, overflow: 'hidden' },
  summary: { flexDirection: 'row', gap: 10, padding: 12, alignItems: 'flex-start' },
  summaryBody: { flex: 1, gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  grow: { flex: 1 },
  saleNo: { fontFamily: fonts.semiBold, fontSize: 15 },
  customer: { fontFamily: fonts.medium },
  status: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  chip: { alignSelf: 'flex-start' },
  chipText: { fontSize: 12 },
  amount: { fontFamily: fonts.semiBold, fontSize: 15 },
  badge: { position: 'absolute', top: -8, right: -10 },
  details: { borderTopWidth: 1, padding: 12, gap: 10 },
});
