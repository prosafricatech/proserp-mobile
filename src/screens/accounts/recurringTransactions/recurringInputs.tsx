import dayjs from 'dayjs';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View, type TextInputProps } from 'react-native';
import { HelperText, Icon, Portal, Snackbar, Text, TextInput } from 'react-native-paper';
import { TimePickerModal } from 'react-native-paper-dates';
import '../../../components/form/DateField'; // registers the date picker's translations
import DateTimeInput from '../../../components/form/DateTimeInput';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';

// Small controlled inputs shared by the recurring schedule fields, the lines editor and the
// recurring dialogs. They keep their value in component state (web keeps the schedule form in
// useState, not react-hook-form).

const extra = dictionary.accountsExtra.journalsRecurring;

type AlertTone = 'info' | 'warning' | 'error';

const ALERT_ICONS: Record<AlertTone, string> = {
  info: 'information-outline',
  warning: 'alert-outline',
  error: 'alert-circle-outline',
};

// Web MUI <Alert severity="…"> (icon={false} drops the icon).
export function RecurringAlert({
  tone,
  withIcon = true,
  children,
}: {
  tone: AlertTone;
  withIcon?: boolean;
  children: React.ReactNode;
}) {
  const { palette } = useAppTheme();
  const color = palette[tone];

  return (
    <View
      accessibilityRole={tone === 'info' ? undefined : 'alert'}
      style={[styles.alert, { backgroundColor: `${color}1A`, borderColor: color }]}
    >
      {withIcon ? <Icon source={ALERT_ICONS[tone]} size={20} color={color} /> : null}
      <Text style={[styles.alertText, { color: palette.textPrimary }]}>{children}</Text>
    </View>
  );
}

// Label-above outlined text field, like the project's TextField but controlled by state.
export function LabeledInput({
  label,
  value,
  onChangeText,
  error,
  helper,
  disabled,
  keyboardType,
  multiline,
  maxLength,
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  error?: string | null;
  helper?: string;
  disabled?: boolean;
  keyboardType?: TextInputProps['keyboardType'];
  multiline?: boolean;
  maxLength?: number;
}) {
  const { palette } = useAppTheme();

  return (
    <View>
      <Text style={[styles.label, { color: palette.textSecondary }]}>{label}</Text>
      <TextInput
        mode="outlined"
        accessibilityLabel={label}
        outlineStyle={styles.outline}
        outlineColor={palette.divider}
        activeOutlineColor={palette.primary}
        textColor={palette.textPrimary}
        style={{ backgroundColor: palette.paper }}
        contentStyle={styles.content}
        value={value}
        onChangeText={onChangeText}
        disabled={disabled}
        error={!!error}
        keyboardType={keyboardType}
        multiline={multiline}
        maxLength={maxLength}
      />
      {error || helper ? (
        <HelperText type={error ? 'error' : 'info'} visible>
          {error ?? helper}
        </HelperText>
      ) : null}
    </View>
  );
}

// Web <TextField type="date">: a day picker holding the backend's YYYY-MM-DD.
export function DateOnlyInput({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <View
      pointerEvents={disabled ? 'none' : 'auto'}
      accessibilityState={{ disabled: !!disabled }}
      style={disabled ? styles.disabled : undefined}
    >
      <DateTimeInput
        label={label}
        withTime={false}
        value={value ? dayjs(value).toISOString() : null}
        onChange={(next) => onChange(next ? dayjs(next).format('YYYY-MM-DD') : '')}
      />
    </View>
  );
}

// Web shows a success snackbar and closes the dialog. A dialog whose caller passes no onNotice
// renders this instead of itself: the message stays up for a moment, then onClose runs.
export function ClosingNotice({ message, onClose }: { message: string; onClose: () => void }) {
  return (
    <Portal>
      <Snackbar visible onDismiss={onClose} duration={2800}>
        {message}
      </Snackbar>
    </Portal>
  );
}

const pad = (value: number) => String(value).padStart(2, '0');

// Web <TextField type="time">: an HH:mm value picked with a 24-hour clock.
export function TimeInput({
  label,
  value,
  onChange,
  helper,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  helper?: string;
}) {
  const { palette } = useAppTheme();
  const [open, setOpen] = useState(false);
  const [hours, minutes] = (value || '00:00').split(':').map(Number);

  return (
    <View>
      <Text style={[styles.label, { color: palette.textSecondary }]}>{label}</Text>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={extra.schedule.pickTime}
      >
        <View pointerEvents="none">
          <TextInput
            mode="outlined"
            value={value}
            placeholder="HH:mm"
            editable={false}
            outlineStyle={styles.outline}
            outlineColor={palette.divider}
            style={{ backgroundColor: palette.paper }}
            left={<TextInput.Icon icon="clock-outline" color={palette.textSecondary} size={20} />}
          />
        </View>
      </Pressable>
      {helper ? (
        <HelperText type="info" visible>
          {helper}
        </HelperText>
      ) : null}
      <TimePickerModal
        locale="en"
        use24HourClock
        visible={open}
        hours={Number.isFinite(hours) ? hours : 0}
        minutes={Number.isFinite(minutes) ? minutes : 0}
        onDismiss={() => setOpen(false)}
        onConfirm={({ hours: h, minutes: m }) => {
          setOpen(false);
          onChange(`${pad(h)}:${pad(m)}`);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  alert: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
  },
  alertText: { flex: 1, lineHeight: 20 },
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  outline: { borderRadius: 10 },
  content: { fontFamily: fonts.regular },
  disabled: { opacity: 0.5 },
});
