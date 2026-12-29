import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Divider, Switch, Text } from 'react-native-paper';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { twoDecimals } from './purchaseOrderFormTypes';

const t = dictionary.procurement.forms.purchases.orderForm.summary;

type Props = {
  totalAmount: number;
  vatableAmount: number;
  additionalCostsAmount?: number;
  // Approved-requisition purchases have no "Suggest Recent Price" switch.
  isApprovedPurchase?: boolean;
  checked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
};

// Port of live-repo procurement/purchases/purchaseOrderForm/PurchaseOrderSummary.jsx.
export default function PurchaseOrderSummary({
  totalAmount,
  vatableAmount,
  additionalCostsAmount = 0,
  isApprovedPurchase = false,
  checked = false,
  onCheckedChange,
}: Props) {
  const { palette } = useAppTheme();

  return (
    <Card mode="outlined" style={{ backgroundColor: palette.paper }}>
      <Card.Content style={styles.content}>
        <Text variant="titleMedium" style={[styles.title, { color: palette.textPrimary }]}>
          {t.title}
        </Text>
        <Divider />
        <SummaryRow label={t.itemsTotal} value={twoDecimals(totalAmount)} />
        {additionalCostsAmount ? (
          <SummaryRow label={t.additionalCosts} value={twoDecimals(additionalCostsAmount)} />
        ) : null}
        <SummaryRow label={t.vat} value={twoDecimals(vatableAmount)} />
        <SummaryRow
          label={t.grandTotal}
          value={twoDecimals(totalAmount + vatableAmount + additionalCostsAmount)}
        />
        {!isApprovedPurchase ? (
          <>
            <Divider />
            <View style={styles.row}>
              <Text variant="bodySmall" style={{ color: palette.textPrimary }}>
                {t.suggestRecentPrice}
              </Text>
              <Switch
                value={checked}
                accessibilityLabel={t.suggestRecentPrice}
                onValueChange={(value) => onCheckedChange?.(value)}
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
  value: { fontFamily: fonts.semiBold, fontSize: 16 },
});
