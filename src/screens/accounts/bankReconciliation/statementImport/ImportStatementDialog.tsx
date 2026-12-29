import { useMutation, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import * as DocumentPicker from 'expo-document-picker';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../../api/client';
import {
  bankReconciliationApi,
  type StatementColumnMap,
  type StatementImportResult,
} from '../../../../api/modules/accounts/bankReconciliation/services';
import type { PickedFile } from '../../../../api/upload';
import { useAuth } from '../../../../auth/AuthProvider';
import FullScreenDialog from '../../../../components/common/FullScreenDialog';
import { formatCommaSeparatedValue } from '../../../../components/form/AmountField';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import { SelectInput, type SelectOption } from '../../../../components/form/SelectField';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { bankReconciliationKeys } from '../bankReconciliationQueries';
import InlineAlert from '../../../../components/common/InlineAlert';
import LabeledInput from '../reconciliation/LabeledInput';

const t = dictionary.accounts.forms.bankReconciliation.importStatement;

type Props = {
  bankAccountId: number;
  // The column map of the account's last import, offered again.
  savedColumnMap?: StatementColumnMap | null;
  onClose: () => void;
  onImported?: () => void;
};

// Keys into dictionary.accounts.forms.bankReconciliation.importStatement.fieldLabels.
const FIELD_KEYS: (keyof StatementColumnMap)[] = [
  'date',
  'description',
  'reference',
  'amount',
  'debit',
  'credit',
  'balance',
];

// Web <input type="file" accept=".csv,.txt,.xlsx,.xls">, as MIME types for the picker.
const STATEMENT_TYPES = [
  'text/csv',
  'text/comma-separated-values',
  'text/x-csv',
  'application/csv',
  'text/plain',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
];

const TYPE_BY_EXTENSION: Record<string, string> = {
  csv: 'text/csv',
  txt: 'text/plain',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

// Web sanitizedNumber: the typed balance without commas, or '' when it isn't a number.
const sanitizedNumber = (value: string): string => {
  const parsed = parseFloat(value.replace(/,/g, ''));
  return Number.isNaN(parsed) ? '' : String(parsed);
};

// Web CommaSeparatedField (react-number-format): thousands separators, negatives allowed (an
// overdrawn account's balance).
const formatSigned = (raw: string) =>
  raw.startsWith('-')
    ? `-${formatCommaSeparatedValue(raw.slice(1))}`
    : formatCommaSeparatedValue(raw);

function BalanceInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (raw: string) => void;
}) {
  return (
    <LabeledInput
      label={label}
      value={formatSigned(value)}
      keyboardType="numeric"
      onChangeText={(text) => {
        const raw = text.replace(/,/g, '');
        if (/^-?\d*\.?\d*$/.test(raw)) onChange(raw);
      }}
    />
  );
}

