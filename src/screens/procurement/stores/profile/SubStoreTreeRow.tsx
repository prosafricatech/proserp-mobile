import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { IconButton, Menu, Text } from 'react-native-paper';
import type { Store } from '../../../../api/modules/procurement/stores/types';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';

export type TreeRow = { store: Store; depth: number; isMain: boolean };

const t = dictionary.procurementExtra.stores.profile;
const actions = dictionary.procurement.stores.list.actionsTitle.labels;

type Props = {
  row: TreeRow;
  expanded: boolean;
  active: boolean;
  onToggle: () => void;
  onSelect: () => void;
  onEdit: () => void;
  onDelete: () => void;
};

// Port of live-repo stores/[store_id]/SubStoreTreeItemLabel.jsx: one tree item. Tapping the
// name makes it the active store; sub-stores (not the main store) can be edited or deleted.
export default function SubStoreTreeRow({
  row: { store, depth, isMain },
  expanded,
  active,
  onToggle,
  onSelect,
  onEdit,
  onDelete,
}: Props) {
  const { palette } = useAppTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const hasChildren = (store.children ?? []).length > 0;

  return (
    <View
      style={[
        styles.row,
        { paddingLeft: 8 + depth * 20, borderColor: palette.divider },
        active ? { backgroundColor: palette.paper } : null,
      ]}
    >
      {hasChildren ? (
        <IconButton
          icon={expanded ? 'chevron-down' : 'chevron-right'}
          size={20}
          accessibilityLabel={format(expanded ? t.collapseStore : t.expandStore, {
            name: store.name,
          })}
          onPress={onToggle}
        />
      ) : (
        <View style={styles.spacer} />
      )}
      <Pressable
        style={styles.name}
        accessibilityRole="button"
        accessibilityState={{ selected: active }}
        onPress={onSelect}
      >
        <Text
          numberOfLines={1}
          style={[
            styles.label,
            { color: active ? palette.primary : palette.textPrimary },
            active ? styles.activeLabel : null,
          ]}
        >
          {store.name}
        </Text>
      </Pressable>
      {/* Web renders an empty menu for the main store; mobile leaves the button out. */}
      {!isMain ? (
        <Menu
          visible={menuOpen}
          onDismiss={() => setMenuOpen(false)}
          anchor={
            <IconButton
              icon="dots-vertical"
              accessibilityLabel={dictionary.tooltips.actions}
              onPress={() => setMenuOpen(true)}
            />
          }
        >
          <Menu.Item
            leadingIcon="pencil-outline"
            title={actions.edit}
            onPress={() => {
              setMenuOpen(false);
              onEdit();
            }}
          />
          <Menu.Item
            leadingIcon="delete-outline"
            title={actions.delete}
            titleStyle={{ color: palette.error }}
            onPress={() => {
              setMenuOpen(false);
              onDelete();
            }}
          />
        </Menu>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingRight: 4,
  },
  spacer: { width: 48 },
  name: { flex: 1, paddingVertical: 12 },
  label: { fontFamily: fonts.regular, fontSize: 14 },
  activeLabel: { fontFamily: fonts.semiBold },
});
