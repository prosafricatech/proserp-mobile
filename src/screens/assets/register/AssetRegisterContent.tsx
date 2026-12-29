// Port of live-repo assets/register/AssetRegister.tsx below its page gates (AssetRegister.tsx):
// the asset register, searchable and paged (10 a page, like web's JumboRqList), under web's
// "Asset Register" title with AssetRegisterActionTail beside it. Web's toolbar filters apply at
// once and send 'all' when unset: the status here is a chip row that applies at once; the
// category and store sit in the filter sheet, and the ones in use show under the status row with
// a clear button. Web's LedgerSelectProvider, ProductsSelectProvider and EmployeesProvider only
// feed the dialogs, whose pickers load their own options.

import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Chip } from 'react-native-paper';
import {
  assetRegisterApi,
  type AssetRegisterFilters,
  type AssetStatusFilter,
} from '../../../api/modules/assets/register/services';
import type { AssetDetail } from '../../../api/modules/assets/types';
import type { ProductCategoryOption } from '../../../api/modules/procurement/productCategories/types';
import { useAuth } from '../../../auth/AuthProvider';
import PickerField from '../../../components/form/pickers/PickerField';
import ProsRqList from '../../../components/list/ProsRqList';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { useProductCategoryOptions } from '../../procurement/productCategories/productCategoriesShared';
import { useStoreOptions } from '../../procurement/shared/useProcurementOptions';
import { assetKeys } from '../assetQueries';
import AssetRegisterActionTail from './AssetRegisterActionTail';
import AssetRegisterListItem from './AssetRegisterListItem';
import { AssetStorePicker } from './shared/AssetPickers';

const t = dictionary.assets.register;
const labels = t.list.labels;

type Filters = AssetRegisterFilters;

// Web's queryParams: every filter 'all'.
const NO_FILTERS: Filters = { product_category_id: 'all', store_id: 'all', status: 'all' };

// Web's status select, in its order.
const STATUS_FILTERS: { value: AssetStatusFilter; label: string }[] = [
  { value: 'all', label: labels.allStatuses },
  { value: 'active', label: t.list.status.active },
  { value: 'under_maintenance', label: t.list.status.under_maintenance },
  { value: 'draft', label: t.list.status.draft },
  { value: 'disposed', label: t.list.status.disposed },
];

const NO_CATEGORIES: ProductCategoryOption[] = [];

export default function AssetRegisterContent() {
  const { authOrganization } = useAuth();
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);

  return (
    <ProsRqList<AssetDetail, Filters>
      title={labels.listHeader}
      queryKey={assetKeys.register.list(authOrganization?.organization.id)}
      fetchPage={assetRegisterApi.list}
      filters={filters}
      // The sheet holds the category and the store, so its "Clear filters" keeps the status.
      emptyFilters={{ ...filters, product_category_id: 'all', store_id: 'all' }}
      onFiltersChange={setFilters}
      actionTail={<AssetRegisterActionTail />}
      toolbar={<RegisterToolbar filters={filters} onChange={setFilters} />}
      filterContent={(value, onChange) => (
        <>
          <CategoryFilter
            value={value.product_category_id}
            onChange={(product_category_id) => onChange({ ...value, product_category_id })}
          />
          <AssetStorePicker
            label={labels.store}
            value={value.store_id === 'all' ? null : value.store_id}
            onChange={(store) => onChange({ ...value, store_id: store?.id ?? 'all' })}
          />
        </>
      )}
      renderItem={(asset) => <AssetRegisterListItem asset={asset} />}
      keyExtractor={(asset) => String(asset.id)}
      pageSize={10}
    />
  );
}

// ---------- Toolbar: the status row, then the sheet's filters in use ----------

function RegisterToolbar({
  filters,
  onChange,
}: {
  filters: Filters;
  onChange: (filters: Filters) => void;
}) {
  const { palette } = useAppTheme();
  const { data: categories = NO_CATEGORIES } = useProductCategoryOptions();
  const { data: stores } = useStoreOptions();

  const categoryId = filters.product_category_id;
  const storeId = filters.store_id;
  const categoryName =
    categoryId === 'all'
      ? ''
      : (categories.find((category) => category.id === categoryId)?.name ?? String(categoryId));
  const storeName =
    storeId === 'all'
      ? ''
      : (stores?.find((store) => store.id === storeId)?.name ?? String(storeId));

  return (
    <View style={styles.toolbar}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.statusRow}
        accessibilityLabel={labels.status}
      >
        {STATUS_FILTERS.map((option) => {
          const selected = filters.status === option.value;
          return (
            <Chip
              key={option.value}
              selected={selected}
              showSelectedCheck={false}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              hitSlop={6}
              onPress={() => onChange({ ...filters, status: option.value })}
              style={selected ? { backgroundColor: palette.primary } : null}
              textStyle={selected ? { color: palette.primaryContrast } : null}
            >
              {option.label}
            </Chip>
          );
        })}
      </ScrollView>

      {categoryId !== 'all' || storeId !== 'all' ? (
        <View style={styles.chips}>
          {categoryId !== 'all' ? (
            <Chip
              mode="outlined"
              onClose={() => onChange({ ...filters, product_category_id: 'all' })}
              closeIconAccessibilityLabel={t.mobile.clearFilter}
            >
              {`${labels.category}: ${categoryName}`}
            </Chip>
          ) : null}
          {storeId !== 'all' ? (
            <Chip
              mode="outlined"
              onClose={() => onChange({ ...filters, store_id: 'all' })}
              closeIconAccessibilityLabel={t.mobile.clearFilter}
            >
              {`${labels.store}: ${storeName}`}
            </Chip>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

// ---------- Filter sheet ----------

// Web's category Autocomplete over the product category options; cleared is 'all'.
function CategoryFilter({
  value,
  onChange,
}: {
  value: number | 'all';
  onChange: (value: number | 'all') => void;
}) {
  const { data: categories = NO_CATEGORIES, isLoading } = useProductCategoryOptions();
  const chosen = value === 'all' ? undefined : categories.find((category) => category.id === value);

  return (
    <PickerField
      label={labels.category}
      options={categories.map((category) => ({ key: String(category.id), label: category.name }))}
      selectedKey={value === 'all' ? null : String(value)}
      selectedLabel={chosen?.name}
      onSelect={(key) => onChange(key ? Number(key) : 'all')}
      loading={isLoading}
    />
  );
}

const styles = StyleSheet.create({
  toolbar: { gap: 8 },
  statusRow: { flexDirection: 'row', gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
