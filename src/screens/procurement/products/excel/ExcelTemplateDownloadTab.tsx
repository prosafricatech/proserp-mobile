import { yupResolver } from '@hookform/resolvers/yup';
import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Checkbox, IconButton } from 'react-native-paper';
import * as yup from 'yup';
import { productsApi } from '../../../../api/modules/procurement/products/services';
import type { ProductTemplateRequest } from '../../../../api/modules/procurement/products/types';
import { useAuth } from '../../../../auth/AuthProvider';
import type { CostCenterOption } from '../../../../components/form/CostCenterMultiSelect';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import { SelectInput } from '../../../../components/form/SelectField';
import { dictionary } from '../../../../i18n';
import { shareExcel } from '../../../../lib/files/share';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { useStoreOptions } from '../../shared/useProcurementOptions';
import TemplateCostCenterSelect from './TemplateCostCenterSelect';

const excelForm = dictionary.procurement.products.excelForm;
const excelImport = dictionary.procurement.forms.products.excelImport;
const extra = dictionary.procurementExtra.products.excelTemplate;

// Same schema as web. WEB-QUIRK: `.required()` followed by `.nullable()` lets a store row
// without a store (name null) pass validation in yup 1; kept so the same requests go out.
const schema = yup.object({
  stores: yup
    .array()
    .of(
      yup.object().shape({
        name: yup
          .string()
          .required(excelImport.errors.validation.store.required)
          .typeError(excelImport.errors.validation.store.required)
          .nullable(),
        cost_centers: yup
          .array()
          .min(1, excelImport.errors.validation.costCenter.required)
          .typeError(excelImport.errors.validation.costCenter.required),
      })
    )
    .nullable(),
});

type StoreRowValues = { name: string | null; cost_centers: string[] };

type FormValues = {
  withProducts: boolean;
  withStock: boolean;
  withAverageCost: boolean;
  as_at: string | null;
  stores: StoreRowValues[];
};

type StoreOption = { id: number; name: string };

type Props = {
  onClose: () => void;
  onError: (message: string) => void;
};

