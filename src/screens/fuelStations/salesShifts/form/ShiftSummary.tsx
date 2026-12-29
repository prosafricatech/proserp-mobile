// Port of live-repo fuelStation/shifts/SaleShiftForm/ShiftSummary.jsx: the shift as a whole, in
// web's order: overview and balance status, product sales, financial ledgers, payments received
// (when there are any), fuel vouchers, and the cash collection with each cashier's over or short.
// The figures come from shiftMath.shiftSummary; amounts are in the base currency.

import React, { useMemo } from 'react';
import { useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Chip, Text } from 'react-native-paper';
import { useAuth } from '../../../../auth/AuthProvider';
import InlineAlert from '../../../../components/common/InlineAlert';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { useCurrencies } from '../../../masters/currencies/currencyQueries';
import { useFuelLedgerOptions } from '../../shared/fuelReferenceQueries';
import SectionCard from './fields/SectionCard';
import ShiftTable from './fields/ShiftTable';
import { useShiftForm } from './ShiftFormContext';
import { priceOf, shiftSummary } from './shiftMath';
import { INTERNAL_USE_NAME } from './tabs/fuelVouchers/FuelVouchers';

const t = dictionary.fuelStations.shifts;
const s = t.summary;

/** A small outlined chip in a status colour (web's outlined MUI Chips). */
function Badge({ label, color, filled }: { label: string; color: string; filled?: boolean }) {
  const { palette } = useAppTheme();
  return (
    <Chip
      compact
      mode={filled ? 'flat' : 'outlined'}
      style={[
        styles.badge,
        filled
          ? { backgroundColor: color }
          : { borderColor: color, backgroundColor: 'transparent' },
      ]}
      textStyle={[styles.badgeText, { color: filled ? palette.primaryContrast : color }]}
    >
      {label}
    </Chip>
  );
}

/** A label and its figure on one line. */
function Line({
  label,
  value,
  color,
  bold,
  big,
}: {
  label: string;
  value: string;
  color?: string;
  bold?: boolean;
  big?: boolean;
}) {
  const { palette } = useAppTheme();
  return (
    <View style={styles.line}>
      <Text style={[styles.lineLabel, { color: palette.textPrimary }, bold ? styles.bold : null]}>
        {label}
      </Text>
      <Text
        style={[
          { color: color ?? palette.textPrimary },
          bold || big ? styles.bold : null,
          big ? styles.big : null,
        ]}
      >
        {value}
      </Text>
    </View>
  );
}

/** A tinted box with a sub-title (web's Paper blocks inside the cards). */
function Block({
  title,
  tint,
  children,
}: {
  title?: string;
  tint?: string;
  children: React.ReactNode;
}) {
  const { palette } = useAppTheme();
  return (
    <View
      style={[
        styles.block,
        { backgroundColor: palette.background, borderColor: tint ?? palette.divider },
      ]}
    >
      {title ? (
        <Text style={[styles.blockTitle, { color: tint ?? palette.textSecondary }]}>{title}</Text>
      ) : null}
      {children}
    </View>
  );
}

