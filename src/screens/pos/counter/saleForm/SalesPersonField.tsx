import React, { useMemo, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, View } from 'react-native';
import { ProgressBar, Text, TextInput } from 'react-native-paper';
import { useAppTheme } from '../../../../theme/ThemeProvider';

const MAX_SUGGESTIONS = 6;

type Props = {
  label: string;
  value: string | null | undefined;
  options: string[];
  loading?: boolean;
  onChange: (value: string) => void;
};

// Port of SaleTopInformation's sales person <Autocomplete freeSolo>: the value is whatever is
// typed, and the names already used on sales (GET /pos/sales-people) are offered as suggestions.
export default function SalesPersonField({ label, value, options, loading, onChange }: Props) {
  const { palette } = useAppTheme();
  const [focused, setFocused] = useState(false);
  const text = value ?? '';

  const matches = useMemo(() => {
    const query = text.trim().toLowerCase();
    return options
      .filter((option) => option !== text && option.toLowerCase().includes(query))
      .slice(0, MAX_SUGGESTIONS);
  }, [options, text]);

  // Web shows a progress bar in place of the field while the names load.
  if (loading) return <ProgressBar indeterminate style={styles.progress} />;

  return (
    <View>
      <TextInput
        mode="outlined"
        label={label}
        value={text}
        accessibilityLabel={label}
        outlineStyle={styles.outline}
        outlineColor={palette.divider}
        style={{ backgroundColor: palette.paper }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChangeText={onChange}
      />
      {focused && matches.length ? (
        <View
          style={[styles.list, { borderColor: palette.divider, backgroundColor: palette.paper }]}
        >
          {matches.map((option) => (
            <Pressable
              key={option}
              accessibilityRole="button"
              onPress={() => {
                onChange(option);
                Keyboard.dismiss();
              }}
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
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  outline: { borderRadius: 10 },
  progress: { marginVertical: 20 },
  list: { borderWidth: 1, borderRadius: 10, marginTop: 4, overflow: 'hidden' },
  option: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
