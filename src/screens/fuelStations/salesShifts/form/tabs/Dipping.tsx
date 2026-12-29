// Port of live-repo fuelStation/shifts/SaleShiftForm/tabs/Dipping.jsx: the closing and the
// opening dipping, one reading per tank of the station's pumps, each behind a switch. When the
// previous shift has a closing dipping it is this shift's opening dipping, locked.

import React, { useState } from 'react';
import { useWatch } from 'react-hook-form';
import { Pressable, StyleSheet, View } from 'react-native';
import { Switch, Text } from 'react-native-paper';
import type {
  SalesShiftDetail,
  ShiftDippingReading,
} from '../../../../../api/modules/fuelStations/types';
import { dictionary, format } from '../../../../../i18n';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import NumberField from '../fields/NumberField';
import { useShiftForm } from '../ShiftFormContext';

const t = dictionary.fuelStations.shifts;

type Props = {
  shift?: SalesShiftDetail;
  /** Web isOpeningDippingLocked: the previous shift has a closing dipping. */
  openingLocked: boolean;
};

export default function Dipping({ shift, openingLocked }: Props) {
  const { palette } = useAppTheme();
  const { form, station, markChanged } = useShiftForm();
  const { control, getValues, setValue } = form;
  const dippingBefore = useWatch({ control, name: 'dipping_before' });
  const dippingAfter = useWatch({ control, name: 'dipping_after' });
  const before = Array.isArray(dippingBefore) ? dippingBefore : [];
  const after = Array.isArray(dippingAfter) ? dippingAfter : [];

  // Web turns a switch on for a shift that has that dipping; mobile also for readings already
  // in the form (a restored draft, or the previous shift's closing dipping).
  const [closingOn, setClosingOn] = useState(() => !!shift?.closing_dipping || after.length > 0);
  const [openingOn, setOpeningOn] = useState(() => !!shift?.opening_dipping || before.length > 0);
  // Web: the opening switch turns on once the previous shift's closing dipping arrives.
  if (openingLocked && !openingOn) setOpeningOn(true);

  // Web: one card per tank of the station's pumps, in pump order.
  const tanks = (station.fuel_pumps ?? []).reduce<{ id: number; name: string }[]>((list, pump) => {
    if (list.some((tank) => tank.id === pump.tank_id)) return list;
    const name =
      station.tanks?.find((tank) => tank.id === pump.tank_id)?.name ||
      format(t.labels.tankId, { id: pump.tank_id });
    return [...list, { id: pump.tank_id, name }];
  }, []);

  // Deviation: web writes each reading at the tank's position in the list and leaves a null
  // there when a reading is emptied; mobile keeps the readings by tank and drops an emptied one.
  const changeReading = (
    field: 'dipping_before' | 'dipping_after',
    tankId: number,
    value: number | null
  ) => {
    const current = getValues(field) ?? [];
    const existing = current.find((reading) => reading?.tank_id === tankId);
    let next: ShiftDippingReading[];
    if (value === null) {
      next = current.filter((reading) => reading?.tank_id !== tankId);
    } else {
      const reading: ShiftDippingReading = {
        ...(existing?.id ? { id: existing.id } : {}),
        tank_id: tankId,
        reading: value,
        product_id: station.fuel_pumps?.find((pump) => pump.tank_id === tankId)
          ?.product_id as number,
      };
      next = existing
        ? current.map((item) => (item?.tank_id === tankId ? reading : item))
        : [...current, reading];
    }
    setValue(field, next, { shouldValidate: true, shouldDirty: true });
    markChanged();
  };

  const toggle = (field: 'dipping_before' | 'dipping_after', on: boolean) => {
    if (field === 'dipping_after') setClosingOn(on);
    else setOpeningOn(on);
    if (!on) {
      setValue(field, []);
      markChanged();
    }
  };

  const renderFields = (field: 'dipping_before' | 'dipping_after') => {
    const readings = field === 'dipping_before' ? before : after;
    const locked = field === 'dipping_before' && openingLocked;
    return tanks.map((tank) => {
      // Deviation: web shows a reading of 0 as an empty field; mobile shows the 0.
      const reading = readings.find((item) => item?.tank_id === tank.id)?.reading;
      return (
        <View
          key={tank.id}
          style={[styles.card, { borderColor: palette.divider, backgroundColor: palette.paper }]}
        >
          <NumberField
            label={tank.name}
            value={reading ?? ''}
            disabled={locked}
            onChange={(value) => changeReading(field, tank.id, value)}
          />
        </View>
      );
    });
  };

  const renderSwitch = (
    field: 'dipping_before' | 'dipping_after',
    label: string,
    value: boolean,
    disabled = false
  ) => (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      onPress={() => toggle(field, !value)}
      style={styles.switchRow}
    >
      <Switch
        value={value}
        disabled={disabled}
        onValueChange={(on) => toggle(field, on)}
        importantForAccessibility="no"
      />
      <Text style={{ color: disabled ? palette.textSecondary : palette.textPrimary }}>{label}</Text>
    </Pressable>
  );

  return (
    <View style={styles.container}>
      {renderSwitch('dipping_after', t.labels.closingDipping, closingOn)}
      {closingOn ? renderFields('dipping_after') : null}

      <View style={styles.spacer} />

      {renderSwitch('dipping_before', t.labels.openingDipping, openingOn, openingLocked)}
      {openingOn ? renderFields('dipping_before') : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 10 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  card: { borderWidth: 1, borderRadius: 10, padding: 12 },
  spacer: { height: 12 },
});