// Port of live-repo accounts/bankReconciliation/statementImport/ImportStatementDialog.tsx: pick a
// CSV or Excel statement, give its period and balances, map its columns, then import it.
export default function ImportStatementDialog({
  bankAccountId,
  savedColumnMap,
  onClose,
  onImported,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();

  const [activeStep, setActiveStep] = useState(0);
  const [file, setFile] = useState<PickedFile | null>(null);
  const [header, setHeader] = useState<string[]>([]);
  const [columnMap, setColumnMap] = useState<StatementColumnMap>(savedColumnMap || {});
  // WEB-QUIRK: web keeps a has-header-row flag but offers no control for it, so every import
  // says the file has a header row.
  const hasHeaderRow = true;
  const [dateFrom, setDateFrom] = useState<string | null>(null);
  const [dateTo, setDateTo] = useState<string | null>(null);
  // The typed text; web stores sanitizedNumber() of it.
  const [openingBalance, setOpeningBalance] = useState('');
  const [closingBalance, setClosingBalance] = useState('');
  const [importResult, setImportResult] = useState<StatementImportResult | null>(null);
  const [notice, setNotice] = useState('');

  // ---- Step 1 → 2: read the file's header row ----
  const previewMutation = useMutation({
    mutationFn: (uploadedFile: PickedFile) => bankReconciliationApi.previewColumns(uploadedFile),
    onSuccess: (data) => {
      setHeader(data.header || []);
      setActiveStep(1);
    },
    onError: (error) => setNotice(getErrorMessage(error)),
  });

  // ---- Import ----
  const importMutation = useMutation({
    mutationFn: () =>
      bankReconciliationApi.importStatement(bankAccountId, {
        statement_file: file!,
        has_header_row: hasHeaderRow,
        statement_date_from: dayjs(dateFrom).format('YYYY-MM-DD'),
        statement_date_to: dayjs(dateTo).format('YYYY-MM-DD'),
        opening_balance: sanitizedNumber(openingBalance),
        closing_balance: sanitizedNumber(closingBalance),
        column_map: columnMap,
      }),
    onSuccess: (data) => {
      setImportResult(data);
      void queryClient.invalidateQueries({
        queryKey: bankReconciliationKeys.account(organizationId, bankAccountId),
      });
      void queryClient.invalidateQueries({
        queryKey: bankReconciliationKeys.bankAccounts(organizationId),
      });
      onImported?.();
      setNotice(data.message || t.messages.success);
    },
    onError: (error) => setNotice(getErrorMessage(error)),
  });

  const pickFile = async () => {
    const result = await DocumentPicker.getDocumentAsync({
      type: STATEMENT_TYPES,
      copyToCacheDirectory: true,
    });
    if (result.canceled || !result.assets?.length) return;
    const asset = result.assets[0];
    const extension = asset.name.split('.').pop()?.toLowerCase() ?? '';
    setFile({
      uri: asset.uri,
      name: asset.name,
      type: asset.mimeType || TYPE_BY_EXTENSION[extension] || 'application/octet-stream',
    });
  };

  const canProceedToMapping =
    !!file &&
    !!dateFrom &&
    !!dateTo &&
    sanitizedNumber(openingBalance) !== '' &&
    sanitizedNumber(closingBalance) !== '';
  const canImport =
    columnMap.date !== undefined &&
    columnMap.description !== undefined &&
    (columnMap.amount !== undefined ||
      columnMap.debit !== undefined ||
      columnMap.credit !== undefined);

  const columnOptions: SelectOption[] = [
    { value: '', label: t.labels.notInFile },
    ...header.map((label, index) => ({
      value: String(index),
      label: label || format(t.labels.column, { number: index + 1 }),
    })),
  ];

  const handleFieldChange = (field: keyof StatementColumnMap, value: string) =>
    setColumnMap((previous) => ({
      ...previous,
      [field]: value === '' ? undefined : Number(value),
    }));

  const pending = previewMutation.isPending || importMutation.isPending;

  if (importResult) {
    return (
      <FullScreenDialog
        title={t.title.complete}
        closeLabel={t.buttons.close}
        onDismiss={onClose}
        notice={notice}
        onNoticeDismiss={() => setNotice('')}
        footer={
          <Button mode="contained" onPress={onClose}>
            {t.buttons.close}
          </Button>
        }
      >
        <InlineAlert severity={importResult.errors?.length ? 'warning' : 'success'}>
          {importResult.message}
        </InlineAlert>
        {importResult.errors?.length ? (
          <View style={styles.errors}>
            {importResult.errors.map((rowError, index) => (
              <Text key={index} variant="bodyMedium" style={{ color: palette.error }}>
                {format(t.labels.row, { row: String(rowError.row), error: String(rowError.error) })}
              </Text>
            ))}
          </View>
        ) : null}
      </FullScreenDialog>
    );
  }

  return (
    <FullScreenDialog
      title={t.title.import}
      closeLabel={t.buttons.cancel}
      onDismiss={onClose}
      dismissable={!pending}
      notice={notice}
      onNoticeDismiss={() => setNotice('')}
      header={
        // Web Stepper.
        <View style={[styles.steps, { borderColor: palette.divider }]}>
          {[t.steps.details, t.steps.mapColumns].map((label, index) => {
            const active = index <= activeStep;
            return (
              <View key={index} style={styles.step}>
                <View
                  style={[
                    styles.stepNumber,
                    { backgroundColor: active ? palette.primary : palette.divider },
                  ]}
                >
                  <Text style={[styles.stepNumberText, { color: palette.primaryContrast }]}>
                    {index + 1}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.stepLabel,
                    { color: index === activeStep ? palette.textPrimary : palette.textSecondary },
                  ]}
                >
                  {label}
                </Text>
              </View>
            );
          })}
        </View>
      }
      footer={
        <>
          <Button mode="outlined" onPress={onClose} disabled={pending}>
            {t.buttons.cancel}
          </Button>
          {activeStep === 1 ? (
            <Button onPress={() => setActiveStep(0)} disabled={pending}>
              {t.buttons.back}
            </Button>
          ) : null}
          {activeStep === 0 ? (
            <Button
              mode="contained"
              disabled={!canProceedToMapping || previewMutation.isPending}
              loading={previewMutation.isPending}
              onPress={() => file && previewMutation.mutate(file)}
            >
              {t.buttons.next}
            </Button>
          ) : (
            <Button
              mode="contained"
              disabled={!canImport || importMutation.isPending}
              loading={importMutation.isPending}
              onPress={() => importMutation.mutate()}
            >
              {t.buttons.import}
            </Button>
          )}
        </>
      }
    >
      {activeStep === 0 ? (
        <>
          <Button
            mode="outlined"
            icon="upload"
            onPress={() => void pickFile()}
            contentStyle={styles.fileButton}
          >
            {file ? file.name : t.labels.selectFile}
          </Button>
          <DateTimeInput
            label={t.labels.statementFrom}
            value={dateFrom}
            withTime={false}
            onChange={setDateFrom}
          />
          <DateTimeInput
            label={t.labels.statementTo}
            value={dateTo}
            withTime={false}
            onChange={setDateTo}
          />
          <BalanceInput
            label={t.labels.openingBalance}
            value={openingBalance}
            onChange={setOpeningBalance}
          />
          <BalanceInput
            label={t.labels.closingBalance}
            value={closingBalance}
            onChange={setClosingBalance}
          />
        </>
      ) : (
        <>
          <Text variant="bodyMedium" style={{ color: palette.textSecondary }}>
            {t.help.mapColumns}
            {savedColumnMap ? t.help.prefilled : ''}
          </Text>
          {FIELD_KEYS.map((field) => (
            <SelectInput
              key={field}
              label={t.fieldLabels[field]}
              options={columnOptions}
              value={columnMap[field] === undefined ? '' : String(columnMap[field])}
              onChange={(option) => handleFieldChange(field, option.value)}
            />
          ))}
        </>
      )}
    </FullScreenDialog>
  );
}

const styles = StyleSheet.create({
  steps: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 24,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  step: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepNumber: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumberText: { fontFamily: fonts.semiBold, fontSize: 12 },
  stepLabel: { fontFamily: fonts.medium, fontSize: 13 },
  fileButton: { paddingVertical: 6 },
  errors: { gap: 4 },
});
