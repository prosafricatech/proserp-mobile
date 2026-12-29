// Shared report table with frozen leading columns: mobile form of the sticky-column MUI tables
// of live-repo procurement reports (Stock by Cost Center, Stock Transfers) and the fuel station
// reports (Dipping, Fuel Vouchers, Shifts Summary, Tank Stock).
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Icon, Text } from 'react-native-paper';
import { fonts } from '../../theme/palette';
import { useAppTheme } from '../../theme/ThemeProvider';

export type GridColumn = {
  key: string;
  label: string;
  width: number;
  align?: 'left' | 'right' | 'center';
};

export type GridCell =
  | string
  | {
      text: string;
      color?: string;
      bold?: boolean;
      // A small leading icon (e.g. web's warning icon on a flagged value).
      icon?: { source: string; color: string };
    };

export type GridRow = {
  key: string;
  // One cell per frozen column, then one per scrolling column.
  frozen: GridCell[];
  cells: GridCell[];
  background?: string;
};

// A header cell over several scrolling columns (web rowSpan/colSpan table headers).
export type GridGroup = { key: string; label: string; span: number };

const ROW_HEIGHT = 44;

// Web's report tables (sticky product column, store columns scrolling sideways) on a phone: the
// frozen columns stay put on the left and the rest scroll horizontally. Rows have a fixed
// height so both halves stay aligned.
export default function FrozenColumnsReportGrid({
  frozen,
  columns,
  groups,
  rows,
  footer,
}: {
  frozen: GridColumn[];
  columns: GridColumn[];
  groups?: GridGroup[];
  rows: GridRow[];
  // A bold totals row; `frozen` and `cells` follow the column layout above.
  footer?: { frozen: GridCell[]; cells: GridCell[] };
}) {
  const { palette } = useAppTheme();

  const cell = (
    content: GridCell,
    column: GridColumn,
    key: string | number,
    bold = false,
    background?: string
  ) => {
    const value = typeof content === 'string' ? { text: content } : content;
    return (
      <View
        key={key}
        style={[
          styles.cell,
          { width: column.width, borderColor: palette.divider },
          background ? { backgroundColor: background } : null,
        ]}
      >
        <View style={[styles.cellRow, alignRow(column.align)]}>
          {value.icon ? (
            <Icon source={value.icon.source} size={14} color={value.icon.color} />
          ) : null}
          <Text
            numberOfLines={2}
            style={[
              styles.text,
              {
                color: value.color ?? palette.textPrimary,
                textAlign: column.align ?? 'left',
              },
              bold || value.bold ? styles.bold : null,
            ]}
          >
            {value.text}
          </Text>
        </View>
      </View>
    );
  };

  const header = (column: GridColumn) => (
    <View
      key={column.key}
      style={[styles.cell, styles.head, { width: column.width, borderColor: palette.divider }]}
    >
      <Text
        numberOfLines={2}
        style={[styles.headText, { color: palette.textPrimary, textAlign: column.align ?? 'left' }]}
      >
        {column.label}
      </Text>
    </View>
  );

  const frozenWidth = frozen.reduce((sum, column) => sum + column.width, 0);

  return (
    <View style={[styles.wrap, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      {/* Frozen columns */}
      <View style={{ width: frozenWidth }}>
        {groups ? <View style={[styles.groupRow, { borderColor: palette.divider }]} /> : null}
        <View style={styles.row}>{frozen.map(header)}</View>
        {rows.map((row) => (
          <View key={row.key} style={styles.row}>
            {row.frozen.map((content, index) =>
              cell(content, frozen[index], index, false, row.background ?? palette.paper)
            )}
          </View>
        ))}
        {footer ? (
          <View style={styles.row}>
            {footer.frozen.map((content, index) => cell(content, frozen[index], index, true))}
          </View>
        ) : null}
      </View>

      {/* Scrolling columns */}
      <ScrollView horizontal style={styles.flex}>
        <View>
          {groups ? (
            <View style={styles.row}>
              {groups.map((group) => {
                const start = groups
                  .slice(0, groups.indexOf(group))
                  .reduce((sum, item) => sum + item.span, 0);
                const width = columns
                  .slice(start, start + group.span)
                  .reduce((sum, column) => sum + column.width, 0);
                return (
                  <View
                    key={group.key}
                    style={[
                      styles.groupRow,
                      styles.groupCell,
                      { width, borderColor: palette.divider },
                    ]}
                  >
                    <Text
                      numberOfLines={1}
                      style={[styles.headText, { color: palette.textPrimary }]}
                    >
                      {group.label}
                    </Text>
                  </View>
                );
              })}
            </View>
          ) : null}
          <View style={styles.row}>{columns.map(header)}</View>
          {rows.map((row) => (
            <View key={row.key} style={styles.row}>
              {row.cells.map((content, index) =>
                cell(content, columns[index], index, false, row.background)
              )}
            </View>
          ))}
          {footer ? (
            <View style={styles.row}>
              {footer.cells.map((content, index) => cell(content, columns[index], index, true))}
            </View>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}

const alignRow = (align?: GridColumn['align']) =>
  align === 'right' ? styles.end : align === 'center' ? styles.center : null;

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', borderWidth: StyleSheet.hairlineWidth, borderRadius: 8 },
  flex: { flex: 1 },
  row: { flexDirection: 'row' },
  cell: {
    height: ROW_HEIGHT,
    paddingHorizontal: 8,
    justifyContent: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderRightWidth: StyleSheet.hairlineWidth,
  },
  cellRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  end: { justifyContent: 'flex-end' },
  center: { justifyContent: 'center' },
  head: {},
  groupRow: { height: 32 },
  groupCell: {
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderRightWidth: StyleSheet.hairlineWidth,
  },
  text: { fontSize: 13, flexShrink: 1 },
  bold: { fontFamily: fonts.bold },
  headText: { fontFamily: fonts.semiBold, fontSize: 12 },
});
