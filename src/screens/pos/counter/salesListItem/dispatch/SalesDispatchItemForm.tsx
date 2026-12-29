import React, { useState } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import type { SelectOption } from '../../../../../components/form/SelectField';
import { dictionary } from '../../../../../i18n';
import DispatchItemRow from './DispatchItemRow';
import type { DispatchFormValues } from './dispatchFormTypes';
import type { RowBalance } from './useDispatchBalances';

const tips = dictionary.tooltips;

type Props = {
  storeOptions: SelectOption[];
  balances: RowBalance[];
  onStoreChange: (index: number, storeId: number) => void;
};

// Port of live-repo pos/counter/salesListItem/dispatch/SalesDispatchItemForm.tsx: one row per
// sale item still to dispatch, with its store, available balance and dispatch quantity.
export default function SalesDispatchItemForm({ storeOptions, balances, onStoreChange }: Props) {
  const {
    control,
    getValues,
    setValue,
    formState: { errors },
  } = useFormContext<DispatchFormValues>();
  const items = useWatch({ control, name: 'items' });

  // Removed rows stay in the form (so the field paths stay stable) but are hidden, with their
  // quantity zeroed so the quantity > 0 submit filter drops them.
  const [removedRows, setRemovedRows] = useState<Set<number>>(() => new Set());
  // Raw text per row, kept apart from the numeric form value so a decimal such as "5." can be
  // typed (web keeps the same split).
  const [quantityInputs, setQuantityInputs] = useState<Record<number, string>>(() =>
    Object.fromEntries(getValues('items').map((item, index) => [index, String(item.quantity)]))
  );

  const visibleRows = items
    .map((item, index) => ({ item, index }))
    .filter(({ index }) => !removedRows.has(index));

  const handleQuantityChange = (index: number, value: string) => {
    setQuantityInputs((current) => ({ ...current, [index]: value }));
    const numeric = value === '' ? 0 : Number(value);
    setValue(`items.${index}.quantity`, Number.isNaN(numeric) ? 0 : numeric, {
      shouldValidate: true,
      shouldDirty: true,
    });
    // Revalidates the row's store (required once the quantity is above 0).
    setValue(`items.${index}.store_id`, getValues(`items.${index}.store_id`), {
      shouldValidate: true,
      shouldDirty: true,
    });
  };

  const handleRemoveItem = (index: number) => {
    setValue(`items.${index}.quantity`, 0, { shouldValidate: true, shouldDirty: true });
    setQuantityInputs((current) => ({ ...current, [index]: '' }));
    setRemovedRows((current) => new Set(current).add(index));
  };

  return (
    <>
      {visibleRows.map(({ item, index }) => {
        const unit = item.measurement_unit?.symbol || '';
        const rowErrors = errors.items?.[index];
        return (
          <DispatchItemRow
            key={item.sale_item_id}
            index={index}
            productName={item.product?.name ?? ''}
            productTooltip={tips.product}
            undispatched={`${unit} ${item.undispatched_quantity}`}
            storeOptions={storeOptions}
            storeId={item.store_id}
            storeError={rowErrors?.store_id?.message}
            isRetrieving={!!balances[index]?.isRetrieving}
            availableBalance={String(balances[index]?.available_balance ?? 0)}
            unitSymbol={unit}
            quantityText={quantityInputs[index] ?? ''}
            quantityError={rowErrors?.quantity?.message}
            canRemove={visibleRows.length > 1}
            onStoreChange={(storeId) => onStoreChange(index, storeId)}
            onQuantityChange={(text) => handleQuantityChange(index, text)}
            onRemove={() => handleRemoveItem(index)}
          />
        );
      })}
    </>
  );
}
