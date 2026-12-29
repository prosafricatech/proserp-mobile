// Port of live-repo projectManagement/projects/profile/updates/tab/taskProgress/taskProgressTab/
// materialUsed/MaterialIssuedForm.jsx: adds a material used on a task progress line, or edits one
// in place (a row's "Edit item"). Only Inventory products can be picked. The quantity is checked
// against the product's balance in the store on the line's date, less what other unsaved
// materials of the update already take from that store.
// Rendered inside the update form's Portal: the project comes as a prop.
import { yupResolver } from '@hookform/resolvers/yup';
import { skipToken, useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { useForm, useWatch, type Resolver } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, HelperText, IconButton, ProgressBar, Text, TextInput } from 'react-native-paper';
import * as yup from 'yup';
import type {
  ProductOption,
  StoreOption,
} from '../../../../../../../../../api/modules/processApproval/requisitions/services';
import { productsApi } from '../../../../../../../../../api/modules/procurement/products/services';
import type { ProductStoreBalances } from '../../../../../../../../../api/modules/procurement/products/types';
import type { Project } from '../../../../../../../../../api/modules/projectManagement/types';
import { useAuth } from '../../../../../../../../../auth/AuthProvider';
import {
  SelectInput,
  type SelectOption,
} from '../../../../../../../../../components/form/SelectField';
import TextField from '../../../../../../../../../components/form/TextField';
import { dictionary, format } from '../../../../../../../../../i18n';
import { fonts } from '../../../../../../../../../theme/palette';
import { useAppTheme } from '../../../../../../../../../theme/ThemeProvider';
import { storeTreeOptions } from '../../../../../../../../../components/form/storeTree';
import ClearableSelect from '../../../../../../../../procurement/reports/shared/ClearableSelect';
import {
  productOptionLabel,
  useProductOptions,
  useStoreOptions,
} from '../../../../../../../../procurement/shared/useProcurementOptions';
import { projectKeys } from '../../../../../../../projectQueries';
import type { MaterialLine, TaskLine } from '../../../../updateLines';

const m = dictionary.projectManagement.updates.materialIssued;
const tips = dictionary.tooltips;

type StoreRef = { id: number; name?: string };

type MaterialValues = {
  product_id: string;
  store: StoreRef | null;
  // As typed; read as a number by the rules and on save.
  quantity: string | null;
  measurement_unit_id: number | null;
  unit_symbol: string | null;
  remarks: string;
  // Web sets new_added when a product is picked on the form.
  new_added: boolean;
};

// What the rules read besides the form values (web keeps them as hidden form values).
type MaterialContext = {
  product?: ProductOption;
  availableBalance: number | 'N/A';
  currentBalance?: number;
};

// Web: an emptied quantity is null ("required").
function parseQuantity(text: unknown) {
  if (text === null || text === undefined || text === '') return undefined;
  if (typeof text === 'number') return text;
  return parseFloat(String(text).replace(/,/g, ''));
}

// Web secondary_units.concat(primary_unit): no units at all when the product has no
// secondary_units list.
function productUnits(product?: ProductOption) {
  if (!product?.secondary_units) return [];
  return [...product.secondary_units, product.primary_unit].filter((unit) => !!unit);
}

// measurement-unit-helpers.js unitAllowsFractional().
function unitAllowsFractional(product: ProductOption | undefined, unitId: number | null) {
  if (!product) return true;
  const unit = unitId
    ? [...(product.secondary_units ?? []), product.primary_unit].find((u) => u?.id === unitId)
    : product.primary_unit;
  return unit?.allows_fractional !== false;
}

const materialContext = (context: yup.TestContext) => context.options.context as MaterialContext;

