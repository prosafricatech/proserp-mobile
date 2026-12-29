import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Chip, IconButton, Text } from 'react-native-paper';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import PurchaseOrderAdditionalCostsTab from './PurchaseOrderAdditionalCostsTab';
import { twoDecimals, type OrderCost, type OrderLineFormHandle } from './purchaseOrderFormTypes';

const t = dictionary.procurement.forms.purchases.orderForm;
const tips = dictionary.tooltips;

type Props = {
  additionalCost: OrderCost;
  index: number;
  onReplace: (index: number, cost: OrderCost) => void;
  onRemove: (index: number) => void;
  // The row's open editor, for "Add and Submit".
  formRef?: React.Ref<OrderLineFormHandle>;
};

// Port of live-repo procurement/purchases/purchaseOrderForm/PurchaseOrderAdditionalCostsTabRow.jsx.
export default function PurchaseOrderAdditionalCostsTabRow({
  additionalCost,
  index,
  onReplace,
  onRemove,
  formRef,
}: Props) {
  const { palette } = useAppTheme();
  const [showForm, setShowForm] = useState(false);

  if (showForm) {
    return (
      <PurchaseOrderAdditionalCostsTab
        additionalCost={additionalCost}
        ref={formRef}
        onCloseEdit={() => setShowForm(false)}
        onSubmit={(cost) => {
          onReplace(index, cost);
          setShowForm(false);
        }}
      />
    );
  }

  return (
    <View style={[styles.card, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      <View style={styles.header}>
        <Text
          style={[styles.name, { color: palette.textPrimary }]}
          accessibilityHint={tips.costName}
        >
          {`${index + 1}. ${additionalCost.ledger?.name || additionalCost.ledger_name || ''}`}
        </Text>
        <IconButton
          icon="pencil-outline"
          size={20}
          accessibilityLabel={tips.editAdditionalCost}
          onPress={() => setShowForm(true)}
        />
        <IconButton
          icon="close-box"
          size={20}
          iconColor={palette.error}
          accessibilityLabel={tips.removeAdditionalCost}
          onPress={() => onRemove(index)}
        />
      </View>
      <View style={styles.footer}>
        {additionalCost.vat_exempted ? <Chip compact>{t.labels.vatExempted}</Chip> : <View />}
        <Text
          style={[styles.amount, { color: palette.textPrimary }]}
          accessibilityHint={tips.amount}
        >
          {twoDecimals(parseFloat(String(additionalCost.amount ?? '')))}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 6, gap: 4 },
  header: { flexDirection: 'row', alignItems: 'center' },
  name: { flex: 1, fontFamily: fonts.semiBold },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 6,
  },
  amount: { fontFamily: fonts.semiBold },
});
