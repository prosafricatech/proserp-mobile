// The Asset Register's pickers, ports of the web selectors as the register uses them, on the
// shared PickerField (web's Autocomplete: searchable, with a clear button):
// - AssetProductPicker: live-repo productAndServices/products/ProductSelect.jsx with
//   allowedTypes, showType and addedProduct.
// - AssetStorePicker: live-repo procurement/stores/StoreSelector.jsx without allowSubStores.
// - AssetCostCenterPicker: live-repo masters/costCenters/CostCenterSelector.tsx, single select.
// Each shows a saved value (web defaultValue) even when its list leaves it out or is loading.

import React, { useMemo } from 'react';
import type {
  ProductOption,
  StoreOption,
} from '../../../../api/modules/processApproval/requisitions/services';
import { useAuth } from '../../../../auth/AuthProvider';
import { costCenterOptions } from '../../../../components/form/costCenterOptions';
import PickerField, {
  type PickerFieldOption,
} from '../../../../components/form/pickers/PickerField';
import {
  productOptionLabel,
  useProductOptions,
  useStoreOptions,
} from '../../../procurement/shared/useProcurementOptions';

const NO_PRODUCTS: ProductOption[] = [];
const NO_STORES: StoreOption[] = [];

/** A record the asset already points at (web defaultValue), named by `name` or `item_name`. */
export type SavedRef = {
  id?: number | null;
  name?: string | null;
  item_name?: string | null;
} | null;

const savedLabel = (saved: SavedRef | undefined, value: number | null | undefined) =>
  saved?.id != null && saved.id === value ? (saved.name ?? saved.item_name ?? '') : undefined;

type ProductPickerProps = {
  label: string;
  /** The chosen product's id. */
  value: number | null;
  onChange: (product: ProductOption | null) => void;
  /** Web allowedTypes: only products of these types are offered. */
  allowedTypes: readonly string[];
  /** Web showType: label the options "Name (Type)". */
  showType?: boolean;
  saved?: SavedRef;
  /** Web addedProduct: a product just created with ProductQuickAdd, offered (and chosen). */
  addedProduct?: ProductOption | null;
  disabled?: boolean;
  error?: string;
};

export function AssetProductPicker({
  label,
  value,
  onChange,
  allowedTypes,
  showType = true,
  saved,
  addedProduct = null,
  disabled,
  error,
}: ProductPickerProps) {
  const { data: products = NO_PRODUCTS, isLoading } = useProductOptions();

  // Callers pass constant arrays; a string key keeps the memo stable anyway.
  const typesKey = allowedTypes.join('|');
  const choices = useMemo(() => {
    const types = typesKey.split('|');
    // Web: the added product is taken out of the list and appended, whatever its type.
    const allowed = products.filter(
      (product) => product.id !== addedProduct?.id && !!product.type && types.includes(product.type)
    );
    return addedProduct?.id ? [...allowed, addedProduct] : allowed;
  }, [products, addedProduct, typesKey]);

  const options: PickerFieldOption[] = useMemo(
    () =>
      choices.map((product) => ({
        key: String(product.id),
        label: productOptionLabel(product, showType),
      })),
    [choices, showType]
  );

  const chosen =
    value != null
      ? (choices.find((product) => product.id === value) ??
        products.find((product) => product.id === value))
      : undefined;

  return (
    <PickerField
      label={label}
      options={options}
      selectedKey={value != null ? String(value) : null}
      selectedLabel={chosen ? productOptionLabel(chosen, showType) : savedLabel(saved, value)}
      onSelect={(key) =>
        onChange(key ? (choices.find((product) => String(product.id) === key) ?? null) : null)
      }
      loading={isLoading}
      disabled={disabled}
      error={error}
    />
  );
}

type StorePickerProps = {
  label: string;
  value: number | null;
  onChange: (store: StoreOption | null) => void;
  saved?: SavedRef;
  error?: string;
};

/**
 * Web StoreSelector without allowSubStores lists the store options as they come: the main
 * stores (GET /store_options?mainOnly=true), not their sub-stores. Web drops repeated ids.
 */
export function AssetStorePicker({ label, value, onChange, saved, error }: StorePickerProps) {
  const { data: stores = NO_STORES, isLoading } = useStoreOptions();

  const choices = useMemo(() => {
    const seen = new Set<number>();
    return stores.filter((store) => {
      if (!store?.id || seen.has(store.id)) return false;
      seen.add(store.id);
      return true;
    });
  }, [stores]);

  const options: PickerFieldOption[] = useMemo(
    () => choices.map((store) => ({ key: String(store.id), label: store.name })),
    [choices]
  );

  const chosen = value != null ? choices.find((store) => store.id === value) : undefined;

  return (
    <PickerField
      label={label}
      options={options}
      selectedKey={value != null ? String(value) : null}
      selectedLabel={chosen?.name ?? savedLabel(saved, value)}
      onSelect={(key) =>
        onChange(key ? (choices.find((store) => String(store.id) === key) ?? null) : null)
      }
      loading={isLoading}
      error={error}
    />
  );
}

type CostCenterPickerProps = {
  label: string;
  value: number | null;
  onChange: (costCenterId: number | null) => void;
  saved?: SavedRef;
  error?: string;
};

/** The signed-in user's cost centers (web authOrganization.costCenters), grouped like web. */
export function AssetCostCenterPicker({
  label,
  value,
  onChange,
  saved,
  error,
}: CostCenterPickerProps) {
  const { authOrganization } = useAuth();
  const costCenters = authOrganization?.costCenters;

  const options: PickerFieldOption[] = useMemo(
    () =>
      costCenterOptions(costCenters ?? []).map((option) => ({
        key: option.value,
        label: option.label,
        description: option.description,
      })),
    [costCenters]
  );

  const chosen = value != null ? options.find((option) => option.key === String(value)) : undefined;

  return (
    <PickerField
      label={label}
      options={options}
      selectedKey={value != null ? String(value) : null}
      selectedLabel={chosen?.label ?? savedLabel(saved, value)}
      onSelect={(key) => onChange(key ? Number(key) : null)}
      error={error}
    />
  );
}
