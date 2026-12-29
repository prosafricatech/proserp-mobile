import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { View } from 'react-native';
import { Button, Divider } from 'react-native-paper';
import * as yup from 'yup';
import { rfqsApi } from '../../../../api/modules/procurement/rfqs/services';
import type {
  RFQ,
  RFQItem,
  RFQPayload,
  RFQStakeholder,
} from '../../../../api/modules/procurement/rfqs/types';
import { applyServerErrors } from '../../../../auth/serverErrors';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import { SelectInput } from '../../../../components/form/SelectField';
import TextField from '../../../../components/form/TextField';
import { dictionary } from '../../../../i18n';
import { useStakeholderOptionsQuery } from '../../../masters/stakeholders/stakeholderQueries';
import { useProductOptions } from '../../shared/useProcurementOptions';
import { AlertBox, backendMessage, errorMessage, RfqModal, useRfqKeys } from '../rfqShared';
import RFQItemForm from './RFQItemForm';
import RFQItemRow from './RFQItemRow';
import RFQSupplierSelect from './RFQSupplierSelect';

const t = dictionary.procurement.forms.rfqs;

const STATUSES = ['draft', 'sent', 'closed', 'canceled'] as const;

type Values = {
  rfq_date: string;
  response_deadline: string;
  reference: string;
  remarks: string;
  status: string;
};

const SERVER_FIELDS = ['rfq_date', 'response_deadline', 'reference', 'remarks', 'status'] as const;

const schema = yup.object({
  rfq_date: yup.string().required(t.form.validation.rfqDate),
  response_deadline: yup.string().required(t.form.validation.responseDeadline),
  reference: yup.string().default(''),
  remarks: yup.string().default(''),
  status: yup.string().required(t.form.validation.status),
});

// Web's status effect, derived instead of stored: inviting suppliers turns a draft into
// "sent", and a new RFQ without suppliers cannot stay "sent".
const resolveStatus = (status: string, supplierCount: number, isEdit: boolean) => {
  if (supplierCount > 0 && (status === 'draft' || !status)) return 'sent';
  if (!isEdit && supplierCount === 0 && status === 'sent') return 'draft';
  return status;
};

type Props = {
  rfq?: RFQ | null;
  onDismiss: () => void;
  // Success message for the opener's snackbar (the form closes on success).
  onSaved: (message: string) => void;
};

