// Port of live-repo payrollPeriods/advances/AddAdvancesBatchDialog.tsx.
import { useMutation } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import {
  Appbar,
  Button,
  Card,
  IconButton,
  Modal,
  Portal,
  Snackbar,
  Text,
  TextInput,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getErrorMessage } from '../../../../api/client';
import type { EmployeeOption } from '../../../../api/modules/humanResources/employees/services';
import { payrollPeriodsApi } from '../../../../api/modules/humanResources/payrollPeriods/services';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import EmployeeSelector from '../../employees/EmployeeSelector';
import { formatCommaSeparatedValue } from '../../../../components/form/AmountField';

const t = dictionary.hr.payrollPeriods;

interface Row {
  key: number;
  employee: EmployeeOption | null;
  amount: number | '';
  remarks: string;
}

interface BatchResult {
  message: string;
  imported: number;
  skipped: number;
  errors: { row: number; error: string }[];
}

type Props = {
  open: boolean;
  onClose: () => void;
  payrollPeriodId: number;
  onSaved: () => void;
  // Mobile: web's success snackbar outlives the dialog; the owner shows it after close.
  onNotice?: (message: string) => void;
};

const emptyRow = (key: number): Row => ({ key, employee: null, amount: '', remarks: '' });

// Web sanitizedNumber(): strip commas and parse.
const sanitizedNumber = (value: string) => parseFloat(value.replace(/,/g, ''));

/**
 * Manual, one-row-per-employee alternative to the Excel upload — same two-table effect
 * server-side (a PayrollPeriodAdvance row plus a matching "Salary Advance" deduction for
 * automatic recovery). Mirrors AddAdjustmentsBatchDialog's layout.
 */
