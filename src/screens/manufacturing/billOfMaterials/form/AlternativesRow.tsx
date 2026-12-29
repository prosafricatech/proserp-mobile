// Port of live-repo production/boms/form/alternatives/AlternativesRow.jsx: one alternative input
// product of a BOM item: its number, product and quantity, with Edit (the alternative form in
// place) and Remove.

import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton, Text } from 'react-native-paper';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import BomLineForm from './BomLineForm';
import {
  lineUnitSymbol,
  type AlternativeLine,
  type BomLineValues,
  type BomProducts,
  type LineFormHandle,
} from './bomFormLines';

const tips = dictionary.tooltips;

type Props = {
  alternative: AlternativeLine;
  position: number;
  products: BomProducts;
  /** The server's message for this alternative, if any. */
  error?: string;
  onReplace: (values: BomLineValues) => void;
  onRemove: () => void;
  onNotice: (message: string) => void;
  /** The edit form's handle while it is open, for the BOM form's "Add and Submit". */
  formRef: (handle: LineFormHandle | null) => void;
};

export default function AlternativesRow({
  alternative,
  position,
  products,
  error,
  onReplace,
  onRemove,
  onNotice,
  formRef,
}: Props) {
  const { palette } = useAppTheme();
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <BomLineForm
        kind="alternative"
        line={alternative}
        products={products}
        onSave={(values) => {
          onReplace(values);
          setEditing(false);
        }}
        onClose={() => setEditing(false)}
        onNotice={onNotice}
        ref={formRef}
      />
    );
  }

  const name = alternative.product?.name ?? '';
  // Web prints the quantity as it is (no grouping), with the line's unit.
  const quantity = `${alternative.quantity ?? ''} ${lineUnitSymbol(alternative)}`.trim();

  return (
    <View style={[styles.row, { borderColor: palette.divider }]}>
      <Text style={[styles.number, { color: palette.textSecondary }]}>{position + 1}.</Text>
      <View style={styles.flex}>
        <Text
          accessibilityLabel={`${tips.alternativeInputProduct}: ${name}`}
          style={{ color: palette.textPrimary }}
        >
          {name}
        </Text>
        <Text
          variant="bodySmall"
          accessibilityLabel={`${tips.quantity}: ${quantity}`}
          style={{ color: palette.textSecondary }}
        >
          {quantity}
        </Text>
        {error ? (
          <Text variant="bodySmall" style={{ color: palette.error }}>
            {error}
          </Text>
        ) : null}
      </View>
      <IconButton
        icon="pencil-outline"
        accessibilityLabel={tips.editAlternativeInputProduct}
        onPress={() => setEditing(true)}
        style={styles.iconButton}
      />
      <IconButton
        icon="close-box"
        iconColor={palette.error}
        accessibilityLabel={tips.removeAlternativeInputProduct}
        onPress={onRemove}
        style={styles.iconButton}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 4,
  },
  number: { width: 24 },
  flex: { flex: 1 },
  iconButton: { margin: 0, width: 44, height: 44 },
});