// Port of live-repo products/ExcelTemplateDownloadTab.jsx: choose stores (with cost centers)
// and what to pre-fill, then download the products registration template.
export default function ExcelTemplateDownloadTab({ onClose, onError }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const [isDownloadingTemplate, setIsDownloadingTemplate] = useState(false);

  // Web ProductsProvider storeOptions: GET /store_options?mainOnly=true (top-level stores).
  const storeOptionsQuery = useStoreOptions();
  const storeOptions = useMemo(
    () => (storeOptionsQuery.data ?? []) as StoreOption[],
    [storeOptionsQuery.data]
  );

  const {
    control,
    handleSubmit,
    setValue,
    getValues,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: yupResolver(schema) as never,
    defaultValues: {
      withProducts: false,
      withStock: false,
      withAverageCost: false,
      as_at: null,
      stores: [],
    },
  });
  const { fields, append, remove } = useFieldArray({ name: 'stores', control });
  const [withProducts, withStock, withAverageCost, asAt] = useWatch({
    control,
    name: ['withProducts', 'withStock', 'withAverageCost', 'as_at'],
  });

  // Web resets as_at in an effect whenever the store rows or the stock / average cost boxes
  // change: now when there are stores and either box is ticked, otherwise null. Mobile does
  // the same from the handlers that change them.
  const resetAsAt = (storeCount: number, stock: boolean, averageCost: boolean) =>
    setValue('as_at', storeCount > 0 && (stock || averageCost) ? dayjs().toISOString() : null);

  const addStore = () => {
    append({ name: null, cost_centers: [] });
    resetAsAt(fields.length + 1, getValues('withStock'), getValues('withAverageCost'));
  };

  const removeStore = (index: number) => {
    remove(index);
    resetAsAt(fields.length - 1, getValues('withStock'), getValues('withAverageCost'));
  };

  // WEB-QUIRK: "With Stock" / "With Average Cost" keep their value when the last store row is
  // removed and the boxes are hidden, so the request still carries them.
  const toggleStock = () => {
    setValue('withStock', !withStock);
    resetAsAt(fields.length, !withStock, withAverageCost);
  };

  const toggleAverageCost = () => {
    setValue('withAverageCost', !withAverageCost);
    resetAsAt(fields.length, withStock, !withAverageCost);
  };

  const downloadExcelTemplate = async (values: FormValues) => {
    try {
      setIsDownloadingTemplate(true);
      const buffer = await productsApi.registrationTemplate(values as ProductTemplateRequest);
      await shareExcel(buffer, 'Products Registration Template.xlsx');
    } catch {
      onError(excelImport.messages.templateDownloadFailed);
    } finally {
      setIsDownloadingTemplate(false);
    }
  };

  const submit = handleSubmit(downloadExcelTemplate);

  return (
    <View style={styles.flex}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {fields.length > 0 && (withAverageCost || withStock) ? (
          <DateTimeInput
            label={excelImport.labels.asAt}
            value={asAt}
            minDate={authOrganization?.organization.recording_start_date}
            onChange={(value) =>
              setValue('as_at', value, { shouldValidate: true, shouldDirty: true })
            }
          />
        ) : null}

        {fields.map((field, index) => (
          <StoreRow
            key={field.id}
            storeOptions={storeOptions}
            storeError={errors.stores?.[index]?.name?.message}
            costCenterError={errors.stores?.[index]?.cost_centers?.message}
            onStoreChange={(name) =>
              setValue(`stores.${index}.name`, name, { shouldValidate: true, shouldDirty: true })
            }
            onCostCentersChange={(names) =>
              setValue(`stores.${index}.cost_centers`, names, {
                shouldValidate: true,
                shouldDirty: true,
              })
            }
            onRemove={() => removeStore(index)}
          />
        ))}

        <View style={styles.addRow}>
          <Button
            mode="outlined"
            compact
            icon="plus"
            accessibilityHint={dictionary.tooltips.addStore}
            onPress={addStore}
          >
            {excelForm.buttons.addStore}
          </Button>
        </View>

        <Checkbox.Item
          label={excelForm.labels.withProduct}
          status={withProducts ? 'checked' : 'unchecked'}
          onPress={() => setValue('withProducts', !withProducts)}
          position="leading"
          labelStyle={styles.checkboxLabel}
        />
        {fields.length > 0 ? (
          <>
            <Checkbox.Item
              label={extra.withStock}
              status={withStock ? 'checked' : 'unchecked'}
              onPress={toggleStock}
              position="leading"
              labelStyle={styles.checkboxLabel}
            />
            <Checkbox.Item
              label={extra.withAverageCost}
              status={withAverageCost ? 'checked' : 'unchecked'}
              onPress={toggleAverageCost}
              position="leading"
              labelStyle={styles.checkboxLabel}
            />
          </>
        ) : null}
      </ScrollView>

      <View style={[styles.footer, { borderColor: palette.divider }]}>
        <Button onPress={onClose} disabled={isDownloadingTemplate}>
          {excelForm.buttons.cancel}
        </Button>
        <Button
          mode="contained"
          icon="download"
          buttonColor={palette.success}
          loading={isDownloadingTemplate}
          disabled={isDownloadingTemplate}
          onPress={() => void submit()}
        >
          {excelForm.buttons.download}
        </Button>
      </View>
    </View>
  );
}

type StoreRowProps = {
  storeOptions: StoreOption[];
  storeError?: string;
  costCenterError?: string;
  onStoreChange: (name: string | null) => void;
  onCostCentersChange: (names: string[]) => void;
  onRemove: () => void;
};

// One store row. Like web's uncontrolled Autocompletes, the picked store and cost centers
// live in the row while the form keeps only what is sent: the store name and the cost
// center names.
function StoreRow({
  storeOptions,
  storeError,
  costCenterError,
  onStoreChange,
  onCostCentersChange,
  onRemove,
}: StoreRowProps) {
  const { palette } = useAppTheme();
  const [storeId, setStoreId] = useState('');
  const [costCenters, setCostCenters] = useState<CostCenterOption[]>([]);
  const options = useMemo(
    () => storeOptions.map((store) => ({ value: String(store.id), label: store.name })),
    [storeOptions]
  );

  return (
    <View style={[styles.storeRow, { borderColor: palette.divider }]}>
      <View style={styles.flex}>
        <SelectInput
          label={excelImport.labels.store}
          options={options}
          value={storeId}
          error={storeError}
          onChange={(option) => {
            setStoreId(option.value);
            onStoreChange(option.label);
          }}
        />
        <TemplateCostCenterSelect
          value={costCenters}
          error={costCenterError}
          onChange={(value) => {
            setCostCenters(value);
            onCostCentersChange(value.map((costCenter) => costCenter.name));
          }}
        />
      </View>
      <IconButton
        icon="close-box"
        iconColor={palette.error}
        accessibilityLabel={dictionary.tooltips.remove}
        onPress={onRemove}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, gap: 8 },
  storeRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderWidth: 1,
    borderRadius: 10,
    paddingLeft: 12,
    paddingTop: 12,
  },
  addRow: { flexDirection: 'row', justifyContent: 'flex-end' },
  checkboxLabel: { textAlign: 'left' },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    padding: 12,
    borderTopWidth: 1,
  },
});