// Port of live-repo procurement/rfqs/form/RFQDialogForm.tsx (new and edit).
export default function RFQForm({ rfq = null, onDismiss, onSaved }: Props) {
  const keys = useRfqKeys();
  const queryClient = useQueryClient();
  const isEdit = !!rfq?.id;
  const [serverError, setServerError] = useState('');
  const [notice, setNotice] = useState('');

  // ---- Lines and suppliers, kept outside react-hook-form as on web ----
  const [items, setItems] = useState<RFQItem[]>(() =>
    (rfq?.items ?? []).map((item) => ({
      ...item,
      product: item.product,
      product_id: item.product_id || item.product?.id,
      measurement_unit_id: item.measurement_unit_id || item.measurement_unit?.id,
      unit_symbol:
        item.measurement_unit?.symbol ||
        item.unit_symbol ||
        item.product?.primary_unit?.unit_symbol,
    }))
  );
  const [selectedStakeholders, setSelectedStakeholders] = useState<RFQStakeholder[]>(
    rfq?.stakeholders ?? []
  );

  // ---- Header form ----
  const { control, handleSubmit, setError } = useForm<Values>({
    resolver: yupResolver(schema),
    defaultValues: {
      rfq_date: rfq?.rfq_date ? dayjs(rfq.rfq_date).toISOString() : dayjs().toISOString(),
      response_deadline: rfq?.response_deadline
        ? dayjs(rfq.response_deadline).toISOString()
        : dayjs().add(7, 'day').toISOString(),
      reference: rfq?.reference || '',
      remarks: rfq?.remarks || '',
      status: String(rfq?.status || 'draft').toLowerCase(),
    },
  });
  const rawStatus = useWatch({ control, name: 'status' });
  const status = resolveStatus(rawStatus, selectedStakeholders.length, isEdit);

  // ---- Options (web ProductsSelectProvider + StakeholderSelectProvider type="suppliers") ----
  const productsQuery = useProductOptions();
  const suppliersQuery = useStakeholderOptionsQuery('suppliers');
  const supplierOptions = useMemo<RFQStakeholder[]>(
    () =>
      (suppliersQuery.data ?? []).map((stakeholder) => ({
        ...stakeholder,
        id: Number(stakeholder.id),
      })),
    [suppliersQuery.data]
  );
  const products = productsQuery.data ?? [];

  // ---- Save (add / update) ----
  const mutation = useMutation({
    mutationFn: (payload: RFQPayload) =>
      isEdit ? rfqsApi.update({ ...payload, id: rfq!.id! }) : rfqsApi.create(payload),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: keys.list });
      if (isEdit) {
        void queryClient.invalidateQueries({ queryKey: keys.detail(rfq!.id!) });
        void queryClient.invalidateQueries({ queryKey: keys.comparison(rfq!.id!) });
      }
      onSaved(data?.message || (isEdit ? t.form.messages.updated : t.form.messages.saved));
      onDismiss();
    },
    onError: (error) => {
      setServerError(backendMessage(error) || t.response.messages.checkInformation);
      applyServerErrors(error, setError, SERVER_FIELDS);
      setNotice(errorMessage(error, t.response.messages.checkInformation));
    },
  });

  const save = handleSubmit((values) => {
    if (!items.length) {
      setNotice(t.form.messages.addAtLeastOneItem);
      return;
    }
    if (items.some((item) => !item.product_id || !item.quantity)) {
      setNotice(t.form.messages.itemNeedsProductAndQuantity);
      return;
    }
    const finalStatus = resolveStatus(
      values.status || 'draft',
      selectedStakeholders.length,
      isEdit
    );
    mutation.mutate({
      id: rfq?.id,
      rfq_date: values.rfq_date ? dayjs(values.rfq_date).toISOString() : undefined,
      response_deadline: values.response_deadline
        ? dayjs(values.response_deadline).toISOString()
        : undefined,
      reference: values.reference,
      remarks: values.remarks,
      status: finalStatus,
      requisition_approval_id: rfq?.requisition_approval_id ?? null,
      stakeholder_ids: selectedStakeholders.map((stakeholder) => stakeholder.id),
      items: items.map((item) => ({
        product_id: item.product_id,
        measurement_unit_id: item.measurement_unit_id || item.measurement_unit?.id,
        quantity: Number.isFinite(Number(item.quantity)) ? Number(item.quantity) : 0,
        remarks: item.remarks || '',
      })),
    });
  });

  return (
    <RfqModal
      title={isEdit ? t.form.titleEdit : t.form.titleNew}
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
            disabled={mutation.isPending}
          >
            {isEdit ? t.common.update : t.common.submit}
          </Button>
        </>
      }
    >
      {serverError ? <AlertBox severity="error">{serverError}</AlertBox> : null}

      <Controller
        control={control}
        name="rfq_date"
        render={({ field, fieldState }) => (
          <DateTimeInput
            label={t.form.rfqDate}
            value={field.value || null}
            onChange={(value) => field.onChange(value ?? '')}
            error={fieldState.error?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="response_deadline"
        render={({ field, fieldState }) => (
          <DateTimeInput
            label={t.form.responseDeadline}
            value={field.value || null}
            onChange={(value) => field.onChange(value ?? '')}
            error={fieldState.error?.message}
          />
        )}
      />
      <TextField control={control} name="reference" label={t.common.reference} icon="pound" />
      <Controller
        control={control}
        name="status"
        render={({ field, fieldState }) => (
          <SelectInput
            label={t.common.status}
            icon="flag-outline"
            options={STATUSES.map((option) => ({
              value: option,
              label: t.form.statusOptions[option],
            }))}
            value={status || 'draft'}
            error={fieldState.error?.message}
            onChange={(option) => field.onChange(option.value)}
          />
        )}
      />
      <RFQSupplierSelect
        label={t.form.invitedSuppliers}
        options={supplierOptions}
        value={selectedStakeholders}
        onChange={setSelectedStakeholders}
      />
      <TextField
        control={control}
        name="remarks"
        label={t.common.remarks}
        icon="text"
        multiline
        numberOfLines={2}
      />

      <Divider />

      <RFQItemForm
        products={products}
        items={items}
        onSave={(item) => setItems((current) => [...current, item])}
      />

      <View>
        {items.map((item, index) => (
          <RFQItemRow
            key={item.id ?? `new-${index}`}
            products={products}
            items={items}
            item={item}
            index={index}
            onChange={(updated) =>
              setItems((current) =>
                current.map((existing, position) => (position === index ? updated : existing))
              )
            }
            onRemove={() =>
              setItems((current) => current.filter((_, position) => position !== index))
            }
          />
        ))}
      </View>
    </RfqModal>
  );
}
