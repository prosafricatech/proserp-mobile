// The button row of web's line forms: "Add" (a new line) or "Done" (a row being edited), and for
// a row web's "Close Edit" button, which closes the editor without changing the row.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, IconButton } from 'react-native-paper';
import { dictionary } from '../../../../../i18n';
import { useAppTheme } from '../../../../../theme/ThemeProvider';

const b = dictionary.manufacturing.batches.buttons;

type Props = {
  editing: boolean;
  onSubmit: () => void;
  onCloseEdit?: () => void;
};

export default function LineFormActions({ editing, onSubmit, onCloseEdit }: Props) {
  const { palette } = useAppTheme();

  return (
    <View style={styles.actions}>
      <Button
        mode="contained"
        compact
        icon={editing ? 'check' : 'plus'}
        contentStyle={styles.button}
        onPress={onSubmit}
      >
        {editing ? b.done : b.add}
      </Button>
      {editing ? (
        <IconButton
          icon="close-box"
          iconColor={palette.success}
          accessibilityLabel={dictionary.tooltips.closeEdit}
          style={styles.icon}
          onPress={onCloseEdit}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 4 },
  button: { minHeight: 44, paddingHorizontal: 8 },
  icon: { margin: 0, width: 44, height: 44 },
});
