import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Chip, Text } from 'react-native-paper';
import type { PayeTaxBand } from '../../../api/modules/humanResources/payeTaxBands/services';
import { dictionary } from '../../../i18n';
import { fonts, type Palette } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import PayeTaxBandItemActions from './PayeTaxBandItemActions';

const t = dictionary.hr.payeTaxBands.list;
const tips = dictionary.tooltips;

const formatMoney = (value?: number | null) =>
  Number(value || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const formatDate = (value?: string | null) => {
  if (!value) return '-';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '-';
  return parsed.toLocaleDateString();
};

const getBandStatus = (palette: Palette, effectiveFrom?: string, effectiveTo?: string | null) => {
  const now = new Date();
  const fromDate = effectiveFrom ? new Date(effectiveFrom) : null;
  const toDate = effectiveTo ? new Date(effectiveTo) : null;
  if (fromDate && fromDate > now) return { key: 'upcoming' as const, color: palette.info };
  if (toDate && toDate < now) return { key: 'expired' as const, color: palette.textSecondary };
  return { key: 'active' as const, color: palette.success };
};

// Port of live-repo PayeTaxBandsListItem.
export default function PayeTaxBandsListItem({ payeTaxBand }: { payeTaxBand: PayeTaxBand }) {
  const { palette } = useAppTheme();
  const status = getBandStatus(palette, payeTaxBand.effective_from, payeTaxBand.effective_to);

  const stat = (label: string, value: string, tooltip: string) => (
    <View style={styles.stat} accessibilityLabel={`${tooltip}: ${value}`}>
      <Text style={{ color: palette.textPrimary }}>{value}</Text>
      <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
        {label}
      </Text>
    </View>
  );

  return (
    <Card mode="outlined" style={[styles.card, { backgroundColor: palette.paper }]}>
      <Card.Content style={styles.content}>
        <View style={styles.row}>
          <View style={styles.flex} accessibilityLabel={tips.incomeBand}>
            <Text style={[styles.band, { color: palette.textPrimary }]}>
              {formatMoney(payeTaxBand.min_income)}
              {' - '}
              {payeTaxBand.max_income != null ? formatMoney(payeTaxBand.max_income) : t.openEnded}
            </Text>
            <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
              {t.minToMax}
            </Text>
          </View>
          <PayeTaxBandItemActions payeTaxBand={payeTaxBand} />
        </View>
        <View style={styles.row}>
          {/* WEB-QUIRK kept: the rate is stored as a decimal but shown with a % sign. */}
          <Chip
            compact
            mode="outlined"
            accessibilityLabel={tips.rate}
            style={{ borderColor: palette.warning }}
            textStyle={{ color: palette.warning }}
          >
            {`${payeTaxBand.rate}%`}
          </Chip>
          {stat(t.fixedTax, formatMoney(payeTaxBand.fixed_tax), tips.fixedTax)}
          {stat(t.excessOver, formatMoney(payeTaxBand.excess_over), tips.excessOver)}
        </View>
        <View style={styles.row}>
          <View style={styles.flex} accessibilityLabel={tips.effectiveDates}>
            <Text variant="bodyMedium" style={{ color: palette.textPrimary }}>
              {formatDate(payeTaxBand.effective_from)}
            </Text>
            <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
              {t.to.replace('{date}', formatDate(payeTaxBand.effective_to))}
            </Text>
          </View>
          <Chip
            compact
            mode="outlined"
            style={{ borderColor: status.color }}
            textStyle={{ color: status.color }}
          >
            {t.status[status.key]}
          </Chip>
        </View>
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 10, borderRadius: 12 },
  content: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
  flex: { flex: 1 },
  band: { fontFamily: fonts.semiBold, fontSize: 15 },
  stat: { minWidth: 90 },
});
