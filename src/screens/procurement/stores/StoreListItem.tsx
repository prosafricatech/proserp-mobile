import { useNavigation, type NavigationProp } from '@react-navigation/native';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type { Store } from '../../../api/modules/procurement/stores/types';
import { dictionary } from '../../../i18n';
import type { DrawerParamList } from '../../../navigation/AppDrawer';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import StoreItemActions from './StoreItemActions';

const t = dictionary.procurement.stores.form.labels;

// Port of live-repo procurement/stores/StoreListItem.jsx: name (opens the store profile),
// alias and description, with the row actions on the right.
export default function StoreListItem({ store }: { store: Store }) {
  const { palette } = useAppTheme();
  const navigation = useNavigation<NavigationProp<DrawerParamList>>();

  return (
    <View style={[styles.row, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      <Pressable
        style={styles.body}
        accessibilityRole="link"
        accessibilityLabel={`${t.storeName}: ${store.name}`}
        onPress={() => navigation.navigate('StoreProfile', { id: store.id })}
      >
        <Text style={[styles.name, { color: palette.textPrimary }]}>{store.name}</Text>
        {store.alias ? (
          <Text
            numberOfLines={1}
            accessibilityLabel={`${dictionary.tooltips.symbol}: ${store.alias}`}
            style={{ color: palette.textSecondary }}
          >
            {store.alias}
          </Text>
        ) : null}
        {store.description ? (
          <Text
            numberOfLines={1}
            accessibilityLabel={`${t.description}: ${store.description}`}
            style={{ color: palette.textSecondary }}
          >
            {store.description}
          </Text>
        ) : null}
      </Pressable>
      <StoreItemActions store={store} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingLeft: 16,
    paddingVertical: 6,
  },
  body: { flex: 1, paddingVertical: 6, gap: 2 },
  name: { fontFamily: fonts.semiBold, fontSize: 14 },
});
