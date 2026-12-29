import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import React, { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, Divider, HelperText, Text } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage } from '../../../../api/client';
import { priceListsApi } from '../../../../api/modules/pos/priceLists/services';
import type { PickedFile } from '../../../../api/upload';
import { useAuth } from '../../../../auth/AuthProvider';
import FullScreenDialog from '../../../../components/common/FullScreenDialog';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import { dictionary } from '../../../../i18n';
import { shareExcel } from '../../../../lib/files/share';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { OutletSelector } from '../../outlet/OutletSelector';
import { invalidatePriceLists } from '../priceListQueries';

const e = dictionary.posExtra.masters.priceListExcel;
const common = dictionary.masters.common;

// Web <input accept=".xlsx, .xls">.
const EXCEL_TYPES = [
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-excel',
];

const schema = yup.object({
  effective_date: yup.string().required(e.effectiveDateRequired).typeError(e.effectiveDateRequired),
  sales_outlet_ids: yup.array().min(1, e.outletsRequired).required(e.outletsRequired),
  // Web marks the file input `required`, so the browser blocks the upload without a file.
  price_lists_excel: yup.mixed<PickedFile>().required(e.fileRequired),
});

type ExcelValues = {
  effective_date: string | null;
  sales_outlet_ids: (number | string)[];
  price_lists_excel: PickedFile | null;
};

const emptyValues: ExcelValues = {
  effective_date: null,
  sales_outlet_ids: [],
  price_lists_excel: null,
};

type Props = {
  onClose: () => void;
  onNotice: (message: string) => void;
};

// Port of live-repo pos/priceLists/excel/PriceListsExcel.tsx: upload a filled price list
// template for an effective date and outlets, or download the template.
export default function PriceListsExcel({ onClose, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const queryClient = useQueryClient();
  const [uploadFieldsKey, setUploadFieldsKey] = useState(0);
  const [isDownloadingTemplate, setIsDownloadingTemplate] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const { control, handleSubmit, setValue, reset } = useForm<ExcelValues>({
    resolver: yupResolver(schema) as never,
    defaultValues: emptyValues,
  });
  const selectedOutlets = useWatch({ control, name: 'sales_outlet_ids' }) || [];

  // ---- Upload ----
  const uploadExcel = useMutation({
    mutationFn: priceListsApi.importExcel,
    onSuccess: (data) => {
      if (data?.message) onNotice(data.message);
      onClose();
      invalidatePriceLists(queryClient, authOrganization?.organization.id);
    },
    // Web shows only a backend message; mobile always says why the upload failed.
    onError: (error) => setErrorMessage(getErrorMessage(error, common.failed)),
  });

  const upload = handleSubmit((values) =>
    uploadExcel.mutate({
      effective_date: values.effective_date!,
      sales_outlet_ids: values.sales_outlet_ids,
      price_lists_excel: values.price_lists_excel!,
    })
  );

  // ---- Template (POST /pricelist-excel-template), shared instead of downloaded ----
  const downloadExcelTemplate = async () => {
    setIsDownloadingTemplate(true);
    // Web remounts the upload fields here; mobile also clears their values so the form matches
    // what it shows.
    reset(emptyValues);
    setUploadFieldsKey((key) => key + 1);
    try {
      const data = await priceListsApi.downloadExcelTemplate();
      await shareExcel(data, 'Price List Excel Template.xlsx');
    } catch {
      setErrorMessage(e.downloadError);
    } finally {
      setIsDownloadingTemplate(false);
    }
  };

  const pickFile = async (onChange: (file: PickedFile) => void) => {
    const result = await DocumentPicker.getDocumentAsync({
      type: EXCEL_TYPES,
      copyToCacheDirectory: true,
    });
    if (result.canceled || !result.assets?.length) return;
    const asset = result.assets[0];
    onChange({
      uri: asset.uri,
      name: asset.name,
      type: asset.mimeType ?? EXCEL_TYPES[0],
    });
  };

  return (
    <FullScreenDialog
      title={e.title}
      closeLabel={e.cancel}
      onDismiss={onClose}
      dismissable={!uploadExcel.isPending}
      notice={errorMessage}
      onNoticeDismiss={() => setErrorMessage('')}
      footer={
        <Button mode="outlined" onPress={onClose} disabled={uploadExcel.isPending}>
          {e.cancel}
        </Button>
      }
    >
      <View key={uploadFieldsKey} style={styles.fields}>
        <Controller
          control={control}
          name="effective_date"
          render={({ field, fieldState }) => (
            <DateTimeInput
              label={e.effectiveDate}
              withTime={false}
              value={field.value}
              minDate={authOrganization?.organization.recording_start_date}
              error={fieldState.error?.message}
              onChange={(value) =>
                setValue('effective_date', value ?? '', { shouldDirty: true, shouldValidate: true })
              }
            />
          )}
        />

        <Controller
          control={control}
          name="sales_outlet_ids"
          render={({ fieldState }) => (
            <OutletSelector
              multiple
              label={e.outlets}
              error={fieldState.error?.message}
              onChange={(value) =>
                setValue(
                  'sales_outlet_ids',
                  (Array.isArray(value) ? value : value ? [value] : []).map((outlet) => outlet.id),
                  { shouldValidate: true }
                )
              }
            />
          )}
        />

        <Controller
          control={control}
          name="price_lists_excel"
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <View>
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
                  {e.chooseFile}
                </Button>
                <Text
                  numberOfLines={1}
                  style={[
                    styles.fileName,
                    { color: value ? palette.textPrimary : palette.textSecondary },
                  ]}
                >
                  {value?.name ?? e.noFileChosen}
                </Text>
              </View>
              {error ? (
                <HelperText type="error" visible>
                  {error.message}
                </HelperText>
              ) : null}
            </View>
          )}
        />

        <View style={styles.buttonRow}>
          <Button
            mode="contained"
            icon="upload"
            buttonColor={palette.success}
            loading={uploadExcel.isPending}
            disabled={uploadExcel.isPending || selectedOutlets.length === 0}
            onPress={() => void upload()}
          >
            {e.upload}
          </Button>
        </View>
      </View>

      <View style={styles.orRow}>
        <Divider style={styles.flex} />
        <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
          {e.or}
        </Text>
        <Divider style={styles.flex} />
      </View>

      <Text style={{ color: palette.textPrimary }}>{e.downloadPrompt}</Text>
      <View style={styles.buttonRow}>
        <Button
          mode="outlined"
          icon="download"
          loading={isDownloadingTemplate}
          disabled={isDownloadingTemplate}
          onPress={() => void downloadExcelTemplate()}
        >
          {e.downloadTemplate}
        </Button>
      </View>
    </FullScreenDialog>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  fields: { gap: 8 },
  fileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
  },
  fileName: { flex: 1, fontFamily: fonts.regular },
  buttonRow: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 8 },
  orRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 16 },
});
