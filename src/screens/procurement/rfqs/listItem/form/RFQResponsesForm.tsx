import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, Chip, Divider, IconButton, Text, TextInput } from 'react-native-paper';
import * as yup from 'yup';
import { rfqsApi } from '../../../../../api/modules/procurement/rfqs/services';
import type {
  RFQ,
  RFQResponse,
  RFQResponsePayload,
  RFQStakeholder,
} from '../../../../../api/modules/procurement/rfqs/types';
import { applyServerErrors } from '../../../../../auth/serverErrors';
import DateTimeInput from '../../../../../components/form/DateTimeInput';
import NumberInput from '../../../../../components/form/NumberInput';
import { SelectInput } from '../../../../../components/form/SelectField';
import { dictionary, format } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { useCurrenciesQuery } from '../../../../masters/currencies/currencyQueries';
import { AlertBox, backendMessage, currencyLabel, RfqModal, useRfqKeys } from '../../rfqShared';
import RFQResponseItemRow, { type ResponseLine } from './RFQResponseItemRow';

const t = dictionary.procurement.forms.rfqs;
const tips = dictionary.tooltips;
const v = t.response.validation;

type Values = {
  response_date: string;
  validity_date: string | null;
  stakeholder_id: string;
  currency_id: number;
  exchange_rate: number | null;
  status: string;
  remarks: string;
};

const SERVER_FIELDS = [
  'response_date',
  'validity_date',
  'stakeholder_id',
  'currency_id',
  'exchange_rate',
  'remarks',
] as const;

const schema = yup.object({
  response_date: yup.string().required(v.responseDate),
  validity_date: yup.string().nullable().default(null),
  stakeholder_id: yup.string().required(v.supplier),
  currency_id: yup.number().required(v.currency).typeError(v.currency),
  exchange_rate: yup
    .number()
    .nullable()
    .default(null)
    .when('currency_id', {
      is: (currencyId: number) => Number(currencyId) > 1,
      then: (rule) => rule.required(v.exchangeRate).positive(v.exchangeRatePositive),
    }),
  status: yup.string().default('sent'),
  remarks: yup.string().default(''),
});

