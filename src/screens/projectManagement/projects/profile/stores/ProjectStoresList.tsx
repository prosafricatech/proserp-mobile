// Port of live-repo projectManagement/projects/profile/stores/ProjectStoresList.tsx: the Stores
// tab, the project's inventory stores (project.stores), searched on the device by name, alias
// and description. Tapping a store opens its profile. The tab makes no request of its own.
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { Icon, Searchbar, Text } from 'react-native-paper';
import type { ProjectStore } from '../../../../../api/modules/projectManagement/types';
import { dictionary } from '../../../../../i18n';
import type { DrawerParamList } from '../../../../../navigation/AppDrawer';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { useProjectProfile } from '../ProjectProfileProvider';

const t = dictionary.projectManagement.core.profile;

const NO_STORES: ProjectStore[] = [];

export type ProjectStoresListProps = Record<string, never>;

export default function ProjectStoresList(_props: ProjectStoresListProps) {
  const { palette } = useAppTheme();
  const { project } = useProjectProfile();
  const navigation = useNavigation<NavigationProp<DrawerParamList>>();
  const [searchQuery, setSearchQuery] = useState('');

  const stores = Array.isArray(project.stores) ? project.stores : NO_STORES;

  const filteredStores = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return stores;
    return stores.filter(
      (store) =>
        store.name?.toLowerCase().includes(query) ||
        store.alias?.toLowerCase().includes(query) ||
        store.description?.toLowerCase().includes(query)
    );
  }, [stores, searchQuery]);

  return (
    <View style={styles.screen}>
      <Searchbar
        placeholder={dictionary.masters.common.search}
        value={searchQuery}
        onChangeText={setSearchQuery}
        style={[styles.search, { backgroundColor: palette.paper }]}
      />

      <FlatList
        data={filteredStores}
        keyExtractor={(store) => String(store.id)}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
        renderItem={({ item: store }) => (
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={store.name}
            accessibilityHint={dictionary.tooltips.openStore}
            onPress={() => navigation.navigate('StoreProfile', { id: store.id })}
            style={[styles.row, { borderColor: palette.divider, backgroundColor: palette.paper }]}
          >
            <Text style={[styles.name, { color: palette.textPrimary }]}>{store.name}</Text>
            <Icon source="chevron-right" size={20} color={palette.textSecondary} />
          </Pressable>
        )}
        // Web Alert (outlined, info).
        ListEmptyComponent={
          <Text style={[styles.empty, { color: palette.info, borderColor: palette.info }]}>
            {stores.length === 0 ? t.noStoresLinked : t.noStoresMatch}
          </Text>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 16, paddingTop: 12 },
  search: { marginBottom: 12 },
  list: { paddingBottom: 28 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 48,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  name: { flex: 1, fontFamily: fonts.semiBold, fontSize: 14 },
  empty: { borderWidth: 1, borderRadius: 8, padding: 12 },
});
