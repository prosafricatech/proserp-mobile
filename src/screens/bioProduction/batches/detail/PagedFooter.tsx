// Port of PagedFooter in live-repo bioProduction/batches/BatchTables.tsx (MUI TablePagination:
// rows per page 10, 25 or 50, the range shown and the page buttons). Paper's
// DataTable.Pagination reads its button labels in English only, so the row is built here with
// the dictionary's words.

import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, IconButton, Menu, Text } from 'react-native-paper';
import { dictionary, format } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';

const t = dictionary.bioProduction.batches.mobile.pagination;

const PER_PAGE = [10, 25, 50];

type PagedFooterProps = {
  /** 0-based, like web. */
  page: number;
  limit: number;
  total: number;
  onPageChange: (page: number) => void;
  onLimitChange: (limit: number) => void;
};

export default function PagedFooter({
  page,
  limit,
  total,
  onPageChange,
  onLimitChange,
}: PagedFooterProps) {
  const { palette } = useAppTheme();
  const [menuOpen, setMenuOpen] = useState(false);

  const from = total === 0 ? 0 : page * limit + 1;
  const to = Math.min(total, (page + 1) * limit);
  const last = Math.max(0, Math.ceil(total / limit) - 1);

  return (
    <View style={styles.footer}>
      <View style={styles.perPage}>
        <Text style={[styles.text, { color: palette.textSecondary }]}>{t.perPage}</Text>
        <Menu
          visible={menuOpen}
          onDismiss={() => setMenuOpen(false)}
          anchor={
            <Button
              compact
              icon="menu-down"
              contentStyle={styles.menuButton}
              accessibilityLabel={t.perPage}
              onPress={() => setMenuOpen(true)}
            >
              {String(limit)}
            </Button>
          }
        >
          {PER_PAGE.map((option) => (
            <Menu.Item
              key={option}
              title={String(option)}
              onPress={() => {
                setMenuOpen(false);
                onLimitChange(option);
              }}
            />
          ))}
        </Menu>
      </View>
      <View style={styles.pages}>
        <Text style={[styles.text, { color: palette.textSecondary }]}>
          {format(t.range, {
            from: from.toLocaleString(),
            to: to.toLocaleString(),
            total: total.toLocaleString(),
          })}
        </Text>
        <IconButton
          icon="chevron-left"
          accessibilityLabel={t.previous}
          disabled={page <= 0}
          onPress={() => onPageChange(page - 1)}
        />
        <IconButton
          icon="chevron-right"
          accessibilityLabel={t.next}
          disabled={page >= last}
          onPress={() => onPageChange(page + 1)}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'flex-end',
    columnGap: 8,
  },
  perPage: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  menuButton: { flexDirection: 'row-reverse', minHeight: 44 },
  pages: { flexDirection: 'row', alignItems: 'center' },
  text: { fontSize: 13 },
});
