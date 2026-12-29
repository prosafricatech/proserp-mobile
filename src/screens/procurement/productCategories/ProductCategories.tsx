import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ProgressBar } from 'react-native-paper';
import { productCategoriesApi } from '../../../api/modules/procurement/productCategories/services';
import type { ProductCategory } from '../../../api/modules/procurement/productCategories/types';
import ProsRqList from '../../../components/list/ProsRqList';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import ProductsAccessGate from '../products/ProductsAccessGate';
import { useOrganizationId } from '../products/productsShared';
import { ScreenNoticeProvider } from '../products/ScreenNotice';
import ProductCategoryActionTail from './ProductCategoryActionTail';
import ProductCategoryListItem from './ProductCategoryListItem';
import { productCategoryKeys, useProductCategoryOptions } from './productCategoriesShared';

type Filters = Record<string, never>;
const emptyFilters: Filters = {};

function ProductCategoriesList() {
  const organizationId = useOrganizationId();
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  // Web holds the list behind a LinearProgress until the category options (parent picker) load.
  const categoryOptionsQuery = useProductCategoryOptions();

  if (categoryOptionsQuery.isLoading) {
    return (
      <View style={styles.loading}>
        <ProgressBar indeterminate />
      </View>
    );
  }

  return (
    <ProsRqList<ProductCategory, Filters>
      title={dictionary.procurement.productCategories.list.labels.listHeader}
      queryKey={productCategoryKeys.list(organizationId)}
      fetchPage={productCategoriesApi.list}
      filters={filters}
      emptyFilters={emptyFilters}
      onFiltersChange={setFilters}
      actionTail={<ProductCategoryActionTail />}
      renderItem={(productCategory) => (
        <ProductCategoryListItem productCategory={productCategory} />
      )}
      keyExtractor={(productCategory) => String(productCategory.id)}
      pageSize={10}
    />
  );
}

// Port of live-repo productAndServices/productCategories/ProductCategories.tsx
// (web route /procurement/product_categories).
export function ProductCategories() {
  return (
    <ProductsAccessGate
      permissions={[
        PERMISSIONS.PRODUCT_CATEGORIES_CREATE,
        PERMISSIONS.PRODUCT_CATEGORIES_READ,
        PERMISSIONS.PRODUCT_CATEGORIES_EDIT,
      ]}
    >
      <ScreenNoticeProvider>
        <ProductCategoriesList />
      </ScreenNoticeProvider>
    </ProductsAccessGate>
  );
}

const styles = StyleSheet.create({
  loading: { padding: 16 },
});
