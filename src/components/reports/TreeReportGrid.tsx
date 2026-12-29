// Shared tree report table: mobile form of the MUI tables of live-repo accounts on-screen
// reports (Cash Flow, AP/AR Aging). A pinned description column with indented, expandable or
// linked rows; the figure columns scroll sideways (nothing scrolls when every column fits).
import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { Icon, Text } from 'react-native-paper';
import { fonts } from '../../theme/palette';
import { useAppTheme } from '../../theme/ThemeProvider';

export type GridCell = { text: string; color?: string; bold?: boolean };

export type GridRow = {
  key: string;
  label: string;
  // Tree level of the label (each step indents it).
  indent?: number;
  bold?: boolean;
  // Label and figures in this colour (e.g. contrast text on the organization's colour).
  color?: string;
  // Secondary text colour (web text.secondary ledger rows).
  muted?: boolean;
  // The label drawn as a link (web primary-coloured, clickable name).
  link?: boolean;
  background?: string;
  // Shows an expand / collapse chevron before the label.
  expanded?: boolean;
  // Leaves the chevron's room empty so the label lines up with expandable rows.
  chevronSpace?: boolean;
  onPress?: () => void;
  // Pressing a figure does the same as pressing the label (web clickable cells).
  figuresPressable?: boolean;
  accessibilityHint?: string;
  // null: a row without figures (section headings).
  cells: (GridCell | string)[] | null;
};

export type GridColumn = {
  key: string;
  label: string;
  // A smaller second line (e.g. the date range a period covers).
  sublabel?: string;
  align?: 'right' | 'center';
  // A divider on the column's left (web Total column and period borders).
  divider?: boolean;
  width?: number;
};

// A heading over several columns (web two-row head: a period over Debit / Credit / Net).
export type GridColumnGroup = { key: string; label?: string; sublabel?: string; span: number };

type Props = {
  leadingLabel?: string;
  columns: GridColumn[];
  groups?: GridColumnGroup[];
  rows: GridRow[];
  // Web draws no head when the table has a single figure column (Cash Flow without periods).
  showHeader?: boolean;
  headerBackground: string;
  headerColor: string;
  // Lines between heading cells (translucent white on the organization's colour).
  headerDivider?: string;
};

const COLUMN_WIDTH = 120;
const LABEL_MIN_WIDTH = 160;
const ROW_MIN_HEIGHT = 40;
const INDENT = 12;
const CHEVRON_SIZE = 18;
// The report screens pad their content by 16 on each side; the grid has a 1px border.
const SCREEN_GUTTER = 34;

const columnWidth = (column: GridColumn) => column.width ?? COLUMN_WIDTH;

