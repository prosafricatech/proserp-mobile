// Port of live-repo bioProduction/rounds/LineTable.tsx: the lines of a daily record. Web shows a
// table on a wide screen and, on a phone, drops the heading row so every value carries its own
// label and a line reads as a small card. Mobile always uses the phone layout.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';

export type LineColumn<T> = {
  /** Stable key (labels change with the language). */
  key: string;
  label: string;
  /** Web's phone width out of 12: 12 is the whole line, 6 half of it, 4 a third. */
  xs: 4 | 6 | 12;
  muted?: boolean;
  render: (row: T, index: number) => React.ReactNode;
};

type Props<T> = {
  columns: LineColumn<T>[];
  rows: T[];
  rowKey: (row: T, index: number) => React.Key;
  /** Buttons at the end of each line. */
  actions?: (row: T, index: number) => React.ReactNode;
  /** Marks a line, such as one the server refused. */
  flagged?: (row: T) => boolean;
  /** Something full-width under a line, such as the reason it was refused. */
  footer?: (row: T) => React.ReactNode;
};

const WIDTH = { 4: '33.33%', 6: '50%', 12: '100%' } as const;

export default function LineList<T>({ columns, rows, rowKey, actions, flagged, footer }: Props<T>) {
  const { palette, isDark } = useAppTheme();
  // Web marks a refused line with the error colour at 10% (alpha(error, 0.1)).
  const flaggedBackground = isDark ? 'rgba(231, 49, 69, 0.18)' : 'rgba(231, 49, 69, 0.1)';

  return (
    <View style={styles.list}>
      {rows.map((row, index) => {
        const marked = flagged?.(row) ?? false;
        return (
          <View
            key={rowKey(row, index)}
            style={[
              styles.line,
              {
                borderColor: marked ? palette.error : palette.divider,
                backgroundColor: marked ? flaggedBackground : palette.paper,
              },
            ]}
          >
            <View style={styles.cells}>
              {columns.map((column) => {
                const value = column.render(row, index);
                return (
                  <View key={column.key} style={[styles.cell, { width: WIDTH[column.xs] }]}>
                    <Text variant="labelSmall" style={{ color: palette.textSecondary }}>
                      {column.label}
                    </Text>
                    {typeof value === 'string' || typeof value === 'number' ? (
                      <Text
                        style={{
                          color: column.muted ? palette.textSecondary : palette.textPrimary,
                        }}
                      >
                        {value}
                      </Text>
                    ) : (
                      (value ?? <Text style={{ color: palette.textSecondary }}>{'—'}</Text>)
                    )}
                  </View>
                );
              })}
            </View>
            {actions ? <View style={styles.actions}>{actions(row, index)}</View> : null}
            {footer?.(row)}
          </View>
        );
      })}
    </View>
  );
}

/** A value in bold, as web's <b> inside a cell. */
export function Strong({ children }: { children: React.ReactNode }) {
  const { palette } = useAppTheme();
  return <Text style={[styles.strong, { color: palette.textPrimary }]}>{children}</Text>;
}

const styles = StyleSheet.create({
  list: { gap: 8 },
  line: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  cells: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 6 },
  cell: { paddingRight: 8 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end' },
  strong: { fontFamily: fonts.semiBold },
});
