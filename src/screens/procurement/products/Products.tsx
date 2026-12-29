import React, { useState } from 'react';
import { productsApi } from '../../../api/modules/procurement/products/services';
import type { Product } from '../../../api/modules/procurement/products/types';
import { useAuth } from '../../../auth/AuthProvider';
import ProsRqList from '../../../components/list/ProsRqList';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import ProductActionTail from './ProductActionTail';
import ProductListItem from './ProductListItem';
import ProductsAccessGate from './ProductsAccessGate';
import { ScreenNoticeProvider } from './ScreenNotice';
import { productKeys, useOrganizationId } from './productsShared';

type Filters = Record<string, never>;
const emptyFilters: Filters = {};

// Port of live-repo products/ProductsList.jsx: searchable, paginated products; the action
// tail (new, merge, Excel) only with PRODUCTS_CREATE.
function ProductsList() {
  const organizationId = useOrganizationId();
  const { checkOrganizationPermission } = useAuth();
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const canCreate = checkOrganizationPermission([PERMISSIONS.PRODUCTS_CREATE]);

  return (
    <ProsRqList<Product, Filters>
      title={dictionary.procurement.products.form.labels.listHeader}
      queryKey={productKeys.list(organizationId)}
      fetchPage={productsApi.list}
      filters={filters}
      emptyFilters={emptyFilters}
      onFiltersChange={setFilters}
      actionTail={canCreate ? <ProductActionTail /> : undefined}
      renderItem={(product) => <ProductListItem product={product} />}
      keyExtractor={(product) => String(product.id)}
      pageSize={10}
    />
  );
}

// Port of live-repo productAndServices/products/Products.tsx (web route /procurement/products).
export function Products() {
  return (
    <ProductsAccessGate
      permissions={[
        PERMISSIONS.PRODUCTS_CREATE,
        PERMISSIONS.PRODUCTS_READ,
        PERMISSIONS.PRODUCTS_EDIT,
      ]}
    >
      <ScreenNoticeProvider>
        <ProductsList />
      </ScreenNoticeProvider>
    </ProductsAccessGate>
  );
}
