import React, { useState } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import type { DeliveryNoteItem } from '../../../../../api/modules/pos/sales/deliveryNotes/services';
import type { SelectOption } from '../../../../../components/form/SelectField';
import { dictionary } from '../../../../../i18n';
import DispatchItemRow from './DispatchItemRow';
import type { DispatchFormValues } from './dispatchFormTypes';
import type { RowBalance } from './useDispatchBalances';

const tips = dictionary.tooltips;

type Props = {
  // The delivery note's own items (web `items`), row for row with the form items.
  deliveryItems: DeliveryNoteItem[];
  storeOptions: SelectOption[];
  balances: RowBalance[];
  onStoreChange: (index: number, storeId: number) => void;
};

// Port of live-repo pos/counter/salesListItem/dispatch/SalesEditDispatchItemForm.tsx: the rows
// of a delivery note being edited. Removed rows keep their place with quantity 0, so the
// quantity > 0 submit filter leaves them out and the backend does not recreate them.
export default function SalesEditDispatchItemForm({
  deliveryItems,
  storeOptions,
  balances,
  onStoreChange,
}: Props) {
  const {
    control,
    getValues,
    setValue,
    formState: { errors },
  } = useFormContext<DispatchFormValues>();
  const items = useWatch({ control, name: 'items' });

  const [removedRows, setRemovedRows] = useState<Set<number>>(() => new Set());
  // Raw text per row, kept apart from the numeric form value so a decimal can be typed.
  const [quantityInputs, setQuantityInputs] = useState<Record<number, string>>(() =>
    Object.fromEntries(deliveryItems.map((item, index) => [index, String(item.quantity)]))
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
        const deliveryItem = deliveryItems[index];
        const rowErrors = errors.items?.[index];
        const originalStore = deliveryItem?.store;
        // Web shows the row's current store even when it is not one of the options.
        const rowStoreOptions =
          originalStore && !storeOptions.some((option) => option.value === String(originalStore.id))
            ? [{ value: String(originalStore.id), label: originalStore.name }, ...storeOptions]
            : storeOptions;
        const available = balances[index]?.available_balance;
        return (
          <DispatchItemRow
            key={`${item.product.id}-${index}`}
            index={index}
            productName={item.product.name}
            productTooltip={tips.dispatchedProduct}
            undispatched={`${deliveryItem?.sale_item?.measurement_unit?.symbol || ''} ${
              (deliveryItem?.sale_item?.undispatched_quantity ?? 0) + (deliveryItem?.quantity ?? 0)
            }`}
            storeOptions={rowStoreOptions}
            storeId={item.store_id}
            storeError={rowErrors?.store_id?.message}
            isRetrieving={!!balances[index]?.isRetrieving}
            // WEB-QUIRK: web shows `available_balance || ''`, so a zero balance shows blank.
            availableBalance={available ? String(available) : ''}
            unitSymbol={item.product.measurement_unit?.symbol || ''}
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