export default function ShiftSummary() {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const { form, station } = useShiftForm();
  const { control } = form;
  const cashiers = useWatch({ control, name: 'cashiers' });
  const productPrices = useWatch({ control, name: 'product_prices' });
  const payments = useWatch({ control, name: 'payments_received' });
  const { ledgers } = useFuelLedgerOptions();
  const currencies = useCurrencies();

  // Web: the base currency of the currencies list (the organization's, until it loads).
  const currencyCode =
    currencies.find((currency) => currency.is_base === 1)?.code ??
    authOrganization?.organization.base_currency?.code;

  const figures = useMemo(
    () =>
      shiftSummary(
        { cashiers: cashiers ?? [], prices: productPrices ?? [], payments: payments ?? [] },
        station,
        ledgers
      ),
    [cashiers, productPrices, payments, station, ledgers]
  );

  const allCashiers = cashiers ?? [];
  const allPayments = payments ?? [];
  const products = station.products ?? [];

  const formatMoney = (amount: number) => {
    if (currencyCode) {
      try {
        return amount.toLocaleString('en-US', { style: 'currency', currency: currencyCode });
      } catch {
        return amount.toLocaleString();
      }
    }
    return amount.toLocaleString();
  };
  const amountsIn = currencyCode ? format(s.amountsIn, { currency: currencyCode }) : undefined;
  const inCode = currencyCode ? `(${currencyCode})` : undefined;
  const withCode = currencyCode ? ` (${currencyCode})` : '';

  const net = figures.netProfitLoss;
  const netColor = net === 0 ? palette.success : net > 0 ? palette.info : palette.error;
  const sign = (value: number) => (value === 0 ? '' : value > 0 ? '+' : '-');
  const statusLabel = (value: number) =>
    value === 0 ? s.balancedCaps : value > 0 ? s.overCaps : s.shortCaps;

  const voucherName = (name: string | null, key: unknown) =>
    name === INTERNAL_USE_NAME
      ? t.hardcoded.calibrationInternalUse
      : name || format(t.hardcoded.voucherKey, { key: String(key) });

  // ---------- Shift overview ----------
  const overview = (
    <SectionCard title={s.shiftOverview}>
      <View style={styles.tiles}>
        {[
          { value: figures.totalCashiers, label: s.cashiers, color: palette.primary },
          { value: figures.totalPumpsAssigned, label: s.pumpsAssigned, color: palette.primary },
          {
            value: figures.totalFuelVoucherItems,
            label: t.tabs.fuelVouchers,
            color: palette.secondary,
          },
          {
            value: figures.totalAdjustmentItems,
            label: t.tabs.adjustments,
            color: palette.warning,
          },
        ].map((tile) => (
          <View key={tile.label} style={[styles.tile, { backgroundColor: palette.background }]}>
            <Text style={[styles.tileValue, { color: tile.color }]}>{tile.value}</Text>
            <Text style={[styles.caption, { color: palette.textSecondary }]}>{tile.label}</Text>
          </View>
        ))}
      </View>
      <Block title={s.shiftBalanceStatus}>
        <View style={styles.line}>
          <View style={styles.status}>
            <View style={[styles.dot, { backgroundColor: netColor }]} />
            <Text style={{ color: palette.textPrimary }}>
              {net === 0
                ? s.perfectlyBalanced
                : net > 0
                  ? format(s.overAmount, { amount: net.toLocaleString() })
                  : format(s.shortAmount, { amount: Math.abs(net).toLocaleString() })}
            </Text>
          </View>
          <Badge label={statusLabel(net)} color={netColor} filled />
        </View>
      </Block>
    </SectionCard>
  );

  // ---------- Product sales summary ----------
  const productSummary = (
    <SectionCard title={s.productSalesSummary} icon="gas-station">
      <ShiftTable
        minWidth={560}
        columns={[
          { label: t.labels.product, flex: 1.6 },
          { label: s.pumpSalesL, align: 'right' },
          { label: s.adjustmentsPlusMinus, align: 'right' },
          { label: s.totalSoldL, align: 'right' },
          { label: format(t.hardcoded.priceColumn, { currency: withCode }), align: 'right' },
          { label: format(t.hardcoded.amountColumn, { currency: withCode }), align: 'right' },
        ]}
        rows={products.map((product) => {
          const pumpQuantity = figures.pumpTotals[product.id] || 0;
          const adjustment = figures.adjustmentTotals[product.id] || 0;
          const total = figures.combinedTotals[product.id] || 0;
          const price = priceOf(productPrices, product.id);
          return [
            <View key="name" style={styles.productCell}>
              <Text style={[styles.cellText, styles.medium, { color: palette.textPrimary }]}>
                {product.name}
              </Text>
              {adjustment !== 0 ? (
                <Badge
                  label={`${adjustment > 0 ? '+' : ''}${adjustment}`}
                  color={adjustment > 0 ? palette.error : palette.success}
                />
              ) : null}
            </View>,
            pumpQuantity.toLocaleString(),
            adjustment > 0 ? `+${adjustment.toLocaleString()}` : adjustment.toLocaleString(),
            <Text
              key="total"
              style={[styles.cellText, styles.bold, { color: palette.textPrimary }]}
            >
              {total.toLocaleString()}
            </Text>,
            price.toLocaleString(),
            <Text
              key="amount"
              style={[styles.cellText, styles.bold, { color: palette.textPrimary }]}
            >
              {(total * price).toLocaleString()}
            </Text>,
          ];
        })}
        total={[
          s.totalCaps,
          figures.pumpTotal.toLocaleString(),
          figures.adjustmentTotal.toLocaleString(),
          figures.combinedTotal.toLocaleString(),
          '-',
          <Text key="amount" style={[styles.cellText, styles.bold, { color: palette.primary }]}>
            {figures.totalProductsAmount.toLocaleString()}
          </Text>,
        ]}
      />
      {Object.keys(figures.adjustmentTotals).length > 0 ? (
        <View style={[styles.note, { backgroundColor: palette.background }]}>
          <Text style={[styles.caption, { color: palette.textPrimary }]}>
            {format(t.hardcoded.adjustmentsGainLoss, {
              gain: figures.adjustmentsByOperator['+'].toLocaleString(),
              loss: figures.adjustmentsByOperator['-'].toLocaleString(),
            })}
          </Text>
        </View>
      ) : null}
    </SectionCard>
  );

  // ---------- Financial ledgers ----------
  const financialLedgers = (
    <SectionCard title={s.financialLedgersSummary} icon="bank-outline" caption={amountsIn}>
      <Block
        title={[s.mainLedgersPerCashier, inCode].filter(Boolean).join(' ')}
        tint={palette.primary}
      >
        {figures.mainLedgers.length === 0 ? (
          <InlineAlert severity="info">{s.noMainLedgers}</InlineAlert>
        ) : (
          <>
            <ShiftTable
              columns={[
                { label: t.messages.cashierDefault },
                { label: s.ledger },
                { label: t.labels.amount, align: 'right' },
              ]}
              rows={figures.mainLedgers.map((line) => [
                line.cashierName,
                line.ledgerName,
                formatMoney(line.amount),
              ])}
            />
            <Line
              label={s.totalMainLedgers}
              value={formatMoney(figures.totalMainLedgerAmount)}
              bold
            />
          </>
        )}
      </Block>

      <Block
        title={[s.otherTransactions, inCode].filter(Boolean).join(' ')}
        tint={palette.secondary}
      >
        {figures.otherLedgers.length === 0 ? (
          <InlineAlert severity="info">{s.noOtherTransactions}</InlineAlert>
        ) : (
          <>
            <ShiftTable
              columns={[
                { label: s.ledger, flex: 2 },
                { label: t.labels.amount, align: 'right' },
              ]}
              rows={figures.otherLedgers.map((line) => [
                line.ledgerName ?? '',
                formatMoney(line.amount),
              ])}
            />
            <Line
              label={s.totalOtherTransactions}
              value={formatMoney(figures.totalOtherLedgerAmount)}
              color={palette.secondary}
              bold
            />
          </>
        )}
      </Block>

      <Block
        title={[s.fuelVouchersSummaryCaps, inCode].filter(Boolean).join(' ')}
        tint={palette.info}
      >
        {figures.voucherGroups.length === 0 ? (
          <InlineAlert severity="info">{s.noFuelVouchers}</InlineAlert>
        ) : (
          <>
            <ShiftTable
              minWidth={480}
              columns={[
                { label: s.stakeholderLedger, flex: 1.6 },
                { label: t.labels.product },
                { label: s.quantityL, align: 'right' },
                { label: s.counts, align: 'center' },
                { label: t.labels.amount, align: 'right' },
              ]}
              rows={figures.voucherGroups.map((group) => [
                voucherName(group.name, group.key),
                group.productName ?? '',
                group.quantity.toLocaleString(),
                <Badge key="count" label={`${group.count}`} color={palette.info} />,
                <Text
                  key="amount"
                  style={[styles.cellText, styles.medium, { color: palette.info }]}
                >
                  {group.amount.toLocaleString()}
                </Text>,
              ])}
            />
            <Line
              label={s.totalQuantity}
              value={format(t.hardcoded.liters, {
                value: figures.totalVoucherQuantity.toLocaleString(),
              })}
            />
            <Line
              label={s.totalVouchersAmount}
              value={figures.totalVoucherAmount.toLocaleString()}
              color={palette.info}
              bold
            />
          </>
        )}
      </Block>

      <Block title={[s.grandTotals, amountsIn].filter(Boolean).join(' ')} tint={palette.primary}>
        <Line label={s.totalMainLedgersLabel} value={formatMoney(figures.totalMainLedgerAmount)} />
        <Line
          label={s.totalOtherLedgers}
          value={formatMoney(figures.totalOtherLedgerAmount)}
          color={palette.secondary}
        />
        <Line
          label={s.totalVouchersLabel}
          value={formatMoney(figures.totalVoucherAmount)}
          color={palette.info}
        />
        <View style={[styles.divider, { backgroundColor: palette.divider }]} />
        <Line
          label={s.totalDistributedCash}
          value={formatMoney(
            figures.totalMainLedgerAmount +
              figures.totalOtherLedgerAmount +
              figures.totalVoucherAmount
          )}
          bold
          big
        />
      </Block>
    </SectionCard>
  );

  // ---------- Payments received (only when there are some) ----------
  const paymentsSummary =
    allPayments.length > 0 ? (
      <SectionCard title={s.paymentsReceivedSummary} icon="credit-card-outline" caption={amountsIn}>
        <Text style={[styles.subtitle, { color: palette.textPrimary }]}>{s.paidTo}</Text>
        <ShiftTable
          columns={[
            { label: s.ledger, flex: 1.6 },
            { label: s.payersCount, align: 'center' },
            { label: t.recon.total, align: 'right', flex: 1.4 },
          ]}
          rows={figures.paidTo.map((line) => [
            line.name,
            <Badge key="payers" label={`${line.payers.size}`} color={palette.textSecondary} />,
            formatMoney(line.total),
          ])}
          total={[s.totalPayments, '', formatMoney(figures.totalPayments)]}
        />
      </SectionCard>
    ) : null;

  // ---------- Fuel vouchers per fuel ----------
  const vouchersSummary = (
    <SectionCard title={s.fuelVouchersSummary} icon="receipt" iconColor={palette.textSecondary}>
      {figures.totalFuelVoucherItems === 0 ? (
        <InlineAlert severity="info">{s.noFuelVouchers}</InlineAlert>
      ) : (
        <>
          <ShiftTable
            minWidth={440}
            columns={[
              { label: t.labels.product, flex: 1.2 },
              { label: s.quantityL, align: 'right' },
              { label: s.priceTzs, align: 'right', flex: 1.3 },
              { label: t.labels.amountTzs, align: 'right', flex: 1.5 },
            ]}
            rows={products.flatMap((product) => {
              const quantity = figures.voucherQuantities[product.id] || 0;
              if (quantity === 0) return [];
              const price = priceOf(productPrices, product.id);
              return [
                [
                  product.name,
                  quantity.toLocaleString(),
                  formatMoney(price),
                  formatMoney(quantity * price),
                ],
              ];
            })}
            total={[
              s.totalVouchersCaps,
              figures.voucherQuantityTotal.toLocaleString(),
              '-',
              formatMoney(figures.totalVouchersAmount),
            ]}
          />
          <View style={styles.status}>
            <Badge
              label={format(s.vouchersCount, { count: figures.totalFuelVoucherItems })}
              color={palette.textSecondary}
            />
            <Text style={[styles.caption, { color: palette.textSecondary }]}>
              {format(
                allCashiers.length === 1 ? t.hardcoded.acrossCashier : t.hardcoded.acrossCashiers,
                {
                  count: allCashiers.length,
                }
              )}
            </Text>
          </View>
        </>
      )}
    </SectionCard>
  );

  // ---------- Cash collection, over and short ----------
  const profitLoss = (
    <SectionCard
      title={s.cashCollectionOverShort}
      icon={net < 0 ? 'trending-down' : 'trending-up'}
      iconColor={net === 0 ? palette.success : net > 0 ? palette.info : palette.error}
      caption={amountsIn}
    >
      {figures.cashierResults.length > 0 ? (
        <Block title={s.perCashierBreakdown}>
          <ShiftTable
            minWidth={540}
            columns={[
              { label: t.messages.cashierDefault, flex: 1.3 },
              { label: t.recon.expectedCash, align: 'right', flex: 1.3 },
              { label: s.collectedCash, align: 'right', flex: 1.3 },
              { label: s.overShort, align: 'right', flex: 1.3 },
              { label: s.status, align: 'center' },
            ]}
            rows={figures.cashierResults.map((cashier) => {
              const color =
                cashier.profitLoss === 0
                  ? palette.success
                  : cashier.profitLoss > 0
                    ? palette.info
                    : palette.error;
              const chipColor = cashier.isBalanced
                ? palette.success
                : cashier.profitLoss > 0
                  ? palette.info
                  : palette.error;
              return [
                <Text
                  key="name"
                  style={[styles.cellText, styles.medium, { color: palette.textPrimary }]}
                >
                  {cashier.name}
                </Text>,
                formatMoney(cashier.expectedCash),
                <Text key="collected" style={[styles.cellText, { color: palette.info }]}>
                  {formatMoney(cashier.collectedAmount)}
                </Text>,
                <Text key="overShort" style={[styles.cellText, styles.bold, { color }]}>
                  {`${sign(cashier.profitLoss)}${formatMoney(Math.abs(cashier.profitLoss))}`}
                </Text>,
                <Badge
                  key="status"
                  label={
                    cashier.isBalanced
                      ? s.balancedCaps
                      : cashier.profitLoss > 0
                        ? s.overCaps
                        : s.shortCaps
                  }
                  color={chipColor}
                />,
              ];
            })}
          />
        </Block>
      ) : null}

      <Block title={s.paymentsReceivedDuringShift} tint={palette.info}>
        <Line
          label={s.totalPaymentsCollected}
          value={formatMoney(figures.totalPayments)}
          color={palette.info}
          bold
        />
      </Block>

      <Block title={s.cashFlowComparison}>
        <Line
          label={format(t.hardcoded.expectedCashLabel, { currency: withCode })}
          value={formatMoney(figures.totalExpectedCash)}
          color={palette.primary}
        />
        <Line
          label={format(t.hardcoded.actualCollectedLabel, { currency: withCode })}
          value={formatMoney(figures.totalCollectedAmount)}
          color={palette.info}
          big
        />
        <View style={[styles.divider, { backgroundColor: palette.divider }]} />
        <Line
          label={format(t.hardcoded.differenceLabel, { currency: withCode })}
          value={`${sign(net)}${formatMoney(Math.abs(net))}`}
          color={netColor}
          bold
          big
        />
      </Block>

      <Block title={s.overShortBreakdown}>
        <View style={styles.tiles}>
          <View style={[styles.tile, { backgroundColor: palette.paper }]}>
            <Text style={[styles.tileValue, { color: palette.success }]}>
              {formatMoney(figures.totalProfit)}
            </Text>
            <Text style={[styles.caption, { color: palette.textSecondary }]}>{s.totalOver}</Text>
          </View>
          <View style={[styles.tile, { backgroundColor: palette.paper }]}>
            <Text style={[styles.tileValue, { color: palette.error }]}>
              {formatMoney(figures.totalLoss)}
            </Text>
            <Text style={[styles.caption, { color: palette.textSecondary }]}>{s.totalShort}</Text>
          </View>
        </View>
        <View style={[styles.netResult, { borderColor: netColor, backgroundColor: palette.paper }]}>
          <Text style={[styles.blockTitle, { color: palette.textSecondary }]}>{s.netResult}</Text>
          <Text style={[styles.netValue, { color: netColor }]}>
            {`${sign(net)}${formatMoney(Math.abs(net))}`}
          </Text>
          <Text style={[styles.caption, { color: palette.textSecondary }]}>
            {net === 0 ? s.balanced : net > 0 ? s.overallOver : s.overallShort}
          </Text>
        </View>
      </Block>
    </SectionCard>
  );

  return (
    <View style={styles.container}>
      {overview}
      {productSummary}
      {financialLedgers}
      {paymentsSummary}
      {vouchersSummary}
      {profitLoss}
      {allCashiers.length === 0 ? (
        <InlineAlert severity="info">{s.noCashiersAdded}</InlineAlert>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: {
    flexGrow: 1,
    flexBasis: '45%',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
  },
  tileValue: { fontFamily: fonts.bold, fontSize: 22 },
  caption: { fontSize: 12 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  badge: { alignSelf: 'flex-start' },
  badgeText: { fontSize: 11, marginVertical: 0, marginHorizontal: 6 },
  block: { borderRadius: 8, borderLeftWidth: 3, padding: 10, gap: 6 },
  blockTitle: { fontFamily: fonts.semiBold, fontSize: 12 },
  line: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  lineLabel: { flexShrink: 1 },
  bold: { fontFamily: fonts.bold },
  medium: { fontFamily: fonts.medium },
  big: { fontSize: 17 },
  subtitle: { fontFamily: fonts.semiBold },
  productCell: { gap: 4, alignItems: 'flex-start' },
  cellText: { fontSize: 13 },
  note: { borderRadius: 6, padding: 8 },
  divider: { height: StyleSheet.hairlineWidth, marginVertical: 4 },
  netResult: { borderWidth: 1, borderRadius: 8, padding: 12, alignItems: 'center', gap: 4 },
  netValue: { fontFamily: fonts.bold, fontSize: 26 },
});
