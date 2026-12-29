import { yupResolver } from '@hookform/resolvers/yup';
import { keepPreviousData, skipToken, useQuery } from '@tanstack/react-query';
import React, { useImperativeHandle, useState } from 'react';
import { useForm, useWatch, type Resolver } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, HelperText, IconButton, ProgressBar, Text, TextInput } from 'react-native-paper';
import * as yup from 'yup';
import type {
  ConsumptionLine,
  ProductStoreBalances,
} from '../../../../api/modules/procurement/inventoryConsumptions/services';
import { productsApi } from '../../../../api/modules/procurement/products/services';
import type { ProductOption } from '../../../../api/modules/processApproval/requisitions/services';
import { SelectInput } from '../../../../components/form/SelectField';
import TextField from '../../../../components/form/TextField';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { productUnits } from '../../../processApproval/requisitions/form/itemMath';
import ClearableSelect from '../../reports/shared/ClearableSelect';
import { useLedgerChoices } from '../../reports/shared/reportOptions';
import { productOptionLabel } from '../../shared/useProcurementOptions';
import { useConsumptionKeys } from '../consumptionShared';

// Port of live-repo inventoryConsumptions/form/InventoryConsumptionItemForm.jsx: the "Add" form
// under the consumption fields, and the editor a row opens.

const f = dictionary.procurement.forms.inventoryConsumptions.form;
const t = dictionary.procurementExtra.consumptionsReports.consumptions;
const v = f.errors.validation;

// Web LedgerSelect allowedGroups for the corresponding (expense) ledger.
const LEDGER_GROUPS = ['Expenses', 'Fixed Assets'];

// What the consumption form needs from every open item form: web's submitItemForm flag
// ("Add and Submit") and setIsDirty (the "Unsaved Changes" warning).
export type ConsumptionItemFormHandle = {
  // Validates and puts the line on the list; false when the form has errors.
  submit: () => Promise<boolean>;
  // The product, quantity or description differs from what the form opened with.
  isDirty: () => boolean;
};

// Web getUpdatedBalanceItems: what the balance lookup reads from the consumption form.
export type BalanceContext = {
  storeId: number | '' | null;
  costCenterId: number | null;
  consumptionDate: string;
};

type ItemValues = {
  product_id: string;
  // The typed text; null until the user types (web keeps quantity null until then).
  quantity: string | null;
  measurement_unit_id: number | null;
  conversion_factor?: number | null;
  unit_symbol: string | null;
  ledger: { id: number; name: string } | null;
  ledger_id: number | null;
  description: string;
};

// What the rules read besides the form values: the product options, and the balances web keeps
// as hidden form values.
type ItemContext = {
  products: ProductOption[];
  availableBalance: number | 'N/A';
  currentBalance: number;
};

// Web sanitizedNumber() plus the schema's NaN → undefined transform: never typed → "required",
// emptied → 0 ("positive"). The resolver hands the save the schema's cast value (a number).
function parseQuantity(text: string | number | null | undefined) {
  if (text === null || text === undefined) return undefined;
  if (typeof text === 'number') return text;
  if (text === '') return 0;
  const value = parseFloat(text.replace(/,/g, ''));
  return Number.isNaN(value) ? undefined : value;
}

// measurement-unit-helpers.js unitAllowsFractional(), as web calls it: legacy products without
// a primary unit always allow fractions.
function webUnitAllowsFractional(product: ProductOption | undefined, unitId: number | null) {
  if (!product) return true;
  const unit = unitId
    ? [...(product.secondary_units ?? []), product.primary_unit].find((u) => u?.id === unitId)
    : product.primary_unit;
  return unit?.allows_fractional !== false;
}

// The picked product among the Inventory options (web keeps the product object in the form).
function pickedProduct(context: yup.TestContext) {
  const { products } = context.options.context as ItemContext;
  const productId = String(context.parent.product_id ?? '');
  return products.find((option) => option.type === 'Inventory' && String(option.id) === productId);
}

