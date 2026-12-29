// Mobile stand-in for the quantity field of web's line forms (InventoryInputsItemForm,
// ByProductsItemForm, OutputsItemForm): the comma-separated quantity with the unit Select web
// puts in its end adornment once a product and its unit are set. The unit list is the product's
// secondary units and primary unit, or its legacy unit (web combinedUnits).

import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { MfgUnitOption } from '../../../../../api/modules/manufacturing/types';
import { SelectInput } from '../../../../../components/form/SelectField';
import { dictionary } from '../../../../../i18n';
import NumberField from './NumberField';

type Props = {
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  error?: string;
  units: MfgUnitOption[];
  unitId: number | null;
  onUnitChange: (unit: MfgUnitOption) => void;
};

export default function QuantityUnitField({
  label,
  value,
  onChange,
  error,
  units,
  unitId,
  onUnitChange,
}: Props) {
  const showUnits = !!unitId && units.length > 0;

  return (
    <View style={styles.row}>
      <View style={styles.grow}>
        <NumberField label={label} value={value} onChange={onChange} error={error} />
      </View>
      {showUnits ? (
        <View style={styles.unit}>
          <SelectInput
            label={dictionary.tooltips.unit}
            options={units.map((unit) => ({
              value: String(unit.id),
              label: unit.unit_symbol ?? unit.symbol ?? String(unit.id),
            }))}
            value={String(unitId)}
            onChange={(option) => {
              const unit = units.find((candidate) => String(candidate.id) === option.value);
              if (unit) onUnitChange(unit);
            }}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  grow: { flex: 1 },
  unit: { width: 112 },
});
