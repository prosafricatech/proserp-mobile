import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import * as DocumentPicker from 'expo-document-picker';
import React from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, HelperText, Text } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage } from '../../../../api/client';
import { productsApi } from '../../../../api/modules/procurement/products/services';
import type { PickedFile } from '../../../../api/upload';
import { useAuth } from '../../../../auth/AuthProvider';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import SelectField from '../../../../components/form/SelectField';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { useLedgerOptions } from '../../../accounts/ledgers/forms/useLedgerOptions';
import { invalidateProducts, useOrganizationId } from '../productsShared';

const excelForm = dictionary.procurement.products.excelForm;
const excelImport = dictionary.procurement.forms.products.excelImport;
const extra = dictionary.procurementExtra.products.excelImport;
const validation = excelImport.errors.validation;

// Web LedgerSelect allowedGroups of the stock complement ledger.
const COMPLEMENT_LEDGER_GROUPS = ['Capital', 'Expenses', 'Accounts Payable'];

const schema = yup.object({
  // Web marks the file input `required`, so the browser blocks the upload without a file.
  products_excel: yup.mixed<PickedFile>().required(extra.fileRequired),
  stock_as_at: yup
    .string()
    .required(validation.stockDate.required)
    .typeError(validation.stockDate.required),
  stock_complement_ledger_id: yup
    .number()
    .positive(validation.complementLedger.required)
    .required(validation.complementLedger.required)
    .typeError(validation.complementLedger.required),
});

type FormValues = {
  products_excel: PickedFile | null;
  stock_as_at: string | null;
  stock_complement_ledger_id: string;
};

type Props = {
  onClose: () => void;
  onNotice: (message: string) => void; // success, shown after the dialog closes
  onError: (message: string) => void; // shown inside the dialog
};

// Port of live-repo products/ProductsExcelImport.jsx: upload a filled products registration
// template with its stock date and stock complement ledger.
export default function ProductsExcelImport({ onClose, onNotice, onError }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = useOrganizationId();
  const queryClient = useQueryClient();
  const ledgerOptions = useLedgerOptions(COMPLEMENT_LEDGER_GROUPS, true);

  const { control, handleSubmit } = useForm<FormValues>({
    resolver: yupResolver(schema) as never,
    defaultValues: {
      products_excel: null,
      stock_as_at: dayjs().toISOString(),
      stock_complement_ledger_id: '',
    },
  });

  // ---- Upload ----
  const uploadExcel = useMutation({
    mutationFn: productsApi.importRegistrationExcel,
    onSuccess: (data) => {
      if (data?.message) onNotice(data.message);
      onClose();
      invalidateProducts(queryClient, organizationId, { withParams: true });
    },
    // Web shows only a backend message; mobile always says why the upload failed.
    onError: (error) => onError(getErrorMessage(error, dictionary.masters.common.failed)),
  });

  const submit = handleSubmit((values) =>
    uploadExcel.mutate({
      products_excel: values.products_excel!,
      stock_as_at: values.stock_as_at!,
      stock_complement_ledger_id: Number(values.stock_complement_ledger_id),
    })
  );

  // Mobile document picker in place of web's <input type="file"> (no accept filter on web).
  const pickFile = async (onChange: (file: PickedFile) => void) => {
    const result = await DocumentPicker.getDocumentAsync({
      type: '*/*',
      copyToCacheDirectory: true,
    });
    if (result.canceled || !result.assets?.length) return;
    const asset = result.assets[0];
    onChange({
      uri: asset.uri,
      name: asset.name,
      type: asset.mimeType ?? 'application/octet-stream',
    });
  };

  return (
    <View style={styles.flex}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Controller
          control={control}
          name="products_excel"
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <View>
              <Text style={[styles.label, { color: palette.textSecondary }]}>
                {excelImport.labels.productsExcel}
              </Text>
              <View
                style={[styles.fileRow, { borderColor: error ? palette.error : palette.divider }]}
              >
                <Button
                  mode="outlined"
                  compact
                  icon="file-excel"
                  disabled={uploadExcel.isPending}
                  onPress={() => void pickFile(onChange)}
                >
                  {extra.chooseFile}
                </Button>
                <Text
                  numberOfLines={1}
                  style={[
                    styles.fileName,
                    { color: value ? palette.textPrimary : palette.textSecondary },
                  ]}
                >
                  {value?.name ?? extra.noFileChosen}
                </Text>
              </View>
              <HelperText type="error" visible={!!error}>
                {error?.message}
              </HelperText>
            </View>
          )}
        />

        <Controller
          control={control}
          name="stock_as_at"
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <DateTimeInput
              label={excelForm.labels.stockAsAt}
              value={value}
              minDate={authOrganization?.organization.recording_start_date}
              error={error?.message}
              onChange={onChange}
            />
          )}
        />

        <SelectField
          control={control}
          name="stock_complement_ledger_id"
          label={excelForm.labels.stockComplementtLedger}
          options={ledgerOptions}
        />
      </ScrollView>

      <View style={[styles.footer, { borderColor: palette.divider }]}>
        <Button onPress={onClose} disabled={uploadExcel.isPending}>
          {excelForm.buttons.cancel}
        </Button>
        <Button
          mode="contained"
          icon="upload"
          buttonColor={palette.success}
          loading={uploadExcel.isPending}
          disabled={uploadExcel.isPending}
          onPress={() => void submit()}
        >
          {excelForm.buttons.upload}
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, gap: 8 },
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  fileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
  },
  fileName: { flex: 1 },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    padding: 12,
    borderTopWidth: 1,
  },
});
