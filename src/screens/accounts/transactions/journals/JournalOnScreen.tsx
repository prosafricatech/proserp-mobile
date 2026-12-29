import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Divider, Text } from 'react-native-paper';
import type { Organization } from '../../../../auth/types';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate, twoDecimals } from '../../../dashboard/format';
import RecurringTag, { RECURRING_SOURCE } from '../../recurringTransactions/RecurringTag';
import type { JournalDetails } from './journalQueries';

const t = dictionary.accountsExtra.journalsRecurring.journalDocument;

// Web TOTAL: toLocaleString('en-US', { style: 'currency', currency, 2 decimals }).
const currencyTotal = (value: number, code: string) => {
  try {
    return value.toLocaleString('en-US', {
      style: 'currency',
      currency: code,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  } catch {
    return `${code} ${twoDecimals(value)}`;
  }
};

type Props = {
  journal: JournalDetails;
  organization: Organization;
};

// Port of live-repo accounts/transactions/journals/JournalOnScreen.tsx. Its lines table becomes
// one card per line; every column is kept.
export default function JournalOnScreen({ journal, organization }: Props) {
  const { palette, isDark } = useAppTheme();
  const currencyCode = journal.currency?.code ?? '';
  const baseCurrencyCode = organization.base_currency?.code || 'BASE';
  const mainColor = organization.settings?.main_color || '#2113AD';
  const headerColor = isDark ? '#29f096' : mainColor;
  const contrastText = organization.settings?.contrast_text || '#FFFFFF';
  const items = journal.items ?? [];

  const totalAmount = items.reduce((total, item) => total + Number(item.amount || 0), 0);
  const showExchangeRate = !!journal.exchange_rate && journal.exchange_rate !== 1;

  const meta = (label: string, value: string) => (
    <View key={label} style={styles.meta}>
      <Text style={[styles.metaLabel, { color: headerColor }]}>{label}</Text>
      <Text style={{ color: palette.textPrimary }}>{value}</Text>
    </View>
  );

  const line = (label: string, value: string | undefined, mono = false) => (
    <View key={label} style={styles.line}>
      <Text style={[styles.lineLabel, { color: palette.textSecondary }]}>{label}</Text>
      <Text style={[styles.flex, mono ? styles.mono : null, { color: palette.textPrimary }]}>
        {value ?? ''}
      </Text>
    </View>
  );

  return (
    <View style={styles.wrap}>
      {/* Header */}
      <View style={styles.center}>
        <Text style={[styles.title, { color: headerColor }]}>{t.title}</Text>
        <View style={styles.numberRow}>
          <Text style={[styles.number, { color: palette.textPrimary }]}>{journal.voucherNo}</Text>
          {journal.system_source === RECURRING_SOURCE ? <RecurringTag /> : null}
        </View>
        {journal.reference ? (
          <Text style={{ color: palette.textPrimary }}>
            {format(t.reference, { reference: journal.reference })}
          </Text>
        ) : null}
      </View>

      {/* Web <Alert severity="error" variant="filled"> */}
      {journal.cancelled_at ? (
        <View
          accessibilityRole="alert"
          style={[styles.cancelled, { backgroundColor: palette.error }]}
        >
          <Text style={styles.cancelledTitle}>
            {format(t.cancelledOn, { date: readableDate(journal.cancelled_at, true) })}
          </Text>
          {journal.cancel_reason ? (
            <Text style={styles.cancelledText}>
              {format(t.reason, { reason: journal.cancel_reason })}
            </Text>
          ) : null}
        </View>
      ) : null}

      {/* Metadata */}
      <View style={styles.metaGrid}>
        {meta(t.journalDate, readableDate(journal.transaction_date))}
        {journal.cost_centers?.length
          ? meta(t.costCenter, journal.cost_centers.map((costCenter) => costCenter.name).join(', '))
          : null}
        {meta(t.transactionCurrency, `${journal.currency?.name ?? ''} (${currencyCode})`)}
        {showExchangeRate
          ? meta(
              t.exchangeRate,
              format(t.exchangeRateValue, {
                currency: currencyCode,
                rate: twoDecimals(Number(journal.exchange_rate)),
                base: baseCurrencyCode,
              })
            )
          : null}
      </View>

      {/* Lines (web table rows) */}
      <View style={[styles.table, { borderColor: palette.divider }]}>
        <View style={[styles.tableHead, { backgroundColor: mainColor }]}>
          <Text style={[styles.headText, { color: contrastText }]}>
            {`${t.serialNumber} · ${t.description}`}
          </Text>
        </View>
        {items.map((item, index) => (
          <View
            key={index}
            style={[
              styles.item,
              { backgroundColor: index % 2 === 0 ? palette.paper : palette.background },
            ]}
          >
            <View style={styles.itemHead}>
              <Text style={[styles.serial, { color: palette.textPrimary }]}>{index + 1}</Text>
              <View style={styles.flex}>
                <Text style={[styles.medium, { color: palette.textPrimary }]}>
                  {item.description}
                </Text>
                {item.relatableNo ? (
                  <Text style={[styles.small, { color: palette.textSecondary }]}>
                    {item.relatableNo}
                  </Text>
                ) : null}
              </View>
            </View>
            <Divider style={styles.itemDivider} />
            {line(t.creditAccount, item.creditLedgerName)}
            {line(t.debitAccount, item.debitLedgerName)}
            {line(
              format(t.amount, { currency: currencyCode }),
              item.amount == null ? '' : twoDecimals(Number(item.amount)),
              true
            )}
          </View>
        ))}
      </View>

      {/* Total */}
      <View style={styles.totalRow}>
        <Text style={[styles.total, styles.flex, { color: headerColor }]}>{t.total}</Text>
        <Text style={[styles.total, styles.mono, { color: headerColor }]}>
          {currencyTotal(totalAmount, currencyCode)}
        </Text>
      </View>

      {/* Narration and author */}
      <View style={styles.footer}>
        <View style={styles.footerBlock}>
          <Text style={[styles.metaLabel, { color: headerColor }]}>{t.narration}</Text>
          <Text style={{ color: palette.textPrimary }}>{journal.narration}</Text>
        </View>
        <View style={styles.footerBlock}>
          <Text style={[styles.metaLabel, { color: headerColor }]}>{t.postedBy}</Text>
          <Text style={{ color: palette.textPrimary }}>{journal.creator?.name}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 16 },
  flex: { flex: 1 },
  center: { alignItems: 'center', gap: 4 },
  title: { fontFamily: fonts.bold, fontSize: 22, textAlign: 'center' },
  numberRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  number: { fontFamily: fonts.bold, fontSize: 17 },
  cancelled: { borderRadius: 8, padding: 12, gap: 4 },
  cancelledTitle: { color: '#FFFFFF', fontFamily: fonts.bold, fontSize: 15 },
  cancelledText: { color: '#FFFFFF' },
  metaGrid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  meta: { flexBasis: '50%', paddingRight: 8, gap: 2 },
  metaLabel: { fontFamily: fonts.bold, fontSize: 13 },
  table: { borderWidth: 1, borderRadius: 8, overflow: 'hidden' },
  tableHead: { paddingHorizontal: 12, paddingVertical: 8 },
  headText: { fontFamily: fonts.semiBold, fontSize: 14 },
  item: { padding: 12, gap: 4 },
  itemHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  serial: { minWidth: 18, fontFamily: fonts.medium },
  medium: { fontFamily: fonts.medium },
  small: { fontSize: 12 },
  itemDivider: { marginVertical: 6 },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  lineLabel: { width: 120 },
  mono: { fontVariant: ['tabular-nums'], textAlign: 'right' },
  totalRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  total: { fontFamily: fonts.bold, fontSize: 16 },
  footer: { gap: 12 },
  footerBlock: { gap: 2 },
});
