import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Chip, IconButton, Text } from 'react-native-paper';
import { dictionary, format } from '../../../../../../i18n';
import { fonts } from '../../../../../../theme/palette';
import { useAppTheme } from '../../../../../../theme/ThemeProvider';

const tips = dictionary.tooltips;
const m = dictionary.accountsExtra.budgetForm.mobile;

export type RowValue = {
  // Web shows these as tooltips over the row's columns.
  label: string;
  value: string;
  note?: string;
  bold?: boolean;
};

// Web: "Exch: 2,500" under the rate when the line's exchange rate is not 1.
export const exchangeNote = (exchangeRate?: number | null) =>
  Number(exchangeRate || 1) !== 1
    ? format(m.exchangeRateShort, { rate: Number(exchangeRate).toLocaleString() })
    : undefined;

type Props = {
  index: number;
  title: string;
  titleHint: string;
  // The bound task's label (expense and product lines).
  subtitle?: string;
  subtitleHint?: string;
  description?: string | null;
  values: RowValue[];
  // Alternative product names (product lines).
  chips?: string[];
  chipsHint?: string;
  editLabel: string;
  removeLabel: string;
  onEdit: () => void;
  onRemove: () => void;
};

// The display half of web's LedgerItemsRow / ProductItemsRow / SubContractTasksRow: one budget
// line as a card (number, name, bound task, description, quantity, rate, amount) with edit and
// remove.
export default function ItemRowCard({
  index,
  title,
  titleHint,
  subtitle,
  subtitleHint,
  description,
  values,
  chips = [],
  chipsHint,
  editLabel,
  removeLabel,
  onEdit,
  onRemove,
}: Props) {
  const { palette } = useAppTheme();

  return (
    <View style={[styles.card, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      <View style={styles.header}>
        <View style={styles.titles}>
          <Text
            style={[styles.title, { color: palette.textPrimary }]}
            accessibilityHint={titleHint}
          >
            {`${index + 1}. ${title}`}
          </Text>
          {subtitle ? (
            <Text style={{ color: palette.textPrimary }} accessibilityHint={subtitleHint}>
              {subtitle}
            </Text>
          ) : null}
          {description ? (
            <Text style={{ color: palette.textSecondary }} accessibilityHint={tips.description}>
              {description}
            </Text>
          ) : null}
        </View>
        <IconButton
          icon="pencil-outline"
          size={20}
          accessibilityLabel={editLabel}
          onPress={onEdit}
        />
        <IconButton
          icon="close-box"
          size={20}
          iconColor={palette.error}
          accessibilityLabel={removeLabel}
          onPress={onRemove}
        />
      </View>

      <View style={styles.values}>
        {values.map((cell, position) => (
          <View key={position} style={styles.value}>
            <Text variant="labelSmall" style={{ color: palette.textSecondary }}>
              {cell.label}
            </Text>
            <Text style={[{ color: palette.textPrimary }, cell.bold && styles.bold]}>
              {cell.value}
            </Text>
            {cell.note ? (
              <Text variant="labelSmall" style={{ color: palette.textSecondary }}>
                {cell.note}
              </Text>
            ) : null}
          </View>
        ))}
      </View>

      {chips.length > 0 ? (
        <View style={styles.chips} accessibilityHint={chipsHint}>
          {chips.map((name, position) => (
            <Chip key={`${name}-${position}`} compact>
              {name}
            </Chip>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 6 },
  header: { flexDirection: 'row', alignItems: 'flex-start' },
  titles: { flex: 1, paddingTop: 8, gap: 2 },
  title: { fontFamily: fonts.semiBold },
  values: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingVertical: 6 },
  value: { minWidth: '25%', gap: 2 },
  bold: { fontFamily: fonts.semiBold },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, paddingBottom: 6 },
});
