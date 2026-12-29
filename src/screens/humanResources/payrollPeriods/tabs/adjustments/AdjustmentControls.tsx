// Small building blocks shared by the Adjustments tab and its dialogs.
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import {
  Appbar,
  Button,
  HelperText,
  Icon,
  IconButton,
  Modal,
  Portal,
  ProgressBar,
  Searchbar,
  Snackbar,
  Text,
  TextInput,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { formatCommaSeparatedValue } from '../../../../../components/form/AmountField';
import type { BatchResult } from './types';

// ---- Full-screen dialog (web MUI Dialog, fullScreen below lg) ----
type DialogProps = {
  title: string;
  closeLabel: string;
  submitLabel?: string;
  submitting?: boolean;
  submitDisabled?: boolean;
  progress?: boolean; // web LinearProgress at the top of the content
  message?: string;
  onMessageDismiss?: () => void;
  onDismiss: () => void;
  onSubmit?: () => void;
  children: React.ReactNode;
};

export function PeriodDialog({
  title,
  closeLabel,
  submitLabel,
  submitting,
  submitDisabled,
  progress,
  message,
  onMessageDismiss,
  onDismiss,
  onSubmit,
  children,
}: DialogProps) {
  const { palette } = useAppTheme();
  return (
    <Portal>
      <Modal
        visible
        dismissable={!submitting}
        onDismiss={onDismiss}
        contentContainerStyle={[styles.modal, { backgroundColor: palette.background }]}
      >
        <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
          <Appbar.Header statusBarHeight={0} style={{ backgroundColor: palette.paper }}>
            <Appbar.Content title={title} />
            <Appbar.Action icon="close" accessibilityLabel={closeLabel} onPress={onDismiss} />
          </Appbar.Header>
          {progress ? <ProgressBar indeterminate /> : null}
          <KeyboardAwareScrollView
            bottomOffset={24}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </KeyboardAwareScrollView>
          <View style={[styles.footer, { borderColor: palette.divider }]}>
            <Button onPress={onDismiss} disabled={submitting}>
              {closeLabel}
            </Button>
            {submitLabel && onSubmit ? (
              <Button
                mode="contained"
                loading={submitting}
                disabled={submitting || submitDisabled}
                onPress={onSubmit}
              >
                {submitLabel}
              </Button>
            ) : null}
          </View>
        </SafeAreaView>
        <Snackbar visible={!!message} onDismiss={() => onMessageDismiss?.()} duration={4000}>
          {message}
        </Snackbar>
      </Modal>
    </Portal>
  );
}

// ---- Web <Alert>: coloured panel with an optional title ----
type Severity = 'info' | 'warning' | 'success' | 'error';

export function InfoPanel({
  severity = 'info',
  title,
  children,
}: {
  severity?: Severity;
  title?: string;
  children?: React.ReactNode;
}) {
  const { palette } = useAppTheme();
  const color = palette[severity];
  const icon = {
    info: 'information-outline',
    warning: 'alert-outline',
    success: 'check-circle-outline',
    error: 'alert-circle-outline',
  }[severity];
  return (
    <View style={[styles.panel, { borderColor: color }]}>
      <Icon source={icon} size={20} color={color} />
      <View style={styles.flex}>
        {title ? (
          <Text style={[styles.panelTitle, { color: palette.textPrimary }]}>{title}</Text>
        ) : null}
        {typeof children === 'string' ? (
          <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
            {children}
          </Text>
        ) : (
          children
        )}
      </View>
    </View>
  );
}

// ---- Batch save result (web Alert with one line per row error) ----
export function BatchResultPanel({ result, rowError }: { result: BatchResult; rowError: string }) {
  return (
    <InfoPanel severity={result.skipped > 0 ? 'warning' : 'success'} title={result.message}>
      {result.errors?.map((err, index) => (
        <Text key={index} variant="bodySmall">
          {rowError.replace('{row}', String(err.row)).replace('{error}', String(err.error))}
        </Text>
      ))}
    </InfoPanel>
  );
}

// ---- One editable row of a batch dialog (web outlined Paper with "Row n" + delete) ----
export function BatchRowCard({
  title,
  canRemove,
  removeLabel,
  onRemove,
  children,
}: {
  title: string;
  canRemove: boolean;
  removeLabel: string;
  onRemove: () => void;
  children: React.ReactNode;
}) {
  const { palette } = useAppTheme();
  return (
    <View
      style={[styles.rowCard, { borderColor: palette.divider, backgroundColor: palette.paper }]}
    >
      <View style={styles.rowHeader}>
        <Text variant="labelLarge" style={{ color: palette.textSecondary }}>
          {title}
        </Text>
        <IconButton
          icon="delete-outline"
          iconColor={palette.error}
          disabled={!canRemove}
          accessibilityLabel={removeLabel}
          onPress={onRemove}
        />
      </View>
      {children}
    </View>
  );
}

// ---- Search field with clear button (web TextField + Search/Clear adornments) ----
export function SearchField({
  placeholder,
  value,
  onChange,
}: {
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const { palette } = useAppTheme();
  return (
    <Searchbar
      placeholder={placeholder}
      value={value}
      onChangeText={onChange}
      style={[styles.search, { backgroundColor: palette.paper }]}
      inputStyle={styles.searchInput}
    />
  );
}

// ---- Number inputs kept in component state ----
const parseNumber = (text: string) => {
  const raw = text.replace(/,/g, '').trim();
  if (raw === '') return null;
  const parsed = parseFloat(raw);
  return Number.isFinite(parsed) ? parsed : null;
};

type NumberFieldProps = {
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  helper?: string;
  error?: boolean;
  placeholder?: string;
  // Web CommaSeparatedField: 1,234.5 while typing.
  commaSeparated?: boolean;
  disabled?: boolean;
};

// Keeps the typed text (so "12." survives) and only re-syncs when the value changes from
// outside, e.g. an auto-derived rate (React's "adjust state while rendering" pattern).
export function NumberField({
  label,
  value,
  onChange,
  helper,
  error,
  placeholder,
  commaSeparated,
  disabled,
}: NumberFieldProps) {
  const { palette } = useAppTheme();
  const show = (next: number | null) =>
    next === null ? '' : commaSeparated ? formatCommaSeparatedValue(next) : String(next);
  const [text, setText] = useState(show(value));
  const [syncedValue, setSyncedValue] = useState(value);

  if (value !== syncedValue) {
    setSyncedValue(value);
    if (parseNumber(text) !== value) setText(show(value));
  }

  return (
    <View>
      <TextInput
        mode="outlined"
        dense
        label={label}
        value={text}
        placeholder={placeholder}
        keyboardType="decimal-pad"
        error={error}
        disabled={disabled}
        outlineStyle={styles.outline}
        outlineColor={palette.divider}
        style={{ backgroundColor: palette.paper }}
        onChangeText={(next) => {
          const raw = next.replace(/,/g, '');
          if (!/^\d*\.?\d*$/.test(raw)) return;
          const formatted = commaSeparated ? formatCommaSeparatedValue(raw) : raw;
          const parsed = parseNumber(raw);
          setText(formatted);
          setSyncedValue(parsed);
          onChange(parsed);
        }}
      />
      {helper ? (
        <HelperText type={error ? 'error' : 'info'} visible>
          {helper}
        </HelperText>
      ) : null}
    </View>
  );
}

export function PlainTextField({
  label,
  value,
  onChange,
  placeholder,
  multiline,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  multiline?: boolean;
}) {
  const { palette } = useAppTheme();
  return (
    <TextInput
      mode="outlined"
      dense
      label={label}
      value={value}
      placeholder={placeholder}
      multiline={multiline}
      numberOfLines={multiline ? 3 : undefined}
      onChangeText={onChange}
      outlineStyle={styles.outline}
      outlineColor={palette.divider}
      style={{ backgroundColor: palette.paper }}
    />
  );
}

const styles = StyleSheet.create({
  modal: { flex: 1, margin: 0 },
  flex: { flex: 1 },
  content: { padding: 16, gap: 14 },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    padding: 12,
    borderTopWidth: 1,
  },
  panel: {
    flexDirection: 'row',
    gap: 10,
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
  },
  panelTitle: { fontFamily: fonts.semiBold, marginBottom: 2 },
  search: { borderRadius: 10, elevation: 0 },
  searchInput: { fontSize: 14 },
  outline: { borderRadius: 10 },
  rowCard: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 12 },
  rowHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