function AddAdvancesBatchForm({
  onClose,
  payrollPeriodId,
  onSaved,
  onNotice,
}: Omit<Props, 'open'>) {
  const { palette } = useAppTheme();
  const [nextKey, setNextKey] = useState(1);
  const [rows, setRows] = useState<Row[]>([emptyRow(0)]);
  // Mobile: amount text as typed (keeps "12." while typing); the row keeps the number.
  const [amountText, setAmountText] = useState<Record<number, string>>({});
  const [result, setResult] = useState<BatchResult | null>(null);
  const [notice, setNotice] = useState('');

  const addRow = () => {
    setRows((prev) => [...prev, emptyRow(nextKey)]);
    setNextKey((k) => k + 1);
  };

  const removeRow = (key: number) => {
    setRows((prev) => (prev.length > 1 ? prev.filter((r) => r.key !== key) : prev));
  };

  const updateRow = (key: number, patch: Partial<Row>) => {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  };

  // ---- Save the batch ----
  const saveMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => payrollPeriodsApi.addAdvanceBatch(payload),
    onSuccess: (response: any) => {
      const data: BatchResult = response?.data || response;
      setResult(data);
      onSaved();
      if (data.skipped > 0) {
        setNotice(data.message);
      } else {
        onNotice?.(data.message);
        onClose();
      }
    },
    onError: (error) => setNotice(getErrorMessage(error, t.batchDialogs.somethingWentWrong)),
  });

  const validRows = rows.filter((r) => r.employee && r.amount !== '' && Number(r.amount) > 0);
  const canSave = validRows.length === rows.length && rows.length > 0;

  const handleSave = () => {
    if (!canSave) return;
    saveMutation.mutate({
      payroll_period_id: payrollPeriodId,
      rows: rows.map((r) => ({
        employee_id: r.employee!.id,
        amount: Number(r.amount),
        remarks: r.remarks || undefined,
      })),
    });
  };

  return (
    <Portal>
      <Modal
        visible
        dismissable={!saveMutation.isPending}
        onDismiss={onClose}
        contentContainerStyle={[styles.modal, { backgroundColor: palette.background }]}
      >
        <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
          <Appbar.Header statusBarHeight={0} style={{ backgroundColor: palette.paper }}>
            <Appbar.Content title={t.advances.add.title} />
            <Appbar.Action icon="close" accessibilityLabel={t.common.close} onPress={onClose} />
          </Appbar.Header>

          <KeyboardAwareScrollView
            bottomOffset={24}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
          >
            <Text variant="bodyMedium" style={{ color: palette.textSecondary }}>
              {t.advances.add.intro}
            </Text>

            {result ? (
              <View
                style={[
                  styles.alert,
                  { borderColor: result.skipped > 0 ? palette.warning : palette.success },
                ]}
              >
                <Text style={[styles.bold, { color: palette.textPrimary }]}>{result.message}</Text>
                {result.errors?.map((err, idx) => (
                  <Text key={idx} variant="bodySmall" style={{ color: palette.textSecondary }}>
                    {t.batchDialogs.rowError
                      .replace('{row}', String(err.row))
                      .replace('{error}', String(err.error))}
                  </Text>
                ))}
              </View>
            ) : null}

            {rows.map((row, idx) => (
              <Card key={row.key} mode="outlined" style={{ backgroundColor: palette.paper }}>
                <Card.Content style={styles.rowContent}>
                  <View style={styles.rowHeader}>
                    <Text variant="labelLarge" style={{ color: palette.textSecondary }}>
                      {t.batchDialogs.row.replace('{n}', String(idx + 1))}
                    </Text>
                    <IconButton
                      icon="delete-outline"
                      iconColor={palette.error}
                      disabled={rows.length === 1}
                      accessibilityLabel={t.common.delete}
                      onPress={() => removeRow(row.key)}
                    />
                  </View>
                  <EmployeeSelector
                    value={row.employee?.id}
                    onChange={(employee) => updateRow(row.key, { employee })}
                  />
                  <TextInput
                    mode="outlined"
                    dense
                    label={t.common.amount}
                    keyboardType="decimal-pad"
                    value={formatCommaSeparatedValue(
                      amountText[row.key] ?? (row.amount === '' ? '' : String(row.amount))
                    )}
                    onChangeText={(text) => {
                      const raw = text.replace(/,/g, '');
                      const sanitized = sanitizedNumber(raw);
                      setAmountText((prev) => ({ ...prev, [row.key]: raw }));
                      updateRow(row.key, { amount: Number.isNaN(sanitized) ? '' : sanitized });
                    }}
                  />
                  <TextInput
                    mode="outlined"
                    dense
                    label={t.common.remarks}
                    placeholder={t.common.optional}
                    value={row.remarks}
                    onChangeText={(remarks) => updateRow(row.key, { remarks })}
                  />
                </Card.Content>
              </Card>
            ))}

            <Button mode="outlined" icon="plus-circle-outline" onPress={addRow}>
              {t.batchDialogs.addRow}
            </Button>
          </KeyboardAwareScrollView>

          <View style={[styles.footer, { borderColor: palette.divider }]}>
            <Button onPress={onClose}>{t.common.close}</Button>
            <Button
              mode="contained"
              loading={saveMutation.isPending}
              disabled={!canSave || saveMutation.isPending}
              onPress={handleSave}
            >
              {rows.length > 1
                ? t.batchDialogs.saveRows.replace('{count}', String(rows.length))
                : t.batchDialogs.saveRow}
            </Button>
          </View>
        </SafeAreaView>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={4000}>
          {notice}
        </Snackbar>
      </Modal>
    </Portal>
  );
}

// Web resets the rows on close; mobile mounts the form only while open, so each opening is fresh.
export default function AddAdvancesBatchDialog({ open, ...props }: Props) {
  return open ? <AddAdvancesBatchForm {...props} /> : null;
}

const styles = StyleSheet.create({
  modal: { flex: 1, margin: 0 },
  flex: { flex: 1 },
  content: { padding: 16, gap: 16 },
  alert: { borderWidth: 1, borderRadius: 8, padding: 12, gap: 4 },
  bold: { fontFamily: fonts.semiBold },
  rowContent: { gap: 10 },
  rowHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    padding: 12,
    borderTopWidth: 1,
  },
});
