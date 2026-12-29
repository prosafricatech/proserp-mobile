// Port of live-repo fuelStation/shifts/SaleShiftForm/tabs/PumpReadings.jsx: the cashier's pumps
// (those no other cashier holds) and an opening and closing reading per pump. A pump with a
// closing reading in the previous shift opens with it, read only.

import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Divider, Text } from 'react-native-paper';
import { useFormState, useWatch } from 'react-hook-form';
import InlineAlert from '../../../../../components/common/InlineAlert';
import { dictionary, format } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import MultiSelectField, { type MultiOption } from '../fields/MultiSelectField';
import NumberField from '../fields/NumberField';
import { useShiftForm } from '../ShiftFormContext';
import type { ShiftPumpReadingValue } from '../shiftForm';

const t = dictionary.fuelStations.shifts;
const tips = dictionary.tooltips;

export default function PumpReadings({ cashierIndex }: { cashierIndex: number }) {
  const { palette } = useAppTheme();
  const { form, station, markChanged, lastClosingReadings } = useShiftForm();
  const { control, setValue } = form;
  const watchedCashiers = useWatch({ control, name: 'cashiers' });
  const cashiers = useMemo(() => watchedCashiers ?? [], [watchedCashiers]);
  const { errors } = useFormState({ control, name: `cashiers.${cashierIndex}.pump_readings` });
  const readingErrors = errors.cashiers?.[cashierIndex]?.pump_readings;

  const pumps = useMemo(() => station.fuel_pumps ?? [], [station.fuel_pumps]);
  const cashier = cashiers[cashierIndex];
  const selectedPumps = useMemo(() => cashier?.selected_pumps ?? [], [cashier?.selected_pumps]);
  const readings = useMemo(() => cashier?.pump_readings ?? [], [cashier?.pump_readings]);
  const hasLastReadings = Object.keys(lastClosingReadings || {}).length > 0;
  const productName = (productId: number) =>
    station.products?.find((product) => product.id === productId)?.name;

  // Web getAvailablePumpsForCashier: the station's pumps no other cashier has picked.
  const availablePumps = useMemo(() => {
    const otherPumps = cashiers
      .filter((_, index) => index !== cashierIndex)
      .flatMap((other) => other.selected_pumps || []);
    return pumps.filter((pump) => selectedPumps.includes(pump.id) || !otherPumps.includes(pump.id));
  }, [cashiers, cashierIndex, pumps, selectedPumps]);

  const pumpOptions: MultiOption[] = availablePumps.map((pump) => {
    const product = productName(pump.product_id);
    const lastReading = lastClosingReadings?.[pump.id];
    return {
      value: pump.id,
      label: `${pump.name} - ${product || t.labels.unknown}`,
      description: lastReading
        ? format(t.hardcoded.lastClosing, { value: lastReading.toLocaleString() })
        : undefined,
      chipLabel: `${pump.name}${product ? ` (${product})` : ''}${
        lastReading
          ? ` - ${format(t.hardcoded.lastReading, { value: lastReading.toLocaleString() })}`
          : ''
      }`,
    };
  });

  const saveReadings = (next: ShiftPumpReadingValue[]) => {
    setValue(`cashiers.${cashierIndex}.pump_readings`, next, {
      shouldValidate: true,
      shouldDirty: true,
    });
    markChanged();
  };

  // Web handlePumpSelection: keep the readings of the pumps still picked; a new pump opens with
  // the previous shift's closing (or 0) and closes at 0.
  const selectPumps = (pumpIds: number[]) => {
    setValue(`cashiers.${cashierIndex}.selected_pumps`, pumpIds, {
      shouldValidate: true,
      shouldDirty: true,
    });
    const next = readings.filter((reading) => pumpIds.includes(reading.fuel_pump_id));
    pumpIds.forEach((pumpId) => {
      if (next.some((reading) => reading.fuel_pump_id === pumpId)) return;
      const pump = pumps.find((item) => item.id === pumpId);
      if (!pump) return;
      next.push({
        fuel_pump_id: pumpId,
        product_id: pump.product_id,
        tank_id: pump.tank_id,
        opening: lastClosingReadings?.[pumpId] || 0,
        closing: 0,
      });
    });
    saveReadings(next);
  };

  // Web handlePumpReadingChange: an emptied field counts as 0.
  const changeReading = (pumpId: number, field: 'opening' | 'closing', value: number | null) => {
    const next = [...readings];
    const index = next.findIndex((reading) => reading.fuel_pump_id === pumpId);
    if (index >= 0) {
      next[index] = { ...next[index], [field]: value ?? 0 };
    } else {
      const pump = pumps.find((item) => item.id === pumpId);
      next.push({
        fuel_pump_id: pumpId,
        product_id: pump?.product_id as number,
        tank_id: pump?.tank_id as number,
        opening: field === 'opening' ? (value ?? 0) : 0,
        closing: field === 'closing' ? (value ?? 0) : 0,
      });
    }
    saveReadings(next);
  };

  const pickedPumps = selectedPumps.flatMap((pumpId) => {
    const pump = pumps.find((item) => item.id === pumpId);
    return pump ? [pump] : [];
  });

  return (
    <View style={styles.container}>
      {hasLastReadings ? (
        <InlineAlert severity="info">{t.messages.lastShiftReadingsAutoFill}</InlineAlert>
      ) : null}
      <Text variant="titleMedium" style={{ color: palette.textPrimary }}>
        {t.messages.selectPumpsForCashier}
      </Text>
      <MultiSelectField
        label={t.labels.selectPumps}
        placeholder={t.labels.choosePumps}
        options={pumpOptions}
        value={selectedPumps.filter((pumpId) => availablePumps.some((pump) => pump.id === pumpId))}
        onChange={selectPumps}
      />

      <Divider />

      {pickedPumps.length > 0 ? (
        <>
          <Text variant="titleSmall" style={{ color: palette.textPrimary }}>
            {t.tabs.pumpReadings}
          </Text>
          {pickedPumps.map((pump) => {
            const readingIndex = readings.findIndex((reading) => reading.fuel_pump_id === pump.id);
            const reading = readingIndex !== -1 ? readings[readingIndex] : null;
            const opening = reading?.opening || 0;
            const closing = reading?.closing || 0;
            const difference = closing - opening;
            const lastClosing = lastClosingReadings?.[pump.id];
            // Web locks the opening per pump: a pump without a previous closing stays editable.
            const pumpHasLastReading = lastClosing !== undefined;
            const errorsOfReading = readingIndex !== -1 ? readingErrors?.[readingIndex] : undefined;
            const tankName = station.tanks?.find((tank) => tank.id === pump.tank_id)?.name;

            return (
              <View
                key={pump.id}
                style={[
                  styles.card,
                  { borderColor: palette.divider, backgroundColor: palette.paper },
                ]}
              >
                <View style={styles.cardHeader}>
                  <Text
                    accessibilityLabel={`${tips.pumpName}: ${pump.name}`}
                    style={[styles.pumpName, { color: palette.textPrimary }]}
                  >
                    {pump.name}
                  </Text>
                  <Text
                    accessibilityLabel={`${tips.tankName}: ${tankName ?? ''}`}
                    style={[styles.caption, styles.bold, { color: palette.textSecondary }]}
                  >
                    {tankName}
                  </Text>
                </View>
                <Text
                  accessibilityLabel={`${tips.fuelName}: ${productName(pump.product_id) ?? ''}`}
                  style={[styles.caption, { color: palette.textSecondary }]}
                >
                  {productName(pump.product_id)}
                </Text>
                {pumpHasLastReading ? (
                  <Text style={[styles.caption, { color: palette.info }]}>
                    {format(t.hardcoded.lastClosing, { value: lastClosing.toLocaleString() })}
                  </Text>
                ) : null}

                <NumberField
                  label={t.labels.openingReading}
                  value={opening}
                  readOnly={pumpHasLastReading}
                  error={errorsOfReading?.opening?.message}
                  helper={!pumpHasLastReading ? t.messages.noPriorReading : undefined}
                  onChange={(value) => {
                    if (!pumpHasLastReading) changeReading(pump.id, 'opening', value);
                  }}
                />
                <NumberField
                  label={t.labels.closingReading}
                  value={closing}
                  error={errorsOfReading?.closing?.message}
                  onChange={(value) => changeReading(pump.id, 'closing', value)}
                />
                <View style={styles.difference}>
                  <Text style={[styles.caption, { color: palette.textSecondary }]}>
                    {t.labels.difference}
                  </Text>
                  <Text
                    style={[
                      styles.caption,
                      styles.bold,
                      { color: difference >= 0 ? palette.success : palette.error },
                    ]}
                  >
                    {format(t.labels.liters, { value: difference.toLocaleString() })}
                  </Text>
                </View>
              </View>
            );
          })}
        </>
      ) : (
        <View style={styles.empty}>
          <Text style={[styles.centered, { color: palette.textSecondary }]}>
            {t.messages.pleaseSelectPumps}
          </Text>
          <Text style={[styles.caption, styles.centered, { color: palette.textSecondary }]}>
            {format(t.messages.availablePumps, { count: availablePumps.length })}
          </Text>
          {hasLastReadings ? (
            <Text style={[styles.caption, styles.centered, { color: palette.info }]}>
              {t.messages.lastShiftReadingsAvailable}
            </Text>
          ) : null}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  card: { borderWidth: 1, borderRadius: 10, padding: 12, gap: 8 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  pumpName: { fontFamily: fonts.bold },
  caption: { fontSize: 12 },
  bold: { fontFamily: fonts.bold },
  difference: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  empty: { alignItems: 'center', paddingVertical: 24, gap: 6 },
  centered: { textAlign: 'center' },
});
