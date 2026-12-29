// The product and store pickers of the batch dialogs (InputDialog, HarvestDialog,
// ProduceDialog) and the daily-record form (RoundForm), ports of live-repo productAndServices/products/ProductSelect.jsx and
// procurement/stores/StoreSelector.jsx as those dialogs use them, and useRowsStock: the
// stock of every item row of InputDialog at once (web StockField per row).

import { useQueries } from '@tanstack/react-query';
import React from 'react';
import type {
  ProductOption,
  StoreOption,
} from '../../../api/modules/processApproval/requisitions/services';
import { useAuth } from '../../../auth/AuthProvider';
import {
  indentedStoreName,
  storeTreeIds,
  storeTreeOptions,
} from '../../../components/form/storeTree';
import {
  productOptionLabel,
  useProductOptions,
  useStoreOptions,
} from '../../procurement/shared/useProcurementOptions';
import BioSelect, { type BioOption } from './BioSelect';
import { stockFigures, stockQueryOptions } from './useAvailableStock';

const NO_PRODUCTS: ProductOption[] = [];
const NO_STORES: StoreOption[] = [];

type ProductPickerProps = {
  label: string;
  /** The chosen product's id. */
  value?: number | null;
  onChange: (product: ProductOption | null) => void;
  /** The farm's categories (useFarmCategories); null offers every category. */
  allowedCategoryIds?: number[] | null;
  allowedTypes?: string[];
  /** Only these products (a species' products), when given. */
  requiredProducts?: { id: number }[];
  error?: boolean | string;
  helperText?: string;
};

/**
 * Web ProductSelect: the product options kept to the allowed types and categories (and to the
 * required products), labelled "Name (Type)". A saved product the filters leave out is still
 * shown as chosen, as web's Autocomplete shows its value.
 */
export function ProductPicker({
  label,
  value,
  onChange,
  allowedCategoryIds,
  allowedTypes,
  requiredProducts,
  error,
  helperText,
}: ProductPickerProps) {
  const { data: products = NO_PRODUCTS, isLoading } = useProductOptions();

  let allowed = products;
  if (allowedCategoryIds && allowedCategoryIds.length > 0) {
    allowed = allowed.filter(
      (product) =>
        product.product_category_id != null &&
        allowedCategoryIds.includes(product.product_category_id)
    );
  }
  if (allowedTypes && allowedTypes.length > 0) {
    allowed = allowed.filter((product) => !!product.type && allowedTypes.includes(product.type));
  }
  if (requiredProducts) {
    allowed = allowed.filter((product) => requiredProducts.some((item) => item.id === product.id));
  }

  const chosen = value ? products.find((product) => product.id === value) : undefined;
  if (chosen && !allowed.includes(chosen)) allowed = [chosen, ...allowed];

  const options: BioOption[] = allowed.map((product) => ({
    value: product.id,
    label: productOptionLabel(product),
  }));

  return (
    <BioSelect
      label={label}
      loading={isLoading}
      options={options}
      value={value ?? ''}
      onChange={(id) => onChange(products.find((product) => product.id === Number(id)) ?? null)}
      error={error}
      helperText={helperText}
    />
  );
}

type StorePickerProps = {
  label: string;
  value?: number | null;
  onChange: (storeId: number | null) => void;
  /** The saved record's store, shown even when the list leaves it out (web defaultValue). */
  saved?: { id?: number; name: string } | null;
  /** Web includeStores = the user's stores, when they have any (InputDialog). */
  userStoresOnly?: boolean;
  error?: boolean | string;
  helperText?: string;
};

/**
 * Web StoreSelector with allowSubStores: every store followed by its sub-stores; with
 * `userStoresOnly`, kept to the user's stores and their sub-stores (web includeStores).
 */
export function StorePicker({
  label,
  value,
  onChange,
  saved,
  userStoresOnly = false,
  error,
  helperText,
}: StorePickerProps) {
  const { authOrganization } = useAuth();
  const { data: stores = NO_STORES, isLoading } = useStoreOptions();
  const userStores: StoreOption[] = userStoresOnly ? (authOrganization?.stores ?? []) : [];

  let choices = storeTreeOptions(stores);
  if (userStores.length > 0) {
    const includeIds = storeTreeIds(userStores);
    choices = choices.filter((store) => includeIds.has(store.id));
  }

  // Web indents sub-stores in the option list.
  const options: BioOption[] = choices.map((store) => ({
    value: store.id,
    label: indentedStoreName(store, '    '),
  }));
  if (saved?.id && !options.some((option) => option.value === saved.id)) {
    options.unshift({ value: saved.id, label: saved.name });
  }

  return (
    <BioSelect
      label={label}
      loading={isLoading}
      options={options}
      value={value ?? ''}
      onChange={(id) => onChange(id === '' ? null : Number(id))}
      error={error}
      helperText={helperText}
    />
  );
}

type StockRow = { productId?: number | null; unitId?: number | null };

type StockScope = { storeId?: number | null; costCenterId?: number | null; date?: string };

/**
 * The shared useAvailableStock for every item row at once (a hook cannot run once per row): the
 * same request, query key and figures. `usable` is what each row may issue on the date, in its
 * unit, or null until known.
 */
export function useRowsStock(rows: StockRow[], { storeId, costCenterId, date }: StockScope) {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const options = rows.map(({ productId, unitId }) =>
    stockQueryOptions(organizationId, { productId, unitId, storeId, costCenterId, date })
  );
  const results = useQueries({ queries: options });

  return results.map((result, index) => ({
    usable: stockFigures(result.data, {
      storeId,
      costCenterId,
      enabled: options[index].enabled,
    }).usable,
    isFetching: result.isFetching,
  }));
}
