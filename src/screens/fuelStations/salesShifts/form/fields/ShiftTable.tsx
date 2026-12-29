// Mobile stand-in for the small MUI Tables of the shift form (Cash Reconciliation and Shift
// Summary): a header row, the rows, and an optional bold total row with a top border. Tables with
// many columns scroll sideways instead of squeezing their figures.

import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';

type Align = 'left' | 'right' | 'center';

export type ShiftTableColumn = { label: string; align?: Align; flex?: number };

type Cell = React.ReactNode;

type Props = {
  columns: ShiftTableColumn[];
  rows: Cell[][];
  /** Web's total row: bold, under a thicker line. */
  total?: Cell[];
  /** Scroll sideways below this width (tables with five or more columns). */
  minWidth?: number;
};

const ALIGN_ITEMS = { left: 'flex-start', right: 'flex-end', center: 'center' } as const;

export default function ShiftTable({ columns, rows, total, minWidth }: Props) {
  const { palette } = useAppTheme();

  const renderRow = (cells: Cell[], kind: 'header' | 'row' | 'total', key: React.Key) => (
    <View
      key={key}
      style={[
        styles.row,
        { borderColor: palette.divider },
        kind === 'total' ? styles.totalRow : null,
      ]}
    >
      {columns.map((column, index) => {
        const align = column.align ?? 'left';
        const cell = cells[index];
        return (
          <View
            key={index}
            style={[styles.cell, { flex: column.flex ?? 1, alignItems: ALIGN_ITEMS[align] }]}
          >
            {typeof cell === 'string' || typeof cell === 'number' ? (
              <Text
                style={[
                  styles.text,
                  { textAlign: align, color: palette.textPrimary },
                  kind === 'header' ? { color: palette.textSecondary } : null,
                  kind !== 'row' ? styles.bold : null,
                ]}
              >
                {cell}
              </Text>
            ) : (
              cell
            )}
          </View>
        );
      })}
    </View>
  );

  const table = (
    <View style={minWidth ? { minWidth } : null}>
      {renderRow(
        columns.map((column) => column.label),
        'header',
        'header'
      )}
      {rows.map((cells, index) => renderRow(cells, 'row', index))}
      {total ? renderRow(total, 'total', 'total') : null}
    </View>
  );

  if (!minWidth) return table;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      {table}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth, paddingVertical: 6 },
  totalRow: { borderTopWidth: 2, borderBottomWidth: 0 },
  cell: { paddingHorizontal: 4, justifyContent: 'center' },
  text: { fontSize: 13 },
  bold: { fontFamily: fonts.bold },
});
