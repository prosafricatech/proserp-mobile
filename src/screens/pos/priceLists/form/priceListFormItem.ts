import type {
  PriceListItem,
  PriceListProduct,
  PriceListUnit,
} from '../../../../api/modules/pos/priceLists/types';

// An item of the price list form. uid keeps a row's identity while other rows are edited or
// removed (web keys the rows by index).
export type FormItem = PriceListItem & { uid: string };

// What an item form hands back: the item and its row (-1 for the "Add Item" form).
export type CommittedItem = { index: number; item: PriceListItem };

export type PriceListItemFormHandle = {
  // Web handleSubmit(updateItems): validates, saves the item and resolves with it (null when
  // the form is invalid).
  commit: () => Promise<CommittedItem | null>;
  // Web dirtyFields: the product, price or bottom cap was changed.
  isDirty: () => boolean;
};

// Web: the product's secondary units, then its primary unit.
export const productUnitsOf = (product?: PriceListProduct | null): PriceListUnit[] => [
  ...(product?.secondary_units ?? []),
  ...(product?.primary_unit ? [product.primary_unit] : []),
];

// Web item.price.toLocaleString(): numbers are grouped, text from the backend stays as it is.
export const localeNumber = (value: number | string | null | undefined) =>
  typeof value === 'number' ? value.toLocaleString('en-US') : String(value ?? '');
