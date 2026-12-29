import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type { Organization } from '../../../../../auth/types';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';

// Building blocks of the store tabs' ONSCREEN documents (web *OnScreen.jsx): a centred title
// and number, label/value blocks in the header colour, and MUI tables as native tables.

export function useDocumentColors(organization: Organization) {
  const { palette, isDark } = useAppTheme();
  return {
    palette,
    // Web: theme.type === 'dark' ? '#29f096' : main_color.
    header: isDark ? '#29f096' : organization.settings?.main_color || '#2113AD',
    main: organization.settings?.main_color || '#2113AD',
    contrast: organization.settings?.contrast_text || '#FFFFFF',
  };
}

export function DocumentTitle({
  title,
  number,
  organization,
}: {
  title: string;
  number: string;
  organization: Organization;
}) {
  const { palette, header } = useDocumentColors(organization);
  return (
    <View style={styles.center}>
      <Text style={[styles.title, { color: header }]}>{title}</Text>
      <Text style={[styles.number, { color: palette.textPrimary }]}>{number}</Text>
    </View>
  );
}

export function DocumentInfo({
  label,
  value,
  organization,
  hint,
}: {
  label: string;
  value: React.ReactNode;
  organization: Organization;
  // Web wraps some labels in a Tooltip.
  hint?: string;
}) {
  const { palette, header } = useDocumentColors(organization);
  return (
    <View style={styles.info}>
      <Text style={[styles.infoLabel, { color: header }]} accessibilityHint={hint}>
        {label}
      </Text>
      <Text style={{ color: palette.textPrimary }}>{value}</Text>
    </View>
  );
}

export function DocumentSectionTitle({
  title,
  organization,
}: {
  title: string;
  organization: Organization;
}) {
  const { header } = useDocumentColors(organization);
  return <Text style={[styles.section, { color: header }]}>{title}</Text>;
}

export type DocumentColumn = { key: string; label: string; flex: number; right?: boolean };
export type DocumentCell = { text: string; color?: string; bold?: boolean };

export function DocumentTable({
  columns,
  rows,
  emptyText,
  organization,
  footer,
}: {
  columns: DocumentColumn[];
  rows: DocumentCell[][];
  emptyText: string;
  organization: Organization;
  footer?: React.ReactNode;
}) {
  const { palette, main, contrast } = useDocumentColors(organization);
  return (
    <View style={[styles.table, { borderColor: palette.divider }]}>
      <View style={[styles.row, { backgroundColor: main }]}>
        {columns.map((column) => (
          <Text
            key={column.key}
            style={[
              styles.cell,
              styles.headerCell,
              { flex: column.flex, color: contrast },
              column.right && styles.right,
            ]}
          >
            {column.label}
          </Text>
        ))}
      </View>
      {rows.map((cells, index) => (
        <View
          key={index}
          style={[
            styles.row,
            { backgroundColor: index % 2 === 1 ? palette.background : palette.paper },
          ]}
        >
          {cells.map((cell, cellIndex) => (
            <Text
              key={columns[cellIndex]?.key ?? cellIndex}
              style={[
                styles.cell,
                { flex: columns[cellIndex]?.flex ?? 1, color: cell.color ?? palette.textPrimary },
                columns[cellIndex]?.right && styles.right,
                cell.bold && styles.bold,
              ]}
            >
              {cell.text}
            </Text>
          ))}
        </View>
      ))}
      {rows.length === 0 ? (
        <Text style={[styles.empty, { color: palette.textSecondary }]}>{emptyText}</Text>
      ) : null}
      {footer}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', gap: 4 },
  title: { fontFamily: fonts.bold, fontSize: 22, textAlign: 'center' },
  number: { fontFamily: fonts.bold, fontSize: 16, textAlign: 'center' },
  info: { gap: 2, minWidth: '45%', flexGrow: 1 },
  infoLabel: { fontFamily: fonts.semiBold, fontSize: 13 },
  section: { fontFamily: fonts.semiBold, fontSize: 16, textAlign: 'center' },
  table: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 8, overflow: 'hidden' },
  row: { flexDirection: 'row' },
  cell: { paddingHorizontal: 8, paddingVertical: 10, fontSize: 13 },
  headerCell: { fontFamily: fonts.semiBold },
  right: { textAlign: 'right' },
  bold: { fontFamily: fonts.bold },
  empty: { textAlign: 'center', paddingVertical: 24 },
});
