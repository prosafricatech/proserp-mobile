import { isAxiosError } from 'axios';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { Appbar, Icon, Modal, Portal, Snackbar, Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getErrorMessage } from '../../../api/client';
import type { Currency } from '../../../api/modules/masters/types';
import { useAuth } from '../../../auth/AuthProvider';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';

const statusOptions = dictionary.procurement.forms.rfqs.form.statusOptions;

// ---- Query keys: ['procurement', organizationId, 'rfqs', ...] ----
// Web used ['rfqs'], ['rfqDetails', id] (list item), ['rfq', id] (detail page),
// ['rfqComparison', id] and ['rfqResponseDetail', id]. Both screens share one detail key here.
export function useRfqKeys() {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const base = ['procurement', organizationId, 'rfqs'] as const;
  return {
    all: base,
    list: [...base, 'list'] as const,
    detail: (id: number | string) => [...base, 'detail', Number(id)] as const,
    comparison: (id: number | string) => [...base, 'comparison', Number(id)] as const,
    response: (id: number) => [...base, 'response', id] as const,
    options: (name: string) => [...base, 'options', name] as const,
    stakeholderLedgers: (id: number) => [...base, 'stakeholderLedgers', id] as const,
  };
}

// Web CurrencySelector option label.
export const currencyLabel = (currency?: Currency) =>
  currency ? `${currency.name_plural} (${currency.symbol})` : '';

// The RFQ form saves lowercase statuses; the dictionary labels them. Unknown values show as is.
export const rfqStatusLabel = (status: string) =>
  statusOptions[status.toLowerCase() as keyof typeof statusOptions] ?? status;

// Web readable numbers: toLocaleString() of the raw value.
export const plainNumber = (value?: number | null) => Number(value ?? 0).toLocaleString();

// Web CommaSeparatedField display: grouped thousands, decimals kept.
export const commaNumber = (value?: number | null) =>
  Number(value ?? 0).toLocaleString('en-US', { maximumFractionDigits: 6 });

// Web reads `error?.response?.data?.message` for its error alerts and snackbars.
export const backendMessage = (error: unknown): string | undefined =>
  isAxiosError(error)
    ? (error.response?.data as { message?: string } | undefined)?.message || undefined
    : undefined;

// Web snackbars: `error.response.data.message || fallback`. Without a message body the shared
// client wording is used (e.g. the first validation error, or no connection).
export const errorMessage = (error: unknown, fallback: string) =>
  backendMessage(error) || getErrorMessage(error, fallback);

// Full-screen stand-in for web's <Dialog fullScreen={belowLargeScreen}>: app bar, scrolling
// body, an optional footer and a snackbar that shows above the dialog.
export function RfqModal({
  title,
  onDismiss,
  closeLabel,
  footer,
  notice = '',
  onNoticeDismiss,
  children,
}: {
  title: string;
  onDismiss: () => void;
  closeLabel: string;
  footer?: React.ReactNode;
  notice?: string;
  onNoticeDismiss?: () => void;
  children: React.ReactNode;
}) {
  const { palette } = useAppTheme();
  return (
    <Portal>
      <Modal
        visible
        onDismiss={onDismiss}
        contentContainerStyle={[styles.modal, { backgroundColor: palette.background }]}
      >
        <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
          <Appbar.Header statusBarHeight={0} style={{ backgroundColor: palette.paper }}>
            <Appbar.Content title={title} titleStyle={styles.title} />
            <Appbar.Action icon="close" accessibilityLabel={closeLabel} onPress={onDismiss} />
          </Appbar.Header>
          <KeyboardAwareScrollView
            style={styles.flex}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            bottomOffset={24}
          >
            {children}
          </KeyboardAwareScrollView>
          {footer ? (
            <View style={[styles.footer, { borderColor: palette.divider }]}>{footer}</View>
          ) : null}
        </SafeAreaView>
        <Snackbar visible={!!notice} onDismiss={() => onNoticeDismiss?.()} duration={3000}>
          {notice}
        </Snackbar>
      </Modal>
    </Portal>
  );
}

const ALERT_ICONS = {
  error: 'alert-circle-outline',
  warning: 'alert-outline',
  info: 'information-outline',
  success: 'check-circle-outline',
} as const;

// Web MUI <Alert severity=…>.
export function AlertBox({
  severity,
  children,
}: {
  severity: keyof typeof ALERT_ICONS;
  children: React.ReactNode;
}) {
  const { palette } = useAppTheme();
  const color = palette[severity];
  return (
    <View style={[styles.alert, { borderColor: color }]} accessibilityRole="alert">
      <Icon source={ALERT_ICONS[severity]} size={20} color={color} />
      <Text style={[styles.alertText, { color: palette.textPrimary }]}>{children}</Text>
    </View>
  );
}

// A labelled value, like web's caption + body2 pairs.
export function LabelValue({ label, value }: { label: string; value: React.ReactNode }) {
  const { palette } = useAppTheme();
  return (
    <View style={styles.labelValue}>
      <Text variant="labelSmall" style={{ color: palette.textSecondary }}>
        {label}
      </Text>
      {typeof value === 'string' || typeof value === 'number' ? (
        <Text style={{ color: palette.textPrimary }}>{value}</Text>
      ) : (
        value
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  modal: { flex: 1, margin: 0 },
  flex: { flex: 1 },
  title: { fontFamily: fonts.semiBold, fontSize: 18 },
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  footer: {
    borderTopWidth: 1,
    padding: 12,
    gap: 8,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
  },
  labelValue: { gap: 2, flexGrow: 1, flexBasis: '45%' },
  alert: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
  },
  alertText: { flex: 1 },
});
