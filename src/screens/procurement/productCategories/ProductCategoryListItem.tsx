import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Text } from 'react-native-paper';
import type { ProductCategory } from '../../../api/modules/procurement/productCategories/types';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import ProductCategoryItemActions from './ProductCategoryItemActions';

const t = dictionary.procurement.productCategories;

// Port of live-repo productCategories/ProductCategoryListItem.tsx.
export default function ProductCategoryListItem({
  productCategory,
}: {
  productCategory: ProductCategory;
}) {
  const { palette } = useAppTheme();

  const detail = (label: string, value?: string | null) =>
    value ? (
      <View style={styles.detail} accessibilityLabel={`${label}: ${value}`}>
        <Text variant="labelSmall" style={{ color: palette.textSecondary }}>
          {label}
        </Text>
        <Text style={{ color: palette.textPrimary }}>{value}</Text>
      </View>
    ) : null;

  return (
    <Card mode="outlined" style={[styles.card, { backgroundColor: palette.paper }]}>
      <Card.Content style={styles.content}>
        <View style={styles.row}>
          <Text
            numberOfLines={1}
            style={[styles.name, { color: palette.textPrimary }]}
            accessibilityLabel={`${t.list.labels.categoryName}: ${productCategory.name}`}
          >
            {productCategory.name}
          </Text>
          <ProductCategoryItemActions productCategory={productCategory} />
        </View>
        {detail(t.form.labels.parentCategory, productCategory.parent?.name)}
        {detail(t.form.labels.description, productCategory.description)}
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 10, borderRadius: 12 },
  content: { gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  name: { flex: 1, fontFamily: fonts.semiBold, fontSize: 15 },
  detail: { gap: 2 },
});