// Web generateUniqueKey(): a fresh key remounts a row when it is removed or restored.
const uniqueKey = (prefix: string, id: number) =>
  `${prefix}-${id}-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;

type Props = {
  rfqDetails: RFQ;
  rfqId: number;
  // The detail page's "Response" button on a pending supplier.
  preselectedStakeholder?: RFQStakeholder | null;
  // Editing: GET /rfq-responses/{id}.
  response?: RFQResponse | null;
  onDismiss: () => void;
  // Success message for the opener's snackbar (the form closes on success).
  onSaved: (message: string) => void;
};

// Port of live-repo procurement/rfqs/listItem/form/RFQResponsesForm.tsx (new and edit).
export default function RFQResponsesForm({
  rfqDetails,
  rfqId,
  preselectedStakeholder = null,
  response = null,
  onDismiss,
  onSaved,
}: Props) {
  const { palette } = useAppTheme();
  const keys = useRfqKeys();
  const queryClient = useQueryClient();
  const isEditMode = !!response?.id;
  const stakeholders = rfqDetails?.stakeholders ?? [];
  const [serverError, setServerError] = useState('');
  const [notice, setNotice] = useState('');

  // ---- Quoted lines: every RFQ item, overlaid with the existing quote when editing ----
  const [lines, setLines] = useState<ResponseLine[]>(() =>
    (rfqDetails?.items ?? []).map((item) => {
      const existing = response?.items?.find((quoted) => quoted.rfq_item_id === item.id);
      return {
        key: `active-${item.id}`,
        rfq_item_id: Number(item.id),
        rfq_item: item,
        quantity: Number(existing?.quantity ?? (isEditMode ? 0 : item.quantity || 0)) || 0,
        rate: Number(existing?.rate) || 0,
        vat_percentage: Number(existing?.vat_percentage) || 0,
        remarks: existing?.remarks ?? item?.remarks,
        delivery_date: existing?.delivery_date ? dayjs(existing.delivery_date).toISOString() : null,
        isRemoved: false,
      };
    })
  );

  // ---- Header form ----
  const { control, handleSubmit, setValue, clearErrors, setError } = useForm<Values>({
    resolver: yupResolver(schema),
    defaultValues: {
      response_date: response?.response_date
        ? dayjs(response.response_date).toISOString()
        : dayjs().toISOString(),
      validity_date: response?.validity_date
        ? dayjs(response.validity_date).toISOString()
        : dayjs().add(30, 'day').toISOString(),
      stakeholder_id: String(response?.stakeholder?.id || preselectedStakeholder?.id || ''),
      currency_id: response?.currency?.id || 1,
      exchange_rate: response?.exchange_rate || 1,
      status: response?.status || 'sent',
      remarks: response?.remarks || '',
    },
  });
  const [responseDate, currencyId] = useWatch({
    control,
    name: ['response_date', 'currency_id'],
  });

  const currenciesQuery = useCurrenciesQuery();
  const currencies = useMemo(() => currenciesQuery.data ?? [], [currenciesQuery.data]);

  // ---- Save (add / update) ----
  const mutation = useMutation({
    mutationFn: (payload: RFQResponsePayload) =>
      isEditMode
        ? rfqsApi.updateResponse({ id: response!.id!, ...payload })
        : rfqsApi.addResponse(rfqId, payload),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: keys.detail(rfqId) });
      void queryClient.invalidateQueries({ queryKey: keys.list });
      void queryClient.invalidateQueries({ queryKey: keys.comparison(rfqId) });
      if (isEditMode) {
        void queryClient.invalidateQueries({ queryKey: keys.response(response!.id!) });
      }
      onSaved(
        data?.message || (isEditMode ? t.response.messages.updated : t.response.messages.saved)
      );
      onDismiss();
    },
    onError: (error) => {
      const message = backendMessage(error) || t.response.messages.checkInformation;
      setServerError(message);
      applyServerErrors(error, setError, SERVER_FIELDS);
      setNotice(message);
    },
  });

  // ---- Remove / restore lines ----
  const activeLines = lines.filter((line) => !line.isRemoved);
  const removedLines = lines
    .filter((line) => line.isRemoved)
    .sort((a, b) => (a.removedAt ?? 0) - (b.removedAt ?? 0));
  const hasItemsWithValues = activeLines.some((line) => line.quantity > 0 && line.rate > 0);

  const updateLine = (key: string, patch: Partial<ResponseLine>) =>
    setLines((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line)));

  // New keys are made here, in the handlers, so the state updates themselves stay pure.
  const removeLine = (key: string) => {
    if (activeLines.length <= 1) {
      setNotice(t.response.messages.atLeastOneItemRemain);
      return;
    }
    // Removal order for the "Removed Items" list (web appends in the order removed).
    const removedAt = Math.max(0, ...lines.map((line) => line.removedAt ?? 0)) + 1;
    setLines(
      lines.map((line) =>
        line.key === key
          ? {
              ...line,
              key: uniqueKey('removed', line.rfq_item_id),
              isRemoved: true,
              removedAt,
              quantity: 0,
              rate: 0,
              delivery_date: null,
            }
          : line
      )
    );
  };

  // A restored line comes back empty: quantity, rate and delivery date are cleared.
  const restored = (line: ResponseLine): ResponseLine => ({
    ...line,
    key: uniqueKey('active', line.rfq_item_id),
    isRemoved: false,
    removedAt: undefined,
    quantity: 0,
    rate: 0,
    delivery_date: null,
  });

  const restoreLine = (key: string) => {
    setLines(lines.map((line) => (line.key === key ? restored(line) : line)));
    setNotice(t.response.messages.itemRestored);
  };

  const restoreAll = () => {
    if (!removedLines.length) return;
    setLines(lines.map((line) => (line.isRemoved ? restored(line) : line)));
    setNotice(format(t.response.messages.itemsRestored, { count: removedLines.length }));
  };

  const save = handleSubmit((values) => {
    const items = lines
      .filter((line) => !line.isRemoved && line.quantity > 0 && line.rate > 0)
      .map((line) => ({
        rfq_item_id: line.rfq_item_id,
        quantity: Number(line.quantity) || 0,
        rate: Number(line.rate) || 0,
        vat_percentage: Number(line.vat_percentage) || 0,
        remarks: line.remarks || '',
        delivery_date: line.delivery_date ? dayjs(line.delivery_date).toISOString() : undefined,
      }));

    if (!items.length) {
      setNotice(t.response.messages.addItemWithQuantityAndRate);
      return;
    }

    mutation.mutate({
      rfq_id: rfqId,
      response_date: values.response_date ? dayjs(values.response_date).toISOString() : undefined,
      validity_date: values.validity_date ? dayjs(values.validity_date).toISOString() : undefined,
      status: values.status || 'sent',
      stakeholder_id: values.stakeholder_id ? Number(values.stakeholder_id) : undefined,
      currency_id: values.currency_id,
      exchange_rate: values.exchange_rate || 1,
      remarks: values.remarks,
      items,
    });
  });

  const title = isEditMode
    ? format(t.response.titleEdit, { name: response?.stakeholder?.name || '' })
    : preselectedStakeholder?.name
      ? format(t.response.titleNewFor, { name: preselectedStakeholder.name })
      : t.response.titleNew;

  return (
    <RfqModal
      title={title}
      closeLabel={t.common.cancel}
      onDismiss={onDismiss}
      notice={notice}
      onNoticeDismiss={() => setNotice('')}
      footer={
        <>
          <Button onPress={onDismiss} disabled={mutation.isPending}>
            {t.common.cancel}
          </Button>
          <Button
            mode="contained"
            onPress={() => void save()}
            loading={mutation.isPending}
            disabled={mutation.isPending || !hasItemsWithValues || activeLines.length === 0}
          >
            {isEditMode ? t.response.updateResponse : t.response.submitResponse}
          </Button>
        </>
      }
    >
      {serverError ? <AlertBox severity="error">{serverError}</AlertBox> : null}

      <Controller
        control={control}
        name="response_date"
        render={({ field, fieldState }) => (
          <DateTimeInput
            label={t.response.responseDate}
            value={field.value || null}
            onChange={(value) => field.onChange(value ?? '')}
            error={fieldState.error?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="validity_date"
        render={({ field, fieldState }) => (
          <DateTimeInput
            label={t.response.validityDate}
            value={field.value}
            minDate={responseDate || dayjs().toISOString()}
            onChange={field.onChange}
            error={fieldState.error?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="stakeholder_id"
        render={({ field, fieldState }) => (
          <View>
            <SelectInput
              label={t.response.supplier}
              icon="account-tie-outline"
              options={stakeholders.map((stakeholder) => ({
                value: String(stakeholder.id),
                label: stakeholder.name,
                description: stakeholder.status ? `(${stakeholder.status})` : undefined,
              }))}
              value={field.value}
              error={fieldState.error?.message}
              onChange={(option) => {
                field.onChange(option.value);
                clearErrors('stakeholder_id');
              }}
            />
            {stakeholders.length === 0 ? (
              <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                {t.response.noSuppliers}
              </Text>
            ) : null}
          </View>
        )}
      />
      <Controller
        control={control}
        name="currency_id"
        render={({ field, fieldState }) => (
          <SelectInput
            label={dictionary.procurementExtra.rfqs.fields.currency}
            icon="cash-multiple"
            options={currencies.map((currency) => ({
              value: String(currency.id),
              label: currencyLabel(currency),
            }))}
            value={field.value ? String(field.value) : ''}
            error={fieldState.error?.message}
            onChange={(option) => {
              const currency = currencies.find((item) => String(item.id) === option.value);
              field.onChange(Number(option.value));
              clearErrors('exchange_rate');
              setValue('exchange_rate', currency?.exchangeRate ? currency.exchangeRate : 1);
            }}
          />
        )}
      />
      {Number(currencyId) > 1 ? (
        <Controller
          control={control}
          name="exchange_rate"
          render={({ field, fieldState }) => (
            <NumberInput
              label={t.response.exchangeRate}
              value={field.value}
              blankZero
              error={fieldState.error?.message}
              onChange={field.onChange}
            />
          )}
        />
      ) : null}
      <Controller
        control={control}
        name="remarks"
        render={({ field, fieldState }) => (
          <TextInput
            mode="outlined"
            label={t.common.remarks}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            multiline
            numberOfLines={2}
            error={!!fieldState.error}
            outlineStyle={styles.outline}
            outlineColor={palette.divider}
            style={{ backgroundColor: palette.paper }}
          />
        )}
      />

      <Divider />
      <Text variant="titleMedium" style={[styles.heading, { color: palette.textPrimary }]}>
        {t.response.itemsHeading}
      </Text>

      {activeLines.map((line, displayIndex) => (
        <RFQResponseItemRow
          key={line.key}
          index={displayIndex}
          item={line}
          onUpdate={(patch) => updateLine(line.key, patch)}
          onRemove={() => removeLine(line.key)}
          isLastItem={activeLines.length <= 1}
        />
      ))}

      {removedLines.length > 0 ? (
        <View style={styles.removed}>
          <Divider />
          <View style={styles.removedHeader}>
            <Text variant="titleSmall" style={{ color: palette.textSecondary }}>
              {format(t.response.removedItems, { count: removedLines.length })}
            </Text>
            <Button icon="restore" compact onPress={restoreAll}>
              {t.response.restoreAll}
            </Button>
          </View>
          {removedLines.map((line, index) => (
            <View key={line.key} style={[styles.removedRow, { borderColor: palette.divider }]}>
              <Text style={{ color: palette.textSecondary }}>{`${index + 1}.`}</Text>
              <View style={styles.removedBody}>
                <Text style={{ color: palette.textPrimary }}>
                  {line.rfq_item?.product?.name ||
                    line.rfq_item?.product?.item_name ||
                    t.response.itemFallback}
                </Text>
                <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                  {format(t.response.required, {
                    quantity: line.rfq_item?.quantity || 0,
                    unit: line.rfq_item?.measurement_unit?.symbol || '',
                  })}
                </Text>
                <Chip
                  compact
                  mode="outlined"
                  style={[styles.removedChip, { borderColor: palette.error }]}
                  textStyle={{ color: palette.error }}
                >
                  {t.response.removed}
                </Chip>
              </View>
              <IconButton
                icon="restore"
                size={20}
                iconColor={palette.primary}
                accessibilityLabel={tips.restoreThisItem}
                onPress={() => restoreLine(line.key)}
              />
            </View>
          ))}
        </View>
      ) : null}

      {activeLines.length === 0 ? (
        <AlertBox severity="warning">{t.response.allItemsRemoved}</AlertBox>
      ) : null}
    </RfqModal>
  );
}

const styles = StyleSheet.create({
  outline: { borderRadius: 10 },
  heading: { fontFamily: fonts.semiBold },
  removed: { gap: 8 },
  removedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  removedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  removedBody: { flex: 1, gap: 4 },
  removedChip: { alignSelf: 'flex-start' },
});
