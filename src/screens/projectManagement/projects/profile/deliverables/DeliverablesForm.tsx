// Port of live-repo projectManagement/projects/profile/deliverables/DeliverablesForm.jsx: add a
// deliverable to a group or edit one. With a client, the deliverable also has a currency, a
// contract rate and an amount.

import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { IconButton } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../../../api/client';
import type { Currency, MeasurementUnit } from '../../../../../api/modules/masters/types';
import { deliverablesApi } from '../../../../../api/modules/projectManagement/deliverables/services';
import type {
  Deliverable,
  DeliverableGroup,
  DeliverablePayload,
  Project,
} from '../../../../../api/modules/projectManagement/types';
import { useAuth } from '../../../../../auth/AuthProvider';
import FormDialog from '../../../../../components/common/FormDialog';
import AmountField from '../../../../../components/form/AmountField';
import { SelectInput } from '../../../../../components/form/SelectField';
import TextField from '../../../../../components/form/TextField';
import { dictionary, format } from '../../../../../i18n';
import { toNumber } from '../../../../../lib/numbers';
import MeasurementUnitForm from '../../../../masters/measurementUnits/MeasurementUnitForm';
import { unitLabel, useAllMeasurementUnits } from '../../../../procurement/products/productsShared';
import { useCurrencies } from '../../../../masters/currencies/currencyQueries';
import { projectKeys } from '../../../projectQueries';
import {
  allocatedWeight,
  deliverableGroupId,
  deliverablePositionOptions,
  isSameItem,
  positionChoices,
  positionIndexFor,
  sameLevel,
  type PositionOption,
} from '../../../shared/weights';
import { amountText, currencySelectOptions } from '../budgets/budgetItems/budgetItemTypes';
import { clearedIsZero, fieldText, weightSchema } from './deliverableFormHelpers';
import { PositionField, ReadOnlyField, WeightField } from './DeliverableFormFields';

const t = dictionary.projectManagement.deliverables;
const f = t.form;
const sh = dictionary.projectManagement.core.shared;
const tips = dictionary.tooltips;

const NO_UNITS: MeasurementUnit[] = [];

type FormValues = {
  id?: number;
  name?: string;
  description?: string;
  code: string;
  measurement_unit_id?: number | null;
  // Number fields keep the typed text; the schema turns them into numbers.
  quantity?: string;
  contract_rate?: string;
  currency_id: number | null;
  exchange_rate?: string;
  weighted_percentage?: string;
  project_deliverable_group_id?: number | null;
  position_index?: number | null;
  client_id: number | null;
};

// What the schema hands to the submit handler.
type SubmitValues = Omit<
  FormValues,
  'description' | 'measurement_unit_id' | 'quantity' | 'contract_rate' | 'weighted_percentage'
> & {
  description: string;
  measurement_unit_id: number;
  quantity: number;
  contract_rate?: number | null;
  weighted_percentage: number | null;
};

// The fields a validation response may name that the form shows.
const FORM_FIELDS: (keyof FormValues)[] = [
  'description',
  'code',
  'currency_id',
  'exchange_rate',
  'measurement_unit_id',
  'quantity',
  'contract_rate',
  'weighted_percentage',
];

// Web: a cleared exchange rate is sent as null.
const exchangeRateValue = (text?: string | null) =>
  text === undefined || text === null || text === '' ? null : toNumber(text);

// Web's read-only amount: two decimals.
const amountDisplay = (amount: number) =>
  amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

type Props = {
  // The open project: its client decides the currency, contract rate and amount fields.
  project: Pick<Project, 'id' | 'client_id'>;
  // The project's group tree (web deliverable_groups): the Position options and the weights.
  deliverableGroups: DeliverableGroup[];
  // The group a new deliverable goes into.
  group?: DeliverableGroup | null;
  // The deliverable to edit.
  deliverable?: Deliverable | null;
  onClose: () => void;
  onNotice: (message: string) => void;
};

