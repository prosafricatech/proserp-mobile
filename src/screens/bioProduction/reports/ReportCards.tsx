// Port of live-repo bioProduction/reports/ReportTableView.tsx. Web shows a table on a wide screen
// and one card per row below the md breakpoint, so a report with a dozen columns reads on a phone
// without sideways scrolling; a phone gets the cards. The whole table, every column side by side,
// is the PDF.

import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Divider, Text } from 'react-native-paper';
import type { ReportColumn, ReportTable } from '../../../api/modules/bioProduction/types';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { formatValue } from './formatValue';

type Row = Record<string, any>;

type Props = {
  table: ReportTable;
  /** Column headings in the user's language; the server's wording is the fallback. */
  labelOf: (column: ReportColumn) => string;
  totalLabel: string;
  emptyText: string;
  /** The batch a cell leads to, when it names one; none for totals. */
  linkOf?: (row: Row, column: ReportColumn) => number | null;
  onLink?: (batchId: number) => void;
};

// A link is one line of text, so its touch area reaches above and below it (44pt).
const LINK_SLOP = { top: 12, bottom: 12, left: 4, right: 4 };

function Cell({
  batchId,
  onLink,
  numberOfLines,
  style,
  children,
}: {
  batchId: number | null | undefined;
  onLink?: (batchId: number) => void;
  numberOfLines?: number;
  style?: React.ComponentProps<typeof Text>['style'];
  children: string;
}) {
  const { palette } = useAppTheme();

  if (batchId == null || !onLink) {
    return (
      <Text style={style} numberOfLines={numberOfLines}>
        {children}
      </Text>
    );
  }

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={children}
      hitSlop={LINK_SLOP}
      onPress={() => onLink(batchId)}
    >
      {({ pressed }) => (
        <Text
          style={[
            style,
            styles.link,
            { color: palette.primary, textDecorationLine: pressed ? 'underline' : 'none' },
          ]}
          numberOfLines={numberOfLines}
        >
          {children}
        </Text>
      )}
    </Pressable>
  );
}

export default function ReportCards({
  table,
  labelOf,
  totalLabel,
  emptyText,
  linkOf,
  onLink,
}: Props) {
  const { palette, isDark } = useAppTheme();
  const [first, ...rest] = table.columns;

  if (table.rows.length === 0 || !first) {
    return <Text style={[styles.empty, { color: palette.textSecondary }]}>{emptyText}</Text>;
  }

  const cards: Row[] = [
    ...table.rows,
    ...(table.totals ? [{ ...table.totals, label: totalLabel, bold: true, isTotal: true }] : []),
  ];
  // MUI action.hover, the total card's shade.
  const totalBackground = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.04)';

  return (
    <View style={styles.list}>
      {cards.map((row, index) => (
        <View
          key={index}
          style={[
            styles.card,
            {
              borderColor: palette.divider,
              backgroundColor: row.isTotal ? totalBackground : palette.paper,
            },
          ]}
        >
          <Cell
            batchId={row.isTotal ? null : linkOf?.(row, first)}
            onLink={onLink}
            numberOfLines={1}
            style={[styles.title, { color: palette.textPrimary }]}
          >
            {formatValue(row[first.key] ?? row.label ?? row.batch, 'text') || totalLabel}
          </Cell>
          <Divider style={styles.divider} />
          <View style={styles.grid}>
            {rest
              .filter((column) => row[column.key] !== undefined && row[column.key] !== '')
              .map((column) => {
                // A long piece of text (the feeds of a stage, a note) takes the card's full width
                // and wraps instead of being cut short.
                const long = column.type === 'text' && String(row[column.key] ?? '').length > 22;

                return (
                  <View key={column.key} style={long ? styles.wide : styles.field}>
                    <Text
                      variant="bodySmall"
                      numberOfLines={1}
                      style={{ color: palette.textSecondary }}
                    >
                      {labelOf(column)}
                    </Text>
                    <Cell
                      batchId={row.isTotal ? null : linkOf?.(row, column)}
                      onLink={onLink}
                      numberOfLines={long ? undefined : 1}
                      style={[styles.value, { color: palette.textPrimary }]}
                    >
                      {formatValue(row[column.key], column.type)}
                    </Cell>
                  </View>
                );
              })}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  card: { borderWidth: 1, borderRadius: 8, padding: 12 },
  title: { fontSize: 14, fontFamily: fonts.bold },
  link: { fontFamily: fonts.semiBold },
  divider: { marginTop: 6, marginBottom: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 6 },
  field: { width: '50%', paddingRight: 8 },
  wide: { width: '100%' },
  value: { fontSize: 14 },
  empty: { paddingVertical: 24, textAlign: 'center' },
});
