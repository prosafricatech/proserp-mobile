// Port of the head of live-repo SaleShiftForm.jsx: the sales outlet shift (the team), the shift
// start and the shift end the team's times give (read only), then "Select Cashiers".
// - A team with a start time starts on the chosen day at that time (handleShiftChange,
//   combineDateTime); its end time sets the end, on the next day when it is earlier.
// - Without FUEL_SALES_SHIFTS_BACKDATE the start can go back to yesterday only; with it, to the
//   organization's recording start date.

import dayjs from 'dayjs';
import React, { useEffect } from 'react';
import { useFormState, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type { FuelShiftTeam } from '../../../../api/modules/fuelStations/types';
import { useAuth } from '../../../../auth/AuthProvider';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import ChoiceField from './fields/ChoiceField';
import MultiSelectField from './fields/MultiSelectField';
import { useShiftForm } from './ShiftFormContext';
import { newCashier, teamShiftEnd, teamShiftStart } from './shiftForm';

const t = dictionary.fuelStations.shifts;

const SET = { shouldValidate: true, shouldDirty: true } as const;

export function ShiftPeriodFields() {
  const { form, station, markChanged } = useShiftForm();
  const { control, getValues, setValue } = form;
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const teamId = useWatch({ control, name: 'sales_outlet_shift_id' });
  const shiftStart = useWatch({ control, name: 'shift_start' });
  const shiftEnd = useWatch({ control, name: 'shift_end' });
  const { errors } = useFormState({
    control,
    name: ['sales_outlet_shift_id', 'shift_start', 'shift_end'],
  });

  const teams = station.shifts ?? [];
  const team = teams.find((item) => item.id === teamId) ?? null;
  const canBackdate = checkOrganizationPermission([PERMISSIONS.FUEL_SALES_SHIFTS_BACKDATE]);
  const minDate = canBackdate
    ? (authOrganization?.organization.recording_start_date ?? null)
    : dayjs().subtract(1, 'day').startOf('day').toISOString();

  // Web: the end follows the start and the team (also for a shift that opens for editing).
  useEffect(() => {
    if (!shiftStart || !team?.end_time) return;
    const end = teamShiftEnd(shiftStart, team);
    if (end && end !== getValues('shift_end')) setValue('shift_end', end, SET);
  }, [getValues, setValue, shiftStart, team]);

  // Web handleShiftChange: the team, then the start on the chosen day (today when none) at the
  // team's start time, and the end.
  const pickTeam = (next: FuelShiftTeam | null) => {
    setValue('sales_outlet_shift_id', next ? next.id : null, SET);
    if (next) {
      const day = getValues('shift_start') ?? dayjs().startOf('day').toISOString();
      const start = teamShiftStart(day, next);
      setValue('shift_start', start, SET);
      const end = teamShiftEnd(start, next);
      if (end) setValue('shift_end', end, SET);
    }
    markChanged();
  };

  // Web: the picked day at the team's start time (the picked time without one).
  const pickStart = (value: string | null) => {
    const start = value ? (team?.start_time ? teamShiftStart(value, team) : value) : null;
    setValue('shift_start', start, SET);
    if (start && team?.end_time) {
      const end = teamShiftEnd(start, team);
      if (end) setValue('shift_end', end, SET);
    }
    markChanged();
  };

  return (
    <View style={styles.container}>
      <ChoiceField
        label={t.labels.salesOutletShift}
        options={teams.map((item) => ({ value: String(item.id), label: item.name }))}
        value={teamId ? String(teamId) : ''}
        error={errors.sales_outlet_shift_id?.message}
        clearable
        onChange={(option) =>
          pickTeam(option ? (teams.find((item) => String(item.id) === option.value) ?? null) : null)
        }
      />
      <DateTimeInput
        label={t.labels.shiftStart}
        value={shiftStart}
        minDate={minDate}
        error={errors.shift_start?.message}
        onChange={pickStart}
      />
      <DateTimeInput
        label={t.labels.shiftEnd}
        value={shiftEnd}
        error={errors.shift_end?.message}
        disabled
        onChange={() => undefined}
      />
    </View>
  );
}

/** Web's "Select Cashiers": adding a cashier starts it empty; removing one drops its records. */
export function ShiftCashiersSelect({ isEdit }: { isEdit: boolean }) {
  const { palette } = useAppTheme();
  const { form, station, markChanged, lastClosingReadings } = useShiftForm();
  const { control, getValues, setValue } = form;
  const cashiers = useWatch({ control, name: 'cashiers' }) ?? [];

  const options = (station.cashiers ?? []).map((cashier) => ({
    value: cashier.id,
    label: cashier.name,
  }));
  const selected = options
    .filter((option) => cashiers.some((cashier) => cashier.id === option.value))
    .map((option) => option.value);
  const lastReadingsCount = Object.keys(lastClosingReadings ?? {}).length;

  // Web handleCashierChange (removeCashier, addCashiers).
  const changeCashiers = (ids: number[]) => {
    const current = getValues('cashiers') ?? [];
    const kept = current.filter((cashier) => ids.includes(cashier.id));
    const added = ids
      .filter((id) => !current.some((cashier) => cashier.id === id))
      .flatMap((id) => {
        const cashier = station.cashiers?.find((item) => item.id === id);
        return cashier ? [newCashier(cashier.id, cashier.name)] : [];
      });
    setValue('cashiers', [...kept, ...added], SET);
    markChanged();
  };

  return (
    <View style={styles.container}>
      <Text style={[styles.title, { color: palette.textPrimary }]}>{t.titles.selectCashiers}</Text>
      <MultiSelectField
        label={t.titles.selectCashiers}
        placeholder={t.labels.chooseCashiers}
        options={options}
        value={selected}
        onChange={changeCashiers}
      />
      {lastReadingsCount > 0 && !isEdit ? (
        <Text style={[styles.caption, { color: palette.textSecondary }]}>
          {format(t.hardcoded.lastReadingsLoaded, { count: lastReadingsCount })}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 10 },
  title: { fontFamily: fonts.bold, fontSize: 16 },
  caption: { fontSize: 12 },
});
