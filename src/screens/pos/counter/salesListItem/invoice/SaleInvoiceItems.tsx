import React from 'react';
import { StyleSheet, View } from 'react-native';
import { ProgressBar, Text } from 'react-native-paper';
import { dictionary } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { currencyAmount } from './invoiceQueries';
import { Figure, InfoNotice } from './invoiceParts';

const x = dictionary.posExtra.invoices;
const tips = dictionary.tooltips;

// A line to invoice (the instant sale's items, or the items of the chosen delivery notes), or
// a line of the invoice being edited.
export type InvoiceLine = {
  product?: { name: string; vat_exempted?: number | boolean } | null;
  product_name?: string;
  description?: string | null;
  delivery_no?: string;
  measurement_unit?: { symbol?: string } | string | null;
  unit?: string;
  quantity: number;
  rate: number;
};

type Props = {
  isRetrieving: boolean;
  saleItems: InvoiceLine[];
  // The edit form shows rate and amount in the invoice currency and no empty notice.
  currencyCode?: string;
};

// Port of live-repo invoice/SaleInvoiceItems.tsx (and the item rows of SalesInvoiceEditForm):
// one card per line instead of a grid row.
export default function SaleInvoiceItems({ isRetrieving, saleItems, currencyCode }: Props) {
  const { palette } = useAppTheme();

  if (isRetrieving) {
    return <ProgressBar indeterminate color={palette.primary} />;
  }

  if (!saleItems || saleItems.length === 0) {
    return currencyCode ? null : <InfoNotice message={x.invoices.noItems} />;
  }

  return (
    <View style={styles.list}>
      {saleItems.map((item, index) => {
        const name = item.product?.name || item.product_name || '';
        const secondary = [item.delivery_no, item.description].filter(Boolean).join(' · ');
        const unitSymbol =
          typeof item.measurement_unit === 'object' ? item.measurement_unit?.symbol : undefined;
        const amount = (item.rate || 0) * (item.quantity || 0);
        return (
          <View
            key={`${name}-${index}`}
            style={[styles.row, { borderColor: palette.divider, backgroundColor: palette.paper }]}
          >
            <Text
              style={[styles.name, { color: palette.textPrimary }]}
              accessibilityLabel={`${tips.product}: ${name}`}
            >
              {`${index + 1}. ${name}`}
            </Text>
            {secondary ? (
              <Text
                variant="bodySmall"
                style={{ color: palette.textSecondary }}
                accessibilityLabel={`${tips.description}: ${secondary}`}
              >
                {secondary}
              </Text>
            ) : null}
            <View style={styles.figures}>
              <Figure
                label={tips.quantity}
                value={`${unitSymbol || item.unit || ''} ${item.quantity}`}
              />
              <Figure
                label={tips.rate}
                value={
                  currencyCode
                    ? currencyAmount(item.rate, currencyCode)
                    : item.rate?.toLocaleString() || '0'
                }
                align="center"
              />
              <Figure
                label={tips.amount}
                value={
                  currencyCode ? currencyAmount(amount, currencyCode) : amount.toLocaleString()
                }
                align="right"
              />
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 8 },
  row: { borderWidth: 1, borderRadius: 10, padding: 10, gap: 4 },
  name: { fontFamily: fonts.semiBold },
  figures: { flexDirection: 'row', gap: 8, marginTop: 4 },
});