const materialSchema = yup.object({
  product_id: yup
    .string()
    .test('product', m.errors.productRequired, (_value, context) =>
      Boolean(materialContext(context).product)
    ),
  quantity: yup
    .number()
    .transform((_value, original) => parseQuantity(original))
    .required(m.errors.quantityRequired)
    .positive(m.errors.quantityPositive)
    .typeError(m.errors.quantityRequired)
    .test('whole-unit', m.errors.wholeUnit, (value, context) => {
      const { product } = materialContext(context);
      return (
        unitAllowsFractional(product, context.parent.measurement_unit_id) ||
        !value ||
        Number.isInteger(value)
      );
    })
    .test('balance-check', m.errors.exceedsBalance, (value, context) => {
      const { availableBalance } = materialContext(context);
      return availableBalance === 'N/A' || !value || value <= availableBalance;
    })
    // WEB-QUIRK: with no balance known ('N/A', e.g. no store picked) the current balance counts
    // as 0, so any quantity is refused until a store's balance is loaded.
    .test('negative-balance-check', '', (value, context) => {
      const { availableBalance, currentBalance } = materialContext(context);
      const current = Number(currentBalance) || 0;
      const available = availableBalance === 'N/A' ? NaN : availableBalance;
      if (current >= available) return true;
      return (
        !value ||
        value <= current ||
        context.createError({
          message: format(m.errors.negativeBalance, { balance: current.toLocaleString() }),
        })
      );
    }),
});

const materialResolver = yupResolver(materialSchema) as unknown as Resolver<
  MaterialValues,
  MaterialContext
>;

type Props = {
  // The task progress line the material belongs to (web taskProgressItem) and its position.
  line: TaskLine;
  lineIndex: number;
  // Every line of the update, for what other unsaved materials take from the same store.
  lines: TaskLine[];
  project: Project;
  // The material a row edits, at `index`; none (and -1) for the add form.
  material?: MaterialLine | null;
  index?: number;
  onApply: (material: MaterialLine, index: number) => void;
  onCloseEdit?: () => void;
};