const itemSchema = yup.object({
  // Web validates the product object, found among the Inventory options only.
  product_id: yup
    .string()
    .required(v.product.required)
    .test('product-option', v.product.required, (_value, context) =>
      Boolean(pickedProduct(context))
    ),
  quantity: yup
    .number()
    .transform((_value, original) => parseQuantity(original))
    .nullable()
    .required(v.quantity.required)
    .positive(v.quantity.positive)
    .typeError(v.quantity.number)
    // The rules below apply to Inventory products only (web .when('product', …)).
    .test('balance-check', v.quantity.exceedsBalance, (value, context) => {
      const { availableBalance } = context.options.context as ItemContext;
      if (!pickedProduct(context)) return true;
      if (availableBalance === 'N/A' || !value) return true;
      return value <= availableBalance;
    })
    .test('whole-unit', t.wholeUnits, (value, context) => {
      const product = pickedProduct(context);
      if (!product) return true;
      return (
        webUnitAllowsFractional(product, context.parent.measurement_unit_id) ||
        !value ||
        Number.isInteger(value)
      );
    })
    .test('current-balance-check', '', (value, context) => {
      const { availableBalance, currentBalance } = context.options.context as ItemContext;
      if (!pickedProduct(context)) return true;
      const current = currentBalance || 0;
      if (availableBalance === 'N/A' || current >= availableBalance) return true;
      return (
        (value != null && value <= current) ||
        context.createError({
          message: format(f.messages.negativeBalance, { balance: current.toLocaleString() }),
        })
      );
    }),
});

const itemResolver = yupResolver(itemSchema) as unknown as Resolver<ItemValues, ItemContext>;

type Props = {
  // The row being edited; absent for the "Add" form.
  item?: ConsumptionLine;
  // The row's position; -1 for the "Add" form.
  index: number;
  items: ConsumptionLine[];
  // Every product option (web useProductsSelect); only Inventory products can be picked.
  products: ProductOption[];
  balanceContext: BalanceContext;
  onSave: (line: ConsumptionLine, index: number) => void;
  onCloseEdit?: () => void;
  ref?: React.Ref<ConsumptionItemFormHandle>;
};

