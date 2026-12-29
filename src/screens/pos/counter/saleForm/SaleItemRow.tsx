import React, { useImperativeHandle, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, IconButton, Text } from 'react-native-paper';
import type { UserOutlet } from '../../../../api/modules/pos/counter/types';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import SaleItemForm, { type SaleItemFormHandle } from './SaleItemForm';
import { chargesVat, lineUnitSymbol, type LastPriceContext, type SaleLine } from './saleFormTypes';

const tips = dictionary.tooltips;

// "Add and Submit" submits a row whose editor is open; undefined when it is closed. isDirty
// tells whether the open editor holds changes that are not on the line.
export type SaleItemRowHandle = {
  submitOpenForm: () => SaleLine | null | undefined;
  isDirty: () => boolean;
};

type Props = {
  line: SaleLine;
  index: number;
  outlet: UserOutlet | null;
  items: SaleLine[];
  vatPercentage: number | false;
  salesDate: string | null;
  checkedForInstantSale: boolean;
  checkedForSuggestPrice: boolean;
  lastPriceContext: LastPriceContext;
  onEdited: (index: number, line: SaleLine) => void;
  onRemove: (index: number) => void;
  ref?: React.Ref<SaleItemRowHandle>;
};

const formatNumber = (value: number) => (Number.isFinite(value) ? value.toLocaleString() : '');

// Port of live-repo pos/counter/saleForm/SaleItemRow.jsx: one cart line (product,
// description, unit, quantity, price, VAT per unit and line total) with edit and remove.
// Editing swaps the row for a SaleItemForm, like web.
export default function SaleItemRow({
  line,
  index,
  outlet,
  items,
  vatPercentage,
  salesDate,
  checkedForInstantSale,
  checkedForSuggestPrice,
  lastPriceContext,
  onEdited,
  onRemove,
  ref,
}: Props) {
  const { palette } = useAppTheme();
  const [showForm, setShowForm] = useState(false);
  const formRef = useRef<SaleItemFormHandle>(null);
  const vatFactor = Number(vatPercentage) * 0.01;
  const rate = Number(line.rate);
  const quantity = Number(line.quantity);
  const lineVatFactor = chargesVat(line.product) ? vatFactor : 0;

  useImperativeHandle(ref, () => ({
    submitOpenForm: () => {
      if (!showForm) return undefined;
      const edited = formRef.current?.submit() ?? null;
      if (edited) setShowForm(false);
      return edited;
    },
    isDirty: () => showForm && !!formRef.current?.isDirty(),
  }));

  return (
    <Card mode="outlined" style={{ backgroundColor: palette.paper }}>
      <Card.Content style={styles.content}>
        {!showForm ? (
          <>
            <View style={styles.header}>
              <Text
                style={[styles.index, { color: palette.textSecondary }]}
              >{`${index + 1}.`}</Text>
              <View style={styles.flex}>
                <Text
                  style={[styles.product, { color: palette.textPrimary }]}
                  accessibilityLabel={tips.product}
                >
                  {line.product?.name}
                </Text>
                {line.description ? (
                  <Text
                    variant="bodySmall"
                    style={{ color: palette.textSecondary }}
                    accessibilityLabel={tips.description}
                  >
                    {line.description}
                  </Text>
                ) : null}
              </View>
              <IconButton
                icon="pencil-outline"
                size={20}
                accessibilityLabel={tips.editItem}
                onPress={() => setShowForm(true)}
              />
              <IconButton
                icon="close-box-outline"
                size={20}
                iconColor={palette.error}
                accessibilityLabel={tips.removeItem}
                onPress={() => onRemove(index)}
              />
            </View>

            <View style={styles.figures}>
              <Figure label={tips.unit} value={lineUnitSymbol(line)} />
              <Figure label={tips.quantity} value={String(line.quantity)} />
              <Figure label={tips.price} value={formatNumber(rate)} />
              {vatFactor ? (
                <Figure label={tips.vat} value={formatNumber(rate * lineVatFactor)} />
              ) : null}
              <Figure
                label={tips.lineTotal}
                value={formatNumber(quantity * rate * (1 + lineVatFactor))}
                strong
              />
            </View>
          </>
        ) : (
          <SaleItemForm
            ref={formRef}
            outlet={outlet}
            item={line}
            index={index}
            items={items}
            vatPercentage={vatPercentage}
            salesDate={salesDate}
            checkedForInstantSale={checkedForInstantSale}
            checkedForSuggestPrice={checkedForSuggestPrice}
            lastPriceContext={lastPriceContext}
            onSubmit={(edited) => {
              onEdited(index, edited);
              setShowForm(false);
            }}
            onCloseEdit={() => setShowForm(false)}
          />
        )}
      </Card.Content>
    </Card>
  );
}

function Figure({
  label,
  value,
  strong = false,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  const { palette } = useAppTheme();
  return (
    <View style={styles.figure}>
      <Text variant="labelSmall" style={{ color: palette.textSecondary }}>
        {label}
      </Text>
      <Text style={[strong ? styles.strong : null, { color: palette.textPrimary }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: 6 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  flex: { flex: 1 },
  index: { fontFamily: fonts.semiBold, minWidth: 22 },
  product: { fontFamily: fonts.semiBold, fontSize: 14 },
  figures: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 6 },
  figure: { minWidth: 64 },
  strong: { fontFamily: fonts.semiBold },
});
