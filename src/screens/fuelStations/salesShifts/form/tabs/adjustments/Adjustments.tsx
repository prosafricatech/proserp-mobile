// Port of live-repo fuelStation/shifts/SaleShiftForm/tabs/adjustments/Adjustments.jsx: the form
// that adds a tank adjustment to the cashier, or edits one row: the fuel (among the cashier's
// pumps), a tank of that fuel, add (+) or subtract (-), the litres and a description.

import { yupResolver } from '@hookform/resolvers/yup';
import React from 'react';
import { type Resolver, useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, IconButton } from 'react-native-paper';
import * as yup from 'yup';
import { dictionary } from '../../../../../../i18n';
import { useAppTheme } from '../../../../../../theme/ThemeProvider';
import OperationSelector from '../../../../../projectManagement/shared/OperationSelector';
import ChoiceField from '../../fields/ChoiceField';
import NumberField from '../../fields/NumberField';
import TextValueField from '../../fields/TextValueField';
import { useShiftForm } from '../../ShiftFormContext';
import type { ShiftAdjustmentValue } from '../../shiftForm';
import type { CashierPumpProduct } from '../../shiftMath';

const t = dictionary.fuelStations.shifts;
const v = t.validation;
const tips = dictionary.tooltips;

type Values = {
  product_id: number | null;
  tank_id: number | null;
  operator: '+' | '-' | null;
  quantity: number | null;
  description: string | null;
};

const schema = yup.object({
  product_id: yup.number().required(v.productRequired).typeError(v.productRequired),
  tank_id: yup.number().required(v.tankRequired).typeError(v.tankRequired),
  operator: yup.string().required(v.operatorRequired).typeError(v.operatorRequired),
  description: yup.string().required(v.descriptionRequired).typeError(v.descriptionRequired),
  quantity: yup
    .number()
    .required(v.quantityRequired)
    .positive(v.quantityRequired)
    .typeError(v.quantityRequired),
});

const resolver = yupResolver(schema) as unknown as Resolver<Values>;

const EMPTY: Values = {
  product_id: null,
  tank_id: null,
  operator: null,
  quantity: null,
  description: null,
};

type Props = {
  cashierPumpProducts: CashierPumpProduct[];
  /** The row being edited; without it the form adds an adjustment. */
  adjustment?: ShiftAdjustmentValue;
  onSave: (adjustment: ShiftAdjustmentValue) => void;
  onClose?: () => void;
};

export default function Adjustments({ cashierPumpProducts, adjustment, onSave, onClose }: Props) {
  const { palette } = useAppTheme();
  const { station } = useShiftForm();
  const tanks = station.tanks ?? [];

  const {
    handleSubmit,
    reset,
    setValue,
    control,
    formState: { errors },
  } = useForm<Values>({
    resolver,
    defaultValues: adjustment
      ? {
          product_id: adjustment.product_id,
          tank_id: tanks.find((tank) => tank.id === adjustment.tank_id)?.id ?? null,
          operator: adjustment.operator,
          quantity: adjustment.quantity,
          description: adjustment.description,
        }
      : EMPTY,
  });

  const productId = useWatch({ control, name: 'product_id' });
  const tankId = useWatch({ control, name: 'tank_id' });
  const operator = useWatch({ control, name: 'operator' });
  const quantity = useWatch({ control, name: 'quantity' });
  const description = useWatch({ control, name: 'description' });

  // Web: the tanks of the chosen fuel among the cashier's pumps. Deviation: web fills this list
  // only when the fuel is picked again, so a row being edited offers no tanks until then; mobile
  // offers the chosen fuel's tanks from the start.
  const productTankIds = cashierPumpProducts.find((product) => product.id === productId)?.tankIds;
  const productTanks = tanks.filter((tank) => (productTankIds ?? []).includes(tank.id));

  const productOptions = cashierPumpProducts.map((product) => ({
    value: String(product.id),
    label: product.name,
  }));
  const tankOptions = productTanks.map((tank) => ({ value: String(tank.id), label: tank.name }));

  const pickProduct = (nextProductId: number | null) => {
    setValue('product_id', nextProductId, { shouldValidate: true, shouldDirty: true });
    // Web remounts the tank field empty but keeps the old tank in the values; mobile drops a
    // tank that does not hold the new fuel, so what is shown is what is saved.
    const nextTankIds =
      cashierPumpProducts.find((product) => product.id === nextProductId)?.tankIds ?? [];
    if (tankId !== null && !nextTankIds.includes(tankId)) {
      setValue('tank_id', null, { shouldDirty: true });
    }
  };

  // Web updateItems: add the adjustment, or replace the edited one; the add form empties again.
  const apply = (values: Values) => {
    onSave({
      product_id: values.product_id as number,
      tank_id: values.tank_id,
      operator: values.operator as '+' | '-',
      quantity: values.quantity as number,
      description: values.description,
    });
    reset(EMPTY);
  };

  return (
    <View style={[styles.form, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      <ChoiceField
        label={t.labels.fuel}
        options={productOptions}
        value={productId ? String(productId) : ''}
        error={errors.product_id?.message}
        clearable
        onChange={(option) => pickProduct(option ? Number(option.value) : null)}
      />
      <ChoiceField
        label={t.labels.tank}
        options={tankOptions}
        value={tankId ? String(tankId) : ''}
        error={errors.tank_id?.message}
        clearable
        onChange={(option) =>
          setValue('tank_id', option ? Number(option.value) : null, {
            shouldValidate: true,
            shouldDirty: true,
          })
        }
      />
      <OperationSelector
        label={t.labels.operator}
        value={operator}
        error={errors.operator?.message}
        onChange={(option) =>
          setValue('operator', option ? option.value : null, {
            shouldValidate: true,
            shouldDirty: true,
          })
        }
      />
      <NumberField
        label={t.labels.quantity}
        value={quantity}
        error={errors.quantity?.message}
        // Web: an emptied field counts as 0.
        onChange={(value) =>
          setValue('quantity', value ?? 0, { shouldValidate: true, shouldDirty: true })
        }
      />
      <TextValueField
        label={t.labels.description}
        value={description}
        multiline
        error={errors.description?.message}
        onChange={(text) =>
          setValue('description', text, { shouldValidate: true, shouldDirty: true })
        }
      />

      <View style={styles.actions}>
        {adjustment && onClose ? (
          <IconButton
            icon="close-box"
            iconColor={palette.success}
            accessibilityLabel={tips.closeEdit}
            onPress={onClose}
          />
        ) : null}
        <Button
          mode="contained"
          icon={adjustment ? 'check' : 'plus'}
          onPress={() => void handleSubmit(apply)()}
        >
          {adjustment ? t.buttons.done : t.buttons.add}
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { borderWidth: 1, borderRadius: 10, padding: 12, gap: 10 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 8 },
});