export default function DeliverablesForm({
  project,
  deliverableGroups,
  group = null,
  deliverable = null,
  onClose,
  onNotice,
}: Props) {
  const queryClient = useQueryClient();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const hasClient = !!project.client_id;
  const currencies = useCurrencies();
  const { data: units = NO_UNITS } = useAllMeasurementUnits();
  const [notice, setNotice] = useState('');
  const [position, setPosition] = useState<PositionOption | null>(null);
  const [unitFormOpen, setUnitFormOpen] = useState(false);

  // ---------- position options and weights (web toOptions, sameLevelDeliverables) ----------
  const sameLevelDeliverables = useMemo(
    () =>
      sameLevel(
        deliverablePositionOptions(deliverableGroups),
        deliverableGroupId(group, deliverable)
      ),
    [deliverableGroups, group, deliverable]
  );
  const positionOptions = useMemo(
    () => positionChoices(sameLevelDeliverables, deliverable),
    [sameLevelDeliverables, deliverable]
  );
  // WEB-QUIRK: the edited deliverable is left out of the total by position_index, not by id.
  const allocated = allocatedWeight(sameLevelDeliverables, (option) =>
    isSameItem(option, deliverable)
  );

  const schema = useMemo(
    () =>
      yup.object({
        description: yup
          .string()
          .required(f.errors.descriptionRequired)
          .typeError(f.errors.descriptionRequired),
        measurement_unit_id: yup
          .number()
          .required(f.errors.unitRequired)
          .typeError(f.errors.unitRequired),
        quantity: yup
          .number()
          .transform(clearedIsZero)
          .required(f.errors.quantityRequired)
          .typeError(f.errors.quantityRequired)
          .test('whole-unit', f.errors.wholeUnit, (value, context) => {
            const unit = units.find(
              (candidate) => Number(candidate.id) === Number(context.parent.measurement_unit_id)
            );
            return unit?.allows_fractional !== false || !value || Number.isInteger(value);
          }),
        weighted_percentage: weightSchema(allocated),
        contract_rate: yup
          .number()
          .transform(clearedIsZero)
          .when('client_id', {
            is: (clientId: unknown) => !!clientId,
            then: (rule) =>
              rule.required(f.errors.contractRateRequired).typeError(f.errors.contractRateNumber),
            otherwise: (rule) => rule.notRequired().nullable(),
          }),
      }),
    [units, allocated]
  );

  // ---------- Form (web defaultValues) ----------
  // Typed by the field values (the shared field controls take Control<FormValues>); the submit
  // handler gets the schema's cast values (SubmitValues).
  const { control, handleSubmit, setValue, setError, clearErrors } = useForm<FormValues>({
    resolver: yupResolver(schema) as never,
    // Web checks the number fields as they change (setValue … shouldValidate).
    mode: 'onChange',
    defaultValues: {
      id: deliverable?.id,
      name: deliverable?.name,
      description: deliverable?.description,
      code: deliverable?.code ?? '',
      measurement_unit_id: deliverable?.measurement_unit_id,
      quantity: fieldText(deliverable?.quantity),
      contract_rate: fieldText(deliverable?.contract_rate),
      currency_id: deliverable ? (deliverable.currency_id ?? null) : 1,
      exchange_rate: deliverable ? fieldText(deliverable.exchange_rate) : '1',
      weighted_percentage: fieldText(deliverable?.weighted_percentage),
      project_deliverable_group_id: deliverable
        ? deliverable.project_deliverable_group_id
        : group?.id,
      position_index: deliverable?.position_index,
      client_id: project.client_id || null,
    },
  });
  const [currencyId, quantityText, contractRateText] = useWatch({
    control,
    name: ['currency_id', 'quantity', 'contract_rate'],
  });
  const computedAmount = toNumber(quantityText) * toNumber(contractRateText);

  // ---------- Save (web addDeliverables / updateDeliverables) ----------
  const saveMutation = useMutation({
    mutationFn: (payload: DeliverablePayload) =>
      deliverable
        ? deliverablesApi.update({ ...payload, id: deliverable.id })
        : deliverablesApi.create(payload),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({
        queryKey: projectKeys.deliverableGroups(organizationId, project.id),
      });
      if (deliverable) {
        void queryClient.invalidateQueries({
          queryKey: projectKeys.deliverables.detail(organizationId, deliverable.id),
        });
      }
      onNotice(data?.message || t.mobile.deliverableSaved);
      onClose();
    },
    onError: (error) => {
      Object.entries(getFieldErrors(error)).forEach(([field, message]) => {
        if ((FORM_FIELDS as string[]).includes(field)) {
          setError(field as keyof FormValues, { message });
        }
      });
      setNotice(getErrorMessage(error, t.mobile.saveFailed));
    },
  });

  // Web posts its whole form state, with the amount it keeps in step with quantity × rate.
  const submit = handleSubmit((formValues) => {
    const values = formValues as unknown as SubmitValues;
    saveMutation.mutate({
      ...values,
      exchange_rate: exchangeRateValue(values.exchange_rate),
      amount: (Number(values.quantity) || 0) * (Number(values.contract_rate) || 0),
    });
  });

  // ---------- Pickers ----------
  // Web CurrencySelector onChange: the currency's current exchange rate comes with it.
  const selectCurrency = (currency: Currency | undefined) => {
    setValue('currency_id', currency ? Number(currency.id) : null, {
      shouldDirty: true,
      shouldValidate: true,
    });
    clearErrors('exchange_rate');
    setValue('exchange_rate', amountText(currency?.exchangeRate ? currency.exchangeRate : 1));
  };

  const selectUnit = (unitId: number) =>
    setValue('measurement_unit_id', unitId, { shouldDirty: true, shouldValidate: true });

  // Web addNewUnit: the quick-added unit is selected.
  const selectAddedUnit = (unit: MeasurementUnit) => {
    selectUnit(Number(unit.id));
    setNotice(dictionary.masters.common.created);
  };

  // Web: position_index = the picked option's position + 1 ("At the beginning" gives 1).
  const selectPosition = (option: PositionOption | null) => {
    setPosition(option);
    setValue('position_index', positionIndexFor(option), { shouldDirty: true });
  };

  return (
    <>
      <FormDialog
        title={deliverable ? f.titles.edit : format(f.titles.add, { name: group?.name ?? '' })}
        cancelLabel={sh.cancel}
        submitLabel={sh.submit}
        submitting={saveMutation.isPending}
        errorMessage={notice}
        onErrorDismiss={() => setNotice('')}
        onDismiss={onClose}
        onSubmit={() => void submit()}
      >
        <TextField
          control={control}
          name="description"
          label={sh.description}
          multiline
          numberOfLines={2}
        />
        <TextField control={control} name="code" label={sh.code} />

        {hasClient ? (
          <>
            <SelectInput
              label={tips.currency}
              options={currencySelectOptions(currencies)}
              value={currencyId === null || currencyId === undefined ? '' : String(currencyId)}
              onChange={(option) =>
                selectCurrency(currencies.find((currency) => String(currency.id) === option.value))
              }
            />
            {/* WEB-QUIRK: web shows the rate for any currency id above 1, not "non-base". */}
            {Number(currencyId) > 1 ? (
              <AmountField control={control} name="exchange_rate" label={sh.exchangeRate} />
            ) : null}
          </>
        ) : null}

        <Controller
          control={control}
          name="measurement_unit_id"
          render={({ field: { value }, fieldState: { error } }) => (
            <View style={styles.row}>
              <View style={styles.flex}>
                <SelectInput
                  label={sh.measurementUnit}
                  options={units.map((unit) => ({
                    value: String(unit.id),
                    label: unitLabel(unit),
                  }))}
                  value={value ? String(value) : ''}
                  error={error?.message}
                  onChange={(option) => selectUnit(Number(option.value))}
                />
              </View>
              {/* WEB-QUIRK: web offers the unit quick add without a permission check. */}
              <IconButton
                icon="plus"
                mode="outlined"
                style={styles.sideButton}
                accessibilityLabel={tips.quickAddMeasurementUnit}
                onPress={() => setUnitFormOpen(true)}
              />
            </View>
          )}
        />
        <AmountField control={control} name="quantity" label={sh.quantity} />

        {hasClient ? (
          <>
            <AmountField control={control} name="contract_rate" label={sh.contractRate} />
            <ReadOnlyField label={sh.amount} value={amountDisplay(computedAmount)} />
          </>
        ) : null}

        <WeightField control={control} name="weighted_percentage" label={sh.weightedPercentage} />
        <PositionField
          label={sh.position}
          options={positionOptions}
          value={position}
          onChange={selectPosition}
        />
      </FormDialog>

      {unitFormOpen ? (
        <MeasurementUnitForm
          visible
          unit={null}
          onDismiss={() => setUnitFormOpen(false)}
          onSaved={selectAddedUnit}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 4 },
  flex: { flex: 1 },
  // Lines the side button up with the input (the field label sits above it).
  sideButton: { marginTop: 25 },
});
