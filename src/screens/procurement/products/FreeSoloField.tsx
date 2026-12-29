import React, { useMemo, useState } from 'react';
import { Controller, type Control, type FieldValues, type Path } from 'react-hook-form';
import { Keyboard, Pressable, StyleSheet, View } from 'react-native';
import { HelperText, Text, TextInput } from 'react-native-paper';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';

const MAX_SUGGESTIONS = 6;

type Props<T extends FieldValues> = {
  control: Control<T>;
  name: Path<T>;
  label: string;
  options: string[];
  multiline?: boolean;
};

// Mobile stand-in for the web product form's MUI <Autocomplete freeSolo>: the value is
// whatever is typed, and earlier values (GET /product_params) are offered as suggestions.
export default function FreeSoloField<T extends FieldValues>({
  control,
  name,
  label,
  options,
  multiline,
}: Props<T>) {
  const { palette } = useAppTheme();
  const [focused, setFocused] = useState(false);

  return (
    <Controller
      control={control}
      name={name}
      render={({ field: { value, onChange, onBlur }, fieldState: { error } }) => (
        <View>
          <Text style={[styles.label, { color: palette.textSecondary }]}>{label}</Text>
          <TextInput
            mode="outlined"
            outlineStyle={styles.outline}
            outlineColor={palette.divider}
            activeOutlineColor={palette.primary}
            textColor={palette.textPrimary}
            style={{ backgroundColor: palette.paper }}
            accessibilityLabel={label}
            value={value ?? ''}
            multiline={multiline}
            error={!!error}
            onFocus={() => setFocused(true)}
            onBlur={() => {
              setFocused(false);
              onBlur();
            }}
            onChangeText={onChange}
          />
          {focused ? (
            <Suggestions
              options={options}
              text={value ?? ''}
              onPick={(option) => {
                onChange(option);
                Keyboard.dismiss();
              }}
            />
          ) : null}
          <HelperText type="error" visible={!!error}>
            {error?.message}
          </HelperText>
        </View>
      )}
    />
  );
}

function Suggestions({
  options,
  text,
  onPick,
}: {
  options: string[];
  text: string;
  onPick: (option: string) => void;
}) {
  const { palette } = useAppTheme();
  const matches = useMemo(() => {
    const query = text.trim().toLowerCase();
    return options
      .filter((option) => {
        const candidate = String(option ?? '');
        return candidate && candidate !== text && candidate.toLowerCase().includes(query);
      })
      .slice(0, MAX_SUGGESTIONS);
  }, [options, text]);

  if (!matches.length) return null;

  return (
    <View style={[styles.list, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      {matches.map((option) => (
        <Pressable
          key={option}
          accessibilityRole="button"
          onPress={() => onPick(option)}
          style={({ pressed }) => [
            styles.option,
            { borderColor: palette.divider },
            pressed && { backgroundColor: palette.background },
          ]}
        >
          <Text numberOfLines={2} style={{ color: palette.textPrimary }}>
            {option}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  outline: { borderRadius: 10 },
  list: { borderWidth: 1, borderRadius: 10, marginTop: 4, overflow: 'hidden' },
  option: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
