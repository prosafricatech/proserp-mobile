import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Checkbox, Divider, Switch, Text } from 'react-native-paper';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { chargesVat, twoDecimals, type SaleLine } from './saleFormTypes';

const t = dictionary.pos.forms.counter.saleSummary;

type Props = {
  items: SaleLine[];
  vatPercentage: number | false;
  vatRegistered: boolean;
  majorInfoOnly: boolean;
  currencyCode?: string;
  // Editing a sale that was not instant keeps the Instant Sale switch off.
  instantSaleLocked: boolean;
  showSaleSwitches: boolean;
  checkedForInstantSale: boolean;
  onInstantSaleChange: (checked: boolean) => void;
  checkedForSuggestPrice: boolean;
  onSuggestPriceChange: (checked: boolean) => void;
  onVatChange: (checked: boolean) => void;
};

// Port of live-repo pos/counter/saleForm/ProductsSaleSummary.jsx: total, VAT (with the VAT
// checkbox) and grand total, then the Instant Sale and Suggest Recent Price switches once a
// client is picked. The serial customer display web drives from here (useVFD) is browser-only.
export default function ProductsSaleSummary({
  items,
  vatPercentage,
  vatRegistered,
  majorInfoOnly,
  currencyCode,
  instantSaleLocked,
  showSaleSwitches,
  checkedForInstantSale,
  onInstantSaleChange,
  checkedForSuggestPrice,
  onSuggestPriceChange,
  onVatChange,
}: Props) {
  const { palette } = useAppTheme();

  const totalAmount = items.reduce(
    (total, item) => total + Number(item.rate) * Number(item.quantity),
    0
  );
  const vatableAmount = items
    .filter((item) => chargesVat(item.product))
    .reduce((total, item) => total + Number(item.rate) * Number(item.quantity), 0);
  const vatAmount = (vatableAmount * Number(vatPercentage)) / 100;

  return (
    <Card mode="outlined" style={{ backgroundColor: palette.paper }}>
      <Card.Content style={styles.content}>
        <Text variant="titleMedium" style={[styles.title, { color: palette.textPrimary }]}>
          {t.summary}
        </Text>
        <Divider />

        <SummaryRow label={`${t.total}:`} value={twoDecimals(totalAmount)} />

        {vatRegistered ? (
          <>
            <View style={styles.row}>
              <Checkbox.Item
                label={`${t.vat}:`}
                status={vatPercentage ? 'checked' : 'unchecked'}
                disabled={majorInfoOnly}
                mode="android"
                position="trailing"
                labelVariant="bodySmall"
                labelStyle={[styles.vatLabel, { color: palette.textSecondary }]}
                style={styles.vatItem}
                onPress={() => onVatChange(!vatPercentage)}
              />
              <Text style={[styles.value, { color: palette.textPrimary }]}>
                {twoDecimals(vatAmount)}
              </Text>
            </View>
            {/* WEB-QUIRK: web shows the grand total only for VAT-registered organizations. */}
            <SummaryRow
              label={`${t.grandTotal} (${currencyCode ?? ''}):`}
              value={twoDecimals(totalAmount + vatAmount)}
            />
          </>
        ) : null}

        {showSaleSwitches ? (
          <>
            <Divider />
            <View style={styles.row}>
              <Text variant="bodySmall" style={{ color: palette.textPrimary }}>
                {`${t.instantSale}:`}
              </Text>
              <Switch
                value={checkedForInstantSale}
                disabled={instantSaleLocked}
                accessibilityLabel={t.instantSale}
                onValueChange={onInstantSaleChange}
              />
            </View>
            <Divider />
            <View style={styles.row}>
              <Text variant="bodySmall" style={{ color: palette.textPrimary }}>
                {`${t.suggestRecentPrice}:`}
              </Text>
              <Switch
                value={checkedForSuggestPrice}
                accessibilityLabel={t.suggestRecentPrice}
                onValueChange={onSuggestPriceChange}
              />
            </View>
          </>
        ) : null}
      </Card.Content>
    </Card>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  const { palette } = useAppTheme();
  return (
    <View style={styles.row}>
      <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
        {label}
      </Text>
      <Text style={[styles.value, { color: palette.textPrimary }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: 6 },
  title: { textAlign: 'center', fontFamily: fonts.semiBold },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  vatItem: { paddingHorizontal: 0, paddingVertical: 0 },
  vatLabel: { flexGrow: 0, textAlign: 'left' },
  value: { fontFamily: fonts.semiBold, fontSize: 16 },
});