export default function InventoryConsumptionItemForm({
  item,
  index,
  items,
  products,
  balanceContext,
  onSave,
  onCloseEdit,
  ref,
}: Props) {
  const { palette } = useAppTheme();
  const keys = useConsumptionKeys();
  const ledgers = useLedgerChoices(LEDGER_GROUPS);

  // ---------- Form ----------
  const [defaults] = useState<ItemValues>(() => ({
    product_id: item ? String(item.product_id || item.product.id) : '',
    quantity: item ? String(item.quantity) : null,
    measurement_unit_id: item?.measurement_unit_id ?? null,
    conversion_factor: item ? item.conversion_factor : 1,
    unit_symbol: item ? (item.measurement_unit?.symbol ?? item.unit_symbol ?? null) : null,
    ledger: item?.ledger ?? null,
    ledger_id: item?.ledger_id ?? null,
    description: item?.description ?? '',
  }));

  const { control, handleSubmit, setValue, getValues, clearErrors, formState } =
    useForm<ItemValues>({
      defaultValues: defaults,
      // The quantity rules read the balances worked out below, from the latest render.
      resolver: (values, _context, options) => itemResolver(values, validationContext, options),
    });
  const productId = useWatch({ control, name: 'product_id' });
  const quantityText = useWatch({ control, name: 'quantity' });
  const unitId = useWatch({ control, name: 'measurement_unit_id' });
  const ledger = useWatch({ control, name: 'ledger' });

  // Only Inventory products can be picked (web excludeIds); a row whose product is no longer an
  // option has none, as on web.
  const product = products.find(
    (option) => option.type === 'Inventory' && String(option.id) === productId
  );
  const units = productUnits(product);

  // ---------- Balance (web calculateUpdatedBalance) ----------
  const { storeId, costCenterId, consumptionDate } = balanceContext;
  const hasContext = !!product && !!storeId && !!costCenterId;
  const balanceParams = hasContext
    ? {
        as_at: consumptionDate,
        productId: product.id,
        storeIds: [storeId],
        costCenterId,
        measurement_unit_id: unitId,
      }
    : null;
  const balanceQuery = useQuery({
    queryKey: keys.balances(balanceParams ?? {}),
    queryFn: balanceParams
      ? async () => (await productsApi.storeBalances(balanceParams)) as ProductStoreBalances
      : skipToken,
    staleTime: 0,
    // Web keeps the previous figure until the new one arrives.
    placeholderData: keepPreviousData,
  });

  // Web subtracts what other rows of this product already take, whatever their unit.
  const existingQuantity = items
    .filter((line, position) => line.product.id === product?.id && position !== index)
    .reduce((total, line) => total + parseFloat(String(line.quantity)), 0);
  const stock = balanceQuery.data?.stock_balances?.[0];

  // A row editor adds its own quantity back onto the current balance, as the quantity was when
  // the balance was looked up (web: current_balance + watch('quantity') at calculation time).
  const balanceKey = JSON.stringify(balanceParams);
  const [snapshot, setSnapshot] = useState({ key: balanceKey, quantity: defaults.quantity });
  if (snapshot.key !== balanceKey) {
    setSnapshot({ key: balanceKey, quantity: quantityText });
  }
  const ownQuantity = item ? parseFloat(snapshot.quantity || '0') || 0 : 0;

  // 'N/A' until a balance is known (web's initial value): the balance rules are skipped. With
  // no store or cost center web sets 0, so every quantity exceeds it.
  let availableBalance: number | 'N/A' = 'N/A';
  let currentBalance = 0;
  if (product && !hasContext) {
    availableBalance = 0;
  } else if (product && balanceQuery.data) {
    availableBalance = (stock ? Number(stock.balance) : 0) - existingQuantity;
    currentBalance = parseFloat(String(stock ? stock.current_balance : 0)) + ownQuantity;
  }
  const validationContext: ItemContext = { products, availableBalance, currentBalance };

  // ---------- Save (web updateItems) ----------
  const save = (values: ItemValues) => {
    const picked = product;
    if (!picked) return;
    // WEB-QUIRK: the line is rebuilt from the form values, so an edited row loses its `id`
    // (and its measurement_unit object) like on web.
    onSave(
      {
        product: picked,
        product_id: picked.id,
        quantity: parseQuantity(values.quantity) ?? 0,
        measurement_unit_id: values.measurement_unit_id,
        conversion_factor: values.conversion_factor,
        unit_symbol: values.unit_symbol,
        ledger: values.ledger,
        ledger_id: values.ledger_id,
        // Web sends null for a description never typed.
        description: values.description || null,
        available_balance: availableBalance,
        current_balance: currentBalance,
      },
      index
    );
    onCloseEdit?.();
  };

  useImperativeHandle(ref, () => ({
    // False when the line has errors; an error thrown while saving rejects instead of hanging.
    submit: async () => {
      let saved = false;
      await handleSubmit((values) => {
        save(values);
        saved = true;
      })();
      return saved;
    },
    isDirty: () => {
      const values = getValues();
      return (
        values.product_id !== defaults.product_id ||
        parseQuantity(values.quantity) !== parseQuantity(defaults.quantity) ||
        (values.description ?? '') !== defaults.description
      );
    },
  }));

  // ---------- Options ----------
  const productOptions = products
    .filter((option) => option.type === 'Inventory')
    .map((option) => ({ value: String(option.id), label: productOptionLabel(option) }));
  const unitOptions = units.map((unit) => ({
    value: String(unit.id),
    label: unit.unit_symbol ?? String(unit.id),
  }));
  const ledgerOptions = ledgers.map((choice) => ({ value: String(choice.id), label: choice.name }));
  // Web shows the row's ledger even when it is not one of the allowed groups.
  if (ledger && !ledgerOptions.some((option) => option.value === String(ledger.id))) {
    ledgerOptions.push({ value: String(ledger.id), label: ledger.name });
  }
  const unitSymbol = units.find((unit) => unit.id === unitId)?.unit_symbol;

  return (
    <View style={[styles.form, { borderColor: palette.divider }]}>
      <ClearableSelect
        label={f.labels.product}
        options={productOptions}
        value={productId}
        error={formState.errors.product_id?.message}
        onChange={(option) => {
          clearErrors('quantity');
          const picked = option
            ? products.find((candidate) => String(candidate.id) === option.value)
            : undefined;
          if (picked) {
            setValue('product_id', String(picked.id), { shouldDirty: true, shouldValidate: true });
            setValue('measurement_unit_id', picked.primary_unit?.id ?? null);
            setValue('conversion_factor', 1);
            setValue(
              'unit_symbol',
              picked.primary_unit
                ? (picked.primary_unit.unit_symbol ?? null)
                : (picked.measurement_unit?.symbol ?? null)
            );
          } else {
            setValue('measurement_unit_id', null);
            setValue('unit_symbol', null);
            setValue('product_id', '', { shouldDirty: true, shouldValidate: true });
          }
        }}
      />

      {product ? (
        balanceQuery.isFetching ? (
          <View style={styles.progress}>
            <Text style={[styles.label, { color: palette.textSecondary }]}>
              {f.labels.availableBalance}
            </Text>
            <ProgressBar indeterminate color={palette.primary} />
          </View>
        ) : (
          <View>
            <Text style={[styles.label, { color: palette.textSecondary }]}>
              {f.labels.availableBalance}
            </Text>
            <TextInput
              mode="outlined"
              value={String(availableBalance)}
              editable={false}
              accessibilityLabel={f.labels.availableBalance}
              right={unitSymbol ? <TextInput.Affix text={unitSymbol} /> : undefined}
              outlineStyle={styles.outline}
              outlineColor={palette.divider}
              textColor={palette.textPrimary}
              style={{ backgroundColor: palette.paper }}
            />
          </View>
        )
      ) : null}

      <View style={styles.quantityRow}>
        <View style={styles.flex}>
          <Text style={[styles.label, { color: palette.textSecondary }]}>{f.labels.quantity}</Text>
          <TextInput
            mode="outlined"
            value={quantityText ?? ''}
            onChangeText={(text) =>
              setValue('quantity', text, { shouldDirty: true, shouldValidate: true })
            }
            keyboardType="decimal-pad"
            error={!!formState.errors.quantity}
            accessibilityLabel={f.labels.quantity}
            outlineStyle={styles.outline}
            outlineColor={palette.divider}
            activeOutlineColor={palette.primary}
            textColor={palette.textPrimary}
            style={{ backgroundColor: palette.paper }}
          />
        </View>
        {product && unitId && unitOptions.length ? (
          <View style={styles.unit}>
            <SelectInput
              label={t.unit}
              options={unitOptions}
              value={String(unitId)}
              onChange={(option) => {
                const unit = units.find((candidate) => String(candidate.id) === option.value);
                if (!unit) return;
                setValue('measurement_unit_id', unit.id);
                setValue('conversion_factor', unit.conversion_factor ?? null);
                setValue('unit_symbol', unit.unit_symbol ?? null);
              }}
            />
          </View>
        ) : null}
      </View>
      <HelperText type="error" visible={!!formState.errors.quantity}>
        {formState.errors.quantity?.message}
      </HelperText>

      <ClearableSelect
        label={f.labels.correspondingLedger}
        options={ledgerOptions}
        value={ledger ? String(ledger.id) : ''}
        onChange={(option) => {
          setValue('ledger', option ? { id: Number(option.value), name: option.label } : null);
          setValue('ledger_id', option ? Number(option.value) : null);
        }}
      />

      <TextField control={control} name="description" label={f.labels.description} />

      <View style={styles.actions}>
        {item ? (
          <IconButton
            icon="close-box-outline"
            iconColor={palette.success}
            accessibilityLabel={dictionary.tooltips.closeEdit}
            onPress={onCloseEdit}
          />
        ) : null}
        <Button
          mode="contained"
          compact
          icon={item ? 'check' : 'plus'}
          onPress={() => void handleSubmit(save)()}
        >
          {item ? f.buttons.done : f.buttons.add}
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 4, paddingVertical: 8 },
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  progress: { paddingVertical: 12 },
  outline: { borderRadius: 10 },
  flex: { flex: 1 },
  quantityRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-end' },
  unit: { width: 120 },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 4,
  },
});
