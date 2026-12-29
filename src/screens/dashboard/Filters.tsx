import dayjs from 'dayjs';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Chip, Icon, Text } from 'react-native-paper';
import { DatePickerModal, TimePickerModal } from 'react-native-paper-dates';
import { useAuth } from '../../auth/AuthProvider';
import CostCenterMultiSelect from '../../components/form/CostCenterMultiSelect';
import '../../components/form/DateField'; // registers the date picker's translations
import { dictionary } from '../../i18n';
import { fonts } from '../../theme/palette';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useDashboardSettings, type CostCenter } from './DashboardContext';
import { readableDate } from './format';
import { Card } from './ui';

const t = dictionary.dashboard;

// live-repo dashboard/Filters.tsx: From, To (date + time), cost centers, show-figures toggle,
// presets.
export default function Filters() {
  const { authOrganization } = useAuth();
  const { chartFilters, setChartFilters, showFigures, setShowFigures } = useDashboardSettings();
  const { palette } = useAppTheme();
  const minDate = authOrganization?.organization?.recording_start_date
    ? dayjs(authOrganization.organization.recording_start_date).toDate()
    : undefined;

  const preset = (from: dayjs.Dayjs) =>
    setChartFilters((f) => ({ ...f, from: from.toISOString(), to: dayjs().toISOString() }));
  const presets: [string, () => void][] = [
    [t.cards.presets.today, () => preset(dayjs().startOf('day'))],
    [t.cards.presets.last7, () => preset(dayjs().subtract(6, 'day').startOf('day'))],
    [t.cards.presets.last30, () => preset(dayjs().subtract(29, 'day').startOf('day'))],
    [t.cards.presets.thisMonth, () => preset(dayjs().startOf('month'))],
    [t.cards.presets.thisYear, () => preset(dayjs().startOf('year'))],
  ];

  return (
    <Card>
      <DateTimeField
        label={t.from}
        value={chartFilters.from}
        minDate={minDate}
        onChange={(from) => setChartFilters((f) => ({ ...f, from }))}
      />
      <DateTimeField
        label={t.to}
        value={chartFilters.to}
        minDate={minDate}
        onChange={(to) => setChartFilters((f) => ({ ...f, to }))}
      />
      <CostCenterSelector />
      {/* Web: a Checkbox with eye icons; the label names the action. */}
      <Pressable
        style={styles.figures}
        onPress={() => setShowFigures(!showFigures)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: showFigures }}
      >
        <Icon
          source={showFigures ? 'eye-outline' : 'eye-off-outline'}
          size={22}
          color={showFigures ? palette.primary : palette.textSecondary}
        />
        <Text style={{ color: palette.textPrimary }}>
          {showFigures ? t.cards.hideFigures : t.cards.showFigures}
        </Text>
      </Pressable>
      <View style={styles.presets}>
        {presets.map(([label, onPress]) => (
          <Chip key={label} compact mode="outlined" onPress={onPress}>
            {label}
          </Chip>
        ))}
      </View>
    </Card>
  );
}

// MUI X DateTimePicker → date picker, then time picker.
function DateTimeField({
  label,
  value,
  minDate,
  onChange,
}: {
  label: string;
  value: string;
  minDate?: Date;
  onChange: (iso: string) => void;
}) {
  const { palette } = useAppTheme();
  const [step, setStep] = useState<'closed' | 'date' | 'time'>('closed');
  const [date, setDate] = useState<Date>(new Date(value));
  const current = dayjs(value);

  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: palette.textSecondary }]}>{label}</Text>
      <Button
        mode="outlined"
        icon="calendar-clock"
        onPress={() => {
          setDate(new Date(value));
          setStep('date');
        }}
        contentStyle={styles.fieldButton}
        style={styles.fieldOutline}
      >
        {readableDate(value)}
      </Button>
      <DatePickerModal
        locale="en"
        mode="single"
        visible={step === 'date'}
        date={date}
        validRange={minDate ? { startDate: minDate } : undefined}
        onDismiss={() => setStep('closed')}
        onConfirm={({ date: picked }) => {
          if (!picked) return setStep('closed');
          setDate(picked);
          setStep('time');
        }}
      />
      <TimePickerModal
        locale="en"
        visible={step === 'time'}
        hours={current.hour()}
        minutes={current.minute()}
        onDismiss={() => setStep('closed')}
        onConfirm={({ hours, minutes }) => {
          setStep('closed');
          onChange(dayjs(date).hour(hours).minute(minutes).second(0).millisecond(0).toISOString());
        }}
      />
    </View>
  );
}

// live-repo masters/costCenters/CostCenterSelector.tsx (multiple, grouped by type).
function CostCenterSelector() {
  const { authOrganization } = useAuth();
  const { setChartFilters } = useDashboardSettings();
  // Empty selection = the default filters (web shows nothing pre-selected).
  const [selected, setSelected] = useState<CostCenter[]>([]);

  const apply = (next: CostCenter[]) => {
    setSelected(next);
    setChartFilters((f) =>
      next.length
        ? { ...f, cost_center_ids: next.map((c) => c.id), costCenters: next }
        : { ...f, cost_center_ids: 'all', costCenters: authOrganization?.costCenters ?? [] }
    );
  };

  return (
    <View style={styles.field}>
      <CostCenterMultiSelect label={t.costCenterLabel} value={selected} onChange={apply} />
    </View>
  );
}

const styles = StyleSheet.create({
  field: { marginBottom: 10 },
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  fieldButton: { justifyContent: 'flex-start' },
  fieldOutline: { borderRadius: 8 },
  figures: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'center',
    paddingVertical: 8,
  },
  presets: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 6,
    marginTop: 4,
  },
});
