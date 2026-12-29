// Shared on-screen report table: mobile stand-in for the MUI tables of live-repo's on-screen
// reports (store Stock Report / Item Movement / Stock Movement, manufacturing Cost and Output
// reports, asset schedules). Every column scrolls sideways; see FrozenColumnsReportGrid and
// TreeReportGrid for the reports whose leading columns stay in view.
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { fonts } from '../../theme/palette';
import { useAppTheme } from '../../theme/ThemeProvider';

type Align = 'left' | 'right' | 'center';

export type GridColumn = { label: string; width: number; align?: Align };

// A header group spans `span` columns. Without a label the spanned columns show their own
// labels in the first header row (web rowSpan={2}) and leave the second row empty.
export type GridGroup = { label?: string; span: number };

// `indent` moves the text right in 16-point steps (web `pl` on a nested row's first cell).
export type GridCell = string | { text: string; caption?: string; bold?: boolean; indent?: number };

// `background` replaces the striping for that row (e.g. web's shaded group rows).
export type GridRow = { key: string; cells: GridCell[]; background?: string };

export type GridTotalCell = { content: string; span?: number; align?: Align };

type Props = {
  columns: GridColumn[];
  rows: GridRow[];
  groups?: GridGroup[];
  total?: GridTotalCell[];
  // Web on-screen reports paint the header (and some total rows) in the organization colors.
  headerColor: string;
  headerTextColor: string;
  totalColor?: string;
  totalTextColor?: string;
  // Web stock report and stock movement tables use a monospace font for the numbers.
  monoNumbers?: boolean;
};

// Mobile stand-in for the MUI on-screen report tables: fixed-width columns that scroll
// sideways, a striped body and an optional totals row whose cells may span columns.
export default function ReportGrid({
  columns,
  rows,
  groups,
  total,
  headerColor,
  headerTextColor,
  totalColor,
  totalTextColor,
  monoNumbers,
}: Props) {
  const { palette } = useAppTheme();

  const spanWidth = (start: number, span: number) =>
    columns.slice(start, start + span).reduce((sum, column) => sum + column.width, 0);

  const headerCell = (key: string, label: string, width: number, align: Align = 'left') => (
    <View key={key} style={[styles.cell, { width, backgroundColor: headerColor }]}>
      <Text style={[styles.head, { color: headerTextColor, textAlign: align }]}>{label}</Text>
    </View>
  );

  // ---- Header rows ----
  let groupStart = 0;
  const groupRow = groups?.map((group, index) => {
    const start = groupStart;
    groupStart += group.span;
    if (group.label === undefined) {
      return columns
        .slice(start, start + group.span)
        .map((column, offset) =>
          headerCell(`g${index}-${offset}`, column.label, column.width, column.align)
        );
    }
    return headerCell(`g${index}`, group.label, spanWidth(start, group.span), 'center');
  });

  groupStart = 0;
  const subRow = groups?.flatMap((group, index) => {
    const start = groupStart;
    groupStart += group.span;
    return columns
      .slice(start, start + group.span)
      .map((column, offset) =>
        headerCell(
          `s${index}-${offset}`,
          group.label === undefined ? '' : column.label,
          column.width,
          column.align
        )
      );
  });

  // ---- Totals row ----
  let totalStart = 0;
  const totalCells = total?.map((item, index) => {
    const span = item.span ?? 1;
    const width = spanWidth(totalStart, span);
    const align = item.align ?? (span === 1 ? columns[totalStart]?.align : 'left');
    totalStart += span;
    return (
      <View
        key={index}
        style={[styles.cell, { width, backgroundColor: totalColor ?? palette.background }]}
      >
        <Text
          style={[
            styles.bold,
            monoNumbers && align === 'right' ? styles.mono : null,
            { color: totalTextColor ?? palette.textPrimary, textAlign: align ?? 'left' },
          ]}
        >
          {item.content}
        </Text>
      </View>
    );
  });

  const bodyCell = (cell: GridCell, column: GridColumn, key: number) => {
    const content = typeof cell === 'string' ? { text: cell } : cell;
    const align = column.align ?? 'left';
    return (
      <View
        key={key}
        style={[
          styles.cell,
          { width: column.width },
          content.indent ? { paddingLeft: 8 + content.indent * 16 } : null,
        ]}
      >
        <Text
          style={[
            content.bold ? styles.bold : null,
            monoNumbers && align === 'right' ? styles.mono : null,
            { color: palette.textPrimary, textAlign: align },
          ]}
        >
          {content.text}
        </Text>
        {content.caption ? (
          <Text variant="bodySmall" style={{ color: palette.textSecondary, textAlign: align }}>
            {content.caption}
          </Text>
        ) : null}
      </View>
    );
  };

  return (
    <ScrollView horizontal>
      <View style={[styles.table, { borderColor: palette.divider }]}>
        {groups ? (
          <>
            <View style={styles.row}>{groupRow}</View>
            <View style={styles.row}>{subRow}</View>
          </>
        ) : (
          <View style={styles.row}>
            {columns.map((column, index) =>
              headerCell(String(index), column.label, column.width, column.align)
            )}
          </View>
        )}
        {rows.map((row, rowIndex) => (
          <View
            key={row.key}
            style={[
              styles.row,
              styles.bodyRow,
              {
                borderColor: palette.divider,
                backgroundColor:
                  row.background ?? (rowIndex % 2 === 0 ? palette.paper : palette.background),
              },
            ]}
          >
            {row.cells.map((cell, index) => bodyCell(cell, columns[index], index))}
          </View>
        ))}
        {totalCells ? <View style={styles.row}>{totalCells}</View> : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  table: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 4, overflow: 'hidden' },
  row: { flexDirection: 'row' },
  bodyRow: { borderTopWidth: StyleSheet.hairlineWidth },
  cell: { paddingHorizontal: 8, paddingVertical: 8, justifyContent: 'center' },
  head: { fontFamily: fonts.bold, fontSize: 13 },
  bold: { fontFamily: fonts.bold },
  mono: { fontVariant: ['tabular-nums'] },
});
