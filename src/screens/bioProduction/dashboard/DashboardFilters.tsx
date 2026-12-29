// Port of the filters of live-repo bioProduction/dashboard/BioDashboard.tsx: From and To (date and
// time, never in the future, From not after To), the farms (none chosen means every farm the user
// may see; the server applies that limit) and the quick ranges.

import dayjs, { type Dayjs } from 'dayjs';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Chip } from 'react-native-paper';
import type { BioFarm } from '../../../api/modules/bioProduction/types';
import DateTimeInput from '../../../components/form/DateTimeInput';
import { dictionary } from '../../../i18n';
import { Card } from '../../dashboard/ui';
import BioMultiSelect from '../shared/BioMultiSelect';

const t = dictionary.bioProduction.dashboard.filters;

export const PRESETS = ['today', 'last7', 'last30', 'thisMonth', 'thisYear'] as const;
export type Preset = (typeof PRESETS)[number];

/** Web presetRange(): each range runs to now. */
export const presetRange = (preset: Preset) => {
  const now = dayjs();
  switch (preset) {
    case 'today':
      return { from: now.startOf('day'), to: now };
    case 'last7':
      return { from: now.subtract(6, 'day').startOf('day'), to: now };
    case 'thisMonth':
      return { from: now.startOf('month'), to: now };
    case 'thisYear':
      return { from: now.startOf('year'), to: now };
    default:
      return { from: now.subtract(29, 'day').startOf('day'), to: now };
  }
};

type Props = {
  from: Dayjs;
  to: Dayjs;
  farmIds: number[];
  farms: BioFarm[];
  loadingFarms: boolean;
  onRange: (range: { from: Dayjs; to: Dayjs }) => void;
  onFarms: (ids: number[]) => void;
};

export default function DashboardFilters({
  from,
  to,
  farmIds,
  farms,
  loadingFarms,
  onRange,
  onFarms,
}: Props) {
  // Web's pickers refuse a future time and a From after To (disableFuture, maxDateTime,
  // minDateTime); mobile's pick a day and then a time, so the time is held to those limits.
  const pickFrom = (value: string | null) => {
    if (!value) return;
    const picked = dayjs(value);
    onRange({ from: picked.isAfter(to) ? to : picked, to });
  };
  const pickTo = (value: string | null) => {
    if (!value) return;
    const now = dayjs();
    const picked = dayjs(value);
    const capped = picked.isAfter(now) ? now : picked;
    onRange({ from, to: capped.isBefore(from) ? from : capped });
  };

  return (
    <Card>
      <View style={styles.fields}>
        <DateTimeInput
          label={t.from}
          value={from.toISOString()}
          maxDate={to.toISOString()}
          onChange={pickFrom}
        />
        <DateTimeInput
          label={t.to}
          value={to.toISOString()}
          minDate={from.toISOString()}
          maxDate={dayjs().toISOString()}
          onChange={pickTo}
        />
        <BioMultiSelect
          label={t.farms}
          loading={loadingFarms}
          options={farms.map((farm) => ({ value: farm.id, label: farm.name }))}
          value={farmIds}
          onChange={(values) => onFarms(values.map(Number))}
          // Web shows "All my farms" as the field's placeholder while none is chosen.
          placeholder={t.allFarms}
        />
        <View style={styles.presets}>
          {PRESETS.map((preset) => (
            <Chip
              key={preset}
              compact
              mode="outlined"
              onPress={() => onRange(presetRange(preset))}
              hitSlop={6}
            >
              {t.presets[preset]}
            </Chip>
          ))}
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  fields: { gap: 10 },
  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