export default function MaterialIssuedForm({
  line,
  lineIndex,
  lines,
  project,
  material = null,
  index = -1,
  onApply,
  onCloseEdit,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const products = useProductOptions().data ?? [];
  const allStores = useStoreOptions().data ?? [];

  // ---------- Form ----------
  const [defaults] = useState<MaterialValues>(() => ({
    product_id: material?.product?.id ? String(material.product.id) : '',
    store: material?.store ? { id: material.store.id, name: material.store.name } : null,
    quantity:
      material?.quantity !== undefined && material?.quantity !== null
        ? String(material.quantity)
        : null,
    measurement_unit_id: material
      ? (material.measurement_unit_id ?? material.measurement_unit?.id ?? null)
      : null,
    unit_symbol: material
      ? material.measurement_unit?.symbol || material.unit_symbol || null
      : null,
    remarks: material?.remarks ?? '',
    new_added: false,
  }));

  const { control, handleSubmit, setValue, clearErrors, reset, formState } =
    useForm<MaterialValues>({
      defaultValues: defaults,
      // The quantity rules read the balances worked out below, from the latest render.
      resolver: (values, _context, options) => materialResolver(values, validationContext, options),
    });
  const productId = useWatch({ control, name: 'product_id' });
  const store = useWatch({ control, name: 'store' });
  const quantityText = useWatch({ control, name: 'quantity' });
  const unitId = useWatch({ control, name: 'measurement_unit_id' });

  const product = products.find((option) => String(option.id) === productId);
  const units = productUnits(product);
  const storeId = store?.id ?? null;

  // ---------- Balance (web retrieveBalances) ----------
  // The balance on the line's date; a saved material keeps its own date (web prefers each the
  // other way round).
  const balanceDate = line.execution_date || material?.execution_date;
  const materialDate = material?.execution_date || line.execution_date;
  const balanceParams =
    product && storeId
      ? {
          as_at: balanceDate,
          productId: product.id,
          storeIds: [storeId],
          costCenterId: project.cost_center?.id,
          measurement_unit_id: unitId ?? undefined,
        }
      : null;
  const balanceQuery = useQuery({
    queryKey: projectKeys.updates.materialBalances(
      authOrganization?.organization.id,
      balanceParams
    ),
    queryFn: balanceParams
      ? async () => (await productsApi.storeBalances(balanceParams)) as ProductStoreBalances
      : skipToken,
    // Web asks the backend again every time the form changes.
    staleTime: 0,
  });

  // Unsaved materials of the same product and store, on any line of the update, converted to the
  // picked unit. Saved ones are already out of the store; a row editor leaves itself out.
  const pickedUnit = units.find((unit) => unit.id === unitId);
  const primaryUnitId = product?.primary_unit?.id;
  const existingQuantity = lines
    .flatMap((taskLine, taskIndex) =>
      taskLine.material_used.map((item, itemIndex) => ({ item, taskIndex, itemIndex }))
    )
    .filter(({ item, taskIndex, itemIndex }) => {
      if (item.store?.id !== storeId || item.product?.id !== product?.id) return false;
      if (item.id) return false;
      if (material?.id) return item.id !== material.id;
      if (index > -1) return !(taskIndex === lineIndex && itemIndex === index);
      return true;
    })
    .reduce((total, { item }) => {
      const itemUnitFactor =
        units.find((unit) => unit.id === item.measurement_unit_id)?.conversion_factor || 1;
      const pickedUnitFactor = pickedUnit?.conversion_factor || 1;
      const conversionFactor =
        pickedUnit?.id === primaryUnitId
          ? item.measurement_unit_id !== primaryUnitId
            ? 1 / itemUnitFactor
            : 1
          : item.measurement_unit_id === primaryUnitId
            ? pickedUnitFactor
            : pickedUnitFactor / itemUnitFactor;
      return total + (parseFloat(String(item.quantity)) || 0) * conversionFactor;
    }, 0);

  // A saved material being edited gets its own saved quantity back.
  const editableQuantity = material?.id ? parseFloat(String(material.quantity)) || 0 : 0;
  let availableBalance: number | 'N/A' = 'N/A';
  let currentBalance: number | undefined;
  if (balanceParams && balanceQuery.data) {
    const balances = balanceQuery.data.stock_balances;
    const storeBalance =
      balances?.find((balance) => balance.cost_center_id === project.cost_center?.id) ||
      balances?.[0];
    // Deviation: web adds the backend's figure as it comes (a numeric string would be joined
    // as text); mobile reads it as a number.
    const current = Number(storeBalance?.current_balance) || 0;
    availableBalance = current + editableQuantity - existingQuantity;
    currentBalance = current + editableQuantity;
  }
  const validationContext: MaterialContext = { product, availableBalance, currentBalance };

  // ---------- Save (web updateItems) ----------
  const apply = (values: MaterialValues) => {
    if (!product) return;
    // WEB-QUIRK: web saves its whole form state as the material: the balances, the line's
    // position (projectTaskIndex), new_added, and the conversion factor it opened with (a unit
    // change does not update it).
    const next: MaterialLine = {
      id: material?.id,
      execution_date: materialDate,
      product,
      product_id: product.id,
      available_balance: availableBalance,
      ...(currentBalance !== undefined ? { current_balance: currentBalance } : {}),
      projectTaskIndex: lineIndex,
      store_id: values.store?.id,
      store: values.store,
      remarks: values.remarks,
      quantity: parseQuantity(values.quantity),
      conversion_factor: material ? material.conversion_factor : 1,
      measurement_unit_id: values.measurement_unit_id ?? undefined,
      unit_symbol: values.unit_symbol ?? undefined,
      ...(values.new_added ? { new_added: true } : {}),
    };
    onApply(next, index);
    reset();
    onCloseEdit?.();
  };

  // ---------- Options ----------
  const productOptions: SelectOption[] = products
    .filter((option) => option.type === 'Inventory')
    .map((option) => ({ value: String(option.id), label: productOptionLabel(option) }));

  // Web StoreSelector (with sub-stores): the subcontract's store, else the project's stores, else
  // every store.
  const proposedStores: StoreRef[] | undefined = line.project_subcontract?.store
    ? [line.project_subcontract.store]
    : project.stores;
  const storeChoices = storeTreeOptions((proposedStores ?? allStores) as StoreOption[]);
  const storeOptions: SelectOption[] = storeChoices.map((choice) => ({
    value: String(choice.id),
    label: `${'  '.repeat(choice.depth)}${choice.name ?? ''}`,
  }));
  if (store && !storeOptions.some((option) => option.value === String(store.id))) {
    storeOptions.unshift({ value: String(store.id), label: store.name ?? String(store.id) });
  }

  const unitOptions: SelectOption[] = units.map((unit) => ({
    value: String(unit.id),
    label: unit.unit_symbol ?? '',
  }));
  const unitSymbol = units.find((unit) => unit.id === unitId)?.unit_symbol;

  // ---------- Handlers ----------
  const selectProduct = (option: SelectOption | null) => {
    clearErrors('quantity');
    const picked = option ? products.find((item) => String(item.id) === option.value) : undefined;
    if (!picked) {
      setValue('product_id', '', { shouldDirty: true, shouldValidate: true });
      return;
    }
    setValue('product_id', String(picked.id), { shouldDirty: true, shouldValidate: true });
    setValue('measurement_unit_id', picked.primary_unit?.id ?? null);
    setValue('unit_symbol', picked.primary_unit?.unit_symbol ?? null);
    setValue('new_added', true);
    // Web picks the subcontract's store for a new material.
    const subcontractStore = line.project_subcontract?.store;
    if (subcontractStore && !material) {
      setValue(
        'store',
        { id: subcontractStore.id, name: subcontractStore.name },
        { shouldValidate: true, shouldDirty: true }
      );
    }
  };

  const selectStore = (option: SelectOption | null) => {
    const picked = option
      ? (storeChoices.find((choice) => String(choice.id) === option.value) ??
        (store && String(store.id) === option.value ? store : undefined))
      : undefined;
    setValue('store', picked ? { id: picked.id, name: picked.name } : null, {
      shouldValidate: true,
      shouldDirty: true,
    });
  };

  const quantityError = formState.errors.quantity?.message;

  return (
    <View style={[styles.form, { borderColor: palette.divider }]}>
      <ClearableSelect
        label={m.labels.product}
        options={productOptions}
        value={productId}
        error={formState.errors.product_id?.message}
        onChange={selectProduct}
      />

      <ClearableSelect
        label={m.labels.store}
        options={storeOptions}
        value={storeId ? String(storeId) : ''}
        onChange={selectStore}
      />

      {product && storeId ? (
        balanceQuery.isFetching ? (
          <ProgressBar indeterminate style={styles.progress} />
        ) : (
          // Web shows the figure as it is, with the picked unit.
          <View>
            <Text style={[styles.label, { color: palette.textSecondary }]}>
              {m.labels.availableBalance}
            </Text>
            <TextInput
              mode="outlined"
              value={String(availableBalance)}
              editable={false}
              accessibilityLabel={m.labels.availableBalance}
              outlineStyle={styles.outline}
              outlineColor={palette.divider}
              style={{ backgroundColor: palette.paper }}
              right={unitSymbol ? <TextInput.Affix text={unitSymbol} /> : undefined}
            />
          </View>
        )
      ) : null}

      <View style={styles.quantityRow}>
        <View style={styles.flex}>
          <Text style={[styles.label, { color: palette.textSecondary }]}>{m.labels.quantity}</Text>
          <TextInput
            mode="outlined"
            value={quantityText ?? ''}
            keyboardType="decimal-pad"
            accessibilityLabel={m.labels.quantity}
            error={!!quantityError}
            outlineStyle={styles.outline}
            outlineColor={palette.divider}
            style={{ backgroundColor: palette.paper }}
            onChangeText={(text) => {
              const raw = text.replace(/,/g, '');
              if (raw !== '' && !/^\d*\.?\d*$/.test(raw)) return;
              setValue('quantity', raw === '' ? null : raw, {
                shouldValidate: true,
                shouldDirty: true,
              });
            }}
          />
        </View>
        {product && unitId ? (
          <View style={styles.unit}>
            <SelectInput
              label={tips.unit}
              options={unitOptions}
              value={String(unitId)}
              onChange={(option) => {
                const picked = units.find((unit) => String(unit.id) === option.value);
                if (!picked) return;
                setValue('measurement_unit_id', picked.id);
                setValue('unit_symbol', picked.unit_symbol ?? null);
              }}
            />
          </View>
        ) : null}
      </View>
      <HelperText type="error" visible={!!quantityError} style={styles.helper}>
        {quantityError}
      </HelperText>

      <TextField
        control={control}
        name="remarks"
        label={m.labels.remarks}
        multiline
        numberOfLines={2}
      />

      <View style={styles.actions}>
        <Button
          mode="contained"
          compact
          icon={material ? 'check' : 'plus'}
          onPress={() => void handleSubmit(apply)()}
        >
          {material ? m.buttons.done : m.buttons.add}
        </Button>
        {material ? (
          <IconButton
            icon="close-box-outline"
            iconColor={palette.success}
            accessibilityLabel={tips.closeEdit}
            onPress={onCloseEdit}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { borderWidth: 1, borderRadius: 10, padding: 10, gap: 4, marginBottom: 8 },
  flex: { flex: 1 },
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  outline: { borderRadius: 10 },
  progress: { marginVertical: 16 },
  quantityRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  unit: { width: 120 },
  helper: { marginTop: -4 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 4 },
});
