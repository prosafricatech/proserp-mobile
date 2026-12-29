import React, { useMemo, useState } from 'react';
import { Controller, type Control, type FieldValues, type Path } from 'react-hook-form';
import { Keyboard, Pressable, StyleSheet, View } from 'react-native';
import { HelperText, Text, TextInput } from 'react-native-paper';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';

const MAX_SUGGESTIONS = 6;

type Props<T extends FieldValues> = {
  control: Control<T>;
  name: Path<T>;
  label: string;
  suggestions: string[];
};

// Mobile stand-in for the invoice forms' MUI <Autocomplete freeSolo> (multiline, 2 rows):
// any text can be typed, and the saved terms (GET /terms-and-instructions) that contain the
// typed text are offered under the field while it has focus.
export default function TermsAndInstructionsField<T extends FieldValues>({
  control,
  name,
  label,
  suggestions,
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
            multiline
            numberOfLines={2}
            value={value ?? ''}
            accessibilityLabel={label}
            error={!!error}
            outlineStyle={styles.outline}
            outlineColor={palette.divider}
            activeOutlineColor={palette.primary}
            textColor={palette.textPrimary}
            style={[styles.input, { backgroundColor: palette.paper }]}
            onFocus={() => setFocused(true)}
            onBlur={() => {
              setFocused(false);
              onBlur();
            }}
            onChangeText={onChange}
          />
          {focused ? (
            <Suggestions
              suggestions={suggestions}
              text={value ?? ''}
              onPick={(option) => {
                onChange(option);
                Keyboard.dismiss();
              }}
            />
          ) : null}
          {error ? (
            <HelperText type="error" visible>
              {error.message}
            </HelperText>
          ) : null}
        </View>
      )}
    />
  );
}

function Suggestions({
  suggestions,
  text,
  onPick,
}: {
  suggestions: string[];
  text: string;
  onPick: (option: string) => void;
}) {
  const { palette } = useAppTheme();
  const matches = useMemo(() => {
    const typed = text.trim().toLowerCase();
    return Array.from(new Set(suggestions.filter(Boolean)))
      .filter((option) => option !== text && option.toLowerCase().includes(typed))
      .slice(0, MAX_SUGGESTIONS);
  }, [suggestions, text]);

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
          <Text numberOfLines={3} style={{ color: palette.textPrimary }}>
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
  input: { minHeight: 64 },
  list: { borderWidth: 1, borderRadius: 10, marginTop: 4, overflow: 'hidden' },
  option: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
