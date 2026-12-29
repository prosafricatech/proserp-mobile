// Small layout pieces of the Asset Register dialogs: web's section captions (Typography
// subtitle2), its click-to-show InfoTooltip and its Checkbox + FormControlLabel rows.

import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Checkbox, IconButton, Text } from 'react-native-paper';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';

/** Web's section caption (subtitle2, text.secondary) above a group of fields. */
export function SectionTitle({ children }: { children: string }) {
  const { palette } = useAppTheme();
  return (
    <Text
      variant="titleSmall"
      accessibilityRole="header"
      style={[styles.section, { color: palette.textSecondary }]}
    >
      {children}
    </Text>
  );
}

/**
 * Web InfoTooltip: an info icon whose help shows on click (not on hover). Phones have no hover,
 * so a tap shows or hides the help under the row.
 */
export function useHelpToggle(text: string) {
  const { palette } = useAppTheme();
  const [open, setOpen] = useState(false);

  const button = (
    <IconButton
      icon={open ? 'information' : 'information-outline'}
      iconColor={palette.textSecondary}
      size={20}
      style={styles.helpButton}
      accessibilityLabel={text}
      accessibilityState={{ expanded: open }}
      onPress={() => setOpen((current) => !current)}
    />
  );
  const hint = open ? (
    <Text variant="bodySmall" style={[styles.hint, { color: palette.textSecondary }]}>
      {text}
    </Text>
  ) : null;

  return { button, hint };
}

type CheckboxRowProps = {
  label: string;
  checked: boolean;
  onToggle: () => void;
  disabled?: boolean;
  /** Shown at the end of the row (web's InfoTooltip beside the label). */
  right?: React.ReactNode;
};

/** Web Checkbox inside a FormControlLabel: the whole row toggles it. */
export function CheckboxRow({ label, checked, onToggle, disabled, right }: CheckboxRowProps) {
  return (
    <View style={styles.checkboxRow}>
      <View style={styles.flex}>
        <Checkbox.Item
          mode="android"
          position="leading"
          label={label}
          status={checked ? 'checked' : 'unchecked'}
          onPress={onToggle}
          disabled={disabled}
          style={styles.checkboxItem}
          labelStyle={styles.checkboxLabel}
        />
      </View>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { fontFamily: fonts.semiBold, marginTop: 12, marginBottom: 8 },
  // 44pt touch target around a small icon.
  helpButton: { margin: 0, width: 44, height: 44 },
  hint: { marginBottom: 8 },
  flex: { flex: 1 },
  checkboxRow: { flexDirection: 'row', alignItems: 'center' },
  checkboxItem: { paddingHorizontal: 0 },
  checkboxLabel: { textAlign: 'left' },
});
