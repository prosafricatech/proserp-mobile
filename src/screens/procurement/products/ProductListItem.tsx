import { Image } from 'expo-image';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, Text } from 'react-native-paper';
import type { Product } from '../../../api/modules/procurement/products/types';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import ProductItemActions from './ProductItemActions';
import ProductListItemTabs from './ProductListItemTabs';

const t = dictionary.procurement.products.list.labels;
const tips = dictionary.tooltips;

// Web Avatar: the main photo, or the first letter of the name.
function ProductAvatar({ product }: { product: Product }) {
  const { palette } = useAppTheme();
  const uri = product.main_photo?.full_path;
  if (uri) {
    return <Image source={{ uri }} style={styles.avatar} contentFit="cover" />;
  }
  return (
    <View style={[styles.avatar, styles.initial, { backgroundColor: palette.divider }]}>
      <Text style={[styles.initialText, { color: palette.textPrimary }]}>
        {product.name?.charAt(0)?.toUpperCase()}
      </Text>
    </View>
  );
}

// Port of live-repo products/productsListItem/ProductListItem.jsx: an accordion whose summary
// shows the product, and whose details hold the actions and (Inventory only) the tabs.
export default function ProductListItem({ product }: { product: Product }) {
  const { palette } = useAppTheme();
  const [expanded, setExpanded] = useState(false);
  const unit = product.measurement_unit
    ? `${product.measurement_unit.name} (${product.measurement_unit.symbol})`
    : '';

  return (
    <View style={[styles.card, { backgroundColor: palette.paper, borderColor: palette.divider }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        onPress={() => setExpanded((value) => !value)}
        style={styles.summary}
      >
        <Icon
          source={expanded ? 'minus-box-outline' : 'plus-box-outline'}
          size={22}
          color={expanded ? palette.primary : palette.textSecondary}
        />
        <ProductAvatar product={product} />
        <View style={styles.body}>
          <Text
            style={[styles.name, { color: palette.textPrimary }]}
            accessibilityLabel={`${t.name}: ${product.name}`}
          >
            {product.name}
          </Text>
          <Text
            numberOfLines={1}
            style={{ color: palette.textSecondary }}
            accessibilityLabel={`${t.itemType}: ${product.type}`}
          >
            {product.type}
          </Text>
          <View style={styles.meta}>
            <Text
              numberOfLines={1}
              style={[styles.metaText, { color: palette.textPrimary }]}
              accessibilityLabel={`${t.primaryMeasurementUnit}: ${unit}`}
            >
              {unit}
            </Text>
            <Text
              style={[styles.metaText, { color: palette.textPrimary }]}
              accessibilityLabel={`${t.category}: ${product.category?.name ?? ''}`}
            >
              {product.category?.name}
            </Text>
          </View>
          {product.description ? (
            <Text
              variant="bodySmall"
              style={{ color: palette.textSecondary }}
              accessibilityLabel={`${tips.description}: ${product.description}`}
            >
              {product.description}
            </Text>
          ) : null}
        </View>
      </Pressable>

      {expanded ? (
        <View style={[styles.details, { borderColor: palette.divider }]}>
          <ProductItemActions product={product} />
          {product.type === 'Inventory' ? <ProductListItemTabs product={product} /> : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, marginBottom: 10, overflow: 'hidden' },
  summary: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 12 },
  avatar: { width: 44, height: 44, borderRadius: 8 },
  initial: { alignItems: 'center', justifyContent: 'center' },
  initialText: { fontFamily: fonts.bold, fontSize: 18 },
  body: { flex: 1, gap: 2 },
  name: { fontFamily: fonts.semiBold, fontSize: 15 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 2, marginTop: 2 },
  metaText: { fontSize: 14 },
  details: { borderTopWidth: 1, paddingHorizontal: 12, paddingBottom: 12 },
});