export default function TreeReportGrid({
  leadingLabel = '',
  columns,
  groups,
  rows,
  showHeader = true,
  headerBackground,
  headerColor,
  headerDivider = 'rgba(255,255,255,0.4)',
}: Props) {
  const { palette } = useAppTheme();
  const { width } = useWindowDimensions();
  // Each row is as tall as its (possibly wrapped) label; the figure row follows that height.
  const [heights, setHeights] = useState<Record<string, number>>({});

  const figuresWidth = columns.reduce((sum, column) => sum + columnWidth(column), 0);
  const labelWidth = Math.max(LABEL_MIN_WIDTH, width - SCREEN_GUTTER - figuresWidth);

  const hasSublabels = columns.some((column) => !!column.sublabel);
  const columnHeadHeight = hasSublabels ? 60 : 40;
  const groupHeadHeight = groups?.length ? 56 : 0;
  const headerHeight = columnHeadHeight + groupHeadHeight;

  const measure = (key: string) => (event: LayoutChangeEvent) => {
    const height = Math.round(event.nativeEvent.layout.height);
    setHeights((current) => (current[key] === height ? current : { ...current, [key]: height }));
  };

  const textColor = (row: GridRow) =>
    row.color ?? (row.muted ? palette.textSecondary : palette.textPrimary);

  const groupWidth = (index: number) => {
    const start = (groups ?? []).slice(0, index).reduce((sum, group) => sum + group.span, 0);
    return columns
      .slice(start, start + (groups?.[index]?.span ?? 0))
      .reduce((sum, column) => sum + columnWidth(column), 0);
  };

  return (
    <View style={[styles.grid, { borderColor: palette.divider }]}>
      {/* Description column, kept in place while the figures scroll sideways. */}
      <View style={[styles.pinned, { width: labelWidth, borderColor: palette.divider }]}>
        {showHeader ? (
          <View
            style={[
              styles.headCell,
              {
                height: headerHeight,
                backgroundColor: headerBackground,
                borderBottomColor: palette.divider,
              },
            ]}
          >
            <Text style={[styles.bold, { color: headerColor }]}>{leadingLabel}</Text>
          </View>
        ) : null}
        {rows.map((row) => {
          const color = textColor(row);
          return (
            <Pressable
              key={row.key}
              disabled={!row.onPress}
              onPress={row.onPress}
              onLayout={measure(row.key)}
              accessibilityRole={row.onPress ? (row.link ? 'link' : 'button') : undefined}
              accessibilityState={
                row.expanded === undefined ? undefined : { expanded: row.expanded }
              }
              accessibilityHint={row.accessibilityHint}
              style={[
                styles.labelCell,
                {
                  paddingLeft: 8 + (row.indent ?? 0) * INDENT,
                  backgroundColor: row.background ?? palette.paper,
                  borderColor: palette.divider,
                },
              ]}
            >
              {row.expanded !== undefined ? (
                <Icon
                  source={row.expanded ? 'chevron-down' : 'chevron-right'}
                  size={CHEVRON_SIZE}
                  color={color}
                />
              ) : row.chevronSpace ? (
                <View style={styles.chevronSpace} />
              ) : null}
              <Text
                style={[
                  styles.label,
                  {
                    color: row.link ? palette.primary : color,
                    fontFamily: row.bold ? fonts.bold : fonts.regular,
                  },
                  row.link ? styles.link : null,
                ]}
              >
                {row.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <ScrollView horizontal bounces={false}>
        <View>
          {showHeader && groups?.length ? (
            <View style={styles.flexRow}>
              {groups.map((group, index) => (
                <View
                  key={group.key}
                  style={[
                    styles.headCell,
                    styles.centered,
                    {
                      width: groupWidth(index),
                      height: groupHeadHeight,
                      backgroundColor: headerBackground,
                      borderLeftWidth: 1,
                      borderLeftColor: headerDivider,
                      borderBottomColor: headerDivider,
                    },
                  ]}
                >
                  {group.label ? (
                    <Text style={[styles.bold, styles.center, { color: headerColor }]}>
                      {group.label}
                    </Text>
                  ) : null}
                  {group.sublabel ? (
                    <Text style={[styles.small, styles.center, { color: headerColor }]}>
                      {group.sublabel}
                    </Text>
                  ) : null}
                </View>
              ))}
            </View>
          ) : null}
          {showHeader ? (
            <View style={styles.flexRow}>
              {columns.map((column) => {
                const align = column.align === 'center' ? styles.center : styles.right;
                return (
                  <View
                    key={column.key}
                    style={[
                      styles.headCell,
                      column.align === 'center' ? styles.centered : styles.endAligned,
                      {
                        width: columnWidth(column),
                        height: columnHeadHeight,
                        backgroundColor: headerBackground,
                        borderLeftWidth: column.divider ? 1 : 0,
                        borderLeftColor: headerDivider,
                        borderBottomColor: palette.divider,
                      },
                    ]}
                  >
                    {column.label ? (
                      <Text style={[styles.bold, align, { color: headerColor }]}>
                        {column.label}
                      </Text>
                    ) : null}
                    {column.sublabel ? (
                      <Text numberOfLines={2} style={[styles.small, align, { color: headerColor }]}>
                        {column.sublabel}
                      </Text>
                    ) : null}
                  </View>
                );
              })}
            </View>
          ) : null}

          {rows.map((row) => {
            const color = textColor(row);
            const pressable = !!row.onPress && !!row.figuresPressable;
            return (
              <Pressable
                key={row.key}
                disabled={!pressable}
                onPress={row.onPress}
                accessibilityRole={pressable ? 'button' : undefined}
                accessibilityLabel={pressable ? row.label : undefined}
                accessibilityHint={pressable ? row.accessibilityHint : undefined}
                style={[
                  styles.flexRow,
                  {
                    height: heights[row.key] ?? ROW_MIN_HEIGHT,
                    backgroundColor: row.background ?? palette.paper,
                  },
                ]}
              >
                {columns.map((column, index) => {
                  const raw = row.cells?.[index];
                  const cell = typeof raw === 'string' ? { text: raw } : raw;
                  return (
                    <View
                      key={column.key}
                      style={[
                        styles.cell,
                        {
                          width: columnWidth(column),
                          borderColor: palette.divider,
                          borderLeftWidth: column.divider ? StyleSheet.hairlineWidth : 0,
                        },
                      ]}
                    >
                      {cell?.text ? (
                        <Text
                          numberOfLines={1}
                          adjustsFontSizeToFit
                          minimumFontScale={0.7}
                          style={[
                            styles.number,
                            {
                              color: cell.color ?? color,
                              fontFamily: row.bold || cell.bold ? fonts.bold : fonts.regular,
                            },
                          ]}
                        >
                          {cell.text}
                        </Text>
                      ) : null}
                    </View>
                  );
                })}
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', borderWidth: 1, borderRadius: 8, overflow: 'hidden' },
  pinned: { borderRightWidth: 1 },
  flexRow: { flexDirection: 'row' },
  headCell: {
    justifyContent: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderBottomWidth: 1,
  },
  centered: { alignItems: 'center' },
  endAligned: { alignItems: 'flex-end' },
  labelCell: {
    minHeight: ROW_MIN_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingRight: 8,
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  chevronSpace: { width: CHEVRON_SIZE },
  label: { flex: 1 },
  link: { textDecorationLine: 'underline' },
  cell: {
    justifyContent: 'center',
    paddingHorizontal: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  number: { textAlign: 'right', fontVariant: ['tabular-nums'] },
  right: { textAlign: 'right' },
  center: { textAlign: 'center' },
  bold: { fontFamily: fonts.bold },
  small: { fontSize: 11 },
});
