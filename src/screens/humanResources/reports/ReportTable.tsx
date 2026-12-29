import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';

export type ReportColumn = {
  label: React.ReactNode;
  width: number;
  align?: 'left' | 'right' | 'center';
};

export type ReportCell = React.ReactNode;

// Web's small MUI Table: too wide for a phone, so it scrolls sideways with fixed-width
// columns. A cell is a string (rendered as text) or any element (chips, checkboxes).
export default function ReportTable({
  columns,
  rows,
  rowKeys,
  totalRow,
}: {
  columns: ReportColumn[];
  rows: ReportCell[][];
  rowKeys: string[];
  // The bold totals row; a cell may span several columns.
  totalRow?: { content: ReportCell; span?: number }[];
}) {
  const { palette } = useAppTheme();

  const cell = (content: ReportCell, width: number, align: ReportColumn['align'], bold = false) => (
    <View style={[styles.cell, { width }]}>
      {typeof content === 'string' || typeof content === 'number' ? (
        <Text
          style={[
            { color: palette.textPrimary, textAlign: align ?? 'left' },
            bold ? styles.bold : null,
          ]}
        >
          {content}
        </Text>
      ) : (
        <View style={align === 'center' ? styles.centerContent : null}>{content}</View>
      )}
    </View>
  );

  // Where each totals cell starts, from the spans before it.
  const spanStarts = (totalRow ?? []).map((_, index) =>
    (totalRow ?? []).slice(0, index).reduce((sum, item) => sum + (item.span ?? 1), 0)
  );
  const totalCells = (totalRow ?? []).map((item, index) => {
    const span = item.span ?? 1;
    const spanned = columns.slice(spanStarts[index], spanStarts[index] + span);
    const width = spanned.reduce((sum, column) => sum + column.width, 0);
    const align = span === 1 ? spanned[0]?.align : 'left';
    return <React.Fragment key={index}>{cell(item.content, width, align, true)}</React.Fragment>;
  });

  return (
    <ScrollView horizontal>
      <View>
        <View style={[styles.row, { borderColor: palette.divider }]}>
          {columns.map((column, index) => (
            <View key={index} style={[styles.cell, { width: column.width }]}>
              <Text
                style={[
                  styles.head,
                  { color: palette.textPrimary, textAlign: column.align ?? 'left' },
                ]}
              >
                {column.label}
              </Text>
            </View>
          ))}
        </View>
        {rows.map((row, rowIndex) => (
          <View key={rowKeys[rowIndex]} style={[styles.row, { borderColor: palette.divider }]}>
            {row.map((content, index) => (
              <React.Fragment key={index}>
                {cell(content, columns[index].width, columns[index].align)}
              </React.Fragment>
            ))}
          </View>
        ))}
        {totalRow ? (
          <View style={[styles.row, { borderColor: palette.divider }]}>{totalCells}</View>
        ) : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth },
  cell: { paddingHorizontal: 8, paddingVertical: 8, justifyContent: 'center' },
  head: { fontFamily: fonts.semiBold, fontSize: 13 },
  bold: { fontFamily: fonts.bold },
  centerContent: { alignItems: 'center' },
});
