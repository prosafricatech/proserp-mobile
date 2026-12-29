import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Chip, Text, TextInput } from 'react-native-paper';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';

const MAX_SHOWN = 8;

type Props = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  suggestions: string[];
};

// Mobile stand-in for MUI <Autocomplete freeSolo>: any text can be typed, and earlier entries
// that contain the typed text are offered under the field while it has focus.
export default function SuggestionField({ label, value, onChange, suggestions }: Props) {
  const { palette } = useAppTheme();
  const [focused, setFocused] = useState(false);

  const matches = useMemo(() => {
    const typed = value.trim().toLowerCase();
    return Array.from(new Set(suggestions.filter(Boolean)))
      .filter((suggestion) => suggestion !== value && suggestion.toLowerCase().includes(typed))
      .slice(0, MAX_SHOWN);
  }, [suggestions, value]);

  return (
    <View>
      <Text style={[styles.label, { color: palette.textSecondary }]}>{label}</Text>
      <TextInput
        mode="outlined"
        value={value}
        accessibilityLabel={label}
        outlineStyle={styles.outline}
        outlineColor={palette.divider}
        activeOutlineColor={palette.primary}
        textColor={palette.textPrimary}
        style={{ backgroundColor: palette.paper }}
        onChangeText={onChange}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
      />
      {focused && matches.length ? (
        <View style={styles.chips}>
          {matches.map((suggestion) => (
            <Chip key={suggestion} compact mode="outlined" onPress={() => onChange(suggestion)}>
              {suggestion}
            </Chip>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6, marginTop: 4 },
  outline: { borderRadius: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
});
