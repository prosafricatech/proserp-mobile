// Port of live-repo bioProduction/batches/ResponsiveTable.tsx: a batch tab's list. Web shows a
// table on a wide screen and, below md (every phone), each row as a card, as the payslips of a
// payroll run do: the title and any buttons across the top, the headline figure large, and the
// rest as labelled pairs. A column with no label holds a row's buttons. The footer (totals
// aligned to the columns) becomes a last card.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Divider, Text } from 'react-native-paper';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';

export type ResponsiveColumn<T> = {
  label: string;
  render: (row: T, index: number) => React.ReactNode;
  align?: 'right';
  /** On a card: the row's title. Defaults to the first column. */
  primary?: boolean;
  /** On a card: the figure shown large under the title. Defaults to the last right-aligned column. */
  headline?: boolean;
};

type ResponsiveTableProps<T> = {
  columns: ResponsiveColumn<T>[];
  rows: T[];
  rowKey: (row: T, index: number) => React.Key;
  /** Totals aligned to the columns (null for none); the first filled cell is the label. */
  footer?: (React.ReactNode | null)[];
  empty?: string;
};

/** Text stays text in the given style; anything else (links, chips, buttons) as it is. */
const asText = (value: React.ReactNode, style: object) =>
  typeof value === 'string' || typeof value === 'number' ? (
    <Text style={style}>{value}</Text>
  ) : (
    value
  );

export default function ResponsiveTable<T>({
  columns,
  rows,
  rowKey,
  footer,
  empty,
}: ResponsiveTableProps<T>) {
  const { palette } = useAppTheme();

  if (!rows.length) {
    return <Text style={[styles.empty, { color: palette.textSecondary }]}>{empty}</Text>;
  }

  const labelled = columns
    .map((column, index) => ({ column, index }))
    .filter(({ column }) => column.label !== '');
  const primary = labelled.find(({ column }) => column.primary) ?? labelled[0];
  const headline =
    labelled.find(({ column }) => column.headline) ??
    [...labelled]
      .reverse()
      .find(({ column, index }) => column.align === 'right' && index !== primary?.index);
  const actions = columns.filter((column) => column.label === '');
  const rest = labelled.filter(
    ({ index }) => index !== primary?.index && index !== headline?.index
  );

  const valueStyle = [styles.value, { color: palette.textPrimary }];
  const pair = (label: string, value: React.ReactNode, bold = false) => (
    <View key={label} style={styles.pair}>
      <Text style={[styles.caption, { color: palette.textSecondary }]}>{label}</Text>
      {asText(value, bold ? [valueStyle, styles.bold] : valueStyle)}
    </View>
  );
  const cardStyle = [
    styles.card,
    {
      borderColor: palette.divider,
      borderLeftColor: palette.primary,
      backgroundColor: palette.paper,
    },
  ];

  const footerLabelIndex = footer ? footer.findIndex((cell) => cell != null) : -1;

  return (
    <View>
      {rows.map((row, rowIndex) => (
        <View key={rowKey(row, rowIndex)} style={cardStyle}>
          <View style={styles.top}>
            <View style={styles.title}>
              {asText(primary?.column.render(row, rowIndex), [
                styles.titleText,
                { color: palette.textPrimary },
              ])}
            </View>
            {actions.length > 0 ? (
              <View style={styles.actions}>
                {actions.map((column, index) => (
                  <React.Fragment key={index}>{column.render(row, rowIndex)}</React.Fragment>
                ))}
              </View>
            ) : null}
          </View>
          {headline ? (
            <View style={styles.headline}>
              <Text style={[styles.caption, { color: palette.textSecondary }]}>
                {headline.column.label}
              </Text>
              {asText(headline.column.render(row, rowIndex), [
                styles.headlineText,
                { color: palette.textPrimary },
              ])}
            </View>
          ) : null}
          {rest.length > 0 ? (
            <>
              <Divider style={styles.divider} />
              <View style={styles.grid}>
                {rest.map(({ column }) => pair(column.label, column.render(row, rowIndex)))}
              </View>
            </>
          ) : null}
        </View>
      ))}

      {footer ? (
        <View
          style={[
            cardStyle,
            { borderLeftColor: palette.textSecondary, backgroundColor: palette.background },
          ]}
        >
          {asText(footer[footerLabelIndex], [styles.titleText, { color: palette.textPrimary }])}
          <View style={[styles.grid, footer.length > 1 && styles.footerGrid]}>
            {columns.map((column, index) =>
              footer[index] != null && index !== footerLabelIndex
                ? pair(column.label, footer[index], true)
                : null
            )}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { padding: 16 },
  card: {
    borderWidth: 1,
    borderLeftWidth: 4,
    borderRadius: 8,
    padding: 16,
    marginVertical: 6,
  },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  title: { flex: 1, minWidth: 0 },
  titleText: { fontFamily: fonts.semiBold, fontSize: 14 },
  actions: { flexDirection: 'row', flexShrink: 0, marginTop: -10, marginRight: -10 },
  headline: { marginTop: 8 },
  headlineText: { fontFamily: fonts.semiBold, fontSize: 20 },
  divider: { marginVertical: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  footerGrid: { marginTop: 8 },
  pair: { width: '50%', paddingRight: 8 },
  caption: { fontSize: 12 },
  value: { fontFamily: fonts.medium, fontSize: 14 },
  bold: { fontFamily: fonts.bold },
});
